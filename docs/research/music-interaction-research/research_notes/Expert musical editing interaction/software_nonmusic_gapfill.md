# Gap-fill: interaction patterns from non-musical expert software and audio tools, for a MIDI reconstruction / voice-separation editor

This file adds to `software_analysis_and_nonmusic_patterns.md` (the "earlier note") and does not repeat it. Where the earlier note tagged a pattern INFERRED, this file says whether it is now verified.

**Evidence tags.**
- **VERIFIED-DOC**: read this session in official documentation (link + section).
- **VERIFIED-SOURCE**: read in source code this session. The only case is Blender's default keymap file, read from the GitHub mirror of the Blender source.
- **PRACTITIONER-REPORT**: a review, tutorial or forum post (poster and date given).
- **INFERRED**: my reasoning, or background knowledge not confirmed this session.

**Nothing was installed or run, so no behaviour here was directly tested.** Page text came through a fetch tool that summarises, so short quotes are as that tool returned them and should be spot-checked before publication.

**Access limits this session.** docs.blender.org refuses automated fetches (robots), and no GitHub mirror of the Blender manual source exists at blender/blender-manual. The Photoshop "Color Range" helpx page returned only navigation. The Tony full-text PDF on Zenodo came back as binary. vimhelp.org, cs.umd.edu and zenodo.org were refused by this session's network for shell downloads, but WebFetch could read vimhelp and the UMD PDF.

---

## Q1. Image editors: Photoshop, GIMP and Lightroom selection, history and non-destructive models

### Takeaway
One part of the Photoshop selection model is verified: the universal **Shift = add, Alt/Option = subtract, Shift+Alt = intersect** convention, which also has Options-bar buttons. This independently confirms the convention the earlier note took from SpectraLayers. Lightroom Classic shows three distinct "keep an alternative" mechanisms: **History** (automatic steps), **Snapshots** (named states) and **Virtual copies** (parallel edit sets of one source), plus a one-key before/after toggle (`\`). Color Range, Quick Mask, alpha-channel saving, the History Brush and GIMP channels could not be verified this session.

### Cited Findings
- **Photoshop modifier convention (VERIFIED-DOC).**
  - Add: "press the Shift key on the keyboard as you make another selection", or the "Add to selection icon in the Options bar".
  - Subtract: "press the Option key (MacOS) or Alt key (Windows) as you select an area you want to remove".
  - Intersect: "press the Option + Shift keys (MacOS) or Alt + Shift keys (Windows)", or "Intersect with selection in the Options bar".
  - The Magic Wand can be combined with the other selection tools.
  - Source: [Adobe helpx: Add to and subtract from selections](https://helpx.adobe.com/si/photoshop/how-to/add-to-subtract-from-selections.html).
- **Lightroom Classic (PRACTITIONER-REPORT; Rob Sylvan, 20 Oct 2021).**
  - Virtual copies are separate sets of edit instructions for the same source photo. They show as duplicates in the grid and exist only in the catalog.
  - Snapshots keep a particular editing state, are visible in the Develop module, and can be written to XMP. History and virtual copies "cannot be written to XMP".
  - History is recorded automatically, and you "go back in time … just by clicking a previous step".
  - The before/after toggle is "press the \ key".
  - Source: [Lightroom Killer Tips: Virtual copies and snapshots and history, oh my](https://lightroomkillertips.com/virtual-copies-and-snapshots-and-history-oh-my/).
- **Practitioner friction with Lightroom snapshot comparison.** An Adobe community feature request asks to "make it easier to compare two snapshots and to compare one snapshot with current edit". The thread title is all that was seen; its content was not read. — [Adobe community feature request](https://community.adobe.com/feature-requests-676/p-make-it-easier-to-compare-two-snapshots-and-to-compare-one-snapshot-with-current-edit-664994)

### Inferences
These are INFERRED unless the Cited Findings above say otherwise.
- **Shift/Alt/Shift+Alt = add/subtract/intersect on every selector: ADOPT.** It is now VERIFIED-DOC in Photoshop as well as SpectraLayers, so musicians who use image or spectral editors will already know it. Every selector should honour the modifiers: marquee, lasso, click, "select by duration range", "select similar" and "find" results.
  - Add visible **Options-bar buttons for the current combine mode** too, as Photoshop does. This teaches the modifiers and works with a pen or tablet.
- **Three-tier "alternatives" model from Lightroom: MODIFY.** Map it to the editor as follows.
  - (a) Undo history: automatic.
  - (b) **Snapshots** of a voice assignment, named and restorable, for "before I re-split the inner voices".
  - (c) **Virtual copies**: parallel part-extraction schemes on the same source MIDI, for example "SATB reading" vs "piano reduction".
  - Lightroom users ask for easier snapshot-vs-snapshot and snapshot-vs-current comparison. Build an **A/B toggle between any two states** from the start, not only original vs current.
  - The `\`-style single-key toggle should switch both the display and the playback between the raw transcription and the current parts.
- **Color Range / Magic Wand "tolerance" with live preview: ADOPT as a pattern, unverified in Photoshop.** The MIDI equivalent is "select notes similar to the clicked note within tolerance T". Its features are pitch-class, register, duration, velocity and onset proximity. A **contiguous/non-contiguous** switch would decide whether to keep only notes chained through neighbours within T in time, or all matching notes anywhere.
- **Quick Mask (selection shown as editable paint): REJECT** for the main view. Note sets are discrete, so painting a soft mask has no meaning. A *binary* paint-to-select brush over the piano roll is a reasonable MODIFY.
- **Save/Load Selection as channels: ADOPT** as named saved selections. This is already proposed in the earlier note from Kakoune; the Photoshop side is unverified this session.
- **Adjustment layers / smart filters (non-destructive): ADOPT in spirit.** Quantise, octave-fix and voice-split could be stored as re-editable operations over note ids rather than baked edits. This matches the earlier note's "corrections as a replayable layer". Unverified in Photoshop this session.

### Gaps
- Not verified this session, because the helpx body text was not returned or not fetched:
  - Photoshop Color Range (fuzziness, "Localized Color Clusters", preview modes)
  - Select > Similar / Grow, and Magic Wand Tolerance/Contiguous wording
  - Quick Mask, Save/Load Selection, Select and Mask
  - History panel snapshots and the History Brush
- GIMP selection modes and the Channels dialog were not fetched (docs.gimp.org).
- No primary Adobe doc for Lightroom Classic's before/after view modes (left/right, top/bottom, split); only a practitioner blog.

---

## Q2. Blender: modal operators, Adjust Last Operation, search, select similar/linked, hide/isolate, pie menus

### Takeaway
The manual could not be read, but Blender's **default keymap source** was read (VERIFIED-SOURCE). It confirms these bindings:
- F9 = `screen.redo_last` (Adjust Last Operation); Shift+R = `screen.repeat_last`; Ctrl+Alt+R = `screen.repeat_history`; Ctrl+Alt+Z = `ed.undo_history`
- F3 = `wm.search_menu`; Space = search in some keymap configurations
- Shift+G = Select Similar menu; L / Ctrl+L = select linked (pick / all)
- Ctrl+NumPad± = select more / less
- H / Shift+H / Alt+H = hide selected / hide unselected / reveal
- NumPad / = local view
- Alt+Z = X-ray
- X/Y/Z (and Shift+X etc.) = axis/plane constraints inside the transform modal map
- Tab = mode toggle, with an object-mode **pie** on Tab click-drag

Behaviour beyond the bindings (what the redo panel shows, how numeric input works) is INFERRED.

### Cited Findings
All from [blender_default.py (GitHub mirror of Blender source, main branch)](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py). Line numbers are from the copy read on 2026-12-21. **VERIFIED-SOURCE**.
- **Redo and repeat.**
  - `("screen.redo_last", {"type": 'F9' …})` (l.860), with a legacy alternative F6 (l.878)
  - `("screen.repeat_last", {"type": 'R' … "shift": True, "repeat": True})` (l.830)
  - `("screen.repeat_history", {"type": 'R' … "ctrl": True, "alt": True})` (l.876)
  - `("ed.undo_history", {"type": 'Z' … "ctrl": True, "alt": True})` (l.865)
- **Search.** `("wm.search_menu", {"type": 'F3' …})` under "New shortcuts" when not legacy (l.775). `wm.search_menu` is bound to SPACE in other branches (l.713, l.798), depending on the keymap's spacebar-action setting (INFERRED from the branch structure).
- **Hide/reveal template, applied to objects and mesh elements (l.461–466, 4652, 5672).**
  - Alt+H → reveal
  - H → hide (`unselected=False`)
  - Shift+H → hide unselected (`unselected=True`)
- **Select Similar / Linked / More-Less.**
  - `op_menu("VIEW3D_MT_edit_mesh_select_similar", … 'G' … shift)` (l.5670). Shift+G is also used for `object.select_grouped` (l.4603) and for select_similar in UV, curve, armature, metaball and grease-pencil maps. This makes "Shift+G = similar" a cross-context convention.
  - `mesh.select_linked` Ctrl+L, `mesh.select_linked_pick` L / Shift+L (l.5664–5667)
  - `mesh.select_more` / `select_less` on Ctrl+NumPad+ / Ctrl+NumPad−, with key repeat on (l.5658–5659)
- **Isolate and X-ray.** `view3d.localview` on NUMPAD_SLASH and SLASH (l.1658–1659); `view3d.toggle_xray` on Alt+Z (l.1887).
- **Modal transform constraints.** Within the transform modal map: `AXIS_X/Y/Z` on X/Y/Z, `PLANE_X` on Shift+X (l.6248–6251), and `AUTOCONSTRAIN` on middle mouse (l.6292). Translate is on G (l.384 and elsewhere).
- **Modes and pies.**
  - `object.mode_set` on Tab (l.2226, 4696ff).
  - `op_menu_pie("VIEW3D_MT_object_mode_pie", {"type": 'TAB', "value": 'CLICK_DRAG'})` (l.4717): a **tap toggles the mode, and a drag opens the pie**.
  - The pivot pie is on Period (l.1876).
  - A helper builds `wm.call_menu_pie` entries (l.284).
- The Blender manual's "Undo & Redo" page exists (it is listed in search results), but its content could not be fetched (robots). — [docs.blender.org Undo & Redo](https://docs.blender.org/manual/en/4.5/interface/undo_redo.html)

### Inferences
These are INFERRED from background knowledge unless they restate the source above.
- **Adjust Last Operation (F9 / redo panel): ADOPT. Now VERIFIED-SOURCE as a binding.** Every parametric operation should leave a small panel where its parameters can be changed and the result recomputed from the pre-operation state. Examples: "Split voices (max simultaneous = 4, max leap = 7)", "Select similar (tolerance 80%)", "Extract to part". This is the right home for the thresholds in find-similar and select-by-duration.
- **Repeat Last (Shift+R) plus Repeat History: ADOPT.** Applying "move selection to Alto" to the next passage is a repeat-last action. A repeat-history list gives discoverability where Vim's dot gives none.
- **Tap-vs-drag on one key (Tab toggles, Tab-drag opens a pie): MODIFY.** The idea fits a mode key, for example "assignment mode" vs "edit mode": tap to toggle, hold to choose among modes. Full pie menus stay **REJECT for v1** on cost grounds, as in the earlier note.
- **Shift+G "select similar" as a submenu of criteria: ADOPT the structure.** Blender's similar-select is a *menu of named criteria*, not one opaque score. That matches the earlier note's recommendation for MIDI find-similar: criteria such as same pitch-class, same duration, same interval-to-previous, same velocity band, and same detected voice.
- **Select linked (L under cursor, Ctrl+L from selection) and Select More/Less with key repeat: ADOPT.** The MIDI analogues are:
  - *Linked*: notes connected by a voice-leading chain or by an overlap chain.
  - *More/Less*: grow or shrink by one neighbour in time or pitch.
  - Key repeat gives fast stepwise growth.
- **H / Shift+H / Alt+H hide trio and `/` local view: ADOPT.** Hide selected, hide unselected, and reveal all. Local view = isolate the selection in a view that is easy to leave. Per the earlier note's design rule, **hidden notes must still sound** unless they are muted separately.
- **X-ray toggle (Alt+Z): MODIFY.** Use it as "show notes hidden behind other parts" (opacity of non-focused parts), not as a 3D concept.
- **Typed axis constraints in modal transforms: MODIFY.** During a drag of notes, pressing T (time) or P (pitch) locks the axis, and typed digits set an exact offset ("+12" semitones, "-1/16"). This is lighter than a full modal grammar.
- **Mode errors (Edit vs Object mode in Blender): REJECT heavy modality.** Background knowledge only; no complaint was sourced this session.

### Gaps
- The manual's own descriptions could not be read (docs.blender.org robots): what the Adjust Last Operation panel shows, its limits (for example, unavailable after viewport navigation), F3 search behaviour including menu search vs operator search, and numeric input in modal transforms.
- No practitioner quotes on Blender mode errors were gathered.
- The "industry-compatible" keymap file (`industry_compatible_data.py`) was not read.

---

## Q3. Code editors: Vim, Helix additions, VS Code multi-cursor and command palette, Sublime

### Takeaway
These are now verified:
- Vim's `.`: "Repeat last change, with count replaced"
- Vim macros: `q{reg}` record, `@{reg}` execute, `@@` repeat previous
- Helix's `Alt-;` flip, `,` / `Alt-,` keep/remove primary selection, jumplist with `Ctrl-s` save-selection, and `Alt-u`/`Alt-U` time-travel history
- VS Code's Ctrl+D / Ctrl+K Ctrl+D (skip) / Ctrl+Shift+L, Alt+Click, column selection, and expand/shrink selection

The most transferable new idea is **VS Code's Ctrl+D + Ctrl+K Ctrl+D** ("add next match / skip this match"). It is the right model for **stepping through find-similar results and accepting or rejecting each one**.

### Cited Findings
- **Vim (VERIFIED-DOC).**
  - `.`: "Repeat last change, with count replaced with [count]. Without a count, the count of the last change is used."
  - `q{0-9a-zA-Z"}`: "Record typed characters into register … (uppercase to append)."
  - `@{reg}`: "Execute the contents of register … [count] times."
  - `@@`: "Repeat the previous @{0-9a-z":*} [count] times."
  - Source: [vimhelp.org repeat.txt](https://vimhelp.org/repeat.txt.html)
- **Helix additions not covered in the earlier note (VERIFIED-DOC, [Helix keymap](https://docs.helix-editor.com/keymap.html)).**
  - `Alt-;` flip_selections: "Flip selection cursor and anchor"
  - `,` keep_primary_selection; `Alt-,` remove_primary_selection
  - Jumplist: `Ctrl-s` save_selection "Save the current selection to the jumplist"; `Ctrl-o` / `Ctrl-i` jump backward/forward
  - `Alt-o` / `Alt-i`: expand to parent syntax node / shrink
  - `u` / `U` undo/redo; `Alt-u` / `Alt-U` "Move backward/forward in history"
  - `&` align selections in columns
  - `|` pipe each selection through a shell command and replace it; `Alt-|` pipe and ignore the output
  - `.` is "Repeat last insert" only
- **VS Code (VERIFIED-DOC, [VS Code: Basic editing → Multiple selections](https://code.visualstudio.com/docs/editing/codebasics)).**
  - Alt+Click adds secondary cursors, "rendered thinner".
  - Ctrl+Alt+Up/Down (Windows) inserts cursors above or below.
  - Ctrl+D "selects the word at the cursor, or the next occurrence of the current selection".
  - Ctrl+K Ctrl+D lets you "skip the next matching occurrence while using multi-cursor find".
  - Ctrl+Shift+L "will add a selection at each occurrence of the current selected text".
  - Shrink/expand selection is Shift+Alt+Left/Right.
  - Column (box) selection is Shift+Alt+drag.

### Inferences
- **VS Code Ctrl+D / Ctrl+K Ctrl+D / Ctrl+Shift+L for find-similar: ADOPT.** With a seed note or motif selected:
  - `Add next similar` extends the selection to the next match in time.
  - `Skip` rejects the current candidate and moves on.
  - `Select all similar` takes every match.
  - Thinner rendering for secondary matches means a **"primary + secondary" distinction**: the primary match is the one being auditioned or inspected.
  - This is a better review loop than RX's Find Next / All (earlier note), because rejected items are *skipped, not selected*. It suits dubious algorithmic matches.
- **Helix primary-selection operations (`,` keep primary, `Alt-,` drop primary, rotate from the earlier note): ADOPT.** While reviewing N matches, the primary is the one being auditioned. "Drop primary" removes a false positive and advances. This pairs with arrow-key audition (earlier note, Melodyne).
- **Jumplist with explicit "save selection" (Ctrl-s) and back/forward: ADOPT.** Musicians jump between bars while extracting parts. Back/forward through *selection states* (not just view positions) stops you losing a carefully built selection when you go to look elsewhere.
- **Expand/shrink selection to a structural parent (Helix Alt-o / VS Code Shift+Alt+Right): ADOPT with musical structure.** Shrink and expand along note → chord (simultaneity) → beat → bar → phrase → section. The phrase levels need segmentation, so the upper levels are INFERRED design.
- **Time-travel undo (Alt-u / Alt-U, "earlier/later"): MODIFY.** Linear undo plus snapshots (Q1) is enough. A full undo tree is not needed for v1.
- **Vim macros (`q`/`@`/`@@`): MODIFY.** Recordable multi-step "recipes" over a selection are valuable. Example: select bass candidates → keep duration ≥ 1/8 → remove velocity < 30 → extract to Bass. Present them as **editable, named recipes** (visible steps), not opaque key registers. Keep `@@`-style "run last recipe again".
- **Vim dot-repeat: ADOPT as "repeat last change on the current selection",** with the Vim refinement that a numeric prefix replaces the count, for example "transpose by 12" ×2.
- **Shell-pipe each selection (`|`): MODIFY into a scripting hook**: pipe the selected notes to a user script or plug-in (Lua, Python) and replace them with its output. Not v1.
- **Command palette showing keybindings next to commands (VS Code, Sublime): ADOPT.** INFERRED: the VS Code palette's display of shortcuts was not verified in a doc this session. Combined with Blender's F3 (VERIFIED-SOURCE binding), it is the discoverability path for a keyboard-heavy editor.

### Gaps
- Not fetched this session: Vim motion.txt (operator–motion grammar, text objects such as `iw`/`ap`), and VS Code's Command Palette docs on shortcut display and "recently used". Both are well known but INFERRED here.
- Sublime "Goto Anything" was not fetched.
- The Helix select-regex-within-selection (`s`) and keep/remove (`K`/`Alt-K`) entries were already in the earlier note and were not re-fetched.

---

## Q4. Scientific visualisation and data analysis: ParaView selection, brushing/linking, dynamic-query empirical results

### Takeaway
ParaView is the closest non-musical analogue to "select by property, then extract into a part". It has:
- **query-based selection** (Find Data, with combinable criteria such as "is >=")
- **add/subtract/toggle modifiers**
- **Extract Selection** into a new dataset
- **Freeze Selection**, which turns a live query into a fixed id list
- **linked selection** across views

The dynamic-queries experiments give concrete numbers.
- **Williamson & Shneiderman (SIGIR '92), HomeFinder, N=18, within-subjects.** Dynamic queries were faster than natural-language and paper interfaces in 4 of 5 tasks (p<.005), for example 58.8 s vs 189.9 s on one task. Satisfaction (QUIS) was 110 vs 68 / 84.
- **Ahlberg, Williamson & Shneiderman (CHI '92), periodic table, N=18 chemistry students.** Participants were "statistically significantly faster" with dynamic queries than with two form fill-in interfaces.

### Cited Findings
- **ParaView (VERIFIED-DOC, [ParaView User's Guide: Selecting Data](https://docs.paraview.org/en/latest/UsersGuide/selectingData.html)).**
  - §7.2.1: Ctrl/⌘ while dragging expands the selection, ⇧ subtracts, and both together toggle. There are toolbar equivalents. "These modifiers do not work, however, if the selected data is different from the current selection."
  - §7.2.1 shortcuts: S selects visible cells, D visible points; F and G select cells and points in a frustum.
  - §7.3 Find Data: choose a data producer, element type and array, then an operator such as "is >=". Other operators cover exact match, ranges, lists, min, max and comparison with the mean. "Multiple selection criteria can be combined together", and the + button adds an expression.
  - §7.6.1: "The Extract Selection filter is used to extract the selected elements as a new dataset for further filtering." "Copy Active Selection" updates it, and "Preserve Topology" passes the full input through while marking the selected elements.
  - §7.7 Freeze Selection converts frustum or query selections into id-based selections, so they no longer change across time steps.
  - §7.1 Linked selection: select an element in one view, and other views of the same dataset highlight it.
- **Williamson & Shneiderman, "The Dynamic HomeFinder" (VERIFIED-DOC, primary PDF).**
  - Design: 18 undergraduates (9 F / 9 M); within-subjects; interfaces were dynamic queries (DQ), Symantec Q&A natural language (QA), and paper listings; 944 homes; 5 task types (simple fact, location fact, complex search, find trend, find exception).
  - DQ was significantly faster (p<.005) "for all but one task"; Task 2 was not significant (F(2,51)=0.66).
  - On Task 5, "the DQ interface averag[ed] 58.8 seconds with a standard deviation of only 16.3 seconds, while the QA interface averaged 189.9 seconds" (SD 67.2).
  - QUIS: DQ 110, QA 68, Paper 84 (p<.005).
  - Over half the subjects could not answer Task 4 (trend) with QA within 4 minutes; all but one found it with DQ.
  - The scanned table is partly garbled, and the text and table disagree on whether F=29.4 belongs to Task 4 or Task 5.
  - Source: [Williamson & Shneiderman 1992 PDF](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf)
- **Ahlberg, Williamson & Shneiderman, "Dynamic queries for information exploration: an implementation and evaluation", CHI '92 (VERIFIED-DOC, abstract/record only).** Periodic-table task, 18 undergraduate chemistry students. DQ (sliders + graphical output) was compared with form fill-in with graphical output and form fill-in with textual output. Participants were "statistically significantly faster" with DQ. Times were not given on the record page. — [UMD HCIL record](https://lccd.umiacs.umd.edu/node/17103); [dblp](https://dblp.uni-trier.de/rec/conf/chi/AhlbergWS92.html)

### Inferences
- **Find Data–style query builder (array + operator + value, combinable rows): ADOPT** as the "advanced select" dialog, with musical arrays: pitch, duration, onset, velocity, detection confidence, current part, interval to previous note, and overlap count. The operators to offer:
  - ParaView's set: is, is between, is >=, is <=, is one of, is min/max, compared with the mean
  - plus musical ones: "is in scale", "is octave of a sounding note"
  - Pair it with dynamic-query sliders (earlier note) for the common cases.
- **Freeze Selection (live query → fixed ids): ADOPT, and make the distinction visible.** A saved selector can be **live** (re-evaluates as notes change, for example "unassigned notes with duration ≥ 1/8") or **frozen** (this exact set of note ids). Musicians will be surprised if a saved selection silently changes after edits. ParaView's explicit button is the model. This refines the earlier note's "saved live selectors" idea from bach.
- **Extract Selection producing a new derived object with "Preserve Topology": ADOPT.** "Extract to part" creates a part and also leaves the source notes marked as assigned, rather than deleting them. That is the analogue of Preserve Topology, and it means extraction never loses the context.
- **ParaView's caveat that the modifiers don't work across different data: MODIFY.** In the editor, add/subtract should work across parts and views, since everything is one note-id space. Avoid ParaView's limitation.
- **Linked selection across views: ADOPT** (now VERIFIED-DOC in ParaView). Piano roll, notation, spectrogram and part list all highlight the same note ids.
- **Empirical support for dynamic queries: ADOPT with stated confidence.** Two N=18 lab studies show large speed gains and better satisfaction over form or NL querying. The tasks were simple database queries, so the transfer to musical selection is INFERRED. The trend/exception tasks (where DQ helped most) look most like spotting misassigned notes.

### Gaps
- Not fetched: Tableau/Spotfire brushing docs and crossfilter.
- The CHI '92 periodic-table paper's actual times and error figures were not available (record page only; DOI 10.1145/142750.143054 not fetched).
- The Ahlberg & Shneiderman 1994 FilmFinder paper reports no controlled numbers in its abstract (earlier note).

---

## Q5. Video editors: skimming, trim modes, JKL, overview + detail

### Takeaway
Final Cut Pro's **skimming** is verified, and it is a direct model for hover-audition:
- S toggles all skimming and Shift-S toggles audio skimming.
- **Clip skimming** (Option-Cmd-S) limits audio skimming to one clip.
- The skimmer is a separate red line from the playhead, and Space plays from the skimmer position.

Resolve's Trim Edit mode (T) **chooses ripple, roll, slip or slide by pointer position** (practitioner report). That design is easy to misfire.

### Cited Findings
- **Final Cut Pro (VERIFIED-DOC, [Apple: Skim media in Final Cut Pro for Mac (v13.0)](https://support.apple.com/guide/final-cut-pro/skim-media-vere9ba3609/mac)).**
  - "You can disable all skimming (or just audio skimming)."
  - View > Skimming "(or press S)"; View > Audio Skimming "(or press Shift-S)".
  - "You can turn on clip skimming to limit audio skimming to an individual clip … You must turn on audio skimming to use this feature." The shortcut is Option-Command-S.
  - "The skimmer (a vertical red line) indicates exactly where the pointer is as you skim." "Press the Space bar at any time to play forward from the skimmer position."
  - "The Blade, Trim, and Range Selection tools behave as skimmers", and still skim when skimming is off.
- **DaVinci Resolve trim (PRACTITIONER-REPORT; Sean Berry, Videomaker, 22 Jun 2020, updated 6 Jun 2022).**
  - Trim Edit Mode is on "T". The edit type "depends on where you place the cursor":
    - **Ripple**: "slightly in from the edge of the clip"; moves the other clips.
    - **Roll**: on the edit point; both clips change.
    - **Slip**: drag over the clip's thumbnail; duration stays the same and the content shifts.
    - **Slide**: beneath the title thumbnail; moves the clip and adjusts its neighbours.
  - Source: [Videomaker: How to use the trim tool in DaVinci Resolve](https://www.videomaker.com/how-to/editing/editing-technique/how-to-use-the-trim-tool-in-blackmagic-davinci-resolve/)
- A third-party Resolve shortcut page labels the default "A: Selection mode (resizes edits and moves clips)". This is from a search snippet only, so it is a weak source. — [davinciresolve19 site](https://sites.google.com/view/davinciresolve19)

### Inferences
- **Audio skimming as hover-audition, with a global toggle and a "limit to one clip" variant: ADOPT.**
  - Hovering over the piano roll sounds the notes under the pointer.
  - One key toggles audio skimming, because practitioners find it distracting, which is why FCP has the toggle.
  - The **clip-skimming analogue is "skim only the hovered part/voice"**, or only the current selection. Hovering over a dense chord then plays only the inner voice being checked.
  - A visibly separate skimmer line, distinct from the playhead, plus "Space plays from the skimmer" makes jumping into context quick.
- **Tools that skim even when skimming is off (FCP Blade/Trim): ADOPT.** The note-split ("scalpel") tool should always audition at the pointer, since you need to hear where you're cutting.
- **Pointer-position-dependent trim type (Resolve): REJECT for the primary tool**, for the same reason the earlier note rejected Melodyne's region-dependent blob tool. Small target differences decide between very different edits, for example ripple, which moves other material. If needed, show the edit type in the cursor and require a modifier for any operation that moves other notes.
- **JKL shuttle: ADOPT.** This is still background knowledge; it was not verified in an official doc this session.

### Gaps
- Not fetched from official manuals: Resolve's JKL behaviour, the Cut page's dual timeline (an upper overview plus a lower zoomed detail around the playhead) and "source tape", and Premiere's trim modes. The Resolve reference manual is a very large PDF and was not read. Practitioner quotes on selection-vs-trim mode errors were not collected.
- FCP's "zoom to playhead" behaviour was not verified.

---

## Q6. Audio: Praat, Audacity spectral selection, Tony numbers

### Takeaway
- **Audacity spectral selection is verified.** Dragging the centre frequency **snaps to spectral peaks**, Shift moves it smoothly, the bandwidth in octaves is preserved, Q toggles the spectral selection on and off while *remembering* it, and only spectral effects honour it.
- **Praat** plays by clicking one of 1–8 rectangles above or below the signal. These rectangles represent the selection, the visible window, and so on.
- **Tony's quantitative results are still not obtained.** Every accessible copy gave only the abstract, which says annotation time was measured on 96 recordings with effects of piece, number of edits and learning, and that accuracy "compares favorably against existing tools". There are no figures.

### Cited Findings
- **Audacity (VERIFIED-DOC, [Audacity manual: Spectral Selection](https://manual.audacityteam.org/man/spectral_selection.html)).**
  - "Drag vertically … to define the bandwidth."
  - Dragging the centre line "will snap to frequency peaks"; Shift moves it smoothly.
  - "The bandwidth in octaves around the center frequency is preserved when dragging the center frequency." Shift moves one boundary while the other stays fixed.
  - Spectral effects (Spectral Delete, multi-tool, parametric EQ, shelves) are required; "other effects and time-based edits ignore the frequency range".
  - Q toggles the spectral selection off and on, "restoring the previous boundaries". Ctrl/⌘+R repeats a spectral edit effect.
- **Praat (VERIFIED-DOC, [Praat manual: SoundEditor](https://www.fon.hum.uva.nl/praat/manual/SoundEditor.html)).**
  - "To play any part of the sound, click in one of the rectangles below or above the sound window"; "there can be 1 to 8 of these rectangles". Playback is also in the Play menu.
  - The left mouse button sets the cursor, and selection uses the "time selection mechanism".
  - That page does not cover Tab-to-play or shift-click extension.
- **Tony paper (VERIFIED-DOC, abstract only).** Mauch et al., TENOR 2015. The authors "report how long it takes to annotate recordings on a set of 96 recordings" and study the effect of the piece, the number of edits and "increasing mastery of the software". Automatic note transcription "compares favorably against existing tools". The record links a full PDF, which came back unreadable (binary). — [Zenodo record 1289636](https://zenodo.org/record/1289636); [IOS Press/Perpusnas mirror record](https://ios.perpusnas.go.id/Record/IOS16997.1289636/TOC)

### Inferences
- **Snap-to-peaks when dragging a frequency selection (Audacity): ADOPT for the planned spectrogram alignment.**
  - When the user drags a note's pitch or onset against the spectrogram, snap to the nearest spectral peak (pitch) or onset-strength peak (time). Shift gives free movement.
  - This is the alignment counterpart of Melodyne's "snaps to a plausible pitch" (earlier note).
- **Toggle a selection dimension off and on while remembering it (Audacity Q): ADOPT.** For example, toggle "restrict to pitch band" on a time selection without losing the band. It generalises to any facet of a compound selection.
- **"Only some operations honour the extra selection dimension" (Audacity): REJECT as a silent behaviour.** If a frequency or pitch band is part of the selection, *every* operation should honour it or say plainly that it doesn't. Silently ignoring part of the selection invites errors.
- **Praat's play rectangles (selection / before / after / visible window / whole): ADOPT.** One-click buttons for "play selection", "play from selection start to window end", "play visible" and "play all". Add the editor's own: "play excluding selection" and "play selection in context (±1 bar)".
- **Repeat last effect (Audacity Ctrl+R): ADOPT.** This is consistent with Blender Shift+R (Q2) and Vim `.` (Q3).

### Gaps
- **Tony accuracy and efficiency figures remain unverified.** Readable full text is needed: the Zenodo PDF was binary, qmul and soundsoftware were not reachable, and the ISMIR 2015 tutorial site was down. **Do not cite numbers.**
- Not fetched: Audacity label tracks, Praat's TextGrid editor (boundaries, interval selection, keyboard play), and Praat's Tab key behaviour.

---

## Q7. Melodyne specifics: macros, Compare, tool switching, scale, note-assignment tedium

### Takeaway
The **Quantize Time macro** is verified as a live-preview dialog:
- It applies to the selection, or to all notes if none are selected.
- An Intensity % slider controls how far notes travel toward the target.
- Parameters can be changed "in real time as the audio plays back".
- Manually fine-tuned notes are **skipped by default**.
- OK keeps the change, Cancel discards it, and Undo still works afterwards.

Practitioners describe polyphonic note-assignment correction as "*very* time consuming" and the program as "less intuitive and unpredictable". Compare / A-B, spring-loaded tools and scale snapping were not found in documentation this session.

### Cited Findings
- **Quantize Time macro (VERIFIED-DOC, [Celemony Melodyne 5 studio: Quantize Time Macro](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_MacroTiming?env=logic)).**
  - Opened via Edit > Quantization Macros > Quantize Time, or the toolbar icon.
  - "Select the notes you wish to edit. If no notes are selected, macro editing will by default affect all notes."
  - "The Intensity slider determines what percentage of the distance to this ultimate destination the notes will travel": 0% means no move, 50% halfway, 100% on the beat.
  - "You can modify both the Groove Reference and the Intensity of the quantization in real time as the audio plays back", and watch the blobs move.
  - The reference can be Auto (beats from the analysis), another Track, or a note value (with a "T" triplet variant).
  - Notes already positioned by hand with the Timing Tool are skipped unless "Include notes fine-tuned manually" is ticked.
  - "Exit with OK to keep your changes or Cancel to discard them"; undo still works after OK.
- **Practitioner reports, Pro Recording Workshop forum thread on Melodyne and polyphonic material (PRACTITIONER-REPORT; [thread](https://www.tapatalk.com/groups/prorecordingworkshop/viewtopic.php?p=361310)).**
  - ryanstreber (26 Jul 2021): overtones read as separate voices and close pitches merged, with usable results "maybe 3-5%" of the time.
  - rbreen / Rich Breen (26 Jul 2021): use the note-assignment tools (overtone vs fundamental strength, note separation sensitivity); "it's *very* time consuming, but using those tools will usually get me what I need".
  - ryanstreber (27 Jul 2021): "one of the less intuitive and unpredictable (and unstable) programs out there". Polyphonic correction works on organ but not on strings.
  - duplemeter / Steve DeMott (28 Jul 2021): uses polyphonic tuning regularly on piano, guitar chords and group vocals, and says it is "usually undetectable until pushed pretty hard".
  - seth (28 Jul 2021): duplicates the track, repairs it in Melodyne, then commits. This is a *manual* non-destructive workflow.

### Inferences
- **Macro dialog with an Intensity % slider and live audition while playing: ADOPT.** It is the right shape for "snap to grid", "pull toward detected key" and "pull voice into register": a strength slider plus live playback, and Cancel restores the original. It combines naturally with Blender's Adjust Last Operation (Q2).
- **"Skip manually fine-tuned notes by default": ADOPT strongly.** Batch operations (quantise, re-voice, re-run separation) should **protect notes the user has touched or confirmed**, with an explicit "include manually edited" override. This is the macro-level counterpart of the earlier design rule "never discard corrections on re-analysis", and it needs a per-note "user-confirmed" flag, as in bach-style slots (earlier note).
- **"Applies to selection, else all": MODIFY.** Silently applying to *everything* when the selection is empty is risky on a dense file. Show the scope in the dialog title ("Quantise 1,284 notes (all)") rather than inferring it quietly.
- **Practitioner evidence of tedium: an opportunity, not a pattern.** Polyphonic correction is described as possible but very slow, with low-level threshold controls that are hard to use. That supports the editor's selection-by-property plus find-similar approach: batch-correct whole classes of errors (for example "all notes that are octave partials of a louder simultaneous note") instead of tweaking detection thresholds and fixing notes one at a time (INFERRED).
- **Duplicate, repair, commit (seth): ADOPT as a built-in.** This is the virtual-copies idea (Q1), so users don't have to duplicate tracks by hand to stay safe.

### Gaps
- No documentation was found this session for:
  - the Correct Pitch macro's controls (pitch-centre and drift sliders)
  - a "Compare" / A-B function
  - spring-loaded or modifier-held tool switching, and tool hotkeys
  - Scale detection and scale snapping
  The Melodyne 5 PDF manuals ([Studio 5 PDF](https://helpcenter.celemony.com/M5/pdf/melodyneStudio5/en?env=live)) and the [Algorithm Inspector page](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_2?env=live) are the next sources to read.
- Only the first 10 of the forum thread's 48 posts were read.

---

## Summary catalogue of new patterns (pattern → source → evidence → judgement)

| # | Pattern | Source | Evidence | Judgement |
|---|---|---|---|---|
| G1 | Shift add / Alt subtract / Shift+Alt intersect, plus Options-bar mode buttons | Photoshop | VERIFIED-DOC | ADOPT on every selector |
| G2 | History vs Snapshots vs Virtual copies; `\` before/after toggle | Lightroom Classic | PRACTITIONER-REPORT | MODIFY (A/B any two states) |
| G3 | Adjust Last Operation F9; Repeat Last Shift+R; Repeat History; Undo History | Blender keymap | VERIFIED-SOURCE (bindings) | ADOPT |
| G4 | Shift+G Select Similar as a *menu of criteria*; L/Ctrl+L linked; Ctrl+± more/less | Blender keymap | VERIFIED-SOURCE | ADOPT |
| G5 | H / Shift+H / Alt+H hide-sel / hide-unsel / reveal; `/` local view; Alt+Z X-ray | Blender keymap | VERIFIED-SOURCE | ADOPT (hidden ≠ muted) |
| G6 | Tap toggles mode, drag opens pie (Tab) | Blender keymap | VERIFIED-SOURCE | MODIFY (pies not v1) |
| G7 | X/Y/Z axis constraints in modal transform | Blender keymap | VERIFIED-SOURCE | MODIFY (time/pitch lock + typed offset) |
| G8 | `.` repeat with count replacement; `q`/`@`/`@@` macros | Vim | VERIFIED-DOC | ADOPT dot; MODIFY macros → named recipes |
| G9 | Keep/remove primary selection; flip; jumplist with save-selection; expand/shrink to parent node | Helix | VERIFIED-DOC | ADOPT (musical hierarchy) |
| G10 | Ctrl+D add next / Ctrl+K Ctrl+D skip / Ctrl+Shift+L all; thinner secondary cursors | VS Code | VERIFIED-DOC | ADOPT for find-similar review |
| G11 | Query builder (array + operator + value, combinable) | ParaView Find Data | VERIFIED-DOC | ADOPT |
| G12 | Freeze Selection: live query → fixed ids | ParaView | VERIFIED-DOC | ADOPT (visible live/frozen state) |
| G13 | Extract Selection to new dataset; Preserve Topology | ParaView | VERIFIED-DOC | ADOPT (extract keeps context) |
| G14 | Ctrl add / Shift subtract / both toggle; linked selection across views | ParaView | VERIFIED-DOC | ADOPT linked; note ParaView's conflicting modifier keys |
| G15 | Dynamic queries beat NL/form/paper (N=18 ×2; e.g. 58.8 s vs 189.9 s; QUIS 110 vs 68/84) | Williamson & Shneiderman 1992; Ahlberg et al. 1992 | VERIFIED-DOC (paper / record) | Supports ADOPT of slider selectors |
| G16 | Audio skimming toggle (Shift-S); clip-limited skimming; skimmer ≠ playhead; tools always skim | Final Cut Pro | VERIFIED-DOC | ADOPT (hover-audition, voice-limited) |
| G17 | Trim type chosen by pointer position | DaVinci Resolve | PRACTITIONER-REPORT | REJECT for primary tool |
| G18 | Frequency drag snaps to peaks, Shift for free; Q toggles a remembered spectral selection | Audacity | VERIFIED-DOC | ADOPT for spectrogram alignment |
| G19 | Some operations silently ignore part of the selection | Audacity | VERIFIED-DOC | REJECT |
| G20 | Play rectangles (selection / window / all) | Praat | VERIFIED-DOC | ADOPT + exclude-selection / in-context buttons |
| G21 | Macro with Intensity %, live audition while playing, OK/Cancel | Melodyne Quantize Time | VERIFIED-DOC | ADOPT |
| G22 | Batch macro skips manually fine-tuned notes by default | Melodyne Quantize Time | VERIFIED-DOC | ADOPT strongly (protect confirmed notes) |
| G23 | Polyphonic assignment correction "very time consuming" | Pro Recording Workshop forum, 2021 | PRACTITIONER-REPORT | Evidence for batch, class-level correction |

Note on G1 vs G14: Photoshop and SpectraLayers use Shift = add and Alt = subtract, while ParaView uses Ctrl = add and Shift = subtract. Musicians coming from image or audio tools will expect the Photoshop convention, so **ADOPT Photoshop/SpectraLayers keys** (INFERRED reasoning).
