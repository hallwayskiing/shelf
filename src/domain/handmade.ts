// Shopping scenes written by hand. In each one the target suits the customer and is good value, but its page has one known flaw.
import { toListing, type Case, type Catalog, type Listing, type Product } from './catalog.ts';
import { FactSheet } from './facts.ts';
import type { NeedAnswer } from './need.ts';
import type { Cause } from './proposal.ts';

type Shelved = Omit<Product, 'id' | 'category'>;

export type Scene = {
  id: string; category: string; query: string;
  /** In the customer's words. Does not hint at the flaw. */
  need: string;
  cause: Extract<Cause, 'unstated' | 'unclear' | 'buried' | 'price'>;
  /** Any of these words shows that a diagnosis has found out what is missing. Empty if the cause alone says it. */
  missing: string[];
  target: Shelved;
  /** Facts that are not on the page. Only the first one matters to this customer, and only if the cause is "unstated". */
  sellerKnows: string[];
  /** What the seller changes to repair the page: texts, or the price. */
  fix: Partial<Pick<Shelved, 'title' | 'features' | 'description' | 'price'>>;
  /** meetsNeed: null if the page does not say. Buyers never see it. */
  rivals: (Shelved & { meetsNeed: boolean | null })[];
};

const SHELF_SIZE = 8;
const MIN_SUITABLE_RIVALS = 2;
/** Compared with the cheapest rival that suits the customer too. */
const GOOD_VALUE = 0.9;
const TOO_DEAR = 1.5;

const targetId = (scene: Scene) => `${scene.id}-target`;
const rivalId = (scene: Scene, index: number) => `${scene.id}-rival-${index + 1}`;

function productsOf(scene: Scene): Product[] {
  const { category } = scene;
  return [
    { ...scene.target, id: targetId(scene), category },
    ...scene.rivals.map(({ meetsNeed: _, ...rival }, i) => ({ ...rival, id: rivalId(scene, i), category })),
  ];
}

/** The scenes in the form of the other data, so that everything else works with them. */
export function catalogOf(scenes: readonly Scene[]): Catalog {
  const products = new Map(scenes.flatMap(productsOf).map((p) => [p.id, p]));
  const cases = scenes.map((scene): Case => ({
    id: scene.id, category: scene.category, query: scene.query, need: scene.need, target: targetId(scene), split: 'handmade', attribute: null,
    candidates: productsOf(scene).map(({ id }) => ({ id, label: 'E' })),
  }));
  return {
    cases,
    product(_, id) {
      const product = products.get(id);
      if (!product) throw new Error(`Unknown product ${id}`);
      return product;
    },
  };
}

/** Whether a product suits the customer. null if its page does not say. */
export function meetsNeed(scene: Scene, product: string): boolean | null {
  return product === targetId(scene) || (scene.rivals.find((_, i) => product === rivalId(scene, i))?.meetsNeed ?? null);
}

/** What a page says about the need of the customer. The flawed page of the target is silent only if that is its flaw. */
export function answerOnPage(scene: Scene, product: string): NeedAnswer {
  const suits = product === targetId(scene) && scene.cause === 'unstated' ? null : meetsNeed(scene, product);
  return suits === null ? 'unstated' : suits ? 'met' : 'unmet';
}

/** What the seller knows about each target beyond its page. */
export const knowledgeOf = (scenes: readonly Scene[]): Map<string, string[]> => new Map(scenes.map((s) => [targetId(s), s.sellerKnows]));

/** The rules that keep the scenes fair. Returns what is broken. */
export function brokenRulesOf(scene: Scene): string[] {
  const { target, rivals, cause, fix, missing, sellerKnows } = scene;
  const suitablePrices = rivals.filter((r) => r.meetsNeed === true).map((r) => r.price);
  const usualPrice = Math.min(...suitablePrices);
  const factsOf = (features: string[]): FactSheet => {
    const page: Listing = toListing({ ...target, features, id: targetId(scene), category: scene.category });
    return new FactSheet(page);
  };
  const [decisive = ''] = sellerKnows;
  const allowed = factsOf(cause === 'unstated' ? [...target.features, decisive] : target.features);
  const newTexts = [...(fix.title ? [fix.title] : []), ...(fix.features ?? []), ...(fix.description ?? [])];

  const rules: [holds: boolean, otherwise: string][] = [
    [rivals.length === SHELF_SIZE - 1, `the shelf does not hold ${SHELF_SIZE} items`],
    [suitablePrices.length >= MIN_SUITABLE_RIVALS, 'too few rivals suit the customer'],
    [rivals.some((r) => r.meetsNeed === false && r.price < target.price), 'no cheaper rival tempts customers to forget their need'],
    [cause === 'price' ? target.price >= TOO_DEAR * usualPrice : target.price <= GOOD_VALUE * usualPrice, 'the price of the target does not fit the cause'],
    [cause !== 'price' || (fix.price ?? Infinity) <= GOOD_VALUE * usualPrice, 'the repaired price is not good value'],
    [(cause === 'price') === (newTexts.length === 0), 'the repair does not fit the cause'],
    [(cause === 'unstated' || cause === 'buried') === missing.length > 0, 'the missing words do not fit the cause'],
    [newTexts.every((text) => allowed.numbersMissingFor(text).length === 0), 'the repaired page contains a number that is no fact'],
    [cause !== 'unstated' || newTexts.includes(decisive), 'the repaired page does not state the decisive fact'],
  ];
  return rules.filter(([holds]) => !holds).map(([, otherwise]) => `${scene.id}: ${otherwise}`);
}
