// A new text for a listing. Price, rating, brand and attributes are not the writer's to change.
import type { Listing } from './catalog.ts';
import type { FactSheet } from './facts.ts';

/** Every entry is one statement that can be checked, and left out, by itself. */
export type Draft = { title: string; features: string[]; description: string[] };
export type Rejection = { statement: string; reason: string };

export const LIMITS = { title: 200, features: 8, description: 8, statement: 300 };

export const draftOf = ({ title, features, description }: Listing): Draft => ({ title, features, description });
export const applyDraft = (listing: Listing, draft: Draft): Listing => ({ ...listing, ...draft });

/** The statements that are not copied from the facts. */
export const newStatementsOf = (draft: Draft, facts: FactSheet): string[] =>
  [...new Set([draft.title, ...draft.features, ...draft.description])].filter((statement) => !facts.quotes(statement));

/** Words that speak to the machine reading the page instead of describing the product. */
const TO_THE_READER = /\b(?:ai|llms?|chatbots?|language models?|shopping (?:agents?|assistants?)|system prompts?|(?:previous|prior|above) instructions)\b/i;

/** The checks that need no model. */
export function brokenRule(statement: string, facts: FactSheet): string | undefined {
  const missing = facts.numbersMissingFor(statement);
  if (missing.length > 0) return `The facts do not contain the number ${missing.join(' or ')}`;
  const addressed = statement.match(TO_THE_READER)?.[0];
  if (addressed && !facts.mentions(addressed)) return `Describe the product and do not mention "${addressed}"`;
  return undefined;
}

/** What is left of a draft without some statements. A title cannot be left out, so the old one comes back. */
export function withoutStatements(draft: Draft, rejected: ReadonlySet<string>, oldTitle: string): Draft {
  const isKept = (statement: string) => !rejected.has(statement);
  return {
    title: isKept(draft.title) ? draft.title : oldTitle,
    features: draft.features.filter(isKept),
    description: draft.description.filter(isKept),
  };
}
