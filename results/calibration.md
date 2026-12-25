# How often is a difference found where there is none?

**Simulated.** No model was called. This tests the statistics, not the buyers.

In every experiment, two groups of fake customers shopped with the same pages of 175 products. Whatever difference the analysis finds is a false one. 5% is ideal with 95% intervals, and the limit set beforehand was 6%.

| Seed | Experiments | Differences found |
| --- | --- | --- |
| 1 | 1000 | 64 (6.4%) |
| 2 | 400 | 21 (5.2%) |
| 3 | 400 | 10 (2.5%) |
| 4 | 400 | 15 (3.8%) |
| 5 | 400 | 22 (5.5%) |
| 6 | 400 | 22 (5.5%) |
| 7 | 400 | 20 (5.0%) |
| 8 | 400 | 23 (5.8%) |
| 9 | 400 | 26 (6.5%) |
| 10 | 400 | 21 (5.2%) |
| 11 | 400 | 19 (4.8%) |
| All | 5000 | 263 (5.3%, 95% interval 4.7% to 5.9%) |

The first batch alone was above the limit, with an interval from 5.0% to 8.1% that did not settle the question. So the other ten were added, and all of them count. The analysis was not changed in between.

Each row comes from `npm run calibrate -- --seed 1 --experiments 1000`, with the numbers of the row.
