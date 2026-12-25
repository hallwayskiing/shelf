// Plays the buyer without a model: opens the most appealing results, then buys the best of them. It costs nothing.
import { seeded } from '../../domain/random.ts';
import type { Chat, ChatModel, ToolCall, ToolResult, Turn } from '../../ports.ts';
import type { Card, Page } from '../../shop/pages.ts';
import { asIfReal } from './metering.ts';
import { appealOf } from './taste.ts';

const OPENED = 3;
const LUCK = 0.5;

export class FakeChatModel implements ChatModel {
  readonly id = 'fake-v1';

  open(system: string): Chat {
    let results: Card[] = [];
    let query = '';
    let charactersRead = system.length;

    const best = (pages: readonly Card[], count: number): string[] => {
      const score = (page: Card) => appealOf(page, query, results) + LUCK * gumbel(query, page.item);
      return pages.toSorted((a, b) => score(b) - score(a)).slice(0, count).map((page) => page.item);
    };

    const decide = (message: string | ToolResult[]): ToolCall[] => {
      if (typeof message === 'string') {
        ({ search: query, results } = JSON.parse(message) as { search: string; results: Card[] });
        return best(results, OPENED).map((item) => ({ name: 'open', args: { item } }));
      }
      const [item] = best(message.map((m) => m.output as Page), 1);
      return [{ name: 'buy', args: { item, reason: 'It appeals most to the fake buyer' } }];
    };

    return {
      async send(message): Promise<Turn> {
        charactersRead += JSON.stringify(message).length;
        return { calls: decide(message), ...asIfReal(charactersRead) };
      },
    };
  }
}

/** The same luck for the same item in both arms of a pair. */
const gumbel = (query: string, item: string) => -Math.log(-Math.log(seeded('luck', query, item)() || Number.MIN_VALUE));
