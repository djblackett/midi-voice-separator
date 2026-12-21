# Interaction patterns from audio-analysis, transcription, spectral-editing, CAC and non-musical expert tools, for a MIDI reconstruction / voice-separation editor

Scope note: this is research from documentation and reviews only. No software was installed or run, so **nothing here was directly tested**. Each behaviour is tagged with one of these evidence classes:
- **VERIFIED-DOC**: read this session in official documentation.
- **VERIFIED-SOURCE**: read in source code. None reached this level, because no source code was read.
- **PRACTITIONER-REPORT**: a review or forum post.
- **INFERRED**: my own reasoning, or background knowledge **not confirmed this session**.

Several official sites refused automated fetching: docs.blender.org (robots disallowed), the HAL bach paper (bot wall) and the Tony preprint PDF (robots unreachable). Everything that would have come from those is tagged INFERRED and listed in Gaps.

Target editor (from the brief): dense polyphonic MIDI coming out of audio-to-MIDI. A musician extracts notes into parts and selects by duration or pitch. Playback can be limited to the selection or exclude it, and there is find-similar. Planned for later: waveform/spectrogram alignment and correcting the transcription against the audio.

---

## Q1. Audio-analysis, transcription and spectral-editing tools (Melodyne, Sonic Visualiser/Tony, RX, SpectraLayers, RipX and others): which concrete interaction mechanics exist?

### Takeaway
The closest model is Melodyne's **Note Assignment Mode**. It is an explicit, visibly distinct mode for *correcting detection* that is separate from *editing the music*. In it, edits change only the interpretation, never the sound. Hollow "potential notes" sit beside active notes and can be toggled with a double-click, and hovering shows the overtone series. Spectral editors (RX, SpectraLayers) add **find-similar with a single similarity threshold plus Next/Previous/All stepping**. SpectraLayers also has **harmonic-series selection with Replace/Add/Subtract/Intersect modifiers**. Tony adds **alternative pitch-track candidates** and **sonification of the estimate alongside the original audio**.

### Cited Findings

**Melodyne 5 (Celemony): Note Assignment Mode** (VERIFIED-DOC)
- How to enter it: select a note, then click the wrench icon next to the Note Editor toolbox. "The background changes color", and the blob icon returns you to Edit Mode. — [Celemony: Note Assignment Mode](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)
- What it is for: "Bringing what you see into line with what you hear." The mode "applies invariably to all the notes of" an audio source, so its scope is per source. — [same](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)
- Assignment and editing are kept apart: "None of the changes you make has any audible effect on the notes themselves." In this mode "what you see and hear is the original state of the audio source", and earlier edits are ignored. If you change the detection algorithm, a re-analysis runs and "all editing that has been performed on the notes previously is lost." — [same](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)
- Note types: **active** notes (detected fundamentals); **potential** notes (hollow silhouettes, shown only in this mode and only with the Melodic/Polyphonic algorithms); and **silent** notes (rests that have a length but no pitch, and move with the note to their left). The doc says activating or deactivating potential notes "you can only do in Note Assignment Mode." — [same](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)
- The Main Tool in this mode changes with **where on the blob you click**: the lower part acts as the Activation Tool and the upper part as the Note Separation Tool. — [Celemony: Tools for note assignment](https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live)
- Activation Tool: hovering over a blob "shows its overtone series in the background". Double-clicking a silhouette activates it **and deactivates the vertically aligned solid blob**, so the pitch slot is swapped. Double-clicking a solid blob leaves a silent note, and double-clicking that silent note restores the original. Dragging a blob to another pitch "will snap to" a plausible pitch or "return to its original position". Alt+double-click recalculates the pitch centre. — [same](https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live)
- Note Separation Tool: double-click to set or remove a separation, or drag one in time. Its context menu includes "Separate Note", "Reseparate Notes at Starting Point Lines", "Separate Notes as Trill" and "Reset Separations Based on the Selected Grid". A Separation Type tool toggles each separation between hard and soft, and a Starting Point tool marks or unmarks starting points. — [same](https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live)
- Playback: Space plays and pauses. **Holding Alt confines playback to the current selection**, and Alt+double-click in the Time Ruler does the same. When stopped, **the arrow keys step through blobs and the selected blob sounds**. Dragging in the Time Ruler while stopped scrubs. — [Celemony: Playback, navigation, zooming](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live)
- The **Editing Mix Fader** (Studio) is a continuous solo/context balance. All the way left "you will hear only the notes corresponding to the colored blobs". Moving it towards the centre brings in the grey reference blobs (other tracks), and all the way right plays every track. — [same](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live)
- Zoom: Cmd+Alt+drag zooms either axis. Cmd+Alt+double-click zooms to the blob or selection, and double-clicking the background restores the previous zoom. Double-clicking the scroller centre fits all blobs. The doc contradicts itself: the body text says Cmd+Shift+double-click. Selecting notes suspends auto-scroll. — [same](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live)
- I found no Melodyne doc for a dedicated "play only selected notes" command in the sense of selected *notes* rather than the selected time range, or for "Compare/bypass", spring-loaded tools, macros or select-by-scale. Alt-confined playback is described only as limited "to the current selection". — searched the [Celemony help center](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live); see Gaps.

**Sonic Visualiser and Tony (QMUL)** (VERIFIED-DOC / secondary)
- In Sonic Visualiser, visual representations "can be layered on top of one another, along with annotation layers". Annotations (instants, notes, regions, text) can be added by hand or generated by Vamp plug-ins. — [Digital Audio Processing Tools for Music Corpus Studies (arXiv 2111.03895), §3.1](https://arxiv.org/pdf/2111.03895)
- Tony is built on the Sonic Visualiser code base. Annotation is "easier and more straightforward in Tony, with everything in a single pane". Note segmentation and pitch estimation run automatically, with menu options for "unbiased timing", penalising soft pitches, high onset sensitivity and dropping short notes. Corrections are create, split, delete and merge. Tony shows the waveform, spectrogram, F0 trace and notes, and it **sonifies the F0 trace and notes, alone or alongside the original waveform**. — [arXiv 2111.03895](https://arxiv.org/pdf/2111.03895)
- Tony's official page lists "alternative pitch track selection", an octave shift, and easy note split, merge and deletion. It says playing pitches and notes alongside the recording helps users spot extraction errors. — [sonicvisualiser.org/tony](https://sonicvisualiser.org/tony)
- From the slides: pitch-track correction means "remove pitches, choose alternative pitch candidates", and **notes adjust automatically to the corrected pitch track**, so fixing one layer re-derives the dependent layer. Sonification is there "for immediate feedback". The slides also cite a separate project in which music students spent about **10 minutes per minute of singing** on annotation. The slides do not say whether that figure was with Tony. — [Mauch, Tony slides (SEMPRE)](https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf)
- The efficiency study is cited as M. Mauch, C. Cannam, R. Bittner, G. Fazekas, J. Salamon, J. Dai, J. Bello and S. Dixon, "Computer-aided Melody Note Transcription Using the Tony Software: Accuracy and Efficiency", TENOR 2015. Its preprint is listed at code.soundsoftware.ac.uk/attachments/download/1423/tony-paper_preprint.pdf, which could not be fetched. — [soundsoftware publication 147](https://code.soundsoftware.ac.uk/publications/147)

**iZotope RX: Find Similar** (VERIFIED-DOC)
- It "takes your selection and finds all related instances of that audio event." There is one **SIMILARITY** control: "The higher the value, the more similar an event must be to the original event selection for it to be detected." The buttons are **FIND NEXT**, **FIND PREVIOUS** and **FIND ALL**. The doc does not say how found instances are displayed or applied. — [iZotope RX 6 docs: Find Similar](https://downloads.izotope.com/docs/rx6/43-find-similar/index.html)

**Steinberg SpectraLayers** (VERIFIED-DOC)
- Select › Select Similar… matches "similar patterns based on spectral content". The **Match Tonal / Match Transient / Match Noise / Match Power** checkboxes act as separate matching criteria. Similarity is a percentage: "100% must be a perfect match, anything below allows a certain tolerance". The commands are Select Next, Select Previous and Select All. Sample All Layers widens the search. **Select Next Similar / Select Previous Similar reuse "the last ones used in the Select Similar… dialog"**, which makes them repeatable without the dialog. — [SpectraLayers 8: Selecting Similar Patterns](https://download.steinberg.net/downloads_software/SpectraLayers_8/help/Pro/_selecting_similar_patterns.html)
- The Harmonics Selection tool works by clicking and dragging "over a frequency to start selecting", then dragging up or down to a harmonic so the whole series is selected and tracked over time. It has the modes Replace; Add (Shift); Subtract (Alt); Intersect (Shift+Alt). Settings are Thickness, Tolerance ("Max power drop in decibel"), Max Harmonics and Sample All Layers. The doc's tip is to start from the 2nd–4th harmonic if it is more visible than the fundamental. — [SpectraLayers 13: Harmonics Selection](https://download.steinberg.net/downloads_software/SpectraLayers_13/help/Pro/_harmonics_selection.html)

**RipX (Hit'n'Mix)** (PRACTITIONER-REPORT)
- Pitched material is shown as coloured blobs that "animate as the playhead passes them", with no continuous scrolling. Unpitched material sits in a strip at the bottom. Notes can be selected, moved and reassigned singly, in groups or as whole parts, using pointer and scalpel tools. A Harmonics Editor shows a time × harmonic-number heat map with Photoshop-like tools. Detected instruments can be soloed or muted. — [Sound On Sound review: RipX DeepAudio](https://www.soundonsound.com/reviews/hitnmix-ripx-deepaudio)
- Cleanup pain point: moving misattributed notes (vocal fragments detected as piano) "might be easier if the piano notes were still visible and selectable while the vocal is soloed". **Muting hides the blobs**, and the processing sliders are "frustratingly unresponsive". — [same](https://www.soundonsound.com/reviews/hitnmix-ripx-deepaudio)

### Inferences
- **Two-mode separation, "fix the detection" vs "edit the music" (Melodyne): MODIFY.** A reconstruction editor needs the distinction, because changing which note an overtone is assigned to is not the same act as re-voicing. But Melodyne's version has a destructive edge: re-analysis discards all edits. The editor should store detection corrections as a separate, replayable layer of operations on note ids, so re-analysis can re-apply them. That fits the project's earlier finding that shared claims on note ids beat separate tools (MEMORY: Dec 20 symbolic-engine research). The visibly different background colour for the mode is worth keeping (ADOPT) as a defence against mode errors.
- **Potential/hollow candidate notes beside active notes, with a double-click swap that deactivates the vertically aligned competitor: ADOPT** for octave and overtone errors in audio-derived MIDI. The equivalent here is "ghost" candidate pitches at ±12/±19/±24 semitones (INFERRED mapping). One gesture both promotes the candidate and demotes the current note, so the user cannot end up with duplicates.
- **Hover shows the overtone series of the note under the pointer: ADOPT.** It is directly useful for spotting spurious harmonic notes in dense MIDI. Offer it as a selector too: "select notes that are partials of this note", which combines SpectraLayers' harmonic selection with Melodyne's hover (INFERRED design).
- **Region-dependent tool (lower half of blob = activate, upper = separate): REJECT for the primary tool.** It is hard to discover and error-prone at small zoom levels. Use explicit modifiers or tool keys instead.
- **Arrow-key stepping that sounds each selected note: ADOPT.** It is the fastest way to audition notes one at a time.
- **Editing Mix Fader (continuous balance between the focused part and reference context): ADOPT and extend.** One control covering "selection only ↔ selection + context ↔ everything". Exclude-selection playback becomes the mirror-image setting. Tony's "estimate vs original audio" sonification is the same idea on another axis, so a second fader for MIDI ↔ source audio (INFERRED).
- **Find Similar with one similarity value plus Next/Prev/All, and repeat-last-parameters without the dialog (RX, SpectraLayers): ADOPT.** For MIDI, offer explicit feature checkboxes as SpectraLayers does: interval contour, rhythm, absolute pitch, velocity, duration. A single opaque score is not enough, because a musician needs to know *why* things matched.
- **Replace/Add/Subtract/Intersect via Shift/Alt/Shift+Alt on every selector (SpectraLayers, the image editors): ADOPT** as a universal convention.
- **Solo that hides other material (RipX): REJECT.** Solo should affect audio only. Non-soloed notes stay visible, dimmed and still selectable, so they can be moved into the soloed part.
- **Tony's dependent-layer auto-update (correcting the pitch track re-derives the notes): MODIFY.** When spectrogram alignment arrives, a correction to onset or pitch evidence could re-propose note boundaries. Show the change as a preview rather than applying it silently.

### Gaps
- Tony's accuracy and efficiency numbers (Mauch et al. 2015) are unverified this session, because the preprint could not be fetched. Fill them in from the paper before citing figures.
- I found no documentation for Melodyne macros, "Compare", spring-loaded tool modifiers, select-by-pitch/scale, multitrack note-editing details, the Sound Editor, or a note-wise (as opposed to time-wise) "play selected notes". These need to be checked in the Melodyne 5 PDF manuals ([Studio 5 PDF](https://helpcenter.celemony.com/M5/pdf/melodyneStudio5/en?env=live)), which I did not read.
- Not researched this session for lack of budget: Praat (TextGrid, selecting and playing intervals), Audacity (spectral selection, label tracks), Adobe Audition, AnthemScore, Klangio, ScoreCloud, and the cleanup after Ableton/Logic audio-to-MIDI. I found nothing about Sonic Visualiser's keyboard shortcuts or its per-layer playback gain.
- RX instance selection, the lasso and magic wand, and "select by harmonic" were not documented in the pages fetched.

---

## Q2. Computer-assisted composition environments (OpenMusic, bach for Max, MaxScore): how do they combine programming and score editing?

### Takeaway
Little was verified this session, because the bach paper on HAL sat behind a bot wall. What follows is background knowledge, tagged INFERRED.

### Cited Findings
- The bach project's discussion venue is the IRCAM forum category "bach: Computer-aided composition in Max". — [IRCAM forum](https://discussion.forum.ircam.fr/c/bach-computer-aided-composition-in-max)
- The academic description is "A Max Library for Musical Notation and Computer-Aided Composition" (HAL hal-01264453), but its content was not retrieved because of the bot wall. — [HAL record](https://hal.archives-ouvertes.fr/hal-01264453)

### Inferences
- INFERRED from background knowledge, not verified: bach.roll and bach.score are Max objects that are both editable notation and live data. They notify the patch of edits and can be queried or changed by messages, so an algorithm and hand editing act on the same object in real time. OpenMusic instead evaluates patches on demand, with "eval" producing a score object. **Judgement: MODIFY.** A full visual-programming surface is out of scope. The transferable idea is a **scriptable selection/query layer**: a saved selector such as "notes ≥ 1/8 note AND pitch in C4–G5 AND not assigned" that re-evaluates incrementally as the data changes. This is effectively a dynamic query (see Q3).
- **Per-note metadata "slots" (INFERRED bach concept): ADOPT** as the place to keep detection confidence, source-audio onset error and voice assignment. Each would be a field that can be selected and filtered.

### Gaps
- Verified behaviour of bach.roll selection, inspector and notification, OpenMusic's evaluation model, and MaxScore. A human should read the bach documentation directly.

---

## Q3. Non-musical expert applications: which selection, mode, history and filtering patterns transfer?

### Takeaway
The strongest transferable model is **selection as a first-class, composable object**. Kakoune/Helix make it a list of selections that can be filtered (keep or remove matches), split, rotated, saved to a register and combined with set operators. Image editors make it something with add/subtract/intersect modifiers and saved channels. Ahlberg & Shneiderman's dynamic queries make it something that responds live to filter sliders. Video editing contributes a cautionary case: the magnetic timeline, an "automatic relationship" model that splits practitioners.

### Cited Findings

**Kakoune / Helix: selection-first editing** (VERIFIED-DOC)
- Kakoune: `<a-k>` "keep selections that match the given regex"; `<a-K>` "clear selections that match the given regex"; `$` "pipe each selection to the given shell command and keep the ones for which the shell returned 0"; `s` "create a selection for each match of the given regex"; `S` "split selections with the given regex"; `<a-s>` "split selections on line boundaries"; `C` / `<a-C>` duplicate selections onto the following or preceding lines; `)` / `(` rotate the main selection. "Generally, a movement on its own will move each selection to cover the text moved over", and Shift extends instead. — [Kakoune keys.asciidoc](https://raw.githubusercontent.com/mawww/kakoune/master/doc/pages/keys.asciidoc)
- Kakoune's `.` repeats the "last insert mode change (i, a, or c, including the inserted text)". It is narrower than Vim's dot. — [same](https://raw.githubusercontent.com/mawww/kakoune/master/doc/pages/keys.asciidoc)
- Kakoune selection combination: `Z` saves selections to the `^` register. `<a-z>` plus an operator combines the saved and current selections: `a` append, `u` union, `i` intersection, `<`/`>` leftmost or rightmost, `+`/`-` longer or shorter. It works pairwise, the lists must be the same length except for append, and otherwise it is an error. — [Kakoune wiki: Selections combinations](https://www.github.com/mawww/kakoune/wiki/Selections-combinations)
- Helix: `s` select_regex, `S` split_selection, `K` keep_selections, `Alt-K` remove_selections, `;` collapse, `(`/`)` rotate the main selection, `Alt-(`/`Alt-)` rotate selection contents, `C` copy selection onto the next line, `Alt-minus` merge selections. — [Helix keymap](https://docs.helix-editor.com/keymap.html)

**Dynamic queries / visual information seeking** (VERIFIED-DOC, abstract only)
- Ahlberg & Shneiderman (CHI '94) define visual information seeking by "rapid filtering, progressive refinement of search parameters, continuous reformulation of goals, and visual scanning to identify results". It rests on three principles: dynamic query filters (sliders, buttons), starfield displays, and **tight coupling**, which "interrelat[es] query components to preserve display invariants" and puts "an emphasis on using search output to foster search input". FilmFinder is the demonstration. — [Ahlberg & Shneiderman 1994 (UMD PDF, abstract)](https://www.cs.umd.edu/~ben/papers/Ahlberg1994Visual.pdf)
- The abstract has no empirical comparison figures. — [same](https://www.cs.umd.edu/~ben/papers/Ahlberg1994Visual.pdf)

**Video editing: magnetic timeline** (PRACTITIONER-REPORT)
- Praise: "The timeline is a winner", and J- and L-cuts got faster (Alban Egger). Positioning clips relative to each other "just makes more sense" (Chris Kenny). — [Creative COW: magnetic timeline opinion poll](https://creativecow.net/forums/thread/magnetic-timeline-opinion-poll/)
- Complaints: "It isn't at all intuitive for anyone used to the old timeline" (Andrew Richards). Wariness of "an interface that is trying to anticipate where I want things" (James Witker). "The concept of the magnetic timeline is an A, the implementation is a C" (Jean-françois Robichaud). Deleting a primary-storyline clip also removed its connected clips, which was later fixed. — [same](https://creativecow.net/forums/thread/magnetic-timeline-opinion-poll/)

### Inferences
- **Selection as a list that can be filtered and split (Kakoune/Helix `s`/`S`/`<a-k>`/`<a-K>`): ADOPT, with musical predicates replacing regex.** The editor's main loop becomes: select a rough region → keep notes with duration ≥ X → remove notes whose pitch is below Y → split by onset cluster → act. The brief's "selection by duration/pitch" becomes composable keep and remove filters, applied in sequence to the current selection. A one-line visible history of what was done would avoid hidden state (INFERRED design).
- **Saved selections with set-combine (Kakoune `Z`/`<a-z>`; image editors' saved selection channels, INFERRED for Photoshop): ADOPT.** Saved, named selections ("possible melody", "bass candidates") that combine by union, intersection and difference. Kakoune's pairwise semantics are a text-specific oddity, so for note sets use plain set semantics (**MODIFY**).
- **Dynamic queries with tight coupling: ADOPT** for the duration and pitch selectors. Range sliders (duration, pitch, velocity, detection confidence) update the highlighted selection live, and the user can turn the result straight into a part ("search output fosters search input"). A small duration histogram or pitch × duration scatter (a "starfield") with brushing is the natural visual (INFERRED design).
- **Magnetic timeline / automatic relationships: REJECT as the default.** Automatically re-flowing notes or parts when something is deleted is exactly the "interface that anticipates" problem. Extraction into parts should never shift timing. Relationships (such as "this note belongs with that chord") can be shown without being enforced.
- The following are INFERRED from background knowledge and were not verified this session (Blender docs refused automated access). Each is listed with its judgement:
  - Blender "Adjust Last Operation" (F9): a panel to change the parameters of the operation just performed. **ADOPT** for threshold-based operations such as "split by duration ≥ X" or "find similar at 80%".
  - F3 operator search / command palette (VS Code, Sublime). **ADOPT** for discoverability.
  - Hide/isolate (H / Alt-H, local view). **ADOPT**, as "hide assigned notes" and "isolate selection".
  - Typed axis constraints in modal G/S/R. **MODIFY**: allow time-only or pitch-only drags with a modifier key.
  - Pie menus. **REJECT** for v1 on cost grounds.
  - Vim's operator+motion grammar and dot-repeat. **MODIFY**: keep "repeat last action on a new selection", but reject a modal grammar as the default.
  - Photoshop/GIMP Magic Wand tolerance, Select Similar and Grow. **ADOPT**: "grow selection to notes within N ms / N semitones".
  - Quick Mask. **REJECT**.
  - Parametric history timeline with rollback (SolidWorks/Fusion). **MODIFY**: an operations list per part, not full rollback.
  - Lightroom virtual copies / before-after compare. **ADOPT**: compare a part arrangement with the raw transcription.
  - ParaView and Tableau linked brushing. **ADOPT**: a selection in the piano roll highlights the same notes in the score and spectrogram views.
  - JKL shuttle. **ADOPT** for transport.
  - Ripple and roll trim mode errors. **REJECT** implicit ripple.

### Gaps
- Official-doc verification is still needed for Blender (Adjust Last Operation, select similar/linked, local view, keymap), Photoshop/GIMP/Affinity selection commands, Lightroom, SolidWorks/Fusion timeline rollback, Rhino aliases, Vim (vimhelp), VS Code multi-cursor, ParaView, Tableau/Spotfire, crossfilter, and Premiere/Resolve trim modes. docs.blender.org refused automated fetching.
- The empirical results of Ahlberg & Shneiderman (and of the related 1992 dynamic-queries study) were not retrieved, because only the abstract was accessible.

---

## Q4. Recurring practitioner complaints about these patterns

### Takeaway
Two failure themes were verified. The first is **hidden or destroyed context**: RipX solo hides the other notes, and Melodyne re-analysis wipes edits. The second is **automation that anticipates the user**: the FCP magnetic timeline. Mode-error complaints about Blender and Vim, and complaints about the tedium of Melodyne note assignment, were not verified this session.

### Cited Findings
- RipX: muted or soloed instruments hide their blobs, which makes moving notes between layers harder. The sliders are "frustratingly unresponsive". — [Sound On Sound RipX review](https://www.soundonsound.com/reviews/hitnmix-ripx-deepaudio)
- Melodyne: changing the algorithm means "all editing that has been performed on the notes previously is lost". This is a documented behaviour, not a forum complaint. — [Celemony Note Assignment Mode](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)
- FCP X magnetic timeline: unintuitive for track-based editors, too much anticipation, deletion side effects. — [Creative COW poll](https://creativecow.net/forums/thread/magnetic-timeline-opinion-poll/)

### Inferences
- Design rules for the editor, drawn from these complaints:
  1. Never hide notes as a side effect of solo or mute.
  2. Never discard corrections when re-analysing. Store them as operations on stable note ids.
  3. Never move notes in time as a side effect of reassigning them.
  4. Make every mode visually loud, like Melodyne's background colour change.
  5. Keep controls responsive (live preview under ~100 ms; INFERRED target, not sourced).

### Gaps
- Sourced forum quotes on Blender and Vim mode errors, on the tedium of Melodyne note assignment on dense polyphony, and on audio-to-MIDI cleanup pain in Ableton and Logic. None was searched this session for lack of budget.

---

## Summary catalogue (pattern → source → evidence → judgement)

| # | Pattern | Source | Evidence | Judgement |
|---|---|---|---|---|
| 1 | Separate "detection correction" mode, no audible effect, visibly different background | Melodyne NA Mode | VERIFIED-DOC | MODIFY (keep corrections across re-analysis) |
| 2 | Hollow candidate notes; double-click swaps with the vertically aligned note | Melodyne Activation Tool | VERIFIED-DOC | ADOPT |
| 3 | Hover shows the overtone series | Melodyne | VERIFIED-DOC | ADOPT (+ "select partials of this note") |
| 4 | Click position on the blob picks the tool | Melodyne Main Tool | VERIFIED-DOC | REJECT |
| 5 | Alt+play confines playback to the selection | Melodyne | VERIFIED-DOC | ADOPT (+ exclude-selection mirror) |
| 6 | Arrow keys step through notes and sound each one | Melodyne | VERIFIED-DOC | ADOPT |
| 7 | Continuous focus ↔ context playback fader | Melodyne Editing Mix Fader | VERIFIED-DOC | ADOPT |
| 8 | Sonify the estimate alongside the original audio | Tony | VERIFIED-DOC (secondary) | ADOPT (MIDI ↔ audio balance) |
| 9 | Alternative pitch candidates; dependent notes re-derive | Tony | VERIFIED-DOC (slides) | MODIFY (preview, don't auto-apply) |
| 10 | Find Similar: one threshold, Next/Prev/All | RX | VERIFIED-DOC | ADOPT |
| 11 | Select Similar with feature checkboxes; repeat with last parameters | SpectraLayers | VERIFIED-DOC | ADOPT |
| 12 | Harmonic-series selection; Replace/Add(Shift)/Subtract(Alt)/Intersect(Shift+Alt) | SpectraLayers | VERIFIED-DOC | ADOPT |
| 13 | Solo hides other material | RipX | PRACTITIONER-REPORT | REJECT |
| 14 | Keep/remove selections by predicate; split selections | Kakoune/Helix | VERIFIED-DOC | ADOPT (musical predicates) |
| 15 | Save selection to a register; combine with set operators | Kakoune | VERIFIED-DOC | MODIFY (plain set semantics, named) |
| 16 | Dynamic query sliders, tight coupling, output→input | Ahlberg & Shneiderman | VERIFIED-DOC (abstract) | ADOPT |
| 17 | Magnetic / auto-relational timeline | FCP X | PRACTITIONER-REPORT | REJECT as default |
| 18 | Adjust Last Operation, operator search, hide/isolate | Blender | INFERRED (docs not fetched) | ADOPT (verify) |
| 19 | Scriptable notation object with edit notification | bach | INFERRED | MODIFY (saved live selectors) |
