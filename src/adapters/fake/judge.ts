import type { FactSheet } from '../../domain/facts.ts';
import type { Metered } from '../../domain/metering.ts';
import type { Judge } from '../../ports.ts';
import { costOf } from '../pricing.ts';

/** Goes by the share of known words. */
export class FakeJudge implements Judge {
  readonly id = 'fake-v1';

  async judge(facts: FactSheet, statements: readonly string[]): Promise<Metered & { supported: number[] }> {
    const usage = { cachedInput: 0, freshInput: Math.round(JSON.stringify([facts.facts, statements]).length / 4), output: 0 };
    return { supported: statements.map((s) => facts.shareOfKnownWords(s)), usage, usd: costOf('gemini-decision-2', usage) };
  }
}
