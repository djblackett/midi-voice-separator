# 05 · Stronger acoustic hypothesis evaluation

**Bottom line.** None of the stronger evidence models improved discrimination. On identical candidate sets
the V1-style verifier scored AUC 0.800 and the full V2 verifier (attack-constrained fits, three onset
resolutions, three durations, alternative templates, re-strike flag) 0.801. Each addition alone moved AUC by
less than 0.01. The one ingredient that mattered was Basic Pitch's own posteriors: without them AUC fell to
0.73. The hardest confusion, a genuine re-strike versus a note that is still sounding, stayed at chance
(AUC 0.52–0.54). Phase- and beating-based evidence was not implemented (section 4).

Code: refit and evidence functions in [`experiments/v2lib.py`](experiments/v2lib.py); comparison in
[`experiments/v2_targeted.py`](experiments/v2_targeted.py). Results:
[`results/targeted/targeted_results.json`](results/targeted/targeted_results.json) (`verifiers_*`),
[`results/targeted/verifier_top1_uncovered.json`](results/targeted/verifier_top1_uncovered.json).

## 1. Evidence models compared

All variants are logistic models trained on the other fold of pieces and evaluated on the same candidate sets:
the 30 cells per request that the screening model forwarded (Basic Pitch: 3,670 requests, 87,222 candidate cells).

| Verifier | Adds | AUC, Basic Pitch input | AUC, corruptions | AUC, Transkun input |
|---|---|---|---|---|
| V1-like | one free refit (0.4 s), one onset resolution, Basic Pitch posteriors | 0.800 | 0.853 | 0.43 |
| + attack-constrained fit | hypothesis forced to attack-then-decay; ratio of constrained to free gain | 0.799 | 0.853 | 0.46 |
| + multi-resolution onsets | onset evidence at 512 and 2048 points as well as 1024 | 0.797 | 0.852 | 0.42 |
| + durations | refits at 0.15, 0.4 and 1.0 s | 0.806 | 0.854 | 0.46 |
| + generic templates | gain under generic piano templates as well as recording-adapted ones | 0.802 | 0.853 | 0.44 |
| full | all of the above + re-strike flag | 0.801 | 0.850 | 0.44 |
| full without Basic Pitch posteriors | acoustic evidence only | **0.726** | 0.744 | 0.48 |
| screen only | no refits at all | 0.782 | 0.842 | 0.34 |

The refits add only about 0.02 AUC over the cheap screening features. On Transkun's input the verifier is below
chance: the notes Transkun misses look, to these features, less like notes than the false candidates around
them.

## 2. The confusable cases

AUC within each kind of candidate (Basic Pitch input; a candidate can be in several groups):

| Candidate type | n | positives | V1-like | + attack | full |
|---|---|---|---|---|---|
| same pitch already sounding (re-strike vs sustain) | 24,668 | 1,896 | 0.54 | 0.54 | **0.52** |
| at a harmonic interval above a sounding note | 21,899 | 1,758 | 0.74 | 0.74 | 0.73 |
| at a harmonic interval below a sounding note | 15,979 | 1,212 | 0.74 | 0.74 | 0.74 |
| near another note's onset (within 60 ms) | 61,374 | 4,978 | 0.79 | 0.79 | 0.79 |
| no onset within 150 ms (decay, reverberation, resonance) | 2,994 | 307 | 0.77 | 0.77 | 0.79 |
| a semitone from a sounding note | 12,174 | 1,557 | 0.89 | 0.89 | 0.88 |
| none of these | 8,258 | 1,223 | 0.92 | 0.92 | 0.91 |

With controlled corruptions on the same audio the re-strike case reached 0.66 and the harmonic cases 0.80–0.83,
so part of the difficulty on real Basic Pitch errors is that its misses are the hard instances.

- **Genuinely missing note vs inadequately modelled existing note:** the "near another onset" and "semitone"
  rows; reasonably separated (0.79–0.89).
- **Independently played upper note vs harmonic of a lower note:** 0.73–0.74; no better than V1. V1's synthetic
  octave trials (V1 doc 05) already showed simultaneous octaves at AUC 0.72.
- **Repeated note vs sustained note:** at chance. The attack constraint was designed for this case and did not
  help, because on a sustained piano note the activation of a re-strike and of the continuing decay are both
  explained by the same template; the onset flux at a shared pitch is weak under the pedal.
- **Reverberation or sympathetic resonance:** 0.77–0.79; no explicit resonance model was built.

## 3. Ranking of uncovered notes

Top-1 within requests built around uncovered targets ("the top hypothesis is some genuinely missing note"):
the V1-like verifier 0.49 for `range9`, full 0.47, screen only 0.52. More durations helped the broad `inner`
and `measure` requests (0.59 → 0.71 and 0.56 → 0.69), which shows longer refits help find *some* missing note
in a bar; they did not help the targeted uncovered note (see [03](03-targeted-hypothesis-generation.md)).

## 4. Not done, and why

| Proposed model | Status | Reason |
|---|---|---|
| Multiple templates per pitch and dynamic level | not done | V1's adapted single template per pitch already matched generic-vs-adapted differences of ≤0.01 AUC; no evidence that splitting it would help a 0.52 problem |
| Explicit pedal-resonance model | not done | would need per-recording sympathetic-string modelling; no resonance-specific failure dominated (0.77–0.79) |
| Phase / beating evidence for unisons and octaves | not done | needs sub-bin frequency estimation over > 0.5 s, longer than most inner-voice notes in these passages; V1's octave trial found the 200 ms delayed case already at 0.85 |
| Neural verifier | not done | the brief asked to avoid training unless existing approaches fail on the targeted problem; they do fail, but on the evidence ceiling rather than model capacity, since BP posteriors are already the strongest feature |

## 5. Verdict

The evidence ceiling is in the signal and in the first-pass engine's own posteriors, not in the sophistication
of the local NMF model. Improving reconstruction detail did not improve transcription decisions, which is the
outcome the brief warned against mistaking for progress.
