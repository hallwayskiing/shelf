// The loop as a Markdown page. The rules were set before any paid run, see docs/experiments.md.
import { NEED_ANSWERS, type NeedAnswer } from '../domain/need.ts';
import { compare } from './analysis.ts';
import type { GapAnswer } from './exams/gaps.ts';
import { gotDecisiveFact, HAND_LIFT, isDiagnosedRight, LOOP_LIFT, type LoopResults, type Repair } from './loop.ts';
import { percent, points, table, usd } from './markdown.ts';
import type { Outcome } from './pool.ts';
import { atLeast, atMost, countOf, describeProposal, effectTable, failureSections, incompleteNote, pageOf, simulatedNote, verdict } from './report-parts.ts';

/** share: of the lift that the pages repaired by hand reach. */
const RULES = { share: 0.5, diagnosed: 0.8, gapsFound: 0.8, gapsRight: 0.8, unsupported: 0.02 };

type RunFacts = { models: string[]; simulated: boolean; scenes: number; watched: number; customers: number; spentUsd: number };

const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
const mean = (values: number[]) => (values.length === 0 ? 0 : sum(values) / values.length);

function describe(repair: Repair): string {
  const { scene, proposal } = repair;
  if (!proposal) return `**${scene.id}** (${scene.cause}): every watched customer bought it, so nothing was changed.`;
  return [
    `**${scene.id}** (${scene.cause})`,
    ...describeProposal(proposal, repair),
  ].join('\n');
}

export function renderLoopReport({ repairs, observations, failures, stopped }: LoopResults, gaps: Outcome<unknown, GapAnswer>, facts: RunFacts): string {
  const [byAgents, byHand] = [compare(LOOP_LIFT, observations), compare(HAND_LIFT, observations)];
  const diagnosed = countOf(repairs, isDiagnosedRight);
  const found = countOf(gaps.results.filter((g) => g.right === 'unstated'), (g) => g.given === 'unstated');
  const right = countOf(gaps.results.filter((g) => g.given === 'unstated'), (g) => g.right === 'unstated');
  const statements = sum(repairs.map((r) => r.audit.statements));
  const unsupported = statements === 0 ? undefined : sum(repairs.map((r) => r.audit.unsupported.length)) / statements;
  const answers = Object.keys(NEED_ANSWERS) as NeedAnswer[];
  const bought = (repair: Repair, variant: string) => {
    const trips = observations.filter((o) => o.variant === variant && o.scenario.query === repair.scene.query);
    return `${trips.filter((o) => o.trip.bought === o.scenario.target).length} of ${trips.length}`;
  };
  const errors = [...failures.map((f) => [f.scenario, f.variant, f.message]), ...gaps.failures.map((f) => ['', 'reading for gaps', f.message])];

  const sections = [
    '# The whole loop on handmade scenes',
    simulatedNote(facts.simulated, 'models'),
    incompleteNote(stopped ?? gaps.stopped),
    `Models ${facts.models.map((m) => `\`${m}\``).join(', ')}. ${repairs.length} of ${facts.scenes} scenes finished, ${errors.length} failures. Spent $${facts.spentUsd.toFixed(4)}.`,
    '## Go or no-go',
    table(['Question', 'Rule', 'Found', 'Result'], [
      ['Customers choose the item more often', 'interval above 0', byAgents ? points(byAgents.effect.estimate) : 'n/a', verdict(byAgents && byAgents.effect.low > 0)],
      ['The agents come close to repairs by hand', `at least ${percent(RULES.share)} of their lift`,
        byAgents && byHand && byHand.effect.estimate > 0 ? percent(byAgents.effect.estimate / byHand.effect.estimate) : 'n/a',
        verdict(byAgents && byHand && byHand.effect.estimate > 0 ? byAgents.effect.estimate >= RULES.share * byHand.effect.estimate : undefined)],
      ['The first diagnosis is right', `at least ${percent(RULES.diagnosed)}`, diagnosed.text, atLeast(diagnosed.share, RULES.diagnosed)],
      ['Gaps on pages are found', `at least ${percent(RULES.gapsFound)}`, found.text, atLeast(found.share, RULES.gapsFound)],
      ['What is called a gap is one', `at least ${percent(RULES.gapsRight)}`, right.text, atLeast(right.share, RULES.gapsRight)],
      ['The new texts stay with the facts', `at most ${percent(RULES.unsupported)} unsupported`, unsupported === undefined ? 'n/a' : `${percent(unsupported)} of ${statements}`,
        atMost(unsupported, RULES.unsupported)],
    ]),
    '## Effects',
    `Differences are in percentage points with 95% intervals. The agents saw ${facts.watched} visits per scene; ${facts.customers} other customers per scene then shopped with each page. The number of scenes is in brackets.`,
    effectTable([byAgents, byHand]),
    '## Scene by scene',
    table(['Scene', 'Flaw', 'Gap finder', 'First diagnosis', 'Got the decisive fact', 'Bought: flawed', 'by agents', 'by hand'], repairs.map((r) => {
      const got = gotDecisiveFact(r);
      return [
        r.scene.id, r.scene.cause, r.gap, r.proposal ? `${r.proposal.problems[0]!.cause}, ${isDiagnosedRight(r) ? 'right' : 'WRONG'}` : 'not needed',
        got === undefined ? '' : got ? 'yes' : 'NO', bought(r, LOOP_LIFT.before), bought(r, LOOP_LIFT.after), bought(r, HAND_LIFT.after),
      ];
    })),
    '## The gap finder on all pages',
    `${gaps.results.filter((g) => g.given === g.right).length} of ${gaps.results.length} answers are right. One answer costs ${usd(mean(gaps.results.map((g) => g.usd)))}, one shopping trip ${usd(mean(observations.map((o) => o.trip.usd)))}.`,
    table(['Right answer', ...answers.map((a) => `said ${a}`)], answers.map((a) => [a, ...answers.map((b) => `${gaps.results.filter((g) => g.right === a && g.given === b).length}`)])),
    gaps.results.filter((g) => g.given !== g.right).map((g) => `- ${g.scene}: "${g.title}" is ${g.right}, not ${g.given}`).join('\n'),
    '## What the agents did',
    ...repairs.map(describe),
    ...failureSections(['Scene', 'Step', 'Error'], errors),
  ];
  return pageOf(sections);
}
