# 20 · Final synthesis and recommendation

**Recommendation.** Do not build a standalone transcription-refinement product. Build a small, honest
**"attach the recording" layer for the existing Rust MIDI app**: an inspection view (spectrogram under
the piano roll, synced slow-down playback, harmonic lines, A/B against the MIDI) followed, only if a
Melodyne reality check shows enough errors, by a high-precision review queue of audio-checked
suggestions that is allowed to be empty and says "can't tell" when the audio cannot decide. Before
writing product code, spend two weeks measuring Melodyne's actual error budget (PoC 1) and testing
user-hinted targeted fits (PoC 2). If Melodyne on the target material is as good as the free piano model
tested here, drop the piano refinement idea and keep only the inspection view.

## Direct answers

**1. Does localized intensive analysis offer a meaningful advantage over ordinary retranscription?**
Localized *verification* does; localized *intensity* does not. Re-running the same engine on a selected
window changed nothing (Basic Pitch F1 0.692 → 0.691) and raising its sensitivity made it worse (0.528).
A MIDI-informed local check of each hypothesis improved F1 to 0.737 with the transcriber's posteriors as
one feature, or to 0.726 with almost no damage at a strict threshold. The gain comes from combining
evidence (local fit, independent attacks, the transcriber's own posteriors), not from spending more
computation: 5, 30 and 120 local iterations gave the same AUC, and joint subset search scored F1 0.63 against 0.69 for independent decisions, with exhaustive search no better than greedy ([07](07-localized-computation.md)).

**2. Does an imperfect MIDI transcription provide enough useful information to improve acoustic
inference?** Yes, as a scaffold. Learning recording-specific templates under the imperfect MIDI beat
generic templates everywhere, dramatically at harmonic intervals in controlled trials (twelfth at −18 dB:
AUC 0.61 → 0.96) and modestly in real passages (F1 0.708 → 0.715 acoustic-only). It is also what makes
"is this note explained by another one?" computable at all. But an imperfect MIDI is not a correct score:
the tutoring literature's strong missing/extra-note results (F 0.85–0.93) were on beginner pieces with a
correct reference and ±200 ms tolerance.

**3. Which transcription errors are most amenable?** In order: (a) **false notes at octave/twelfth
positions above a sounding note with no attack of their own** (removal AUC 0.85–0.95); (b) **missing
notes with their own attack at non-harmonic intervals** (addition AUC ~0.83–0.91); (c) false notes in
general. Least amenable: notes added at harmonic positions (AUC 0.71 on Basic Pitch input), very quiet
notes (Transkun's misses, which no generator proposed), retiming, durations and splits (V4: never
trustworthy).

**4. Can harmonic ambiguity be reduced sufficiently to benefit musicians?** For twelfths, double octaves
and anything non-harmonic, yes, with templates from the same instrument. For an octave played together
with its fundamental, no: at −18 dB the best detector reached AUC 0.72 and playing strength alone changes
even-partial energy by about as much as the octave adds. An independent attack ≥ ~100 ms apart makes it
decidable again (AUC 0.85). The benefit to musicians is a clear three-way answer: "independent note",
"explained by the note below", or "can't tell; listen to the attack".

**5. Can residual analysis produce useful evidence without introducing excessive artefacts?** As
*evidence*, yes: the missing pitch was the top residual pitch at its onset 58% of the time on real audio
(38% without a model). As *audio*, no: the best masked residual was −6.6 dB SI-SDR against the true
missing note, i.e. mostly modelling error. Rendering the MIDI with a virtual piano and subtracting it is
meaningless on real recordings, and fails even with a sample-identical render once onsets move by 8 ms.

**6. Does symbolic musical context improve correction accuracy, or does it primarily introduce bias?**
On real errors it added nothing (F1 0.737 → 0.738). Its apparent gains on synthetic corruptions came
from detecting the corruption mechanism itself. A purely symbolic model was at chance (AUC 0.48) at
telling a missed note from an expected note that was never played, and ranked unplayed notes into a
window's top three more often than real ones. Used as independent evidence it nearly quadrupled false
acceptances. Use it to decide *where to look*, never *what is there*.

**7. Which human constraints provide the greatest information gain?** An approximate onset plus a
pitch range: the top remaining candidate was right 35–61% of the time vs 8–16% unhinted, and about 82% of
the time when the note had been proposed at all. A pitch range alone: 18–35%; an onset alone: 26–47%.
Counts of missing notes *reduce* accuracy when the true note is not a candidate. Confirming a few clean
notes is the cheapest way to improve the acoustic model (by the literature and the template trials).

**8. What can an independent developer realistically implement with existing research and open-source
components?** Everything in the recommended product: STFTs, masked KL-NMF with template adaptation,
residual salience, onset flux, local refits, a logistic evidence model, a review queue, slow-down
(Signalsmith Stretch, MIT), and the inspection UI (egui/wgpu), all permissively licensed, in Rust. The
Python prototype's core (`trlib.py` and `refine.py`) is about 800 lines; with all experiment and analysis
scripts, about 2,400. Effort to a credible product: roughly 15–22 focused weeks
([15](15-implementation-roadmap.md)), with a useful inspection tool after 5–8.

**9. What would require original research or expensive model training?** Calibrated note-level
uncertainty that holds per recording; engine-aware priors (models trained on one engine's errors
misfire on another's); separating simultaneous octaves (phase/beating analysis); joint acoustic–symbolic
inference that does not hallucinate; anything for dense ensembles or full mixes. Training a better
transcriber is not needed: free ones already exist, and their weights carry licensing questions.

**10. What is the smallest technically credible and commercially useful product?** An **inspection
view inside the MIDI app**: load the recording beside the imported MIDI, see the spectrogram under the
roll with the selected note's partials marked as shared or unshared, play any span slower at pitch,
A/B the MIDI against the audio. No inference is needed, it helps with every engine's output, and it is
the foundation for everything else. The next credible increment is a review queue limited to two
decisions (remove an unattacked harmonic ghost; add a note with its own attack), shown only when the
input's error rate warrants it.

**11. What experiments should be performed before committing to development?** In order
([19](19-proof-of-concept-experiments.md)): (1) Melodyne's error budget on real piano and on the target
users' material; (2) user-hinted targeted fits for notes no detector proposed; (3) per-recording
estimation of the input engine's error rate to gate suggestions; then an attack-constrained verifier,
guitar (GuitarSet), a real-recording hallucination test, out-of-domain pianos, and a timed inspection
pilot with 3–5 musicians.

**12. Is the proposed system sufficiently differentiated from existing tools to justify pursuing it?**
Not as a standalone product. Melodyne already shows graded candidate notes with activation and pitch
limits; AnthemScore already adjusts detection within a selection and learns thresholds from edits;
SpectraLayers and RipX already isolate harmonic series; and a free piano model leaves little to fix. The
documented gaps (taking *any* engine's MIDI as a prior, separate acoustic and musical evidence,
abstention) are real but modest, and users have not asked for them. As a feature that makes the MIDI
app's suggestions trustworthy, it is worth pursuing in the narrow form above.

## Which version is worth building

| Version | Verdict |
|---|---|
| Fully automatic local re-transcription | No: equal to or worse than the engine |
| Standalone correction workbench | No: incumbents overlap, engines erase the job |
| Inspection view inside the MIDI app | **Yes**, first |
| High-precision, engine-aware review queue (two kinds) | **Yes**, if PoC 1 and 3 pass |
| Hinted search for missing notes | **Maybe**, if PoC 2 passes |
| Symbolic-guided attention (where to look) | Later, never as evidence |
| Residual audition, joint search, Bayesian inference, ensembles/mixes | No, for now |
