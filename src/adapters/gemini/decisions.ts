// One call of the Decisions API: many questions about one input, billed by the tokens read.
import type { GoogleGenAI } from '@google/genai';
import type { Metered, Usage } from '../../domain/metering.ts';
import type { SpendCap } from '../../ports.ts';
import { costOf, type PricedModel } from '../pricing.ts';

export type DecisionsApi = Pick<GoogleGenAI['decisions'], 'create'>;
type Questions = Parameters<DecisionsApi['create']>[0]['questions'];
type Answers = NonNullable<Awaited<ReturnType<DecisionsApi['create']>>['answers']>;

const usageFor = (tokens: number): Usage => ({ cachedInput: 0, freshInput: tokens, output: 0 });

export function decide(
  { api, model, cap }: { api: DecisionsApi; model: PricedModel; cap: SpendCap }, input: string, questions: Questions,
): Promise<Metered & { answers: Answers }> {
  // One token per character is far more than the text can have.
  const worst = costOf(model, usageFor(input.length + JSON.stringify(questions).length));
  return cap.run(model, worst, async () => {
    const response = await api.create({ model, input, questions });
    const tokens = response.usage?.total_input_tokens;
    if (tokens === undefined) throw new Error('The model did not report its token usage');
    return { answers: response.answers ?? {}, usage: usageFor(tokens), usd: costOf(model, usageFor(tokens)) };
  });
}
