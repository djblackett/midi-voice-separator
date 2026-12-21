# MIDI editing interaction patterns: gap-fill (REAPER, Logic, Sibelius/Finale/DP/Pro Tools, practitioner complaints on audio-to-MIDI cleanup)

Scope note for the report writer. This file adds to `software_daw_notation_patterns.md` and does not repeat it. None of these applications was run, and no behaviour here was directly tested. Labels used:
- **VERIFIED-DOC**: read this session on an official manual page; link and section given.
- **VERIFIED-SOURCE**: script source code read this session. **None.** The GitHub API refused access to the juliansader/ReaScripts and ReaTeam/ReaScripts repositories in this environment. No raw file URL turned up in search results, so no script code was read.
- **PRACTITIONER-REPORT**: a forum post. Poster given, and date where the page showed one. KVR and MuseScore pages as retrieved often carried no per-post dates; this is noted per item.
- **INFERRED**: my reasoning, or a claim from training knowledge. Not a documented fact.

Retrieval failures this session, so the writer does not over-read the gaps:
- Cockos wiki pages (ALR_MIDIEditor_40006, MIDI_Editor_Menus) returned only a generic REAPER blurb.
- The current Logic Pro "Select events" page (12.2) came back with its body cut off.
- No MOTU Digital Performer manual page was found.
- The Sibelius Reference PDF was located but not read; it is large.
- Reddit threads did not appear in search results.

The tool-call budget was exhausted before more of these could be retried.

## 1. REAPER MIDI editor: selection actions, event filter, editability, customisable gestures

### Takeaway
I could not verify REAPER's selection actions, its editability options or the js_MIDI scripts from documentation or source this session. The prior file already covers the event filter's "add to selection / set selection" buttons and the multi-item editability complaints (Admiral Bumblebee). What follows is only a Ardour comparator found incidentally, plus clearly labelled training-knowledge items for the writer to treat as unverified.

### Cited Findings
- **REAPER, actions (PRACTITIONER-REPORT, title only).** A KVR thread is titled "REAPER - can I select, thin out, or delete midi notes at random". It suggests users look for random or thinning selection; I did not read the body. — [KVR forum](https://www.kvraudio.com/forum/viewtopic.php?p=8168054)
- **REAPER, user guide (located, not read).** An older REAPER User Guide PDF (v5.24) is mirrored on a college site. I did not read it, and it is not an official reaper.fm copy, so I cite it only as a lead. — [reaper user guide v524 (mirror)](https://www.washcoll.edu/academic_departments/theatre-and-dance/production_resources_documents/reaper-user-guide-v524pdf.pdf)
- **Ardour, a comparator in the same open-source DAW niche (page found, not read).** The Ardour manual has a dedicated "Note Selection" page. — [Ardour Manual, Note Selection](https://manual.ardour.org/editing-and-arranging/edit-midi/note-selection/)
- **Dennis DeSantis "Selection Filter" (page found, not read).** A third-party note-selection tool page, probably a Max for Live device for Ableton. Unverified. — [dennisdesantis.com, Selection Filter](https://dennisdesantis.com/selection-filter)

### Inferences
These items are INFERRED from training knowledge and not verified this session. Treat them as leads to check, not facts.
- REAPER exposes almost every MIDI editor operation as a named action in an Action List. Users can chain actions into "custom actions" (macros), and SWS adds "cycle actions" that step through states. Preferences > Mouse Modifiers lets the user rebind what each modifier+drag does per context (note, CC lane, ruler, empty area). If accurate, this is the most thorough user-customisable gesture model in a mainstream DAW.
- juliansader's "js_" MIDI scripts (distributed via ReaPack) are widely used for rule-based select and deselect by pitch, velocity, length and position, and for step-pattern selection. This fills gaps in REAPER's native actions.
- **ADOPT, provisionally.** Make every rule-based selection, extraction verb and audition state a *named command* in a searchable command palette. Allow user macros as sequences of named commands. This is the REAPER model and also answers the Dorico and Cubase requests for key-bindable filters cited in the prior file.
- **MODIFY.** A full mouse-modifier matrix like REAPER's suits power users. Ship one opinionated default scheme, and expose remapping per context (note body, note edge, empty grid, keyboard ruler) rather than as a global preferences maze. The prior file's Admiral Bumblebee evidence that REAPER's menus are "hard to find" argues against a sprawling preferences surface.
- **REJECT** relying on third-party scripts for core selection. REAPER's real-world dependence on js_ scripts for basics (INFERRED) shows a gap to fill natively.

### Gaps
- None of these was verified: REAPER native action names ("Select all notes in time selection", "Select all notes with the same pitch" and similar), the Filter Events window fields, "One MIDI editor per project", "Media items editable in MIDI editor", "Show/edit CC events for active channel only", razor edits in MIDI, or the Mouse Modifiers editor. The Cockos wiki was unusable, I did not fetch the reaper.fm user guide, and the Cockos forum was not searched.
- js_MIDI script behaviour and code: GitHub access was refused in this environment.

## 2. Logic Pro: Piano Roll selection commands, Select Highest/Lowest, Transform, playback

### Takeaway
Logic's **Select Highest Notes / Select Lowest Notes** are documented, though only on the old 9.1.6 manual page this session. They select the top or bottom note of each selected chord, and the manual pairs them with Cut/Paste to extract a voice into another region. This is the "select by chord rank, then move to a part" workflow the reconstruction editor needs. The current manual confirms only basic selection (keyboard-key click selects a pitch, Shift-drag across keys selects a pitch range, Previous/Next/All Following).

### Cited Findings
- **Select Highest/Lowest Notes (VERIFIED-DOC, Logic 9.1.6, old version).** With one or more chords selected, "Functions > Note Events > Select Highest Notes" selects the top note of each chord. "Select Lowest Notes" selects the bottom note(s). The manual says they "can be used in conjunction with any of the editing commands, such as Cut". Its worked example separates a walking bass line from a piano region: select lowest notes, cut, and paste into a new region on an upright-bass track. — [Logic Pro 9 manual, Splitting Chords in the Piano Roll Editor](https://help.apple.com/logicpro/mac/9.1.6/en/logicpro/usermanual/chapter_23_section_4.html)
- **Current basic selection (VERIFIED-DOC, Logic 10.7.3 page).** Click a note; Shift-click or drag to enclose notes. Left/Right arrows step through notes when macOS Full Keyboard Access is on. Clicking a key on the keyboard at the left edge "selects all notes of that pitch" in the region; Shift-click or drag across keys selects a pitch range. Edit > Select > Previous Event / Next Event / All Following. The page body as retrieved did **not** include Highest/Lowest, Similar/Equal, Muted, Overlapped or Inside Locators. — [Logic Pro User Guide 10.7.3, Select notes in the Piano Roll Editor](https://support.apple.com/en-gw/guide/logicpro/lgcpa906bc30/10.7.3/mac)
- **Transform window examples (VERIFIED-DOC, title only, Logic 10.1).** A page "MIDI Transform window examples" exists; not read. — [Logic 10.1 help](https://help.apple.com/logicpro/mac/10.1/en.lproj/lgcp2159199c.html)
- **Event List selection (VERIFIED-DOC, title and meta description only, Logic 12.2).** The page "Select events in the Event List" exists in the current guide; its body was cut off in retrieval. — [Logic Pro 12.2 guide](https://support.apple.com/en-za/guide/logicpro/lgcp2158bb90/12.2/mac/15.6)
- **Logic as the practitioner benchmark (already in prior file).** Cubase users cite Logic's highest/lowest selection as "so basic and easy to use" (ollegitarr, 2021). I note it here only to connect it with the doc finding above.

### Inferences
- **ADOPT** Logic's pattern: *select chord-rank → generic Cut/Move → destination part*. The selection command stays orthogonal to the editing verb, so one selection rule composes with move, delete, mute, audition and transfer.
- **MODIFY.** Logic defines "chord" only through what the user has selected. It gives no onset tolerance, which INFERRED fails on audio-derived MIDI, where chord onsets are spread by milliseconds. Pair the command with an explicit onset-tolerance chord definition (see the prior file §1).
- These Logic items are from training knowledge (INFERRED, unverified this session): Edit > Select > Similar/Equal Notes, Muted, Overlapped, Inside Locators, Toggle Selection; Time Handles; Catch playhead; Link modes; Region solo / "Play selected". The writer should not cite them as documented.

### Gaps
- The current Edit > Select submenu contents, the Transform presets list, Note Repeat, Time Handles, Link/Catch modes, and any "play selection only" command. The modern Apple pages came back with their bodies cut off, and the Logic Pro Help forum was not searched.

## 3. Notation and other DAWs: Sibelius, Finale, Digital Performer, Pro Tools

### Takeaway
New this session: Sibelius 2025.2 added **Staff Filters / decondensing**, which split a condensed staff into linked Dynamic Parts by filter rules. Because the parts stay linked, edits to the source propagate. That is a closer analogue to "non-destructive voice extraction" than Explode, which copies. The MuseScore community also confirms that Sibelius had top/bottom-note filters MuseScore lacked. I verified nothing from DP or Finale manuals.

### Cited Findings
- **Sibelius 2025.2 decondensing via Staff Filters (PRACTITIONER-REPORT, review; author not stated on page, release Feb 6 2025).** Decondensing turns a condensed staff into two Dynamic Parts, applies Staff Filters so each part shows only its player's music, and keeps the parts linked to the score. Filters appear as coloured overlays above bars that can be activated, moved, copied or stacked. Text Directives such as "1." or "a2" control which notes each part shows. A reader asked what this adds over Explode; the reply said the advantage is that edits to the condensed staff propagate to the parts. Limitations the reviewer notes:
  - Text, lines and symbols follow the filter rules, so a dynamic assigned to the wrong voice can vanish from a part.
  - Directives persist until cancelled, so a "reset" directive is sometimes needed.
  - Filters can hide material by mistake: "careful proofreading" is needed.

  Later fixes: 2025.3 restored correct transposition of filtered notes; 2025.4 assigns staff text entered over a passage to all voices. — [Scoring Notes, Sibelius 2025.2 review](https://www.scoringnotes.com/reviews/sibelius-2025-2/)
- **Sibelius top/bottom-note filter (PRACTITIONER-REPORT, MuseScore forum, no dates shown).** chrismcqueenmusic wanted to move the top notes of guitar voicings up an octave in a big band chart. The thread notes Sibelius has this as a filter and MuseScore then did not. Workarounds offered:
  - Explode into temporary staves, edit, then implode (mike320), or do it in a separate file and paste back (Raymond Wicquart). The original poster: "That's not terribly efficient."
  - The **Prune Stack** plugin, later changed to allow selection and not only pruning, with bottom/range and later Top-most/Bottom-most options. Marc Sabatella linked an issue-tracker entry and said Prune Stack's implementation "can be better".
  - The original poster's own plugin attempt failed because `cursor.element.selected` is read-only in the plugin API.

  — [MuseScore forum, "Select Top Note or Bottom Note of chords"](https://musescore.org/en/node/309568)
- **Sibelius Reference (located, not read).** The official Sibelius 2020.3 Reference PDF is on Avid's resources host; it documents Filters (including Top/Bottom note and Advanced Filter) and Arrange/Explode/Reduce. Not read this session, so filter options are unverified. — [Sibelius Reference 2020.3 PDF](https://resources.avid.com/SupportFiles/Sibelius/2020.3/Sibelius_Reference.pdf)
- **Dorico (PRACTITIONER-REPORT, title only).** A thread "Filter notes by register or rhythm" shows demand for filters beyond chord position. — [Steinberg forum](https://forums.steinberg.net/t/filter-notes-by-register-or-rhythm/1041062). Also "How to 'split' three voices over two instruments" — [Steinberg forum](https://forums.steinberg.net/t/how-to-split-three-voices-over-two-instruments/96490). Neither body was read.
- **Pro Tools Select/Split Notes (VERIFIED-DOC, page titles only, 12.0).** Adds to the prior file: separate help pages exist for "Select/Split Notes Settings" and "Selecting and Splitting Notes". — [Settings](https://apps.avid.com/proToolsFirstHelp/version12.0/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.48.html); [Selecting and Splitting Notes](https://apps.avid.com/proToolsFirstHelp/version12.0/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.51.html). A separate "Note Selector Tool" page also exists: [Selecting Only MIDI Notes Using the Note Selector Tool](https://apps.avid.com/proToolsFirstHelp/version12.0/enu/Pro%20Tools%20First%20Help/MIDI1.EditMIDI.29.018.html). None read.
- **Hardware precedent (VERIFIED-DOC, title only).** The Roland MV-8800 manual has a section "Extracting specific note events (Split Notes)", so split-by-criteria predates DAW piano rolls. — [ManualsLib, Roland MV-8800 p.197](https://www.manualslib.com/manual/141880/Roland-Mv-8800.html?page=197)
- **Digital Performer (no doc found).** Search returned only MOTUnation threads on unrelated splitting topics: [Split at selection boundaries?](https://www.motunation.com/forum/viewtopic.php?p=543729) and [MIDI keyboard splits?](https://www.motunation.com/forum/viewtopic.php?p=536914). Neither read.

### Inferences
- **ADOPT** the Sibelius decondense model, *linked, filter-defined parts*, as the architecture for voice extraction. Each destination voice is a live view (a filter or assignment) over one shared note store rather than a copy. Corrections to the source or to assignments then propagate, and "the remaining texture" (exclude-selection) is simply the complement view. It is also consistent with a "shared claims on note ids" architecture explored in earlier, separate symbolic-engine research (INFERRED link).
- **ADOPT** the Sibelius lesson that filters "can hide material by mistake". Always show unassigned and hidden-note counts, and offer a "show everything not in any voice" view.
- **REJECT** the explode-to-temporary-staves-then-implode workaround pattern. Users call it inefficient. The editor should make chord-rank selection and assignment direct.
- **ADOPT** a scriptable selection API in which selection is *writable*. The MuseScore plugin author was blocked because selection was read-only to plugins.
- INFERRED from training knowledge, unverified: DP has a "Split Notes" command that can split by pitch range or top/bottom note into new tracks; Finale had "Explode Music" with a top-down or by-voice option. Do not cite either as documented.

### Gaps
- Sibelius filter option list, Explode/Reduce rules; Finale Explode Music / Smart Split; DP "Select by" / "Split Notes" options. Their manuals were not read; DP's was not found.

## 4. Practitioner complaints: audio-to-MIDI cleanup, dense piano rolls, hand separation, audition

### Takeaway
Independent posters agree that polyphonic audio-to-MIDI output needs heavy manual cleanup. They name quantisation, velocity, spurious and missing notes, and "dot matrix printout" output, and several say they prefer transcribing by ear. The cleanup they describe is *range-delete plus listen-and-pick*. MIDI-import hand separation by pitch alone is described as producing "unplayable gibberish". This is anecdotal evidence from a few threads, not survey data, and Reddit and Gearspace were not reached.

### Cited Findings
- **NeuralNote output needs cleanup (PRACTITIONER-REPORT; rockbandguy, KVR, no post date shown).** "NeuralNote creates MIDI that has to be cleaned up to be playable." He has tried Melodyne and Cubase VariAudio, and wants to pull a lead line out of layered guitar tracks. — [KVR, "Audio to MIDI and how to clean up with RC???"](https://www.kvraudio.com/forum/viewtopic.php?p=8889017)
- **Cleanup workflow: range-trim then pick by ear (PRACTITIONER-REPORT; BluGenes, KVR, same thread, no date).** He advises against Rapid Composer and would "load the midi into a DAW" to find unwanted notes. In Melodyne he drags a bar down from the top or up from the bottom to remove notes outside a pitch range, then picks out the good notes by playback. He calls it "a lot of work" and isolates the source part first. — [KVR thread](https://www.kvraudio.com/forum/viewtopic.php?p=8889017)
- **Polyphonic piano transcription quality (PRACTITIONER-REPORT; KVR thread "The latest and greatest in audio to MIDI?", topic started around Oct 2024; most per-post dates not shown).**
  - Bert Koor transcribed piano by hand and doubts audio-to-MIDI handles velocity: "I don't think any Audio2Midi program does that."
  - lmv: "I really struggle to find the right notes by ear."
  - A KVRer recommended Melodyne Essentials, which exports polyphonic MIDI but can't edit polyphonic material.
  - Lost and Spaced said tools struggle with quantisation (FL Newtone) and that NeuralNote's defaults give a "dot matrix printout" look without parameter tweaking.
  - A newer member disliked Ableton's built-in conversion and preferred transcribing by ear and eye.

  These are separate posters, so independent reports. — [KVR thread](https://www.kvraudio.com/forum/viewtopic.php?p=8987277)
- **Hand/staff split on MIDI import (PRACTITIONER-REPORT; Nocturnalist and Marc Sabatella, MuseScore forum, no dates shown).** Nocturnalist reports MuseScore produces "unplayable gibberish" from a piano MIDI track, with bass and treble notes "getting mixed up routinely". Marc Sabatella explains that MIDI does not record hand or staff, so the software must guess. He advises exporting each hand as a separate track, or importing unsplit and using "Split staff", and warns the results will still be "far from ideal". Limiting the staff to one voice helped "a little". — [MuseScore forum, node 90901](https://musescore.org/en/node/90901)
- **More hand-split threads (PRACTITIONER-REPORT, titles only, not read).** "midi import - weird left hand/right hand splits?" ([node 314329](https://musescore.org/en/node/314329)); "Midi import for piano - changing left / right hand" ([node 326428](https://musescore.org/en/node/326428)); "Midi Import Function Enhancement Request" ([node 333148](https://musescore.org/en/node/333148)); "Automatic fingering generator [PianoPlayer] to split into two seprate channels (hands)" ([node 323943](https://musescore.org/en/node/323943)). The number of separate threads suggests a recurring problem (INFERRED from titles).
- **Research framing (not practitioner).** Voice and staff separation in symbolic piano music is an active ML research topic, for example GNN-based approaches. — [Towards Data Science, "Voice and staff separation in symbolic piano music with GNNs"](https://towardsdatascience.com/voice-and-staff-separation-in-symbolic-piano-music-with-gnns-0cab100629cf/) (not read; title only).

### Inferences
- The observed manual workflow is: (1) isolate the source, (2) trim by pitch range from the top or bottom edge, (3) audition and keep the good notes. The reconstruction editor should make each step one gesture:
  - **ADOPT** a draggable pitch-range "fence" on the keyboard ruler that dims or excludes notes outside it, non-destructively. This replaces Melodyne-style range deletion.
  - **ADOPT** audition-selection-only and audition-excluding-selection, so "picking good notes by playback" is direct (see the prior file §4).
  - **ADOPT** a duration floor and a velocity floor as live filters, to hide the "dot matrix" fragments typical of NeuralNote/Basic Pitch-style output (INFERRED from the "dot matrix" and quantisation complaints).
- **REJECT** pitch-split (a fixed split point) as the default hand separation. Practitioners report it fails ("unplayable gibberish"; "far from ideal"). Offer it only as a starting proposal with per-note review.
- **ADOPT** a "re-transcribe region with different parameters" affordance, if the editor wraps a transcriber. Lost and Spaced's report that NeuralNote needs parameter tweaking suggests cleanup is sometimes better done upstream (INFERRED).
- The velocity distrust (Bert Koor) suggests velocity-based selection on audio-derived MIDI should be presented as low-confidence (INFERRED).

### Gaps
- No Reddit (r/Reaper, r/Logic_Studio, r/ableton, r/WeAreTheMusicMakers, r/composer), Gearspace, Cockos forum, Logic Pro Help or Steinberg audio-to-MIDI threads were read; search did not surface them within budget.
- No first-hand complaints were collected about specific tools: Logic Flex Pitch→MIDI, Ableton Convert Harmony to MIDI, or Basic Pitch by name. Basic Pitch was not mentioned in the threads read.
- No practitioner reports specifically on *auditioning selections* or *selecting inside overlapping or tiny notes* in dense piano rolls were found this session.
