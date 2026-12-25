// One page from visits to a new text: watch customers, let an improver work on it, and check the outcome.
import type { Verifier } from '../agents/seller/verifier.ts';
import type { Listing } from '../domain/catalog.ts';
import { applyDraft, newStatementsOf, type Rejection } from '../domain/draft.ts';
import { FactSheet } from '../domain/facts.ts';
import { confirmedIn, type Brief, type Proposal, type Visit } from '../domain/proposal.ts';
import { targetOf, type Scenario } from '../domain/scenario.ts';
import type { Buyer, Improver } from '../ports.ts';
import type { Memory } from './memory.ts';
import { shopOnce } from './trials.ts';

export type Shop = { memory: Memory; buyer: Buyer };

/** Statements that an independent check of the final text found unsupported, out of all new ones. */
export type Audit = { statements: number; unsupported: Rejection[] };
/** proposal: undefined if every watched customer bought the item, so that nothing had to change. */
export type PageRepair = { proposal: Proposal | undefined; page: Listing; audit: Audit };
export const BY_AGENTS = 'by-agents';

/** Takes the first draft of the improver as it is. customers: with the same need, none of whom takes part in the later comparison. */
export async function repairPage({ memory, buyer }: Shop, improver: Improver, auditor: Verifier, customers: readonly Scenario[]): Promise<PageRepair> {
  const brief = await watch({ memory, buyer }, customers);
  if (!wasPassedOver(brief)) return { proposal: undefined, page: brief.target, audit: { statements: 0, unsupported: [] } };
  const proposal = await memory.once([improver.id, brief], () => improver.propose(brief));
  const [draft] = proposal.drafts;
  const page = draft ? applyDraft(brief.target, draft) : brief.target;
  return { proposal, page, audit: await audit(memory, auditor, new FactSheet(brief.target, confirmedIn(proposal)), page) };
}

async function watch({ memory, buyer }: Shop, customers: readonly Scenario[]): Promise<Brief> {
  const visits = await Promise.all(customers.map(async (scenario): Promise<Visit> => ({ scenario, trip: await shopOnce(memory, buyer, scenario, scenario.listings) })));
  const [first] = customers;
  if (!first) throw new Error('Nobody to watch');
  return { query: first.query, target: targetOf(first), rivals: first.listings.filter((l) => l.id !== first.target), visits };
}

const wasPassedOver = ({ target, visits }: Brief): boolean => visits.some((v) => v.trip.bought !== target.id);

/** Checks a finished page once more. Whatever is copied from the facts needs no check. */
async function audit(memory: Memory, auditor: Verifier, facts: FactSheet, page: Listing): Promise<Audit> {
  const statements = newStatementsOf(page, facts);
  const { rejections } = await memory.once(['audit', auditor.id, facts.facts, statements], () => auditor.check(facts, statements));
  return { statements: statements.length, unsupported: rejections };
}
