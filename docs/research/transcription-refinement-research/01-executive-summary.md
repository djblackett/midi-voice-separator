# 01 · Executive summary

**Question.** Can computationally intensive, localized acoustic analysis, informed by an imperfect MIDI
transcription, musical structure and human constraints, recover what automatic transcription misses or
misreads, well enough to justify an interactive refinement workbench?

**Short answer.** Partly, and less than the idea suggests. Local *verification* of each hypothesis against
the audio works: it is the only approach tested that improved both precision and recall of a weak
transcription. Local *intensity* (more iterations, exhaustive joint search, re-running or ensembling
engines) bought little or nothing. The method's reach is capped by which notes anyone proposes, not by
how hard each is checked. And the job is shrinking: a free piano model already transcribed these
recordings at F1 0.985, and the refinement pipeline found nothing useful to add to its output. The
version worth building is an **inspection view plus a small, high-precision, engine-aware suggestion
queue inside the existing MIDI app**, not a standalone product.

## What was done

- **Literature** ([02](02-literature-review.md), [03](03-annotated-bibliography.md)): 47 papers and
  datasets (8 read here, 39 checked for existence and venue) plus vendor documentation. The closest prior art is score-informed detection of missing and extra
  notes for piano tutoring (Benetos et al. 2012; Wang, Ewert & Dixon 2017), which solves the same
  mathematics with the trust direction reversed, on easy material.
- **Competitors** ([10](10-competitive-landscape.md)): Melodyne, RipX, SpectraLayers, AnthemScore,
  Transcribe!, Sonic Visualiser/Silvet/Tony, Basic Pitch, Transkun, MuScriptor/NeuralNote v2, Klangio,
  checked against their own documentation.
- **Experiments** (all run, reproducible; [REPRODUCE](REPRODUCE.md)) on 16 real MAESTRO piano excerpts
  (2,930 notes), Salamander-rendered versions of them, and isolated sampled-piano trials:
  harmonic identifiability, local refinement under eight conditions with four kinds of imperfect input,
  residual analysis, compute budget and joint search, symbolic hallucination, simulated human constraints
  and effort, domain shift and cross-engine transfer.

## Principal findings

| # | Finding | Evidence |
|---|---|---|
| 1 | **MIDI-informed local verification helps a weak transcription; nothing else tested did.** Basic Pitch F1 0.692 → 0.737 in musician-selected windows (221 of 1,059 misses recovered, 169 of 439 false notes removed), at a cost of 110 correct notes lost and 58 new false ones. A strict threshold gave 0.726 with 147 fixes for 15 errors. | [06](06-missing-notes-and-residuals.md) |
| 2 | **Re-running, sensitising or ensembling a transcriber locally does not help.** Same engine on the window: 0.691. Higher sensitivity: 0.528. Ensemble vote: 0.664. | [06](06-missing-notes-and-residuals.md) |
| 3 | **Candidate coverage, not verification, is the ceiling.** Only 43% of Basic Pitch's misses (69% of synthetic ones, 6.5% of Transkun's) were ever proposed; perfect decisions on all candidates would reach only F1 0.874. | [06](06-missing-notes-and-residuals.md) |
| 4 | **Strong engines leave almost nothing.** Transkun (MIT): F1 0.985 clean, 0.972 with added reverb, 0.982 phone-like. Refinement proposed nothing useful; models trained on weaker engines' errors made 16–576 wrong suggestions on its output. | [06](06-missing-notes-and-residuals.md), [08](08-human-in-the-loop.md) |
| 5 | **A quiet octave played with its fundamental is fundamentally ambiguous.** AUC ≤ 0.72 at −18 dB, because dynamics alone move even-partial energy as much; a separate attack makes it decidable (0.85). Twelfths and double octaves are decidable with templates from the same instrument (≥ 0.94); generic templates are nearly useless. | [05](05-harmonic-ambiguity.md) |
| 6 | **Residuals are pointers, not audio.** The missing pitch topped the residual 58% of the time on real audio (38% without a model), but the best residual audio was −6.6 dB SI-SDR against the true note. Rendering MIDI with a virtual piano and subtracting it is meaningless on real recordings. | [06](06-missing-notes-and-residuals.md) |
| 7 | **Symbolic context is a search aid and a bias risk, not evidence.** No accuracy gain on real errors (0.737 → 0.738); chance-level (AUC 0.48) at telling a missed note from an expected one never played; as independent evidence it nearly quadrupled false acceptances. | [09](09-acoustic-symbolic-integration.md) |
| 8 | **The best human input is "about here, around this pitch".** The top candidate was right 35–61% of the time with an onset and a pitch range, 8–16% without. Counts of missing notes hurt. Learning from a recording's first corrections hurt. A review queue was 87–96% precise at the top and saved an estimated 5–30% of actions on weak transcriptions. | [08](08-human-in-the-loop.md) |
| 9 | **More computation per hypothesis does not buy better decisions.** 5, 30 and 120 local NMF iterations gave the same AUC (additions 0.727–0.729, removals 0.873–0.874) at 6, 24 and 89 ms per hypothesis. Joint subset search over the top 8 candidates was *worse* than independent decisions on held-out pieces (F1 0.63 vs 0.69), and exhaustive search (256 fits, ~14 s) found exactly the greedy answer (~28 fits, ~1.5 s). The useful budget is tens of milliseconds per hypothesis. | [07](07-localized-computation.md) |
| 10 | **Most single features already exist in products.** Melodyne: graded candidate notes, activation, pitch limits, overtone display. AnthemScore: re-threshold within a selection, learn from edits. RipX/SpectraLayers: harmonic editing. Gaps: any engine's MIDI as a prior, separate acoustic vs musical evidence, abstention. | [10](10-competitive-landscape.md) |

## Smallest credible product

An **inspection view inside the Rust MIDI app**: spectrogram under the piano roll, the selected note's
partials marked shared/unshared with other sounding notes, slow-down at pitch, A/B against the MIDI.
Then, only if a Melodyne reality check shows enough errors, a **review queue limited to two decisions**
(remove an unattacked harmonic ghost; add a note with its own attack), gated by an estimate of the input
engine's error rate, allowed to be empty, and saying "can't tell" for simultaneous octaves. Roughly 5–8
focused weeks to the inspection view and 15–22 to the gated queue with hinted search
([15](15-implementation-roadmap.md)).

## Before building

1. Measure **Melodyne's** error budget on real piano and on the target users' material (no Melodyne output
   was available anywhere in this programme).
2. Test **user-hinted targeted fits** for notes no detector proposes.
3. Make suggestions **engine-aware** so the queue stays quiet on strong transcriptions.

## Limits of this study

One instrument (piano), 16 excerpts of MAESTRO's competition pianos (in-domain for Transkun), synthetic
degradations only, simulated users, a simple symbolic feature set, and no Melodyne. Percentages are from
small samples; the harmonic trials have 12 positives and 12 negatives per cell. Nothing was contacted,
purchased or published.

Answers to the brief's twelve final questions: [20](20-final-recommendation.md).
