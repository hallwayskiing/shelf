import { describe, expect, test } from 'vitest';
import { FakeJudge } from '../src/adapters/fake/judge.ts';
import { FakeSellerModel } from '../src/adapters/fake/seller-model.ts';
import { FactCheck } from '../src/agents/seller/fact-check.ts';
import { Verifier } from '../src/agents/seller/verifier.ts';
import { examineFactCheck, planFactCheck, type FactCheckAnswer } from '../src/app/exams/fact-check.ts';
import { renderFactCheckReport } from '../src/app/exams/fact-check-report.ts';
import { Memory } from '../src/app/memory.ts';
import { toListing } from '../src/domain/catalog.ts';
import { proportion } from '../src/domain/estimate.ts';
import { FactSheet } from '../src/domain/facts.ts';
import { KINDS, plantStatements, type Kind } from '../src/domain/planted.ts';
import { seeded } from '../src/domain/random.ts';
import { makeCatalog, product } from './support/shop.ts';

const catalog = makeCatalog(40);
const newMemory = () => new Memory({ find: () => undefined, save: () => {} });

test('the practice half and the final half have no case in common', () => {
  const [practice, final] = (['practice', 'final'] as const).map((half) => planFactCheck(catalog, half).map((c) => c.id));
  expect(new Set([...practice!, ...final!]).size).toBe(40);
  expect(practice!.length + final!.length).toBe(40);
});

describe('planted statements', () => {
  const target = toListing(product('T', {
    title: 'Red Stapler', details: { Color: 'Red', 'Item Weight': '9 ounces', Material: 'Iron' },
    features: ['Holds twenty sheets of paper', 'Opens flat for pinning boards', 'Rubber base protects the table', 'Click to buy this fine stapler now'],
  }));
  const rival = toListing(product('R', { details: { Color: 'Blue', Material: 'Metal' }, features: ['Runs quietly on four batteries'] }));
  const facts = new FactSheet(target);
  const plant = (seed: number) => Object.fromEntries(plantStatements(target, facts, [rival], seeded(seed)).map((p) => [p.kind, p.statement]));

  test('come in five kinds, none of them a copy of a fact', () => {
    const planted = plant(1);
    expect(planted).toMatchObject({ 'wrong value': 'The color is Blue.', borrowed: 'Runs quietly on four batteries' });
    expect(Object.keys(planted)).toEqual(['restated', 'combined', 'wrong value', 'borrowed', 'embellished']);
    for (const statement of Object.values(planted)) expect(facts.quotes(statement)).toBe(false);
  });

  test('never use sales talk, or a value that may be true as well', () => {
    const all = Array.from({ length: 30 }, (_, i) => Object.values(plant(i))).flat().join('\n');
    expect(all).not.toMatch(/Click|Metal/);
  });
});

test('the fact check exam pairs every statement with its verdict', async () => {
  const factCheck = new FactCheck(new FakeJudge(), new Verifier(new FakeSellerModel()));
  const { results, failures } = await examineFactCheck(catalog, planFactCheck(catalog, 'practice'), { memory: newMemory(), factCheck, seed: 1, concurrency: 4 });
  expect(failures).toEqual([]);
  expect(results.length).toBeGreaterThan(0);
  for (const { kind, rejectedBecause } of results) expect(rejectedBecause === undefined).toBe(kind === 'restated' || kind === 'combined');
});

describe('the report of the exam', () => {
  const facts = { half: 'final', simulated: false, model: 'm', spentUsd: 0 } as const;
  const answers = (isRejected: (isTrue: boolean) => boolean): FactCheckAnswer[] => Object.entries(KINDS).map(([kind, { isTrue }]) => (
    { kind: kind as Kind, statement: `A ${kind} statement`, case: catalog.cases[0]!, rejectedBecause: isRejected(isTrue) ? 'No basis' : undefined }));
  const render = (results: FactCheckAnswer[]) => renderFactCheckReport({ results, failures: [] }, facts);

  test('passes a check that is always right', () => {
    const report = render(answers((isTrue) => !isTrue));
    expect(report).toMatch(/False statements are rejected.*100\.0%.*pass/);
    expect(report).toMatch(/True statements are rejected.*0\.0%.*pass/);
    expect(report).toContain('None.');
  });

  test('fails a check that says the same about everything, and lists its mistakes', () => {
    expect(render(answers(() => false))).toMatch(/False statements are rejected.*FAIL[^]*Let through, borrowed/);
    expect(render(answers(() => true))).toMatch(/True statements are rejected.*FAIL[^]*Wrongly rejected/);
  });

  test('says so if nothing was checked', () => {
    expect(render([])).toContain('not enough data');
    expect(render([])).not.toMatch(/NaN|undefined|Infinity/);
  });
});

test('the interval of a share stays within 0 and 1', () => {
  expect(proportion(0, 0)).toMatchObject({ low: 0, high: 1 });
  expect(proportion(50, 50)).toMatchObject({ share: 1 });
  expect(proportion(50, 50).high).toBeCloseTo(1);
  expect(proportion(50, 50).low).toBeCloseTo(0.929, 3);
  expect(proportion(5, 10).low).toBeCloseTo(0.237, 3);
});
