# 16 · Commercial and strategic assessment

**Bottom line.** As a standalone product, a transcription *correction* workbench is not justified on
current evidence. The technical reason is that its job is shrinking: for solo piano, a free, MIT-licensed
model already transcribes these recordings at F1 0.985, still 0.972–0.982 under added reverb or a
phone-like signal chain, and refinement of a weak transcription recovered only a fraction of what simply
switching engines gives. The commercial reason, from the project's two earlier market studies, is that
musicians pay for *detection* tools and for *humans*, and no purchase of a clean-up-only tool was found.
The version worth building is narrow: **"attach the recording" as a feature of the existing Rust MIDI
app**, giving audio-checked, high-precision suggestions and an evidence view on top of the voice-
separation and repair work already designed. A second, speculative niche is an evidence-first
ear-transcription aid for people who already use Transcribe!.

This document builds on, and does not repeat, [midi-reconstruction-commercial](../midi-reconstruction-commercial/01-executive-summary.md)
(20 Dec 2026) and music-software-opportunities (external archive `music-software-opportunities/01-executive-summary.md`, unavailable in this checkout)
(19 Dec 2026). The latter already scored a "human-in-the-loop transcription workbench" (OPP-45) 14th of
19 candidates (56 points). Nothing here is new market data: no one was contacted.

## 1. Is the problem frequent and painful?

| Evidence | Reading |
|---|---|
| Reviewers of Melodyne polyphonic spend "a good deal of time" in note assignment and have "yet to have it guess everything right first time" (SOS, older version) | The pain is real for Melodyne users editing polyphonic audio |
| ~10 independent threads call transcribed MIDI cluttered or "a lot of work" (prior study) | Real, but about clean-up of parts, not acoustic disputes |
| Standard advice: separate stems first, then transcribe each | Users route around dense mixtures rather than investigate them |
| No user request found for "show me whether this C4 is really played" or residual audition (prior studies' corpora; not re-searched here) | The distinctive acoustic features answer no documented request |
| Engines improve every year (NeuralNote v2/MuScriptor in 2026; Transkun-class piano models) | The error budget shrinks over the product's life |

## 2. Error budget by material (the technical side of demand)

| Material | Best engine accuracy known here | Room for refinement |
|---|---|---|
| Solo piano, good recording | F1 0.985 (Transkun, tested) | ~1–3% of notes, mostly very quiet ones that no candidate generator found (refinement proposed nothing on Transkun output) |
| Solo piano, reverberant / phone-like | F1 0.972 / 0.982 (tested, synthetic degradation) | still small |
| Solo piano with a weak engine (Basic Pitch, Melodyne?) | F1 0.69 (Basic Pitch, tested); Melodyne untested | large, but switching engine fixes most of it |
| Solo guitar | not tested; guitar AMT is known to be harder (string ambiguity, bends) | larger, unmeasured |
| Small ensembles, chamber | MuScriptor's multi-instrument onset F1 ~60% on its own test set; Bach10 43% | large, but timbre separation is the problem, not harmonic bookkeeping |
| Full mixes | stems first, then transcribe | out of scope |

The more errors remain, the more the approach's assumptions (one template per pitch, one instrument)
break. The window where errors are both frequent and fixable by this method is **solo instruments with
weak first passes**, which is exactly where a better engine is the cheaper fix.

## 3. Users

| Segment | Problem frequency | Current workflow | Willingness to pay (indirect) | Fit |
|---|---|---|---|---|
| Professional transcribers (by ear) | daily | Transcribe! ($39), slow-down, ears; bill €15–80 per minute of music | pay for cheap aids; value speed and correctness | **Best fit for an evidence tool**, but they distrust automatic notes and the market is small |
| Arrangers, producers who stay in MIDI | weekly | Melodyne/RipX/Basic Pitch → manual clean-up in DAW | Melodyne tiers $99–749; resent tier jumps | Fit for "attach audio to check suspicious notes" inside a MIDI app |
| Composers, orchestrators | occasional | transcribe references by ear or with Melodyne | moderate | weak: they want reductions, not correctness |
| Music educators | occasional | ear, notation software | low (institutional budgets) | weak |
| Musicologists | project-based | Sonic Visualiser, manual annotation | grant-funded, often free tools | fit for an open research tool, not revenue |
| Learners by ear | frequent | Transcribe!, Amazing Slow Downer, YouTube | low ($10–40) | slow-down and loop already solved |
| Researchers (symbolic music) | project-based | Python, MIR toolkits | none (expect open source) | SDK has no paying market |

## 4. Positioning options

| Option | Assessment |
|---|---|
| **Transcription correction workbench** (standalone) | Weak. Melodyne already offers graded candidate notes and activation; AnthemScore already offers local threshold and learning from edits; better engines erase the job. |
| **Specialised acoustic investigation tool** ("Transcribe! that reads your MIDI") | Plausible small niche. Differentiator: import any engine's MIDI, show harmonic evidence and suspicious notes, audition one candidate's unshared partials, slow-down. Value depends on a user study (B9). |
| **Extension of the MIDI voice-separation app** | **Recommended.** Lowest incremental cost (the repair layer, review queue and note-id model exist in design), same users, and V4 already showed local audio checks were what made its repairs reliable. Sold as part of the app, not separately. |
| Broader musical reverse-engineering environment | Too broad for one developer; competes with RipX and SpectraLayers on their ground. |
| Reusable acoustic–symbolic SDK | No evidence of buyers; possible later as open-source credibility for the paid app. |

## 5. Barriers to adoption

- **Trust.** Musicians judge by ear; an automatic suggestion must be right first time or it is ignored.
  Hence the high-precision default and the empty queue ([08](08-human-in-the-loop.md)).
- **Workflow placement.** The step sits between tools users already pay for (detection and notation),
  where the prior study found no money.
- **Audio + MIDI pairing.** The user must have both files and they must align; Melodyne exports carry
  Melodyne's tempo map.
- **Incumbent moves.** Melodyne adding MIDI import, RipX letting imported MIDI steer its analysis, or
  AnthemScore adding audio-checked suggestions would each close the gap; none was announced in the
  pages read.

## 6. Intellectual property and licensing

- **Patents.** User-guided audio selection has granted patents (e.g. Adobe's [US8954175B2](https://patents.google.com/patent/US8954175B2/en),
  [checked]). Celemony and Hit'n'Mix are likely to hold patents on note-level polyphonic audio editing
  [memory, not checked]. Any product that *edits audio* by note needs a freedom-to-operate search; one
  that only *analyses* audio and edits MIDI is lower risk, but should still be checked.
- **Model weights.** Bundling a state-of-the-art transcriber inherits unclear licensing (trained on
  CC BY-NC-SA MAESTRO) or explicit non-commercial terms (MuScriptor). The recommended design uses only
  classical, permissively licensed analysis in the core, with transcriber posteriors as an optional
  input ([11](11-dependencies-and-licensing.md)).
- **Datasets.** MAESTRO is non-commercial; using it for internal evaluation is fine, shipping anything
  trained on it is the open question above.

## 7. Revenue expectations

The earlier studies' base rates apply: 49% of independent audio companies earn under US$20k a year
(Moonbase 2025, via the earlier study), and every proposal there landed in the low thousands of dollars a
year in the base case. A feature inside the MIDI app does not need its own revenue case; it needs to make
that app's paid tier (US$29–49 one-time in the prior study's hypothesis) more convincing. A standalone
acoustic tool would compete in the US$29–99 helper cluster (Transcribe! $39, AnthemScore $29–99).

## 8. Technical novelty versus commercial demand

The genuinely novel parts, by this repository's evidence, are modest: using *any* external MIDI as the
prior for local acoustic re-analysis, keeping acoustic support and musical plausibility separate, and
abstaining. They are good engineering, not a moat, and users have not asked for them. The demand that is
documented (clean parts, timing untouched, cheap) is served by the MIDI app itself. The acoustic layer
should be judged by whether it makes that app's suggestions trustworthy enough to accept without
re-listening, which is measurable in benchmark B9.
