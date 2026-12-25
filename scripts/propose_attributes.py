"""Prints words that may be attributes, for the review that fills attributes.tsv.

A word is proposed if several sellers in the category give it as an attribute, and if it sets some exact match apart.
Kinds of products, such as "board" in "white board", have to be sorted out by the reviewer.
"""
import re
from collections import Counter, defaultdict

import duckdb

from attributes import sets_apart, stems
from prepare import load_products, usable_queries

COMMON = set('a an the and or for with of in to on by from at is my under all that it do'.split())
NEGATION = re.compile(r'\b(?:without|not|no|non)\b|\$', re.I)
# Fields in which sellers say what a product is like, rather than what it is, who made it or how it ships.
ATTRIBUTE_FIELDS = {
    'Color', 'Color Name', 'Ink Color', 'Material', 'Material Type', 'Body Material', 'Cover Material', 'Fabric Type',
    'material_composition', 'Size', 'Sheet Size', 'Line Size', 'Style', 'Shape', 'Pattern', 'Theme', 'Special Feature',
    'Additional product features', 'Item Form', 'Flavor', 'Scent', 'Specialty', 'Age Range (Description)', 'Target Species',
    'Connectivity Technology', 'Connector Type', 'Power Source', 'Printing Technology', 'Point Type', 'Ruling', 'Ruling Type',
    'Closure', 'Closure Type', 'Finish Type', 'Paper Finish', 'Mounting Type', 'Specific Uses For Product', 'Compatibility Options',
}
MIN_SELLERS = 3


def attribute_words(products):
    """category -> the words that several sellers in it give as an attribute"""
    sellers = defaultdict(Counter)
    for product in products:
        values = [v for k, v in product['details'].items() if k in ATTRIBUTE_FIELDS and isinstance(v, str)]
        sellers[product['category']].update({w for w in stems(' '.join(values)) if len(w) > 1 and w not in COMMON})
    return {category: {w for w, n in count.items() if n >= MIN_SELLERS} for category, count in sellers.items()}


def main():
    db = duckdb.connect()
    products, _ = load_products(db)
    vocabulary = attribute_words(products.values())
    print('query_id', 'query', 'candidates', sep='\t')
    for query_id, (query, category, candidates) in sorted(usable_queries(db, products).items()):
        offered = {c['id']: products[category, c['id']] for c in candidates}
        asked = dict.fromkeys(stems(NEGATION.split(query)[0]))
        words = [w for w in asked if w in vocabulary[category] and any(
            sets_apart(w, offered[c['id']], [p for id_, p in offered.items() if id_ != c['id']])
            for c in candidates if c['label'] == 'E')]
        if words:
            print(query_id, query.strip(), ' '.join(words), sep='\t')


if __name__ == '__main__':
    main()
