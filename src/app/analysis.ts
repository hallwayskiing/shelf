// From observations to numbers. What the numbers mean for the project is decided in the report.
import { correlation, costRatio, pairedEffect, type Effect, type Measured } from '../domain/estimate.ts';
import type { Observation } from './trials.ts';

export type Comparison = { name: string; before: string; after: string };
export type ComparisonResult = Comparison & {
  effect: Effect;
  rateBefore: number;
  rateAfter: number;
  correlation: ReturnType<typeof correlation>;
  costRatio: number | undefined;
};
/** Shares of all trips with this version on the shelf. */
export type Funnel = { variant: string; trips: number; opened: number; compared: number; bought: number; leftWithoutBuying: number };
export type UnitCosts = { tripUsd: number; predictionUsd: number; turns: number };

const share = (count: number, total: number) => (total === 0 ? 0 : count / total);
const mean = (values: number[]) => share(values.reduce((a, b) => a + b, 0), values.length);
const boughtTarget = (o: Observation) => Number(o.trip.bought === o.scenario.target);

export function unitCosts(observations: readonly Observation[]): UnitCosts {
  return {
    tripUsd: mean(observations.map((o) => o.trip.usd)),
    predictionUsd: mean(observations.flatMap((o) => o.prediction?.usd ?? [])),
    turns: mean(observations.map((o) => o.trip.turns)),
  };
}

export function funnels(observations: readonly Observation[]): Funnel[] {
  return Object.entries(Object.groupBy(observations, (o) => o.variant)).map(([variant, group = []]) => {
    const reached = (action: 'open' | 'compare') =>
      group.filter((o) => o.trip.steps.some((step) => step.action === action && step.products.includes(o.scenario.target))).length;
    return {
      variant,
      trips: group.length,
      opened: share(reached('open'), group.length),
      compared: share(reached('compare'), group.length),
      bought: mean(group.map(boughtTarget)),
      leftWithoutBuying: share(group.filter((o) => o.trip.bought === null).length, group.length),
    };
  });
}

/** undefined if there are too few pairs. */
export function compare(comparison: Comparison, observations: readonly Observation[]): ComparisonResult | undefined {
  const before = new Map(observations.filter((o) => o.variant === comparison.before).map((o) => [o.scenario.id, o]));
  const pairs = observations.flatMap((after) => {
    const match = after.variant === comparison.after ? before.get(after.scenario.id) : undefined;
    return match ? [{ before: match, after }] : [];
  });
  if (new Set(pairs.map((p) => p.after.scenario.cluster)).size < 2) return undefined;

  const rows = pairs.map((p) => ({ difference: boughtTarget(p.after) - boughtTarget(p.before), cluster: p.after.scenario.cluster }));
  const { tripUsd, predictionUsd } = unitCosts(pairs.flatMap((p) => [p.before, p.after]));
  const found = correlation(withPredictions(pairs, rows));
  return {
    ...comparison,
    effect: pairedEffect(rows),
    rateBefore: mean(pairs.map((p) => boughtTarget(p.before))),
    rateAfter: mean(pairs.map((p) => boughtTarget(p.after))),
    correlation: found,
    costRatio: found && costRatio(found.rho, predictionUsd, tripUsd),
  };
}

/** Leaves out pairs without predictions. */
function withPredictions(pairs: readonly { before: Observation; after: Observation }[], rows: readonly Omit<Measured, 'predicted'>[]): Measured[] {
  const chanceOfTarget = ({ prediction, scenario }: Observation) => prediction && (prediction.chances[scenario.target] ?? 0);
  return rows.flatMap((row, i) => {
    const [before, after] = [chanceOfTarget(pairs[i]!.before), chanceOfTarget(pairs[i]!.after)];
    return before === undefined || after === undefined ? [] : [{ ...row, predicted: after - before }];
  });
}
