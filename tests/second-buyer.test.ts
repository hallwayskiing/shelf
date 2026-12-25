import { describe, expect, test } from 'vitest';
import { compare } from '../src/app/analysis.ts';
import { planGaps, RECOVERED, RESTORED } from '../src/app/recovery.ts';
import { renderSecondBuyerReport } from '../src/app/second-buyer-report.ts';
import { planSecondBuyer } from '../src/app/second-buyer.ts';
import { runTrials } from '../src/app/trials.ts';
import { NOTHING_SPENT } from '../src/domain/metering.ts';
import type { FinishedPage } from '../src/domain/proposal.ts';
import { targetOf } from '../src/domain/scenario.ts';
import type { Buyer, Journal } from '../src/ports.ts';
import { makeCatalog } from './support/shop.ts';

const gaps = planGaps(makeCatalog(12), { seed: 1 });
/** The agents repaired every second page and left the others alone. */
const pages: FinishedPage[] = gaps.map(({ scenario, page }, i) => ({ scenario: scenario.id, page: i % 2 === 0 ? targetOf(scenario) : page, isRewritten: i % 2 === 0 }));

/** Buys the target if its page says that it is green. */
function greenBuyer() {
  let trips = 0;
  const buyer: Buyer = {
    id: 'green',
    shop: async (s, shelf) => (trips++, { ...NOTHING_SPENT, turns: 1, steps: [], bought: /green/i.test(JSON.stringify(shelf.find((l) => l.id === s.target))) ? s.target : null }),
  };
  return { buyer, trips: () => trips };
}
const run = (buyer: Buyer) => {
  const saved = new Map<string, unknown>();
  const journal: Journal = { find: <T>(key: string) => saved.get(key) as T | undefined, save: (key, result) => void saved.set(key, result) };
  return runTrials(planSecondBuyer(gaps, pages), { buyer, journal, concurrency: 4 });
};
const facts = { buyer: 'b', from: 'pilot-fake', simulated: true, planned: gaps.length * 3, spentUsd: 0 };

describe('the second buyer', () => {
  test('shops with all three pages, and everything counts', async () => {
    const { observations } = await run(greenBuyer().buyer);
    expect(compare(RESTORED, observations)!.effect).toMatchObject({ estimate: 1, n: gaps.length });
    expect(compare(RECOVERED, observations)!.effect).toMatchObject({ estimate: 0.5, n: gaps.length });
  });

  test('shops only once with a page that the agents left alone', async () => {
    const { buyer, trips } = greenBuyer();
    await run(buyer);
    // The repaired pages of this test equal the originals, so every product has two different pages.
    expect(trips()).toBe(gaps.length * 2);
  });

  test('needs a page for every product', () => {
    expect(() => planSecondBuyer(gaps, pages.slice(1))).toThrow('left no page');
  });

  test('is reported by the two rules', async () => {
    const report = renderSecondBuyerReport(await run(greenBuyer().buyer), pages, facts);
    expect(report).toMatch(/minds the gaps.*pass/);
    expect(report).toMatch(/pages of the agents more often.*pass/);
    expect(report).toContain('The agents reach 50.0%');
    const indifferent: Buyer = { id: 'i', shop: async () => ({ ...NOTHING_SPENT, turns: 1, steps: [], bought: null }) };
    expect(renderSecondBuyerReport(await run(indifferent), pages, facts)).toMatch(/minds the gaps.*FAIL/);
    const empty = renderSecondBuyerReport({ observations: [], failures: [], stopped: 'budget' }, pages, facts);
    expect(empty).toContain('**Incomplete.**');
    for (const page of [report, empty]) expect(page).not.toMatch(/NaN|undefined|Infinity/);
  });
});
