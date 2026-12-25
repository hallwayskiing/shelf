import type { Metered } from '../../domain/metering.ts';
import { costOf } from '../pricing.ts';

/** Rough size of the thinking and the call in one turn of a real model. */
const OUTPUT_TOKENS = 200;

/** What a real model would charge, at four characters per token and without caching. Nothing is spent. */
export function asIfReal(charactersRead: number, charactersWritten = 0): Metered {
  const usage = { cachedInput: 0, freshInput: Math.round(charactersRead / 4), output: OUTPUT_TOKENS + Math.round(charactersWritten / 4) };
  return { usage, usd: costOf('gemini-3.8-flash', usage) };
}
