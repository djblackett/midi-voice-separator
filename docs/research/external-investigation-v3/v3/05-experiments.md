# V3 · Executed experiments

2026-12-20 · Repository read at `feat/t2-timing-consistent-cover` @ `c3e2167` (read-only; nothing modified) ·
Code in [`experiments/`](experiments/) · Machine-readable results in [`results/`](results/) ·
Reproduce with [REPRODUCE.md](REPRODUCE.md)

Labels: **[measured]** = run in this investigation · **[published]** = reported by cited work ·
**[inferred]** = our reasoning from measurements · **[untested]** = proposal only.

All experiments below were **actually executed** in a cloud container (4 vCPU, Python 3.13, numpy 2.5.3,
scipy 1.18.1; Basic Pitch 0.4.0 in Python 3.11). All matchers are Python research prototypes: latencies
are upper bounds for a Rust implementation, not targets. No human participant took part in anything here:
every "musician" below is a simulation and is labelled as such.

| ID | Question | Material | Status |
| --- | --- | --- | --- |
| Q1 | Which matcher, under which similarity notion, at what precision? | 590 original synthetic cases (6 textures/densities, 4 query lengths) | executed |
| Q2 | Does it hold on real annotated patterns, and under perturbation? | JKU-PDD, 5 pieces, 27 patterns, 102 target occurrences; 47 perturbation × preprocessing conditions | executed |
| Q3 | Robustness when both query and text are perturbed | 30 synthetic 4-voice cases × 33 conditions | executed |
| Q4 | Robustness on audio-derived MIDI | Basic Pitch transcriptions of the 5 JKU pieces in two synthetic timbres (10 transcriptions) | executed |
| P1 | Few-example part completion vs separators | 60 dev pieces (30 chorales, 15 Palestrina, 15 Monteverdi), k = 1, 2, 4, 8 fragments per part | executed |
| P2 | Simulated correction effort and disturbance | same 60 pieces, 8 strategies, up to 120 simulated gestures | executed |
| P3 | Profiles for polyphonic destination parts | JKU piano pieces, two hands as destinations, 5 anchor draws | executed |
| H1 | Human usability study | — | **not executed**; protocol in [09](09-musician-benefit-protocol.md) |

## Matchers compared

All matchers receive only `(onset, offset, pitch)` of the collapsed piece and the ids of the selected
notes. No part, staff, channel or voice label is ever an input. Details and complexity in
[03](03-algorithm-analysis.md).

| ID | Method | Invariance | Partial? |
| --- | --- | --- | --- |
| M1 | exact geometric (time translation only) | time shift | no |
| M2 | P1-style transposition-invariant exact | time shift + chromatic transposition | no |
| M3 | translation voting + tolerant one-to-one verification (SIA/MTP/P2 family) | + onset tolerance ε | ≥ 60% of query notes |
| M4 | DP alignment of interval/IOI sequence through any time-ordered path in the polyphony | transposition, local tempo ratio | skips query notes |
| M5 | pair fingerprints → candidate (shift, transposition) → Hungarian verification | as M3 | as M3 |
| M5s | M5 + triplet IOI-ratio fingerprints | + time scaling (augmentation) | as M3 |
| M5c | M5 + per-piece null calibration (query rerun on 3 locally pitch-shuffled copies; withhold anything not beating the best chance match) | as M5 | as M3, with abstention |

## Q1 · Synthetic controlled benchmark [measured]

Original material generated from seeds ([synth.py](experiments/qbe/synth.py)). Each case plants an 8-note
diatonic motif in independent crossing lines with one occurrence of each transformation: exact,
chromatic transposition, diatonic transposition, augmentation ×2, one rhythmic variation, one
ornament (passing/neighbour insertion), one missing note, one octave displacement, inversion and
retrograde (the last two are "related", never counted as false positives). Each case also plants
three hard decoys: the motif's rhythm with random pitches, the motif's first three notes with a
different continuation, and the motif's contour with different interval sizes. One occurrence starts
inside another (stretto). Chordal (block-chord progression with voicing changes and diatonic
shifts) and arpeggio (broken-chord figure over changing harmony) textures test polyphonic queries.

Occurrence-level matching: a returned occurrence counts if its note set has F1 ≥ 0.5 with a target
occurrence (one-to-one). Full table: [results/q1/summary_q1.md](results/q1/summary_q1.md).

| 4 independent voices (40 cases, 320 targets) | recall (any) | precision (any) | R@P95 | note-pair precision | median latency |
| --- | --: | --: | --: | --: | --: |
| M1 exact | 27.8 | 100.0 | 27.8 | 98.7 | 0.2 ms |
| M2 transposed | 42.8 | 100.0 | 42.8 | 99.2 | 0.8 ms |
| M3 tolerant | 86.2 | 95.8 | 86.2 | 99.6 | 3.3 ms |
| M4 alignment | 86.9 | 97.5 | 86.9 | 99.4 | 12.5 ms |
| M5 hybrid | 86.2 | 95.8 | 86.2 | 99.6 | 2.7 ms |
| M5c calibrated | 85.3 | 98.2 | 85.3 | 99.6 | 33.5 ms |
| M5s scale-invariant | 96.2 | 86.8 | 95.3 | 99.6 | 3.5 ms |

Recall by transformation (4 voices, any returned match):

| method | exact | chrom | dia | aug | rhythm var | ornament | missing | octave | inversion | retrograde |
| --- | --: | --: | --: | --: | --: | --: | --: | --: | --: | --: |
| M1 | 100 | 0 | 0 | 0 | 12 | 100 | 2 | 8 | 0 | 0 |
| M2 | 100 | 100 | 20 | 0 | 12 | 100 | 2 | 8 | 0 | 0 |
| M3 / M5 | 100 | 100 | 90 | 0 | 100 | 100 | 100 | 100 | 0 | 2 |
| M4 | 100 | 100 | 95 | 0 | 100 | 100 | 100 | 100 | 0 | 2 |
| M5s | 100 | 100 | 90 | 80 | 100 | 100 | 100 | 100 | 0 | 5 |

Density (8 voices plus random filler, 40 cases, ~935 notes/case):

| 8 voices + filler | recall | precision | false positives per minute (120 qpm) |
| --- | --: | --: | --: |
| M3 tolerant | 86.9 | 55.5 | 8.90 |
| M4 alignment | 87.5 | 40.9 | 16.17 |
| M5 hybrid | 82.2 | 69.6 | 4.59 |
| **M5c calibrated** | **80.0** | **96.6** | **0.36** |

Query length (first L notes of the motif as the selection, 4 voices):

| method | L=3 recall / precision | L=4 | L=5 | L=6 | L=8 |
| --- | --: | --: | --: | --: | --: |
| M5 hybrid | 84.4 / 23.0 | 85.3 / 71.3 | 88.1 / 57.2 | 85.3 / 90.4 | 86.2 / 95.8 |
| M5c calibrated | 18.8 / 90.9 | 56.2 / 96.8 | 71.9 / 97.0 | 81.9 / 97.4 | 85.3 / 98.2 |

Polyphonic queries:

| texture | M2 | M3/M5 | M5c | what is missed |
| --- | --: | --: | --: | --- |
| arpeggio figure (same chord / transposed chord), recall | 100 / 100 | 100 / 100 | 98 / 98 | — |
| arpeggio figure over a chord of the other quality ("related") | 0 | 84 | 36 | intervals change by a semitone |
| block-chord progression: exact / voicing change / diatonic shift | 100 / 0 / 0 | 100 / 36 / 100 | 100 / 15 / 69 | voicing changes defeat every point-set method |

**Findings (Q1).**

1. **Tolerant point-set matching (M3/M5) is the right core** [measured]. It finds every exact,
   transposed, ornamented, rhythmically varied, octave-slipped and gapped occurrence, and 90% of diatonic
   transpositions (as partial chromatic matches), with 99.6% note-correspondence precision. Exact
   methods find under half.
2. **In dense texture a fit score cannot separate real recurrences from chance ones** [measured]. Chance
   matches also fit 100%, so thresholding the score did not help (R@P95 ≈ recall). Rerunning the query
   on locally shuffled copies of the same piece and withholding anything that does not beat chance
   (M5c) kept precision at 96.6% and false positives at 0.36 per minute, for a 2-point recall loss.
3. **Short queries carry too little information** [measured]. Three notes return mostly chance
   matches (23% precision). M5c abstains instead (19% recall, 91% precision). From five notes, M5c is
   above 97% precision. The UI should say "this selection is too short to be distinctive here".
4. **Time-scale invariance costs precision** [measured]. M5s finds 80% of augmentations but adds chance
   matches in dense material (8 voices: 78% precision). It should be an explicit option, not a default.
5. **Voicing changes and harmonic substitution need a different representation** [measured]. No point-set
   matcher finds re-voiced chords; a pitch-class-set or chord-root representation is required (proposed in
   [06](06-query-by-example-recommendations.md); untested).
6. **Inversion and retrograde are never found** without explicit transformation classes (as in
   Meredith's MTP generalisation [published]). Keep them as explicit query modes.
7. **DP alignment (M4)** has the best recall on single lines but the worst precision in dense texture and
   is 4–25× slower; it should be a verification or refinement step, not the retrieval stage.

## Q2 · JKU-PDD (real annotated patterns) [measured]

Five pieces (Bach BWV 889 fugue, Beethoven Op. 2 No. 1/iii, Chopin Op. 24 No. 4, Gibbons *The Silver
Swan*, Mozart K. 282/ii), polyphonic versions, staff labels discarded, notes with identical (onset,
pitch) merged. Annotator folders per the dataset readme. For each pattern the prototype `occ1` is the
selection; every other annotated occurrence is a target. 27 patterns with ≥ 2 mapped occurrences:
8 motifs (≤ 20 notes, 54 targets), 5 themes (21–80, 24 targets), 14 sections (> 80, 24 targets).

| clean, motifs (54 targets) | recall | precision | R@P90 | median latency |
| --- | --: | --: | --: | --: |
| M1 exact | 18.5 | 100.0 | 18.5 | <1 ms |
| M2 transposed | 42.6 | 100.0 | 42.6 | 2 ms |
| M3 tolerant | 79.6 | 46.7 | 68.5 | 7 ms |
| M4 alignment | **88.9** | 53.9 | **74.1** | 57 ms |
| M5 hybrid | 79.6 | 46.2 | 68.5 | 5 ms |
| **M5c calibrated** | 63.0 | **94.4** | 63.0 | 80 ms |

Themes: M3/M5/M5c 100% recall at 100% precision. Sections: 100% recall, 82.8% precision (5 "false
positives" are sub-sections of repeated sections; annotation granularity, not chance matches).
Index build (pairs + triplets): 11–59 ms for 333–2,075 notes, 7k–47k entries.

Interpretation [inferred]: annotated motifs in real pieces are short, inexact and embedded in dense
accompaniment. The tolerant matchers find most of them but return roughly one chance match for every
real one; calibration buys near-94% precision at the cost of about a fifth of the occurrences. With
only 8 motif patterns from 5 pieces these numbers have wide uncertainty; they are directional.

### Q2b · JKU-PDD under perturbation [measured]

The V2 perturbation generator ([unchanged](../experiments/expB_robustness/perturb.py)), assuming
120 quarters per minute so 1 ms = 0.002 quarters. Motif band, M5c unless noted:

| condition | raw recall / precision | snap to 1/16 | wide ε (1/4 q) |
| --- | --: | --: | --: |
| clean | 63.0 / 94.4 | 61.1 / 91.7 | 61.1 / 97.1 |
| onset jitter σ 20 ms | 66.7 / 85.7 | 68.5 / 92.5 | 70.4 / 80.9 |
| onset jitter σ 40 ms | 29.6 / 66.7 | 33.3 / 100 | 48.1 / 78.8 |
| onset jitter σ 80 ms | 3.7 / 40.0 | 3.7 / 100 | 27.8 / 75.0 |
| release bleed 25–200 ms | 63.0 / 94.4 (unchanged) | | |
| duration error log-σ 0.25–0.5 | 63.0 / 94.4 (unchanged) | | |
| missing notes 10% / 20% | 53.7 / 100 · 42.6 / 100 | | |
| ghost notes 20% | 72.2 / 84.8 | | |
| octave errors 3% | 50.0 / 90.0 | | |
| combined mild / moderate / severe | 64.8 / 83.3 · 50.0 / 93.1 · 11.1 / 100 | 48.1 / 100 · 48.1 / 100 · 14.8 / 88.9 | 63.0 / 85.0 · 50.0 / 93.1 · 29.6 / 94.1 |

Full table (all methods and bands): [results/q2/summary_robust.md](results/q2/summary_robust.md).

## Q3 · Synthetic robustness, query and text both perturbed [measured]

30 four-voice cases, 240 targets. Recall / precision:

| condition | M2 | M3 | M4 | M5 | M5c |
| --- | --: | --: | --: | --: | --: |
| clean | 46.2 / 100 | 85.8 / 96.3 | 86.7 / 98.1 | 85.8 / 96.3 | 85.0 / 99.0 |
| onset σ 20 ms | 26.2 / 100 | 82.5 / 99.0 | 80.4 / 99.5 | 85.4 / 97.2 | 85.4 / 98.6 |
| onset σ 40 ms | 2.9 / 100 | 48.8 / 99.2 | 48.3 / 100 | 66.7 / 98.8 | 59.6 / 99.3 |
| onset σ 40 ms, wide ε | 26.2 / 100 | 82.1 / 97.5 | 48.3 / 100 | 85.4 / 88.7 | 81.2 / 98.5 |
| bleed 200 ms / duration log-σ 0.5 | 46.2 / 100 | 85.8 / 96.3 | 86.7 / 98.1 | 85.8 / 96.3 | 85.0 / 99.0 |
| missing 10% | 22.9 / 100 | 78.3 / 95.4 | 73.3 / 90.7 | 77.9 / 95.9 | 71.2 / 99.4 |
| octave 6% | 20.8 / 100 | 84.2 / 98.1 | 71.2 / 97.7 | 84.2 / 98.1 | 81.2 / 99.0 |
| split 10% / merge 100% | 30.4 · 41.7 | 85.4 · 85.0 | 85.4 · 85.4 | 85.4 · 85.0 | 84.2 · 85.0 |
| combined moderate, raw | 10.8 / 100 | 58.3 / 98.6 | 52.5 / 96.9 | 71.2 / 95.0 | 67.9 / 98.8 |
| combined moderate, snap 1/16 | 16.7 / 100 | 82.5 / 92.1 | 68.3 / 93.2 | 82.5 / 92.1 | **77.5 / 98.9** |
| combined severe, wide ε | 6.7 / 100 | 41.7 / 90.9 | 19.6 / 77.0 | 52.9 / 92.0 | 46.2 / 96.5 |

**Findings (Q2b, Q3).**

8. **Pattern search is far more robust to transcription errors than voice separation** [measured]. Release
   bleed and duration errors, which collapsed every separator in V2, change nothing here because matching
   uses onsets and pitches only. Ghost, split and merged notes cost little.
9. **Onset timing is the critical variable** [measured]. Recall holds to about σ = 20 ms and collapses at
   40 ms with the default tolerance (62 ms at 120 qpm). A wider tolerance or grid snapping recovers most
   of it; with calibration the wider tolerance keeps precision high. Missing notes and octave errors cost
   roughly linearly.
10. **Snapping helps the synthetic grid-aligned material more than the real pieces** [measured]: in Q3 at
    moderate combined error snapping lifts M5c from 67.9 to 77.5; on JKU motifs snapping and wide ε
    roughly tie. Real music has triplets and ornaments off the 1/16 grid; T1's multiple-grid readings
    are the right generalisation (see [06](06-query-by-example-recommendations.md)).

## Q4 · Basic Pitch transcriptions of JKU pieces [measured]

V2's additive synthesis ("piano" decaying, "choir" sustained) at 120 qpm, Basic Pitch 0.4.0 with library
defaults, V2's alignment (exact pitch within 50 ms, then octave, then fragments). **Not Melodyne**; no
claim that Melodyne's errors resemble these.

| transcription profile | detected | onset error median | extra notes (ghost + other) | fragments |
| --- | --: | --: | --: | --: |
| piano timbre (5 pieces) | 72–100% (BWV 889 lowest) | 4.0–4.7 ms | 30–65% of reference count | 2–18% |
| choir timbre | 67–99% | 4.1–4.7 ms | 8–20% | 5–14% |

| motifs (49 targets) | piano raw | choir raw | piano snap | choir snap |
| --- | --: | --: | --: | --: |
| M2 transposed | 24.5 / 100 | 24.5 / 100 | 24.5 / 100 | 24.5 / 100 |
| M3 tolerant | 81.6 / 32.3 | 67.3 / 40.2 | 81.6 / 30.3 | 69.4 / 40.0 |
| M4 alignment | 77.6 / 50.0 | 69.4 / 58.6 | 83.7 / 41.0 | 67.3 / 50.8 |
| **M5c calibrated** | 59.2 / 76.3 | 55.1 / 81.8 | 51.0 / 71.4 | 46.9 / 95.8 |

Themes (29 targets): M3/M5/M5c 100% recall at 100% precision in both timbres.

11. **On real audio-derived MIDI, motif search loses precision mainly to extra notes** [measured]: piano
    renders produced up to 65% extra notes, and uncalibrated precision fell to 30–40%. Calibration keeps
    76–96%. Long themes are unaffected.

## P1 · Few-example part completion (monophonic parts) [measured]

The simulated musician confirms k four-note fragments of every part (spread through the piece); each
method assigns all other notes. Accuracy on non-anchor notes, unison duplicates masked. 60 development
pieces already exposed in V1/V2 (none from the repository's reserved families).

| method (mean accuracy) | k=1 | k=2 | k=4 | k=8 | chorales k=1 → 8 |
| --- | --: | --: | --: | --: | --: |
| register only (per-onset Hungarian to anchor means) | 66.8 | 72.6 | 74.4 | 75.6 | 81.2 → 92.7 |
| path cover, then label chains from anchors | 44.2 | 51.6 | 60.7 | 70.4 | 57.3 → 83.8 |
| path cover with anchor constraints, then label | 45.1 | 55.1 | 66.1 | 77.1 | 58.7 → 90.8 |
| bidirectional anchored sweep | 62.9 | 70.9 | 76.0 | **80.8** | 80.0 → **97.0** |
| repository Global/Balanced, then label from anchors | **72.5** | 72.2 | 73.8 | 78.3 | **92.9** → 93.9 |
| repository Contig/StrictChannel, then label | 58.2 | 63.2 | 68.8 | 75.9 | 82.8 → 92.1 |

Palestrina and Monteverdi stay at 50–68% for every method even at k = 8: equal-range imitative
voices cross constantly and a few anchors cannot disambiguate them.

## P2 · Simulated correction effort [measured, simulated user]

Start with one 4-note fragment per part. The simulated musician repeatedly corrects the earliest wrong
*segment* (a maximal run of consecutive notes of one true part sharing one wrong label) with one
gesture (as with the editor's follow-line brush), or, for "click", confirms only its first note.
"Resolve" re-solves the whole piece after each gesture; "scoped" re-solves only within 8 quarters of the
correction, pinning everything else (as the repository's scoped re-solve does); "fixed" changes only
the corrected notes. Medians over pieces; cap 120 gestures.

| strategy (all 60 pieces) | start | gestures to 95% | to 100% | unfinished at cap | notes confirmed | correct notes disturbed |
| --- | --: | --: | --: | --: | --: | --: |
| **Global, then correct (fixed)** | **80.5** | **6** | **8** | 6 | 49 | 0 |
| Contig, then correct | 53.3 | 13 | 15 | 5 | 125 | 0 |
| anchored sweep, scoped re-solve | 61.1 | 15 | 18 | 13 | 58 | 50 |
| anchored sweep, global re-solve | 61.1 | 21 | 26 | 16 | 70 | 162 |
| anchored sweep, scoped, click gestures | 61.1 | 26 | 30 | 21 | 30 | 76 |
| constrained path cover, scoped | 38.6 | 31 | 34 | 11 | 172 | 70 |
| path cover, then correct | 40.9 | 32 | 35 | 8 | 176 | 0 |
| register, then correct | 69.3 | 32 | 40 | 18 | 98 | 0 |

Chorales: Global-then-correct reaches 100% in a median of **2** gestures; Palestrina 54; Monteverdi 78.

**Findings (P1, P2).**

12. **Anchors do not replace a good separator** [measured]. Labelling the repository's Global output from
    one confirmed fragment per part beats every anchor-driven solver we built at low k and is the cheapest
    correction route. A good automatic first pass plus musician correction is the strongest baseline.
13. **Re-solving after a correction can undo correct work** [measured]. Whole-piece re-solving disturbed a
    median of 162 correct notes per piece (a median of 1,878 in the Monteverdi madrigals); scoping the re-solve to the
    correction's neighbourhood cut that to 50 and reduced gestures from 26 to 18. Confirmed notes must be
    hard constraints, and everything the musician has *seen and accepted* should be pinned too.
14. **Single-note clicks are cheaper per gesture but need more gestures** [measured]: 30 notes confirmed vs
    58, but 30 gestures vs 18. Which is less effort for a person depends on gesture cost; only a human study
    can say (H1).
15. **Untested but most promising:** the repository's Global with hard locks inside a scoped re-solve
    (the existing `scopedResolve` path) was not runnable from the offline lab, which accepts no locks.
    It is the first E5 experiment to run ([11](11-roadmap-E2-E5.md)).

## P3 · Polyphonic destination parts (piano hands) [measured]

| mean accuracy over 3 pieces | k=1 bar per hand | k=2 | k=4 | k=8 |
| --- | --: | --: | --: | --: |
| fixed split pitch between the hands' example means | **85.8** | **86.3** | **87.0** | 88.8 |
| naive-Bayes profile (pitch, duration, beat phase, simultaneity, rank) | 75.9 | 77.9 | 81.6 | 86.4 |
| time-varying split point (Viterbi with profile cost) | 81.6 | 82.0 | 85.0 | **89.5** |

16. **A richer profile is not better with few examples** [measured]. A single split pitch learnt from one
    example bar per hand is the strongest method until about eight examples. Profiles overfit what one bar
    happens to contain. Few-example profiling should start from register and add features only with more
    confirmed material.

## What was not done

- No genuine Melodyne export was available; every audio-derived result is Basic Pitch on synthetic renders.
- No human participant, no expressive performance MIDI (ASAP/MAESTRO were not fetched in V3), no MTC-ANN.
- No Rust implementation and no measurement inside the application. E1 (`ad856d3`) was read after the
  experiments were designed; it was not run.
- Diatonic (key-relative) matching, pitch-class/chord-root chord matching and inversion/retrograde modes were
  analysed but not implemented.
- The tuning of ε, minimum fraction (0.6), fan-out and null count was set once before Q1 and not tuned on
  Q2–Q4; P2's scope window (8 quarters) was set once. JKU-PDD was inspected (layout and occurrence format)
  before running; no matcher parameter was changed after seeing JKU results.
