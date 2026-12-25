// Do the pages of the agents also help with a buyer model that had no part in making them? Nothing is diagnosed or written
// here: the pages come from a finished run of the recovery, and only the customers are played by another model.
import type { FinishedPage } from '../domain/proposal.ts';
import { trialsWith, type Gap } from './recovery.ts';
import type { Trial } from './trials.ts';

/** Pages that the agents left alone are shopped with once, because the page with the gap is the same. */
export function planSecondBuyer(gaps: readonly Gap[], pages: readonly FinishedPage[]): Trial[] {
  const finished = new Map(pages.map((p) => [p.scenario, p.page]));
  return gaps.flatMap((gap) => {
    const page = finished.get(gap.scenario.id);
    if (!page) throw new Error(`The run left no page for ${gap.scenario.id}. Finish it with the same --scenarios and --seed`);
    return trialsWith(gap, page);
  });
}
