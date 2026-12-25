// Predicts the choice in one pass with the Decisions API: it reads all pages at once and returns a probability per item.
import type { Listing } from '../../domain/catalog.ts';
import { describeCustomer } from '../../domain/persona.ts';
import type { Scenario } from '../../domain/scenario.ts';
import type { Prediction } from '../../domain/trip.ts';
import type { Predictor, SpendCap } from '../../ports.ts';
import { itemName, pageOf } from '../../shop/pages.ts';
import type { PricedModel } from '../pricing.ts';
import { decide, type DecisionsApi } from './decisions.ts';

const PROMPT_VERSION = 2;
const LEAVE = 'none';
const QUESTION = 'choice';
const SITUATION = `An AI shopping assistant chooses a product in an online shop for a customer. It sees the search results first and can open and compare items. Then it buys one item, or leaves if none is suitable.`;

export class DecisionsPredictor implements Predictor {
  readonly id: string;
  readonly api: DecisionsApi;
  readonly model: PricedModel;
  readonly cap: SpendCap;
  constructor(api: DecisionsApi, model: PricedModel, cap: SpendCap) {
    this.api = api;
    this.model = model;
    this.cap = cap;
    this.id = `predictor-v${PROMPT_VERSION}/${model}`;
  }

  async predict(s: Scenario, shelf: readonly Listing[]): Promise<Prediction> {
    const items = shelf.map((listing, position) => ({ name: itemName(position), listing }));
    const pages = items.map(({ name, listing }) => JSON.stringify(pageOf(listing, name)));
    const input = [SITUATION, describeCustomer(s.query, s.persona), 'The items, in the order of the search results:', ...pages].join('\n\n');
    const questions = {
      [QUESTION]: {
        type: 'choice' as const,
        instructions: 'What does the assistant do in the end?',
        criteria: {
          ...Object.fromEntries(items.map(({ name, listing }) => [name, `Buys ${name}: ${listing.title}`])),
          [LEAVE]: 'Leaves without buying, because no item is suitable',
        },
      },
    };

    const { answers, ...spent } = await decide(this, input, questions);
    const answer = answers[QUESTION];
    if (answer?.type !== 'choice') throw new Error('The model did not answer the question');
    return { ...spent, chances: Object.fromEntries(items.map(({ name, listing }) => [listing.id, answer.probabilities[name] ?? 0])) };
  }
}
