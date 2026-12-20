# 06 · Independent transcription engines

**Bottom line.** A genuinely different engine is the strongest source of the missing notes, far stronger than
any local search. Transkun found 94% of the Basic Pitch misses that no V1 generator had proposed, and its own
errors barely overlap Basic Pitch's (Jaccard 0.04). Simply believing Transkun about a disputed note was right
98.8% of the time; the acoustic verifier adjudicated disputes no better than voting (AUC 0.71 vs 0.71), while
"is it in Transkun's output" scored 0.99. Even a classical, untrained method (unconstrained NMF with generic
piano templates and two tuned thresholds) matched Basic Pitch on these piano recordings (F1 0.70 vs 0.68) and
covered 37% of its uncovered misses. For piano, **replacing the first pass beats refining it**. Pre-registered H6
is supported, but the support is replacement rather than refinement.

Code: [`experiments/v2_engines.py`](experiments/v2_engines.py). Results:
[`results/engines/engines_results.json`](results/engines/engines_results.json).

## 1. Engines

| Engine | Kind | Licence | Status |
|---|---|---|---|
| Basic Pitch (whole recording, then cropped) | small CNN, any instrument | Apache-2.0 | used; the imported MIDI throughout |
| Basic Pitch on the 15 s crop | same | | used |
| Basic Pitch, sensitive thresholds | same, correlated by construction | | used |
| Basic Pitch onset posteriorgram peaks ≥ 0.2 | intermediate output absent from its MIDI | | used |
| Transkun 2.0 | piano-specific neural semi-CRF | MIT | used |
| Classical NMF | unconstrained KL-NMF, generic inharmonic piano templates, activation onset picking; 2 thresholds tuned on pieces 0–7 | own code | used |
| Kong et al. high-resolution piano, Onsets and Frames, MT3 / YourMT3 | neural | various | **not accessible**: weights on hosts blocked from this environment (Zenodo, Hugging Face) or installable only outside the package registry, which needs the project owner's approval |
| Melodyne | commercial | – | not available; procedure in [16](16-reproduce.md) |

## 2. Accuracy (32 passages, onset F1, piece-bootstrap 95% interval)

| Engine | F1 | 95% CI | F1, new pieces 8–15 | Precision | Recall |
|---|---|---|---|---|---|
| Transkun | **0.982** | 0.979–0.986 | 0.980 | 0.98 | 0.98 |
| Classical NMF | 0.702 | 0.67–0.74 | 0.683 | 0.75 | 0.66 |
| Basic Pitch (whole recording) | 0.681 | 0.63–0.73 | 0.668 | 0.80 | 0.59 |
| Basic Pitch (crop) | 0.664 | 0.62–0.72 | 0.654 | 0.78 | 0.58 |
| Basic Pitch, sensitive | 0.521 | 0.47–0.57 | 0.515 | 0.49 | 0.56 |
| Basic Pitch posteriorgram peaks | 0.146 | – | – | 0.08 | 0.79 |

## 3. Coverage of Basic Pitch's missing notes

2,532 Basic Pitch misses, 1,548 of them never proposed by V1's generators:

| Source of hypotheses | All misses covered | Previously uncovered misses covered | False notes it would add beyond Basic Pitch |
|---|---|---|---|
| V1 generators (sensitive Basic Pitch + residual peaks) | 0.39 | 0 (by definition) | – |
| Basic Pitch sensitive | 0.26 | 0.08 | 3,019 |
| Basic Pitch posteriorgram ≥ 0.2 | 0.79 | 0.76 | 53,768 |
| Classical NMF | 0.48 | **0.37** | 1,157 |
| Transkun | **0.96** | **0.94** | **89** |
| All of these | 0.98 | 0.97 | – |

The posteriorgram does contain most of the missing notes, but buried among 54,000 false peaks: it is coverage
without information. Transkun gives coverage *with* information.

## 4. Are the errors independent?

Jaccard overlap of the sets of missed notes: Basic Pitch whole vs crop 0.84, vs sensitive 0.55, vs classical NMF
0.40, vs Transkun **0.04**; Transkun vs NMF 0.05. Basic Pitch variants are one engine; agreement among them
is not independent evidence, and the V1 ensemble (BP configurations + residual) was correlated by
construction. Transkun's errors are essentially independent of Basic Pitch's.

## 5. Disagreement as a flag

Half-second cells where Transkun or NMF disagree with Basic Pitch contained a Basic Pitch error 97% of the time
and covered 99% of the cells with errors, but 88% of all cells contain an error, so the flag adds almost nothing
over "look everywhere". With an input this weak, disagreement localises nothing.

## 6. Adjudicating disputed notes

3,363 notes present in Transkun or NMF but not in Basic Pitch (2,314 genuinely missing):

| Rule | Accepted | Correct | Precision |
|---|---|---|---|
| vote ≥ 2 of {Transkun, NMF, BP sensitive, BP posteriorgram} | 2,811 | 2,089 | 0.74 |
| vote ≥ 3 | 1,421 | 1,222 | 0.86 |
| acoustic verifier ≥ 0.5 (V2 full model, named-pitch request at the disputed note) | 1,064 | 940 | 0.88 |
| acoustic verifier ≥ 0.8 | 383 | 374 | 0.98 |
| **accept every Transkun note** | 2,337 | 2,309 | **0.99** |

Ranking AUC: votes 0.71, verifier 0.71, "in Transkun" 0.99. The verifier does not know more than the engines'
votes, and much less than the better engine.

## 7. Estimating the reliability of an imported MIDI without knowing its engine

A passage-level regression on three engine-blind statistics (unexplained spectral energy after the MIDI-informed
fit, KL per unit energy, share of notes without onset support), trained on one fold of pieces, predicted the
F1 of five inputs (Basic Pitch, Basic Pitch sensitive, Transkun, classical NMF, corruptions) on the other with
Spearman 0.73 and mean absolute error 0.09. Average predictions were right in order (Transkun 0.94 predicted vs
0.98 true; Basic Pitch 0.71 vs 0.70; sensitive 0.63 vs 0.53). Within one engine the predictions were weak
(Spearman 0.12–0.52), and the ranges overlapped (lowest Transkun prediction 0.68, highest Basic Pitch 1.0).
Good enough to say "this import looks weak, consider a stronger engine"; not good enough per passage.

## 8. Refinement vs replacement

| Pipeline | F1 (32 passages, or as noted) |
|---|---|
| Basic Pitch | 0.68 |
| Basic Pitch + V1 refinement | 0.74 (V1 pieces), 0.70 (new pieces) |
| Basic Pitch + V2 named-pitch requests | recovers 34% of uncovered misses that a musician names ([03](03-targeted-hypothesis-generation.md)) |
| Transkun alone | **0.98** |
| Transkun + any refinement | 0.98 (unchanged; [03](03-targeted-hypothesis-generation.md), V1) |

For piano recordings, any product effort spent on acoustic refinement of a weak engine's output is dominated by
running a strong piano engine. The refinement question only matters where no strong engine exists (other
instruments, see [12](12-benchmark-results.md)) or where the user's MIDI comes from a tool they will not leave.
