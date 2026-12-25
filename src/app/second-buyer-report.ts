// The second buyer as a Markdown page. The rules were set before the paid run, see docs/experiments.md.
import type { FinishedPage } from '../domain/proposal.ts';
import { compare } from './analysis.ts';
import { percent, table } from './markdown.ts';
import { RECOVERED, RESTORED } from './recovery.ts';
import { differenceOf, effectTable, failureSections, funnelTable, incompleteNote, pageOf, simulatedNote, verdict } from './report-parts.ts';
import type { TrialResults } from './trials.ts';

type RunFacts = { buyer: string; from: string; simulated: boolean; planned: number; spentUsd: number };

export function renderSecondBuyerReport({ observations, failures, stopped }: TrialResults, pages: readonly FinishedPage[], facts: RunFacts): string {
  const [byAgents, whole] = [compare(RECOVERED, observations), compare(RESTORED, observations)];
  const rewritten = new Set(pages.filter((p) => p.isRewritten).map((p) => p.scenario));
  const amongRewritten = observations.filter((o) => rewritten.has(o.scenario.id));

  return pageOf([
    '# Do the repaired pages also help with another buyer model?',
    simulatedNote(facts.simulated, 'buyers'),
    incompleteNote(stopped),
    `Buyer \`${facts.buyer}\`, pages from \`${facts.from}\`. ${observations.length} of ${facts.planned} trials finished, ${failures.length} failed. Spent $${facts.spentUsd.toFixed(4)}.`,
    '## Go or no-go',
    table(['Question', 'Rule', 'Found', 'Result'], [
      ['This buyer minds the gaps: it chooses the original pages more often', 'interval above 0', whole ? differenceOf(whole.effect) : 'n/a', verdict(whole && whole.effect.low > 0)],
      ['This buyer chooses the pages of the agents more often', 'interval above 0', byAgents ? differenceOf(byAgents.effect) : 'n/a', verdict(byAgents && byAgents.effect.low > 0)],
    ]),
    byAgents && whole && whole.effect.estimate > 0 && `The agents reach ${percent(byAgents.effect.estimate / whole.effect.estimate)} of the lift of the original pages. There was no rule for this.`,
    '## Effects',
    'Differences are in percentage points with 95% intervals. Pages that the agents left alone count as well. The number of independent clusters is in brackets.',
    effectTable([byAgents, whole]),
    `The same for the ${rewritten.size} pages that the agents rewrote:`,
    effectTable([compare(RECOVERED, amongRewritten), compare(RESTORED, amongRewritten)]),
    '## What buyers did with the target',
    funnelTable('Page', observations),
    ...failureSections(['Product', 'Page', 'Error'], failures.map((f) => [f.scenario, f.variant, f.message])),
  ]);
}
