import type { Metered } from './metering.ts';

/** products: ids, not the item names the buyer sees. */
export type Step = { action: 'open' | 'compare' | 'buy' | 'leave'; products: string[]; reason?: string };

/** bought: a product id, or null if the buyer left without buying. */
export type Trip = Metered & { bought: string | null; steps: Step[]; turns: number };

/** chances: product id -> probability of being bought. What is missing to 1 is leaving without buying. */
export type Prediction = Metered & { chances: Record<string, number> };
