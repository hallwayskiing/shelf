// Asks one question about one page and one need. Far cheaper than sending a buyer through the shop.
import type { Listing } from '../../domain/catalog.ts';
import type { Metered } from '../../domain/metering.ts';
import { NEED_ANSWERS, type NeedAnswer } from '../../domain/need.ts';
import type { GapFinder, SpendCap } from '../../ports.ts';
import { pageOf } from '../../shop/pages.ts';
import type { PricedModel } from '../pricing.ts';
import { decide, type DecisionsApi } from './decisions.ts';

const PROMPT_VERSION = 1;
const QUESTION = 'need';

export class DecisionsGapFinder implements GapFinder {
  readonly id: string;
  readonly api: DecisionsApi;
  readonly model: PricedModel;
  readonly cap: SpendCap;
  constructor(api: DecisionsApi, model: PricedModel, cap: SpendCap) {
    this.api = api;
    this.model = model;
    this.cap = cap;
    this.id = `gap-finder-v${PROMPT_VERSION}/${model}`;
  }

  async read(need: string, listing: Listing): Promise<Metered & { answer: NeedAnswer }> {
    const input = ['A product page in an online shop:', JSON.stringify(pageOf(listing, 'item')), `What a customer needs: ${need}`].join('\n\n');
    const { answers, ...spent } = await decide(this, input, {
      [QUESTION]: { type: 'choice' as const, instructions: 'Going only by this page, does the product meet the need of the customer?', criteria: NEED_ANSWERS },
    });
    const answer = answers[QUESTION];
    if (answer?.type !== 'choice' || !(answer.choice in NEED_ANSWERS)) throw new Error('The model did not answer the question');
    return { ...spent, answer: answer.choice as NeedAnswer };
  }
}
