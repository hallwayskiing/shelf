import { z } from 'zod';
import { LIMITS } from '../../domain/draft.ts';
import { CAUSES, type Cause } from '../../domain/proposal.ts';
import { formOf } from '../interview.ts';

const MAX_PROBLEMS = 2;

const statement = z.string().min(1).max(LIMITS.statement);
const draft = z.object({
  title: z.string().min(1).max(LIMITS.title),
  features: z.array(statement).min(1).max(LIMITS.features),
  description: z.array(statement).max(LIMITS.description),
});
const problems = z.array(z.object({
  cause: z.enum(Object.keys(CAUSES) as [Cause, ...Cause[]]),
  problem: z.string().describe('Why customers passed over our-item'),
  evidence: z.string().describe('What in the visits shows it'),
  missing: z.string().max(100).describe('What customers look for and do not see, in a few words. Only for the causes buried and unstated, otherwise empty'),
  question: z.string().max(200).describe('Only for the cause unstated, otherwise empty: one question to the seller whose answer would tell customers what they look for'),
  remedy: z.string().describe('What the seller should do about it'),
})).min(1).max(MAX_PROBLEMS);

export const REPORT_PROBLEMS = formOf('report_problems', 'Report the problems, the most important first.', z.object({ problems }));
export const SUBMIT_DRAFT = formOf('submit_draft', 'Submit the new texts.', draft);
export const GIVE_VERDICTS = formOf('give_verdicts', 'Give a verdict on every statement, in the order given.', z.object({
  verdicts: z.array(z.object({ statement: z.int().describe('Number of the statement'), reason: z.string().describe('One short sentence'), supported: z.boolean() })),
}));
