# 03 Interaction pattern catalogue: what to borrow, bend or refuse

Across 15 reconstruction workflows, the mainstream editors agree on the easy parts (Shift adds to a selection, clicking a key selects a pitch, zoom to selection, preview on click) and diverge or go silent on exactly the parts a reconstruction editor lives on: selecting the top or bottom note of each chord, intersecting selections, keeping a selection alive across commits, hearing everything except the selection, and reviewing algorithmic matches without approving them one by one. The patterns worth taking are mostly small and composable: Photoshop and SpectraLayers' Shift/Alt/Shift+Alt selection algebra, Fender Studio Pro's Transfer Notes verb, Melodyne's Quantize macro that skips hand-edited notes, VS Code's Ctrl+D / Ctrl+K Ctrl+D match stepping, ParaView's live-versus-frozen selection, and Sibelius 2025.2's linked staff filters. Each of these slots into the select → refine → hear → commit → undo loop over one shared note store that the package's core synthesis recommends. The patterns worth refusing share one failure: they hide or destroy context as a side effect (RipX's solo hides notes, Melodyne's re-analysis discards edits, Live's and Studio Pro's automatic overlap removal, Final Cut's magnetic re-flow, tools chosen by where on an object you click). Dave's app already contains one genuinely uncommon feature, "Exclude selected" audition, which no surveyed product documents. Its weakest points against this catalogue are selection handling (not undoable, cleared by every verb, silently pruned, painted white so ownership disappears), no property selectors beyond exact-tick length, no keyboard review of pattern results, and two overlapping listening controls. Nothing here was run or tested in any third-party product. Every behaviour comes from documentation, source code, or practitioner reports, and transfer to Dave's material is inference unless a study says otherwise.

## How to read this catalogue

**Scope.** This is Part II of the package: a comparative catalogue of interaction patterns, organised by the workflows Dave named, not a feature comparison of products. Each section opens with what experts are known to do (from studies where they exist, otherwise from practitioner reports and from what tools are built to support), then a pattern table, then the complaints that recur, then how the app compares today, then a recommendation. A final summary table lists 65 patterns, merged where they would be built together, by verdict. The vocabulary and state model these patterns feed are in `04-interaction-vocabulary-and-state-model.md`; the keymap proposal and evaluation methods are in `05-expert-interaction.md`; the academic evidence is reviewed in `02-literature-review.md`.

**What "verified" means here.** No third-party application was installed or run. "Verified" means read this session in a primary source, never observed in use.

| Label | Meaning |
|---|---|
| **[DOC]** | Read in official documentation this session. Version given where the page gave one. |
| **[SRC]** | Read in source code this session. The only instance is Blender's default keymap file. |
| **[PR]** | Practitioner report: forum post, review or tutorial. Poster and date given where the page showed them. |
| **[INF]** | Inferred: reasoning from cited material, or background knowledge not confirmed this session. Never treat as documented. |
| **[E] / [F] / [S]** | Literature: empirical study / theoretical framework / speculative design recommendation (including ours). |
| **[code]** | Read in Dave's code, with path:line. |
| **[doc]** | Claimed in Dave's repo documents, not checked in code. |
| **[research]** | Stated in one of Dave's earlier research archives (V3, V4, symbolic engine, transcription refinement, commercial). These are simulations, not user studies. |

Items marked "(unverified this session)" in the notes keep that mark here. Version caveats from the notes apply throughout: the Ableton manual is Live 12; Bitwig is "latest" with no version; Studio One now appears as Fender Studio Pro 8.2; Dorico pages are 5.1 except one v2 page on Explode; Logic's "Select Highest/Lowest Notes" is documented only in the old 9.1.6 manual; the Cubase Select submenu page is the shared Nuendo 8 documentation; Pro Tools pages are 12.x (Pro Tools First); the MuseScore handbook page states no version.

**Verdicts.** ADOPT means take the pattern essentially as documented. MODIFY means take the idea but change a specific part for reconstruction work, and the "Why" column says which part. REJECT means the pattern actively harms a reconstruction editor, usually by hiding information or by making one gesture mean two things. Verdicts are our judgement for this product, not a ranking of the source product.

**Recommendation strength.** Strong evidence (a controlled study whose task is close enough), Moderate (convergent documentation plus practitioner reports, or a study on a more distant task), Needs user testing (plausible, untested for this kind of editor), Our judgement (design reasoning only).

**Code references.** The audited worktree is `/home/user/src/mvs-audition` (branch `feat/selection-audition` @ `48f1736`, 20 Dec 2026). Short names: EW = `src/features/extraction/ExtractionWorkspace.tsx`; ER = `src/features/extraction/ExtractionRoll.tsx`; XV = `src/features/extraction/extractionView.ts`; KC = `src/app/keyboard/keyboardCommands.ts`; DE = `src/features/extraction/drawExtraction.ts`; RC = `src/features/extraction/ReconstructionEditorControls.tsx`; PP = `src/features/extraction/PatternPanel.tsx`; AP = `src/features/extraction/ArrangementPane.tsx`. Other files are given by name.

**One caveat about Dave's own observation.** The brief reports that a duration filter took about five seconds in Dave's manual test. That timing is Dave's report, not a repo record: the repo's only musician observation is that "refining a selection is fast, but the musician could not *hear* a selection on its own before deciding to extract it" ([doc] `docs/superpowers/specs/2026-12-20-selection-audition-design.md:7-11`), and every manual acceptance check is still pending.

### Seven openings no surveyed product fills well

| Opening | What the evidence shows | Where in this file |
|---|---|---|
| **"Play everything except the selection"** | No surveyed DAW, notation, spectral or analysis tool documents a subtractive audition. The app already has it (O, "Exclude selected"), but draws excluded notes identically to audible ones. | §4, §13 |
| **Chord-rank selection with a visible chord definition** | The most repeated practitioner complaint found (Cubase, four independent posters 2021–2024). The app already computes chord clusters with a tick tolerance for double-click. | §1 |
| **Transfer Notes as the core verb** | Fender Studio Pro's right-click Transfer Notes moves selected notes into another visible Part: the closest documented analogue to extraction. The app's per-lane "Move selection here" is the same verb, mouse-only. | §8 |
| **Protect confirmed notes in every batch** | Melodyne's Quantize Time macro skips notes the user fine-tuned by hand unless told otherwise. No surveyed voice-split or explode feature does this. | §6, §15 |
| **Review matches by growing a selection** | VS Code's Ctrl+D (add next occurrence) and Ctrl+K Ctrl+D (skip it) turn match review into selection building. RX and SpectraLayers step through matches but only select or not. | §14 |
| **Filter-defined, linked voices** | Sibelius 2025.2 decondenses a staff into linked Dynamic Parts by staff filters, so edits to the source propagate. This is voice-as-view over one store, the package's core recommendation. | §8, §15 |
| **Live versus frozen selection** | ParaView's Freeze Selection converts a query selection into a fixed id list. No surveyed music tool distinguishes a saved rule from a saved set. | §2, §14 |

---

## 1. Selecting notes by musical property: chord rank is the unmet need

**What experts actually do.** No study has observed how experts select in a piano roll, so this rests on practitioner reports and documented workflows. The single most repeated request found is to select the top or bottom note of every chord in one command; Cubase users have asked for it in separate threads in 2021, 2023 and 2024 and benchmark Logic against it. Logic's own 9.1.6 manual describes the workflow they want: select the lowest notes of each chord, cut, and paste into a new region on a bass track ([Logic 9.1.6][logic9]). Musicians cleaning audio-derived MIDI describe a cruder loop: isolate the source, drag a range bar down from the top or up from the bottom in Melodyne to remove notes outside a pitch range, then pick out the good notes by playback (BluGenes, KVR, undated) ([KVR thread][kvr1]). Both are property selections followed by a generic verb.

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Click a ruler key selects every note of that pitch; Shift-click adds or removes the key track | Ableton Live 12; Logic (10.7.3 page) | Live: click key track, Shift-click toggles it. Logic: click a key selects the pitch, Shift-drag across keys selects a pitch range | [DOC] [Live 12 §11.5.2][live12]; [Logic][logicsel] | ADOPT | One gesture for the most common property. Costs nothing to learn. |
| Equal pitch, all octaves / same octave | Cubase (Nuendo 8 shared doc); MuseScore "Same note name" | Needs one seed note; selects matches | [DOC] [Cubase Select submenu][cubsel]; [MuseScore][msh] | ADOPT | Pitch-class selection exposes octave and overtone errors in transcribed MIDI. |
| Rule dialog with **Select and Deselect modes**: Highest, Lowest, Range (pitch, velocity, length), At interval, Muted | Fender Studio Pro 8.2 (formerly Studio One) "Select Notes" | Action menu; each rule can add or remove | [DOC] [Studio Pro Note Editor][fsp] | ADOPT | The right shape for one property panel: criteria plus explicit combine mode. |
| Position within the bar as a criterion | Pro Tools 12.3 Select/Split Notes | "A range of relative beat and tick locations in each bar", plus velocity and duration min/max | [DOC] [Pro Tools First 12.3][protools] | MODIFY | Metric position separates off-beat ornaments from chord tones, but performed onsets need a tolerance window, not exact ticks. |
| Select Highest / Lowest Notes of each selected chord, then any editing command | Logic 9.1.6 (current version not verified) | Functions › Note Events; manual pairs it with Cut and paste to a new region | [DOC, old version] [Logic 9.1.6][logic9] | ADOPT | Selection stays orthogonal to the verb, so one rule composes with move, mute, audition and transfer. |
| Notes filter by "position in chords", accidental, pitch | Dorico Pro 5.1 | Filters narrow an existing selection (Edit › Filter) | [DOC] [Dorico 5.1 Filters][dorfilt] | MODIFY | Right concept, but "chord" must be defined with an onset tolerance and shown, because audio-derived onsets are never simultaneous. |
| Logical Editor context variable "Highest Note in Chord of at Least n Notes" | Cubase 10.5/11 onward (per poster) | Macro preset language, combined with Or | [PR] steve, Apr 2021 ([thread][cubtop21]); limited to 4-note chords, Oct 2023 ([thread][cubtop23]) | REJECT as primary path | Opaque, modal and capped. Keep a scriptable layer for power users, never as the only route. |
| Transform window: per-parameter conditions with =, Unequal, <=, >=, Inside, Outside | Logic | Status condition plus Position, Channel, Pitch, Velocity, Length, Subposition | [DOC] [Logic Transform][logictransform] | MODIFY | The condition grammar is right; present it as live, combinable query rows (see ParaView §14), not a separate window. |
| Select → More: same pitch, duration, note type, notehead, staff, **voice**, "In selection" | MuseScore (version unstated) | Each acts as Replace / Add to / Subtract from | [DOC] [MuseScore handbook][msh] | ADOPT | A menu of named criteria is legible: the musician knows why each note matched. |
| Select Similar as a submenu of named criteria (Shift+G) | Blender (default keymap, main branch) | Shift+G opens a criteria menu across many contexts | [SRC] [blender_default.py l.5670, 4603][blender] | ADOPT | Same lesson from a non-musical tool: similarity is a choice of criteria, not one score. |
| Range sliders that highlight matches live (dynamic queries) | HomeFinder study | Sliders update results continuously; output can be acted on directly | [E] Williamson & Shneiderman 1992, N=18 within-subjects ([PDF][ws92]) | ADOPT | Faster than form or natural-language querying in 4 of 5 tasks; best fit for duration, velocity and pitch. |
| Pitch-range fence dragged in from the top or bottom edge | Melodyne cleanup workflow (practitioner) | User drags a bar to remove notes outside a range | [PR] BluGenes, KVR ([thread][kvr1]) | MODIFY | Keep the gesture, make it non-destructive: dim and exclude, don't delete. |
| Select muted notes | Fender Studio Pro 8.2 | A Select Notes option | [DOC] [Studio Pro][fsp] | ADOPT | Generalises to select-by-state: unassigned, owned by voice n, confirmed, marked artefact. |

**Recurring complaints.** Top-note selection in Cubase: "Is there really no simple way of doing this in one command?" (ollegitarr, Apr 2021) ([thread][cubtop21]); the Logical Editor approach is "limited to 4 note chords" (steve, Oct 2023) and the workaround of repeatedly deleting the lowest note is "an inelegant solution" that "works" (same thread, Oct 2023; rgames and steve are the named posters) ([thread][cubtop23]); "no quickly to select the top note" (ezhyg, Sep 2024) and esimone00 (Sep 2024, Cubase Pro 13) could not find the context variables (same thread). These are at least four independent posters across three years; some replies come from the same helper (steve), so the workarounds are not independent. The MuseScore forum shows the same need: chrismcqueenmusic wanted to move the top notes of guitar voicings, was offered explode-edit-implode, and replied "That's not terribly efficient"; a plugin attempt failed because the selection is read-only to plugins ([MuseScore forum][mstop]; no post dates shown). On velocity as a selector for audio-derived MIDI, one poster doubts any converter gets velocity right: "I don't think any Audio2Midi program does that" (Bert Koor, KVR, undated) ([thread][kvr2]).

**How Dave's app compares today.** Selection is by click, marquee, double-click chord cluster, arrow stepping and Ctrl+A ([code] ER:237-259, 281-322; EW:796-821, 936-940). The double-click cluster already uses an onset tolerance (`chordToleranceTicks(ppq)`), and Alt+double-click adds same-onset notes, Shift+double-click same-release notes ([code] ER:296-322), so half of a chord-rank selector exists. The only property selector is **Split by length**: a histogram with one bar per distinct exact tick duration, a suggested threshold at the widest ratio gap, and Keep long / Keep short ([code] `lengthSplit.ts:8-43`; `LengthSplitStrip.tsx:17-75`). There is no selection by pitch range, pitch class, chord rank, velocity, channel or metric position, and no select-similar by criteria ([code] KC:304-388). The separation editor's semantic ladder (E), lasso, brush, wand and follow-line were not ported to this roll ([code] KC:499-613). Because durations are compared as exact ticks with no binning, humanised Melodyne or Basic Pitch durations could produce dozens of near-identical bars and slider steps [INF, untested].

**Recommendation.** Build one select-by-property surface, available both as a compact panel and as named keyboard commands, with these criteria: pitch range, pitch class, chord rank (top, bottom, nth from either end) using the existing chord tolerance and highlighting which notes counted as the chord, duration with tolerance or log-spaced bins, velocity (labelled low-confidence for audio-derived MIDI), metric position with an onset tolerance, and owner/state. Make every range criterion a live dynamic-query control that highlights matches as it moves. *Moderate*: dynamic queries have empirical support on database tasks, and chord-rank demand is repeated and independent, but nothing tests these on music. Binning of the length histogram: *Needs user testing* on performed MIDI.

---

## 2. Refining and combining selections: intersect is the missing operator

**What experts actually do.** No study observed this in music editors. What is documented is convergence: Shift-to-add is universal; subtract is inconsistent; intersect appears as a first-class operation only in the notation programs (Dorico filters narrow an existing selection by definition; MuseScore has "In selection") and in image and spectral editors. Text editors built around selection (Kakoune, Helix) go furthest: the selection is a list that can be filtered by predicate, split, saved and combined ([Kakoune keys][kak]; [Helix keymap][helix]).

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| **Shift = add, Alt/Option = subtract, Shift+Alt = intersect**, with Options-bar mode buttons | Photoshop; SpectraLayers 13 Harmonics Selection | Modifier held while making the next selection; buttons for the same modes | [DOC] [Adobe helpx][ps]; [SpectraLayers 13][slharm] | ADOPT | The one convention verified in two independent families; musicians who use image or spectral tools already know it. Buttons teach it and work with a pen. |
| Shift adds, **Ctrl+Shift removes**, Shift+I inverts | FL Studio | Per tool | [DOC] [FL piano roll][fl] | MODIFY | Take invert; do not take Ctrl+Shift for subtract, which collides with the Photoshop convention. |
| Ctrl/⌘ = add, Shift = subtract, both = toggle | ParaView | Toolbar equivalents exist; modifiers "do not work … if the selected data is different from the current selection" | [DOC] [ParaView §7.2.1][paraview] | REJECT (keys) | Conflicts with the Photoshop mapping. Note the cross-data limitation as something to avoid: one note-id space makes combination work across voices and views. |
| Replace / Add to / Subtract from, plus an "In selection" criterion | MuseScore | Choice in the Select → More dialog | [DOC] [MuseScore][msh] | ADOPT | Intersect expressed as a criterion is easy to explain. |
| Filters narrow the current selection | Dorico Pro 5.1 | Edit › Filter | [DOC] [Dorico 5.1][dorfilt] | ADOPT | Property filters should intersect by default; replace should need a modifier. |
| Keep / remove selections that match a predicate | Kakoune `<a-k>` / `<a-K>`; Helix `K` / `Alt-K` | Regex predicate applied to each selection | [DOC] [Kakoune][kak]; [Helix][helix] | ADOPT | Replace regex with musical predicates: rough region → keep duration ≥ X → remove pitch < Y → act. |
| Save selection to a register, combine with union / intersection | Kakoune `Z` and `<a-z>` | Pairwise combination; lists must match in length except for append | [DOC] [Kakoune wiki][kakcomb] | MODIFY | Named saved selections with plain set semantics; pairwise list matching is a text-editor oddity. |
| Save selection to a jumplist; jump back and forward | Helix `Ctrl-s`, `Ctrl-o` / `Ctrl-i` | Explicit save, then navigation through saved states | [DOC] [Helix][helix] | ADOPT | Selection history: going to look elsewhere no longer costs a carefully built selection. |
| Toggle a remembered selection facet off and on | Audacity spectral selection, Q | Q turns the frequency band off, and back on with the previous boundaries | [DOC] [Audacity][audacity] | ADOPT | A compound selection's facets (pitch band, time range, duration floor) can be suspended and restored. |
| Grow / shrink by one neighbour (key-repeat); select linked | Blender: Ctrl+NumPad±, L / Ctrl+L | Repeated presses grow stepwise | [SRC] [blender_default.py l.5658-5667][blender] | ADOPT | Grow in time or pitch by one neighbour; "linked" maps to a voice-leading or overlap chain. |
| Expand / shrink to a structural parent | Helix `Alt-o` / `Alt-i`; VS Code Shift+Alt+→/← | Syntax tree levels | [DOC] [Helix][helix]; [VS Code][vscode] | ADOPT | Note → chord → beat → bar → phrase. Phrase levels need segmentation [INF]. |
| Live query versus frozen id set | ParaView Freeze Selection | Converts a query selection into an id-based one that no longer changes | [DOC] [ParaView §7.7][paraview] | ADOPT | A saved "unassigned notes ≥ 1/8" should visibly say whether it re-evaluates after edits. |

**Recurring complaints.** Direct complaints about combining selections were not found. The nearest is a reviewer's warning about Sibelius 2025.2 staff filters: they "can hide material by mistake", so "careful proofreading" is needed ([Scoring Notes review][sib]; one reviewer, not independent reports). The MuseScore plugin author's blocked attempt (selection read-only) is one person's report ([forum][mstop]).

**How Dave's app compares today.** Click with Shift, Ctrl or Cmd *toggles*; Alt removes; a marquee replaces, adds with Shift/Ctrl, removes with Alt ([code] ER:237-259, 281-309). There is no intersect and no invert. Keep long / Keep short in the length strip is in effect an intersect with a duration predicate, and it replaces the selection without touching history ([code] EW:874-893). The selection itself is local component state, not undoable, not saved, lost when the workspace unmounts ([code] EW:205-206); it is silently pruned to the selectable notes when visibility or the destination changes ([code] EW:226-240, 826); and Extract, Unassign, Move-to-lane, New track and rapid toggling all clear it, while undoing an extraction does not restore it ([code] EW:610, 745, 762). The selection count is shown, but no description of how the selection was built.

**Recommendation.** Treat the selection as a first-class object. Apply replace / add / subtract / intersect to every selector with Shift / Alt / Shift+Alt, and keep Ctrl for toggle as MuseScore does, with visible mode buttons. Add selection history (back and forward), restore the selection on undo, and offer named saved selections that state whether they are live or frozen. Show a one-line recipe ("top notes ∩ duration < 1/16 ∩ bars 12–20") beside the count. Modifier convention: *Moderate* (verified convergence in two tool families; familiarity benefit is our judgement). Selection history and restore-on-undo: *Our judgement*, consistent with the reification argument in `02-literature-review.md`. Live/frozen display: *Needs user testing*.

---

## 3. Navigating dense timelines: zoom to selection and fold are table stakes

**What experts actually do.** The one empirical anchor is Nash and Blackwell's logging study: tracker playback episodes had a median of 1.84 s (roughly a beat to a bar at 120 bpm); sequencer playback clustered at 1, 2 and 4 bars; sequencer users often set an audition length and kept it for long stretches; and trackers keep about 4 bars in one editing context [E] ([Nash & Blackwell 2012][nash12]). Experts therefore work in bar-sized windows they return to, which argues for fast zoom to a selection, a quick way back out, and a loop that follows the selection.

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Zoom to selection (Z), zoom out to whole clip (X); double-click a ruler to zoom to selected key tracks or time | Ableton Live 12 | Single keys and ruler double-click | [DOC] [Live 12 §11.2, §11.6][live12] | ADOPT | Two keys cover most navigation in dense passages. |
| Fold to Notes (F) hides empty rows; Fold to Scale (G) keeps rows that hold notes | Ableton Live 12; Bitwig (Fold Notes) | Vertical compaction | [DOC] [Live 12][live12]; [Bitwig][bitwig] | MODIFY | Add "fold to this voice's range", the range that matters while extracting one line. |
| Page Up/Down zoom around the cursor; Shift+5 zoom to timeline selection; Shift+1–5 presets | FL Studio | Keys and zoom tool | [DOC] [FL][fl] | ADOPT | Zoom anchored on the pointer or selection keeps the target under the eye. |
| Separate Time and Data zoom; Auto Zoom; autoscroll modes Turn Over, Continuous Center, Continuous Left | Fender Studio Pro 8.2 | Inspector and toolbar settings | [DOC] [Studio Pro][fsp] | ADOPT | Explicit follow modes; default to page turn while editing because continuous scroll moves notes under the pointer [INF]. |
| "In Loop" selects notes inside the locators | Cubase (Nuendo 8 doc) | Select submenu | [DOC] [Cubase][cubsel] | ADOPT | Ties the audition loop and the selection together in one direction; add the reverse (loop = selection extent). |
| Zoom to blob or selection; double-click background restores previous zoom; selecting suspends auto-scroll | Melodyne 5 Studio | Cmd+Alt+double-click (the doc's body says Cmd+Shift; it contradicts itself) | [DOC] [Celemony playback/zoom][melplay] | ADOPT | A zoom stack makes zooming in cheap because getting back is one gesture. |
| JKL shuttle | Video editors | J/K/L reverse, pause, forward | [INF] (not verified this session) | ADOPT provisionally | Familiar transport for scanning by ear; verify before citing. |

**Recurring complaints.** A Cubase thread is titled "Key Editor jumps to Start when Selecting a New Track Event" ([title only][cubjump]); one REAPER user's complaint about multi-item editing is "You go crazy jumping between MIDI items" (Admiral Bumblebee, about 2018) ([article][bumblebee]). Dave's own W1 notes say dense music needs pitch zoom or more roll height at low resolutions ([doc] `docs/reconstruction-workspace.md:55, 91-96`). None of these is a pattern of independent reports.

**How Dave's app compares today.** Time zoom has buttons, `+`/`=`, `-` (×1.6 anchored on the view centre) and `0` (fit piece); Ctrl+wheel zooms anchored on the pointer; Page Up/Down pan 80%; Home centres on the playhead; dragging the overview box navigates; playback page-turns at the right edge but not during a gesture ([code] EW:456-466, 489-585, 957-968; AP:74, 108). Pitch navigation has no keyboard route, only buttons and Shift/Ctrl+Shift+wheel ([code] EW:1392-1441). The marquee keeps its origin in musical coordinates and edge-pans so one marquee can sweep several pages ([code] ER:129-147, 185-213), which is better than anything the surveyed docs describe. Missing: zoom to selection, fold, a zoom stack, and a loop region (the separation editor has one; this workspace does not, [doc] `docs/part-extraction.md:241-242`). The plain wheel pans time on the roll but scrolls the track list on the arrangement ([code] EW:542-585).

**Recommendation.** Add zoom-to-selection and back-to-previous-zoom keys, anchor keyboard zoom on the selection or pointer rather than the view centre, add fold-to-notes and fold-to-voice-range, give pitch zoom and pan keys, and make the W3 loop default to the selection's bar-rounded extent. Make the wheel mean the same thing in both panes. *Moderate* for bar-sized looping (Nash's logging data); *Our judgement* for the specific keys.

---

## 4. Auditioning arbitrary material: subtractive audition is the opening

**What experts actually do.** This is the best-evidenced workflow. In Nash and Blackwell's logs, experts edited for a median of 13.2 s between auditions against 67.2 s for novices, with 2.36 edits per audition against 5.44, and the observed professional relied on F7 (play from cursor) and F8 (stop) [E] ([Nash & Blackwell 2012][nash12]). Progressive evaluation (audibility) correlated r = .57 with intrinsic reward in the flow survey (n = 245) [E]. Practitioners cleaning audio-derived MIDI "pick out the good notes by playback" [PR] ([KVR][kvr1]). Audition is the inner loop, and it is short.

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Play selected tool (Y): click notes to play, drag to scrub; no keyboard preview during playback | FL Studio | Tool letter | [DOC] [FL][fl] | MODIFY | Keep click-to-hear and scrub; allow preview during playback on a separate cue path [INF]. |
| Listen tool: solos the Track and plays from the click while the mouse is held, stops on release | Fender Studio Pro 8.2 | Momentary | [DOC] [Studio Pro][fsp] | ADOPT | A quasimode: listening ends when the hand lets go, so it cannot be forgotten. |
| Audition on select, create or move | Studio Pro "Audition Notes"; Live 12 Preview switch; Bitwig Audition | Global toggle | [DOC] [Studio Pro][fsp]; [Live 12 §11.4.2][live12]; [Bitwig][bitwig] | ADOPT | Needs an off switch; Live's applies to all MIDI tracks in the Set. |
| Hold Alt to confine playback to the current selection; arrow keys step through blobs and sound each | Melodyne 5 Studio | Alt-held playback; arrow stepping when stopped | [DOC] [Celemony][melplay] (time-range vs note scope not stated) | ADOPT | Held confinement plus stepped audition covers both "hear this" and "check one at a time". |
| Chase MIDI Notes: play notes that started before the playhead | Ableton Live 12 | Options menu | [DOC] [Live 12 §11.2][live12] | ADOPT | Without it, sustained notes drop out when auditioning from mid-note and mislead the ear [INF]. |
| Play rectangles: selection, visible window, whole, before/after | Praat SoundEditor | One click per region (1 to 8 rectangles) | [DOC] [Praat][praat] | ADOPT | Add "excluding selection" and "selection in context (±1 bar)" as peers. |
| Audio skimming (Shift-S), clip skimming limits it to one clip, skimmer line distinct from playhead, Space plays from skimmer, blade and trim always skim | Final Cut Pro 13 | Hover sounds the media under the pointer | [DOC] [Apple FCP][fcp] | MODIFY | Hover-to-hear limited to the hovered voice or the selection; a separate split tool should always audition at the pointer. |
| "Play everything except the selection" | None found | — | Absence in all docs read | ADOPT (new) | The test of an extraction: does the remaining texture still make sense? |

**Recurring complaints.** No practitioner reports specifically about auditioning selections were found (a stated gap in the notes). The closest is the RipX review: soloing an instrument hides the others, so moving misattributed notes "might be easier if the piano notes were still visible and selectable while the vocal is soloed" ([Sound On Sound][ripx]; one reviewer). Dave's earlier commercial research recorded a chiptune user's complaint of pausing "every 10 seconds" while cleaning up [research].

**How Dave's app compares today.** Audition has three modes, Normal, Selected only (I) and Exclude selected (O); pressing the active key returns to Normal; the filter reconciles while playing with about a 15 ms fade for notes that become silent and a fresh attack for notes that become audible; a chip shows audible/eligible counts ([code] `auditionMode.ts:15-83`; EW:895-902, 1168-1196). A single-note click and each arrow step play a short preview blip, suppressed during playback, with no way to turn blips off in this workspace ([code] EW:791-793, 820; `usePlaybackEngine.ts:244-248`). Separately, "Listen to: Selected notes" seeks to the first selected onset and ignores mute and solo ([code] XV:65-138; EW:420-454). There is no hold-to-hear, no in-context ±1 bar, no scrub and no loop. Excluded notes are drawn exactly like audible ones ([doc] `docs/superpowers/specs/2026-12-20-selection-audition-design.md:53-55`). One small defect: `silentAuditionReason` receives the audible-in-piece count for both arguments, so "nothing ahead of the playhead" is never distinguished from "nothing anywhere" ([code] EW:429).

**Recommendation.** Keep I and O and finish them: draw silenced notes visibly (dim plus hatch, not just alpha, so it survives colour-vision deficiency), add held variants (tap toggles as now, hold plays only while held), add "in context ±1 bar", chase notes by default, and a blip on/off toggle. Retire "Listen to: Selected notes" in favour of I (§13). Priority of fast audition: *Strong evidence* (Nash). Held variants: *Moderate* (mode-error evidence from Sellen et al. on text editing, not audition). Exclude-selection as the extraction check: *Our judgement*, and a genuine differentiator.

---

## 5. Comparing interpretations: alternatives need names, not copies

**What experts actually do.** Outside music, creators keep alternatives side by side and improvise copies when the tool does not help: in Kery et al.'s survey, 79% of data scientists comment out code at least "often", 72% duplicate files at least occasionally, and 48% avoid version control for exploration because it is too heavy [E] ([Variolite][variolite]). Terry et al.'s Parallel Pies (3 experts, qualitative) found unlabelled variations confusing, so letter tags were added [E] ([CHI 2004][terry]). In music, one Melodyne user duplicates a track, repairs it in Melodyne, then commits: a manual variant workflow (seth, 28 Jul 2021) [PR] ([forum][prw]). No music-editing study of variants exists.

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Ghost channels, solid (editable within pattern) vs open (not editable); "Editable ghosts" | FL Studio | Alt+V; Ctrl+Alt+V | [DOC] [FL][fl] | ADOPT | Other voices or interpretations shown as reference beside the one being edited. |
| Layered comping with per-layer **target** (pencil), **visible** (thumbtack) and **lock**; audio track as background | Bitwig (latest guide) | Locked layers are dimmed | [DOC] [Bitwig][bitwig] | ADOPT | The triad maps cleanly to source transcription / destination voices / alternative reconstruction. |
| Focus Mode (N, or hold N): active clip in colour, others grey, edits limited to active clip | Ableton Live 12 | Toggle or hold | [DOC] [Live 12 §11.8.1][live12] | ADOPT | Hold-to-focus is a quasimode for "show me only this interpretation". |
| History (automatic), Snapshots (named states), Virtual copies (parallel edit sets of one source); `\` before/after | Lightroom Classic | Develop module | [PR] Rob Sylvan, 20 Oct 2021 ([article][lr]) | MODIFY | Map to undo history / named ownership checkpoints / parallel extraction schemes; build A/B between any two, not only original vs current. |
| Variations embedded in one workspace, commands affect the visible one, labelled | Parallel Pies (research prototype) | Rotatable wedges | [E, qualitative N=3] ([Terry et al.][terry]) | MODIFY | Labelled region variants ("SATB reading" vs "melody + accompaniment") without the wedge UI. |
| Duplicate, repair, commit | Melodyne users (manual) | Duplicate the track as a safety copy | [PR] seth ([forum][prw]) | ADOPT as built-in | Users should not need to duplicate files to feel safe. |
| Take lanes, comping folders | REAPER 7, Logic, Cubase, Studio Pro Scratch Pads | — | Not verified this session | — | Listed as a gap. |

**Recurring complaints.** An Adobe community feature request asks to "make it easier to compare two snapshots and to compare one snapshot with current edit" (title only) ([request][lrreq]). That is one request, read by title only.

**How Dave's app compares today.** The separation editor has an A/B compare for voices, and the reconstruction workspace has "Listen to: Original" ([code] XV:65-73). There are no named variants or checkpoints. Undo is one unlabelled memento stack, 500 deep, shared with the separation editor ([code] `editorHistory.ts:16-70`; `App.tsx:2309-2326`). Voices and destination tracks are two separate layers, which are in effect two interpretations of ownership, but they have different solo, loop and export semantics and cannot be A/B'd against each other ([doc] `docs/part-extraction.md:155-158`). Pattern variation choices re-run the search and lose rejections ([doc] `docs/pattern-discovery.md:28-30`).

**Recommendation.** Add named ownership checkpoints and a single-key A/B between any two states that keeps the playback position. The ownership map is already split into 256 buckets shared by reference between snapshots ([doc] `docs/part-extraction.md:164-168`), so checkpoints should be cheap to store [INF]. Region-scoped variants can wait. *Needs user testing*: the variant literature is small-N and non-musical.

---

## 6. Correcting transcription errors: keep corrections as operations on note ids

**What experts actually do.** Practitioners describe heavy manual cleanup of audio-derived MIDI: NeuralNote output "has to be cleaned up to be playable" (rockbandguy, KVR, undated) ([thread][kvr1]); default output looks like a "dot matrix printout" (Lost and Spaced, KVR, topic from about Oct 2024) ([thread][kvr2]). Melodyne's polyphonic note-assignment correction is "*very* time consuming, but using those tools will usually get me what I need" (Rich Breen, 26 Jul 2021) ([forum][prw]). Tony's design (draft first, compare by ear against the recording, fast split/merge/delete) is the closest research precedent; its 2015 timing results could not be read and are not cited here [DOC, abstract only].

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Note Assignment Mode: separate "fix the detection" mode, background colour changes, edits have no audible effect, original state shown | Melodyne 5 | Wrench icon to enter, blob icon to leave; scope is one audio source | [DOC] [Celemony NA Mode][melna] | MODIFY | Keep the distinction between correcting detection and editing music, and the loud background; express it as a layer, not a latched mode, so corrections survive re-analysis. |
| Changing the detection algorithm re-analyses and "all editing that has been performed on the notes previously is lost" | Melodyne 5 | Documented behaviour | [DOC] [Celemony][melna] | REJECT | The clearest negative example: corrections must be stored as replayable operations on stable note ids. |
| Hollow "potential notes"; double-click a silhouette activates it **and deactivates the vertically aligned blob** | Melodyne 5 | Only in NA Mode, only with Melodic/Polyphonic algorithms | [DOC] [Celemony tools][meltools] | ADOPT | One gesture fixes an octave or overtone error without leaving a duplicate. Candidate pitches at ±12/±19/±24 is our mapping [INF]. |
| Hover shows the note's overtone series | Melodyne 5 | Activation Tool hover | [DOC] [Celemony tools][meltools] | ADOPT | Extend into a selector: "select notes that are partials of this note". |
| Tool chosen by where on the blob you click (lower = activate, upper = separate) | Melodyne 5 Main Tool | Region-dependent | [DOC] [Celemony tools][meltools] | REJECT | Hard to discover and error-prone at small zoom; use modifiers or held keys. |
| Note separation tool: set/remove separations, "Separate Notes as Trill", hard vs soft separations | Melodyne 5 | Double-click, drag, context menu | [DOC] [Celemony tools][meltools] | MODIFY | Explicit split/join verbs, previewed; trill separation is a useful special case. |
| Alternative pitch-track candidates; notes re-derive from the corrected pitch track | Tony | Choose candidates; dependent layer updates | [DOC] [Tony page][tony]; [slides][tonyslides] | MODIFY | Re-derivation is right, but show it as a preview rather than applying silently. |
| Sonify the estimate alone or alongside the original audio | Tony; Sonic Visualiser layers | Playback of notes and F0 with the waveform | [DOC, secondary] [arXiv 2111.03895][corpus]; [Tony][tony] | ADOPT | Comparing MIDI against source audio by ear is the core check once W4 adds audio. |
| Dragging the centre frequency snaps to spectral peaks; Shift moves freely | Audacity | Spectral selection | [DOC] [Audacity][audacity] | ADOPT | For W4: snap a note's pitch or onset to the nearest spectral or onset peak, Shift for free movement. |
| Harmonic-series selection with Replace / Add / Subtract / Intersect | SpectraLayers 13 | Drag up or down to a harmonic | [DOC] [SpectraLayers 13][slharm] | ADOPT | A "partials of" selector for spurious harmonic notes. |
| Paint on a spectrogram to guide separation; re-solve after each annotation; listen, refine or undo | ISSE (research system) | Posterior-regularised NMF; local edits can change the result globally | [E/system; study results unverified] ([CCRMA record][isse]) | MODIFY | The loop is right; show a diff of notes whose assignment changed after a re-solve. |

**Recurring complaints.** Polyphonic Melodyne results usable "maybe 3-5%" of the time (ryanstreber, 26 Jul 2021), against "usually undetectable until pushed pretty hard" (duplemeter, 28 Jul 2021) on piano and group vocals ([forum][prw]). The reports conflict and come from one thread of which only 10 of 48 posts were read. The KVR posters are separate people in two threads, so they are independent, but anecdotal. Hand-splitting on MIDI import produces "unplayable gibberish" (Nocturnalist, MuseScore forum) ([thread][mshand]).

**How Dave's app compares today.** The reconstruction roll edits ownership only; note creation, deletion, move, pitch, onset, duration and velocity editing arrive in W2 ([doc] `docs/reconstruction-workspace.md:57-58`). The separation editor has a repair mode in which arrows nudge or transpose notes ([code] KC:499-613). There is no audio or spectrogram yet; W4 plans a waveform pane ([doc] `docs/research/DEVELOPMENT-ROADMAP.md:26-29`). Prior research constrains this: V4 found that DAW-style clean-up hurt (note F1 0.786 → 0.644) and advised against shipping automatic inserts, splits, duration repair or retiming [research]; the transcription-refinement V2 found that only a named pitch plus approximate time recovered missing notes [research].

**Recommendation.** Before W2 fixes the gesture vocabulary, decide that every correction is an operation on stable note ids, stored separately from the observed notes and replayed after re-analysis. Add a candidate-swap gesture for octave and overtone errors, and a per-note "confirmed" flag that batch operations respect (§15). *Moderate*: Melodyne's documented loss of edits is a concrete failure; the V4 result is simulated, not a user study.

---

## 7. Overview and detail: one roll, one overview, linked marks

**What experts actually do.** Nash's analysis is that sequencers spread work across sub-devices and floating windows, producing "flow fission", while trackers keep one editing context [F] ([Nash & Blackwell 2014][nash14]). The visualisation review evidence (unverified this session) is that overview+detail is widely preferred and helps orientation, but speed results are mixed; Hornbæk et al. found people preferred an overview without being faster with it [F/E] ([Cockburn et al. 2009][cockburn09]; [Hornbæk et al. 2002][hornbaek]). Preference and performance can diverge, so an overview has to earn its space with information the detail view lacks.

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Double-click the scroller centre to fit all blobs | Melodyne 5 Studio | Scroller gesture | [DOC] [Celemony][melplay] | ADOPT | One gesture to the whole piece and back (with the zoom stack in §3). |
| Synchronise Editor to Arrangement: links horizontal zoom and timeline | Fender Studio Pro 8.2 | Toggle | [DOC] [Studio Pro][fsp] | ADOPT | Arrangement lanes and roll share one time window, so overview and detail cannot drift apart. |
| Linked selection: select in one view, other views of the same data highlight it | ParaView | Built in | [DOC] [ParaView §7.1][paraview] | ADOPT | Roll, arrangement lanes, pattern dock and future spectrogram all highlight the same note ids. |
| Overview strip marking search hits, ambiguous regions, unreviewed regions | Visual information-seeking mantra; Profiler (data quality) | "Overview first, zoom and filter, then details on demand" | [F] [Shneiderman 1996][shneid96] (unverified this session) → [S] | ADOPT | An overview earns its space only if it shows what the roll cannot: where the work is. |
| Semantic zoom: representation changes with scale | Pad (Perlin & Fox) | — | [F] (unverified this session) | MODIFY | The overview shows density, voice counts and marks, not miniature notes. |
| Fisheye distortion | Furnas generalised fisheye | Degree-of-interest distortion | [F]; review notes it can impair targeting and spatial memory | REJECT for the main roll | Note positions must stay stable for spatial memory. |
| Cut page dual timeline (overview above, zoomed detail below) | DaVinci Resolve | — | Not verified this session | — | Candidate only. |

**Recurring complaints.** The REAPER "jumping between MIDI items" complaint (one author, [article][bumblebee]) and Dave's W1 observation that E2 results "took height from the roll", answered by moving them to a side dock ([doc] `docs/reconstruction-workspace.md:9-16`).

**How Dave's app compares today.** The arrangement pane sits above the roll with a draggable, persisted splitter and an overview box that navigates; Fit tracks fits the lanes ([code] AP:74, 108; EW:1285-1315, 1356-1366). Selecting a pattern result reframes the view to max(4 beats, 1.25× the match) and reveals its pitch range ([code] EW:672-705), a good details-on-demand move. A progress readout gives "x of y notes extracted (p%)" ([code] EW:1462-1472). The audit did not establish whether the arrangement lanes show the current selection or pattern hits; neither is listed among the feedback surfaces.

**Recommendation.** Keep one main roll with the arrangement as its overview, and add a marks layer to the overview: selection extent, pattern hits, unassigned density, and later reviewed or ambiguous regions. Link selection highlighting across every view. *Moderate* that overviews are preferred; *Needs user testing* that marks make them faster here.

---

## 8. Editing multiple voices in a shared piano roll: ownership must stay visible

**What experts actually do.** Practitioner evidence is about friction moving between parts (REAPER) and the need to see other material while working on one (RipX review). Theory argues against voices as separate tracks: Nash's flow fission, and the cognitive-dimensions points that juxtaposability and hidden dependencies (crossings, unisons, doublings) suffer when each voice lives in its own lane [F] (see `02-literature-review.md`). The one music-AI study close to this, Louie et al. 2020 (N = 21 novices, within-subjects), found voice lanes and other steering tools beat the same model without steering on controllability (5.9 vs 3.5), ownership and trust [E] ([CHI 2020][louie]).

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| **Transfer Notes**: right-click moves selected notes to another visible Part | Fender Studio Pro 8.2 | Context menu | [DOC] [Studio Pro][fsp] | ADOPT | The closest documented analogue to extraction. Make it one key per destination, independent of the sticky destination. |
| Edit Active (pencil) per track; shown-but-inactive notes "cannot be selected or altered"; only the active Part can be selected from | Fender Studio Pro 8.2 | Track List buttons | [DOC] [Studio Pro][fsp] | MODIFY | Unassigned source notes must always be selectable; assigned voices are lockable rather than unselectable. |
| Selected notes appear white | Fender Studio Pro 8.2 | Colour by Part, Pitch, Velocity or Scale otherwise | [DOC] [Studio Pro][fsp] | REJECT | In a reconstruction editor the owner of each selected note is the thing being decided; draw selection as an outline over the owner colour. |
| Layered editing with "Selected Layer Becomes Target Layer"; channel layering: all / selected (others dimmed) / selected (others hidden); colour by Pitch Class on the circle of fifths | Bitwig | Options and colour modes | [DOC] [Bitwig][bitwig] | ADOPT | Target / visible / locked per voice; pitch-class colour as an alternative view for spotting octave errors. |
| Multi-clip editing up to 8 clips; one foreground clip receives velocity and chance edits | Ableton Live 12 | Loop bars in clip colour | [DOC] [Live 12 §11.8][live12] | MODIFY | Foreground = destination, but without an 8-part cap or looping requirement. |
| 16 colour groups; **mono mode per colour group**; Alt+C recolours | FL Studio | Colour maps to MIDI channel for wrapped plugins | [DOC] [FL][fl] | ADOPT | Constraints (monophonic, range) attach to the voice and are displayed live. |
| Editability options that need two settings in opposite states for a toggle | REAPER | Preferences and custom actions | [PR] Admiral Bumblebee, about 2018 ([article][bumblebee]) | REJECT | Interacting hidden options are the opposite of visible ownership. |
| **Decondense via Staff Filters**: linked Dynamic Parts show only each player's notes; filters are coloured overlays; edits to the condensed staff propagate | Sibelius 2025.2 | Text directives such as "1." and "a2" control what each part shows | [PR] Scoring Notes review, release 6 Feb 2025 ([review][sib]) | ADOPT (architecture) | Voices as filter or claim views over one note store; the remaining texture is the complement view. |
| Voice lanes as a steering tool | Cococo (research) | Choose which voices and time ranges to generate | [E] Louie et al. 2020, N = 21 ([CHI 2020][louie]) | ADOPT | Scope every assisted operation to chosen voices and bars. |

**Recurring complaints.** "You go crazy jumping between MIDI items", and menus "hard to find" (Admiral Bumblebee, REAPER, one author). RipX: notes of a soloed-out instrument are hidden, so moving them between layers is harder ([SOS][ripx], one reviewer). Sibelius filters "can hide material by mistake" ([review][sib], one reviewer). Three different products, one report each.

**How Dave's app compares today.** There are two "part" layers: separation voices (every note always has one; re-run replaces them) and reconstruction destination tracks (musician-confirmed, start empty), deliberately independent ([doc] `docs/part-extraction.md:155-158`). There are two rolls (`PianoRoll.tsx` 2,275 lines and ER 328 lines) and two keymaps ([doc] `docs/part-extraction.md:170-173`). Visibility has four modes; in the default "With context", owned notes are ghosts at 27% alpha and cannot be selected; in "All tracks" every note is selectable ([code] `extractionSettings.ts:7-57`; XV:31-63; DE:96-106). Selected notes are drawn last as a white fill with an orange halo, hiding the owner colour, so in All-tracks view the user cannot see whose notes are about to move ([code] DE:14, 96-146). The destination is a sticky global argument of X, R, M, S and Accept, settable by `[`/`]` or `1`–`9` (first nine tracks only) ([code] EW:823-839). Per-lane "Move selection here" buttons are a Transfer Notes equivalent that does not change the destination, but they are mouse-only ([code] AP:306-309, 359-362). The 12-colour palette ([code] DE:14) carries track identity by hue alone, with no redundant cue for colour-vision deficiency, which affects about 8% of men of European ancestry (Birch 2012, unverified this session) [E] ([Birch][birch]).

**Recommendation.** One note store, ownership as a label or claim on each note id, voice lanes as views, tracks generated at export (the package's challenge 1). Draw selection as outline-plus-halo over the owner colour. Make Transfer-to-voice a keyboard verb that does not touch the destination (for example a held digit, see §10 and `05-expert-interaction.md`). Show per-voice constraints (mono, range) as live violation marks. *Moderate*: theory, one controlled study on steering, Sibelius' linked-part architecture, and the earlier symbolic-engine research finding that shared claims on note ids beat separate tools on consistency and cost [research]; the specific UI *Needs user testing*.

---

## 9. Overlapping material: never resolve it silently

**What experts actually do.** Transcribed MIDI routinely contains same-pitch overlaps, fragments and stacked unisons; these are evidence (re-attacks, or two voices on one pitch), not noise. Dave's own notes list "overlapping identical unisons and ambiguous pattern matches still require musician judgment" ([doc] `docs/reconstruction-workspace.md:91-96`). No practitioner reports specific to selecting inside overlapping or tiny notes were found (stated gap).

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| A new note overlapping an existing note's start overwrites it; overlapping its end shortens it | Ableton Live 12 | Automatic on input | [DOC] [Live 12 §11.5.4][live12] | REJECT | Silent destruction of evidence. |
| "No overlap": fully overlapped notes removed, partial overlaps truncated | Fender Studio Pro 8.2 Inspector | Automatic option | [DOC] [Studio Pro][fsp] | MODIFY | Useful as an explicit, previewed command on a selection or voice; never on by default. |
| Legato (extend to next note); Join (Ctrl/Cmd+J) merges same-pitch notes; split by holding E | Ableton Live 12 | Commands and held key | [DOC] [Live 12 §11.5.8-9][live12] | ADOPT | Explicit, scoped verbs; held-E split is a quasimode. |
| Glue touching notes (Ctrl+G); Slice tool (C) | FL Studio | Command and tool | [DOC] [FL][fl] | ADOPT | "Join fragments below a gap threshold" with preview. |
| Shorten overlaps | Logic for iPad | Page exists | [DOC, title only] ([page][logicipad]) | — | Behaviour not verified. |
| Ctrl+click cycles through overlapping elements under the cursor | MuseScore | Click-through | [DOC] [MuseScore][msh] | ADOPT | Beats zooming in to reach a stacked note; pick a modifier that does not collide with toggle. |
| X-ray toggle (Alt+Z) | Blender | View toggle | [SRC] [blender_default.py l.1887][blender] | MODIFY | "Show notes hidden behind others": raise transparency of non-focused voices. |
| Mono per colour group | FL Studio | Enforced per group | [DOC] [FL][fl] | MODIFY | Display violations first; enforcement as a separate explicit command. |

**Recurring complaints.** None collected. V4 found same-pitch fragments and ghosts to be the most tractable flags, and that DAW-style clean-up hurt accuracy [research].

**How Dave's app compares today.** In rapid mode the double-click is disabled and the repeat click swallowed so that "a double-click would [not] also extract a unison underneath" ([code] ER:296-322). The hover readout shows one note's pitch, bar, length, velocity, channel and owner ([code] EW:1348-1355). There is no click-through cycling, no stacked-note indicator, and no join, split or overlap command in this roll.

**Recommendation.** Add click-through cycling for stacked notes and a small stacked-count badge, and add join-fragments and resolve-overlaps as explicit, previewed commands scoped to the selection or a voice. Nothing resolves overlaps automatically on import, move or extract. *Our judgement*, supported by V4's simulated finding [research].

---

## 10. Keyboard shortcuts, mouse gestures and modifier conventions: teach the keys, hold the modes

**What experts actually do.** Trackers, the strongest flow evidence, are driven almost entirely from the QWERTY keyboard [E, qualitative] ([Nash & Blackwell 2012][nash12]). Users do not migrate to shortcuts on their own: in Grossman et al. 2007, control participants used hotkeys 28.9% of the time and 7 of 14 never used them; disabling the menu item or adding audio feedback raised use to about 67–73% [E] ([CHI 2007][grossman]). ExposeHK, which shows the keys on the toolbar while a modifier is held, reached 94% hotkey use against 35% with tooltips (N = 36), with hotkey selections at 2.74 s against 4.16 s for pointing [E] ([ExposeHK][exposehk]). Latched modes cause mode errors: a held (sustained) pedal produced the fewest mode errors and fastest work, and 11 of 15 experts preferred it [E] ([Sellen et al. 1992][sellen]).

**Modifier conventions across the surveyed tools** (the source of most cross-tool habit conflicts):

| Act | Photoshop | SpectraLayers 13 | FL Studio | ParaView | MuseScore | Live 12 | Dave's app today |
|---|---|---|---|---|---|---|---|
| Add to selection | Shift | Shift | Shift | Ctrl/⌘ | (Shift = range) | Shift (key tracks) | Shift/Ctrl/Cmd **toggles** on click; Shift/Ctrl adds on marquee |
| Subtract | Alt/Option | Alt | Ctrl+Shift | Shift | Subtract option | Shift-click again | Alt |
| Intersect | Shift+Alt | Shift+Alt | — | — | "In selection" | — | none |
| Toggle | — | — | — | Ctrl+Shift | Ctrl | — | Shift/Ctrl/Cmd on click |
| Bypass snap | — | — | Alt | — | — | Alt or Cmd | (no snap yet) |

Sources: [DOC] [Photoshop][ps], [SpectraLayers][slharm], [FL][fl], [ParaView][paraview], [MuseScore][msh], [Live 12][live12]; [code] ER:237-259, 281-309.

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Hold a modifier to show each toolbar button's key (ExposeHK) | Research prototype | Overlay while held | [E] Malacria et al. 2013 ([PDF][exposehk]) | ADOPT | Turns every mouse use into rehearsal of the key; choose a trigger that does not collide with Alt-subtract. |
| Command search (F3; Space in some keymaps) | Blender | `wm.search_menu` | [SRC] [l.775, 713, 798][blender] | ADOPT | Already present in the app as Ctrl+K. |
| Command palette shows bindings next to commands | VS Code, Sublime | — | [INF] (not verified this session) | ADOPT | The app's palette already does this from its registry. |
| Held quasimodes: hold E to split, hold N for focus | Ableton Live 12 | Key held | [DOC] [Live 12][live12] | ADOPT | Modes that end on release cannot be forgotten. |
| Tap toggles a mode; tap-drag opens a pie of modes | Blender (Tab) | `CLICK_DRAG` pie | [SRC] [l.4717][blender] | MODIFY | Tap-vs-hold on one key (tap latches audition, hold is momentary); no pies in v1. |
| Single-letter latched tools (T mute, Y play, Z zoom, C slice) | FL Studio | Tool keys | [DOC] [FL][fl] | MODIFY | Take the letters, make the tools spring-loaded. |
| In Draw Mode, clicking a note deletes it | Ableton Live 12 | B toggles Draw | [DOC] [Live 12 §11.4.1][live12] | REJECT | One click with two meanings by mode; costly in dense material. |
| Typed axis constraints during a transform (X/Y/Z) | Blender | Modal transform map | [SRC] [l.6248-6251][blender] | MODIFY | During a note drag, lock time or pitch with a key; type "+12" or "-1/16". |
| Repeat last (Shift+R), repeat history (Ctrl+Alt+R), adjust last operation (F9) | Blender | Bindings | [SRC] [l.830, 860, 876][blender] | ADOPT | Apply "move selection to Alto" to the next passage; retune a threshold after the fact. |
| Dot repeat with count replacement; recordable macros `q`/`@`/`@@` | Vim | — | [DOC] [vimhelp repeat.txt][vim] | MODIFY | Dot repeat as is; macros as named, visible recipes, not opaque registers. |
| Per-context remappable mouse modifiers | REAPER | Preferences › Mouse Modifiers | [INF] (not verified this session) | MODIFY | One opinionated default, remappable per context (note body, edge, empty grid, ruler). |
| Edit type chosen by pointer position (ripple, roll, slip, slide) | DaVinci Resolve Trim (T) | Hot zones on the clip | [PR] Sean Berry, Videomaker, 2020/2022 ([article][resolve]) | REJECT | Small target differences pick very different edits; same reason as Melodyne's blob zones. |

**Recurring complaints.** Dorico users ask for key commands for filters (thread titles only: ["Voice filters in key commands"][dorkey1], ["Keyboard Shortcuts for filter"][dorkey2]); a Cubase user wants macros triggerable from a control surface (rgames, Oct 2023) ([thread][cubtop23]); Beaudouin-Lafon calls WIMP shortcuts "hidden and inconsistent" [F] (see `02-literature-review.md`). No forum quotes on mode errors in Blender or Vim were collected.

**How Dave's app compares today.** Shortcuts are single unmodified keys; the cheatsheet (?) and command palette (Ctrl+K) are generated from one registry and show unavailable commands dimmed with a reason rather than hidden ([code] `commandCatalog.ts:53-146`), which is already good discoverability practice. Toolbar buttons carry `<kbd>` hints ([code] RC:117-144). The same keys mean different things in the two workspaces: `[`/`]` brush size vs destination; `1`–`9` assign (mutating) vs choose destination; arrows nudge notes in repair mode vs select; `S` nothing vs solo ([code] KC:175-279, 499-613). Pitch has no keys, and pattern review has no keys at all ([code] KC:304-388). Rapid extraction (R) is a latched mode in which a click commits, mitigated by a destination-colour tint and auto-exit ([code] EW:753-787, 1127-1135). W2 plans "explicit edit modes" in the rail ([doc] `docs/reconstruction-workspace.md:57-58`). `,`/`.` were used for Keep short/long because `[`/`]` were taken, and the docs' key table is stale ([doc] `docs/part-extraction.md:98-114`).

**Recommendation.** Before W2, settle on quasimodes rather than latched edit modes: hold to draw, hold to split, hold a digit to paint into that voice, with Rapid either becoming a held mode or keeping a loud indicator. Remove the cross-workspace key conflicts, or retire one workspace's keymap. Add an ExposeHK-style overlay. Adopt the Photoshop/SpectraLayers modifier set for selection (§2). Quasimodes and taught shortcuts: *Strong evidence* from controlled studies on text and command tasks; transfer to this editor *Needs user testing*.

---

## 11. Maintaining context while zooming, scrolling and editing: the view should not move by itself

**What experts actually do.** No study measures context loss in music editors. Interruption research supports the principle: interrupting at the presumed-best moments between task units, rather than the presumed-worst, cut annoyance by 56% and frustration by 49% (Adamczyk & Bailey 2004, N = 16) [E] ([CHI 2004][adamczyk]), and interrupted work is done faster but with more stress [E] ([Mark et al. 2008][mark08]). Altmann and Trafton's memory-for-goals model predicts that resumption depends on visible cues such as the last selection [F] (unverified this session).

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Zoom around the cursor (Page Up/Down); middle-drag on the keyboard zooms vertically around a note | FL Studio | Anchored zoom | [DOC] [FL][fl] | ADOPT | The anchor stays under the eye. |
| Double-click the background restores the previous zoom | Melodyne 5 Studio | Zoom stack of one | [DOC] [Celemony][melplay] | ADOPT | Cheap way back after zooming in to fix one note. |
| Selecting notes suspends auto-scroll | Melodyne 5 Studio | Automatic | [DOC] [Celemony][melplay] | ADOPT | The view does not move away from what the user just chose. |
| Jumplist of saved selections | Helix | `Ctrl-s`, `Ctrl-o` / `Ctrl-i` | [DOC] [Helix][helix] | ADOPT | Back to "where I was" includes the selection, not only the view. |
| Extract Selection with "Preserve Topology": the source passes through with selected elements marked | ParaView | Filter option | [DOC] [ParaView §7.6.1][paraview] | ADOPT | Extraction marks ownership and leaves notes in place; the app already guarantees this. |
| Magnetic timeline: connected clips re-flow automatically | Final Cut Pro X | Automatic relationships | [PR] Creative COW poll ([thread][cow]) | REJECT | Ownership changes must never shift timing or neighbours. |

**Recurring complaints.** Creative COW posters on the magnetic timeline: "It isn't at all intuitive for anyone used to the old timeline" (Andrew Richards); wariness of "an interface that is trying to anticipate where I want things" (James Witker); "The concept of the magnetic timeline is an A, the implementation is a C" (Jean-françois Robichaud); deleting a primary-storyline clip also removed its connected clips, later fixed ([thread][cow]). Several independent posters, one poll thread, undated in the notes. Cubase's "jumps to Start" thread (title only, [link][cubjump]).

**How Dave's app compares today.** Good already: Ctrl+wheel zoom is pointer-anchored; page-turn is suppressed during a gesture; the marquee keeps its musical origin while edge-panning ([code] ER:129-147, 185-213); the time window, pitch window and stopped playhead are restored when returning from the separation editor ([code] EW:104-109, 190-203); and "extraction changes who owns a note, never when it plays" ([doc] `docs/part-extraction.md:16-17`). Weak: keyboard zoom anchors on the view centre ([code] EW:489-585); any roll gesture discards the active pattern match, its preview and its excerpt ([code] EW:770-773); verbs clear the selection and view changes prune it silently ([code] EW:226-240, 610); Ctrl+A selects across the whole piece including off-screen notes, though labelled "Select every selectable note shown" ([code] EW:936-940; KC:345-347).

**Recommendation.** Keep the existing invariants and add three: the selection survives a verb (or is one keystroke from being restored), keyboard zoom anchors on the selection or pointer, and a selection jumplist gives "back to where I was". Rename Ctrl+A's label or scope it to the visible window. *Our judgement*, consistent with the interruption evidence.

---

## 12. Comparing original against modified content: the original layer is immutable

**What experts actually do.** The documented practice in transcription tools is to keep the original audible and visible: Tony plays notes and pitch alongside the recording so users can spot extraction errors [DOC] ([Tony][tony]); Melodyne's Note Assignment Mode shows and plays "the original state of the audio source" [DOC] ([Celemony][melna]); Lightroom users toggle before/after with one key [PR] ([article][lr]).

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| One-key before/after toggle (`\`) | Lightroom Classic | Toggle | [PR] Rob Sylvan ([article][lr]) | ADOPT | The same key should switch display and playback between raw transcription and current state. |
| Editing Mix Fader: continuous balance from focused notes only, through grey reference blobs, to all tracks | Melodyne 5 Studio | Fader | [DOC] [Celemony][melplay] | ADOPT | One control for "selection only ↔ in context ↔ everything"; exclude-selection is its mirror. |
| Quantize Time macro: Intensity % slider adjusted live during playback; OK keeps, Cancel restores; undo still works | Melodyne 5 Studio | Live-preview dialog | [DOC] [Celemony macro][melquant] | ADOPT | Strength slider plus live listening plus restore-original is the right shape for any batch operation. |
| Undo history list (Ctrl+Alt+Z) | Blender | `ed.undo_history` | [SRC] [l.865][blender] | ADOPT | Labelled steps make "what will undo do?" answerable. |
| Show which notes changed after a re-solve | ISSE warns local edits can change results globally | Diff highlight | [E/system] → [S] ([CCRMA][isse]) | ADOPT | Without a diff, a re-solve's side effects go unchecked (Levy 2021's omission effect, `02-literature-review.md`). |
| Re-analysis discards edits | Melodyne 5 | Documented | [DOC] [Celemony][melna] | REJECT | (See §6.) |

**Recurring complaints.** The Lightroom snapshot-comparison request (title only, [link][lrreq]).

**How Dave's app compares today.** "Listen to: Original" exists alongside the mix, unassigned-only, active-track and selected-notes choices ([code] XV:65-138). The separation editor has an A/B compare. There is no visual before/after, which matters little today (the roll edits ownership only) and a lot after W2 adds note-content edits. Undo and Redo are enabled by stack depth with no description of what they will undo ([code] `App.tsx:3591-3606`), and Ctrl+Z in the reconstruction workspace can undo a separation-editor edit that is not visible there ([doc] `docs/part-extraction.md:164`). V4's repair proposal already specifies "effective notes derived, never stored" with audition as observed, as repaired and as audio [research].

**Recommendation.** Keep the observed notes immutable and derive the effective notes from stored operations (consistent with V4 and §6). Add one key that toggles display and audio between original and current, changed-note markers after any batch or re-solve, and labelled, scope-aware undo. *Moderate*: convergent designs across Tony, Melodyne and Lightroom; no comparative study.

---

## 13. Temporary versus persistent listening states: separate them and draw them

**What experts actually do.** No study of listening-state errors in music editors was found, and no forum quote on forgotten solos was collected (the "classic pitfall" is our inference). The relevant evidence is Sellen et al.'s: user-maintained modes cut mode errors and time compared with latched modes, and visual indicators alone help less [E] ([Buxton page][sellen]).

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Listen tool solos only while the mouse is held | Fender Studio Pro 8.2 | Momentary | [DOC] [Studio Pro][fsp] | ADOPT | Momentary listening cannot be left on by accident. |
| Deactivate notes (0) persists in the data | Ableton Live 12 | Toggle per note | [DOC] [Live 12 §11.5.7][live12] | MODIFY | Separate "mark as artefact" (a musical decision, persistent, filterable) from muting for listening. |
| Mute tool (T) persistent; Play-selected tool (Y) momentary | FL Studio | Tool letters | [DOC] [FL][fl] | ADOPT | Keeps the persistent/momentary distinction in the verbs themselves. |
| Solo or mute hides the other instruments' blobs | RipX DeepAudio | Display follows audio state | [PR] [SOS review][ripx] | REJECT | Listening state must never change what can be seen or selected. |
| Hide selected / hide unselected / reveal (H / Shift+H / Alt+H); local view (/) | Blender | View-only | [SRC] [l.461-466, 1658][blender] | ADOPT | Hidden ≠ muted: hiding is a view state, and hidden notes still sound unless muted separately. |
| Global audio-skimming toggle | Final Cut Pro 13 | Shift-S | [DOC] [FCP][fcp] | ADOPT | Hover audio needs a one-key off because it distracts. |
| Remembered selection facet toggled off and on | Audacity (Q) | Restores previous boundaries | [DOC] [Audacity][audacity] | ADOPT | The audition filter should remember its last setting when switched off. |

**Recurring complaints.** The RipX reviewer's point about hidden notes while soloing ([SOS][ripx], one review). Nothing else collected.

**How Dave's app compares today.** Three listening layers exist but stack implicitly: "Listen to" (five choices), Audition (Normal / I / O), and mute (M, persisted in the session) plus solo (S, *not* persisted) ([code] EW:205-309, 841-857; `extractionSettings.ts:37-57`). Toggling mute or solo silently switches "Listen to" back to the mix ([code] EW:850-851, 856). "Listen to: Selected notes" and "Audition: Selected only" are two routes to almost the same thing, one ignoring mute/solo and moving the playhead, the other respecting both and never moving it; both can be on at once ([code] XV:65-73, 105-138). In Exclude mode, extracting clears the selection, so the extracted notes become audible again ([doc] `selection-audition-design.md:70-71`). Silenced notes look identical to audible ones (§4). One good decision: mute and solo apply only to the mix, "so a forgotten mute never changes the answer to 'what is left?'" ([doc] `docs/part-extraction.md:61-64`).

**Recommendation.** One listening model with three explicit, visibly drawn layers: document state (mute and solo, persisted together or not at all), a temporary audition filter (I / O, shown as a chip and drawn on the roll, remembered when off), and momentary held listening. Add a Melodyne-style context blend. Fold "Listen to: Selected notes" into I, and keep the selection (or the filter's note set) after extract so Exclude does not flip back. *Moderate* for held modes (Sellen); *Our judgement* for the layering; *Needs user testing* for the blend fader.

---

## 14. Discovering and reviewing algorithmically identified patterns: results should become a selection

**What experts actually do.** No user study of a musical find-similar interface was found. The nearest evidence is from other domains: refine-by-region and refine-by-example controls on similar-image search raised pathologists' trust and perceived utility without accuracy loss (Cai et al. 2019, unverified this session) [E] ([SMILY][smily]); clinicians given fully pre-populated suggestions accepted improper ones and took less initiative (Levy et al. 2021, N = 18) [E] ([arXiv][levy]); people use imperfect algorithms far more when they can modify the output (Dietvorst et al. 2018, unverified this session) [E] ([Management Science][dietvorst]). Dave's V3 simulations found three-note seeds return mostly chance matches, five-note seeds reach above 97% calibrated precision, and chance calibration on shuffled copies took precision from 46% to 94% at 63% recall [research].

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Find Similar: one SIMILARITY control; FIND NEXT / PREVIOUS / ALL | iZotope RX 6 | Threshold plus stepping | [DOC] [RX 6][rx] | MODIFY | Keep stepping; replace one opaque score with named criteria. |
| Select Similar with Match Tonal / Transient / Noise / Power checkboxes; Select Next/Previous Similar reuse the last parameters without the dialog | SpectraLayers 8 | Criteria plus percentage tolerance | [DOC] [SpectraLayers 8][slsim] | ADOPT | Criteria tell the musician why something matched; repeat-without-dialog keeps the loop short. |
| Select Similar as a criteria menu (Shift+G) | Blender | Menu per context | [SRC] [l.5670][blender] | ADOPT | Same lesson, verified in source. |
| **Ctrl+D adds the next occurrence; Ctrl+K Ctrl+D skips it; Ctrl+Shift+L selects all**; secondary cursors drawn thinner | VS Code | Multi-cursor find | [DOC] [VS Code][vscode] | ADOPT | Review becomes selection growth: accept = add, reject = skip, and the result is an ordinary selection that audition and Transfer already act on. |
| Keep / remove the primary selection; rotate the primary | Helix `,` / `Alt-,`, `(` / `)` | Primary is distinguished | [DOC] [Helix][helix] | ADOPT | The primary match is the one being auditioned; "drop primary" removes a false positive and advances. |
| Freeze Selection | ParaView | Query → fixed ids | [DOC] [ParaView §7.7][paraview] | ADOPT | A saved result set should state whether it re-runs after edits. |
| Find Data: rows of array + operator + value, combinable with + | ParaView | Query builder | [DOC] [ParaView §7.3][paraview] | ADOPT | Advanced select with musical arrays: pitch, duration, onset, velocity, owner, interval to previous, overlap count. |
| Refine the query by example or region | SMILY (research) | Sliders and region refinement | [E] (unverified this session) ([DOI][smily]) | ADOPT | "More like this / not like this" and trimming the seed are refinements, not approvals. |
| Percentage similarity scores | RX, SpectraLayers, app's E2 | Numeric score per result | [DOC]; V3 R1 [research] | REJECT for musical matches | Uncalibrated percentages miscalibrate trust; show the transformation and correspondences instead. |
| Modal list requiring accept or reject per hit | Generic suggestion lists | One at a time | [S] (`02-literature-review.md`) | REJECT as primary | Over-reliance and omission effects (Levy 2021); per-hit approval is the least steerable form. |

**Recurring complaints.** No practitioner reports on find-similar review were collected. This is a gap, not an absence of problems.

**How Dave's app compares today.** Find similar is enabled for 3–64 selected notes, with a short-seed warning only ([code] RC:109-116; PP:92-94). Results are a ranked list showing "the strongest 100", each with a percentage, and coverage, pitch, timing and articulation percentages in the detail panel ([code] PP:54-170, 109, 140-142). The correspondence table (seed note, match note, pitch Δ, onset Δ, length Δ, missing rows) is a good explanation by correspondence. Selecting a result reframes the view and draws targets in teal even when the current visibility hides them ([code] EW:672-705; DE:137-146). Accept works one match at a time and blocks a whole match if any note belongs to another track ([code] EW:707-728); Reject hides an index in a local set that is lost on re-search, on a variation change and on closing the dock ([code] EW:1541-1547; [doc] `docs/pattern-discovery.md:28-30`). There are no keyboard commands for results and no batch accept ([code] KC:304-388), and any roll gesture discards the active match ([code] EW:770-773). Audition plays the excerpt only, not in context. Against V3's own recommendations (abstain below five notes, "Confident" and "Also possible" groups, keyboard review, accept-all-confident as one undo step, no percentages) the current UI departs on each point [research].

**Recommendation.** Make results a selection, VS Code-style: from a seed, "add next match" extends the selection with the next match (primary match auditioned in context and drawn distinctly), "skip" moves on and records a rejection as a constraint, "select all confident" takes the calibrated group as one undo step; set algebra, I/O audition and Transfer then act on the result with no special accept path. Abstain below five notes, mark hits in the overview, and replace percentages with coarse groups plus correspondences. *Moderate*: V3's simulated precision results and over-reliance studies on other tasks; the review loop itself *Needs user testing*.

---

## 15. Splitting and exploding polyphony into voices: explode with review, not explode and hope

**What experts actually do.** Practitioners run an automatic split and repair it by hand. Cubase users prefer the Score Editor's Explode on a polyphonic staff to Logical Editor methods (steve, 2021 and 2023) [PR] ([2021][cubtop21]; [2023][cubtop23]); Dorico users report Explode inconsistent across bars and a manual workaround that loses slurs and fails with tuplets [PR] ([thread][dorexpforum]); MuseScore's split on import produces "unplayable gibberish" [PR] ([thread][mshand]). Some practitioners consider crossed voices unrecoverable: "recover eggs from omelette" (Janus, 2025), "only AI could do this" (Martin.Jirsak, 2021). Dave's V3 simulation found that labelling from one confirmed fragment per part and correcting segment by segment reached 100% in a median of 8 simulated gestures on chorales, and that whole-piece re-solves disturbed a median of 162 already-correct notes per piece, cut to 50 by scoping, with gestures falling from 26 to 18 [research].

| Pattern | Product(s) & version | How it works | Evidence | Verdict | Why, for a reconstruction editor |
|---|---|---|---|---|---|
| Separate MIDI Events by Note Pitch (one region per note number) or by Event Channel | Logic Pro (guide listing 13.0) | Edit menu; documented as "useful for separating drum parts" | [DOC] [Logic Demix][logicdemix] | REJECT for tonal voices | Gives one track per pitch, the opposite of voices. Fine for drums. |
| Explode: allocate chord notes top-down across selected staves; extras to upper staves; duplicates when short | Dorico v2 (current behaviour may differ) | Copy, select destination staves, Explode | [DOC, old version] [Dorico 2][dorexp] | MODIFY | The rule is transparent and predictable (good); add a preview with per-note assignment and flags on crossings and changing chord sizes. |
| Select/Split Notes: criteria then split | Pro Tools 12.x | Criteria page read, action page not | [DOC, partial] [Pro Tools][protools] | ADOPT | Criteria → split is select-by-property → Transfer. |
| Select Highest/Lowest, Cut, paste to a new region | Logic 9.1.6 | Worked example: walking bass from a piano region | [DOC, old version] [Logic 9.1.6][logic9] | ADOPT | Composable extraction without a special "explode" feature. |
| Decondense into linked Dynamic Parts by Staff Filters | Sibelius 2025.2 | Filters as coloured overlays; directives persist until cancelled | [PR] [Scoring Notes][sib] | ADOPT | Linked, filter-defined voices; take the warning about hidden material by showing unassigned and hidden counts. |
| Split staff on MIDI import (fixed split point) | MuseScore | Import option | [PR] Nocturnalist, Marc Sabatella ([thread][mshand]) | REJECT as default | Practitioners report it fails; offer only as a starting proposal with review. |
| Explode into temporary staves, edit, implode | MuseScore workaround | Manual | [PR] mike320, chrismcqueenmusic ([thread][mstop]) | REJECT | Users call it inefficient; direct chord-rank selection removes the need. |
| Reduce (inverse of explode) | Dorico Pro 5.1 | Page exists | [DOC, title only] | ADOPT | Collapse voices back to check them against the source by ear. |
| Batch operation skips notes the user fine-tuned, with an "include" override | Melodyne 5 Quantize Time | Checkbox, off by default | [DOC] [Celemony macro][melquant] | ADOPT | "Protect confirmed notes": every split or re-solve treats confirmed ownership as a hard constraint. |
| Split Notes (DP); Explode Music (Finale) | Digital Performer; Finale | — | [INF] (not verified; Finale development discontinued in 2024 per training knowledge) | — | Gaps. |

**Recurring complaints.** Dorico Explode (Apr 28–May 1 2025): Nuggethead found it moved stem-down notes in some bars and left identical-rhythm bars untouched; Flog426369 called the workaround "very time-consuming" and said Sibelius's explode works better "though not perfectly"; Christian_R and Flog426369 noted it loses a slur and fails with tuplets; no Steinberg staff reply ([thread][dorexpforum]). MuseScore: "unplayable gibberish" with bass and treble notes "getting mixed up routinely" (Nocturnalist) and results "far from ideal" even after workarounds (Marc Sabatella) ([thread][mshand]); several more threads by title. Independent posters within each thread, two products.

**How Dave's app compares today.** The separation editor computes automatic voices that a re-run replaces; the reconstruction workspace is manual, with destination tracks that start empty, and the two layers are kept independent so "neither workflow can disturb the other" ([doc] `docs/part-extraction.md:155-158`). E5 plans anchor constraints with a scoped re-solve, pinned reviewed regions and previews of moves ([doc] `docs/research/DEVELOPMENT-ROADMAP.md:41-43`). Today there is no explode-with-review path inside the reconstruction workspace.

**Recommendation.** Show the separator's output as *proposed* ownership in the same note store, drawn distinctly from confirmed ownership; let the musician confirm fragments, then re-solve only the chosen voices and bars with confirmed notes as hard constraints, show the diff, let the alternative be auditioned, and commit as one undo step. Offer Reduce for checking. *Moderate*: V3's simulated gesture counts, Louie et al.'s steering study, and Dietvorst et al. on modifiable output; the musician-facing flow *Needs user testing*.

---

## 16. Non-musical transfers: each tied to a concrete editor use

The non-musical tools contribute less in features than in a stance: selection is an object, and history is something you can see. The table links each borrowed pattern to the place it would be used.

| Source | Pattern | Evidence | Concrete use in the reconstruction editor | Verdict |
|---|---|---|---|---|
| Photoshop | Shift add / Alt subtract / Shift+Alt intersect, plus Options-bar mode buttons | [DOC] [helpx][ps] | Every selector: click, marquee, ruler key, length strip, property panel, match results | ADOPT |
| Photoshop | Magic Wand tolerance, Select Similar, Grow; contiguous switch | [INF] (helpx body not returned) | "Select notes similar to this within tolerance", contiguous (chained through neighbours) or anywhere | ADOPT, verify |
| Photoshop | Quick Mask (selection as soft paint) | [INF] | Soft masks mean nothing for discrete notes; a binary paint-to-select brush is the useful remnant | REJECT (MODIFY as brush) |
| Lightroom Classic | History / Snapshots / Virtual copies; `\` | [PR] [Rob Sylvan][lr] | Undo history / named ownership checkpoints / parallel extraction schemes; A/B any two | MODIFY |
| Blender | F9 Adjust Last Operation; Shift+R repeat; Ctrl+Alt+R repeat history; Ctrl+Alt+Z undo history | [SRC] [keymap][blender] (panel contents not verified) | Retune "split at 1/8" or "find similar, transposition allowed" after running it; repeat "move to Alto" on the next passage | ADOPT |
| Blender | H / Shift+H / Alt+H; local view `/`; Alt+Z X-ray | [SRC] [keymap][blender] | Hide assigned voices to see what is left; isolate the selection; see stacked notes | ADOPT |
| Blender | Tap Tab toggles mode, drag opens a pie | [SRC] [keymap][blender] | Tap latches audition filter, hold makes it momentary | MODIFY (no pies v1) |
| Vim | `.` with count replacement; `q`/`@`/`@@` | [DOC] [vimhelp][vim] | Repeat the last verb on a new selection; named recipes such as "bass candidates → keep ≥ 1/8 → remove velocity < 30 → Transfer to Bass" | ADOPT dot; MODIFY macros |
| Kakoune / Helix | Keep/remove by predicate; split; save and combine; jumplist; primary selection | [DOC] [Kakoune][kak]; [Helix][helix] | Progressive narrowing with musical predicates; selection history; auditioning the primary match | ADOPT |
| VS Code | Ctrl+D / Ctrl+K Ctrl+D / Ctrl+Shift+L; Alt+Click; expand/shrink | [DOC] [VS Code][vscode] | Pattern-result review as selection growth (§14); note → chord → bar expansion | ADOPT |
| ParaView | Find Data query rows; Freeze Selection; Extract Selection with Preserve Topology; linked selection | [DOC] [ParaView][paraview] | Advanced select; live vs frozen saved selections; extraction that marks rather than moves; linked highlighting across roll, lanes and spectrogram | ADOPT |
| Dynamic queries | Live sliders with tight coupling; output becomes input | [E] Williamson & Shneiderman 1992, N = 18: faster in 4 of 5 tasks (p < .005), e.g. 58.8 s vs 189.9 s on one task; QUIS 110 vs 68 and 84 ([PDF][ws92]); Ahlberg et al. 1992, N = 18, "statistically significantly faster" ([record][awsrec]); framework in [Ahlberg & Shneiderman 1994][as94] | Duration, velocity and pitch range sliders that highlight live and can be committed directly | ADOPT |
| Final Cut Pro 13 | Audio skimming toggle, clip-limited skimming, skimmer ≠ playhead, tools always skim | [DOC] [Apple][fcp] | Hover to hear one voice; split tool always auditions at the pointer; Space plays from the pointer | ADOPT |
| Final Cut Pro X | Magnetic timeline | [PR] [Creative COW][cow] | Warning: never re-flow notes when ownership changes | REJECT |
| DaVinci Resolve | Trim type by pointer position | [PR] [Videomaker][resolve] | Warning: no hot-zone tools on small notes | REJECT |
| Audacity / Praat | Snap to peaks with Shift for free; Q remembered facet; play rectangles; some operations silently ignore the frequency selection | [DOC] [Audacity][audacity]; [Praat][praat] | Spectrogram alignment (W4); audition buttons; every operation must honour every facet of the selection or say it doesn't | ADOPT; REJECT the silent part |

The dynamic-query numbers come from simple database tasks; transfer to musical selection is inferred, and the trend and exception tasks where dynamic queries helped most resemble spotting misassigned notes only loosely.

---

## 17. Pattern verdict summary

Sorted by verdict, then by workflow section. "Strength" is the strength behind the verdict for this editor, not behind the product's documentation. Related patterns from the sections above are merged into one row where they would be built together.

| # | Pattern | Source (evidence) | Verdict | Strength | § |
|---|---|---|---|---|---|
| 1 | Click a ruler key to select a pitch; same pitch class in any octave | Live 12, Logic, Cubase, MuseScore [DOC] | ADOPT | Our judgement | 1 |
| 2 | Rule panel with Select and Deselect modes (highest, lowest, ranges, muted) | Studio Pro 8.2 [DOC] | ADOPT | Moderate | 1 |
| 3 | Select highest/lowest of each chord, then any generic verb | Logic 9.1.6 [DOC, old version] | ADOPT | Moderate | 1, 15 |
| 4 | "Similar" as a menu of named criteria; repeat without the dialog | MuseScore, SpectraLayers 8 [DOC]; Blender [SRC] | ADOPT | Our judgement | 1, 14 |
| 5 | Live range sliders (dynamic queries), including a non-destructive pitch fence | Williamson & Shneiderman 1992 [E]; Melodyne workflow [PR] | ADOPT | Moderate | 1, 16 |
| 6 | Select by state (muted, artefact, confirmed, owner) | Studio Pro [DOC] | ADOPT | Our judgement | 1 |
| 7 | Shift add / Alt subtract / Shift+Alt intersect, plus mode buttons | Photoshop, SpectraLayers 13 [DOC] | ADOPT | Moderate | 2, 10 |
| 8 | Filters intersect with the current selection; keep/remove by predicate | Dorico 5.1, MuseScore, Kakoune, Helix [DOC] | ADOPT | Our judgement | 2 |
| 9 | Selection history plus saved selections marked live or frozen | Helix jumplist, ParaView Freeze Selection [DOC] | ADOPT | Needs user testing | 2, 11, 14 |
| 10 | Grow/shrink by neighbour, select linked, expand to note → chord → bar | Blender [SRC]; Helix, VS Code [DOC] | ADOPT | Our judgement | 2 |
| 11 | Remembered selection facet toggled off and on | Audacity [DOC] | ADOPT | Our judgement | 2, 13 |
| 12 | Zoom to selection and to whole, anchored zoom, zoom stack, page-turn follow | Live 12, FL, Melodyne, Studio Pro [DOC] | ADOPT | Our judgement | 3, 11 |
| 13 | Loop tied to the selection's extent | Cubase [DOC]; Nash & Blackwell [E] | ADOPT | Moderate | 3 |
| 14 | Held momentary audition; held confine-to-selection; arrow-step audition | Studio Pro Listen tool, Melodyne [DOC] | ADOPT | Moderate | 4, 13 |
| 15 | Audition scopes as peers: selection, visible, all, excluding, in context; chase notes | Praat, Live 12 [DOC] | ADOPT | Our judgement | 4 |
| 16 | Play everything except the selection | none found in any doc read | ADOPT (new) | Our judgement | 4, 13 |
| 17 | Per-layer target / visible / locked; hold-to-focus | Bitwig, Live 12 Focus Mode [DOC] | ADOPT | Our judgement | 5, 8 |
| 18 | Built-in checkpoints instead of duplicate-repair-commit | Melodyne users [PR] | ADOPT | Needs user testing | 5 |
| 19 | Candidate-note swap; overtone hover; "select partials of this note" | Melodyne 5, SpectraLayers 13 [DOC] | ADOPT | Our judgement | 6 |
| 20 | Sonify notes against source audio; drag snaps to spectral peaks | Tony, Sonic Visualiser, Audacity [DOC] | ADOPT | Moderate | 6, 12 |
| 21 | Linked selection across views, with overview marks for hits and unassigned density | ParaView [DOC]; Shneiderman mantra [F] | ADOPT | Needs user testing | 7 |
| 22 | Transfer Notes to a named voice, one key, destination untouched | Studio Pro 8.2 [DOC] | ADOPT | Moderate | 8 |
| 23 | Linked, filter-defined voices over one note store | Sibelius 2025.2 [PR] | ADOPT | Moderate | 8, 15 |
| 24 | Constraints carried by the voice (mono, range), shown as violations | FL Studio [DOC] | ADOPT | Our judgement | 8 |
| 25 | Explicit join / glue / legato; click-through cycling of stacked notes | Live 12, FL, MuseScore [DOC] | ADOPT | Our judgement | 9 |
| 26 | Modifier-held key overlay (ExposeHK) | Malacria et al. 2013 [E] | ADOPT | Strong evidence | 10 |
| 27 | Quasimodes instead of latched tools | Live 12 [DOC]; Sellen et al. 1992 [E] | ADOPT | Strong evidence | 10 |
| 28 | Repeat last, repeat history, adjust last operation, dot repeat | Blender [SRC]; Vim [DOC] | ADOPT | Our judgement | 10, 16 |
| 29 | One-key before/after for display and audio | Lightroom Classic [PR] | ADOPT | Our judgement | 12 |
| 30 | Context blend fader (focus ↔ everything) | Melodyne Editing Mix Fader [DOC] | ADOPT | Needs user testing | 12, 13 |
| 31 | Batch dialog with strength slider, live audition, Cancel restores | Melodyne Quantize Time [DOC] | ADOPT | Our judgement | 12 |
| 32 | Batch operations skip hand-confirmed notes ("protect confirmed notes") | Melodyne Quantize Time [DOC] | ADOPT | Moderate | 6, 15 |
| 33 | Labelled undo history | Blender [SRC] | ADOPT | Our judgement | 12 |
| 34 | Hide ≠ mute | Blender [SRC] | ADOPT | Our judgement | 13 |
| 35 | Match review as selection growth (add next / skip / all) with a primary match | VS Code, Helix [DOC] | ADOPT | Needs user testing | 14 |
| 36 | Query-builder rows (array, operator, value) | ParaView Find Data [DOC] | ADOPT | Our judgement | 14 |
| 37 | Refine a query by example or region | SMILY [E, unverified this session] | ADOPT | Moderate | 14 |
| 38 | Chord rank and metric position with a visible onset tolerance | Dorico 5.1, Pro Tools 12.3 [DOC] | MODIFY | Moderate | 1 |
| 39 | Transform-style conditions as live rows, not a separate window | Logic [DOC] | MODIFY | Our judgement | 1 |
| 40 | Saved selections combined by set operators, named, plain set semantics | Kakoune [DOC] | MODIFY | Our judgement | 2 |
| 41 | Fold rows, extended to "fold to this voice's range" | Live 12, Bitwig [DOC] | MODIFY | Our judgement | 3 |
| 42 | Click-to-hear allowed during playback on a cue path | FL Studio [DOC] | MODIFY | Our judgement | 4 |
| 43 | Hover audio skimming limited to the hovered voice | Final Cut Pro 13 [DOC] | MODIFY | Needs user testing | 4, 13 |
| 44 | History / snapshots / virtual copies, with A/B between any two | Lightroom [PR]; Terry et al. 2004 [E, N=3] | MODIFY | Needs user testing | 5 |
| 45 | Detection correction as a layer that survives re-analysis | Melodyne Note Assignment Mode [DOC] | MODIFY | Moderate | 6 |
| 46 | Dependent layer re-derives from corrected evidence, previewed | Tony [DOC] | MODIFY | Our judgement | 6 |
| 47 | Re-solve after each annotation, scoped, with a diff | ISSE [E/system] | MODIFY | Moderate | 6, 15 |
| 48 | Inactive parts visible; unassigned always selectable, voices lockable | Studio Pro Edit Active [DOC] | MODIFY | Our judgement | 8 |
| 49 | Overlap removal as an explicit, previewed, scoped command | Studio Pro "No overlap" [DOC] | MODIFY | Our judgement | 9 |
| 50 | Tap toggles, hold is momentary (no pie menus in v1) | Blender Tab [SRC] | MODIFY | Needs user testing | 10 |
| 51 | Macros as named, visible recipes | Vim [DOC]; REAPER [INF] | MODIFY | Our judgement | 10 |
| 52 | "Mark as artefact" separate from muting for listening | Live 12 deactivate [DOC] | MODIFY | Our judgement | 13 |
| 53 | Explode with predictable rules plus preview and flags | Dorico v2 [DOC, old version] | MODIFY | Moderate | 15 |
| 54 | Ctrl add / Shift subtract selection keys | ParaView [DOC] | REJECT | Our judgement | 2 |
| 55 | Chord rank only through a macro language | Cubase Logical Editor [PR] | REJECT as primary | Moderate | 1 |
| 56 | Silent overlap overwrite on input | Live 12 [DOC] | REJECT | Our judgement | 9 |
| 57 | One click with two meanings: tool by click position, or delete in Draw mode | Melodyne [DOC]; Resolve [PR]; Live 12 [DOC] | REJECT | Our judgement | 6, 10 |
| 58 | Re-analysis discards edits | Melodyne 5 [DOC] | REJECT | Moderate | 6, 12 |
| 59 | Selected notes painted white so the owner is hidden | Studio Pro [DOC]; the app today | REJECT | Our judgement | 8 |
| 60 | Interacting editability preferences | REAPER [PR] | REJECT | Our judgement | 8 |
| 61 | Solo or mute hides notes | RipX [PR] | REJECT | Moderate | 13 |
| 62 | Automatic re-flow of related material | Final Cut Pro X magnetic timeline [PR] | REJECT | Moderate | 11 |
| 63 | Percentage similarity scores; per-hit modal accept/reject as the primary review | RX, SpectraLayers [DOC]; V3 [research]; [S] | REJECT | Moderate | 14 |
| 64 | Separation by note pitch or a fixed split point; explode-then-implode workarounds | Logic [DOC]; MuseScore [PR] | REJECT | Moderate | 15 |
| 65 | Operations that silently ignore part of the selection; fisheye distortion of the roll | Audacity [DOC]; Furnas [F] | REJECT | Our judgement | 7, 16 |

Rows 1–37 are the adoption list. Rows 54–65 are the "do not build" list, which matters as much for W2's gesture design as the adoption list does.

---

## 18. Not verified / gaps

**Products and behaviours not verified this session.**
- **REAPER**: native selection action names ("Select all notes with the same pitch" and similar), the Filter Events window fields, "One MIDI editor per project", editability options beyond Admiral Bumblebee's article, the Mouse Modifiers editor, cycle actions, razor edits in MIDI, take lanes and fixed item lanes (REAPER 7). The Cockos wiki returned unrelated content; GitHub refused access to the juliansader and ReaTeam script repositories, so no js_MIDI script code was read. Every REAPER item above marked [INF] is training knowledge.
- **Digital Performer**: no MOTU manual page was found; "Split Notes" is training knowledge only.
- **Finale**: Explode Music options were not read; its discontinuation in 2024 is training knowledge.
- **Logic Pro current version**: Select Highest/Lowest Notes is verified only in the 9.1.6 manual. The current Edit › Select submenu (Similar/Equal, Muted, Overlapped, Inside Locators, Toggle), Time Handles, Link/Catch modes and any "play selection only" command were not verified because Apple's pages came back truncated.
- **Cubase**: multi-part Key Editor active-part rules, current Select submenu (only Nuendo 8 documentation was read), Key Commands and Macros.
- **Sibelius**: filter option list (Top/Bottom note, Advanced Filter) and Arrange/Explode/Reduce rules; the Reference PDF was located but not read. Staff Filters evidence is a review, not documentation.
- **MuseScore 4**: Explode/Implode.
- **Melodyne**: Compare or A/B, spring-loaded tool switching, tool hotkeys, scale detection and snapping, the Correct Pitch macro's controls, whether Alt-confined playback is note-wise or time-wise, and the 38 unread posts of the Pro Recording Workshop thread.
- **Tony**: the 2015 accuracy and efficiency figures; the PDF was unreadable. Do not cite numbers from that paper. The slides' "about 10 minutes per minute of singing" figure comes from a separate project and is not attributed to Tony, so it is not used here.
- **Blender**: the Adjust Last Operation panel's contents and limits, F3 menu-search behaviour, numeric input in modal transforms; only the keymap bindings were read in source.
- **Photoshop**: Color Range, Select Similar/Grow wording, Quick Mask, Save/Load Selection, History Brush. **GIMP** channels. **Lightroom** before/after view modes (only a practitioner blog).
- **VS Code** command-palette shortcut display; **Vim** motion and text-object grammar.
- **DaVinci Resolve** JKL, Cut page dual timeline, trim details beyond a practitioner article; **Premiere** trim modes; **FCP** zoom to playhead.
- **Bitwig** note-event functions pages; **Live 12** MIDI Transformations behaviours; **Ardour** Note Selection page (found, not read); **Pro Tools** Select/Split action page and Note Selector tool.
- **bach / OpenMusic / MaxScore**: behaviour not verified (bot wall).
- **Several classic literature sources** in this file are marked unverified this session (Cockburn 2009, Hornbæk 2002, Dietvorst 2018, Cai 2019 SMILY, Birch 2012, Shneiderman 1996, Altmann & Trafton 2002).

**Forum coverage.** Reddit (r/Reaper, r/Logic_Studio, r/ableton, r/WeAreTheMusicMakers, r/composer), Gearspace, the Cockos forum and Logic Pro Help were not reached. KVR pages loaded only partly and often without per-post dates. No practitioner reports were collected on auditioning selections, on selecting inside overlapping or tiny notes, on mode errors in music tools, on forgotten solos, on find-similar review, or on Logic Flex Pitch, Ableton Convert to MIDI or Basic Pitch by name. Complaint sections above therefore under-represent those workflows, and should not be read as evidence that users are satisfied with them.

**About transfer.** No user study of a voice-separation or MIDI-reconstruction editor was found. Every verdict here transfers from neighbouring domains (trackers, text editors, image and spectral editors, data querying, clinical annotation) or from Dave's own simulations, and nothing was run in any third-party app or in Dave's app. Melodyne's error rates on Dave's material remain unknown, so the share of effort that goes to note-content correction (§6) versus ownership (§8, §15) is also unknown.

[live12]: https://www.ableton.com/en/live-manual/12/editing-midi/
[fsp]: https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm
[fl]: https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm
[bitwig]: https://www.bitwig.com/userguide/latest/working_with_note_events
[cubsel]: https://steinberg.help/nuendo/v8/en/cubase_nuendo/topics/midi_editors/midi_editors_note_events_via_select_submenu_selecting_r.html
[cubtop21]: https://forums.steinberg.net/t/no-selection-of-top-note-really/713998
[cubtop23]: https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888
[cubjump]: https://forums.steinberg.net/t/key-editor-jumps-to-start-when-selecting-a-new-track-event/958703.md
[logictransform]: https://support.apple.com/guide/logicpro/lgcp2158ce70/mac
[logic9]: https://help.apple.com/logicpro/mac/9.1.6/en/logicpro/usermanual/chapter_23_section_4.html
[logicsel]: https://support.apple.com/en-gw/guide/logicpro/lgcpa906bc30/10.7.3/mac
[logicdemix]: https://support.apple.com/guide/logicpro/lgcpf7c0f28c/mac
[logicipad]: https://support.apple.com/ro-md/guide/logicpro-ipad/shorten-overlaps-lpipb2ca9f41/1.1/ipados/17.0
[protools]: https://apps.avid.com/proToolsFirstHelp/version12.3/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.49.html
[dorfilt]: https://www.steinberg.help/r/dorico-pro/5.1/en/dorico/topics/write_mode/write_mode_selecting/write_mode_filters_r.html
[dorexp]: https://steinberg.help/dorico/v2/en/dorico/topics/write_mode/write_mode_arranging_exploding_t.html
[dorexpforum]: https://forums.steinberg.net/t/how-smart-is-explode/986668.md
[msh]: https://handbook.musescore.org/basics/selecting-elements
[mstop]: https://musescore.org/en/node/309568
[mshand]: https://musescore.org/en/node/90901
[bumblebee]: https://www.admiralbumblebee.com/music/2018/07/28/reaper-multitrack-midi-editing
[sib]: https://www.scoringnotes.com/reviews/sibelius-2025-2/
[kvr1]: https://www.kvraudio.com/forum/viewtopic.php?p=8889017
[kvr2]: https://www.kvraudio.com/forum/viewtopic.php?p=8987277
[melna]: https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live
[meltools]: https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live
[melplay]: https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live
[melquant]: https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_MacroTiming?env=logic
[prw]: https://www.tapatalk.com/groups/prorecordingworkshop/viewtopic.php?p=361310
[tony]: https://sonicvisualiser.org/tony
[tonyslides]: https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf
[corpus]: https://arxiv.org/pdf/2111.03895
[rx]: https://downloads.izotope.com/docs/rx6/43-find-similar/index.html
[slsim]: https://download.steinberg.net/downloads_software/SpectraLayers_8/help/Pro/_selecting_similar_patterns.html
[slharm]: https://download.steinberg.net/downloads_software/SpectraLayers_13/help/Pro/_harmonics_selection.html
[ripx]: https://www.soundonsound.com/reviews/hitnmix-ripx-deepaudio
[audacity]: https://manual.audacityteam.org/man/spectral_selection.html
[praat]: https://www.fon.hum.uva.nl/praat/manual/SoundEditor.html
[ps]: https://helpx.adobe.com/si/photoshop/how-to/add-to-subtract-from-selections.html
[lr]: https://lightroomkillertips.com/virtual-copies-and-snapshots-and-history-oh-my/
[lrreq]: https://community.adobe.com/feature-requests-676/p-make-it-easier-to-compare-two-snapshots-and-to-compare-one-snapshot-with-current-edit-664994
[blender]: https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py
[kak]: https://raw.githubusercontent.com/mawww/kakoune/master/doc/pages/keys.asciidoc
[kakcomb]: https://www.github.com/mawww/kakoune/wiki/Selections-combinations
[helix]: https://docs.helix-editor.com/keymap.html
[vim]: https://vimhelp.org/repeat.txt.html
[vscode]: https://code.visualstudio.com/docs/editing/codebasics
[paraview]: https://docs.paraview.org/en/latest/UsersGuide/selectingData.html
[ws92]: https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf
[as94]: https://www.cs.umd.edu/~ben/papers/Ahlberg1994Visual.pdf
[awsrec]: https://lccd.umiacs.umd.edu/node/17103
[fcp]: https://support.apple.com/guide/final-cut-pro/skim-media-vere9ba3609/mac
[resolve]: https://www.videomaker.com/how-to/editing/editing-technique/how-to-use-the-trim-tool-in-blackmagic-davinci-resolve/
[cow]: https://creativecow.net/forums/thread/magnetic-timeline-opinion-poll/
[nash12]: https://nime.org/proceedings/2012/nime2012_217.pdf
[nash14]: https://uwe-repository.worktribe.com/OutputFile/817284
[sellen]: https://billbuxton.com/ModeErrors.html
[grossman]: https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf
[exposehk]: https://core.ac.uk/download/162998396.pdf
[terry]: https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p711.pdf
[variolite]: https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf
[cockburn09]: https://doi.org/10.1145/1456650.1456652
[hornbaek]: https://doi.org/10.1145/586081.586086
[louie]: https://doi.org/10.1145/3313831.3376739
[dietvorst]: https://doi.org/10.1287/mnsc.2016.2643
[levy]: https://arxiv.org/abs/2103.04725
[smily]: https://doi.org/10.1145/3290605.3300234
[isse]: https://ccrma.stanford.edu/papers/isse-interactive-source-separation-editor
[shneid96]: https://doi.org/10.1109/VL.1996.545307
[mark08]: https://interruptions.net/literature/Mark-CHI08.pdf
[birch]: https://doi.org/10.1364/JOSAA.29.000313
[dorkey1]: https://forums.steinberg.net/t/voice-filters-in-key-commands/97646
[dorkey2]: https://forums.steinberg.net/t/keyboard-shortcuts-for-filter/112654
[adamczyk]: https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p271.pdf
