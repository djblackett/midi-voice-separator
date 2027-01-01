# Manual test cases

A checklist of every currently implemented use case, for manual verification passes in browser
mode (`npm run browser`, then open `http://localhost:1430/`) or the native app
(`npm run tauri dev`). In browser mode, "pick a file" means the browser's file picker and
exports/saved sessions arrive as downloads; native-only items (OS file dialogs, window close
guard) are marked where they differ. Grouped by feature area in the order you'd naturally hit
them with a real MIDI file loaded. Each line is a "do this, expect that."

## Import

- Click **Import MIDI**, pick a `.mid`/`.midi` file → file details (format,
  suggested voice count, tempo changes, time signatures, recoverable warnings)
  and the piano roll populate.
- Click **Import MIDI** and cancel the dialog → nothing changes, no error.
- Import a file with a malformed/unsupported event → a "Recoverable import
  warnings" section lists each warning's code, track/tick location, and
  message; the file still loads.
- Import a second file after one is already loaded → selection, voice
  overrides, undo history, pitch markers, and pan/zoom all reset for the new
  project.

## Piano roll viewing

- Confirm the confidence summary banner reads "N% mean assignment confidence
  — M notes flagged for review" (or "no notes flagged for review" when M=0).
- Low-confidence notes render with a dashed outline; others render solid.
- Each voice renders in a consistent, distinct color.

## Selection

- Click a single note → "Selected note" panel shows pitch, voice, channel,
  ticks.
- Shift-click a second note → both selected, panel switches to the
  multi-select summary (count, voice count, pitch range).
- Shift-click an already-selected note → it's removed from the selection.
- Drag a marquee over several notes → all notes inside the rectangle are
  selected (try a drag starting near the very top of the roll, just below the
  minimap — should work normally, not be swallowed by the minimap).
- Shift-drag a marquee → adds to the existing selection instead of replacing
  it.
- Click empty space (no marquee movement) → selection clears.
- Press `Esc` → selection clears.
- Drag across the time ruler above the piano roll → every note sounding in
  that tick range becomes selected, including notes that straddle the range
  boundaries.
- Click the time ruler → playback seeks to that tick without changing the
  selection.

## Bulk reassignment (number keys)

- Select one or more notes, press `1`-`9` → notes reassign to the
  corresponding voice (by position in the voice list); piano roll and voice
  note counts update immediately.
- Press a number with nothing selected → no-op.
- Press a number beyond the current voice count (e.g. `9` with 3 voices) →
  no-op.
- Reassigning while focused in a text input (e.g. a voice rename field) →
  ignored, doesn't fire the shortcut.

## Voice management

- Click **+ New voice** → a new voice appears in the legend; if notes were
  selected, they're reassigned into it.
- Edit a voice's name field → label updates live everywhere it's shown
  (legend, pitch-range rule list, paint-mode hint).
- Click **Solo** on a voice → only that voice's notes render at full
  opacity (others dim) and only that voice is audible during playback.
  Click again → solo clears.
- Click ▲/▼ next to a voice → it reorders in the legend (buttons disabled at
  the top/bottom of the list).
- Use a voice's "Merge into..." dropdown to pick another voice → all of the
  source voice's notes move to the target voice, and the source voice
  disappears from the legend. If it was active/soloed, that state clears.
- Click a voice's colored swatch → selects every note currently in that
  voice.

## Review mode (flagged notes)

- With flagged notes present, click **Review flagged notes (N)** → jumps to
  the first flagged note and selects it.
- Press `Tab` → advances to the next flagged note (selecting it, panning the
  view to reveal it if off-screen).
- Press `Shift+Tab` → goes to the previous flagged note.
- Stepping past the last/first flagged note wraps or stops sensibly (check
  it doesn't throw or get stuck).

## Fullscreen workspace

- Click **Fullscreen workspace** in the piano-roll toolbar -> the editor fills
  the viewport, and the piano roll gets the remaining height below the toolbar.
- In fullscreen, turn on **Paint mode** -> Pencil/Brush/Lasso/Wand controls,
  brush/reach options, active voice chip, playback controls, and view toggles
  remain visible above the roll.
- Click **Exit fullscreen** -> the editor returns to the normal page layout.

## Voice-lane editing parity (Feature 6 acceptance)

- Switch from **Piano roll** to **Voice lanes** → the canvas exposes the accessible name "Voice
  lane note visualization," one row appears per voice, and switching back restores "Piano roll
  note visualization" without changing selection or horizontal position.
- Try one sparse file and one dense file → sparse rows use the available height; dense rows keep a
  readable minimum height and expose **Voice lane vertical scroll**. Wheel/trackpad scrolling and
  the range control's arrows, `Home`, and `End` can reach the final lane without producing a blank
  canvas. Selecting an offscreen voice or note reveals its row without changing horizontal zoom.
- In lanes, click, Shift-click, marquee, and Shift-marquee notes → selection membership matches the
  same gestures in the piano view. Double-click chord selection and right-click phrase/line/Assign
  actions target the expected notes.
- Use `1`-`9`, a context Assign action, and Undo/Redo in lanes → each correction takes exactly one
  undo step. `P`/`B`/`L`/`W` and the toolbar enter the requested paint tool without leaving lanes;
  switching Piano ↔ Voice lanes while painting keeps the tool active.
- Drag a Brush stroke across notes in adjacent source lanes → touched notes preview with the target
  voice color but stay in their source rows during the stroke, then move atomically on release.
  Crossing a lane boundary should neither skip a note nor repaint an untouched neighboring row.
- Draw a Lasso near the clipped top or bottom edge of a partially visible row → only enclosed or
  intersected visible notes preview and commit; backing the loop away removes them from preview,
  and the gesture does not latch after release or cancellation.
- Turn on Range markers in Piano → **Voice lanes** is disabled with "Exit Range markers before
  switching to Voice lanes." Exit Range and switch to lanes → **Range markers** is disabled with
  "Switch to Piano roll before enabling Range markers." Neither control silently changes mode or
  view.
- Compare both views with a selected note, Solo, confidence heat, changed-note filtering, an
  overlap conflict, playback, and an in-progress paint stroke → selection, dimming, heat color,
  changed edge, conflict cue, playhead, ruler/minimap alignment, and source-row preview remain
  legible and consistent.
- Enter fullscreen while lanes are visible → the lane canvas fills the remaining workspace and the
  view, playback, paint, heatmap, and lane-scroll controls remain reachable. Exit fullscreen and
  confirm the viewport is still valid.
- In split A/B lanes, edit side B and Undo once → only B changes and only B history moves; side A is
  unchanged. Verify independent lane scrolling first, then enable linking and reveal a matched
  voice. Revealing an unmatched voice leaves the other pane independent and shows the fallback.
- With Audition on, click and paint notes in lanes and listen for the expected voice timbre. During
  transport playback, confirm gesture audition is suppressed and the playhead remains horizontally
  aligned after zooming and panning.

## Note repair (Phase E2 acceptance)

Run this on both a sparse file and a dense one, and at least once on a file with an unusual
PPQ (e.g. 96 or 192), so the snap grid is exercised away from the 480 default.

- Click **Repair mode: off** → it reads "Repair mode: on" and a repair toolbar appears with
  Edit/Draw sub-tools, a **Snap** checkbox, a **Repair snap grid** menu, and the action
  buttons. In **Voice lanes**, the button is disabled with "Repair mode is available in the
  Piano roll only," and while Repair is on, **Voice lanes** is disabled with "Exit Repair mode
  before switching to Voice lanes." Neither control silently changes tool or view.
- Select a note and use `↑`/`↓`, `←`/`→`, `Shift`+`←`/`→`, and `Delete` → pitch, start, and
  end change by one semitone / one grid step, and the selected-note inspector agrees with the
  canvas. Each key press is exactly one undo step; holding a key does not fill history.
- Change the grid (quarter → thirty-second) and turn **Snap** off → the "N tick step" readout
  matches the file's PPQ, and with snap off a nudge moves one tick.
- Drag a selected note's body → it previews at the prospective pitch/time and commits once on
  release. Drag its right edge (including on a very short note) → only the end moves, never
  past its start. `Alt` during either drag bypasses snapping for that gesture without changing
  the toolbar setting. Press `Esc` mid-drag, and separately drag off the window and release →
  the preview disappears and nothing is committed or added to history.
- Select several notes and drag one → the group keeps its internal intervals and relative
  onsets; nothing is moved before tick 0 or past pitch 0/127.
- Pick an active voice, choose **Draw**, and drag empty piano space → a new note appears in
  that voice's color, snapped to the grid, and it auditions once **after** release, never during
  the drag. Click without dragging → exactly one grid unit. With no active voice, **Draw** is
  disabled and explains why.
- Draw over an existing note's row and body → the existing note is moved/resized (or nothing
  happens for an unselected note); Draw never stacks a new note on top of one already there.
- Type an exact number into the inspector's **Velocity** field and press Enter, with one note
  and then with several selected → every selected note takes that velocity; a mixed selection
  shows "mixed" until you commit one. Values outside 1-127 clamp; no note disappears.
- Undo/redo the whole sequence → moves, resizes, deletes, draws, and velocity changes each
  revert as one step, and redo reapplies them.
- Enter fullscreen while repairing, and open a split A/B comparison → repair works in the
  active pane only; the inactive pane and the Diff view refuse pointer edits and shortcuts.
  Edit B, then Undo → only B changes.
- Play the file after repairs → what you hear matches what you see (moved, resized, drawn, and
  deleted notes), and Solo/scoped playback still behave.
- Click **Re-run separation** after repairs → corrections are baked into the new base result
  rather than applied twice; deleted notes do not come back. Edit a note while a re-run is in
  flight → the stale result is dropped and your edit survives.
- Export after repairs, then reimport the exported file through **Compare with external MIDI**
  → the export verification reports **Verified** for the supported model, and the reimported
  file matches note-for-note. Confirm this specifically for a file containing a drawn note.

## Paint mode

- Click **Paint mode: off** to turn it on → button shows "Paint mode: on";
  a Pencil/Brush/Lasso/Wand tool switcher, a size/reach slider for the
  active tool, and an active-voice chip appear; the hint says to pick a
  voice if none is active.
- Click a voice swatch while in paint mode → hint names the target voice
  and the voice chip shows its color and label.
- The native cursor disappears over the roll and is replaced by a drawn
  cursor: a voice-colored ring (Brush), a crosshair (Pencil), or a small
  loop-with-tail (Lasso). With no active voice the ring is gray and dashed.
- **Brush** (default): click or drag → every note the round brush passes
  over repaints into the active voice, with live color preview. A fast
  swipe across a run of notes catches all of them (no gaps between pointer
  samples).
- Hold `Alt` while brushing → notes under the brush are removed from the
  in-progress stroke instead of added.
- Brush size: the toolbar slider, `[` / `]` keys, and `Alt`+scroll over the
  roll all resize it; a "N px" bubble flashes near the cursor while
  resizing, and the toolbar readout stays in sync.
- **Pencil**: exactly the note under the cursor repaints — nothing nearby.
- **Wand**: click a note → its whole connected melodic phrase (time-adjacent
  notes within the Reach pitch jump) repaints in one click; the Reach
  slider (1-12 semitones) controls how far the fill spreads. Dragging
  floods each newly touched note's phrase additively.
- **Lasso**: drag a freehand loop → the path draws with animated dashes
  and a translucent voice-tinted fill; enclosed notes preview live and are
  committed on release. Backing the loop off a note un-previews it.
- Each stroke (any tool) is one undo step.
- `P` / `B` / `L` / `W` jump straight to that tool (entering paint mode
  if needed); pressing the active tool's key again exits to select mode;
  `Escape` cancels an in-progress stroke and leaves paint mode.
- Toggle paint mode off → returns to normal select/marquee behavior and
  the native cursor.
- Pressing `1`-`9` while in paint mode sets the active voice instead of
  reassigning a selection.

## Audition

- With **Audition: on** (the default), clicking a note plays a short quiet
  blip at its pitch, using the same waveform its voice uses in playback
  (or the piano sample when the Piano sound is selected and loaded).
- Painting (pencil/brush/wand) blips notes as they join the stroke —
  a fast brush sweep sounds like a run, not a machine gun (throttled).
- Double-clicking a chord plays the chord's notes together (capped).
- Audition is silent while transport playback is running.
- Toggle **Audition: off** → gestures are silent again.

## Shortcut cheatsheet and command palette

- Press `?` on a fresh launch, before importing anything → the **Keyboard
  shortcuts** overlay opens. Every group is listed; the commands that need a
  project (Save session, the paint tools, `1`-`9`) are dimmed, and hovering one
  shows why ("Load a project first").
- Press `Esc` (or `?` again, or **Close**, or click the backdrop) → it closes.
  The **Shortcuts** header button opens the same overlay.
- While the cheatsheet is open, press `B` and `Ctrl+Z` → nothing happens to the
  document underneath; the overlay owns the keyboard.
- Import a file, enter Repair mode and select a note → reopen the cheatsheet:
  the Note repair rows are no longer dimmed.
- Press `Ctrl+K` → the command palette opens with the filter box focused.
  Type `heat`, press `Enter` → the confidence heatmap toggles and the palette
  closes. The heat button's label agrees.
- Reopen it and use `Up`/`Down` → the highlight wraps around the runnable
  entries and never lands on a dimmed one. `Enter` on the highlighted row runs it.
- Type a chord instead of a name (`ctrl+s`, `alt+b`) → the matching command is
  listed. Type nonsense (`xyzzy`) → "No matching command".
- With no project loaded, search `save` → **Save session** appears below the
  runnable commands, captioned "Load a project first", and clicking it does
  nothing.
- Open a comparison, then the palette → **Edit side A/B** become runnable, and
  running one moves the active side exactly as `Alt+A`/`Alt+B` does.
- On macOS, both surfaces should read "Cmd" and "Option", not "Ctrl"/"Alt".

## Loop region and per-voice mix

- Import a file with at least two voices. In **Voices**, each row now has **Solo**, **Mute**, and
  a level fader reading 100%.
- Press Play, then **Mute** one voice mid-playback -> it drops out immediately, without
  restarting the transport. Unmute -> it returns.
- Drag a voice's fader to ~30% while playing -> that voice gets quieter; the others do not.
  Drag to 0% -> silent, and the transport keeps playing rather than reporting an empty scope.
- **Solo** a voice that is currently muted -> you hear it. (Solo outranks mute.) Un-solo -> it
  goes back to being muted.
- Mute every voice and press Play -> "Every voice in scope is muted." rather than silent
  confusion.
- **Reset mix** -> solo cleared, all mutes cleared, every fader back to 100%; the button then
  disables itself.
- Shift-drag across the time ruler -> an amber band appears and **Loop: on** engages. A bare
  drag on the ruler still selects notes in that range and does _not_ set a loop.
- Press Play -> the passage repeats. Expect a small audible seam at the wrap; that is the known
  poll-granularity limitation, not a bug to file.
- While looping, seek outside the band -> playback snaps back to the loop start.
- Notes that would ring past the loop end are cut there rather than sounding over the next pass.
- Toggle **Loop: off** -> the band disappears but the region readout stays, so it can be
  re-armed. Click the readout's x -> region gone and the Loop button disables.
- Select some notes, click **Loop selection** -> the region spans exactly those notes' ticks.
- Set a mix and a loop, save the session, reopen it -> mutes, levels, and the loop region all
  come back. Solo does not (by design).
- Open an A/B comparison, **Split view**, mute a voice on the edited side, then **Monitor** the
  other side -> the mute follows the matched voice.
- Mute a voice that exists only on the edited side (e.g. one a re-run split out) and monitor the
  other side -> the transport names it: "Mute/level for <voice> does not carry to B...". It
  should not silently do nothing. Un-mute, or go back to **Follow editing**, and the message
  clears.
- If the correspondence contains a merge (several edited-side voices became one on the other
  side), muting just one of them should _not_ silence the merged voice -- it should report
  instead. Muting all of them should silence it.

## Confidence heatmap

- Click **Confidence heat: off** (or press `H`) → notes recolor by
  assignment confidence — red (uncertain) through amber to green
  (certain/locked) — and an "uncertain → certain" gradient legend appears
  in the toolbar.
- Low-confidence dashed outlines and selection strokes still render on
  top of the heat colors.
- Painting while heat view is on previews the stroke in the target
  voice's color (live stroke feedback wins over heat).
- Toggle off (button or `H`) → voice colors return.

## Smart selection

- Double-click a note (select mode) → its whole vertical chord (notes
  sharing its start/end within a 32nd-note tolerance) becomes the
  selection.
- Right-click a note → a context menu appears with **Select chord**,
  **Select phrase**, **Keep top line only** / **Keep bottom line only**
  (only when 2+ notes are selected), and an **Assign … to** row of
  colored voice swatches.
- Right-click a _selected_ note and assign → the whole selection moves;
  right-click an unselected note and assign → just that note moves. Both
  are single undo steps.
- **Keep top line only** on a selection spanning chords → only the
  highest sounding note at each moment survives (the melodic skyline);
  bottom line mirrors it for the bass.
- The context menu closes on Escape, on clicking elsewhere, and after
  any action; right-clicking empty canvas with nothing selected shows no
  menu (and never the browser's own menu).

## Pitch-range mode

- Click **Range markers: off** to turn it on → hint appears: "Drag marker
  handles in the left piano-roll gutter, then apply the pitch ranges."
- Drag a marker handle in the left gutter up/down → its pitch value (shown
  in the "Pitch ranges" panel's number input) updates live, and the
  corresponding rule descriptions ("Pitch > N", "N < pitch <= M", "Pitch <=
  N") update too.
- Edit a marker's pitch directly via its number input → marker moves to
  match.
- Click **Apply ranges** → every note matching a rule's pitch band gets
  reassigned to that rule's voice; matching notes become the new selection.
- Hand-correct a note (number-key reassign, paint, or merge) that a range
  rule would also match, then click **Apply ranges** again → that note's
  hand correction is preserved, not overwritten. Other untouched matching
  notes still get (re-)assigned normally.
- With only one voice (so fewer than 3 range rules exist), confirm the rule
  list still reflects however many rules apply, or "Create at least one
  voice before applying ranges" shows if there are none.

## Smart fixes

- When the file has a cluster of nearby low-confidence notes, the **Smart
  fixes** panel suggests reviewing that cluster; click **Select notes** → the
  cluster becomes the current selection for inspection or reassignment.
- When a one-note non-percussion voice can merge into a nearby voice without
  creating an overlap, click **Merge voice** → the source voice disappears and
  the moved note is locked into the target voice.
- When adjacent phrase notes are split across voices, click **Assign note** →
  the suggested note moves into the target voice, becomes locked for re-runs,
  and the suggestion disappears if the phrase is no longer split.
- Suggestions never merge into/out of Percussion, and they do not propose
  edits for already-locked notes.

## Overlap conflicts

- If two non-percussion notes overlap in the same voice, the export readiness
  panel reports a same-voice overlap warning.
- Click **Next overlap (N)** → both conflicting notes become selected and the
  piano roll pans to the conflict. Repeated clicks step through conflicts.
- Percussion overlaps are ignored; simultaneous drum hits are expected.

## Re-run separation

- Make a few manual corrections, then click **Re-run separation** → the
  heuristic re-runs; manually corrected notes keep their assigned voice
  (treated as locked), unlocked notes get rescored.
- Set a value in the "Max voices" input, then re-run → the result never
  exceeds that many voices (existing voices get reused, forced at zero
  confidence, instead of creating new ones past the cap).
- Leave "Max voices" blank, re-run → no cap is applied.
- Re-run while a file is mid-import/export → button is disabled.

## Undo/redo

- After any correction (reassign, paint, merge, create voice, reorder,
  rename, apply pitch ranges, re-run separation), click **Undo** → the
  action reverts, including voice list/labels and (for pitch-range
  re-applies) which notes are still range-controlled.
- Click **Redo** → the undone action reapplies.
- Undo/redo via `Ctrl+Z` / `Ctrl+Shift+Z` → same behavior as the buttons.
- Undo with nothing in history / redo with nothing to redo → buttons are
  disabled, shortcuts no-op.
- Make a new correction after undoing → the redo stack clears (can't redo
  the old future after a new branch).

## Piano-roll pan/zoom

- `Ctrl`/`Cmd` + mouse wheel over the roll → zooms in/out anchored at the
  cursor position; the "Reset zoom (Nx)" button appears once zoomed in.
- Plain mouse wheel (vertical or horizontal/trackpad) → pans the visible
  window left/right.
- Click **Reset zoom** → returns to the default fully-zoomed-out view.
- The minimap (thin strip above the canvas) shows the current visible
  window as a highlighted region against the full timeline.
- Click anywhere on the minimap → pans the view to center on that point
  (and also seeks playback — see below).
- Tab-stepping to an off-screen flagged note → view auto-pans (without
  changing zoom) to bring it into view.

## Playback

- Click **Play** → audio starts from the current playhead position; button
  becomes "Pause"; the time readout (`mm:ss / mm:ss`) starts advancing.
- Click **Pause** → audio stops, playhead position is retained; button
  reverts to "Play". Clicking Play again resumes from where it paused.
- Click **Stop** → audio stops and the playhead resets to the start
  (`0:00`).
- While playing, the canvas playhead (vertical line) advances and the view
  page-follows it once it nears the edge of the visible window.
- Click the minimap while playback is stopped/paused → seeks the playhead
  to that position (and pans the view) without starting playback.
- Click the minimap while playing → seeks playback to that position
  immediately (audio jumps there).
- Solo a voice, then play → only that voice is audible.
- Each voice has a distinct, consistent waveform timbre matching its visual
  color/index.
- Play/Pause/Stop are disabled during import/export/re-run.

## Export

- Click **Export MIDI**, choose a destination → success message shows note
  count, track count, and the written path; the file is a valid format-1 SMF
  with a conductor track plus one note track per voice, reflecting every
  manual correction made so far.
- Cancel the export dialog → nothing happens, no error.
- Export fails (e.g. invalid path) → an inline error with code and message
  appears.

- Reimport the exported file through the native **Import MIDI** dialog → every note and voice track returns, labels remain meaningful, and the app shows no unexpected warnings.

## Session persistence (`.cvsproj`)

Automated coverage lives in `e2e/session-persistence.e2e.ts` against a faked IPC boundary;
these cases exercise the real native dialogs, filesystem, and window lifecycle.

- With nothing loaded → header reads "Unsaved session" with no `•`; **Save session** and
  **Save as...** are disabled.
- Import a MIDI → header reads "Unsaved session •".
- Click **Save session**, choose a destination → the native save dialog defaults to
  `<midi name>.cvsproj` and filters to `.cvsproj`; afterwards the header reads the file name
  with no `•` and a `Saved <name> at HH:MM` status appears.
- Press `Ctrl+S` after another edit → saves to the same path with no dialog.
- Make an edit, then **Undo** back to the saved state → the `•` disappears again.
- Click **Save as...** on an already-saved session → a new file is written and the header
  follows the new name; the original file is left as it was.
- Quit and relaunch, then click **Open session** and pick the file → every voice reassignment,
  paint stroke, note repair (pitch/timing/velocity/created/deleted), voice label, voice order,
  lock, and named snapshot returns exactly as saved; **Undo** is disabled (history is not
  persisted by design).
- Save while an A/B comparison is open, relaunch, and reopen → both branches, the active side,
  and the split view return; each side's undo stack is empty.
- Confirm the persisted setup returns: separation strategy, search mode, max voice count,
  pitch markers, diff target, and instrument.
- Rename or move the source `.mid` on disk, then reopen the session → it still opens fully
  (the project is embedded, not referenced).
- Open a `.mid` through the **Open session** dialog (type the name manually) → an inline
  `NOT_A_SESSION_FILE` error appears and the current work is untouched.
- Hand-edit a saved `.cvsproj` to set `"formatVersion": 99` and open it → refused with
  `UNSUPPORTED_FORMAT_VERSION` and a message naming the version mismatch.
- Hand-edit a saved `.cvsproj` to corrupt the JSON → refused with `MALFORMED_SESSION`; the
  current session is unaffected.
- Save to a read-only location or a path you lack permission for → an inline error appears and
  the header keeps its `•` (the save did not silently "succeed").
- Save over an existing session, then check the folder → no `.cvsproj.tmp` file is left behind,
  the previous contents are fully replaced, and a `.cvsproj.bak` holds the version that was
  replaced. On the very first save to a path, no `.bak` is created.
- With unsaved changes, click **Import MIDI** → a confirmation asks before discarding; cancelling
  leaves every correction in place and imports nothing. Same for **Open session**, for clicking a
  recent-session row, and for dropping a `.mid` or `.cvsproj` on the window.
- Save the session, then click **Import MIDI** → no prompt (there is nothing to lose).
- Open a saved session, add a new snapshot, then delete it → only that snapshot disappears. (A
  restored session brings back snapshot ids the fresh id counter would otherwise re-issue;
  a collision would silently delete the wrong row.)
- Open a saved session and check the snapshot list still resolves correctly: set the diff target
  to a restored snapshot, add a new snapshot, then confirm the diff target is unchanged and
  **Restore** on each row restores that row's state.
- Drag a `.cvsproj` onto the window → it opens as a session. Drag a `.mid` → it imports. Drag
  both at once → the MIDI import wins.

### Crash recovery and recent sessions

- Import, edit, wait ~5 seconds without touching anything → an "Autosaved HH:MM" status appears
  beside the session name.
- Edit continuously for ~30 seconds without pausing → autosave still fires at least once.
- With unsaved changes, kill the app from Task Manager, then relaunch → an "Unsaved work was
  recovered" banner names the originating file (or says it was never saved) and its timestamp.
- Click **Restore** → the work returns and is still marked unsaved (`•`), because it was never
  written to its own file. Saving then clears both the marker and the recovery file.
- Click **Discard** instead → the banner goes away and does not reappear on the next launch.
- Save a session cleanly, then relaunch → no recovery banner appears.
- With unsaved changes, close the window with the title-bar X → a confirmation asks before
  closing; cancelling keeps the app open with the work intact.
- With no unsaved changes, close the window → it closes immediately with no prompt.
- Relaunch with at least one saved session → the empty state lists it with source file name,
  note and voice counts, and timestamp; clicking the row opens it.
- Delete a listed session file outside the app, then relaunch → the dead entry is gone from the
  list rather than offered and failing.

## Cross-import comparison (Feature 8 acceptance)

- Import a MIDI, make one visible voice reassignment, then click **Compare external MIDI…** and
  select a related regenerated/exported MIDI → the working assignment stays in place; the
  comparison names the external file and shows policy, matcher coverage, and trusted-pair coverage
  before any reassignment or voice summary.
- In a comparable result, switch **Current**, **Reference**, and **Diff** → Current is editable,
  Reference says read-only, and Diff is read-only. The reference canvas has its own notes/labels;
  changed-note cues never appear on an unrelated current note.
- In **Reference** and **Diff**, try a canvas click, 1–9, Undo/Redo, snapshot controls, Export,
  and Play → none can mutate or play the reference. Return to **Current** and confirm normal
  editing/export/playback remains available.
- Click **Split view** → current and external reference appear side by side with readable pane
  labels; scroll, zoom, and inspect both. Confirm the current document remains the only editable
  side and no unexpected audio source starts.
- Edit Current after a successful match → the comparison clearly becomes out of date. Use
  **Recompute external match** → the result returns for the new revision. Replace, close, and
  reopen the reference → the working document and snapshots remain intact.
- Compare an unrelated MIDI → coverage/ambiguity diagnostics remain visible, but reassignment and
  matched-voice counts are absent and **Diff** is disabled. Check that the unrelated reference can
  still be inspected without becoming editable.

## Export round-trip verification (Feature 9 acceptance)

- Export a normal corrected project → the export confirmation is followed by green **Verified
  application model**, with note-content, voice-partition, and timeline-metadata facts. This is
  semantic application-model verification, not a byte-identical or audio-quality claim.
- Reimport that written file through the native **Import MIDI** dialog and listen/inspect it → the
  expected notes, voice labels/roles, and timeline behavior remain sensible by ear and visually.
- Export a project with zero-length notes, empty/percussion voices, and duplicate labels → verify
  the report's outcome and details match what is visible after reimport; do not treat a successful
  write as proof that unsupported source MIDI fields were preserved.
- Export a fixture with crossing duplicate pitch/channel notes → expect **Inconclusive** or an
  explicit duplicate-pairing diagnostic, never an invented Verified partition claim. Export
  remains available for an inconclusive result.
- If **Differences found** appears, expand the category disclosure and inspect each named
  supported-model difference. If red **Could not verify written file** appears, confirm the write
  path is shown and retry after checking the destination; it is not the same as a write failure.
- Make one correction after any report → the report disappears for the old revision and the
  pre-export readiness reminder returns until the next export.

## Cross-cutting / edge cases

- All of the above while a low-confidence/flagged note is selected — confirm
  the review-mode dashed outline and selection panel agree.
- Resize the app window → piano roll canvas and minimap resize correctly,
  no stale hit-testing.
- Rapidly chain several different correction types (reassign → paint →
  merge → pitch-range apply → re-run) then undo through all of them one at
  a time → state at each step matches what was actually done, in reverse
  order.

## Historical Feature 6 acceptance note (superseded)

Automated status: the Feature 6 regressions recorded during its implementation were fixed, and
the unit, mocked-IPC Playwright (`npm run test:e2e`) and real browser-mode
(`npm run test:browser`) suites pass. What remains for Feature 6 is a human pass over the
checklist above on sparse and dense real files, including audition by ear (on a machine with an
audio device). The Feature 8 and Feature 9 sections likewise still need manual acceptance. Record
results here when done.

## M4.5 Musical Analysis Laboratory — manual acceptance

- Open the laboratory on sparse and dense imported compositions. Run all layers and
  individually toggle them. Check zoom, pan, resize, pitch/voice-lane views and playback
  alignment. At overview zoom, check that dense markers remain usable after zooming in.
- Inspect a chord with competing readings, a modulation, a transposed motif, an ostinato,
  a resolution and an uncertain or withheld structure. Verify witness highlights, note
  selection, alternative readings and plain-language score limitations.
- Listen to relevant passages with audio available. Compare the observed MIDI with what a
  listener hears, including disputed cases. Record observations as provisional.
- Start analysis, repair a note, cancel, switch comparison sides or import another file.
  Confirm late results cannot appear on the new material. Verify re-running works and
  selection, voice assignments, save status, undo and export remain normal.
- Open the laboratory in the real native window, check UI responsiveness during analysis,
  then save and inspect a local report with a user observation.

## Split selection by length — manual acceptance

Pending musician acceptance.

- In a passage where sustained chord tones and short fills share one channel, marquee-select the passage. Click **Split by length**; check the faded notes are the fills and the bright ones are the chords. Click **Keep long**, then **New from selection**; listen to the new track alone.
- Reselect the remainder and press `,` (keep short) and `.` (keep long). Where the automatic divider is wrong, drag the **Length threshold** slider and confirm the faded/bright preview and the Keep counts follow it.
- Confirm a selection whose notes all share one length disables **Split by length**, and that rapid extraction disables it.

## Selection auditioning (W1.2) — manual acceptance

Pending musician listening acceptance. Automated tests verify which notes the playback engine
schedules and stops, not how it sounds; nothing here has been confirmed by ear.

Diagnostic exercise:

1. Import a polyphonic transcription with dense bass and harmonic material and open **Part extraction**.
2. Marquee-select a suspected bass line. Press `I` (or **Selected only**) and **Play**: you should hear only those notes, at their original times with the silences kept.
3. Press `O` (or **Exclude selected**): the rest of the music, without the bass.
4. While it keeps playing, alternate **Normal**, **Selected only** and **Exclude selected** (including by key). The playhead must not jump or restart. Listen for hanging notes, doubled attacks and clicks at each switch, and note that a long note that joins part-way gets a new attack.
5. Refine the selection while it plays (**Split by length**, then `,` or `.`, or draw a new marquee) and confirm the audition follows without a restart. Clear it with `Esc`: Selected only goes quiet and the status says to select notes.
6. Use the comparison to identify a problem note or grouping (for example a sustained note that clashes with the harmony).
7. Extract the wanted material (`X` or **New from selection**). Before this step confirm the lane counts, **Undo** (disabled), and the exported MIDI are unchanged by auditioning.
8. Repeat with a track muted or soloed: Selected only plays only the audible selected notes (it says so when none are audible); Exclude selected never revives a muted note.
9. With the pattern dock open, change modes and confirm the pattern results do not change. At 1280×720 the three buttons must fit on the transport row.
10. Switch to the separation editor and back, and import another file: the mode returns to **Normal**.

## E1 Interactive part extraction — manual acceptance

Not yet performed. Use a real transcription, such as a polyphonic Melodyne export. See the
[guide](part-extraction.md) for the controls.

- Extract a bass line, a chord part and a melody. Check that finding and selecting each part
  is comfortable at a normal window size, and that rapid extraction is never on by surprise.
- Listen in each of the five listening modes. Confirm that tracks plus unassigned notes sounds
  the same as the original apart from tone, with no doubled, missing or stuck notes.
- Extract, undo and redo while listening. Confirm that nothing stops, clicks or sounds twice.
- Mute and solo several tracks, then switch listening mode and back.
- Export parts and open the file in a DAW. Compare track names, positions, tempo and meter with
  the original. If it has sustain or pitch bend, check the separate Controllers track.
- Repeat import, extraction, save, reopen and export in the native window, including the file
  dialogs and the prompt for unsaved changes.

## E2 Musician-seeded pattern discovery — manual acceptance

Use a dense real MIDI file containing familiar recurring melodic material.
See the [pattern discovery guide](pattern-discovery.md).

- Extract the first occurrence of a melody, select it on the active track and
  search. Inspect and listen to exact, transposed and timing-varied results.
- Compare seed and match auditions by ear, including a phrase with overlapping
  or simultaneous notes. Check timing, articulation and playback termination.
- Try a short, ambiguous rhythmic figure and a distinctive unrelated fragment.
  Verify that the warning, approximate evidence and empty result are understandable.
- Preview a match in each visibility mode, adjust zoom and resize the window.
  Check that teal notes and the correspondence table are easy to follow.
- Reject an occurrence, change permitted variation, accept one match, undo and
  redo. Confirm a match claiming another track's notes remains blocked.
- Repeat in the real native window. Verify audio and keyboard focus, cancellation,
  save/reopen, and export of the confirmed tracks.

## W1 Reconstruction workspace — manual acceptance

Pending musician and native-window acceptance. The automated browser regression exercises the same document commands and a real Rust backend; it does not observe the user’s experience or listen to the output. Use the [workspace guide](reconstruction-workspace.md) and repeat E1/E2 acceptance.

- Import a dense real transcription. Create and name at least four destination tracks. Resize the window to 1280×720, 1440×900 and 1920×1080 (also a scaled desktop). Check the file/transport controls, track names and counts, pinned unassigned lane, aligned time ruler, piano keys and available editor height. Drag both dividers and resize them with their focused arrow keys.
- Move to different passages with the overview, Page Up/Page Down, Go to playhead, time/pitch zoom and wheel. Choose different destinations using the picker, track list and keyboard. Change visibility and return from the separation editor. Verify the same musical region is retained, ownership is clear and hidden notes cannot unexpectedly become selected.
- Select bass, chord accompaniment and melody across several passages. Correct deliberately wrong ownership, try rapid extraction at either time edge, cancel a drag, undo/redo and confirm the progress counts. Observe the number of gestures and where navigation interrupts the musical task.
- Listen to the five scopes and switch mute/solo while listening. Check that extracted, selected and remaining notes are understandable without visual ambiguity. Review E2 matches in the dock, including overlapping ownership and evidence, resize it and accept only reviewed candidates.
- Save, reopen and export parts; independently compare note content, track membership and controllers in a DAW. Record observed errors, task completion time, editing effort, fatigue, and useful changes for W2. Test native dialog focus independently from the browser workflow.

## Interaction foundations and W2 note editing — manual acceptance

Pending a musician and, for recovery, the native window. Browser automation covers the document behaviour, export content and crash recovery in browser mode with the real Rust host; it cannot judge feel, listening or the desktop shell. Use [Editing notes (W2)](reconstruction-workspace.md#editing-notes-w2), [session recovery](session-recovery.md) and the [shortcut reference](keyboard-shortcuts.md).

- **Autosave and recovery (native, Windows).** In the desktop app, import a file, extract a part and edit some notes. Watch the header go from "Not yet autosaved" to "Autosaved hh:mm". End the process from Task Manager. Restart: the recovery panel lists the work with file name, note and track counts. Restore it and check tracks, edits and the open workspace. Repeat with two windows open on different files; both are offered. Import another file right after an edit, kill the app, and restore the replaced session from **Show discarded work**: the last edit is there. Fill the disk or make the recovery folder read-only and confirm a visible failure notice that does not interrupt editing, then recovery once writable.
- **Undo and selection.** Extract notes to the wrong track, press Ctrl+Z: the notes return and stay selected. Choose the right destination and press X. Use Ctrl+Shift+D after clearing a selection. Hover Undo and Redo and check the labels describe the operation. Switch visibility so selected notes disappear and confirm the notice.
- **Editing notes.** Turn on Edit notes (tap E, then try holding E). Drag notes in a dense passage with snap Relative, Grid and Off, and with Alt; confirm a Shift or Ctrl drag only ever selects. Draw a note into the active track and with no destination. Transpose by semitone and octave, nudge, lengthen, delete, split at the playhead and join, with undo after each. Set velocity in the inspector, then cancel a typed velocity with Escape. Listen while editing: edited notes sound at their new place and pitch.
- **Refining and listening.** Select a chord passage and keep the top note of each onset at several tolerances; check the kept notes are the melody you hear. Try pitch and velocity ranges, overlaps and Ctrl+I. Use Selected only and Exclude selected and confirm the faded notes are the ones you do not hear. Shrink and restore the track lanes.
- **Export.** Save, reopen and export parts after editing; compare in a DAW that moved, resized, drawn, split and joined notes are exactly where they were left, on the right tracks, with nothing quantized or deduplicated.
- Record task time, gestures, mistakes the gestures caused, and what was missing, for W3 and W5.

## W2.5 reconstruction workflow refinement — manual acceptance

Pending a musician and the native window. Browser automation covers ownership, undo, selection results, view restoration and export content; it cannot judge listening, feel or readability. Use [Refining a part (W2.5)](reconstruction-workspace.md#refining-a-part-w25) with a dense real transcription and at least four tracks.

- **Correct ownership.** Extract some notes to the wrong track on purpose. In All tracks, select a mix of right, wrong and unassigned notes and use Move to… (`T`) by mouse and by keys. Undo and redo. Is **Extract** / **Move** / **Unassign** / **Move to…** clear without reading the guide?
- **Shape a selection.** Box a passage, then Shift-drag unwanted regions out, several times and with overlaps. Cancel one drag with Escape. Ctrl-drag to add. Note each time habit produced the wrong result, especially after using the separation editor, where Shift-drag adds.
- **Focus.** Enter by ⤢, lane double-click and `F` while playing and while stopped. Edit, draw, change velocity and use Find similar. Switch tracks, then return. Is the passage, pitch range and selection what you expected each time? Did you ever lose track of whether you were focused?
- **Ghost notes.** Try other tracks, Unassigned and both in a dense passage. Can you still tell which notes are editable, and which track each ghost belongs to? Check with your usual display brightness, and with any colour-vision difference. Find a unison between two parts: is the hidden ghost a problem?
- **Listening.** Use Hear only this track, mute, solo and the audition modes while focused, then return. Is it always clear what you are hearing? Listen for clicks, gaps or restarts when focusing, switching, selecting and moving notes during playback, with both instruments.
- **Native window and displays.** Repeat the main steps in the desktop app, at 1280×720, 1440×900 and 1920×1080 and on a scaled display. Check double-click, Shift-drag, Alt-drag (Windows may use Alt for the menu) and key focus after clicking the new buttons.
- **Whole task.** Reconstruct one part from start to export without the guide. Record time, wrong turns, navigation that felt unnecessary, and what W3 should make easier.

## W3 passage listening and looping — manual acceptance

Pending a musician with speakers or headphones, and the native window. Automation checks which audio events are scheduled and when. It cannot hear them. Use the [practical guide](reconstruction-workspace.md#practical-guide) with a dense real transcription.

- **Seams.** Loop 1, 2 and 4 bars with sustained chords, then a loop of a single beat. Listen to at least 20 passes with both sounds. Is the pulse even across the seam? Note any click, gap, doubled or stuck note. Is the fresh attack of a chord held across the loop start acceptable?
- **Muddy harmony.** Loop a bar, select a suspect chord and switch between `I`, `O` and Normal without stopping. Shift-drag one note out and compare again. Did you have to touch the transport?
- **Fast run.** Slow a run to 50%, separate it with Split by length and Shift-drag, make a track from it, hear it alone and without it, and return to 100%. Is the pitch unchanged, and is 50% slow enough?
- **Focused part.** With the loop playing, enter focus with ghost notes, delete, transpose and resize notes, switch track and return. Did the loop, position or sound ever change unexpectedly?
- **Wrong owner.** During a loop, move notes to the right track, then undo and redo to compare. Is it clear when the change becomes audible? Does the change of timbre help or distract?
- **Ruler.** Draw, move and resize loops at several zoom levels, and with Alt. Click to move the playhead. Note every accidental loop and every time a click and a drag were confused.
- **Fit.** Use `Shift+C` on real phrases. Is Whole beats the right default? Note each time you corrected the result by hand.
- **Keys.** Work for ten minutes without the mouse on the transport. Note each time Space, `C`, `Shift+C`, `Shift+Space`, `<` or `>` did not do what you expected. On a non-US keyboard, check `<` and `>`.
- **Long session.** Leave a dense loop playing for 30 minutes, some of it with the window in the background, while editing now and then. Listen for lateness, dropouts or growing sluggishness.
- **Native window.** Repeat the seams, keys and ruler steps in the desktop app, with a scaled display and, if you have one, a Bluetooth output (the playhead leads the sound by its delay).
- **Whole task.** Reconstruct one part of a complex piece. Record how often playback was stopped or reconfigured, and why. This is the milestone's main criterion.

## W3.1 reconstruction refinements — manual acceptance

Pending the musician whose feedback prompted it, and the native window. Automation covers which notes are selected and edited, which audio events are scheduled, and ruler clicks at three zoom levels. It cannot press keys through the operating system, hear anything or judge feel. Use [Transport and rulers](reconstruction-workspace.md#transport-and-rulers-w31).

- **Playback after pause.** Work as you did when music went on after pausing. Try the piano right after choosing it, a quick double Space, Selected only, a loop near its turn, and a pattern preview. If it ever happens again, note the sound, the loop, the last thing clicked and whether the window had just regained focus.
- **Window focus.** Click **Loop** or **Mute**, switch to another program and back, and press Space. It should control playback and not press the button again. This was suspected as a cause but could not be reproduced automatically.
- **`Ctrl+Shift+A` for real.** Select a note and press it in Chrome, Edge, Firefox and the desktop app, also zoomed in. Does the browser open its own tab search or add-ons page? Compare with **Refine… → Select same pitch** and `Ctrl`+click on a piano key.
- **Same pitch, then transpose.** Select every occurrence of a wrong pitch in one part and press `↑` or `↓`. Check a passage far away, then undo once. Repeat in a focused track with ghost notes and in Unassigned.
- **Arrows.** Edit for ten minutes with plain arrows. Note every time a note moved that you did not mean to move, and each time you missed the old stepping (now `Ctrl+arrows`). On a Mac keyboard, check that `Ctrl` or `Cmd` with arrows is not taken by the system.
- **Return or remain.** Use each setting of **↩** for a while, with and without a loop. Is Return the right default? Is it clear where Stop will go? Close and reopen the app: the choice should be kept.
- **Rulers.** Click on, just inside and just outside both ends of a loop, on both rulers. Every click should move the playhead. Note any accidental loop edit. Is it clear why the loop turned off after a click outside it? Is the strip for drawing loops easy to find?
- **Roll ruler.** Is 24 px enough to read and hit, at 100% and on a scaled display? Is anything duplicated or missing when a track is focused?
- **Native window.** Repeat the steps above in the desktop app at the sizes you use, maximized and on a scaled display. The transport should stay on one row at 1280 px and wider.

## W4 synchronized reference audio — manual acceptance

Pending a musician, ears and the native window. Automation covers where recording and notes lie in the
rendered sound, that editing does not interrupt the recording, files, sessions and recovery. A script
drove the Windows app through attaching, playing, saving and reopening, with the file dialogs answered
by the script. Nobody has listened. Use your own recordings and do not add them to the repository. Guide:
[Reference audio](reference-audio.md).

- **The main question.** Take a questionable bass line. Loop it, focus the bass, hear the recording,
  switch to the bass, select the suspicious pitch, hear it against the recording, correct it, listen,
  switch back, go on. Did you ever have to stop the loop or find your place again? Compare the time with
  a second program playing the recording.
- **Together.** Align a recording with clear attacks. Do notes and recording fuse with **Both**, over
  speakers and headphones, after ten minutes of looping, and after editing under it?
- **Aligning.** Align three pieces: one with a lead-in, one that runs slightly fast or slow, one with a
  wandering tempo. How long did each take? Was it ever unclear whether a drag would seek, loop or move?
- **Switching.** Press `A` quickly and in mid-note. Any clicks? Is it always clear what you are hearing?
  Are the two loud enough against each other without the panel?
- **Loop edges.** Loop one beat, one bar and an uneven passage of the recording. Do the edges click or
  distract?
- **Slow.** Listen at 75% and 50% to bass, chords, drums and a full mix. Can you still tell the pitches?
  Where does the sound mislead you?
- **Waveform.** Does it help to find attacks at your usual zoom, or does it cost too much height? Try it
  at 1280×720 and on a scaled display.
- **Files, native.** Attach with the real dialog and by dropping. Save, move session and recording
  together, open. Rename the recording, open, locate it. Replace it by another encoding. Try a network
  drive and a file name with accents.
- **Trouble.** Unplug the output or switch devices while playing; let the computer sleep. What happens to
  sound and position?
- **Keys.** Work for ten minutes with `A`, `Shift+A` and `B`. Note any pressed by accident.

## H1 assisted harmonic reconstruction — manual acceptance

Pending a musician and the native window. Automation covers which notes are marked, selected and exported, that playback continues, and that work is saved and recovered. The chord reader was scored on annotated classical music only. None of it shows that the feature helps. Use [Harmonic guidance (H1)](reconstruction-workspace.md#harmonic-guidance-h1) with a real transcription that has wrong pitches.

- **The main question.** Correct the wrong pitches of one part with declared key, `P`, `Q`, `W` and `D`. Correct a similar part without them. Record time, notes missed and notes changed by mistake. Is it substantially faster?
- **Wrong or intended.** Listen to each marked note before deciding. How many were right as they were? Did the marks ever push you towards changing a good note?
- **Marks.** In a dense passage at your usual zoom, are the diamonds, scale rows and tonic row visible but quiet? Check them on every track colour, with ghost notes, and with any colour-vision difference.
- **Declaring.** Declare a mode, a custom collection and a region for a modulation. Is it clear what is suggested and what you declared? Declare a wrong key on purpose: does the review's warning help?
- **Loop.** With a loop playing, select, hear alone, transpose, mark and undo. Listen for gaps or restarts.
- **Intentional.** Mark notes, move them to other parts, save and reopen. Did any mark appear or vanish unexpectedly?
- **Chords.** Compare the lane with your own reading of 32 bars of game music. Count right, wrong and "?" bars. Note arpeggios, pedal basses and thin textures. Is the support figure understood as intended?
- **Lane.** Name chords, drag their edges, double-click to loop. Note each time a click did something else than you expected, near the ruler above all.
- **Keys.** Work for ten minutes with `Y`, `P`, `Q`, `D`, `W` and `H`. Note any you pressed by accident; `D` and `Q` lie close to other keys in use.
- **Native window.** Repeat the main steps in the desktop app, also on a scaled display and at 1280×720 with the review open.

## Musical tools in reconstruction — manual acceptance

Pending a musician with real, imperfect transcriptions, and the native window. Automation covers which
notes each tool selects, that nothing but an explicit command moves notes, stale results, undo, and
speed. It can't show whether a result makes musical sense or saves work. Tick **Record tool runs** in
**Evaluate** first; the [protocol](musical-tools.md#evaluating-the-tools-on-real-music) says what to compare.

- **The main question.** Extract the bass and the lead of 16 bars with the new tools, then two similar
  parts without them. Record time, wrong notes and missed notes. Is it faster, and less tiring?
- **Finding the tools.** Before reading the guide, try to select a chord, a melody and "the same bass
  notes in the other bars". Which did you not find, and where did you look?
- **Tools on the roll.** Lasso, brush, connected notes, follow line, at your usual zoom, with mouse,
  touchpad and pen. Does the preview show enough before the click? Is any result a surprise?
- **Sounding line or onset.** Reduce a held-chord passage both ways. Is the difference clear from the names?
- **Grow.** Press `Shift+E` until everything is selected, from three different notes. Is each step the
  one you wanted next?
- **Structure.** Analyse a finished track, then the whole piece. Count motifs you agree with, ones you
  don't, and ones missing. Do the marks stay readable, two kinds at once?
- **Suggestions.** With two tracks begun, go through every suggestion. Listen before accepting. How many
  did you correct first? Did any acceptance surprise you?
- **Experimental.** Compare repeats on a returning chorus: errors, variations, and false finds. Move a
  harmony part by a third.
- **While it plays.** Select, analyse, open panels and accept suggestions with a loop running, with and
  without a recording. Listen for gaps or a jump of the playhead.
- **Record.** Save it as a file, close and reopen the application. Is everything still there? Is
  anything in the file that you would not want to pass on?
- **Keys.** Work for ten minutes with `Z`, `Shift+E`, `Shift+Z`, `{` and `}`. Note any pressed by accident.
- **Native window.** Repeat the main steps in the desktop application, also at 1280×720 with a panel open.

## Stretch time (experimental) — manual acceptance

Pending a musician, and the native window by hand. Automation covers which notes move and by how much,
holds, limits, undo, cancelling, the loop, the recording's schedule and drag speed. It can't show whether
the result sounds right or saves work: that is the [evaluation](sculpting-evaluation.md).

- **Find it.** Tick **Offer tools that are not proven yet**, select two bars, and use it without the guide.
  Where did you get stuck?
- **Listen while dragging.** With the loop on, drag slowly and fast, in both instruments, at full and half
  speed. Listen for clicks, doubled or missing notes, and for the moment the change arrives.
- **Original.** Hold `Shift+O` and let go several times while it plays. Does the beat carry on? Repeat with
  a tap.
- **Against a recording.** With an aligned recording, line a late note up with what you hear. Does the
  recording keep steady throughout?
- **Holds.** Hold a start, an end and a whole note. Can you tell them apart at your usual zoom?
- **Large moves.** Move the middle of two bars by a quarter note. Is the change of speed disturbing?
- **Native window.** Repeat with mouse, touchpad and pen, on a scaled display, and at 1100×720.
