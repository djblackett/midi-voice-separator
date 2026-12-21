# MIDI / piano-roll editing interaction patterns in DAWs and notation software (for a MIDI reconstruction / voice-separation editor)

Scope note for the report writer. None of these applications was run; nothing here is "directly tested". Each behaviour carries one label:
- **VERIFIED-DOC**: read this session in an official manual page (link and section given).
- **PRACTITIONER-REPORT**: forum post or third-party tutorial (poster and date given where available).
- **INFERRED**: my reasoning from the cited material, not a documented fact.

No source code was read this session, so nothing is labelled VERIFIED-SOURCE.

Version caveats. The Ableton manual is the Live 12 manual. The Bitwig guide is "latest" with a 2026 footer and no version number. The Logic Pro for Mac guide's version picker lists 13.0 first, but the pages read did not state their version. Studio One's manual now appears as **Fender Studio Pro 8.2**. Dorico pages are 5.1, plus one v2 page (flagged). The MuseScore handbook page states no version. Pro Tools pages are 12.x (Pro Tools First). Fetch limits: several Apple "Select notes" pages came back with their body cut off. Avid (Sibelius) PDFs, KVR forum threads and the cockos.com wiki pages either could not be retrieved or returned unrelated content. These gaps are flagged in each section.

## 1. Selecting notes by musical properties (pitch, pitch range, duration, velocity, chord position, beat position, channel)

### Takeaway
Every major editor offers "all notes of this pitch" and range/velocity/length filters. Selecting by **position in chord** (top or bottom voice) is uneven, and it is the most-requested missing feature in Cubase. The best-documented implementations are rule-based dialogs that can either select or deselect: Fender Studio Pro "Select Notes", Pro Tools "Select/Split Notes", Logic's Transform window and Cubase's Logical Editor. In notation software (Dorico, MuseScore) the same need is met by filters that act on an existing selection.

### Cited Findings
- **Ableton Live 12 (VERIFIED-DOC).** Shift-clicking the piano ruler "adds all notes in a single key track to the current selection", and Shift-clicking again removes them. Clicking a key selects all notes in that key track. Click-dragging over empty space selects a timespan and the notes inside it; Enter toggles between the timespan and its notes. Ctrl/Option+arrow selects the nearest note. — [Ableton Live 12 Manual, Editing MIDI §11.5.2–11.5.3, §11.5.12.1](https://www.ableton.com/en/live-manual/12/editing-midi/)
- **Cubase Key Editor, Select submenu (VERIFIED-DOC, Nuendo 8 / Cubase shared docs, an old version).** Items: All, None, Invert, In Loop (notes fully or partly inside the locators), From Start to Cursor, From Cursor to End, "Equal Pitch – all Octaves", "Equal Pitch – same Octave" (both need a single selected note), and Select Controllers in Note Range. No Highest/Lowest item is listed. — [steinberg.help, Selecting Note Events Using the Select Submenu](https://steinberg.help/nuendo/v8/en/cubase_nuendo/topics/midi_editors/midi_editors_note_events_via_select_submenu_selecting_r.html)
- **Cubase, chord position (PRACTITIONER-REPORT).** The Logical Editor preset "Select Highest Pitch" picks only the part's single highest note, not each chord's top. Users point to Logical Editor context variables such as "Highest Note in Chord of at Least n Notes", combined with Or, which steve said were added "around 10.5 or 11". The same poster said the method "will not be perfect", and the original poster got different results. (ollegitarr, Martin.Jirsak and steve, Apr 22–27 2021.) — [Steinberg forum: "No selection of top note, really?"](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998)
- **Cubase, chord-size limit (PRACTITIONER-REPORT).** As of 12.0.70, the Logical Editor approaches "always select the fourth note from the bottom" for chords of five or more notes. steve confirmed: "Looks like it's limited to 4 note chords" (rgames and steve, Oct 7 2023). The workaround is to reapply a "delete lowest note in chord" preset repeatedly: "an inelegant solution" that "works". — [Steinberg forum, 12.0.70 thread](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888)
- **Cubase (PRACTITIONER-REPORT, thread titles only).** A user feature request titled "Logical Editor: Please add a 'Note Number in Chord (highest = 0)'" ([thread](https://forums.steinberg.net/t/logical-editor-please-add-a-note-number-in-chord-highest-0/685155)). A thread title reports Shift+double-click in the Key Editor selects notes of the same pitch ([thread](https://forums.steinberg.net/t/little-wishes-play-key-editor-selection-as-cubase/835519)). I did not read either body.
- **Logic Pro Transform window (VERIFIED-DOC).** Its selection conditions are a Status (event type) condition plus per-parameter conditions on Position, Channel, Data Byte 1/Pitch, Data Byte 2/Velocity, Length and Subposition. Operators: =, Unequal, <=, >=, Inside, Outside, Map. — [Logic Pro User Guide (Mac), MIDI Transform selection conditions](https://support.apple.com/guide/logicpro/lgcp2158ce70/mac)
- **Logic Pro, "Select Highest/Lowest Notes" (PRACTITIONER-REPORT only).** Cubase users cite Logic's highest/lowest-note selection as the benchmark: "so basic and easy to use" there (ollegitarr, 2021, [thread](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998)). See also the thread title ["Logic 'Select Highest / Lowest Note' function – Cubase equivalent?"](https://forums.steinberg.net/t/logic-select-highest-lowest-note-function-cubase-equivalent/103544). The body of Apple's "Select notes in the Piano Roll Editor" page was cut off in retrieval ([page](https://support.apple.com/ar-ae/guide/logicpro/lgcpa906bc30/mac)).
- **Fender Studio Pro 8.2, formerly Studio One (VERIFIED-DOC).** The "Select Notes" function in the Action menu has **Select and Deselect modes**. Options: Highest notes, Lowest notes, Range (by pitch, velocity or length), At interval (beat grid or event count), Muted notes. Ctrl/Cmd+A selects all in the focused Part; Ctrl/Cmd+Shift+A selects all Parts on the Track. — [Fender Studio Pro manual, Note Editor](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)
- **Pro Tools "Select/Split Notes" (VERIFIED-DOC, 12.x, added as a comparator).** Its "Other Criteria" are Velocity (min/max), Duration (min/max in beats and ticks) and **Position**: "a range of relative beat and tick locations in each bar". — [Pro Tools First Help 12.3, Select/Split Notes Settings: Other Criteria](https://apps.avid.com/proToolsFirstHelp/version12.3/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.49.html). A sibling page is titled "Selecting a Pitch Range of Notes" ([page](https://apps.avid.com/proToolsFirstHelp/version12.3/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.52.html)); not read.
- **FL Studio (VERIFIED-DOC).** Ctrl+click on the preview keyboard, or a vertical drag on it, selects a pitch range. Ctrl+click or double-click on the time ruler and drag selects a time range. Select menu has "Magic lasso". The piano roll page does not document select-by-length or select-by-velocity. — [FL Studio Online Manual, Piano roll](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **Dorico Pro 5.1 (VERIFIED-DOC).** Filters "select only a specific type of item from a larger selection". The Notes filter covers notes, grace notes and chords, and can filter by accidental, pitch and **"position in chords"**. Voices can be filtered by stem direction, and slash voices separately. Path: Edit > Filter > [Item] > [Item type], or the context menu. — [Dorico Pro 5.1, Filters](https://www.steinberg.help/r/dorico-pro/5.1/en/dorico/topics/write_mode/write_mode_selecting/write_mode_filters_r.html)
- **MuseScore (VERIFIED-DOC, version unstated).** Select→More for notes offers: Same pitch, Same note name (any octave), Same duration, Same note type (ignores dots and tuplets), Same type, Same notehead, Same string, Same staff, **Same voice**, Same system, **In selection**. Each acts as Replace, Add to or Subtract from the selection. — [MuseScore Handbook, Selecting elements](https://handbook.musescore.org/basics/selecting-elements)
- **REAPER (PRACTITIONER-REPORT).** The MIDI editor's "filter events..." window (View menu) has the buttons "clear filter", "add to selection" and "set selection". — [REAPER Accessibility Wiki, Editing MIDI with OSARA](https://reaperaccessibility.com/wiki/Editing_midi_in_reaper_using_osara)

### Inferences
- **ADOPT** one rule-based "Select Notes" panel with explicit Select / Deselect / Add / Subtract modes, on the model of Studio Pro and MuseScore's Select→More. Criteria: pitch range, duration range, velocity range, chord rank (top/bottom/nth from top or bottom), metric position within the bar (as Pro Tools does), channel, muted state and destination-voice assignment. Duration and position criteria matter most for audio-derived MIDI, where spurious short notes and off-grid onsets are typical.
- **MODIFY** "position in chord". Cubase's failures (the four-note limit, inconsistent results) show that "chord" must be defined explicitly. Define it as notes whose onsets fall within a tolerance window, plus notes sustained across that onset. Expose the tolerance and highlight the notes that count as "the chord", so users can see why a note was or wasn't picked. Audio-to-MIDI onsets are never simultaneous, so a strict-onset definition would fail.
- **ADOPT** "same pitch, all octaves / same octave" as a one-click gesture: click a key on the ruler, as in Live and FL, plus a modifier.
- **REJECT** selection that only works through a separate modal macro language (Cubase's Logical Editor) as the *primary* path. Practitioners find it powerful but opaque. Keep it as an advanced, scriptable layer only.

### Gaps
- Logic Pro's exact current "Select" submenu (Select Highest/Lowest Notes, Select Similar/Equal, Select Overlapping, and so on): Apple's page body was cut off. I know of these commands from training only, so they are unverified here.
- REAPER's built-in selection action names (for example "Select all notes with same pitch") and Julian Sader's js_MIDI scripts: the cockos wiki pages returned unrelated content, and I found no GitHub or ReaPack page for those scripts this session.
- Digital Performer's selection filters and "Split Notes": no MOTU manual page was retrieved.
- Sibelius filters (Top/Bottom note, by voice): the Avid PDF host was blocked by the network proxy.
- Bitwig's selection commands: its guide points to separate "Note Event Functions" pages, which I did not read.

## 2. Refining and combining selections (add, subtract, intersect, invert, select within selection)

### Takeaway
Add (Shift) and invert are universal. Subtract is less consistent across apps. **Intersect** ("within selection") appears as a first-class option only in the notation programs: MuseScore's "In selection" and "Similar in this range", and Dorico's filters, which narrow an existing selection by definition.

### Cited Findings
- **Ableton Live 12 (VERIFIED-DOC).** Ctrl/Cmd+Shift+A inverts the selection; Shift+arrow extends it; Shift-click a key track again removes it. — [Live 12 Manual §11.5.2](https://www.ableton.com/en/live-manual/12/editing-midi/)
- **FL Studio (VERIFIED-DOC).** Shift adds to a selection; **Ctrl+Shift removes** from it; Shift+I inverts. — [FL Studio Manual, Piano roll](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **MuseScore (VERIFIED-DOC).** Select→More actions are Replace / Add to / Subtract from selection, with an "In selection" criterion. Also Select→Similar, Similar on this staff, and "Similar in this range". — [MuseScore Handbook](https://handbook.musescore.org/basics/selecting-elements)
- **Dorico (VERIFIED-DOC).** Filters work on "a larger selection", so each one intersects with the current selection. — [Dorico 5.1 Filters](https://www.steinberg.help/r/dorico-pro/5.1/en/dorico/topics/write_mode/write_mode_selecting/write_mode_filters_r.html)
- **Fender Studio Pro (VERIFIED-DOC).** Select Notes has a Deselect mode, which subtracts by rule. — [Fender Studio Pro, Note Editor](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)
- **REAPER (PRACTITIONER-REPORT).** The event filter has "add to selection" and "set selection". — [REAPER Accessibility Wiki](https://reaperaccessibility.com/wiki/Editing_midi_in_reaper_using_osara)
- **Cubase (VERIFIED-DOC).** Invert is in the Select submenu. — [steinberg.help Select submenu](https://steinberg.help/nuendo/v8/en/cubase_nuendo/topics/midi_editors/midi_editors_note_events_via_select_submenu_selecting_r.html)

### Inferences
- **ADOPT** all four set operations (replace, add, subtract, intersect) on every rule-based selection, with consistent modifiers. For example: plain = replace, Shift = add, Alt or Ctrl+Shift = subtract (as FL does), and "within selection" as a toggle.
- **ADOPT** a visible selection count and a short "selection recipe", for example "top notes ∩ duration < 1/16 ∩ bars 12–20". This lets the musician check that a compound selection did what they meant, which matters when the next step is extracting the notes to a part.
- **INFERRED.** Saved, named selections ("selection sets") would let a musician return to "suspected ornaments" later. None of the sources read documents this in piano rolls, so it is a design proposal, not a borrowed pattern.

### Gaps
- Whether Logic, Cubase or REAPER offer intersect-with-current-selection directly (beyond Logical Editor or Transform conditions on "selected" status) was not verified.

## 3. Navigating dense timelines (zoom, scroll, fit-to-selection, follow playhead, loop region)

### Takeaway
Zoom-to-selection is a one-keystroke action in Live (Z / X) and FL (Shift+5). Vertical "fold" (hiding empty pitch rows) is a key density tool in Live and Bitwig. Follow modes are explicit choices in Studio Pro.

### Cited Findings
- **Ableton Live 12 (VERIFIED-DOC).** Double-click the note ruler to zoom to the selected key tracks, or the time ruler to zoom to the selected time range. Z zooms to the selection; X zooms out to the whole clip. **Fold to Notes** (F) hides key tracks without notes. **Fold to Scale** (G) hides out-of-scale rows but keeps rows that already hold notes. Highlight Scale is K. — [Live 12 Manual §11.2, §11.6](https://www.ableton.com/en/live-manual/12/editing-midi/)
- **FL Studio (VERIFIED-DOC).** Ctrl+right-drag zooms. Zoom tool (Z): drag to zoom to a region. Page Up/Down zooms around the cursor. Shift+4 zooms out fully; Shift+5 zooms to the timeline selection. Shift+1–5 are zoom presets. Middle-drag on the keyboard sets vertical zoom around that note. — [FL Studio Manual, Piano roll](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **Bitwig (VERIFIED-DOC).** Vertical zoom by dragging the dark field left of the keyboard. Micro-pitch is unavailable while Fold Notes is on. — [Bitwig User Guide, Working with Note Events](https://www.bitwig.com/userguide/latest/working_with_note_events)
- **Fender Studio Pro 8.2 (VERIFIED-DOC).** Separate Time Zoom and Data Zoom. Auto Zoom fits content. "Synchronize Editor to Arrangement" links the editor's horizontal zoom and timeline to the Arrange view. Autoscroll modes: Turn Over, Continuous Center, Continuous Left. — [Fender Studio Pro, Note Editor](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)
- **Cubase (VERIFIED-DOC).** "In Loop" selects notes inside the locators, which ties the loop region to selection. — [steinberg.help Select submenu](https://steinberg.help/nuendo/v8/en/cubase_nuendo/topics/midi_editors/midi_editors_note_events_via_select_submenu_selecting_r.html)
- **Cubase (PRACTITIONER-REPORT, title only).** "Key Editor jumps to Start when Selecting a New Track Event": a context-loss complaint. — [Steinberg forum](https://forums.steinberg.net/t/key-editor-jumps-to-start-when-selecting-a-new-track-event/958703.md)

### Inferences
- **ADOPT** zoom to selection on one key, zoom to the whole part on another, and a fold that hides empty pitch rows. Dense transcriptions span wide ranges; fold plus zoom to selected rows keeps one voice legible.
- **MODIFY** fold: offer "fold to the selected destination voice's range" in addition to "fold to notes". That is the range a musician cares about while extracting a voice.
- **ADOPT** explicit follow modes, as Studio Pro offers, and default to page turn rather than continuous scroll while editing. Continuous scroll moves notes under the mouse (INFERRED).

### Gaps
- REAPER and Logic zoom and follow behaviours were not verified from docs this session. Markers were not covered by any page read.

## 4. Auditioning arbitrary material (play selection only, solo selected notes, preview on click, scrub, loop selection)

### Takeaway
Preview-on-click or preview-on-edit is universal: Live's Preview switch, Bitwig's Audition button, Studio Pro's "Audition Notes", REAPER's note preview submenu. **"Play only these notes" is rarer.** FL's "Play selected" tool (Y) and Studio Pro's Listen tool are the closest documented equivalents. No documented "play everything *except* the selection" mode was found.

### Cited Findings
- **FL Studio (VERIFIED-DOC).** **Play selected tool (Y)**: "click notes to play them, or drag to scrub". Clicking the preview keyboard previews notes, but not while playback is running. — [FL Studio Manual, Piano roll](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **Fender Studio Pro (VERIFIED-DOC).** The **Listen tool** solos the Track and plays from the clicked position while the mouse is held; playback stops on release, which makes it a momentary audition. The Inspector's **Audition Notes** plays notes that are selected, created or moved. — [Fender Studio Pro, Note Editor](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)
- **Ableton Live 12 (VERIFIED-DOC).** The Preview switch sounds notes as you add or move them, needs an instrument on the track, and applies to all MIDI tracks in the Set. "Chase MIDI Notes" (Options menu) plays notes that started before the playhead. Pressing 0 deactivates (mutes) selected notes. — [Live 12 Manual §11.4.2, §11.2, §11.5.7](https://www.ableton.com/en/live-manual/12/editing-midi/)
- **Bitwig (VERIFIED-DOC).** With Audition on, dragging a note to a new pitch previews it through the device chain, and clicking piano keys triggers notes. — [Bitwig User Guide](https://www.bitwig.com/userguide/latest/working_with_note_events)
- **REAPER (PRACTITIONER-REPORT).** A note preview submenu (Alt+O in the accessibility workflow). Screen-reader users "hear notes as you move through them" with arrow-key navigation. — [REAPER Accessibility Wiki](https://reaperaccessibility.com/wiki/Editing_midi_in_reaper_using_osara)
- **Cubase (PRACTITIONER-REPORT, SOS Dec 2018).** A speaker icon in the Key Editor toolbar previews chords as they are entered. — [Sound On Sound, Cubase piano roll chord tools](https://www.soundonsound.com/techniques/cubase-piano-roll-chord-tools)

### Inferences
- **ADOPT** a held-key momentary audition: hold a key to play the selection only, release to stop. This combines FL's "play selected" with Studio Pro's release-to-stop Listen tool.
- **ADOPT, as new.** "Play all except selection" (subtractive audition) appears to be undocumented in mainstream tools. For voice separation it is the key test: does the remaining texture still make sense after extracting this voice? It should be a first-class, temporary state.
- **ADOPT** chase-notes behaviour by default when auditioning from mid-note. Otherwise sustained notes in dense textures drop out and mislead the listener (INFERRED from Live's Chase MIDI Notes option).
- **MODIFY** FL's "no preview during playback" restriction. In a reconstruction editor, previewing a candidate note against running playback is useful, so allow it on a separate cue bus (INFERRED).

### Gaps
- Logic's and Cubase's "play selection" / "solo selected notes" commands and REAPER's "play selected notes" actions were not verified.

## 5. Comparing interpretations or takes (comping, take lanes, ghost notes of other tracks, A/B)

### Takeaway
"Other material shown as non-editable reference" is a common pattern. FL has ghost channels; Studio Pro has shown-but-not-Edit-Active tracks; Live has Focus Mode, where other clips turn grey; Bitwig has locked or dimmed layers and layered comping. Bitwig is the only documented case of **layered comping of MIDI comp clips**.

### Cited Findings
- **FL Studio (VERIFIED-DOC).** View > Ghost channels (Alt+V) shows other channels' notes. "Within-Pattern" ghosts (solid) can be edited; double-right-click switches to that channel. "Out-of-Pattern" ghosts (open blocks) cannot. "Editable ghosts" (Ctrl+Alt+V) makes ghosts behave like normal notes. — [FL Studio Manual, Piano roll](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **FL Studio (PRACTITIONER-REPORT, title only).** A thread titled "Selection of ghost notes in piano roll". — [Image-Line forum](https://forum.image-line.com/viewtopic.php?p=2021150)
- **Bitwig (VERIFIED-DOC).** Layered comping: select multiple comp clips and enable layered editing; hold Ctrl/Cmd to edit a single comp. Each layer has a target button (pencil), a view toggle (thumbtack) and a lock; locked layers are dimmed. An audio or hybrid track can be shown behind the note area as a background. — [Bitwig User Guide](https://www.bitwig.com/userguide/latest/working_with_note_events)
- **Ableton Live 12 (VERIFIED-DOC).** Focus Mode (N, or hold N): the active clip shows in colour, others in grey, and editing is limited to the active clip. — [Live 12 Manual §11.8.1](https://www.ableton.com/en/live-manual/12/editing-midi/)

### Inferences
- **ADOPT** Bitwig's per-layer triad of *target*, *visible* and *locked* as the model for "source transcription / destination voices / alternative reconstructions".
- **ADOPT** Bitwig's audio-background option. Showing the original audio's waveform, or better a spectrogram, behind the notes is directly relevant to audio-derived MIDI. Comparing against the source is the core check.
- **ADOPT** A/B between two candidate voice assignments as a toggle that keeps playback position. No documented DAW equivalent for MIDI was found; this is a design proposal (INFERRED).

### Gaps
- Logic take folders and comping for MIDI, Cubase lanes, REAPER take lanes / fixed item lanes (REAPER 7) and Studio Pro Scratch Pads were not verified this session. The REAPER 7 "What's New" PDF exists ([PDF](https://www.reaper.fm:443/userguide/WhatsNewReaper7Summary_r2.pdf)) but was not read.

## 6. Editing multiple voices in a shared piano roll (multi-track editing, colour modes, active vs inactive editability)

### Takeaway
All four modern DAWs examined support editing several tracks or parts in one editor. They differ on **which part receives new notes or edits** and on whether non-active parts can be selected. Studio Pro's "Transfer Notes" command, which moves selected notes into another visible Part, is the closest documented match to "extract notes into a destination part".

### Cited Findings
- **Fender Studio Pro 8.2 (VERIFIED-DOC).** Shift-select Parts on different Tracks to edit them together. The Track List has Show/Hide and an **Edit Active** (pencil) button per track. Shown but non-active notes "cannot be selected or altered". Notes take track colours, and selected notes appear white. **Right-click > Transfer Notes moves selected notes to another visible Part.** The Track List can be locked. Colour modes: Part, Pitch, Velocity, Scale. With several Parts visible, only the active Part can be selected from. — [Fender Studio Pro, Note Editor](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)
- **Bitwig (VERIFIED-DOC).** Layered Editing button. "Selected Layer Becomes Target Layer" is an option. Channel layering choices: All channels / Selected channels (others dimmed) / Selected channels (hide others). Colour modes: Clip (saturation by velocity), Note Channel, **Pitch Class** (arranged on the circle of fifths "so consonant intervals look similar"), Velocity. — [Bitwig User Guide](https://www.bitwig.com/userguide/latest/working_with_note_events)
- **Ableton Live 12 (VERIFIED-DOC).** Multi-clip editing allows up to 8 clips (in Session View, all must be looped). Each clip gets a loop bar in its colour. Clicking a clip's note or loop bar makes it the foreground clip. Velocity and Chance editors affect only the foreground clip. — [Live 12 Manual §11.8](https://www.ableton.com/en/live-manual/12/editing-midi/)
- **REAPER (PRACTITIONER-REPORT, Admiral Bumblebee, undated, about 2018 per URL).** The options are: "One MIDI editor per project"; "Avoid automatically setting MIDI items from other tracks editable" (off); "Active MIDI item follows selection changes in arrange view"; "Media item selection is linked to editability". In the Track List, the track with the green arrow receives new notes. A custom toggle action needs two settings in opposite states. The motivation quoted: "You go crazy jumping between MIDI items." Menus are "hard to find". — [Admiral Bumblebee, REAPER multitrack MIDI editing](https://www.admiralbumblebee.com/music/2018/07/28/reaper-multitrack-midi-editing)
- **FL Studio (VERIFIED-DOC).** 16 colour groups; each colour maps to a MIDI channel for wrapped plugins. **Mono mode applies per colour group.** Slides affect only notes of the same colour. Alt+C recolours selected notes. — [FL Studio Manual, Piano roll](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **Cubase (PRACTITIONER-REPORT, SOS 2018).** The Info Line can send selected notes to different MIDI channels. — [Sound On Sound](https://www.soundonsound.com/techniques/cubase-piano-roll-chord-tools)

### Inferences
- **ADOPT** Studio Pro's "Transfer Notes" as the core verb: *move selection → destination voice*. Make it a single key per destination (1–9) with undo.
- **ADOPT** FL's idea that per-group properties (mono) attach to the colour/voice. In a voice-separation editor, each destination voice should carry constraints such as monophonic, range or instrument, and the editor should flag violations live.
- **MODIFY** the active/inactive split. Studio Pro and Live block selection of non-active parts. In a reconstruction editor the *unassigned source* should always be selectable, so it can be extracted, while assigned voices are lockable. This avoids REAPER-style "jumping between items" friction.
- **ADOPT** colour-by-voice as the default. Offer colour by pitch class (Bitwig's circle-of-fifths mapping) and by confidence or velocity as alternatives.
- **REJECT** REAPER's set of interacting editability options that need paired settings in opposite states. Practitioners find it confusing, per the source above.

### Gaps
- Logic's multi-region Piano Roll editing (link modes, "show/hide other regions") and Cubase's multi-part Key Editor (active part selector) were not verified from docs.

## 7. Handling overlapping notes (same-pitch overlaps, fix overlaps, legato, mono)

### Takeaway
DAWs resolve overlaps either automatically on input (Live's overwrite/shorten, Studio Pro's "No overlap") or with explicit commands (Live Legato and Join, Logic's "shorten overlaps"). For audio-derived MIDI, same-pitch overlaps and fragmented notes are routine. Join and per-voice mono enforcement are the relevant tools.

### Cited Findings
- **Ableton Live 12 (VERIFIED-DOC).** A new note overlapping the start of an existing note overwrites it; one overlapping the end shortens the existing note. **Legato** extends each selected note to the next note's start. **Join** (Ctrl/Cmd+J) merges selected same-pitch notes. Split: hold E and draw, or Ctrl/Cmd+E at the insert marker. — [Live 12 Manual §11.5.4, §11.5.8, §11.5.9.9](https://www.ableton.com/en/live-manual/12/editing-midi/)
- **Fender Studio Pro (VERIFIED-DOC).** The Inspector's "No overlap": fully overlapped notes are removed and partial overlaps truncated. — [Fender Studio Pro, Note Editor](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)
- **FL Studio (VERIFIED-DOC).** Ctrl+G glues touching notes. The Slice tool (C) draws a cut line. Mono mode is per colour group. — [FL Studio Manual](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **Bitwig (VERIFIED-DOC).** Notes of different pitches may overlap; audio events cannot coexist. — [Bitwig User Guide](https://www.bitwig.com/userguide/latest/working_with_note_events)
- **Logic Pro for iPad (VERIFIED-DOC, page title only).** A page "Shorten overlaps" exists in the Piano Roll section. — [Logic Pro for iPad, Shorten overlaps](https://support.apple.com/ro-md/guide/logicpro-ipad/shorten-overlaps-lpipb2ca9f41/1.1/ipados/17.0)

### Inferences
- **REJECT** silent automatic overlap resolution on import or move (Live's overwrite, "No overlap" on by default). Overlaps in transcribed MIDI are evidence: re-attacks, or two voices on one pitch. Deleting them silently destroys information.
- **ADOPT** explicit, previewable "Join fragments" (same pitch, gap below a threshold) and "Resolve overlaps in this voice" commands, scoped to the selection or the destination voice.
- **ADOPT** per-voice mono as a *constraint display* first (highlight violations) and an *enforcement* command second.

### Gaps
- Logic's "Remove overlaps" / "Force legato" and REAPER's "Correct overlapping notes" option were not verified this session.

## 8. Keyboard shortcuts, mouse gestures and customisation

### Takeaway
Shift-to-add is near-universal. Ctrl/Cmd means toggle or select in some apps and duplicate or other actions in others. Alt typically bypasses snap (Live, FL) or changes behaviour (Bitwig quick draw, Cubase chord cycling). Conventions conflict across apps, so a new editor should pick one scheme and make it remappable.

### Cited Findings
- **FL Studio (VERIFIED-DOC).** Ctrl selects in most tools; Shift adds; Ctrl+Shift removes. Alt bypasses snap; Alt+wheel changes velocity. Ctrl+B duplicates; Ctrl+G glues. Tools have single-letter keys (T mute, Y play, Z zoom, C slice). — [FL Studio Manual](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **Ableton Live 12 (VERIFIED-DOC).** B toggles Draw Mode; in Draw Mode clicking a note deletes it. Alt/Option toggles drawing behaviour. Alt or Cmd overrides snap; Ctrl/Cmd+4 toggles snap. Alt/Cmd-drag on a note changes velocity. Holding E splits; holding N gives Focus Mode. — [Live 12 Manual §11.2.1, §11.4.1, §11.5.12](https://www.ableton.com/en/live-manual/12/editing-midi/)
- **Bitwig (VERIFIED-DOC).** Pen tool plus Alt drag gives Quick Draw; adding Shift allows different pitches. Shift toggles semitone snapping in micro-pitch. — [Bitwig User Guide](https://www.bitwig.com/userguide/latest/working_with_note_events)
- **MuseScore (VERIFIED-DOC).** Shift = range selection; Ctrl = list (toggle) selection. Ctrl+click cycles through overlapping elements beneath the cursor. — [MuseScore Handbook](https://handbook.musescore.org/basics/selecting-elements)
- **REAPER (PRACTITIONER-REPORT).** Custom actions in the MIDI Editor section of the action list can combine options into toggles. — [Admiral Bumblebee](https://www.admiralbumblebee.com/music/2018/07/28/reaper-multitrack-midi-editing). Users ask for macros triggerable from control surfaces (rgames, Cubase, 2023, wanting Lemur-triggered macros). — [Steinberg forum](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888)
- **Dorico (PRACTITIONER-REPORT, title only).** Users ask for key commands for filters. — ["Voice filters in key commands"](https://forums.steinberg.net/t/voice-filters-in-key-commands/97646); ["Keyboard Shortcuts for filter"](https://forums.steinberg.net/t/keyboard-shortcuts-for-filter/112654)

### Inferences
- **ADOPT** MuseScore's Ctrl+click to cycle through stacked or overlapping notes. Dense audio-derived MIDI often has notes on top of one another, and a click-through gesture beats zooming in.
- **ADOPT** spring-loaded (hold-key) modes, as in Live's hold-E split and hold-N focus and FL's tool letters, so temporary modes end on release. This addresses mode confusion (INFERRED).
- **ADOPT** a remappable command layer where every rule-based selection is bindable to a key. The Dorico filter requests and Cubase macro requests show this is wanted.
- **REJECT** Live's "click a note in Draw Mode deletes it" for this editor. Accidental deletion in dense material is costly (INFERRED).

### Gaps
- Logic key command editor, Cubase Key Commands/Macros, REAPER cycle actions, and marquee-vs-lasso conventions (beyond FL's "Magic lasso") were not verified from docs.

## 9. Maintaining context while zooming or scrolling

### Takeaway
Documented aids include zoom around the cursor (FL Page Up/Down), zoom around a note (FL middle-drag on keyboard), zoom to selection (Live, FL), and editor-to-arrangement sync (Studio Pro). No documented "keep selection in view" or overview-strip feature was found in the pages read.

### Cited Findings
- **FL Studio (VERIFIED-DOC).** "Page Up/Down zoom around the cursor"; middle-drag vertically on the keyboard "to change vertical zoom around that note". — [FL Studio Manual](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **Fender Studio Pro (VERIFIED-DOC).** "Synchronize Editor to Arrangement" links horizontal zoom and timeline. — [Fender Studio Pro, Note Editor](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)
- **Ableton Live 12 (VERIFIED-DOC).** Double-click rulers to zoom to the selected key tracks or time range. — [Live 12 Manual §11.2](https://www.ableton.com/en/live-manual/12/editing-midi/)
- **Cubase (PRACTITIONER-REPORT, title only).** The editor jumps to the start when a new event is selected, a context-loss complaint. — [Steinberg forum](https://forums.steinberg.net/t/key-editor-jumps-to-start-when-selecting-a-new-track-event/958703.md)

### Inferences
- **ADOPT** zoom anchored at the mouse pointer for both axes, plus a persistent overview strip of the whole piece with the selection's extent marked. This reflects dense-timeline needs; no source documents an overview strip (INFERRED).
- **ADOPT** a "never move the viewport on selection change unless the selection is off-screen" rule, given the Cubase complaint.

### Gaps
- Overview or navigator strips in Logic, Cubase or REAPER were not verified.

## 10. Temporary vs persistent listening states (solo, mute, momentary, preview)

### Takeaway
Documented momentary states are FL's Play-selected tool and Studio Pro's Listen tool (track solo while the mouse is held). Persistent states are note deactivation or mute (Live's 0 key, FL's Mute tool) and track solo. None of the pages read documents per-note solo or "solo exclusive" in the piano roll.

### Cited Findings
- **Fender Studio Pro (VERIFIED-DOC).** The Listen tool solos the Track only while the mouse is held. — [Fender Studio Pro, Note Editor](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)
- **Ableton Live 12 (VERIFIED-DOC).** Pressing 0 deactivates selected notes (persistent); press again to reactivate. — [Live 12 Manual §11.5.7](https://www.ableton.com/en/live-manual/12/editing-midi/)
- **FL Studio (VERIFIED-DOC).** Mute tool (T): click or drag to mute notes (persistent). Play-selected tool (Y) is momentary. — [FL Studio Manual](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)
- **Fender Studio Pro (VERIFIED-DOC).** Select Notes can select "Muted notes", so mute state is selectable. — [Fender Studio Pro, Note Editor](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)

### Inferences
- **ADOPT** a strict split. *Listening states* (solo voice, audition selection, exclude selection) are temporary, visibly flagged and never saved into the musical data. *Musical decisions* (delete, mute as "not a real note", assign to voice) are persistent and undoable. Live's deactivated-notes model blurs listening with data, so **MODIFY**: provide a separate "mark as artefact" state that is both listenable and filterable.
- **ADOPT** a visible indicator, with one-key reset, whenever any listening state is active. Forgotten solos are a classic DAW pitfall (INFERRED; no forum quote gathered this session).

### Gaps
- Solo-exclusive, momentary solo and cue behaviours in Cubase, Logic and REAPER were not verified. No forum evidence on forgotten-solo complaints was collected.

## 11. Splitting a polyphonic track into voices or tracks (explode, separate by pitch or channel) and reducing

### Takeaway
DAWs split by **mechanical keys**: Logic separates one region per pitch or per channel. Notation programs split by **musical rules**: Dorico's Explode distributes chord notes top-down across staves; Cubase's Score Editor Explode is cited by users as the most reliable top-note method. Users report that Dorico's Explode is inconsistent on two-voice or condensed material, and many regard voice crossing as unsolvable automatically.

### Cited Findings
- **Logic Pro, Mac guide with 13.0 in the version list (VERIFIED-DOC).** Edit > Separate MIDI Events > by Event Channel: one region per channel, placed on a track matching the channel and created if absent. Edit > Separate MIDI Events > **by Note Pitch**: one region per note number, each on its own track on the same channel strip; "useful for separating drum parts". Both are also in the region's Control-click MIDI menu. — [Logic Pro User Guide, Demix MIDI regions](https://support.apple.com/guide/logicpro/lgcpf7c0f28c/mac)
- **Logic Pro 9.1.6 (VERIFIED-DOC, page title only, old version).** A page "Splitting Chords in the Piano Roll Editor" exists. — [Logic 9 manual](https://help.apple.com/logicpro/mac/9.1.6/en/logicpro/usermanual/chapter_23_section_4.html)
- **Dorico v2 (VERIFIED-DOC, old version; current behaviour may differ).** Copy the music, select the destination staves, and choose Explode, also available in the context menu. Allocation runs "from the top selected instrument staff downwards". With fewer notes than staves, the same note goes to several staves and notations are duplicated. With more notes than staves, notes are spread "as equally as possible", and extras go to the upper staves. — [Dorico 2, Exploding music onto multiple staves](https://steinberg.help/dorico/v2/en/dorico/topics/write_mode/write_mode_arranging_exploding_t.html). Dorico Pro 5.1 documents Reduce ("Reducing music onto fewer staves"); not read. — [Dorico 5.1 Reduce](https://www.steinberg.help/r/dorico-pro/5.1/en/dorico/topics/write_mode/write_mode_arranging_tools/write_mode_arranging_reducing_t.html)
- **Dorico Explode complaints (PRACTITIONER-REPORT, Apr 28–May 1 2025).** Explode moved stem-down notes in some bars but left identical-rhythm bars untouched (Nuggethead). The manual workaround is to change voices, filter "Bottom Note or Single Notes" and move the notes; it loses a slur and fails with tuplets (Christian_R, Flog426369). One user called the workaround "very time-consuming" and said Sibelius's explode works better "though not perfectly" (Flog426369). Counterpoint from Janus and Rinaldo: untangling crossed voices is a "recover eggs from omelette" problem. No Steinberg staff reply. — [Steinberg forum, "How smart is Explode?"](https://forums.steinberg.net/t/how-smart-is-explode/986668.md)
- **Cubase (PRACTITIONER-REPORT).** Set the staff to Polyphonic and use the Score Editor's Explode to assign notes to voices; steve "prefers" this to Logical Editor methods (2021, 2023). — [Steinberg 2021](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998); [Steinberg 2023](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888). A related thread is titled "Splitting Chords notes into Individual Tracks?" ([thread](https://forums.steinberg.net/t/splitting-chords-notes-into-individual-tracks/639152)).
- **Pro Tools (VERIFIED-DOC, 12.x).** "Select/Split Notes" combines selection criteria with a split action. The criteria page was read; the action page was not. — [Pro Tools First Help, Select/Split Notes](https://apps.avid.com/proToolsFirstHelp/version12.3/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.47.html)
- **Dorico Elements (PRACTITIONER-REPORT, title only).** "Dorico 5 elements missing reduce/explode" suggests these tools are tier-restricted. — [Steinberg forum](https://forums.steinberg.net/t/dorico-5-elements-missing-reduce-explode/858837)

### Inferences
- **REJECT** separate-by-pitch as a voice-separation method for tonal music. Logic documents it for drums; for melodic material it yields one track per note number, the opposite of voices.
- **MODIFY** Dorico's Explode. Its rule (top-down, extras to upper staves, duplicate when short) is transparent and predictable, which is good. Users complain about inconsistency across bars and failure on voice crossing. A reconstruction editor should show the proposed split as a preview with per-note assignment visible and editable, and should flag low-confidence bars (crossings, unequal chord sizes) instead of silently choosing.
- **ADOPT** "explode with review": automatic first pass, then the musician fixes exceptions using the selection tools in §1–2 and the "Transfer Notes" verb in §6.
- **ADOPT** Reduce as the inverse operation, for checking: collapse the voices back into one view and audition them against the source.

### Gaps
- Finale "Explode Music" options, Sibelius Arrange/Explode/Reduce, and MuseScore 4 "Explode"/"Implode" were not verified: the Avid host was blocked, and the Finale and MuseScore pages were not fetched. Finale's development was discontinued in 2024 (training knowledge, not verified here).
- Digital Performer "Split Notes" and Live 12's MIDI Transformations: the TOC lists Arpeggiate, Chop, Connect, Glissando, LFO, Ornament, Quantize, Recombine, Span, Strum, Time Warp and Velocity Shaper ([Live 12 Manual](https://www.ableton.com/en/live-manual/12/editing-midi/)), but their behaviour was not read.

## 12. Recurring practitioner complaints (selection, dense MIDI, modes, audition, audio-to-MIDI cleanup)

### Takeaway
The most consistent, independently repeated complaint found is **the inability to reliably select chord top or bottom notes** (Cubase: separate posters in 2021, 2023 and 2024). Next are **voice explosion that fails on real-world condensed or two-voice material** (Dorico, 2025) and **friction moving between multiple MIDI items** (REAPER). Audio-to-MIDI cleanup complaints could not be gathered: KVR threads failed to load and Reddit was not searched. These are anecdotes, not statistics.

### Cited Findings
- **Top/bottom note selection, Cubase.** ollegitarr: "Is there really no simple way of doing this in one command?" (Apr 2021) — [thread](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998). rgames (Oct 2023) on the four-note limit; ezhyg (Sep 2024): "no quickly to select the top note"; esimone00 (Sep 2024, Cubase Pro 13) could not find the context-variable options — [thread](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888). Older threads with similar titles: ["Select top note, bottom note, etc"](https://forums.steinberg.net/t/select-top-note-bottom-note-etc/70065), ["Logical Editor, Select Top Notes In Chord"](https://forums.steinberg.net/t/logical-editor-select-top-notes-in-chord/75087), ["Very simple problem: Can't select the top note"](https://forums.steinberg.net/t/very-simple-problem-cant-select-the-top-note/932467). Independence: the 2021, 2023 and 2024 posters are different people, so these are at least four independent reports. Some replies come from the same helpers (steve), whose workarounds repeat.
- **Same need in notation software.** MuseScore thread titles: ["Select Top Note or Bottom Note of chords"](https://musescore.org/en/node/309568), ["Filtering notes, split into voices"](https://musescore.org/en/node/270649), ["PruneStack – Selecting levels of chords..."](https://musescore.org/en/node/328754), ["Filter Similar Note Levels"](https://musescore.org/en/node/353585). Titles only; I did not read the bodies.
- **Explode reliability, Dorico.** Flog426369, Estigy, Derrek and Nuggethead (2025) — [thread](https://forums.steinberg.net/t/how-smart-is-explode/986668.md). Also ["Explode Issue When Voices are Involved"](https://forums.steinberg.net/t/explode-issue-when-voices-are-involved/945388) (title only).
- **Multi-item friction, REAPER.** "You go crazy jumping between MIDI items." Also, the menus are confusing across platforms. — [Admiral Bumblebee](https://www.admiralbumblebee.com/music/2018/07/28/reaper-multitrack-midi-editing)
- **"Software can't know context."** A skeptical position from Martin.Jirsak (2021): Cubase "doesn't know the real context", "only AI could do this" — [thread](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998). Janus (2025) called it "recover eggs from omelette" — [thread](https://forums.steinberg.net/t/how-smart-is-explode/986668.md).

### Inferences
- Chord-rank selection and explode-with-review are the clearest unmet needs to target. The skeptical replies point to a design stance: make the editor's notion of "chord", "voice" and "top note" inspectable and correctable, not hidden heuristics.
- The posters are mostly arrangers or orchestrators working with *clean* MIDI or notation. Audio-derived MIDI is noisier (non-simultaneous onsets, fragments), so the problems are likely worse there (INFERRED; not evidenced this session).

### Gaps
- No audio-to-MIDI cleanup testimonies were collected: KVR pages failed ("client_error"), and Reddit (r/WeAreTheMusicMakers, r/Reaper, r/Logic_Studio, r/ableton), Gearspace and the Cockos forum were not searched within the tool budget. The report writer should not claim user-reported cleanup pain points from this file.
- No evidence was gathered on mode-confusion complaints (tool modes, draw mode) or on audition complaints.
