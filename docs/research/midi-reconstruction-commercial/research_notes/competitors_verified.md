# Verified competitor capabilities for reconstructing editable musical parts from dense, audio-derived polyphonic MIDI (as of 20 Dec 2026)

**Scope and method.** This file covers products that could solve, or stand in for, the job of recovering melody, bass, accompaniment and inner voices from dense transcribed MIDI. It extends, and does not repeat, `music-software-opportunities/research_notes/Music software opportunities/deep_midi_to_notation.md`, `midi_daw_interop.md` and `data/competitor_database.csv`. Items marked "(from earlier notes)" come from those files. Read this section before relying on any finding below.

- **No software was tested.** Every capability here is "not tested". Each item is labelled with its source:
  - **[DOCS]**: verified in official documentation, manuals or release notes.
  - **[VENDOR]**: vendor marketing or product pages only.
  - **[PRESS]**: third-party review or news.
  - **[USERS]**: forum or user reports only.
  - **[NOT FOUND]**: not found, with where I looked. "Not found" never means "the product lacks it". It means the pages I read don't describe it.
- **Dates.** Each date is the date the page shows. Where the fetch tool served a stored copy, the retrieval date it reported is given.
- **Access limits:**
  - REAPER documentation could not be read. The cockos.com wiki pages (`ALR_MIDIEditor_40006`, `MIDI_Editor_Menus`) returned only a generic Cockos product page. The REAPER User Guide PDF (v6.81) gave only its table of contents. Direct download from reaper.fm is blocked by this session's network settings. Earlier notes record a bot check on the REAPER forum, which I did not attempt.
  - No CAPTCHA was met. No caches, archives or mirrors were used. Nothing was downloaded, installed, signed up for or contacted.

---

## 1. Melodyne 5 (Celemony): editions, polyphonic DNA, note assignment, separation, MIDI export, current version

### Takeaway
Melodyne 5 is still the current major version. The newest documented point release is 5.4.2, and the manual edition is dated 15 Oct 2026. Polyphonic note access ("DNA") is in **editor and studio only**. Audio-to-MIDI export is in **assistant, editor and studio**. Export is a faithful note-for-note dump of whatever Melodyne detected, with the original timing (no retiming). Correcting a bad detection is done by hand, note by note, in Note Assignment Mode. I found no documentation of pattern search or batch "fix all similar errors" tools. Studio adds multitrack note editing and copying notes between tracks, which is the nearest thing to "extract notes into destination tracks".

### Cited Findings
**Editions** (Celemony editions page, stored copy retrieved 19 Dec 2026) [DOCS]:
- Polyphonic DNA: essential no; assistant no; editor yes; studio yes. Essential has "All the algorithms except DNA".
- Note assignment mode: all four editions, "full algorithm control".
- Audio-to-MIDI export: not in essential. Included in assistant, editor and studio.
- Chord Track and chord detection: all editions. Scale detection: editor and studio.
- Studio only: "Multitrack Note Editing: In the Note Editor, you can make any selection of notes from the displayed tracks and edit them simultaneously". Also studio only: track-transcending macros, Quantize to reference track, and Sound Editor.
- Source: [Celemony editions](https://services.celemony.com/en/melodyne/melodyne-5-editions)

**Prices:**
- KVR's product links (seen 20 Dec 2026): Studio $699, Editor $399, Assistant $249, Essential "$25" with a promotional note of "$74 off until 31 December 2026". That implies a $99 list price, but this is an inference. [PRESS/retailer] — [KVR Melodyne 5.4 news page](https://www.kvraudio.com/news/celemony-updates-melodyne-to-v5-4-60985)
- Editor at Plugin Boutique: $399 regular, $174 on sale to 30 Dec 2026 (from earlier notes). — [Plugin Boutique](https://www.pluginboutique.com/products/6461-)

**Version and maintenance:**
- KVR reported 5.4 on 12 Jun 2024. It was mostly crash and bug fixes, including a Japanese label fix for "Sibilant Handling" in Note Assignment Mode. [PRESS] — [KVR](https://www.kvraudio.com/news/celemony-updates-melodyne-to-v5-4-60985)
- The version-history page has no dates. In page order, newest first: 5.4.2 (optimisations and macOS Sequoia fixes), 5.4.1, 5.4, 5.3.1, 5.3 (Pro Tools ARA), 5.2 (Apple Silicon; fixes to note separation and blob selection), 5.1.1 (lead sheet MIDI export fix), 5.1 (lead sheet MIDI export from the Chord Track; muted notes no longer exported), 5.0.2 (note separations can be placed or moved without selecting a note), and 5.0.1 (artifacts removed from "Separate Notes as Trills") [DOCS]. It lists no feature version after 5.3. — [Celemony version history](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_VersionHistory) (stored copy retrieved 19 Dec 2026)
- The Melodyne 5 studio PDF manual is labelled "last updated 10/15/2026" (© 2026). It is current, but not a new major version. [DOCS] — [Melodyne 5 studio manual PDF](https://helpcenter.celemony.com/M5/pdf/melodyneStudio5/en?env=live) (stored copy retrieved 19 Dec 2026)

**Note Assignment Mode** [DOCS]:
- Changes "none of the changes you make has any audible effect on the notes themselves". The goal is to get "what you see into line with what you hear".
- Scope is a whole audio source.
- Tools: activate potential notes (hollow outlines that appear only with the Melodic or Polyphonic algorithms), deactivate active notes, convert silent notes, and add or remove note separations.
- Limitations stated:
  - Changing the algorithm re-analyses, and "all editing that has been performed on the notes previously is lost".
  - With the Percussive or Universal algorithms a chord is one blob, which "can only be transposed en bloc".
  - Detection errors include wrong octave and overtones mistaken for fundamentals. Melodyne "cannot always know with certainty" which notes were played.
- Source: [Note Assignment Mode](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live) (stored copy retrieved 19 Dec 2026)

**MIDI export** [DOCS]:
- Settings > "Save as MIDI…".
- The export covers the whole track, starting at the bar containing the first note.
- "The MIDI notes are an exact representation of the audio notes in Melodyne": position, length and pitch are kept, and velocity comes from amplitude.
- Breaths are not exported. With rhythmic or Universal material, all notes share one pitch.
- The page does not say whether a polyphonic export goes to one track or several.
- Source: [Audio to MIDI](https://helpcenter.celemony.com/M5/doc/melodyneAssistant5/en/M5tour_ExportMIDI_otherDAWs) (stored copy retrieved 19 Dec 2026)

**Chord Track** [DOCS]:
- Works on polyphonic recordings ("e.g. piano or guitar").
- In Studio, several tracks can be analysed together.
- A "Lead Sheet" export saves the chord sequence as MIDI notes, for notation or DAW use.
- Source: [Chord recognition and the Chord Track](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_ChordTrackAndDetection)

**Manual table of contents** (body text not read) [DOCS, headings only]:
- "Selecting notes: Standard selection techniques • Snake selection • Selection using the Pitch Ruler • Selection commands in the menu"
- "Select Special" (Edit menu)
- "Separate Notes as Trills" (context menu)
- "Copying in a multi-track context (without ARA)" and "Copying between documents, tracks and instances"
- Source: [manual PDF](https://helpcenter.celemony.com/M5/pdf/melodyneStudio5/en?env=live)

### Inferences
- For our problem, Melodyne is an audio-first front end, not a MIDI cleanup tool. It works only on audio it analysed itself, so it cannot ingest an existing dense MIDI file for reduction (inference from the docs read; MIDI import was not found).
- Its correction model (activate or deactivate notes, separations, per-source scope) is the closest analogue to "non-destructive transcription repair". But it is manual per note, and an algorithm change throws the work away.
- Studio's multitrack selection and copying between tracks resembles "extract selected notes to destination tracks". It costs $699 list.
- Cross-tool fact: RipX offers a 25% crossgrade to Melodyne owners (Section 2). That suggests Hit'n'Mix treats Melodyne as its main rival.

### Gaps
- I could not read the body of "Select Special" or "Selection commands in the menu", so I can't say whether Melodyne selects all notes of the same pitch, chord or key. Headings only.
- I could not confirm whether polyphonic MIDI export puts all notes on one track (very likely, but not stated).
- No release dates for 5.4.1 or 5.4.2. I found no announcement of a Melodyne 6.

---

## 2. RipX DAW and RipX DAW PRO (Hit'n'Mix): the closest competitor

### Takeaway
RipX DAW 9.0.0 (11 Nov 2026) is the current version. It separates mixed audio into instrument "Layers" made of individual notes. Notes can be moved between Layers, filtered by a strength percentage, and exported per Layer as MIDI ("MIDI – Detailed" or "MIDI – Simple") with time signature and volume/expression data. Prices are $99 (DAW) and $198 (PRO), perpetual, with a 21-day trial. I found **no** documentation of query-by-example, "select similar" or pattern-extraction tools, of voice-leading-aware splitting inside a Layer, or of MusicXML export. Hit'n'Mix's own MIDI-extraction tutorial recommends deleting bad notes by hand. Reader comments on that tutorial report chaotic MIDI. RipX is the strongest "audio to separated, editable notes" competitor, but it is not a symbolic reduction or part-reconstruction tool.

### Cited Findings
**Versions** [DOCS: vendor changelog]:
- Dates: v9.0.0 11 Nov 2026; v8.0.3 12 Dec 2025; v8.0.1 5 Dec 2025; v8.0.0 28 Nov 2025; v7.5.1 27 Nov 2024; v7.5.0 13 Nov 2024; v7.1.0 20 Mar 2024.
- v9.0.0: "Improved note extraction: notes are picked out more accurately and extracted more cleanly from the waveform" (paraphrased by the tool, which noted the line ran over its quote limit). Also "Better barline detection", "Better key/scale detection, which can now sometimes pick up the scale when it's obvious", "Improved MIDI and audio recording syncing", "Fixed bugs in the Export and Harmonic Editor RipScripts", and Windows 10 minimum.
- v8.0.0: Track Starter, RipLoops, Chord Progressions in the Scale & Chords menu, "Row View option available for Master in Layers panel", "Any note selection can now be looped with one click", "Improved duplicated note selection position to be musically correct", and "Now detects music scale for rip if none set".
- Source: [RipX version changes](https://hitnmix.com/?p=6938)

**MIDI-related changelog lines** [DOCS]:
- v8.0.3: "Export 4/4 time signature in MIDI files to fix issues with some MIDI importers".
- v8.0.1: a fix for MIDI export that could take "an excessively long time".
- v7.5.0: "Improved note filtering for MIDI export".
- v7.0.0:
  - "Renamed MIDI items in Export menu to 'MIDI – Detailed' and 'MIDI – Simple'".
  - "Much improved Filter Notes Effect to produce cleaner MIDI files on Export", "Now controlled by a percentage rather than dB level".
  - "'Filter Notes' option added to Export dialog for MIDI export to automatically apply Filter Notes at 50% during export".
  - "Now transfer whole layer's notes to another layer in Layers panel when nothing selected".
  - "Replaced Select All Unpitched and Select All Pitched with Select All Notes".
- v7.1.0 (MIDI import exists): "MIDI track names now used instead of MIDI channels for layer names", "Imported MIDI file note volume now matches export", "MIDI notes out of RipX editing range moved into range by octaves".
- v6.3.0: "Added volume and expression control changes to MIDI files".
- v6.1.0: when the beat grid is set by dragging barline handles, only notes from the selected Layers are used to detect later beats (paraphrased).
- Source: [RipX version changes](https://hitnmix.com/?p=6938)

**Searched for, not found** [NOT FOUND]: notation, MusicXML, "select similar", repeated-pattern, query-by-example and voice-split entries. I looked through the whole changelog (all keyword matches were returned) and the homepage. — [changelog](https://hitnmix.com/?p=6938); [hitnmix.com](https://hitnmix.com/)

**MIDI extraction tutorial** (published 14 Feb 2024, modified 23 May 2024) [DOCS: vendor tutorial]:
1. Rip into "vocal, instrument and percussion parts", with "Highest Quality" recommended.
2. Rename misidentified instruments (a flute can be detected as strings).
3. Move wrongly placed notes to another Layer.
4. Delete unwanted notes, or apply Filter Notes to remove weak notes and overtones.
5. Solo the parts you want and export per Layer: "Choose MIDI Notes for notation software".
- PRO is for fixing Layers "in more depth prior to exporting" with Audioshop.
- [USERS] in the comments: drum MIDI that didn't match the audio, and "chaotic" MIDI output. A commenter advises fixing bar lines before export.
- Source: [RipX for MIDI file extraction](https://hitnmix.com/?p=8386)

**Editions and prices** (buy page, stored copy retrieved 19 Dec 2026) [VENDOR]:
- RipX DAW $99. RipX DAW PRO $198. Upgrade available from the Help menu.
- 25% crossgrade for owners of RX, Melodyne or SpectraLayers. 50% educational discount.
- PRO adds "enhanced stem cleanup, audio repair and effects, and Audioshop", plus RipLink (Pro Tools AudioSuite; VST3/ARA for Studio One, Cubase/Nuendo, Reaper and Cakewalk).
- Free trial "Try FREE for 21 Days".
- macOS 10.12+ and Windows 7–11 are listed on the buy page, but the v9 changelog says Windows 10 minimum.
- Activation needs internet at least every 15 runs. Two computers per licence.
- Source: [Buy RipX](https://hitnmix.com/buy-ripx-wp/)

**Plugin Boutique PRO page** (seen 20 Dec 2026) [VENDOR]:
- $198. Lists PRO additions: "Audioshop tools", an unpitched audio editor, the Harmonic Editor (separation "down to the harmonic level"), and RipScript scripting.
- MIDI export does not appear in the listing.
- Source: [Plugin Boutique](https://www.pluginboutique.com/products/13040-RipX-DAW-Pro)

**Homepage** (modified 3 Dec 2026) [VENDOR]: "New in RipX DAW 9: more accurate note detection, cleaner extraction and upgraded FX". Also "RipX goes far beyond stem separation by offering true note-level extraction", "letting you edit audio like it's MIDI". — [hitnmix.com](https://hitnmix.com/)

**Press:**
- Sound On Sound, 11 Dec 2025: RipX DAW 8 at £79 intro (usually £99) and Pro £158 (usually £198) until 1 Jan 2026. The article's currency symbols are garbled. It says RipX treats "MIDI and audio tracks as one entity". [PRESS] — [SOS](https://www.soundonsound.com/news/hitnmix-ripx-daw-8-now-available)
- SOS review (May 2024, John Walden, v7):
  - Pros: "Stem separation that's as good as it gets".
  - Cons: "Some may find RipX's unique approach presents a steep learning curve".
  - The review does not assess MIDI export quality. [PRESS] — [SOS review](https://SoundOnSound.com/reviews/hitnmix-ripx-daw-pro)
- MusicRadar, 8 Nov 2023: the relaunch as "RipX DAW" replaced the DeepAudio, DeepRemix and DeepCreate tiers. PRO adds the Harmonic Editor and RipScript. [PRESS] — [MusicRadar](https://www.musicradar.com/news/ripx-ai-daw)

### Inferences
- RipX already covers audio → instrument Layers → note-level clean-up → per-Layer MIDI. It also imports MIDI into Layers, so in principle a dense MIDI file could be redistributed across Layers by hand. That puts it closest to "destination tracks".
- What remains documented as manual is deciding which note belongs to which Layer or voice: there are no voice-leading, query-by-example or batch-pattern tools.
- The Filter Notes control is a single percentage threshold. That is a blunt instrument next to musician-confirmed anchors or rule-based repair.
- RipX's 2025–2026 development went to creative features (Track Starter, loops, FX) and extraction quality, not to symbolic editing. That is inferred from the changelog, not stated by the vendor.

### Gaps
- What separates "MIDI – Detailed" from "MIDI – Simple" (pitch bend? note splitting?) is undocumented in the pages read.
- Whether RipScript can script note selection or transfer between Layers. Scripting would make batch pattern extraction possible, but RipScript's API was not found.
- No independent accuracy measurement of RipX MIDI output.

---

## 3. DAW audio-to-MIDI and MIDI selection/extraction tools

### Takeaway
Every major DAW now converts audio to MIDI in some form, and most ship stem separation. Conversion lands notes on **one** new track or part at the original timing. None of the documents I read describes assigning notes to voices or parts.

The relevant symbolic tools are **selection filters**:
- Ableton Live 12: "Find and Select Notes" by Pitch, Time, Duration, Velocity, Scale and more.
- Cubase/Nuendo: the Logical Editor's chord context variables ("Highest in Chord from at Least n Notes", "Note Number in Chord (lowest = 0)", "Voice"), plus "Equal Pitch" selection.
- Pro Tools: Select/Split Notes by pitch range or the top/bottom note of each chord.

These give "skyline" and pitch-range splits only. I found no documented "find notes matching this example pattern" feature in any DAW, within the pages listed.

### Cited Findings
**Ableton Live 12:**
- Manual (Version 12; stored copy retrieved 17 Dec 2026), Convert Harmony to New MIDI Track: "identifies the pitches in a polyphonic audio recording and places them into a clip on a new MIDI track". [DOCS]
  - Convert Melody is for monophonic audio. Convert Drums maps kick, snare and hats to a Drum Rack.
  - Transient markers set the note divisions, and no quantisation step is mentioned.
  - Caveats: soft-onset notes may be missed, isolated instruments work best, and Convert Harmony on monophonic material adds notes that weren't there.
  - The manual's contents list a Stem Separation chapter ("How Stem Separation Works in Live"), which I did not read.
  - Source: [Ableton manual: Converting Audio to MIDI](https://www.ableton.com/en/manual/converting-audio-to-midi/)
- Live 12 "Find and Select Notes" (§11.5.3; stored copy retrieved 19 Dec 2026): "You can search for notes that fulfill specific criteria using note selection filters". [DOCS]
  - Filters: Pitch, Time, Chance, Condition, Count, Duration, Scale and Velocity, with an Invert toggle.
  - Shift-clicking a piano-ruler key selects that whole key track.
  - Join combines same-pitch notes, and Chop divides notes by grid.
  - The excerpt read doesn't cover moving selected notes to another track (see Gaps).
  - Source: [Ableton manual: Editing MIDI](https://www.ableton.com/en/manual/editing-midi/)

**Logic Pro (Apple):**
- Logic Pro 12 release notes (page dated 9 Nov 2026) list 12.0 through 12.4 with no per-version dates. [DOCS]
  - 12.0 adds Chord ID ("identify chords from any part of your song and Session Players will automatically follow along") and synth/bass Session Players.
  - Flex Pitch fixes in 12.2–12.4.
  - The notes say they apply to the one-time purchase and to "Apple Creator Studio".
  - Audio-to-MIDI and MusicXML are not mentioned.
  - Source: [Logic Pro 12 release notes](https://support.apple.com/en-az/149604) (stored copy retrieved 18 Dec 2026)
- "Create MIDI Track from Flex Pitch Data" (Logic 10.4 guide): it "works best with monophonic material", and chords or polyphonic material may be misinterpreted. It creates a new instrument track with one MIDI region per audio region. [DOCS] — [Apple help](https://help.apple.com/logicpro/mac/10.4/en.lproj/lgcpe2fd1b83.html)
- Stem Splitter: vocals, drums, bass, guitar, piano and other. The drum stem can be split further into kit pieces. Needs "M1 or later Apple silicon" and works on one selected region. Output is audio, and the page says nothing about MIDI. [DOCS] — [Apple guide](https://support.apple.com/guide/logicpro/lgcp61bae908/mac) (stored copy retrieved 17 Dec 2026)
- Separate MIDI Events offers only "by Event Channel" and "by Note Pitch" (from earlier notes). — [Apple guide](https://support.apple.com/guide/logicpro/lgcpf7c0f28c/mac)
- The Transform window examples show position-range note selection. I found no example of top-note or chord-voice selection. [DOCS; NOT FOUND for voice selection] — [Transform examples (10.1)](https://help.apple.com/logicpro/mac/10.1/en.lproj/lgcp2159199c.html)
- Samplab: MusicTech reports that Apple bought the AI audio-editing startup. Samplab "uses AI to transcribe polyphonic audio into editable MIDI notes while preserving the original timbre" and offered "detection and editing of chords in audio with export as MIDI". The article is undated, and no acquisition date or current product status is given. [PRESS] — [MusicTech](https://musictech.com/news/industry/why-did-apple-buy-ai-music-startup-samplab-and-how-might-this-impact-logic-pro/)

**Steinberg Cubase / Nuendo:**
- Key Editor Select submenu: "Equal Pitch - all Octaves" and "Equal Pitch - same Octave" (both need a single selected note), plus In Loop, Invert and related commands. [DOCS] — [Steinberg help (Nuendo 8)](https://steinberg.help/nuendo/v8/en/cubase_nuendo/topics/midi_editors/midi_editors_note_events_via_select_submenu_selecting_r.html)
- Logical Editor filter targets: Position, Length, Value 1/2/3, Channel, Type, Property, Last Event and Context Variable. [DOCS] — [Filter targets (Nuendo 12)](https://steinberg.help/nuendo/v12/en/cubase_nuendo/topics/logical_editor_transformer_and_input_transformer/logical_editor_filter_targets_r.html)
- Context Variable options [DOCS]:
  - "Highest/Lowest/Average Pitch"
  - "No. of Notes in Chord (Part)"
  - "No. of Voices (Part)"
  - "Position in Chord (Part)"
  - "Note Number in Chord (lowest = 0)"
  - "Position in Chord (Chord Track)"
  - "Voice"
  - "Highest in Chord from at Least n Notes"
  - "Lowest in Chord from at Least n Notes"
  - Source: [Context Variable (Nuendo 12)](https://steinberg.help/nuendo/v12/en/cubase_nuendo/topics/logical_editor_transformer_and_input_transformer/logical_editor_chords_filter_r.html)
- User report, 7 Oct 2023 to 4 Sep 2024 [USERS]: "Highest in Chord" was limited to four-note chords. With five or more notes it picked the fourth note from the bottom. Workarounds were to delete the lowest note repeatedly, or use Score Editor Explode. I did not verify whether this was fixed. — [Steinberg forum](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888)
- VariAudio "Extract MIDI" creates a MIDI part from segmented VariAudio data. Its prerequisites are that segments are correct and pitch and timing edits are done. The page doesn't state whether polyphony is supported. [DOCS] — [Extracting MIDI from Audio (Nuendo 12)](https://steinberg.help/nuendo/v12/en/cubase_nuendo/topics/sample_editor_variaudio/sample_editor_variaudio_midi_extract_from_audio_t.html)
- Steinberg forum, 16–18 Dec 2026 [USERS]:
  - A user calls VariAudio "unnecessarily cumbersome".
  - Replies say audio-to-chord-track analysis ("Create Chord Events") arrived in Cubase 12 and gives chords, not notes. One replier "think[s]" VariAudio is monophonic-only.
  - NeuralNote was recommended.
  - Source: [Steinberg forum](https://forums.steinberg.net/t/midi-conversion-from-audio-made-simpler/1048881)
- Score Editor "Explode" changes the original MIDI data, and its method isn't documented (from earlier notes). — [Steinberg help](https://steinberg.help/nuendo_score/v10/en/cubase_nuendo_score/topics/transcribing_MIDI_recordings/transcribing_midi_recordings_function_explode_t.html)
- **Cubase 16** (Synthtopia, URL dated 4 Nov 2026) [PRESS]:
  - Stem separation into vocals, drums, bass, piano, guitar and other (Pro).
  - Key Editor gains Strum, Stretch Selection and lyrics. Expanded MIDI 2.0 support. New tempo detection.
  - Prices: Pro $599.99, Artist $299.99, Elements $99.99.
  - No audio-to-MIDI or VariAudio changes are mentioned.
  - Source: [Synthtopia](https://synthtopia.com/content/2026/11/04/cubase-16-adds-instrument-layering-spectral-audiowarp-expanded-midi-2-0-support)
- Cubase 15 review (MusicRadar, 3 Jul 2026): stem separation "quick, works quite well, and is free", but it lags dedicated tools. [PRESS] — [MusicRadar](https://www.musicradar.com/music-tech/daws/steinberg-cubase-15-review)

**Fender Studio Pro 8 (formerly Studio One):**
- Sound On Sound, April 2026 (Robin Vincent): Audio > Extract Notes works on polyphonic and monophonic audio, and on full mixes. [PRESS]
  - Output: "all parts land on one track", so the author suggests running Stem Separation first.
  - Sustained notes can produce "ghost notes or false trills".
  - Clean-up: select same-pitch notes and use Merge Events.
  - Extract Drums maps hits to a kit. A score can be generated only if the audio matches the project grid.
  - The author says it is "unclear exactly what role AI is taking".
  - Source: [SOS: Studio Pro Note Extraction](https://www.soundonsound.com/techniques/studio-pro-note-extraction)
- Fender Studio Pro manual, Chord Track (stored copy retrieved 19 Dec 2026) [DOCS]:
  - Detects chords from Instrument Parts or Audio Parts (Audio/Detect Chords, then Extract to Chord Track).
  - Follow Chords modes: Parallel, Narrow, Bass, Scale and Universal.
  - "Chord-detected" audio dropped on an instrument track renders chord note events.
  - Key extraction from audio needs chords "detected via Melodyne first".
  - Caveat: complex sessions "may cause inaccuracies, especially with MIDI files".
  - Source: [Fender Studio Pro manual](https://fenderstudiopromanual.fender.com/en/Content/Arranging_Topics/Chord%20Track.htm)

**Pro Tools (Avid):** Select/Split Notes pitch criteria are "All Notes", "Notes Between" (an upper and lower pitch), "Top" (highest note or notes in each chord) and "Bottom". The page read is the Pro Tools First 12.0 help, and the split-to-tracks options were not on it. [DOCS, old version] — [Avid help](https://apps.avid.com/proToolsFirstHelp/version12.0/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.48.html)

**FL Studio:** NewTone has "Send to piano roll", "Save as MIDI" and "Create Score" ("Convert your vocal parts to synthesizer performances"). The page doesn't say whether it handles polyphony. [DOCS] — [NewTone manual](https://www.image-line.com/support/flstudio_online_manual/html/plugins/Newtone.htm). The FL Studio stem-separation manual page exists ([playlist_stemseparation](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/playlist_stemseparation.htm)) but was not read.

**Bitwig Studio:** the 6.1 release notes are dated 26 Aug 2026. They mention no audio-to-MIDI, stem separation, criteria-based note selection or chord detection. Sampler "automatic pitch analysis" is the nearest item. [NOT FOUND in the 6.1 notes] — [Bitwig 6.1 release notes](https://downloads.bitwig.com/6.1/Release-Notes-6.1.html)

**REAPER:** [NOT FOUND, access]. See the access note at the top. The v6.81 User Guide TOC lists "13.12 Basic Note Selection and Manipulation", "13.31 MIDI Editor Actions" and a Notation Editor chapter. Content not read. — [REAPER User Guide 6.81 PDF](https://dlx.reaper.fm/userguide/ReaperUserGuide681c.pdf)

### Inferences
- The DAW toolkit for part reconstruction is: (a) convert audio to one dense MIDI part, (b) select by pitch range, top or bottom of chord, or equal pitch, (c) cut and paste to new tracks. That is a skyline or range heuristic. It fails exactly where our problem is hard: a melody below sustained accompaniment, voice crossings, inner voices, and transcription ghost notes or false trills that create spurious "chords".
- Cubase's Logical Editor is the most expressive selection engine documented: chord position, note number in chord, and "Voice". But it is rule-based per event, destructive when applied, and has no notion of melodic continuity or example-based matching.
- Stem separation is now standard (Logic, Cubase 16 Pro, Studio Pro, Live, FL). So the usual pipeline begins with stems, which reduces but doesn't remove the need for voice reconstruction within a stem such as piano or guitar.

### Gaps
- REAPER's MIDI editor selection actions and ReaPack scripts could not be verified from cockos.com.
- I didn't read Ableton's MIDI Tools details (Transform/Generate) or the Stem Separation chapter.
- I didn't read Logic's Piano Roll "Select" submenu (Similar or Equal Events). The guide page fetched was the Event List page.
- A search result showed a Live "manual/13" URL, but the page served was Version 12. Whether a Live 13 exists is unverified.
- Pro Tools: only the 12.0 First help was read, not current Pro Tools docs.
- Cubase: I didn't confirm whether the Logical Editor's "Extract" function moves notes to a new track, or whether the four-note limit persists in 15/16.

---

## 4. Transcription and source-separation tools

### Takeaway
Audio-to-MIDI transcription is crowded and improving: NeuralNote v2 (multi-instrument, MuScriptor model) and Klangio Transcription Studio (multi-instrument, MIDI and MusicXML). Independent reviews still find rhythm, meter and dense-mix errors. Tools export MIDI grouped by instrument at best. None of the pages read documents within-instrument voice separation (beyond Klangio's piano hand separation, from earlier notes), pattern-based correction, or musician anchors. Chord apps (Moises, Capo) keep chords in-app or as lead sheets. Demucs is unmaintained.

### Cited Findings
**NeuralNote (DamRsn):**
- v2.0.0 replaces Basic Pitch with MuScriptor, a transformer, adding multi-instrument transcription. Code is Apache-2.0, but "MuScriptor model weights are CC BY-NC 4.0" (non-commercial).
- Builds: Standalone, VST3 and AU for macOS Apple Silicon; Standalone and VST3 for Windows. Intel Mac and Linux need building from source.
- MIDI can be dragged out or saved, "grouped by instrument". Per-instrument MIDI channel selection is on the roadmap.
- The README has no release date.
- [DOCS: README] — [GitHub](https://github.com/DamRsn/NeuralNote) (stored copy retrieved 11 Oct 2026)

**Klangio Transcription Studio:**
- MusicRadar review (Ethan Hein, 7 Jul 2026, updated 10 Jul) [PRESS]:
  - Modes: Multi-Instrument (default), Single-Instrument, Classic, Rock (beta) and Arrangement (beta lead sheet).
  - MIDI and MusicXML export. Piano-roll view and a basic Note Editor.
  - Pro tier: 50 transcriptions a month, £6.67/month billed annually or £16.99 monthly. Clips up to 20 seconds are free.
  - Findings: strong single-instrument pitch, but rhythm fails on swing and rubato, poor drums, and multi-layer recordings are hard. Verdict: "doesn't come close to the accuracy and reliability of a skilled human transcriber".
  - The review doesn't say whether instruments export as separate tracks.
  - Source: [MusicRadar review](https://www.musicradar.com/music-tech/klang-io-promises-to-turn-audio-into-notated-transcriptions-lead-sheets-and-guitar-tabs-but-does-it-actually-work-klang-io-transcription-studio-review)
- Piano2Notes hand separation and MIDI/MusicXML/PDF export (from earlier notes). — [klang.io](https://klang.io/piano2notes)

**Moises:** "AI Chord Detection will remain an in-app feature only for now". The help page is undated and doesn't mention MIDI. [DOCS] — [Moises help](https://help.moises.ai/hc/en-us/articles/17065260809116-Can-I-Export-Chords-or-Sheet-Music-from-the-App)

**Capo (SuperMegaUltraGroovy):**
- "Capo analyzes any song and shows you its chords in seconds": 168 chord types plus inversions, editable, and processed on-device. Mac, iPhone and iPad. Lead sheet export is Mac only.
- The Free Edition can't save or export on Mac. MIDI export is not mentioned.
- © 2026.
- [VENDOR] — [Capo chord detection](https://supermegaultragroovy.com/products/capo/features/get-chords/)

**Transcribe! (Seventh String):**
- Latest is 9.70.3, 14 Oct 2026, on all platforms; 9.70.4 is Linux-only, 19 Oct 2026.
- Has spectrum analysis and, since 8.20, a piano-roll view of "note guesses over time". MIDI export and polyphonic transcription are not mentioned.
- $39 (from earlier notes).
- [DOCS] — [version history](https://seventhstring.com/xscribe/history.html)

**Scaler Detector (Scaler Music):** detects key, scale and chords from audio or MIDI, in real time or from dropped files, and includes "Voice Grouping". "Now totally FREE!" Standalone plus VST/VST3/AU/AAX. No timeline or MIDI chord export is mentioned. [VENDOR] — [scalermusic.com](https://scalermusic.com/products/scaler-detector/)

**Demucs (Meta):**
- "archived by the owner on Jan 1, 2025" and "this repository is not maintained anymore". Bug fixes are only in the github.com/adefossez/demucs fork. MIT licence.
- `htdemucs_6s` adds guitar and piano, but piano "is not working great at the moment".
- [DOCS] — [GitHub](https://github.com/facebookresearch/demucs) (stored copy retrieved 3 Nov 2026)

**From earlier notes, not re-verified:**
- Basic Pitch (Apache-2.0, best "with one instrument at a time").
- AnthemScore ($29–$99).
- Songscription ($9.99–$29.99/mo).
- ScoreCloud (single-instrument audio or MIDI; PRO "Batch MIDI analysis").
- LALAL.AI VST (Feb 2026).
- MusicRadar's Jan 2026 stem test, with Logic first.
- Sources: competitor_database.csv (external archive `music-software-opportunities/data/competitor_database.csv`, unavailable in this checkout)

**Not researched this pass [NOT FOUND]:** Chordify, UVR, Riffstation-like tools and Sononym. No searches were run on them in this pass.

### Inferences
- Transcription front ends now emit "MIDI grouped by instrument" (NeuralNote v2, Klangio multi-instrument, RipX Layers). That raises the baseline quality of the dense MIDI our tool would ingest. But reviewers still report rhythm errors and dense-mix failures, so a downstream reconstruction and repair layer stays needed.
- NeuralNote's model weights are non-commercial (CC BY-NC 4.0). So the most-recommended free plugin cannot be embedded in a commercial product as is. Users can still run it themselves, which makes it a free front end that feeds MIDI into a downstream tool.

### Gaps
- Whether Klangio exports each instrument as its own MIDI track.
- Current Samplab product status after the Apple acquisition.
- Prices for Capo and Chordify. Whether any chord app exports MIDI notes rather than chord symbols.

---

## 5. MIDI tools and notation voice assignment

### Takeaway
Notation programs offer "Explode" (chord notes to staves, top-down) and manual voice moves, not intelligent voice separation. MuseScore's handbook documents that extra notes are "lost". Dorico users (Apr–May 2025) report that Explode is not voice-leading aware. Divisimate splits voices only in real time (from earlier notes). No MIDI utility was found that does offline voice-leading-aware separation of dense MIDI.

### Cited Findings
- **MuseScore 4 Explode** [DOCS]:
  - Chords are assigned one at a time: "the highest note goes to the topmost stave". With more notes than staves, "any extra notes are lost".
  - Voice splitting takes precedence over chord splitting, and the two can't be mixed in one operation.
  - Explode works on whole measures only and always downward, and overwrites the destination staves.
  - Source: [MuseScore handbook](https://handbook.musescore.org/notation/instruments-staves-and-systems/implode-and-explode)
- **Dorico Explode** (forum thread, 28 Apr–1 May 2025, 19 posts) [USERS]:
  - Explode handled some measures but not others with the same rhythm.
  - Workarounds: filter top or bottom notes and move them to other staves.
  - Users note that crossing voices (a Tchaikovsky example) are a hard counterexample, and one says Sibelius's explode works better, though it isn't perfect.
  - No Steinberg staff replied.
  - Source: [Steinberg forum](https://forums.steinberg.net/t/how-smart-is-explode/986668.md)
- **Divisimate 2.1** (posted 4 Aug 2026), $49–$249: real-time splitting to up to 32 ports. A 2020 Sound On Sound review says it is weak on counterpoint (from earlier notes). — [divisimate.com](https://www.divisimate.com/)
- **Scaler 3** ($99) automatic voice leading. **Captain Plugins**: composition assistants, not analysis tools (from earlier notes). — [Plugin Boutique Scaler 3](https://www.pluginboutique.com/meta_products/6414-Scaler-Music-Scaler-3)
- **midisplitter** (Python, Apache-2.0, v26.4.26, 27 Apr 2026): its method is undocumented (from earlier notes). — [PyPI](https://pypi.org/project/midisplitter/)
- **Not researched this pass [NOT FOUND]:** Bome MIDI Translator as a splitter ($84; from earlier notes, routing not offline analysis), Plugin Boutique MIDI splitters, Sibelius explode docs, and Dorico's MIDI Import Options dialog.

### Inferences
- Notation explode tools assume notes already sit in clean chords or voices. Dense transcriptions break that assumption: there are ghost notes and staggered onsets, so "chords" are unstable. Feeding raw transcription MIDI to Explode would scatter notes.

### Gaps
- Sibelius explode documentation, and Dorico 6 "Explode" or "Reduce" documentation for the current version, were not read.

---

## 6. Symbolic search and analysis (query-by-example, pattern search)

### Takeaway
Query-by-example pattern search exists in research toolkits, not in consumer DAWs:
- music21's search module: note-name, rhythm and approximate searches with wildcards.
- Humdrum's themax/theloc thematic search pipeline.

Both need coding or format conversion, and the documentation shows mostly exact matching. In DAWs I found only equal-pitch and criteria filters (Section 3).

### Cited Findings
- **music21 `search.base`** [DOCS]:
  - `noteNameSearch` and `rhythmicSearch` return the starting indices where note names or rhythms match, with `Wildcard` ("Equivalent to the regular expression '.'"). There is also `noteNameRhythmicSearch`.
  - `approximateNoteSearch` ranks other streams by `matchProbability`.
  - `mostCommonMeasureRhythms` counts frequent measure rhythms.
  - `StreamSearcher` takes pluggable algorithms.
  - The docs page shows no version number.
  - Source: [music21 docs](https://music21.org/music21docs/moduleReference/moduleSearchBase.html)
- **Humdrum** (CCARH Humdrum Lab 3, undated) [DOCS]:
  - `tindex` builds a melodic feature index. `themax` searches it by scale degree, pitch name or interval. `theloc` maps hits back to bar numbers.
  - `myank --mark` extracts measures containing matches. `msearch` searches by melodic pitch name.
  - Source: [CCARH wiki](https://wiki.ccarh.org/wiki/Humdrum_Lab_3)
- **Consumer selection features found:**
  - Cubase "Equal Pitch - all Octaves / same Octave".
  - Ableton Find and Select Notes (Pitch, Time, Duration, Count, Condition, Scale, Velocity).
  - Fender Studio Pro "select same-pitch notes, Merge Events" (SOS).
  - Pro Tools Top/Bottom/Notes Between.
  - Sources: see Section 3.
- **Not found in the pages read** [NOT FOUND]:
  - Any DAW or RipX/Melodyne feature that takes a selected note pattern and finds similar occurrences elsewhere (transposed, or tolerant of timing and transcription errors).
  - Pages checked: Ableton Editing MIDI §11.5; Cubase Select submenu and Logical Editor targets; Logic 12 release notes; RipX full changelog and homepage; Melodyne TOC.
  - Sononym, the sample-similarity browser named in the brief, was not researched.

### Inferences
- "Find this pattern again and extract every occurrence" seems to be an unfilled consumer gap. Research libraries offer the primitives, but no musician-facing UI or tolerance to transcription noise was documented. This is a provisional inference: absence in the pages read isn't proof of absence.

### Gaps
- I didn't check whether music21 or Humdrum handle polyphonic (multi-voice) query matching on unvoiced MIDI.
- No consumer MIDI utility with pattern search was found in a targeted search. Only a few searches were run.

---

## 7. Capability matrix for the target workflow (all "not tested")

### Takeaway
No product combines all target capabilities:
- Fast extraction to destination tracks without retiming: RipX Layers and Melodyne Studio, partially.
- Progressive density reduction: RipX Filter Notes, partially.
- Polyphonic destination parts: none intelligent.
- Query-by-example and batch pattern extraction: none consumer; music21 and Humdrum in research.
- Musician-confirmed anchors: not found.
- Non-destructive repair: Melodyne Note Assignment, partially.
- Harmony and rhythm context: chord tracks are common.
- MIDI and MusicXML export: Klangio, and notation apps via MIDI.

### Cited Findings
Legend: D = verified in official docs; V = vendor marketing only; P = press; U = users only; NF = not found in the pages listed above; "—" = not applicable. Sources are in Sections 1–6.

| Capability | Melodyne 5 Studio | RipX DAW PRO 9 | Ableton Live 12 | Cubase/Nuendo | Fender Studio Pro 8 | Logic Pro 12 | Pro Tools | NeuralNote 2 | Klangio TS | MuseScore 4 | music21 |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Polyphonic audio → notes | D (editor/studio) | V/D (changelog) | D (Convert Harmony) | U ("Create Chord Events" chords only; VariAudio poly NF) | P (Extract Notes) | D (Flex Pitch "best with monophonic") | NF | D (README) | P | — | — |
| Notes kept at original timing on export | D ("exact representation") | NF | D (transients; no quantise mentioned) | NF | NF | NF | — | NF | NF | — | — |
| Split into instrument or destination parts | D (studio multitrack copy) | D (Layers; move notes between Layers) | NF | D (Explode, destructive) | P ("all parts land on one track") | D (by channel or pitch only) | D (Select/Split, old docs) | D ("grouped by instrument") | P (multi-instrument) | D (Explode top-down) | — |
| Select by pitch / equal pitch | D (TOC only: "Select Special") | NF | D (Pitch filter, key-track click) | D (Equal Pitch) | P (select same-pitch) | NF (page not read) | D (Notes Between) | NF | NF | NF | D (search) |
| Top/bottom note of chord ("skyline") | NF | NF | NF | D (Highest/Lowest in Chord; U: 4-note limit 2023–24) | NF | NF | D (Top/Bottom) | NF | NF | D (Explode highest to top) | — |
| Query-by-example pattern search | NF | NF | NF | NF | NF | NF | NF | NF | NF | NF | D (noteName/rhythmic/approximate) |
| Batch extraction of repeated patterns | NF | NF | NF | NF | NF | NF | NF | NF | NF | NF | D (primitives only; coding) |
| Density reduction / ghost-note filter | D (deactivate notes, manual) | D (Filter Notes %, 50% on export) | D (Join same-pitch; Chance) | NF (Logical Editor length rules possible, not verified) | P (Merge same-pitch) | NF | NF | NF | NF | — | — |
| Non-destructive correction layer | D (Note Assignment: no audible change; lost on algorithm change) | NF | NF | NF | NF | NF | NF | NF | NF | NF | — |
| Musician-confirmed anchors | NF | NF | NF | NF | NF | NF | NF | NF | NF | NF | NF |
| Harmony context | D (Chord Track, lead sheet MIDI) | D (scale detect; chord progressions) | NF | U (chord track from audio) / D (Position in Chord (Chord Track)) | D (Chord Track) | D (Chord ID) | NF | NF | P (Arrangement mode) | — | — |
| MIDI export | D (assistant and up) | D (Detailed/Simple) | — (native) | — | — | — | — | D | P | — | — |
| MusicXML export | NF | NF | — | — | NF | NF | — | NF | P | — | — |
| Price (USD) | $699 list | $198 ($99 base) | not checked | Pro 16 $599.99 | not re-checked | not checked | not checked | free (weights non-commercial) | £6.67–£16.99/mo | free | free |

### Inferences
- The two cells no one fills are query-by-example or batch pattern extraction for musicians, and musician-confirmed anchors. That holds across every product read.
- Polyphonic destination parts with voice-leading awareness are also unfilled. Every documented split is by instrument (AI), pitch range, channel or chord rank.

### Gaps
- Several "NF" cells reflect pages not read (Logic Piano Roll Select menu, REAPER, Ableton MIDI Tools), not confirmed absence.

---

## 8. Workflow comparisons for four representative tasks (steps from documentation; not tested)

### Takeaway
1. **Melody and accompaniment.** Partly solved by skyline selection (Cubase, Pro Tools) or RipX Layer reassignment. It breaks when the melody isn't the top voice or ghost notes form false chords.
2. **Repeated bass patterns.** Bass isolation is easy with stems plus a lowest-note selection. "Find every repeat" has no consumer tool and needs music21 or Humdrum code.
3. **Polyphonic accompaniment track.** Not solved well. Explode and range splits drop or scatter notes, and RipX and Melodyne need manual note-by-note moves.
4. **Recurring transcription defects.** Handled per note (Melodyne, RipX) or by blunt global rules (Filter Notes %, Logical Editor presets). There is no documented "fix this defect everywhere it recurs" with confirmation.

### Cited Findings and step lists (each step's documentation is cited in Sections 1–6)

**Task 1: Extract melody and accompaniment from a dense transcription**
- *Best existing path A, from dense MIDI in Cubase Pro:*
  1. Open the part in the Logical Editor.
  2. Filter Context Variable "Highest in Chord from at Least n Notes" (or "Note Number in Chord" or "Voice"), then Select.
  3. Cut and paste to a new track for the melody. The remainder is the accompaniment.
  4. Fix errors by hand.
  - Caveat [USERS]: a four-note limit was reported in 2023–24.
  - Sources: [Context Variable](https://steinberg.help/nuendo/v12/en/cubase_nuendo/topics/logical_editor_transformer_and_input_transformer/logical_editor_chords_filter_r.html); [forum](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888)
- *Path B, Pro Tools:* Select/Split Notes "Top" splits the highest note of each chord. — [Avid](https://apps.avid.com/proToolsFirstHelp/version12.0/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.48.html)
- *Path C, from audio:*
  1. Rip in RipX.
  2. Move melody notes to their own Layer by hand.
  3. Apply Filter Notes.
  4. Export that Layer as MIDI.
  - Alternatively, use Melodyne editor or studio: correct in Note Assignment, copy notes between tracks (studio), and Save as MIDI.
  - Sources: [RipX tutorial](https://hitnmix.com/?p=8386); [Melodyne](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)
- *Solved well?* Partly. "Highest note" equals the melody only when the melody is always on top. Reassigning notes in RipX is manual.

**Task 2: Recover repeated bass patterns**
- *Path:*
  1. Separate a bass stem (Logic Stem Splitter, Cubase 16 Pro, Studio Pro, RipX), or select "Lowest in Chord" (Cubase) or "Bottom" (Pro Tools) on dense MIDI.
  2. Convert to MIDI (Live Convert Melody or Harmony, Studio Pro Extract Notes, NeuralNote).
  3. In Live, use Find and Select Notes with Pitch and Time filters, or in Cubase "Equal Pitch", to select occurrences of one pitch.
  4. Copy a clean bar and paste it over the repeats by hand.
- *Query-by-example alternative (research):* encode the bass line in music21 and run `noteNameRhythmicSearch` or `approximateNoteSearch` with a hand-picked bar as the query. Or use Humdrum `themax` / `theloc` / `myank --mark`. Both need code or format conversion. — [music21](https://music21.org/music21docs/moduleReference/moduleSearchBase.html); [Humdrum Lab 3](https://wiki.ccarh.org/wiki/Humdrum_Lab_3)
- *Solved well?* No consumer tool finds and extracts every recurrence of a user-chosen pattern. Equal-pitch selection selects single pitches, not patterns.

**Task 3: Reconstruct a polyphonic accompaniment track**
- *Path A, notation:* import MIDI, then MuseScore Explode (top-down; extra notes "lost"; whole measures) or Dorico Explode (users report it isn't voice-leading aware). — [MuseScore](https://handbook.musescore.org/notation/instruments-staves-and-systems/implode-and-explode); [Dorico forum](https://forums.steinberg.net/t/how-smart-is-explode/986668.md)
- *Path B, DAW:* split by pitch range (Pro Tools "Notes Between"; Live Pitch filter; Logic "by Note Pitch", which gives one region per note number) into accompaniment versus melody or bass ranges. Then delete stray notes by hand.
- *Path C, from audio:* Klangio Multi-Instrument or NeuralNote v2 gives MIDI grouped by instrument (piano and guitar stay polyphonic). Then clean up in a DAW. RipX Layers likewise.
- *Solved well?* No. Every documented method splits by range, rank or instrument. None keeps a coherent polyphonic part (sustains, inner voices, crossing) or reconstructs voicings across a passage.

**Task 4: Correct recurring transcription defects (octave errors, overtone ghosts, false trills, split sustains)**
- *Melodyne:* in Note Assignment Mode, deactivate ghost notes, activate missed potential notes, fix separations, and use "Separate Notes as Trills". This is manual and per source, and all edits are lost if the algorithm changes. — [Melodyne](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)
- *RipX:* Filter Notes by percentage (also auto-applied at 50% on MIDI export), the Harmonic Editor (PRO) and manual deletion. — [changelog](https://hitnmix.com/?p=6938)
- *DAW MIDI:* Studio Pro, select same-pitch notes and Merge Events, for split sustains or false trills [PRESS]. Live: Join same-pitch notes [DOCS]. Cubase: Logical Editor presets by Length or Position, for batch deletion of short notes. That preset is inferred from the documented filter targets, and no specific preset was read.
- *Solved well?* Partly. Global thresholds also remove legitimate quiet notes. Per-note fixes don't generalise. No tool documented "teach a correction once, review and apply to similar cases", or keeps corrections as a reversible layer over the transcription. Melodyne's mode is the only documented separate correction layer, and it is tied to its own analysis.

### Inferences
- The best current combination for a musician is probably: stems (DAW) → transcription (Klangio, NeuralNote, RipX or Melodyne) → manual cleanup in a DAW with skyline or range selection → Explode in notation. This takes several tools, mostly manual steps, destructive edits, and cost from free to about $700+. That supports a niche for one tool that does reduction, pattern-aware extraction and anchored repair on the MIDI. This is an inference from documented workflows, not a measured user need.
- The most direct competitive threat is RipX adding symbolic voice tools, since it already has Layers, MIDI import and export, and scripting. Next is Melodyne adding MIDI import. Neither has announced this; it is speculation.

### Gaps
- No workflow was timed or tested, and no user reports measured how long these workflows take.
- REAPER-based workflows (ReaScripts) could not be documented, because of access.
