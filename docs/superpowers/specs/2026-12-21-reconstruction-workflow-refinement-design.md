# W2.5 reconstruction workflow refinement: design

**Why.** Real use of the W2 workspace showed three interruptions: a note extracted to the wrong
track is found too late for undo, an unwanted region cannot be dragged out of a selection, and the
track lanes are too small to refine a finished part. The aim is to reconstruct a part, refine it in
a spacious editor, correct ownership and return without losing place, selection or musical work.

**Not in scope.** W3 looping, new separation heuristics, a second piano roll, any new saved state.

## What already existed

- `assignNotes` already moves any mix of notes to one owner in one undo step, and `X`, `U` and the
  lane arrows already use it. The gap was reach and wording: the default view cannot select
  extracted notes, the button only said "Extract", and there was no single place to choose a target.
- Alt-drag already subtracted, undocumented on screen. Shift-drag and Ctrl-drag both added.
- "Active track" view isolates a track but keeps the lanes, the pitch range and the destination.

## Ownership

One model: a selection is given one owner. `X` gives it to the destination, `U` to nobody, and
**Move to…** (`T`) opens a menu of every track, Unassigned and New track. The commit button reads
**Move** instead of **Extract** when the selection holds notes that already have a track. All of
them go through the existing `assign` and `assignNotes`; no new command and no data model change.
Clicking a faint note that this view cannot select says which track it is in and how to reach it.

## Selection modifiers

| Gesture    | Click on a note | Drag a box           |
| ---------- | --------------- | -------------------- |
| Plain      | Select only it  | Select only the box  |
| Shift      | Toggle it       | **Subtract the box** |
| Ctrl (Cmd) | Toggle it       | Add the box          |
| Ctrl+Shift | Toggle it       | Add the box          |
| Alt        | Remove it       | Subtract the box     |

Shift-drag used to add. Ctrl-drag always did the same thing, so nothing is lost. Alt stays as a
synonym because it is established, although some Linux window managers take Alt-drag. The modifier
is read when the drag starts. With the edit tool on, a modifier still selects instead of editing.
In rapid extraction, which has no selection, a subtractive gesture moves nothing and says so.
While dragging, notes about to be removed are struck out, notes about to be picked are outlined and
the box shows a count. The preview is local to the roll: no selection, history or playback change
until release.

## Focused track

`focusedTrackId` is view state in `ExtractionWorkspace`. While it is set, "the active track" means
the focused one, so drawing, pattern acceptance, `M`, `S`, `[`, `]`, `1`–`9` and the "Active track"
listening source all follow it with no second concept. The saved destination
(`settings.activeTrackId`) is never written, so leaving restores it and nothing is saved.

- **Enter:** the ⤢ button on a lane, a double-click on a lane, or `F`. A double-click's first click
  changes the destination, so focusing puts the earlier destination back.
- **Leave:** the Reconstruction button, `F`, or Escape once nothing is selected and the edit tool is
  off. If undo removes the focused track, the track focused before it returns, or else the view leaves.
- **Layout:** the lanes and divider collapse, the ruler and overview stay. The edit strip swaps the
  rapid, destination and visibility controls for focus controls, so nothing is added permanently.
- **Viewport:** leaving restores the reconstruction time, pitch, zoom and lane scroll exactly. The
  first focus keeps the passage and fits pitch to the track. Each track remembers its pitch window;
  time carries across tracks. Focusing again after leaving restores the focused passage unless the
  reconstruction view has moved since.
- **Selection:** entering keeps the part of the selection that is in the track. Leaving brings back
  the reconstruction selection, less notes deleted or given to another owner meanwhile. A selection made in focus is reachable with
  Ctrl+Shift+D.
- **Edit tool:** each view keeps its own on/off state, so a tool left on in focus cannot turn the
  next reconstruction box-drag into a drawn note.
- **Playback:** "Listen to" stays the only source control and entering does not change it. **Hear
  only** (`L`) switches it to the active track and back. Leaving undoes that switch, and says so.

## Ghost notes

`resolveFocusContents` puts context in the existing `ghosts` layers, which no gesture, refinement or
pattern seed ever reads. Sources: Tracks, Unassigned, Both or Off; `V` steps through them and `G`
hides and shows them at once. They reuse the partition's arrays, so there are no copies. Focused
notes are painted over an opaque backing, so a ghost at the same pitch and time cannot tint a muted
focused note. Visibility and playback are separate settings.

## Approaches considered

1. **View state inside the existing workspace (chosen).** One roll, one selection, one transport.
2. A fifth saved visibility mode. Cheap, but it would persist a temporary view, share the
   destination with extraction and lose the reconstruction viewport.
3. A separate editor component. Cleaner file, but a second roll host to keep in step, and the
   request rules it out.
