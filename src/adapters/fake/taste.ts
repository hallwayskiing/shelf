// The known taste of the fake buyer. The fake predictor knows it too, but not the luck involved.
import { wordsOf, contentWordsOf } from '../../domain/words.ts';
import type { Card } from '../../shop/pages.ts';

const MATCH = 4;
const PRICE = 2;
const RATING = 0.8;

const priceOf = (card: Card) => Number(card.price.slice(1));

/** page: a card or a full page. The more query words it states, the cheaper and the better rated it is, the more it appeals. */
export function appealOf(page: Card, query: string, others: readonly Card[]): number {
  const wanted = [...contentWordsOf(query)];
  const stated = wordsOf(JSON.stringify(page));
  const match = wanted.filter((word) => stated.has(word)).length / Math.max(1, wanted.length);
  const typicalPrice = Math.exp(others.reduce((sum, c) => sum + Math.log(priceOf(c)), 0) / others.length);
  return MATCH * match - PRICE * Math.log(priceOf(page) / typicalPrice) + RATING * (page.rating - 4);
}
