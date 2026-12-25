// Works through a list in parallel. Single failures are noted; an empty budget or many failures end the work.
import { BudgetExceeded } from '../ports.ts';

export type Outcome<T, R> = { results: R[]; failures: { item: T; message: string }[]; stopped?: string };

/** With this many failures something is wrong in general, and going on would only waste money. */
const MAX_FAILURES = 10;

/** The results come in the order of the items, whichever was finished first, so that reports can be compared. */
export async function runAll<T, R>(items: readonly T[], concurrency: number, work: (item: T) => Promise<R>): Promise<Outcome<T, R>> {
  const results = new Map<number, R>();
  const failures: { item: T; message: string }[] = [];
  let stopped: string | undefined;

  const attempt = async (index: number, item: T) => {
    try {
      results.set(index, await work(item));
    } catch (e) {
      if (e instanceof BudgetExceeded) {
        stopped ??= e.message;
        return;
      }
      failures.push({ item, message: String(e) });
      if (failures.length >= MAX_FAILURES) stopped ??= `${MAX_FAILURES} trials failed`;
    }
  };

  const queue = items.entries();
  const worker = async () => {
    for (const [index, item] of queue) {
      if (stopped) return;
      await attempt(index, item);
    }
  };
  await Promise.all(Array.from({ length: concurrency }, worker));
  const inOrder = [...results].sort(([a], [b]) => a - b).map(([, result]) => result);
  return { results: inOrder, failures, ...(stopped ? { stopped } : {}) };
}
