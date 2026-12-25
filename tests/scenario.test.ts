import { expect, test } from 'vitest';
import type { Case } from '../src/domain/catalog.ts';
import { clustersOf } from '../src/domain/clusters.ts';
import { buildScenario, targetOf } from '../src/domain/scenario.ts';
import { priceTimes, withoutAttribute, withoutUnrelated } from '../src/domain/variants.ts';
import { leavesGap, removeWord, wordsOf } from '../src/domain/words.ts';
import { makeCatalog, makeScenario } from './support/shop.ts';

const targetIn = (shelf: { id: string }[] | undefined) => shelf!.find((l) => l.id === 'T0')!;

test('a scenario depends on nothing but the case and the seed', () => {
  const catalog = makeCatalog(20);
  const build = (seed: number) => catalog.cases.map((c) => buildScenario(c, catalog, 'x', seed));
  expect(build(1)).toEqual(build(1));
  expect(build(1)).not.toEqual(build(2));
});

test('versions change the target only, and leave it in its place', () => {
  const s = makeScenario();
  for (const variant of [priceTimes(0.8), withoutAttribute, withoutUnrelated]) {
    const shelf = variant.shelf(s)!;
    expect(shelf.map((l) => l.id)).toEqual(s.listings.map((l) => l.id));
    expect(shelf.filter((l, i) => l !== s.listings[i]).map((l) => l.id)).toEqual([s.target]);
  }
  expect(targetIn(priceTimes(0.8).shelf(s))).toEqual({ ...targetOf(s), price: 8 });
});

test('the attribute asked for disappears from every part of the listing', () => {
  const s = makeScenario();
  expect(targetIn(withoutAttribute.shelf(s))).toMatchObject({
    title: 'Stapler, Compact', features: ['Holds 20 sheets.'], description: ['A small stapler. It lasts.'], attributes: { Material: 'Metal' },
  });
});

test('the control leaves out about as much, but keeps the attribute', () => {
  const s = makeScenario();
  const length = (l: unknown) => JSON.stringify(l).length;
  const control = targetIn(withoutUnrelated.shelf(s));
  expect(control).toMatchObject({ title: 'Green Stapler', attributes: { Color: 'Green' } });
  expect(control).toMatchObject({ features: ['A fresh green color.', 'Green all over.'], description: ['It is green.'] });
  expect(Math.abs(length(control) - length(targetIn(withoutAttribute.shelf(s))))).toBeLessThan(0.1 * length(targetOf(s)));
});

test('there is no control if the listing has too little other text', () => {
  const s = makeScenario();
  const terse = { ...targetOf(s), features: ['A green stapler with a green lid, a green base and green staples.'], description: [], attributes: {} };
  expect(withoutUnrelated.shelf({ ...s, listings: [terse, ...s.listings.filter((l) => l.id !== s.target)] })).toBeUndefined();
});

test('there is no such version without an attribute', () => {
  expect(withoutAttribute.shelf({ ...makeScenario(), attribute: null })).toBeUndefined();
});

test('words', () => {
  expect([...wordsOf('Pens, 0.38mm glass')]).toEqual(['pen', '0.38mm', 'glass']);
  expect(removeWord('Pen, 0.38mm, (Blue)', '0.38mm')).toBe('Pen, (Blue)');
  expect(['Red & Green Stapler', '2-Green Stapler', 'Green Stapler, Compact'].map((title) => leavesGap(title, 'green'))).toEqual([true, true, false]);
});

test('scenarios are in one cluster if a chain of shared products connects them', () => {
  const c = (id: string, ...products: string[]) => ({ id, candidates: products.map((p) => ({ id: p, label: 'E' })) }) as Case;
  const clusters = clustersOf([c('a', '1', '2'), c('b', '3', '4'), c('c', '2', '3'), c('d', '5')]);
  expect(clusters.get('a')).toBe(clusters.get('b'));
  expect(clusters.get('a')).toBe(clusters.get('c'));
  expect(clusters.get('d')).not.toBe(clusters.get('a'));
});
