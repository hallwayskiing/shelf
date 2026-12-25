// Diagnosis, writing and checking by separate agents. What the page lacks is asked from the merchant, and what the check turns
// down goes back to the writer with the reasons.
import { withoutStatements, type Draft, type Rejection } from '../../domain/draft.ts';
import { FactSheet } from '../../domain/facts.ts';
import { addUp, NOTHING_SPENT, type Metered } from '../../domain/metering.ts';
import { CAUSES, type Brief, type Problem, type Proposal } from '../../domain/proposal.ts';
import type { ChatModel, Improver, Judge, Merchant } from '../../ports.ts';
import { Diagnostician } from './diagnostician.ts';
import { FactCheck } from './fact-check.ts';
import { Rewriting } from './rewriter.ts';
import { Verifier } from './verifier.ts';

const PROMPT_VERSION = 3;
const MAX_CORRECTIONS = 2;

/** Without a merchant, whatever the page does not state stays unknown. */
const NOBODY: Merchant = { id: 'nobody', answer: async (_, questions) => ({ ...NOTHING_SPENT, answers: questions.map(() => null) }) };

export class Team implements Improver {
  readonly id: string;
  private readonly model: ChatModel;
  private readonly factCheck: FactCheck;
  private readonly merchant: Merchant;
  constructor(model: ChatModel, judge: Judge, merchant: Merchant = NOBODY) {
    this.model = model;
    this.factCheck = new FactCheck(judge, new Verifier(model));
    this.merchant = merchant;
    this.id = `team-v${PROMPT_VERSION}/${model.id}/${judge.id}/${merchant.id}`;
  }

  async propose(brief: Brief): Promise<Proposal> {
    const { problems, ...diagnosed } = await new Diagnostician(this.model).findProblems(brief);
    const unstated = problems.filter((p) => p.cause === 'unstated');
    const { answers: replies, ...asked } = await this.merchant.answer(brief.target, unstated.map((p) => p.question));
    const answers = unstated.map(({ question }, i) => ({ question, answer: replies[i] ?? null }));
    const spent = addUp(diagnosed, asked);

    // Prices, ratings and open questions are left to the seller. Without a problem for the writer the page stays as it is.
    const isAnswered = (p: Problem) => (replies[unstated.indexOf(p)] ?? null) !== null;
    const forWriter = problems.filter((p) => CAUSES[p.cause].isForWriter || isAnswered(p));
    if (forWriter.length === 0) return { ...spent, problems, answers, drafts: [], rejections: [] };

    const { draft, rejections, ...written } = await this.write(brief, forWriter, answers.flatMap(({ answer }) => answer ?? []));
    return { ...addUp(spent, written), problems, answers, drafts: [draft], rejections };
  }

  private async write({ query, target }: Brief, problems: readonly Problem[], confirmed: readonly string[]): Promise<Metered & { draft: Draft; rejections: Rejection[] }> {
    const facts = new FactSheet(target, confirmed);
    const rewriting = new Rewriting(this.model);
    const rejections: Rejection[] = [];
    let checks = NOTHING_SPENT;
    let draft = await rewriting.write({ search: query, facts, confirmed, problems });
    for (let corrections = 0; ; corrections++) {
      const { rejections: rejected, ...checked } = await this.factCheck.check(draft, facts);
      checks = addUp(checks, checked);
      rejections.push(...rejected);
      if (rejected.length === 0) break;
      if (corrections === MAX_CORRECTIONS) {
        draft = withoutStatements(draft, new Set(rejected.map((r) => r.statement)), target.title);
        break;
      }
      draft = await rewriting.correct(rejected);
    }
    return { ...addUp(rewriting.spent, checks), draft, rejections };
  }
}
