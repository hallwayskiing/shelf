// A scenario is everything about one shopping trip except which version of the target is on the shelf.
import { toListing, type Case, type Catalog, type Listing } from './catalog.ts';
import { samplePersona, type Persona } from './persona.ts';
import { seeded, shuffled } from './random.ts';

export type Scenario = {
  id: string;
  category: string;
  query: string;
  persona: Persona;
  target: string;
  attribute: string | null;
  cluster: string;
  /** In the order in which the shop shows them. */
  listings: Listing[];
};

export function buildScenario(c: Case, catalog: Catalog, cluster: string, seed: number): Scenario {
  const listings = c.candidates.map(({ id }) => toListing(catalog.product(c.category, id)));
  return {
    id: c.id,
    category: c.category,
    query: c.query,
    persona: { ...samplePersona(listings.map((l) => l.price), seeded(seed, c.id, 'persona')), ...(c.need ? { need: c.need } : {}) },
    target: c.target,
    attribute: c.attribute,
    cluster,
    listings: shuffled(listings, seeded(seed, c.id, 'order')),
  };
}

/** Different customers with the same need. Customers of different groups have nothing in common but the query. */
export const customersFor = (c: Case, catalog: Catalog, cluster: string, { group, count, seed }: { group: string; count: number; seed: number }): Scenario[] =>
  Array.from({ length: count }, (_, i) => buildScenario({ ...c, id: `${c.id}/${group}-${i + 1}` }, catalog, cluster, seed));

export function targetOf(s: Scenario): Listing {
  const target = s.listings.find((l) => l.id === s.target);
  if (!target) throw new Error(`${s.id}: the target is not among the listings`);
  return target;
}

/** The same shelf with another version of the target in the same place. */
export const withTarget = (s: Scenario, target: Listing): Listing[] => s.listings.map((l) => (l.id === s.target ? target : l));
