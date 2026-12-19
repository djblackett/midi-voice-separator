# What the separator actually does

[Proposal](README.md) · [Evaluation](evaluation.md) · [Roadmap](roadmap.md)

Inspected on 2026-12-19 at `prep/offline-browser-baseline` commit
`82daed458192f21eb5c7720672f52c01c68dbd38`. This is the control for future experiments.
Source links below are relative to this checkout. The findings describe the baseline, including
some differences from the [application overview](../../README.md).

## What reaches the solver

[The parser](../../crates/voice-engine/src/midi/parser.rs) accepts metrical SMF timing and
rejects timecode. It pairs note events FIFO within a track, channel and pitch, handles zero-velocity
note-ons as releases, reports unmatched releases and zero lengths, and closes dangling notes at
track end with a warning. It sorts by onset, pitch, end, source track, channel and ID. Repeated
unisons can be musically indistinguishable even when they have different parser IDs.

[The owned DTOs](../../crates/voice-engine/src/midi/model.rs) retain PPQ, tick bounds, tempo and
meter events, pitch, velocity, source track, channel, local ID and assignment diagnostics. They
lack pitch spelling, key signatures, program changes, bends, pedal state and tracker commands.
End ticks measure encoded releases. A quiet echo and a second player can yield the same notes.
A negative track index denotes an editor creation. Treat track as provenance and group evidence
only where explicitly tested. Export can turn a guessed voice into a track.

- Ordinary import runs Balanced/Greedy. The independent suggestion counts melodic channels with
  at least 5% share, suggesting StrictChannel for at least two with largest integer share at most
  60%, RegisterPriority otherwise, Balanced for no melodic notes. Distribution alone cannot
  establish channel reliability. Majority track names can label the result.
- When all notes carry app track markers the parser restores those partitions, including track
  labels and role information. The [operation](../../crates/voice-engine/src/operations/midi.rs)
  tests for **any** marked track to mint export provenance. Mixed files need a specific test.
  Never benchmark blind inference on marked input.
- `reassign_voices` passes the supplied note slice, locks, cap, strategy and mode to the engine,
  rebuilds the summary and stamps provenance (algorithm version 1). The assignment function
  receives no PPQ, meter or tempo map.

## Three algorithms, four weightings

Read [voice_assignment.rs](../../crates/voice-engine/src/midi/voice_assignment.rs), especially
`score_candidates`, `branch_targets`, `solve_pending_window`, `match_succession` and
`align_fragments_to_chains`. The README's six-note exhaustive search and some comments about
optimality predate the beam. The [history](../history/PROGRESS_LOG.md) records the change under
“Beam search in Global mode” and the limitations of Contig.

For a reuse, the local cost is
`|pitch − last| + r × outside + 4 × min(gapTicks / 960, 1) + x × crossings − c × sameChannel`.
Outside means semitones beyond the running min/max, enabled after two notes. Crossings count
still-sounding states with last pitch strictly between the endpoints. This misses simultaneous
exchanges where both old notes end at the boundary. A quarter rest costs 2 at PPQ 480 and 4 at
PPQ 960. Test a PPQ-only control before crediting harmonic features for an improvement.

| Strategy         |   r |   x |    c |
| ---------------- | --: | --: | ---: |
| Balanced         | 1.5 |   2 |    3 |
| ChannelPriority  | 1.5 |   2 |   12 |
| RegisterPriority |   4 |   3 |    1 |
| StrictChannel    |   0 |   0 | 1000 |

| Mode   | Decisions                                                                                                                                                                                                                                                                                                                    | Consequence for new evidence                                                                                                                          |
| ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Greedy | Cheapest free state, ties by index. Opens on no fit, commits immediately.                                                                                                                                                                                                                                                    | Can use precomputed successor support. Cannot revisit a bad choice or voluntarily separate alternating lines.                                         |
| Global | Sliding 16 unlocked notes, width 32. Top three compatible reuses per parent plus possible free birth within an interval-scheduling minimum budget and user cap. Ties by parent and target. Commits oldest on sliding, flushes before locks and at end.                                                                       | Dense chords consume the horizon. Post-pruning bonuses cannot recover a discarded fourth voice. A future lock can terminate lookahead.                |
| Contig | Sweeps constant polyphony. Equal-count replacements pair same-channel first, then pitch order. Held seeds continue. A non-crossing sequence alignment joins fresh fragments to resting chains using the first note, skips rests or pays 100,000 for a birth. Chains claim IDs by lock votes before per-note pins and replay. | Neither internal successor choices nor forbidden boundary permutations can be rescued by merely changing weights. Conflicting pins can break a chain. |

Unlocked channel index 9 goes to the dedicated percussion voice outside the cap. Explicit locks
win, including drum exceptions. The heuristic reserves pinned IDs. Locks can exceed the cap,
a first voice is allowed even at zero, and forced overlap can receive `VoiceCapReached` at zero
confidence. A locked earlier or later event can itself make monophony impossible. Verify actual
interval conflicts independently of the reason code.

Ordinary reuse confidence is a clipped local margin divided by six, with full confidence for
no rival. Global and Contig replay local evidence even when a longer decision chose the
locally more expensive voice. A zero can mean this happened. Birth, lock and routed drum
scores of one convey no empirical accuracy. The review threshold is 0.5.
[Manual overrides](../../src/domain/midi/voiceAssignments.ts) replace the voice ID alone.
The [inspector](../../src/domain/midi/assignmentEvidence.ts) reconstructs unweighted facts.
Neither is a log of the search.

## Existing musical tools

| Source                                                                                                                                                                | Useful evidence                                                                                                                                                                                                            | Boundary to preserve                                                                                                                                                                  |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Smart selection](../../src/features/piano-roll/smartSelect.ts) and [Follow](../../src/features/piano-roll/followLine.ts)                                             | Onset/release clusters, skyline, pitch/time connectivity and a single continuation walk                                                                                                                                    | “Chord” selects matching boundaries. A held bass can be outside it. A connected component can span several parts.                                                                     |
| [Arpeggios](../../src/domain/midi/arpeggioFigures.ts) and [threads](../../src/features/piano-roll/voiceThreads.ts)                                                    | Even, short, near-monophonic runs within track/channel, exact periods 2–4, at least six notes and two cycles by default. First-pitch hint and exact pitch-class templates label a figure. Current voice IDs reveal splits. | Competing notes on a collapsed channel can break the run. Overlap slack for detection cannot authorize overlapping assignments. A first matching template discards alternative roots. |
| [Bars](../../src/domain/midi/barGrid.ts) and [repeats](../../src/domain/midi/repeatGroups.ts)                                                                         | Default 4/4, restart at signature changes, at most 20,000 bars. Exact tuples of offset, pitch, duration and channel ignore voice and velocity.                                                                             | Propagation is an explicit correction. Approximate or transposed matches must never inherit that permission.                                                                          |
| [Diagnostics](../../src/domain/midi/voiceDiagnostics.ts), [rules](../../src/domain/midi/assignmentRules.ts) and [fixes](../../src/domain/midi/smartFixSuggestions.ts) | Ranges, jumps, mixed channels, suspicious splits, user-defined priorities                                                                                                                                                  | Downstream observations and editable choices. Feeding them back as labels would train the solver to reproduce its own errors.                                                         |

There is no general Rust chord timeline, modulation model, resolution graph or evolving role
state. `VoiceRoleDto` distinguishes melodic from percussion for persistence. Keep that meaning.

## Editor and comparison contracts

1. [EditorDocument](../../src/app/editor/editorDocument.ts) holds an immutable base per branch,
   sparse repairs, overrides, range ownership, order, labels and provenance.
   [Materialization](../../src/domain/midi/editorMaterialization.ts) applies repairs before
   overrides and summaries. [Note edits](../../src/domain/midi/noteEdits.ts) retain base order
   then append sorted creations. A moved or drawn note can therefore be earlier than its array
   neighbours. Greedy and Global consume slice order. Use a sorted index for new analysis and
   test order separately from musical scoring.
2. [App.tsx](../../src/app/App.tsx) sends the displayed project. The ordinary rerun includes
   live overrides and created-note assignments. [Scoped resolve](../../src/domain/midi/scopedResolve.ts)
   instead receives selected IDs, override keys and notes, pins the outside and protects the
   percussion ID. These paths construct locks differently. Test created notes before and after
   rebasing, remapped drum IDs and locked channel-10 notes explicitly.
3. [Rerun guard](../../src/app/editor/rerunGuard.ts) checks branch, revision and request.
   A successful rerun takes before/after snapshots, [reconciles voices](../../src/domain/midi/voiceReconciliation.ts)
   and dispatches [replaceProject](../../src/app/editor/editorCommand.ts), rebasing repairs in
   one undoable operation. The second opinion holds an alternative map. Recomputing a
   [disagreement](../../src/domain/midi/disagreementMap.ts) against current notes cannot by
   itself certify that the old alternative used their current content.
4. [Voice correspondence](../../src/domain/midi/voiceCorrespondence.ts) uses maximum-weight
   one-to-one overlap matching and surfaces ties, splits and merges. [Snapshot diff](../../src/domain/midi/assignmentDiff.ts)
   gates confidence by provenance kind and version, and for reruns strategy and mode. Its
   check omits the cap. [Sessions](../../src/features/session/sessionFile.ts) are frontend-owned
   v2 payloads with explicit mode lists and enum fallbacks. Unknown modes risk being read as
   Greedy unless schema handling changes.
5. [Content matching](../../crates/voice-engine/src/midi/content_matching.rs) distinguishes
   same-document IDs, strict rational-quarter atoms and tolerant cross-import matches. The latter
   allows same pitch within 1/64 quarter for both onset and duration, requires mutual uniqueness
   for fuzzy matches and gates at half coverage on both sides. Duplicate ambiguity remains visible.
   [Round-trip verification](../../crates/voice-engine/src/midi/round_trip_verification.rs)
   checks supported content, timeline, partition and metadata after readback. Persistence can
   be perfect for a musically bad split.
6. [Assignment model cost v1](../../crates/voice-engine/src/midi/assignment_metric.rs) separately
   measures complexity, motion, register expansion, PPQ-aware silence, channel switches and
   crossings. It excludes percussion by channel and reports hard violations. The
   [comparison gate](../../src/domain/midi/assignmentMetric.ts) requires identical metric,
   profile, note universe including IDs and normalized times, equal melodic voice counts and
   clean reports. Keep it intact. It cannot arbitrate voice-count changes.

## Evidence boundary

The Rust window tests compare replayed costs on both [dense fixtures](../../fixtures/README.md)
across four strategies. Contig tests exercise succession, reconnecting rests, coverage and
determinism. Lock, cap, drum, matching, ambiguity and export tests guard contracts. Vitest
covers pure analysis, editor and comparison logic. [Mocked IPC tests](../../e2e) check wiring,
while [browser tests](../../e2e-browser/real-engine.e2e.ts) exercise real import, rerun,
correction, download/reimport, comparison and sessions. Neither suite establishes that an
inferred musical line is right.

The December 12 [verification record](../history/PROGRESS_LOG.md) reports 1,033 frontend and
196 Rust tests, 9 real-browser and 248 mocked tests under restricted Linux conditions. It did
not reproduce the memory ceiling, restricted mirrors or native platform. The
[manual checklist](../MANUAL_TEST_CASES.md) still matters for voice-lane listening and ergonomics,
native comparison/export evidence and note repair. No new algorithm is validated by that record.
