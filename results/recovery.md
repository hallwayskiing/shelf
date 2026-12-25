# Do the agents recover what real pages have lost?

Models `buyer-v2/gemini-3.8-flash/low`, `team-v3/gemini-3.8-flash/low/12000/judge-v1/gemini-decision-2/merchant-v2/gemini-3.8-flash/low/12000/c6be355f`, `gap-finder-v1/gemini-decision-2`. 175 of 175 products finished, 0 failures. Spent $7.5091, the pilot included.

## Go or no-go

| Question | Rule | Found | Result |
| --- | --- | --- | --- |
| Customers choose the item more often | interval above 0 | +4.6 | pass |
| The agents come close to the original pages | at least 50.0% of their lift | 47.1% | FAIL |
| Gaps on pages are found | at least 80.0% | 69 of 175 (39.4%, 95% interval 32.5% to 46.8%) | FAIL |
| Original pages are said to have a gap | at most 20.0% | 9 of 175 (5.1%, 95% interval 2.7% to 9.5%) | pass |
| The new texts stay with the facts | at most 2.0% unsupported | 0.8% of 256 | pass |

One reading costs $0.00006.

## Effects

Differences are in percentage points with 95% intervals. The agents saw 2 visits per page; the customer of the pilot then shopped with each page. Pages that the agents left alone count as well. The number of independent clusters is in brackets.

| Comparison | Pairs | Before | After | Difference |
| --- | --- | --- | --- | --- |
| Page of the agents against the page with the gap | 175 (158) | 21.7% | 26.3% | +4.6 [+1.4, +7.7] |
| Original page against the page with the gap | 175 (158) | 21.7% | 31.4% | +9.7 [+5.3, +14.1] |

The first comparison again, by whether the agents rewrote the page:

| Comparison | Pairs | Before | After | Difference |
| --- | --- | --- | --- | --- |
| Rewritten | 26 (26) | 7.7% | 38.5% | +30.8 [+11.8, +49.8] |
| Left alone | 149 (136) | 24.2% | 24.2% | +0.0 [+0.0, +0.0] |

The first comparison again, by whether the title shows that a word was deleted:

| Comparison | Pairs | Before | After | Difference |
| --- | --- | --- | --- | --- |
| Title gives it away | 12 (12) | 16.7% | 25.0% | +8.3 [-10.0, +26.7] |
| All others | 163 (147) | 22.1% | 26.4% | +4.3 [+1.1, +7.5] |

The second comparison again, by what the gap finder said. If it is any good, the deletion matters most where it saw a gap:

| Comparison | Pairs | Before | After | Difference |
| --- | --- | --- | --- | --- |
| Gap seen | 69 (67) | 17.4% | 36.2% | +18.8 [+9.3, +28.4] |
| No gap seen | 106 (99) | 24.5% | 28.3% | +3.8 [+0.1, +7.4] |

## Where pages drop out

| Step | Pages |
| --- | --- |
| All pages with a gap | 175 |
| The gap finder sees the gap | 69 |
| A watched customer passes the item over | 57 |
| The diagnosis says that something is not stated | 25 |
| The merchant answers with the deleted attribute | 22 |
| The new page states it | 22 |

## What buyers did with the target

| Page | Trips | Opened | Compared | Bought | Left without buying |
| --- | --- | --- | --- | --- | --- |
| without-attribute | 175 | 56.0% | 32.6% | 21.7% | 11.4% |
| by-agents | 175 | 53.1% | 33.7% | 26.3% | 10.3% |
| original | 175 | 50.3% | 37.1% | 31.4% | 7.4% |

The examples that the command prints here are left out, because they quote product pages of the dataset.
