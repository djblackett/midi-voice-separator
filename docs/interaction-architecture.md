# Interaction architecture

How the editing workspaces divide their state, and the rules that keep musical work predictable.
This document is for contributors: read it before adding a command, a control or a persisted
setting. Undo, autosave and export are only as trustworthy as these boundaries.

## Five kinds of state

| Kind      | What it is                                                                                                                                                                         | Where it lives                                                                                                            | Saved in a session | Undoable                      |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- | ------------------ | ----------------------------- |
| Document  | The musician's work: the imported project, note-content edits, voice corrections, destination tracks and note ownership, declared tonality, intentional notes and kept chord names | `EditorDocument` (`src/app/editor/editorDocument.ts`), changed only through `applyEditorCommand`                          | Yes                | Yes, one entry per command    |
| Selection | Which notes the next command acts on, and the anchor for keyboard stepping                                                                                                         | Local to each workspace (`ExtractionWorkspace`'s `selection`/`anchorId`; the editor's `selectedNoteIds`)                  | No                 | Rides along with undo entries |
| View      | Time and pitch windows, visibility mode, track focus and ghosts, panel sizes, the active destination, which workspace is open                                                      | Component state, plus `ExtractionWorkspaceSettings`, which persists the view preferences a musician expects to find again | Partly             | No                            |
| Listening | The listening source, the audition mode (Normal, Selected only, Exclude selected), mute, solo, the instrument, the passage loop, the speed, the transport                          | `ExtractionWorkspace` and `usePlaybackEngine`; mute is in `ExtractionWorkspaceSettings`                                   | Mute and the loop  | No                            |
| Proposals | Suggestions the musician has not accepted: pattern matches, smart-fix suggestions, the length-split preview, disagreement maps                                                     | Transient component state, bound to the project snapshot they were computed from (`proposalIsCurrent`)                    | No                 | No                            |

## Invariants

1. **Listening never changes the document.** Playback reads a materialized project. No playback
   path dispatches an editor command.
2. **Mute and solo never affect export.** Export materializes the document. Mute lives in workspace
   settings and solo in component state, and neither is read by the exporter.
3. **Proposals need explicit acceptance.** A proposal is bound to the `project.notes` identity it
   was computed from. Any content edit makes it stale, and accepting a stale proposal is refused.
   Acceptance goes through the ordinary guarded `assignNotes` command with `protectExisting`, so
   it can never take notes that another track owns.
4. **Ownership changes never change timing or pitch.** `ExtractionCommand` touches tracks and the
   ownership map only. Note content is changed only by note commands on `noteEdits`.
5. **One owner per note.** Ownership is a map from note id to one track id, and absence means
   Unassigned. No note can be in two tracks.
6. **Undo stays coherent.** Every document change is one `applyEditorCommand`, and therefore one
   history entry. Selection, view, listening and proposals never create entries. Undo restores
   the document and the selection from before the entry, and redo restores the selection after
   it.
7. **No invisible selection.** A selected note that leaves the view (a visibility change, a track
   switch in Active-track view, undo) is deselected, and the status line says how many.
   **Ctrl+Shift+D** reselects them.
8. **Nothing is silently switched.** When an action changes another control (mute or solo moving
   "Listen to" back to All notes), the status line says so.

9. **Focus is a view.** Focusing a track (`TrackFocusState` in
   `src/features/extraction/trackFocus.ts`) writes nothing to the document or to
   `ExtractionWorkspaceSettings`. While focused, the active track _is_ the focused track, so
   drawing, pattern acceptance and the track keys need no special case; the saved destination is
   untouched. What focus must give back on leaving is held in one `ReconstructionPlace`.
10. **Declared, inferred and written tonality never mix.** Only the musician's declaration is in the
    document (`EditorDocument.harmony`), and only a click turns a key signature or an inferred key into
    one. Chord readings are transient, carry the exact notes and declarations they were made from, and
    never replace a chord name the musician kept.
11. **Harmony never touches notes.** A `harmony` command changes declarations, regions, intentional
    marks and chord names, in one undo entry, and nothing else. No edit is limited by a scale.
12. **Analysis is separate from listening.** Mute, solo and auditioning do not change what chords are
    read from.
13. **Ghosts are drawn, never offered.** They reach the canvas as `RollContents.ghosts` only. Hit
    testing, marquee, refinement and pattern seeds read the selectable notes, so a ghost cannot be
    acted on by omission.
14. **A sculpted passage is a proposal until applied.** An open stretch holds new times by note id
    (`src/features/sculpting/`), tied to the `project.notes` it began from. Drawing and playback read
    it; the document, autosave and export never do. Its steps are its own, so undo and redo go to the
    open tool first. Applying is one `setNoteTimes` command, all notes or none. Its loop overrides the
    musician's and never writes it. See [how it is built](musical-sculpting.md#how-it-is-built).

## Selection gestures

In the reconstruction roll, `selectionModes` (`extractionView.ts`) maps the modifiers held when the
press starts to one mode for a click and one for a drag: Shift toggles or adds, Ctrl/Cmd toggles
or adds, Alt removes. `marqueeEffect` gives the result for both the preview and the commit, so what is
struck out is what is removed. The preview is local to the roll until release. The
[full table](reconstruction-workspace.md#take-notes-out-of-a-selection) is in the guide.

Shift-drag adds in both editors. The reconstruction roll also keeps Alt-drag for subtraction.

## Tools, analysis and suggestions

- A selection tool answers one question: which notes does this gesture cover? It returns notes from
  `RollContents.selectable` and goes through `applySelectionGesture`, so focus, ghosts, rapid extraction
  and the combination (new, add, remove, keep common) apply to it without further code.
- The tool, its settings and the open panel are view state. Changing them alters neither the
  selection, the view nor playback. Exception: changing a reach right after selecting an object takes
  that object again, until the selection changes some other way.
- An analysis belongs to the content of the notes it was given (`contentKey`). Editing one of them
  withdraws the result; moving notes between tracks does not. Limiting an analysis to some notes and
  listing fewer of its results are separate controls with separate wording.
- Suggestions are worked out from unassigned notes as they are now. Only the separator run is kept,
  bound to its notes. Acceptance uses `assignNotes` with `protectExisting`.
- Experimental tools appear only behind the switch in the **Evaluate** panel, an application
  preference. The tool record is separate, also off by default, and never leaves the computer.

## Playback semantics

- **Normal** plays the listening source with mute and solo applied.
- **Selected only** is a temporary note-level solo. It plays the selected notes whatever the
  source, mute and solo say. Play moves to the selection when none of it lies ahead.
- **Exclude selected** plays the source minus the selection.
- The passage loop decides only when playback happens. There is one, owned by `App.tsx`
  (`PassageLoop`) and shared by both editors, track focus and saved sessions. It never enters undo
  history. Nothing that changes selection, visibility, ownership or audibility may change it.
- Speed scales the audio clock inside `PlaybackEngine`. Ticks, the tempo map, the document and
  exports never see it.
- Every change while playing goes through one call, `PlaybackEngine.update`: notes, loop, speed,
  instrument or audibility. It compares what should sound with the audio nodes that exist and alters
  only the difference. It keeps the position unless the loop no longer contains it. Do not stop and
  restart playback to apply a change.
- Event times are computed from one anchor (`time = anchor + score distance / speed`), never by
  adding up passes, and the playhead is read back from the same formula. No timer decides when a
  note sounds; the timer only tops up the three-second lookahead.
- `Transport` (`src/features/playback/transport.ts`) holds the transport's state outside React, and
  `usePlaybackEngine` only shows it. A command must see what is true at that moment, because a
  second key press can come before the next render. Ask `isRunning()`, not `isPlaying`, when
  deciding what a command does.
- Starting may wait for piano samples. Every start has a number, and anything that ends or replaces
  a run raises it, so a start that is no longer wanted never sounds. Leaving a workspace does the same.
- What **Space** does at the end of playback is a preference (`transportPreference.ts`), stored by
  the browser or web view. It is in neither the session nor the document.
- The rulers are one component shown twice, over one window, grid, loop and playhead. Where a press
  lands decides whether it can edit the loop.

## Keyboard

- Every shortcut is declared once in `src/app/keyboard/keyboardCommands.ts`. The key handler, the
  cheatsheet (**?**), the command palette (**Ctrl+K**) and
  [keyboard-shortcuts.md](keyboard-shortcuts.md) are all generated from that one list.
- `findKeyboardConflicts` reports any key event that could reach two commands in one workspace.
  The unit test requires it to find none. The two workspaces may reuse a key, because they are
  never open together.
- Focus follows `src/app/keyboard/focusPolicy.ts`. A control keeps only the keys it needs. After a
  mouse click, Space belongs to the transport, not the clicked button, also after the window has lost
  and regained focus. Sliders, scrollbars and dividers keep the arrow keys, and an open menu or dialog
  keeps every key without Ctrl or Cmd, because plain arrows edit notes. Shortcuts never fire while
  a text field has focus.
- A command marked `requiresSculpting` exists only while a sculpting tool is open. **Enter** is one, and
  a button or link reached with the keyboard keeps its own Enter (`enterPressesControl`).
- Keys are matched on `event.key`, the character typed, so letter shortcuts follow the printed
  letter on non-QWERTY layouts. Punctuation shortcuts may need a modifier there. This is a known
  limitation.

## Ownership direction

There is one authoritative document. Voices (the separator's automatic assignment, corrected in
the separation editor) and destination tracks (the musician's extracted parts) are two bounded
layers over the same notes. Each has its own commands and its own export.

- The two layers are not migrated into one model wholesale.
- Adapters between them stay small and explicit (for example, a future "start tracks from
  voices" command).
- Neither layer may hold note content.

When a note is deleted, every layer drops its reference to it, so nothing dangles.

## Adding a command: checklist

1. Express the change as an `EditorCommand`, or an `ExtractionCommand` wrapped in one.
2. Dispatch it with a history label in the musician's terms, and with the selection before and
   after.
3. If it has a key, declare it in the registry and run `npm run docs:shortcuts`.
4. Test it through undo and redo, through save and reopen, and, if it changes notes, through
   export with the independent parser.
