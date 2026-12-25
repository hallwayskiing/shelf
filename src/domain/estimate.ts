// Effect estimates for paired experiments. Scenarios in one cluster share products, so errors are summed per cluster.
export type Measured = { difference: number; predicted: number; cluster: string };
export type Effect = { estimate: number; se: number; low: number; high: number; n: number; clusters: number };

const Z95 = 1.959964;

const mean = (xs: readonly number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;

function covariance(xs: readonly number[], ys: readonly number[]): number {
  const mx = mean(xs);
  const my = mean(ys);
  return xs.reduce((sum, x, i) => sum + (x - mx) * (ys[i]! - my), 0) / (xs.length - 1);
}

/** Two-sided 95% point of Student's t, from its expansion around the normal distribution. */
function t95(df: number): number {
  const z = Z95;
  return (
    z +
    (z ** 3 + z) / (4 * df) +
    (5 * z ** 5 + 16 * z ** 3 + 3 * z) / (96 * df ** 2) +
    (3 * z ** 7 + 19 * z ** 5 + 17 * z ** 3 - 15 * z) / (384 * df ** 3)
  );
}

/** A share with its 95% interval (Wilson), which also holds near 0 and 1. */
export function proportion(count: number, n: number): { share: number; low: number; high: number; n: number } {
  if (n === 0) return { share: 0, low: 0, high: 1, n };
  const share = count / n;
  const z2 = Z95 ** 2 / n;
  const center = (share + z2 / 2) / (1 + z2);
  const margin = (Z95 * Math.sqrt((share * (1 - share)) / n + z2 / (4 * n))) / (1 + z2);
  return { share, low: Math.max(0, center - margin), high: Math.min(1, center + margin), n };
}

/** influence: how far each scenario moves the estimate. */
function interval(estimate: number, influence: { value: number; cluster: string }[], n: number): Effect {
  const perCluster = new Map<string, number>();
  for (const { value, cluster } of influence) perCluster.set(cluster, (perCluster.get(cluster) ?? 0) + value);
  const clusters = perCluster.size;
  if (clusters < 2) throw new Error('An interval needs at least two independent clusters');
  const se = Math.sqrt((clusters / (clusters - 1)) * [...perCluster.values()].reduce((sum, v) => sum + v * v, 0));
  const margin = t95(clusters - 1) * se;
  return { estimate, se, low: estimate - margin, high: estimate + margin, n, clusters };
}

/** The mean paired difference between two versions, from real shopping trips only. */
export function pairedEffect(rows: readonly Omit<Measured, 'predicted'>[]): Effect {
  const estimate = mean(rows.map((r) => r.difference));
  return interval(estimate, rows.map((r) => ({ value: (r.difference - estimate) / rows.length, cluster: r.cluster })), rows.length);
}

/** Correlation of real and predicted differences, with a 95% interval. undefined if either never varies. */
export function correlation(rows: readonly Measured[]): { rho: number; low: number; high: number } | undefined {
  if (rows.length < 4) return undefined;
  const differences = rows.map((r) => r.difference);
  const predictions = rows.map((r) => r.predicted);
  const spread = Math.sqrt(covariance(differences, differences) * covariance(predictions, predictions));
  if (spread === 0) return undefined;
  const rho = covariance(differences, predictions) / spread;
  const z = Math.atanh(Math.min(0.999999, Math.max(-0.999999, rho)));
  const margin = Z95 / Math.sqrt(rows.length - 3);
  return { rho, low: Math.tanh(z - margin), high: Math.tanh(z + margin) };
}

/** Cost for the same interval width, relative to real trips only, at the best mix of trips and predictions. 1 means no saving. */
export function costRatio(rho: number, predictionUsd: number, tripUsd: number): number {
  const r = Math.max(0, rho);
  return Math.min(1, (Math.sqrt(1 - r * r) + r * Math.sqrt(predictionUsd / tripUsd)) ** 2);
}
