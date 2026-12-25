// Checks all statements of a text against the facts in one call, with one yes/no question per statement.
import type { FactSheet } from '../../domain/facts.ts';
import type { Metered } from '../../domain/metering.ts';
import type { Judge, SpendCap } from '../../ports.ts';
import type { PricedModel } from '../pricing.ts';
import { decide, type DecisionsApi } from './decisions.ts';

const PROMPT_VERSION = 1;
const nameOf = (position: number) => `statement-${position + 1}`;

export class DecisionsJudge implements Judge {
  readonly id: string;
  readonly api: DecisionsApi;
  readonly model: PricedModel;
  readonly cap: SpendCap;
  constructor(api: DecisionsApi, model: PricedModel, cap: SpendCap) {
    this.api = api;
    this.model = model;
    this.cap = cap;
    this.id = `judge-v${PROMPT_VERSION}/${model}`;
  }

  async judge(facts: FactSheet, statements: readonly string[]): Promise<Metered & { supported: number[] }> {
    const input = ['Facts that the seller has confirmed about a product:', ...facts.facts.map((fact) => `- ${fact}`)].join('\n');
    const questions = Object.fromEntries(statements.map((statement, i) => [nameOf(i), {
      type: 'noul' as const,
      instructions: `Do the facts support everything that this statement from the product page says? Statement: ${JSON.stringify(statement)}`,
      criteria: {
        true_description: 'The facts state all of it, in whatever words, or it follows from them without other knowledge',
        false_description: 'Some part is missing from the facts, goes further than they do, or changes their meaning',
      },
    }]));
    const { answers, ...spent } = await decide(this, input, questions);
    const supported = statements.map((_, i) => {
      const answer = answers[nameOf(i)];
      if (answer?.type !== 'noul') throw new Error('The model did not answer every question');
      return answer.noul;
    });
    return { ...spent, supported };
  }
}
