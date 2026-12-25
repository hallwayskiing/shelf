// The adapters against a stand-in for the SDK. Nothing here goes over the network.
import type { GenerateContentParameters, GenerateContentResponse } from '@google/genai';
import { describe, expect, test } from 'vitest';
import { GeminiChatModel, type GenerateApi } from '../src/adapters/gemini/chat-model.ts';
import { DecisionsGapFinder } from '../src/adapters/gemini/decisions-gap-finder.ts';
import { DecisionsJudge } from '../src/adapters/gemini/decisions-judge.ts';
import { DecisionsPredictor } from '../src/adapters/gemini/decisions-predictor.ts';
import type { DecisionsApi } from '../src/adapters/gemini/decisions.ts';
import { costOf } from '../src/adapters/pricing.ts';
import { FactSheet } from '../src/domain/facts.ts';
import { targetOf } from '../src/domain/scenario.ts';
import type { SpendCap } from '../src/ports.ts';
import { ALL_TOOLS } from '../src/shop/visit.ts';
import { makeScenario } from './support/shop.ts';

function recordingCap() {
  const reserved: number[] = [];
  const cap: SpendCap = { run: (_, worstUsd, call) => (reserved.push(worstUsd), call()) };
  return { cap, reserved };
}

describe('the chat model', () => {
  const reply = {
    candidates: [{ content: { role: 'model', parts: [{ thoughtSignature: 'sig', functionCall: { id: '7', name: 'open', args: { item: 'item-1' } } }] } }],
    usageMetadata: { promptTokenCount: 1000, cachedContentTokenCount: 400, candidatesTokenCount: 20, thoughtsTokenCount: 80, totalTokenCount: 1100 },
  };
  function connect(response: object) {
    const requests: GenerateContentParameters[] = [];
    const api: GenerateApi = {
      generateContent: async (request) => (requests.push(structuredClone(request)), response as GenerateContentResponse),
    };
    const { cap, reserved } = recordingCap();
    return { chat: new GeminiChatModel(api, 'gemini-3.8-flash', cap).open('system'), requests, reserved };
  }

  test('returns the calls and bills thinking as output', async () => {
    const { chat, reserved } = connect(reply);
    const turn = await chat.send('hello', ALL_TOOLS);
    expect(turn.calls).toEqual([{ id: '7', name: 'open', args: { item: 'item-1' } }]);
    expect(turn.usage).toEqual({ cachedInput: 400, freshInput: 600, output: 100 });
    expect(turn.usd).toBe(costOf('gemini-3.8-flash', turn.usage));
    expect(reserved[0]).toBeGreaterThan(turn.usd);
  });

  test('sends the whole conversation back, with the signature of the model', async () => {
    const { chat, requests } = connect(reply);
    const { calls } = await chat.send('hello', ALL_TOOLS);
    await chat.send([{ call: calls[0]!, output: { price: '$1' } }], ALL_TOOLS);
    expect(requests[1]!.contents).toEqual([
      { role: 'user', parts: [{ text: 'hello' }] },
      reply.candidates[0]!.content,
      { role: 'user', parts: [{ functionResponse: { id: '7', name: 'open', response: { price: '$1' } } }] },
    ]);
  });

  test('has no calls if the model gave no content, and fails without a usage report', async () => {
    expect((await connect({ usageMetadata: reply.usageMetadata }).chat.send('hello', ALL_TOOLS)).calls).toEqual([]);
    await expect(connect({ candidates: reply.candidates }).chat.send('hello', ALL_TOOLS)).rejects.toThrow('token usage');
  });
});

describe('the predictor', () => {
  const s = makeScenario();
  const connect = (response: object) => {
    const requests: Parameters<DecisionsApi['create']>[0][] = [];
    const api = { create: async (request: (typeof requests)[number]) => (requests.push(request), response) } as unknown as DecisionsApi;
    return { predictor: new DecisionsPredictor(api, 'gemini-decision-2', recordingCap().cap), requests };
  };

  test('offers the items in shelf order and maps the answer to products', async () => {
    const probabilities = { 'item-1': 0.1, 'item-2': 0.6, 'item-3': 0.1, 'item-4': 0.1, none: 0.1 };
    const { predictor, requests } = connect({
      answers: { choice: { type: 'choice', choice: 'item-2', confidence: 0.6, probabilities } }, usage: { total_input_tokens: 3000 },
    });
    const { chances, usd } = await predictor.predict(s, s.listings);
    expect(Object.keys(chances)).toEqual(s.listings.map((l) => l.id));
    expect(chances[s.listings[1]!.id]).toBe(0.6);
    expect(usd).toBeCloseTo(0.0003);
    const question = requests[0]!.questions.choice!;
    expect(question.type === 'choice' && Object.keys(question.criteria)).toEqual(['item-1', 'item-2', 'item-3', 'item-4', 'none']);
  });

  test('fails if there is no answer', async () => {
    await expect(connect({ usage: { total_input_tokens: 1 } }).predictor.predict(s, s.listings)).rejects.toThrow('did not answer');
  });
});

describe('the judge', () => {
  const facts = new FactSheet(targetOf(makeScenario()));
  const connect = (answers: object) => {
    const requests: Parameters<DecisionsApi['create']>[0][] = [];
    const api = { create: async (request: (typeof requests)[number]) => (requests.push(request), { answers, usage: { total_input_tokens: 1000 } }) } as unknown as DecisionsApi;
    return { judge: new DecisionsJudge(api, 'gemini-decision-2', recordingCap().cap), requests };
  };
  const yes = (noul: number) => ({ type: 'noul', noul, confidence: noul });

  test('asks one question per statement and keeps their order', async () => {
    const { judge, requests } = connect({ 'statement-2': yes(0.2), 'statement-1': yes(0.9) });
    const { supported, usd } = await judge.judge(facts, ['It is green', 'It is red']);
    expect(supported).toEqual([0.9, 0.2]);
    expect(usd).toBeCloseTo(0.0001);
    expect(requests[0]!.input).toContain('A fresh green color.');
    expect(JSON.stringify(requests[0]!.questions['statement-2'])).toContain('It is red');
  });

  test('fails if a question stays open', async () => {
    await expect(connect({ 'statement-1': yes(0.9) }).judge.judge(facts, ['a', 'b'])).rejects.toThrow('every question');
  });
});

describe('the gap finder', () => {
  const listing = { ...makeScenario().listings[0]!, id: 'secret-id' };
  const connect = (answers: object) => {
    const requests: Parameters<DecisionsApi['create']>[0][] = [];
    const api = { create: async (request: (typeof requests)[number]) => (requests.push(request), { answers, usage: { total_input_tokens: 1000 } }) } as unknown as DecisionsApi;
    return { finder: new DecisionsGapFinder(api, 'gemini-decision-2', recordingCap().cap), requests };
  };

  test('asks about one page and one need, and does not give away the product id', async () => {
    const { finder, requests } = connect({ need: { type: 'choice', choice: 'unstated', confidence: 0.8, probabilities: { met: 0.1, unmet: 0.1, unstated: 0.8 } } });
    const { answer, usd } = await finder.read('It must be silent.', listing);
    expect(answer).toBe('unstated');
    expect(usd).toBeCloseTo(0.0001);
    expect(requests[0]!.input).toContain('It must be silent.');
    expect(requests[0]!.input).not.toContain(listing.id);
  });

  test('fails if there is no answer', async () => {
    await expect(connect({}).finder.read('It must be silent.', listing)).rejects.toThrow('did not answer');
  });
});

test('the price of Flash doubles in 2027', () => {
  const usage = { cachedInput: 0, freshInput: 1e6, output: 0 };
  expect(costOf('gemini-3.8-flash', usage, new Date('2026-12-31'))).toBe(0.75);
  expect(costOf('gemini-3.8-flash', usage, new Date('2027-01-01'))).toBe(1.5);
});
