import { expect, test } from 'vitest';
import { FakeChatModel } from '../src/adapters/fake/chat-model.ts';
import { FakePredictor } from '../src/adapters/fake/predictor.ts';
import { AgentBuyer } from '../src/agents/buyer.ts';
import { compare } from '../src/app/analysis.ts';
import { renderPilotReport } from '../src/app/pilot-report.ts';
import { ATTRIBUTE, planPilot, PRICE_CUT } from '../src/app/pilot.ts';
import { runTrials } from '../src/app/trials.ts';
import type { Journal } from '../src/ports.ts';
import { makeCatalog } from './support/shop.ts';

const forgetful: Journal = { find: () => undefined, save: () => {} };
const facts = { buyer: 'b', predictor: 'p', simulated: true, planned: 240, spentUsd: 0 };

test('the whole pilot runs with fake models and finds what the fake buyer likes', async () => {
  const trials = planPilot(makeCatalog(60), { seed: 1 });
  expect(trials).toHaveLength(240);
  const results = await runTrials(trials, { buyer: new AgentBuyer(new FakeChatModel()), predictor: new FakePredictor(), journal: forgetful, concurrency: 8 });
  expect(results.failures).toEqual([]);
  expect(compare(ATTRIBUTE, results.observations)!.effect.low).toBeGreaterThan(0);
  expect(compare(PRICE_CUT, results.observations)!.effect.estimate).toBeGreaterThanOrEqual(0);
  const report = renderPilotReport(results, facts);
  expect(report).toContain('**Simulated.**');
  expect(report).not.toMatch(/NaN|undefined|Infinity/);
});

test('a run without any results still gives a report', () => {
  const report = renderPilotReport({ observations: [], failures: [], stopped: 'budget' }, facts);
  expect(report).toContain('**Incomplete.**');
  expect(report.match(/not enough data/g)).toHaveLength(3);
  expect(report).not.toMatch(/NaN|undefined|Infinity/);
});
