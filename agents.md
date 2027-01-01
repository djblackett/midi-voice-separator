# AI Agent Coordination

This file is the coordination point for AI-assisted work in this repository. Read it before
making changes, and keep updates small enough that another agent can understand and verify them
quickly. The detailed implementation history is in `docs/history/PROGRESS_LOG.md`.

## Product priorities

Follow the authoritative [product vision](docs/product-vision.md) when planning and implementing work.

- Prioritize the practical, musician-controlled transcription correction, part extraction and DAW export workflow.
- Keep usability independent of solving open research problems.
- Prefer automation that reduces manual effort while preserving user control, confirmed edits and reversibility.
- Evaluate features through practical musical reconstruction, including editing effort, auditioning,
  responsiveness and export reliability, alongside algorithmic benchmarks where relevant.
- Consult the product vision and the relevant research documentation when planning significant features.

## Research retrieval

For research-informed work, consult `docs/research/DEVELOPMENT-ROADMAP.md` and
`docs/research/README.md`, then `docs/research/TASK-GUIDE.md` for the assigned task.
Read only the referenced reports and implementation seams; verify historical claims against current code.
Update `RESEARCH-STATUS.md` and `DECISIONS.md` when milestones or evidence change.
For new archives, follow the inventory, provenance and conservative deduplication guidance in the research index.

## Repository

`chiptune-voice-separator` imports Standard MIDI Files, assigns notes to editable chiptune-style
voices, lets the user correct those assignments, and exports the corrected MIDI. It runs in two
hosts that share all frontend and engine code:

- **Browser mode** (primary for development): the React app in Chrome/Chromium, talking to
  `crates/browser-server` on `localhost`, which runs the Rust engine.
- **Native desktop**: the Tauri 2 shell in `src-tauri/`, calling the same engine over Tauri IPC.

Stack: React, TypeScript, Vite, Vitest, Playwright, canvas piano roll; Rust with `midly`, `serde`,
`serde_json`; package manager **npm** (Node.js 22+). There is no pnpm or yarn configuration; do
not reintroduce one.

## Workspace restrictions and portability requirements

Assume the development machine may be a restricted, offline Linux workspace: about 4 CPU cores
and 16 GB RAM; Node.js 22 with npm, Rust/Cargo, Python 3.12, gcc/clang/CMake, Chrome and
Playwright available; packages only from restricted mirrors that may lack unusual or very recent
versions; **no** internet access, GPU, sound device, Docker, `apt-get`, or native desktop toolkits
(GTK/WebKitGTK); no personal accounts or external services. All interactive use must work in
the browser.

Keep the project working under those constraints:

- Everything except the native shell must build and test without Tauri. The root Cargo
  workspace (`crates/*`) deliberately excludes `src-tauri`, which has its own `Cargo.lock`; never
  add `src-tauri` back to the root workspace or make `crates/*` depend on Tauri, GUI crates, an
  async runtime or a web framework.
- Prefer `std` and the dependencies already present (`midly`, `serde`, `serde_json` in Rust; the
  current `package-lock.json` in npm). Add a dependency only when it is ordinary, widely mirrored,
  pure-Rust/pure-JS where possible, and does not download anything at install or build time.
  Check new npm packages for `install`/`postinstall` scripts (`npm query ":attr(scripts,
[postinstall])"`). Do not upgrade dependencies as a side effect of other work.
- Never assume extra system packages, browser downloads (`npx playwright install`) or Rust
  targets (e.g. `wasm32`) can be fetched. Do not require Docker.
- The app must make no network requests except to `localhost`: no CDNs, remote fonts, analytics
  or telemetry. All assets (including the piano samples) are bundled. `e2e-browser/fixtures.ts`
  enforces this; keep it enforced.
- Audio is optional. Playback failures (no `AudioContext`, no output device) must surface as a
  message and never block import, editing, analysis, comparison or export. Rendering is Canvas
  2D and must not need GPU acceleration.
- New backend commands must be added to **both** hosts (`src-tauri/src/commands.rs` and
  `crates/browser-server/src/lib.rs`'s `dispatch`) and to `src/lib/tauri/commands.ts`. Path
  arguments in browser mode are workspace paths and must be resolved through `Workspace`.
- Treat the native desktop shell and `native-e2e/` as Windows/desktop verification points that
  may not be runnable in the restricted workspace. Say so explicitly rather than claiming them.

## Privacy and submission-safety conventions

- No personal data in the repository: no real names, usernames, email addresses, machine names,
  home-directory paths or account identifiers in code, comments, docs, fixtures or config. Use
  obvious placeholders (`EXAMPLE_USER`, `EXAMPLE_FILE_NAME`, `YOUR_API_KEY_HERE`, `com.example.*`).
- No secrets, tokens, `.env` files or credentials, ever. The app needs none.
- Prefer `localhost` over literal IP addresses. Example paths should be clearly artificial.
- Name variables for what they hold; avoid vague `env`-style names where a precise name exists.
  Do not rename genuine interfaces (`process.env`, `std::env`, `import.meta.env`) to dodge
  scanners.
- Test fixtures must be synthetic or carry a verified redistribution licence recorded in
  `fixtures/README.md`. Keep licence and attribution files (e.g.
  `public/samples/salamander/ATTRIBUTION.md`) intact. Check embedded MIDI text/meta events and
  binary asset metadata before adding files.
- Never commit logs, screenshots, coverage, `browser-data/`, `target/`, `dist/` or Playwright
  output. Throwaway verification scripts stay outside the repository.

## Working Rules

- Start with `git status --short` and preserve any existing user or agent changes. Do not revert
  unrelated work unless explicitly asked.
- Prefer focused vertical slices over broad refactors. Each slice should leave the app buildable
  and testable in browser mode.
- Keep imported Rust DTOs immutable from the frontend perspective. Manual correction state stays
  derived from the imported project unless a task explicitly changes that model.
- Preserve the user workflow order: import MIDI, inspect/select notes, reassign voices, export
  corrected MIDI, then verify by reimporting when persistence is involved.
- Use existing project patterns before adding new abstractions.
- Do not claim success without command evidence, and distinguish what was verified from what is
  assumed (for example, Linux behaviour verified on Windows is an assumption).
- Do not expand feature scope during maintenance or portability work.

## Code Map

- `src/`: React frontend.
- `src/platform/`: the host boundary. `runtime.ts` detects Tauri vs browser
  (`__TAURI_INTERNALS__`), `backend.ts` sends every command over Tauri IPC or
  `POST /api/invoke/<command>`, `files.ts` turns native dialogs into browser
  file-picker uploads and downloads, `dialogs.ts` confirms via Tauri or `window.confirm`.
  Feature code must go through these modules, never `@tauri-apps/*` directly.
- `src/lib/tauri/commands.ts`: typed wrappers for every backend command (name kept for
  history; it is host-neutral and calls `invokeBackend`).
- `src/app/App.tsx`: main import, correction, and export flow.
- `src/features/piano-roll/drawPianoRoll.ts`: canvas rendering.
- `src/features/piano-roll/PianoRoll.tsx`: the shared piano/voice-lane canvas controller for
  click/Shift/marquee selection, context and smart actions, Pencil/Brush/Lasso/Wand painting,
  audition, ruler gestures, pointer cancellation, and canvas lifecycle. View differences come from
  bound geometry/capabilities rather than forked handlers. Exports
  `InteractionMode = "select" | "paint" | "range" | "repair"`.
- `src/features/piano-roll/viewGeometry.ts`: canonical M15 geometry/capability seam. It binds the
  active gutter, note rectangles, point/rectangle/brush/lasso queries, reveal targets, and optional
  lane rows while requiring callers to pass the authorized `MidiNote[]` query set explicitly.
- `src/features/piano-roll/laneViewport.ts`: pure dense-lane viewport math: 36px minimum rows,
  content height, scroll clamping, visible row ranges, and reveal targets. Lane scroll is pane UI
  state, never editor document state.
- `src/features/piano-roll/viewportWindow.ts`: pure pan/zoom math
  (`ViewportWindow` = zoom level + raw pan position, resolved against a
  project's `durationTicks` into a concrete clamped tick range via
  `visibleTickRange`). `zoomAt` keeps an anchor tick stationary on screen;
  `panToReveal` pans (never zooms) to bring a tick range into view with a
  10% margin. Kept separate from `PianoRoll.tsx` for the same
  unit-testability reason as `selection.ts`/`paint.ts`.
- `src/features/piano-roll/paint.ts`: pure `shouldPaintNote` predicate used
  by `PianoRoll.tsx`'s paint-stroke logic (kept separate for the same
  unit-testability reason as `selection.ts`).
- `src/features/piano-roll/paintBrush.ts`: paint-tool definitions and compatibility helpers —
  `PaintTool = "pencil" | "brush" | "lasso" | "wand"`, capability lookup, brush-radius
  constants/clamp/step, and legacy piano wrappers. Canonical capsule/lasso queries now live in and
  consume the active `viewGeometry.ts` binding.
- `src/features/piano-roll/paintOverlay.ts`: canvas drawing for the
  paint-cursor overlay (voice-colored brush ring, pencil crosshair, lasso
  marching-ants path, wand sparkle, brush-size HUD). Thin canvas glue,
  untested — same category as `drawPianoRoll.ts`'s draw calls.
- `src/features/piano-roll/smartSelect.ts`: pure musical (tick/pitch
  space) smart selection — `selectCluster` and its three
  `ClusterAlignment` families within a 32nd-note boundary tolerance
  (`chord` both boundaries, `onset` start only, `release` end only; the
  named wrappers `selectChord`/`selectOnsetCluster`/`selectReleaseCluster`
  are thin), `selectTopLine`/`selectBottomLine` (skyline sweep: the
  highest/lowest sounding note per boundary segment), and `selectPhrase`
  (the wand's flood fill over time-adjacent, pitch-near notes; reach
  constants/clamp). Behind the double-click gestures, the right-click
  context menu, and the wand paint tool.
- `src/features/piano-roll/selectionLadder.ts`: the expand/contract rungs — chord, onset/release
  cluster, arpeggio figure, phrase, bar, repeat group, voice, all. Computes no new kind of object;
  every rung calls a selector that exists for its own sake elsewhere.
- `src/features/piano-roll/paintMask.ts`: which notes a stroke may alter, independent of what it
  covers, plus the cursor-badge string. Every paint tool routes its reached notes through
  `partitionForPaint`, so protection cannot depend on which tool is selected.
- `src/features/piano-roll/followLine.ts`: the follow brush's walk — one connected melodic line
  through an anchor, bounded by the stroke's tick window. Shares `smartSelect`'s
  `notesAreConnected` with the wand; the difference is that the wand floods every connected note
  while this picks one continuation per step.
- `src/features/piano-roll/voiceThreads.ts`: pure segment building for the voice-thread overlay —
  each voice's notes joined in time order, with runs of consecutive arpeggio-figure members
  collapsed to a single straight segment. Geometry-free; `drawPianoRoll` turns segments into
  lines.
- `src/features/piano-roll/hitTest.ts`: piano-roll point and rectangle hit
  testing.
- `src/domain/midi/scopedResolve.ts`: turns a selection into a lock set that confines a re-run to
  that region — everything outside is pinned to what it already is. No second solver; scoping is
  expressed entirely as locking.
- `src/domain/midi/assignmentEvidence.ts`: the observable musical features behind a note's voice
  — pitch distance, gap, channel match, register fit, crossings — for its current voice and every
  alternative. Mirrors the Rust cost model's feature set but applies **no weights**, and must
  never be presented as the separator's own scores. See the changelog entry.
- `src/domain/midi/assignmentRules.ts`: the ordered predicate → voice cascade, first match wins,
  with per-rule match counts and shadowed-rule detection. Generalises `rangeRules.ts`'s single
  pitch predicate; deliberately reuses that module's precedence rather than adding its own.
- `src/domain/midi/barGrid.ts`: bar boundaries from the time-signature map. The first place in
  the app that needs the notion of a measure — playback works in ticks and seconds, and the roll
  draws gridlines per beat.
- `src/domain/midi/repeatGroups.ts`: bars whose note content is literally identical, and the
  propagation of a correction from one copy to the others. The content hash deliberately
  excludes `voiceId`.
- `src/domain/midi/disagreementMap.ts`: pure comparison of the current assignment against a
  second separator run, reporting only the notes the two place differently. Voice ids are never
  compared directly — `voiceCorrespondence` matches the two runs' voices by note overlap first,
  and the proposal is translated back into this side's id space.
- `src/domain/midi/arpeggioFigures.ts`: pure detection of the chiptune fake-chord idiom — a
  single channel cycling through 2-4 pitches — plus `describeChord` for the implied harmony.
  Groups by `(sourceTrackIndex, channel)` first, since only within a channel does "these notes
  never overlap" evidence a single line. Deliberately tuned to prefer false negatives; see the
  changelog entry for why.
- `src/domain/midi/noteEdits.ts`, `noteTransforms.ts`, and `noteContentDiff.ts`: sparse content
  correction state, semantic transformations, and same-lineage content diffs. Do not mutate base
  `MidiProject.notes` or introduce a second materialization path.
- `src/features/piano-roll/noteRepairGrid.ts`, `noteRepairGeometry.ts`, and
  `noteRepairGesture.ts`: local snap preferences plus pure, currently mostly-unwired repair hit
  geometry and ordered pointer-intent resolution for C2/C3.
- `src/features/piano-roll/selection.ts`: pure selection-state resolution for
  click/shift-click/marquee gestures (kept separate from PianoRoll so it's
  unit-testable without a DOM/canvas).
- `src/domain/midi/voiceAssignments.ts`: applies the note-id-to-voice-id
  override map onto imported notes (does not own voice list/order/labels).
- `src/domain/midi/voiceManagement.ts`: voice list construction
  (`buildVoiceList`), new-voice id allocation (`nextVoiceId`), and
  voice-merge override patches (`mergeVoiceOverrides`). Voice identity/order/
  labels are corrigible state owned by `App.tsx`, independent of whatever
  the heuristic originally produced.
- `crates/voice-engine/src/midi/parser.rs`: MIDI import and owned DTO conversion.
- `crates/voice-engine/src/midi/voice_assignment.rs`: deterministic voice assignment and
  voice summary logic.
- `crates/voice-engine/src/midi/exporter.rs`: corrected MIDI export.
- `crates/voice-engine/src/operations/`: host-agnostic entry points, one per frontend command
  (`midi.rs`: import, compare, export + round-trip verification, re-run, evaluate;
  `session.rs`: `.cvsproj` save/load and recent sessions under a host-supplied state directory;
  `recovery.rs`: slot-per-session crash recovery with atomic writes, a previous generation, a
  content hash, discard marks and retention). Both hosts call exactly these functions.
- `src/features/session/`: `sessionAutosave.ts` (pure quiet-period/maximum-interval policy),
  `recoveryWriter.ts` (one queue for every recovery write, discard and removal),
  `useSessionRecovery.ts` (the autosave hook: slots, status, retry, hand-off on import/open) and
  `RecoveryUi.tsx` (status indicator and recovery panel). Guarantees and failure modes:
  `docs/session-recovery.md`.
- `src/app/editor/describeEditorCommand.ts`: fallback history labels for every editor command;
  `editorHistory.ts` keeps a label plus the selection before and after each entry beside the
  snapshots. `src/features/extraction/historyLabels.ts` writes the musical labels ("Extract 43
  notes to Bass"). Rules for state, history, keyboard and ownership:
  `docs/interaction-architecture.md`.
- `src/app/keyboard/shortcutReference.ts`: renders `docs/keyboard-shortcuts.md` from the command
  registry (`npm run docs:shortcuts` regenerates it; a test fails on drift) and reports chord
  conflicts via `findKeyboardConflicts`.
- `src-tauri/src/commands.rs`: thin `#[tauri::command]` wrappers over the engine operations (the
  only Tauri-specific Rust left, plus resolving the app-data folder for session state).
- `crates/browser-server/`: std-only localhost HTTP host for browser mode. `lib.rs` routes
  `POST /api/invoke/<command>` to the same engine operations, `workspace.rs` maps uploads/
  exports/sessions onto a sandboxed folder (workspace paths such as `uploads/<id>/song.mid`,
  never real paths), `http.rs` is a minimal HTTP/1.1 reader/writer. Loopback-only, rejects
  non-local `Host`/`Origin`. `tests/http_round_trip.rs` drives it over real TCP.
- `fixtures/`: test MIDI fixtures (one synthetic, two CC0; provenance in `fixtures/README.md`).
- `crates/voice-engine/src/midi/model.rs`: DTOs, including `AssignmentReason` and
  `SeparationSummaryDto` (per-note and per-project confidence diagnostics).
- `src/domain/midi/midiProject.ts`: also holds `formatSeparationSummary` and
  the single frontend `LOW_CONFIDENCE_THRESHOLD` constant (mirrors the Rust
  one; both `drawPianoRoll.ts`'s dashed-outline cue and
  `reviewQueue.ts`'s flagged-note queue read this one constant so they never
  disagree on what counts as "flagged").
- `src/domain/midi/reviewQueue.ts`: `buildFlaggedNoteQueue` (time-sorted
  low-confidence notes) and `findNextFlaggedNoteId` (pure, wraps-around
  stepping logic for review mode — kept separate from `App.tsx` so it's
  unit-testable without React).
- `src/domain/midi/voiceConflicts.ts`: same-voice overlap detection,
  conflict note-id collection for the canvas cue, and wrap-around conflict
  stepping for the **Next overlap** action. Percussion is intentionally
  excluded.
- `src/domain/midi/smartFixSuggestions.ts`: pure advisory correction
  suggestions for low-confidence clusters, tiny voices, and phrase splits.
  App actions still flow through the normal undoable assignment/merge paths.
- `crates/voice-engine/src/midi/voice_assignment.rs`: also exports
  `assign_heuristic_voices_with_locks` (locked-note-aware re-run, used by
  the `reassign_voices` Tauri command) and the private `allocate_new_voice_id`
  collision-avoiding id allocator it depends on.
- `src/domain/midi/voiceManagement.ts`: also holds `mergeVoiceOrder`
  (append-only: folds brand-new voice ids into `voiceOrder` for
  incremental corrections that never remove notes from a voice
  wholesale) and `reconcileVoiceOrderAfterReassign` (used only after
  "re-run separation": same append behavior, but also drops any voice
  id no note is assigned to anymore, since a full re-run decides the
  entire voice structure fresh and a no-longer-used id shouldn't
  linger in the legend as an empty row).
- `src/app/editorHistory.ts`: pure full-snapshot undo/redo stack
  (`createEditorHistory`, `pushHistory`, `undoHistory`, `redoHistory`) over
  `{ voiceOverrides, voiceOrder, voiceLabels }`. Kept separate from `App.tsx`
  so the stack-manipulation logic is unit-testable without React.
- `src/domain/midi/tempoMap.ts`: pure tick/seconds conversion
  (`buildTempoMap`, `tickToSeconds`, `secondsToTick`) — a piecewise-linear
  map built from a project's `tempoChanges`, defaulting to 120 BPM if none
  exists at tick 0. Used by both the time readout and playback scheduling.
- `src/features/playback/auditionMode.ts`: selection auditioning (W1.2) — `AuditionMode`
  (`normal | selected | exclude`) and the single predicate behind N, N ∩ S and N − S. A transient
  listening state owned by `ExtractionWorkspace`, never document state. `usePlaybackEngine` takes
  it as a third argument and reads it through a ref; `PlaybackEngine.setAudible` re-decides
  audibility of the running schedule in place (per-note nodes, fade-out cuts, mid-note entry).
  Keys `I`/`O` in the Part extraction group. Design: `docs/superpowers/specs/2026-12-20-selection-audition-design.md`.
- `src/features/playback/transport.ts`: the transport's state and decisions, outside React (start,
  pause, stop, starting position, seeking out of a loop, starts waiting for piano samples).
  `usePlaybackEngine.ts` is its React view. `transportPreference.ts`: what Space does at the end of
  playback, an application preference in local storage. W3.1.
- `src/features/extraction/passageLoop.ts` (pure: loop shapes, snapping, fit to a selection, speeds),
  `PassageRuler.tsx` (the ruler with the loop's gestures, shown on the arrangement and the roll) and `LoopControls.tsx`: W3 passage looping.
  `App.tsx` owns the one loop. `usePopupMenu.ts` is the shared popup-menu behaviour.
- `src/features/playback/playbackEngine.ts` schedules in score seconds from one anchor, loops
  included. `update` applies any change to a running transport; never restart to apply one.
  `fakeAudioContext.ts` is the controllable clock for its tests; `playbackRandom.test.ts` compares
  random sessions with an independent model. `e2e-browser/audioLog.ts` does so in a real browser.
- `src/features/playback/`: the playback feature, frontend-only (Web Audio,
  no Rust/Tauri involvement). Pure and unit-tested: `frequency.ts`
  (`midiPitchToFrequency`), `scheduledNotes.ts` (`buildScheduledNotes` —
  the only function that decides what should play: filters notes already
  past the resume point, truncates a mid-note resume instead of skipping
  or mistiming it, filters to a soloed voice, picks a waveform per voice
  via `drawPianoRoll.ts`'s exported `voiceColorIndex` so a voice sounds
  consistent with how it looks), `formatPlaybackTime.ts`, and
  `pianoSampler.ts`'s pitch math (`nearestSamplePitch`,
  `sampleFileForPitch` — maps any MIDI pitch to the closest of the 30
  bundled Salamander piano samples in `public/samples/salamander/`,
  sampled every minor third A0-C8 so playback-rate shifting never exceeds
  1.5 semitones). Thin and untested (real audio I/O, same category as
  `PianoRoll.tsx`'s pointer-event glue): `pianoSampler.ts`'s
  `PianoSampler` class (fetch + decodeAudioData cache, retry-safe on
  failure), `playbackEngine.ts` (a small `PlaybackEngine` class wrapping
  one `AudioContext`; `play(notes, instrument)` keeps a three-second
  lookahead window of notes as audio nodes, topped up every 250 ms, each
  either an oscillator+gain pair — chiptune — or an
  `AudioBufferSourceNode` playing the nearest piano sample through a
  shared `DynamicsCompressorNode` bus — piano — and tracks the scheduled
  ones so `stop()` can immediately silence everything including notes
  scheduled in the future (scheduling the whole piece up front cost
  ~400 ms at 20k notes); `prepare(instrument)` resolves once the piano sample set
  is loaded, and `play` falls back to chiptune synthesis if loading
  failed) and `usePlaybackEngine.ts` (the React
  hook showing a `Transport`; the playhead is polled every 50ms rather than via
  `requestAnimationFrame` — simpler and sufficient at this update rate).
- Musical tools in the reconstruction workspace, all in `src/features/extraction/`. Usage: `docs/musical-tools.md`;
  what is exposed where: `docs/capability-inventory.md` (update it when a tool is added or moved).
  Selecting: `selectionTool.ts` (roll tools, combinations), `musicalObjects.ts` (chord to repeats, one or many
  seeds), `partLadder.ts`, `noteRule.ts` are pure; `useSelectionTools.ts` holds their state, shown by
  `SelectionToolbox.tsx`, `SelectMenu.tsx`, `RuleStrip.tsx`. Finding: `useStructures.ts` runs the Lab's
  `AnalysisController`, `musicalStructures.ts` arranges results, `structureAnnotations.ts` and
  `drawAnnotations.ts` mark the roll, `StructurePanel.tsx`. Suggesting: `partSuggestions.ts` (unassigned notes
  only), `useSuggestions.ts`, `SuggestionPanel.tsx`. Rating and experiments: `toolLog.ts`, `useToolLog.ts`,
  `RatingBar.tsx`, `ExperimentPanel.tsx`, `useRepeatCompare.ts`, `scaleSteps.ts`.
- `src/features/sculpting/` (experimental, behind the Evaluate panel's switch): previews that change notes only
  when applied. `pinnedStretch.ts` (pure: anchors, holds, limits, resulting times), `sculptSession.ts`
  (steps and validity, for any such tool), `useStretchTool.ts` (preview, original, loop, keys),
  `StretchOverlay.tsx`, `StretchStrip.tsx`. Applied by the `setNoteTimes` command, all notes or none. A
  proposal must never reach the document, autosave or export. Usage and reuse: `docs/musical-sculpting.md`.
- `crates/voice-engine/src/midi/repeat_compare.rs`, `operations/repeats.rs`: experimental comparison of
  repeated passages (`compare_repeats` on both hosts). It reports differences and never a verdict.
- `src/domain/midi/partExtraction.ts`, `noteOwnership.ts`: musician-confirmed destination tracks, a
  layer beside voices that holds track metadata and note ids only. Never store note content or
  unconfirmed suggestions in it. Read `docs/part-extraction.md` before changing it.
- `src/features/extraction/`: the reconstruction workspace. `timeline.ts` (shared time axis and
  bar grid) and `extractionView.ts` (visibility, playback choice, selection) are pure.
  `ReconstructionEditorControls.tsx` presents the contextual destination and selection actions.
  `ExtractionWorkspace.tsx` coordinates the arrangement/roll, resizable pattern dock, transport,
  and view state. `App.tsx` retains the current import's viewport and playhead over editor visits.
  `ArrangementPane.tsx`, `ExtractionRoll.tsx` and `drawExtraction.ts` implement the canvases.
  `extractionTestMaterial.ts` generates test music and has an independent MIDI reader.
  `lengthSplit.ts` (pure) and `LengthSplitStrip.tsx` narrow a selection to its long or short notes;
  a selection aid only, never a separator heuristic. `refineSelection.ts` (pure) and
  `RefineStrip.tsx` generalise it: pitch/velocity range, top/bottom note per onset group, same-pitch
  overlaps, invert. W2 note editing: `noteEditing.ts` (pure snap, move/resize/draw/join/split
  planning and overlap reports), the edit gestures in `ExtractionRoll.tsx`, `NoteInspector.tsx`, and
  the `compound` editor command so one gesture is one undo entry. Usage:
  `docs/reconstruction-workspace.md#editing-notes-w2`. W2.5: `trackFocus.ts` (pure: entering,
  switching and leaving the focused view of one track, and what leaving restores), `MoveToMenu.tsx`
  (give a selection to any owner), and `selectionModes`/`marqueeEffect`/`resolveFocusContents` in
  `extractionView.ts`. Focus and ghost notes are view state only. Usage:
  `docs/reconstruction-workspace.md#refining-a-part-w25`.
- `crates/voice-engine/src/midi/patterns.rs`, `operations/patterns.rs`:
  musician-seeded point-set retrieval over the Rust timeline. Both hosts expose
  the bounded read-only operation. `src/domain/midi/patternProposals.ts` binds
  advisory ID correspondences to their immutable snapshot and rechecks ownership
  preconditions. `src/features/extraction/PatternPanel.tsx` presents the transient
  results, while acceptance uses the ordinary guarded extraction command.
  See `docs/pattern-discovery.md` for E2 evidence and limitations.
- `src/domain/midi/tonality.ts`, `harmonyState.ts`, `chromaticReview.ts`, `harmonyReading.ts` (H1, all
  pure): scales as 12-bit sets, the undoable harmony layer (declaration, regions, intentional marks,
  chord names), grouping of notes outside the scale, and chord DTOs. In `src/features/extraction/`:
  `TonalityPanel.tsx`, `ChromaticReviewPanel.tsx`, `HarmonyLane.tsx`, `ChordDetails.tsx`, `Popover.tsx`,
  and `harmonyReader.ts` (debounced, single flight, refuses stale answers). Saved through
  `src/features/session/harmonyPersistence.ts`. Declared, inferred and written keys must stay distinct,
  and no harmony code may change a note. Usage: `docs/reconstruction-workspace.md#harmonic-guidance-h1`.
- `crates/voice-engine/src/midi/harmony/reading.rs`, `operations/harmony.rs`: the chord reader behind
  the lane (`read_harmony` on both hosts), separate from M4. Evidence: `docs/chord-reading.md`.
- `src/domain/audio/referenceAlignment.ts` (W4, pure): the one mapping from score seconds to recording
  seconds, by offset or sync points. `src/features/reference-audio/`: `referenceLoader.ts` (state of the
  recording outside React; every load is numbered so a late one changes nothing), `referenceLink.ts` (what a
  session keeps, never audio), `referenceVoice.ts` (schedules the recording from the playback engine's
  anchor), `timeStretch.ts` with `stretchWorker.ts` (pitch-true speeds), `recordingAnalysis.ts` (peaks,
  attacks), `monitor.ts` (levels), and the UI: `useRecordingWorkspace.ts`, `RecordingControls.tsx`,
  `WaveformLane.tsx`, `AlignStrip.tsx`. A new `ReferenceSource` object means a new recording or alignment,
  so memoize it. MIDI edits must not touch the recording's schedule, nor listening changes the MIDI's.
  Rust side: `operations/reference_audio.rs`. Usage and evidence: `docs/reference-audio.md`.
- `crates/voice-engine/src/midi/control_events.rs`: non-note channel messages, kept verbatim per
  source track. Only the parts export writes them; `App.tsx` drops them for the voices export.
- `e2e/`: permanent Playwright end-to-end suite (`*.e2e.ts`, run via
  `npm run test:e2e`; config at repo-root `playwright.config.ts`, `testDir:
"./e2e"`/`testMatch: "**/*.e2e.ts"` so vitest's own default `*.spec.ts`/
  `*.test.ts` glob never picks these files up). `e2e/fixtures/tauriMock.ts`
  is the reusable version of the faked-Tauri-IPC pattern every prior manual
  verification pass rewrote from scratch as a throwaway script:
  `installFakeTauri(page, { importedProject, reassign? })` fakes
  `window.__TAURI_INTERNALS__.invoke` (`backend_status`, `import_midi`,
  `export_midi`, `plugin:dialog|open`/`|save`, `plugin:event|listen`/
  `|unlisten`) plus `__TAURI_EVENT_PLUGIN_INTERNALS__`; the optional
  `reassign` callback is wired through `page.exposeFunction` (not baked
  into the injected script string) so each spec can express its "Re-run
  separation" fixture behavior as an ordinary typed Node closure. Also
  exports `note`/`voice`/`buildFixtureProject` builders mirroring the
  `MidiNote`/`MidiVoice`/`MidiProject` shapes. `playwright.config.ts`'s
  `webServer` reuses an already-running `npm run tauri dev`/`npm run dev` on
  port 1420 locally (`reuseExistingServer: !process.env.CI`) and starts
  one fresh in CI. Same standing limitation as every manual pass before
  it: no `tauri-driver`/WebDriver is configured, so these tests exercise
  the real frontend bundle and its wiring, not the native window, file
  dialog, or actual Rust IPC.
- `e2e-browser/`: the unmocked Playwright suite (`npm run test:browser`,
  `playwright.browser.config.ts`). Serves the built `dist/` from the real browser server on
  port 1431 with a throwaway workspace; every test aborts and fails on any non-`localhost`
  request and on uncaught page errors, and Chromium runs with `--disable-gpu`.
- `native-e2e/`: opt-in, **Windows-only** WebdriverIO harness for the real Tauri binary. It has
  its own `package.json`/lockfile because its driver packages download binaries at install
  time; it is deliberately not part of the default install.
- `scripts/`: `browser-dev.mjs` (server + Vite with `/api` proxy) and `browser-e2e-server.mjs`.
- `docs/MANUAL_TEST_CASES.md`: the manual acceptance checklist.
- `docs/history/`: completed plans, brainstorms and the full progress log. Historical records;
  their status lines and commands reflect the time they were written.

## Status

All planned features through the note-repair extension are implemented and covered by
automated tests: the original correction workflow (multi-select, voice management, confidence,
review, paint, locked re-run, undo/redo, pan/zoom, playback), snapshots and diff, A/B editing and
split comparison, keyboard commands, voice-lane editing parity (Feature 6), content-based note
matching (Feature 7), cross-import diffing (Feature 8), export round-trip verification
(Feature 9), session persistence, the manual-assignment UX slices, and note repair (A1-E2).

Interactive part extraction (E1), musician-seeded pattern discovery (E2), W1 reconstruction
workspace navigation/layout, and W2 integrated note editing with its interaction foundations
(crash recovery, labelled undo restoring the selection, selection refinement, lookahead playback),
W2.5 workflow refinement (ownership moves, subtractive selection, track focus, ghost notes) and W3
passage listening (loops, live changes while playing, slow auditioning) with its W3.1 refinements
(same-pitch selection, plain arrow editing, return-to-start, roll ruler) are implemented, as is H1
assisted harmonic reconstruction (declared keys, chromatic review, harmony lane) and W4 synchronized
reference audio (`docs/reference-audio.md`). The musical tool integration (`docs/musical-tools.md`) made the
selection tools, analysis and suggestions usable there. Pinned time stretching (`docs/musical-sculpting.md`)
is an opt-in experiment awaiting a musician's evaluation. The current priority is the W1–W6 manual-workflow programme in
`docs/research/DEVELOPMENT-ROADMAP.md`; a musician's rated use of the musical tools, W4 and H1, then W5, is next. E3–E5 remain
proposed and are paused while manual workflow maturity is prioritized.

Outstanding acceptance for implemented milestones is manual, recorded in `docs/MANUAL_TEST_CASES.md`: the
Feature 6 audio/ergonomics pass, Feature 8/9 native "D2" evidence, the note-repair manual
pass, the part extraction pass, E2 pattern discovery, W1 reconstruction workspace, W2 with
native-window crash recovery, W2.5, W3, W3.1, H1, W4, the musical tools and stretch time. These need a person (listening to audio, a real native window) and cannot be claimed from
automation.

Browser mode was added during the offline-portability preparation: the engine was split into
`crates/voice-engine`, the browser server and `src/platform/` were added, pnpm was replaced by
npm, and the WebdriverIO harness was moved to `native-e2e/` as an opt-in package.

## Architecture Invariants

- Ticks are the canonical timing coordinate. Do not convert core MIDI state to seconds unless the
  task is display or playback specific.
- Rust parses borrowed `midly` data into owned DTOs before crossing any host boundary.
- Voice assignment must be deterministic. If note ordering changes, add tests that prove the
  resulting voice IDs are stable.
- Manual voice corrections affect the derived project used for display and export, not the
  original imported project.
- Export writes a format-1 SMF with a conductor track and one note track per voice.
- If export persistence is touched, verify that exporting and reimporting keeps corrected voice
  assignments (`npm run test:browser` covers this end to end).
- Host parity: the engine is the single implementation. Never re-implement parsing, separation,
  matching or export in TypeScript or in a host; hosts only adapt arguments and file access.
- The browser server only serves loopback clients and only touches files inside its workspace.

## Verification Commands

Install (clean, from the lockfile):

```sh
npm ci
```

Frontend:

```sh
npm run lint
npm run format:check
npm test            # Vitest unit tests
npm run build       # tsc + production Vite build
npm run test:e2e    # Playwright, frontend wiring against a mocked Tauri IPC (starts Vite)
npm run test:browser  # Playwright, real browser mode: built app + real Rust engine, offline, no GPU
```

Rust engine and browser server (no Tauri needed):

```sh
npm run rust:fmt
npm run rust:clippy
npm run rust:test
```

Running the app:

```sh
npm run browser       # build + serve at http://localhost:1430/
npm run browser:dev   # hot reload at http://localhost:1420/ (server on 1430 behind a Vite proxy)
```

Native desktop only (needs the platform's webview toolkit; not available in the restricted
workspace):

```sh
npm run native:fmt
npm run native:clippy
npm run tauri dev
npm --prefix native-e2e ci && npm run test:native:e2e   # Windows + WebView2 only
```

`npm run verify` runs lint, format check, unit tests, build and the Rust gates. Playwright needs
a Chromium the workspace already provides; set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to use a system
Chrome/Chromium binary instead of Playwright's cached browser.

Record which checks passed in the handoff or final response. If a check cannot run, state why.

## Handoff Notes

When leaving work for another agent, include: the user-facing goal; files changed; commands run
and results; manual verification still needed; and known limitations or deliberate tradeoffs.
Add a dated entry to `docs/history/PROGRESS_LOG.md` for significant work. Keep handoffs factual.
