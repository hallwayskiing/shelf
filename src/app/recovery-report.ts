// The loop on real products as a Markdown page. The rules were set before any paid run, see docs/experiments.md.
import { compare, type Comparison } from './analysis.ts';
import { percent, points, table, usd } from './markdown.ts';
import type { Outcome } from './pool.ts';
import { isGivenAway, RECOVERED, RESTORED, STEPS, type Reading, type Recovery, type RecoveryResults } from './recovery.ts';
import { atLeast, atMost, countOf, describeProposal, effectTable, failureSections, funnelTable, incompleteNote, pageOf, simulatedNote, verdict } from './report-parts.ts';

/** share: of the lift that the original pages reach. */
const RULES = { share: 0.5, gapsFound: 0.8, falseAlarms: 0.2, unsupported: 0.02 };
const EXAMPLES = 12;

type RunFacts = { models: string[]; simulated: boolean; planned: number; watched: number; spentUsd: number };

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);

const describe = ({ scenario, attribute, page, repair }: Recovery): string =>
  [`**${scenario.query}** (deleted: ${attribute})`, `- Title: ${page.title}`, ...(repair?.proposal ? describeProposal(repair.proposal, repair) : [])].join('\n');

/** results: undefined if only the gap finder was run. */
export function renderRecoveryReport(readings: Outcome<unknown, Reading>, results: RecoveryResults | undefined, facts: RunFacts): string {
  const { recoveries = [], observations = [], failures = [] } = results ?? {};
  const [byAgents, whole] = [compare(RECOVERED, observations), compare(RESTORED, observations)];
  const shareOfLift = byAgents && whole && whole.effect.estimate > 0 ? byAgents.effect.estimate / whole.effect.estimate : undefined;
  const found = countOf(readings.results, (r) => r.withGap === 'unstated');
  const falseAlarms = countOf(readings.results, (r) => r.withoutGap === 'unstated');
  const audits = recoveries.flatMap(({ repair }) => (repair ? [repair.audit] : []));
  const statements = sum(audits.map((a) => a.statements));
  const unsupported = statements === 0 ? undefined : sum(audits.map((a) => a.unsupported.length)) / statements;

  /** The same comparison for the pages with a property and for those without it. */
  const split = (comparison: Comparison, [yes, no]: [string, string], holds: (r: Recovery) => boolean) => {
    const chosen = new Set(recoveries.filter(holds).map((r) => r.scenario.id));
    return effectTable([true, false].map((wanted) => {
      const result = compare(comparison, observations.filter((o) => chosen.has(o.scenario.id) === wanted));
      return result && { ...result, name: wanted ? yes : no };
    }));
  };
  const steps = Object.entries(STEPS);
  const reached = steps.map((_, i) => recoveries.filter((r) => steps.slice(0, i + 1).every(([, holds]) => holds(r))).length);

  return pageOf([
    '# Do the agents recover what real pages have lost?',
    simulatedNote(facts.simulated, 'models'),
    incompleteNote(readings.stopped ?? results?.stopped),
    results === undefined && '**Only the gap finder was run.**',
    `Models ${facts.models.map((m) => `\`${m}\``).join(', ')}. ${results ? recoveries.length : readings.results.length} of ${facts.planned} products finished, ${readings.failures.length + failures.length} failures. Spent $${facts.spentUsd.toFixed(4)}, the pilot included.`,
    '## Go or no-go',
    table(['Question', 'Rule', 'Found', 'Result'], [
      ['Customers choose the item more often', 'interval above 0', byAgents ? points(byAgents.effect.estimate) : 'n/a', verdict(byAgents && byAgents.effect.low > 0)],
      ['The agents come close to the original pages', `at least ${percent(RULES.share)} of their lift`, shareOfLift === undefined ? 'n/a' : percent(shareOfLift), atLeast(shareOfLift, RULES.share)],
      ['Gaps on pages are found', `at least ${percent(RULES.gapsFound)}`, found.text, atLeast(found.share, RULES.gapsFound)],
      ['Original pages are said to have a gap', `at most ${percent(RULES.falseAlarms)}`, falseAlarms.text, atMost(falseAlarms.share, RULES.falseAlarms)],
      ['The new texts stay with the facts', `at most ${percent(RULES.unsupported)} unsupported`, unsupported === undefined ? 'n/a' : `${percent(unsupported)} of ${statements}`, atMost(unsupported, RULES.unsupported)],
    ]),
    `One reading costs ${usd(sum(readings.results.map((r) => r.usd)) / Math.max(1, readings.results.length))}.`,
    ...(results ? [
      '## Effects',
      `Differences are in percentage points with 95% intervals. The agents saw ${facts.watched} visits per page; the customer of the pilot then shopped with each page. Pages that the agents left alone count as well. The number of independent clusters is in brackets.`,
      effectTable([byAgents, whole]),
      'The first comparison again, by whether the agents rewrote the page:',
      split(RECOVERED, ['Rewritten', 'Left alone'], (r) => (r.repair?.proposal?.drafts.length ?? 0) > 0),
      'The first comparison again, by whether the title shows that a word was deleted:',
      split(RECOVERED, ['Title gives it away', 'All others'], isGivenAway),
      'The second comparison again, by what the gap finder said. If it is any good, the deletion matters most where it saw a gap:',
      split(RESTORED, ['Gap seen', 'No gap seen'], (r) => r.withGap === 'unstated'),
      '## Where pages drop out',
      table(['Step', 'Pages'], [['All pages with a gap', `${recoveries.length}`], ...steps.map(([name], i) => [name, `${reached[i]}`])]),
      '## What buyers did with the target',
      funnelTable('Page', observations),
      '## Examples',
      ...recoveries.filter((r) => r.repair?.proposal).slice(0, EXAMPLES).map(describe),
    ] : []),
    ...failureSections(['Product', 'Step', 'Error'], [...readings.failures.map((f) => ['', 'reading', f.message]), ...failures.map((f) => [f.scenario, f.variant, f.message])]),
  ]);
}
