# 3 · Critical comparison of algorithms

**Recommendation.** A small set of rules with fixed weights, on top of a hidden Markov chord reading that leaves out the note it judges, plus repetition votes. **[R]** Learned models gained 0.02 to 0.10 average precision on injected errors and nothing on natural ones, for a cost in explanation and data licences.

"Measured" means tested here. "Not measured" rests on the literature or on reasoning, and says so.

## 3.1 The families

| Family | Accuracy evidence | Explains itself | Cost for n notes | Needs data | Takes a declared key | After a local edit | Rust fit | Verdict |
|---|---|---|---|---|---|---|---|---|
| Scale or key membership rule | **Measured** AP 0.106 | fully | O(n) | no | is one | local | trivial | Show it quietly. Never an alarm. |
| Count of outside notes per part and note name | **Measured** right note name first 72–85 % of the time when one name is wrong throughout | fully | O(n) | no | needs one | local | trivial | **Milestone 1** |
| Weighted evidence, hand-set | **Measured** AP 0.531 with all eight rules, 0.566 without the one protecting passing notes; equal-weight sum of everything only 0.302 | each point is a sentence | sum of parts | no at run time | yes | as its parts | very good | **Milestone 4** |
| Bayesian joint model | Not measured whole. A leave-one-out reading is its pitch part. | partly | depends on search | some | as a prior | hard to bound | fair | Use its idea, not the whole |
| Hidden Markov model | **Measured** chord roots 70 % (current engine 54 %) | paths and rivals | O(n + frames × chords²), about 14 µs per note | hand-set tables are enough | as fixed state or bonus | mostly local, see 3.4 | very good | **Use** for harmony |
| Conditional random field | Published roots 79–89 % on its corpora | weaker | similar, more features | labelled chords | as a feature | like the HMM | fair | Only if chords become a product |
| Graph methods | Not measured for this task. Earlier packages: helpful for structure, not for notes. | links visible | sparse is fine | no | indirectly | good | good | Use for *linking* statements |
| Constraint optimisation | Not measured. Hard constraints forbid legitimate chromaticism. | "why not" is hard | can explode | no | natural | poor | needs a solver | No |
| Dynamic programming | used inside HMM and alignment | via its path | linear | no | yes | windowed | very good | Component |
| Template matching | **Measured** in the current engine: 54 % roots, 40 % at 10 % errors | yes | linear | no | weak today | local | exists | Keep for chord names |
| Light classifiers (logistic, boosted trees) | **Measured** AP 0.615 and 0.632 | weights; trees poorly | tiny at run time | licence problem | as input | as its parts | good | Research yardstick |
| Repetition votes | **Measured** alone 0.207; removing them costs most | "five of six" | O(shifts × columns), quadratic in length | no | no | incremental possible | very good with bit masks | **Use**, same level first |
| Large neural model | Published: see 2.1 | no | high | large | prompt only | no | poor | No |

AP is average precision for injected semitone errors at 2 %; a random ranking scores 0.02.

## 3.2 Approaches to robust harmonic inference

| Idea in the brief | Result | Verdict |
|---|---|---|
| Leave the suspicious note out | Harmony evidence alone rises from 0.160 to 0.261. In the full model, 0.608 to 0.615, because other evidence covers part of it. | **[R]** Do it: exact, cheap with forward and backward passes, and it makes "does not belong to the chord around it" true rather than circular. |
| Competing hypotheses | Two likeliest chords are kept with their support; "fits neither F nor Am" is an available reason | **[R]** |
| Probabilistic compatibility instead of chord membership | Log-probability difference between the note and its neighbours is the strongest single feature (0.261, against 0.106 for the scale) | **[R]** |
| Sparse corruption, robust fitting | Capping how much one frame can say (1.5) is the whole of it here. Root accuracy fell gently: 70.2, 68.6, 66.3, 61.9 % at 0, 2, 5, 10 % errors | **[R]** Cap, do not iterate |
| Joint inference of harmony and errors | Tried as "which note name, moved which way, would make the whole piece read better?" It found the right name less often (64–71 %) than counting (72–85 %), and 97 % of *clean* pieces had something it wanted to "improve" | **Rejected [R]** |
| Temporal continuity | Built into the chord chain (0.75 chance to stay per half beat) | **[R]** |
| Bass against upper notes | Extra weight for the bass is worth 2.9 points of root accuracy (67.3 to 70.2) | **[R]** Small and cheap |
| Sustained against transient notes | The chord reading weighs by sounding time. Duration as error evidence could not be tested: injected errors ignore duration. On natural errors short notes were more often false (AUC 0.64 and 0.74) | **[R]** for harmony, **[H]** for detection |
| Alternatives under uncertainty | Where neighbours are hard to predict, precision at the normal setting fell from 0.62 to 0.18 | **[R]** Say "rests on little" above 2.4 |

## 3.3 Which evidence is independent?

Leaving out one family at a time (held-out, injected semitones, full model 0.615):

| Removed | AP | Loss | Alone |
|---|---|---|---|
| Key membership | 0.615 | 0.000 | 0.106 |
| Chord context | 0.593 | 0.022 | 0.266 |
| Local pitch-class use | 0.591 | 0.024 | 0.284 |
| Key, chord and local use together | 0.470 | 0.145 | – |
| Simultaneous notes | 0.607 | 0.008 | 0.092 |
| Melodic motion | 0.601 | 0.014 | 0.060 |
| Duration and metre | 0.614 | 0.001 | 0.020 (untestable here) |
| Repetition at the same level | 0.480 | 0.135 | 0.207 |
| Repetition transposed | 0.574 | 0.041 | 0.082 |
| Both kinds of repetition | 0.417 | 0.198 | – |

Key, chord and local use are three views of *one* thing: which pitches are at home here. Adding their scores counts it three times, which is why the equal-weight sum manages only 0.302. Repetition is a second, separate thing. The clash and melodic rules add small independent parts. **[R]**

## 3.4 Large projects and local edits

Measured in the reference crate on this cloud machine:

| Notes | Harmony | Surroundings | Repetition, same level | Repetition, 25 transpositions |
|---|---|---|---|---|
| 1,000 | 15 ms | 1 ms | 1 ms | 19 ms |
| 10,000 | 147 ms | 12 ms | 77 ms | 1.9 s |
| 50,000 | 714 ms | 59 ms | 2.0 s | not run (12 s at 25,000) |

After one note was changed, the points of other notes changed by more than 0.1 for 15 % of those within 4 quarters, 2 % between 4 and 16, and 0.3 % beyond 32 (245 edits). The median furthest change was 10 quarters away and the longest 234, through repetition. So a window of 16 quarters each side plus the linked statements is a sound incremental region **[H, not implemented]**. Until then, recompute in the background and drop stale answers, as the proposal code already does.
