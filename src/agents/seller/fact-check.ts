// Three checks, the cheapest first: rules, then the quick judge, then the verifier for what the judge is not sure about.
import { brokenRule, newStatementsOf, type Draft, type Rejection } from '../../domain/draft.ts';
import type { FactSheet } from '../../domain/facts.ts';
import { addUp, NOTHING_SPENT, type Metered } from '../../domain/metering.ts';
import type { Judge } from '../../ports.ts';
import type { Verifier } from './verifier.ts';

/** Above this the judge is believed without asking the verifier. */
const SURE = 0.95;

export class FactCheck {
  readonly id: string;
  private readonly judge: Judge;
  private readonly verifier: Verifier;
  constructor(judge: Judge, verifier: Verifier) {
    this.judge = judge;
    this.verifier = verifier;
    this.id = `${judge.id}/${SURE}/${verifier.id}`;
  }

  async check(draft: Draft, facts: FactSheet): Promise<Metered & { rejections: Rejection[] }> {
    const broken: Rejection[] = [];
    const open: string[] = [];
    for (const statement of newStatementsOf(draft, facts)) {
      const reason = brokenRule(statement, facts);
      if (reason) broken.push({ statement, reason });
      else open.push(statement);
    }
    if (open.length === 0) return { ...NOTHING_SPENT, rejections: broken };

    const { supported, ...judged } = await this.judge.judge(facts, open);
    const { rejections, ...verified } = await this.verifier.check(facts, open.filter((_, i) => !(supported[i]! >= SURE)));
    return { ...addUp(judged, verified), rejections: [...broken, ...rejections] };
  }
}
