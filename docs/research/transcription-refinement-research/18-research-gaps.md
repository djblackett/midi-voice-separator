# 18 · Research gaps and unresolved questions

**Bottom line.** Three unknowns matter more than any algorithmic question: how many errors Melodyne
leaves on the material the project owner's users care about, whether musicians accept audio-checked suggestions faster
than they fix by ear, and whether targeted, user-hinted fits can reach the misses that no detector
proposes. The literature has no answer to any of them.

## 1. Questions this repository could not answer

| # | Question | Why it matters | Why unanswered here | How to answer |
|---|---|---|---|---|
| G1 | What is Melodyne polyphonic's error mix on piano, guitar and small ensembles? | Melodyne is the users' first pass; Basic Pitch errors do not transfer | no Melodyne in this environment (also absent in V2–V4) | M0: export Melodyne MIDI for MAESTRO test excerpts and own recordings |
| G2 | Do musicians correct faster with suggestions? | the product's only value claim | no participants (no contact allowed) | B9 user study |
| G3 | Can a user-hinted targeted fit find notes no detector proposed? | coverage caps every method (43–69%; 6.5% on Transkun) | not implemented | PoC 1 in [19](19-proof-of-concept-experiments.md) |
| G4 | How large is the error budget of strong engines on *out-of-domain* pianos (uprights, home recordings, phones in rooms)? | R1 depends on it | only synthetic degradations of MAESTRO were tested (F1 0.972–0.982) | record 10 real home-piano pieces with hand-checked truth |
| G5 | Does the approach work for guitar? | the most likely market beyond piano | GuitarSet host blocked here | rerun B1–B2 on GuitarSet hexaphonic stems |
| G6 | Does symbolic context hallucinate on *real* recordings, where unplayed notes get spurious acoustic support? | the acoustic veto was unrealistically clean on synthetic audio | needs real recordings of deliberate variations | record or find performances of repeated passages played with variations |
| G7 | How should evidence models adapt to the input engine's error rate? | models trained on weak-engine errors misfire on strong-engine output (transfer test) | needs several engines' outputs on the same audio | estimate per-recording prior from engine agreement; test on B2 sources |
| G8 | Is an attack-constrained activation model (Cheng et al.) a better verifier than free activations? | onset evidence was the strongest removal feature | not implemented | replace free H in local refits by attack+decay parametric activations |
| G9 | Can complex (phase-aware) residuals or beating analysis separate octave unisons? | the octave is the fundamental ambiguity | research problem | literature on phase-aware NMF/complex NMF; small synthetic tests |
| G10 | What is the right abstention policy for "can't tell"? | trust | needs user study | B9 variants |

## 2. Gaps in the literature (as far as this review found)

- **Refinement of an imperfect *transcription*** (as opposed to detecting deviations from a *correct
  score*) is not studied as such. The tutoring literature (Benetos 2012; Wang, Ewert & Dixon 2017) is the
  nearest, with the trust direction reversed.
- **Calibrated note-level confidence** for transcription, and abstention, are nearly absent.
- **Effort-based evaluation** of interactive transcription exists only for onsets (Valero-Mas & Iñesta
  2017) and monophonic melody (Tony).
- **Interaction between symbolic priors and acoustic evidence** has been studied as accuracy blending
  (music language models), not as a risk of inventing notes that were not played.
- **Engine-agnostic refinement** (taking MIDI from any transcriber) has no published evaluation; error
  mixes differ so much between engines (Basic Pitch vs Transkun here) that this is a real gap.

## 3. Negative results to keep in mind

- Local retranscription with the same engine gave no gain; raising its sensitivity hurt (F1 0.69 → 0.53).
- Ensembling raised recall but lowered F1.
- Exact counts of missing notes, used as constraints, added hundreds of false notes.
- Recalibrating from a recording's first corrections made precision worse.
- Symbolic context added nothing on real Basic Pitch errors and was at chance at telling played-missing
  from unplayed notes.
- Rendering MIDI and subtracting it from real audio removed essentially nothing; even a sample-identical
  render failed with 8 ms of onset jitter.
- Models trained on one engine's errors produced many wrong suggestions on a stronger engine's output.
- More NMF iterations or exhaustive joint search did not improve decisions materially
  ([07](07-localized-computation.md)).
