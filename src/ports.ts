// What the application needs from the outside. Adapters implement these; the domain knows nothing about them.
import type { Listing } from './domain/catalog.ts';
import type { FactSheet } from './domain/facts.ts';
import type { Metered } from './domain/metering.ts';
import type { NeedAnswer } from './domain/need.ts';
import type { Scenario } from './domain/scenario.ts';
import type { Brief, Proposal } from './domain/proposal.ts';
import type { Prediction, Trip } from './domain/trip.ts';

export type Tool = { name: string; description: string; parameters: Record<string, unknown> };
export type ToolCall = { id?: string; name: string; args: unknown };
export type ToolResult = { call: ToolCall; output: Record<string, unknown> };
export type Turn = Metered & { calls: ToolCall[] };

/** One conversation. It remembers what was said, so each message only carries what is new. */
export interface Chat {
  /** The model must answer with calls of these tools. */
  send(message: string | ToolResult[], tools: readonly Tool[]): Promise<Turn>;
}
export interface ChatModel {
  readonly id: string;
  open(system: string): Chat;
}

/** id: changes whenever the behaviour may change, because finished work is reused by it. */
export interface Buyer {
  readonly id: string;
  shop(s: Scenario, shelf: readonly Listing[]): Promise<Trip>;
}
export interface Predictor {
  readonly id: string;
  predict(s: Scenario, shelf: readonly Listing[]): Promise<Prediction>;
}

/** Says quickly how likely each statement is to be backed by the facts, in the order of the statements. */
export interface Judge {
  readonly id: string;
  judge(facts: FactSheet, statements: readonly string[]): Promise<Metered & { supported: number[] }>;
}
/** Reads from a page, without shopping, whether the product meets a need. */
export interface GapFinder {
  readonly id: string;
  read(need: string, listing: Listing): Promise<Metered & { answer: NeedAnswer }>;
}
/** Answers questions about a product with facts it can vouch for, in the order of the questions. null: it does not know. */
export interface Merchant {
  readonly id: string;
  answer(listing: Listing, questions: readonly string[]): Promise<Metered & { answers: (string | null)[] }>;
}
/** Suggests new texts for a listing that customers passed over. */
export interface Improver {
  readonly id: string;
  propose(brief: Brief): Promise<Proposal>;
}

/** Remembers finished work, so that a run can be interrupted and continued without paying twice. */
export interface Journal {
  find<T>(key: string): T | undefined;
  save(key: string, result: unknown): void;
}

export class BudgetExceeded extends Error {
  override name = 'BudgetExceeded';
}
/** Every paid call goes through here. */
export interface SpendCap {
  run<T extends Metered>(what: string, worstUsd: number, call: () => Promise<T>): Promise<T>;
}
