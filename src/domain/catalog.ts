// The data the experiments start from. scripts/prepare.py writes it.
export type Split = 'pilot' | 'screen' | 'confirm' | 'holdout' | 'handmade';

export type Product = {
  id: string; category: string; title: string; price: number; rating: number; ratingCount: number;
  brand: string | null; features: string[]; description: string[]; details: Record<string, unknown>;
};

/** One shopping need with the products that could meet it. */
export type Case = {
  id: string; category: string; query: string; target: string; split: Split;
  /** A word of the query that the target states and not all rivals do. Pilot cases always have one. */
  attribute: string | null;
  /** What the customer needs beyond the query. Only handmade cases have one. */
  need?: string;
  candidates: { id: string; label: 'E' | 'S' }[];
};

export type Catalog = { cases: Case[]; product(category: string, id: string): Product };

/** What a shop shows of a product. Experiments change listings, never products. */
export type Listing = {
  id: string; title: string; price: number; rating: number; ratingCount: number; brand: string | null;
  features: string[]; description: string[]; attributes: Record<string, string>;
};

export function toListing(p: Product): Listing {
  const attributes = Object.fromEntries(Object.entries(p.details).filter((e): e is [string, string] => typeof e[1] === 'string'));
  const { id, title, price, rating, ratingCount, brand, features, description } = p;
  return { id, title, price, rating, ratingCount, brand, features, description, attributes };
}
