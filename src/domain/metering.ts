export type Usage = { cachedInput: number; freshInput: number; output: number };
/** usd: the list price of the usage. */
export type Metered = { usage: Usage; usd: number };

export const NOTHING_SPENT: Metered = { usage: { cachedInput: 0, freshInput: 0, output: 0 }, usd: 0 };

export const addUp = (a: Metered, b: Metered): Metered => ({
  usage: {
    cachedInput: a.usage.cachedInput + b.usage.cachedInput,
    freshInput: a.usage.freshInput + b.usage.freshInput,
    output: a.usage.output + b.usage.output,
  },
  usd: a.usd + b.usd,
});
