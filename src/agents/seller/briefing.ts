// How a brief is told to the agents on the seller's side. Items get names that stay the same across visits.
import { describeCustomer } from '../../domain/persona.ts';
import type { Brief, Visit } from '../../domain/proposal.ts';
import { pageOf } from '../../shop/pages.ts';

const OURS = 'our-item';

export function describeVisits({ query, target, rivals, visits }: Brief): Record<string, unknown> {
  const names = new Map([[target.id, OURS], ...rivals.map((r, i): [string, string] => [r.id, `rival-${i + 1}`])]);
  const nameOf = (id: string) => names.get(id) ?? 'unknown item';

  const describe = ({ scenario, trip }: Visit) => {
    const shelf = scenario.listings.map((l) => nameOf(l.id));
    // Reasons use the names that the buyer saw, which depend on the shelf.
    const inOurNames = (reason: string) => reason.replace(/\bitem-(\d+)\b/g, (found, position) => shelf[Number(position) - 1] ?? found);
    return {
      customer: describeCustomer(scenario.query, scenario.persona),
      order: shelf,
      steps: trip.steps.map(({ action, products, reason }) =>
        [action, products.map(nameOf).join(', '), reason && `because: ${inOurNames(reason)}`].filter(Boolean).join(' ')),
    };
  };
  return {
    search: query,
    items: [pageOf(target, OURS), ...rivals.map((r) => pageOf(r, nameOf(r.id)))],
    visits: visits.map(describe),
  };
}

export const HOW_THE_SHOP_WORKS = `Customers send an AI assistant to the shop. It first sees the search results: title, brand, price, rating and number of reviews. It opens or compares some of the items. Then it buys one item or leaves.`;

export const WRITING_RULES = `Rules for the texts:
- Say only what the facts state. Do not guess, do not add what you know about such products, and do not praise the product beyond the facts.
- Use names and numbers exactly as the facts give them.
- Keep the facts that limit the product, such as size, amount, material and what it fits. A customer must not be misled about what they get.
- Every feature and every description entry is one sentence that makes sense by itself.
- Describe the product. Do not mention prices, ratings, reviews, customers or other products, and do not tell the reader what to do.`;
