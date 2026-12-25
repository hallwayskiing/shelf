import { expect, test } from 'vitest';
import { FakePredictor } from '../src/adapters/fake/predictor.ts';
import { calibrate } from '../src/app/calibration.ts';
import { NOTHING_SPENT } from '../src/domain/metering.ts';
import { seeded } from '../src/domain/random.ts';
import type { Scenario } from '../src/domain/scenario.ts';
import type { Buyer } from '../src/ports.ts';
import { makeCatalog } from './support/shop.ts';

const catalog = makeCatalog(40);
const plan = { experiments: 60, scenarios: 40, seed: 1 };
const buyerWho = (buys: (s: Scenario) => boolean): Buyer => ({
  id: 'b', shop: async (s) => ({ ...NOTHING_SPENT, turns: 1, steps: [], bought: buys(s) ? s.target : null }),
});
const calibrateWith = (buyer: Buyer) => calibrate(catalog, plan, { buyer, predictor: new FakePredictor(), concurrency: 1 });

test('customers who choose by chance rarely look like a difference', async () => {
  const { falsePositives, averageDifference } = await calibrateWith(buyerWho((s) => seeded('coin', s.id)() < 0.4));
  expect(falsePositives.n).toBe(60);
  expect(falsePositives.share).toBeLessThan(0.15);
  expect(averageDifference).not.toBe(0);
  expect(Math.abs(averageDifference)).toBeLessThan(0.05);
});

test('groups that do differ are noticed, so a low count is no accident', async () => {
  const { falsePositives } = await calibrateWith(buyerWho((s) => seeded('coin', s.id)() < (s.id.endsWith('-2') ? 0.8 : 0.3)));
  expect(falsePositives.share).toBeGreaterThan(0.9);
});
