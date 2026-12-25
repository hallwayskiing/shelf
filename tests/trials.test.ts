import { Memory } from '../src/app/memory.ts';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { openRunFile, SqliteJournal, SqliteSpendCap } from '../src/adapters/sqlite.ts';
import { planPilot } from '../src/app/pilot.ts';
import { runAll } from '../src/app/pool.ts';
import { runTrials } from '../src/app/trials.ts';
import { NOTHING_SPENT, type Metered } from '../src/domain/metering.ts';
import type { Trip } from '../src/domain/trip.ts';
import { BudgetExceeded, type Buyer, type Predictor } from '../src/ports.ts';
import { makeCatalog } from './support/shop.ts';

let dir: string;
beforeEach(() => void (dir = mkdtempSync(join(tmpdir(), 'shelf-'))));
afterEach(() => rmSync(dir, { recursive: true }));
const open = () => openRunFile(join(dir, 'run.sqlite'));

const costing = (usd: number): Metered => ({ ...NOTHING_SPENT, usd });
const predictor: Predictor = { id: 'p', predict: async () => ({ ...NOTHING_SPENT, chances: {} }) };
const trials = planPilot(makeCatalog(10), { scenarios: 10, seed: 1 });

function buyer(id: string, shop: () => Promise<Trip> = async () => ({ ...NOTHING_SPENT, bought: null, steps: [], turns: 1 })) {
  const counted = { trips: 0 };
  const counting: Buyer = { id, shop: () => (counted.trips++, shop()) };
  return { counted, buyer: counting };
}

describe('a run', () => {
  test('does not repeat finished trials after a restart', async () => {
    const first = buyer('b');
    const partial = await runTrials(trials.slice(0, 12), { ...first, predictor, journal: new SqliteJournal(open()), concurrency: 4 });
    const second = buyer('b');
    const full = await runTrials(trials, { ...second, predictor, journal: new SqliteJournal(open()), concurrency: 4 });
    expect([partial.observations.length, first.counted.trips]).toEqual([12, 12]);
    expect([full.observations.length, second.counted.trips]).toEqual([trials.length, trials.length - 12]);
  });

  test('does not reuse the trials of another buyer', async () => {
    const setup = { predictor, journal: new SqliteJournal(open()), concurrency: 4 };
    await runTrials(trials, { ...buyer('b1'), ...setup });
    const other = buyer('b2');
    await runTrials(trials, { ...other, ...setup });
    expect(other.counted.trips).toBe(trials.length);
  });

  test('stops at the budget and keeps what it has', async () => {
    const db = open();
    const cap = new SqliteSpendCap(db, 1);
    const paid = buyer('b', async () => ({ ...(await cap.run('trip', 0.2, async () => costing(0.1))), bought: null, steps: [], turns: 1 }));
    const results = await runTrials(trials, { ...paid, predictor, journal: new SqliteJournal(db), concurrency: 3 });
    expect(results.stopped).toContain('$1.00');
    expect(results.failures).toEqual([]);
    expect(results.observations.length).toBeGreaterThanOrEqual(6);
    expect(cap.spentUsd()).toBeLessThanOrEqual(1);
  });

  test('records failures and gives up after ten', async () => {
    const broken = buyer('b', () => Promise.reject(new Error('down')));
    const results = await runTrials(trials, { ...broken, predictor, journal: new SqliteJournal(open()), concurrency: 1 });
    expect(results.failures).toHaveLength(10);
    expect(results.stopped).toBe('10 trials failed');
  });
});

describe('the spend cap', () => {
  test('counts parallel calls in full until they return', async () => {
    const cap = new SqliteSpendCap(open(), 1);
    const slow = cap.run('a', 0.7, async () => costing(0.1));
    await expect(cap.run('b', 0.7, async () => costing(0.1))).rejects.toThrow(BudgetExceeded);
    await slow;
    await cap.run('c', 0.7, async () => costing(0.1));
    expect(cap.spentUsd()).toBeCloseTo(0.2);
  });

  test('charges failed calls in full, also after a restart', async () => {
    await expect(new SqliteSpendCap(open(), 1).run('a', 0.7, () => Promise.reject(new Error('down')))).rejects.toThrow('down');
    expect(new SqliteSpendCap(open(), 1).spentUsd()).toBeCloseTo(0.7);
  });
});

test('results come in the order of the items, not in the order they were finished', async () => {
  const { results } = await runAll([30, 1, 10], 3, (ms) => new Promise<number>((done) => setTimeout(() => done(ms), ms)));
  expect(results).toEqual([30, 1, 10]);
});

test('work that is asked for twice at the same time is done once, and failures are not remembered', async () => {
  let done = 0;
  const memory = new Memory({ find: () => undefined, save: () => {} });
  const work = async () => ++done;
  expect(await Promise.all([memory.once('q', work), memory.once('q', work)])).toEqual([1, 1]);
  await expect(memory.once('bad', () => Promise.reject(new Error('down')))).rejects.toThrow('down');
  expect(await memory.once('bad', work)).toBe(2);
});
