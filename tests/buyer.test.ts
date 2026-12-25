import { describe, expect, test } from 'vitest';
import { AgentBuyer } from '../src/agents/buyer.ts';
import type { ChatModel, ToolCall, ToolResult } from '../src/ports.ts';
import { ShopVisit } from '../src/shop/visit.ts';
import { makeScenario } from './support/shop.ts';

const spent = { usage: { cachedInput: 1, freshInput: 10, output: 2 }, usd: 0.5 };

/** Says its lines in order and keeps what it was told. */
function scripted(...turns: ToolCall[][]) {
  const heard: { message: string | ToolResult[]; tools: string[] }[] = [];
  const model: ChatModel = {
    id: 'scripted',
    open: () => ({
      async send(message, tools) {
        heard.push({ message, tools: tools.map((t) => t.name) });
        return { calls: turns[heard.length - 1] ?? turns.at(-1)!, ...spent };
      },
    }),
  };
  return { model, heard };
}
const call = (name: string, args: unknown): ToolCall => ({ name, args });

describe('the buyer agent', () => {
  const s = makeScenario();
  const shop = (model: ChatModel) => new AgentBuyer(model).shop(s, s.listings);

  test('browses, buys, and reports its steps and cost', async () => {
    const { model } = scripted(
      [call('open', { item: 'item-1' }), call('open', { item: 'item-2' })],
      [call('compare', { items: ['item-1', 'item-2'] })],
      [call('buy', { item: 'item-2', reason: 'Cheaper' })],
    );
    const trip = await shop(model);
    const [first, second] = s.listings.map((l) => l.id);
    expect(trip).toMatchObject({ bought: second, turns: 3, usd: 1.5, usage: { freshInput: 30 } });
    expect(trip.steps.map((step) => [step.action, step.products])).toEqual([
      ['open', [first]], ['open', [second]], ['compare', [first, second]], ['buy', [second]],
    ]);
  });

  test('may leave without buying', async () => {
    const { model } = scripted([call('leave', { reason: 'Nothing fits' })]);
    expect((await shop(model)).bought).toBeNull();
  });

  test('is told about its mistakes and can go on', async () => {
    const { model, heard } = scripted(
      [call('open', { item: 'item-99' }), call('open', {}), call('steal', {})],
      [call('buy', { item: 'item-1', reason: 'Fits' })],
    );
    expect((await shop(model)).steps).toHaveLength(1);
    const results = heard[1]!.message as ToolResult[];
    expect(results.map((r) => typeof r.output.error)).toEqual(['string', 'string', 'string']);
  });

  test('has to decide in the last turn', async () => {
    const { model, heard } = scripted([call('open', { item: 'item-1' })]);
    await expect(shop(model)).rejects.toThrow('did not decide');
    expect(heard).toHaveLength(8);
    expect(heard.at(-1)!.tools).toEqual(['buy', 'leave']);
  });

  test('fails if the model does not use a tool', async () => {
    await expect(shop(scripted([]).model)).rejects.toThrow('without using a tool');
  });
});

test('the prompt states the need and the budget, and how long the visit may last', async () => {
  const s = { ...makeScenario(), persona: { budgetUsd: 25, priorities: ['a low price', 'high quality'] } };
  let prompt = '';
  const { model } = scripted([call('leave', { reason: 'Nothing fits' })]);
  await new AgentBuyer({ ...model, open: (system) => ((prompt = system), model.open(system)) }).shop(s, s.listings);
  expect(prompt).toContain('green stapler for school');
  expect(prompt).toContain('$25');
  expect(prompt).toContain('a low price and high quality');
  expect(prompt).toContain('8 turns');
});

test('the shop never shows product ids', () => {
  const s = makeScenario();
  const visit = new ShopVisit(s.listings.map((l) => ({ ...l, title: 'A stapler' })));
  const shown = JSON.stringify([visit.results(), visit.use(call('open', { item: 'item-1' })), visit.use(call('compare', { items: ['item-1', 'item-2'] }))]);
  for (const { id } of s.listings) expect(shown).not.toContain(id);
});
