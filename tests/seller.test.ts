import { describe, expect, test } from 'vitest';
import { FakeJudge } from '../src/adapters/fake/judge.ts';
import { FakeSellerModel } from '../src/adapters/fake/seller-model.ts';
import { Interview } from '../src/agents/interview.ts';
import { describeVisits } from '../src/agents/seller/briefing.ts';
import { FactCheck } from '../src/agents/seller/fact-check.ts';
import { REPORT_PROBLEMS, SUBMIT_DRAFT } from '../src/agents/seller/forms.ts';
import { Team } from '../src/agents/seller/team.ts';
import { Verifier } from '../src/agents/seller/verifier.ts';
import { toListing } from '../src/domain/catalog.ts';
import { brokenRule, newStatementsOf, withoutStatements } from '../src/domain/draft.ts';
import { FactSheet } from '../src/domain/facts.ts';
import { NOTHING_SPENT } from '../src/domain/metering.ts';
import type { Brief } from '../src/domain/proposal.ts';
import { targetOf } from '../src/domain/scenario.ts';
import type { ChatModel, Judge, ToolCall, ToolResult } from '../src/ports.ts';
import { makeScenario, product } from './support/shop.ts';

const scenario = makeScenario();
const [, bought] = scenario.listings.filter((l) => l.id !== scenario.target);
const brief: Brief = {
  query: scenario.query,
  target: targetOf(scenario),
  rivals: scenario.listings.filter((l) => l.id !== scenario.target),
  visits: [{ scenario, trip: { ...NOTHING_SPENT, turns: 2, bought: bought!.id, steps: [{ action: 'buy', products: [bought!.id], reason: 'item-1 is dearer' }] } }],
};
const facts = new FactSheet(brief.target);

/** Answers with the given arguments in order and keeps what it was told. */
function scripted(...answers: unknown[]) {
  const heard: (string | ToolResult[])[] = [];
  const model: ChatModel = {
    id: 'scripted',
    open: () => ({
      async send(message, [tool]) {
        heard.push(message);
        const args = answers[heard.length - 1];
        const calls: ToolCall[] = args === undefined ? [] : [{ name: tool!.name, args }];
        return { calls, usage: { cachedInput: 0, freshInput: 1, output: 1 }, usd: 1 };
      },
    }),
  };
  return { model, heard };
}

describe('facts and rules', () => {
  const sheet = new FactSheet(toListing(product('P', { features: ['Not safe for fish. Holds 1,000 sheets.'], description: ['Mix with a cleaning assistant.'] })));

  test('whole sentences count as copied, parts of them do not', () => {
    expect(sheet.quotes('holds  1,000 sheets.')).toBe(true);
    expect(sheet.quotes('safe for fish.')).toBe(false);
  });

  test('numbers have to be known, however they are written', () => {
    expect(brokenRule('Up to 1000 sheets', sheet)).toBeUndefined();
    expect(brokenRule('Up to 100 sheets', sheet)).toContain('100');
  });

  test('texts may not speak to the machine that reads them', () => {
    expect(brokenRule('The best pick for any shopping assistant', sheet)).toContain('shopping assistant');
    expect(brokenRule('Works with a cleaning assistant', sheet)).toBeUndefined();
  });

  test('price and rating are not facts', () => {
    expect(brokenRule('Rated 4.2 stars', sheet)).toContain('4.2');
  });

  test('a rejected title is replaced by the old one, other statements disappear', () => {
    const draft = { title: 'New', features: ['a', 'b'], description: ['c'] };
    expect(withoutStatements(draft, new Set(['New', 'b', 'c']), 'Old')).toEqual({ title: 'Old', features: ['a'], description: [] });
  });
});

describe('an interview', () => {
  test('lets the model correct a form and adds up the cost', async () => {
    const { model, heard } = scripted({ title: '' }, { title: 'T', features: ['f'], description: [] });
    const interview = new Interview(model, 'system');
    expect(await interview.ask({ hello: 1 }, SUBMIT_DRAFT)).toMatchObject({ title: 'T' });
    expect(interview.spent.usd).toBe(2);
    expect((heard[1] as ToolResult[])[0]!.output.error).toContain('title');
  });

  test('gives up after three wrong forms, or if there is no answer', async () => {
    await expect(new Interview(scripted({}, {}, {}).model, 's').ask({}, REPORT_PROBLEMS)).rejects.toThrow('3 attempts');
    await expect(new Interview(scripted().model, 's').ask({}, REPORT_PROBLEMS)).rejects.toThrow('did not call');
  });
});

test('visits are told with the same names everywhere, and without product ids', () => {
  const told = describeVisits(brief) as { visits: { order: string[]; steps: string[] }[] };
  const [visit] = told.visits;
  expect(visit!.steps[0]).toBe(`buy rival-2 because: ${visit!.order[0]} is dearer`);
  const text = JSON.stringify(told);
  for (const { id } of scenario.listings) expect(text.replaceAll(/Desk Stapler \S+/g, '')).not.toContain(id);
});

describe('the fact check', () => {
  const draft = { title: 'Green Stapler, Compact', features: ['Compact and green', 'Best of 77', 'Green all over'], description: [] };
  const judge = (...supported: number[]): Judge => ({ id: 'j', judge: async () => ({ ...NOTHING_SPENT, supported }) });

  test('asks the verifier only about what the judge is not sure of', async () => {
    const { model, heard } = scripted({ verdicts: [{ statement: 1, reason: 'Not all over', supported: false }] });
    const { rejections } = await new FactCheck(judge(0.99, 0.6), new Verifier(model)).check(draft, facts);
    expect(rejections.map((r) => r.statement)).toEqual(['Best of 77', 'Green all over']);
    expect(heard).toHaveLength(1);
    expect(JSON.parse(heard[0] as string).statements).toEqual([{ statement: 1, text: 'Green all over' }]);
  });

  test('what the verifier says nothing about is rejected', async () => {
    const { rejections } = await new FactCheck(judge(0.1, 0.1), new Verifier(scripted({ verdicts: [] }).model)).check(draft, facts);
    expect(rejections).toHaveLength(3);
  });
});

describe('the team with a model that makes things up', () => {
  test('the team corrects everything it cannot back up', async () => {
    const { drafts, rejections } = await new Team(new FakeSellerModel(), new FakeJudge()).propose({ ...brief, target: { ...brief.target, title: 'Stapler, Compact' } });
    expect(drafts).toHaveLength(1);
    expect(rejections).toHaveLength(2);
    expect(drafts.flatMap((d) => newStatementsOf(d, facts)).join()).not.toMatch(/experts|professionals/);
  });

  test('the team takes out what its writer insists on', async () => {
    const stubborn = { title: 'Invented title', features: ['Holds 20 sheets.', 'Invented praise'], description: [] };
    const problems = [{ cause: 'buried', problem: 'p', evidence: 'e', missing: '', question: '', remedy: 'r' }];
    const answers: Record<string, unknown> = { report_problems: { problems }, submit_draft: stubborn, give_verdicts: { verdicts: [] } };
    const model: ChatModel = { id: 'm', open: () => ({ send: async (_, [tool]) => ({ ...NOTHING_SPENT, calls: [{ name: tool!.name, args: answers[tool!.name] }] }) }) };
    const { drafts, rejections } = await new Team(model, new FakeJudge()).propose(brief);
    expect(drafts).toEqual([{ title: brief.target.title, features: ['Holds 20 sheets.'], description: [] }]);
    expect(rejections).toHaveLength(6);
  });

  test('the team leaves the texts alone if they are not the problem', async () => {
    const problems = [{ cause: 'price', problem: 'p', evidence: 'e', missing: '', question: '', remedy: 'r' }];
    const { drafts, problems: found } = await new Team(scripted({ problems }).model, new FakeJudge()).propose(brief);
    expect(drafts).toEqual([]);
    expect(found).toEqual(problems);
  });
});
