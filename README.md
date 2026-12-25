# Shelf

More and more shopping is done by AI agents. Shelf finds out why such an agent passes over a product, repairs the product page without making anything up, and measures in a controlled experiment whether the repair worked.

It runs a simulated shop. Buyer agents shop in it with a customer's need and a set of tools. Other agents diagnose why they passed over an item, ask the merchant for what the page leaves out, rewrite the page and check every new statement. Then different customers shop with the old and the new page, everything else being equal.

**Main result.** One attribute was deleted from each of 175 real product pages. After the agents had worked on the pages, simulated buyers chose the item in 26.3% of the trips instead of 21.7%, a difference of +4.6 percentage points (95% interval +1.4 to +7.7). That is 47% of what restoring the original pages brings. The target set beforehand was 50%, so this one was missed. Buyers played by another model, which had no part in the repairs, also chose the repaired pages more often: 25.7% instead of 22.9%, +2.9 (+0.4 to +5.4).

[![Video: one lunch box goes through Shelf](demo/cover.jpg)](demo/shelf.mp4)

[Video](demo/shelf.mp4), 46 seconds, no sound: one of the handmade examples from start to finish.

## How it works

```mermaid
flowchart TD
    page[Product page and customer need] --> gap{Gap finder: does the page<br/>answer the need?}
    gap -- "met or unmet" --> keep[Leave the page alone]
    gap -- not stated --> buyers[Buyer agents shop,<br/>every step is recorded]
    buyers --> diagnosis[Diagnosis agent:<br/>why was the item passed over?]
    diagnosis -- price or reputation --> keep
    diagnosis -- something is not stated --> merchant[Merchant answers<br/>or does not know]
    diagnosis -- hard to find or unclear --> rewriter
    merchant -- does not know --> keep
    merchant --> rewriter[Rewriting agent]
    rewriter --> check[Fact check:<br/>rules, Decisions API, verification agent]
    check -- rejected, with reasons --> rewriter
    check --> experiment[Paired experiment<br/>with other customers]
```

On the handmade scenes the gap finder is only recorded and every page goes to the buyers, so that its answers can be graded.

An example from the [handmade scenes](results/loop.md): parents look for a lunch box that can go into the dishwasher.

1. A buyer agent passes over our lunch box. The diagnosis is that the page does not say whether it is dishwasher safe, and the agent writes a question for the merchant.
2. The merchant answers: "The whole box, including the lid and the seal, is dishwasher safe on the top rack."
3. The rewriting agent puts it on the page, and the fact check finds it backed by the merchant's answer.
4. Three other customers shop with each page. The old one sells 0 of 3 times, the new one 3 of 3.

Some decisions behind this:

- **The writer does not check itself.** Rules catch unknown numbers and text that speaks to the buying agent. A yes/no question to the Decisions API passes what is clearly backed. Only the rest goes to the verification agent. Rejected statements go back with reasons, at most twice, and are then deleted.
- **New facts come only from the merchant.** In the experiments a model plays the merchant, but it can only point at a numbered fact, which the program then quotes. It cannot invent one.
- **The cheap step comes first.** Reading one page for gaps costs about 1/480 of a simulated shopping trip on the handmade scenes.
- **Customers are not used twice.** Those whose visits the agents see never take part in the comparison.

## Results

All rules were set before the paid run in question. The paid runs cost $11.40 in total, with `gemini-3.8-flash` as the agents, `gemini-decision-2` for the Decisions API and `deepseek-flash` as the second buyer.

| Question | Rule | Found | |
| --- | --- | --- | --- |
| **[Loop on 175 real products](results/recovery.md)** | | | |
| Agents' page chosen more often than the page with the gap | interval above 0 | 21.7% → 26.3%, +4.6 [+1.4, +7.7] | pass |
| Share of the lift of the original pages (+9.7) | at least 50% | 47.1% | **fail** |
| Pages with a deleted attribute that the gap finder flags | at least 80% | 69 of 175 (39.4%) | **fail** |
| Original pages that it flags | at most 20% | 9 of 175 (5.1%) | pass |
| Unsupported statements in the final texts | at most 2% | 2 of 256 (0.8%) | pass |
| **[The same pages with a second buyer model](results/second-buyer.md)** | | | |
| Original page chosen more often than the page with the gap | interval above 0 | 22.9% → 29.7%, +6.9 [+2.4, +11.3] | pass |
| Agents' page chosen more often than the page with the gap | interval above 0 | 22.9% → 25.7%, +2.9 [+0.4, +5.4] | pass |
| **[Loop on 12 handmade scenes](results/loop.md)** | | | |
| Agents' page chosen more often than the flawed page | interval above 0 | 27.8% → 55.6%, +27.8 [+0.9, +54.6] | pass |
| Share of the lift of repairs by hand (+50.0) | at least 50% | 55.6% | pass |
| First diagnosis is right | at least 80% | 8 of 10 | pass |
| Gaps found, and flagged gaps that are real | at least 80% each | 28 of 29, 28 of 31 | pass |
| **[Fact check on 425 constructed statements](results/fact-check.md)** | | | |
| False statements rejected | at least 95% | 231 of 232 (99.6%) | pass |
| True statements rejected | at most 10% | 1 of 193 (0.5%) | pass |
| **[Pilot: do simulated buyers react sensibly?](results/pilot.md)** | | | |
| Price cut by 20% | interval above 0 | +5.1 [+1.2, +9.1] | pass |
| Stating the attribute that the customer asks for | at least +10 | +10.1 [+5.5, +14.6] | pass |
| Predictions halve the cost of an experiment | cost ratio at most 0.5 | 0.85 | **fail**, dropped |
| **[Moving known facts into the title](results/headroom.md)** | interval above 0 | +3.7 [−0.8, +8.2] | **fail**, dropped |
| **[A/A experiments](results/calibration.md)** (fake buyers) | at most 6% false positives | 263 of 5,000 (5.3%), of which the first 1,000 had 6.4% | pass |

What stands out:

- **Missing information matters most.** On the handmade scenes the whole lift comes from the five pages that left something out. On real products, moving a fact from the text into the title had no clear effect.
- **The gap finder missed its mark, partly because the mark was wrong.** Many real pages still answer the need after the word is deleted: the search says "wood", the page still says "wooden". The run was continued with the 69 flagged pages after this had been seen.
- **The second buyer agrees, but on thin evidence.** Its lift comes from 5 products that were won and none that were lost. An exact test added afterwards gives p = 0.062.
- **Where the deleted attribute came back, the page did as well as the original:** 22 pages, chosen 9 times each. This split was made after the fact.

[docs/experiments.md](docs/experiments.md) has every experiment with its rules, results and what went wrong.

## Limits

- The buyers are simulated, by one model in most experiments and by a second one in a single test. Nothing here shows an effect on real sales or on other shopping agents.
- Only the buyer was replaced in that test. Diagnosis, rewriting and fact check were run with Gemini only.
- The gaps on real pages were made by deleting one attribute. How often real pages have such gaps was not measured.
- The merchant is played by a model that knows the original page.
- The handmade scenes, their answers and the prompts were written with the help of the same AI assistant (Claude). They serve to compare methods, not to estimate a lift in the real world. Its reviews of the real products were not checked by a person either.
- The false statements in the fact check exam are built by a program and are probably easier to spot than real mistakes.
- The split into several agents was chosen so that each can be tested on its own. It was not compared with a single agent.

## Run it

Needs Node.js 24 or later. Fake models are the default, so this is free and needs no key and no download:

```bash
npm ci
npm test
npm run loop
```

`npm run loop` takes the 12 handmade scenes through all steps and prints a report. With fake models the numbers only show that the pipeline works.

| Command | What it does | Needs real products |
| --- | --- | --- |
| `npm run repairs` | Flawed pages against pages repaired by hand | |
| `npm run loop` | Flawed pages, pages of the agents and pages repaired by hand | |
| `npm run pilot` | How buyers react to price and to missing information | yes |
| `npm run recover` | Can the agents bring back what real pages have lost? `--gaps-only` runs just the gap finder | yes |
| `npm run second-buyer` | Another buyer model shops with the pages that `recover` left behind. `--from` names its run folder | yes |
| `npm run headroom` | Handwritten titles against the original ones | yes |
| `npm run exam` | Fact check on constructed statements. `--final` uses the questions that prompts were not tuned on | yes |
| `npm run calibrate` | A/A experiments, always with fake buyers | yes |

### With real models

Copy `.env.example` to `.env`, add a Gemini API key and set a spending cap in USD. The second buyer uses `--models deepseek` and a DeepSeek key instead.

```bash
npm run loop -- --models gemini --budget 2
```

The cap covers everything ever spent in that run folder. The worst case of every call is set aside before it is made, so parallel calls cannot overspend together. Finished work is kept in `runs/`. If a run stops, the same command continues it and pays only for what is missing.

### Real products

The products come from [ESCI](https://github.com/amazon-science/esci-data) (searches and relevance labels) and [Amazon Reviews 2023](https://huggingface.co/datasets/McAuley-Lab/Amazon-Reviews-2023) (prices, ratings, features). They are not part of this repository. The download is 7 GB:

```bash
scripts/download.sh
uv venv && uv pip install duckdb==2.0.1
.venv/bin/python scripts/prepare.py
```

## Code

TypeScript without a build step, about 3,300 lines plus tests. Dependencies point inwards.

```
cli/            commands; the only place that chooses between real and fake models
src/app/        experiments, analysis and reports
src/agents/     buyer and simulated merchant; seller/ has diagnosis, rewriting and fact check
src/shop/       the simulated shop: what buyers see and which tools they have
src/domain/     pure logic: scenarios, page versions, facts, statistics
src/adapters/   Gemini, DeepSeek, fake models, SQLite, data files
src/ports.ts    the interfaces between them
handmade/       the 12 handmade scenes
scripts/        data preparation (Python and DuckDB) and the lists of reviewed products
results/        reports of the paid runs
demo/           the video and the Blender scripts that make it
```

The fake models follow known rules, so the tests can check that the pipeline finds an effect where there is one and none where there is none.

[DESIGN.md](DESIGN.md) explains the design: the simulated shop, the division of work and the statistics.
