import { describe, expect, test } from 'vitest';
import { FakeChatModel } from '../src/adapters/fake/chat-model.ts';
import { FakeJudge } from '../src/adapters/fake/judge.ts';
import { FakePredictor } from '../src/adapters/fake/predictor.ts';
import { FakeSellerModel } from '../src/adapters/fake/seller-model.ts';
import { AgentBuyer } from '../src/agents/buyer.ts';
import { SimulatedMerchant } from '../src/agents/merchant.ts';
import { Team } from '../src/agents/seller/team.ts';
import { Verifier } from '../src/agents/seller/verifier.ts';
import { compare } from '../src/app/analysis.ts';
import { Memory } from '../src/app/memory.ts';
import { ATTRIBUTE, planPilot } from '../src/app/pilot.ts';
import { renderRecoveryReport } from '../src/app/recovery-report.ts';
import { knowledgeOfSellers, planGaps, readForGaps, recover, RECOVERED, RESTORED, STEPS } from '../src/app/recovery.ts';
import { targetOf } from '../src/domain/scenario.ts';
import { NOTHING_SPENT } from '../src/domain/metering.ts';
import type { NeedAnswer } from '../src/domain/need.ts';
import type { GapFinder, Improver, Journal } from '../src/ports.ts';
import { makeCatalog } from './support/shop.ts';

const forgetful: Journal = { find: () => undefined, save: () => {} };
const catalog = makeCatalog(12);
const plan = { seed: 1 };
const gaps = planGaps(catalog, plan);
const seller = new FakeSellerModel();

/** Sees a gap wherever the word "green" is missing. */
const sharp: GapFinder = { id: 'sharp', read: async (_, page) => ({ ...NOTHING_SPENT, answer: /green/i.test(JSON.stringify(page)) ? 'met' : 'unstated' }) };
const always = (answer: NeedAnswer): GapFinder => ({ id: answer, read: async () => ({ ...NOTHING_SPENT, answer }) });
const readWith = (gapFinder: GapFinder) => readForGaps(gaps, { memory: new Memory(forgetful), gapFinder, concurrency: 4 });
const team = new Team(seller, new FakeJudge(), new SimulatedMerchant(seller, knowledgeOfSellers(catalog)));
const recoverAll = async (gapFinder: GapFinder, improver: Improver = team) => recover((await readWith(gapFinder)).results, { watched: 1, seed: 1 }, {
  catalog, buyer: new AgentBuyer(new FakeChatModel()), predictor: new FakePredictor(), auditor: new Verifier(seller), journal: forgetful, concurrency: 4, improver,
});
const facts = { models: ['m'], simulated: true, planned: gaps.length, watched: 1, spentUsd: 0 };

test('the pages and customers are those of the pilot, so that paid trips can be used again', () => {
  const pilot = planPilot(catalog, plan).filter((t) => t.variant === ATTRIBUTE.before);
  expect(gaps.map((g) => g.scenario)).toEqual(pilot.map((t) => t.scenario));
  expect(gaps.map((g) => g.page)).toEqual(pilot.map((t) => t.shelf.find((l) => l.id === t.scenario.target)));
});

test('the merchant knows what was deleted, and the page does not say it', () => {
  const knowledge = knowledgeOfSellers(catalog);
  for (const { scenario, page } of gaps) {
    expect(knowledge.get(scenario.target)).toContain('A fresh green color.');
    expect(JSON.stringify(page)).not.toMatch(/green/i);
    expect(targetOf(scenario).title).toBe('Green Stapler, Compact');
  }
});

describe('the recovery', () => {
  test('brings the attribute back, and customers with it', async () => {
    const { recoveries, observations, failures } = await recoverAll(sharp);
    expect(failures).toEqual([]);
    const passedOver = recoveries.filter((r) => r.repair?.proposal);
    expect(passedOver.length).toBeGreaterThan(0);
    for (const holds of Object.values(STEPS)) expect(passedOver.every(holds)).toBe(true);
    expect(compare(RECOVERED, observations)!.effect.estimate).toBeGreaterThan(0);
    expect(compare(RESTORED, observations)!.effect.n).toBe(gaps.length);
  });

  test('pages without a gap are left alone, but still count', async () => {
    const { recoveries, observations } = await recoverAll(always('met'));
    expect(recoveries.every((r) => r.repair === undefined)).toBe(true);
    expect(compare(RECOVERED, observations)!.effect).toMatchObject({ estimate: 0, n: gaps.length });
  });

  test('the agents never see the customers that are compared', async () => {
    const seen = new Set<string>();
    const spy: Improver = { id: 'spy', propose: (brief) => (brief.visits.forEach((v) => seen.add(v.scenario.id)), team.propose(brief)) };
    const { observations } = await recoverAll(sharp, spy);
    expect(seen.size).toBeGreaterThan(0);
    expect(observations.filter((o) => seen.has(o.scenario.id))).toEqual([]);
  });

  test('gives a report, also when only the gap finder was run or nothing came out', async () => {
    const readings = await readWith(sharp);
    const report = renderRecoveryReport(readings, await recoverAll(sharp), facts);
    expect(report).toContain(`${gaps.length} of ${gaps.length} (100.0%`);
    expect(report).toContain('(deleted: green)');
    const partial = renderRecoveryReport(readings, undefined, facts);
    expect(partial).toContain('Only the gap finder was run');
    const empty = renderRecoveryReport({ results: [], failures: [], stopped: 'budget' }, { recoveries: [], observations: [], failures: [] }, facts);
    expect(empty).toContain('**Incomplete.**');
    for (const page of [report, partial, empty]) expect(page).not.toMatch(/NaN|undefined|Infinity/);
  });
});
