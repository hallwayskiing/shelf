# Do the repaired pages also help with another buyer model?

Buyer `buyer-v2/deepseek-flash/low`, pages from `pilot-gemini`. 525 of 525 trials finished, 0 failed. Spent $0.2895.

## Go or no-go

| Question | Rule | Found | Result |
| --- | --- | --- | --- |
| This buyer minds the gaps: it chooses the original pages more often | interval above 0 | +6.9 [+2.4, +11.3] | pass |
| This buyer chooses the pages of the agents more often | interval above 0 | +2.9 [+0.4, +5.4] | pass |

The agents reach 41.7% of the lift of the original pages. There was no rule for this.

## Effects

Differences are in percentage points with 95% intervals. Pages that the agents left alone count as well. The number of independent clusters is in brackets.

| Comparison | Pairs | Before | After | Difference |
| --- | --- | --- | --- | --- |
| Page of the agents against the page with the gap | 175 (158) | 22.9% | 25.7% | +2.9 [+0.4, +5.4] |
| Original page against the page with the gap | 175 (158) | 22.9% | 29.7% | +6.9 [+2.4, +11.3] |

The same for the 26 pages that the agents rewrote:

| Comparison | Pairs | Before | After | Difference |
| --- | --- | --- | --- | --- |
| Page of the agents against the page with the gap | 26 (26) | 15.4% | 34.6% | +19.2 [+3.0, +35.5] |
| Original page against the page with the gap | 26 (26) | 15.4% | 30.8% | +15.4 [+0.5, +30.2] |

## What buyers did with the target

| Page | Trips | Opened | Compared | Bought | Left without buying |
| --- | --- | --- | --- | --- | --- |
| without-attribute | 175 | 26.9% | 65.1% | 22.9% | 6.3% |
| by-agents | 175 | 26.3% | 65.7% | 25.7% | 5.7% |
| original | 175 | 23.4% | 70.3% | 29.7% | 2.9% |
