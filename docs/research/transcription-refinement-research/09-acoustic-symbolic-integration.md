# 09 · Acoustic–symbolic integration proposal

**Bottom line.** Use musical structure to decide **where to look and what to propose**, never as evidence
that a note exists. In these experiments symbolic context added almost nothing to accuracy on real
transcription errors (Basic Pitch input: F1 0.737 → 0.738), and a purely symbolic model could not tell a
note that was played but missed from a note that was expected but never played (AUC **0.48**, i.e.
chance). Ranked by musical plausibility alone, planted unplayed notes reached a window's top three
*more often* than truly missing ones (27 vs 20 of 112 windows). Kept behind an acoustic gate, the same
context did no harm: no unplayed note was ever accepted.

Results: [`results/hallucination/`](results/hallucination/), symbolic rows of
[`results/refine/refine_results.md`](results/refine/refine_results.md). Code:
[`experiments/hallucination.py`](experiments/hallucination.py),
[`experiments/hallucination_eval.py`](experiments/hallucination_eval.py).

## 1. What was measured

**Symbolic features** (deliberately simple; the earlier programme's richer machinery lives in V3/V4 and
the symbolic engine research): pitch class present among notes within ±1 s; distance to the nearest
preceding note (voice continuity); number of same-pitch notes within ±2 s (repetition); octave
duplication of a sounding note; membership of the excerpt's seven most-used pitch classes (key fit).

**Experiment R, condition 6.** Adding these features to the acoustic+posterior model:

| Input | F1 without | F1 with | Note |
|---|---|---|---|
| Basic Pitch, real audio | 0.737 | 0.738 | addition AUC 0.809 → 0.803 (slightly worse) |
| Corruptions, real audio | 0.872 | 0.879 | removal AUC 0.949 → 0.965 |
| Corruptions, rendered audio | 0.898 | 0.901 | |
| Symbolic features alone | – | 0.703 (BP), 0.840 (corrupt) | |

The gain on corruptions is partly **an artefact of the corruption model**: false notes were planted at
octaves above real notes, and "octave duplication of a sounding note" is a symbolic feature that detects
exactly that mechanism. On real Basic Pitch errors, where the mechanism is messier, the gain vanishes.
This is the evaluation trap the brief warns about: a benchmark built from musical expectations rewards a
system for reproducing them.

**Experiment S (hallucination).** In each of 16 rendered excerpts, notes that were *musically expected*
(same pitch repeated nearby, pitch class present in the surrounding harmony) were split into:
- *omitted*: removed from the audio and from the transcription (the performer really did not play
  them; the transcription is right), but proposed as candidates by a symbolic generator;
- *missing*: present in the audio, removed from the transcription (true errors).

| Policy | Unplayed notes accepted | Missing notes recovered | Other false acceptances |
|---|---|---|---|
| Acoustic + posterior model (p ≥ 0.5) | 0/96 | 45/96 | 20/2,828 |
| Symbolic as independent evidence (logit sum) | 0/96 | 48/96 | **77**/2,828 |
| Context learned inside the model | 0/96 | 50/96 | 27/2,828 |
| Symbolic prior only for ranking, acoustic gate | 0/96 | 45/96 | 20/2,828 |
| Symbolic alone, top 30% | **52/96** | 53/96 | 801/2,828 |

| Discriminating missing from unplayed | AUC |
|---|---|
| Acoustic + posterior | 0.976 |
| Pure symbolic | **0.477** |
| Combined | 0.988 |

*Caveat:* the audio here is synthetic and clean, so an unplayed note leaves *no* trace and the acoustic
veto is unrealistically sharp. On real recordings, sympathetic resonance, pedal and room sound give
unplayed pitches some spurious support, and the risk of an "expected" note sneaking past the acoustic
gate is higher than measured here. Repeating Experiment S on real recordings of deliberate variations
(for example MAESTRO repeats played differently) is listed in [19](19-proof-of-concept-experiments.md).

## 2. Design rule: two separate scores, never one

Every proposal carries:

- **Acoustic support** `A ∈ [0,1]`: the calibrated output of a model that sees only audio-derived evidence
  (local ΔKL, unshared-partial onsets, the transcriber's posteriors). It answers "is there evidence of an
  independently played note here?"
- **Musical plausibility** `M ∈ [0,1]`: from the symbolic engine (voice continuity, pattern repetition,
  harmonic fit). It answers "would this note make musical sense?"

Rules:

1. **M never raises A.** A proposal is offered for acceptance only when A passes the threshold the user
   chose. M may *order* proposals that pass, and may *trigger* a search ("this bar breaks a repeated
   pattern: look for a missing note here").
2. **High M with low A is shown as a question, not a suggestion:** "A note at E4 would complete the
   pattern, but the recording shows no attack there." This is often a performer's variation, which a
   transcription should keep.
3. **High A with low M is never suppressed.** Chromaticism, unusual voicings and deliberate doublings live
   there. V4 found notated unison doublings (194 in one Beach song) look like duplicates to both symbolic
   and acoustic checks; that is a reason to ask, not to delete.
4. **Both scores are stored with provenance** so a musician can see which evidence drove a suggestion.

## 3. Bidirectional loop without self-reinforcement

```
 imperfect MIDI ──► symbolic analysis (voices, harmony, patterns) ──► attention map: where are anomalies?
        ▲                                                                   │
        │                                                                   ▼
 accepted edits ◄── user decision ◄── proposals (A, M, evidence) ◄── local acoustic search in those spans
```

To stop the loop converging on a plausible but unsupported transcription:

- **Freeze the acoustic model's inputs.** Templates and thresholds are re-learned only from notes the
  user *accepted* or that have high A, never from notes accepted because of M.
- **No automatic second pass.** Symbolic re-analysis after an edit may generate new *questions*, but
  only the user's acceptance changes the transcription.
- **Audit by ablation.** The workbench can show, at any time, the transcription it would produce with M
  ignored; if the two differ, the differences are listed.
- **Count M-driven acceptances.** If a user accepts many proposals whose acoustic support is near
  threshold, show it; that is the hallucination signature.

## 4. Where symbolic structure genuinely helps (and is worth building)

| Use | Value | Evidence |
|---|---|---|
| Finding spans to inspect (gaps in a continuous voice, broken repeats, bass discontinuities) | Medium | V4: pattern differences locate errors but are errors only 25–39% of the time |
| Ordering proposals that already passed the acoustic gate | Low–medium | top-3 ordering here; no accuracy change |
| Proposing *candidates* the acoustic generators missed | Unclear, risky | it is the only route to notes no detector proposes, but every such candidate needs acoustic evidence, which is exactly what is missing |
| Choosing between two acoustically equal explanations (e.g. C4 vs C3's 2nd partial) | Potentially high, but untested here | the one case where A is undecidable by construction ([05](05-harmonic-ambiguity.md)); must be shown as a musical guess |
| Deciding notes on its own | Harmful | AUC 0.48 against unplayed notes |

## 5. Integration with the existing Rust engine

The symbolic engine (voice separation, pattern correspondences, repair hypotheses from V3/V4) already
produces *where-to-look* signals and repair hypotheses by note id. The acoustic subsystem should consume
those as **search requests** (span, pitch range, hypothesis type) and return **evidence records** (A,
features, provenance). Neither side edits the other's notes. See [14](14-system-architecture.md) for the
shared representation.
