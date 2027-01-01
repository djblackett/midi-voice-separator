# Consolidated development roadmap

The detailed implementation and evaluation gates remain in the [structure-aware roadmap](../structure-aware-separation/roadmap.md). This is the current prioritization across programmes, with [status](RESEARCH-STATUS.md) and [decisions](DECISIONS.md) as companion records.

## Product priorities

The [product vision](../product-vision.md) establishes a mature manual reconstruction workflow as a successful product in its own right. The following priorities guide feature selection and acceptance across programmes.

| Priority                | Scope                                                                                                                                                                                                                                                                                                 |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Essential workflow      | MIDI import, responsive inspection and audition, note-content correction, manual selection and assignment, E1 part extraction, undo/redo, session persistence and reliable DAW export. Close the existing [manual acceptance checks](../MANUAL_TEST_CASES.md) and address observed workflow friction. |
| High-value enhancements | Faster selection and correction, better navigation and listening, synchronized source-audio/MIDI inspection where feasible, E2 musician-seeded discovery and, after the manual-workflow programme, E3 reviewed batch extraction. Assess benefit through representative reconstruction sessions.       |
| Optional automation     | E4 destination profiles, E5 constrained separation, symbolic suggestions and narrow acoustic repair proposals. Retain explicit review, abstention, confirmed ownership and reversible acceptance. Their integration depends on demonstrated benefit and the corresponding evidence gates.             |
| Longer-term research    | M-series and T-series automatic separation experiments, broader symbolic inference, acoustic refinement and independent audio-engine research. Keep their existing research questions, dependencies and validation criteria.                                                                          |

The Manual Workflow Maturity programme (W1–W6) is the current development priority. Pause new E-series automation while this programme addresses editing and listening friction. E3 remains the next extraction automation milestone when work resumes, followed by E4 and E5. Research gates govern promotion of experimental capabilities. Manual releases can proceed on workflow and engineering evidence, with real musician acceptance recorded separately. Commercial demand is independent of product success for the composer.

## Manual Workflow Maturity programme

Each milestone builds on the same editable MIDI document, stable note identities, confirmed part ownership and reversible operations. Use representative imperfect transcriptions and measure the musician's effort, confidence in corrections and export fidelity.

| Milestone                                              | Scope and acceptance criteria                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| W1 — Workspace redesign and navigation                 | Cohesive reconstruction workspace with persistent transport, aligned arrangement and piano roll, destination and remaining-note status, resizable panes, on-demand pattern review, independent pitch and time controls, responsive zoom and navigation. Preserve import, ownership, rapid extraction, review, undo/redo, listening, save/reopen and export. Validate geometry and clipping at 1280×720, 1440×900, 1920×1080 and high DPI, exercise dense imports and record native/listening work still needed. [Implementation and evidence](../reconstruction-workspace.md). |
| W2 — Integrated manual note correction                 | Reuse existing sparse content edits and repair gestures in the reconstruction roll, including creation, deletion, move, pitch, onset, duration and velocity. Preserve stable IDs, confirmed destination of surviving notes, original observations, expressive timing, predictable selection and shared history. Verify mixed ownership/content undo/redo, snapshot/session persistence, and content plus part export/reimport including unisons.                                                                                                                               |
| W3 — Focused listening, looping and passage inspection | Provide convenient passage/selection loops, playhead following and audition of original, assigned, unassigned and selected material. Verify loop boundaries across tempo changes, switch destinations and listening scopes during playback, and exercise an editing session with rapid repeated auditions. Hearing and timing checks on an audio-capable machine are required for musician acceptance.                                                                                                                                                                         |
| W4 — Synchronized reference audio                      | Import a local reference recording with explicit audio-to-MIDI alignment, a waveform pane on the shared timeline and synchronized seek/loop/transport. Validate offset and tempo-map handling, drift and latency on representative recordings, local/offline session behavior and independent MIDI export. This milestone is synchronized inspection, with acoustic inference separately gated.                                                                                                                                                                                |
| W5 — Advanced manual productivity                      | Prioritize observed high-frequency editing tasks, including navigable selections, multi-note gestures, contextual commands, track management and keyboard efficiency. Demonstrate reduced repetitive actions on realistic reconstruction tasks without unexpected edits. Verify reversibility and responsiveness with large files.                                                                                                                                                                                                                                             |
| W6 — End-to-end musician workflow validation           | Reconstruct several independently sourced or permitted transcription passages from import through correction, listening, part extraction and DAW export. Record time, interaction count, correction effort, omissions/duplicates, subjective control and fatigue, native/window/audio acceptance and independently checked content/part fidelity. Document unresolved friction and prioritize the next improvements.                                                                                                                                                           |

**Early W3 delivery (W1.2).** Manual reconstruction showed that a selection could not be heard alone before extraction. Selection-based auditioning (Normal, Selected only, Exclude selected, switchable while the transport runs, non-destructive and with no new document state) was therefore delivered ahead of W3. It supplies the "audition of selected material" and "switch listening scopes during playback" parts of the W3 acceptance criteria. Passage and selection loops, playhead following, original/assigned/unassigned audition scopes beyond the existing Listen to choice, loop boundaries across tempo changes and the audio-capable-machine hearing checks remain W3. W2–W6 are unchanged. See [reconstruction workspace](../reconstruction-workspace.md#auditioning-a-selection-w12).

**Musical sculpting, phase 1 (January 2027).** An experiment beside the W programme, which keeps its priority. Pinned time stretching is built and opt-in; see the [guide](../musical-sculpting.md). Its next step depends on the [evaluation](../sculpting-evaluation.md): bending the bars to the notes if musicians mostly want that, otherwise easing or carrying a correction to repeats. Do not add a second tool before then.

**Interaction foundations and W2 (December 2026).** Delivered on `feat/w2-musical-editing-foundations`; usage in [reconstruction workspace](../reconstruction-workspace.md#editing-notes-w2), guarantees in [session recovery](../session-recovery.md) and rules in [interaction architecture](../interaction-architecture.md). Reconciliation against the W2 criteria and the interaction research:

| Item                                                                                                                    | State           | Notes                                                                                                                                                                                                            |
| ----------------------------------------------------------------------------------------------------------------------- | --------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Create, delete, move, pitch, onset, duration, velocity in the reconstruction roll                                       | Implemented     | Edit tool (drag move/resize/draw), Alt-arrow keys, inspector velocity; one undo entry per gesture; stable IDs; ownership follows the note. Browser tests read the exported MIDI back with an independent parser. |
| Join, split, explicit overlap trim                                                                                      | Implemented     | Explicit only; never across owners; duplicates reported, not removed.                                                                                                                                            |
| Shared history, session and autosave persistence, part and content export                                               | Implemented     | One `compound` command per gesture; recovery test kills the browser process after note edits and exports the restored parts.                                                                                     |
| Original observations and expressive timing preserved                                                                   | Already present | Sparse content edits over the immutable import (`noteEdits.ts`); relative snap keeps micro-timing; nothing quantizes silently.                                                                                   |
| Pattern proposals invalidated when notes change                                                                         | Already present | `proposalIsCurrent` compares the materialized notes; any edit makes a running search report "The musical notes changed".                                                                                         |
| Repair gestures from the separation editor (`noteRepairGesture.ts`) reused                                              | Partial         | Geometry and snap ideas reused; the roll has its own smaller move/resize/draw hit model. A velocity lane and click-to-draw are not in the roll.                                                                  |
| Crash recovery with slots, atomic writes, damage fallback, retention                                                    | Implemented     | Browser-mode automated; native window recovery is a manual Windows case.                                                                                                                                         |
| Labelled undo restoring selection; reselect previous; no invisible selections                                           | Implemented     |                                                                                                                                                                                                                  |
| Selection refinement (pitch/velocity range, top/bottom per onset, overlaps, invert); silent-note dimming; shrink tracks | Implemented     | Selection aids only, never separator heuristics.                                                                                                                                                                 |
| Playback start cost at 20k notes                                                                                        | Implemented     | Lookahead scheduling: 323–421 ms to 10–64 ms on the development machine.                                                                                                                                         |
| Solo persisted in the session; collapsing the arrangement below its minimum                                             | Deferred        | Solo stays transient; shrink stops at the 128 px minimum.                                                                                                                                                        |
| Opt-in local interaction log (tool runs and ratings built; timing of whole tasks open)                                  | Deferred        | Useful for W6 effort measurement; no telemetry. Not built until W6 defines what it must record.                                                                                                                  |
| Automatic overlap resolution, auto-quantize on edit, new notes always unassigned                                        | Rejected        | Silent changes contradict musician control; a drawn note goes to the active track because that is where the part is being built.                                                                                 |

**W2.5 — Reconstruction workflow refinement (December 2026).** Delivered on
`feat/w2-5-reconstruction-workflow-refinement`; usage in
[Refining a part](../reconstruction-workspace.md#refining-a-part-w25). It closes gaps found between
W2's features rather than adding a capability area: moving notes between any owners in one undoable
step, taking a region out of a selection with Shift-drag, and a temporary focused view of one track
with optional ghost notes from the others. It adds no document state, session field, host command or
separation algorithm. Evidence is automated and in browser mode; listening, native-window use and
whether the focused view saves a musician effort are pending in the
[manual protocol](../MANUAL_TEST_CASES.md). W3 followed it.

**W3 (December 2026).** Passage listening and looping is implemented on
`feat/w3-passage-listening-looping`; usage in
[Listening to a passage](../reconstruction-workspace.md#listening-to-a-passage-w3), design in the
[W3 record](../superpowers/specs/2026-12-21-passage-listening-looping-design.md). One loop is
defined on the ruler or from the selection and repeats without a gap, across tempo changes, while
selection, listening mode, ownership, notes, track focus and speed change under it. Evidence is
automated and in browser mode, at the level of scheduled audio events. Listening quality, native use
and whether it saves a musician effort are pending in the
[manual protocol](../MANUAL_TEST_CASES.md). Comparing original and corrected material side by side
within a loop was not added beyond the existing **Imported reference** listening choice.

**W3.1 (December 2026).** Refinements and fixes from a musician's use of W3, on
`feat/w3-1-reconstruction-refinements`; usage in
[Transport and rulers](../reconstruction-workspace.md#transport-and-rulers-w31) and
[Select every note of one pitch](../reconstruction-workspace.md#select-every-note-of-one-pitch-w31).
No session field, document state or host command was added. Confirmation by the musician, listening
and native use are pending in the [manual protocol](../MANUAL_TEST_CASES.md).

**H1 (December 2026).** Assisted harmonic reconstruction, the first harmonic milestone, was built between
W3.1 and W4 on `feat/h1-assisted-harmonic-reconstruction`; see
[Harmonic reconstruction milestones](#harmonic-reconstruction-milestones). It takes nothing from the W
programme and does not change its order.

**W4 (December 2026).** Synchronized reference audio, on `feat/w4-reference-audio`; usage, measurements
and limits in [Reference audio](../reference-audio.md). A recording is attached by link, aligned by offset
or sync points, drawn above the roll, and played from the clock of the notes, looped and slowed without a
change of pitch. A spectral view was not built: the waveform answers when something is played, and a
spectrogram would be the first candidate if musicians still cannot tell which pitch it is. Listening,
native use by a person and representative recordings are pending in the
[manual protocol](../MANUAL_TEST_CASES.md).

**Musical tool integration (December 2026).** Between W4 and W5, on `feat/musical-tool-integration`:
the existing musical knowledge made usable in the reconstruction workspace, with a local record of how
well each tool does. [Guide](../musical-tools.md), [inventory](../capability-inventory.md),
[research tools](INTEGRATION-ASSESSMENT.md). It delivers the parts of W5 on multi-note selection and
the local record planned for W6. In order, what follows from it:

1. Rated use on real transcriptions. It decides the order of the rest.
2. Longer and interrupted figures in the M3 recogniser.
3. A comparison of a separator run with the tracks, advisory only.
4. Attack evidence from the attached recording for a selected note.
5. A ranking of suspicious notes (H3), only if the record shows that differing repeats are usually errors.

Next: a musician's use of these tools with W4 and H1, then **W5** (productivity work chosen from observed friction, including any interaction log), and **W6** (musician validation). E3–E5 stay paused until W6 findings say which automation would remove real effort.

W1 establishes pane geometry, navigation and the shared command path for W2–W5. W2 integrates note correction before advanced productivity. W3 supplies passage-level transport controls for W4 synchronization. The manual programme is successful on its own practical reconstruction criteria. E-series automation can resume based on the musician's findings.

## Harmonic reconstruction milestones

These help the musician find and understand pitch errors. They complement the W programme and do not
replace any part of it. They show and select, and the musician decides.

| Milestone                           | Status and next gate                                                                                                                                                                                                                                                                                                                                                                                                       |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| H1 assisted harmonic reconstruction | Implemented. Declared keys, modes and regions, scale-aware roll, pitch-class selection, review of notes outside the scale with intentional marks, and a harmony lane. [Guide](../reconstruction-workspace.md#harmonic-guidance-h1), [chord evidence](../chord-reading.md). Next gate: a musician corrects a real transcription with it and says whether it is faster.                                                      |
| H2 repetition-assisted correction   | Proposed. Extend E2 from finding related passages to comparing them note by note, showing differences in pitch, timing and duration between aligned repeats, and letting the musician carry one version over. A difference may be a written variation. Needs E2's natural-match precision, which is still unmeasured.                                                                                                      |
| H3 contextual anomaly detection     | Proposed, gated by evidence. An explained ranking of notes worth a look, from harmony, repetition and part context. The research results come from artificial damage on classical scores. Requires real Melodyne errors first, gathered as the [correction diagnostics specification](H1-CORRECTION-DIAGNOSTICS-SPEC.md) describes, and must beat reviewing by declared scale (H1) in effort, not only in rank statistics. |

Where they meet the W programme:

- **W4** (reference audio) answers the question that H1 raises: is this unusual note in the recording?
  A review group or a chord sets the loop, and `A` plays it from the recording. W4 is implemented. H2,
  H3 and the correction diagnostics (H1.1) are unchanged and still wait for their own gates.
- **W5** can take up friction found while using H1.
- **W6** should include a passage with wrong pitches, done with and without H1. The correction
  diagnostics would supply its counts.

## Interactive extraction milestones

| Milestone                    | Status and next gate                                                                                                                                                                                                                                                             |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| E1 manual extraction         | Implemented. Confirm real musician workflow and native/audio acceptance.                                                                                                                                                                                                         |
| E2 seeded discovery          | Implemented. Read [current contract](../pattern-discovery.md), especially Limits and E3 starting points. Measure natural-match precision and chance calibration.                                                                                                                 |
| E3 reviewed batch extraction | Paused during W1–W6. Next E-series automation. Reuse E2 proposals, explicit review and overlapping candidate conflicts, atomic current ownership preconditions, one undoable batch, no implicit ownership changes. Compare review cost with E1/E2 and measure false acceptances. |
| E4 destination profiles      | Proposed. Register and polyphony first, learn from confirmed examples; continuation abstains at ambiguity. Compare simpler baselines and evaluate polyphonic and equal-range counterpoint separately.                                                                            |
| E5 anchor constraints        | Proposed. Existing Global plus scoped locks first, keep reviewed regions pinned, preview moves and report infeasibility. Compare anchor-first and exact alternatives only as experiments.                                                                                        |

E3–E5: [V3 interaction and roadmap](external-investigation-v3/v3/11-roadmap-E2-E5.md), [profiles and constraints](external-investigation-v3/v3/07-part-profiling-and-constraints.md), [benefit protocol](external-investigation-v3/v3/09-musician-benefit-protocol.md). The commercial report recommends postponement pending demand; the technical direction above is explicitly selected for development, and human value remains unproven.

## Automatic separation research

Preserve M0/M1 frozen controls, M1.5 independent material, M2 timeline, M3 figures, M4 harmony, M4.5 inspection, M5A contested-link evidence, T0/T1 timing and M5B/T2 offline comparators. M5C diverse alternatives and long-rest identity is deferred; M5D fixed-pool scoring depends on measured oracle headroom. M6 functional roles, M7 higher-order search, optional M8 feedback, M9 preview and M10 application remain gated by the detailed roadmap. T2 timing consistency alone did not establish better membership. Do not change the production separator default on this evidence.

## Incremental symbolic and repair work

Reuse stable observations and provider provenance, competing claims, explicit invariants, revision checks and existing undo, starting within E3–E5. See [symbolic integration recommendations](symbolic-music-engine-research/12-repository-recommendations.md). Existing manual note repair provides the acceptance mechanism; V4 R1–R5 are separate proposed review/verification milestones, not completed features. Gate narrow suspicious-note review by held-out real recording evidence before broader integration. Preserve expressive timing.

## Independent acoustic track

Read [acoustic V2 roadmap](transcription-refinement-research/v2/15-roadmap.md). Start by evaluating permitted Melodyne exports and synchronized audio/MIDI inspection, then consider a strong-engine second opinion for piano, abstaining named-pitch evidence and overtone checks. V2 refutes unrestricted regional missing-note discovery and costly exhaustive local fitting. No background acoustic engine is authorized by this roadmap. Keep audio graph and commercial work independent.
