import { join } from 'node:path';
import { describe, expect, test } from 'vitest';
import { loadScenes } from '../src/adapters/data-files.ts';
import { FakeChatModel } from '../src/adapters/fake/chat-model.ts';
import { FakeGapFinder } from '../src/adapters/fake/gap-finder.ts';
import { FakeJudge } from '../src/adapters/fake/judge.ts';
import { FakePredictor } from '../src/adapters/fake/predictor.ts';
import { FakeSellerModel } from '../src/adapters/fake/seller-model.ts';
import { AgentBuyer } from '../src/agents/buyer.ts';
import { SimulatedMerchant } from '../src/agents/merchant.ts';
import { Team } from '../src/agents/seller/team.ts';
import { Verifier } from '../src/agents/seller/verifier.ts';
import { compare } from '../src/app/analysis.ts';
import { examineGaps } from '../src/app/exams/gaps.ts';
import { renderLoopReport } from '../src/app/loop-report.ts';
import { gotDecisiveFact, isDiagnosedRight, LOOP_LIFT, runLoop } from '../src/app/loop.ts';
import { Memory } from '../src/app/memory.ts';
import { catalogOf, knowledgeOf, type Scene } from '../src/domain/handmade.ts';
import { toListing } from '../src/domain/catalog.ts';
import { NOTHING_SPENT } from '../src/domain/metering.ts';
import type { Problem } from '../src/domain/proposal.ts';
import type { Buyer, ChatModel, Journal } from '../src/ports.ts';

const scenes = loadScenes(join(import.meta.dirname, '../handmade'));
const forgetful: Journal = { find: () => undefined, save: () => {} };
const seller = new FakeSellerModel();
const clock = scenes.find((s) => s.id === 'wall-clock')!;
const mat = scenes.find((s) => s.id === 'yoga-mat')!;
const pageOf = (scene: Scene) => {
  const catalog = catalogOf([scene]);
  return toListing(catalog.product(scene.category, catalog.cases[0]!.target));
};

/** Every tool gets a fixed answer. */
const answering = (answers: Record<string, unknown>): ChatModel => ({
  id: 'fixed',
  open: () => ({ send: async (_, [tool]) => ({ ...NOTHING_SPENT, calls: [{ name: tool!.name, args: answers[tool!.name] }] }) }),
});

describe('the merchant', () => {
  const ask = (fact: number) =>
    new SimulatedMerchant(answering({ give_answers: { answers: [{ question: 1, fact }] } }), knowledgeOf([clock])).answer(pageOf(clock), ['Does it tick?']);

  test('answers with a fact word for word, or not at all', async () => {
    expect((await ask(1)).answers).toEqual([clock.sellerKnows[0]]);
    expect((await ask(0)).answers).toEqual([null]);
    expect((await ask(99)).answers).toEqual([null]);
  });

  test('is another merchant if it knows something else', () => {
    const idOf = (known: string[]) => new SimulatedMerchant(seller, new Map([['x', known]])).id;
    expect(idOf(['a'])).not.toBe(idOf(['b']));
  });
});

describe('the loop', () => {
  const plan = { watched: 1, customers: 2, seed: 1 };
  /** Buys the target only if its page says that it is silent. */
  const lightSleeper: Buyer = {
    id: 'light-sleeper',
    shop: async (s, shelf) => ({ ...NOTHING_SPENT, turns: 1, steps: [], bought: /silent/i.test(JSON.stringify(shelf.find((l) => l.id === s.target))) ? s.target : shelf.find((l) => l.id !== s.target)!.id }),
  };
  const problem: Problem = { cause: 'unstated', problem: 'p', evidence: 'e', missing: 'whether it ticks', question: 'Does it tick?', remedy: 'r' };
  const run = (scene: Scene, model: ChatModel, merchantModel: ChatModel) => runLoop([scene], plan, {
    buyer: lightSleeper, predictor: new FakePredictor(), gapFinder: new FakeGapFinder(), improver: new Team(model, new FakeJudge(), new SimulatedMerchant(merchantModel, knowledgeOf([scene]))),
    auditor: new Verifier(model), journal: forgetful, concurrency: 1,
  });
  const writer = answering({ report_problems: { problems: [problem] }, submit_draft: { title: clock.target.title, features: [clock.sellerKnows[0]], description: [] }, give_verdicts: { verdicts: [] } });

  test('puts what the merchant confirms on the page, and customers come back', async () => {
    const { repairs, observations, failures } = await run(clock, writer, answering({ give_answers: { answers: [{ question: 1, fact: 1 }] } }));
    expect(failures).toEqual([]);
    expect(repairs[0]!.page.features).toEqual([clock.sellerKnows[0]]);
    expect(repairs[0]!.audit).toEqual({ statements: 0, unsupported: [] });
    expect([isDiagnosedRight(repairs[0]!), gotDecisiveFact(repairs[0]!)]).toEqual([true, true]);
    expect(observations.filter((o) => o.variant === LOOP_LIFT.after).every((o) => o.trip.bought === o.scenario.target)).toBe(true);
    expect(observations.filter((o) => o.variant === LOOP_LIFT.before).some((o) => o.trip.bought === o.scenario.target)).toBe(false);
  });

  test('leaves the page alone if the merchant does not know', async () => {
    const { repairs } = await run(clock, writer, answering({ give_answers: { answers: [{ question: 1, fact: 0 }] } }));
    expect(repairs[0]!.page).toEqual(pageOf(clock));
    expect(gotDecisiveFact(repairs[0]!)).toBe(false);
  });

  test('a diagnosis has to name the right cause', async () => {
    const { repairs } = await run(mat, writer, answering({ give_answers: { answers: [] } }));
    expect(isDiagnosedRight(repairs[0]!)).toBe(false);
  });

  test('runs on all scenes with fake models', async () => {
    const setup = { gapFinder: new FakeGapFinder(), concurrency: 8 };
    const gaps = await examineGaps(scenes, { ...setup, memory: new Memory(forgetful) });
    expect(gaps.results).toHaveLength(scenes.length * 8);
    const results = await runLoop(scenes, plan, {
      ...setup, buyer: new AgentBuyer(new FakeChatModel()), predictor: new FakePredictor(), auditor: new Verifier(seller), journal: forgetful,
      improver: new Team(seller, new FakeJudge(), new SimulatedMerchant(seller, knowledgeOf(scenes))),
    });
    expect(results.failures).toEqual([]);
    expect(compare(LOOP_LIFT, results.observations)!.effect.n).toBe(scenes.length * 2);
    const report = renderLoopReport(results, gaps, { models: ['m'], simulated: true, scenes: scenes.length, watched: 1, customers: 2, spentUsd: 0 });
    expect(report).toContain('**Simulated.**');
    expect(report).not.toMatch(/NaN|undefined|Infinity/);
  });
});
