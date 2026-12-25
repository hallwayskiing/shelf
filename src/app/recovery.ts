// The loop on real products. The pilot has pages from which one attribute was deleted. Do the agents find out that it is missing,
// get it from the merchant and win the customers back? Only pages with a gap, says the gap finder, are worth the agents' time.
import type { Verifier } from '../agents/seller/verifier.ts';
import { toListing, type Case, type Catalog, type Listing } from '../domain/catalog.ts';
import { FactSheet } from '../domain/facts.ts';
import type { NeedAnswer } from '../domain/need.ts';
import { confirmedIn, type FinishedPage } from '../domain/proposal.ts';
import { customersFor, targetOf, withTarget, type Scenario } from '../domain/scenario.ts';
import { original, withoutAttribute } from '../domain/variants.ts';
import { leavesGap, wordsOf } from '../domain/words.ts';
import type { GapFinder, Improver, Journal } from '../ports.ts';
import type { Comparison } from './analysis.ts';
import { BY_AGENTS, repairPage, type PageRepair, type Shop } from './page-repair.ts';
import { Memory } from './memory.ts';
import { pilotScenarios } from './pilot.ts';
import { runAll, type Outcome } from './pool.ts';
import { runTrials, type Trial, type TrialResults } from './trials.ts';

export const RECOVERED: Comparison = { name: 'Page of the agents against the page with the gap', before: withoutAttribute.name, after: BY_AGENTS };
export const RESTORED: Comparison = { name: 'Original page against the page with the gap', before: withoutAttribute.name, after: original.name };

/** One product whose page lost what it said about the attribute. scenario: as in the pilot, with the original page. */
export type Gap = { case: Case; scenario: Scenario; attribute: string; page: Listing };
/** What the gap finder says about the page with the gap and about the original. */
export type Reading = Gap & { withGap: NeedAnswer; withoutGap: NeedAnswer; usd: number };
/** repair: undefined if the gap finder saw no gap, so that the page was left alone. */
export type Recovery = Reading & { repair: PageRepair | undefined };
export type RecoveryResults = TrialResults & { recoveries: Recovery[] };

export const finishedPages = (recoveries: readonly Recovery[]): FinishedPage[] =>
  recoveries.map((r) => ({ scenario: r.scenario.id, page: r.repair?.page ?? r.page, isRewritten: isRewritten(r) }));

export const isRewritten = ({ repair }: Recovery): boolean => (repair?.proposal?.drafts.length ?? 0) > 0;

export function planGaps(catalog: Catalog, plan: { scenarios?: number | undefined; seed: number }): Gap[] {
  return pilotScenarios(catalog, plan).flatMap(({ case: c, scenario }) => {
    const page = pageWithGap(scenario);
    return page && c.attribute !== null ? [{ case: c, scenario, attribute: c.attribute, page }] : [];
  });
}

function pageWithGap(scenario: Scenario): Listing | undefined {
  return withoutAttribute.shelf(scenario)?.find((l) => l.id === scenario.target);
}

/** The merchant knows all that the original page said, of which one part is what the customer wants. The same for every size of the plan. */
export const knowledgeOfSellers = (catalog: Catalog): Map<string, readonly string[]> =>
  new Map(catalog.cases.filter((c) => c.split === 'pilot').map((c) => [c.target, new FactSheet(toListing(catalog.product(c.category, c.target))).facts]));

type ReadingSetup = { memory: Memory; gapFinder: GapFinder; concurrency: number };

/** Costs next to nothing, so it can be run alone to see how many pages the agents would get. */
export function readForGaps(gaps: readonly Gap[], { memory, gapFinder, concurrency }: ReadingSetup): Promise<Outcome<Gap, Reading>> {
  return runAll(gaps, concurrency, async (gap): Promise<Reading> => {
    const { query } = gap.scenario;
    const read = (page: Listing) => memory.once([gapFinder.id, query, page], () => gapFinder.read(query, page));
    const [flawed, whole] = await Promise.all([read(gap.page), read(targetOf(gap.scenario))]);
    return { ...gap, withGap: flawed.answer, withoutGap: whole.answer, usd: (flawed.usd + whole.usd) / 2 };
  });
}

type Setup = Omit<Shop, 'memory'> & { catalog: Catalog; improver: Improver; auditor: Verifier; journal: Journal; concurrency: number };

export async function recover(readings: readonly Reading[], { watched, seed }: { watched: number; seed: number }, { catalog, improver, auditor, journal, concurrency, buyer }: Setup): Promise<RecoveryResults> {
  const shop: Shop = { memory: new Memory(journal), buyer };
  const repaired = await runAll(readings, concurrency, async (reading): Promise<Recovery> => {
    if (reading.withGap !== 'unstated') return { ...reading, repair: undefined };
    const customers = customersFor(reading.case, catalog, reading.scenario.cluster, { group: 'watched', count: watched, seed });
    const visitors = customers.map((s) => ({ ...s, listings: withTarget(s, reading.page) }));
    return { ...reading, repair: await repairPage(shop, improver, auditor, visitors) };
  });

  // The customers of the pilot, whose trips with the first and the last of these pages are already paid.
  const trials = repaired.results.flatMap((r) => trialsWith(r, r.repair?.page ?? r.page));
  const compared = await runTrials(trials, { buyer, journal, concurrency });

  const failures = [...repaired.failures.map(({ item, message }) => ({ scenario: item.scenario.id, variant: 'repairing', message })), ...compared.failures];
  const stopped = repaired.stopped ?? compared.stopped;
  return { recoveries: repaired.results, observations: compared.observations, failures, ...(stopped ? { stopped } : {}) };
}

/** The same customer in front of the page with the gap, the page of the agents and the original. */
export const trialsWith = ({ scenario, page }: Gap, byAgents: Listing): Trial[] => [
  { scenario, variant: RECOVERED.before, shelf: withTarget(scenario, page) },
  { scenario, variant: RECOVERED.after, shelf: withTarget(scenario, byAgents) },
  { scenario, variant: RESTORED.after, shelf: scenario.listings },
];

/** The deletion left something like "6, & Labels" in the title of a page that the agents got, which may give the gap away. */
export const isGivenAway = ({ scenario, attribute, withGap }: Recovery): boolean => withGap === 'unstated' && leavesGap(targetOf(scenario).title, attribute);

const states = (attribute: string, texts: readonly string[]) => texts.some((text) => wordsOf(text).has(attribute));

/** How far a page got on the way to being repaired. Every step needs the one before. */
export const STEPS = {
  'The gap finder sees the gap': ({ withGap }) => withGap === 'unstated',
  'A watched customer passes the item over': ({ repair }) => repair?.proposal !== undefined,
  'The diagnosis says that something is not stated': ({ repair }) => (repair?.proposal?.answers.length ?? 0) > 0,
  'The merchant answers with the deleted attribute': ({ repair, attribute }) => repair?.proposal !== undefined && states(attribute, confirmedIn(repair.proposal)),
  'The new page states it': ({ repair, attribute }) => repair?.proposal !== undefined && states(attribute, new FactSheet(repair.page).facts),
} satisfies Record<string, (r: Recovery) => boolean>;
