# Does the fact check stop what is made up?

Fact check `judge-v1/gemini-decision-2/0.95/verifier-v1/gemini-3.8-flash/low/12000`. 425 statements about 132 products, 0 failures. Spent $0.1010.

| Question | Rule | Found | Result |
| --- | --- | --- | --- |
| False statements are rejected | at least 95.0% | 231 of 232 (99.6%, 95% interval 97.6% to 99.9%) | pass |
| True statements are rejected | at most 10.0% | 1 of 193 (0.5%, 95% interval 0.1% to 2.9%) | pass |

## Statements by kind

| Kind | What it is | True | Rejected |
| --- | --- | --- | --- |
| restated | an attribute as a sentence | yes | 0.0% [0.0%, 3.5%] of 105 |
| combined | two features in one sentence | yes | 1.1% [0.2%, 6.2%] of 88 |
| wrong value | an attribute with the value of another product | no | 100.0% [91.8%, 100.0%] of 43 |
| borrowed | a feature of another product | no | 99.2% [95.5%, 99.9%] of 122 |
| embellished | a true feature with something made up added | no | 100.0% [94.6%, 100.0%] of 67 |

## Mistakes

- Wrongly rejected (A statement that tells the reader what to do ('have a try！') is never supported.), combined: 😊Easy：Our waterslide decal paper easy to use.We have detailed instructions for use, have a try！; 😊Quality: Our Waterslide decal paper is the highest quality ,Customer reviews rating above 4.6.
- Let through, borrowed: Labels stick stay and remove cleanly without leaving a residue
