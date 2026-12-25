// Do the handmade scenes work: do customers pass over the item because of its flaw, and buy it once the flaw is repaired?
import { catalogOf, type Scene } from '../domain/handmade.ts';
import { customersFor, targetOf, withTarget } from '../domain/scenario.ts';
import type { Comparison } from './analysis.ts';
import type { Trial } from './trials.ts';

export const FLAWED = 'flawed';
export const REPAIRED = 'repaired';
export const REPAIR: Comparison = { name: 'Repaired page against the flawed one', before: FLAWED, after: REPAIRED };

/** The agents never watch any of these customers. */
export function planRepairs(scenes: readonly Scene[], { customers, seed }: { customers: number; seed: number }): Trial[] {
  const catalog = catalogOf(scenes);
  return scenes.flatMap((scene, i) =>
    customersFor(catalog.cases[i]!, catalog, scene.id, { group: 'repairs', count: customers, seed }).flatMap((scenario): Trial[] => [
      { scenario, variant: FLAWED, shelf: scenario.listings },
      { scenario, variant: REPAIRED, shelf: withTarget(scenario, { ...targetOf(scenario), ...scene.fix }) },
    ]));
}
