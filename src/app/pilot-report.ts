// The pilot as a Markdown page, with go/no-go rules that were set before the paid run, see docs/experiments.md.
import { compare, unitCosts, type ComparisonResult } from './analysis.ts';
import { points, table, usd } from './markdown.ts';
import { ATTRIBUTE, COMPARISONS, PRICE_CUT } from './pilot.ts';
import { effectRow, failureSections, funnelTable, incompleteNote, pageOf, simulatedNote, verdict } from './report-parts.ts';
import type { TrialResults } from './trials.ts';

const MIN_ATTRIBUTE_LIFT = 0.1;
const MAX_COST_RATIO = 0.5;

export type RunFacts = { buyer: string; predictor: string; simulated: boolean; planned: number; spentUsd: number };

function comparisonRow(r: ComparisonResult): string[] {
  const { correlation: c } = r;
  return [
    ...effectRow(r),
    c ? `${c.rho.toFixed(2)} [${c.low.toFixed(2)}, ${c.high.toFixed(2)}]` : 'n/a',
    r.costRatio?.toFixed(2) ?? 'n/a',
  ];
}

function verdicts(price: ComparisonResult | undefined, attribute: ComparisonResult | undefined): string[][] {
  const ratio = attribute?.costRatio;
  return [
    ['A lower price clearly raises the choice rate', 'interval above 0', verdict(price && price.effect.low > 0)],
    ['Stating the attribute raises it enough', `at least ${points(MIN_ATTRIBUTE_LIFT)} points`, verdict(attribute && attribute.effect.estimate >= MIN_ATTRIBUTE_LIFT)],
    ['Prediction halves the cost of an experiment', `cost ratio at most ${MAX_COST_RATIO}`, verdict(ratio === undefined ? undefined : ratio <= MAX_COST_RATIO)],
  ];
}

export function renderPilotReport({ observations, failures, stopped }: TrialResults, facts: RunFacts): string {
  const results = new Map(COMPARISONS.map((c) => [c, compare(c, observations)]));
  const costs = unitCosts(observations);
  const listPrice = observations.reduce((sum, o) => sum + o.trip.usd + (o.prediction?.usd ?? 0), 0);
  const categories = Object.entries(Object.groupBy(observations, (o) => o.scenario.category)).toSorted();

  const sections = [
    '# Pilot report',
    simulatedNote(facts.simulated, 'buyers'),
    incompleteNote(stopped),
    `Buyer \`${facts.buyer}\`, predictor \`${facts.predictor}\`. ${observations.length} of ${facts.planned} trials finished, ${failures.length} failed. Spent $${facts.spentUsd.toFixed(4)}.`,
    '## Go or no-go',
    table(['Question', 'Rule', 'Result'], verdicts(results.get(PRICE_CUT), results.get(ATTRIBUTE))),
    '## Effects',
    'Differences are in percentage points with 95% intervals. Pairs are scenarios; the number of independent clusters is in brackets. "Attribute stated" compares two versions that leave out equally much text. "Other text stated" should be close to 0.',
    table(['Change', 'Pairs', 'Before', 'After', 'Difference', 'Correlation with prediction', 'Cost ratio'],
      [...results.values()].flatMap((r) => (r ? [comparisonRow(r)] : []))),
    '## What buyers did with the target',
    funnelTable('Version', observations),
    '## By category',
    'Too few scenarios for conclusions about a single category.',
    table(['Category', ...COMPARISONS.map((c) => c.name)], categories.map(([category, group = []]) => [
      category,
      ...COMPARISONS.map((c) => {
        const result = compare(c, group);
        return result ? `${points(result.effect.estimate)} (${result.effect.n} pairs)` : 'n/a';
      }),
    ])),
    '## Cost',
    `One trip ${usd(costs.tripUsd)} in ${costs.turns.toFixed(1)} turns, one prediction ${usd(costs.predictionUsd)}. All finished trials together $${listPrice.toFixed(2)} at list price${facts.simulated ? ', estimated from the length of the texts' : ''}.`,
    ...failureSections(['Scenario', 'Version', 'Error'], failures.map((f) => [f.scenario, f.variant, f.message])),
  ];
  return pageOf(sections);
}
