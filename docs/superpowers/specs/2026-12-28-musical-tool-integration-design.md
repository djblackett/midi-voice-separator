# Musical tool integration: design

Date: 2026-12-28. Branch: `feat/musical-tool-integration`, from `feat/w4-reference-audio` at `5f725c1`.

## Intent

The application knows more about music than the reconstruction workspace lets a musician use. This
milestone puts the existing knowledge within reach of the selection, and records how useful it turns
out to be on real transcriptions. It adds no new separator and changes no algorithm's judgement.

The current state, tool by tool, is in the [capability inventory](../../capability-inventory.md).

## Rules every tool follows

1. **Detect, preview, select, audition, refine, accept.** A tool ends in an ordinary selection or in
   a proposal. Only an explicit command (extract, move, accept) changes an owner.
2. **One selection scope.** Every tool reads `RollContents.selectable`. Ghost notes, hidden parts and
   notes outside a focused track cannot be reached by any tool.
3. **One combination.** New, Add, Remove and Keep common apply to every tool and every musical
   object. Ctrl and Shift or Alt still override it for one gesture.
4. **Selection is not history.** It creates no undo entry. Reselect Previous and the step-back key
   recover it.
5. **An automatic voice is a hypothesis, a track is a decision.** Voices may suggest notes. A
   suggestion never contains a note that already has an owner, and acceptance is one guarded,
   undoable command.
6. **Results belong to the notes they were computed from.** Edited notes make them stale; stale
   results cannot be shown on the roll or accepted.
7. **Names promise no more than was computed.** "Connected notes", not "phrase"; "sounding line",
   not "melody".

## Approaches considered

- **Mount the separation editor's roll in the workspace.** Quick, but that roll writes voices on
  every stroke and has its own history, focus and scope rules. Rejected.
- **A separate "smart tools" panel.** Discoverable, but it moves the work away from the notes and
  duplicates selection state. Rejected as the main route.
- **Extend the workspace's own roll and selection path (chosen).** Tools become new ways to produce a
  `SelectionGesture`. Rapid extraction, focus, ghosts, audition and undo then apply unchanged.

## Design

### Tools on the roll

`selectionTool.ts` holds the tool (`box`, `lasso`, `brush`, `connected`, `line`), its settings and
the combination. It is view state. `ExtractionRoll` keeps one drag state whose path is stored in
musical coordinates, so scrolling or zooming mid-drag stays correct. Each tool answers one question,
"which notes does this gesture cover?", and shares the existing preview, count, auto-pan and Escape.
The connected and line tools show their result before the click.

### Musical objects

`musicalObjects.ts` answers "which notes belong with these?" for one or many seed notes: chord,
starting together, ending together, connected notes, line, arpeggio, bar, and the same notes in other
bars. All run on sorted indexes, since selections on a dense file reach tens of thousands of notes.
They are offered in three places backed by one list: a right-click menu on the roll, a **Select…**
menu (`Z`), and the command palette. The menu shows how many notes each object would select, and
previews it on the roll.

While the result of an object is still the selection, changing its parameters recomputes it.

"The same notes in other bars" compares positions within bars. It needs neither identical bars nor
the engine, tolerates small timing differences, and complements the engine's Find similar, which
handles transposition and variation.

### Ladder

The existing ladder logic chooses the smallest strict superset. It gets two changes: the rungs grow
from every selected note, and the "voice" rung becomes the part (track or Unassigned). Each step
pushes the exact earlier selection, so stepping back restores it and never recomputes it. Any other
selection change ends the ladder.

### Sounding lines

Highest and lowest note _per onset_ exist. Highest and lowest _sounding_ line are different: a held
top note stays the top while others start under it. The refinement gets a share setting (how much of
its length a note must be outermost), because in a real transcription a short gap in the bass
otherwise lets an inner note through. A refinement previews what it would drop.

### Finding notes by rule

A strip combines pitch range, bar range, channel, length, velocity, scale membership and automatic
voice. It extends `noteMatchesRule` rather than replacing it, previews matches, and hands them to the
selection with the current combination.

### Structure dock

One dock, in the place of pattern search and the chromatic review, never beside them. It reuses
`AnalysisController`. A scope is analysed by sending only its notes, and the panel says so; showing
fewer results of a whole-piece analysis is a separate control with different wording. Results can be
walked through, heard and turned into selections. Overlays are off until chosen.

### Suggestions dock

Four sources, all restricted to unassigned notes: the automatic voices; the separator run again with
the tracks as fixed parts, which makes it propose continuations of the musician's own tracks; the
same notes in other bars of what a track already holds; and detected arpeggios. The re-run uses the
existing `reassign_voices` command with owned notes locked.

### Experimental boundary

Off by default, stored as an application preference, labelled wherever it appears. Two capabilities:

- **Compare repeats**: notes that most other statements of their passage have a semitone away. This
  replaces the planned port of the whole research ranking ("notes that stand out"). On real
  transcription errors that ranking did worse than chance, and the research asks for an error profile
  before any list is built on it. The repetition evidence can be stated as a fact, without a score.
- **Move by scale steps**: diatonic transposition inside the declared collection.

### Evaluation log

Off by default and local. While on, each tool run records what was asked and returned and what the
musician then did with it, and accepts a verdict and a comment. Musical usefulness and correctness
are separate answers. Export uses the Analysis Lab's report file. No file name or note content is
stored, only a content key.

## Keys

`Z` was the only free letter. It opens the Select menu, whose items have letters of their own, so
every tool is two keystrokes away. `Shift+E` grows the selection and `Shift+Z` steps back; a missed
Shift is harmless in both cases. `Shift+K` opens Structure, `Shift+J` Suggestions.

## Not included

Voice-level repairs (merge, split, crossings) have no meaning for tracks and stay in the separation
editor. Ordered assignment rules would be a second authority over ownership; the rule strip covers
the need by selecting. Audio-assisted detection, exact path cover and the transcription repair
prototypes are assessed in [research tools](../../research/INTEGRATION-ASSESSMENT.md).
