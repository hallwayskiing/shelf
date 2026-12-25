// A/A experiments: two groups of customers shop with the same pages, so every difference that the analysis finds is a false one.
// They go through the same planning, trials and analysis as the real experiments.
import type { Catalog } from '../domain/catalog.ts';
import { proportion } from '../domain/estimate.ts';
import { customersFor } from '../domain/scenario.ts';
import type { Buyer, Journal, Predictor } from '../ports.ts';
import { compare, type Comparison } from './analysis.ts';
import { pilotScenarios } from './pilot.ts';
import { runTrials, type Trial } from './trials.ts';

const SAME_PAGE: Comparison = { name: 'Same page twice', before: 'group-a', after: 'group-b' };

export type Calibration = { experiments: number; falsePositives: ReturnType<typeof proportion>; averageDifference: number };
type Plan = { experiments: number; scenarios: number; seed: number };
type Setup = { buyer: Buyer; predictor: Predictor; concurrency: number };

/** Nothing is worth remembering, because no customer comes twice. */
const FORGETFUL: Journal = { find: () => undefined, save: () => {} };

export async function calibrate(catalog: Catalog, { experiments, scenarios, seed }: Plan, setup: Setup): Promise<Calibration> {
  const products = pilotScenarios(catalog, { scenarios, seed });
  let [found, differences] = [0, 0];
  for (let experiment = 1; experiment <= experiments; experiment++) {
    const trials = products.flatMap(({ case: c, scenario: { cluster } }) =>
      customersFor(c, catalog, cluster, { group: `same-page-${experiment}`, count: 2, seed }).map((scenario, i): Trial => (
        { scenario, variant: i === 0 ? SAME_PAGE.before : SAME_PAGE.after, shelf: scenario.listings })));
    const { observations, failures, stopped } = await runTrials(trials, { ...setup, journal: FORGETFUL });
    if (stopped || failures.length > 0) throw new Error(stopped ?? failures[0]!.message);

    // The two customers of a product make a pair.
    const paired = observations.map((o) => ({ ...o, scenario: { ...o.scenario, id: o.scenario.id.replace(/\/.*$/, '') } }));
    const result = compare(SAME_PAGE, paired);
    if (!result) throw new Error('Too few products for an experiment');
    if (result.effect.low > 0 || result.effect.high < 0) found++;
    differences += result.effect.estimate;
  }
  return { experiments, falsePositives: proportion(found, experiments), averageDifference: differences / experiments };
}
