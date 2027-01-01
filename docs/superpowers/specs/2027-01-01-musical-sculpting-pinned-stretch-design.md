# Musical sculpting, phase 1: shared foundation and pinned time stretch

Status: implementing on `feat/musical-sculpting-stretch`, from `3b9fe5a`
(`feat/experimental-musical-workbench`, the newest validated implementation branch).

## Purpose

A musician correcting a transcription often knows that a phrase is right except for where some
moment falls. Today they move notes one at a time, or move a group rigidly. This tool lets them
take hold of one moment and have the surrounding notes give way, between moments that stay put,
while listening. Nothing in the document changes until they apply it.

Goals: direct handling on the roll; hearing the result in place; explicit protection; one undo step.
Non-goals: changing the tempo map or the meter; quantizing; the other sculpting tools.
It would be a failure if: a note moved that the musician did not ask to move, a preview leaked into
the document or a saved session, the musician's own loop was lost, or the tool felt like a form.

## What was already there, and is reused

| Need                          | Existing part used                                                        |
| ----------------------------- | ------------------------------------------------------------------------- |
| One undoable, labelled step   | `EditorCommand`, `commitNotes`, selection mementos                        |
| Preview while playing         | `PlaybackEngine.update` reconciles changed notes without restarting       |
| A loop that is not the user's | The Workbench's `temporary` loop, which overrides and never writes `loop` |
| Proposals bound to a snapshot | `project.notes` identity, as in pattern proposals and the Workbench       |
| Snap                          | `snapDeltaTicks` and the workspace's Snap setting                         |
| Hold for a moment             | The hold-`E` pattern                                                      |
| Originals drawn faint         | `EditPreview.hiddenIds` in `drawRoll`                                     |
| Feature flag, evaluation      | "Offer tools that are not proven yet" and the tool log                    |

## Where the research and the code disagree

- The sculpting package was written without opening the repository, against `48f1736`. It says history
  has no labels; it has labels and restores the selection. It plans loops, in-place playback
  changes, reference audio and a fragment clipboard; all exist.
- It could not see `docs/research/novel-musical-interaction/`, which is in the repository.
- Its demos commit when the pointer is released. This phase asks for accept and cancel, so a drag
  settles a proposal and only Apply commits it.
- Its demos know which notes are ornaments because their author wrote it down. Imported MIDI does
  not say. Notes struck together (below) are recognised from timing instead; grace notes are not.
- Its "hold original" key `O` is taken. `Shift+O` is used.

## Approaches considered

1. **Drag handlers inside `ExtractionRoll`**, as the edit tool does. Least new structure, but the
   roll redraws every visible note on each frame and its pointer code would fork again.
2. **A layer over the roll with its own canvas and handles** (chosen). The roll stays as it is and
   draws the originals once, faint. Only the passage is redrawn while dragging. Handles are real
   focusable elements, so keyboard and assistive use come with them.
3. **A dock panel with sliders.** Cheapest, and the configuration form the brief warns against.

Interpolation: straight lines between held moments, against a monotone cubic with the written speed
at each pin. Straight is used. The comparison is measured in `docs/musical-sculpting.md`.

## Behaviour

**Passage.** The selected notes when the tool starts, from the first start to the last end. Only
those notes can change. Everything else is context. Leaving focus, hiding the notes or editing the
document by other means withdraws the proposal.

**Anchors.** An anchor ties a written time to a new time. The passage's two edges are anchors from
the start. Dragging a note puts an anchor at its start and moves it. Time between neighbouring
anchors is spread evenly. An anchor stays where it was put while others move.

**Protection, as two independent facts about a note:**

- _Start held_: the moment stays at its written time. It is a wall for the stretch, since letting
  other notes pass it would reorder the music. Everything struck at that moment stays with it.
- _End held_: that one release stays at its written time. It is not a wall: a melody may move over
  a held pedal note.
- _Whole note_: both.
- _A held time_ is a wall with no note: click the rail above the notes.

Meter changes and tempo changes inside the passage are held from the start (at most four; with more,
as in a written-out ritardando, none are, and the tool says so). They can be let go like any other.

**Lengths.** _Follow_ (default): ends move with the time around them, so legato stays legato.
_Keep_: every note keeps its length.

**Struck together.** Notes that start within a 64th of each other and sound together move as one and
keep their spread, so stretching does not turn a tight chord into a flam. A fast arpeggio on one
voice does not overlap itself and is stretched normally.

**Limits.** A moment cannot pass its neighbours, squeeze a stretch below a fifth of its written
length, leave fewer ticks than notes, go before tick 0, or start a note at or after its held end.
A drag stops at the limit and says what stopped it. A hold that cannot be met is refused with the
reason; it never displaces something else.

**Exactness.** Ticks are rounded once per distinct written time, so equal starts stay equal and
distinct ones stay distinct and ordered. No note gets a length of zero. With nothing moved, every
tick is exactly as written. The same gesture always gives the same result.

**Hearing it.** The proposal replaces the notes in the running schedule by id. Hold `Shift+O` or the
button for the original; the transport never moves. `C` loops the whole bars around what changes.
The musician's loop is not written to, and is back when the tool closes.

**Steps.** Ctrl+Z and Ctrl+Y step through the tool's own changes and never reach the document while
it is open. Escape abandons a drag, then leaves the tool; starting again on the same notes brings the
abandoned work back. Enter applies.

## Structure

- `src/features/sculpting/pinnedStretch.ts`: the passage, anchors, limits and resulting times. Pure.
- `src/features/sculpting/sculptSession.ts`: snapshot, steps, currency. Pure, knows nothing of stretch.
- `src/features/sculpting/useStretchTool.ts`: the session in React: preview rate, original, loop.
- `src/features/sculpting/StretchOverlay.tsx`, `drawStretch.ts`, `StretchStrip.tsx`: the surface.
- `setNoteTimes` in `noteTransforms.ts` and the editor command of the same name: the commit.
