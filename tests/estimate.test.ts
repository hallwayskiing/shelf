import { expect, test } from 'vitest';
import { correlation, costRatio, pairedEffect, type Measured } from '../src/domain/estimate.ts';
import { seeded, type Random } from '../src/domain/random.ts';

const pairsOf = (count: number) => Array.from({ length: count / 2 }, () => 2);
/** As in the real pilot: a few large clusters and many single scenarios. */
const PILOT_CLUSTERS = [15, 5, 5, 4, 4, 3, 3, 3, ...pairsOf(8), ...Array.from({ length: 34 }, () => 1)];

/** Paired trips of a buyer whose true lift is known. */
function trips(random: Random, clusterSizes: number[], lift: number): Omit<Measured, 'predicted'>[] {
  return clusterSizes.flatMap((size, cluster) => {
    const clusterAppeal = 0.3 * random();
    return Array.from({ length: size }, () => {
      const before = 0.1 + clusterAppeal + 0.2 * random();
      const after = before + 2 * lift * random();
      const luck = random();
      const luckAfter = random() < 0.8 ? luck : random();
      return { difference: Number(luckAfter < after) - Number(luck < before), cluster: `${cluster}` };
    });
  });
}

// Without a lift, an interval that misses it is a false positive.
test.each([
  { name: 'even clusters, no lift', clusters: pairsOf(100), lift: 0 },
  { name: 'even clusters, a lift', clusters: pairsOf(100), lift: 0.1 },
  { name: 'the uneven clusters of the pilot, no lift', clusters: PILOT_CLUSTERS, lift: 0 },
  { name: 'the uneven clusters of the pilot, a lift', clusters: PILOT_CLUSTERS, lift: 0.1 },
])('intervals contain the truth over many experiments: $name', ({ clusters, lift }) => {
  const random = seeded('simulation', lift, clusters.length);
  const effects = Array.from({ length: 4000 }, () => pairedEffect(trips(random, clusters, lift)));
  const share = effects.filter((e) => e.low <= lift && lift <= e.high).length / effects.length;
  expect(share).toBeGreaterThanOrEqual(0.93);
  expect(Math.abs(effects.reduce((sum, e) => sum + e.estimate, 0) / effects.length - lift)).toBeLessThan(0.004);
});

test('scenarios that share products count as less evidence', () => {
  const apart = Array.from({ length: 40 }, (_, i) => ({ difference: Math.floor(i / 4) % 2, cluster: `${i}` }));
  const together = apart.map((r, i) => ({ ...r, cluster: `${Math.floor(i / 4)}` }));
  expect(pairedEffect(together).se).toBeGreaterThan(1.8 * pairedEffect(apart).se);
});

test('correlation is undefined when nothing varies', () => {
  const rows = (difference: (i: number) => number) =>
    Array.from({ length: 9 }, (_, i) => ({ difference: difference(i), predicted: i, cluster: `${i}` }));
  expect(correlation(rows(() => 0))).toBeUndefined();
  expect(correlation(rows((i) => i))!.rho).toBeCloseTo(1);
});

test('predictions save money only if they are cheap and good', () => {
  expect(costRatio(0.85, 0.0003, 0.0041)).toBeCloseTo(1 / 1.75, 1);
  expect(costRatio(0.85, 0.0003, 0.022)).toBeCloseTo(1 / 2.55, 1);
  expect(costRatio(0, 0.0003, 0.022)).toBe(1);
});
