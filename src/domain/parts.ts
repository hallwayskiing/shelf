// A listing below its title, cut into the pieces that can be left out one by one: sentences and attributes.
import type { Listing } from './catalog.ts';

export type Part = { text: string };
type Cut = { features: Part[][]; description: Part[][]; attributes: (Part & { name: string; value: string })[] };

export const sentencesOf = (paragraph: string): string[] => paragraph.split(/(?<=[.!?])\s+/);
const partsOf = (paragraph: string): Part[] => sentencesOf(paragraph).map((text) => ({ text }));

export class ListingParts {
  private readonly listing: Listing;
  private readonly cut: Cut;
  constructor(listing: Listing) {
    this.listing = listing;
    this.cut = {
      features: listing.features.map(partsOf),
      description: listing.description.map(partsOf),
      attributes: Object.entries(listing.attributes).map(([name, value]) => ({ name, value, text: `${name} ${value}` })),
    };
  }

  all(): Part[] {
    return [...this.cut.features.flat(), ...this.cut.description.flat(), ...this.cut.attributes];
  }

  without(removed: ReadonlySet<Part>): Listing {
    const remaining = (paragraphs: Part[][]) =>
      paragraphs.map((parts) => parts.filter((p) => !removed.has(p)).map((p) => p.text).join(' ')).filter(Boolean);
    return {
      ...this.listing,
      features: remaining(this.cut.features),
      description: remaining(this.cut.description),
      attributes: Object.fromEntries(this.cut.attributes.filter((p) => !removed.has(p)).map((p) => [p.name, p.value])),
    };
  }
}

export const lengthOf = (parts: Iterable<Part>): number => [...parts].reduce((sum, p) => sum + p.text.length, 0);
