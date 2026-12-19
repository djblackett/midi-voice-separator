# V2 · Evaluation methodology for imperfect, audio-derived MIDI

Version 2 · 2026-12-19. Builds on the repository's `evaluation.md` (link F1, membership, paired bootstrap) and on
MV2H (McLeod & Steedman 2018). Implemented in `experiments/expB_robustness/run_b.py` (`score`) and
`experiments/expC_audio_roundtrip/align_and_separate.py`.

## 1. Correspondence first

Every observed note carries `ref` (index of the ground-truth note it derives from, or none) and `frag` (fragment
number for split notes). Synthetic perturbations keep this by construction. For real transcriptions it is
recovered by alignment:

| Step | Rule | Category |
| --- | --- | --- |
| 1 | same pitch, \|Δonset\| ≤ 50 ms, optimal one-to-one by onset distance | matched |
| 2 | pitch ± 12 or 24, \|Δonset\| ≤ 50 ms | octave error (mapped to its reference note) |
| 3 | same pitch as a matched note, onset inside that note's span | fragment of that note (split) |
| 4 | unmatched reference note covered by the transcription of the previous same-pitch note of the same part | merged |
| 5 | remaining transcribed notes | spurious (harmonic if 12/19/24 above a sounding note) |
| 6 | remaining reference notes | missing |

50 ms follows the MV2H / mir_eval onset convention. Steps 3–4 go beyond MV2H, which simply discards unmatched notes.

## 2. Separate detection error from separation error

Score separation **projected onto reference notes**:

- Reference links: consecutive *surviving* reference notes of a part (a link may skip a missing note).
- Predicted links: walk each predicted chain in time, map notes to reference indices, drop spurious notes, collapse
  consecutive fragments of one note, link the rest.
- Spurious notes therefore never count as link errors by themselves; they matter only if they *divert* a chain.

Then run a **ladder** of inputs on the same reference:

| Rung | Input | Measures |
| --- | --- | --- |
| L0 clean | reference notes | separator alone |
| L1 detect | detected reference notes at reference timing and pitch | + missing/merged notes |
| L2 timing | same notes at transcribed onsets/offsets | + boundary error |
| L3 full | complete transcription | + octave, split, spurious |

Differences between rungs attribute loss to pitch detection, timing, and extra notes. Report the transcription's own
note F1 (onset-only and onset+offset) beside it, as MV2H's multi-pitch component would.

## 3. Metrics reported for every system and condition

link precision / recall / F1 · global membership (Hungarian on surviving notes) · *coherent parts* (share of true
parts whose matched chain holds ≥ 90% of their notes) · *swap rate* (reference links whose successor went to a chain
owned by another part) · *split rate* (successor in another chain of the same part) · chain-count error.
Swap and split rates separate voice exchanges from fragmentation, which link F1 conflates.

## 4. Multiple legitimate interpretations

For annotated passages, store a reference as:

1. a list of complete acceptable partitions (each coherent), and
2. per-link labels: *required*, *forbidden*, *free*.

Score a prediction against the best-matching complete partition (never a union of locally permitted links, which can
form an impossible hybrid — the repository's evaluation.md makes the same point) and separately report required-link
recall and forbidden-link rate. Always report the number of acceptable partitions, because best-of scores rise with it.
For functional parts, use layer-level labels in the Couturier et al. syntax (M/H/S with density) and score part
assignment per layer with the same best-of-readings rule.

## 5. Severity curves, not single points

Report each perturbation at ≥ 4 severities plus clean, per repertoire, with the knee (largest drop between adjacent
levels) marked. A system "degrades gracefully" if no adjacent step loses more than 10 points of link F1 and the curve
is monotone; "abrupt failure" if a single step loses ≥ 25 points. These thresholds are proposals for this project.

## 6. Empirical vs exploratory perturbations

| Perturbation | Empirical support for its *form* | Severity calibration available |
| --- | --- | --- |
| Onset jitter, duration error, release bleed | measured for Basic Pitch on synthetic audio (Exp. C) | Basic Pitch only; Melodyne unknown |
| Octave and harmonic ghost notes | measured for Basic Pitch (Exp. C: ghosts 7–26% per reference note) | Basic Pitch only |
| Split notes | measured for Basic Pitch (fragments 7–8%) | Basic Pitch only |
| Missing notes | measured for Basic Pitch (≈1–2% on synthetic audio); Melodyne onset F 79 on bass (FiloBass) | weak |
| Repeated-note merges | observed rarely for Basic Pitch (0.1–0.4%) | exploratory |
| Combined levels | composed from the above | exploratory |

All severities above level 1 should be read as **exploratory stress tests** until a Melodyne-produced calibration set exists.
