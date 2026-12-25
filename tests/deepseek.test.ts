// The adapter against a stand-in for the API. Nothing here goes over the network.
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { DeepSeekChatModel } from '../src/adapters/deepseek/chat-model.ts';
import { openDeepSeek, type ApiMessage, type Completion, type CompletionRequest } from '../src/adapters/deepseek/client.ts';
import { costOf } from '../src/adapters/pricing.ts';
import type { SpendCap } from '../src/ports.ts';
import { ALL_TOOLS } from '../src/shop/visit.ts';

const usage = { prompt_cache_hit_tokens: 400, prompt_cache_miss_tokens: 600, completion_tokens: 100 };
const calling = (args: string): Completion['choices'][0]['message'] =>
  ({ role: 'assistant', content: null, reasoning_content: 'Let me look.', tool_calls: [{ id: '7', type: 'function', function: { name: 'open', arguments: args } }] });
const open = calling('{"item":"item-1"}');
const chatter: ApiMessage = { role: 'assistant', content: 'I would open item 1.', reasoning_content: 'Hm.' };

/** Gives the answers in order, and the last one again and again. */
function connect(...answers: object[]) {
  const requests: CompletionRequest[] = [];
  const reserved: number[] = [];
  const cap: SpendCap = { run: (_, worstUsd, call) => (reserved.push(worstUsd), call()) };
  const complete = async (request: CompletionRequest) => (requests.push(structuredClone(request)), (answers[requests.length - 1] ?? answers.at(-1)) as Completion);
  return { chat: new DeepSeekChatModel({ complete }, cap).open('system'), requests, reserved };
}
const saying = (message: object) => ({ choices: [{ message }], usage });

describe('the chat model', () => {
  beforeEach(() => void vi.useFakeTimers({ now: new Date('2026-12-26T12:00:00Z') }));
  afterEach(() => void vi.useRealTimers());

  test('returns the calls and what they cost', async () => {
    const { chat, reserved } = connect(saying(open));
    const turn = await chat.send('hello', ALL_TOOLS);
    expect(turn.calls).toEqual([{ id: '7', name: 'open', args: { item: 'item-1' } }]);
    expect(turn.usage).toEqual({ cachedInput: 400, freshInput: 600, output: 100 });
    expect(turn.usd).toBeCloseTo((400 * 0.003 + 600 * 0.15 + 100 * 0.6) / 1e6, 12);
    expect(reserved[0]).toBeGreaterThan(turn.usd);
  });

  test('sends the whole conversation back, with the reasoning of the model', async () => {
    const { chat, requests } = connect(saying(open));
    const { calls } = await chat.send('hello', ALL_TOOLS);
    await chat.send([{ call: calls[0]!, output: { price: '$1' } }], ALL_TOOLS);
    expect(requests[1]!.messages).toEqual([
      { role: 'system', content: 'system' }, { role: 'user', content: 'hello' }, open, { role: 'tool', tool_call_id: '7', content: '{"price":"$1"}' },
    ]);
  });

  test('reminds a model that does not call a tool, and counts the cost of every answer', async () => {
    const { chat, requests } = connect(saying(chatter), saying(open));
    const turn = await chat.send('hello', ALL_TOOLS);
    expect(turn.calls).toHaveLength(1);
    expect(turn.usage.output).toBe(200);
    expect(requests[1]!.messages.slice(-2)).toEqual([chatter, { role: 'user', content: 'Answer by calling one of the tools.' }]);
  });

  test('gives up reminding after two times', async () => {
    const { chat, requests } = connect(saying(chatter));
    expect((await chat.send('hello', ALL_TOOLS)).calls).toEqual([]);
    expect(requests).toHaveLength(3);
  });

  test('passes on arguments that are not JSON, so that the shop can turn them down', async () => {
    const { chat } = connect(saying(calling('{"item":')));
    expect((await chat.send('hello', ALL_TOOLS)).calls[0]!.args).toBe('{"item":');
  });

  test('fails without a usage report or an answer', async () => {
    await expect(connect({ choices: [{ message: open }] }).chat.send('hello', ALL_TOOLS)).rejects.toThrow('token usage');
    await expect(connect({ choices: [], usage }).chat.send('hello', ALL_TOOLS)).rejects.toThrow('no answer');
  });
});

describe('the client', () => {
  beforeEach(() => void vi.stubEnv('DEEPSEEK_API_KEY', 'test-key'));
  afterEach(() => void vi.unstubAllEnvs());
  const request = { model: 'deepseek-flash' } as CompletionRequest;
  const answering = (...statuses: number[]) => vi.fn(async () => {
    const status = statuses.shift() ?? 200;
    return new Response(status === 200 ? JSON.stringify(saying(open)) : 'no', { status });
  });

  test('tries again if the server is busy', async () => {
    const fetchFrom = answering(429, 503);
    expect(await openDeepSeek(fetchFrom, 0).complete(request)).toEqual(saying(open));
    expect(fetchFrom).toHaveBeenCalledTimes(3);
  });

  test('does not repeat a request that is wrong or cannot be paid', async () => {
    const fetchFrom = answering(402);
    await expect(openDeepSeek(fetchFrom, 0).complete(request)).rejects.toThrow('402');
    expect(fetchFrom).toHaveBeenCalledTimes(1);
  });

  test('needs a key', () => {
    vi.stubEnv('DEEPSEEK_API_KEY', '');
    expect(() => openDeepSeek()).toThrow('DEEPSEEK_API_KEY');
  });
});

test('DeepSeek costs twice as much in peak hours', () => {
  const million = { cachedInput: 0, freshInput: 1e6, output: 0 };
  const priceAt = (time: string) => costOf('deepseek-flash', million, new Date(time));
  expect([priceAt('2026-12-25T02:00:00Z'), priceAt('2026-12-25T09:59:00Z')]).toEqual([0.3, 0.3]);
  // Between the peaks, after them, and on a Saturday.
  expect([priceAt('2026-12-25T04:00:00Z'), priceAt('2026-12-25T10:00:00Z'), priceAt('2026-12-26T02:00:00Z')]).toEqual([0.15, 0.15, 0.15]);
});
