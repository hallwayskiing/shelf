// Before any agent is paid for rewriting: does it help at all if the title says what so far only the page below says?
// The titles were written by hand from the facts, so they stand for a rewriter that works well.
import type { Catalog } from '../domain/catalog.ts';
import { clustersOf } from '../domain/clusters.ts';
import { customersFor, targetOf, withTarget } from '../domain/scenario.ts';
import type { Comparison } from './analysis.ts';
import type { Trial } from './trials.ts';

const ORIGINAL = 'original';
const HANDWRITTEN = 'handwritten-title';
export const HEADROOM: Comparison = { name: 'Handwritten title against the old one', before: ORIGINAL, after: HANDWRITTEN };

/** titles: new titles by case. These customers take no part in later experiments, so a lucky result here does not help there. */
export function planHeadroom(catalog: Catalog, titles: ReadonlyMap<string, string>, { customers, seed }: { customers: number; seed: number }): Trial[] {
  const cases = catalog.cases.filter((c) => titles.has(c.id));
  if (cases.length < titles.size) throw new Error('Some titles belong to no case');
  const clusters = clustersOf(cases);
  return cases.flatMap((c) =>
    customersFor(c, catalog, clusters.get(c.id)!, { group: 'headroom', count: customers, seed }).flatMap((scenario): Trial[] => [
      { scenario, variant: ORIGINAL, shelf: scenario.listings },
      { scenario, variant: HANDWRITTEN, shelf: withTarget(scenario, { ...targetOf(scenario), title: titles.get(c.id)! }) },
    ]));
}
