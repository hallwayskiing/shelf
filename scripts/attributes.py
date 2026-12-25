"""Attributes that queries ask for, such as "green" in "green stapler".

The pilot measures what stating such an attribute is worth, by comparing a listing with and without it. A rule cannot tell
"green" in "green stapler" from "white" in "white board", so propose_attributes.py lists the candidates, and the ones that
passed a review by Claude Opus 5.6 are in attributes.tsv.
"""
import csv
import pathlib
import re

REVIEWED = pathlib.Path(__file__).resolve().parent / 'attributes.tsv'
WORD = re.compile(r'\d+\.\d+[a-z]*|[a-z0-9]+', re.I)


def stem(word):
    """Lower case and without a plural s. Must stay the same as in src/domain/words.ts."""
    word = word.lower()
    return word[:-1] if len(word) > 3 and word.endswith('s') and not word.endswith('ss') else word


def stems(text):
    return [stem(w) for w in WORD.findall(text)]


def stated_by(product):
    """All words of a listing."""
    facts = [x for key, value in product['details'].items() if isinstance(value, str) for x in (key, value)]
    return set(stems(' '.join([product['title'], product['brand'] or '', *product['features'], *product['description'], *facts])))


def sets_apart(attribute, target, rivals):
    """Whether the target states the attribute and some rival does not. A word of the brand does not count: no shop hides it."""
    return (attribute in stated_by(target) and attribute not in stems(target['brand'] or '')
            and any(attribute not in stated_by(rival) for rival in rivals))


def reviewed_attributes():
    """query id -> attribute"""
    with open(REVIEWED, encoding='utf-8') as f:
        return {int(row['query_id']): row['attribute'] for row in csv.DictReader(f, delimiter='\t')}
