// The whole loop on the handmade scenes: read the page for gaps, watch customers, diagnose, ask the merchant, rewrite, check. Then
// other customers shop with the flawed page, the page of the agents and the page repaired by hand.
import type { Verifier } from '../agents/seller/verifier.ts';
import { catalogOf, type Scene } from '../domain/handmade.ts';
import type { NeedAnswer } from '../domain/need.ts';
import { confirmedIn } from '../domain/proposal.ts';
import { customersFor, targetOf, withTarget } from '../domain/scenario.ts';
import type { GapFinder, Improver, Journal, Predictor } from '../ports.ts';
import type { Comparison } from './analysis.ts';
import { BY_AGENTS, repairPage, type PageRepair, type Shop } from './page-repair.ts';
import { Memory } from './memory.ts';
import { runAll } from './pool.ts';
import { FLAWED, planRepairs, REPAIRED } from './repairs.ts';
import { runTrials, type Trial, type TrialResults } from './trials.ts';

export const LOOP_LIFT: Comparison = { name: 'Page of the agents against the flawed one', before: FLAWED, after: BY_AGENTS };
export const HAND_LIFT: Comparison = { name: 'Page repaired by hand against the flawed one', before: FLAWED, after: REPAIRED };

export type Repair = PageRepair & {
  scene: Scene;
  /** What the gap finder reads from the flawed page. It is only recorded, so that its use can be judged on all scenes. */
  gap: NeedAnswer;
};
export type LoopResults = TrialResults & { repairs: Repair[] };

type Plan = { watched: number; customers: number; seed: number };
type Setup = Omit<Shop, 'memory'> & { predictor: Predictor; gapFinder: GapFinder; improver: Improver; auditor: Verifier; journal: Journal; concurrency: number };

export async function runLoop(scenes: readonly Scene[], { watched, customers, seed }: Plan, { gapFinder, improver, auditor, journal, concurrency, ...models }: Setup): Promise<LoopResults> {
  const shop: Shop = { memory: new Memory(journal), buyer: models.buyer };
  const catalog = catalogOf(scenes);

  const repaired = await runAll(scenes.map((scene, i) => ({ scene, case: catalog.cases[i]! })), concurrency, async ({ scene, case: c }): Promise<Repair> => {
    const customers = customersFor(c, catalog, scene.id, { group: 'watched', count: watched, seed });
    const flawed = targetOf(customers[0]!);
    const { answer: gap } = await shop.memory.once([gapFinder.id, scene.need, flawed], () => gapFinder.read(scene.need, flawed));
    return { scene, gap, ...(await repairPage(shop, improver, auditor, customers)) };
  });

  // The same customers as in the check of the scenes, so that trips already made are not paid twice.
  const pages = new Map(repaired.results.map((r) => [r.page.id, r.page]));
  const known = planRepairs(repaired.results.map((r) => r.scene), { customers, seed });
  const trials = known.flatMap((trial): Trial[] =>
    trial.variant === FLAWED
      ? [trial, { ...trial, variant: BY_AGENTS, shelf: withTarget(trial.scenario, pages.get(targetOf(trial.scenario).id)!) }]
      : [trial]);
  const compared = await runTrials(trials, { ...models, journal, concurrency });

  const failures = [...repaired.failures.map(({ item, message }) => ({ scenario: item.scene.id, variant: 'repairing', message })), ...compared.failures];
  const stopped = repaired.stopped ?? compared.stopped;
  return { repairs: repaired.results, observations: compared.observations, failures, ...(stopped ? { stopped } : {}) };
}

/** undefined if there was nothing to diagnose. A missing word counts only where one is known. */
export function isDiagnosedRight({ scene, proposal }: Repair): boolean | undefined {
  const [first] = proposal?.problems ?? [];
  if (!first) return undefined;
  const named = `${first.missing} ${first.question}`.toLowerCase();
  return first.cause === scene.cause && (scene.missing.length === 0 || scene.missing.some((word) => named.includes(word)));
}

/** undefined if the page lacked nothing or nobody asked. */
export function gotDecisiveFact({ scene, proposal }: Repair): boolean | undefined {
  if (scene.cause !== 'unstated' || !proposal) return undefined;
  return confirmedIn(proposal).includes(scene.sellerKnows[0]!);
}
