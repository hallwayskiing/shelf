# Design

[README.md](README.md) says how to run Shelf. [docs/experiments.md](docs/experiments.md) has the rules and results of every experiment.

## 1. The problem

More and more purchases are made by agents. Sellers want to know two things: why do AI buyers not choose my product, and what can I change so that they do?

Today they change the page and judge the effect by feel. But the choices of AI buyers also depend on position, badges and price ([ACES](https://arxiv.org/abs/2508.02630), [a study of position bias](https://arxiv.org/html/2608.22697v4)). Unless these are controlled, nobody can tell whether a change in sales came from the new text or from the place on the shelf.

Shelf takes a product page and its rivals, finds out why AI buyers pass the product over, writes a new version that contains only true information, and measures the change in the choice rate in a paired experiment with a confidence interval. It only works with a simulated shop and is not connected to any real platform.

## 2. Terms

| Name | Meaning |
|---|---|
| `Catalog` | The products and the cases that scenarios are built from |
| `FactSheet` | What the original page says, plus the facts that the merchant confirmed. Every statement on a new page has to come from here |
| `Variant` | One version of the target's page |
| `Scenario` | Everything that defines one shopping trip: persona, need, candidates and their order on the shelf |
| `Trial` | One buyer sees one version in one scenario. The result is what it bought |
| `Scene` | A handmade set of products in which the page of the target has one known flaw |
| Pilot | The first paid experiment. It checks whether simulated buyers react sensibly |

## 3. The loop

1. **Find gaps:** read the page against the customer's need and answer met, unmet or unstated.
2. **Shop:** buyer agents shop with the need. Their steps and choices are recorded.
3. **Diagnose:** the diagnosis agent reads the visits in which the item was passed over and names the reason. If information is missing, it writes a question for the merchant.
4. **Ask the merchant:** the merchant answers from the facts it knows, or says that it does not know.
5. **Rewrite:** the rewriting agent puts the answer on the page, or makes unclear passages clear.
6. **Check:** every new statement is checked against the facts. What fails goes back with the reason.
7. **Confirm:** other customers take part in a paired experiment.

The customers of steps 2 and 7 never overlap. Using the same customers to change the page and to report the effect would make the effect look too large.

On real products, only pages that are judged unstated go on to the agents. On the handmade scenes the gap finder is recorded but changes nothing, so that every answer can be compared with the known one.

## 4. Code layers

Dependencies only point inwards: `cli → app → agents → shop → domain`. All outside services are behind the interfaces in `src/ports.ts`, which `adapters` implements.

- **Ports and adapters.** Fake buyers choose by known rules, so the whole loop and the statistics can be tested for free. Only `cli/setup.ts` knows whether the models are real or fake.
- **Strategies.** Page versions (`Variant`) and ways of rewriting (`Improver`) can be swapped without touching the loop.
- **Resumable runs.** Finished work is stored in SQLite under a digest of its input, which includes the model, the prompt version and the page. Running the same command again only does what is missing. A changed prompt needs a new version number, or old results are read back.
- **Spending cap.** The worst case is set aside before each call and corrected to the real cost afterwards. If a call fails or the process dies, the amount stays set aside, because the call may have been billed. The cap covers everything spent in a run folder.

## 5. The simulated shop

A buyer agent starts with the search results (title, brand, price, rating) and has four tools: `open`, `compare`, `buy` and `leave`. There is no `search`, because the candidates are fixed and another search would return the same ones. A visit has at most 8 turns, and in the last one only `buy` and `leave` are allowed. Every step is recorded, which gives a funnel: opened, compared, bought. Products are called `item-1` and so on, so buyers never see real ids.

The buyer's prompt states what the customer wants, the budget, two preferences and the rules. It does not suggest opening items, and it does not say what to do if a page leaves something out, because that is what the experiments measure. The preferences also avoid anything like "complete information" or "fits the need", which would amount to scoring the effect under test.

### Real products

Two public datasets are joined by product id. [ESCI](https://github.com/amazon-science/esci-data) (Apache-2.0) has searches and relevance labels. [Amazon Reviews 2023](https://huggingface.co/datasets/McAuley-Lab/Amazon-Reviews-2023) has prices, ratings, features and attributes. No license terms were found on the page of the second one, so this repository has only the scripts that download and prepare the data, not the data.

`scripts/prepare.py` builds 2,490 cases (a search, 3 to 8 candidates and a target) and the 9,592 products they refer to, from five categories: musical instruments, baby products, pet supplies, office products and groceries. Budgets and preferences of the buyers are drawn by the program and are not real data. The cases are split into four groups, and no product or near-copy of it appears in two of them. The experiments so far used the pilot group (266 cases). Of the other three, only the screening group has been used, for the experiment with handwritten titles.

- Left out: products whose titles differ between the two sources, products with less than 200 characters of text, near-copies within a scenario, and candidates priced more than 5 times above or below the median.
- Every search in the pilot group names an attribute that the target states and at least one rival does not. The attributes and targets were reviewed one by one by Claude, not by a person. The lists are in `scripts/*.tsv`.
- Only products with a price can be used, which is 28% to 40% of the raw data. The conclusions lean towards these.
- The ESCI labels contain errors and were not checked one by one.

### Handmade scenes

In the real data a customer is only a search. There is no specific need, and no known answer to what is wrong with a page. So 12 scenes were written by hand (`handmade/`), with 8 products each and invented brands. The page of the target has one known flaw: something is not stated at all (5 scenes), the text is unclear (3), the information is buried in the description (2), or the price is too high (2).

A program checks the rules (`brokenRulesOf`): the target meets the need; except in the price scenes, it costs at least 10% less than the cheapest rival that meets the need too; at least 2 rivals meet the need and say so; at least 1 cheaper rival does not meet it; and the repaired page contains no number that the facts do not have.

## 6. Division of work

| Agent | Input | Output |
|---|---|---|
| Buyer | Persona, need, tools | A choice and the steps that led to it |
| Diagnosis | The visits and all product pages | At most 2 reasons of five kinds: not in the title, unclear, not stated, price, reputation. For what is not stated, a question to the merchant |
| Rewriting | The problems, the fact sheet, the merchant's answers | Title, features, description |
| Verification | New statements, the fact sheet | Each statement passed or rejected, with a reason |

Buyers do not talk to each other. They are the sample. The agents that work together are diagnosis, rewriting and verification.

- **No rewriting if the text is not the problem.** What is unclear or not in the title goes straight to the rewriting agent. What is not stated goes to the merchant first and is only written if the merchant has an answer. If the merchant does not know, or the reason is price or reputation, the page stays as it is.
- **New facts only come from the merchant.** Price, rating, brand and attributes may not be changed.
- **In the experiments a model plays the merchant.** It only returns the number of a fact, and the program quotes that fact, so it cannot make anything up. On the handmade scenes, some of the facts it knows have nothing to do with the need, so a question that misses the point gets no useful answer.
- **The check has three steps, the cheapest first.** A program looks for unknown numbers and for words that address an AI. The Decisions API judges whether a statement is backed, and a probability of 0.95 or more passes it. The rest goes to the verification agent. Whole sentences copied from the fact sheet need no check. Rejected statements go back with the reason, at most twice. After that they are deleted, and a rejected title is replaced by the original one.

The work is divided this way because the agents have different inputs and different standards, so each can be tested and changed on its own. Writing and checking are separate so that no agent reviews its own work. Whether this does better than a single agent was not tested.

The Decisions API is used in two places: finding gaps (a choice of three) and checking statements (yes or no). In the pilot it also predicted what buyers would choose. That saved too little, so later decisions do not rely on it.

## 7. Experiments and statistics

- **Unit.** Every target has one scenario. The experiments therefore say how much the method helps on average, not how a particular product should be changed.
- **Pairs.** The old and the new version are shown in the same scenario, with the same persona, rivals and order. `D = Y_new − Y_old`, where `Y` is whether the target was bought. Pairing removes the differences between scenarios.
- **Intervals.** Scenarios may share rivals, so they are clustered by shared products. The 95% intervals use clustered standard errors and the t distribution. Shares use Wilson intervals.
- **Everything counts.** Pages that never reached the agents, or that were left alone after the diagnosis, take part in the comparison as well. Counting only rewritten pages would be picking the winners.
- **Rules first.** The pass marks of every paid experiment were written down before the run. Analyses made after seeing the results are marked as such.
- **Testing the statistics.** In A/A experiments two groups of customers see the same page, so every difference found is a false positive.

## 8. Costs

At list prices of `gemini-3.8-flash` ($0.75 per million input tokens, $3.75 per million output tokens) and `gemini-decision-2` ($0.10 per million input tokens). The price of Flash doubles on 2027-01-01.

| Item | Measured |
|---|---|
| One simulated shopping trip | $0.0081 on real products, 3.6 turns on average; $0.0127 on handmade scenes |
| Reading one page for gaps | $0.00006 on real products, $0.00003 on handmade scenes |
| Pilot, 694 trips | $5.78 |
| Loop on 175 real products | $1.73, without the trips already made in the pilot |
| Checking the handmade scenes and running the loop on them | $1.46 |

## 9. Not done

- **More models.** A second buyer model was tested once, on the finished pages of the first, and its lift rests on 5 products. The agents that repair the pages were run with one model only.
- **A comparison with a single agent.**
- **How often real pages have gaps.** The gaps here were made by deleting text.
- **A manual check of the final texts.** Unsupported statements were counted by the same verification agent, which may have the same blind spots.
