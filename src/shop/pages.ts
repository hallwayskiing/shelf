// How the shop presents products. Items are numbered by position, so that real product ids give nothing away.
import type { Listing } from '../domain/catalog.ts';

export type Card = { item: string; title: string; brand: string | null; price: string; rating: number; reviews: number };
export type Page = Card & { features: string[]; description: string[]; attributes: Record<string, string> };

export const itemName = (position: number): string => `item-${position + 1}`;

export const cardOf = (l: Listing, item: string): Card => ({
  item, title: l.title, brand: l.brand, price: `$${l.price.toFixed(2)}`, rating: l.rating, reviews: l.ratingCount,
});

export const pageOf = (l: Listing, item: string): Page => ({
  ...cardOf(l, item), features: l.features, description: l.description, attributes: l.attributes,
});
