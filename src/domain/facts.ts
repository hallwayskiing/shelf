// What a seller has confirmed about a product. New texts may say this and nothing else.
import type { Listing } from './catalog.ts';
import { sentencesOf } from './parts.ts';
import { contentWordsOf, wordsOf } from './words.ts';

const tidy = (text: string) => text.toLowerCase().replace(/\s+/g, ' ').trim();
const numbersIn = (text: string) => (text.match(/\d+(?:[.,]\d+)*/g) ?? []).map((n) => n.replace(/,(?=\d{3})/g, ''));

export class FactSheet {
  readonly facts: readonly string[];
  private readonly text: string;
  private readonly sentences: ReadonlySet<string>;
  private readonly numbers: ReadonlySet<string>;

  /** Without price and rating: the shop shows them, and they change. confirmed: what the merchant has added. */
  constructor({ title, brand, features, description, attributes }: Listing, confirmed: readonly string[] = []) {
    this.facts = [title, ...(brand ? [`Brand: ${brand}`] : []), ...features, ...description, ...Object.entries(attributes).map(([name, value]) => `${name}: ${value}`), ...confirmed];
    this.text = tidy(this.facts.join('\n'));
    this.sentences = new Set(this.facts.flatMap((fact) => [fact, ...sentencesOf(fact)]).map(tidy));
    this.numbers = new Set(numbersIn(this.text));
  }

  /** True if a whole fact or sentence was copied, so that nobody has to check it. Part of a sentence may mean the opposite. */
  quotes(statement: string): boolean {
    return this.sentences.has(tidy(statement));
  }

  mentions(words: string): boolean {
    return this.text.includes(tidy(words));
  }

  /** The share of the words in a statement that the facts contain as well. A hint, not a proof. */
  shareOfKnownWords(statement: string): number {
    const words = contentWordsOf(statement);
    return words.size === 0 ? 1 : words.intersection(wordsOf(this.text)).size / words.size;
  }

  numbersMissingFor(statement: string): string[] {
    return numbersIn(statement).filter((n) => !this.numbers.has(n));
  }
}
