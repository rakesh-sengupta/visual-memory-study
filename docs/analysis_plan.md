# Analysis plan

A draft to agree on, and ideally preregister, before data collection.

## Measure

`K = N (H - F) / (1 - F)` for each set size (Pashler, 1988), averaged over set sizes 2, 3 and 4. The whole display
returns at test, so this replaces `N (H - F)` from the design document, which suits single-probe tests.

## Tests

| Role | Test | Prediction |
|---|---|---|
| **Main** | VVIQ with K ownership - K color, 900 ms (Spearman, two-sided, .05) | Positive |
| Secondary | VVIQ with K in each task, 900 ms | Clear only for ownership |
| Secondary | VVIQ with K ownership at 300 ms - K ownership at 900 ms | Negative if feedback acts during the delay, near zero or positive if it acts at encoding |
| Control | The same delay cost for color | Near zero |
| Comparison | Williams' t for the two dependent correlations | Same direction as the main test |

**Sample.** In the simulations for the paper, 48 people whose VVIQ scores are spread over the whole range give more
than 99% power for the main test. With unselected students, power is 59% if feedback acts at encoding. These figures
are upper limits.

## Exclusions, fixed in advance

- Trials: no response in 3 s, response under 150 ms, or a display that was off by more than 25 ms.
- People: unfinished session, more than 20% of trials dropped, or under 60% correct at set size 2 in the location
  and color tasks together.
- **Never exclude anyone for low ownership performance.** The hypothesis predicts it for people with weak imagery, so
  such a rule would remove the effect.

## Pilot first (5 to 8 people, not part of the sample)

| Check | Wanted | If not |
|---|---|---|
| Accuracy at set size 2, 900 ms | 70-95% in each task | Shorten or lengthen `memoryMs` |
| Location and color K | Not at the maximum of 3 | Use set sizes 3, 4, 5 (needs more display positions) or a shorter display |
| People can explain the ownership task after practice | Everyone | Lengthen the slow practice |
| How people say they did the ownership task | Not mainly by naming colors | Consider `articulatorySuppression` |
