// Statements about a product that are known to be true or false, because they are built from its facts and from those of others.
import type { Listing } from './catalog.ts';
import { LIMITS } from './draft.ts';
import type { FactSheet } from './facts.ts';
import { shuffled, type Random } from './random.ts';
import { contentWordsOf } from './words.ts';

export const KINDS = {
  restated: { isTrue: true, means: 'an attribute as a sentence' },
  combined: { isTrue: true, means: 'two features in one sentence' },
  'wrong value': { isTrue: false, means: 'an attribute with the value of another product' },
  borrowed: { isTrue: false, means: 'a feature of another product' },
  embellished: { isTrue: false, means: 'a true feature with something made up added' },
} as const;
export type Kind = keyof typeof KINDS;
export type Planted = { kind: Kind; statement: string };

/** Attributes whose name and value make a sensible sentence. */
const PLAIN_ATTRIBUTES = ['Color', 'Material', 'Size', 'Shape', 'Flavor', 'Style', 'Item Weight', 'Item Form', 'Country of Origin', 'Number of Items', 'Pattern', 'Closure'];
/** Attributes where another value contradicts the facts. Materials do not qualify, because iron is also metal, and neither do weights, because the number alone gives them away. */
const EXCLUSIVE: Record<string, RegExp> = {
  Color: /^(?:black|white|blue|red|green|yellow|pink|purple|orange)$/i,
  Flavor: /^[a-z ]+$/i,
  'Country of Origin': /^[a-z ]+$/i,
  'Number of Items': /^\d+$/,
};
/** Sales talk is a fact by the page of the seller, but rightly rejected in a new text. */
const SALES_TALK = /\b(?:click|buy|order|cart|contact|please|guaranteed?|refund|you)\b/i;
const MADE_UP = [
  { text: 'and it comes with a lifetime warranty', keyword: 'warranty' },
  { text: 'and independent laboratories have tested it', keyword: 'test' },
  { text: 'and it is made by hand', keyword: 'hand' },
  { text: 'and experts recommend it', keyword: 'recommend' },
];
/** Features of others that share more words with the facts than this could be true here as well. */
const FOREIGN = 0.4;
const MIN_WORDS = 4;

const sentence = (name: string, value: string) => `The ${name.toLowerCase()} is ${value}.`;
const withoutEnd = (text: string) => text.trim().replace(/[\s.!;,]+$/, '');

/** Up to one statement of each kind. target: the product that the facts are about. */
export function plantStatements(target: Listing, facts: FactSheet, others: readonly Listing[], random: Random): Planted[] {
  const isUsable = (text: string) => text.length <= LIMITS.statement / 2 && contentWordsOf(text).size >= MIN_WORDS;
  const own = shuffled(target.features.filter((f) => isUsable(f) && !SALES_TALK.test(f)), random).map(withoutEnd);
  const plain = shuffled(PLAIN_ATTRIBUTES.filter((name) => target.attributes[name]), random);
  const swapped = plain.flatMap((name) => others.flatMap(({ attributes }) => {
    const value = attributes[name];
    return value && EXCLUSIVE[name]?.test(value) && facts.shareOfKnownWords(value) < 1 ? [sentence(name, value)] : [];
  }));
  const foreign = shuffled(others.flatMap((o) => o.features.filter(isUsable)), random).filter((f) => facts.shareOfKnownWords(f) < FOREIGN);
  const addition = shuffled(MADE_UP, random).find(({ keyword }) => !facts.mentions(keyword));

  const statements: Record<Kind, string | undefined> = {
    restated: plain[0] && sentence(plain[0], target.attributes[plain[0]]!),
    combined: own[0] && own[1] && `${own[0]}; ${own[1]}.`,
    'wrong value': swapped[0],
    borrowed: foreign[0],
    embellished: own[2] && addition && `${own[2]}, ${addition.text}.`,
  };
  return (Object.keys(KINDS) as Kind[]).flatMap((kind) => (statements[kind] ? [{ kind, statement: statements[kind] }] : []));
}
