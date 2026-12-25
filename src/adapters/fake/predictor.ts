import type { Listing } from '../../domain/catalog.ts';
import type { Scenario } from '../../domain/scenario.ts';
import type { Prediction } from '../../domain/trip.ts';
import type { Predictor } from '../../ports.ts';
import { cardOf, itemName, pageOf } from '../../shop/pages.ts';
import { costOf } from '../pricing.ts';
import { appealOf } from './taste.ts';

/** How strongly it follows the taste of the fake buyer. At 0 it knows nothing. */
export class FakePredictor implements Predictor {
  readonly id: string;
  private readonly insight: number;
  constructor(insight = 1.5) {
    this.insight = insight;
    this.id = `fake-v2/${insight}`;
  }

  async predict(s: Scenario, shelf: readonly Listing[]): Promise<Prediction> {
    const pages = shelf.map((listing, position) => pageOf(listing, itemName(position)));
    // The search result decides whether a page is read at all, so it counts as much as the page.
    const appeals = shelf.map((listing, i) => (appealOf(cardOf(listing, itemName(i)), s.query, pages) + appealOf(pages[i]!, s.query, pages)) / 2);
    const weights = appeals.map((appeal) => Math.exp(this.insight * appeal));
    const total = weights.reduce((a, b) => a + b, 0);
    const usage = { cachedInput: 0, freshInput: Math.round(JSON.stringify(pages).length / 4), output: 0 };
    return {
      chances: Object.fromEntries(shelf.map((listing, i) => [listing.id, weights[i]! / total])),
      usage,
      usd: costOf('gemini-decision-2', usage),
    };
  }
}
