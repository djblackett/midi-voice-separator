# 12 · Incremental roadmap

Fits the repository's plan: W4 reference audio, W5 productivity, W6 validation come first, and automation stays paused until W6. Only milestones 0 and 1 belong in the current programme.

| # | Milestone | Category | Start when | Done when |
|---|---|---|---|---|
| **0** | **Error profile** of real Melodyne exports | immediate, no code in the app | Dave has a raw and a corrected file | three pieces profiled, decision table below read |
| **1** | **Declared scale regions, quiet marks, grouped list** with select, hear, move all, intentional | immediate, existing infrastructure (W5) | now | `p04` gives one row of nine; two regions clear `m01`; decisions survive save and undo; marks can be turned off; under 5 ms for 10,000 notes |
| 1b | "All outside", "the other parts alone" as selection and listening commands | immediate | with 1 | works inside a loop |
| 2 | Compare statements: selected passage against its repeats, odd notes marked | immediate, on E2 | 1 used in practice | `r01` shows one odd note; ornaments shown as added, not wrong |
| 3 | Leave-one-out chord reading with collections, beside the current engine | modest extension of harmony | milestone 4 is wanted | roots on the held-out scores at least 68 %; wrong tritone key does not break Guided; "unclear" shown |
| 4 | **Review list** from eight rules | needs validation | milestone 0 shows at least 20 % single semitone corrections, **and** Dave resumes automation | on Dave's files at least 4 of the first 10 entries are right; fixtures and twins pass |
| 5 | **Check at the flagged note** in the reference audio | depends on original audio | W4 done | tells `p02` from `p03` on real recordings better than chance; agreed target before starting |
| 6 | Loudness and duration as evidence for false notes | depends on what Melodyne exports | milestone 0 shows octaves, overtones or fragments dominate, and velocities vary | AUC at least 0.75 on a held-out piece |
| 7 | Trusted statement outweighs the majority; diatonic repetition | experimental | milestone 2 used | fewer false flags on variations |

## Reading the error profile

| If the corrections are … | Then |
|---|---|
| whole note names wrong in a part | milestone 1 alone solves most of it |
| at least 20 % single semitone changes | milestone 4 is worth building |
| 5 to 20 % | run the reference program on the file first |
| under 5 % | do not build milestone 4 |
| at least 20 % octaves and overtones | milestones 5 and 6 |
| at least 30 % fragments, lengths, timing | joining and trimming tools, not harmony |

The percentages are judgements made for this package, not measured limits.

## Unlikely to justify the complexity

- **A scale-only alarm.** AP 0.106.
- **Automatic correction.** A third of the strongest flags should be kept.
- **Re-scoring the whole piece for each note name.** Worse than counting (64–71 % against 72–85 %).
- **Joint search over chords and corrections, constraint solvers.** More assumptions, no measured need.
- **A large neural model.** No data for the real task, no explanation. Boosted trees gained 0.017 over logistic weights.
- **Transposed repetition on every edit.** Helps by 0.04 and grows with the square of the length. Background or on request only.
- **Refitting the current engine's key weights.** At most 2 points of root accuracy.
- **Percentages.** They are wrong as soon as the error rate changes.
