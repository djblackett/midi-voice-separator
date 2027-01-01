# W1 Reconstruction workspace

W1 is the first milestone of the [Manual Workflow Maturity programme](research/DEVELOPMENT-ROADMAP.md). Its purpose is to give the musician a stable, efficient editing environment for extracting parts from imperfect MIDI transcriptions. The workspace builds on E1 ownership and E2 reviewed pattern discovery. W2 (December 2026) integrates note-content correction here; see [Editing notes (W2)](#editing-notes-w2). W2.5 adds ownership moves, subtractive selection and a focused view of one track; see [Refining a part (W2.5)](#refining-a-part-w25).

## Interface audit and design rationale

The starting checkout was `211f985` (product vision), descended from the consolidated research tip `19b3e6a` and E2 tip `afb1a2d`. The audit and follow-up checks loaded the 1,292-note generated transcription and the licensed 1,231-note combined polyphonic fixture in Chromium. It inspected the separation toolbar, selected-note and voice panels, export readiness, confidence and rerun controls, diagnostics, smart fixes, repeats, second opinion, rules, pitch ranges, snapshots, diff and flagged review. The analysis laboratory was opened on the combined fixture. The extraction interface was inspected alongside its navigation, the canvas/gesture handlers, transport, ownership, pattern proposals and session/export entry points. Screenshots were captured at 1280×720, 1440×900 and 1920×1080 CSS pixels, with device scale 2 at 1920×1080.

| Observed friction                                                                                                                                                                                                                               | W1 design response                                                                                                                                                                                                                                                                    |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Separation editor exposes many feature-specific controls, with selection, voice assignment, repair, diagnostic and snapshot panels below the initial view. Import leads to this editor, requiring a workspace visit before part reconstruction. | Give Part extraction the prominent entry in the classic toolbar. Keep the specialized separation/review tools accessible there. The reconstruction workspace has its own compact project strip with Undo/Redo, import, open, save, shortcuts and explicit navigation back.            |
| Extraction toolbar mixes destination, visibility, rapid editing, playback, sound and export. Export wraps at 1280×720. The selection commands occupy an entire fixed side panel.                                                                | Place persistent transport and export together. Keep destination, view, rapid mode and contextual selection actions beside the piano roll. The control groups wrap as a unit when a dock narrows the editor. The compact pitch/time rail is available alongside musical data.         |
| Four tracks plus the pinned remainder can exceed the original arrangement height. Its sticky remainder can obscure the first scrolled track.                                                                                                    | Use 39 px track rows with consistent lane geometry, names and counts, scroll padding for the pinned remainder and a resizable arrangement. Fit tracks reclaims unused space or shows as many rows as the window allows.                                                               |
| Destination choice and selection scope are easy to confuse, particularly when active-track filtering or ghosted context changes.                                                                                                                | A color-coded, explicit destination picker agrees with the highlighted track lane. Visibility controls and the roll hint explain which notes are selectable. Hidden selections are pruned and losing a destination exits rapid mode. The selection and remainder counts stay visible. |
| E2 results previously opened above the arrangement and took height from the roll. Reviewing an occurrence competes with musical inspection.                                                                                                     | Results and correspondence evidence occupy a separate scrollable, horizontally resizable dock beside both canvases. A preview is teal and identified as such. Reviewed acceptance uses the protected E1 command. Opening, closing and resizing preserve the time and pitch window.    |
| Timeline navigation depended on wheel and minimap. Leaving the workspace discarded the current time and register. A marquee could move only one screen at a time.                                                                               | Keep a shared musical ruler, playhead, whole-piece overview, independent pitch/time zoom, page navigation and return-to-playhead. Retain viewport and playhead over same-document editor visits. Drag near either time edge to pan while extending the same musical selection.        |

The arrangement and piano roll share one horizontal tick scale. Ownership colors identify the destination and assigned material. Faint context and teal matches have their distinct established meanings. The layout reserves the side inspector for on-demand analysis and the vertical timeline stack for future waveform/range inspection. Track editing stays adjacent to the tracks, with pitch and time navigation independent of ownership actions.

## Reconstruct a passage

1. Import a MIDI file. Open **Part extraction**, which leads to the reconstruction workspace. Create and name a track with **+ Track** or **N**.
2. Pick the destination from the editing strip, click a track lane, or use `[` / `]` or `1`–`9`. Use **With context** for unassigned material over faint confirmed parts. **All tracks** exposes every note for correction, and **Active track** isolates the destination.
3. Navigate with the whole-piece overview, time-range buttons, **Page Up/Page Down**, time zoom and wheel. Click the bar ruler to seek, and use **Home** or **Go to playhead** to center it. Pitch zoom and the pitch arrows work independently. The piano keyboard colors distinguish semitone rows.
4. Drag a box or click to select, and use **Extract** (`X`). To make a track from the selection, use **New from selection** (`Shift+N`). To correct ownership, select in All tracks or Active track, use **Move to…** (`T`), or **Unassign** (`U`). Undo and redo are shared with the separation editor.
5. **Rapid extraction** (`R`) colors the editing strip and roll with the destination color. Each completed gesture moves only unassigned notes. Dwell by a horizontal roll edge to scroll during a single marquee, then release to commit once. Escape during a drag abandons it. Escape again or R exits rapid mode.
6. Choose a listening scope in the transport. Mute and solo are visible on each arrangement lane. For E2, select 3–64 pitched notes and **Find similar**. Inspect and audition seed and candidate, vary search tolerance, then reject or accept the reviewed match in the dock. Drag its divider or focus the divider and press Left/Right. See [E2 details](pattern-discovery.md).
7. Drag the arrangement divider or focus it and use Up/Down. **Fit tracks** fits the present lanes within the allowed height. Save the session and export the parts, with the remainder included by default. See [keys, gestures and export semantics](part-extraction.md).

The current import retains its time window, pitch window and stopped playhead when opening or closing tools or visiting the separation editor. A deliberate pattern match or seed preview navigates to the relevant region. New imports and reopened sessions start at the opening passage and restore the persisted track, visibility, arrangement height and mute settings.

## Auditioning a selection (W1.2)

Use **Mix + Selection** (`Shift+M`) to try a part over the arrangement. The assigned tracks
follow mute and solo. Selected Unassigned notes join them even under solo or when Unassigned
is muted. Selecting an assigned note leaves its track's mix in effect. Focus limits which notes
you can select, and ghosts stay out of reach. The transport shows Assigned tracks only while this mode is on.
Press `Shift+M` again or choose **Normal** to restore your listening source.

**Selected only** (`I`) plays the selection regardless of mute, solo or the listening source.
**Exclude selected** (`O`) subtracts the selection from the normal listening source. Each key
toggles back to Normal. The filter applies to MIDI, including the MIDI side of Both. Recording
alone plays the recording. Selection changes leave the running clock and loop in place. Notes
already audible keep sounding once. Newly audible sustained notes attack now for the remaining
duration, removed notes fade quickly and future attacks follow the schedule.

It is a transient listening state in `ExtractionWorkspace` alone: no tracks, ownership, undo entries,
session data, export or pattern proposals are involved, and it resets to Normal on a new import, a
reopened session or leaving the workspace. Selected only with nothing to hear says why instead of
playing everything. Pattern preview has its own excerpt, so the control is disabled during it. The
chip beside the control shows audible/eligible notes. See the
[design](superpowers/specs/2026-12-20-selection-audition-design.md) for limits and rationale.
It works the same inside a [passage loop](#listening-to-a-passage-w3).

## Copying a fragment

1. Select notes and press **Ctrl+C** or **Copy** beside the roll. This clipboard lasts for the
   workspace visit. It stores the selected notes as they sounded on the score when copied.
2. Click the ruler to position the playhead. **Ctrl+V** puts the earliest onset there immediately.
   **Paste…** or **Ctrl+Shift+V** freezes the destination for a numerical preview.
3. Choose **Normal** for that exact tick, **Beat-relative** for the copied delay from the beat,
   or **Bar-relative** for the delay from the bar. Relative modes use the cell containing the
   destination. Use Previous and Next or enter a tick. Check the first onset in the preview.
4. Enter a semitone shift or use the +/-1 and +/-12 buttons. **Rhythm on one pitch** puts
   every attack on the displayed MIDI pitch. Simultaneous or overlapping attacks remain separate.
5. Press **Paste notes** to create one undo step, or **Cancel** to leave the project alone.
   New notes go to the focused track, otherwise the destination, otherwise Unassigned. To
   select the copies immediately use All tracks or a view that allows editing the destination.
   Leave rapid extraction before pasting. Undo and redo restore the selection in editable views.

The ruler counts the denominator unit, so 6/8 has six eighth-note beats. At 480 ticks per
quarter, an onset at tick 720 in 4/4 has a beat offset of 240 and a bar offset of 720.
At tick 1920 normal paste starts at 1920, beat paste at 2160 and bar paste at 2640.
Meter changes start a new bar. Across meters the same tick offset must fit the new beat
or bar, including cells shortened by a meter change. Choose another cell or Normal if
it does not fit. The destination must be inside the grid. Tails can extend the project.
All notes move by the same number of ticks, with no snap, tempo conversion or stretching.

### Quick musical check

- Start a loop, mute Unassigned, press Shift+M and add a candidate with Shift-drag.
  Remove it with Alt-drag, solo one part and compare with Normal, I and O.
- Play with a recording at reduced speed. Check the next loop after assigning and undoing.
- Copy an offbeat chord. Compare the three onset readouts, try +12 and cancel.
  Paste into a new track, undo, redo, then export and reimport to check timing.

### Timing checks for these changes

Playwright in Chromium against the optimized local server, one worker and generated MIDI.
Numbers are single observations on Windows, including input delivery, rendering and test overhead.
The preview is a numeric readout. The tests changed selection with Mix + Selection running,
then placed the copied notes on a named destination with playback stopped.

| Action (ms)             | 1,292 notes, 125 copied | 20,000 notes, 4,814 copied |
| ----------------------- | ----------------------: | -------------------------: |
| Box                     |                     153 |                        212 |
| Shift-add while playing |                     184 |                        374 |
| Open preview            |                      33 |                         39 |
| Commit                  |                      75 |                        472 |
| Undo                    |                      50 |                        673 |
| Redo                    |                      32 |                       1418 |

Under heavier load the large selection update took 2507 ms and paste took 1110 ms.
Bulk edits can still stall the display. The editor validates all the new notes together
and writes ownership in one pass. Adding a history step for each note would have
copied the growing document repeatedly. See the [recording checks](reference-audio.md#replacement-and-playback-checks).

## Editing notes (W2)

Note content is corrected in the same roll used for extraction, on the same selection, and every edit goes through the editor document's existing sparse content edits (`noteEdits.ts`), so it is undoable, autosaved, saved in the session and written by both exports.

- **Edit tool.** **Edit notes** in the editing strip, or `E`. A tap latches it on or off; holding `E` for more than 400 ms uses it only while held. With it on, a plain drag on a note moves it, a drag on its right edge resizes it, and a drag on empty space draws a note. Shift or Ctrl presses still select ([click, add or remove](#take-notes-out-of-a-selection)), so a selection gesture never moves a note. Hold Alt during a drag to ignore snap. Escape clears the selection, then leaves rapid extraction, then turns the tool off.
- **Snap.** **Off**, **Relative** (default, 1/16: moves and resizes by whole steps but keeps each note's own micro-timing) or **Grid** (lands on the grid). Nothing is ever quantized except by a gesture the musician makes.
- **Keys** (work with or without the tool): `↑/↓` transpose a semitone, `Shift+↑/↓` an octave, `←/→` nudge by one snap step, `Shift+←/→` shorten/lengthen, `Delete`/`Backspace` delete, `J` join, `K` split at the playhead, `Alt+Enter` focus velocity. The same arrows with `Alt` still work. `Ctrl+arrows` step from note to note and `Ctrl+Shift+arrows` extend the selection, which the plain arrows did before W3.1. With nothing selected an arrow changes nothing and says so. Arrows never reach the notes while a text field, dropdown, menu, loop bracket, scrollbar or divider has the keyboard. The [generated reference](keyboard-shortcuts.md) lists every key.
- **Inspector** (shown with the edit tool): pitch range, position, length, a velocity field for the whole selection (Enter applies, Escape cancels), **Join**, **Split at playhead**, **Trim overlaps (n)** and **Delete**.
- **Ownership follows each note.** A moved, transposed or resized note keeps its ID and its track. A drawn note goes to the active destination track (Unassigned when there is none), because that is where the musician is building the part; this deliberately differs from the earlier W2 sketch, which said new notes start unassigned. A split's second half gets a new ID and the first half's owner. A join keeps the earliest note (its ID, owner and velocity) and never joins notes of different owners, pitches or channels. Deleting a note removes its ownership, voice override and range-rule references, so nothing dangles; undo restores all of them.
- **Nothing is silent.** Overlaps are never resolved automatically: **Trim overlaps** is explicit: within one track and channel it shortens the earlier of two overlapping same-pitch notes to end where the later one starts, and reports notes with identical starts as duplicates instead of trimming them. Drawing, moving and resizing never quantize, truncate or remove other notes.
- **One gesture, one undo entry**, labelled in the Undo tooltip (for example "Undo: Draw C4 in Bass", "Transpose 125 notes up 1 octave"). Undo restores the notes and the selection as it was before the edit.

To move one moment and let the notes around it follow, try the experimental [Stretch time](musical-sculpting.md).

## Select every note of one pitch (W3.1)

- **`Ctrl+Shift+A`** extends the selection to every note of the same pitch in the same part, on or
  off the screen. It is also the first entry of **Refine…** and is in the command palette (`Ctrl+K`).
- **`Ctrl`+click a key** on the roll's piano selects that pitch. With `Shift` as well it adds to the
  selection.
- "Same pitch" is exact: C3 never brings C2. The part is the track that owns the note, and Unassigned
  counts as one part.
- With several notes selected each pitch stays with its own part: C2 in Bass and G2 in Lead gives
  every C2 in Bass and every G2 in Lead, and nothing else.
- A piano key has no note to say which part is meant. It selects in the focused track, or the only
  part that can be selected in. In **All tracks** it uses the parts already selected in, or else the
  destination, or else Unassigned. Hovering the key names the part.
- Ghost notes and notes that cannot be selected in the current view are never included. The status
  line gives the count, and how many are outside the view. Selecting is not an edit.

For example, to move a wrongly transcribed drone: click one of its notes, `Ctrl+Shift+A`, `↓`.

## Refining a selection

**Refine…** in the selection bar narrows the current selection without touching any note; it generalises **Split by length**.

- **Pitch range** and **Velocity range**: keep the notes inside the typed bounds.
- **Top note of each onset** / **Bottom note of each onset**: groups notes whose onsets fall within a tolerance (1/64 to 1/8, default 1/32) and keeps the highest or lowest of each group. Ties are all kept.
- **Same-pitch overlaps**: keeps the notes that overlap another note of the same pitch, to review before **Trim overlaps**.
- **Invert** (`Ctrl+I`): selects every selectable note that is not selected.

A refinement that matches nothing leaves the selection unchanged and says so. The status line reports what was kept ("Kept 125 of 1,292 notes: pitch range"). When a selection spans several owners the bar names them ("367 Unassigned, 105 Bass").

Notes the current listening choice will not play (muted or unsoloed tracks, Selected only, Exclude selected) are drawn faded, so what is heard is visible. **Fit tracks** has a companion **▴/▾** button (or double-click the divider) that shrinks the track lanes to their minimum and restores the earlier height.

Lasso, brush, chords, lines, arpeggios, repeats, rules, structure analysis and suggestions are described
in [Musical tools](musical-tools.md).

## Refining a part (W2.5)

W2.5 connects extraction, correction and close editing, so that fixing a mistake does not cost the
place, the selection or the wider view. Design and rejected alternatives:
[W2.5 design](superpowers/specs/2026-12-21-reconstruction-workflow-refinement-design.md).

### Move notes to another owner

Select the notes in **All tracks**, **Active track** or a focused track. A selection may mix
several owners and unassigned notes.

- **Move to…** (`T`) opens a list of every track, **Unassigned** and **New track**. Press `1`–`9`
  for a track, `U` for Unassigned, `N` for a new track, or use the arrows and Enter. Escape closes it.
  An owner that already has the whole selection is disabled. The destination stays as it was, also
  after **New track**. (**New from selection**, `Shift+N`, does make its track the destination.)
- `X` moves the selection to the current destination, and `U` returns it to Unassigned. The button
  reads **Move** instead of **Extract** when the selection holds notes that already have a track.
- Each move is one undo step. Undo restores the exact mix of owners and the selection. A move that
  would change nothing adds no undo step.

### Take notes out of a selection

| Held when the press starts          | Click a note       | Drag a box                         |
| ----------------------------------- | ------------------ | ---------------------------------- |
| Nothing                             | Selects only it    | Selects only the box               |
| Shift                               | Adds or removes it | Toggles each note in the box       |
| Ctrl or Cmd (with or without Shift) | Adds or removes it | Adds the box to the selection      |
| Alt                                 | Removes it         | Removes the box from the selection |

Hold Shift before pressing, then release after the gesture. The toolbar choice stays in force
for the next plain press. The same drag override works with Lasso, Brush, Connected notes
and Follow line. Notes about to be removed are struck out while you drag, and the box shows the count. Escape
abandons the drag with the selection intact. An Alt box that touches no selected note changes nothing.
Selecting never adds an undo step or interrupts playback. In rapid extraction, which has no
selection, an Alt drag moves nothing and says so.

With the edit tool on, a plain drag moves, resizes or draws, and the held-key gestures above still
select. Alt pressed after an edit drag has started ignores snap instead.

Shift-drag also adds in the separation editor.

### Focus on one track

**⤢** on a track lane, a double-click on the lane, or `F` for the destination track, opens that
track alone in the main roll at full height. Every tool works as usual: selecting, refining, editing,
velocity, undo and **Find similar**. A drawn note goes to the focused track. A muted track can still
be edited.

**← Reconstruction**, `F` or Escape returns. (Escape first clears a selection, then leaves the edit
tool.) `[` `]` and `1`–`9` switch to another track without leaving. `N` creates a new empty track
and focuses it.

Focus is only a way of looking. It changes no ownership, mute, solo, destination or saved setting,
and adds no undo step.

| On                             | What happens                                                                                                                                                                       |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Entering                       | The passage stays put, and the pitch range fits the track. The part of the selection in the track is kept. Coming straight back to the same track returns to where you were in it. |
| Switching track                | Time carries across. Each track remembers its own pitch range.                                                                                                                     |
| Returning                      | Time, pitch, lane scroll and edit tool are as you left them.                                                                                                                       |
| Selection on return            | The earlier selection comes back, without notes that were deleted or given to another owner meanwhile. `Ctrl+Shift+D` recovers the one made in focus.                              |
| Undo removes the focused track | You go back to the track focused before it, or to the reconstruction view if there was none.                                                                                       |

**Hear only this track** (`L`) sets **Listen to** to the active track; press it again to go back.
If you switched it on while focused, returning switches it off. Entering focus changes no listening
setting, and the status line says what you will hear, including when the track is muted or another
is soloed. **Selected only** and **Exclude selected** follow the selection as always, so with them on,
a selection that does not reach into the track is heard differently after entering.

### Ghost notes

In focus, **Ghosts** shows other notes faintly behind the track, in their own colours: other tracks,
unassigned notes, or both. `G` hides and shows them, and `V` steps through the choices. The default
is other tracks.

Ghosts are for looking only. They cannot be clicked, boxed, edited, refined or included in a pattern
search, and clicking one says which track it is on. Showing them does not change what you hear. A
note of the focused track always covers a ghost beneath it, so an exact unison shows only the
focused note.

### Limits

- Focus and the ghost choice last while the file is open, including a visit to the separation
  editor. They are not saved in the session, which reopens in the normal view.
- An exact unison with a ghost cannot be seen, only the focused note.
- Rapid extraction (`R`) is unavailable in focus, because it takes unassigned notes.

## Listening to a passage (W3)

Set a loop once, then keep it playing while you select, listen, extract and edit. The loop decides
_when_ playback happens and nothing else: not what is selected, shown, owned or heard.

### Practical guide

| To                                | Do this                                                                                                                                                                                       |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loop some bars                    | Drag along the strip at the top of either ruler, then **Space**. It snaps to beats, or to bars when beats are too close together. **Alt** is exact.                                           |
| Loop the selected notes           | **Shift+C**. The loop then stands on its own: selecting something else does not move it. Press **Shift+C** again to loop the new selection.                                                   |
| Adjust it                         | Drag a bracket to move one end, or the bar between them to move the whole loop. **Escape** abandons the drag. With **Tab**, the arrow keys move a bracket by a beat, with **Shift** by a bar. |
| Turn it off and on                | **C**. The region is kept while it is off. The **▾** menu shows, restarts or clears it.                                                                                                       |
| Hear the passage from its start   | **Shift+Space**                                                                                                                                                                               |
| Hear only the selection           | **I**, and **I** again for everything                                                                                                                                                         |
| Hear everything but the selection | **O**                                                                                                                                                                                         |
| Hear only the tracks              | Choose **Assigned tracks only** under Listen to. **L** hears the active track alone.                                                                                                          |
| Slow it down or speed it up       | **<** and **>**: 50, 75, 100 and 125%. Pitch, notes, tempo map and export stay as they are.                                                                                                   |
| Refine one track as it plays      | **F**, edit, **F**. The loop, playhead and sound carry on, going in, switching track and coming back.                                                                                         |

A typical pass over a muddy chord: drag over the bar, **Space**, box the chord, **I** to hear it
alone, Alt-drag the doubtful note out, **O** to hear what is left without it, **X** to extract.
Playback never has to stop.

### What the transport does

- The row shows the loop and its range, the speed, what is audible and whether it plays. An active
  loop is amber and dims what lies outside it. A loop that is off is a dashed outline in the ruler.
- **Play** continues from the playhead inside the loop, and starts at the loop's beginning from
  anywhere else. **Stop** waits there.
- A click outside an active loop goes to that place and turns the loop off, keeping its region. The
  status line says so, and **C** turns it on again.
- Turning the loop off plays on past its end. Turning it on, or adjusting it, keeps the position
  unless that is now outside.
- While a loop is on the view stays where you are working. Without one it still turns the page.
- If nothing can be heard, the status line says why, and a running loop keeps running.
- A pattern preview plays its own notes once. The loop waits, and is shown as waiting.

### What happens to changes while it plays

Every change is heard at once, from the same place in the music: selection, listening mode, mute,
solo, ownership, undo, note edits, loop, speed and instrument. A note that should sound both before
and after the change is not interrupted. Two details can be heard:

- A note that becomes audible part-way through, or that was already sounding where the loop begins,
  gets a fresh attack. A synthesized or sampled note cannot be joined in the middle.
- A sounding note that moves to another track keeps its sound until it ends. The next one has the
  new track's sound.

### How a loop from the selection is fitted

**Whole beats** is the default: it keeps the pulse steady and adds the least. The loop menu also has
**Exactly** (earliest onset to latest end), **Whole bars**, and **Whole bars, one more each side**.
**Shift+C** repeats the last choice.

For beats and bars, a chord that rings less than a 16th note past the line, or is struck less than a
64th note early, does not add a whole beat or bar. A note that lies wholly beyond the line does.

### At the edges of the loop

| Note                            | In every pass                                               |
| ------------------------------- | ----------------------------------------------------------- |
| Starts before, sounds into it   | Enters at the beginning, with the length it has left        |
| Rings past the end              | Is released at the end                                      |
| Starts exactly at the end       | Belongs to the next bar and is not played                   |
| Overlaps an edge by under 30 ms | Is left out, because it would be a click rather than a note |

A loop shorter than 50 ms repeats every 50 ms, with silence after its end.

### What is kept

The loop belongs to the piece. It is the same one in the separation editor, it is saved in the
session, and importing another file clears it. It is not an edit, so Undo does not affect it, and
moving it alone does not mark the session as unsaved. Speed and the fit choice last while the file is
open.

### Limits

- The time readout is the time in the music, so it runs slower than a clock at 50%.
- Tracks have only a few synth timbres between them, so two tracks may sound alike.
- Comparing two versions of a passage is not part of this milestone.
- Whether loop seams, fades and slowed passages _sound_ right has not been judged by a listener.

## Transport and rulers (W3.1)

### Ending playback

The **↩** button joined to **Stop** chooses what **Space** does while music plays. It is on at first.

| To                            | With ↩ on (Return to start)            | With ↩ off (Remain at playhead) |
| ----------------------------- | -------------------------------------- | ------------------------------- |
| **Space** while playing       | Ends, back to the starting position    | Pauses                          |
| **Space** when stopped        | Plays from the playhead                | Goes on from the playhead       |
| **Pause**                     | Holds the playhead where it is         | The same                        |
| **Stop**                      | Ends, back to the starting position    | The same                        |
| **Stop** again, already there | Goes to the beginning (without a loop) | The same                        |
| **Shift+Space**               | Plays again from the starting position | The same                        |
| The piece runs out            | Back to the starting position          | Stays at the end                |

The **starting position** is the start of an active loop. Without one it is where you last clicked
the ruler or pressed Play, so clicking while the music plays moves it too. Going on after a pause does not
move it. A pattern preview borrows the transport and gives both positions back.

The choice is a preference of this browser or desktop app. It is not part of the session and is not
an edit.

### Rulers

Both the arrangement and the piano roll have a ruler, and both show the same bars, playhead and loop.
The one on the roll is 24 px high. With a track focused there is a single full ruler, directly
above its notes. Beats are numbered (`5.2`) once there is room.

- **On the bar numbers** a press moves the playhead, always. While stopped you can keep dragging.
- **On the strip above them** a drag edits the loop. A click there moves the playhead as well, and
  a small slip of the hand still counts as a click.
- Within 4 px of a boundary of an active loop a click means the boundary. The start is inside the
  loop and the end is outside it.

### Limits

- Browsers use `Ctrl+Shift+A` themselves (tab search in Chrome and Edge, add-ons in Firefox). The
  workspace asks for the key first, but whether every browser gives it up needs checking by hand.
  **Refine…** and `Ctrl`+click on a key do the same without it.
- A roll less than 140 px high drops its small ruler and keeps the room for notes.

## Harmonic guidance (H1)

Tell the workspace which key or mode the music is in, and it shows which notes lie outside it, selects
them, and names the chords. It never changes a note, never limits what you can draw or move, and never
calls a note wrong. With nothing declared the workspace looks and behaves as before.

### Find and correct a pitch that does not fit

For example, a lead that has C sharp throughout where E Phrygian has C:

1. Press **`Y`** (or **Key…** in the editing strip). Choose **E** and **Phrygian**, then **Declare E
   Phrygian**.
2. Focus the part (`F`). Small pale diamonds mark its notes outside the scale.
3. Click one C sharp and press **`P`**: every C sharp in the part is selected, in all octaves.
4. Press **`I`** to hear only those notes. Loop a passage (`C`) if you like; nothing here stops playback.
5. Alt-drag over notes that are meant to be there to take them out of the selection, or select them and
   press **`D`** to mark them as intentional.
6. Press **`↓`**. The notes move a semitone, and playback carries on with the new pitch.
7. Press **`I`** again to hear them among the other parts.

### Declare a key or mode

- The panel offers the seven modes from major (Ionian) to Locrian, natural, harmonic and melodic minor,
  Phrygian dominant, and **Custom notes**. Click any of the twelve notes to change a scale into a
  collection of your own, with or without a tonic.
- **Melodic minor is the ascending form in both directions**: raised sixth and seventh, not the natural
  ones. Tick a custom collection if a passage uses both.
- **Suggestions** come from two places and are named as such: the file's key signature, which can mean a
  major or its relative minor key, and the key that the notes suggest. Clicking one only fills in the
  form. Nothing is declared until you press **Declare**, and an older session opens with nothing declared.
- The key button shows the declaration at the playhead. Beside it, **◆** counts the notes still to look
  at in the whole project.

### Regions

Set a loop or select some notes, press `Y`, and choose the new region under **Applies to**. A region has
its own scale, or none.

- Regions never overlap. A new or resized one trims, splits or replaces what is under it.
- A note belongs to the region where it **starts**, also if it is held into the next one.
- Move the edges in the harmony lane, or with **Fit to loop** in the panel. **Remove region** lets the
  whole project's declaration apply again.

### What the roll shows

**Scale rows** are lighter, the **tonic row** a little more so, and **notes outside** carry a diamond.
Turn each on or off in the panel. Colours still mean ownership only. Ghost notes carry no diamonds, and
drum notes (channel 10) are never judged.

### Select by pitch class or scale

| Command                                               | Selects                                                             |
| ----------------------------------------------------- | ------------------------------------------------------------------- |
| `Ctrl+Shift+A`                                        | The same pitch, as before: C3 never brings C2                       |
| `P`                                                   | The same pitch class in every octave, in the parts of the selection |
| `Q`                                                   | The notes outside the declared scale                                |
| `Shift+Q`                                             | Of the selected notes, only those outside the scale                 |
| **Refine… → All within declared scale**               | The notes inside the scale                                          |
| **Refine… → All outside declared scale, in the loop** | Those outside that start inside the loop                            |
| **Refine… → One pitch class**                         | Of the selected notes, one pitch class                              |

`Q` and its relatives work in the focused track or the only part shown. In **All tracks** they use the
parts already selected in, or else the destination, or else Unassigned. They never take ghost or hidden
notes, and the status line names the part.

### Review notes outside the scale

**`W`** opens the review in the dock. It lists the notes by part, declaration and pitch class, with their
number and bars.

- Click a group to select it. **‹** and **›** go from note to note. **Hear** selects the group and plays
  only it, also inside a loop. Every ordinary key then works on the selection.
- The scope is what the view shows. It can also be the loop, the selection, the unassigned notes, or the
  whole project. Choosing a group that the view cannot select changes the view and says so.
- **Intentional** marks a group (`D` marks the selection). The notes stay as they are and leave the list.
  **n intentional** shows them again, with **Clear**.
- If a third or more of the notes under a declaration lie outside it, the review says that the declaration
  may not fit. Major pieces often have around a tenth of their notes outside the key.

A mark belongs to the note and the pitch class it had:

| What happens                                         | The mark                                              |
| ---------------------------------------------------- | ----------------------------------------------------- |
| Moved to another part, time, octave, region or saved | Stays                                                 |
| Transposed to another pitch class                    | Rests, and counts again if the pitch class comes back |
| Declaration changes so that the note is inside       | Rests                                                 |
| Split                                                | Both halves have it                                   |
| Joined                                               | The result has it if any part had it                  |
| Deleted                                              | Goes, and returns with undo                           |

### The harmony lane

**`H`** shows a lane under the roll's ruler with tonal regions above and chords below.

- Chords in plain type are **read from the notes**. A **?** means that several roots explain the notes
  about equally well. Chords with a solid outline are **named by you**.
- Click a chord for its notes, missing tones, other notes heard, bass or inversion, and other likely
  readings. **Loop and play** repeats it. Double-clicking a chord or region sets the loop.
- **Keep this name**, another reading, or a name of your own fixes the chord. It stays when the notes
  change, its edges can be dragged, and **Remove** returns to the reading. **+ chord** beside the lane
  names the selected notes' passage or the loop.
- Chords are read from all notes, or from the active track if you choose that in the panel. Mute, solo
  and what you listen to never change them.
- After an edit the lane keeps the old names, faded, until the new reading arrives. Editing and playback
  do not wait for it.

**Support** compares readings with each other. It is not a probability of being right. On annotated
classical scores the root was right for about two thirds of the time; on game music it has not been
measured. See [chord reading](chord-reading.md).

### Limits

- Nothing ranks notes by suspicion or proposes a correction.
- Exported files carry no key signatures, chord names or marks. They are kept in the session.
- The notes can suggest a major or minor key only. Modes have to be declared.
- The lane is hidden when the roll is less than 180 px high, and the status line says so.
- `P` ignores drum notes. A project holds at most 64 regions.

## The original recording (W4)

**Attach recording** on the transport row, or dropping an audio file on the window, puts the original
recording under the same transport as the notes. `A` switches between recording and MIDI while playing,
`Shift+A` plays both, and `B` shows or hides the waveform above the notes. Loop, speed, selection
auditioning and editing work as before and never interrupt it. Alignment, files, measurements and limits:
[Reference audio](reference-audio.md).

## Undo, redo and the selection

Undo restores the document and the selection and anchor from just before the operation; redo restores the selection from just after it. Selecting notes never adds a history entry. Every entry carries a label shown in the Undo and Redo tooltips and in the status line after undoing ("Undid: Extract 43 notes to Bass"). **Reselect previous** (`Ctrl+Shift+D`) brings back the selection that was replaced or cleared, which turns "I extracted to the wrong track" into select-previous, change destination, `X`. Notes that leave the view (for example by switching to Active track) are deselected with a notice rather than staying invisibly selected. The rules are in [interaction architecture](interaction-architecture.md).

## Implementation and W2 dependencies

- `ExtractionWorkspace.tsx` coordinates the documented view, selection, transport and proposal state. `ReconstructionEditorControls.tsx` is the contextual editing strip, `ArrangementPane.tsx` is the track/ruler/overview surface, `ExtractionRoll.tsx` owns pointer gestures, and `PatternPanel.tsx` presents advisory evidence. Both application hosts share these components.
- `timeline.ts` continues to define the canonical window and tick/pixel transforms. Measured arrangement client width governs every canvas, including scrollbar space. The grid explicitly constrains its column so opening the side dock shrinks all time canvases together. The playhead spans the arrangement and roll. Interactive controls sit above its overlay. A static overview image is redrawn on note/layer/size changes, with its viewport indicator moved independently during navigation.
- The pointer gesture stores a musical tick/pitch origin. Horizontal edge scrolling uses a short dwell and bounded pan increments. At commit, an expanded virtual viewport retains the original pixel scale for the shared hit test, including notes scrolled off the leading edge. The ordinary selection or rapid extraction command receives a single ID set. Pitch navigation is available by wheel, keyboard note stepping and buttons. Vertical drag autoscroll is a future refinement.
- App state holds a small ephemeral viewport cache keyed to the import/session visit. It resets on another import or session open. Existing session schema and undoable document state retain authority over actual musical edits. `partitionNotes`, `noteOwnership`, track operations, guarded E2 proposal acceptance and export continue to use existing stable IDs and commands.
- _Delivered in W2 (see [Editing notes](#editing-notes-w2)); the planning note is kept for the record._ W2 should integrate `noteEdits.ts`, `noteTransforms.ts`, `noteRepairGeometry.ts` and `noteRepairGesture.ts` through existing editor document commands, with extraction consuming the materialized project. Reuse tick/pitch geometry and distinguish selection from move, resize and draw intents. Surviving notes keep their ID and ownership. New notes start unassigned and deleted notes leave ownership through existing reconciliation. One gesture should yield one undo history entry spanning content and ownership when relevant. Invalidate E2 proposals when their observed notes change.
- W2 should give the rail/contextual editing strip explicit edit modes, a snap/pitch grid policy and a compact selected-note inspector. W3 can use the current shared playback hook and timeline for passage ranges, loops and repeated audition; selection auditioning (`auditionMode.ts`, `PlaybackEngine.setAudible`) is already delivered and note edits in W2 should keep notes' stable IDs so a running audition survives them. W4 can insert a waveform pane in the vertical stack using the existing time/tempo mapping and explicit audio alignment. W5 can add gesture and keyboard improvements based on observed workflow friction. The existing document store serves all these milestones.

## Validation and screenshots

The W1 browser tests use the built app and the real local Rust server. Existing tests independently compare parts-export MIDI content, including ownership, controller events, persistence, rapid extraction, undo/redo, and E2 reviewed acceptance. Audio scheduling assertions inspect Web Audio events. Human listening and native-window acceptance remain open.

New browser cases check changing destinations/visibility, viewport retention across dock resize, editor visits and window sizes, fit and resize of the arrangement, time-axis alignment and within-pane control bounds, cross-page marquee extraction with independent MIDI inspection, 20,000-note interactivity, and hidden-selection/rapid-mode invalidation. E2 match evidence remains visible alongside the roll. Existing assertions are retained.

The local audit initially captured a clipped edit strip when the pattern dock narrowed the workspace. The explicit grid column constraint corrected this. The new regression checks both canvas and contextual button bounds against the dock edge. At 2× desktop scale, octave labels are painted after key backgrounds so tight pitch rows remain readable. An additional 960×540 CSS-pixel check at device scale 2 exercises the compact navigation rail, which scrolls when vertical room becomes limited.

Screenshots are intentionally excluded from Git under the repository's generated-artifact rules. Local captures are under `target/` (`w1-before-1280.png`, `w1-before-1440.png`, `w1-before-1920.png`, `w1-after-*`, `w1-populated-*`, `w1-real-*`). The populated screenshots show 643 of 1,292 notes extracted across bass, melody and a mid-register grouping in the generated fixture. At the three target desktop sizes the fitted three-track arrangement leaves roughly 349, 529 and 709 CSS pixels of roll height. The 960×540 example leaves roughly 180 pixels. Resize the pattern dock or the arrangement to suit the passage. The dock uses horizontal room while review is active.

Reproduce the scripted browser evidence with:

```sh
npm run build
npx playwright test --config playwright.browser.config.ts e2e-browser/part-extraction.e2e.ts e2e-browser/pattern-search.e2e.ts
```

The layout regression writes screenshots at 1280×720, 1440×900 and 1920×1080, and the E2 case writes a screenshot with the reviewed match and correspondence table. The browser fixture refuses network requests outside localhost and fails on uncaught page errors.

### Automated gates

- `npm run verify` passed (1,081 Vitest tests, 268 Rust tests, lint, formatting, production build and Rust Clippy). The final visual refinements were followed by another build, frontend lint/format and unit run.
- The complete mocked-IPC Playwright suite passed 251/251. The final extraction/shortcut rerun passed 13/13.
- The real-browser suite passed 26/26 (22 existing cases plus four W1 cases) with production assets and the real Rust host. An intermediate run during a concurrent rebuild encountered a root-page 404 and timed out waiting for the import file chooser. A subsequent fixed-bundle run passed every case. The Windows test servers required explicit shutdown after the tests finished, and the final browser reporter returned exit code 0.
- Native Rust format, check and Clippy passed. Native WebView interaction and musician listening were outside the automated acceptance evidence.
- Vite retains its existing large chunk and mixed static/dynamic Tauri import warnings. GitHub Actions and deployment queries before publishing reported zero workflows, zero recorded deployments, and Pages disabled.

### Performance observations

Windows headless Chromium, no GPU, 1440×900, actual synthetic MIDI import. The 20,000-note case performed eight Page Down commands and a rapid extraction gesture, awaited two animation frames after each operation, and undid the extraction. Observed page-step timings across four runs were 32–68 ms and rapid gesture timing including pointer automation and two frames was 133–174 ms. The existing 10,012-note E2 search reached its first rendered result in 313–359 ms across these W1 runs. These are end-to-end development timings including Playwright input overhead and frame waits. The historical E1 benchmark used a single frame wait. Real-time audio deadlines require separate measurements.

**Playback start (December 2026).** Same environment, 20,000-note synthetic reconstruction, timed inside the page from the Play click to the transport showing Pause plus one animation frame. Before: 323–421 ms to start and 28–76 ms to pause. A CPU profile attributed about 360 ms of the start to `scheduleChiptuneNote`: the engine built an oscillator and gain node for every remaining note before any sound, and removed each finished node with a linear filter. The engine now keeps only a three-second lookahead window scheduled, tops it up every 250 ms, and holds active nodes in a set. After: 10–64 ms to start (the first start of a session includes creating the audio context), 1–5 ms to pause. Piano starts take 12–97 ms once the samples are loaded; pressing Play immediately after choosing Piano took 222–273 ms while the remaining samples loaded. `e2e-browser/part-extraction.e2e.ts` keeps the measurement and fails if the median start exceeds 200 ms. These are development-machine timings, not an audio-deadline guarantee; the time until sound is actually heard also depends on the output device's latency.

**W2.5 operations (December 2026).** Same environment and 20,000-note material, run with no other suite
active, from the input to the first painted frame after its result shows. Range of four runs.
Playwright's pointer steps and polling are included.

| Operation                                    | Time       |
| -------------------------------------------- | ---------- |
| Focus a track                                | 48–53 ms   |
| Switch track, with or without ghosts         | 33–45 ms   |
| Show both ghost sources                      | 62–64 ms   |
| Return to reconstruction                     | 74–98 ms   |
| Alt-drag half of a 20,000-note selection out | 282–355 ms |
| Move the remaining half to another track     | 78–100 ms  |
| Undo / redo that move                        | 63–99 ms   |

W2 timings stayed close: page steps 30–51 ms (31–48 before), a rapid gesture 131–158 ms (182),
playback start 51–77 ms the first time (21) and 10–15 ms after it (11), and pause 1–5 ms apart from
one 16 ms reading (1–2). The first start creates the audio context and varies most between runs. `e2e-browser/workflow-performance.e2e.ts` keeps the measurement with
a loose limit; it is a guard against collapse, not a target. The cost of each preview frame during a
drag is not measured separately.

**W3 listening (December 2026).** Same environment and 20,000-note material, no other suite active,
three runs of `e2e-browser/passage-performance.e2e.ts`. From the key press or pointer release until
playback first changes the audio schedule, while a one-bar loop plays. Medians over 5 or 6
repetitions, with the worst single reading.

| Operation                                     | Median    | Worst  |
| --------------------------------------------- | --------- | ------ |
| Start playback                                | 3–4 ms    | 112 ms |
| Loop on or off                                | 8–9 ms    | 14 ms  |
| Selected only / Exclude selected / Normal     | 7–8 ms    | 12 ms  |
| Clear or restore a selection of all the notes | 99–103 ms | 235 ms |
| Speed                                         | 1–2 ms    | 3 ms   |
| Move a loop boundary                          | 8–9 ms    | 16 ms  |

Focusing a track, switching and returning took 63–85, 38–61 and 83–179 ms to the painted view with
the loop playing. The worst start is the first, which creates the audio context.

Over 64 passes of a 41-note beat, every onset was scheduled exactly one period after the one before.
That is the time given to Web Audio, not a recording of the output. Live audio nodes stayed between
233 and 265 and the JavaScript heap between 22.5 and 23.2 MB. With a controlled clock, a loop of 1,000
passes shows less than a nanosecond of error, and ten minutes of looping holds a bounded number of
nodes. 150 random editing sessions match an independent model of the score
(`src/features/playback/playbackRandom.test.ts`).

**H1 harmonic guidance (December 2026).** Same environment and 20,000-note material, no other suite
active, four runs of `e2e-browser/harmony-performance.e2e.ts` with a declared key, the harmony lane
open and playback running. From the input to the painted frame.

| Operation                                         | Time             |
| ------------------------------------------------- | ---------------- |
| Declare a key                                     | 76–86 ms         |
| Select every note outside the scale in a part     | 34–52 ms         |
| Select the same pitch class                       | 33–54 ms         |
| Mark thousands of notes as intentional            | 49–69 ms         |
| Open the review                                   | 46–96 ms         |
| Transpose all notes outside the scale in a part   | 346–361 ms       |
| Undo that                                         | 635–678 ms       |
| Page scroll without guidance / with guidance      | 34–49 / 49–50 ms |
| Chords for the whole piece, first time            | 145–169 ms       |
| Chords again after an edit, with its 250 ms pause | 315–343 ms       |

Playback kept its onsets without a gap throughout. The W3.1 build and this one were compared in
alternating runs of the W2.5 and W3 benchmarks and of a transposition of 10,000 notes while playing.
Their ranges overlap: for example 324–339 against 297–305 ms to subtract half of the notes, and 391–732
against 405–720 ms for the transposition. Editing thousands of notes at once during playback was
therefore already this slow. Some runs took twice as long on either build, because Windows moved the
test processes to its efficiency cores; they are left out of these ranges.

### Remaining usability work

- A fresh app import leads to the separation editor, preserving the established repair and comparison entry points. W2 brings those manual note-content operations into reconstruction and can then make it the default editing view based on musician acceptance.
- Dense music requires pitch zoom or more roll height at low logical desktop resolutions, particularly with the pattern dock open. Large track counts scroll, and long match correspondence tables scroll within the inspector. User testing should establish preferred defaults and whether a collapsible track list would further reduce friction.
- Rapid extraction moves stable note IDs. Overlapping identical unisons and ambiguous pattern matches still require musician judgment. The matcher and current audio limitations are documented in the E2 and E1 guides.
- Native file dialog/focus, real desktop scaling across monitors, listening quality and long-session editing efficiency need the [W1 manual protocol](MANUAL_TEST_CASES.md). W6 measures actual workflow benefit on permitted transcription material.
