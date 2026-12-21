# Tighten the listening loop before adding intelligence

## Bottom line

Expert fluency in an editor like yours comes from one tight, modeless loop: **select by musical property → refine with set operations → hear instantly (selection only, everything except it, or in context) → commit to an owner → undo**, all over **one shared note store** in which voice or part ownership is a label on stable note ids. The strongest empirical anchor is Nash & Blackwell's tracker study: experts edited for a median of **13.2 s between auditions against 67.2 s for novices**, and visibility, progressive evaluation (audibility) and consistency were the strongest predictors of flow in a survey of 245 users ([Nash & Blackwell, NIME 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)) [E]. So the lever is neither more automation nor simply more primitives. It is how well a small set of primitives **compose**, how fast the result can be **heard**, and whether automation can be **steered** (locks, pins, local re-solve) rather than merely approved. Your current build already has the right grammar in embryo: select, Split by length, I/O audition, X. Most of its friction comes from how it treats the selection, colour and listening state, and from two parallel ownership layers. None of this rests on a study of a voice-separation or MIDI-reconstruction editor, because no such study was found. Every human-factors claim transfers from trackers, text editing, image editing, programming, data querying or clinical annotation, and is labelled accordingly.

**How to read the labels.** Literature: [E] empirical, [F] framework, [S] speculative or design recommendation (including ours). Software: [DOC] official documentation, [SRC] source code, [PR] practitioner report, [INF] inferred. Your repo: [code] read at path:line, [doc] your repo docs, [research] your earlier research archives. (K) means prior knowledge, not re-checked this session. Strength of each recommendation: **Strong evidence**, **Moderate**, **Needs user testing**, **Our judgement**. Nothing was run, in your app or any third-party app. Short paths: `EW` = `src/features/extraction/ExtractionWorkspace.tsx`, `ER` = `ExtractionRoll.tsx`, `KC` = `src/app/keyboard/keyboardCommands.ts`, `XV` = `extractionView.ts`; all in `EXAMPLE_OWNER/midi-voice-separator` at `feat/selection-audition` @48f1736.

---

## Six questions, answered directly

### 1. What separates an adequate editor from a virtuosic one

An adequate editor can do every task. A virtuosic one lets an expert hear the consequence of each small decision within seconds, without losing their place, their selection or their sense of which state is active. Nash & Blackwell's logs (1,195 sessions, 175 users) found experts made **2.36 edits per audition against 5.44 for novices**, and tracker playback episodes had a median of only **1.84 s** [E, descriptive medians]. Their flow regression (R² = .49) put visibility, progressive evaluation and consistency first [E, correlational]. Nash's later Cognitive Dimensions work adds that piano-roll part editors are "not always optimised for rapid entry and auditioning", and names "flow fission" when work is spread across sub-devices ([Nash 2015](https://uwe-repository.worktribe.com/OutputFile/834139)) [F].

In practice the ceiling is set by four things: the roll stays in view, every high-frequency verb has a key, listening is instant and scoped, and nothing silently changes state between decisions. Your app has the first and much of the second. It loses ground on the third at large file sizes (playback start of 880–913 ms at 20,000 notes, [doc] `part-extraction.md:216-234`) and on the fourth almost everywhere: selections are cleared or pruned, mute and solo silently reset "Listen to", and selected notes lose their owner colour. **Moderate** (one strong descriptive study in the closest domain, plus frameworks).

### 2. Minimising the distance from musical intention to operation

The distance shrinks when the operand is defined in musical terms and the commit is one key. Four specifics matter most.

- **Musical operands with visible rules.** "Lowest note of each chord" needs a stated chord definition. Audio-derived onsets are never exactly simultaneous [INF], so a chord must be "onsets within τ ticks of the anchor", drawn as brackets on the roll. Inability to select chord top or bottom notes was the most repeated practitioner complaint found (at least four Cubase posters, 2021–2024, [Steinberg forum](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888)) [PR]. Your code already computes chord clusters for double-click [code `smartSelect.ts:20-27`].
- **Live filters, not one-shot dialogs.** Dynamic-query sliders beat form and natural-language querying in two N = 18 studies, for example 58.8 s against 189.9 s on one task ([Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf)) [E]. Split by length is already one; generalise it.
- **Commit without changing a global destination.** Digits assign the selection to owner n directly (Studio Pro's Transfer Notes [DOC]). Today the musician switches the destination, then presses X, which makes the destination a hidden mode.
- **Repeat the judgement, not the keystroke.** A Vim-style `.` that replays the whole refinement recipe on a new seed turns "the same for bars 17–24" into one drag and one key.

The illustrative operator count for "take the bass line out of 16 three-note chords" is about **35 pointer actions today** (Alt-click every non-bass note) against **2 drags and 11 keys** proposed (05 §16.2). That is a design estimate, not a timing. **Moderate** for the principles; the specific chains **Need user testing**.

### 3. Exposing musical intelligence through tools rather than automatic decisions

The evidence favours a control the musician holds over a verdict the musician approves. Pre-populated suggestions made expert clinicians accept wrong ones and take less initiative ([Levy et al. 2021](https://arxiv.org/abs/2103.04725), N = 18, abstract-level) [E]. Explanations raised acceptance of AI advice whether or not it was right ([Bansal et al. 2021](https://aiweb.cs.washington.edu/ai/pubs/bansal-chi21.pdf), about 1,626 participants) [E]. Steering tools (voice lanes, sliders, alternatives) raised controllability from 3.5 to 5.9 with no extra effort ([Louie et al. 2020](https://youralien.github.io/files/cococo_chi2020_copy.pdf), N = 21 novices) [E]. People use imperfect algorithms far more when they can modify the output (Dietvorst et al. 2018 [E] (K)).

Your own research points the same way. In V3's simulations, scoping a re-solve and treating confirmations as hard constraints cut disturbed correct notes from a median of 162 to 50 per piece. Five-note seeds with chance calibration took real-motif precision from 46% to 94%. The symbolic-engine study found a few musician-confirmed key regions did more for precision than any algorithmic technique tried [research; simulated or benchmarked, not measured with musicians].

So the recommended form is "style C with an advisory default" (07): a slider, seed, lock, region or confirmed key that starts at the algorithm's best guess and responds live. Plain facts (onset tolerance, duration, simultaneity count, "outside the asserted key") can be computed automatically. Guesses (voice membership, "this note is wrong") are drafts in a separate proposal layer, auditionable, accepted as one undo step, and never shown as percentages. **Strong evidence** in principle outside music; the musical transfer **Needs user testing**.

### 4. Supporting listen–interpret–experiment–correct–evaluate cycles

Each stage has a specific failure today and a specific fix.

| Stage | What breaks the cycle today | What supports it |
|---|---|---|
| Listen | Two overlapping listening controls; silent notes look like audible ones; playback start grows with piece size | One layered listening model, drawn on the roll; hold-to-hear; audition onset in tens of ms |
| Interpret | Selected notes painted white, hiding ownership; per-note hovering for facts | Owner hue never overwritten; selection summary in an inspector (counts per owner, simultaneity, overlaps) |
| Experiment | Only linear undo; no checkpoints or A/B | Named checkpoints; one-key compare between any two states at the same playhead (Lightroom `\` model [PR]) |
| Correct | Note content edits require the separation editor and its different keymap | Modeless correction in the reconstruction roll (W2) with quasimodes |
| Evaluate | Undo cannot say what it undoes; nothing records what has been reviewed | Labelled history; review coverage marks in the overview |

Linear undo plus preview lets you try one alternative at a time and lose it on moving on: 79% of surveyed data scientists comment out code and 72% duplicate files to keep alternatives ([Kery et al. 2017](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf), N = 60) [E], and a Melodyne user duplicates the track, repairs, then commits [PR], though no controlled study shows variants improve outcomes. Treat the roughly 13-second expert unit as atomic: no confirmation or progress dialogs, and background analysis reported at a task boundary, where interruptions cut annoyance by 56% (Adamczyk & Bailey 2004, N = 16) [E]. **Moderate** overall; variants **Need user testing**.

### 5. Patterns to adopt, modify or reject

The full catalogue has 65 verdicts (03 §17). These are the ones that shape W2 and W1.5 most.

| Pattern | Source (evidence) | Verdict | Strength |
|---|---|---|---|
| Shift add, Alt subtract, Shift+Alt intersect on every selector, with visible mode buttons | Photoshop, SpectraLayers [DOC] | Adopt | Moderate |
| Live range sliders, including a pitch "fence" on the keyboard ruler | Williamson & Shneiderman [E]; Melodyne range-trim practice [PR] | Adopt | Moderate |
| Chord rank (top, bottom, nth) with a visible onset tolerance | Dorico 5.1, Logic 9.1.6 [DOC, old] | Modify | Moderate |
| Selection history plus saved selections marked live or frozen | Helix jumplist, ParaView Freeze Selection [DOC] | Adopt | Needs user testing |
| Held momentary audition; arrow-step audition | Studio Pro Listen tool, Melodyne Alt-play [DOC] | Adopt | Moderate |
| Play everything except the selection | Found in no documentation read | Adopt (new) | Our judgement |
| Modifier-held key overlay | ExposeHK ([Malacria et al. 2013](https://core.ac.uk/download/162998396.pdf)) [E] | Adopt | Strong evidence |
| Quasimodes (hold-to-use) instead of latched tools | [Sellen, Kurtenbach & Buxton 1992](https://billbuxton.com/ModeErrors.html) [E] | Adopt | Strong evidence |
| Transfer selection to a named voice, destination untouched | Studio Pro Transfer Notes [DOC] | Adopt | Moderate |
| Filter-defined, linked voices over one store | Sibelius 2025.2 Dynamic Parts [PR] | Adopt | Moderate |
| Batch operations skip hand-confirmed notes | Melodyne Quantize Time [DOC] | Adopt | Moderate |
| Match review as selection growth (add next, skip, all) | VS Code Ctrl+D / Ctrl+K Ctrl+D [DOC] | Adopt | Needs user testing |
| Re-solve after each correction, scoped, with a diff | ISSE [E/system, results (K)] | Modify | Moderate |
| Selected notes painted white, hiding the owner | Studio Pro [DOC]; your app today | Reject | Our judgement |
| Percentage similarity scores as the primary review | RX, SpectraLayers [DOC]; your V3 [research] | Reject | Moderate |
| Solo or mute that hides notes | RipX review ([Sound On Sound](https://www.soundonsound.com/reviews/hitnmix-ripx-deepaudio)) [PR] | Reject | Moderate |
| Re-analysis that discards edits | Melodyne 5 [DOC] | Reject | Moderate |

The roadmap's "do not build" list below adds the remaining rejections (macro-language selection, reflow, silent overlap resolution).

### 6. Discoverability without friction for experts

Users do not move to shortcuts on their own. In Grossman et al.'s control group, **7 of 14 participants never used a hotkey** and hotkey use ran at 28.9%; audio feedback or disabling the menu item raised it to 66.6–72.8% ([Grossman et al. 2007](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf), N = 42) [E]. ExposeHK, which shows every control's key while a modifier is held, reached 94% against 35% with tooltips, and hotkey selections were faster than pointing with no error penalty (Malacria et al. 2013, N = 36) [E].

The design consequence is that teaching should rehearse the expert path inside the same interface. Hold Ctrl to overlay keys. Keep the `Ctrl+K` palette and `?` cheatsheet, which already come from one registry [code `commandCatalog.ts:53-146`], and add recently used commands. Flash a command's key in the status line whenever it is run from a button or the palette. Make second-key menus (Shift+G, select similar) list their letters. Do not add a toolbar button per primitive, and do not build a separate beginner mode: it forks the keymap and stops novice use from rehearsing expert commands (N06). Experts lose nothing, because none of this occupies screen space until asked for. **Strong evidence** for teaching by rehearsal (office-style tasks); the specific triggers are **Our judgement**.

---

## Where your current assumptions are challenged

Seven challenges, each backed by the notes. Strength is the strength of the recommendation, not of the critique.

### Challenge 1. Tracks are not the right representation of voices

- **What the app does now.** Two part layers: separation voices (`voiceOverrides`, every note has one) and destination tracks (absence means unassigned) ([doc] `part-extraction.md:155-158`). Two rolls (PianoRoll 2,275 lines, ExtractionRoll 328) and two keymaps whose `[` `]`, `1`–`9` and arrows conflict; in the separation editor's repair mode, digits and arrows mutate notes ([code] `KC:175-279, 499-613`). Selected notes are drawn white, hiding the owner at the moment of commit ([code] `drawExtraction.ts:14, 96-146`).
- **What the evidence says.** Spreading related voices across separate structures creates hidden dependencies and reduces juxtaposability (CDN [F]); Nash calls it flow fission [F]. Sibelius's linked, filter-defined parts propagate edits where Explode copies [PR]. Your symbolic-engine study found shared claims on note ids beat separate tools on consistency and cost [research].
- **What to do.** One note store. Ownership becomes a **claim** on a stable note id, with status (confirmed, proposed, locked) and source (manual, pattern, separator). Separator voices become proposed claims. Voice lanes become a view of the same store. MIDI tracks are generated at export, as now. Allow the schema to hold more than one owner per note for unisons and doublings, even if the UI defaults to one (R14, R25).
- **How confident.** **Moderate / Our judgement.** The reconstruction layer is already ids-only, which is the right foundation; the change is to unify the second layer and add claim status, not to rebuild ownership.

### Challenge 2. The selection is treated as throwaway

- **What the app does now.** The selection is component-local `useState` [code `EW:205-206`]. It is not undoable, not saved, cleared by Extract, Unassign, Move-to-lane, New track and the Rapid toggle [code `EW:610, 745, 762`], silently pruned on view, destination or undo changes [code `EW:226-240, 826`], and not restored by undo. A mis-extract costs Undo plus a full reselect. Mapping current behaviour into the proposed state model found 21 behaviours: 15 conflict, 3 partly conflict, 3 are consistent (04 §4.6), and most conflicts trace to this one root.
- **What the evidence says.** Reifying the selection is the instrumental-interaction principle most relevant here (Beaudouin-Lafon 2000 [F]). Kakoune and Helix make it the composable unit, with saved selections and a jumplist; ParaView distinguishes a live query from frozen ids [DOC]. No piano roll documents named selections [INF].
- **What to do.** Lift the selection into an app-level object with history (back and forward), named saved selections, a visible one-line recipe, and live versus frozen kinds (dashed versus solid outline). Commands record the selection before and after; undo restores it. The selection survives commits. Keep it out of document state and out of undo itself, as `DECISIONS.md` already says (R04–R06, R16).
- **How confident.** **Moderate.** The fragility is verified in code; its cost in real time is unmeasured (roadmap assumption RA2).

### Challenge 3. Suggest/accept with percentages, and a suspicious-notes queue first

- **What the app does now.** E2 enables Find similar from 3 notes [code `ReconstructionEditorControls.tsx:109-116`], shows percentage scores [code `PatternPanel.tsx:109, 140-142`], accepts one match at a time by mouse, has no review keys, and stores rejections as list indices that vanish on re-search [code `EW:1541-1547`]. This contradicts your own V3 specification (abstain below five notes, chance calibration, Confident and Also possible groups, no percentages, keyboard review, accept-all-confident as one undo step). V4's R1 proposes a suspicious-notes queue as the first assisted feature.
- **What the evidence says.** Beyond the over-reliance results in question 3, a flag list invites omission errors in unflagged regions (Parasuraman & Manzey 2010 [F] (K)), confidence displays calibrate trust without reliably raising accuracy (Zhang 2020 [E], abstract), and uncalibrated network confidences run high (Guo 2017 [E] (K)). The commercial research found no documented complaint that the queue or E2–E5 answer [research]. In fairness, V4's queue is unusually honest (86.8% precision, at most five per section, allowed to be empty), and expectation-setting research gives it some support (Kocielnik 2019 [E] (K)).
- **What to do.** Fix E2 now (R09, R10). For the first new assisted work, order it: musician-held filters and chord rank, then confirmed key regions, then locks with region-scoped re-solve shown as a diff, then a passive in-context marker layer with review coverage, and a queue only if marker data justify it (R30, R31, R33, R37). Run the Melodyne reality check before building the queue.
- **How confident.** **Moderate** for the critique; **Our judgement** for the order. Note one difference between files: the roadmap's phase 5 puts scoped re-solve (R30) before key regions (R31), while 07 puts key regions first. Key regions are cheaper (M against L), need no change to the separator API, and were the largest precision lever in your own research, so **this report follows 07's order**.

### Challenge 4. Planned "explicit edit modes" and Rapid mode

- **What the app does now.** W2 plans "explicit edit modes" ([doc] `reconstruction-workspace.md:57-58`). Rapid extraction (R) is a latched mode, mitigated by a coloured frame and auto-exit [code `EW:753-787`]. Your own UX history records a "Why isn't my click doing what I expect?" problem with the separation editor's modes ([doc] `UX_IMPROVEMENTS.md:161-169`).
- **What the evidence says.** Sustained (held) modes produced fewer mode errors and faster work than latched modes, whether latched by key or pedal (Sellen, Kurtenbach & Buxton 1992, N = 24 and N = 15, vi text editing) [E]. Visual mode indicators helped less than holding (ω² 4.8% against 15.6%) [E].
- **What to do.** Direct manipulation plus quasimodes: body drag moves, edge drag resizes (the single positional distinction), hold D to draw, hold X to rapid-assign, hold a modifier to constrain an axis. Delete is a key, not a tool. Where a latched mode survives testing, keep it loud, scoped and self-exiting, and show it in a state chip (R21, R39, N02).
- **How confident.** **Strong evidence** against latched modes, by transfer from text editing. The specific gesture set **Needs user testing**.

### Challenge 5. The undo model

- **What the app does now.** One unlabelled memento snapshot stack, 500 deep, shared across both workspaces [code `editorHistory.ts:16-70`; `App.tsx:2309-2326`]. The Undo button cannot say what it will undo [code `App.tsx:3591-3606`]. Ctrl+Z in reconstruction can undo an invisible separation-editor edit ([doc] `part-extraction.md:164`). Track rename and recolour are undo steps [code `editorCommand.ts:23-73`].
- **What the evidence says.** Preview plus linear undo gives reversibility, not kept and compared alternatives (Terry et al. 2004, N = 3; Kery et al. 2017, N = 60; see question 4) [E]. Blender binds an undo-history list [SRC].
- **What to do.** Keep the memento snapshots (they are robust, fast at 18–80 ms headless, and make checkpoints nearly free). Add a label, workspace tag and selection before/after to every entry, and announce cross-workspace undo. Add named checkpoints and one-key A/B between any two states (R11, R15, R24). The files differ on cosmetic edits: 04 says record renames but skip them with Ctrl+Z; the roadmap says coalesce consecutive cosmetic edits into one entry. Neither has direct evidence. Coalescing is the lower-risk first step, because it keeps Ctrl+Z and the history panel in agreement (**Our judgement**).
- **How confident.** **Moderate / Our judgement** for labels and scope; checkpoints and variants **Need user testing**.

### Challenge 6. Listening state

- **What the app does now.** Two overlapping controls. The older "Listen to: Selected notes" ignores mute and solo and moves the playhead; the new I/O audition respects mute and solo and never seeks; both can be on at once ([code] `XV:65-138`; `EW:343-345, 377-383`). Toggling mute or solo silently resets "Listen to" [code `EW:850-856`]. Mute is persisted and solo is not [code `extractionSettings.ts:37-57`]. Silenced notes look identical to audible ones; the spec deferred this ([doc] `selection-audition-design.md:53-55`).
- **What the evidence says.** DAWs separate momentary listening (Studio Pro's Listen tool, FL's Play-selected) from persistent mute [DOC]. Audibility correlated r = .57 with intrinsic reward in Nash's survey [E]. RipX's solo hides notes, which a reviewer found made moving misattributed notes harder [PR].
- **What to do.** One model with four visible layers: document mix (mute and solo, both persisted), scope, temporary filter (normal, only selection, except selection), and momentary hold-to-hear. Mute and solo never change the scope. One key clears every temporary layer. Draw silent notes dimmed, never hidden. Test a Melodyne-style context blend as an experiment (R03, R12, R17, R23, R34).
- **How confident.** **Moderate.** "Play everything except the selection" was found in no documentation of any product surveyed, so it is a real opening; whether musicians use it **Needs user testing**.

### Challenge 7. A mouse-first toolbar

- **What the app does now.** Single-key verbs and a palette exist, but the busiest keys (`I`, `O`, `U`, `[`, `]`, `,`, `.`) sit under the mouse hand; pitch navigation and pattern review have no keys; and any focused `<select>` or slider disables shortcuts (see the code findings below).
- **What the evidence says.** The expert evidence comes from keyboard-driven trackers (Nash [E]); the hotkey studies in question 6 show that teaching, not availability, drives adoption [E]; Beaudouin-Lafon classes toolbars as meta-instruments that slow interaction [F].
- **What to do.** The keyboard carries the verbs; the mouse keeps spatial selection. One keymap and modifier table for both workspaces, generated into docs, cheatsheet, palette and overlay. 05 §15 proposes a left-hand keymap: tap or hold A to hear only the selection, Q for everything except it, C to compare; digits assign; arrows always select; Ctrl+arrows edit content (R18, R19).
- **How confident.** **Strong evidence** for teaching by rehearsal; the keymap is **Our judgement** and the digit semantics **Need user testing**.

### Where your assumptions are supported

The research also backs several of your existing choices, and these should be kept.

- **Interaction primitives over automation is partly supported.** Manual-first priority (W1–W6 before the E-series) matches the evidence that steerable manual control beats pre-populated suggestions. The refinement is that composability, not count, is the lever (more primitives cost learning; 24 primitives that compose through one operand model are better than 24 buttons).
- **Selection-first.** Your code is already noun-then-verb [code `EW:594-612`]. Your one recorded musician observation, that refining was fast but the selection could not be heard alone before extraction ([doc] `selection-audition-design.md:7-11`), is exactly why selection-first beats verb-first here: the operand must be seen and heard before commitment. **Moderate.**
- **The O "Exclude selected" audition is a genuine opening.** No surveyed DAW, notation, spectral or analysis tool documents a subtractive audition [DOC, by absence].
- **One store already, in part.** The reconstruction ownership layer stores note ids only [code `partExtraction.ts`]; "extraction changes who owns a note, never when it plays" is the right invariant; export reads only the document.
- **Auditioning as a transient filter, never document state** ([doc] `DECISIONS.md`) matches the strict split between listening and musical decisions recommended from DAW practice.
- **Infrastructure worth keeping:** the single command registry, memento snapshots with structural sharing, `scopedResolve.ts` (scope as locking), E2's staleness checks [code `EW:266-309`], and Split by length's non-goal of whole-piece auto-classification.

---

## Key concepts in brief

### The interaction vocabulary and the selection-first grammar

04 defines **12 operand types** (note, selection, struck, matched and sounding chords, chord partition, phrase, rhythmic pattern, harmonic region, owner, track as export artefact only, time range with a stated membership rule, pitch range, algorithmic relation) and **24 primitives**. The rule that makes them compose: every operand materialises to a set of note ids by one stated rule that the editor can draw. The primitives that carry most of the ten workflows (08) are:

- **Select** with set modifiers (Shift add, Alt subtract, Shift+Alt intersect, Ctrl toggle) on every selector.
- **Refine: keep or remove by test** (duration, pitch, velocity, chord rank, metric position, owner, in confirmed key, overtone of a louder note, duplicate), previewed live.
- **Grow and contract** along your existing musical ladder (note → chord → phrase → bar → repeats → owner), ported from the separation editor.
- **Audition only / exclude / in context / hold-to-hear / compare.**
- **Assign to owner** with one key, selection kept.
- **Lock (confirm)**, **Propose (scoped re-solve)**, and **Accept / Reject / Steer** over a proposal.
- **Repeat last recipe** (`.`).

Three worked chains, using the proposed keys from 05 (design estimates, untested):

| Goal | Chain | Keys |
|---|---|---|
| Bass line out of a piano-like texture | marquee bars 9–16 below C4 ▸ keep duration ≥ ½ beat ▸ grow to chord ▸ keep lowest of each chord; hear in context; assign to Bass | drag · `F` `D` (drag handle) `F` · `E` · `F` `R` `1` `F` · `Shift+Space` · `4` |
| Same judgement on the next passage | new marquee; repeat the recipe | drag · `.` |
| Every occurrence of a riff | seed ≥ 5 notes ▸ grow to matches (a proposal); step, hear, accept or reject; accept the confident group as one undo step | drag · `Shift+G` `M` · `Tab` `X` / `R` … · `Shift+X` |

### Five state layers

| Layer | Holds | Persisted | Undo | Drawn as |
|---|---|---|---|---|
| 1. Document | Notes with stable ids, ownership claims, locks, artefact marks, annotations, key confirmations, owners, checkpoints, rejection memory | Yes | Every musical change is one labelled command | Owner hue on every note, including selected ones; lock glyph |
| 2. Selection | Current selection (frozen ids or live query), primary note, history, named selections, focused owner | Named selections and focused owner; current selection as a resumption cue | Not an undo step; commands record before/after and undo restores | Outline over the owner fill; solid frozen, dashed live; count chip with off-screen and hidden counts |
| 3. View | Zoom, scroll, visibility, fold, lane layout, overview | Layout yes | No | It is the drawing; never edits the selection |
| 4. Listening | (a) mute, solo, level; (b) temporary filter; (c) momentary hold | (a) yes, both mute and solo; (b), (c) no | No | Silent notes dimmed; one listening chip |
| 5. Proposal | Algorithm output with provenance, diff, state (pending, accepted, rejected, stale) | Rejections yes, as document decisions | Accept and reject are commands | Hollow, dashed outline; region-level ambiguity bands |

Algorithms write only to layer 5. Only the musician moves anything from 5 to 1. Listening and view never change what is exported.

### The visual encoding rule

**Hue means ownership, and nothing overwrites it.** Every other state gets its own non-hue channel, so combinations stay legible and the screen passes a greyscale test (09 §3). Selection is a thick two-tone outline (solid for frozen ids, dashed for a live query). A pending filter's drop side is hatched. Silent-now is dimming, and dimming means nothing else. Hidden-by-view notes are counted, never forgotten. Locked notes carry a pin glyph. Proposals are hollow, outlined in the proposed owner's hue. Doubt is a region band ("2 readings · hear A/B"), never a per-note number. Use at most eight owner hues, checked under protan, deutan and tritan simulation; today's 12-hue palette has several near neighbours (amber, orange, yellow; sky, cyan) by inspection of the hex values [INF; no simulation run]. About 8% of men of European ancestry have red-green deficiency (Birch 2012 [E] (K)), so colour is never the only cue. **Moderate** for the channel rule; the palette is **Our judgement**. 09 refines 04 here (hatching for previews rather than dimming), and this report follows 09.

![Wireframe B: state encoding legend](diagrams/b-state-encoding-legend.svg)

![Wireframe C: selection refinement chain with a live duration histogram](diagrams/c-selection-refinement-chain.svg)

The main workspace layout (overview strip above one roll, compact inspector beside it) is [wireframe A](diagrams/a-main-workspace.svg); on a 1366×768 laptop it roughly doubles the roll's estimated height from about 300 px.

---

## The ten workflows at a glance

Times are rough Keystroke-Level Model estimates for a stated typical case, **excluding listening time**, from 08. They are estimates, not measurements, and use unverified operator values. Several proposed figures depend on features not yet built (noted in the last column).

| # | Musical intention | Best approach | Where a simple filter beats an algorithm | Estimated time, today → proposed |
|---|---|---|---|---|
| 1 | Separate sustained chords from ornaments | Binned duration filter, hold-to-hear each side, split into two owners, selection kept | Yes: the tuned duration split is faster to set and check than a classifier; your own manual test put it at about 5 s | 20–25 s → 10–12 s |
| 2 | Diagnose a muddy bass | Pitch fence ∩ time range; inspector summary (counts per owner, simultaneity, overlaps); narrow by cause | Computed facts (overlaps, octave relations), never auto-thinning (V4: DAW clean-up lowered F1 0.786 → 0.644) | 40–45 s → 12–15 s |
| 3 | Find harmonically incorrect notes | Assert the key for a region; out-of-key lens; live query; step and fix in place; tap T to tag while listening | Yes: "outside asserted key" ∩ short ∩ quiet, tuned live | ~70 s → 20–25 s for 5 notes (needs W2 editing) |
| 4 | Extract an interwoven melody | Chord rank if top voice; otherwise seed, propose, lock, local re-solve; or hold-X paint | No: line continuity is where steerable assistance earns its place | 85–90 s → ~20 s (needs re-solve) or ~80 s painting with no mode errors |
| 5 | Reconstruct an arpeggiated accompaniment | Pitch band + duration + metric-position filter; or find-similar with V3's rules | Yes for the filter path; the bass question stays a predicate plus audition | ~18 s (region) or 75–80 s (find similar) → ~12 s |
| 6 | Find repeated motifs | Seed ≥ 5 notes; Confident / Also possible; Tab, X, R; A/B seed and hit | Matches find where to look, not what is wrong (V4: differences were errors only 25–39% of the time) | ~65 s → ~25 s for 12 hits |
| 7 | Correct missing, duplicate or wrong notes | Modeless edits in the reconstruction roll; duplicates predicate; join with preview; ghost of the original | Duplicates predicate, never silent overlap resolution | 13–14 s → ~6 s per fix (needs W2) |
| 8 | Distinguish same-register voices | Lane view toggle; cycle stacked notes; digit to commit; "claim by both" for unisons; "2 readings" band | No: two readings, A/B, then lock | ~50 s → ~14 s |
| 9 | Compare MIDI with the recording | Spectrogram under the roll, loop, MIDI ↔ recording balance, partials of the selected note | Partial marking and snap-to-peak; no queue that cannot say "can't tell" | 10–15 s per passage plus app switches → ~5 s (needs audio pane, gated) |
| 10 | Work across several sessions | Restore view and last selection; "next unreviewed region"; notes list; checkpoints | Blocked by missing state, not interaction cost | ~12 s plus recall → ~4 s |

Across the ten, proposed sequences cut non-listening overhead by roughly half to three-quarters (08). Listening time does not shrink, and should not: hearing is the verification. Note that 10 and 11 number the workflows differently from 08 (11 uses its own task list and says to match by name).

---

## Roadmap summary

### A. Immediate, low-cost items (no data-model change)

The thirteen items R01–R13 are mostly size S. The most valuable:

| Item | Change | Strength |
|---|---|---|
| R01 | Keep the owner colour under selection; show "12 selected: 8 Bass, 4 unassigned" | Moderate |
| R02 | Fix the `silentAuditionReason` argument at EW:429 and add a test | Strong (code) |
| R03 | Draw silenced notes dimmed, distinct from context ghosts and previews | Moderate |
| R04–R06 | Restore the selection on undo and redo; "reselect previous"; say when the selection is pruned | Moderate / Our judgement |
| R07 | Generate one key table for docs, cheatsheet and palette; fail CI on drift | Strong (verified mismatch) |
| R08 | Bin the length histogram in note values | Needs user testing |
| R09–R10 | Keyboard review of pattern matches; E2 to V3's rules (≥ 5 notes, no percentages, rejections keyed by note ids) | Moderate |
| R11 | Label every undo entry | Moderate |
| R12 | Stop mute and solo silently resetting "Listen to"; persist solo as well as mute | Our judgement |
| R13 | Local, opt-in, content-free interaction log | Our judgement; precondition for every metric |

### B. Foundation decisions to make now (proposed milestone "W1.5", before W2)

R14 one claims store; R15 labelled, scope-aware command log; R16 selection object; R17 one listening model; R18 one keymap and modifier table with overlay; R19 an explicit focus model; R20 a generic proposal layer (minimal, covering E2 matches first). Each is cheaper now than after W2, because W2's edit intents, W5's navigable selections and E3's review flows all read the selection and the undo stack.

Decisions that are expensive to reverse (condensed from the roadmap's 13):

| Decision | Recommended now | Strength |
|---|---|---|
| One ownership store or two layers | One claims store; separator voices become proposed claims | Moderate / Our judgement |
| One owner per note or several | Schema allows a set; UI defaults to one; export duplicates | Our judgement |
| Selection in undo history? | No; history entries reference it before and after | Our judgement |
| One undo stack or per workspace | One, labelled and tagged by workspace | Our judgement |
| Mementos or command inversion | Keep mementos; add labels | Our judgement |
| W2 gestures: latched modes or quasimodes | Modeless plus quasimodes; body moves, edge resizes | Strong evidence (transfer) |
| Meaning of digits, arrows, brackets | One meaning in both workspaces (digit sends to owner n; arrows select; Alt+arrows nudge); test before freezing | Needs user testing |
| One roll or two | One roll, voice lanes as a view | Our judgement |
| Session format 4 | Design once to hold claim status, key assertions, named selections, checkpoints | Our judgement |
| Selection modifier convention | Shift add, Alt subtract, Shift+Alt intersect, Ctrl/Cmd toggle | Moderate |

The default landing view after import is deliberately *not* on this list: it is a cheap setting to decide after W2 and testing.

### Change, keep or pause in your current plan

- **W2 "explicit edit modes": change.** Keep W2's scope and acceptance criteria; replace latched edit modes with direct manipulation and quasimodes (R21, N02); do R14–R19 first.
- **E2: change now.** Bring the shipped UI in line with V3's own specification (R09, R10), with an explicit palette "search anyway" for short motifs and its use logged.
- **V4 R1 suspicious-notes queue: pause.** Build a passive in-context marker layer with review coverage first (R33); a queue later only if R33 data justify it (R37), and only after the Melodyne check.
- **E-series order:** E5 (locks and scoped re-solve) moves ahead of E4 (profiles); E3 stays the next E milestone, built on the proposal layer.
- **Keep:** manual-first priority, W1, W1.2 (then consolidate with "Listen to"), W3 scope (rebuilt on one listening model), W4 gating, W6 as end-to-end validation, E1, and the audition-is-never-document-state decision. W4 should be a spectrogram under the roll rather than only a waveform, and gated on the Melodyne check.

### Do not build

| Do not build | Instead |
|---|---|
| N01 Per-note confidence percentages, including E2's | Coarse, calibrated, regional markers; Confident / Also possible |
| N02 Latched tool modes, including W2's edit modes | Quasimodes and direct manipulation |
| N03 Fixed pitch-split hand separation as a default | A split point only as a reviewed proposal |
| N04 A macro language as the primary selection UI | Direct selectors and a filter strip |
| N05 Auto-reflow or magnetic behaviour | Keep "ownership never changes timing" |
| N06 A separate beginner mode | Overlay and palette in one interface |
| N07 Solo or mute that hides notes | Silence and dim |
| N08 "Why the algorithm decided" panels | An auditionable alternative and an adjustable constraint |
| N09 Silent automatic overlap resolution | Explicit, previewed, scoped join and resolve |

---

## How to test it

`11-usability-testing-protocol.md` is a practical protocol for you alone and for three to eight musicians. Materials have ground truth built in (Bach chorales flattened to one channel; perturbed "transcription-like" versions; a Basic Pitch transcription of a public-domain recording; your own composition rendered and transcribed, the recommended primary; a CC0 chiptune fixture). Comparisons are small within-subject studies (current build against a flagged prototype, counterbalanced over matched materials): A immediate fixes, B held against latched extraction, C pattern review, D listening model, E first assisted feature, then W6 end-to-end. Measures come from the local log (edit–audition interval, mode errors, recovery time including reselection, undo overshoot, hotkey share, accuracy against ground truth), plus NASA-TLX and short notation-dimension items. With n ≤ 8 it detects only large effects and outright failures. Your diary sessions cannot reveal discoverability problems, so no expensive-to-reverse decision should rest on them alone. Nothing has been run, and recruiting is yours to do if you choose.

The first three things to measure:

1. **Your baseline edit–audition interval, in the app.** Turn on the log (R13) and time the four demo tasks (melody, bass, chord/decoration split, motif propagation in 11's numbering) on your own material before any redesign. This replicates Nash & Blackwell's measure (editing episode between auditions, edits per audition, audition length) and is also the commercial research's "cheapest falsifier", not yet run.
2. **The Melodyne error-rate check on your own files.** Melodyne error rates on your material are unknown, so the share of your time spent on note-content correction against ownership is unknown. Your acoustic research set a rule: if Melodyne leaves 5% or more of notes missing, build the named-pitch check. This one measurement gates W4, the spectrogram pane (R36), and how much the V4 queue matters. Pair it with the hands-on RipX MIDI-import check from the commercial research.
3. **What rebuilding selections costs.** Count selection gestures per committed verb and recovery time after undo (reselection included). This tests RA2, on which R04–R06 and R16 depend, and is cheap to read from the same log. Study B (held against latched extraction, measured by mode errors) is the next test after these.

---

## What we could not verify

- **No user study of a voice-separation or MIDI-reconstruction editor** exists in what was found, and no study of experts correcting algorithmic music analysis. Every interaction claim is a transfer. The decision-aid experiments used single-right-answer tasks, while voice assignment is often ambiguous; Cococo's participants were novices composing.
- **No app was run.** No third-party application, and not your build. Code consequences (for example, shortcuts dying after a `<select>`) are inferred from code paths. Native-window focus behaviour in Tauri was not tested.
- **No timing or user data exist in your repo.** All manual acceptance checks are pending. The "duration filter in about five seconds" observation is your own manual test, reported in your brief, not repository data. All workflow times above are estimates.
- **Tony 2015 timing and accuracy figures** could not be read; none are cited.
- **Software behaviour not verified:** REAPER actions, scripts and mouse modifiers; Digital Performer; Finale; the current Logic Select Highest/Lowest (only the Logic 9.1.6 manual was read); Melodyne Compare, scale detection and tool switching; the contents of Blender's Adjust Last Operation panel. Treat claims about these as inferred.
- **Classic sources from prior knowledge**, including Dietvorst 2018, Parasuraman & Manzey 2010, Kocielnik 2019, Cai 2019 (SMILY), Guo 2017, Kay 2016, Fernandes 2018, Birch 2012, Hornbæk 2002 and Sadowski 2018. Their figures should be checked before you quote them. Liu & Heer 2014, Zhang 2020, Levy 2021 and Amershi 2019 were read at abstract or record level only.
- **Melodyne error rates on your material** are unknown, and so is whether binned durations (R08) work on performed MIDI, how often unisons need two owners, and what onset spread audio-to-MIDI output has (which sets the chord tolerance).
- **Forum coverage is thin:** Reddit, Gearspace and the Cockos forum were not reached, so the absence of complaints about auditioning, forgotten solos or mode errors in music tools is not evidence of satisfaction.

**The evidence base.** 298 deduplicated sources (12-source-index.md): **123 read this session, 17 partly (abstract or record), 102 from prior knowledge and not re-checked, 56 named but not read**; 175 need checking before publication. By type: 141 papers, theses, reports and slides; 7 books; 3 chapters; 1 talk; 51 official documentation pages; 1 source-code file; 45 practitioner posts and reviews; 34 of your repo files; 15 of your prior research archives.

---

## Small code findings worth your attention

All were read in code or docs at @48f1736 unless marked inferred. Nothing was run.

| Finding | Where | Status | Impact |
|---|---|---|---|
| `silentAuditionReason(audition, auditionCounts.audible, auditionCounts.audible)` passes the in-piece count for both `audibleInPiece` and `audibleAhead`, so "nothing ahead of the playhead" is never distinguished at Play | `EW:429` | Read in code | Smaller than it looks: the playback engine repeats the check with the correct ahead-count at Play (`usePlaybackEngine.ts:150-158`) and reports through `blockedReason`, so the workspace pre-check is redundant and misleading rather than the only guard (inferred from the code path). Fix anyway (R02): two checks that disagree are a trap for W3 loops. |
| A focused `<select>`, any `<input>` (including the range slider), `<textarea>` or contentEditable makes the window keydown handler ignore every shortcut | `App.tsx:1442-1447` | Read in code | After choosing a destination, sound, "Listen to" or pattern variation, X, I, O, 1–9 and Space likely do nothing until the roll is clicked (inferred, not run). The length slider re-implements `,` and `.` itself as a workaround (`LengthSplitStrip.tsx:54-61`). Space on a focused button re-presses it (`App.tsx:1448`). Fix with a focus model (R19). |
| `chordMatches` compares `event.key`, not `event.code` | `KC:643-653` | Read in code; consequence inferred | On AZERTY and similar layouts digits are shifted characters and `[` `]` need AltGr, so positional bindings would not work as designed. Store positional keys by `event.code`. |
| Playback start 880–913 ms at 20,000 notes (109–134 ms at 1,292); the interface pauses about 0.2 s while playing | `docs/part-extraction.md:216-234` | Your doc; headless Chromium, no GPU, one Windows machine | About nine times the 100 ms worst case and far from the ~25 ms audition target (Nash's heuristic [S]). A hold-to-hear routed through the whole-piece scheduler would feel broken on large files. Cause not established; keeping a warm schedule and applying filters as gain or mask changes is a likely fix [INF]. |
| Length histogram has one bar per exact tick length, no tolerance | `lengthSplit.ts:8-43`; `LengthSplitStrip.tsx:17-75` | Read in code; failure mode inferred | Fine for quantised chiptune; on performed (Melodyne, Basic Pitch) durations it should produce many near-identical bars and an unusable slider (untested). Bin in note values (R08). |
| Docs key table is stale | `docs/part-extraction.md:98-114` against `KC:304-388`; also line 240 against `ER:185-199` | Read in docs and code | The table omits I, O, `,` and `.`; line 240 says the roll does not auto-scroll at the drag edge, which the code now does. Generate the table from the registry (R07). |

Related items read in code and covered above: selected notes drawn white with an orange `#f97316` halo (`drawExtraction.ts`); mute persisted but solo not (`extractionSettings.ts:37-57`); mute or solo silently resets "Listen to" (`EW:850-856`).

---

## Map of the package

| To find | Open |
|---|---|
| The academic evidence, with N and measures, and what is extrapolation | `02-literature-review.md` |
| What other products do, and 65 adopt / modify / reject verdicts | `03-interaction-pattern-catalogue.md` |
| Operand and primitive definitions, ten worked chains, the five-layer state model, mapping of today's behaviour | `04-interaction-vocabulary-and-state-model.md` |
| Keyboard-first design, focus, wheel rules, modifier table, proposed keymap, latency budgets, evaluation measures | `05-expert-interaction.md` |
| Sixteen design principles and a design-review checklist | `06-design-principles.md` |
| Each analytical capability as tool versus decision, uncertainty display, proposal lifecycle, first assisted feature | `07-human-guided-intelligence.md` |
| The ten workflows step by step, today and proposed, with estimates | `08-reconstruction-workflows.md` |
| Layout, colour and state encoding, wireframes A–G | `09-visual-organisation-and-wireframes.md` and `diagrams/` |
| R01–R39, do-not-build list, dependency graph, expensive decisions, sequencing, riskiest assumptions | `10-implementation-roadmap.md` |
| Studies, materials, tasks, instrumentation, analysis plan, templates | `11-usability-testing-protocol.md` |
| Every source with evidence class and verification status | `12-source-index.md` and `sources.csv` |
| The underlying research notes and the shared brief | `research_notes/` |
