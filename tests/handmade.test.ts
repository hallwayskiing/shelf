import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadScenes } from '../src/adapters/data-files.ts';
import { FakePredictor } from '../src/adapters/fake/predictor.ts';
import { renderRepairsReport } from '../src/app/repairs-report.ts';
import { planRepairs } from '../src/app/repairs.ts';
import { runTrials } from '../src/app/trials.ts';
import { brokenRulesOf, catalogOf, meetsNeed } from '../src/domain/handmade.ts';
import { NOTHING_SPENT } from '../src/domain/metering.ts';
import { describeCustomer } from '../src/domain/persona.ts';
import { targetOf } from '../src/domain/scenario.ts';
import type { Buyer } from '../src/ports.ts';

const scenes = loadScenes(join(import.meta.dirname, '../handmade'));
const trials = planRepairs(scenes, { customers: 2, seed: 1 });

describe('the handmade scenes', () => {
  test.each(scenes.map((s) => [s.id, s] as const))('%s keeps the rules', (_, scene) => {
    expect(brokenRulesOf(scene)).toEqual([]);
  });

  test('breaking a rule is noticed', () => {
    const scene = scenes.find((s) => s.cause === 'unstated')!;
    expect(brokenRulesOf({ ...scene, rivals: scene.rivals.slice(1) })).toContain(`${scene.id}: the shelf does not hold 8 items`);
    expect(brokenRulesOf({ ...scene, target: { ...scene.target, price: 500 } })).toContain(`${scene.id}: the price of the target does not fit the cause`);
    expect(brokenRulesOf({ ...scene, fix: { ...scene.fix, title: 'Lasts 9999 years' } })).toContain(`${scene.id}: the repaired page contains a number that is no fact`);
  });

  test('customers state their need, and nothing gives away which item is meant', () => {
    for (const { scenario, shelf } of trials) {
      const scene = scenes.find((s) => s.query === scenario.query)!;
      expect(describeCustomer(scenario.query, scenario.persona)).toContain(scene.need);
      expect(JSON.stringify(shelf)).not.toMatch(/meetsNeed|sellerKnows/);
    }
  });

  test('knows which items suit the customer', () => {
    const [scene] = scenes;
    const { cases } = catalogOf([scene!]);
    expect(meetsNeed(scene!, cases[0]!.target)).toBe(true);
    expect(meetsNeed(scene!, `${scene!.id}-rival-1`)).toBe(scene!.rivals[0]!.meetsNeed);
  });
});

describe('trying out the scenes', () => {
  const reportFor = async (buysRepaired: boolean) => {
    const buyer: Buyer = {
      id: 'b',
      shop: async (s, shelf) => ({ ...NOTHING_SPENT, turns: 1, steps: [], bought: buysRepaired && !shelf.includes(targetOf(s)) ? s.target : null }),
    };
    const results = await runTrials(trials, { buyer, predictor: new FakePredictor(), journal: { find: () => undefined, save: () => {} }, concurrency: 4 });
    return renderRepairsReport(scenes, results, { buyer: 'b', simulated: false, planned: trials.length, spentUsd: 0 });
  };

  test('passes if repairs win customers, and fails if they do not', async () => {
    expect(await reportFor(true)).toMatch(/interval above 0.*pass/);
    expect(await reportFor(false)).toMatch(/interval above 0.*FAIL/);
  });
});
