import type { Listing } from './catalog.ts';
import type { Draft, Rejection } from './draft.ts';
import type { Metered } from './metering.ts';
import type { Scenario } from './scenario.ts';
import type { Trip } from './trip.ts';

/** scenario: who was shopping and what was on the shelf. */
export type Visit = { scenario: Scenario; trip: Trip };

/** All that an improver gets to know. */
export type Brief = { query: string; target: Listing; rivals: Listing[]; visits: Visit[] };

/** The kinds of reasons for passing over a listing. Only some of them are a matter of its texts. */
export const CAUSES = {
  buried: { means: 'The page of our-item says what customers look for, but its title does not', isForWriter: true },
  unclear: { means: 'The texts of our-item are confusing or misleading', isForWriter: true },
  unstated: { means: 'Nothing on the page of our-item says what customers look for, so the seller would have to add it', isForWriter: false },
  price: { means: 'our-item costs too much for these customers or next to its rivals', isForWriter: false },
  reputation: { means: 'The rating, the number of reviews or the brand of our-item puts customers off', isForWriter: false },
} as const;
export type Cause = keyof typeof CAUSES;

/** Why customers passed over the listing. missing: what they look for and do not see. question: what to ask the merchant. Both may be empty. */
export type Problem = { cause: Cause; problem: string; evidence: string; missing: string; question: string; remedy: string };

/** answers: of the merchant. rejections: every statement that was turned down on the way, also those that were corrected later. */
export type Proposal = Metered & { problems: Problem[]; answers: { question: string; answer: string | null }[]; drafts: Draft[]; rejections: Rejection[] };

/** Facts that the page did not state before. */
export const confirmedIn = ({ answers }: Proposal): string[] => answers.flatMap(({ answer }) => answer ?? []);

/** What the agents left behind for one product, so that other buyers can shop with it later. */
export type FinishedPage = { scenario: string; page: Listing; isRewritten: boolean };
