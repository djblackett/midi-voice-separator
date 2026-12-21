# Hear it, own it, keep it: sixteen design principles

Expert fluency in a voice-separation editor comes from one short, modeless loop: select notes by a musical property, refine the selection, hear it at once, commit it to a part, and undo freely. That loop runs over a single store of notes in which part ownership is a label, not a location. The sixteen principles below turn that finding into rules a musician-developer can use in a design review. Each one is written in musical language, backed by labelled evidence, tied to what Dave's app does today, and paired with a test question and an honest account of where it should give way. The strongest empirical anchors are Nash & Blackwell's tracker studies (experts auditioned after a median 13.2 s of editing against 67.2 s for novices; visibility, progressive evaluation and consistency best predicted flow, n = 245), Sellen, Kurtenbach & Buxton's mode-error experiments, the hotkey-adoption studies, and the over-reliance literature on suggest-and-accept. The app already gets several things right: selection-only and exclude-selection audition that reconciles while playing, a command registry that drives both the cheatsheet and the palette, and pattern acceptance that refuses to steal notes from other tracks. Its main violations cluster around three things: selection treated as throwaway, listening and hidden state that change silently, and assistance shown as percentages that can only be accepted or rejected. No principle here has been tested in a voice-separation editor, because no such user study exists in what was found; transfer from trackers, text editors, image editors and clinical or classification tasks is plausible but unproven.

## How to read this file

**Labels.** Literature: [E] empirical (design and N where known), [F] framework, [S] speculative or design recommendation, including ours. Software behaviour: [DOC] official documentation, [SRC] source code, [PR] practitioner report, [INF] inferred. Nothing was run in any third-party app. App audit: [code] read in Dave's code at path:line, [doc] stated in his repo docs, [research] stated in an earlier research archive in /mnt/project-files (the V3 and V4 figures are from simulations, not musicians). Items marked **(unverified this session)** come from prior knowledge of a well-known paper; their numbers should be checked before they are quoted outside this package.

**Strength scale.** Strong evidence / Moderate / Needs user testing / Our judgement.

**Code paths** are relative to the repo root of EXAMPLE_OWNER/midi-voice-separator, branch feat/selection-audition @48f1736, audited read-only on 20 Dec 2026. Abbreviations: `EW` = `src/features/extraction/ExtractionWorkspace.tsx`; `KC` = `src/app/keyboard/keyboardCommands.ts`; `XV` = `src/features/extraction/extractionView.ts`; `ER` = `src/features/extraction/ExtractionRoll.tsx`.

**Related files.** The state model these principles assume is in 04-interaction-vocabulary-and-state-model.md. The keymap is in 05-expert-interaction.md. Assisted features are treated in depth in 07-human-guided-intelligence.md. Visual treatments are in 09-visual-organisation-and-wireframes.md.

| # | Principle (one line) | Group | Strength |
|---|---|---|---|
| 1 | You should always be able to hear what you are about to commit | Listening | Strong evidence |
| 2 | Nothing stands between an edit and hearing it | Listening | Moderate |
| 3 | Compare, don't remember | Listening | Moderate |
| 4 | One note, one place: ownership is a label | The music's data | Moderate |
| 5 | Nothing silent | The music's data | Moderate |
| 6 | The musician's confirmations are law | The music's data | Strong evidence (simulated and documented) |
| 7 | A selection is a thing you can keep | Selecting and committing | Moderate |
| 8 | Few primitives that compose | Selecting and committing | Moderate |
| 9 | Beats, notes and chords, not ticks | Selecting and committing | Moderate / Our judgement |
| 10 | Hold, don't toggle | Selecting and committing | Strong evidence (outside music) |
| 11 | Every action names itself in undo | Selecting and committing | Our judgement, well supported |
| 12 | Suggestions are editable drafts, not verdicts | Assistance | Strong evidence (outside music) |
| 13 | Show doubt where it matters, coarsely, never as a percentage | Assistance | Moderate |
| 14 | The keyboard is the instrument | Fluency | Strong evidence (hotkey adoption) |
| 15 | Context survives zoom | Fluency | Moderate |
| 16 | Beginners learn the experts' commands | Fluency | Moderate |

---

## Listening

### 1. Hear before you commit

> **You should always be able to hear what you are about to commit, in the context it will live in, before you commit it.**

**Why.** In Nash & Blackwell's logging study of tracker and sequencer users, experts auditioned after a median of 13.2 s of editing and 2.36 edits, against 67.2 s and 5.44 edits for novices. The figures are descriptive medians with no significance test. In the same paper's flow survey (n = 245), progressive evaluation, meaning hearing the work as it develops, correlated r = .57 with intrinsic reward [E] ([Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)). Tony, the transcription-correction tool closest to this app's job, plays the estimated notes against the recording specifically so that errors can be spotted by ear [DOC] ([sonicvisualiser.org/tony](https://sonicvisualiser.org/tony)). In Cococo, alternatives worked because each could be auditioned in context before keeping one [E, N = 21 novices] ([Louie et al. 2020](https://doi.org/10.1145/3313831.3376739)). The only recorded musician observation in Dave's repo makes the same point: refining a selection was fast, "but the musician could not *hear* a selection on its own before deciding to extract it" [doc] `docs/superpowers/specs/2026-12-20-selection-audition-design.md:7-11`. **Strength: Strong evidence** that audibility drives flow; Moderate for the specific forms below.

**What it means here.** Before any change of ownership, the musician should be able to hear four things, each with one key and without moving the playhead:
- the notes that will move (selection only);
- what stays behind (everything except the selection);
- the destination part as it will sound with the selection added;
- a quick before/after flip of the passage.

A short loop around the selection (for example the selection's bars plus a bar either side) makes repeated hearing cheap. The app's W1.2 audition already gives the first two and reconciles in place while playing, fading silenced notes over about 15 ms [code] `src/features/playback/auditionMode.ts:15-83`; EW:376-388. That is the right foundation. "Play everything except the selection" was not found documented in any surveyed DAW, so it is a genuine opening.

**Current violations.**
- Rapid extraction commits on the click itself, so the musician hears the result only after the ownership has changed [code] EW:774-787.
- There is no loop region in this workspace, although the separation editor has one [doc] `docs/part-extraction.md:241-242`; [code] EW:1138-1209.
- Auditioning a pattern match plays only the excerpt, never the match against the rest of the texture [code] EW:672-705, 300-308.
- The split-by-length preview always dims the short side, even when the musician is about to press Keep short, so the visual preview shows the wrong outcome half the time [code] EW:255-261; `src/features/extraction/drawExtraction.ts:124-134`.
- Nothing plays "the destination as it would be after X".

**Design-review test.** "Before this command changes who owns a note, can the musician hear what moves, what stays and the destination as it will sound, each with one key and without losing the playhead?"

**Where it yields.** Rapid extraction legitimately trades hearing for speed in clearly separated material. That is acceptable when the undo is one key and says what it undoes (principle 11). Forced sound can become noise: the click blips on every single-note gesture cannot be turned off in this workspace [code] EW:791-793, while the separation editor has a toggle. Hearing should always be available, not always imposed. At 20,000 notes playback takes 880–913 ms to start in the repo's own headless benchmark [doc] `docs/part-extraction.md:216-234`, so whole-piece context is not instant; a local loop is the practical form.

### 2. Keep the loop short

> **Nothing should stand between an edit and hearing it: no dialog, no wait, no lost place.**

**Why.** Nash's heuristics put basic control feedback at about 100 ms, complex operations at about 1 s, real-time audio under about 25 ms, and loss of focus at about 10 s [F] ([Nash & Blackwell 2014 chapter](https://uwe-repository.worktribe.com/OutputFile/817284)). An added 500 ms of latency reduced interaction rate and dataset coverage in exploratory visual analysis, and people who met high latency first did worse even after it was removed [E, abstract-level, N not confirmed] ([Liu & Heer 2014](https://doi.org/10.1109/TVCG.2014.2346452)). Interruptions at task boundaries caused 56% less annoyance than mid-task interruptions [E, N = 16] ([Adamczyk & Bailey 2004](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p271.pdf)). Interrupted people worked faster but with more stress (6.92 to 9.46 on a 20-point scale) [E, N = 48] ([Mark et al. 2008](https://interruptions.net/literature/Mark-CHI08.pdf)), so time alone will not show the cost. The classic 0.1/1/10 s thresholds are hypotheses, not measurements [F]. **Strength: Moderate.** None of these studies is about music editing.

**What it means here.** Treat select, refine, hear and commit as one unit of about a bar and a few seconds. Budget: selection highlight and filter-slider updates under 100 ms; audition start well under 100 ms; a local re-solve within about 1 s; anything longer runs in the background and never blocks. Leave resumption cues after every action: the last selection, the last auditioned region.

**Current violations.**
- Playback start: 109–134 ms at 1,292 notes but 880–913 ms at 20,000 notes, with the interface pausing "about 0.2 seconds" while it plays [doc] `docs/part-extraction.md:216-234`. These were measured in headless Chromium on one machine, not on Dave's target hardware. Box select (17–33 ms), extraction (18–80 ms) and undo (18–80 ms) are within budget.
- Any roll gesture discards the active pattern match and its preview, so the musician loses their place in the review [code] EW:770-773.
- Verbs clear the selection, removing the most useful resumption cue [code] EW:610, 745, 762.

**Design-review test.** "Measure from the keypress to the first audible note. Is it under 100 ms on the slowest machine Dave supports? Does anything modal or blocking appear between an edit and hearing it?"

**Where it yields.** Whole-piece separation or calibration cannot run in 100 ms and should not pretend to. It should be anytime and progressive, with stale regions marked (see 07-human-guided-intelligence.md). A confirmation dialog is acceptable at a task boundary, such as exporting or deleting a part, not inside the loop.

### 3. Compare, don't remember

> **When two readings are possible, let me switch between them by ear. Don't make me hold the first one in my head.**

**Why.** Creators explore by keeping alternatives side by side, and when a tool lacks variants they improvise them: 79% of surveyed data scientists comment out code at least often, 72% duplicate files, and 48% avoid version control for exploration [E, survey N = 60] ([Kery et al. 2017](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf)). Parallel alternatives helped designers "survey more options, faster" [E, N = 18] ([Hartmann et al. 2008](https://hci.stanford.edu/publications/paper.php?id=16)). In Parallel Pies, unlabelled variants confused users until letter tags were added [E, qualitative, N = 3] ([Terry et al. 2004](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p711.pdf)). A Melodyne user duplicates a track, repairs the copy and then commits, a manual variant [PR] ([forum thread, 2021](https://www.tapatalk.com/groups/prorecordingworkshop/viewtopic.php?p=361310)). Lightroom separates history, named snapshots and virtual copies, with a one-key before/after toggle [PR] ([Sylvan 2021](https://lightroomkillertips.com/virtual-copies-and-snapshots-and-history-oh-my/)). **Strength: Moderate.** The samples are small and none is musical.

**What it means here.** An A/B toggle that keeps the playhead running, available for: before/after a pending commit; two assignment variants of the same bars; the raw transcription against the current parts. Variants are named and few. The separation editor already has an A/B compare; the reconstruction workspace does not.

**Current violations.**
- No A/B of any kind in the reconstruction workspace.
- Pattern matches cannot be heard in context or against the seed in one flip; V3's own flow asked for audition "alone, then in context (A/B)" [research] `/mnt/project-files/midi-voice-research/v3/08-interaction-design.md:27-73`; [code] EW:672-705.
- The only way to compare two states is a linear, unlabelled undo [code] `src/app/editorHistory.ts:16-70`.

**Design-review test.** "Can the musician flip between the two candidate readings of this passage with one key while it plays, without losing the playhead or the selection?"

**Where it yields.** Variants multiply state that must be shown and explained. Keep them few, labelled and scoped to a region. For small operations, undo and redo already work as a toggle once undo is labelled. A full branching history is not needed; linear history plus named snapshots covers the cases found [S].

---

## The music's data

### 4. One note, one place

> **Every note exists once. Which part it belongs to is a label on that note, visible at all times, including while it is selected.**

**Why.** In the cognitive dimensions framework, splitting related material across views creates hidden dependencies and loses juxtaposability: crossings, unisons and doublings stop being visible [F] ([Nash 2015](https://uwe-repository.worktribe.com/OutputFile/834139)). Nash describes "flow fission" when attention divides across sub-devices, and visibility was the strongest flow correlate (r = .53 with flow overall) [F, E] ([Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)). Sibelius 2025.2 decondenses a staff into linked parts defined by filters, so edits to the source propagate; the reviewer contrasts this with Explode, which copies [PR] ([Scoring Notes](https://www.scoringnotes.com/reviews/sibelius-2025-2/)). ParaView's Extract Selection can preserve the full input while marking what was extracted [DOC] ([ParaView guide §7.6.1](https://docs.paraview.org/en/latest/UsersGuide/selectingData.html)). The earlier symbolic-engine research found that shared claims on note ids beat separate tools on consistency and cost [research]. Colour should be redundant with another cue, because about 8% of men of European ancestry have red-green deficiency [E epidemiology, unverified this session]. **Strength: Moderate.** Framework, design analogues and prior simulation agree; no user study tests it.

**What it means here.** One note store with stable ids. Ownership is a claim on a note, carrying who made it (the separator, a pattern acceptance, the musician). Voice lanes are views over that store. Tracks are generated at export. Selection is drawn as an outline or halo over the owner colour, never in place of it. The separator's voices and the musician's destination tracks become two kinds of claim on the same notes rather than two parallel layers.

**Current violations.**
- Selected notes are drawn as a white fill with an orange halo, hiding the owner colour; in All-tracks view the musician cannot see which tracks the selected notes belong to before pressing X or U [code] `src/features/extraction/drawExtraction.ts:14, 96-146`.
- Two parallel "part" concepts, separation voices and destination tracks, with different solo rules (exclusive versus a set) and separate exports [doc] `docs/part-extraction.md:155-158, 91-92`; [code] XV:80-88.
- Two roll implementations (`PianoRoll.tsx`, 2,275 lines, and `ExtractionRoll.tsx`) and two keymaps that give the same keys different meanings [doc] `docs/part-extraction.md:170-173`; [code] KC:175-279, 499-613.

**Design-review test.** "Point at any selected note. Without hovering, can you tell which part owns it, and whether that ownership came from the algorithm or from the musician?"

**Where it yields.** A unison or doubling in the source is one MIDI note that serves two parts. "One note, one owner" must yield to "one note, any number of explicit claims", with export duplicating the note into each part. Notation export may also need voice within a part to differ from the part itself. Export to a DAW still produces tracks; they are simply derived.

### 5. Nothing silent

> **Anything hidden, muted, excluded, pruned or skipped is shown as such, with a count. Nothing changes without a trace you can see.**

**Why.** Sibelius's staff filters "can hide material by mistake", so the reviewer advises "careful proofreading" [PR] ([Scoring Notes](https://www.scoringnotes.com/reviews/sibelius-2025-2/)). In RipX, muting hides the blobs, which makes moving misattributed notes harder [PR] ([Sound On Sound](https://www.soundonsound.com/reviews/hitnmix-ripx-deepaudio)). Audacity's spectral selection is honoured by spectral effects only, while "other effects and time-based edits ignore the frequency range" [DOC] ([Audacity manual](https://manual.audacityteam.org/man/spectral_selection.html)), a silent partial scope worth avoiding. Automation bias produces omission errors, where people miss what was not flagged [F, unverified this session] ([Parasuraman & Manzey 2010](https://doi.org/10.1177/0018720810376055)). Visual mode feedback reduced errors, though less than holding a mode (ω² = 4.8% against 15.6%) [E] ([Sellen et al. 1992](https://billbuxton.com/ModeErrors.html)). **Strength: Moderate.**

**What it means here.** One listening model with visible layers: document mute and solo, a temporary audition filter, and a momentary hold-to-hear, each drawn on the roll (hatched, hollow or dimmed notes for anything not sounding). Every command states its scope: "Extract 37 notes (12 off screen)". Any pruning of the selection is announced and reversible. The audible/eligible count chip that W1.2 added is the right pattern; extend it to every hidden state.

**Current violations.**
- Excluded or muted notes look identical to audible ones: "No visual treatment of excluded notes on the roll this milestone" [doc] `docs/superpowers/specs/2026-12-20-selection-audition-design.md:53-55`.
- Toggling mute or solo silently switches "Listen to" back to the mix [code] EW:850-851, 856.
- The selection is silently pruned when visibility changes, after extraction, after undo, and on a destination change in Active view [code] EW:226-240, 826.
- Ctrl+A selects every selectable note across the whole piece, while its label says "Select every selectable note shown" [code] EW:936-940; KC:345-347.
- Pattern previews draw in teal notes that the current visibility mode hides [code] `src/features/extraction/drawExtraction.ts:137-146`.
- `silentAuditionReason` receives the same count twice, so "nothing ahead of the playhead" is never told apart from "nothing anywhere" [code] EW:429.
- Mute is saved in the session but solo is not, so a reopened session can sound different from how it was left [code] `src/features/extraction/extractionSettings.ts:37-57`; EW:205-309.

**Design-review test.** "Is any note currently not sounding, not selectable or not shown without the screen saying so? Did the last action change anything I can't see?"

**Where it yields.** Dense passages cannot draw every state at full strength without clutter. Counts plus a one-key reveal can stand in for drawing everything, as long as the count is always there. Hover readouts and other momentary states need no announcement.

### 6. The musician's confirmations are law

> **What I have confirmed (an owner, a lock, a key, a rejection) is never changed by automation unless I ask, and then only after I can see and hear what would change.**

**Why.** Melodyne's Quantize Time macro skips notes the user has fine-tuned by hand unless "Include notes fine-tuned manually" is ticked [DOC] ([Celemony](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_MacroTiming?env=logic)). Melodyne's own counter-example: changing the detection algorithm triggers re-analysis and "all editing that has been performed on the notes previously is lost" [DOC] ([Celemony](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)). In V3's simulation, whole-piece re-solves disturbed a median of 162 already-correct notes per piece; scoping cut this to 50 and reduced gestures from 26 to 18 [research, simulated] `/mnt/project-files/midi-voice-research/v3/01-executive-summary.md:32-42`. A model update that raises overall accuracy can still hurt a team if it breaks cases users had learned to trust [F/E, unverified this session] ([Bansal et al. 2019](https://doi.org/10.1609/aaai.v33i01.33012429)). "Always honour user feedback" is one of Kulesza's correctability principles [E, N = 77] ([Kulesza et al. 2015](https://doi.org/10.1145/2678025.2701399)). The symbolic-engine research found that a few musician-confirmed key regions "did more for precision than any algorithmic technique tried", and V4 found that one musician-confirmed occurrence doubled pattern-repair precision [research]. **Strength: Strong evidence** in simulation and documented practice; the interface for it needs user testing.

**What it means here.** Confirmed claims form a protected layer: track ownership, note and region locks, confirmed key regions, reviewed regions, rejected proposals. Every assisted operation leaves them alone by default and says how many it skipped. Overriding is an explicit choice that shows the affected notes. E2's acceptance already refuses to take notes that belong to another track (`protectExisting=true`) [code] EW:707-728, and keeping destination tracks apart from separation voices protects them from re-runs. Both are correct instincts to keep in a unified store.

**Current violations.**
- E2 rejections are stored as indices into the current result list, so they are lost on a new search, a change of variation or closing the dock [code] EW:1541-1547; [doc] `docs/pattern-discovery.md:28-30`.
- Key confirmation, reviewed regions and named-pitch hints, the musician assertions with the highest measured leverage, have no place in the state model (audit inference from the code read).
- The destination is a non-undoable setting, so undoing the creation of a track can leave it pointing at nothing [code] EW:153-154, 207-211 (inferred from the code path).
- The docs say a separator re-run replaces the voices [doc] `docs/part-extraction.md:155-158`. Whether hand-made voice overrides survive a re-run was not traced in this audit.

**Design-review test.** "If I ran every automatic feature on this piece right now, which of my decisions could change? Is the answer 'none, unless I tick the box', and does the box say how many?"

**Where it yields.** Confirmations can be wrong, so revoking one must be as easy as making it: unlock, forget a rejection, unconfirm a key. Some re-solves are impossible without relaxing a lock. Then the app should stop and ask, as the symbolic research's `NeedsInput` and `Infeasible` outcomes propose ("Nothing is relaxed silently") [research] `/mnt/project-files/symbolic-music-engine-research/08-semantic-operations.md:21-27`.

---

## Selecting and committing

### 7. A selection is a thing you can keep

> **A selection took work, so treat it like work: it survives actions, comes back with undo, and can be named, saved, frozen or left live.**

**Why.** Instrumental interaction calls for reification, turning commands and selections into objects that can be acted on and reused [F] ([Beaudouin-Lafon 2000](https://www.lri.fr/~mbl/papers/CHI2000/paper.pdf)). Expert text editors already do this. Kakoune saves selections to a register and combines them by union or intersection [DOC] ([Kakoune wiki](https://www.github.com/mawww/kakoune/wiki/Selections-combinations)). Helix keeps a jumplist with an explicit save-selection command [DOC] ([Helix keymap](https://docs.helix-editor.com/keymap.html)). ParaView's Freeze Selection turns a live query into a fixed list of ids, so a musician-style "unassigned notes longer than an eighth" can be kept either as a rule or as these exact notes [DOC] ([ParaView §7.7](https://docs.paraview.org/en/latest/UsersGuide/selectingData.html)). Memory for suspended goals depends on cues left in the environment [F, unverified this session] (Altmann & Trafton 2002). **Strength: Moderate.** It is widespread expert-tool practice, but there is no controlled study.

**What it means here.** The selection lives in a store outside the component and has:
- a history, so the musician can step back to the selection of two steps ago;
- restoration on undo, so undoing an extraction brings back the notes that were selected;
- names, for sets such as "possible inner voice";
- a visible state of live (a rule that re-evaluates) or frozen (these note ids);
- a one-line recipe, for example "top notes ∩ shorter than 1/16 ∩ bars 12–20".

**Current violations.**
- The selection is local React state, lost on leaving the workspace and never saved [code] EW:205-206.
- Extract, Unassign, Move-to-lane, New track and rapid toggling all clear it, and undo does not restore it [code] EW:610, 745, 762.
- It is pruned silently on view changes [code] EW:226-240.
- A moved split divider is remembered only for the exact selection object it was set on [code] EW:242-264.

**Design-review test.** "After I extract and then undo, is my selection back exactly? Can I return to the selection I had two steps ago?"

**Where it yields.** After a commit, leaving the old selection active invites a double commit. Keep "last selection" one key away rather than active. Putting selections on the main undo stack would make undo tedious; store a selection snapshot with each undo entry and keep selection history separate.

### 8. Few primitives that compose

> **A small set of ways to select, combine, hear and commit that combine freely beats a toolbar of special cases.**

**Why.** Nash's heuristics favour low-level primitives users can layer [F] ([Nash & Blackwell 2014](https://uwe-repository.worktribe.com/OutputFile/817284)). Each new command adds a learning cost, and expert features often go unused [F] ([Cockburn et al. 2014](https://www.springerprofessional.de/doi/10.1145/2659796)). The flow regression's predictors were visibility, audibility and consistency, not the size of the command set [E]. Composable selection appears across expert tools: Kakoune and Helix keep or remove selections by a predicate and split them [DOC]; MuseScore's Select > More offers Replace, Add or Subtract [DOC] ([handbook](https://handbook.musescore.org/basics/selecting-elements)); Logic's Select Highest/Lowest Notes stays separate from the editing verb, so the manual's example selects the lowest notes and then cuts them into a bass region [DOC, Logic 9.1.6 only] ([Apple](https://help.apple.com/logicpro/mac/9.1.6/en/logicpro/usermanual/chapter_23_section_4.html)). Photoshop and SpectraLayers share Shift = add, Alt = subtract, Shift+Alt = intersect [DOC]. Live filter controls beat form or natural-language queries in two N = 18 studies (for example 58.8 s against 189.9 s on one task) [E] ([Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf)). **Strength: Moderate.**

**What it means here.** One grammar: a selector by musical property, a combine mode (replace, add, subtract, intersect) using the same modifiers on every selector, a verb (assign, unassign, hear, hide, find similar), and a stated scope. Every selector takes the modifiers and every verb takes any selection. Split by length becomes one selector among several, not a dedicated panel with its own keys.

**Current violations.**
- Split by length is the only refine operator, opens its own strip and uses its own keys (`,` and `.`) [code] EW:874-893; `src/features/extraction/LengthSplitStrip.tsx:17-75`.
- There is no intersect. Click and marquee support only replace, add or toggle, and remove [code] ER:237-259, 281-309.
- The separation editor's selectors (semantic ladder, lasso, brush, wand, follow-line) were not ported to the reconstruction roll [code] KC:175-279 (audit inference).
- Two listening controls duplicate one primitive with different rules: "Listen to: Selected notes" ignores mute and solo and moves the playhead, while Audition I respects them and does not [code] XV:65-138; EW:343-345, 377-383.
- Split by length and Find similar are unavailable in rapid mode [code] `src/features/extraction/ReconstructionEditorControls.tsx:100-116`.

**Design-review test.** "Does this feature add a selector or verb that works with every existing one, or a new special-purpose panel? Could it be an existing selector plus an existing verb?"

**Where it yields.** Musicians should not need set algebra for common tasks. "Top note of each chord" should be one command even though it can be composed. Repeated multi-step routines are better saved as named, visible recipes than retyped [S]. Some operations, such as a constrained re-solve, are not decomposable and should not be forced into the grammar.

### 9. Beats, notes and chords, not ticks

> **Speak in beats, note values, bars, note names and chords. Ticks and milliseconds stay under the hood. A chord is what a musician hears as together.**

**Why.** The most repeated piano-roll complaint found is the inability to select the top or bottom note of each chord reliably: four or more independent Cubase posters between 2021 and 2024, a Logical Editor approach limited to four-note chords, and inconsistent results [PR] ([Steinberg forum 2021](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998); [2023](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888)). Logic and Dorico offer chord-position selection [DOC], but neither documents an onset tolerance, and audio-derived onsets are never exactly simultaneous [INF]. Closeness of mapping, one of the cognitive dimensions, asks that the notation match the domain's own terms [F]. **Strength: Moderate** for the chord definition (practitioner reports); **Our judgement** for units generally.

**What it means here.** Durations shown and grouped in note values (1/16, dotted 1/8) with a tolerance. A chord defined as notes whose onsets fall within a visible, adjustable tolerance plus notes sustained across that onset, with the notes that count highlighted before any command uses them. Pitch ranges written as note names (C4–G5). Similarity explained in musical terms ("transposed up a fourth, same rhythm, one note missing").

**Current violations.**
- Split by length compares exact tick durations with no tolerance, and its histogram has one bar per distinct tick length [code] `src/features/extraction/lengthSplit.ts:8-43`; `LengthSplitStrip.tsx:17-75`. On performed Melodyne or Basic Pitch durations this may produce dozens of near-identical bars [INF, untested]. The labels are in beats, which is correct [code] `LengthSplitStrip.tsx:31, 63`.
- Double-click chord selection uses a tolerance from `chordToleranceTicks(ppq)` [code] ER:296-322, which is the right idea, but nothing in the audit shows the tolerance exposed or the counted notes shown.
- E2 shows pitch, timing and articulation as percentages [code] `src/features/extraction/PatternPanel.tsx:54-170`.

Dave's own manual test found that the duration filter took about five seconds to use (reported in his brief; no timing data exist in the repo). That is encouraging, on quantized material.

**Design-review test.** "Could a musician who has never looked at MIDI data read every number on this panel? When the app says 'chord', can I see which notes it means?"

**Where it yields.** Audio-derived MIDI without a reliable tempo map makes beats misleading; there, show time in seconds and say why. The repo's own design rejected a fixed musical duration cut-off as tempo and notation dependent [doc] `docs/superpowers/specs/2026-12-20-split-selection-by-length-design.md:7-31`, which is a fair reason to keep a data-driven threshold while labelling it musically. Ticks remain useful in a developer view.

### 10. Hold, don't toggle

> **A temporary state lasts as long as your finger is on the key. Anything that must latch says so loudly, everywhere.**

**Why.** In Sellen, Kurtenbach & Buxton's experiments, holding a foot pedal for insert mode cut mode errors and time compared with keyboard toggles. The effect of holding (ω² = 15.6%) was larger than that of a visual mode indicator (4.8%), in Experiment 1 (N = 24, half expert vi users). In Experiment 2 (N = 15 experts) the sustained pedal had the fewest errors, was the fastest, and 11 of 15 preferred it. A latching pedal did no better than the keyboard. The authors attribute the benefit to the kinesthetic feedback of holding [E] ([Sellen et al. 1992](https://billbuxton.com/ModeErrors.html)). Raskin's "quasimode" names the idea [F, unverified this session]. Music tools already use held states: Melodyne confines playback to the selection while Alt is held [DOC]; Studio Pro's Listen tool solos only while the mouse is held [DOC]; Live splits while E is held and focuses while N is held [DOC]. Dave's own UX notes record the moded-tool complaint "Why isn't my click doing what I expect?" [doc] `docs/history/UX_IMPROVEMENTS.md:161-169`. **Strength: Strong evidence** for text editing; transfer to music editing is untested.

**What it means here.** Hold to hear the selection alone, the remainder or the selection in context. Hold to paint into a part. In W2, hold to draw or move. A state that must latch, such as rapid extraction, keeps its loud frame tint and auto-exit and adds an indicator that cannot be missed.

**Current violations.**
- Rapid extraction is a latched mode in which a click commits [code] EW:753-768, 774-787. It is mitigated by a destination-coloured frame [code] EW:1127-1135 and by auto-exit, but it is still a mode.
- Audition I and O are latched toggles [code] `auditionMode.ts:15-83`; EW:895-902. In Exclude mode, extracting clears the selection, so the extracted notes become audible again [doc] `selection-audition-design.md:70-71`.
- The destination is a sticky global argument to X, R, M, S and pattern Accept, so the same X does different things depending on a choice made minutes earlier (audit inference) [code] EW:823-839.
- W2 plans "explicit edit modes" for the reconstruction rail [doc] `docs/reconstruction-workspace.md:57-58`. Gesture vocabulary is hard to change once it becomes habit, so this decision belongs before W2.

**Design-review test.** "If the musician is pulled away mid-gesture by a phone call, what state are they in when they come back? If the answer is 'a mode they may have forgotten', can it be a hold instead?"

**Where it yields.** Holding a key through a long loop is tiring, and holding is hard for some users. Offer a latched alternative with a loud indicator, for example a tap to latch and a hold for momentary use, the way Blender's Tab toggles on tap and opens a menu on drag [SRC] ([blender_default.py](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py)). A sticky destination is defensible for long runs of extraction into one part, provided it is always visible.

### 11. Every action names itself in undo

> **Undo says what it will undo, in musical words, and puts things back as they were, including what you had selected.**

**Why.** Conveying the consequences of actions appears in the human-AI guidelines [F, guideline wording unverified this session] ([Amershi et al. 2019](https://doi.org/10.1145/3290605.3300233)). Rich history-keeping is a core creativity-support principle [F, unverified this session] (Shneiderman 2007). Blender binds a browsable undo history and a repeat-history list [SRC] ([blender_default.py](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py), l.865, 876). Lightroom lets users click back to any named history step [PR]. Reversibility is one of Kulesza's correctability principles [E]. **Strength: Our judgement**, well supported by frameworks and universal practice; no study measures labelled undo directly.

**What it means here.** Every command carries a label ("Extract 14 notes to Bass", "Accept 6 confident matches", "Lock bars 9–12"). Entries made in the separation editor are tagged as such. Cosmetic edits (rename, recolour, reorder) are coalesced or kept apart from musical edits. Undo restores the selection and view in force when the action was taken. A short history list can be opened.

**Current violations.**
- Undo entries have no label, so neither the Undo button nor the status can say what will be undone [code] `src/app/editorHistory.ts:16-70`; `src/app/App.tsx:3591-3606`.
- One stack is shared across both workspaces, so Ctrl+Z in the reconstruction workspace can undo a separation-editor edit that is not visible there [code] `App.tsx:2309`; [doc] `docs/part-extraction.md:164`.
- Rename, recolour and reorder consume undo steps alongside ownership changes [code] `src/app/editor/editorCommand.ts:23-73`; `src/domain/midi/partExtraction.ts:62-77`.
- Undo does not restore the selection that produced an extraction [code] EW:610.

**Design-review test.** "Without pressing it, can the musician read what Ctrl+Z will do? After pressing it, are they looking at what they were looking at when they did the action?"

**Where it yields.** Labels are cheap to add now. Splitting history by workspace is costlier and gets harder with every new command family (W2 content edits, E3 batches, V4 repairs), so tag entries by workspace first and decide on separate scopes later. Some musicians will want renames to be undoable; coalesce them rather than exclude them.

---

## Assistance

### 12. Suggestions are editable drafts, not verdicts

> **An algorithm hands me a draft in the same notation I edit. I can take part of it, change it, or steer it, not just say yes or no.**

**Why.** With fully pre-populated suggestions, 18 clinicians accepted improper suggestions and took less initiative to add what was missing [E, abstract-level] ([Levy et al. 2021](https://arxiv.org/abs/2103.04725)). People use imperfect algorithms far more readily when they can modify the output, even slightly [E, unverified this session] ([Dietvorst et al. 2018](https://doi.org/10.1287/mnsc.2016.2643)). Steering tools in Cococo raised controllability (5.9 against 3.5 on a 7-point scale), ownership and trust with no significant increase in effort, and users preferred generating one voice or one measure at a time [E, N = 21 novices] ([Louie et al. 2020](https://doi.org/10.1145/3313831.3376739)). Refine-by-region and refine-by-example controls on a medical "find similar" tool raised trust and perceived utility [E, unverified this session] ([Cai et al. 2019](https://doi.org/10.1145/3290605.3300234)). Melodyne's quantize macro offers an Intensity slider that can be changed while the audio plays [DOC]. V3's own flow specified toggling individual notes in or out of a partial match [research]. **Strength: Strong evidence**, consistent across several experiments, none of them expert music editing.

**What it means here.** A proposal is drawn as notes in the roll (E2's teal preview already does this). Each note in a proposal can be toggled in or out. The seed can be trimmed or extended and the search re-runs. Parameters stay adjustable after the result appears, in the manner of Blender's Adjust Last Operation [SRC binding]. Accepting part of a proposal is normal.

**Current violations.**
- Acceptance is one match at a time and all or nothing; a match with any note on another track is blocked as a whole [code] EW:707-728.
- No partial-match toggling and no keyboard review [code] KC:304-388 (no pattern commands registered).
- Any roll gesture clears the active match, so the draft cannot be edited in place [code] EW:770-773.

**Design-review test.** "When the app proposes something, what can the musician do besides accept and reject? If the answer is 'nothing', redesign it."

**Where it yields.** For many high-precision, low-stakes proposals, steering each one is viscosity; a single "accept all confident" as one labelled undo step is right [research V3]. Forcing people to think before seeing a suggestion reduces over-reliance but was the least liked design [E, N = 199] ([Buçinca et al. 2021](https://doi.org/10.1145/3449287)), so use it sparingly, if at all.

### 13. Show doubt where it matters, coarsely, never as a percentage

> **Mark the few places the app is unsure, in plain bands (Confident, Also possible, Can't tell), at the level of a passage. Never print a percentage on a note.**

**Why.** Modern neural networks are systematically overconfident until calibrated [E, unverified this session] ([Guo et al. 2017](https://proceedings.mlr.press/v70/guo17a.html)). Per-case confidence helped people calibrate their trust but did not reliably improve joint accuracy [E, abstract-level] ([Zhang et al. 2020](https://doi.org/10.1145/3351095.3372852)). Confidence alone, without explanations, produced better-than-either team performance in a large online study (Beer task: team 0.89, human 0.82, AI 0.84; about 1,626 participants) [E] ([Bansal et al. 2021](https://doi.org/10.1145/3411764.3445717)). Discrete frequency framings beat bare numbers for decisions [E, unverified this session] ([Kay et al. 2016](https://doi.org/10.1145/2858036.2858558); [Fernandes et al. 2018](https://doi.org/10.1145/3173574.3173718)). Unflagged regions invite omission errors [F, unverified this session]. In Dave's own research, chance calibration on shuffled copies took real-motif precision from 46% to 94% at 63% recall, and the recommendations were "Confident" and "Also possible" groups with no percentages; V4 said "Show reasons and ranks, not percentages" [research]. **Strength: Moderate.** The evidence is consistent but not from music editing, and V3's calibration was simulated.

**What it means here.** Bands derived from calibrated thresholds; ambiguity marked per region (for example where the number of sounding voices changes) in an overview strip; doubt drawn on a separate visual channel (luminance or texture) from ownership colour; review coverage shown so that "no flag" does not read as "checked". Details on how in 07-human-guided-intelligence.md.

**Current violations.**
- E2 lists each result with a percentage score and shows coverage, pitch, timing and articulation percentages in the detail panel [code] `PatternPanel.tsx:54-170`, especially lines 109 and 140-142.
- Calibration is "Provisional… remains unintegrated" [doc] `docs/research/DECISIONS.md`.
- Find similar is enabled from 3 selected notes with only a warning, although V3 found three-note seeds return mostly chance matches and recommended abstaining below five [code] `ReconstructionEditorControls.tsx:109-116`; `PatternPanel.tsx:92-94`; [research] `v3/01-executive-summary.md:15-31`.

**Design-review test.** "Is every confidence shown calibrated on held-out material? Would the musician act differently on '83%' than on 'Also possible'? If not, why show the number?"

**Where it yields.** Dave, evaluating the algorithms, needs numbers; put them in a developer view. Bansal's result means confidence should not be hidden entirely, only coarsened. Too many flags cause fatigue, so the bands must stay sparse.

---

## Fluency

### 14. The keyboard is the instrument

> **Everything a musician does more than a few times a minute is one key, under the hand, meaning the same thing everywhere. The mouse is for pointing at notes.**

**Why.** The strongest music-specific flow evidence comes from keyboard-driven trackers; the professional composer observed by Nash relied on Play from Cursor and Stop keys [E, qualitative] ([Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)). Users do not move to shortcuts on their own: with a conventional toolbar, hotkey use was 28.9%, and 7 of 14 control participants never used a hotkey; audio feedback or a disabled menu item raised it to 66.6% and 72.8% [E, N = 42] ([Grossman et al. 2007](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf)). Holding a modifier to show shortcut labels on the toolbar (ExposeHK) reached 94% hotkey use against 35% with tooltips, with hotkey selections taking 2.74 s against 4.16 s for pointing [E, N = 36] ([Malacria et al. 2013](https://core.ac.uk/download/162998396.pdf)). Toolbars are meta-instruments that shift attention away from the work [F] ([Beaudouin-Lafon 2000](https://www.lri.fr/~mbl/papers/CHI2000/paper.pdf)). **Strength: Strong evidence** for hotkey adoption; Moderate for transfer to this app.

**What it means here.** Single keys for hearing, assigning, finding similar and stepping through results (next, previous, accept, skip, accept all confident). Pitch zoom and pan from the keyboard. A held modifier that overlays each toolbar button with its key. One keymap for both workspaces. The proposed keymap is in 05-expert-interaction.md.

**Current violations.**
- No keys for pattern results [code] KC:304-388.
- Pitch navigation only by buttons and wheel [code] EW:1392-1441.
- The same keys mean different things in the two workspaces: 1–9 assign the selection to a voice in the separation editor but only choose a destination here; arrows nudge or transpose notes in repair mode there but select here [code] KC:175-279, 499-613. Habit carried from one workspace to the other can change notes.
- 1–9 reach only the first nine tracks [code] EW:823-839.
- The toolbar shows key hints [code] `ReconstructionEditorControls.tsx:117-144`. That helps, but passive hints are the tooltip condition, the weakest in Malacria's study.

**Design-review test.** "Can an expert run the whole select, refine, hear, commit loop for this feature without touching the mouse except to point at notes? Does each key mean the same thing in every workspace?"

**Where it yields.** Marquee, lasso and clicking a note are what the mouse does best, because the action resembles its effect. Unmodified single keys run out; the command palette and remapping take the overflow. Keys must not fire while a text field has focus, which the registry already handles [code] KC:625-687.

### 15. Context survives zoom

> **Zooming, filtering or jumping to a result never makes me lose where I am in the piece or what surrounds the notes I'm working on.**

**Why.** Overview plus detail is widely preferred and helps orientation, though speed results are mixed and task-dependent [F, unverified this session] ([Cockburn et al. 2009](https://doi.org/10.1145/1456650.1456652)). In one study people preferred an overview but were not faster with it [E, unverified this session] (Hornbæk et al. 2002). Nash asks that the primary notation always stay in view [F]. RipX hides notes when an instrument is muted, which reviewers found makes moving misattributed notes harder [PR]. A Cubase thread complains that the editor jumps to the start when a new event is selected [PR, title only]. Melodyne restores the previous zoom on a background double-click [DOC]; FL Studio zooms around the cursor [DOC]; Live zooms to the selection with one key [DOC] ([Live 12 manual](https://www.ableton.com/en/live-manual/12/editing-midi/)). **Strength: Moderate**, mainly preference evidence, plus Our judgement.

**What it means here.** A key to zoom to the selection and a key to go back (a zoom stack). Zoom anchored at the pointer or the selection. An overview strip marking the selection's extent, search results and ambiguous regions. Other parts always drawn as context, dimmed but still selectable where moving notes into the focused part needs it. After jumping to a result, a "back" that returns the view.

**Current violations.**
- Keyboard and button zoom anchor on the view centre, not on the selection [code] EW:489-585. Ctrl+wheel anchors on the pointer, which is correct.
- No zoom-to-selection command exists in the shortcut map [code] KC:304-388.
- The Unassigned and Active-track visibility modes remove other parts from view entirely [code] XV:31-63.
- Selecting a pattern result reframes the view [code] EW:672-705; no way back to the previous view was found in the audit (inferred).

**Design-review test.** "After this navigation, can the musician say which bar they are in and what the neighbouring parts are doing, without zooming out?"

**Where it yields.** Hiding the other parts is sometimes the point in a dense passage. Allow it, but keep the hidden count visible and the way back one key away. During playback the view page-turns when the playhead crosses the right edge, but not while a gesture is active, which is a reasonable default (the audit cites the time-navigation code at EW:456-466, 489-585 and 1089-1115 together, without pinning this behaviour to one range).

### 16. Beginners learn the experts' commands

> **There is one set of commands. Beginners find them through the same surfaces that show experts the keys, never through a separate simple mode.**

**Why.** Marking menus let a novice press and wait for the menu while an expert makes the same stroke without waiting, so practice rehearses the expert action [E, unverified this session] (Kurtenbach & Buxton 1993, 1994). ExposeHK applies the same rehearsal principle to toolbars [E] ([Malacria et al. 2013](https://core.ac.uk/download/162998396.pdf)). Switching to a faster method first makes people slower, which deters the switch [F, unverified this session] (Scarr et al. 2011). Creativity-support principles ask for a low threshold and a high ceiling in the same tool [F] ([Nash & Blackwell 2014](https://uwe-repository.worktribe.com/OutputFile/817284)). **Strength: Moderate.**

**What it means here.** Every toolbar button is a rehearsal of its key: it shows the key, and the held-modifier overlay shows all of them. The palette shows each binding. Unavailable commands say why. Empty states name the key that fills them. The app's registry already generates the cheatsheet and palette from one source and shows unavailable commands dimmed with a reason rather than hiding them [code] `src/features/shortcuts/commandCatalog.ts:53-146`. That is exactly right and should be kept.

**Current violations.**
- The docs' key table is stale; it omits I, O, `,` and `.` [doc] `docs/part-extraction.md:98-114`.
- Two keymaps teach conflicting habits [code] KC:175-279, 499-613.
- Toolbar hints are passive, with no overlay [code] `ReconstructionEditorControls.tsx:117-144`.
- Rapid extraction is in effect a second route to the X verb, available only in a mode a beginner may never enter (our reading of the code at EW:753-787).

**Design-review test.** "Does using this feature with the mouse teach the musician its key? Is any capability reachable only from a mode a beginner would not use, or only from a surface an expert would not use?"

**Where it yields.** A short first-run guide is fine as long as it teaches the real commands. Rare or destructive commands may reasonably live only in the palette. The overlay must not appear unless asked for.

---

## Where the principles pull against each other

| Tension | How to decide |
|---|---|
| Hear before you commit (1) against keep the loop short (2), in rapid extraction | Allow committing without hearing only where one key undoes it with a label (11), and keep hearing one key away. |
| Nothing silent (5) against visual clutter in dense passages | Counts and a one-key reveal can replace full drawing; the count must never disappear. |
| Confirmations are law (6) against suggestions as drafts (12), when a re-solve needs a lock relaxed | The app stops and asks, naming the lock; nothing is relaxed silently. |
| Hold, don't toggle (10) against fatigue and accessibility | Hold for momentary use, tap to latch with a loud indicator. |
| Few primitives (8) against musical units (9), for "top note of each chord" | Provide the musical command directly and make it composable with the modifiers. |
| Compare, don't remember (3) against few primitives (8) | Variants are few, labelled and region-scoped, not a branching history. |
| Show doubt (13) against nothing silent (5) | Show doubt sparsely and per region; show review coverage so that an absent flag is not read as a pass. |

---

## One-page checklist for design reviews

Use this page in reviews. Each line is a yes/no question; a "no" needs a reason recorded in the review.

**Listening**
- [ ] 1. Before ownership changes, can the musician hear what moves, what stays, and the destination as it will sound, each with one key, without moving the playhead?
- [ ] 2. Is keypress-to-sound under 100 ms on the slowest supported machine, with nothing modal or blocking in the loop?
- [ ] 3. Can two readings of a passage be flipped by ear with one key while playing?

**The music's data**
- [ ] 4. Can you see each selected note's owner, and whether a person or the algorithm made it, without hovering?
- [ ] 5. Is every hidden, muted, excluded, pruned or skipped note shown or counted? Does every command state its scope?
- [ ] 6. Can any automatic feature change a lock, a confirmed owner, a confirmed key or a rejection without an explicit, counted override?

**Selecting and committing**
- [ ] 7. Does the selection survive the action, come back with undo, and can it be named, saved and marked live or frozen?
- [ ] 8. Is the new capability an existing selector plus an existing verb, taking the same Shift/Alt/Shift+Alt modifiers?
- [ ] 9. Is every number in beats, note values, bars or note names? Is "chord" defined by a visible onset tolerance?
- [ ] 10. Is every temporary state a hold? Does every latched state have a loud indicator and an exit?
- [ ] 11. Does undo say what it will undo, stay in the right workspace, and restore the selection and view?

**Assistance**
- [ ] 12. Can the musician take part of a proposal, edit its seed or parameters, and steer it, not just accept or reject it?
- [ ] 13. Is doubt shown in calibrated bands, per region, on a channel separate from ownership colour, with no percentages?

**Fluency**
- [ ] 14. Can the whole loop run from the keyboard, with keys meaning the same thing in every workspace?
- [ ] 15. After zooming, filtering or jumping, does the musician still know where they are, with a one-key way back?
- [ ] 16. Does the mouse path teach the key? Is there no capability that only a beginner mode or only an expert mode reaches?

**Before shipping anything assisted:** Is it calibrated on held-out material, including Dave's own Melodyne-derived files? (V3 and V4 had no Melodyne material.) Has Dave timed himself on the task with and without it, using the protocol in 11-usability-testing-protocol.md?
