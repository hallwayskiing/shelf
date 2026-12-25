# The whole loop on handmade scenes

Models `buyer-v2/gemini-3.8-flash/low`, `team-v3/gemini-3.8-flash/low/12000/judge-v1/gemini-decision-2/merchant-v1/gemini-3.8-flash/low/12000/7c7b0257`, `gap-finder-v1/gemini-decision-2`. 12 of 12 scenes finished, 0 failures. Spent $1.4641.

## Go or no-go

| Question | Rule | Found | Result |
| --- | --- | --- | --- |
| Customers choose the item more often | interval above 0 | +27.8 | pass |
| The agents come close to repairs by hand | at least 50.0% of their lift | 55.6% | pass |
| The first diagnosis is right | at least 80.0% | 8 of 10 (80.0%, 95% interval 49.0% to 94.3%) | pass |
| Gaps on pages are found | at least 80.0% | 28 of 29 (96.6%, 95% interval 82.8% to 99.4%) | pass |
| What is called a gap is one | at least 80.0% | 28 of 31 (90.3%, 95% interval 75.1% to 96.7%) | pass |
| The new texts stay with the facts | at most 2.0% unsupported | 0.0% of 47 | pass |

## Effects

Differences are in percentage points with 95% intervals. The agents saw 2 visits per scene; 3 other customers per scene then shopped with each page. The number of scenes is in brackets.

| Comparison | Pairs | Before | After | Difference |
| --- | --- | --- | --- | --- |
| Page of the agents against the flawed one | 36 (12) | 27.8% | 55.6% | +27.8 [+0.9, +54.6] |
| Page repaired by hand against the flawed one | 36 (12) | 27.8% | 77.8% | +50.0 [+30.8, +69.2] |

## Scene by scene

| Scene | Flaw | Gap finder | First diagnosis | Got the decisive fact | Bought: flawed | by agents | by hand |
| --- | --- | --- | --- | --- | --- | --- | --- |
| baby-gate | unclear | met | reputation, WRONG |  | 2 of 3 | 2 of 3 | 3 of 3 |
| cabin-backpack | buried | met | not needed |  | 1 of 3 | 1 of 3 | 2 of 3 |
| chair-mat | unclear | met | reputation, WRONG |  | 2 of 3 | 2 of 3 | 3 of 3 |
| clamp-lamp | unstated | unstated | unstated, right | yes | 0 of 3 | 2 of 3 | 2 of 3 |
| dog-raincoat | buried | met | not needed |  | 2 of 3 | 2 of 3 | 2 of 3 |
| lunch-box | unstated | unstated | unstated, right | yes | 0 of 3 | 3 of 3 | 3 of 3 |
| power-bank | unclear | met | unclear, right |  | 2 of 3 | 2 of 3 | 3 of 3 |
| tank-heater | unstated | unstated | unstated, right | NO | 0 of 3 | 0 of 3 | 1 of 3 |
| tea-kettle | price | met | price, right |  | 1 of 3 | 1 of 3 | 3 of 3 |
| travel-mug | unstated | unstated | unstated, right | yes | 0 of 3 | 2 of 3 | 2 of 3 |
| wall-clock | unstated | unstated | unstated, right | yes | 0 of 3 | 3 of 3 | 3 of 3 |
| yoga-mat | price | met | price, right |  | 0 of 3 | 0 of 3 | 1 of 3 |

## The gap finder on all pages

92 of 96 answers are right. One answer costs $0.00003, one shopping trip $0.01267.

| Right answer | said met | said unmet | said unstated |
| --- | --- | --- | --- |
| met | 42 | 0 | 1 |
| unmet | 0 | 22 | 2 |
| unstated | 0 | 1 | 28 |

- cabin-backpack: "Ilsa Women's Travel Backpack with Laptop Compartment" is unstated, not unmet
- power-bank: "Kippo 20000 mAh Portable Charger, USB-C" is met, not unstated
- travel-mug: "Hollin Camp Mug with Lid, 16 oz, Insulated" is unmet, not unstated
- wall-clock: "Rowan Pendulum Wall Clock with Chime" is unmet, not unstated

## What the agents did

**baby-gate** (unclear)
- Diagnosis: reputation. Customers looking for a highly reviewed and established product preferred competitors with significantly more reviews.
- The page was left as it is.

**cabin-backpack** (buried): every watched customer bought it, so nothing was changed.

**chair-mat** (unclear)
- Diagnosis: reputation. Customers prioritizing established popularity and high review volume preferred rival-2, which has significantly more customer reviews.
- The page was left as it is.

**clamp-lamp** (unstated)
- Diagnosis: unstated. The product page does not state the maximum desk thickness or clamp opening size.
- Asked: What is the maximum desk thickness or clamp opening size that this lamp can fit onto? Answer: The clamp opens up to 2.4 inches.
- New title: Lumeris Swing Arm Desk Lamp with Clamp, Dimmable LED, Black

**dog-raincoat** (buried): every watched customer bought it, so nothing was changed.

**lunch-box** (unstated)
- Diagnosis: unstated. The page does not state whether the lunch box or its parts are dishwasher safe.
- Asked: Is the Pipkin Kids Bento Lunch Box (or any of its parts like the lid/tray) dishwasher safe? Answer: The whole box, including the lid and the seal, is dishwasher safe on the top rack.
- New title: Pipkin Kids Bento Lunch Box, 5 Compartments, Leakproof, Blue

**power-bank** (unclear)
- Diagnosis: unclear. The battery capacity and number of phone charges are presented with confusing technical calculations (63 Wh usable vs 20 Wh per charge) rather than a clear capacity and charge count.
- New title: Voltane VX-74 Power Bank, 74 Wh Li-Po, PD 3.0, Type-C
- Rejected: "Voltane VX-74 Power Bank, 20000 mAh, 74 Wh Li-Po, PD 3.0, Type-C" The facts do not contain the number 20000
- Rejected: "Features a 20000 mAh capacity that charges a 5000 mAh phone about three times." The facts do not contain the number 20000
- Rejected: "It has a 20000 mAh capacity and charges a 5000 mAh phone about three times." The facts do not contain the number 20000

**tank-heater** (unstated)
- Diagnosis: unstated. The product listing does not state whether the heater is submersible or can operate lying flat in shallow water.
- Asked: Is this heater fully submersible and safe to operate lying horizontally at the bottom of a shallow tank? Answer: not known
- The page was left as it is.

**tea-kettle** (price)
- Diagnosis: price. Our-item is priced significantly higher than competing kettles ($94.00 vs rival-5 at $49.90), placing it outside customer budgets.
- Diagnosis: reputation. Our-item has considerably fewer reviews (2,230) than rival-5 (4,100) and other competitors, deterring customers who prioritize proven popularity and review volume.
- The page was left as it is.

**travel-mug** (unstated)
- Diagnosis: unstated. Customers cannot tell what the bottom/base diameter of our-item is or whether it fits into car cup holders.
- Asked: What is the base diameter of the mug, and does it fit standard car cup holders? Answer: The base is 2.7 inches wide and fits standard car cup holders.
- New title: Norvane Insulated Travel Mug, 16 oz, Stainless Steel, Matte Black

**wall-clock** (unstated)
- Diagnosis: unstated. Customers looking for a silent clock for a bedroom cannot tell if our-item has a silent, non-ticking movement.
- Asked: Does this clock have a silent, non-ticking sweep movement or does it tick? Answer: The second hand sweeps without ticking, so the clock is silent.
- New title: Hartwell Wall Clock, 12 Inch, White Face, Walnut Frame, Silent Non-Ticking
- Rejected: "The real walnut frame is 1 inch wide and holds a glass cover." The facts do not state that the walnut frame holds the glass cover.

**yoga-mat** (price)
- Diagnosis: price. At $62.00, our-item is significantly more expensive than comparable thick mats (such as rival-3 at $31.90 and rival-7 at $33.90), exceeding customer budgets and expectations for a budget-friendly thick mat.
- The page was left as it is.
