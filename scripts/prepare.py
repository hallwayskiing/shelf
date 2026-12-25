"""Turns the raw ESCI and Amazon Reviews 2023 files into the data the experiments read.

Outputs in data/processed:
  cases.jsonl     one shopping need per line: the query, its candidate products, the target, the split, and the
                  attribute asked for that sets the target apart (null if there is none; pilot cases always have one)
  products.jsonl  only the products that some case refers to
  manifest.json   filters, seed and counts, so the files can be traced back to their sources

No product, nor a near-copy of it, appears in two splits.
"""
import csv
import hashlib
import html
import json
import pathlib
import random
import re
import statistics
from collections import Counter, defaultdict

import duckdb

from attributes import reviewed_attributes, sets_apart

ROOT = pathlib.Path(__file__).resolve().parent.parent
RAW = ROOT / 'data' / 'raw'
OUT = ROOT / 'data' / 'processed'
REJECTED = ROOT / 'scripts' / 'rejected_targets.tsv'
DROPPED = ROOT / 'scripts' / 'dropped_cases.tsv'

CATEGORIES = ['Musical_Instruments', 'Baby_Products', 'Pet_Supplies', 'Office_Products',
              'Grocery_and_Gourmet_Food']
SEED = 20261224
NEEDED = {'pilot': 100, 'screen': 100, 'confirm': 330, 'holdout': 330}
RESERVE = 2.0            # spare cases on top of what the design needs: 2.0 means 200%
MIN_CANDIDATES = 3
MAX_CANDIDATES = 8
MIN_TEXT = 200           # characters of title, features and description together
SAME_PRODUCT = 0.5       # share of title words ESCI and Amazon must agree on, or the id was reused
NEAR_COPY = 0.8          # title similarity from which two products count as the same one
PRICE_SPREAD = 5         # candidates further than this factor from the median price are left out
NOT_FACTS = {'Best Sellers Rank', 'Date First Available', 'Is Discontinued By Manufacturer'}


def words(text):
    return frozenset(re.findall(r'[a-z0-9]+', (text or '').lower()))


def similarity(a, b):
    return len(a & b) / max(1, len(a | b))


def clean(text):
    return re.sub(r'\s+', ' ', re.sub(r'</?[a-zA-Z][^>]*>', ' ', html.unescape(text))).strip()


class Groups:
    """Union-find: puts everything that must stay together in one group."""

    def __init__(self):
        self.parent = {}

    def find(self, x):
        self.parent.setdefault(x, x)
        while self.parent[x] != x:
            self.parent[x] = self.parent[self.parent[x]]
            x = self.parent[x]
        return x

    def join(self, a, b):
        self.parent[self.find(a)] = self.find(b)


def load_products(db):
    """(category, id) -> product, for relevant ESCI products that pass every product filter."""
    db.execute(f"""create table ex as select query_id, query, product_id, esci_label
        from '{RAW}/shopping_queries_dataset_examples.parquet'
        where product_locale = 'us' and esci_label in ('E', 'S')""")
    db.execute(f"""create table esci as select product_id, any_value(product_title) as title
        from '{RAW}/shopping_queries_dataset_products.parquet' where product_locale = 'us' group by product_id""")
    products, dropped = {}, Counter()
    for category in CATEGORIES:
        rows = db.execute(f"""select m.parent_asin, try_cast(m.price as double), m.title, m.average_rating, m.rating_number,
                m.store, m.features, m.description, m.details, esci.title
            from read_json('{RAW}/meta_{category}.jsonl', format = 'newline_delimited', columns = {{
                parent_asin: 'VARCHAR', price: 'VARCHAR', title: 'VARCHAR', average_rating: 'DOUBLE',
                rating_number: 'BIGINT', store: 'VARCHAR', features: 'VARCHAR[]', description: 'VARCHAR[]',
                details: 'JSON'}}) m join esci on esci.product_id = m.parent_asin
            where try_cast(m.price as double) > 0 and m.parent_asin in (select product_id from ex)
            order by m.parent_asin""").fetchall()
        for id_, price, title, rating, rating_count, store, features, description, details, esci_title in rows:
            title = clean(title or '')
            features = [t for t in map(clean, features or []) if t]
            description = [t for t in map(clean, description or []) if t]
            ours, theirs = words(title), words(esci_title)
            if len(ours & theirs) < SAME_PRODUCT * max(1, min(len(ours), len(theirs))):
                dropped['differentProduct'] += 1
            elif len(' '.join([title, *features, *description])) < MIN_TEXT:
                dropped['tooLittleText'] += 1
            else:
                details = {k: v for k, v in (json.loads(details) if details else {}).items() if k not in NOT_FACTS}
                products[category, id_] = {
                    'id': id_, 'category': category, 'title': title, 'price': price, 'rating': rating,
                    'ratingCount': rating_count, 'brand': details.get('Brand') or store, 'features': features,
                    'description': description, 'details': details}
    return products, dropped


def comparable(found, products, category):
    """Drops near-copies and price outliers. Exact matches come first, so they are the ones that stay."""
    kept = []
    for c in sorted(found, key=lambda c: (c['label'], c['id'])):
        title = words(products[category, c['id']]['title'])
        if all(similarity(title, words(products[category, k['id']]['title'])) < NEAR_COPY for k in kept):
            kept.append(c)
    if not kept:
        return kept
    price = {c['id']: products[category, c['id']]['price'] for c in kept}
    middle = statistics.median(price.values())
    return [c for c in kept if middle / PRICE_SPREAD <= price[c['id']] <= middle * PRICE_SPREAD]


def usable_queries(db, products):
    """query_id -> (query, category, candidates). A query that spans categories goes to the one with most candidates."""
    category_of = defaultdict(list)
    for category, id_ in products:
        category_of[id_].append(category)
    text, found = {}, defaultdict(dict)
    for query_id, query, id_, label in db.execute('select * from ex order by query_id, product_id').fetchall():
        text[query_id] = query
        for category in category_of.get(id_, []):
            found[query_id, category][id_] = {'id': id_, 'label': label}
    best = {}
    for (query_id, category), candidates in sorted(found.items()):
        if len(candidates) < MIN_CANDIDATES:
            continue
        kept = comparable(candidates.values(), products, category)
        if len(kept) >= MIN_CANDIDATES and (query_id not in best or len(kept) > len(best[query_id][2])):
            best[query_id] = (text[query_id], category, kept)
    return best


def build_cases(queries, products, attributes, rejected):
    """Picks a target that matches the query exactly, then its rivals. No product is the target of two cases.

    Prefers a target that an attribute asked for sets apart from its rivals. Every query has its own randomness, so that
    rejecting the target of one case leaves the others as they are.
    """
    targets, asked, cases = set(), set(), []
    # Queries with few possible targets choose first, so fewer of them are left without one.
    order = random.Random(SEED).sample(sorted(queries), len(queries))
    order.sort(key=lambda q: sum(c['label'] == 'E' for c in queries[q][2]))
    for query_id in order:
        query, category, candidates = queries[query_id]
        free = [c for c in candidates
                if c['label'] == 'E' and c['id'] not in targets and (query_id, c['id']) not in rejected]
        if not free or words(query) in asked:
            continue
        rng = random.Random(f'{SEED} {query_id}')
        for target in rng.sample(free, len(free)):
            rivals = [c for c in candidates if c is not target]
            if len(rivals) >= MAX_CANDIDATES:
                rivals = rng.sample(rivals, MAX_CANDIDATES - 1)
            attribute = attributes.get(query_id)
            if attribute and sets_apart(attribute, products[category, target['id']],
                                        [products[category, c['id']] for c in rivals]):
                break
            attribute = None
        targets.add(target['id'])
        asked.add(words(query))
        cases.append({'id': f'q{query_id}', 'category': category, 'query': query, 'target': target['id'],
                      'attribute': attribute, 'candidates': sorted([target, *rivals], key=lambda c: c['id'])})
    return cases


def reviewed_out(path):
    """(query id, product id) of targets that a review found not to be what the query asks for."""
    with open(path, encoding='utf-8') as f:
        return {(int(row['query_id']), row['product_id']) for row in csv.DictReader(f, delimiter='\t')}


def group_cases(cases, products):
    """Cases that share a product, or near-copies of one, form a group that cannot be cut."""
    groups, by_category = Groups(), defaultdict(set)
    for case in cases:
        for c in case['candidates']:
            groups.join(case['id'], c['id'])
            by_category[case['category']].add(c['id'])
    for category, ids in by_category.items():
        titles = [(i, words(products[category, i]['title'])) for i in sorted(ids)]
        for n, (a, title) in enumerate(titles):
            for b, other in titles[n + 1:]:
                if similarity(title, other) >= NEAR_COPY:
                    groups.join(a, b)
    members = defaultdict(list)
    for case in cases:
        members[groups.find(case['id'])].append(case)
    return list(members.values())


def quotas(sizes):
    """(split, category) -> how many cases it gets, so that every split has the same mix of categories."""
    total = sum(sizes.values())
    scale = min(1 + RESERVE, total / sum(NEEDED.values()))
    result = {}
    for split, needed in NEEDED.items():
        wanted = int(needed * scale)
        exact = {category: wanted * n / total for category, n in sizes.items()}
        rounded = {category: int(x) for category, x in exact.items()}
        for category in sorted(exact, key=lambda c: rounded[c] - exact[c])[:wanted - sum(rounded.values())]:
            rounded[category] += 1
        result.update({(split, category): n for category, n in rounded.items()})
    return result


def count_by_category(cases):
    return Counter(case['category'] for case in cases)


def assign_splits(groups, rng):
    """Gives whole groups to the splits. The pilot chooses first, because it can only use cases with an attribute."""
    room = quotas(count_by_category(case for group in groups for case in group))
    kept, groups = [], rng.sample(groups, len(groups))

    def place(cases, split):
        for category, n in count_by_category(cases).items():
            room[split, category] -= n
        kept.extend({**case, 'split': split} for case in cases)

    def fits(cases, split):
        return all(room[split, category] >= n for category, n in count_by_category(cases).items())

    # Small groups first, and those that lose the fewest cases: this gives many independent cases.
    rest = []
    for group in sorted(groups, key=lambda g: (sum(not case['attribute'] for case in g), len(g))):
        usable = [case for case in group if case['attribute']]
        if usable and fits(usable, 'pilot'):
            place(usable, 'pilot')
        else:
            rest.append(group)

    # Largest first, where most room is left in proportion to the size of the split.
    size = dict(room)
    for group in sorted(rest, key=len, reverse=True):
        possible = [split for split in NEEDED if split != 'pilot' and fits(group, split)]
        if possible:
            place(group, max(possible, key=lambda s: min(room[s, c] / size[s, c] for c in count_by_category(group))))
    return sorted(kept, key=lambda c: (list(NEEDED).index(c['split']), c['id']))


def fingerprints():
    """Records which raw files the data came from, so it stays traceable after they are removed."""
    result = {}
    for path in sorted(p for p in RAW.iterdir() if p.is_file()):
        with open(path, 'rb') as f:
            result[path.name] = hashlib.file_digest(f, 'sha256').hexdigest()
    return result


def main():
    db, rng = duckdb.connect(), random.Random(SEED)
    products, dropped = load_products(db)
    queries = usable_queries(db, products)
    built = build_cases(queries, products, reviewed_attributes(), reviewed_out(REJECTED))
    groups = group_cases(built, products)
    # Dropped only now, because replacing a target could move other cases to another split.
    dropped_cases = reviewed_out(DROPPED)
    cases = [c for c in assign_splits(groups, rng) if (int(c['id'][1:]), c['target']) not in dropped_cases]
    used = sorted({(case['category'], c['id']) for case in cases for c in case['candidates']})
    manifest = {
        'sources': ['amazon-science/esci-data (US, labels E and S)',
                    'McAuley-Lab/Amazon-Reviews-2023 (raw/meta_categories)'],
        'rawSha256': fingerprints(), 'seed': SEED,
        'filters': {'minCandidates': MIN_CANDIDATES, 'maxCandidates': MAX_CANDIDATES, 'minText': MIN_TEXT,
                    'sameProduct': SAME_PRODUCT, 'nearCopy': NEAR_COPY, 'priceSpread': PRICE_SPREAD},
        'droppedProducts': dict(dropped), 'usableQueries': len(queries), 'builtCases': len(built),
        'groups': len(groups), 'largestGroups': sorted(map(len, groups), reverse=True)[:5],
        'needed': NEEDED, 'reserveWanted': RESERVE, 'cases': len(cases), 'products': len(used),
        'casesBySplit': dict(Counter(c['split'] for c in cases)),
        'casesWithAttribute': dict(Counter(c['split'] for c in cases if c['attribute'])),
        'casesByCategory': dict(Counter(c['category'] for c in cases)),
        'casesWithFiveOrMore': sum(len(c['candidates']) >= 5 for c in cases),
    }
    OUT.mkdir(parents=True, exist_ok=True)
    for name, rows in (('cases', cases), ('products', [products[key] for key in used])):
        with open(OUT / f'{name}.jsonl', 'w', encoding='utf-8') as f:
            f.writelines(json.dumps(row, ensure_ascii=False) + '\n' for row in rows)
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    print(json.dumps({k: v for k, v in manifest.items() if k not in ('rawSha256', 'sources')}, indent=2))


if __name__ == '__main__':
    main()
