# Part III. Compose selections, hear them, then commit them

**Bottom line.** The reconstruction workspace already has the right grammar in embryo: select, refine with Split by length, hear with I and O, commit with X ([doc] `docs/superpowers/specs/2026-12-20-selection-audition-design.md:7-11`). What it lacks is breadth of operands, composability and a state model that treats the selection as something worth keeping. This part defines 24 primitives and 12 operand types precisely enough to implement, recommends a **selection-first grammar** (Kakoune/Helix style keep/remove plus set algebra, plus Vim-style dot-repeat of a whole refinement recipe), and proposes **five state layers**: persistent document, selection, presentation, listening and proposal. Each layer has its own persistence, undo and drawing rules. Mapping today's code into those layers turns up 21 behaviours. Fifteen conflict with the model and three partly conflict. Most of those conflicts come from one root cause: the selection is component-local React state that every verb, view change and mode toggle may silently clear or prune ([code] `src/features/extraction/ExtractionWorkspace.tsx:205-240, 610, 745, 762`). Six architectural decisions are expensive to reverse and should be settled before W2 adds content editing:
- stable note ids;
- ownership as claims, not a single-valued function;
- a labelled command log over the snapshot stack;
- selection as an app-level object;
- a proposal layer kept apart from the document;
- one shared note store.

The empirical support for this design is indirect. It comes from trackers (Nash & Blackwell), dynamic queries, mode-error experiments and human–AI studies, not from studies of voice-separation editors, because none were found. Every recommendation below is tagged with how strong its support is.

**Labels used here.** Literature: [E] empirical, [F] framework, [S] speculative or design recommendation (ours included). Software: [DOC] official documentation, [SRC] source code, [PR] practitioner report, [INF] inferred. Dave's repo: [code] read at path:line, [doc] repo document. Strength tags on recommendations: **Strong evidence**, **Moderate**, **Needs user testing**, **Our judgement**. Nothing in any third-party product was run or tested. Items marked "(unverified this session)" come from prior knowledge in the research notes and have not been checked. Key bindings mentioned here are the proposed defaults from `05-expert-interaction.md`, not the current ones, unless marked "today".

---

## 1. Twelve operand types, each defined so the computer and the musician agree

A primitive is only composable if every operand it accepts has a definition the musician can predict. The Cubase forum history shows the cost of leaving "chord" undefined. Logical Editor presets selected the single highest note of a part rather than each chord's top, context variables were limited to four-note chords as of 12.0.70, and separate posters in 2021, 2023 and 2024 could not get reliable top-note selection ([PR] [Steinberg forum 2021](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998); [Steinberg forum 2023](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888)). Logic 9's Select Highest/Lowest Notes defines a chord only as "whatever is selected" ([DOC] [Logic Pro 9 manual](https://help.apple.com/logicpro/mac/9.1.6/en/logicpro/usermanual/chapter_23_section_4.html), old version). Audio-derived MIDI never has exactly simultaneous onsets, so both approaches break on Dave's material [INF].

The rule proposed here: **every operand materialises to a set of note ids by one stated rule, and the editor can draw that rule** (brackets around chord clusters, a fence on the pitch ruler, a band on the time ruler). This is polymorphism in Beaudouin-Lafon & Mackay's sense: one instrument working on many object types ([F], AVI 2000, unverified this session). **Our judgement; Moderate support from the prior-art failures above.**

| Operand | Precise definition | How it is formed | Today in the code |
|---|---|---|---|
| **Note** | One note id with pitch, onset tick, end tick, velocity, channel, source track. | Click; arrow stepping. | `MidiNote` has `id`, `pitch`, `startTick`, `endTick`, `velocity`, `channel`, `sourceTrackIndex` [code `src/domain/midi/midiProject.ts:75-87`]. Ids are parser-local and "carr[y] no claim that parser-local note IDs identify content across imports" [code `src/domain/midi/noteCorrespondence.ts:1-4`]. |
| **Arbitrary selection** | A finite set of note ids, plus an optional *primary* note (the anchor for stepping, growth and inspection). | Any selector, or set algebra. | `Set` of ids plus `anchorId`, local to the workspace component [code `ExtractionWorkspace.tsx:205-206`]. |
| **Chord: struck** `C_on(a, τ)` | The anchor note *a* plus every note whose onset lies within τ ticks of *a*'s onset. It is anchor-relative, so long arpeggios do not chain. | Double-click; ladder rung `E`. | Exists as the "onset" cluster, Alt+double-click today [code `src/features/piano-roll/smartSelect.ts:31-74`; `ExtractionRoll.tsx:296-322`]. |
| **Chord: matched** `C_both(a, τ)` | Notes whose onset **and** release both lie within τ of *a*'s. This is the current default "chord", and it is the intersection of struck and released. | Double-click today. | `chordToleranceTicks(ppq) = max(1, round(ppq/8))`, a 32nd note, "a human-recorded take needs a little give" [code `smartSelect.ts:20-27`]. |
| **Chord: sounding** `S(t)` | Every note with `startTick ≤ t < endTick`: the vertical slice at time *t*, held notes included. | Click on the time ruler with a modifier, or a ladder rung. | Absent. Up/Down stepping already uses "sounds during the anchor" [code `extractionView.ts:190-233`]. |
| **Chord partition** `P_τ(X)` | For a set *X*: sort by onset, start a new cluster whenever a note's onset exceeds the *cluster's first* onset by more than τ. This is the operand that "keep the lowest note of **each** chord" needs. | Implicit in Refine by chord rank. | Absent. |
| **Phrase** | A connected melodic run from an anchor. Neighbours are connected if the pitch jump is ≤ *r* semitones and the gap is ≤ *g* ticks; flood fill in both directions. | Wand click; ladder rung. | `selectPhrase` and `notesAreConnected`, reach 1–12 with default 5 [code `smartSelect.ts:11-14, 181-229`]. The wand and ladder exist only in the separation editor. |
| **Rhythmic pattern** | A set of (metric position within bar, duration class) pairs, for example "off-beat semiquavers". | Refine by metric position (Pro Tools' Position criterion [DOC] [Pro Tools First 12.3](https://apps.avid.com/proToolsFirstHelp/version12.3/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.49.html)). | Absent. |
| **Harmonic region** | A time range carrying a musician-confirmed key or chord label (a document assertion). Membership in a region can then be tested: "in key", "chord tone", "non-chord tone". | Inspector: confirm key over a selection or bar range. | Absent. The symbolic study found that "a few musician confirmations (key regions) did more for precision than any algorithmic technique tried" [doc via audit, `symbolic-music-engine-research/01-executive-summary.md:12`]. |
| **Owner (voice or part)** | The set of notes whose current ownership claim names owner *o*, plus *o*'s properties (name, colour, profile constraints such as register or monophony). | Lane click; owner key; Refine by owner. | Two kinds today: separation **voices** (`voiceOverrides`, every note has one) and destination **tracks** (`extraction`, absence means unassigned) [doc `docs/part-extraction.md:155-158`]. |
| **Track** | An **export artefact**: one MIDI track generated from an owner at export. It is not an editing operand. | Export. | Today the track *is* the owner [code `src/domain/midi/partExtraction.ts:127-139`]. |
| **Time range** | `[t0, t1)` in ticks with an **explicit membership rule**: *starts in* (onset in range) or *sounds in* (overlaps the range). The default must be shown on the time-ruler band. | Ruler drag; marquee (time component); bar or loop range. | Marquee is a tick × pitch rectangle [code `ExtractionRoll.tsx:281-309`]. The membership rule is not shown. |
| **Pitch range** | `[p0, p1]`, inclusive MIDI numbers. | Drag on the keyboard ruler (Logic [DOC] [Logic 10.7.3](https://support.apple.com/en-gw/guide/logicpro/lgcpa906bc30/10.7.3/mac); FL Studio [DOC] [FL manual](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)); a range "fence". | Absent in reconstruction. |
| **Algorithmic relation** | A set of notes plus a relation computed by an algorithm. Four kinds: **match set** (seed ↔ match correspondences from Find similar); **voice-leading link** (note → its successor within an owner); **overtone relation** (note lies an octave, twelfth or double octave above a louder sounding note); **duplicate** (same pitch, overlapping). | Find similar; Inspect; Select similar. | Match sets exist with a correspondence table [code `src/features/extraction/PatternPanel.tsx:54-170`]. The others are absent. |

**Chord tolerance τ, stated explicitly.** Today τ = ppq/8 ticks, a 32nd note at any tempo [code `smartSelect.ts:25-27`]. That suits quantised chiptune. Whether it suits Melodyne or Basic Pitch onsets is unknown, because no error data on Dave's material exist ([doc] via audit: "No Melodyne evidence exists yet"). The recommendation has three parts:
- Keep ticks as the unit, because the roll is drawn in ticks.
- Expose τ in the Refine strip whenever a chord-based test is active.
- Draw the resulting cluster brackets live, so a musician can see why a note did or did not count.

A tempo-independent millisecond tolerance may suit performed MIDI better, but that is **Needs user testing**: no source in the notes measured onset spread in audio-to-MIDI output.

**Phrase leakage risk.** In dense polyphony, overlapping notes count as gap 0, so any overlapping note within *r* semitones joins the phrase [code `smartSelect.ts:193-200`]. The fill can therefore jump between inner voices [INF]. Phrase growth should be bounded by owner ("within the notes' current owner, or within Unassigned"), and the bound should be shown in the status line. **Our judgement.**

### Compatibility matrix: which primitive accepts which operand

● native · ○ accepted after materialising to note ids · – meaningless or refused (refusal must say why, as the command catalogue already does for unavailable commands [code `src/features/shortcuts/commandCatalog.ts:40-51`]).

| Primitive ↓ / Operand → | Note | Sel | Chord | Phrase | Rhythm | Harm. region | Owner | Track | Time | Pitch | Relation |
|---|---|---|---|---|---|---|---|---|---|---|---|
| Select | ● | ● | ● | ● | ● | ○ | ● | – | ● | ● | ● |
| Refine keep/remove | – | ● | ● (by rank) | ○ | ● | ● (in key, chord tone) | ● | – | ● | ● | ● |
| Grow | ● | ● | ● | ● | ○ | ○ | – | – | ○ | ○ | ● (to all matches) |
| Contract | – | ● | ● | ● | – | – | – | – | – | – | – |
| Invert | – | ● (within scope) | – | – | – | ○ (scope) | ○ (scope) | – | ○ (scope) | ○ (scope) | – |
| Union / Intersect / Subtract | ○ | ● | ○ | ○ | ○ | ○ | ○ | – | ○ | ○ | ○ |
| Group | – | ● | ○ | ○ | – | – | – | – | – | – | ● (match set → linked group) |
| Name / save | ○ | ● | ○ | ○ | ● (as live query) | ● | ● (as live query) | – | ● | ● | ● |
| Freeze | – | ● (live → ids) | – | – | ● | ● | ● | – | ● | ● | ● |
| Audition | ● | ● | ● | ● | ○ | ○ | ● | ○ (export preview) | ● | ○ | ● (seed vs match) |
| Exclude (artefact mark) | ● | ● | ○ | ○ | – | – | – | – | – | – | ● (overtone set) |
| Compare | ○ | ● | ○ | ○ | – | ● | ● | ● | ● | – | ● |
| Correct | ● | ● (batch) | ○ | ○ | – | – | – | – | – | – | ○ (fix octave pair) |
| Extract / Assign | ○ | ● | ○ | ○ | ○ | – | – | – | ○ | ○ | ● (accept matches) |
| Merge | – | ● (same pitch) | – | – | – | – | ● (owners) | – | – | – | ● (duplicates) |
| Split | ● (at time) | ● (by test) | – | – | ● | ● | ● (owner by test) | – | – | ● | – |
| Repeat last | ● | ● | ● | ● | ● | ● | ● | – | ● | ● | ● |
| Annotate | ● | ● | ● | ● | – | ● | ● | – | ● | – | ● |
| Inspect | ● | ● (summary) | ● | ● | – | ● | ● | ● | – | – | ● |
| Lock / pin | ● | ● | ○ | ○ | – | ● (key confirmation) | ● (whole owner) | – | ○ | – | – |
| Propose (re-solve) | – | ● (scope) | – | – | – | – | ● | – | ● | – | – |
| Accept / Reject / Steer | – | – | – | – | – | – | – | – | – | – | ● (a proposal) |
| Checkpoint / Variant | – | ○ (scope) | – | – | – | – | ● | – | ● | – | – |

The matrix is the test for "composability": if a cell is ● or ○, the combination must work without a special case. Today only the Note and Sel columns exist in the reconstruction workspace, and only Select, Refine (by length), Audition and Assign appear in the rows.

---

## 2. Twenty-four primitives, defined by what they read and what they write

Each primitive is defined by its operands, its result, whether it is undoable, and which state layer (section 4) it writes. "Writes Selection" means it changes the current selection object. "Writes Document" means it creates a labelled command. Key bindings refer to the proposed keymap in `05-expert-interaction.md` §15.

### 2.1 Building and refining the selection

| Primitive | Definition | Accepts → result | Undo? | Layer written | Key idea | Prior art | Strength |
|---|---|---|---|---|---|---|---|
| **Select** | Replace the selection with the materialised operand. Pointer modifiers turn it into set algebra (05 §5). | any operand → Sel | Not an undo step. Pushed to selection history. | Selection | click, marquee, `←→↑↓`, piano-key click, lane-name click | universal; MuseScore Replace/Add/Subtract [DOC] [MuseScore handbook](https://handbook.musescore.org/basics/selecting-elements) | Moderate |
| **Refine: keep / remove by test** | Partition the selection by a predicate and keep the matching (or non-matching) part. Predicates, with their strip letters: `D` duration, `P` pitch, `V` velocity, `R` chord rank (nth from top or bottom in `P_τ`), `M` metric position, `O` owner (a named owner, or "any owner"), `K` in confirmed key, `H` overtone of a louder sounding note, `U` duplicate. **Live preview** dims the part that will be dropped, whichever button you are about to press. | Sel × predicate → Sel | Not an undo step. History. | Selection | `F` opens the Refine strip in keep mode, `Alt+F` in remove mode; `F` again (or `Enter`) applies; a digit right after `R` sets the rank (Shift+digit counts from the top); any commit verb applies the strip and commits | Kakoune `<a-k>`/`<a-K>` [DOC] [Kakoune keys](https://raw.githubusercontent.com/mawww/kakoune/master/doc/pages/keys.asciidoc); Helix `K`/`Alt-K` [DOC] [Helix keymap](https://docs.helix-editor.com/keymap.html); Studio Pro Select Notes Select/Deselect modes [DOC] [Fender Studio Pro](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm); Dorico filters on a larger selection [DOC] [Dorico 5.1](https://www.steinberg.help/r/dorico-pro/5.1/en/dorico/topics/write_mode/write_mode_selecting/write_mode_filters_r.html) | **Strong evidence** for live, tightly coupled filter controls (dynamic queries, [E] N=18 within-subjects, faster in 4 of 5 tasks, p<.005 [Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf)). Transfer to music is [INF]. |
| **Grow to chord / phrase / same pitch / repeats** | Add structurally related notes. **Ladder growth** (`E`) steps note → matched chord → struck chord → release cluster → arpeggio → phrase → bar → repeat group → owner → all, from a deterministic anchor (the earliest selected note). **Lateral growth** (`Shift+G` menu) adds by similarity: `P` same pitch, `C` same pitch class (any octave), `D` same duration, `V` velocity band, `M` matches of this motif (repeats), `O` same owner, `S` same source channel or track. | Sel → Sel ⊇ old | No. History. | Selection | `E`; `Shift+G` then a letter | Dave's own ladder: "JetBrains' Ctrl+W for music" [code `src/features/piano-roll/selectionLadder.ts:7-31`], separation editor only; Blender `Shift+G` select similar menu, `Ctrl+NumPad±` more/less [SRC] [blender_default.py](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py); Helix `Alt-o` expand to parent [DOC]; MuseScore Same pitch/duration/voice [DOC] | Moderate |
| **Contract** | Step back down the ladder to the previous rung's set. Exact inverse of the last Grow, not a geometric shrink. | Sel → Sel ⊆ old | No | Selection | `Shift+E` | Dave's ladder [code]; VS Code shrink selection [DOC] [VS Code basic editing](https://code.visualstudio.com/docs/editing/codebasics) | Moderate |
| **Invert** | Complement of the selection **within an explicit scope**: the current visibility scope (default), the view window, a time range or an owner. The scope is shown in the result message. | Sel × scope → Sel | No | Selection | `Ctrl+Shift+A` | Live `Ctrl/Cmd+Shift+A` [DOC] [Live 12 manual §11.5.2](https://www.ableton.com/en/live-manual/12/editing-midi/); Cubase Select > Invert [DOC]; FL `Shift+I` [DOC] | Moderate |
| **Union / Intersect / Subtract** | Combine the current selection with another operand. Pointer forms: Shift = union, Alt = subtract, Shift+Alt = intersect, applied to any selector (marquee, click, piano key, lane name, named selection, Find results). | Sel × operand → Sel | No | Selection | pointer modifiers; `Shift+Alt+click` on a named selection | Photoshop [DOC] [Adobe helpx](https://helpx.adobe.com/si/photoshop/how-to/add-to-subtract-from-selections.html); SpectraLayers Replace/Add/Subtract/Intersect [DOC] [SpectraLayers 13](https://download.steinberg.net/downloads_software/SpectraLayers_13/help/Pro/_harmonics_selection.html); Kakoune `<a-z>` union and intersection [DOC] [Kakoune wiki](https://www.github.com/mawww/kakoune/wiki/Selections-combinations) | Moderate (convergent prior art; no empirical test) |
| **Group** | Bind a set of notes into a named, linked object, for example a motif occurrence group, so later operations can address "every occurrence" at once. The group is a document object. Its members keep their own owners. | Sel or match set → Group | Yes | Document | `Ctrl+G` | Bellingham et al. linked blocks [S] [PPIG 2014](https://ppig.org/files/2014-PPIG-25th-Bellingham.pdf); Sibelius 2025.2 linked decondensed parts [PR] [Scoring Notes](https://www.scoringnotes.com/reviews/sibelius-2025-2/) | Needs user testing |
| **Name / save selection** | Store the selection under a name, **either** as frozen ids **or** as a live query (predicate + scope) that re-evaluates as notes change. The kind is shown. | Sel → NamedSel | Creating, renaming and deleting are labelled commands (cheap to undo) | Selection (persisted in the session) | `Ctrl+B` (bookmark); recall from the Selections panel with pointer modifiers | Kakoune `Z` register [DOC]; Helix `Ctrl-s` save to jumplist [DOC]; ParaView Find Data query rows [DOC] [ParaView guide §7.3](https://docs.paraview.org/en/latest/UsersGuide/selectingData.html) | Needs user testing (no musical precedent: "None of the sources read documents this in piano rolls" [INF] from notes) |
| **Freeze** | Convert a live query into its current ids. Shown as a change from a dashed to a solid selection outline. | live Sel → frozen Sel | No | Selection | `F` or `Enter` in the Refine strip applies and freezes; `Ctrl+Enter` saves the live query instead | ParaView Freeze Selection [DOC] [ParaView guide §7.7](https://docs.paraview.org/en/latest/UsersGuide/selectingData.html) | Moderate |

### 2.2 Listening

| Primitive | Definition | Accepts → result | Undo? | Layer written | Key idea | Prior art | Strength |
|---|---|---|---|---|---|---|---|
| **Audition: only** | Restrict what sounds to the selection, intersected with the document mix (mute/solo). Transport position is unchanged. | Sel → audible set | No | Listening (temporary filter) | tap `A` latches; hold `A` momentary | Dave's `I` today [code `src/features/playback/auditionMode.ts:15-83`]; Melodyne Alt-hold confines playback to the selection [DOC] [Celemony playback](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live); FL Play selected (Y) [DOC] | **Strong evidence** for frequent, fast audition (Nash & Blackwell [E]: experts' median 13.2 s between auditions vs 67.2 s for novices, [NIME 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)); the specific control is Moderate |
| **Audition: exclude** | Everything eligible except the selection. "What is left if I take this voice out?" | Sel → audible set | No | Listening (temporary filter) | tap `Q` latches; hold `Q` momentary | Dave's `O` today [code]. **No surveyed product documents it** [INF] from notes. | Needs user testing (genuine opening) |
| **Audition: in context** | Play the selection at full level with the rest blended in on a continuous **focus ↔ context** fader. A pre-roll starts before the selection. | Sel × blend → audible mix | No | Listening | `Shift+Space`; fader in the listening chip | Melodyne Editing Mix Fader [DOC] | Moderate |
| **Audition: hold-to-hear** | Sound only while a key or button is held. Release stops, or returns to the previous listening state. | any → momentary audio | No | Listening (momentary) | hold `A` / `Q` / `C`; arrow stepping sounds each note (exists today [code `EW:796-821`]) | Studio Pro Listen tool plays while the mouse is held [DOC]; Melodyne arrow stepping sounds each blob [DOC] | **Strong evidence** for held over latched modes (Sellen, Kurtenbach & Buxton 1992 [E]: N=24 then N=15, the sustained pedal had the fewest mode errors and was fastest, [Buxton](https://billbuxton.com/ModeErrors.html)); the transfer to listening modes is [INF] |
| **Compare** | Toggle what is **heard and shown** between two states of the same scope, keeping the playhead: current ↔ original transcription, current ↔ checkpoint, variant A ↔ variant B, current ↔ proposal. | scope × (state A, state B) → displayed/audible state | No | Listening + Presentation (both, in step) | tap `C` toggles; hold `C` momentary | Lightroom `\` before/after [PR] [Lightroom Killer Tips](https://lightroomkillertips.com/virtual-copies-and-snapshots-and-history-oh-my/); Tony plays the estimate beside the original audio [DOC] [Tony](https://sonicvisualiser.org/tony); separation editor A/B sides `Alt+A`/`Alt+B` [code `src/app/keyboard/keyboardCommands.ts:457-478`] | Moderate |

### 2.3 Changing the document

| Primitive | Definition | Accepts → result | Undo? | Layer written | Key idea | Prior art | Strength |
|---|---|---|---|---|---|---|---|
| **Correct** (pitch, onset, duration, delete, add) | Change note **content**. It changes what plays, so no bare key may trigger it (05 §5). Delete removes the note id, and undo restores the same id. Add creates a new id with "user" provenance. | Note or Sel → changed notes | Yes, one labelled step per gesture | Document | `Ctrl+↑/↓` semitone, `Ctrl+Shift+↑/↓` octave, `Ctrl+←/→` nudge onset, `Ctrl+Shift+←/→` shorten/lengthen, `Delete`, hold `D` + drag to draw | Separation editor repair mode uses bare arrows today [code `src/app/keyboard/keyboardCommands.ts:175-264`]; Tony create/split/delete/merge [DOC]; Melodyne snap-to-plausible pitch [DOC] [Celemony tools](https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live) | Moderate; the "no bare key" rule is Our judgement |
| **Extract / Assign** | Set the ownership claim of every selected note to owner *o* (or Unassigned). Timing and pitch never change ([doc] "Extraction changes who owns a note, never when it plays", `docs/part-extraction.md:16-17`). **The selection survives** (section 4.2). | Sel × owner → claims | Yes; undo also restores the previous selection and focused owner | Document | `1`–`9` assign to owner n; `X` assign to the focused owner; `` ` `` or `U` to Unassigned; hold `X` + click/drag for rapid assignment | Studio Pro Transfer Notes [DOC]; Logic 9 select-lowest then cut/paste to a bass track [DOC] | Moderate |
| **Exclude (mark as artefact)** | Mark notes as "not a real note": still visible and selectable, silent in the mix, omitted from export by default. Reversible, and distinct from Delete. | Sel → artefact flag | Yes | Document | `Ctrl+0` (echoing Live's `0`) | Live `0` deactivates notes [DOC]; DAW-notes recommendation "mark as artefact" [INF]; V4 "DAW-style clean-up hurts" (F1 0.786 → 0.644) [doc via audit, `v4/01-executive-summary.md`] | Needs user testing |
| **Merge** | Join same-pitch fragments whose gap is below a threshold into one note (new id, parent links kept), **or** merge owner B into owner A. | Sel (same pitch) → Note; Owner × Owner → Owner | Yes | Document | `Ctrl+J` | Live Join `Ctrl/Cmd+J` [DOC]; FL glue `Ctrl+G` [DOC]; Tony merge [DOC] | Moderate |
| **Split** | (a) **Note** at a time point → two new ids with a parent link. (b) **Owner by test**: move the part of an owner that matches a predicate to a new owner. (c) **Selection by test** → two named selections. | Note × t; Owner × predicate; Sel × predicate | (a, b) yes; (c) no | Document (a, b); Selection (c) | `Ctrl+E` at pointer or playhead; "Split" button in the Refine strip | Live split `Ctrl/Cmd+E` [DOC]; Pro Tools Select/Split Notes [DOC]; Kakoune `S` split selections [DOC] | Moderate |
| **Lock / pin (confirm)** | Mark notes' ownership (and optionally their content) as **confirmed**. Proposals and re-solves treat them as hard constraints, and batch operations skip them unless told otherwise. | Sel or Owner → lock flags | Yes | Document | `L` lock; `Shift+L` unlock | Melodyne Quantize Time skips "notes fine-tuned manually" by default [DOC] [Celemony macro](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_MacroTiming?env=logic); Bitwig layer lock [DOC]; V3 "Confirmed and reviewed notes must be hard constraints" (scoping cut disturbed notes from a median of 162 to 50 per piece, simulated) [doc via audit]; Dave's `scopedResolve.ts` already expresses scoping as locking [code `src/domain/midi/scopedResolve.ts:1-18`] | **Strong evidence** within Dave's own simulations; Moderate externally |
| **Annotate** | Attach free text or a tag ("check against audio", "possible inner voice") to notes, a time range or an owner. Algorithms ignore annotations. | any → annotation | Yes (cheap) | Document | `T` (tag) | Secondary notation: Nash heuristic 5 [F] [Oxford Handbook chapter](https://uwe-repository.worktribe.com/OutputFile/817284); Garcia et al. on personal representations [F] | Moderate (framework) |
| **Checkpoint / Variant** | **Checkpoint**: a named snapshot of ownership (and content) for a scope, restorable later. **Variant**: a parallel alternative interpretation of the same scope (for example "SATB reading" and "melody + accompaniment") that can be auditioned and compared, with one variant active at a time. | scope → Checkpoint / Variant | Creating one is a labelled command. Switching variants is undoable. | Document | `Ctrl+Shift+K` checkpoint; variant switcher in the Compare chip | Terry et al. Parallel Pies (CHI 2004) [E, qualitative N=3] [PDF](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p711.pdf); Kery et al. Variolite [E] survey: 79% comment out code often, 72% duplicate files, 48% skip version control for exploration [PDF](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf); Lightroom snapshots and virtual copies [PR] | Moderate (small-N evidence that creators keep alternatives by ad hoc copies) |

### 2.4 Meta-primitives

| Primitive | Definition | Accepts → result | Undo? | Layer written | Key idea | Prior art | Strength |
|---|---|---|---|---|---|---|---|
| **Repeat last** | `.` (or `Shift+R`) re-applies the **last recipe**: every Refine and Grow step since the last *seed* gesture, plus the commit verb, using the current selection as the new seed. `Alt+.` repeats only the last document command. `>` repeats the recipe with its numeric parameters advanced (chord rank +1, owner +1). | Sel → (recipe output) | The commit inside the recipe is undoable as one step | Selection + Document | `.` (left-hand alias `Shift+R`), `>`, `Alt+.` | Vim `.` "Repeat last change, with count replaced" [DOC] [vimhelp repeat.txt](https://vimhelp.org/repeat.txt.html); Blender `Shift+R` repeat_last, F9 redo_last [SRC] [blender_default.py](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py); SpectraLayers Select Next Similar reuses last parameters [DOC] | Needs user testing (recipe granularity is our design) |
| **Inspect** | Show details on demand for the primary note or a summary of the selection: pitch name, onset as bar.beat, length in beats, velocity, owner and claim provenance, lock state, annotations, candidate alternatives (octave or overtone), key-region confirmation control. | Note, Sel, Owner, proposal → panel | No | Presentation | `I` toggles the inspector | Hover readout exists today [code `EW:987-1001`]; Melodyne hover shows the overtone series [DOC]; Shneiderman's "details on demand" [F] | Moderate |
| **Propose** (re-solve) | Ask an algorithm for an alternative ownership of a **scope** (selection, time range or owner), with locked notes as hard constraints. Result: a proposal object holding a diff (which notes change claim, from → to), provenance and a coarse ambiguity marking. Nothing in the document changes. | scope × locks → Proposal | No (proposal layer) | Proposal | `P` | Dave's scoped re-solve, separation editor [code `scopedResolve.ts`; `App.tsx:48-54, 417`]; ISSE paint → re-separate → listen → undo [E/system] [CCRMA](https://ccrma.stanford.edu/papers/isse-interactive-source-separation-editor); Cococo voice lanes [E] | **Strong evidence** for steerable, scoped automation over suggest-and-accept (Louie et al. 2020 [E] N=21 novices, controllability 5.9 vs 3.5, p<.0001 [PDF](https://youralien.github.io/files/cococo_chi2020_copy.pdf); Dietvorst 2018 [E, details unverified this session] modifiable algorithms used more [DOI](https://doi.org/10.1287/mnsc.2016.2643)) |
| **Accept / Reject / Steer** | **Accept** writes the proposal's claims (all, or the selected subset) as **one** labelled command. **Reject** records the proposal's content key (note ids + transformation), so the same proposal is not offered again after a re-search. **Steer** edits the inputs (lock more notes, change a constraint such as maximum voices, mark "more like this / not like this") and re-proposes. | Proposal → Document claims / rejection memory / new Proposal | Accept: yes, one step. Reject: yes, labelled. Steer: no. | Document (accept); Proposal (reject, steer) | `Tab`/`Shift+Tab` step, `X` (or `Enter`) accept into the focused owner, a digit accepts into owner n, `Shift+X` accepts the confident group, `R` rejects | VS Code `Ctrl+D` / `Ctrl+K Ctrl+D` add next / skip [DOC]; SMILY refine-by-example [E, details unverified this session]; V3 F1 "Accept all confident is one gesture" and V4 "A rejection is remembered" [doc via audit] | Strong in principle (over-reliance literature: Bansal 2021 [E] ~1,626 participants, explanations raised acceptance regardless of correctness, [PDF](https://aiweb.cs.washington.edu/ai/pubs/bansal-chi21.pdf); Levy 2021 [E] N=18 clinicians took less initiative with pre-populated suggestions, [arXiv](https://arxiv.org/abs/2103.04725)); the musical transfer Needs user testing |

**What is deliberately missing.** No primitive changes timing as a side effect of ownership, because the magnetic-timeline complaints show the cost of "an interface that is trying to anticipate where I want things" ([PR] [Creative COW](https://creativecow.net/forums/thread/magnetic-timeline-opinion-poll/)). No primitive deletes as a side effect of filtering. No primitive hides notes as a side effect of solo: RipX's solo hides blobs, and the reviewer wanted the other notes "visible and selectable while the vocal is soloed" ([PR] [Sound On Sound](https://www.soundonsound.com/reviews/hitnmix-ripx-deepaudio)). **Moderate.**

**More primitives are not the goal.** Twenty-four is already a larger vocabulary than the current eight verbs. Cockburn et al.'s vocabulary-extension problem [F] and Grossman et al.'s finding that 7 of 14 control participants never used hotkeys ([E] [CHI 2007](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf)) mean every primitive costs learning. The lever is that the 24 **compose** through one operand model and one modifier table, so a musician learns a grammar rather than a list. **Our judgement, consistent with the core synthesis.**

---

## 3. Selection-first beats verb-first when the operand must be heard before commitment

### Two grammars compared

| | Vim: operator + motion (verb first) | Kakoune / Helix: selection first (object first) |
|---|---|---|
| Form | `d2w`: the verb is chosen, then the motion names the operand, and the change executes at once. | `w` `w` (selection grows visibly) then `d`. The operand is visible before the verb. |
| Strength | Very compact. `.` repeats the whole change, motion included [DOC] [vimhelp](https://vimhelp.org/repeat.txt.html). Counts. | The operand is **visible** (and, here, **audible**) before commitment. Keep/remove filters (`<a-k>`, `<a-K>`, `K`, `Alt-K`) and split (`s`, `S`) refine it in steps [DOC]. Saved selections combine with union and intersection (`Z`, `<a-z>`) [DOC]. |
| Weakness | The operand is invisible until execution, so a wrong motion is discovered by undo. | Kakoune's `.` repeats only the last insert [DOC], so the cheap repeat of a whole change is lost. |
| Mode cost | Normal/insert modes are the canonical latched mode (Sellen et al. used vi [E]). | Still modal (normal/insert), but selection is not a mode. |

**Recommendation: selection-first, with keep/remove, set algebra and a Vim-strength dot-repeat.** The reason is specific to music. Dave's one recorded musician observation was that "refining a selection is fast, but the musician could not *hear* a selection on its own before deciding to extract it" ([doc] `selection-audition-design.md:7-11`). Nash & Blackwell's strongest flow predictors were visibility and progressive evaluation ([E] n=245, regression R²=.492) ([NIME 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)). A verb-first grammar defeats both, because the operand is neither seen nor heard until it has been acted on. Selection-first also matches the current code, which is already noun-then-verb [code `ExtractionWorkspace.tsx:594-612`]. **Moderate** (the framework and Dave's observation agree; no controlled test exists).

**Keep one thing from Vim.** The recipe repeat (`.`) restores what selection-first loses: the ability to apply "the same musical judgement" to the next passage in one key. The "recipe" is defined in §2.4: every Refine and Grow since the last seed, plus the commit. Seeds are click, marquee, arrow step, named-selection recall and Find. The recipe is shown as a one-line breadcrumb above the roll ("bars 9–16 · keep dur ≥ ½ beat · grow chord · keep lowest → Bass"). The breadcrumb addresses hidden state. The DAW notes proposed exactly this "selection recipe" display ([INF] notes, "top notes ∩ duration < 1/16 ∩ bars 12–20"). **Needs user testing.**

### Notation used in the worked chains

```
S ← seed                 replace selection (marquee, click, recall)
S ← S ▸ keep(p)          Refine: keep notes satisfying predicate p
S ← S ▸ drop(p)          Refine: remove notes satisfying p
S ← S ▸ grow(k)          Grow by structure k (chord, phrase, pitch, matches)
S ← S ∪ X | S ∩ X | S − X   set algebra with another operand X
♪only(S) ♪excl(S) ♪ctx(S)    audition filters (latched or held)
⇒ assign(S, Owner)       commit (document command, undoable)
rank↓1 = lowest of each chord in P_τ(S); rank↑1 = highest   (strip: R 1 = lowest, R Shift+1 = highest)
```

### Ten worked chains

Keys are the proposed defaults (05 §15). "Today" says what the current workspace needs for the same goal, from the audit.

| # | Goal | Chain | Keys | What the musician sees and hears at each step | Today |
|---|---|---|---|---|---|
| 1 | Bass line out of a piano-like texture | `S ← marquee(bars 9–16, below C4) ▸ keep(dur ≥ ½ beat) ▸ grow(chord) ▸ keep(rank↓1)`; `♪ctx(S)`; `⇒ assign(S, Bass)` | drag · `F` `D` (drag the histogram handle) `F` · `E` · `F` `R` `1` `F` · `Shift+Space` · `4` | Refine strip dims the short notes live; chord brackets appear; only the lowest note per bracket stays haloed; hear it in context; the notes turn Bass colour and **stay selected**. | Marquee, Split by length, slider, Keep long. "Keep lowest of each chord" does not exist, so the musician Alt-clicks each non-bass note, then picks the destination and presses X. The selection is cleared afterwards. |
| 2 | Next passage, same judgement | `S ← marquee(bars 17–24)`; `.` (repeat recipe: keep dur ≥ ½ · grow chord · keep rank↓1 ⇒ Bass) | drag · `.` | The breadcrumb shows the replayed recipe. Owner colour appears in one step. | Repeat every step by hand. |
| 3 | SATB from block chords | `S ← marquee(phrase) ▸ grow(chord) ▸ keep(rank↑1) ⇒ Soprano`; `Alt+←` (restore the chord selection from history) `▸ keep(rank↑2) ⇒ Alto`; or `>` to advance rank and owner together | drag · `E` · `F` `R` `Shift+1` `F` · `1` · `>` · `>` · `>` | Each press peels the next voice down from the top. Undo restores the previous chord-wide selection. | No chord-rank refine. One chord at a time by hand. |
| 4 | Melody over sustained chords | `S ← marquee ▸ grow(struck chord) ▸ keep(rank↑1) ▸ drop(dur < ⅛ beat)`; hold `A` (♪only) | drag · `E` `E` · `F` `R` `Shift+1` `F` · `Alt+F` `D` (drag) `F` · hold `A` · `1` | Hear the line alone while holding A; release; commit. | Split by length covers the duration part. No rank. |
| 5 | Strip ghost harmonics without deleting | `S ← Unassigned ▸ keep(overtone of louder sounding note) ▸ keep(velocity < v)`; hold `Q` (♪excl, hear the texture *without* them) `⇒ markArtefact(S)` | click the Unassigned lane name · `F` `H` `F` · `F` `V` (drag) `F` · hold `Q` · `Ctrl+0` | Hear whether the texture improves without the candidates; marking keeps them visible and reversible. | No velocity or overtone test. Delete does not exist in reconstruction. The commercial study notes users "delete low-velocity harmonics → redraw by ear" [doc via audit]. |
| 6 | Interleaved bass and melody in one channel | `S ← channel(3) ▸ keep(pitch < C3) ⇒ Bass`; `S ← channel(3) ▸ drop(owned) ⇒ Melody`; listen `♪excl(Bass)` | `Shift+G` `S` (same source channel) · `F` `P` (drag fence) `4` (a commit verb applies the open strip) · `Shift+G` `S` · `Alt+F` `O` `2` | Two keys per destination, no destination switching, because digits assign directly. | Destination switching between gestures, which the audit lists as an implied-assumption risk ("One destination at a time is enough"). |
| 7 | Every occurrence of a riff | `S ← marquee(riff, ≥5 notes)`; `Shift+G M` (grow to matches: a proposal); `Tab`… `X` / `R`; `Shift+X` accepts the confident group | drag · `Shift+G` `M` · `Tab` `X` `Tab` `R` … · `Shift+X` | Matches appear in place as outlined proposals; the overview strip marks them; each `Tab` auditions seed then match; one undo step for the accepted batch. | Find similar from 3 notes, percentage scores, one-at-a-time mouse accept, rejections lost on re-search [code `PatternPanel.tsx:109, 140-142`; `EW:1541-1547`]. |
| 8 | Lock what is right, re-solve what is not | `S ← soprano phrase ⇒ lock(S)`; `S ← bars 9–16`; `P` (propose re-solve with locks); `C` (compare current ↔ proposal); `X` / `R` | click lane · `L` · drag · `P` · tap `C` · `X` | A diff shows only notes whose claim would change; hold `C` to hear the alternative; locked notes never move. | Possible only in the separation editor's scoped re-solve, not in reconstruction. |
| 9 | Pad vs arpeggio sharing one chiptune channel | `S ← channel ▸ split(dur ≥ threshold) → owners Pad, Arp` | `Shift+G` `S` · `F` `D` (drag handle on a **binned** histogram) · "Split to owners" | One action creates two owners; hold `A` on each to check. | Split by length on exact tick durations, one histogram bar per distinct length; Keep long, then extract, then reselect for the other half [code `lengthSplit.ts:8-43`]. |
| 10 | Reusable live query | `Q_bass ← live(Unassigned ∧ pitch < C3 ∧ dur ≥ ½)`; later `S ← marquee(bars 33–40) ∩ Q_bass`; freeze `⇒ Bass` | `F` … `Ctrl+Enter` (save as live) · drag · `Shift+Alt+click` "bass candidates" in the Selections panel · `4` | The dashed outline means live; intersect with the region; the outline goes solid at commit. | No saved selections. |

**Interaction-cost check.** Chain 1 today requires the musician to deselect each non-bass note by hand. The number of pointer actions therefore grows with the number of chords, while the proposed chain stays constant at about ten keystrokes and two drags. 05 §16 gives operator counts for chains 1, 2 and 7. **Needs user testing**: these are design estimates, not timings, and the "about five seconds" duration-filter observation is Dave's own manual test, not repo data ([doc] audit Q4).

---

## 4. Five state layers, each with its own persistence, undo and drawing rules

### 4.1 The model at a glance

| Layer | What belongs | Persisted in session file? | Undo participation | Who may change it | How it is drawn |
|---|---|---|---|---|---|
| **1. Persistent document** | Notes (stable ids, content, provenance), **ownership claims** (owner, source, time), locks/pins, artefact marks, annotations, key and harmony confirmations, owners (name, colour, order, profile), groups, checkpoints and variants, rejection memory for proposals. | Yes, everything. | Every musical change is a **labelled command**; one gesture = one entry. Cosmetic owner changes (rename, recolour, reorder) are recorded but **skipped by Ctrl+Z**; see 4.3. | The user, directly, or by accepting a proposal. Algorithms **never** write directly. | Owner colour fills every note, **including selected ones**. Lock glyph or thick outline. Artefact hatch. Annotation flags. Key bands on the ruler. |
| **2. Selection** | Current selection object (frozen ids **or** a live query + scope; primary note), selection history (back/forward ring), named selections, **focused owner** (today's "destination"). | Named selections and the focused owner: yes. Current selection and history: yes (resumption cue). | **Not an undo step itself**, but every document command stores the selection and focused owner **before and after**, and undo restores the *before* values. | The user. Commands may *transform* the selection (Grow, Refine) but not discard it. Views may not change it. | Halo or outline on top of the owner fill (never a white fill). Dashed outline = live query; solid = frozen. Count chip: "23 selected · 4 off-screen · 2 hidden". |
| **3. Presentation / view** | Time and pitch zoom/scroll, visibility filter, fold, colour mode, lane layout (owner lanes as **views** of the one store), overview strip, inspector visibility, splitter sizes, previous-zoom stack. | Yes for layout and visibility (some already are); the view window per visit, as today. | No. "Previous zoom" has its own small stack. | The user; auto-reveal on stepping. | n/a (it *is* the drawing). |
| **4. Listening** | (a) **Document mix**: owner mute, solo, level, sound. (b) **Temporary audition filter**: only / exclude / focus ↔ context blend / compare source. (c) **Momentary**: hold-to-hear, note blips, arrow-step sounding. | (a) yes, mute **and** solo, with a warning on open if any solo is active. (b) no. (c) no. | No. | The user. A latched filter (b) is cleared by `Esc` or by its own key. A momentary state (c) ends on release or window blur. | Inaudible notes are drawn desaturated or hatched. A listening chip names the active filter and the audible/eligible count, and stays visible whenever (a) or (b) differs from "everything". |
| **5. Proposal** | Algorithmic outputs **with provenance** (algorithm, parameters, seed, document version), per-proposal state (pending / accepted / rejected / stale), the diff, coarse ambiguity markers, match sets. | Pending proposals: optional (they can be recomputed). Rejections: yes, but they live in the document as decisions. | Proposals themselves: no. Accept and Reject are document commands. | Algorithms create proposals. Only the user accepts, rejects or steers. | Outlined ghosts in a proposal hue, distinct from every owner colour. Diff arrows from → to owner. Ambiguity markers as region bands, not per-note numbers. Overview-strip ticks. |

```
               reads ↓                                  writes ↓
┌────────────────────────────────────────────────────────────────────────┐
│ 5 PROPOSAL   algorithm output + provenance + diff        algorithms     │
│              ── Accept / Reject (user) ──────────────────────┐         │
├──────────────────────────────────────────────────────────────▼─────────┤
│ 1 DOCUMENT   notes · claims · locks · marks · annotations  labelled cmds│
│              owners · groups · checkpoints/variants · rejections        │
├────────────────────────────────────────────────────────────────────────┤
│ 2 SELECTION  current (ids | live query) · primary · history ·          │
│              named selections · focused owner        user; cmds record  │
│                                                      before/after       │
├────────────────────────────────────────────────────────────────────────┤
│ 3 VIEW       zoom · scroll · visibility · fold · lanes    user only     │
│              (never edits SELECTION; reports hidden counts instead)     │
├────────────────────────────────────────────────────────────────────────┤
│ 4 LISTENING  (a) mix: mute/solo/level   (b) filter: only/excl/blend    │
│              (c) momentary: hold, blips   →  audio engine (never writes │
│                                              DOCUMENT)                  │
└────────────────────────────────────────────────────────────────────────┘
 Export reads DOCUMENT only (claims → tracks). Listening and view never
 change what is exported.
```

### 4.2 The selection as an object

The selection is promoted from React component state to an app-level object. Here is its shape, as a design schematic rather than code:

```
Selection
  kind: frozen | live
  ids: Set<NoteId>                 (frozen; or the last evaluation of a live query)
  query?: { predicate, scope }     (live only; e.g. Unassigned ∧ dur ≥ ½ beat, scope = bars 9–24)
  primary?: NoteId                 (anchor for stepping, growth, inspect)
  recipe: [step…]                  (Refine/Grow steps since the last seed, for "." and the breadcrumb)
SelectionHistory: ring of Selection (back = Alt+←, forward = Alt+→)
NamedSelection: { name, Selection }
FocusedOwner: OwnerId | Unassigned
```

```mermaid
stateDiagram-v2
    [*] --> Empty
    Empty --> Frozen: click / marquee / arrow step / recall frozen
    Empty --> Live: Refine strip open, or recall live query
    Frozen --> Frozen: Grow / Contract / Refine applied / set algebra\n(old value pushed to history)
    Frozen --> Live: open Refine strip (preview is a live query over S)
    Live --> Live: drag threshold, change predicate (preview updates live)
    Live --> Frozen: F or Enter (apply = freeze) / any commit verb
    Live --> Named: Ctrl+Enter (save live query)
    Frozen --> Named: Ctrl+B (save ids)
    Frozen --> Frozen: commit verb (assign, lock, mark)\nselection survives, marked "committed"
    Frozen --> Empty: Esc (pushed to history; Alt+← restores)
    Frozen --> Frozen: Ctrl+Z restores selection-before-command
    Named --> Frozen: recall (with set-algebra modifiers)
```

**The selection survives commits.** Today Extract, Unassign, Move-to-lane, New track and the rapid toggle all clear it [code `EW:610, 745, 762`], and undo does not bring it back [code `EW:610`; audit Q2]. Keeping it lets the musician hear the just-committed notes in context, press `.` to repeat on a new seed, or undo and re-refine without reselecting. After a commit the halo changes to a "committed" style, and the next seed gesture replaces it. **Needs user testing.** Photoshop keeping its marquee after an operation is a familiar precedent, but that is [INF] (not verified this session).

### 4.3 Where strict separation helps

1. **Listening never writes the document.** This is already a decision: "Selection auditioning is a transient listening filter, never document state" ([doc] `docs/research/DECISIONS.md`). Keep it absolute. It is why "a forgotten mute never changes the answer to 'what is left?'" ([doc] `part-extraction.md:61-64`), and why export reads only claims. **Moderate.**
2. **Proposals never write the document except through Accept.** The over-reliance evidence is the reason. Pre-populated suggestions reduced clinicians' initiative ([E] Levy 2021, N=18). Explanations raised acceptance whether or not the AI was right ([E] Bansal 2021). People use algorithms they can *modify* ([E] Dietvorst 2018, unverified this session). A proposal layer with an explicit diff is the "shared representation" Heer argues for ([F] [PNAS 2019](https://doi.org/10.1073/pnas.1807184115)). **Strong in principle; musical transfer Needs user testing.**
3. **The view never edits the selection.** Today a visibility change, an extraction, an undo or a destination change in Active view silently prunes the selection to `contents.selectable` [code `EW:226-240, 826`]. Sibelius 2025.2 users are warned that filters "can hide material by mistake" ([PR] Scoring Notes), and Audacity's silent "other effects … ignore the frequency range" is the pattern to avoid ([DOC] [Audacity manual](https://manual.audacityteam.org/man/spectral_selection.html)). Keep hidden notes selected, show "2 hidden" in the count chip, and let verbs act on the whole selection, with the hidden count named in the status. Offer one command, "Drop hidden from selection". **Moderate.**
4. **Separation hypotheses are proposals, user ownership is document.** Today voices (every note always has one, re-run replaces them) and tracks (confirmed only) are two parallel ownership layers ([doc] `part-extraction.md:155-158`). In the five-layer model the separator's output is a proposal with provenance (`assignmentProvenance.ts` already records algorithm, mode and version [code `src/domain/midi/assignmentProvenance.ts:1-15`]), and the musician's claims are the document. Both draw from one note store. **Moderate; see section 5.**
5. **Cross-workspace undo must be visible.** Ctrl+Z in reconstruction can undo a separation-editor voice edit that is not visible there ([doc] `part-extraction.md:164`; [code] `App.tsx:2309`). Until the stores merge, label each entry with its workspace and show it in the Undo tooltip ("Undo: assign 12 notes to Voice 3 (Separation editor)"). **Our judgement.**
6. **Export readiness reads only the document.** This is already true: `setExportResult(null)` runs on every dispatch [code `App.tsx:543-549`]. Keep it.

### 4.4 Where user intent should override architectural symmetry

Strict layering would say "undo touches only the document" and "the selection is ephemeral". Musicians' intent says otherwise in several specific places.

| # | Situation | Symmetric answer | Intent-first answer (recommended) | Strength |
|---|---|---|---|---|
| 1 | Undo an extraction | Restore ownership only | **Restore the selection and focused owner that preceded the command.** Without this, a mis-extract costs Undo plus a full reselect (audit Q2, "Viscosity"). | Our judgement; Needs user testing |
| 2 | Undo `createTrack` | Track gone; destination setting untouched, so it dangles [code `EW:153-154, 207-211`] | Undo restores the previous focused owner too. | Our judgement |
| 3 | Re-search after rejecting matches | Proposal layer is transient, so rejections vanish (today they are indices into the list [code `EW:266-309`]) | **Remember rejections across re-search and across sessions**, keyed by content (seed ids + match ids + transformation), as V4 specified: "A rejection is remembered so the proposal is not offered again" [doc via audit]. `Ctrl+Z` can undo a reject. | Moderate (Amershi G12 "remember recent interactions" [F]) |
| 4 | Hiding notes that are selected | View is independent, so prune | **Never drop silently**; report "2 selected notes are hidden". | Moderate |
| 5 | Solo across sessions | Listening is transient, so don't save (today mute is saved, solo is not [code `extractionSettings.ts:37-57`; `EW:205-309`]) | Persist **both** mute and solo, so a reopened session sounds as it was left. Show "Solo active: Bass" on open, with one key (`Shift+S`) to clear all solos, because forgotten solos are a classic pitfall ([INF]: no forum quote gathered). | Our judgement |
| 6 | Rename or recolour an owner | Document change, so undo step (today [code `editorCommand.ts:23-73`]) | Record it in the history panel, but **skip it with Ctrl+Z**: renaming again is direct and costs nothing, while an interleaved cosmetic entry makes "undo my last musical change" unpredictable. **Deleting** an owner changes ownership, so it stays on the stack. | Our judgement |
| 7 | Toggle mute or solo while "Listen to" is set | Today mute/solo silently switches Listen-to back to the mix [code `EW:850-851, 856`] | No silent coupling. One listening model (4.5) in which mute/solo is layer (a) and "selected only" is layer (b), so they compose instead of overriding each other. | Moderate |
| 8 | Extract while hearing "Exclude selected" | Selection is cleared, so the extracted notes become audible again ([doc] `selection-audition-design.md:70-71`) | With the selection kept after commit, exclusion persists, which matches the intent "keep hearing what is left". Offer "exclude follows the committed owner" as the default and test it. | Needs user testing |
| 9 | `Esc` | One meaning | A **cascade**, one level per press: cancel the drag → close the popup or strip → clear a latched audition filter → clear the selection (pushed to history, restorable with `Alt+←`). | Our judgement |
| 10 | `Ctrl+A` | All selectable notes in the visibility mode, whole piece (today [code `EW:936-940`]) | Keep the whole-piece scope, but report "312 selected · 280 off-screen" so the off-screen part is never a surprise. | Our judgement |
| 11 | A proposal touches notes the musician looked at but did not lock | Algorithm may move any unlocked note | V3 lists re-solves moving notes the user "looked at but did not mark" as a risk [doc via audit]. Offer "treat reviewed regions as locked" (review coverage tracking), off by default, then test. | Needs user testing |
| 12 | Batch operations on edited notes | All selected notes | Skip user-confirmed or hand-edited notes by default, with an explicit "include edited" override, as Melodyne Quantize Time does [DOC]. | Moderate |

### 4.5 One listening model replaces two overlapping controls

Today "Listen to: Selected notes" ignores mute and solo and seeks to the selection's first onset. "Audition: Selected only" (I) intersects with mute, solo and Listen-to and never moves the playhead. Both can be on at once ([code] `extractionView.ts:65-73, 105-138`; `EW:343-345, 377-383`), and the spec deferred consolidation ([doc] `selection-audition-design.md:44-45`). Proposed replacement:

```
audible(t) = Source  ∘  Mix(a)  ∘  Filter(b)  ∘  Momentary(c)
  Source   : Current parts  |  Original transcription  |  Proposal / Variant  (Compare toggles)
  Mix (a)  : owner mute / solo / level                    (document listening, persisted)
  Filter(b): all | only(S) | exclude(S) | focus↔context blend (temporary, latched, Esc clears)
  Moment(c): while held, overrides (b)                     (ends on key-up or window blur)
Transport : independent; "in context" (Shift+Space) starts a pre-roll before S, it never seeks silently
```

The current "Unassigned only" and "Active track" choices become Mix (a) presets: "solo Unassigned" and "solo focused owner". **Moderate** (Melodyne's continuous fader [DOC]; Nash's audibility evidence [E]); the exact composition is **Our judgement**.

### 4.6 Every current behaviour mapped into the model

Conflict marks: **✗** conflicts with the model · **~** partial · **✓** consistent.

| # | Current behaviour | Evidence | Belongs in | Today it lives in | Mark | Resolution |
|---|---|---|---|---|---|---|
| 1 | Selection is local `useState`, lost on leaving the workspace | [code] `EW:205-206`; [doc] `part-extraction.md:149` | 2 Selection (app-level, persisted) | Component-local transient | ✗ | Lift to an app store; persist current + named selections. |
| 2 | Selection pruned to selectable on visibility, extract, undo or destination change | [code] `EW:226-240, 826` | 3 must not write 2 | View writes selection | ✗ | Keep hidden notes selected and report hidden counts. |
| 3 | Verbs clear the selection | [code] `EW:610, 745, 762` | 1 command records 2 before/after | Commands discard 2 | ✗ | Selection survives commits. |
| 4 | Undo doesn't restore the selection | audit Q2 | Undo restores 2-before | Not stored | ✗ | Store selection and focused owner in each history entry. |
| 5 | Destination is a non-undoable session setting; can dangle after undo | [code] `extractionSettings.ts:37-57`; `EW:153-154` | 2 (focused owner), restored by undo | Session setting | ✗ | Focused owner in the selection layer; undo restores it. |
| 6 | Rapid extraction is a latched mode that clears the selection when toggled | [code] `EW:753-768` | Quasimode (hold `X`); not state | Latched mode | ✗ | Replace with hold-to-use; see 05 §7. |
| 7 | Visibility, arrangement height, export flag persisted in session | [code] `sessionFile.ts:711-726` | 3 View, persisted | Session | ✓ | Keep. |
| 8 | Viewport cached per visit, keyed by workspace key | [code] `EW:104-109, 190-203` | 3 View | Ref cache | ✓ | Keep. |
| 9 | Mute persisted, solo not | [code] `extractionSettings.ts`; `EW:205-309` | 4a, both persisted | Split | ✗ | Persist both; warn on open. |
| 10 | Two listening controls (Listen-to and Audition) overlap | [code] `extractionView.ts:65-138` | 4 Source + Mix + Filter | Two parallel controls | ✗ | One model (4.5). |
| 11 | Mute/solo toggles silently reset Listen-to | [code] `EW:850-856` | 4a and 4b compose | Coupled | ✗ | Remove the coupling. |
| 12 | Excluded or muted notes look identical to audible ones | [doc] `selection-audition-design.md:53-55` | 4 drawn on the roll | Not drawn | ✗ | Desaturate or hatch inaudible notes; listening chip. |
| 13 | `silentAuditionReason` passes the in-piece count twice | [code] `EW:429` | 4 feedback | Bug | ✗ | Pass `audibleAhead` separately (bug fix). |
| 14 | Pattern rejections are indices, lost on re-search, variation change or dock close | [code] `EW:266-309`; [doc] `pattern-discovery.md:28-30` | 5 with rejection memory in 1 | Transient indices | ✗ | Content-keyed, persisted rejections. |
| 15 | Proposal holds the project snapshot it was computed against; invalidated on note change | [code] `EW:266-309` | 5 with provenance + staleness | Same | ✓ | Keep, and mark stale rather than discard where possible (V4 `stale` [doc via audit]). |
| 16 | Any roll gesture clears the active match and preview | [code] `EW:770-773` | 5 independent of 2 | Coupled | ~ | Clearing the *preview* is fine; keep the result list and position. |
| 17 | Pattern excerpt replaces the playback source and disables the audition control | [code] `EW:318-332, 376-383` | 4 Source = proposal; Filter still usable | Special path | ~ | Make "hear match" a Compare/Source case, so in-context A/B works (V3 F1 asks for "alone, then in context" [doc via audit]). |
| 18 | One unlabelled snapshot undo stack, shared across workspaces, 500 deep | [code] `editorHistory.ts:16-70`; `App.tsx:2309-2326` | 1 labelled command log | Snapshots, no labels | ✗ | Wrap snapshots in labelled entries (section 5). |
| 19 | Track rename, recolour and reorder are undo steps | [code] `editorCommand.ts:23-73` | 1, but skipped by Ctrl+Z | On stack | ~ | 4.4 row 6. |
| 20 | Selected notes are drawn white with an orange halo, hiding the owner colour | [code] `drawExtraction.ts:14, 96-146` | 2 drawn **over** 1 | Replaces 1 | ✗ | Owner fill + halo; see `09-visual-organisation-and-wireframes.md`. |
| 21 | Split preview always dims the short side, even before Keep short | [code] `EW:255-261`; `drawExtraction.ts:124-134` | 2 live preview of the pending action | Fixed side | ✗ | Dim whichever side the pending action (or hovered button) drops. |

Also consistent with the model: export from claims only (✓), voices and tracks stored as ids only ("The layer stores note ids only" [doc] `part-extraction.md:155-168`, ✓), the V4 plan of `protected` and `stale` (✓), and the existing separation-editor scoped re-solve with locks (✓, [code] `scopedResolve.ts`). Teal pattern targets drawn even when the visibility mode hides them [code `drawExtraction.ts:137-146`] are acceptable **if** labelled "includes 3 hidden notes" (~). Whether hidden-but-teal targets can be accepted is an open question in the audit, and should be settled by the same rule as 4.3 item 3.

---

## 5. Six decisions that get more expensive with every feature added

All of W2 (content edits), W3 (loops), W5 (navigable selections), E3 (batch accept), E4/E5 (profiles, anchors) and the V4 repair queue are being designed to land on the current state model (audit Q3). The cheapest time to change the six items below is before W2's "explicit edit modes" spec is written ([doc] `docs/reconstruction-workspace.md:57-58`; no W2–W5 spec exists yet in `docs/superpowers/specs/`).

| Decision | Today | Recommendation | Why it is expensive to reverse later | Strength |
|---|---|---|---|---|
| **Stable note ids** | Ids are parser-local; cross-import correspondence is computed, "deliberately carries no claim that parser-local note IDs identify content across imports" [code `noteCorrespondence.ts:1-4`]. Content edits are sparse overlays keyed by id (`updatedById`, `deletedNoteIds`, `createdById`) [code `editorDocument.ts:43-55`]. | (a) Ids never change within a document's life, including across separation re-runs. (b) Split and merge mint new ids **with parent links**, so claims, locks and annotations can follow. (c) Re-import or re-transcription maps old ids to new ones through the existing correspondence machinery, and **replays** claims, locks and corrections, reporting what could not be mapped. | Every layer (claims, locks, annotations, named selections, rejection memory, checkpoints) keys on ids. Melodyne shows the failure mode: changing the detection algorithm means "all editing that has been performed on the notes previously is lost" ([DOC] [Celemony NA mode](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)). | **Moderate** (documented failure in a market leader; V4 and symbolic studies assume id-keyed layers) |
| **Ownership as claims** | Ownership is "a function, not a list of copies": "a note can have at most one owner by construction" [code `src/domain/midi/noteOwnership.ts:1-9`]. A second, parallel function holds separation voices. | A claim record per note: `{owner, source: user | accepted-proposal | separator, locked, at}`. Allow **more than one user claim** where the musician asserts a doubling or unison, so one note can export to two parts. Separator voices become claims with `source: separator` (a proposal provenance), not a second store. | Unisons and doublings are common in reduced textures. Garcia et al. found composers' representations are personal ([F]), and Cambouropoulos distinguishes perceptual streams from notated voices ([F], unverified this session). A single-valued map baked into export, sessions (format 3) and undo is hard to widen later. Sessions written by older builds are already refused across format changes ([doc] `part-extraction.md:197-205`). | **Needs user testing** (multi-claim frequency on Dave's material is unknown) |
| **Command log with labels vs snapshots** | Memento snapshots, structurally shared, no label, depth 500 [code `editorHistory.ts:16-70`]. | Keep snapshots as the storage mechanism (robust, already fast: undo 18–80 ms measured headless [doc] `part-extraction.md:216-234`). Wrap each entry as `{label, scope (owner/time range), workspace, selectionBefore/After, focusedOwnerBefore/After, provenance}`. Separately, record **replayable operations on ids** for corrections and claims, so they survive re-analysis (decision 1c). | Labels are cheap to add now. Making corrections replayable gets harder with each new command family, because each must be written as an id-level operation from the start. Labels also enable a history panel and checkpoints (Blender `Ctrl+Alt+Z` undo history [SRC]). | **Moderate** (Nancel & Cockburn causality model [F]; Terry, Kery on alternatives [E small-N]) |
| **Selection as an object** | Local `useState` in one component; separate from the separation editor's `selectedNoteIds` [code `EW:205-206`; `App.tsx:383`]. | App-level object with live/frozen kinds, primary, recipe, history and named selections (4.2), shared by both rolls. | W2's edit intents, W5's navigable selections and E3's review flows all read the selection. The audit notes that the refactor "gets costlier as W2 adds edit intents that read the selection". | **Moderate** (ParaView, Kakoune, Helix [DOC]; reification [F]) |
| **Proposal layer separate from the document** | Pattern proposals are transient and outside the document (good) but forget rejections. Separation voices are written straight into the document as the base assignment. | A first-class layer: provenance, diff, state (pending/accepted/rejected/stale), content-keyed rejection memory. Accept = one labelled command. Separator output is a proposal over Unassigned notes. | E3, E4/E5, V4 repairs and any future transcription correction all produce proposals. If each invents its own transient store, consolidation later touches every assisted feature. | **Strong in principle** (over-reliance and steering literature above); Needs user testing in music |
| **One shared note store vs per-track copies** | Already one store: tracks hold ids only, so this is right today [doc `part-extraction.md:155-168`]. But **two rolls** (PianoRoll 2,275 lines, ExtractionRoll 328) and **two ownership layers** exist [doc `part-extraction.md:170-173`]. | Keep one store. Treat owner lanes and the separation editor's voice-lane view as **views** of it. Generate tracks only at export. Converge the two rolls on one renderer once the reconstruction roll has the separation roll's selectors (ladder, wand, lasso). | Per-track copies would make "exclude selection", in-context audition, cross-owner set algebra and linked-part propagation (Sibelius decondense [PR]) all harder. Two rolls mean every selector is built twice, which is already happening: the ladder, lasso, brush and wand were not ported ([code] audit Q1). | **Moderate** (Nash: "flow fission" across sub-devices [F]; CDN hidden dependencies and juxtaposability [F]) |

**What this costs now.** Lifting the selection, wrapping history entries with labels and restoring the selection on undo are contained changes. Claims with provenance and replayable id operations are larger. They matter most if Dave intends re-transcription or re-separation after manual work, which the transcription-refinement research suggests he does ([doc via audit] "an inspection view inside the Rust MIDI app"). **Our judgement.**

---

## Conclusion

The vocabulary is less important than its algebra. The reconstruction workspace does not need two dozen new buttons. It needs one operand model, so a chord, a phrase, a pitch fence and a saved query all reduce to note ids under a rule the musician can see. It needs one set of selection operators that apply to every selector. And it needs a recipe repeat that turns one musical judgement into a single key for the next passage. That is how a small primitive set reaches a high ceiling without the vocabulary-extension cost that keeps most users at novice speed.

The state model's main shift is to treat the selection as the musician's working hypothesis, which is the provisional layer CDN says editors lack, rather than as a cursor. Once the selection survives commits, comes back on undo, can be named, and can be live or frozen, several current pains disappear together: re-selecting after a mis-extract, silent pruning, and destination confusion. Separating proposals from claims, with ids that survive re-analysis, protects the musician's authority over ownership, which is the principle Dave's product vision already states. That separation is what makes steerable assistance safe to add later.
