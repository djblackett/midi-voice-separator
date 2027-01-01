# Progress log (historical)

This is the implementation history that used to live in `agents.md`, moved here
verbatim so the agent instructions stay short. Entries are records of what was
done and verified **at the time**: they name the package manager, file paths and
test counts of that moment (for example `pnpm test`, `src-tauri/src/midi/...`).
Since then the project switched to npm and the Rust engine moved to
`crates/voice-engine/` (see `agents.md`). Do not "fix" old entries to match the
current layout; add new history at the end instead.

The active-plan text below is the last version that appeared in `agents.md`
before the move.

## Active plan as of the move

Feature 6 (voice-lane editing parity) is automated-complete at `71d3ee6`: the full serial Chromium
suite passes 108/108, with unit, lint, build, and targeted formatting gates green. The manual
audio/ergonomics pass remains the only Feature 6 acceptance requirement. Feature 7 is complete
through its D1 downstream-contract boundary (`CONTENT_BASED_NOTE_MATCHING_PLAN.md`): canonical
rational atoms, strict and conservative policies, coverage/ambiguity gates, a same-document
adapter, fixtures, and proof that only trusted pairs can feed cross-import evidence.

Feature 8 has completed phases 0.1--D1
(`CROSS_IMPORT_DIFFING_PLAN.md`): immutable `ReferenceDocument` ownership, pair-driven voice
correspondence, a side-qualified diff, `compare_external_midi`, a revision-guarded controller, and
read-only projection. C2 wires the chooser and guarded external-reference lifecycle around the
materialized current editor; C3 presents policy/version, coverage, and side-qualified diagnostics
without publishing a claim for incomparable input; C4 renders immutable current/reference/diff
panes with side-qualified overlays and blocks reference-side mutations. The existing local-ID
snapshot/A–B diff remains unchanged. The user authorized implementation before Feature 6 manual
acceptance, but that acceptance and Feature 8 D2 native/manual evidence remain unclaimed. Feature
9 has completed through C3 (`EXPORT_ROUNDTRIP_VERIFICATION_PLAN.md`): the revision-scoped result
now renders concise, application-model-only verification details and replaces the pre-export
manual-reimport reminder for that exact revision without disabling export for an inconclusive
report. Feature 9 D1 browser coverage now covers every verdict and stale-state removal. The native
WebView bridge additionally proves real export verification plus comparable/unrelated external
comparison IPC; Feature 8/9 D2 manual evidence remains.

The post-master-plan lightweight Note Repair extension (`NOTE_REPAIR_PLAN.md`) is **implemented
through E2**; only its manual acceptance pass remains. A1-A4 and B1-B3: immutable base notes use a
sparse `noteEdits` layer in `EditorDocument`; all display/playback/rerun/export projections
materialize that layer; and the piano-only Repair mode exposes snap-aware, undoable
keyboard/button transpose, nudge, resize, and delete actions. C1-C3: selected piano notes move or
resize through transient, snapped previews that commit once on release and cancel on editor-state
transitions. D1-D3: an Edit/Draw sub-tool split, drawn notes with externally allocated IDs and
inherited channel/velocity defaults, and an exact velocity inspector. E1 adds the cross-consumer
regression (`noteRepairDownstream.test.ts`) plus the native drawn-note export proof.

Keep note edits on the one materializer/command path, and preserve Repair's explicit exit before
Voice lanes. Repair stays a correction workflow, not a DAW: no velocity lane, no controller
editing, and no editing in the lane view.

## Progress Log

- **Phase 1 (multi-select + bulk reassignment) — done.** Selection state in
  `App.tsx` changed from a single `selectedNoteId` to a
  `selectedNoteIds: ReadonlySet<string>`. `PianoRoll.tsx` now resolves
  click / shift-click / marquee-drag / shift-marquee gestures into a next
  selection set via the new pure `resolveSelection` helper in `selection.ts`,
  using pointer capture so a marquee drag tracks correctly even if the
  pointer leaves the canvas. `hitTest.ts` gained
  `hitTestPianoRollNotesInRect` for the marquee's rectangle-intersection
  test. `drawPianoRoll.ts` now takes a `selectedNoteIds` set (was a single
  id) and an optional `marqueeRect` to draw the in-progress selection
  rectangle. The `1`-`9` voice-reassignment shortcut now applies to every
  selected note instead of just one. Added
  `formatSelectionSummary` to `midiProject.ts` for the multi-select detail
  panel.
  - Verified: `pnpm test` (38/38 passing, including new
    `hitTest.test.ts` rect cases and new `selection.test.ts`), `pnpm lint`,
    `pnpm format:check`, `pnpm build`, `pnpm rust:check` (untouched, still
    clean).
  - Not yet verified: manual `pnpm tauri dev` click-through (no live desktop
    session run in this pass — do this before considering Phase 1 fully
    closed).

- **Phase 2 (voice management primitives) — done.** Voice identity is no
  longer purely derived from `project.voices`. `App.tsx` now owns
  `voiceOrder: string[]` (seeded from the import, reset on each new import)
  and `voiceLabels: Record<string, string>` alongside the existing
  `voiceOverrides`. `displayedProject.voices` is built by the new
  `buildVoiceList(voiceOrder, voiceLabels, notes)` in `voiceManagement.ts`
  instead of the old `recomputeVoiceSummaries` (removed from
  `voiceAssignments.ts`, which now only patches note `voiceId`s — see its
  narrowed responsibility above). The voice legend in `App.tsx` is now
  interactive: "+ New voice" (`nextVoiceId` + optional immediate assignment
  of the current selection), inline rename (text input bound to
  `voiceLabels`), per-voice "Merge into..." `<select>` (uses
  `mergeVoiceOverrides` then drops the source id from `voiceOrder`), a Solo
  toggle (`soloVoiceId`, threaded through `PianoRoll` to `drawPianoRoll`,
  which dims non-solo notes via `globalAlpha`), and ▲/▼ reorder buttons
  (voice order drives the `1`-`9` keymap, so reordering is exposed instead
  of drag-and-drop for simplicity/robustness per the plan). Clicking a
  voice's color swatch sets it active and also selects every note currently
  in that voice — a free "select all notes in this voice" shortcut ahead of
  Phase 5's paint mode.
  - Verified: `pnpm test` (44/44, including new `voiceManagement.test.ts`
    and a trimmed `voiceAssignments.test.ts` whose voice-summary
    expectations moved to `voiceManagement.test.ts`), `pnpm lint`,
    `pnpm format:check`, `pnpm build`, `pnpm rust:check` (untouched, still
    clean).
  - Not yet verified: manual `pnpm tauri dev` click-through for create/
    rename/merge/solo/reorder.

- **Phase 3 (heuristic confidence scoring + reason codes) — done.**
  `assign_heuristic_voices` in `voice_assignment.rs` no longer picks purely
  by nearest prior pitch; it now scores every compatible (non-overlapping)
  voice with a small weighted cost — pitch distance, a silence-gap penalty
  normalized over `GAP_NORMALIZATION_TICKS`, and a `CHANNEL_CONTINUITY_BONUS`
  that rewards reusing a voice whose last note shared the new note's MIDI
  channel (signal the old heuristic ignored entirely). Confidence is derived
  from the cost gap between the winner and the runner-up
  (`CONFIDENCE_SCALE`-normalized, clamped to `[0,1]`); a forced new voice
  (no compatible candidate) or a single forced candidate is confidence
  `1.0`. Each note now carries `assignment_confidence: f32` and
  `assignment_reason: AssignmentReason` (`Imported` | `ChannelContinuity` |
  `ClosestPitch` | `NewVoiceNoFit`) in `model.rs`. Notes from
  already-exported voice tracks get `Imported`/`1.0` directly in
  `parser.rs`'s `push_note` (never run through the cost model). A new
  `summarize_separation_quality` produces `SeparationSummaryDto`
  (`mean_confidence`, `low_confidence_note_count` below
  `LOW_CONFIDENCE_THRESHOLD = 0.5`, `voice_count`), attached to
  `MidiProjectDto.separation_summary` and computed once in `parse_midi_project`.
  **Note:** `MidiNoteDto`/`MidiProjectDto` dropped their `Eq` derive (kept
  `PartialEq`) since `f32` isn't `Eq` — confirmed nothing else needed `Eq`
  specifically. On the frontend, `midiProject.ts` mirrors these types and
  adds `formatSeparationSummary`; `App.tsx` shows it as a banner under the
  file-details section; `drawPianoRoll.ts` renders a dashed outline for any
  unselected note below `LOW_CONFIDENCE_THRESHOLD` (later centralized in
  `midiProject.ts` during Phase 4 — see below).
  - Verified: `pnpm rust:test` (27/27, including new tests for the channel-
    continuity bonus, a forced-tie confidence-zero case, and
    `summarize_separation_quality`), `cargo fmt --check`, `pnpm rust:check`,
    `pnpm rust:clippy` (`-D warnings`), `pnpm test` (48/48 — every TS fixture
    constructing a `MidiNote`/`MidiProject` literal was updated for the new
    required fields), `pnpm lint`, `pnpm format:check`, `pnpm build`.
  - Not yet verified: manual `pnpm tauri dev` pass to eyeball the confidence
    banner and dashed low-confidence outlines against a real dense MIDI file.

- **Phase 4 (flagged-note review mode) — done.** Centralized
  `LOW_CONFIDENCE_THRESHOLD` as a single exported constant in
  `midiProject.ts` (frontend source of truth for "is this note flagged");
  `drawPianoRoll.ts` now imports it instead of keeping its own copy. New
  `reviewQueue.ts` adds `buildFlaggedNoteQueue` (low-confidence notes sorted
  by `startTick`) and `findNextFlaggedNoteId`, a pure stepping function that
  jumps to the next/previous flagged note relative to the current
  selection's start tick, wrapping around at either end (so review mode is
  a continuous loop, not a dead-ended list) and falling back to the nearest
  flagged note if the current selection isn't itself flagged. `App.tsx`
  derives `flaggedNotes` via `useMemo`, wires `Tab` / `Shift+Tab` into the
  existing keydown handler (guarded by the same input-focus check as the
  other shortcuts; only intercepts Tab when there's at least one flagged
  note, so normal focus-traversal Tab behavior is untouched otherwise), and
  shows a "Review flagged notes (N)" button in the separation-summary
  banner that reuses the same stepping function.
  - **Known, deliberately accepted limitation:** the piano roll still has no
    pan/zoom — it always renders the full project duration compressed into
    the canvas width (`buildViewport` in `drawPianoRoll.ts`). Tab-stepping
    selects and highlights the flagged note correctly, but on a long file it
    may be a thin sliver rather than something scrolled into a comfortable
    view. This was called out in the plan as out of scope for this phase;
    treat it as a future "viewport pan/zoom" milestone, not a Phase 4 bug.
  - Verified: `pnpm test` (58/58, including new `reviewQueue.test.ts`
    covering empty-queue, no-selection, forward/backward stepping, wrap-
    around in both directions, and the not-itself-flagged fallback),
    `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm rust:check`
    (untouched, still clean).
  - Not yet verified: manual `pnpm tauri dev` pass to confirm Tab/Shift+Tab
    and the review button feel right against a real dense MIDI file with a
    long timeline (where the no-pan/zoom limitation above will be most
    visible).
  - Next: Phase 5 (paint mode).

- **Phase 5 (paint mode) — done.** `PianoRoll.tsx` now exports
  `InteractionMode = "select" | "paint"`. `App.tsx` owns `interactionMode`
  state (toggled by a "Paint mode: on/off" button in a new
  `.piano-roll-toolbar` above the canvas — a click toggle, not a held key,
  per the plan's reasoning that holding a key while dragging is unreliable
  across pointer devices) and reuses the existing `activeVoiceId` from
  Phase 2 as the paint "brush" voice. In paint mode, number keys `1`-`9` now
  set `activeVoiceId` instead of reassigning the selection (selection-based
  reassignment is meaningless in paint mode, since painting doesn't use the
  selection set at all).
  In `PianoRoll.tsx`, paint-mode pointer-down/move hit-tests the note under
  the cursor and accumulates touched ids into a `paintedNoteIdsRef: Map<noteId, voiceId>`
  — a ref, not React state, so a drag doesn't trigger a re-render per pixel.
  A new `redrawCanvas()` helper calls `drawPianoRoll` imperatively (reusing
  the already-computed `viewport`/`effectiveSelection`/etc. from the
  enclosing render) whenever a _new_ note is touched, giving a live color
  preview without going through React. The whole stroke is flushed as a
  single `onPaintNotes(noteIds[])` call on `pointerup`, so it becomes one
  undoable action once Phase 7 lands. `drawPianoRoll.ts` gained a
  `paintPreview: ReadonlyMap<string, string>` parameter; rendering now reads
  an `effectiveVoiceId = paintPreview.get(note.id) ?? note.voiceId` for fill/
  stroke color and solo-dimming (so painting into a soloed voice lights the
  note up immediately), while confidence/dashed-outline styling stays keyed
  to the note's real (unchanged) `assignmentConfidence`. New pure
  `shouldPaintNote` in `paint.ts` (note is in a different voice than the
  brush, and not already touched this stroke) keeps the only nontrivial
  paint logic unit-testable without a DOM/canvas, mirroring `selection.ts`.
  - Verified: `pnpm test` (61/61, including new `paint.test.ts`), `pnpm lint`,
    `pnpm format:check`, `pnpm build`, `pnpm rust:check` (untouched, still
    clean).
  - Not yet verified: manual `pnpm tauri dev` pass to confirm the click-drag
    paint gesture and live color preview feel right against a real dense
    MIDI file — this phase is the most interaction-heavy one so far and
    benefits most from an actual pointer-driven check.
  - Next: Phase 6 (locking + constrained re-run).

- **Phase 6 (locking + constrained re-run) — done.** No new "lock" state was
  added — per the plan, any note with an entry in `voiceOverrides` already
  _is_ the locked set (`Object.keys(voiceOverrides)`), so a re-run treats
  every manual correction (single, bulk, or paint) as a hard constraint
  automatically.
  Rust: `voice_assignment.rs`'s core loop was generalized into
  `assign_heuristic_voices_with_locks(notes, locked: &HashMap<String, String>)`;
  `assign_heuristic_voices` is now a thin wrapper calling it with an empty
  map (verified behaviorally identical via a new regression test). For each
  note, if `locked` has an entry, the note is pinned directly to that voice
  (confidence `1.0`, new `AssignmentReason::UserLocked`) and the voice's
  running pitch/channel/end-tick state is updated exactly like an unlocked
  assignment would — so unlocked neighbors still get pulled toward a
  manually corrected voice by the normal cost model. New voice ids for
  unlocked notes are no longer `format!("voice-{}", index+1)`; a new
  `allocate_new_voice_id` scans for the lowest-numbered `voice-N` not
  already in use _and_ not reserved by any locked id that hasn't been
  encountered yet in note order — necessary because a locked id can be an
  arbitrary existing `voice-N` (e.g. one the user created or merged into)
  that has nothing to do with creation order, so positional id generation
  could otherwise collide with a locked id before that locked note is ever
  reached in the time-ordered pass.
  New `#[tauri::command] reassign_voices(project: MidiProjectDto, locked: HashMap<String,String>) -> Result<MidiProjectDto, AppError>`
  in `commands/midi.rs` (registered in `lib.rs`'s `generate_handler!`) calls
  the locked variant and recomputes `separation_summary`; it takes and
  returns a whole `MidiProjectDto`, mirroring `export_midi`'s existing
  whole-project-DTO convention rather than introducing a new result type.
  Frontend: `commands.ts` gained a matching `reassignVoices` wrapper.
  `App.tsx`'s new "Re-run separation" button (next to "Review flagged
  notes" in the separation-summary banner) sends the _original_ unmodified
  `project.notes` plus the current `voiceOverrides` as `locked`, replaces
  `project` with the response, and folds any new voice ids the backend
  allocated into `voiceOrder` via the new `mergeVoiceOrder` (numeric, not
  lexicographic, sort) so they're visible in the legend instead of only
  rendering color-coded on the canvas with no legend entry.
  `voiceOverrides` is deliberately never cleared after a re-run — it must
  persist as the durable lock record so a _second_ re-run later still
  honors every correction made before the first one.
  **Deferred from the plan, intentionally:** the optional `max_voice_count`
  soft-cap parameter was not added — no UI need for it was established yet,
  and the plan listed it as optional.
  - Verified: `pnpm rust:test` (30/30, including new tests for a locked
    note pulling a nearby unlocked note, new-voice allocation avoiding a
    not-yet-encountered locked id, and the with-locks/without-locks
    equivalence regression), `cargo fmt --check`, `pnpm rust:check`,
    `pnpm rust:clippy -D warnings`, `pnpm test` (65/65, including new
    `commands.test.ts` and `voiceManagement.test.ts` cases), `pnpm lint`,
    `pnpm format:check`, `pnpm build`.
  - Not yet verified: manual `pnpm tauri dev` pass — particularly worth
    checking that re-running after several manual corrections across
    multiple voices doesn't visibly "fight" the user's prior corrections,
    and that the new-voice-in-legend behavior looks right after a re-run
    that needed an extra voice.
  - Next: Phase 7 (undo/redo) — the last phase in the plan.

- **Phase 7 (undo/redo) — done. All 7 plan phases are now complete.** New
  `src/app/editorHistory.ts` is a pure, capped (50-entry) full-snapshot
  undo/redo stack over `{ voiceOverrides, voiceOrder, voiceLabels }` —
  chosen over an operation-diff log because chiptune files are small enough
  (at most a few hundred notes) that snapshotting all three pieces of
  state per action is cheap, and it's much simpler to get right than
  diffing. `pushHistory` appends a snapshot and clears the redo stack (a
  new action invalidates whatever was undone); `undoHistory`/`redoHistory`
  swap the current state with the top of the past/future stack.
  `App.tsx` calls a new `pushHistorySnapshot()` (capturing the
  _pre-mutation_ state) at the start of every action that mutates one of
  the three tracked pieces of state: the keydown handler's bulk
  reassignment, `handleCreateVoice`, `handleMergeVoice`,
  `handleReorderVoice`, and `handlePaintNotes`. Renaming a voice pushes on
  the input's `onFocus` rather than on every `onChange` keystroke, so an
  entire rename is one undo step instead of one per character. `Ctrl+Z` /
  `Ctrl+Shift+Z` (handled before the `Escape` branch in the existing
  keydown effect, so the existing input-focus guard still lets native
  browser undo work inside text fields like the rename input) and new
  header "Undo"/"Redo" buttons both call `handleUndo`/`handleRedo`, which
  read `history` plus the three pieces of state directly from component
  scope (no nested `setState`-inside-`setState` calls) and apply all four
  resulting `setState` calls together.
  **Deliberately out of scope, called out rather than silently
  scope-creeped:** "Re-run separation" (Phase 6) is _not_ undoable. It
  replaces `project` itself (not just the three tracked pieces of state),
  and undoing only `voiceOverrides`/`voiceOrder`/`voiceLabels` back to
  their pre-re-run values while `project.notes` keeps the new heuristic
  assignment would produce a misleading half-reverted state. A real undo
  for re-run would need `project` in the snapshot too — left for a future
  pass if it turns out to matter in practice.
  - Verified: `pnpm test` (71/71, including new `editorHistory.test.ts`
    covering push/cap-depth/undo/redo), `pnpm lint`, `pnpm format:check`,
    `pnpm build`, `pnpm rust:check` (untouched, still clean).
  - Not yet verified: manual `pnpm tauri dev` pass — especially worth
    checking that a multi-character voice rename undoes as one step, that
    a paint stroke undoes as one step (not one per touched note), and that
    Ctrl+Z while focused in the voice-rename text input falls through to
    native input undo instead of the app-level undo.
  - All 7 phases of the original plan are now implemented. Future work
    (pan/zoom viewport, the deferred `max_voice_count` soft cap, undoable
    re-run) would be a new plan, not a continuation of this one.

- **Roadmap Phase 1 (close the testing gap) — done, including the manual
  verification pass deferred since the original Phase 1.**
  - Extracted `resolveNoteRenderStyle` (pure) from `drawPianoRoll.ts`'s
    draw loop — fill/stroke color, selected/dimmed/low-confidence flags,
    given a note plus `{ selectedNoteIds, soloVoiceId, paintPreview }`.
    `drawPianoRoll` now calls it instead of inlining the logic. New tests
    in `drawPianoRoll.test.ts` cover every flag independently and in
    combination (e.g. paint-preview overriding which voice solo-dimming
    checks against).
  - Added `commands/midi.rs` tests (previously zero): `import_midi`/
    `export_midi` empty-path and bad-extension rejection, a real
    `import_midi` round-trip against `fixtures/two-note-smoke.mid`, an
    `export_midi` round-trip that writes to `std::env::temp_dir()` and
    cleans up after itself, and a `reassign_voices` test exercising the
    full command function (not just `assign_heuristic_voices_with_locks`
    underneath it).
  - Added `importMidi.test.ts`/`exportMidi.test.ts` for
    `selectAndImportMidi`/`selectAndExportMidi`, mocking
    `@tauri-apps/plugin-dialog`'s `open`/`save` the same way
    `commands.test.ts` already mocks `invoke`. Covers dialog-cancel
    (returns `null`, never calls the underlying command) and
    `exportMidi.ts`'s previously-untested `defaultExportName` `-voices.mid`
    suffixing for both `.mid` and `.midi` source names.
  - Deliberately did not add `jsdom`/React Testing Library for `App.tsx`/
    `PianoRoll.tsx` — see the roadmap plan file for the reasoning. Closed
    that gap instead by actually running the app (next bullet).
  - **Executed the manual verification pass.** No `tauri-driver`/WebDriver
    setup exists for this project, so real native-window automation
    wasn't available; instead, faked the Tauri IPC boundary
    (`window.__TAURI_INTERNALS__.invoke`, matching `@tauri-apps/api/core`'s
    `invoke(cmd, args)` → `window.__TAURI_INTERNALS__.invoke(cmd, args)`
    contract, plus `plugin:dialog|open`/`plugin:dialog|save` for the
    dialog plugin) and drove the **real** Vite dev server bundle
    (`pnpm tauri dev`'s `localhost:1420`) with Playwright/Chromium. This
    exercises the actual production frontend code, not a reimplementation
    — only the native OS boundary (file dialog, Rust IPC) is substituted.
    Confirmed working end-to-end with zero browser console errors: marquee
    multi-select ("5 notes selected | 2 voices..."), bulk `1`-`9`
    reassignment, voice create/rename/solo (with correct dimming),
    confidence banner text and dashed low-confidence outlines (visually
    confirmed in screenshots), `Tab` review-stepping landing on a
    different flagged note each time, paint-mode drag actually reassigning
    notes crossed by the stroke, "Re-run separation" updating the
    confidence banner, voice rename + `Ctrl+Z`/`Ctrl+Shift+Z` round-
    tripping the label, and export producing the success banner.
  - **Two real findings from actually running it** (neither is a
    regression — both are existing, working-as-coded behavior worth
    knowing about):
    1. "+ New voice" assigns the _current selection_ to the new voice if
       one is active (`handleCreateVoice` in `App.tsx`) — and selection is
       **not** cleared by a prior `1`-`9` bulk reassignment. So
       marquee-select-all → press `1` → click "+ New voice" moves
       everything into the brand-new voice, not voice 1, because the same
       5-note selection was still active. This is the documented Phase 2
       behavior working correctly, but it's easy to trip over in a real
       editing session — worth keeping in mind, not a bug to fix.
    2. `.voice-name-input` (`global.css`) is a fixed `width: 72px` with no
       `text-overflow: ellipsis` — a label longer than that (e.g. "Renamed
       Voice") visually clips mid-character with no ellipsis cue, even
       though the underlying input value is correct (confirmed via
       `inputValue()`, not just the rendered text). Minor, cosmetic, real
       — candidate for a follow-up CSS tweak (`text-overflow: ellipsis`
       at minimum, or a wider/auto-growing input).
  - Verified: `pnpm test` (86/86 — up from 71, all new tests above),
    `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm rust:test`
    (37/37 — up from 30), `pnpm rust:clippy -D warnings`,
    `cargo fmt --check`, plus the from-scratch manual pass described
    above (scratch driver script and screenshots were not committed —
    they were temporary verification scaffolding, not part of the app).
  - Next: roadmap Phase 2 (README catch-up), or pick from Phase 3/4/5/6.

- **Roadmap Phase 2 (README catch-up) — done.** `README.md` no longer
  describes the pre-Phase-1 "first milestone" (single-note selection, no
  voice management, no confidence scoring). Rewrote "Current capabilities"
  to list everything through the 7-phase plan plus roadmap Phase 1's
  testing work, "Non-capabilities" to add the pan/zoom and
  undoable-re-run gaps (in addition to the still-true playback/DAW/audio-
  separation/ML deferral), the "Architecture" section's voice-assignment
  paragraph to describe the cost-based heuristic and locked re-run instead
  of the old single-pass nearest-pitch description, and "Next milestone"
  to point at the roadmap's remaining phases (pan/zoom, playback, the two
  deferred items) instead of the now-long-done "multi-note selection."
  `agents.md` remains the detailed agent-facing history; `README.md` is
  the human-facing summary and intentionally doesn't duplicate the
  Progress Log's level of detail.
  - Verified: `npx prettier --check README.md`; proofread against this
    Progress Log section by section per the roadmap plan's verification
    note.
  - Next: roadmap Phase 3 (the two deferred items), Phase 4 (pan/zoom),
    Phase 5 (playback — scope as its own plan), or Phase 6 (performance
    validation).

- **Roadmap Phase 3 (the two deferred items) — done.**
  - **3a, `max_voice_count` soft cap.** `assign_heuristic_voices_with_locks`
    in `voice_assignment.rs` gained a third parameter,
    `max_voice_count: Option<usize>` (the unlocked wrapper
    `assign_heuristic_voices` still calls it with `None`, unchanged
    behavior). `compatible_candidates` was generalized into
    `score_candidates(voices, note, require_compatible: bool)` so the same
    scoring logic can run with or without the overlap filter. When an
    unlocked note has no compatible (non-overlapping) voice **and** the
    cap is already reached (`voices.len() >= max`, and at least one voice
    already exists — the very first voice is always allowed regardless of
    cap), it's forced into the lowest-cost existing voice anyway via
    `score_candidates(..., false)`, rather than opening a new one. This is
    a deliberate trade-off documented on the function: the voice now holds
    two overlapping notes. New `AssignmentReason::VoiceCapReached` with
    confidence `0.0` marks these, so a forced-overlap assignment always
    surfaces in review mode rather than silently happening. Locked notes
    are exempt from the cap entirely — a hard user constraint should never
    be denied because of a soft heuristic cap. One subtlety: the shared
    post-match code that updates `voice.last_end_tick` normally overwrites
    it with `note.end_tick`; for the forced-overlap case specifically it
    now takes `.max(note.end_tick)` instead, since a forced-overlap note
    was never guaranteed to end after the voice's true latest note.
    `reassign_voices` (`commands/midi.rs`) and `commands.ts`'s
    `reassignVoices` both gained the matching `max_voice_count`/
    `maxVoiceCount` parameter (sent as `null` when unset, since
    `serde`/Tauri need an explicit `Option` on the Rust side rather than a
    missing key). `App.tsx` added a small "Max voices" number input next
    to "Re-run separation" (blank/`auto` = no cap), parsed defensively
    (non-positive or non-integer input is treated as no cap, not an
    error).
  - **3b, undoable re-run.** `EditorSnapshot` in `editorHistory.ts` now
    includes `project: MidiProject | null` alongside the three
    already-tracked pieces of state, made non-optional (every snapshot
    everywhere now captures all four fields together) rather than the
    plan's originally-suggested "optionally include project" — simpler,
    since conditional restore logic would have been more complex than
    just always carrying the field. `handleReassign` now calls the same
    `pushHistorySnapshot()` every other mutating action uses, right after
    a successful `reassignVoices` call but before `setProject` applies the
    result (so the snapshot captures the _pre_-reassign project via
    closure, and a failed reassign no longer pollutes the undo stack with
    a no-op entry).
  - Verified: `pnpm rust:test` (41/41, including new
    `voice_cap_forces_reuse_instead_of_opening_a_new_voice`,
    `voice_cap_still_allows_the_very_first_voice`,
    `voice_cap_does_not_block_locked_notes`, and a
    `reassign_voices_respects_the_max_voice_count_cap_through_the_command`
    command-level test), `cargo fmt --check`, `pnpm rust:check`,
    `pnpm rust:clippy -D warnings`, `pnpm test` (87/87, including updated
    `commands.test.ts` cases for the new `maxVoiceCount` argument),
    `pnpm lint`, `pnpm format:check`, `pnpm build`.
  - Not yet verified: manual `pnpm tauri dev` pass for the new "Max
    voices" input and for confirming a `Ctrl+Z` right after "Re-run
    separation" genuinely restores the prior project state (notes, voices,
    and separation summary all reverted together).
  - Next: roadmap Phase 4 (pan/zoom), Phase 5 (playback — scope as its own
    plan), or Phase 6 (performance validation).

- **Pitch range marker slice — in progress.** Added the first usable range-based
  correction path requested by the user: two pitch markers are seeded on import
  via `buildDefaultPitchMarkers`, rendered as draggable orange marker handles in
  the piano-roll label gutter, and exposed in a compact `Pitch ranges` panel.
  `rangeRules.ts` owns the pure range model (`PitchMarker`, `VoiceRangeRule`) and
  builds an override patch from the default rule order: above Marker 1 -> voice
  1, Marker 2 through Marker 1 -> voice 2, and below Marker 2 -> voice 3 when
  those voices exist. `App.tsx` applies that patch by merging into the existing
  `voiceOverrides` map after `pushHistorySnapshot()`, so the operation is
  undoable and export continues to use the already-derived `displayedProject`.
  Manual correction still happens afterward through the existing select/number
  and paint-mode paths; reapplying ranges intentionally overwrites matching
  notes because the app does not yet track provenance for range-generated vs.
  hand-edited overrides.
  - Files touched so far: `src/domain/midi/rangeRules.ts`,
    `src/domain/midi/rangeRules.test.ts`, `src/app/App.tsx`,
    `src/features/piano-roll/PianoRoll.tsx`,
    `src/features/piano-roll/drawPianoRoll.ts`, `src/styles/global.css`,
    and this `agents.md` note.
  - Verified: `pnpm test` (116/116), `pnpm lint`, `pnpm build`, and
    `pnpm format:check`.

- **Roadmap Phase 4 (piano roll pan/zoom) — done.** New
  `viewportWindow.ts` (see Code Map) is the pure pan/zoom model; it's
  horizontal-only (time axis) by design — the pitch axis still auto-fits
  to the note range as before, since the documented limitation was
  specifically about the timeline being squashed into the canvas width,
  not pitch. `drawPianoRoll.ts`'s `buildViewport` gained an optional
  `tickWindow` parameter (defaults to the old full-project-span behavior
  when omitted, so every existing call site/test stayed correct
  unchanged); the beat-gridline loop was also fixed to start at the
  nearest beat at-or-before the visible window instead of
  unconditionally at tick 0, since looping from the project start on
  every frame would scan far more beats than are ever drawn once a
  zoomed-in sub-window is possible. `PianoRoll.tsx` owns a
  `viewportWindow` state, reset only when `project.durationTicks`
  changes (i.e. a genuinely new import — corrections replace `project`
  with a new object reference but never change duration, so zoom/pan
  intentionally survives every correction). Ctrl/Cmd+wheel zooms
  anchored at the cursor tick; plain wheel pans; a "Reset zoom" button
  appears once zoomed; a thin clickable minimap bar shows the current
  window against the full duration. Most importantly, this phase closes
  the loop on the original motivating complaint: a new effect watches
  `selectedNoteIds` and auto-pans (never auto-zooms, so it doesn't fight
  the user's chosen zoom level) to reveal a single keyboard-selected
  note — so `Tab`-stepping through flagged notes (Phase 4 of the
  original plan) now actually scrolls a long file into view instead of
  just selecting an off-screen note.
  **Bug caught only by manually driving the running app, not by unit
  tests:** React's `onWheel` JSX prop attaches the underlying native
  listener as passive, so `event.preventDefault()` inside it is silently
  ignored — the browser's native scroll/zoom would still have fired
  alongside ours in the real app (confirmed via 27
  `"Unable to preventDefault inside passive event listener invocation"`
  console errors during the verification pass below). Fixed by attaching
  a real `wheel` listener directly via `canvas.addEventListener("wheel", handler, { passive: false })`
  in a `useEffect` instead of the JSX prop. This is exactly the kind of
  bug the recurring "manual pass" exists to catch — no unit test would
  have exercised the browser's passive-listener semantics.
  - Verified: `pnpm test` (104/104 before the range-rules slice landed
    concurrently, 116/116 after merging with it), `pnpm lint`,
    `pnpm format:check`, `pnpm build`, `pnpm rust:check` (untouched).
    Manually drove the real running app (same faked-IPC Playwright
    technique as roadmap Phase 1) for Ctrl+wheel zoom anchoring, plain-
    wheel pan, the minimap, the reset button, and review-mode auto-pan
    onto an off-screen flagged note — all confirmed working visually via
    screenshots, with zero console errors after the passive-listener fix.
  - Next: roadmap Phase 5 (playback — scope as its own plan) or Phase 6
    (performance validation on real dense files).

- **Roadmap Phase 5 (MIDI playback) — done.** Got its own dedicated plan
  first (per the roadmap's recommendation, given its size relative to
  every other phase) before implementation — see Code Map above for the
  new `tempoMap.ts` and `src/features/playback/` files. Frontend-only: no
  Rust/Tauri changes, since Web Audio runs entirely in the WebView.
  Square/triangle/sawtooth oscillator synthesis cycling by voice index (no
  sample playback/soundfont) — simple and on-theme. All of a play-from-tick
  call's notes are scheduled up front via Web Audio's own sample-accurate
  scheduling (not a rolling lookahead scheduler) — correct and simple at
  chiptune-file scale. Respects the existing `soloVoiceId` (only the
  soloed voice is audible) instead of adding new per-voice mute UI. The
  existing minimap (Phase 4) is now also a playback seek control —
  clicking it pans the view (existing behavior) and calls the new
  `onSeek` prop. `PianoRoll.tsx` draws the playhead
  (`drawPianoRoll.ts`'s new `playheadTick` parameter) and page-follows it
  during playback by reusing Phase 4's `panToReveal`, the same way
  review-mode Tab-stepping already does — only while `isPlaying`, so a
  paused/stopped playhead doesn't fight a manual scroll. Play/Pause/Stop
  and a `mm:ss / mm:ss` readout live in `App.tsx`'s existing
  `.piano-roll-toolbar` section, next to the Paint-mode/Range-markers
  toggles. **Real Web Audio gotcha caught before it could bite**: a
  freshly-created `AudioContext` can be left `"suspended"` by the
  browser's autoplay policy even when constructed inside a user-gesture
  handler (the Play button's click) — `playbackEngine.ts` explicitly
  calls `context.resume()` when suspended, otherwise playback would
  silently produce no sound rather than erroring.
  - Verified: `pnpm test` (142/142, including new `tempoMap.test.ts`,
    `frequency.test.ts`, `scheduledNotes.test.ts`, and
    `formatPlaybackTime.test.ts`), `pnpm lint`, `pnpm format:check`,
    `pnpm build`, `pnpm rust:check`/`rust:clippy`/`cargo fmt --check`
    (all untouched, still clean — no Rust files changed this phase).
    Manually drove the real running app (same faked-IPC Playwright
    technique as Phases 1 and 4): Play/Pause/Stop, the time readout
    advancing while playing and freezing while paused, resuming from the
    paused tick instead of restarting, minimap-click seeking both the
    view and the readout, and Solo-then-Play running without errors —
    all with zero console errors. **Stated limitation, as planned**: this
    confirms the engine runs and schedules without erroring and that UI
    state is correct, but cannot verify the audio actually _sounds_
    correct (right pitches, no clipping) without a human listening.
  - All items in the original "where to go from here" roadmap are now
    complete except Phase 6 (performance validation on real dense files),
    which was never blocked on anything else and can be picked up
    independently whenever real chiptune fixtures are available to test
    against.

- **Roadmap Phase 6 (performance validation on real dense files) — done.
  This completes the entire roadmap.** No real dense chiptune `.mid` file
  exists in `fixtures/`, so validated against synthetic data at a
  realistic-and-beyond scale instead, the same way every other phase's
  manual pass already worked (faked-IPC Playwright for the frontend; for
  Rust, a temporary `#[ignore]`d timing test, run once via
  `cargo test --release ... -- --ignored --nocapture` and then deleted —
  scratch code, not a permanent addition, since this phase is a
  measurement, not new functionality).
  - **Rust**: `assign_heuristic_voices` on 2000 overlapping notes forced
    into 48 simultaneous voices (worst case for the O(notes × voices) cost
    model — a monophonic 2000-note run was tried first and degenerated to
    1 voice, so it was rebuilt as 16-wide advancing chords to actually
    stress candidate-scoring) took **392.5µs**. No performance concern
    whatsoever at any realistic chiptune scale.
  - **Frontend**: a synthetic 600-note, 6-voice, 86-flagged-note project
    (chiptune-scale and then some) driven through marquee-select-all,
    bulk reassign, a paint-mode drag stroke, 20 Tab-steps through flagged
    notes, 10 Ctrl+wheel zoom notches, 20 plain-wheel pans, a "Re-run
    separation" call, and a second of Play — every single operation
    completed in under 700ms end-to-end (most under 500ms), including
    Playwright's own dispatch overhead. No throttling or memoization was
    added, per the plan's "only optimize if the pass actually shows a
    problem" — it didn't.
  - **Real bug found by this pass, unrelated to performance**: the
    Phase-4 minimap (`.piano-roll-minimap`, `top: 0; height: 6px; z-index: 1`)
    sits on top of the canvas's first 6 logical pixels. A marquee drag
    _starting_ inside that 6px band lands on the minimap instead of the
    canvas — the minimap's own `onPointerDown` (`handleMinimapClick`)
    fires instead of the canvas's, so `dragStartRef.current` never gets
    set and the gesture silently does nothing (no error, just no
    selection). Confirmed via direct pixel-sampling and DOM
    `elementFromPoint` inspection that this was a real interaction gap,
    not a test-script targeting mistake, before concluding it — moving
    the marquee's start point a few pixels lower immediately fixed it.
    **Left as-is, not fixed**, since it's a narrow, low-probability edge
    case (a user would have to start a drag in literally the top 6
    pixels of the roll) and this phase's mandate was measurement, not
    new fixes — noting it here as a candidate for a future tiny
    polish pass (e.g. starting the canvas's own hit-test area below the
    minimap strip, or giving the minimap a `pointer-events: none` zone
    outside its own narrow drag handle).
  - Verified: `pnpm test` (142/142, unchanged — no new permanent code),
    `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm rust:test`/
    `rust:clippy`/`cargo fmt --check` (all clean, `voice_assignment.rs`
    confirmed back to its pre-investigation state — the scratch timing
    test and temporary debug `console.log`s in `PianoRoll.tsx` were both
    removed after use, not committed).

This completes every phase of both the original 7-phase plan and the
follow-on roadmap. Future work (the minimap edge case above, a
performance pass against a _real_ dense `.mid` file if one becomes
available, or any of the README's "Next milestone" candidates) would
start a new plan.

### Pitch-range provenance tracking — done

Picked up the other README "Next milestone" candidate: reapplying
pitch-range rules (after nudging a marker) used to blindly overwrite
every matching note's override, including notes a user had since
hand-corrected by number-key reassignment, paint, or merge — silently
discarding that correction.

- Added `applyRangePatchPreservingHandCorrections` to `rangeRules.ts`:
  a pure function that merges a freshly computed range patch into the
  current override map, but skips a note if it already has an
  override that the _previous_ range application didn't itself write
  (i.e. someone hand-corrected it since). Notes the patch newly
  assigns become range-controlled themselves, so a later reapply can
  still adjust them — provenance isn't permanent, only "since the last
  apply."
- `App.tsx` now carries a `rangeAssignedNoteIds` set alongside
  `voiceOverrides`, tracking which override entries the last pitch-range
  apply wrote. Every other override-writing action (number-key
  reassign, paint, merge, create-voice-from-selection) removes the
  notes it touches from that set, marking them hand-corrected.
  `handleApplyPitchRanges` runs the new merge function instead of a
  blind object spread.
- `rangeAssignedNoteIds` joins `EditorSnapshot` in `editorHistory.ts`
  so undo/redo restores provenance correctly, not just the override
  values — otherwise undoing past a range-apply could leave a note
  marked range-controlled when it shouldn't be (or vice versa).
- A fresh import resets `rangeAssignedNoteIds` to empty, same as every
  other per-project correction state.
- New tests in `rangeRules.test.ts` cover: no prior overrides (patch
  applies normally), reapplying onto previously range-assigned notes
  (still applies), skipping a hand-corrected note while still applying
  to untouched notes in the same patch, and leaving untouched
  range-assigned notes alone when a later patch doesn't mention them.
- Hit one build error along the way: `Object.hasOwn` isn't available
  at this project's TS lib target; switched to
  `Object.prototype.hasOwnProperty.call` instead of bumping the lib
  target for one call site.
- Verified: `pnpm test` (146/146, 4 new), `pnpm lint`, `pnpm format:check`,
  `pnpm build` all clean. No Rust changes — this is frontend-only
  override bookkeeping, so the Rust suite wasn't re-run.

### Minimap/marquee top-6px overlap — fixed

The last open item from Phase 6 (see above): the Phase-4 minimap
overlaid the canvas's top 6 logical pixels with `position: absolute;
top: 0; z-index: 1`, so a marquee drag starting there hit the
minimap's `onPointerDown` instead of the canvas's, silently producing
no selection.

- Fix: gave `.piano-roll-shell` a `padding-top: 6px` in
  `global.css`, so the minimap (still `position: absolute; top: 0`)
  now sits in that reserved padding band, and the canvas — a normal
  flow child, sized off the container's `ResizeObserver` content-box
  rect, which already excludes padding — starts right below it. The
  two regions no longer overlap, so there's nothing left to fight over
  pointer events; no JS/TSX changes were needed; `PianoRoll.tsx`'s
  coordinate math is already canvas-relative via
  `getBoundingClientRect()`, so it picked up the new offset for free.
- Verified with a throwaway Playwright script (faked Tauri IPC, real
  dev-server bundle, same technique as every other manual pass): built
  a 60-note/3-voice synthetic fixture, confirmed a marquee drag
  starting at the canvas's old y+2 (inside the former danger zone)
  now selects the same 12 notes as an identical drag starting at
  y+30, and that the minimap (now measured 6px above the canvas, not
  overlapping it) still seeks/pans on click with zero console errors.
  Script and its npx-cache copy were both deleted after use, not
  committed.
- Verified: `pnpm test` (146/146, unchanged), `pnpm lint`,
  `pnpm format:check`, `pnpm build` all clean. No Rust changes.

This closes every item from the original 7-phase plan, the follow-on
roadmap, and both of the README's former "Next milestone" candidates.
No open work is currently tracked; a new task would start a new plan.

### Created MANUAL_TEST_CASES.md

A checklist of every implemented use case (import, viewing, selection,
bulk reassignment, voice management, review mode, paint mode,
pitch-range mode, re-run separation, undo/redo, pan/zoom, playback,
export, cross-cutting edge cases), grouped by feature area, for manual
`pnpm tauri dev` verification passes. No code changes.

### Stale empty voices after "Re-run separation" with a lower max-voice cap — fixed

User report: lowering "Max voices" to 4 and re-running appeared to
only use 2 voices, with most of the rest "visible but empty." Used the
user-provided real fixture (`midi-files/egypt - chiptune.mid`, 2328
notes, 22-note max polyphony) to investigate with a throwaway
`#[ignore]` Rust test before concluding anything:

- The Rust heuristic itself is correct: capping at 4 against this real
  file produces exactly 4 distinct voice ids in use, not 2 — confirmed
  via `assign_heuristic_voices_with_locks`, both `voices.len()` and the
  actual distinct `voice_id`s on the notes. The cap logic (Phase 3 of
  the original roadmap) has no bug.
- The actual bug is in the frontend's voice bookkeeping:
  `handleReassign` (`App.tsx`) updated `voiceOrder` with
  `mergeVoiceOrder`, which only appends new ids and never removes ones
  that no longer have notes. A full re-run, unlike incremental
  corrections, redetermines the entire voice structure — any
  previously-existing voice id the new result doesn't use anymore
  should drop out of the legend, not linger as a 0-note row forever.
  That's what produced the "visible but empty" voices the user saw;
  the piano roll canvas itself was already correct (it draws from
  actual note `voiceId`s, not `voiceOrder`), so the confusing legend
  was likely what made the canvas seem wrong too.
- Fix: added `reconcileVoiceOrderAfterReassign(voiceOrder,
noteVoiceIds)` to `voiceManagement.ts` — appends brand-new ids like
  `mergeVoiceOrder` still does, but also filters the result down to
  only ids actually present in `noteVoiceIds`. `handleReassign` now
  calls this instead of `mergeVoiceOrder`. Every other caller of voice
  order updates (create voice, merge, paint, reassign-by-number) is
  untouched, since those are incremental corrections where pruning
  would be wrong (e.g. creating an empty voice on purpose).
- 4 new tests in `voiceManagement.test.ts`: drops unused ids, appends
  new ones, preserves relative order for survivors, and handles the
  all-notes-gone-empty-order edge case.
- Verified: `pnpm test` (150/150, 4 new), `pnpm lint`,
  `pnpm format:check`, `pnpm build`, `pnpm rust:test` (41/41,
  confirmed back to its pre-investigation count — the scratch
  `#[ignore]` test was deleted after use, not committed),
  `pnpm rust:clippy`, `cargo fmt --check` all clean.
- Follow-up: the user's "still only 2 voices" follow-up turned out to
  be a misread of the already-correct 2-column legend grid (all 4
  voices were there, just side-by-side in pairs) — no further bug.

### Collapsible piano-roll legend

While investigating the above, the user noted the "Voices" panel
(color swatches + labels) lives well above the piano roll and scrolls
out of view, making it easy to lose track of which color is which
voice — exactly what caused the legend misread. Added a small overlay
legend directly on the canvas:

- `PianoRoll.tsx`: new `isLegendCollapsed` local state (ephemeral UI
  state, not part of undo/redo or `EditorSnapshot` — it's a per-session
  display preference, not corrigible project state). Renders a
  `.piano-roll-legend` div in the shell's bottom-right corner (the
  reset-zoom button already owns the top-right), listing every
  `project.voices` entry with its swatch color from `drawPianoRoll.ts`'s
  exported `getVoiceFillColor` — the same function the canvas itself
  uses, so the legend's colors are guaranteed to match what's drawn,
  not a separately-maintained, potentially-divergent color source (the
  existing `App.tsx` voice-swatch legend uses a CSS-variable-by-list-
  index scheme instead; this one deliberately doesn't, to stay tied to
  the canvas's actual per-note color).
- A toggle button collapses it to just a `Voices ▸`/`▾` header, per the
  request that it not get in the way.
- `global.css`: `.piano-roll-legend` and related styles, positioned
  absolute with a max-height scrolling list for projects with many
  voices.
- No new unit tests — this is presentational glue in the same
  untested-by-convention category as `PianoRoll.tsx`'s pointer-event
  handling (see Architecture Invariants below); verified instead with
  a throwaway Playwright script (faked Tauri IPC, real dev-server
  bundle) confirming the legend renders with correct colors/labels and
  the collapse toggle works, then deleted, not committed.
- Verified: `pnpm test` (150/150, unchanged), `pnpm lint`,
  `pnpm format:check`, `pnpm build` all clean. No Rust changes.

### Register-aware voice assignment cost (heuristic drift)

User report: re-running on `midi-files/egypt - chiptune.mid`, a single
voice held both pitch 28 and pitch 91 (a 5+ octave span) with other
voices interleaved in the pitch range between them — clearly not the
intended "separate musical lines" outcome. Asked the user how they'd
like it fixed; they chose adding a register-aware cost term over a
rolling-average alternative.

- Root cause, confirmed against the real fixture before changing
  anything: the cost model in `voice_assignment.rs` only scores a
  candidate voice against its _last_ note's pitch, with no penalty for
  how far that note is from the voice's overall established range.
  A melodic line can therefore drift across the full pitch range one
  cheap small step at a time — no single step looks wrong, but the
  voice ends up spanning octaves. Made worse by the fact the source
  file's channel 0 alone holds 1671 of 2328 notes spanning pitch 24-95
  (channels aren't a reliable separation signal for this file either,
  so the heuristic has to do real work here).
- Fix: `score_candidates` now adds `register_distance *
REGISTER_DRIFT_WEIGHT` to the cost, where `register_distance` is how
  far a note falls outside a voice's `[lowest_pitch, highest_pitch]`
  envelope (0 if already inside it) — using the `VoiceState` fields
  already tracked for the voice-summary legend. Skipped entirely for
  voices with fewer than `REGISTER_ESTABLISHED_NOTE_COUNT = 2` notes,
  since a 1-note voice's "range" is just its last note's pitch and
  would otherwise double-count plain pitch distance — this is what let
  `REGISTER_DRIFT_WEIGHT` go as high as `1.5` (an earlier, naive version
  without the note-count guard had to stay below `0.5` to avoid
  flipping `channel_continuity_outweighs_pure_pitch_proximity`, which
  was nowhere near enough to matter against real data).
- New test `register_drift_prefers_a_voice_already_covering_the_pitch_over_a_nearer_last_note`:
  constructs (via locks, to set up state deterministically) a voice
  that's drifted across 40-90 but whose _last_ note sits at 40, plus a
  tight 66-68 voice whose last note (68) is numerically closer to a new
  pitch-88 note than 40 is. Plain last-pitch distance would pick the
  tight voice (and stretch it further); the register-aware cost picks
  the wide voice instead, since 88 already falls inside its established
  range.
- **Measured effect, honestly**: re-ran the same channel/voice-span
  analysis used to diagnose this. Uncapped on the real fixture, the
  weight change shifted the _distribution_ (several voices got much
  tighter — e.g. one dropped from a 51-semitone span to 10) but barely
  moved the _worst case_ (max span 67 → 58), because once two voices
  are both "compatible" (non-overlapping) candidates the term can only
  pick the better of the available options — it can't invent a third
  option, and at the user's actual repro setting (max voices capped at
  4 against this file's true ~22-note polyphony) all 4 voices still
  end up spanning 65-71 semitones regardless of cost-model tuning,
  because 4 containers mathematically cannot hold ~22 simultaneous
  musical lines without some container absorbing very different
  pitches at different times. Reported this to the user rather than
  overstating the fix — the register term helps the heuristic make
  better choices when there's room to choose, but a tight cap on a
  highly polyphonic file is a capacity problem, not a tuning problem.
- Verified: `pnpm rust:test` (42/42, 1 new), `pnpm rust:clippy`,
  `cargo fmt --check`. `pnpm test`/`lint`/`format:check`/`build` for the
  frontend re-run for safety (150/150, all clean) though nothing
  frontend-facing changed.

### Separation strategy selector

Direct follow-up to the register-aware tuning above. Investigated
further at the user's cap=8 repro (screenshot showed one voice's notes
scattered across the full pitch range): broke voice-4's 337 notes down
by `assignment_reason` and found only 12% were the forced
`VoiceCapReached` path — 88% were "normal" scored assignments that
still chose to spread across registers. Root cause: this file's
channel 0 holds 72% of all notes, so the channel-continuity bonus is
satisfied for almost every candidate and stops being a useful
discriminator, leaving pitch/register distance to do work that isn't
strong enough by itself at this density. Concluded no single fixed
weighting was going to separate this file well, and rather than keep
tuning blind, planned and built a strategy selector (full plan at
a local planning file (not part of the repository) before
this entry, since it's a real feature with a few file touches, not a
one-line fix).

- `src-tauri/src/midi/model.rs`: new `SeparationStrategy` enum
  (`Balanced | ChannelPriority | RegisterPriority | StrictChannel`),
  `SCREAMING_SNAKE_CASE` over the wire, matching `AssignmentReason`'s
  existing convention in the same file.
- `src-tauri/src/midi/voice_assignment.rs`: the three weights
  `score_candidates` combines (`gap_weight`, `channel_continuity_bonus`,
  `register_drift_weight`) are now a `CostWeights` struct instead of
  top-level constants, with `SeparationStrategy::cost_weights()` holding
  one preset per strategy. `Balanced` is today's exact numbers (so every
  existing test's expectations hold unchanged); `ChannelPriority` raises
  the channel bonus to 12; `RegisterPriority` raises the register weight
  to 4 and drops the channel bonus to 1; `StrictChannel` raises the
  channel bonus to 1000 (channel wins whenever a same-channel compatible
  voice exists at all — "one voice per channel" without a second
  algorithm, reusing the exact same scoring path). `REGISTER_ESTABLISHED_NOTE_COUNT`,
  `GAP_NORMALIZATION_TICKS`, `CONFIDENCE_SCALE`, `LOW_CONFIDENCE_THRESHOLD`
  stay global, unaffected by strategy. `assign_heuristic_voices_with_locks`
  gained a `strategy` parameter; `assign_heuristic_voices` (the
  no-locks wrapper `parser.rs` uses on fresh import) keeps its old
  signature, always passing `Balanced` — import behavior is unchanged.
- New test `separation_strategy_changes_which_voice_a_note_lands_in`:
  builds one scenario (a channel-1 voice last at pitch ~80, a
  channel-0 voice with an established 38-42 range) where a pitch-60,
  channel-1 test note is a near-tie, then runs it twice — once under
  `ChannelPriority` (lands in the channel-matching voice) and once
  under `RegisterPriority` (lands in the register-matching voice) —
  proving the strategies don't just produce different numbers, they
  pick genuinely different voices.
- `src-tauri/src/commands/midi.rs`: `reassign_voices` gained a
  `strategy: SeparationStrategy` parameter, threaded straight through.
  The 2 existing tests that call it directly now pass
  `SeparationStrategy::Balanced` to preserve their assertions.
- 8 existing direct calls to `assign_heuristic_voices_with_locks` in
  `voice_assignment.rs`'s test module got a trailing
  `SeparationStrategy::Balanced` argument (mechanical, via `sed` —
  every one of those tests' expectations was written against today's
  weights).
- `src/lib/tauri/commands.ts`: new exported `SeparationStrategy` union
  type; `reassignVoices` gained a required `strategy` parameter,
  included in the `invoke` payload alongside the existing
  `maxVoiceCount`.
- `src/app/App.tsx`: new `separationStrategy` state (a UI preference
  like `maxVoiceCountInput` — not part of `EditorSnapshot`/undo
  history, only the _result_ of re-running is undoable). New `<select>`
  next to the existing "Max voices" input in
  `.separation-summary-actions`, four plain-language options. `handleReassign`
  passes it through.
- `src/styles/global.css`: `.separation-strategy-label`/`-select`,
  matching the existing `.max-voice-count-label`/`-input` styling.
- `src/lib/tauri/commands.test.ts`: updated the 2 existing
  `reassignVoices` tests for the new required argument and payload
  shape.
- Verified: `pnpm rust:test` (43/43, 1 new), `pnpm rust:clippy`,
  `cargo fmt --check`, `pnpm test` (150/150), `pnpm lint`,
  `pnpm format:check`, `pnpm build` all clean. Also confirmed the
  frontend wiring end-to-end with a throwaway Playwright script (faked
  Tauri IPC, real dev-server bundle): all 4 strategy options render in
  the `<select>`, and choosing "Register priority" then clicking
  "Re-run separation" sends `strategy: "REGISTER_PRIORITY"` through to
  the captured `reassign_voices` invoke payload exactly as expected.
  Script deleted after use, not committed. **Stated limitation**: this
  confirms the Rust scoring logic (via the new unit test) and the
  frontend-to-command wiring (via the faked-IPC pass) independently,
  but doesn't drive the actual native window end-to-end — no
  WebDriver is configured for this project (per the existing
  Architecture Invariant on native dialogs/manual verification
  points). The user's own live `pnpm tauri dev` session auto-rebuilt
  and restarted after these changes (confirmed via process start time
  vs. source file mtimes), so the live app has them active for a
  direct visual check against the real fixture.

### Expanded voice color palette (6 → 12)

User feedback while manually validating the strategy selector: with 8
voices, multiple voices shared a color, since `VOICE_COLORS`/
`VOICE_STROKES` in `drawPianoRoll.ts` only had 6 entries and
`voiceColorIndex` wraps with `% VOICE_COLORS.length`.

- Extended both arrays to 12 entries (added orange, lime, cyan, indigo,
  fuchsia, teal to the existing sky/violet/emerald/amber/rose/pink),
  keeping the first 6 values unchanged so existing low-voice-count
  projects see no color shift.
- Mirrored the same 12 colors into `global.css`'s `--voice-1`
  through `--voice-12` (previously only 1-6), and bumped `App.tsx`'s
  voice-swatch modulo from `% 6` to `% 12` to match. These two color
  sources (canvas/legend by `voiceColorIndex(voiceId)`, the "Voices"
  panel swatch by list index) were already independent before this
  change — not unified here, since that's a bigger pre-existing
  inconsistency the user didn't ask to fix, just kept both palettes the
  same size.
- `waveformForVoice` (`scheduledNotes.ts`) still cycles
  `% WAVEFORMS.length` (3) independently of the color array length, so
  playback timbre assignment is unaffected.
- Updated the one test that asserted the old 6-color wraparound
  (`voice-7` → back to color 0) to wrap at `voice-13` instead, and
  added a test asserting all 12 colors are distinct.
- Verified with a throwaway Playwright script + screenshot (8 synthetic
  voices, faked Tauri IPC, real dev-server bundle): confirmed visually
  that all 8 voices render in distinct colors in both the canvas and
  the new bottom-right legend, then deleted the script, not committed.
- Verified: `pnpm test` (151/151, 2 new in `drawPianoRoll.test.ts`),
  `pnpm lint`, `pnpm format:check`, `pnpm build` all clean. No Rust
  changes.

### Vertical (pitch) zoom and pan

User request: on a file with a wide pitch range, note rows render too
thin to read or click precisely, since the piano roll always rendered
the entire project's pitch span regardless of horizontal zoom. Planned
first (`EnterPlanMode`) since this touches several files and needed a
real UX decision; asked the user how vertical zoom should be
triggered — chose mirroring the existing horizontal scheme exactly,
with `Shift` meaning "vertical instead of horizontal."

- New `src/features/piano-roll/pitchViewportWindow.ts`, structurally
  identical to `viewportWindow.ts` (`{ zoomLevel, panPitch }`,
  `visiblePitchRange`, `zoomPitchAt`, `panPitchBy`/`panPitchTo`,
  `panPitchToReveal`) but resolved against a project's pitch span
  instead of its tick duration. Two things don't carry over directly
  from the tick version: `MAX_PITCH_ZOOM_LEVEL = 16` (not 64 — pitch
  spans are far smaller than tick durations, so the same relative
  headroom would zoom into a fraction of a semitone), and
  `visiblePitchRange` rounds its bounds to integers
  (`Math.floor`/`Math.ceil`) before returning, since pitch is discrete
  and `drawPianoRoll`'s per-semitone row loop needs integer-aligned
  bounds — the continuous tick axis has no equivalent need.
  `panPitch` is an absolute pitch (clamped to the full span), mirroring
  how `panTick` is an absolute tick clamped to `[0, durationTicks]` —
  worth calling out because ticks always start at 0 so that clamp floor
  is implicit, while pitch spans don't start at 0, so the floor is
  `fullSpan.lowestPitch` explicitly.
- `drawPianoRoll.ts`'s `buildViewport` gained an optional 5th parameter,
  `pitchWindow`, used in place of the computed lowest/highest-note ± 2
  bounds when given — confirmed before changing anything that every
  other consumer of `viewport.lowestPitch`/`highestPitch`
  (`drawPitchMarkers`, `drawPlayhead`, `hitTest.ts`,
  `coordinates.ts`'s `pitchToY`/`yToPitch`, pitch-marker dragging in
  `PianoRoll.tsx`) already treats the viewport as an arbitrary window
  and skips drawing/hit-testing anything outside it, the same way they
  already do for the tick axis — so none of those needed to change,
  only what gets passed into `buildViewport` did. Also added
  `computeFullPitchSpan` (the same ±2-padded computation, exported so
  `PianoRoll.tsx` and `buildViewport` resolve against the same span).
- `PianoRoll.tsx`: new `pitchViewportWindow` state, reset alongside
  `viewportWindow` on a genuinely new project. New `fullPitchSpan`/
  `pitchRange` memos mirroring the existing `tickRange` memo, feeding
  `buildViewport`'s new parameter. The review-mode Tab-stepping reveal
  effect now also calls `panPitchToReveal` for the selected note's
  pitch (the playback page-follow effect does _not_ — the playhead is
  a full-height vertical line with no pitch of its own, so it can
  never be vertically scrolled out of view). The wheel handler gained
  two branches ahead of the existing ones: `Ctrl/Cmd+Shift` zooms
  vertically anchored at the cursor Y (via `yToPitch`, which already
  handles the inverted pitch/y mapping correctly); `Shift` alone pans
  vertically. The vertical-pan delta is **negated** relative to the
  horizontal pattern — pitch increases upward on screen (lower y =
  higher pitch), the opposite of tick/x, so a positive scroll delta
  needs to decrease `panPitch` to reveal lower pitches, the intuitive
  "scroll down reveals what's below" direction. Also prefers
  `deltaY`, falling back to `deltaX`, for the same reason the existing
  horizontal-pan branch does: a plain mouse wheel held with `Shift` is
  commonly remapped by the OS into a horizontal-scroll event
  (`deltaX` populated, `deltaY` zeroed) before the handler ever sees
  it. "Reset zoom" now resets both windows; its visibility condition
  is "either axis is zoomed," and its label shows `H {x} · V {x}` only
  when both axes are actually zoomed, otherwise just the one relevant
  number.
- `App.tsx`: appended a clause to the existing keyboard-shortcut hint
  paragraph documenting the new wheel gestures (the only place
  shortcuts are already documented in this app).
- New `pitchViewportWindow.test.ts`, same test shape as
  `viewportWindow.test.ts` (clamp, visible-range shrink/clamp at both
  ends, zoom-anchor preservation, pan, reveal) — 15 tests.
- Verified with a throwaway Playwright script (faked Tauri IPC, real
  dev-server bundle): a synthetic 7-row, 68-semitone-span fixture,
  screenshotted before/after `Ctrl+Shift+wheel` zoom (rows visibly
  grew taller, anchored near the cursor), confirmed `Shift+wheel` pans
  without changing the zoom level or button label, confirmed "Reset
  zoom" restores the exact original screenshot pixel-for-pixel, and
  confirmed clicking a note against the now-much-taller zoomed-in rows
  still selects the correct pitch (proving hit-testing needed zero
  changes, as expected from reading the existing code first). Script
  and screenshots deleted after use, not committed.
- Verified: `pnpm test` (166/166, 15 new), `pnpm lint`,
  `pnpm format:check`, `pnpm build` all clean. No Rust changes — this
  is entirely frontend canvas/viewport logic.

### Global (windowed lookahead) assignment mode

User asked for a deep dive into whether more `SeparationStrategy`
presets existed beyond the four already shipped. Investigation
concluded the four presets are all reweightings of one algorithm
(greedy, note-at-a-time, irrevocable nearest-cost assignment) and that
the actually-missing thing in the literature is a different algorithm
family (global/DP optimization instead of greedy). Before building
anything, prototyped a brute-force oracle (temporary `#[cfg(test)]`
module in `voice_assignment.rs`, reusing the real `score_candidates`
cost function, deleted after use) that found the true minimum-cost
partition for small synthetic note sets and compared it against
greedy's actual output: greedy matched the optimum on all 4 existing
hand-written fixtures, but diverged on 84/300 (28%) of fuzzed cases
with a forced early ambiguous choice, mean gap 2.45, worst gap 45 —
concretely, an early channel-continuity pick can force a much worse
split several notes later that greedy can never revisit, where the
true optimum instead forms a clean low/high pitch-register grouping.
This confirmed the algorithm gap was real before committing to build
it.

User chose to expose this as a new `AssignmentMode` (Greedy | Global)
orthogonal to `SeparationStrategy`, rather than a 5th strategy variant
— discussed pros/cons first: a 5th variant needs zero new UI/command
surface but conflates weighting (data) with algorithm (search
strategy) and can't compose ("Global + RegisterPriority" would need
its own variant); a separate axis matches how the codebase already
separates `CostWeights` from the assignment loop and composes for
free, at the cost of a second command parameter and UI control.

- New `assign_voices_with_locks` in `voice_assignment.rs` dispatches
  on `AssignmentMode` to either the existing
  `assign_heuristic_voices_with_locks` (`Greedy`) or the new
  `assign_windowed_voices_with_locks` (`Global`).
- `assign_windowed_voices_with_locks`: buffers up to
  `LOOKAHEAD_WINDOW` (6) unlocked notes, then exhaustively searches
  every valid grouping of that window (branch-and-bound on total
  cost, top-`LOOKAHEAD_CANDIDATES_PER_NOTE` (3) cheapest compatible
  voices considered per note to bound branching independent of how
  many voices already exist in a long piece) before committing any of
  them. A locked note flushes whatever's pending first (locks can't
  be reordered around), then pins exactly as in `Greedy`.
  Confidence/reason reporting is computed in a separate pass against
  the full compatible-voice set, not the pruned search shortlist, so
  reporting accuracy doesn't depend on search-time pruning.
- **Bug found and fixed during implementation, before it ever reached
  a test file**: the first version scored opening a new voice at a
  flat 0 (matching greedy's convention of never scoring
  `NewVoiceNoFit` at all) with no cap other than the user's optional
  `max_voice_count`. In an unconstrained global-cost minimization, 0
  always beats any positive-cost reuse, so the search degenerated into
  opening a near-maximal number of voices instead of finding a sane
  grouping — caught immediately by the adversarial regression test
  (`finds_the_pitch_register_split_that_greedy_misses`) failing with
  the seed notes split across 3 voices instead of 2. Fixed by adding
  `structural_new_voices_needed`, the classic "minimum meeting rooms"
  greedy scheduling algorithm generalized to treat each already-open
  voice as a room that only frees up at its `last_end_tick` rather
  than at time zero — a hard lower bound on new voices needed, so
  capping the search there restores the real reuse-vs-new trade-off
  greedy gets for free from its compatibility constraint.
- Rust tests (`windowed_tests` in `voice_assignment.rs`): greedy-parity
  on trivial reuse/overlap cases, determinism, lock pinning +
  pending-buffer flush around a lock, voice-cap forcing, first-voice-
  allowed-at-cap-zero, and the adversarial regression test above
  (asserts greedy actually gets the fixture wrong first, so the test
  documents the contrast rather than assuming it).
- Command boundary: `reassign_voices` gained a `mode: AssignmentMode`
  parameter; `AssignmentMode` added to `model.rs` next to
  `SeparationStrategy`, same `SCREAMING_SNAKE_CASE` serde convention.
- Frontend: `commands.ts` gained the `AssignmentMode` type and a
  `mode` parameter on `reassignVoices`; `App.tsx` gained an
  `assignmentMode` state (default `"GREEDY"`) and a "Search" selector
  next to the existing "Strategy" selector in the re-run-separation
  panel, styled by extending the existing
  `.separation-strategy-label`/`-select` CSS rules to also match the
  new `.assignment-mode-label`/`-select` classes rather than
  duplicating identical rules.
- Verified with a scratch `#[ignore]`d timing test (same pattern as
  the greedy heuristic's own Phase 6 performance validation; run once
  via `cargo test --release ... -- --ignored --nocapture`, then
  deleted): 16-wide advancing chords forcing 16 concurrent voices took
  7.1ms at 2,000 notes and 27.7ms at 8,000 notes (roughly linear, no
  blowup) — comfortably interactive for an on-demand "Re-run
  separation" click at any realistic chiptune scale.
- Verified: `cargo fmt --check`, `cargo check`, `cargo test` (51/51),
  `cargo clippy --all-targets --all-features -- -D warnings` all
  clean. `pnpm test` (166/166), `pnpm lint`, `pnpm format:check`,
  `pnpm build` all clean.

### Real-fixture validation of Global mode, and a second real fixture

Ran the same `Greedy` vs. `Global` comparison from the design-time
brute-force oracle against real content instead of only synthetic
fixtures, using the separate-tracks Boss Battle 6 file the user
sourced (CC0, opengameart.org) and its combined (single-track,
single-channel) companion. Built a permanent cost-comparison helper
(`total_cost_of_committed_assignment` in `voice_assignment.rs`,
replaying a committed note->voice_id mapping through the real
`score_candidates` formula) rather than relying on
`assignment_confidence`, since confidence measures how locally
decisive a pick was, not whether the overall grouping is cheaper --
and on this file the two metrics moved in opposite directions (see
below).

- Combined fixture (no channel signal): `Global` beat `Greedy` on
  total cost on every strategy where channel information could
  matter (11% lower on `Balanced`, 9% on `RegisterPriority`).
  `ChannelPriority`/`StrictChannel` produced identical results under
  both modes -- expected, since with everything on one channel every
  candidate gets the same channel bonus, so there's no real choice
  for either algorithm to make differently.
- Separate-tracks fixture (13 real channels, added to `fixtures/` as
  `boss-battle-6-separate-tracks.mid` since it's beneficial,
  complementary coverage): `Global` beat `Greedy` on cost across all
  four strategies here too, by an even larger margin (31% lower on
  `Balanced`). This file is what validates `ChannelPriority`/
  `StrictChannel` actually work as designed: mean confidence jumped to
  0.91-0.975 (vs. 0.66-0.75 for the pitch-only strategies), confirming
  channel-based separation earns its keep when the channel signal it
  depends on is real.
- Counterintuitive-but-correct finding: on `Balanced`/`RegisterPriority`,
  `Global`'s lower cost came with more low-confidence notes, not
  fewer -- it sometimes takes a locally non-obvious note to buy a
  better global grouping, and that honestly shows up as lower local
  confidence. On `ChannelPriority`/`StrictChannel`, `Global` improved
  cost and confidence slightly, since a strong reliable signal means
  smarter global choices tend to agree with local intuition rather
  than override it.
- Added two permanent regression tests
  (`global_mode_matches_or_beats_greedy_cost_on_a_real_combined_fixture`/
  `..._separate_tracks_fixture`, sharing one helper) asserting `Global`'s
  cost is never worse than `Greedy`'s on either real fixture, across
  all four strategies -- so a future change that regresses `Global`
  below `Greedy` on real content fails loudly, not just on synthetic
  cases. All exploratory comparison code (the diagnostic that produced
  the numbers above) was scratch, run via a temporary `#[ignore]`d
  test, then deleted once the numbers were captured.
- `fixtures/README.md` documents both files' shared provenance
  (["Boss Battle #6 (8 bit)"](https://opengameart.org/content/boss-battle-6-8-bit)
  by cynicmusic, CC0) and what each one is for.

### Sliding window (fixed the chunk-boundary blind spot in Global mode)

`Global` originally committed fixed, non-overlapping `LOOKAHEAD_WINDOW`-note
chunks: solve chunk, commit everything in it, start a fresh empty
chunk. This meant a note's amount of foresight depended entirely on
where it fell relative to a chunk boundary -- a note last in its
chunk got zero benefit from the notes in the next chunk, the same
blind spot as plain greedy. Verified this concretely rather than just
reasoning about it: `git stash`ed the sliding-window change, added a
test that shifts the existing adversarial fixture (prepending 3
inert filler notes so the pivot note lands exactly on the old
chunk-boundary index), ran it against the stashed (chunked) code --
failed, confirming the blind spot was real -- then `git stash pop`ped
back and confirmed the same test passes against the sliding
implementation.

- `pending` changed from `Vec<usize>` to `VecDeque<usize>`. Once it
  reaches `LOOKAHEAD_WINDOW`, every subsequent note first triggers
  `slide_pending_window` (re-solve the full current window, commit
  only the oldest pending note, pop it) before the new note joins
  the queue -- so every unlocked note is finalized only after the
  search has already seen the `LOOKAHEAD_WINDOW - 1` notes that come
  after it, regardless of position in the piece. `flush_pending_window`
  (commit everything currently pending) is unchanged in spirit, still
  used for the trailing notes at end of input and immediately before
  a locked note; both now share a `solve_pending_window` helper
  extracted from the old `flush_pending_window` body so the "search"
  and "how much to commit" concerns aren't duplicated.
- New test `finds_the_pitch_register_split_even_when_the_pivot_lands_on_the_old_chunk_boundary`,
  kept permanently (unlike the throwaway stash-based verification
  above) since it's the concrete proof this class of bug is fixed and
  stays fixed.
- Cost: re-solving every note instead of every `LOOKAHEAD_WINDOW`th
  note is roughly `LOOKAHEAD_WINDOW`x more search calls. Re-measured
  the same worst-case synthetic project (16-wide advancing chords,
  16 concurrent voices) via the same scratch-`#[ignore]`d-timing-test
  pattern: 38.7ms at 2,000 notes (was 7.1ms), 153.6ms at 8,000 notes
  (was 27.7ms) -- roughly 5-6x slower as expected, still comfortably
  interactive for an on-demand "Re-run separation" click, and still
  scales linearly with no blowup.
- Verified: `cargo fmt --check`, `cargo test` (54/54),
  `cargo clippy --all-targets --all-features -- -D warnings` all
  clean.

### Contig-mapping assignment mode (`AssignmentMode::Contig`)

User asked whether any other separation algorithm families were worth
adding beyond greedy and the windowed global search, and picked
contig mapping (Chew & Wu 2004) from the options presented — the only
candidate that's a genuinely different algorithm family (segment-and-
connect) rather than an upgrade to note-at-a-time scoring.

- `src-tauri/src/midi/voice_assignment.rs`: new
  `assign_contig_voices_with_locks`, dispatched from
  `assign_voices_with_locks` for the new `AssignmentMode::Contig`
  (`model.rs`). The piece is segmented into contigs — maximal spans of
  constant polyphony (`build_contigs`); silence ends a contig. Within a
  contig, voice-leading is treated as unambiguous: each sounding note
  seeds a pitch-ordered fragment, and at a tick where equally many notes
  end and start (constant count), departures are matched to arrivals via
  `match_succession` — same-channel replacements first (a same-tick
  replacement on one channel is the same instrument continuing; a signal
  the channel-less original paper never had), remainder by pitch order.
  At contig boundaries, fresh fragments are matched against **all**
  resting chains (not just the previous contig's) via a non-crossing
  minimum-cost alignment DP (`align_fragments_to_chains`), scored by the
  existing `score_candidates`/`CostWeights`, so all four
  `SeparationStrategy` presets apply. Opening a new chain costs
  `NEW_CHAIN_PENALTY` (100k) in the DP, so it only happens when there are
  structurally more fragments than compatible chains — the same
  convention greedy gets from its candidate filter. Matching against all
  resting chains means a voice that rests through a solo passage keeps
  its identity on re-entry (covered by a dedicated test).
- Cap: unmatched fragments beyond `max_voice_count` are forced into the
  cheapest existing chain; the replay pass flags their overlapping notes
  `VoiceCapReached`/0.0. Lowest-pitched fragments keep new-chain slots
  when the cap can't cover all of them (simple + deterministic; forced
  ones are flagged regardless). Locked notes are exempt, as everywhere.
- Locks: a chain containing locked notes claims that locked voice id
  (majority, first-encountered on ties), so a correction pulls its whole
  fragment chain into the corrected voice; every locked note is
  additionally pinned to its exact locked id afterward as a hard
  per-note guarantee (`UserLocked`/1.0). Fresh ids never collide with
  locked ids (same `allocate_new_voice_id` reservation as greedy).
- Confidence/reason reporting: new `replay_assignment_reporting` replays
  the committed ids in time order through the same rules
  `commit_window_result` reports with (first note of a voice =
  `NewVoiceNoFit`, overlap = `VoiceCapReached`, otherwise cost-gap
  confidence + `ChannelContinuity`/`ClosestPitch`).
- Zero-length notes (parser keeps them with a warning) are swept as
  lasting one tick (`effective_sweep_end`) so they can't silently fall
  out of every contig; scoring still uses real end ticks.
- Frontend: `commands.ts`'s `AssignmentMode` union gained `"CONTIG"`;
  `App.tsx`'s Search selector gained "Contig (structure)". No other
  wiring needed — the mode parameter already threads through
  `reassign_voices`.
- **Measured honestly against both real fixtures** (scratch `#[ignore]`
  test, deleted after use, same pattern as the Global-mode validation):
  - Combined fixture (single channel — the weak-channel-signal case this
    mode targets): Contig beats Greedy on total cost under Balanced
    (1645 vs 1867), ChannelPriority, and StrictChannel (and is the
    cheapest of all three modes on those last two), with a tighter max
    voice span than Greedy (48 vs 52 semitones). Global still wins
    Balanced cost (1279) and span (36). Runtime ~2.3ms vs Global's
    ~22ms at 1231 notes — both interactive.
  - Separate-tracks fixture (13 real channels): **Contig is clearly
    worse than both other modes across every strategy** (e.g.
    ChannelPriority mean confidence 0.73 vs Greedy's 0.91). Root cause,
    confirmed by measuring before/after the channel-aware succession
    change (which only improved it marginally): the non-crossing
    boundary alignment is ordered by pitch, so a channel-correct
    matching that crosses in pitch space is structurally inexpressible,
    no matter the strategy weights. This is inherent to the contig
    family's "voices don't cross" premise. Practical guidance: use
    Contig on files without a reliable channel signal; on clean
    multi-channel files StrictChannel/Greedy is already near-perfect
    (0.975 mean confidence) and Contig is the wrong tool.
- 13 new tests in `contig_tests` (greedy-parity basics, determinism,
  pitch-order succession, same-channel-over-pitch succession, the
  adversarial register-split fixture that greedy provably misses —
  structurally unambiguous under contigs, no lookahead needed —
  solo-passage chain re-entry, lock pinning + fragment pull, cap
  forcing/first-voice/locked-exempt, zero-length notes, and a
  both-fixtures × all-strategies smoke test asserting full coverage,
  summary consistency, and determinism).
- Verified: `cargo test` (67/67), `cargo clippy --all-targets
--all-features -- -D warnings`, `cargo fmt --check`, `pnpm test`
  (176/176), `pnpm lint`, `pnpm format:check`, `pnpm build` all clean.
- Not yet verified: manual `pnpm tauri dev` pass selecting "Contig
  (structure)" in the Search selector and re-running separation against
  a real file (the Rust logic and frontend wiring are covered by tests,
  but no live end-to-end click-through was run this session).

### Beam search in Global mode (window 6 → 16)

Follow-up the contig-mode measurements pointed at: Global's cost lead
suggested lookahead depth was the binding constraint, and the exhaustive
window search's `candidates ^ window` blowup capped the affordable
window at 6.

- `solve_pending_window` in `voice_assignment.rs` no longer runs the
  recursive exhaustive `search_window` (deleted); it now runs a
  width-bounded beam: at each window depth, every surviving partial
  assignment expands via the extracted `branch_targets` helper (same
  branch rules as before — top `LOOKAHEAD_CANDIDATES_PER_NOTE`
  compatible voices, "open new" when the structural budget allows,
  forced-cheapest at the cap), and only the `BEAM_WIDTH` cheapest
  expansions survive. Expansion happens **before** cloning any state
  (`(projected cost, parent, target)` tuples, `select_nth_unstable` +
  sort, then materialize only survivors) — cloning a parent's voice list
  is the expensive part, so pruned branches never pay for it.
  Determinism: ties break on (parent position, target index).
- `branch_targets` scores the whole voice list in **one**
  `score_candidates` call and picks the top 3 by capped insertion
  (`partition_point`), not a sort — this is the hottest loop in Global
  mode and per-call allocation dominated its runtime when scored
  voice-by-voice.
- Final constants: `LOOKAHEAD_WINDOW = 16`, `BEAM_WIDTH = 32`, chosen
  from a measured sweep (release, both real fixtures, scratch
  `#[ignore]` test deleted after use). Quality vs the old exhaustive
  window-6 (total committed cost, Balanced): combined fixture 1279 →
  955 (−25%), separate-tracks 1576 → 368 (−77%), with max voice spans
  down (55 → 43 on separate/Balanced). Beam 64 bought a further ~17%
  on separate-tracks at 2-3× the time (5s), window 12 lost real
  quality — 16/32 is the knee. Runtime: ~0.34s (1231 notes) / 1.4-2.5s
  (3770 notes, 12 voices) in release; the old search was ~0.1s but far
  worse. Also tried and **rejected**: a beam cost-margin prune (drop
  states > margin worse than the depth's best) — margin 64 pruned
  nothing (the beam is saturated with near-ties), margin 16 wrecked
  quality (spans 65-69 st) without real speedup; don't re-attempt it
  blind.
- **`[profile.test] opt-level = 1` added to `src-tauri/Cargo.toml`**:
  the real-fixture regression tests run the beam over thousands of
  notes; at opt-level 0 the suite took 82s (vs 1.3s before the beam).
  With light optimization it's ~10-12s. First `cargo test` after this
  change rebuilds all deps under the new profile once (~4 min);
  incremental runs are normal.

### Voice-crossing penalty (`crossing_weight` in `CostWeights`)

The other follow-up chosen from the algorithm survey: Temperley/Huron's
"avoid voice crossing" principle, previously absent — nothing stopped a
voice from taking a note that leapt over another voice still sounding
between the two pitches.

- `score_candidates` adds `crossing_count * weights.crossing_weight`,
  where `crossing_count` = number of _other_ voices still sounding at
  the note's start (`last_end_tick > note.start_tick`) whose last pitch
  lies strictly between the candidate's last pitch and the note's
  pitch. Computed via a sorted sounding-pitch list + two
  `partition_point`s per candidate (the hot beam loop stays cheap); a
  candidate's own pitch is never counted (always an endpoint of the
  strict range). **Bug caught by the fixture tests during
  implementation**: `to - from` underflows when the note repeats the
  candidate's last pitch (empty strict range ⇒ `to < from`) —
  `saturating_sub`, and a regression-tested reminder that u8/usize
  subtraction needs care.
- Weights: Balanced/ChannelPriority 2.0, RegisterPriority 3.0 (pitch
  structure is all it has), StrictChannel 0.0 (distinct instruments
  cross registers constantly; channel identity is the preset's whole
  point). No existing test expectation flipped at these values.
- **Consequence for scoring call sites**: the crossing term needs the
  full voice slice as context, so every former
  `score_candidates(std::slice::from_ref(voice), ...)` call was
  converted to full-slice scoring + index into the result (indices
  align when `require_compatible` is false): `commit_window_result`'s
  decided-cost, `replay_assignment_reporting`, contig's
  `align_fragments_to_chains` (scores each fragment against all chains
  in one call now) and its forced-at-cap path, and the test harness
  `total_cost_of_committed_assignment` (HashMap → index-aligned Vec).
  A `from_ref` call against `score_candidates` now silently computes a
  cost with no crossing context — the doc comment on the function warns
  about this.
- New test `crossing_penalty_avoids_leaping_over_a_sounding_voice`:
  two resting candidates where raw pitch distance picks the voice that
  would leap over a third, still-sounding voice; the term flips it.
- Measured on both fixtures (same scratch pattern, deleted after use;
  crossings metric = committed notes that leapt over a sounding voice,
  weight-independent so comparable before/after): Global's crossings
  drop 30-45% everywhere (combined Balanced 68 → 39; separate
  ChannelPriority 303 → 242) and combined-fixture max spans tighten to
  40 st under all three non-strict strategies (were 47-51). Greedy's
  crossings barely move (119 → 115) — expected, greedy can only avoid
  a crossing when an alternative compatible voice exists at pick time.
  Weights deliberately left at these first values rather than tuned
  further against one fixture pair.
- Verified (both changes together): `cargo test` (68/68, 1 new),
  `cargo clippy --all-targets --all-features -- -D warnings`,
  `cargo fmt --check`, `pnpm test` (176/176), `pnpm lint`,
  `pnpm format:check`, `pnpm build` all clean. No frontend changes —
  both are internal to the Rust cost model/search, no new command
  parameters or UI.
- Not yet verified: manual `pnpm tauri dev` pass re-running separation
  in Global mode against a real file to eyeball the (measurably
  better) groupings.

### Smart import: percussion isolation, track-name labels, strategy suggestion

User chose this slice ("making the parsing more intelligent" and "big UX
wins" turned out to be the same work) over pure-UX candidates. Three
pieces, all landing at import time:

- **Percussion isolation.** `assign_voices_with_locks`
  (`voice_assignment.rs`) now runs a pre-pass before dispatching to any
  mode: channel-10 (0-indexed `PERCUSSION_CHANNEL = 9`) notes go straight
  to a dedicated `PERCUSSION_VOICE_ID = "percussion"` voice (label
  "Percussion", new `AssignmentReason::Percussion`, confidence 1.0), and
  the pitched remainder runs through Greedy/Global/Contig as before —
  GM drum "pitches" are drum identities (36 = kick), and the cost model
  was interleaving kicks into basslines wherever the numbers landed
  close (regression-tested:
  `a_drum_note_no_longer_attracts_the_bass_line`). Locks beat the
  routing (a percussion note locked elsewhere follows its lock); the
  percussion voice sits outside `max_voice_count`; a pitched note locked
  _into_ the percussion voice merges into one listing.
  `assign_heuristic_voices` (the parser's import path) now goes through
  this same choke point, so import and re-run behave identically. On the
  real separate-tracks fixture this routes 840 drum notes out of the
  pitch model.
- **Track names → voice labels.** The parser now captures each track's
  first `TrackName` and labels every voice with its majority source
  track's name (ties to the lowest track index; duplicates get " 2"/" 3"
  suffixes; unnamed tracks keep "Voice N" defaults). **Skipped when only
  one track bears notes** (unless it's an app-exported file) — caught by
  running against the real combined fixture, where the lone track's name
  ("Boss Battle 6 V1") is the _song's_ name and stamping it on all 8
  voices was noise. On the separate-tracks fixture this yields "Bass",
  "Lead Guitar", "Guitar Left/Right", "Percussion".
  **Export side:** `exporter.rs` now writes each voice's real label as
  its `TrackName` (so exports open with meaningful names in any DAW and
  labels round-trip back on reimport — new test
  `exports_voice_labels_as_track_names_and_reimports_them`). That name
  used to be the fixed sentinel the parser detected app-exported files
  by; detection moved to a `Text` meta marker
  (`EXPORTED_VOICE_TRACK_MARKER` in `mod.rs`), with the legacy
  `EXPORTED_VOICE_TRACK_NAME` sentinel still recognized so pre-change
  exports keep round-tripping (regression-tested). `build_export_smf`'s
  `Smf` lifetime is now tied to the project (labels are borrowed), so
  test call sites bind the project before calling.
  **Frontend:** new `seedVoiceLabelsFromImport` (`voiceManagement.ts`)
  seeds the editable label map from import with only non-generic labels
  ("Voice N" defaults stay out so index-based renumbering keeps
  working); `buildVoiceList` falls back to "Percussion" for the
  percussion voice id.
- **Strategy suggestion.** New `suggest_strategy` in `parser.rs`
  analyzes the melodic (non-percussion) channel distribution:
  ≥2 significant channels (≥5% of melodic notes each) with no channel
  above 60% → `StrictChannel`; a dominant channel or a single channel →
  `RegisterPriority` (with reason text saying why); notes-free files →
  `Balanced`. If drums were routed, the reason says so. Ships as a new
  required `MidiProjectDto.strategy_suggestion: StrategySuggestionDto
{ strategy, reason }` (fixture literals updated on both sides, Rust and
  TS). The frontend preselects the Strategy dropdown from it on import
  (`applyImportedProject`) and shows
  `formatStrategySuggestion(...)` as a second full-width row in the
  separation-summary banner (`.strategy-suggestion` in `global.css`).
  Validated against both real fixtures: combined → RegisterPriority
  (the strategy the register-drift work established as right for it),
  separate-tracks → StrictChannel (the strategy that measured 0.975
  mean confidence).
- Housekeeping: `SeparationStrategy` (TS) moved from `commands.ts` to
  `midiProject.ts` (it's now a domain concept appearing in the imported
  project), re-exported from `commands.ts` so callers keep one import
  site; the TS `AssignmentReason` union also gained the previously
  drifted `USER_LOCKED`/`VOICE_CAP_REACHED` alongside the new
  `PERCUSSION`.
- Verified: `cargo test` (83/83 — 5 new percussion, 8 new parser, 1 new
  exporter round-trip, plus the single-track-label refinement test),
  `cargo clippy --all-targets --all-features -- -D warnings`,
  `cargo fmt --check`, `pnpm test` (180/180 — new
  `seedVoiceLabelsFromImport`, percussion-fallback, and
  `formatStrategySuggestion` tests), `pnpm lint`, `pnpm format:check`,
  `pnpm build` all clean. Real-fixture behavior confirmed via a scratch
  `#[ignore]` print test (deleted after use, findings above).
- Not yet verified: manual `pnpm tauri dev` pass — import a
  multi-channel file and eyeball the seeded labels, the preselected
  strategy + banner hint, and the Percussion voice in the legend.

### UI polish: collapsible warnings, uniform voice-legend grid

Two user reports from live use after the smart-import slice:

- **"Recoverable import warnings" can be huge.** The section now wraps
  its content in a native `<details>`/`<summary>` (collapsed by
  default — no JS state needed), with the count in the summary line;
  `.warning-list` is additionally capped at `max-height: 260px` with
  its own scroll so even expanded it can't dominate the page. The old
  `.warnings h2`/`.warnings > p` selectors became
  `.warnings summary`/`.warnings details > p`.
- **Voice rows weren't uniform width** — `.voice-legend ul` was a
  wrapping flexbox of intrinsic-width rows, so a voice with a long
  label, wide stats text ("840 notes, pitches 27-87"), or a wide
  longest-merge-option pushed neighbors out of alignment (worse now
  that real track names exist). Changed to
  `grid-template-columns: repeat(auto-fill, minmax(360px, 1fr))`
  (uniform cells); the stats span takes `flex: 1` with ellipsis inside
  its row, `.voice-merge-select` got a fixed 104px width, and
  `.voice-name-input` widened 72px → 110px with `text-overflow:
ellipsis` — closing the long-documented "label clips mid-character
  with no cue" cosmetic issue from the original roadmap Phase 1
  findings, which real track-name labels made much more visible.
- Presentational only, no logic changes. Verified: `pnpm test`
  (180/180, unchanged), `pnpm lint`, `pnpm format:check`, `pnpm build`
  all clean. Visual confirmation left to the user's already-running
  `pnpm tauri dev` session (hot-reloads CSS/JSX), since these are
  pure-CSS/markup changes in the untested-by-convention category.

### Sampled piano playback instrument

User request: the chiptune oscillators "can be a bit much when the music
is a bit chaotic" — add a decent-sounding piano option.

- **Samples**: bundled the Salamander Grand Piano set (Yamaha C5 by
  Alexander Holm, CC-BY-3.0 — see
  `public/samples/salamander/ATTRIBUTION.md`) as 30 mp3s (~2.0MB total),
  every minor third A0-C8, from the Tone.js audio collection. Served as
  static Vite `public/` assets, so they ship inside the Tauri bundle and
  need no network at runtime.
- **New `pianoSampler.ts`**: pure `nearestSamplePitch` (round to the
  3-semitone grid, clamped to A0-C8) and `sampleFileForPitch` (sharp
  spelling, e.g. "Ds4.mp3"), plus the thin `PianoSampler` fetch/decode
  cache. A failed load clears the cached promise so a later attempt
  retries instead of being poisoned forever.
- **`playbackEngine.ts`**: `play(notes, instrument)` now dispatches per
  note to the existing oscillator path or a new
  `AudioBufferSourceNode` path (`playbackRate = 2^(Δsemitones/12)`,
  ≤1.5 st shift). Piano notes are mixed at `note.gain × 2.5` (samples
  decay naturally instead of holding full amplitude) with a 0.1s
  note-off release, through a shared `DynamicsCompressorNode` bus so
  dense/chaotic chords don't clip. `ActiveNode` generalized from
  `oscillator` to `source: AudioScheduledSourceNode` — `stop()`
  semantics unchanged. `prepare(instrument)` loads the sample set (no-op
  for chiptune); if samples aren't loaded at `play` time (fetch failed),
  it falls back to chiptune synthesis rather than playing silence.
- **`usePlaybackEngine.ts`**: takes `instrument` as a third parameter.
  `startFrom` is now async (awaits `prepare` before scheduling) with a
  `playRequestIdRef` guard — pause/stop/new-play/new-import all bump it,
  so a slow first sample load can't start stale playback after the user
  moved on. An effect preloads the samples the moment the instrument
  select switches to piano, so the first Play doesn't stall. Matches the
  existing solo-voice precedent: an instrument change during playback
  takes effect on the next play/seek, not mid-flight.
- **`App.tsx`**: `instrument` state plus a "Sound" `<select>`
  (Chiptune/Piano) in the playback toolbar between Stop and the time
  readout; `.instrument-label`/`.instrument-select` reuse the existing
  strategy-select styles in `global.css`.
- **`scheduledNotes.ts`**: `ScheduledNote` gained `pitch` (alongside
  `frequency`) so the sampler can pick the nearest sample.
- Verified: `pnpm test` (188/188 — new `pianoSampler.test.ts` covering
  grid rounding, ≤1.5-semitone bound over the whole range, clamping,
  and file naming; `scheduledNotes.test.ts` asserts the new `pitch`),
  `pnpm lint`, `pnpm format:check`, `pnpm build` all clean. No Rust
  changes. Manually drove the real dev-server bundle (same faked-IPC
  Playwright technique as prior passes, against the user's already-
  running dev server): chiptune Play triggers zero sample fetches;
  selecting Piano preloads all 30 samples (all HTTP 200); piano Play
  advances the readout; minimap seek mid-play, rapid Play/Pause cycles,
  and switching back to chiptune all behave; and a probe aborting every
  sample request still plays via the chiptune fallback — all with zero
  console/page errors. **Stated limitation, same as the original
  playback phase**: automation confirms scheduling/UI correctness, not
  how it sounds — a human listen (piano tone, no clipping on dense
  passages, the 2.5× gain level) is the remaining check.

### Snapshot/diff/compare feature (Slices 1-4) and a permanent Playwright E2E suite

User-provided plan (`PLAN.local.md`, kept out of the repo like every other
plan file, gitignored via matching the existing `*.local` glob's spirit —
see the file for the full slice breakdown and Binding Contracts C1-C7)
implementing editor snapshots, a voice-matched assignment diff engine, and
a diff summary panel — the foundation slices of a larger snapshot/compare/
review roadmap. Each slice was committed independently with its own
verification pass.

- **Slice 1 — snapshot data model.** New `src/app/editorSnapshots.ts`:
  `NamedSnapshot` wraps the existing `EditorSnapshot` (from
  `editorHistory.ts`) with `id`/`name`/`createdAt`/`source`/
  `rerunSettings` rather than duplicating its fields, so `project` and
  `rangeAssignedNoteIds` are always captured together with the three
  already-tracked pieces of state — a deliberate guard against two
  documented bugs: the Phase-7 half-revert (restoring overrides without
  `project` across a re-run boundary) and the range-provenance bug
  (restoring overrides without `rangeAssignedNoteIds`).
  `materializeAssignments` (note id -> effective voice id) was added here
  first, then relocated to `domain/midi/voiceAssignments.ts` next to
  `applyVoiceOverrides` once the diff engine (Slice 3) needed it — a
  domain module importing from the app layer would have inverted the
  codebase's existing one-way dependency direction; `editorSnapshots.ts`
  re-exports it for its own callers.
- **Slice 2 — snapshot UI + auto-snapshots.** A `.editor-snapshots` panel
  (Save/Restore/Rename/Delete). Automatic snapshots fire on import, and on
  "Before rerun"/"After rerun" — the before-rerun one is captured inside
  `handleReassign`'s existing closure at the exact point
  `pushHistorySnapshot()` already captures pre-mutation state, so a failed
  re-run records no snapshot either. Restore pushes the current state onto
  `editorHistory` first, then applies the target via the same setter
  sequence `handleUndo` uses — restore is itself a normal undoable action,
  not a special case. Restoring rewrites `voiceOverrides`, which doubles
  as the lock set the next re-run honors, so the panel says so directly.
  Re-run settings travel with a snapshot but only apply via an explicit
  "Use these settings" button — restoring never silently changes the
  Strategy/Search/Max-voices selectors, since those are documented UI
  preferences, not corrigible state. Auto-generated before/after-rerun
  entries are capped at 5 each (oldest dropped); import/manual/restore
  snapshots are never pruned. A new import replaces the snapshot list
  entirely, since note ids embed the source track index and are
  meaningless across a different import.
- **Slice 3 — voice-matched assignment diff engine.** New
  `src/domain/midi/assignmentDiff.ts`. `matchVoices` pairs two sides'
  voices by maximum shared-note overlap (greedy), not by id — a full
  re-run reallocates fresh `voice-N` ids, so id-based comparison would
  read every re-run as "all voices removed, all voices added" even when
  the actual grouping barely changed. The percussion voice is pre-matched
  to itself by its fixed id when present on both sides, and excluded
  entirely (never added/removed/matched) when present on only one —
  its count is reported separately via `percussionDelta`.
  `compareAssignments` operates only on materialized (post-override)
  assignments, computes `changedNoteIds` against the _matched_ voice
  (so a permutation-only re-run reports zero reassignments), separates
  notes-only-on-one-side from genuine reassignments, tracks
  `locksPreservedCount`, and gates confidence improved/worsened deltas on
  both sides sharing the same strategy _and_ search mode — Global mode
  measurably produces lower confidence for better assignments (see the
  register-aware/strategy-selector entries above), so a cross-mode
  confidence comparison would be actively misleading rather than merely
  imprecise. `diffAssignments` is the entry point: it refuses to compare
  two (near-)disjoint note-id sets (below 50% shared) rather than
  rendering a meaningless full diff — this is the case that happens
  whenever one side crossed an export/reimport boundary, since note ids
  are regenerated on reimport.
- **Slice 4 — diff summary panel.** A `.diff-summary` "What changed?"
  section with a comparison-target `<select>` (Import / most recent
  snapshot / any snapshot by name) feeding `diffAssignments(target,
current)`. Confidence renders "Not comparable" instead of numbers when
  gated off; the disjoint-id guard renders its `reason` instead of a
  diff. The selected target id is App-level state future slices (piano
  roll overlay, scoped playback) will read.
  - **Validated on the real running app, not just unit tests**: a
    faked-IPC Playwright pass confirmed a Register-priority re-run that
    reallocated voice ids (`voice-1`/`voice-2` -> `voice-5`/`voice-6`)
    reported **0 voices added, 0 removed, 1 genuine reassignment** — the
    concrete proof that voice-matching prevents the diff from reading as
    id-permutation noise, which was the core risk an architecture review
    flagged before implementation started.
  - Verified per-slice: `pnpm test` (252/252 across all four slices),
    `pnpm lint`, `pnpm format:check`, `pnpm build` all clean at every
    commit. No Rust changes — entirely frontend.

**Follow-up, same session**: the user found the diff panel's raw numbers
hard to eyeball in isolation and asked for real GUI regression tests
instead of another throwaway verification script, plus named scenarios
that double as a manual-testing guide. Set up a permanent Playwright E2E
suite (see the new `e2e/` Code Map entry above for the fixture design):

- `@playwright/test` added as a devDependency (browsers were already
  cached at `%LOCALAPPDATA%/ms-playwright` from prior throwaway-script
  passes); `playwright.config.ts` at the repo root, `pnpm test:e2e` /
  `pnpm test:e2e:ui` scripts added.
- `e2e/snapshots.e2e.ts` (5 scenarios: import creates one snapshot;
  manual save/rename/delete; re-run records before/after-rerun
  snapshots; **restoring a pre-rerun snapshot reverts the voice
  structure and undoing that restore reverts back** — the scenario this
  whole slice's C4 contract exists to protect; "Use these settings"
  applies without restoring state) and `e2e/diff-summary.e2e.ts` (3
  scenarios: zero-diff baseline; the id-reallocation-is-not-noise claim
  from Slice 4's manual pass, now a permanent regression test; confidence
  comparability gating both ways) replace what were one-off `.cjs`
  scratch scripts with permanent, named, committed specs.
- One real bug caught while writing the specs, in the _test_ code, not
  the app: a Playwright `Locator` built from `.filter({ has: ... })`
  doesn't re-evaluate its filter after the underlying DOM changes (e.g.
  after renaming a snapshot's name input) — the "rename" test had to
  re-derive the row locator by its new value before the subsequent
  "delete" step, or the click times out waiting for a filter that no
  longer matches anything.
- `.gitignore` gained `/playwright-report`, `/test-results`,
  `/blob-report`. `e2e/*.e2e.ts` naming (not `*.spec.ts`/`*.test.ts`)
  was chosen specifically so vitest's zero-config default test glob
  never picks these files up — no vitest config changes were needed.
- Verified: all 8 E2E specs pass in ~3s reusing the already-running dev
  server (`reuseExistingServer` locally); `pnpm test` (252/252,
  unchanged), `pnpm lint`, `pnpm format:check`, `pnpm build` all clean.

### Coverage tooling, then E2E specs for the rest of the pre-existing app

Follow-up, same session: user asked whether more test coverage was
possible/worthwhile. Installed `@vitest/coverage-v8` as a permanent
`pnpm test:coverage` (not a one-off) to answer with real numbers instead
of guessing. Findings, grounded in data: `domain/midi` 96%, the new
`editorHistory.ts`/`editorSnapshots.ts` both 100% — the visible 0%
categories (`App.tsx`, `PianoRoll.tsx`, `drawPianoRoll.ts`'s canvas draw
calls, `playbackEngine.ts`) are exactly the categories this file already
documents as deliberately excluded from unit testing in favor of
E2E/manual verification, not new findings. The one real, actionable gap:
the E2E suite (previous entry above) only covered Slices 1-4
(snapshots/diff), leaving the rest of the app's pre-existing feature
surface — everything previously "verified" only via one-off throwaway
scripts — with zero permanent regression protection. User agreed to work
through it, no particular priority order.

Added 8 new spec files (34 new scenarios) to `e2e/`, one per feature area,
reusing/extending `e2e/fixtures/tauriMock.ts`:

- **`import-export.e2e.ts`**: successful import (file summary/details),
  failed import (`.inline-error` banner, no project loaded), successful
  export (`.export-success` banner with counts/path), failed export.
  `installFakeTauri` gained `importError`/`exportError`/`reassignError`
  options (`CommandError` — `{code, message}`, thrown from the relevant
  fake command so `toCommandError`'s shape check picks it up correctly)
  to drive these. Drag-and-drop import stays out of scope, same as native
  file dialogs — Tauri 2 intercepts it at the webview level
  (`getCurrentWebview().onDragDropEvent`, not an ordinary HTML5 drop
  event), which would need faking the full event-emission protocol for
  little marginal coverage beyond the button path (both end at
  `import_midi`).
- **`voice-legend.e2e.ts`**: `+ New voice`, rename, merge (+ undo),
  solo toggle, reorder. **Real gotcha hit while writing the reorder
  test**: voice labels fall back to a positional `Voice ${index+1}`
  default when no explicit `voiceLabels` entry exists, so they _shift
  with reordering_ — a label isn't a stable identity anchor unless the
  voice has actually been renamed. Fixed by renaming each voice first
  (Bass/Lead/Drums) so the row-locator helper keeps tracking the same
  voice through the reorder.
- **`selection-and-reassignment.e2e.ts`**: swatch-click selection ->
  1-9 bulk reassignment -> undo/redo, Escape-clears-selection,
  single-vs-multi-note detail view. Deliberately drives selection via the
  voice-swatch click (a real, already-supported path) rather than direct
  canvas click/marquee — replicating `buildViewport`'s pixel math just to
  click the right spot would be high-effort for gesture logic that's
  already ~100% unit-tested (`selection.ts`/`hitTest.ts`); the swatch
  path reaches the actually-untested part (App.tsx's keydown handler).
- **`paint-mode.e2e.ts`**: the one canvas gesture worth reproducing
  pixel-for-pixel, since nothing else reaches `onPaintNotes ->
pushHistorySnapshot -> setVoiceOverrides`. A `noteScreenCenter` helper
  mirrors `coordinates.ts`'s `tickToX`/`pitchToY` and `hitTest.ts`'s
  `PIANO_ROLL_LABEL_WIDTH` gutter offset, at the _default_ zoom/pan where
  both `visibleTickRange` and `visiblePitchRange` are proven identity
  transforms over the full project span by their own unit tests — so the
  math holds without replicating zoom/pan state. Real canvas
  `page.mouse.move/down/up` click on a computed note position correctly
  reassigns it, as one undo step. Also covers the paint-mode number-key
  brush-select branch (vs. bulk-reassign) and the toolbar hint text.
- **`pitch-ranges.e2e.ts`**: rule-list descriptions from marker pitches,
  Apply-ranges redistribution by pitch, undo, and — the one worth calling
  out — reapplying ranges after a hand correction preserves the
  hand-corrected note rather than silently snapping it back
  (`applyRangePatchPreservingHandCorrections`'s whole reason to exist).
  Hit one arithmetic mistake while writing it (an intermediate note-count
  assertion was off by one voice's worth of notes) — caught immediately
  by the test failing, not shipped.
- **`review-mode.e2e.ts`**: flagged-count button, first-flagged-by-time
  selection, `Tab`/`Shift+Tab` stepping with wraparound in both
  directions — a direct behavioral spec of `findNextFlaggedNoteId`.
- **`playback.e2e.ts`**: Play advances the real time readout (genuine
  Web Audio, not simulated), Pause freezes it, Stop resets to zero,
  switching to the Piano instrument preloads samples against the dev
  server's real static assets with zero console errors. `playwright.config.ts`
  gained `launchOptions.args: ["--autoplay-policy=no-user-gesture-required"]`
  globally so a real click-driven `AudioContext.resume()` can't be left
  suspended by Chromium's autoplay policy in some headless configurations.
  Minimap-click seeking stays out of scope — a second canvas-coordinate
  surface with lower marginal value than Play/Pause/Stop.
- **`voice-diagnostics.e2e.ts`**: suspicious-voice flagging (mixed
  channels), "Focus in roll" (select + solo), single-voice channel split,
  undo, and the batch "Split all mixed-channel voices" action.

**A second, more consequential bug caught while writing these — a
systemic footgun worth remembering**: Playwright's `getByLabel` does
_substring_ matching by default, not exact matching. A channel-split
repair names its new voice `"<source label> Channel N"` (e.g. "Voice 1
Channel 2") — a literal superstring of the source voice's own label — so
an inexact `getByLabel("Select notes in Voice 1")` also matched the
split-off voice's swatch, producing a Playwright strict-mode "resolved to
2 elements" error. Root-caused via the failure's own captured
accessibility-tree snapshot (`error-context.md`) rather than guessing.
Fixed by adding `{ exact: true }` to every `voiceRow` helper's
`getByLabel` call across all affected spec files, and anchoring
`diagnosticRow`'s `hasText` filter on `` `^${label}:` `` (matching
`formatVoiceDiagnosticSummary`'s own `"<label>: "` separator) for the
same reason. Any future spec that locates a row by a voice's label should
default to exact matching from the start.

- Verified: `pnpm test:e2e` (42/42, up from 8, ~8s total), `pnpm test`
  (252/252, unchanged), `pnpm lint`, `pnpm format:check`, `pnpm build`
  all clean. No Rust changes.

### Paint mode 2.0 — pencil/brush/lasso tools with a drawn cursor overlay

User request: make paint mode "more intuitive and easier to use ...
like painting in Photoshop", with visible cursor shapes/sizes and a
freehand shape selector. Paint mode's single gesture (hit-test the one
note under the pointer) became three sub-tools with real cursor
feedback:

- **Tools** (`PaintTool` in the new `paintBrush.ts`, see Code Map):
  **Pencil** is the original exact-note-under-cursor behavior. **Brush**
  (the new default) paints every note within a resizable round brush,
  hit-tested as a capsule swept between consecutive pointer samples so a
  fast stroke can't skip notes between move events. **Lasso** accumulates
  a freehand path, live-previews every enclosed note (recomputed from
  scratch per move, so backing off a region un-previews it), and commits
  on release. All three flush through the existing single
  `onPaintNotes(ids)`/`pushHistorySnapshot` path — one undo step per
  stroke, unchanged.
- **Cursor overlay**: a second, pointer-transparent `<canvas>` in
  `.piano-roll-shell`, driven by a `requestAnimationFrame` loop reading
  refs (never React state — pointer moves don't re-render). Native cursor
  hidden via `cursor: none` while paint mode is active in piano view.
  Draws a voice-colored brush ring (dual-stroked dark halo + accent so it
  reads over any background, gray dashed when no voice is active), pencil
  crosshair, lasso path with animated marching ants and voice-tinted
  fill, and a transient "N px" size HUD when the radius changes.
- **Brush size**: toolbar slider, `[`/`]` keys, and Alt+wheel over the
  canvas (handled before the pan/zoom branches in the non-passive wheel
  listener) all funnel through `stepBrushRadius` (multiplicative, min-1px
  step, clamped 6-72). Alt while brushing _removes_ notes from the
  in-progress stroke.
- **Toolbar/shortcuts** (`App.tsx` owns `paintTool`/`brushRadius`):
  segmented Pencil/Brush/Lasso control with inline SVG icons, size
  slider, and an active-voice chip. `P`/`B`/`L` switch tools (entering
  paint mode; same key again exits), `Escape` now exits paint mode
  (instead of clearing selection) after `PianoRoll`'s own listener
  cancels any in-progress stroke. Leaving paint mode mid-stroke discards
  the uncommitted preview via an `isPaintCursorActive` effect, so preview
  colors can't linger without a real assignment behind them.
- **E2E gotcha worth remembering**: the new toolbar row made the page
  tall enough that the canvas's lower half sat below Playwright's 720px
  viewport. Raw `page.mouse` events (unlike `locator.click`) never
  auto-scroll — a `mouse.down` below the fold silently hits nothing
  (`document.elementFromPoint` returns null; root-caused with a
  temporary elementFromPoint probe, not guessing). The shared `canvasBox`
  helper now calls `scrollIntoViewIfNeeded()` first. Also, the overlay
  is a second canvas, so `.editor-grid canvas` locators need `.first()`
  (updated in `voice-lanes.e2e.ts` too).
- Verified: `pnpm test` (309/309, including new `paintBrush.test.ts`
  covering clamp/step, stationary + swept capsule stamps, gutter
  clipping, and lasso enclosure/edge cases), `pnpm lint`,
  `pnpm format:check`, `pnpm build`, `pnpm test:e2e` (57/57 — 4 new
  paint specs: brush drag across two notes as one undo step, lasso
  enclosure excluding an outside note, `[`/`]` resize reflected in the
  toolbar readout, Escape exiting paint mode; one unrelated
  `playback.e2e.ts` piano-sample flake under full-suite parallelism
  passed in isolation and in the final full run). No Rust changes.

### Smart selection (chord / top-bottom line / context menu) + magic wand

Follow-on to Paint mode 2.0, from the same user conversation: selection
was purely geometric (click/marquee/lasso) even though every note
carries the musical facts (pitch, boundaries, voice). New pure module
`smartSelect.ts` (see Code Map) exposes them as gestures:

- **Double-click a note** (select mode) selects its vertical chord —
  `selectChord`, boundaries within `chordToleranceTicks(ppq)` (a 32nd
  note) of the anchor's.
- **Right-click context menu** (`PianoRoll.tsx` state + a fixed
  full-viewport backdrop that also swallows scrolls): _Select chord_,
  _Select phrase_, _Keep top line only_ / _Keep bottom line only_ (shown
  when 2+ notes are selected; skyline sweep over the selection), and an
  _Assign N notes to_ row of voice swatches. DAW targeting convention:
  right-click on a selected note acts on the whole selection, on an
  unselected note just that note. Assign flows through App's new
  `handleAssignNotesToVoice` → `applyNoteReassignment` (extracted from
  `handlePaintNotes`, same undo/range-provenance path).
- **Magic wand** — fourth `PaintTool` (`W`, sparkle cursor, "Reach"
  slider 1-12 semitones): one click flood-fills the connected melodic
  run around the hit note (`selectPhrase`: time-adjacent within one beat,
  pitch jump ≤ reach) into the active voice; dragging floods each newly
  touched note's phrase additively. Same commit path as every other
  stroke — one undo step.
- Pointer-gesture hardening this required: `handlePointerDown`/`Up` now
  ignore non-primary buttons (a right-click used to silently start a
  marquee/paint gesture), and the canvas suppresses the browser's own
  context menu everywhere on the roll.
- **E2E gotcha, same family as Paint 2.0's below-the-fold one**: a
  cached `canvas.boundingBox()` goes stale after any locator click that
  auto-scrolls (voice swatch, Undo). `smart-select.e2e.ts` re-resolves
  the box (scrollIntoViewIfNeeded + boundingBox) immediately before
  every raw `page.mouse` gesture instead of caching it per test — the
  "keep top line" spec failed exactly this way (menu opened at stale
  coordinates) before the fix.
- Verified: `pnpm test` (325/325, 16 new in `smartSelect.test.ts`:
  chord tolerance/exclusion, skyline including partial-span tops and
  unison ties, phrase bidirectional walk/gap break/jump break/overlap/
  chained hops), `pnpm lint`, `pnpm format:check`, `pnpm build`,
  `pnpm test:e2e` (62/62 — new `smart-select.e2e.ts` covering
  double-click chord, menu chord-select → assign-selection with undo,
  assign-unselected-note, keep-top-line; plus a wand phrase-fill spec in
  `paint-mode.e2e.ts`). Screenshots of the open context menu and wand
  cursor confirmed against the real dev-server bundle. No Rust changes.

### Audition-on-gesture + confidence heatmap view

The last two items from the paint/smart-select idea list, same user
conversation:

- **Audition** (DAW-style, default on, "Audition: on/off" toggle next to
  the Sound select): clicking or painting a note plays a short quiet
  blip at its pitch. New pure `buildAuditionNotes` in
  `scheduledNotes.ts` maps notes to immediate short `ScheduledNote`
  blips (quieter than playback, capped at 6, keeping each voice's
  waveform so a note sounds like its voice); new `audition(notes)` on
  `usePlaybackEngine` feeds them to the existing engine — so audition
  got piano-sample support and the suspended-AudioContext resume for
  free, and skips entirely while transport playback runs. `PianoRoll`
  fires `onAuditionNotes` from pencil/brush/wand stamps and click
  selects through a ~70ms throttle (a brush sweep sounds like a run,
  not a machine gun); the double-click chord gesture bypasses the
  throttle deliberately, since the preceding click's blip would
  otherwise suppress the chord — the whole point of that gesture.
- **Confidence heatmap** ("Confidence heat: on/off" button or `H`):
  recolors notes by `assignmentConfidence` — new pure
  `confidenceHeatColor` in `drawPianoRoll.ts` (hue sweep, red 0 →
  green 1; saturation/lightness fixed so nothing reads as "dimmed"
  instead of "uncertain"). `NoteRenderContext` gained an optional
  `confidenceHeatmap` flag (optional so every existing
  `resolveNoteRenderStyle` call site/test stayed valid);
  `drawPianoRoll`/`drawVoiceLanes` take a trailing param. Precedence:
  an in-progress paint-preview keeps the target voice's color even in
  heat view (live stroke feedback wins); selection stroke and the
  dashed low-confidence outline render unchanged on top. A gradient
  legend ("uncertain → certain") shows in the toolbar while active.
- Verified: `pnpm test` (333/333 — new `buildAuditionNotes` cases in
  `scheduledNotes.test.ts`, `confidenceHeatColor` + heat-mode
  `resolveNoteRenderStyle` cases in `drawPianoRoll.test.ts`),
  `pnpm lint`, `pnpm format:check`, `pnpm build`, `pnpm test:e2e`
  (65/65 — new `heatmap-and-audition.e2e.ts`, whose heatmap spec
  samples a real canvas pixel via `getImageData` to prove the note
  actually recolors blue→red, not just that a button toggled; the
  audition spec asserts a real click-blip produces zero page errors).
  Heatmap screenshot confirmed against the real dev-server bundle.
  **Stated limitation, same as playback's**: e2e proves audition
  schedules without erroring; whether it _sounds_ right needs a human
  ear in `pnpm tauri dev`. No Rust changes.

### Overlap conflict review, ruler range selection, and Smart Fix Suggestions

Follow-on correction UX work after the paint/wand/audition/heatmap pass:

- **Overlap conflict review + ruler selection.** New `src/domain/midi/voiceConflicts.ts` detects same-voice overlaps for non-percussion voices, exposes conflict note IDs for the piano-roll underline cue, and mirrors flagged-note stepping with `findNextConflict`. Export readiness now reports same-voice overlaps because monophonic chiptune voices cannot represent them faithfully. The time ruler now supports drag-to-select-by-tick-range and click-to-seek. Verified in the prior commit with `voiceConflicts.test.ts`, `exportReadiness.test.ts`, `drawPianoRoll.test.ts`, and `e2e/conflicts-and-ruler.e2e.ts`.
- **Slice 11 smart fix suggestions.** New `src/domain/midi/smartFixSuggestions.ts` builds conservative correction suggestions: select nearby low-confidence clusters, merge tiny non-percussion voices into the nearest non-overlapping voice, and reconnect adjacent phrase notes split across voices. Suggested edit actions intentionally compose existing App paths (`applyNoteReassignment` and `handleMergeVoice`) so they push undo history, write lock overrides, clear range provenance for touched notes, and update the active/selected voice state like manual corrections. Suggestions exclude Percussion and avoid touching locked notes.
- **UI and tests.** `App.tsx` adds a compact **Smart fixes** section below voice diagnostics. Unit coverage lives in `smartFixSuggestions.test.ts`; end-to-end coverage in `e2e/smart-fixes.e2e.ts` drives the real UI and confirms an assign suggestion locks a split phrase note into the target voice. `MANUAL_TEST_CASES.md` now covers time-ruler selection/seek, overlap review, and smart fixes.
- **Still manual by nature:** suggestion quality should be validated on real MIDI files before treating the heuristics as authoritative; the panel is deliberately advisory and leaves selection/assignment visible to the user.

### Fullscreen MIDI editor workspace

Added a workspace fullscreen mode for the piano-roll editor. `App.tsx` now wraps the piano-roll toolbar and editor grid in a `MIDI editor workspace` section with a **Fullscreen workspace / Exit fullscreen** toggle. The mode is CSS-fixed to the viewport and keeps the playback controls, view toggles, paint mode controls, brush/reach options, heatmap toggle, and toolbar hints visible above the expanded piano roll. `e2e/fullscreen-workspace.e2e.ts` verifies the canvas grows and paint controls remain visible. `MANUAL_TEST_CASES.md` has the corresponding manual checklist.

- **Not yet committed.** This section and its code (`App.tsx`, `global.css`, `e2e/fullscreen-workspace.e2e.ts`, `MANUAL_TEST_CASES.md`) exist only in the working tree as of this note.
- Verified: `pnpm test` (357/357), `pnpm lint`, `pnpm format:check`, `pnpm build` all clean; `pnpm test:e2e` (70/70, including `fullscreen-workspace.e2e.ts`). No Rust changes.

### Master-plan Feature 6 — automated E3 complete; manual acceptance pending

Feature 6 turns Piano and Voice lanes into two geometry adapters over the same editor controller,
commands, branch histories, and render-style resolver. The commit-sized implementation through E2
is recorded in `VOICE_LANE_PARITY_PLAN.md` (A1 `abed4fe` through E2 `6d12081`): canonical geometry
and clipping, a dense-lane viewport, correspondence-aware split navigation, selection/context/smart
gesture parity, all four paint tools, dynamic/side-qualified accessibility names, and common render
cues. Pitch-range markers remain deliberately piano-only with symmetric disabled controls and
help; no transition silently switches view or interaction mode.

The E3 slice adds two regression boundaries that were not in the earlier 106-test Playwright
suite:

- `e2e/split-screen.e2e.ts` proves a Voice-lane edit on active side B changes only B, creates only
  B history, and leaves side A plus its undo stack intact;
- `e2e/voice-lanes.e2e.ts` proves `pointercancel` cannot leave a Brush stroke latched or commit
  assignments/history. `PianoRoll` clears marker, marquee, cursor, and paint-stroke state on cancel,
  and canvases opt out of native touch gestures so pointer ownership stays explicit.

Automated E3 evidence is green:

- `pnpm test` — 601/601 unit tests;
- `pnpm lint` and `pnpm build`;
- targeted Prettier checks for all Feature 6/E3 files;
- `pnpm test:e2e -- --workers=1` — 108/108 serial Chromium tests.

The repo-wide `pnpm format:check` still flags only the pre-existing untouched
`native-e2e/native-shell.e2e.mjs`; do not mix that unrelated cleanup into the E3 slice.

Then run `pnpm tauri dev` and complete `MANUAL_TEST_CASES.md`'s **Voice-lane editing parity**
section on sparse and dense files, especially source-row Brush preview, clipped-row Lasso feel,
last-lane reachability, fullscreen, split A/B, audition by ear, and playhead alignment. Feature 6
is implemented but not fully accepted until that manual result is recorded. The user has authorized
Feature 8/9 implementation to continue, but neither feature may claim manual acceptance until its
recorded checks are completed.

### Note repair Phases D and E — implemented; manual acceptance pending

`NOTE_REPAIR_PLAN.md` Phase D (evidence-gated extensions) and E1 were implemented after the user
asked for the remaining planned features. Phase D's gate — the real-file C3 trial — has still not
been recorded; the work was authorized by that request, not by a recorded trial result.

- **D1 `f3e27a6`** — `noteCreation.ts`: `resolveCreatedNoteDefaults` (selection anchor → nearest
  note in the active voice → channel 0/velocity 100), `allocateCreatedNoteId`
  (`editor:<documentId>:<uuid>`, allocated outside the reducer), and `planCreatedNote` (clamps,
  never zero length). `createNote` joins `noteTransforms.ts` and the command union; the reducer
  rejects ID collisions and invalid notes as no-ops, and locks a created note to its voice by
  writing `voiceOverrides` in the same transaction.
- **D2 `18b8ff4`** — a `repairTool` Edit/Draw sub-tool. `resolvePointerIntent` finally owns
  `PianoRoll`'s pointer arbitration (it was written in C1 but unwired) and gained `repair-draw`,
  which is ordered last among the repair intents and requires empty space, so drawing can never
  displace a move or resize. `resolveDrawNoteSpan` expands a gesture outward to the grid; a click
  is one grid unit. The preview is a transient render-only note with a reserved ID; `Esc`,
  `pointercancel`, and mode/side transitions drop it without history. `App` allocates identity,
  resolves defaults, and auditions **after** the commit.
- **D3 `004e76c`** — `setNoteVelocity` (bounded 1-127; velocity 0 is excluded because in a note-on
  it means note-off) plus a Velocity row in the selected-note inspector and an exact numeric field
  in the repair actions that applies to the whole selection and shows "mixed" when they differ.
- **E1 `93dcb9c`** — `noteRepairDownstream.test.ts` walks one document holding a moved, resized,
  deleted, and drawn note through materialization, duration extension, named snapshots, A/B branch
  isolation, playback scheduling, conflict detection, and export readiness. It also fixed a real
  export bug: `MidiNoteDto.source_track_index` was `usize`, so the negative editor-created sentinel
  would have failed serde deserialization on `export_midi`/`compare_external_midi`. It is now `i64`
  and documented as provenance only. `native-e2e/import-export.e2e.mjs` proves a drawn note
  exports and verifies through the real IPC bridge.

Evidence: `pnpm test` 680/680; `cargo test` 166/166; `cargo fmt --check`, `cargo clippy -D
warnings`, `pnpm lint`, `pnpm build`, targeted Prettier all clean; `pnpm test:native:e2e` 5/5;
`pnpm test:e2e -- --workers=1` 128 passed, 1 failed. That one failure —
`e2e/smart-select.e2e.ts:223` "voice lanes double-click a chord…" — **reproduces at `93dcb9c`'s
parent with the changes stashed**, so it is the pre-existing Feature 6 lane-interaction flakiness,
not a repair regression. It still needs its own fix before Feature 6 can be accepted.

Remaining for note repair: the `MANUAL_TEST_CASES.md` **Note repair** pass (sparse/dense files, an
unusual PPQ, fullscreen, split A/B, audition, and a real Tauri export/reimport of a file with a
drawn note). `D2` in the plan's Phase D and the plan's `D3` velocity slice are both done; nothing
in Phase D expanded the app toward a general-purpose DAW.

### Boundary-alignment cluster selection (onset / release)

First slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§1.1, item 1 of its
shortlist). `selectChord` required **both** boundaries to align, which is the
strictest of three musically distinct families — and the other two are the ones
that carry diagnostic information:

- **chord** (start and end): a true simultaneity; usually wants splitting
  across voices, one note each.
- **onset** (start only): a stab over a held pedal, or a chord voiced with
  mixed note lengths. The long note is usually a _different_ voice.
- **release** (end only): **the arpeggio tell.** Notes rolled in one at a time
  that all release together are one harmonic gesture, and usually want to
  _stay_ in one voice — the opposite action from the chord case. This asymmetry
  is why they are three gestures and not one tolerance slider.

`selectCluster(anchor, notes, toleranceTicks, alignment)` is the one
implementation; `chord` is exactly the intersection of the other two, and a unit
test asserts that rather than trusting the comment.

Surfaces:

- **Context menu**: _Select chord (N)_, _Select same start (N)_, _Select same
  end (N)_. The counts are computed on menu open (three O(n) passes) and are
  load-bearing, not decoration — the three families exist because they disagree,
  and the counts are how you see _whether_ they disagree before committing. Each
  carries a `title` explaining what the family implies about voicing.
- **Double-click**: plain = chord (unchanged), `Alt` = onset, `Shift` = release.
  `Shift` is "additive" on a single click, but the two preceding clicks toggle
  the anchor in and back out and this handler replaces the selection wholesale,
  so nothing is left for the additive reading to act on. Before this change
  `Shift`+double-click was an undefined accident that selected the chord.
- The context menu's `top` clamp moved 180 → 240 for the two new items.

Tick-based only, so it works unchanged in the voice-lane view.

Evidence: `pnpm test` 826/826 (10 new in `smartSelect.test.ts`); new
`e2e/cluster-select.e2e.ts` 7/7 — deliberately its own fixture, since
distinguishing the three families needs notes agreeing on one boundary and
disagreeing on the other, which `smart-select.e2e.ts`'s block chord cannot
express without shifting every count assertion in it. `pnpm lint`, `pnpm build`,
targeted Prettier clean. `pnpm test:e2e e2e/smart-select.e2e.ts` 6 passed, 1
failed — `smart-select.e2e.ts:223` again, **re-verified as pre-existing by
stashing `src/` and reproducing the identical failure on the clean tree**.

### Arpeggio figure detection

Second slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§1.2). The chiptune fake chord — one
hardware channel alternating between 2-4 pitches faster than the ear separates them — is a
single musical object that the separator shreds into three voices, after which
`voiceDiagnostics.countLargeLeaps` flags it as suspicious for exactly the wrong reason.

`detectArpeggioFigures(notes, { ppq })` in `src/domain/midi/arpeggioFigures.ts` runs over **all**
notes regardless of voice — the figure worth finding is the one already split up, so grouping by
current assignment would hide the cases this exists to surface. The pipeline is: group by
`(sourceTrackIndex, channel)` → maximal monophonic runs of short notes → split wherever the pulse
changes → smallest repeating pitch period in {2, 3, 4}.

Three things worth knowing before touching the thresholds:

- **The pulse tolerance must be relative, not absolute.** An absolute 32nd-note tolerance
  (`ppq/8` = 60 ticks at 480) cannot tell sixteenths (120) from triplet eighths (160), because
  the 40-tick difference falls inside it. It is now a ratio (0.15) with a 2-tick floor.
- **The period counts positions, not pitches.** An earlier version required
  `distinctPitches === period`, which rejected Alberti bass (C-G-E-G: period 4 over three
  pitches) outright. Minimality comes free from trying periods in ascending order; the distinct
  count is bounded separately (2 to `maxDistinctPitches`) purely to reject a repeated single
  pitch and to keep melodic sequences out.
- **Every threshold prefers false negatives.** A missed figure costs one manual selection; a
  hallucinated one invites the user to merge unrelated notes into one voice. A file that puts
  every part on channel 0 therefore yields nothing rather than guesses.

Surfaces: a `Arpeggios: on/off` toolbar toggle and bare `A` (`Alt+A` remains "Edit side A" — the
registry matches modifiers explicitly, so they cannot collide), drawing a translucent labelled
slab _behind_ the notes in `drawPianoRoll`; and a context-menu `Select arpeggio · C major (12)`
that selects the whole figure across whatever voices it currently spans, so it can be assigned
into one in a single undoable step.

**Gotcha this cost an hour of not noticing:** `PianoRoll.tsx`'s redraw `useEffect` has a manual
dependency list, and a new draw input added to `drawCurrentView` **must** be added to it. The
first working build detected figures, wired the toggle, and passed every test while rendering
nothing at all, because toggling state never triggered a repaint. No test can catch this — the
e2e suite cannot see canvas pixels. Verify a new overlay with a real screenshot.

Evidence: `pnpm test` 851/851 (25 new in `arpeggioFigures.test.ts`, covering period 2/3/4,
Alberti, partial trailing cycles, scale/trill/single-pitch rejection, pulse changes, chord
interruption, per-channel and per-track separation, and chord naming); new
`e2e/arpeggio-figures.e2e.ts` 6/6; slab rendering confirmed by screenshot. `pnpm lint`,
`pnpm build`, targeted Prettier clean.

### Voice threads

Third slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§4.1), and the one the arpeggio work was
sequenced ahead of.

`T` (or the "Voice threads" toolbar toggle) joins each voice's notes into a polyline over the
roll — right edge of one note to left edge of the next, so the line lives in the gaps.
The point is to change the perceptual task: judging a separation by note colour means telling one
of twelve blues from its neighbours, which people are bad at; judging it by thread shape means
spotting a curve that zigzags among curves that don't, which people are very good at. A
misassigned bass note sitting in the lead voice is a full-height vertical plunge and back,
visible at a glance from across the room.

**Arpeggio collapsing is not optional.** A run of consecutive notes belonging to one detected
figure contributes a _single_ straight segment from its first member to its last, drawn dashed to
say "one gesture, not a move between two notes". Without this, a fast arpeggio — a hard zigzag
across a third or a fifth, repeated — is exactly the shape the view teaches you to distrust, so
threads would slander the most idiomatic figure in a chiptune file every time it appeared. The
collapse is per voice, so a figure the separator shredded across three voices collapses three
times rather than one voice swallowing the others' notes. `voiceThreads.test.ts` keeps a test
asserting the un-collapsed sawtooth is 11 segments, as the regression guard.

Threads are built from the **preview** project, not the committed one, so an in-flight paint
stroke's reassignments are reflected immediately; a thread lagging the notes by one gesture would
be worse than no thread. They respect Solo (non-soloed voices drop to alpha 0.1) and the
"only changed notes" filter, since they are built from the same filtered note list the roll draws.

Piano view only, like pitch markers: voice lanes give each voice its own band, so "are these
curves parallel" has nothing to compare against there.

Evidence: `pnpm test` 863/863 (12 new in `voiceThreads.test.ts`); new `e2e/voice-threads.e2e.ts`
5/5; rendering confirmed by screenshot against a fixture with a deliberate misassignment.
`pnpm lint`, `pnpm build`, targeted Prettier clean.

### Second opinion (the disagreement map)

Fourth slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§4.3), and the one assembled almost
entirely from parts that already existed.

Run the separator a second way, then review only the notes the two runs place differently.
Typically ~5% of the file, and a much better-targeted work queue than the flagged list, because
`assignmentConfidence` is the algorithm's _self-report_ under one scoring function — a
systematically wrong weighting is confidently wrong — whereas disagreement is an **independent**
signal. It is query-by-committee from active learning, or a second radiologist on the same scan.
The two are complementary, not competing.

**Voice ids are never compared directly.** A re-run allocates fresh ids, so "voice-1 here is
voice-3 there" is the normal case and a raw id comparison would report every note as differing.
`correspondVoices` matches the two runs' voices on shared note overlap first; agreement means
"the alternative put this note in the voice corresponding to the one it is in now". The proposal
is then translated _back_ into this side's id space, and is `null` when the alternative invented
a voice with no counterpart here — the UI must offer nothing rather than a guess.

Three decisions worth keeping:

- **The map is derived, never stored.** `App.tsx` keeps only the alternative run's assignments;
  the map is a `useMemo` over the current project. Accepting a proposal edits the project, which
  re-derives the map, which drops that note from the queue — the count falls as the work gets
  done, with no invalidation bookkeeping and no way for the map to go quietly stale after an
  unrelated edit.
- **Both verdicts write.** "Keep current" assigns the note to the voice it is already in, which
  looks like a no-op but records a manual override, which locks the note out of the queue _and_
  out of every future re-run's search. A decision, once made, stops being the algorithm's to
  make. Both verdicts are therefore one ordinary undo step. This is also why the unlocked
  denominator falls by one after either action — a fact worth knowing before writing assertions
  against the summary string.
- **Both runs get identical locks** (`currentRerunLocks`, extracted from `handleReassign`), so a
  reported disagreement is the algorithm's own doing rather than an artefact of differing
  constraints. Locked notes are skipped rather than counted as agreement, which would otherwise
  inflate the score with work the algorithm never did.

No canvas cue was added: stepping selects each note (revealing it through the existing selection
path) and "Select all" puts the whole set in the selection, which reuses the rendering already
there. A dedicated overlay can come later if the selection proves insufficient.

Evidence: `pnpm test` 881/881 (18 new in `disagreementMap.test.ts`, including the renumbered-but-
equivalent case, percussion corresponding by role, and unmatched-voice proposals resolving to
`null`); new `e2e/second-opinion.e2e.ts` 9/9, whose mock deliberately returns a renumbered voice
space so the specs also prove the correspondence step is load-bearing. `pnpm lint`, `pnpm build`,
targeted Prettier clean.

### Repeat-group propagation

Fifth slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§1.4). Chiptune is loop-based, so a
correction made in bars 1-4 usually has a home in the seven other places that figure appears.

`barGrid.ts` derives measures from the time-signature map (new — nothing needed bars before
this). `repeatGroups.ts` hashes each bar's note content and groups the identical ones.

Two properties carry the feature:

- **The content hash excludes `voiceId`.** Voice assignment is exactly what differs between two
  copies of a figure, so including it would mean two bars stopped being a repeat the moment you
  corrected one of them — precisely when the offer becomes useful.
- **Correspondence is positional, not nearest-match.** Equal hashes mean equal canonical tuple
  lists, so index `i` refers to the same musical note in every bar of the group. Propagation is
  therefore exact rather than a guess, which is what makes a bulk action safe to offer.

Safety rules: a counterpart the user has already corrected is skipped and counted, never
overwritten — a bulk action must not destroy considered work; and a counterpart that is itself
in the source selection is skipped, so correcting two copies at once cannot have them fight.
Counterparts already in the right voice _are_ included, because assigning records an override
that locks them, and "apply this everywhere" plainly means the other copies should be pinned
rather than left for a future re-run to undo.

Applied per distinct voice, so the common case (spreading one voice) is one undo step; spreading
several costs one step per voice, which is the honest price of reusing the ordinary reassignment
path instead of inventing a compound command.

**Two things from the brainstorm were deliberately not built.** The arrangement strip (`A A B A'`
above the ruler) is orientation, not capability. And near-repeats — same rhythm, transposed pitch,
matched by interval sequence — are a second tier that only pays off once exact repeats are
exhausted. Also worth recording: the brainstorm predicted this and arpeggio detection would share
"a canonical hash over a run of notes". They did not. Arpeggios needed autocorrelation over a
pitch _sequence_; repeats need a hash of a note-tuple _multiset_ in a fixed window. The
prediction was wrong and no primitive was forced into being.

Known limitation: grouping is bar-aligned, so a figure that repeats off the barline is missed.

Evidence: `pnpm test` 911/911 (30 new across `barGrid.test.ts` and `repeatGroups.test.ts`); new
`e2e/repeat-groups.e2e.ts` 5/5. `pnpm lint`, `pnpm build`, targeted Prettier clean.

### "Why this voice?" — assignment evidence

Sixth slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§5.1/§5.2), and the one where **the
brainstorm's premise was wrong**. It claimed "`assignmentProvenance.ts` is already there", but
that module is _document-level_ (which strategy/mode produced the project). Per-note, the
frontend has only `assignmentReason` and `assignmentConfidence`. There are no candidate scores,
no runner-up, and no weights on this side of the IPC boundary at all.

So the counterfactual the brainstorm led with — "it would have gone to Voice 1 if the pitch
weight were 15% lower" — **is not implemented, and cannot be without a backend change.** What
shipped instead, by explicit decision, is the evidence without the arithmetic.

`buildVoiceEvidence` reports the same five features `voice_assignment.rs`'s `score_candidates` is
built from, unweighted:

| Evidence field     | Rust cost term                              |
| ------------------ | ------------------------------------------- |
| `pitchDistance`    | `pitch_distance`                            |
| `registerDistance` | `register_distance * register_drift_weight` |
| `gapTicks`         | `normalized_gap * gap_weight`               |
| `channelMatches`   | `- channel_bonus`                           |
| `crossingCount`    | `crossing_count * crossing_weight`          |

Sharing the feature set means the evidence is about the right things; reporting it unweighted
means it cannot misstate a decision the backend actually made. **The UI carries an explicit
caveat line saying these are not the separator's scores — do not remove it, and do not start
presenting these numbers as costs.** `REGISTER_ESTABLISHED_NOTE_COUNT` is duplicated here from
the Rust constant so the register figure matches what the backend was looking at.

`rankVoiceEvidence` orders the list (current first, then playable-before-overlapping, nearest
pitch, smallest gap). That ordering is this module's own reading aid and is documented as making
no claim to reproduce the backend's candidate order.

`wouldOverlap` is treated as a hard objection rather than a cost — a monophonic chiptune voice
cannot play two notes at once — so those rows have their "Move here" disabled.

**If the counterfactual is ever wanted**, the honest route is a new Rust command that replays the
deterministic assignment with the project's recorded provenance settings and captures the real
candidate costs at the moment it decided one note ("explain by replay", no duplicated scoring
logic). Note that GREEDY makes this straightforward while GLOBAL and CONTIG decide by windowed
search, where "the candidates at decision time" needs its own definition.

Evidence: `pnpm test` 935/935 (24 new in `assignmentEvidence.test.ts`); new
`e2e/assignment-evidence.e2e.ts` 7/7, whose fixture is built so every figure in the panel can be
checked by hand. `pnpm lint`, `pnpm build`, targeted Prettier clean; panel confirmed by
screenshot.

### Scoped re-solve (seeded segmentation)

Seventh slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§2.2) — GrabCut for MIDI. Select a messy
region, hand-correct two or three notes in it, press **Re-solve selection**, and the rest snaps
into place around your seeds.

**Scoping is expressed as locking.** No second solver, no sub-project. `buildScopedResolvePlan`
pins every note outside the selection to the voice it already has and hands that lock set to the
ordinary whole-file re-run. The solver then has freedom only inside the region while still seeing
the entire piece as context — which matters, because a voice's history _before_ the region is
exactly what continuity scoring reads. Extracting the region into a sub-project would have thrown
that context away and returned voice ids from a different id space.

The seeds are simply the manual overrides that already exist inside the selection: a note you
corrected by hand is locked, so it constrains the solve instead of being re-decided by it. No new
"scribble" concept was introduced — hand-correcting a note already means what the gesture needs
it to mean.

`handleReassign` gained one optional parameter (`scopedLocks`) rather than being split up.
Everything downstream — before/after snapshots, voice reconciliation, `replaceProject`, undo — is
deliberately shared, because a scoped solve _is_ a re-run, just a constrained one. It now also
**returns the reassigned project**: the caller resumes immediately after the `await`, before React
has flushed the dispatch, so reading `displayedProject` there would report the pre-solve state.

Percussion is never freed, even when selected — it is isolated before separation ever runs, and
freeing it would let the solver pull drums into a melodic voice, which export readiness separately
flags as an error.

**Layout gotcha, and the reason this panel is always rendered:** `selection-details` sits _above_
the piano roll in the main layout. A block that appears when something is selected therefore
pushes the roll down — and it does so **between the two clicks of a double-click**, so click 2
lands on a different pitch row and the gesture silently fails. This broke
`cluster-select.e2e.ts`'s Alt/Shift double-click spec, which had passed all along; a `git stash`
of `src/` confirmed the cause was the new UI rather than the test. The fix is to render the panel
whenever a project exists and let the offer text carry the empty case, so its height does not
depend on the selection. **Anything added to a panel above the roll must not change height on
selection.** (The single-note evidence block from the previous slice is the same hazard, and only
escapes because the cluster specs always select two or more notes.)

**E2E gotcha worth remembering:** the mock's `reassign` tries to move _every_ note into one voice
and honours `locked` first, so whatever stays put proves the scoping worked. The first version of
that fixture gave the target voice no notes of its own, and after the solve the voice holding the
moved notes out-overlapped the original Lead and inherited its label through voice correspondence —
correct app behaviour, unreadable assertions. Giving each voice notes that never move keeps the
correspondence unambiguous.

Not built: a preview before commit. The solve is one undo step and reports what it did
("Re-solved 3 notes; 3 moved"), so looking and pressing Ctrl+Z is the accept/reject loop.

Evidence: `pnpm test` 950/950 (15 new in `scopedResolve.test.ts`); new `e2e/scoped-resolve.e2e.ts`
7/7. `pnpm lint`, `pnpm build`, targeted Prettier clean.

### Follow-line brush

Eighth slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§2.1). A fifth `PaintTool` (`F`) that
follows melodic continuity instead of screen proximity.

The existing brush is _geometric_ — every note inside a capsule of radius r. Over a four-voice
texture that is exactly wrong: a radius wide enough to be quick catches all four parts, so the
only safe brush is a small slow one, which is why the brush is slow. Following the line lets the
stroke be swept fast across a dense passage and still take only the part under it.

Continuity is `smartSelect`'s predicate, now exported as `notesAreConnected` and shared with the
wand so the two can never disagree about what "the same line" means. The difference is what each
does with it: **the wand floods every connected note; the follow brush walks a single path**,
choosing one continuation at each step. A unit test asserts both behaviours on the same forked
fixture, since that contrast is the whole reason the tool exists alongside the wand.

Two decisions worth keeping:

- **Steps are strictly forward (or strictly back) in time.** Allowing `>=` let a stroke step
  sideways into the other note of a dyad and then carry on down the wrong line — two notes sharing
  an onset are a chord, not a continuation. A test covers the fork.
- **The stroke is recomputed from its anchor on every pointer move**, not appended to. That makes
  it a pure function of (anchor, pointer tick), so dragging back _shortens_ the line rather than
  stranding notes the pointer has left behind — which an accumulate-only stroke could not undo.

Continuation choice is greedy and local (nearest pitch, then soonest, then note id for
reproducibility). A global best path over the region would be defensible, but a brush has to
answer while the pointer moves, and a stroke that re-plans its own past under the cursor would be
impossible to aim.

The cursor deliberately has no radius ring — the tool covers a contour, not an area, and a ring
would misstate what the stroke will take. Follow reuses the wand's "Reach" slider as its maximum
pitch jump, so the control now shows for either tool.

Evidence: `pnpm test` 964/964 (14 new in `followLine.test.ts`, plus the `follow` capability added
to `viewGeometry.test.ts`'s two expectations); new `e2e/follow-brush.e2e.ts` 6/6, whose fixture
puts the bass three semitones under the lead so a geometric brush sweeping one would take both.
`pnpm lint`, `pnpm build`, targeted Prettier clean.

### Paint masks and the cursor badge

Ninth slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§2.4 and §2.7).

**Why the brush was slow.** A big brush is fast but dangerous — it sweeps up hand-corrected work
along with what you meant — so people use a small brush, and a small brush is slow. Protecting
what has already been decided is what makes a big brush safe, and safety is what makes it fast.
This is Photoshop's "lock transparent pixels": not a change to where the tool reaches, but to what
it may alter once it gets there.

Two rails, both in `PaintMask`:

- `protectLocked` (**on by default**) skips notes the user has manually corrected. A bulk gesture
  silently overwriting a considered decision is the failure this exists to prevent.
- `onlyFlagged` (off by default) skips notes the separator was confident about, turning the brush
  into a tool for sweeping the uncertain regions only. Off by default because it is a deliberate
  narrowing, not a safety rail.

`partitionForPaint` is the single choke point: pencil, brush, lasso, wand and follow all route
their reached notes through `takePaintable` in `PianoRoll.tsx`, so protection can never depend on
which tool happens to be selected. Note that **the wand and follow still compute over the full
note list and filter the result** — masking their _candidates_ would let a protected note in the
middle of a phrase cut the fill short instead of being stepped over.

Notes already in the active voice, and notes the stroke has already taken, are counted as neither
paintable nor protected: reporting them would make the badge alarming about notes that were never
at risk.

The badge (`+14 → Lead · 3 protected`) is drawn beside the cursor because that is where the eye
already is mid-stroke — a count in the toolbar is read after the gesture, which is exactly too
late to shorten it. It flips to the cursor's left near the right edge so it is never clipped.

**Layout hazard, again.** The paint toolbar sits above the roll and grows when paint mode is
entered; these checkboxes made it grow slightly more. That cost an hour: a throwaway diagnostic
spec captured the canvas box _before_ entering paint mode, so every subsequent pointer coordinate
missed the roll entirely, and the empty overlay looked exactly like a broken feature. It was the
diagnostic that was wrong, not the app — but the same trap is live for any spec that caches a
canvas box across a mode change. Re-read the box after anything that changes the toolbar.

Evidence: `pnpm test` 980/980 (16 new in `paintMask.test.ts`); new `e2e/paint-mask.e2e.ts` 5/5,
including the wand crossing a protected note without cutting its fill short; badge and the
skipped-note gap confirmed by screenshot. `pnpm test:e2e --workers=1` 229 passed. `pnpm lint`,
`pnpm build`, targeted Prettier clean.

### Assignment rule cascade

Tenth slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§3.4), which billed it as the deepest change
in the document. It turned out **not** to be, and the reason is worth recording: `rangeRules.ts`
already had the hard part.

Pitch-range markers were always a rule layer — one pitch predicate, three fixed bands — and
`applyRangePatchPreservingHandCorrections` already encodes the precedence the cascade needs: _a
note whose override was not itself rule-made is a hand correction, and hand corrections win_. So
this slice generalises the **predicate** (channel, pitch bounds, bar range, combined with AND) and
reuses the existing `applyRangeAssignments` editor command verbatim for application, precedence
and undo. Ranges and rules are deliberately the same layer, because the app should have exactly
one notion of "assigned by a rule rather than by hand".

Design points:

- **First match wins**, matching `rangeRules`' `rules.find`. Order is therefore meaningful and
  reorder buttons are part of the feature, not a nicety.
- **A rule with no condition is inert.** A bare rule matches everything, so as the first row it
  would swallow the whole file the moment it was created; `isRuleComplete` makes it unmatchable
  until it says something.
- **Shadowed rules are detected and shown.** The evaluation deliberately does _not_ break on the
  winning rule, because "matches nothing" and "is outranked" need different fixes — rewrite it
  versus move it up — and reporting them the same way would hide the cascade's characteristic
  failure. A first draft of this used a garbled condition that could never be true; the unit test
  distinguishing the two cases is what caught it.
- Counts are live before applying, so a rule can be aimed before it touches anything.

**Not built:** rules as a live display layer. A rule takes effect when applied, not while being
edited — inserting a new layer into `materializeEditorProject` would touch session persistence and
the diff engine, and the value over "Apply" is small. Rules also survive re-runs only once applied
(they become overrides, which every re-run already honours as locks), rather than being re-run
inputs in their own right. Rules are session state and are not yet persisted in `.cvsproj`.

Evidence: `pnpm test` 1000/1000 (20 new in `assignmentRules.test.ts`); new
`e2e/assignment-rules.e2e.ts` 8/8, including hand corrections surviving a re-apply.
`pnpm test:e2e --workers=1` 237 passed. `pnpm lint`, `pnpm build`, targeted Prettier clean.

### Semantic expand/contract ladder

Eleventh and final slice of `MANUAL_ASSIGNMENT_UX_BRAINSTORM.md` (§1.7), and the one the rest of
the work paid for. `E` grows the selection to the next larger musical object; `Shift+E` steps back
down.

**The ladder computes nothing.** Every rung calls a selector that exists for its own sake:
`selectCluster` (three alignment families), the arpeggio figure index, `selectPhrase`, the bar
grid, the repeat-group site index, then voice and all. The brainstorm predicted this would be "a
stack of previous selections plus an ordered list of expanders — each of which you'd have written
anyway", and that is exactly how it landed: the module is an ordering over existing capabilities,
not a capability.

Two rules make it usable:

- **A candidate must be a strict superset of the current selection.** An expand that dropped
  notes would make the key impossible to hold, since you could never predict what you still had.
  A selection spanning two voices therefore skips the voice rung entirely and jumps to all.
- **Among qualifying rungs the smallest wins**, so it climbs one meaningful step at a time. Ties
  break on declaration order, which is smallest-first, so the caption is deterministic rather
  than arbitrary — on a short file where phrase, bar and voice hold the same notes, "phrase" wins
  and keeps winning.

The anchor is the _earliest_ selected note, not the last clicked, so repeating a sequence of
presses always produces the same sequence of selections.

Contract is a history stack held in a ref, valid only while the selection still matches what the
last expand produced. Any selection built by other means — a click, a marquee, a smart action —
invalidates it, so `Shift+E` can never step back into a path that no longer describes what is on
screen. The same check drives the level caption in the inspector.

Evidence: `pnpm test` 1010/1010 (10 new in `selectionLadder.test.ts`, including that sizes climb
strictly and that no rung ever drops a selected note); new `e2e/selection-ladder.e2e.ts` 7/7.
`pnpm test:e2e --workers=1` 244 passed. `pnpm lint`, `pnpm build`, targeted Prettier clean.

### The voice-lane double-click bug (and the end of the "known flaky" test)

`e2e/smart-select.e2e.ts:223` had failed since Feature 6 and was recorded in several places as
pre-existing lane-interaction flakiness. **It was not flaky. It was a real bug, and the test was
right all along.**

Double-clicking a note in the voice-lane view silently did nothing. Native event log:

```
click:CANVAS[Voice lane note visualization] > click:SECTION[] > dblclick:SECTION[]
```

Click 1 hits the canvas and selects a note. `.selection-details` sits _above_ the roll, and its
single-note state — a five-field `<dl>` plus the evidence block — is ~107px taller than its empty
and multi-note states, which are both 214px. The panel grows, the canvas moves down, and click 2
at the same viewport point lands on the section behind it. The browser dispatches `dblclick` on
the two clicks' common ancestor, so the canvas never sees it and React's `onDoubleClick` never
runs. Piano view survives only because its test clicks lower in a much taller canvas.

Fixed by reserving the panel's height (`min-height` on `.selection-details`) so the selection can
never move the roll. `e2e/smart-select.e2e.ts` now guards the invariant directly — it asserts the
canvas `y` and `height` are unchanged across selecting a note, and it fails without the fix.

**Two lessons worth keeping.** First, this is the third and worst instance of the hazard already
recorded under the scoped re-solve slice: _anything above the roll that changes height on
selection breaks pointer gestures_. It is now a tested invariant rather than a note. Second,
`scrollIntoViewIfNeeded()` before `boundingBox()` scrolls the canvas back into place and **hides**
exactly this shift — an early measurement here reported "shiftY=0" and sent the investigation down
a wrong path for some time. Measure layout shift without re-scrolling.

A misplaced probe also cost time: an instrumentation line placed _after_ the handler's early-return
guard read as "the handler never runs", when it meant "the guard bailed". Put probes at the top of
the function.

### Information architecture: the editor moved to the top of the page

First structural step against `UX_IMPROVEMENTS.md` #4, taken because the layout problem stopped
being ergonomic and started producing defects (see the voice-lane double-click bug above).

`selection-details` now renders **after** the editor workspace instead of before it. That deletes
the `min-height: 330px` splint entirely: a panel below the roll can change height freely, because
nothing it does can move the canvas. The fix is structural rather than defensive — the hazard
class is gone for that panel, not merely mitigated.

Verified two ways: `e2e/smart-select.e2e.ts` still passes 8/8 with the splint removed, and the
DOM order now reads `... editor-workspace > selection-details > footer`.

`repeat-groups` is the other selection-dependent panel still above the roll. Its offer line was
measured and does not change height on selection, and `e2e/repeat-groups.e2e.ts` now asserts that
directly rather than assuming it.

**The number that argues for continuing:** with a project loaded, the piano roll starts ~1578px
down the page, behind fourteen stacked sections. Reaching the editor means scrolling past every
analysis panel in the app. Moving one panel fixed a bug; it did not fix that.

Still to do here: an inspector with tabs or collapsible sections for the analysis panels
(`smart-fixes`, `repeat-groups`, `second-opinion`, `assignment-rules`, `range-rules`,
`editor-snapshots`, `diff-summary`), so the roll sits near the top of the page. Note also that
`.app-shell` is `grid-template-rows: auto auto auto 1fr auto` against seventeen children, so the
`1fr` currently lands on `separation-summary` by position rather than on the editor workspace.

#### Step 2: the editor workspace is now the first thing after the header

`.app-shell` children are now ordered by use rather than by accident of code order:

```text
app-header > editor-workspace > selection-details > voice-legend > summary-bar > ...analysis... > metrics-bar
```

The piano roll starts at **~109px** instead of ~1578px. The tight working loop — look at the
roll, select notes, see what is selected, assign to a voice — is now contiguous and above the
fold; everything else is reference material below it.

**The rule this encodes: nothing renders above the roll except the header.** That makes the
layout-shift hazard structurally impossible rather than defended against, because only content
above the canvas can move it. Both guard tests ("selecting a note does not move the piano roll",
in `smart-select.e2e.ts` and `repeat-groups.e2e.ts`) still pass, and now pass trivially.

`.app-shell` was also `grid-template-rows: auto auto auto 1fr auto` against seventeen children,
so the growing row landed on whichever section happened to be fourth. It is now `auto 1fr`:
header, then the editor, with everything else in implicit auto rows.

Not done, and deliberately: collapsing the eleven analysis panels into a tabbed or accordion
inspector. That is worth doing, but it changes what is on screen for every panel and would need
the e2e suite (which queries panel contents directly, mostly via `getByRole("region")`) revisited
panel by panel. Moving the editor above them captures most of the benefit at a fraction of the
blast radius.

### Voice threads, corrected against a real file

The first version was designed and verified against a three-voice fixture with one deliberate
error, where it looked excellent. Its first contact with a real eight-voice project showed two
problems, one of them a defect rather than a matter of taste.

**A rest is not a leap.** `buildVoiceThreadSegments` linked every consecutive pair in a voice with
no gap threshold, so a voice that stopped at bar 8 and returned at bar 11 was drawn as one huge
diagonal across three bars of silence — visually identical to a real octave jump. On a dense file
those false diagonals were most of what made the view unreadable, and they misreported the one
thing the view exists to be trusted about. Threads now break when the end-to-start gap exceeds
`maxGapTicks` (two beats, passed from the project's own PPQ).

That gap is deliberately looser than the wand's one-beat phrase gap. The two answer different
questions: the wand decides phrase _membership_, while a thread only decides whether to draw a
connector, and a line surviving a short rest is still one line.

**The rule has one exemption, and missing it would have been silent.** A collapsed arpeggio
segment's two anchors are the figure's first and last notes, so they are far apart by
construction while everything between them is contiguous. Applying the rest rule there would have
deleted every collapsed segment. There is a test for it.

**Layering was wrong.** The original drew threads over the notes, arguing in a comment that a line
disappearing behind every note it touches cannot read as one contour. At eight voices that was
backwards: the threads competed with the notes, and the notes are the data. They now draw under
the notes at `lineWidth` 1 and alpha 0.45, down from 1.5 and 0.6.

**Threads follow Solo.** At eight simultaneous threads the eye cannot isolate one curve to judge
it, and the question this view answers is singular. Solo is already the app's "let me concentrate
on this voice" gesture, so `visibleThreadSegments` reuses it rather than inventing a second
control: soloing dims the other voices' notes and removes their threads entirely, leaving one
contour to read against the rest of the texture. Ghosting the others faintly was the alternative
and is worse — at the opacity that stops them competing they are invisible anyway.

The policy lives in `voiceThreads.ts`, not in the canvas code, so it is unit-tested rather than
only screenshot-verified; `drawVoiceThreads` lost its `soloVoiceId` parameter and its dimming
branch with it.

### 2026-12-12: offline browser-mode preparation

Prepared the repository for a restricted, offline Linux workspace without changing features:
the Rust engine moved to `crates/voice-engine` (no Tauri dependency), `crates/browser-server`
serves the real engine to the browser on `localhost`, `src/platform/` became the single host
boundary, pnpm was replaced by npm, and the WebdriverIO harness moved to the opt-in
`native-e2e/` package because its drivers download binaries at install time. `agents.md` and
the README describe the result.

Verified on Linux (WSL Ubuntu 24.04, Node 22.24.0, Rust 1.90), pinned to 4 CPU cores, inside a
network namespace with only loopback (DNS lookups failing), no `/dev/dri`, no sound card and no
WebKitGTK, after filling the npm and Cargo caches online: `npm ci --offline`, lint, format
check, 1033 unit tests, build, `cargo fmt`/`clippy -D warnings`, 196 Rust tests,
`npm run test:browser` (9 passed) and the mocked-IPC Playwright suite (248 passed). Not
reproduced: the 16 GB memory limit, a restricted package mirror (the caches came from the public
registries), and anything native (`src-tauri` needs WebKitGTK on Linux; `native-e2e` is
Windows-only).

That run found one real portability bug: `.editorconfig` said `end_of_line = crlf` while
`.gitattributes` checks text out as LF. Prettier honours `.editorconfig`, so `format:check`
failed on every LF checkout and had only passed on a Windows working copy that still held CRLF
files. `.editorconfig` now says `lf`.

### 2026-12-19 — Structure-aware separation investigation

The [architecture proposal](../structure-aware-separation/README.md) records the current
separator, editor and comparison contracts at `82daed4`. It proposes testing whether musical
evidence improves continuation choices, with separate measures for source recovery and
acceptable alternative readings. The accompanying evaluation protocol and roadmap define
research gates before any optional preview or application. No implementation, fixture,
dependency or default changed.

On Windows, `cargo test --workspace --locked --offline --quiet` passed 196 tests and
`npm test -- --reporter=dot` passed 1,033 tests against the existing application. The proposed
experiments, browser and native suites, and manual acceptance were outside this documentation
pass.

## 2026-12-19 — Structure-aware separation M0 and synthetic M1

Added the offline Rust separation_lab example and evaluation/ controls. Froze
nine inputs across all twelve reruns and measured 32 synthetic passages in
two views. The collapsed duplicate unison is diagnostic only. See the
[report](../structure-aware-separation/results.md) for commands, timings,
scores and limitations. No production logic changed. Independent pieces and
musician annotations remain outstanding. Next measure M2 successor coverage.

## 2026-12-19 — M2 musical timeline and successor graph

Added the independent Rust timeline, interval and occupancy indices, bounded
successor retrieval and offline release measurements. Degree seven kept all
498 scorable M1 links. One additional collapsed long-rest leap was absent before
pruning. See the [M2 report](../structure-aware-separation/timeline.md) for
the full curve, workload limits and reproduction commands. Existing assignments
and host paths remain unchanged. Next test M3 rhythm and recurring figures.

## 2026-12-19 — M3 musical figures

Added a host-independent Rust figure detector over the M2 graph and a blinded
development benchmark using the existing editor controls. The [M3 report](../structure-aware-separation/figures.md)
records the 44 synthetic passages, 118 spacing probes, exact note maps, resource
measurements and failures. Pooled occurrence precision was 88/90 and recall
88/98. Precision fell to 9/11 when collapse removed routing information. The
M2 long-rest leap still fails before pruning. M0 outputs stayed frozen. Keep
the analysis diagnostic and continue with M4 and independent annotation.

## 2026-12-19 — M4 harmonic analysis

Added a Rust timeline analysis for variable chord spans, bass alternatives,
local centres, function and resolution links. The [M4 report](../structure-aware-separation/harmony.md)
records 50 original synthetic passages, ablations, complete readings, failures
and release resources. Variable spans gained 25.57 points of family-macro
boundary F1 over quarter templates. Context kept 16 of 24 reference links
across two views with no scored false positives. The remote change and two
contested links per view remain unresolved. No host or assignment changes.
Continue independent annotation and measure M5 oracle headroom offline.

## 2026-12-19 — M4.5 Musical Analysis Laboratory

Added an opt-in timeline workspace over the shared M2–M4 Rust engines. Compact
snapshot requests and bounded background workers support both hosts. The timeline
and contextual inspector expose musical observations, interpretations, competing
readings, note witnesses, withheld evidence and diagnostic support scores. Local
JSON example reports preserve the distinction between hypotheses and observations.
See the [laboratory guide](../structure-aware-separation/analysis-lab.md).
M5 research and independent annotation gates remain open.

Verification: root frontend/Rust gates, 248 mocked-IPC and 13 real-browser tests,
22 evaluation tests and native format/check/Clippy passed on Windows. The real
browser suite verified dense scores, stale results, failure recovery, evidence and
report download while preserving a saved editing session. Thirty warm direct HTTP
runs per dense fixture measured p95 of 164 ms (1,231 notes) and 264 ms (3,770
notes). Maximum response was 443,652 bytes. The [laboratory guide](../structure-aware-separation/analysis-lab.md)
records the environment and remaining resource measurements. Native-window and
audio acceptance remain manual.

## 2026-12-19 · M1.5 real scores and first M5A contested-link experiments

From `5848df6`, adapted the supplied A/A2 scripts into
[`evaluation/real`](../../evaluation/real/README.md) and added a blind evidence mode
to the Rust example and an import/analysis tempo-map regression. No production
change. The [results](../structure-aware-separation/real-music.md) and
[revised roadmap](../structure-aware-separation/roadmap.md) prioritize audio-derived
MIDI and functional parts. All 996 A views matched apart from clocks. A2 matched
byte-for-byte. Repeated extraction and new study outputs were deterministic.
The original twelve-output oracle gained only 0.17 points on the old split.
Membership losses still block promotion. Next is the M5B Rust comparator.

On Windows, `npm run verify`, M0 freeze, synthetic benchmark, 22 synthetic and
nine new evaluation tests, both Playwright suites (248 mocked, 13 real), native
format/check/Clippy passed. Stopped the test servers after their last tests when
Windows teardown stalled. No native-window or listening pass. The supplied snapshot
remains local and unmodified. Redistribution rights do not cover all encodings.
The [transcription study](../structure-aware-separation/transcription.md) and
independent human evaluation remain future work.

## 2026-12-19 · T0 transcription replay and T1 timing hypotheses

From `2b29016`, added the [offline replay](../../evaluation/robustness/README.md),
a Rust observation view over M2 and the timing lab example.
[Findings and aggregate tables](../structure-aware-separation/timing.md)
record all 80,160 historical rows, including 2,256 round-trip failures,
and 279 graph aggregates repeated identically apart from timing.
Bounded additions recover almost every 25 ms bleed link but miss the
combined mild and preprocessing comparison gates. Use explicit graphs
in M5B and test whole-path feasibility. Production and strict M2 stay intact.

Windows checks passed for Rust formatting, Clippy and 244 tests, frontend
lint, formatting, 1,033 unit tests and build, M0 freeze, M1–M4 evaluations,
A/A2 result digests, a fresh M5A study and all six reports, and 36 Python
tests. Native formatting, check, Clippy and Cargo test passed with no
native test cases. Native window and listening remain unverified.
The real browser suite passed 13/13 on rerun after a setup timeout and
a stale server port. Windows server cleanup required intervention.
The parallel mock run stalled. In the single-worker run the changed-note
overlay and split-lane navigation timed out and both passed individual
retries. The original research package stays local. Synthesized the C
waveforms and replayed the archived transcriptions. Python 3.11 and Basic
Pitch were unavailable for fresh inference. No Melodyne or reserved data used.

## 2026-12-19 · M5B exact path-cover comparison

From `b5d729d`, added the offline Rust `path_cover` module, `cover_lab`
example, independent partition oracle and [paired evaluation](../../evaluation/cover/README.md).
[Results](../structure-aware-separation/path-cover.md) cover 1,220 trials
and 18 settings, including strict M2, T1 additions and preprocessing controls.
All 900 tiny cases matched enumeration. Historical A and soft objectives
matched SciPy. At identical candidate counts, mild F1 rose from 36.13% to
72.42% but membership reached only 18.91% and 34/160 covers failed joint
timing. Keep those relaxed results visible. T2 needs scalable timing
constraints and M5C needs long-rest and crossing identity controls.

Windows validation passed `npm run verify` (250 Rust and 1,033 frontend
tests), 40 Python tests, M0 freeze, M1–M4 evaluations, A/A2 and T0 digest
checks, regenerated M5A and T1 tables excluding clocks, 248 mock and 13 real
browser tests. Stopped test servers after the last tests during Windows
teardown. Native format, check, Clippy and Cargo test passed with zero native
test cases. No native WebDriver or listening pass. Used archived C observations.
No changes to production behavior, original research packages or reserved data.

## 2026-12-19 · T2 timing-consistent separation

From `e9548d0`, added offline conflict branching in `path_cover/joint.rs`,
shared flow scan accounting, a joint option in `cover_lab`, Rust oracle
cases and the [paired Python study](../../evaluation/cover/README.md#t2-joint-study).
[Results and M5C brief](../structure-aware-separation/t2.md) cover 30,500
proven optima. The one-node bounded12 control leaves 40 open gaps.
On mild, timing removes 34 invalid covers but adds 28 breaks for virtually
unchanged membership. Keep the comparator offline. Next investigate
return retrieval, dormant identity and consistent splices.

Windows `npm run verify` passed with 253 Rust and 1,033 frontend tests.
Checks included 900 tiny joint and 900 additive oracle comparisons,
43 Python tests, M0–M4 evaluations, archived A/A2 and T0 row digest checks,
regenerated M5A and T1 aggregates, C audio audit, M5B replay and dense profiles.
The real browser suite passed 13/13. Mock split-lane navigation timed out
in the first run (247/248). All 248 passed on a two-worker rerun with
a 60-second timeout. Stopped the test servers during Windows teardown.
Native format, Clippy, check and Cargo tests passed with zero native tests.
No native WebDriver or listening pass, fresh Basic Pitch inference,
reserved families or changes to production workflows.

## 2026-12-19 · E1 interactive part extraction

From `c3e2167`, added a workspace for moving notes from a dense import onto named destination
tracks without changing them. The [guide](../part-extraction.md) covers use, decisions,
invariants, export policy, limits and E2 starting points. The
[roadmap](../structure-aware-separation/roadmap.md) now lists E1 as implemented and E2-E5 as
proposed beside the automatic track. E2 is the recommended next step.

Shared behavior that changed: the undo limit is 500 steps instead of 50, sessions with
destination tracks are written as format 3, and the engine keeps non-note channel messages.
Only the parts export writes those messages. Separation algorithms, defaults, the voices
export, the research packages and reserved data are unchanged.

Windows validation: lint, format check, 1,079 Vitest tests, build, Rust format and Clippy, 257
Rust tests, 251 mocked-host and 20 real-browser Playwright tests, and native format and Clippy
all passed. The rendered workspace was inspected at 900x560, 1440x900 and 2560x1300.
No listening test and no native window or WebDriver run. The manual cases are listed in
[MANUAL_TEST_CASES.md](../MANUAL_TEST_CASES.md).

Found and left alone: in `e2e-browser/real-engine.e2e.ts`, the test "manual reassignment, export,
download and reimport preserve the edit" reimports from a download path with no `.mid`
extension, which the app refuses. Its assertions already hold before the reimport, so it can
pass without checking it. The new extraction test saves the file as `.mid` and compares
every note.

## 2026-12-20 · E2 musician-seeded pattern discovery

From E1 commit `ad856d3`, added a bounded Rust point-set matcher on the existing
timeline, shared browser/native command, transient proposal contract and
review panel in the extraction workspace. The [E2 guide](../pattern-discovery.md)
documents exact and chromatic transposed retrieval, global rhythm scaling,
timing/length variation, experimental one-note changes and guarded acceptance
through the existing undo/session/export path.

The blinded controlled mixture recovered 1/8 known occurrences in exact mode,
3/8 with transposition, 6/8 with timing/rhythm variation and 8/8 experimentally,
with zero false occurrences in that passage. Twelve injected real-excerpt
queries retrieved 12/12 with 7/12 in the top five. Reordered, general diatonic,
off-grid scaling and missing-anchor experiments failed. The 50,014-note
release workload searched in 56.30 ms with 20.96 MiB observed peak process
working set. The 10,012-note real-browser query rendered its first result
in 358–420 ms. Natural real candidates remain unlabelled, and one repeated
three-note null motif produced 75 coincidental structural matches.

Windows validation passed `npm run verify` (1,081 frontend and 268 Rust tests),
251 mocked-host and 22 real-browser Playwright cases, native format/check/Clippy,
and all 11 release pattern benchmark tests. Both E2 browser cases also passed
an individual rerun with rendered highlight and actual oscillator scheduling
assertions. The browser suites required stopping their
test servers during Windows teardown, after the tests finished. The manual
[E2 checklist](../MANUAL_TEST_CASES.md) covers listening, ergonomics and the
real native window. Reviewed batch extraction and independent musical
annotation are the starting points for E3.

## 2026-12-20 · Restore external research archives

Cherry-picked the V1 and V2 documentation archives (`10de57e`, `69736af`) from
`feat/transcription-robustness` onto the E2 feature branch. Both archives are
available under `docs/research/` for future research and implementation. Added
links from the structure-aware separation guide. Verified all 86 archived files
against the original Git tree.

## 2026-12-20 · Additional external research archives

Added the supplied V3 and V4 voice-separation studies, symbolic musical engine
study and acoustic–symbolic transcription refinement study under `docs/research/`.
The [structure-aware separation guide](../structure-aware-separation/README.md)
links all six archives. Adapted personal references and machine-specific script
paths to the repository's privacy and portability conventions. Retained the
original V4 frozen-design checksum and documented the portable script digest.
The original V3 transcription checksum refers to a file requiring local JKU-PDD
access; the archive retains the reference-stripped export where supplied.
The residual audio examples carry source and licence attribution. The symbolic
prototype and its Wasm probe remain independent Cargo packages.

Windows verification passed ESLint, Prettier, Cargo workspace metadata checks,
the five symbolic prototype tests, and Python syntax and archive integrity
checks. The research experiments were not rerun.

## 2026-12-20 — Research consolidation

Indexed the five research programmes and their versions, added task routing, current status, roadmap and decision register, deduplicated exact cumulative narrative chapters, and preserved executable archives and evidence. See [research navigation](../research/README.md) and [validation](../research/VALIDATION.md). Documentation only.

## 2026-12-20 — Product vision and development priorities

Documented the composer's reconstruction workflow and product success criteria in
[Product vision](../product-vision.md). Linked the vision from the README, agent guidance and
research navigation. Clarified the roadmap priorities, independent manual acceptance and scope
of research and commercial gates while retaining the E3–E5 sequence, research milestones and
historical evidence. Documentation only.

## 2026-12-20 — W1 reconstruction workspace

Branched from product vision `211f985`, verifying ancestry through consolidation and E2. Introduced W1–W6 in the consolidated roadmap and paused new E-series automation. W1 compacts the persistent project/transport controls, brings destination and selection actions beside the roll, fits/resizes the arrangement, docks reviewed E2 results, and retains the same time/pitch window and playhead across editor visits. Added page navigation, horizontal marquee edge scrolling, hidden-selection and rapid-mode invalidation, and a static overview image with independent viewport overlay. Shared ownership, undo, sessions, both hosts and the Rust export path are reused. See the [workspace report](../reconstruction-workspace.md) and [manual acceptance](../MANUAL_TEST_CASES.md) for audit, controls, screenshots, performance, and W2 dependencies.
Windows validation passed `npm run verify` (1,081 frontend tests, 268 Rust tests), 251/251 mocked-IPC Playwright, 13/13 targeted mock rerun, 26/26 real-browser cases, and native Rust format/check/Clippy. One intermediate browser run encountered a 404 during a concurrent `dist` rebuild; the subsequent fixed-build suite passed. Test server teardown required explicit process shutdown. Dense 20,000-note navigation measured 32–68 ms per Page Down plus two animation frames across four runs, with 133–174 ms for rapid gesture plus frames. The 10,012-note browser E2 search rendered its first result in 313–359 ms. Native-window and musician listening acceptance remain pending.

## 2026-12-20 — Split selection by note length

Added a selection aid to the reconstruction roll for channels that mix sustained chord tones
with short fills. **Split by length** in the selection bar shows a histogram of the selection's
note lengths with an adjustable long/short divider, seeded at the widest length ratio gap
(`src/features/extraction/lengthSplit.ts`), and fades the notes that **Keep long** would drop.
`.` and `,` keep the long or short side directly. It only changes the selection; ownership and
history are untouched until the musician extracts. Design and plan:
`docs/superpowers/specs/2026-12-20-split-selection-by-length-design.md`,
`docs/superpowers/plans/2026-12-20-split-selection-by-length.md`. Musician acceptance pending.

## 2026-12-20 — Selection-based auditioning (W1.2)

Added a transient **Normal / Selected only / Exclude selected** control to the reconstruction
transport (keys `I` and `O`), an early, narrow delivery of part of W3 requested after manual use
showed a selection could not be heard before extraction. With N the notes the existing Listen to
scope, mute and solo allow and S the selection, the modes play N, N ∩ S and N − S through one
predicate (`src/features/playback/auditionMode.ts`). The hook schedules all of N once; the engine
keeps per-note nodes and `PlaybackEngine.setAudible` adjusts the running schedule in place when the
mode or selection changes, so the playhead never moves and notes audible before and after are not
retriggered. Notes leaving fade over about 15 ms; notes becoming audible mid-note enter at the
playhead with their remaining length and a fresh attack (documented limit). Audition state is local
to the workspace and resets on import, session open and leaving the workspace; it touches no
ownership, history, session, export or pattern proposals. Playback has never applied sustain or
other controllers, so none are carried. Design:
`docs/superpowers/specs/2026-12-20-selection-audition-design.md`. Automated evidence is
event-level (fake `AudioContext` unit tests; real-engine Chromium tests recording every oscillator's
pitch, start and stop). Human listening acceptance is pending.

## 2026-12-21 — Interaction foundations and W2 musical editing

Branch `feat/w2-musical-editing-foundations`, from the W1.3 baseline `16fd5ed`.

- **Crash recovery** (`6c2972e`). One recovery slot per editing session in the app's state
  folder, never the `.cvsproj`: debounced (2 s quiet, 10 s maximum) atomic writes with a previous
  generation and an FNV-1a hash, damage fallback, discard marks kept for 7 days, a cap that only
  removes slots older than 30 days, migration of the old single file, a status indicator, failure
  notice with backoff, and a recovery panel listing every session. Replaces a single slot that was
  deleted on import, open or dismiss. Browser tests kill the browser process. `docs/session-recovery.md`.
- **Labelled undo with selection** (`f09f47e`). History entries carry a label and the selection
  before and after; undo/redo restore it; selection changes add no entries; Reselect previous
  (`Ctrl+Shift+D`); hidden selections pruned with a notice.
- **Architecture** (`f06bf62`). `docs/interaction-architecture.md` (five state categories and
  invariants), keyboard conflict detection, generated `docs/keyboard-shortcuts.md`, deleting
  notes drops their ownership references.
- **W2 note editing** (`81c6944`). Edit tool in the reconstruction roll (move, resize, draw),
  snap (off / relative / grid), Alt-arrow transpose, nudge and resize, delete, join, split at the
  playhead, explicit overlap trim, velocity inspector, `compound` command for one undo entry per
  gesture. Fixed `moveNotes`, which could never move notes earlier.
- **Refinement and visibility** (`5ac49a2`). Refine selection (pitch/velocity range, top/bottom
  per onset, overlaps, invert `Ctrl+I`), owner summary for mixed selections, faded drawing of
  notes the listening choice will not play, shrink/restore track lanes.
- **Playback start** (`7f50bad`). Lookahead scheduling: a 20,000-note start went from
  323–421 ms to 10–64 ms, pause from 28–76 ms to 1–5 ms (headless Chromium, development machine).
- **Review fixes** (`b36863d`). An independent review found five defects, each fixed with a
  failing-first regression test: unreadable recovery slots dated as 1970 and removable by the cap;
  a torn discard mark expiring a slot; edits inside the quiet period lost on import; velocity
  Escape committing and Enter committing twice; a palette-run edit tool switched off by an
  unrelated `e`.

Validation on Windows: `npm run verify` passed (1,230 Vitest tests, 284 Rust tests, lint, format,
build, Clippy); real-browser suite 62/62; mocked-IPC suite 255/255; native fmt and Clippy passed.
`musical_analysis_runs_read_only_through_http_with_compact_results` failed once under load and
passed on every rerun: its deadline-bounded analysis is asserted `complete` (pre-existing,
untouched). Native-window recovery, listening and musician acceptance are pending
(`docs/MANUAL_TEST_CASES.md`). Deferred: solo persistence, an opt-in local interaction log (until
W6 defines it), collapsing tracks below the 128 px minimum.

## 2026-12-21 — W2.5 reconstruction workflow refinement

Branch `feat/w2-5-reconstruction-workflow-refinement`, from the W2 tip `a951f76`. Usage:
`docs/reconstruction-workspace.md#refining-a-part-w25`. Design:
`docs/superpowers/specs/2026-12-21-reconstruction-workflow-refinement-design.md`.

- **Ownership moves.** Move to… (`T`) gives any selection, including one with several owners, to any
  track, a new track or Unassigned, in one undo step.
- **Subtractive selection.** Shift-drag removes a region, with a live preview; Ctrl-drag adds.
  Changed from additive Shift-drag in the reconstruction roll only.
- **Track focus.** One track alone in the main roll (`F`, ⤢, lane double-click). View state only:
  leaving restores time, pitch, lane scroll, selection, edit tool and destination.
- **Ghost notes.** Other tracks, Unassigned or both behind the focused track, never selectable and
  independent of what is heard.
- **Review fixes** (`23dfc19`). An independent review found no critical defects, seven important and
  eight minor ones. All were fixed: leaving focus by keyboard put focus on Rapid extraction; lane
  scroll, selection and destination were lost on some ways into focus; a track could open at another
  track's old passage or on a blank pitch range; the status line misreported what was heard; Move to
  New track changed the destination; undo could run in the middle of a drag; and smaller cases.
  `e2e-browser/track-focus-edges.e2e.ts` has 14 tests, 12 of which fail on the code before the
  fixes; the passage and pitch-range fixes have unit tests.
- **Test repair.** "ruler, tracks, roll and playhead share one time axis" compared two canvases
  across a window resize. It failed 17 of 25 repeats on the W2 tip as well, and 0 of 40 after
  waiting for the resize.

Validation on Windows: 1,249 Vitest tests, lint, TypeScript, build; 284 Rust tests, Clippy and format;
native Clippy and format; real-browser suite 97/97 (run in parts); mocked-IPC suite 255/255.
`musical_analysis_runs_read_only_through_http_with_compact_results` failed once with `ANALYSIS_BUSY`
while other suites ran, and passed when rerun; no Rust code changed in this milestone. Listening, native-window and musician acceptance are pending
(`docs/MANUAL_TEST_CASES.md`). Next: W3.

## 2026-12-21 — W3 passage listening and looping

Branch `feat/w3-passage-listening-looping`, from the W2.5 tip `b8ed3f0`. Usage:
`docs/reconstruction-workspace.md#listening-to-a-passage-w3`. Design:
`docs/superpowers/specs/2026-12-21-passage-listening-looping-design.md`.

- **Passage loop.** Drag on the ruler or `Shift+C` from the selection; brackets, a move strip and
  arrow keys adjust it; `C` toggles it, `Shift+Space` restarts it. The separation editor's existing
  region and flag are reused, so focus, editors and sessions share one loop. A new import clears it.
- **Scheduler.** `PlaybackEngine` computes every event from one anchor and applies any change by
  comparing what should sound with the nodes that exist. The old loop stopped and restarted playback
  from a 50 ms timer on every pass, and any edit or mix change did the same.
- **Speed.** 50, 75, 100 and 125% (`<` and `>`), for listening only.
- **Review fixes.** Pattern preview shown as if it looped; sounding notes struck again on
  extraction; whole-bar loops taking an extra bar for a ringing chord; tempo marks hidden under the
  loop; a second transport row at 1280 px. Each behaviour has a regression test except the band's
  colour.
- **Tests.** Controlled-clock scheduler tests, 150 random editing sessions against an independent
  score model, and real-browser runs that compare every oscillator with the score, including the four
  scenarios of the milestone. Two older tests counted audio nodes cancelled before they sounded and
  now count what is heard.
- **Test repairs, unrelated to playback.** The crash tests waited, sometimes over 30 s, for a killed
  Chromium to close politely. The pattern-dock transport test could read the panel mid-search.

Validation on Windows: 1,290 Vitest tests, lint, TypeScript, build; 284 Rust tests, Clippy and
format; native Clippy and format. The real-browser suite (117 tests) and mocked-IPC suite (255) were
run in parallel parts. In the last parallel run two real-browser tests failed for the test reasons
above and passed after the repairs. `split lane navigation stays independent…` exceeded its 30 s
limit in both parallel runs and passes alone; it also exceeded it once in four runs, alone, on
`b8ed3f0`. `format:check` reports only two untracked research folders that are not part of this work.
Listening, native-window and musician acceptance are pending (`docs/MANUAL_TEST_CASES.md`). Next: W4.

## 2026-12-22 — W3.1 reconstruction refinements

Branch `feat/w3-1-reconstruction-refinements`, from `f9b9798` (the W3 tip `40fdf27` plus research
reports). Prompted by a musician's feedback after using W3. Usage:
`docs/reconstruction-workspace.md#transport-and-rulers-w31` and
`#select-every-note-of-one-pitch-w31`.

- **Playback after pause.** Reproduced in a real browser on the unmodified code, in four forms with
  one cause: whether music was playing was React state, true only after a later render. (1) A second
  Space while piano samples loaded began another start. (2) Leaving the workspace while they loaded
  left a start that nothing could stop. (3) Two presses before a render were two starts. (4) The same
  with Selected only, which seeked and then played from an effect. The state now lives in `Transport`,
  outside React, and every start can be cancelled.
- **Not reproduced.** Space pressing the last-clicked button after the window regains focus. The
  headless window never loses focus. `focusPolicy.ts` now handles it as a precaution. Two more
  precautions rest on reading the code: the separation editor's transport playing on when a session
  opens directly in the workspace, and a tempo-map change restarting a paused transport.
- **Ruler clicks that did nothing.** Reproduced: a click near a loop end that slipped 4 px became a
  loop drag that changed nothing, or replaced the loop with one beat, and while playing a click
  beyond the end was sent back to the loop start. The loop now has its own strip, seeking the rest,
  and a click outside an active loop turns it off with its region kept.
- **Added.** Same-pitch selection (`Ctrl+Shift+A`, Refine menu, `Ctrl`+click on a piano key), plain
  arrow keys for editing with stepping moved to `Ctrl+arrows`, a preference for what ending playback
  does, and a ruler on the piano roll.
- **Found by tests and screenshots during the work.** The preference control wrapped the transport
  onto a second row at 1280 px; the small ruler ignored the wheel; and a double-click on
  "← Reconstruction" could reach a zoom button. All fixed.
- **Test repairs, unrelated to the milestone.** The piano loop test counted a node twice when Chromium
  reported its end twice; it failed the same way on the W3 code (2 of 6 repeats). The crash tests
  waited for Windows to clear a killed browser away, which took minutes. The wait is now bounded.

Validation on Windows: 1,344 Vitest tests, lint, TypeScript, build; 284 Rust tests, Clippy and format;
native Clippy and format. Every test of the real-browser suite (134) and the mocked-IPC suite (255)
passed, run in parallel parts and not in one uninterrupted run. Failures on the way were the test
problems above, the milestone's own defects, and timeouts while Windows held all test processes on its
four efficiency cores; each was rerun until understood. The four playback regression tests fail on the
W3 code. `format:check` reports only research reports that this work does not touch. The musician's
confirmation, listening, native-window use and `Ctrl+Shift+A` through a real operating system are
pending (`docs/MANUAL_TEST_CASES.md`). Next: W4.

## 2026-12-23 — H1 assisted harmonic reconstruction

Branch `feat/h1-assisted-harmonic-reconstruction`, from `947e3e1` (the W3.1 tip). Usage:
`docs/reconstruction-workspace.md#harmonic-guidance-h1`. Design:
`docs/superpowers/specs/2026-12-23-h1-assisted-harmonic-reconstruction-design.md`.

- **Added.** Declared keys, modes, custom collections and regions; scale rows, tonic row and marks for
  notes outside; selection by pitch class and by scale; a review of notes outside the scale with
  intentional marks; a harmony lane with chords read from the notes, alternatives, names of the
  musician's own and loops. All of it is one undoable document layer, saved in session format 4.
- **Chord reader.** A second reader beside M4, adapted from the harmonic anomaly research with tables
  set by hand. Root right 66.6% against 53.7% on 451 annotated classical movements, at 97.7% against
  79.9% coverage (`docs/chord-reading.md`). Not measured on game music. A declared key hardly improves
  chord names.
- **Engine fix.** A finished analysis answered before it freed its slot, so an immediate next request
  was sometimes refused as busy.
- **Found by tests and screenshots during the work.** The key button pushed the editing strip onto
  another row beside an open dock at 1280 px; a button clicked before the key panel opened got Space
  back when it closed; two long command names matched unrelated palette searches. All fixed.
- **Independent review** in a fresh context found two significant defects and seven minor ones. The key
  that "the notes suggest" repeated whatever the musician had declared; stepping through a review group
  skipped a note after each correction. Also: a region without a tonality opened showing the project's
  key; conflicting time signatures in a file disabled chord reading; key signatures of several tracks
  were out of order; an outdated suggestion looked current; a withdrawn read could end as an error; a
  resting intentional mark was lost on split and join; and the chord report claimed a use of the meter
  that the reader does not make. All are fixed, with tests, and so are its four nits. The chord figures
  were measured again on the changed reader and did not move.
- **Deferred.** Correction diagnostics are specified in
  `docs/research/H1-CORRECTION-DIAGNOSTICS-SPEC.md` and not built. H2 and H3 are on the roadmap only.

Validation on Windows, on the final code: 1,403 Vitest tests, lint, TypeScript, build; 298 Rust tests,
Clippy and format; native Clippy and format. The mocked-IPC suite (257) and the real-browser suite (142)
passed, run in parallel parts and not in one uninterrupted run. Timings with 20,000 notes overlap those
of the W3.1 build in alternating runs (`docs/reconstruction-workspace.md#performance-observations`).
`format:check` reports only research reports that this work does not touch. No musician has used H1 yet,
and listening and native-window use are pending (`docs/MANUAL_TEST_CASES.md`). Next: W4.

## 2026-12-24 — W4 synchronized reference audio

Branch `feat/w4-reference-audio`, from `5150baf` (the H1 tip). Usage and measurements:
`docs/reference-audio.md`. Design: `docs/superpowers/specs/2026-12-23-w4-reference-audio-design.md`.

- **Added.** One reference recording per session, from the first import on: attach, replace, locate and
  remove; a waveform on the shared time axis; alignment by offset and sync points; MIDI / Both / Recording
  on `A` and `Shift+A` with two levels; 50 to 125% speed at the original pitch; saved as a link in session
  format 5, never as audio. New command `locate_reference_audio` and a read of the file on both hosts.
- **One clock.** The recording is scheduled by the playback engine from the anchor the notes use. There is
  no media element and nothing that corrects a position. Edits touch the notes' schedule only, alignment the
  recording's only, and listening changes neither.
- **Measured in rendered sound.** Recording and notes within 0.44 ms at 100%, constant over 16 loop passes;
  0.2, 1.3 and 3.1 ms at 125, 75 and 50%. Without a recording, timings overlap the H1 build's.
- **Found by tests and screenshots during the work.** An upload that finished after another project was
  imported attached itself there; the waveform's edge could not be grasped under the harmony lane; a low
  roll hid the waveform without a word. All fixed.
- **Independent review** in a fresh context found nine defects. Editing notes just before a loop turn could
  cut the recording up to 20 ms early; quick alignment or speed changes silenced a stretched recording;
  an alignment made while a replacement loaded was lost; of two uploads the last to finish won, and Remove did
  not cancel one; a sync point shifted out of the recording jumped when moved; a recording starting more than
  3 s after the last note never started; the waveform's slider hid its sync points from assistive technology;
  the length limit could be passed by files without a length in their header. These eight are fixed, all but
  the last two with regression tests that failed before.
- **Deferred.** The ninth: a crashed stretch worker is reported but only replaced after a reload. Also
  tempo detection, automatic alignment beyond the first sound, and several recordings.

Validation on Windows, on the final code: 1,489 Vitest tests, lint, TypeScript, build; 311 Rust tests,
Clippy and format; native Clippy and format. The real-browser suite passed (163, in three parallel parts,
and the recording's performance test alone). Of the 260 mocked-IPC tests four timed out while Rust was being
compiled beside them and passed when run again. The Windows app was driven by a script with its file dialogs
answered for it: five formats load, play, slow down, save and reopen. `format:check` reports only research
reports that this work does not touch. Nobody has listened to the result yet. Next: a musician's acceptance
of W4 and H1 (`docs/MANUAL_TEST_CASES.md`), then W5.

## 2026-12-28 Musical tool integration

Branch `feat/musical-tool-integration`, from `feat/w4-reference-audio` at `5f725c1`. Goal: close the gap
between what the software knows about music and what a musician can do with it in the reconstruction
workspace. No separator or analysis algorithm changed its judgement.

- **Selection.** Lasso, brush, connected notes and follow line on the reconstruction roll; new, add,
  remove and keep common for all of them; eight musical objects by right-click, `Z` and palette; grow
  and step back; highest and lowest sounding line; notes by rule.
- **Structure panel** over the existing analysis engine: scoped runs, marks per kind, places,
  evidence, selections. Figures of one shape are joined into one entry.
- **Suggestions** for unassigned notes: repeats of a track, continuation by a separator run with the
  tracks fixed, automatic voices, arpeggios.
- **Evaluate panel**: an opt-in local record with ratings, saved as an analysis report, and two
  experiments, Compare repeats (`compare_repeats` on both hosts) and Move by scale steps.
- **Changed behaviour elsewhere.** The follow walk no longer skips a note to reach the same pitch again
  (C, D, C). The separation editor's follow brush shares it.
- **Found on the way.** The M3 recogniser misses motifs in a mixture on one channel. Recorded as the
  first algorithmic follow-up, not changed here.
- **Tests.** New unit tests compare the selection objects with slow reference versions; three new
  browser files run against the real engine, and one measures speed at 20,000 notes.
- **Not verified:** use by a musician, listening, and the native window. The native shell compiles
  and passes its lints only.

Validation of the finished branch on Windows: Vitest 1,554 tests, Rust 317, lint, formatting, build and
native lints pass. Browser suite: 162 tests pass, one of them (`track-focus-edges`, arrow keys) after a
fix to the test, which clicked in the few milliseconds before the note inspector had moved the roll.
`reference-audio` run alone adds 24. Mocked suite: 258 of 260. Open problems with tests:

- `e2e/split-screen.e2e.ts:204` fails, on the base commit too. Its cause was not looked into.
- `e2e/split-screen.e2e.ts:423` needs about 26 of its 30 seconds, and timed out in the full run. It
  passes alone.
- `reference-performance` failed two of six runs on this branch and one of five on the base. The memory
  reading after replacing a recording sometimes catches a buffer not yet freed, on both. Once, on this
  branch only, the count of playing nodes ended at −2 instead of 0. It did not recur in four runs.

## 2027-01-01 · Beyond the piano roll

[Research package](../research/novel-musical-interaction/README.md) based on `7025d25`. Six proposed interactions, annotated diagrams, a repository audit and evaluation protocols. The standalone HTML figure uses two authored readings of a synthetic crossing. An isolated Chromium check compared scheduled pitches, proposed edits, cancellation and the silent fallback. No application code changed. Listening and musician trials remain open.

## 2027-01-01 - Experimental musical workbench, phase 1

Added an opt-in dock in Evaluate and Find similar. Workbench.tsx compares transient readings through the existing audition filter, provides a scoped velocity preview and records timed local trials. Family.tsx aligns search correspondences. benchPlans.ts groups differences and guards individually reviewed pitch changes before one compound command. See the [musician guide](../musical-workbench.md) for the comparison procedure, timings and remaining listening questions.

Validated with Vitest, Rust workspace tests, production build and real browser pattern, listening and loop checks. The reviewed pitch browser test compares MIDI after undo and redo and checks replacement isolation. Transport wrapping and clipped pitch controls surfaced during small-window checks. The entry now uses existing docks and the pattern hint uses tighter rail spacing. Automated timings provide no measure of listening quality.

## 2027-01-01 · Musical sculpting, phase 1: pinned time stretching

Branch `feat/musical-sculpting-stretch`, from `3b9fe5a`. The first tool of the musical sculpting research,
opt-in under **Evaluate**. Take hold of one moment of the selected passage and the notes around it give
way, between moments that stay put. [Guide](../musical-sculpting.md),
[evaluation](../sculpting-evaluation.md),
[design](../superpowers/specs/2027-01-01-musical-sculpting-pinned-stretch-design.md).

- **Shared part, kept small:** a proposal with its own steps and validity, a layer and a strip over the
  roll, live preview through the existing playback engine, the original on `Shift+O`, a loop that leaves
  the musician's alone, and one command (`setNoteTimes`) that changes all notes or none.
- **Holds:** a note's start, its end, the whole note, or a time. They are different things and look it.
- **Straight, not eased.** Compared by calculation; numbers in the guide. Not judged by ear.
- **Existing behaviour touched:** `T` and `O` no longer also answer to Shift. Undo and redo go to an open
  tool first.
- **Found by tests and fixed:** Enter was taken from buttons reached with the keyboard, in the harmony lane
  and track focus. At the native window's first size, **Apply** was pushed out of view and low rows hid
  their own notes. A listening test checked the clock only once a second, and failed under load.
- **Not verified:** how it sounds, whether it helps, and use of the native window by hand.

Validation on Windows: Vitest 1,605 tests, Rust 317, lint, formatting, build and native lints pass. Browser
suite: 206 of 207 in the full run; the other, `session-recovery` "an explicit save retires the autosave",
ran out of its minute while one browser was killed and the next one opened, and passed three times alone.
Mocked suite: 259 of 260. `e2e/split-screen.e2e.ts:423` needs 26 to 55 of its 30 seconds on this branch and
30 to 52 on the base commit, so its limit is too short on both. The release build was launched and driven
by a script with a synthetic piece: import, stretch, loop, apply, undo. `native-e2e` was not run.
