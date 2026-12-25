import { meetsNeed, type Scene } from '../domain/handmade.ts';
import { compare, type ComparisonResult } from './analysis.ts';
import { percent, points, table } from './markdown.ts';
import { REPAIR } from './repairs.ts';
import { differenceOf, incompleteNote, pageOf, simulatedNote, verdict } from './report-parts.ts';
import type { Observation, TrialResults } from './trials.ts';

const MIN_DIFFERENCE = 0.3;
const MIN_REPAIRED_RATE = 0.5;

type RunFacts = { buyer: string; simulated: boolean; planned: number; spentUsd: number };

const boughtTarget = (o: Observation) => o.trip.bought === o.scenario.target;
const isUseful = ({ effect, rateAfter }: ComparisonResult) => effect.low > 0 && effect.estimate >= MIN_DIFFERENCE && rateAfter >= MIN_REPAIRED_RATE;

export function renderRepairsReport(scenes: readonly Scene[], { observations, failures, stopped }: TrialResults, facts: RunFacts): string {
  const result = compare(REPAIR, observations);
  const of = (scene: Scene, variant: string) => observations.filter((o) => o.scenario.query === scene.query && o.variant === variant);
  const count = (trips: Observation[], holds: (o: Observation) => boolean) => `${trips.filter(holds).length} of ${trips.length}`;

  const sections = [
    '# Do the handmade scenes work?',
    simulatedNote(facts.simulated, 'buyers'),
    incompleteNote(stopped),
    `Buyer \`${facts.buyer}\`. ${observations.length} of ${facts.planned} trials finished, ${failures.length} failed. Spent $${facts.spentUsd.toFixed(4)}.`,
    result
      ? table(['Rule', 'Pairs', 'Flawed', 'Repaired', 'Difference', 'Result'], [[
          `at least ${points(MIN_DIFFERENCE)} points, interval above 0, repaired page chosen by at least ${percent(MIN_REPAIRED_RATE)}`,
          `${result.effect.n} (${result.effect.clusters})`, percent(result.rateBefore), percent(result.rateAfter),
          differenceOf(result.effect), verdict(isUseful(result)),
        ]])
      : 'Not enough data.',
    'Differences are in percentage points with 95% intervals. The number of scenes is in brackets.',
    '## Scene by scene',
    '"Unsuitable" counts trips with the flawed page that ended with an item that does not meet the need.',
    table(['Scene', 'Flaw', 'Bought when flawed', 'Bought when repaired', 'Unsuitable'], scenes.map((scene) => [
      scene.id, scene.cause, count(of(scene, REPAIR.before), boughtTarget), count(of(scene, REPAIR.after), boughtTarget),
      count(of(scene, REPAIR.before), (o) => o.trip.bought !== null && meetsNeed(scene, o.trip.bought) === false),
    ])),
  ];
  return pageOf(sections);
}
