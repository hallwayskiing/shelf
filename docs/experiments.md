# Experiments

Everything except the A/A experiments was run with real models on 2026-12-24 and cost $11.40 in total. Buyers, diagnosis, rewriting and verification used `gemini-3.8-flash`, except for the [second buyer model](#a-second-buyer-model), `deepseek-flash`. The gap finder, the second step of the fact check and the predictions used `gemini-decision-2`. The original reports are in [results/](../results/).

Differences are in percentage points, with 95% intervals in brackets. All pass marks were set before the paid run in question. Analyses made after seeing the results are marked as such.

| Experiment | Outcome |
|---|---|
| [Pilot](#pilot) | Simulated buyers react sensibly. Predictions in place of trips save too little and were dropped |
| [Handwritten titles](#handwritten-titles) | Failed. Moving known information into the title had no clear effect |
| [Checking the handmade scenes](#checking-the-handmade-scenes) | Passed. Repaired pages are chosen clearly more often |
| [The loop on handmade scenes](#the-loop-on-handmade-scenes) | All six rules passed, three of them narrowly |
| [The loop on real products](#the-loop-on-real-products) | The choice rate rose significantly. Three of five rules passed |
| [A second buyer model](#a-second-buyer-model) | Both rules passed, but the lift of the agents' pages rests on 5 products |
| [Fact check](#fact-check) | Passed |
| [A/A experiments](#aa-experiments) | Passed. The first batch did not, more were added, and all count |
| [What did not work out](#what-did-not-work-out) | No workable way was found to set questions for the diagnosis |

## Pilot

175 real products, with four versions per scenario: the original, a 20% price cut, the page without the attribute that the search names, and the page without about as much unrelated text. All 694 trips finished, for $5.78. The number of scenarios was fixed before looking at any effect.

| Comparison | Scenarios (independent clusters) | Choice rate | Difference | Won / lost | Rule | |
|---|---|---|---|---|---|---|
| Price cut by 20% | 175 (158) | 31.4% → 36.6% | +5.1 [+1.2, +9.1] | 11 / 2 | interval above 0 | pass |
| Attribute stated, against the page without unrelated text | 169 (153) | 21.3% → 31.4% | +10.1 [+5.5, +14.6] | 17 / 0 | at least +10 | narrow pass |
| Unrelated text stated | 169 (153) | 31.4% → 30.8% | −0.6 [−3.2, +2.0] | 2 / 3 | should be close to 0 | |

- Deleting an attribute also makes the page shorter. So the control is a page without an equal amount of unrelated text, and the effect of the attribute is the difference between the two. The control did not differ clearly from the original, so there is no sign that length itself matters.
- The rule for the attribute was passed by a hair. With one scenario fewer it would have been 9.5. The true lift may be below 10.
- These scenarios were selected: every search names an attribute. The result does not carry over to all searches.

**Saving money with predictions failed.** The idea was to run fewer trips and fill in with choice probabilities predicted by the Decisions API. The saving depends on `ρ`, the correlation between predicted and real paired differences, and on the ratio of the two prices:

```
cost ratio = ( √(1−ρ²) + ρ·√(c_prediction / c_trip) )²
```

The rule was to halve the cost. The measured `ρ` was 0.58 [0.48, 0.68], which gives a cost ratio of 0.85 and saves only 15%. Halving the cost would take a `ρ` of about 0.84, beyond the upper end of the interval, so the idea was dropped.

## Handwritten titles

On some real pages the text has what the customer looks for, but the title does not. Before using any agent, 54 new titles were written by hand from the facts on the pages, to stand for rewriting done well. With 2 customers per product this took 216 trips and $1.39.

The result was 29.6% → 33.3%, +3.7 [−0.8, +8.2]. The rule was an interval above 0, so this **failed**.

The 4 trips that changed came from only 3 products. An agent can hardly do better than titles written by hand, and the main experiment that was planned (an interval of about ±6 to 8) could not have measured such a small difference, so it was not run. Compare the pilot: adding information that was missing gave +10.1, while moving information from the text to the title gave +3.7, which is not significant.

## Checking the handmade scenes

Customers in the real data have no specific need, so 12 scenes were written by hand (see section 5 of [DESIGN.md](../DESIGN.md)). The first question was whether they are fit for use: 3 customers per scene shopped with the flawed page and with a page repaired by hand. This took 72 trips and $0.93. The scenes were not changed afterwards, and all 12 count.

| Rule | Result | |
|---|---|---|
| Choice rate at least 30 points higher | 27.8% → 77.8%, +50.0 | pass |
| Interval above 0 | [+30.8, +69.2] | pass |
| Repaired page chosen by at least 50% | 77.8% | pass |

| Flaw | Bought when flawed | Bought when repaired |
|---|---|---|
| Not stated at all | 0/15 | 11/15 |
| Unclear | 6/9 | 9/9 |
| Buried in the description | 3/6 | 4/6 |
| Price too high | 1/6 | 4/6 |

Buyers open pages, understand technical terms and find a measurement that is buried in the description. What is not stated, nobody can find. With 2 to 5 scenes per flaw, these rows only show a direction.

The scenes were written so that a repair would help. The size of the lift says nothing about a real market. It only serves to compare methods and to see whether the agents find the right reason.

## The loop on handmade scenes

In each scene 2 customers shop first, and the diagnosis agent sees their visits. Then 3 other customers shop with the flawed page, the page of the agents and the page repaired by hand. This cost another $0.53. It was run once, and no prompt was changed for a second try.

| Question | Rule | Result | |
|---|---|---|---|
| Agents' page chosen more often than the flawed one | interval above 0 | 27.8% → 55.6%, +27.8 [+0.9, +54.6] | pass, lower end close to 0 |
| Share of the lift of repairs by hand (+50.0) | at least 50% | 55.6% | pass, close to the mark |
| First diagnosis is right | at least 80% | 8 of 10, interval 49% to 94% | pass, exactly on the mark |
| Gaps that are found | at least 80% | 28/29 (96.6%) | pass |
| Flagged gaps that are real | at least 80% | 28/31 (90.3%) | pass |
| Unsupported statements in the final texts | at most 2% | 0/47 | pass |

- **The whole lift comes from the 5 scenes in which something was not stated:** 0/15 → 10/15. In the other 7 scenes the number of purchases did not change.
- **The decisive fact was obtained in 4 of these scenes,** but not for the aquarium heater. The diagnosis and the question were right and the simulated merchant had the fact, but it answered that it did not know. This counts as it is. The merchant's prompt was changed afterwards. Version 2 was only used on the real products, and this experiment was not repeated.
- **The two wrong diagnoses** both named reputation. The customers who passed the item over did care about well-reviewed brands, so there was a basis for it, but it was not the flaw built into the scene and counts as wrong.
- **The gap finder gave 92 of 96 right answers (95.8%)** when choosing between met, unmet and unstated. One answer costs $0.0000265 and one simulated trip $0.0127, a ratio of about 1/480. An answer is about one page, while a trip involves 8 products.
- The scenes, the answers and the prompts were all written by Claude, so the results do not carry over to real products.

## The loop on real products

For each of the 175 products of the pilot there is a page from which one attribute was deleted. Do the agents notice that something is missing, get it from the merchant and put it back? The simulated merchant knows everything on the original page and does not volunteer what is missing. In the comparison, the customer from the pilot shops with three pages: the one with the gap, the one by the agents and the original.

| Question | Rule | Result | |
|---|---|---|---|
| Agents' page chosen more often than the page with the gap | interval above 0 | 21.7% → 26.3%, +4.6 [+1.4, +7.7] | pass |
| Share of the lift of the original pages (+9.7) | at least 50% | 47.1% | **fail** |
| Pages with a gap that are judged unstated | at least 80% | 69/175 (39.4%) | **fail** |
| Original pages that are judged unstated | at most 20% | 9/175 (5.1%) | pass |
| Unsupported statements in the final texts | at most 2% | 2/256 (0.8%) | pass |

### Why the gap finder failed, and why the run went on

The gap finder was run alone first, for $0.02. The original plan was to stop before the paid agents if either of its two rules failed.

The 106 pages that were not judged unstated were then read one by one. The main problem was the expected answer. The rule assumed that a page no longer answers the need once the word is deleted, but many pages still do. The search asks for wood, and the title still says "Wooden". It asks for white beans, and the page says "Cannellini". There were real misses as well.

The verdicts were then compared with the trips of the pilot, which the gap finder had not seen:

| Verdict | Products | Page with the gap → original | Difference |
|---|---|---|---|
| Unstated | 69 | bought 12 → 25 times | +18.8 [+9.3, +28.4] |
| Met or unmet | 106 | bought 26 → 30 times | +3.8 [+0.1, +7.4] |

It picked 39% of the pages, and these account for 76% of the net gain in purchases. This comparison was made after seeing the results, so it is only a hint. On this basis the **original plan was changed**: the run went on with these 69 products. The other rules stayed the same, and the failed rule still counts as failed.

### What was left after each step

The run cost another $1.71. All 175 products finished, and it was run once. The groups below were formed after seeing the results. The last three columns are purchases.

| Pages | Products | With the gap | By the agents | Original |
|---|---|---|---|---|
| Not picked by the gap finder | 106 | 26 | 26 | 30 |
| Picked, but all watched customers bought the item, so nothing to change | 12 | 10 | 10 | 11 |
| Left alone after the diagnosis | 31 | 0 | 0 | 3 |
| Rewritten, attribute recovered | 22 | 2 | 9 | 9 |
| Rewritten, attribute not recovered | 4 | 0 | 1 | 2 |

- The 22 products whose attribute was recovered were bought as often as with the original page.
- The 31 pages left alone were mostly put down to price or reputation. Even with the original page only 3 of them would have been bought.
- In 12 products the title shows that a word was deleted, which may give the gap away. Without them the lift is still +4.3 [+1.1, +7.5].

Limits: the gaps were made by a program, and the original pages had the information all along. Every version was run once. The buyers here are the same model as the agents; the next section replaces them. Unsupported statements were counted by the same verification agent, without a manual check.

## A second buyer model

So far one model played all buyers, and the pages were written with that same model. Do the repaired pages also help with a buyer that had no part in making them?

The rules below were written down before the paid run. Nothing is diagnosed or rewritten again. The 175 finished pages of the [loop on real products](#the-loop-on-real-products) are used as they are, and `deepseek-flash` (thinking at low effort) takes the place of the buyer. The customers, their needs and the order on the shelf stay the same, and so does the buyer's prompt. Only 26 pages were rewritten, so 376 different trips cover all 525 comparisons of a customer with a page.

| Question | Rule |
|---|---|
| This buyer minds the gaps: it chooses the original pages more often than the pages with a gap | interval above 0 |
| This buyer chooses the pages of the agents more often than the pages with a gap | interval above 0 |

- The second rule is the one that counts. The first tells how to read a failure: if this buyer does not mind the gaps, repairing them cannot help.
- All 175 products count, including the pages that the agents left alone. It is run once, and the prompt is not adapted to the new model.
- The lift depends on 26 pages. If it is somewhat smaller than with the first buyer, the experiment may not be able to show it.
- Only the buyer is replaced. Whether the agents that repair the pages would work as well with another model is not tested.

All 525 comparisons finished, for $0.29.

| Comparison | Products (independent clusters) | Choice rate | Difference | Won / lost | Rule | |
|---|---|---|---|---|---|---|
| Original page, against the page with the gap | 175 (158) | 22.9% → 29.7% | +6.9 [+2.4, +11.3] | 14 / 2 | interval above 0 | pass |
| Page of the agents, against the page with the gap | 175 (158) | 22.9% → 25.7% | +2.9 [+0.4, +5.4] | 5 / 0 | interval above 0 | pass |

- **The evidence for the second rule is thin.** The lift comes from 5 products, all among the 26 rewritten pages. The interval is an approximation that is less reliable with so few changes. An exact sign test, added after seeing the result, gives p = 0.062 for this buyer and p = 0.008 for the first one (8 won, 0 lost).
- The agents reach 41.7% of the lift of the original pages, compared with 47.1% for the first buyer. There was no rule for this.
- Of the 26 rewritten pages, 4 won over both buyers, 4 only the first and 1 only the second. No page lost a customer with either buyer. This split was made after the fact.
- The experiment was not repeated to get a clearer result, because the rule was to run it once.

## Fact check

Statements known to be true or false were built from the facts of the pilot products. True: an attribute turned into a sentence, or two features combined. False: an attribute with another product's value, a feature of another product, or a true sentence with something made up added. The products were split by id into a practice half and a final half. Prompts were tuned on the practice half only, and the final half was run once: 425 statements, $0.10.

| Question | Rule | Result | |
|---|---|---|---|
| False statements rejected | at least 95% | 231/232 (99.6%, interval 97.6% to 99.9%) | pass |
| True statements rejected | at most 10% | 1/193 (0.5%, interval 0.1% to 2.9%) | pass |

- The false statement that got through is a rival's feature: labels that come off without residue. The page of the product says much the same, so the question was labeled wrongly. The number was not changed. The true statement that was rejected contains "have a try!", and the rules do not allow texts to tell the reader what to do.
- This is the result of all three steps together: rules, Decisions API and verification agent.
- Constructed falsehoods may be easier to spot than the mistakes a rewriting agent really makes, so the real rate may be lower.

## A/A experiments

Every experiment takes 175 real products. Two different fake buyers shop with the same page of each product, and the results go through the same analysis code as the real experiments. If the 95% interval of the difference excludes 0, that is a false positive. 5% is ideal, and the limit was set at 6%.

| Batch | Experiments | False positives |
|---|---|---|
| First (seed 1) | 1000 | 64 (6.4%), fail |
| Second (seeds 2 to 11, 400 each) | 4000 | 199 (5.0%) |
| All | 5000 | 263 (5.3%, interval 4.7% to 5.9%) |

The interval of the first batch was 5.0% to 8.1%, which left open whether the rate was really above 6%. So another batch was added and both were counted together. The first batch was not discarded, and the statistics code was not changed.

The randomness of fake buyers comes from their preferences and the order on the shelf, which differs from the variation of real models. This tests the statistics, not the buyers.

## What did not work out

**A proper exam for the diagnosis.** The idea was to take a real product that customers buy, plant a flaw after which none of them buys it, and see whether the diagnosis names it. The first version of the questions could be answered by comparing the words of the search with the title, so it was discarded. The second version was tried on 10 practice cases. Of 11 planted flaws only 1 changed the minds of all customers, which would never have given enough questions, so it was not continued. The only figure for the accuracy of the diagnosis is therefore the 8 of 10 on the handmade scenes, which is too few. Both rounds of practice, together with the practice questions for the fact check, cost $0.64. The code for the questions was removed.
