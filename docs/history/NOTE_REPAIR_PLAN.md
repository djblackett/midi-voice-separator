# Detailed Plan: Lightweight Note Repair Editing

Depends on: `NEXT_FEATURES_MASTER_PLAN.md` (M1-M3, M7, M11-M18),
`VOICE_LANE_PARITY_PLAN.md`, `CONTENT_BASED_NOTE_MATCHING_PLAN.md`, and
`EXPORT_ROUNDTRIP_VERIFICATION_PLAN.md`.

Status: implemented through E2 — A1-A4, B1-B3, C1-C3, D1-D3, and E1-E2 are complete. The
mandatory real-file trial was never recorded; the user authorized the remaining features
directly, so Phase D shipped without it. The only outstanding work is the manual acceptance
pass in `../MANUAL_TEST_CASES.md`'s **Note repair** section.

This is a post-master-plan product extension. It deliberately adds a small note-correction
workflow to the separator; it does not turn the application into a general-purpose DAW.

---

## 1. Product boundary

The goal is to let a user repair an otherwise good separation without exporting, opening a DAW,
finding the same passage, editing it, and returning to the separator.

### First useful release

- Transpose selected notes by semitone or octave.
- Nudge selected notes earlier or later on a visible snap grid.
- Extend or shorten selected notes from the right edge.
- Delete erroneous notes.
- Move selected notes directly in pitch and time.
- Resize note ends directly.
- Undo or redo each discrete keyboard action and each complete pointer gesture.
- Hear, compare, rerun, export, and verify the materialized result.

### Deliberately later, behind a manual usefulness gate

- Add a missing note with a dedicated draw-note tool.
- Edit velocity from a compact numeric inspector.

The later items use the same state and command contracts, but should not be implemented until the
keyboard and direct-manipulation release has been tried on real correction sessions. They are the
point at which "small repair tool" can begin drifting toward "MIDI editor."

### Explicit non-goals

- MIDI recording, step recording, or live input.
- A clip/arrangement timeline, looping regions, song sections, or multi-file composition.
- Piano instruments, synthesizer editing, effects, mixing, automation, or audio tracks.
- Controller lanes, pitch bend, aftertouch, program changes, MPE, or SysEx editing.
- Tempo-map, time-signature, key-signature, marker, or lyric editing.
- Quantize/humanize engines, groove templates, arpeggiators, generative tools, or notation.
- Arbitrary channel or source-track editing in the first release.
- Claiming preservation of MIDI events that are absent from the existing `MidiProject` DTO.
- Persisting editable project sessions to disk. That requires its own versioned file-format plan.

---

## 2. Current baseline and coupling risks

The following is verified from the current code rather than assumed:

- `EditorDocument` is the atomic branch value. Both A and B already use the same command reducer,
  history, revision guard, and materializer.
- `project` is the imported or last-rerun base project. Manual voice changes live in
  `voiceOverrides`; they do not rewrite imported notes.
- `materializeEditorProject` is already the intended source for rendering, comparison, playback,
  export, and native evaluation.
- Full-document history is capped at 50 entries. Named snapshots still use the older
  `EditorSnapshot` compatibility shape.
- `PianoRoll` owns one pointer controller for piano and voice-lane geometry. Its current modes are
  Select, Paint, and Range.
- The keyboard registry centrally enforces focus, busy-state, comparison, and read-only gates.
- Strict round-trip verification already checks pitch, channel, velocity, start/end time, and
  multiplicity in the supported model.
- The native exporter validates duplicate IDs, MIDI ranges, note timing, and project duration.

Adding note edits directly to canvas-local state would create several serious defects:

1. Playback could sound edited notes while export still receives the original notes.
2. A rerun could resurrect deleted notes or apply a timing change twice.
3. Snapshots and side B could omit a newly introduced field and become partial editor copies.
4. Assignment comparison could mistake a content edit for a reassignment, or ignore it entirely.
5. A drag could create dozens of history entries or leave a partial edit after `pointercancel`.
6. Created notes could bypass voice summaries, conflict diagnostics, locks, or export validation.

The contracts below exist to rule out those failure modes before interaction code is added.

---

## 3. Target architecture

### 3.1 One sparse note-correction layer inside `EditorDocument`

Add note-content corrections beside voice corrections; do not mutate the base project and do not
store a second materialized project.

```ts
interface NoteContentPatch {
  readonly pitch?: number;
  readonly velocity?: number;
  readonly startTick?: number;
  readonly endTick?: number;
}

interface EditorCreatedNote {
  readonly id: string;
  readonly voiceId: string;
  readonly channel: number;
  readonly pitch: number;
  readonly velocity: number;
  readonly startTick: number;
  readonly endTick: number;
}

interface NoteEdits {
  readonly updatedById: Readonly<Record<string, NoteContentPatch>>;
  readonly deletedNoteIds: ReadonlySet<string>;
  readonly createdById: Readonly<Record<string, EditorCreatedNote>>;
}
```

`NoteContentPatch` intentionally excludes:

- `id`, because note identity cannot change;
- `voiceId`, because assignment remains owned by `voiceOverrides`;
- `sourceTrackIndex`, because it is not a supported editable/export identity;
- `durationTicks`, because it is derived as `endTick - startTick`;
- confidence and assignment reason, because content editing and assignment confidence are different
  concepts.

Imported-note changes are sparse patches. Created notes are stored as complete editor-layer
content. Updating a created note replaces its created entry rather than adding a patch on top of
another overlay. Deleting a created note removes that entry; deleting an imported note adds a
tombstone and removes any now-orphaned patch.

The editor aggregate becomes:

```ts
interface EditorDocumentState {
  readonly project: MidiProject | null;
  readonly noteEdits: NoteEdits;
  readonly voiceOverrides: VoiceOverrides;
  readonly voiceOrder: readonly string[];
  readonly voiceLabels: Readonly<Record<string, string>>;
  readonly rangeAssignedNoteIds: ReadonlySet<string>;
  readonly assignmentProvenance: AssignmentProvenance;
}

interface EditorDocument extends EditorDocumentState {
  readonly documentId: DocumentId;
  readonly revision: number;
}
```

`EditorDocumentState` is the single snapshot payload. Named snapshots must stop manually copying a
parallel subset of document fields. History may continue storing full immutable
`EditorDocument` values.

### 3.2 Canonical normalization and invariants

Create `src/domain/midi/noteEdits.ts` as the owner of:

- `emptyNoteEdits`;
- note-edit normalization;
- imported and created note lookup;
- patch application;
- live-note ID calculation;
- invariant validation used by unit tests and development assertions.

The normalized state must satisfy:

- update and delete keys refer only to imported base-note IDs;
- created IDs do not collide with base IDs or one another;
- no created ID appears in `deletedNoteIds`;
- patches equal to base content are removed;
- an empty patch is removed;
- all pitches and velocities are integers in `0..127`;
- all ticks are non-negative safe integers;
- every materialized note has `endTick >= startTick`;
- user-created notes have at least one tick of duration;
- `voiceOverrides` and `rangeAssignedNoteIds` contain only live note IDs;
- `rangeAssignedNoteIds` remains a subset of `voiceOverrides`.

Existing imported zero-length notes remain supported and unchanged. Moving them preserves their
duration; extending them may make them nonzero. The repair commands must never silently rewrite an
untouched edge case.

### 3.3 One materialization pipeline

Extend `materializeEditorProject` rather than introducing a note-repair-specific projection:

```text
base project
  -> omit deleted imported notes
  -> apply imported-note content patches
  -> append editor-created notes
  -> recompute each note's durationTicks
  -> prune and apply live voice overrides
  -> rebuild voice summaries and separation summary
  -> preserve imported timeline metadata
  -> extend project duration when a live note extends past the base duration
```

Detailed rules:

- Existing base-note array order stays stable. Created notes append in deterministic
  `(startTick, endTick, pitch, channel, id)` order. Consumers needing temporal order must continue
  to sort explicitly.
- Project duration is
  `max(base duration, latest live note end, latest supported timeline event)`. Deleting or moving
  the last note earlier does not implicitly trim the song.
- Imported tempo changes, time signatures, warnings, strategy suggestion, filename, PPQ, and
  source track count remain unchanged.
- Voice summaries are rebuilt from live, materialized notes and editable voice order/labels.
- Separation-summary counts are rebuilt from live notes. Editing pitch/time/velocity does not
  change the imported note's assignment confidence or reason.
- A created note materializes with confidence `1`, reason `USER_LOCKED`, and a documented
  editor-created source-track sentinel. `sourceTrackIndex` remains excluded from matching and from
  the preservation promise.

The materialized project is the only project supplied to:

- both canvas views and inspectors;
- selection/review/conflict diagnostics;
- playback scheduling and audition;
- assignment metric and rerun input;
- snapshots and A/B diff projections;
- external-reference comparison;
- export readiness, export, and strict round-trip verification.

No consumer may apply `noteEdits` independently.

### 3.4 Semantic commands, not arbitrary project mutation

Extend the existing `EditorCommand` union with domain-level operations:

```ts
type NoteRepairCommand =
  | { kind: "transposeNotes"; noteIds: readonly string[]; semitones: number }
  | { kind: "nudgeNotes"; noteIds: readonly string[]; deltaTicks: number }
  | { kind: "resizeNoteEnds"; noteIds: readonly string[]; deltaTicks: number }
  | { kind: "deleteNotes"; noteIds: readonly string[] }
  | { kind: "setNoteVelocity"; noteIds: readonly string[]; velocity: number }
  | { kind: "createNote"; note: EditorCreatedNote };
```

Do not expose a generic `mutateProject`, `replaceNotes`, or arbitrary patch command to UI code.
Pure helpers in `src/domain/midi/noteTransforms.ts` calculate the result for both preview and
commit so those paths cannot disagree.

Transformation rules:

- Pitch and time deltas clamp as a group, preserving intervals and relative onsets.
- A time move preserves every selected note's duration.
- Right-edge resize preserves starts and clamps so no edited note ends before its start.
- Unknown, deleted, inactive-side, or read-only note IDs are ignored at the authorization
  boundary and cannot create ghost overrides.
- If the normalized result is unchanged, `applyEditorCommand` returns the original document
  reference. The branch does not bump revision or add history for a no-op.
- Every keyboard tap is one command. Key auto-repeat is disabled initially rather than filling
  history with an unbounded stream. A future coalescing design must be explicit.
- Every pointer drag is preview-only until `pointerup`, then emits exactly one command.
- `pointercancel`, Escape, lost capture, mode exit, branch switch, or document revision change
  clears preview without history.

The no-op rule should be made consistent for existing commands while this boundary is changed;
otherwise pressing an arrow at pitch 0 would create a misleading undo step even though nothing
changed.

### 3.5 Snap is UI intent, ticks are document truth

Ticks remain canonical. Snap preference is tool/pane UI state under M13, not part of
`EditorDocument`, named snapshots, matching, or export.

```ts
interface NoteRepairGrid {
  readonly denominator: 4 | 8 | 16 | 32;
  readonly enabled: boolean;
}
```

Snap calculations use rational PPQ positions before converting to integer ticks, so unusual PPQs
do not accumulate drift. Default is a sixteenth-note grid. With snap off, keyboard timing changes
use one tick. Holding Alt during a pointer drag bypasses snapping for that gesture without changing
the saved toolbar preference.

Multi-note moves snap from the gesture anchor and apply one common delta; they do not quantize each
selected note independently.

### 3.6 One pointer-intent resolver and explicit capabilities

Extend the current mode to include `"repair"` and keep one `PianoRoll` controller:

```ts
type InteractionMode = "select" | "paint" | "range" | "repair";
```

Add a pure pointer-intent resolver before adding gesture behavior. It resolves mutually exclusive
intent in this order:

1. context menu or pan;
2. ruler/range/seek;
3. repair resize handle or repair note body;
4. paint/range operation;
5. click selection or marquee.

`ViewGeometry` continues to own rectangles and hit zones, while the caller supplies the authorized
note subset. It does not own mutation meaning. Add explicit repair capabilities:

| Capability                    | Piano | Voice lanes in first release |
| ----------------------------- | ----- | ---------------------------- |
| Select notes                  | yes   | yes                          |
| Move in time                  | yes   | no                           |
| Move in pitch                 | yes   | no meaningful lane mapping   |
| Resize right edge             | yes   | no                           |
| Delete selected note content  | yes   | no                           |
| Draw a new note (later phase) | yes   | no meaningful lane mapping   |

Repair mode is piano-only initially. Entering it while Voice lanes is active is disabled with an
explanation. Switching to Voice lanes while Repair is active requires an explicit mode exit; the
application must not silently switch view or tool.

The canvas preview is transient:

- body drag shows the selected notes at their prospective pitch/time;
- right-edge drag shows prospective end positions;
- original positions may render as subdued ghosts;
- preview must not rebuild `EditorDocument`, run diagnostics, reschedule playback, or enter history
  on every pointer sample;
- commit uses the same pure transform calculation as preview.

### 3.7 Keyboard and accessible action surface

All bindings go through `keyboardCommands.ts` and its existing focus/read-only/busy gates.
Bindings apply only in Repair mode with a nonempty authorized selection:

- Up/Down: transpose by one semitone.
- Shift+Up/Down: transpose by one octave.
- Left/Right: nudge by one current grid step.
- Shift+Left/Right: shorten/extend the right edge by one grid step.
- Delete or Backspace: delete selected notes.

The Repair toolbar and selected-note inspector expose equivalent buttons and numeric values, so
the feature is discoverable and usable without memorizing shortcuts. Actions receive names that
state both operation and selection scope. Focus in any numeric field continues to block global
shortcuts.

### 3.8 Branches, snapshots, and rerun are atomic

Because `noteEdits` is part of `EditorDocumentState`:

- undo/redo restores the whole correction layer;
- side B forks an independent immutable value;
- Use B promotes note and voice corrections together;
- named snapshots capture and restore note edits without special-case fields;
- restoring preserves the current document identity and creates a new revision, as it does today.

Rerun has an explicit rebase lifecycle:

```text
current EditorDocument
  -> materialize note edits and voice overrides
  -> send materialized project plus live manual voice locks to reassign_voices
  -> revision/request guard
  -> replace base project with returned project
  -> clear noteEdits because content is now baked into the new base
  -> retain live manual voice locks and reconciled voice metadata
  -> commit one atomic, undoable replaceProject command
```

This prevents both double application and deleted-note resurrection. The before-rerun snapshot
captures the current document state through the canonical snapshot helper. The after-rerun
snapshot captures the actual next document produced by the command; it must not manually assemble
fields from stale React values.

If the request becomes stale, no rebase occurs and the user's current note edits remain intact.

### 3.9 Comparison and identity semantics

Same-lineage A/B and snapshot comparison may rely on stable local note IDs. Add a separate
`noteContentDiff.ts`:

```ts
interface NoteContentChange {
  readonly noteId: string;
  readonly fields: readonly ("pitch" | "velocity" | "startTick" | "endTick")[];
}

interface NoteContentDiff {
  readonly changed: readonly NoteContentChange[];
  readonly addedNoteIds: readonly string[];
  readonly deletedNoteIds: readonly string[];
}
```

Do not overload `AssignmentDiff.changedNoteIds`. A note may be content-edited, reassigned, both, or
neither, and the UI needs distinct cues and counts.

`toDiffSide` must derive assignments from materialized live notes, not from the base project plus
voice overrides, so created and deleted notes participate correctly. Selection and changed-note
overlays use side-qualified references in split/external workspaces.

Across unrelated imports, content matching remains the authority. A pitch/timing change may become
a fuzzy pair or an unmatched note under the existing versioned policy. The note-repair feature
must not weaken matching thresholds or claim that it knows an edit history across imports.

Created IDs are allocated outside the reducer and included in `createNote`. Use a collision-free
format such as `editor:<documentId>:<uuid>`. The reducer contains no randomness and rejects ID
collisions as no-ops. Export/reimport is still expected to generate different IDs.

### 3.10 Downstream truth table

| Consumer                | Required note source and behavior                                          |
| ----------------------- | -------------------------------------------------------------------------- |
| Canvas and inspector    | Materialized live notes plus transient drag preview                        |
| Playback/audition       | Materialized live notes; reschedule only after commit/revision change      |
| Review/conflict checks  | Materialized live notes; deleted IDs pruned from UI queues                 |
| Voice management        | Live notes, including created notes; no loops over base notes alone        |
| Assignment diff         | Materialized assignments; content changes reported separately              |
| Cross-import comparison | Existing content matcher over materialized project                         |
| Rerun                   | Materialized project plus live locks; successful result rebases note edits |
| Export readiness/export | Materialized project; native structural validation remains authoritative   |
| Round-trip verification | Exact supported content after edits, including additions and deletions     |
| Named snapshots/A/B     | Canonical `EditorDocumentState`, never a manually maintained subset        |

### 3.11 Component and module ownership

New modules:

- `src/domain/midi/noteEdits.ts`: state, normalization, materialization helpers, invariants.
- `src/domain/midi/noteTransforms.ts`: group move/transpose/resize and snap-independent plans.
- `src/domain/midi/noteContentDiff.ts`: same-lineage content comparison.
- `src/features/piano-roll/noteRepairGeometry.ts`: handle hit testing and coordinate-to-delta math.
- `src/features/piano-roll/noteRepairGesture.ts`: transient gesture state machine and cancellation.
- `src/features/piano-roll/NoteRepairToolbar.tsx`: mode, grid, and accessible actions.

Existing owners:

- `editorDocument.ts`: canonical aggregate only.
- `editorCommand.ts`: the only committed mutation boundary.
- `editorMaterialization.ts`: the only whole-project projection.
- `viewGeometry.ts`: layout and authorized geometry queries.
- `keyboardCommands.ts`: keyboard authorization and bindings.
- `PianoRoll.tsx`: coordinates the one canvas controller; it does not become a second editor store.
- `App.tsx`: binds active workspace projection, permissions, selection, and command dispatch. It
  must not gain parallel note arrays, per-side note-edit handlers, or drag mutation state.

If `PianoRoll.tsx` needs substantial new branching, extract its current pointer arbitration into
the pure intent/state-machine modules above before wiring repair behavior.

---

## 4. Migration strategy

1. Add the pure note-edit model and materializer behavior unwired.
2. Introduce `EditorDocumentState`, add empty `noteEdits` everywhere, and centralize snapshot
   capture/restore before any user-visible edit exists.
3. Wire the extended materializer to every current projection and close base-note-only loops.
4. Make rerun consume the materialized project and rebase successful results.
5. Add pure commands, bounds, and no-op history behavior.
6. Add content diff and UI-reference pruning so comparison remains truthful before UI editing is
   exposed.
7. Ship keyboard/button corrections first.
8. Add direct move and resize gestures only after the discrete command path is proven.
9. Pause for a real-file ergonomics and listening trial.
10. Add note creation, then velocity, only if the trial shows those omissions force DAW round
    trips.

At no point should a canvas-local edit path coexist with the command/materializer path.

---

## 5. Commit-sized implementation slices

Each slice is one focused commit. Start with `git status --short`. Run focused tests while
developing; before each commit run the slice tests, `pnpm test`, `pnpm lint`, targeted Prettier,
and `pnpm build`. Run Rust gates whenever exporter, rerun DTO behavior, or native verification is
touched.

### Phase A - State and projection foundation — complete (`144a572`, `a799fb8`, `9ae1ab3`, `d4be852`)

- **A1. Pure note-edit state and materialization (unwired).** Add `noteEdits.ts`, empty state,
  normalization, imported patches, tombstones, deterministic additions, duration policy, and
  exhaustive unit tests. Do not change `EditorDocument` or UI.
- **A2. Canonical document-state snapshot payload.** Add `noteEdits` to `EditorDocument`; define
  `EditorDocumentState`; migrate import/reset, history, named snapshots, restore, fork/use-B, and
  test fixtures. Empty edits must be behavior-preserving. Delete the manually duplicated
  `EditorSnapshot` authority or make it a direct alias of the canonical payload.
- **A3. One active materializer and live-note normalization.** Extend
  `materializeEditorProject`; rebuild summaries; make assignment diff, voice management, review,
  conflicts, playback, export, and external comparison consume the materialized live set. Add
  created/deleted-note contract tests even though creation is not yet exposed.
- **A4. Materialized rerun and successful-result rebase.** Send live content and locks to the
  native rerun, clear note edits only on accepted success, capture canonical before/after
  snapshots, and retain the existing branch/revision/request stale guard.

### Phase B - Safe discrete repair — complete (`6cf26dd`, `c5806f8`, `61a7170`, `3802b31`)

- **B1. Semantic transforms and command integration.** Add transpose, nudge, right-edge resize,
  delete, group clamps, normalization, and true no-op commit/history behavior. Unit-test imported
  and created notes, mixed selections, tick/pitch boundaries, deleted IDs, and branch isolation.
- **B2. Content diff and reference hygiene.** Add same-lineage changed/added/deleted reporting,
  derive assignment maps from materialized notes, prune dead selection/review/solo references, and
  add distinct comparison presentation data without changing cross-import matching policy.
- **B3. Repair mode, toolbar actions, and keyboard registry.** Add explicit piano-only Repair
  capability, grid UI state, accessible buttons, authorized shortcuts, read-only/busy/focus gates,
  and Playwright coverage for action -> materialization -> undo -> redo.

At B3 the application already provides a useful small-repair workflow without pointer-edit
complexity.

### Phase C - Direct manipulation — complete (`e39235e`, `544d813`, `6f3ba3a`, `879b108`); mandatory manual trial pending

- **C1. Pointer intent and repair geometry (mostly unwired).** Add resize-handle hit zones,
  pitch/time delta conversion, rational snap, group clamp previews, and a single pointer-intent
  resolver. Parameterize by authorized notes and active geometry.
- **C2. Drag selected notes in pitch/time.** Add transient preview, ghost rendering, Alt snap
  bypass, one command on `pointerup`, cancellation on every exit path, and active-side/read-only
  tests.
- **C3. Resize right edges.** Reuse the same state machine for right-edge resizing, narrow-note
  handle priority, multi-selection behavior, minimum duration, and one-gesture/one-undo tests.

Pause after C3 for the mandatory real-file interaction and listening trial. If keyboard plus direct
manipulation removes the common DAW round trips, stop here. (Not what happened: the user asked for
the remaining planned features, so Phase D proceeded on that authorization instead.)

### Phase D - Evidence-gated extensions — complete (`f3e27a6`, `18b8ff4`, `004e76c`)

- **D1. Add-note domain contract and defaults.** Add collision-free externally allocated IDs and a
  pure default resolver: inherit channel/velocity from the selected anchor, otherwise the nearest
  note in the active voice, otherwise channel 0 / velocity 100. A created note is immediately
  locked to the active voice.
- **D2. Draw-note interaction.** Add an explicit repair subtool; drag empty piano space for
  pitch/start/end, click for one grid unit, cancel safely, audition only after commit, and verify
  undo/A/B/rerun/export.
- **D3. Compact velocity editing.** Add an exact numeric inspector and bounded command. Do not add
  a velocity lane unless a separate product decision authorizes it.

### Phase E - Closure — E1 complete (`93dcb9c`); E2 docs complete, manual pass outstanding

- **E1. Cross-cutting automated regression.** Cover snapshots, A/B, stale rerun, playback source
  invalidation, conflicts, export readiness, native export/reimport, and strict exact-content
  verification for moved, resized, deleted, and created notes.
- **E2. Documentation and manual acceptance.** Update `README.md`, `../MANUAL_TEST_CASES.md`,
  keyboard help, `agents.md`, and plan status. Trial dense/sparse files, unusual PPQs, fullscreen,
  split comparison, audition, playback, and actual Tauri export/reimport.

---

## 6. Contract-to-slice matrix

| Requirement                                        | Slices        |
| -------------------------------------------------- | ------------- |
| Immutable base plus sparse note corrections        | A1-A3         |
| Canonical document/snapshot payload                | A2            |
| One materialized project for every consumer        | A3-A4         |
| Rerun rebase and stale-result safety               | A4, E1        |
| Pure semantic commands and one history transaction | B1, B3, C2-C3 |
| Content diff distinct from assignment diff         | B2            |
| Keyboard authorization and accessible equivalents  | B3            |
| Geometry owns layout; caller owns authorization    | C1-C3         |
| Preview never mutates editor state                 | C2-C3, D2     |
| Created-note deterministic identity and defaults   | D1-D2         |
| Supported-model export truthfulness                | A3, D2, E1    |

---

## 7. Verification strategy

### TypeScript/Vitest

- Normalization is deterministic and idempotent.
- Materializing empty edits is deeply equivalent to current behavior.
- Patch, delete, add, and combinations preserve IDs and derive durations.
- Project duration extends but never implicitly trims.
- Group pitch/time clamps preserve intervals and relative onsets.
- Zero-length imported notes remain valid; created notes cannot be zero length.
- No-op commands preserve document reference, revision, and history.
- Undo/redo, restore, fork, use-B, and discard-B isolate complete note-edit state.
- Rerun success clears the overlay only after baking content into the new base.
- Stale rerun leaves base and overlay unchanged.
- Assignment and content diffs report reassigned/changed/added/deleted independently.
- Snap math handles PPQs not divisible by common grid denominators.
- Pointer intent, handle priority, preview, and cancellation are deterministic.

### Playwright

- Each keyboard action changes only selected notes and creates one undo step.
- Focused inputs, read-only panes, inactive sides, and busy reruns block mutations.
- Repair mode cannot become active-but-inert in Voice lanes.
- Drag move and resize previews commit once and cancel cleanly.
- `pointercancel`, Escape, mode exit, view change, and side change do not commit.
- Fullscreen and split A/B edit only the active branch.
- Playback and audition use committed edited notes, not preview or base notes.
- Same-lineage comparison shows content changes separately from voice reassignment.
- Deleted notes disappear from selection, review, conflicts, playback, and export.

Use one worker first for playback-focused failures before diagnosing an application regression.

### Rust/native

- Existing structural validation accepts valid moved/resized/created notes and rejects invalid
  timing or duplicate IDs.
- Exported/reimported pitch, channel, velocity, start, end, and multiplicity exactly match the
  materialized edited model.
- Deleted notes are absent; created notes are present in the intended voice partition.
- A note extending the base duration produces valid timeline metadata.
- Overlapping duplicate-note ambiguity remains reported rather than hidden.
- Actual `pnpm tauri dev` export/reimport exercises the native command, file dialog, exporter, and
  parser rather than only mocked IPC.

### Manual pause points

- Default snap and Alt-bypass feel on real chiptune files.
- Narrow-note resize handle versus body-drag discoverability.
- Multi-selection movement and interval preservation.
- Audition/playback after pitch and timing changes.
- Fullscreen and split comparison ergonomics.
- Whether missing-note creation and velocity are genuinely needed after Phase C.

---

## 8. Mandatory regression scenarios

- Editing note content never mutates the imported or pre-rerun base object.
- Rendering, playback, rerun, export, and verification agree on the same edited note set.
- A stale rerun cannot resurrect a deleted note or discard a newer content edit.
- An accepted rerun does not apply a content patch twice.
- Undo after rerun restores the pre-rerun base and its note-edit overlay atomically.
- Side B content edits never alter side A history, playback source, or export target.
- An inactive or external-reference pane cannot emit a repair command.
- A content-only edit is not counted as a voice reassignment.
- Created and deleted notes participate in same-lineage diff without weakening cross-import
  ambiguity gates.
- A cancelled gesture creates no revision, history entry, playback reschedule, or diff.
- A no-op at pitch/tick/duration bounds creates no revision or history entry.
- Voice merge, range fixes, review actions, and locks handle created/deleted notes through live-note
  queries rather than base-note loops.
- Strict round-trip verification cannot use fuzzy tolerance to pass a corrupted edited export.
- Repair mode never silently switches the user between Piano and Voice-lane views.

---

## 9. Rollback and failure behavior

- A1 is pure and unwired; it can be reverted without product behavior impact.
- A2 seeds only empty edits and is behavior-preserving, making snapshot migration independently
  reviewable.
- Until A4 is complete, no note-edit UI may be enabled.
- Invalid commands return the unchanged document and never enter history.
- Native export validation remains the final guard against an impossible materialized project.
- A failed or stale rerun leaves the existing document untouched and reports the current rerun
  error path.
- Lost pointer capture and all cancellation routes discard preview.
- Missing active voice disables note creation rather than inventing an unlisted voice.
- If direct manipulation fails its manual ergonomics gate, retain the keyboard/button workflow and
  revert only Phase C.
- If Phase D does not materially reduce DAW round trips, do not ship it; the Phase A-C
  architecture remains complete without it.

---

## 10. Resolved decisions

1. **This is Note Repair, not a DAW.** Product scope is enforced by the non-goals and the Phase C
   stop gate.
2. **The base project stays immutable.** Content edits join voice edits in one sparse correction
   layer.
3. **There is one materializer.** No renderer-, playback-, rerun-, or export-specific patching.
4. **Commands are semantic.** UI code cannot replace arbitrary notes or projects.
5. **Ticks are truth; snap is UI state.** Snap never becomes persisted note identity.
6. **Pointer movement is preview-only.** A complete gesture is one atomic command.
7. **Repair is piano-only initially.** Voice-lane time editing is not enabled until it has a
   complete capability and UX design.
8. **Successful rerun rebases content edits.** It bakes them into the returned base and clears the
   overlay; stale/failed reruns do neither.
9. **Content diff is separate from assignment diff.** One note may carry both kinds of change.
10. **Created IDs are supplied to the reducer.** Reducers stay deterministic and export/reimport
    does not promise ID preservation.
11. **Existing confidence is assignment confidence.** Pitch/time/velocity edits do not reinterpret
    it; created notes are explicitly user-locked.
12. **Add note and velocity are evidence-gated.** They are architectural extensions, not automatic
    commitments.
13. **No persistence format is implied.** Saving an editable session remains a separate,
    versioned design problem.

---

## 11. Boundary for implementation

Implementation may begin at A1 without a UI decision. No user-visible note mutation should be
wired until A1-A4 prove that every downstream consumer sees one materialized truth.

The first product checkpoint is B3: discrete, accessible, undoable repairs. The second is C3:
direct movement and resizing. Phase D begins only after the user confirms through real correction
work that creation or velocity still causes avoidable DAW round trips.
