// Does the fact check stop what is made up, and let through what is true?
import type { FactCheck } from '../../agents/seller/fact-check.ts';
import { toListing, type Case, type Catalog } from '../../domain/catalog.ts';
import { FactSheet } from '../../domain/facts.ts';
import { plantStatements, type Planted } from '../../domain/planted.ts';
import { seeded, shuffled } from '../../domain/random.ts';
import type { Memory } from '../memory.ts';
import { runAll, type Outcome } from '../pool.ts';

/** Prompts may only be tuned on the practice half. The final half is for the numbers that count. */
export type Half = 'practice' | 'final';
export type FactCheckAnswer = Planted & { case: Case; rejectedBecause: string | undefined };

/** Uses the pilot cases, whose targets were reviewed one by one. */
export function planFactCheck(catalog: Catalog, half: Half, cases?: number): Case[] {
  const isInHalf = (c: Case) => (seeded('exam', c.id)() < 0.5) === (half === 'practice');
  return shuffled(catalog.cases.filter((c) => c.split === 'pilot' && isInHalf(c)), seeded('exam order')).slice(0, cases);
}

/** The statements are checked as one text, in the way the team checks its drafts. */
export function questionsFor(c: Case, catalog: Catalog, seed: number): { facts: FactSheet; planted: Planted[]; title: string } {
  const [target, ...others] = [c.target, ...c.candidates.map((k) => k.id).filter((id) => id !== c.target)].map((id) => toListing(catalog.product(c.category, id)));
  const facts = new FactSheet(target!);
  return { facts, planted: plantStatements(target!, facts, others, seeded(seed, c.id, 'planted')), title: target!.title };
}

type Setup = { memory: Memory; factCheck: FactCheck; seed: number; concurrency: number };

export async function examineFactCheck(catalog: Catalog, cases: readonly Case[], { memory, factCheck, seed, concurrency }: Setup): Promise<Outcome<unknown, FactCheckAnswer>> {
  const { results, ...rest } = await runAll(cases, concurrency, async (c) => {
    const { facts, planted, title } = questionsFor(c, catalog, seed);
    const draft = { title, features: planted.map((p) => p.statement), description: [] };
    const { rejections } = await memory.once([factCheck.id, facts.facts, draft], () => factCheck.check(draft, facts));
    const reasons = new Map(rejections.map((r) => [r.statement, r.reason]));
    return planted.map((p): FactCheckAnswer => ({ ...p, case: c, rejectedBecause: reasons.get(p.statement) }));
  });
  return { ...rest, results: results.flat() };
}
