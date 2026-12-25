// The pilot: do simulated buyers react as they should, and is prediction worth its price?
import type { Case, Catalog } from '../domain/catalog.ts';
import { clustersOf } from '../domain/clusters.ts';
import { seeded, shuffled } from '../domain/random.ts';
import { buildScenario, type Scenario } from '../domain/scenario.ts';
import { original, priceTimes, withoutAttribute, withoutUnrelated, type Variant } from '../domain/variants.ts';
import type { Comparison } from './analysis.ts';
import type { Trial } from './trials.ts';

const priceCut = priceTimes(0.8);
const VARIANTS: readonly Variant[] = [original, priceCut, withoutAttribute, withoutUnrelated];

export const PRICE_CUT: Comparison = { name: 'Price cut by 20%', before: original.name, after: priceCut.name };
/** Both versions leave out equally much text, so only the attribute makes the difference. */
export const ATTRIBUTE: Comparison = { name: 'Attribute stated', before: withoutAttribute.name, after: withoutUnrelated.name };
/** A check on the control. Read backwards: the original states what the control leaves out. */
export const OTHER_TEXT: Comparison = { name: 'Other text stated', before: withoutUnrelated.name, after: original.name };
export const COMPARISONS: readonly Comparison[] = [PRICE_CUT, ATTRIBUTE, OTHER_TEXT];

type Plan = { scenarios?: number | undefined; seed: number };

/** scenarios: how many to use, all by default. A larger number includes the scenarios of a smaller one. */
export function pilotScenarios(catalog: Catalog, { scenarios, seed }: Plan): { case: Case; scenario: Scenario }[] {
  const cases = shuffled(catalog.cases.filter((c) => c.split === 'pilot'), seeded(seed, 'pilot')).slice(0, scenarios);
  const clusters = clustersOf(cases);
  return cases.map((c) => ({ case: c, scenario: buildScenario(c, catalog, clusters.get(c.id)!, seed) }));
}

export function planPilot(catalog: Catalog, plan: Plan): Trial[] {
  return pilotScenarios(catalog, plan).flatMap(({ scenario }) =>
    VARIANTS.flatMap((variant) => {
      const shelf = variant.shelf(scenario);
      return shelf ? [{ scenario, variant: variant.name, shelf }] : [];
    }));
}
