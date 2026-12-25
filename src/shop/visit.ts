// One visit to the simulated shop: the tools a buyer can use, and a record of what it did with them.
import { z } from 'zod';
import type { Listing } from '../domain/catalog.ts';
import type { Step } from '../domain/trip.ts';
import type { Tool, ToolCall } from '../ports.ts';
import { toolFrom } from '../tools.ts';
import { cardOf, itemName, pageOf, type Card } from './pages.ts';

const item = z.string().describe('Item name from the results, such as item-2');
const reason = z.string().describe('The deciding reason, in one short sentence');
const ACTIONS = {
  open: { description: 'Open the product page of one item.', args: z.object({ item }) },
  compare: { description: 'See prices, ratings and attributes of several items side by side.', args: z.object({ items: z.array(item).min(2).max(4) }) },
  buy: { description: 'Buy one item. This ends the visit.', args: z.object({ item, reason }) },
  leave: { description: 'Leave without buying, if no item is suitable. This ends the visit.', args: z.object({ reason }) },
};

const toolFor = (name: keyof typeof ACTIONS): Tool => toolFrom(name, ACTIONS[name].description, ACTIONS[name].args);
export const DECIDING_TOOLS: readonly Tool[] = [toolFor('buy'), toolFor('leave')];
export const ALL_TOOLS: readonly Tool[] = [toolFor('open'), toolFor('compare'), ...DECIDING_TOOLS];

/** A mistake the buyer can correct itself, so it is told about it. */
class UseError extends Error {}

export class ShopVisit {
  readonly steps: Step[] = [];
  private readonly items: Map<string, Listing>;
  constructor(shelf: readonly Listing[]) {
    this.items = new Map(shelf.map((listing, position) => [itemName(position), listing]));
  }

  /** undefined while the visit goes on. */
  get outcome(): { bought: string | null } | undefined {
    const last = this.steps.at(-1);
    if (last?.action === 'buy') return { bought: last.products[0]! };
    if (last?.action === 'leave') return { bought: null };
    return undefined;
  }

  results(): Card[] {
    return [...this.items].map(([name, listing]) => cardOf(listing, name));
  }

  use(call: ToolCall): Record<string, unknown> {
    try {
      return this.perform(call);
    } catch (e) {
      if (e instanceof UseError || e instanceof z.ZodError) return { error: e.message };
      throw e;
    }
  }

  private perform({ name, args }: ToolCall): Record<string, unknown> {
    switch (name) {
      case 'open': {
        const { item } = ACTIONS.open.args.parse(args);
        const listing = this.find(item);
        this.steps.push({ action: 'open', products: [listing.id] });
        return pageOf(listing, item);
      }
      case 'compare': {
        const { items } = ACTIONS.compare.args.parse(args);
        const listings = items.map((i) => this.find(i));
        this.steps.push({ action: 'compare', products: listings.map((l) => l.id) });
        return { items: listings.map((l, i) => ({ ...cardOf(l, items[i]!), attributes: l.attributes })) };
      }
      case 'buy': {
        const { item, reason } = ACTIONS.buy.args.parse(args);
        this.steps.push({ action: 'buy', products: [this.find(item).id], reason });
        return { done: true };
      }
      case 'leave': {
        const { reason } = ACTIONS.leave.args.parse(args);
        this.steps.push({ action: 'leave', products: [], reason });
        return { done: true };
      }
      default:
        throw new UseError(`There is no tool called ${name}`);
    }
  }

  private find(item: string): Listing {
    const listing = this.items.get(item);
    if (!listing) throw new UseError(`There is no ${item}. The items are ${[...this.items.keys()].join(', ')}`);
    return listing;
  }
}
