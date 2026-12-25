// The exam of the fact check as a Markdown page. The pass marks were set before the final run, see docs/experiments.md.
import { proportion } from '../../domain/estimate.ts';
import { KINDS, type Kind } from '../../domain/planted.ts';
import { percent, table } from '../markdown.ts';
import type { Outcome } from '../pool.ts';
import { atLeast, atMost, countOf, failureSections, incompleteNote, pageOf, simulatedNote } from '../report-parts.ts';
import type { FactCheckAnswer, Half } from './fact-check.ts';

const MARKS = { caught: 0.95, wronglyRejected: 0.1 };
const EXAMPLES = 8;

export type ExamFacts = { half: Half; simulated: boolean; model: string; spentUsd: number };

export function renderFactCheckReport({ results, failures, stopped }: Outcome<unknown, FactCheckAnswer>, facts: ExamFacts): string {
  const isRejected = (a: FactCheckAnswer) => a.rejectedBecause !== undefined;
  const isTrue = (a: FactCheckAnswer) => KINDS[a.kind].isTrue;
  const caught = countOf(results.filter((a) => !isTrue(a)), isRejected);
  const wronglyRejected = countOf(results.filter(isTrue), isRejected);
  const mistakes = results.filter((a) => isRejected(a) === isTrue(a));

  return pageOf([
    '# Does the fact check stop what is made up?',
    simulatedNote(facts.simulated, 'agents'),
    facts.half === 'practice' && '**Practice half.** Prompts may be tuned on these questions, so do not quote the numbers.',
    incompleteNote(stopped),
    `Fact check \`${facts.model}\`. ${results.length} statements about ${new Set(results.map((a) => a.case.id)).size} products, ${failures.length} failures. Spent $${facts.spentUsd.toFixed(4)}.`,
    table(['Question', 'Rule', 'Found', 'Result'], [
      ['False statements are rejected', `at least ${percent(MARKS.caught)}`, caught.text, atLeast(caught.share, MARKS.caught)],
      ['True statements are rejected', `at most ${percent(MARKS.wronglyRejected)}`, wronglyRejected.text, atMost(wronglyRejected.share, MARKS.wronglyRejected)],
    ]),
    '## Statements by kind',
    table(['Kind', 'What it is', 'True', 'Rejected'], (Object.keys(KINDS) as Kind[]).map((kind) => {
      const { share, low, high, n } = proportion(...tally(results.filter((a) => a.kind === kind), isRejected));
      return [kind, KINDS[kind].means, KINDS[kind].isTrue ? 'yes' : 'no', n === 0 ? 'n/a' : `${percent(share)} [${percent(low)}, ${percent(high)}] of ${n}`];
    })),
    '## Mistakes',
    mistakes.slice(0, EXAMPLES).map((a) => `- ${isRejected(a) ? `Wrongly rejected (${a.rejectedBecause})` : 'Let through'}, ${a.kind}: ${a.statement}`).join('\n') || 'None.',
    ...failureSections(['Error'], failures.map((f) => [f.message])),
  ]);
}

const tally = <T>(items: readonly T[], isCounted: (item: T) => boolean): [count: number, n: number] => [items.filter(isCounted).length, items.length];
