// Who the shopping is done for. Sampled by the program, not taken from real customers. Only needs are written by hand.
import { shuffled, type Random } from './random.ts';

export type Persona = { budgetUsd: number | null; priorities: string[]; need?: string };

/** None of them is about how a listing is written or how well it matches the query, because that is what the experiments measure. */
const PRIORITIES = ['a low price', 'high quality', 'good reviews from many buyers', 'a well-known brand'];
const SHARE_WITH_BUDGET = 0.6;

const median = (values: readonly number[]) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)]!;

/** The budget, if there is one, is 1.2 to 2 times the median price on offer. */
export function samplePersona(prices: readonly number[], random: Random): Persona {
  const hasBudget = random() < SHARE_WITH_BUDGET;
  const budgetUsd = hasBudget ? Math.ceil(median(prices) * (1.2 + 0.8 * random())) : null;
  return { budgetUsd, priorities: shuffled(PRIORITIES, random).slice(0, 2) };
}

export function describeCustomer(query: string, { budgetUsd, priorities, need }: Persona): string {
  return [
    `The customer searched for: ${query.trim()}`,
    ...(need ? [need] : []),
    `The customer cares most about ${priorities.join(' and ')}.`,
    ...(budgetUsd === null ? [] : [`The price must not exceed $${budgetUsd}.`]),
  ].join('\n');
}
