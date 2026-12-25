// USD per million tokens on the paid tier, checked in 2026-12. For estimates and the spending cap; the provider's bill is authoritative.
import type { Usage } from '../domain/metering.ts';

const PRICES = {
  'gemini-3.8-flash': { cachedInput: 0.075, freshInput: 0.75, output: 3.75, doublesOn: new Date('2027-01-01T00:00:00Z') },
  'gemini-decision-2': { cachedInput: 0.1, freshInput: 0.1, output: 0, doublesOn: undefined },
};
export type PricedModel = keyof typeof PRICES;

export function costOf(model: PricedModel, usage: Usage, at = new Date()): number {
  const price = PRICES[model];
  const factor = price.doublesOn && at >= price.doublesOn ? 2 : 1;
  const perMillion = usage.cachedInput * price.cachedInput + usage.freshInput * price.freshInput + usage.output * price.output;
  return (factor * perMillion) / 1e6;
}
