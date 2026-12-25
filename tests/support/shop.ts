// A small made-up catalog, because the real data is not in the repository.
import type { Case, Catalog, Product } from '../../src/domain/catalog.ts';
import { buildScenario, type Scenario } from '../../src/domain/scenario.ts';

export function product(id: string, over: Partial<Product> = {}): Product {
  return {
    id, category: 'Office', title: `Desk Stapler ${id}`, price: 10, rating: 4.2, ratingCount: 100, brand: 'Acme',
    features: ['Holds 20 sheets.'], description: ['A stapler for your desk.'], details: { Material: 'Metal' }, ...over,
  };
}

const greenTarget = (id: string) => product(id, {
  title: 'Green Stapler, Compact', features: ['A fresh green color.', 'Holds 20 sheets. Green all over.'],
  description: ['A small stapler. It is green. It lasts.'], details: { Color: 'Green', Material: 'Metal' },
});

/** Cases whose target is the only green one. Each has its own products. */
export function makeCatalog(count: number): Catalog {
  const products = new Map<string, Product>();
  const cases = Array.from({ length: count }, (_, i): Case => {
    const target = greenTarget(`T${i}`);
    const rivals = [8, 11, 13].map((price, j) => product(`R${i}-${j}`, { price }));
    for (const p of [target, ...rivals]) products.set(p.id, p);
    return {
      id: `q${i}`, category: 'Office', query: 'green stapler for school', target: target.id, split: 'pilot', attribute: 'green',
      candidates: [target, ...rivals].map(({ id }) => ({ id, label: 'E' })),
    };
  });
  return { cases, product: (_, id) => products.get(id)! };
}

export function makeScenario(): Scenario {
  const catalog = makeCatalog(1);
  return buildScenario(catalog.cases[0]!, catalog, 'cluster', 1);
}
