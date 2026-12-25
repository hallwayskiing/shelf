// Runs trials in parallel and remembers every finished one.
import type { Listing } from '../domain/catalog.ts';
import type { Scenario } from '../domain/scenario.ts';
import type { Prediction, Trip } from '../domain/trip.ts';
import type { Buyer, Journal, Predictor } from '../ports.ts';
import { Memory } from './memory.ts';
import { runAll } from './pool.ts';

export type Trial = { scenario: Scenario; variant: string; shelf: Listing[] };
/** prediction: only if the run has a predictor. */
export type Observation = Trial & { trip: Trip; prediction?: Prediction };
export type Failure = { scenario: string; variant: string; message: string };
export type TrialResults = { observations: Observation[]; failures: Failure[]; stopped?: string };

type Setup = { buyer: Buyer; predictor?: Predictor; journal: Journal; concurrency: number };

export async function runTrials(trials: readonly Trial[], { buyer, predictor, journal, concurrency }: Setup): Promise<TrialResults> {
  const memory = new Memory(journal);
  const { results, failures, stopped } = await runAll(trials, concurrency, async (trial): Promise<Observation> => {
    const { scenario, shelf } = trial;
    const prediction = predictor && await predictOnce(memory, predictor, scenario, shelf);
    return { ...trial, trip: await shopOnce(memory, buyer, scenario, shelf), ...(prediction ? { prediction } : {}) };
  });
  return {
    observations: results,
    failures: failures.map(({ item, message }) => ({ scenario: item.scenario.id, variant: item.variant, message })),
    ...(stopped ? { stopped } : {}),
  };
}

const keyOf = (actor: string, { id, query, persona }: Scenario, shelf: readonly Listing[]) => [actor, id, query, persona, shelf];

export const shopOnce = (memory: Memory, buyer: Buyer, s: Scenario, shelf: readonly Listing[]): Promise<Trip> =>
  memory.once(keyOf(buyer.id, s, shelf), () => buyer.shop(s, shelf));
const predictOnce = (memory: Memory, predictor: Predictor, s: Scenario, shelf: readonly Listing[]): Promise<Prediction> =>
  memory.once(keyOf(predictor.id, s, shelf), () => predictor.predict(s, shelf));
