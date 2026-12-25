import { compare, type ComparisonResult } from './analysis.ts';
import { HEADROOM } from './headroom.ts';
import { percent, table } from './markdown.ts';
import { differenceOf, funnelTable, incompleteNote, pageOf, simulatedNote } from './report-parts.ts';
import type { TrialResults } from './trials.ts';

/** About the smallest effect that the main experiment could find. */
const WORTH_ANOTHER_LOOK = 0.05;

type RunFacts = { buyer: string; simulated: boolean; planned: number; spentUsd: number };

function verdict({ effect }: ComparisonResult): string {
  if (effect.low > 0) return 'pass';
  return effect.estimate >= WORTH_ANOTHER_LOOK ? 'unclear' : 'FAIL';
}

export function renderHeadroomReport({ observations, failures, stopped }: TrialResults, facts: RunFacts): string {
  const result = compare(HEADROOM, observations);
  const sections = [
    '# Can a better title help at all?',
    simulatedNote(facts.simulated, 'buyers'),
    incompleteNote(stopped),
    `Buyer \`${facts.buyer}\`. ${observations.length} of ${facts.planned} trials finished, ${failures.length} failed. Spent $${facts.spentUsd.toFixed(4)}.`,
    result
      ? table(['Rule', 'Pairs', 'Before', 'After', 'Difference', 'Result'], [[
          'interval above 0', `${result.effect.n} (${result.effect.clusters})`, percent(result.rateBefore), percent(result.rateAfter),
          differenceOf(result.effect), verdict(result),
        ]])
      : 'Not enough data.',
    'Differences are in percentage points with 95% intervals. The number of independent clusters is in brackets.',
    '## What buyers did with the item',
    funnelTable('Version', observations),
  ];
  return pageOf(sections);
}
