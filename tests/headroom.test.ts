import { expect, test } from 'vitest';
import { FakePredictor } from '../src/adapters/fake/predictor.ts';
import { renderHeadroomReport } from '../src/app/headroom-report.ts';
import { HEADROOM, planHeadroom } from '../src/app/headroom.ts';
import { runTrials } from '../src/app/trials.ts';
import { NOTHING_SPENT } from '../src/domain/metering.ts';
import { targetOf } from '../src/domain/scenario.ts';
import type { Buyer } from '../src/ports.ts';
import { makeCatalog } from './support/shop.ts';

const NEW_TITLE = 'Lime Stapler';
const catalog = makeCatalog(3);
const titles = new Map([['q0', NEW_TITLE], ['q1', NEW_TITLE]]);
const trials = planHeadroom(catalog, titles, { customers: 2, seed: 1 });

test('changes only the title, and only for the cases that have a new one', () => {
  expect(trials).toHaveLength(2 * 2 * 2);
  for (const { scenario, variant, shelf } of trials) {
    const target = targetOf(scenario);
    const expected = variant === HEADROOM.after ? { ...target, title: NEW_TITLE } : target;
    expect(shelf).toEqual(scenario.listings.map((l) => (l.id === target.id ? expected : l)));
  }
});

test('refuses titles that belong to no case', () => {
  expect(() => planHeadroom(catalog, new Map([['nowhere', NEW_TITLE]]), { customers: 1, seed: 1 })).toThrow('no case');
});

test('passes only if customers clearly choose the item more often', async () => {
  const reportFor = async (liked: RegExp) => {
    const buyer: Buyer = {
      id: 'b',
      shop: async (s, shelf) => ({ ...NOTHING_SPENT, turns: 1, steps: [], bought: shelf.find((l) => l.id === s.target && liked.test(l.title))?.id ?? null }),
    };
    const results = await runTrials(trials, { buyer, predictor: new FakePredictor(), journal: { find: () => undefined, save: () => {} }, concurrency: 2 });
    return renderHeadroomReport(results, { buyer: buyer.id, simulated: false, planned: trials.length, spentUsd: 0 });
  };
  expect(await reportFor(/Lime/)).toMatch(/interval above 0.*pass/);
  expect(await reportFor(/Stapler/)).toMatch(/interval above 0.*FAIL/);
});
