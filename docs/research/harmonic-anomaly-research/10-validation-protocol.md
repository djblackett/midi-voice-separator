# 10 · Validation and ablation protocol

**Rule one.** Injected errors and natural errors are separate experiments with separate tables. A result on one is never quoted for the other.

## 10.1 What was run

**Split.** 25 DCML collections by composer: 8 for development (Beethoven sonatas and quartets, Mozart, Corelli, Chopin, Schumann, Tchaikovsky, Schubert), 17 held out. Design, features and thresholds were fixed by checksum before the held-out run.

### A. Injected semitone errors

2 % of notes moved a semitone up or down, uniformly. Held-out, 451 pieces, 316,253 notes. Brackets: 95 % interval, resampling pieces.

| Detector | Average precision | Recall at 50 % precision | Recall at 80 % |
|---|---|---|---|
| Outside the key | 0.106 [0.098–0.116] | 0 | 0 |
| Harmony, leave-one-out | 0.261 [0.244–0.283] | 0 | 0 |
| All evidence, equal weights | 0.302 [0.279–0.326] | 0.21 | 0 |
| Eight-rule scorecard | 0.531 | 0.56 at normal (precision 0.45) | 0.34 at strict (precision 0.75) |
| All evidence, fitted | 0.615 [0.596–0.642] | 0.65 | 0.43 |
| Boosted trees | 0.632 [0.612–0.656] | 0.67 | 0.44 |

**The rate decides the precision.** Same detector, thresholds from development at 2 %:

| True error rate | Precision at "50 %" | at "80 %" |
|---|---|---|
| 0.5 % | 0.20 | 0.52 |
| 2 % | 0.47 | 0.79 |
| 5 % | 0.66 | 0.89 |
| 10 % | 0.74 | 0.90 |

As the musician fixes errors, the same setting gets worse. The fitted probabilities were accurate only at the rate they were trained on (at 0.5 % errors a stated 81 % meant 54 %). Hence points, not percentages.

**Style.** AP by collection ran from 0.29 (Bartók), 0.34 (Mahler), 0.36 (Wagner, Rachmaninoff) and 0.39 (Ravel) to 0.68 (Scarlatti, Debussy), 0.84 (Dvořák) and 0.87 (Grieg). POP909 reached 0.90. Repetition and diatonic writing explain the high end.

**Other kinds, same detector:** octave and overtone injections are not found (precision at most 0.27). Fitted *to* them, AP was 0.32 for octaves and 0.78 for overtones, but the injected overtones have a tell-tale shape, so that figure is not to be trusted.

### B. Systematic errors, corrections, recurrence, negative controls

Tables in chapters [5](05-architecture.md), [3](03-algorithm-comparison.md) and [4](04-taxonomy.md).

### C. Natural errors

Basic Pitch 0.4.0, library defaults, 33 excerpts of real piano and 33 rendered scores; false notes against correct ones, fragments left out.

| Ranking by | AUC real piano | AUC rendered |
|---|---|---|
| Outside the key | 0.49 | 0.50 |
| Harmony, leave-one-out | 0.42 | 0.41 |
| Fitted on injected semitones | **0.41** | **0.43** |
| Eight-rule scorecard | 0.42 | 0.45 |
| Short duration | 0.64 | 0.74 |
| Fitted on natural errors, notes only | 0.77 | 0.85 |
| Loudness reported by the engine | 0.82 | 0.93 |
| Fitted on natural errors, notes and loudness | **0.87** | **0.95** |

0.5 is chance. Two lessons: injected semitone errors are the wrong stand-in for this engine; and a detector fitted to one engine's own habits can work. The second is a statement about *Basic Pitch*. It must be repeated for Melodyne.

## 10.2 Protocol for the next step: Melodyne

1. **Material.** At least three pieces, each a raw export and a corrected copy on the same timeline, at least 30 corrections each. Different textures; one modal or chromatic.
2. **Blind.** Freeze the reference program first. Do not look at its output while correcting.
3. **Separate taste from error.** Mark musical changes in the corrected copy (a "changed on purpose" part) and leave them out.
4. **Profile.** `tools/error_profile.py`: kinds, share outside the declared key, note names wrong repeatedly.
5. **Detect.** AP, and precision in the first 10, 20 and 50 entries, per piece. Report pieces separately; three pieces allow no interval.
6. **Decide** with the table in [chapter 12](12-roadmap.md).

## 10.3 Does it save time?

| | |
|---|---|
| Question | Does the list find more errors per minute than listening? |
| Design | Same musician, passages matched for error count, list on or off, order alternated, two sessions |
| Measures | time to first and to last error found, errors left, **correct notes changed by mistake**, entries dismissed, whether they turned it off |
| Stop | if correct notes are damaged more often with the list than without it |
| Status | **Not run. No person has used any of this.** |

## 10.4 Metrics

Average precision, precision in the first k entries, recall at fixed review cost (flags per 100 notes), false flags by kind of legitimate note, first and first-three correct changes, share that should be kept, time per edit. Not accuracy (98 % by flagging nothing), and no single "musicality" score.

## 10.5 Ablations to repeat on any new source

Without each family; without leaving the note out; without other parts; automatic, declared and guided keys; one key against regions; deliberately wrong keys; error rates 0.5 to 10 %. If a family's removal costs nothing on Dave's material, delete it.

## 10.6 Negative controls to keep

Clean scores by category (4.1), the twins, free atonal, blues, side-slip, ornamented repeat, diatonic sequence. Add three to five passages of Dave's own chromatic writing that he knows to be right.
