// Versions of the target listing. Each is a strategy that returns the shelf to show, or undefined if it does not apply.
import type { Listing } from './catalog.ts';
import { lengthOf, ListingParts, type Part } from './parts.ts';
import { seeded, shuffled } from './random.ts';
import { targetOf, withTarget, type Scenario } from './scenario.ts';
import { contentWordsOf, removeWord, wordsOf } from './words.ts';

export interface Variant {
  readonly name: string;
  shelf(s: Scenario): Listing[] | undefined;
}

export const original: Variant = { name: 'original', shelf: (s) => s.listings };

export const priceTimes = (factor: number): Variant => ({
  name: `price-x${factor}`,
  shelf(s) {
    const target = targetOf(s);
    return withTarget(s, { ...target, price: Math.max(0.01, Math.round(target.price * factor * 100) / 100) });
  },
});

const mentions = (attribute: string) => (part: Part) => wordsOf(part.text).has(attribute);

/** Leaves out every part that mentions the attribute, and the word itself in the title. */
export const withoutAttribute: Variant = {
  name: 'without-attribute',
  shelf(s) {
    const { attribute } = s;
    if (attribute === null) return undefined;
    const target = targetOf(s);
    const parts = new ListingParts(target);
    const listing = parts.without(new Set(parts.all().filter(mentions(attribute))));
    return withTarget(s, { ...listing, title: removeWord(target.title, attribute) });
  },
};

/** How much more or less text the control may leave out than the version it is compared with, in characters. */
const tolerance = (wanted: number) => Math.max(40, 0.25 * wanted);

/**
 * The control for withoutAttribute: leaves out about as much text, but none that mentions the attribute. Comparing the two
 * shows what the attribute is worth, apart from the listing getting shorter. Does not apply if the listing has too little other text.
 */
export const withoutUnrelated: Variant = {
  name: 'without-unrelated',
  shelf(s) {
    const { attribute } = s;
    if (attribute === null) return undefined;
    const target = targetOf(s);
    const parts = new ListingParts(target);
    const wanted = lengthOf(parts.all().filter(mentions(attribute)));
    const removed = chooseUnrelated(s, parts.all().filter((part) => !mentions(attribute)(part)), wanted);
    if (Math.abs(lengthOf(removed) - wanted) > tolerance(wanted)) return undefined;

    const listing = parts.without(removed);
    const titleWord = wordsOf(target.title).has(attribute) ? unrelatedTitleWord(s, target, attribute) : undefined;
    return withTarget(s, titleWord ? { ...listing, title: removeWord(target.title, titleWord) } : listing);
  },
};

/** Takes parts as long as they bring the length closer to what is wanted, starting with those that say least about the query. */
function chooseUnrelated(s: Scenario, candidates: Part[], wanted: number): Set<Part> {
  const query = contentWordsOf(s.query);
  const relevance = (part: Part) => query.intersection(wordsOf(part.text)).size;
  const chosen = new Set<Part>();
  let length = 0;
  for (const part of shuffled(candidates, seeded('unrelated', s.id)).sort((a, b) => relevance(a) - relevance(b))) {
    if (Math.abs(length + part.text.length - wanted) >= Math.abs(length - wanted)) continue;
    chosen.add(part);
    length += part.text.length;
  }
  return chosen;
}

/** The title word most like the attribute in length. Numbers stay, because they often are quantities. */
function unrelatedTitleWord(s: Scenario, target: Listing, attribute: string): string | undefined {
  const taken = contentWordsOf(s.query).union(wordsOf(target.brand ?? ''));
  const difference = (word: string) => Math.abs(word.length - attribute.length);
  return [...contentWordsOf(target.title)]
    .filter((word) => /^[a-z]{3,}$/.test(word) && !taken.has(word))
    .sort((a, b) => difference(a) - difference(b))[0];
}
