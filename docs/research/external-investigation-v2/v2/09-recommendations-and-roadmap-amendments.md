# V2 · Prioritized recommendations and proposed roadmap amendments

Version 2 · 2026-12-19, against `feat/m4-5-analysis-lab` @ `5848df6`. These amend the repository roadmap (M0–M10)
and the V1 recommendations (R1–R7, [../08-research-roadmap.md](../../external-investigation-v1/08-research-roadmap.md)). Each item: type,
hypothesis, evidence, falsification, integration, success criterion. "M1.5" and "M5A" were not found in the
repository or project at the time of writing; below they are read as (M1.5) the real-music benchmark of V1-R1 and
(M5A) contested-link evidence plus candidate-pool expansion of V1-R2. Nothing here duplicates M5A work.

## Priority 1 — T1 · Tolerant observation view before any further structure work (*new milestone, precedes M5*)

- **Hypothesis.** On transcribed MIDI, separation quality is limited by the boolean non-overlap rule and exact-time
  grouping, not by the cost model or missing structure.
- **Evidence.** Experiment B: 25 ms release bleed → every repository mode at 15–17 link F1 (from 77–88). B2: 2 ms onset
  jitter → Global 46 (from 86). C: real transcriber, timing alone −40 to −50 points; missed notes ≤ 1 point.
- **Proposal.** Introduce an *observation view* consumed by separators and M2–M4, computed from untouched ticks:
  1. onsets snapped to the user's tempo grid within a tolerance, residual kept as a feature;
  2. each note's end as an interval rather than a point (default `[0.5·duration, duration]` past onset);
  3. a soft compatibility cost replacing the boolean `end ≤ start` (zero for no overlap, growing with overlap,
     infinite above half the predecessor's duration).
- **Falsified if** on Experiment C's L2/L3 inputs and Bach10 transcriptions the tolerant view leaves Global or Contig
  more than 10 points of link F1 below clean.
- **Integration.** A pure function in `crates/voice-engine/src/midi/timeline/` producing a second, *derived* event
  table; `Timeline::new` unchanged. Separators take an option to read the derived view. No UI, persistence or export
  change. Ablate each of the three parts.
- **Success.** At "combined mild" (Experiment B), repository modes ≥ 75 link F1 (raw now 28–29; best measured preprocessing, Contig with grid + trim, reaches 71.7); clean within 1 point.

## Priority 2 — T2 · Soft compatibility inside the solvers (*extends M7 / V1-R3*)

- **Evidence.** The soft path cover is the only system above 70 under any boundary error (B) and above 76 at L3 (C).
- **Proposal.** Port the overlap rule to Global's compatibility test and Contig's polyphony count (count a note as
  ended at the start of a soft-compatible successor), and to M2's successor eligibility.
- **Falsified if** soft rules lower clean-input F1 by > 1 point or do not beat T1's preprocessing alone.
- **Success.** M2 successor recall on Experiment C L3 ≥ 98% (clean-input target already in the roadmap).

## Priority 3 — T3 · A transcription-robustness benchmark (*extends M1 / V1-R1*)

- Add Experiment B's perturbation generator and Experiment C's alignment ladder to the repository's evaluation
  harness as a separate, versioned suite: B's 160 pieces × the "clean, mild, moderate" combined levels, and C's
  ladder on render-and-retranscribe excerpts. Keep it separate from M1 so synthetic voice controls stay interpretable.
- Add Bach10 as the first real-audio set (10 chorales with separate instrument recordings; register-and-download,
  do not redistribute).
- **Success.** One command reproduces the degradation table and the L0–L3 ladder; results versioned per engine commit.

## Priority 4 — T4 · Calibrate against Melodyne before trusting any severity (*new; needs the project owner's material*)

- **Hypothesis.** Melodyne's polyphonic output has better onsets than Basic Pitch (FiloBass: +16 onset-F on bass) but
  its *release* behaviour — the property that matters here — is unknown.
- **Proposal.** The project owner transcribes 5–10 of the Experiment C audio files (or Bach10 mixes) with Melodyne, exports MIDI,
  and runs `align_and_separate.py`. This yields a Melodyne error profile in the same format as Basic Pitch's.
- **Falsified / limits.** If Melodyne's legato-overlap share is near zero, T1/T2 matter less for the primary use case
  (but still for Basic Pitch-class input).

## Priority 5 — T5 · Functional parts as grouped streams (*new milestone after T1; uses M3/M4/M6*)

- **Hypothesis.** For transcribed input, users want functional parts (melody, bass, accompaniment); grouping tolerant
  streams by register, synchrony, M3 figures and M4 bass support beats direct assignment given no training corpus.
- **Proposal.** Architecture A in [06](06-functional-parts-architecture.md). Evaluate on POP909 rendered and
  retranscribed (MELODY / BRIDGE / PIANO roles), against skyline-melody and lowest-note-bass baselines, with
  multiple acceptable groupings per the methodology.
- **Falsified if** role F1 does not beat both baselines by ≥ 5 points (the repository's M6 threshold).
- **Integration.** Reuses M6's planned role scores but over *streams*, not notes. Output = layers, each a set of
  streams; no change to monophonic voice assignment.

## Priority 6 — T6 · Count errors: spurious and octave handling (*new, small*)

- Contig ignores ghost notes; Global loses 13 points at 20% ghosts (B). Octave errors cost 15–18 points at 12%.
- Proposal: a cheap ghost filter in the observation view (short note, 12/19/24 above a louder sounding note, onset
  within 30 ms) as an *optional* hypothesis; and octave-equivalent continuation cost (allow a ±12 jump at reduced cost
  when the jump returns within one note). Both ablatable; both must not change clean output.

## Amendments to the existing roadmap

| Milestone | Amendment |
| --- | --- |
| M2 timeline / successors | Add the derived tolerant view (T1) and soft eligibility (T2). Report successor recall on transcribed input. |
| M3 figures | Re-run its scorer on Experiment B mild/moderate inputs; widen timing tolerance to the grid view. |
| M4 harmony | Add bleed-robust occupancy (ignore overlap shorter than the soft-compatibility window at change points). |
| M5 | Run on tolerant-view inputs as well as clean; a structure gain on clean input that vanishes on transcribed input should not ship for the V2 objective. |
| M6 roles | Re-scope to stream-level roles feeding T5. |
| M7 search | Unchanged, but soft compatibility (T2) is a prerequisite for any search result to transfer. |
| M8 feedback | Defer further; no V2 evidence bears on it. |
| New "T" track | T1–T6 above; T1 is the highest-value next step for the primary use case. |

## Measured · published · inferred · untested (for the four headline claims)

| Claim | Status |
| --- | --- |
| Hard monophony fails at the smallest boundary error tested | **measured** (B, B2, C) |
| Soft compatibility / grid snapping recover most of the loss | **measured** for the path cover, tail trim and snapping; **untested** inside the Rust solvers |
| Melodyne output has the same failure | **untested**; FiloBass shows Melodyne onsets are better on bass (**published**) |
| Streams-then-grouping is the better functional-part architecture | **inferred**; T5 is the test |
