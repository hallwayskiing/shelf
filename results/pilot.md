# Pilot report

Buyer `buyer-v2/gemini-3.8-flash/low`, predictor `predictor-v2/gemini-decision-2`. 694 of 694 trials finished, 0 failed. Spent $5.7806.

## Go or no-go

| Question | Rule | Result |
| --- | --- | --- |
| A lower price clearly raises the choice rate | interval above 0 | pass |
| Stating the attribute raises it enough | at least +10.0 points | pass |
| Prediction halves the cost of an experiment | cost ratio at most 0.5 | FAIL |

## Effects

Differences are in percentage points with 95% intervals. Pairs are scenarios; the number of independent clusters is in brackets. "Attribute stated" compares two versions that leave out equally much text. "Other text stated" should be close to 0.

| Change | Pairs | Before | After | Difference | Correlation with prediction | Cost ratio |
| --- | --- | --- | --- | --- | --- | --- |
| Price cut by 20% | 175 (158) | 31.4% | 36.6% | +5.1 [+1.2, +9.1] | 0.46 [0.33, 0.57] | 0.95 |
| Attribute stated | 169 (153) | 21.3% | 31.4% | +10.1 [+5.5, +14.6] | 0.58 [0.48, 0.68] | 0.85 |
| Other text stated | 169 (153) | 31.4% | 30.8% | -0.6 [-3.2, +2.0] | 0.09 [-0.06, 0.24] | 1.00 |

## What buyers did with the target

| Version | Trips | Opened | Compared | Bought | Left without buying |
| --- | --- | --- | --- | --- | --- |
| original | 175 | 50.3% | 37.1% | 31.4% | 7.4% |
| price-x0.8 | 175 | 55.4% | 38.9% | 36.6% | 6.9% |
| without-attribute | 175 | 56.0% | 32.6% | 21.7% | 11.4% |
| without-unrelated | 169 | 52.7% | 34.9% | 31.4% | 7.1% |

## By category

Too few scenarios for conclusions about a single category.

| Category | Price cut by 20% | Attribute stated | Other text stated |
| --- | --- | --- | --- |
| Baby_Products | +0.0 (8 pairs) | +25.0 (8 pairs) | +0.0 (8 pairs) |
| Grocery_and_Gourmet_Food | +4.1 (49 pairs) | +9.1 (44 pairs) | +0.0 (44 pairs) |
| Musical_Instruments | +14.3 (14 pairs) | +14.3 (14 pairs) | +0.0 (14 pairs) |
| Office_Products | +1.4 (74 pairs) | +8.2 (73 pairs) | -1.4 (73 pairs) |
| Pet_Supplies | +13.3 (30 pairs) | +10.0 (30 pairs) | +0.0 (30 pairs) |

## Cost

One trip $0.00805 in 3.6 turns, one prediction $0.00028. All finished trials together $5.78 at list price.
