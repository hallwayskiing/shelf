// What the reports have in common.
import { proportion, type Effect } from '../domain/estimate.ts';
import type { Proposal } from '../domain/proposal.ts';
import { funnels, type ComparisonResult } from './analysis.ts';
import { percent, points, table } from './markdown.ts';
import type { PageRepair } from './page-repair.ts';
import type { Observation } from './trials.ts';

type Section = string | false | undefined;

/** Leaves out the sections that do not apply. */
export const pageOf = (sections: readonly Section[]): string => `${sections.filter((s) => typeof s === 'string').join('\n\n')}\n`;

export const simulatedNote = (simulated: boolean, whom: string): Section =>
  simulated && `**Simulated.** No model was called. The numbers only show that the pipeline works and say nothing about real ${whom}.`;
export const incompleteNote = (stopped: string | undefined): Section =>
  stopped !== undefined && `**Incomplete.** The run stopped early: ${stopped}. Run the same command again to continue.`;

export const verdict = (passed: boolean | undefined): string => (passed === undefined ? 'not enough data' : passed ? 'pass' : 'FAIL');

export const differenceOf = ({ estimate, low, high }: Effect): string => `${points(estimate)} [${points(low)}, ${points(high)}]`;
/** Comparison, pairs with the number of clusters, both rates and the difference. */
export const effectRow = ({ name, effect, rateBefore, rateAfter }: ComparisonResult): string[] =>
  [name, `${effect.n} (${effect.clusters})`, percent(rateBefore), percent(rateAfter), differenceOf(effect)];
export const effectTable = (results: readonly (ComparisonResult | undefined)[]): string =>
  table(['Comparison', 'Pairs', 'Before', 'After', 'Difference'], results.flatMap((r) => (r ? [effectRow(r)] : [])));

/** version: what the first column is called. */
export const funnelTable = (version: string, observations: readonly Observation[]): string =>
  table([version, 'Trips', 'Opened', 'Compared', 'Bought', 'Left without buying'],
    funnels(observations).map((f) => [f.variant, `${f.trips}`, percent(f.opened), percent(f.compared), percent(f.bought), percent(f.leftWithoutBuying)]));

/** Items for which the answer is undefined do not count. */
export function countOf<T>(items: readonly T[], holds: (item: T) => boolean | undefined): { share: number | undefined; text: string } {
  const known = items.map(holds).filter((x) => x !== undefined);
  if (known.length === 0) return { share: undefined, text: 'n/a' };
  const { share, low, high } = proportion(known.filter(Boolean).length, known.length);
  return { share, text: `${known.filter(Boolean).length} of ${known.length} (${percent(share)}, 95% interval ${percent(low)} to ${percent(high)})` };
}
export const atLeast = (share: number | undefined, mark: number): string => verdict(share === undefined ? undefined : share >= mark);
export const atMost = (share: number | undefined, mark: number): string => verdict(share === undefined ? undefined : share <= mark);

/** What the agents did with one page, as lines of a list. */
export const describeProposal = ({ problems, answers, drafts, rejections }: Proposal, { page, audit }: PageRepair): string[] => [
  ...problems.map((p) => `- Diagnosis: ${p.cause}. ${p.problem}`),
  ...answers.map(({ question, answer }) => `- Asked: ${question} Answer: ${answer ?? 'not known'}`),
  `- ${drafts.length > 0 ? `New title: ${page.title}` : 'The page was left as it is.'}`,
  ...rejections.map((r) => `- Rejected: "${r.statement}" ${r.reason}`),
  ...audit.unsupported.map((r) => `- Unsupported in the end: "${r.statement}" ${r.reason}`),
];

/** head: names of the columns, the last of which holds the message. */
export const failureSections = (head: string[], rows: readonly string[][]): Section[] =>
  rows.length === 0 ? [] : ['## Failures', table(head, rows.map((row) => row.map((cell) => cell.replace(/\s+/g, ' ').replaceAll('|', '\\|').slice(0, 200))))];
