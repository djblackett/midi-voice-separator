# 02 · Audit of the V1 methodology

**Bottom line.** V1's headline numbers hold. The matching method changed nothing, and re-scoring whole passages
instead of 2 s windows moved F1 by at most 0.005. Three things V1 under-reported matter more: it scored note
onsets only, so it says nothing about durations (Basic Pitch's onset-and-offset F1 is 0.22, not 0.69); its
"flagged windows" and "human counts" conditions used ground truth to choose where and how much to correct; and
its pitch-range hints were centred on the true pitch. V1's results files are unchanged; corrected numbers are
in [`results/audit/audit_v1.json`](results/audit/audit_v1.json) (script `experiments/audit_v1.py`).

## 1. Matching

V1 used greedy one-to-one matching (pitch equal, onset within 50 ms, closest pairs first). V2 uses
`mir_eval.transcription.match_notes`, which computes a maximum-cardinality bipartite matching.

| Input | Greedy F1 | Max-cardinality F1 | Passages where the count differs |
|---|---|---|---|
| Basic Pitch | 0.6942 | 0.6942 | 0 of 16 |
| Transkun | 0.9847 | 0.9847 | 0 of 16 |
| Controlled corruptions | 0.8251 | 0.8251 | 0 of 16 |

With a 50 ms window and one pitch per comparison, greedy and optimal matching coincide on this material. All V2
scoring uses `mir_eval`.

## 2. Window-level vs passage-level scoring

V1 labelled candidates against the whole 15 s passage but scored conditions window by window, so a note whose
reference onset fell just before a window edge and whose transcribed onset fell just after it counted as one
miss and one false note. This affected 9 matched pairs for Basic Pitch and 7 for Transkun out of about 1,800 and
2,900. V2 puts the refined windows back into the passage and scores the passage once:

| Condition (flagged windows refined) | V1, window scoring | V2, passage scoring | 95% interval (piece bootstrap) |
|---|---|---|---|
| Basic Pitch input | 0.692 | 0.694 | 0.61–0.76 |
| + MIDI-informed verifier (V1 condition 5) | 0.737 | 0.737 | 0.67–0.79 |
| + strict threshold 0.8 (5c) | 0.726 | 0.727 | 0.65–0.79 |
| Transkun input, refined | 0.977 | 0.985 (unchanged by refinement) | 0.98–0.99 |
| Corruptions on real audio, refined | 0.872 | 0.869 | 0.86–0.88 |
| Corruptions on synthetic audio, refined | 0.898 | 0.894 | 0.88–0.91 |

Refinement improved 13 of 16 Basic Pitch passages and made 3 worse; for Transkun it changed none. The intervals
are wide because there are only 8 pieces: the V1 improvement for Basic Pitch (+0.043) is real at the passage level
(13/16) but its size is uncertain.

## 3. Onsets, offsets and durations

V1 reported onset-only F1. With the standard offset criterion (offset within 20% of the reference duration or
50 ms, mir_eval defaults):

| Input | Onset F1 | Onset+offset F1 | Median onset error of matched notes | Median offset error (abs) | Duration ratio est/ref |
|---|---|---|---|---|---|
| Basic Pitch | 0.694 | **0.222** | 6.3 ms | 115 ms | 1.31 |
| Transkun | 0.985 | 0.553 | 2.6 ms | 17 ms | 0.88 |
| V1 refinement of Basic Pitch | 0.737 | 0.218 | – | – | – |

The reference offsets are pedal-extended (V1 convention, see [10](10-note-boundaries-and-rhythm.md)), so a
"correct offset" here means "correct sounding end", not key release or notated length. V1's refinement did
not improve durations at all (0.222 → 0.218): added notes get a guessed duration.

## 4. Oracle elements in V1

| V1 element | What it assumed | V2 treatment |
|---|---|---|
| "Flagged windows" | The musician flags exactly the windows that contain an error (chosen with ground truth) | V2 requests are placed around a missing note with jitter, and **null requests** are placed where no note is missing, so false beliefs are measured |
| "Human counts" condition | The musician knows how many notes are missing and how many are wrong | Not used in V2 |
| Pitch-range hint | ±4 semitones centred on the true pitch | Random placement of a 9-semitone range containing the truth; adjacent wrong ranges as a separate test |
| Onset hint | true onset ± 100 ms | Same jitter, plus wrong-time hints 0.35–0.7 s away |

Effect of hint placement on V1's own candidates (top-1 success, 1,059 missing notes): centred range 0.347,
random-position range 0.358, random range with ±250 ms onset jitter 0.303. Centring did not inflate V1's hint
results; looser onset hints cost about 5 points.

## 5. Partitions and leakage

V1 used leave-one-piece-out cross-validation; both excerpts of a performance were always in the same fold and
no composition appears twice among the 8 performances. One leak-like choice: the joint-search penalty in V1's
budget experiment was tuned on pieces 0–3 and reported on 4–7, which is clean. V2 adds 8 new test-split
performances (pieces 8–15: Beethoven, Liszt, Schumann, Scriabin, Chopin, Bach, Schubert, Debussy; recording
years 2009–2015, none of whose titles occur in pieces 0–7) and uses **two-fold cross-fitting by piece group**:
models for pieces 8–15 are trained only on pieces 0–7 and vice versa. Thresholds are also taken from the other
fold.

## 6. Baselines preserved

V1's scripts and results are untouched in the repository root. V2's scripts import V1's library unchanged and
re-run V1's pipeline (`refine.process`) on the new pieces to give a V1 baseline there (see
[03](03-targeted-hypothesis-generation.md) and [13](13-error-analysis-and-negative-results.md)).

## 7. One environment note

The numerical environment drifted between V1 and V2 (numpy 1.26 → 2.4 after a dependency upgrade; SciPy warns
but works). The audit reproduced V1's Basic Pitch F1 exactly (0.694), so the drift does not affect these numbers.
