// USD per million tokens on the paid tier, checked in 2026-12. For estimates and the spending cap; the provider's bill is authoritative.
import type { Usage } from '../domain/metering.ts';

/** Working days in Beijing. Public holidays are cheaper, which is left out here, so the estimate is never too low. */
const isDeepSeekPeak = (at: Date) => {
  const [day, hour] = [at.getUTCDay(), at.getUTCHours()];
  return day >= 1 && day <= 5 && ((hour >= 1 && hour < 4) || (hour >= 6 && hour < 10));
};

const PRICES = {
  'gemini-3.8-flash': { cachedInput: 0.075, freshInput: 0.75, output: 3.75, isDoubled: (at: Date) => at >= new Date('2027-01-01T00:00:00Z') },
  'gemini-decision-2': { cachedInput: 0.1, freshInput: 0.1, output: 0, isDoubled: () => false },
  'deepseek-flash': { cachedInput: 0.003, freshInput: 0.15, output: 0.6, isDoubled: isDeepSeekPeak },
};
export type PricedModel = keyof typeof PRICES;

export function costOf(model: PricedModel, usage: Usage, at = new Date()): number {
  const price = PRICES[model];
  const factor = price.isDoubled(at) ? 2 : 1;
  const perMillion = usage.cachedInput * price.cachedInput + usage.freshInput * price.freshInput + usage.output * price.output;
  return (factor * perMillion) / 1e6;
}
