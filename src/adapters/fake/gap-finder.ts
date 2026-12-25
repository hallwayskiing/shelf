import type { Listing } from '../../domain/catalog.ts';
import type { Metered } from '../../domain/metering.ts';
import type { NeedAnswer } from '../../domain/need.ts';
import { contentWordsOf, wordsOf } from '../../domain/words.ts';
import type { GapFinder } from '../../ports.ts';
import { costOf } from '../pricing.ts';

const ENOUGH_WORDS = 0.7;

/** Goes by the share of the words of the need that are on the page, so it never notices that a need is not met. */
export class FakeGapFinder implements GapFinder {
  readonly id = 'fake-v2';

  async read(need: string, listing: Listing): Promise<Metered & { answer: NeedAnswer }> {
    const page = JSON.stringify(listing);
    const words = contentWordsOf(need);
    const usage = { cachedInput: 0, freshInput: Math.round((page.length + need.length) / 4), output: 0 };
    const answer = words.intersection(wordsOf(page)).size / Math.max(1, words.size) >= ENOUGH_WORDS ? 'met' : 'unstated';
    return { answer, usage, usd: costOf('gemini-decision-2', usage) };
  }
}
