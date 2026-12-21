# Part VIII. Implementation roadmap: fix the loop before adding features

**Bottom line.** The research does not argue for more features first. It argues for a tighter **select → refine → hear → commit → undo** loop over one shared note store. Most of the cheapest wins are fixes to how the current workspace treats selection, colour and listening state. Thirteen small changes (R01–R13) can be made now without touching the document model. Seven architectural decisions (R14–R20) should be settled **before W2 adds note editing**, because W2 will harden the gesture vocabulary and add more commands that read the selection and the undo stack. Three current plans should change:
- W2's "explicit edit modes" should become quasimodes and direct manipulation, not latched tools.
- E2 should be brought in line with Dave's own V3 findings: five or more notes, no percentages, keyboard review, remembered rejections.
- The suspicious-notes review queue (V4 R1) should wait behind steerable, region-scoped re-solve and a passive in-context marker layer.

Plans to keep: the W1–W6 manual-first priority, the "Select → Refine → Audition → Correct → Extract" target loop, the rule that ownership never changes timing, and the established decision that auditioning is a transient filter and never document state.

The strongest empirical anchors all transfer from neighbouring domains, so each item carries a strength label:
- trackers ([Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf));
- text-editing mode errors ([Sellen, Kurtenbach & Buxton 1992](https://billbuxton.com/ModeErrors.html));
- hotkey learning ([Grossman et al. 2007](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf); [Malacria et al. 2013](https://core.ac.uk/download/162998396.pdf));
- dynamic queries ([Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf));
- human–AI decision aids ([Bansal et al. 2021](https://aiweb.cs.washington.edu/ai/pubs/bansal-chi21.pdf); [Buçinca et al. 2021](https://www.eecs.harvard.edu/~kgajos/papers/2021/bucinca2021trust.shtml)).

No user study of a voice-separation or MIDI-reconstruction editor was found. No third-party app was run. No timing or user data exists in Dave's repo. The usability protocol in `11-usability-testing-protocol.md` is designed to test this roadmap's riskiest assumptions before the expensive items are built.

---

## How to read this roadmap

**Evidence labels.** These are the same as in the rest of the package.

| Group | Label | Meaning |
|---|---|---|
| Literature | [E] | empirical |
| Literature | [F] | framework |
| Literature | [S] | speculative or design recommendation, including ours |
| Software | [DOC] | official documentation |
| Software | [SRC] | source code |
| Software | [PR] | practitioner report |
| Software | [INF] | inferred |
| Dave's repo | [code] | read in Dave's source at path:line |
| Dave's repo | [doc] | read in his repo docs |
| Dave's repo | [research] | his prior research archives (V3, V4, symbolic engine, transcription refinement, commercial) |

"(K)" means the source details come from prior knowledge and were not re-checked in the research session. Treat those numbers as unconfirmed.

**Strength of the recommendation.**

| Label | Meaning |
|---|---|
| **Strong evidence** | Controlled experiments or verified code point the same way. Transfer from another domain is still noted. |
| **Moderate** | Consistent framework, practitioner or benchmark evidence, or one experiment that transfers less directly. |
| **Needs user testing** | Plausible, but the evidence is weak or conflicting. Test with the protocol in file 11 before building the full version. |
| **Our judgement** | A design call with little direct evidence, made for consistency or engineering cost. |

**Effort.** Effort is scope, not calendar time.

| Size | Scope |
|---|---|
| S | One to three files; no change to the document model, the session format or undo. |
| M | A new module or a change across several components, within the current document model. |
| L | Touches the document model, the session format, undo, or the separator API, so it needs migration and broad tests. |

**Short paths used below.**

| Short name | Path |
|---|---|
| `EW` | `src/features/extraction/ExtractionWorkspace.tsx` |
| `ER` | `src/features/extraction/ExtractionRoll.tsx` |
| `KC` | `src/app/keyboard/keyboardCommands.ts` |
| `XV` | `src/features/extraction/extractionView.ts` |

All paths are in `/home/user/src/mvs-audition`, branch `feat/selection-audition` at `48f1736`.

---

## What the research says to change, keep or pause in the current plans

| Plan item (Dave's naming) | Verdict | Why |
|---|---|---|
| Manual-first priority (W1–W6 before E-series) | **Keep** | Steerable manual control is what the evidence favours. Pre-populated suggestions reduced expert initiative ([Levy et al. 2021](https://arxiv.org/abs/2103.04725), N=18 clinicians [E]). The commercial research also found no complaint that E2–E5 answer [research]. |
| W1 workspace and navigation | **Keep** (done) | Single shared timeline, persistent transport and on-demand dock fit Nash's "primary notation always in view" heuristic [F]. |
| W1.2 selection audition (I/O) | **Keep, then consolidate** | "Play everything except the selection" is undocumented in every product surveyed [DOC, by absence], so it is a real opening. But it overlaps the older "Listen to: Selected notes" ([code] XV:65-138). Merge the two in R17. |
| W2 integrated note correction | **Change** | Keep the scope: create, delete, move, pitch, onset, duration and velocity, with stable ids and one undo entry spanning content and ownership. Replace "explicit edit modes" ([doc] reconstruction-workspace.md:58) with direct manipulation plus hold-to-use quasimodes (R21, N02). Do the foundation items R14–R19 first. |
| New "W1.5 interaction foundation" milestone | **Add** | It pulls the selection object, keymap, focus and listening-model work forward from W3/W5 so that W2 builds on it. Gesture habits are hard to change once formed (inferred in the audit; see the "expensive to reverse" table). |
| W3 listening, loops, passage inspection | **Keep, re-scope** | Build it on one listening model (R17), with loops (R22) and hold-to-hear (R23). Nash's tracker data (median playback episode 1.84 s; sequencer loops at 2, 4 and 8 s [E]) support short, repeatable passages. |
| W4 synchronized reference audio | **Keep, lower, and change the pane** | The transcription research recommends a spectrogram under the roll, not only a waveform [research]. Gate it on the Melodyne reality check that the acoustic V2 work asks for. |
| W5 advanced manual productivity | **Split** | "Navigable selections" and "keyboard efficiency" move into W1.5 (R16, R18). The rest stays in W5. |
| W6 musician validation | **Keep, start instrumenting now** | Add the local log (R13) before any redesign, so there is a baseline. Run the file 11 pilot before the W2 design is frozen. |
| E1 manual extraction | **Keep** | It is the product core. Its ids-only ownership layer ([code] partExtraction.ts) already points toward the claims model in R14. |
| E2 seeded discovery | **Change now** | The current UI contradicts V3: it allows 3–4-note seeds, shows percentages, has no keyboard review or batch, and forgets rejections ([code] ReconstructionEditorControls.tsx:109-116; PatternPanel.tsx:109, 140-142; EW:1541-1547). Fix it with R09 and R10. |
| E3 reviewed batch extraction | **Keep paused; redefine** | When it resumes, build it as a batch proposal on the generic proposal layer (R20), with "accept all confident" as one undo step. |
| E4 destination profiles | **Keep proposed, move later** | Steering evidence favours locks and local re-solve first ([Louie et al. 2020](https://youralien.github.io/files/cococo_chi2020_copy.pdf) [E]; V3's scoped re-solve [research]). Profiles can then feed the re-solve. |
| E5 anchor constraints / scoped re-solve | **Promote within E-series** | This becomes the first assisted feature when E-series resumes (R30), straight after E3. |
| V4 R1 suspicious-notes queue | **Pause** | Over-reliance and alert-fatigue evidence argue against a detached queue as the first assisted feature ([F], [E] transfer). Build the passive in-context marker layer first (R33). A queue may come later (R37). |
| Commercial research's non-destructive density view | **Keep, schedule early** | It is cheap. It generalises split-by-length, and matches the "delete low-velocity harmonics" practice reported [research]. See R27. |
| Rapid extraction (R) | **Keep for now, test a quasimode** | It is a true latched mode ([code] EW:753-787), mitigated by a coloured frame and auto-exit. Test a hold-to-extract variant (R39) before W2 adds more modes. |
| Two rolls (PianoRoll 2,275 lines; ExtractionRoll 328) and two keymaps | **Change (direction now, work in W2)** | One roll, with voice lanes as a view (R25) and one keymap table (R18). |
| Fresh import lands in the separation editor | **Decide after testing** | It is a setting and cheap to reverse. Make reconstruction the default only once W2 is in and file 11 sessions show musicians prefer it. |
| "Selection auditioning is a transient listening filter, never document state" ([doc] DECISIONS.md) | **Keep** | This is consistent with the strict split between listening state and musical decisions recommended from DAW practice [DOC]/[INF]. |

---

## (A) Immediate low-cost workflow improvements

These change no data model. Most are S. Together they address the most visible breaks in the loop.

### R01 · Keep the owner colour visible while notes are selected
- **Build:**
  - In `drawExtraction.ts` (selected notes are currently drawn last with a white fill and an orange `#f97316` halo; [code] drawExtraction.ts:14, 96-146), keep each note's owner fill: track colour, or slate `#93a7c4` for unassigned.
  - Mark selection with a thick outline plus a brightness lift or inner stripe.
  - In All-tracks view, show a small per-track count in the selection bar ("12 selected: 8 Bass, 4 unassigned"), so X and U are never blind.
  - Check the palette under protan and deutan simulation, and keep selection on a luminance or outline channel, not hue.
- **Why:**
  - Visibility was the strongest single flow correlate in Nash's survey (r = .53 with flow overall; n = 245) ([Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf) [E]).
  - The variable a musician is about to change is ownership, and the current drawing hides it ([code]). Hue carries category and luminance carries detail; conjunctions do not pop out (Healey & Enns 2012 [F] (K)).
  - About 8% of men of European ancestry have red-green deficiency (Birch 2012 [E] (K)).
  - Fender Studio Pro also paints selected notes white [DOC]. That is common, but it is a poor default in a tool whose job is ownership.
  - **Moderate.**
- **Effort:** S. **Depends on:** nothing. **Risk:** a halo may be illegible on very short notes at low zoom; test at the 960×540 layout W1 already checks.
- **Worked if:** in file 11 sessions, commits of selected notes that were owned by an unexpected track (X or U followed by undo within 5 s) fall. Participants can answer "which tracks are these selected notes on?" without hovering.

### R02 · Fix the `silentAuditionReason` call at EW:429
- **Build:**
  - Pass the count of audible notes **ahead of the playhead** as the third argument. It is currently `silentAuditionReason(audition, auditionCounts.audible, auditionCounts.audible)` ([code] EW:429).
  - Compute that count the way `usePlaybackEngine.ts:150-154` does: `applyAudition(filterNotesForPlaybackScope(...).notes, ...)`.
  - Add a unit test for "Selected only, every selected note behind the playhead".
- **Why:**
  - The bug is verified [code]. The visible effect is smaller than the audit implies. The engine repeats the check with the correct ahead-count at Play (usePlaybackEngine.ts:150-158) and reports through `blockedReason`. So the workspace pre-check is redundant and misleading rather than the only guard (inferred from the code path; not run).
  - Fix it anyway: two checks that disagree are a trap for W3 loops.
  - **Strong evidence** (code).
- **Effort:** S. **Depends on:** nothing. **Risk:** none known.
- **Worked if:** the new test passes, and the status message in that case reads "No selected notes to play from here".

### R03 · Draw silenced notes differently from audible ones
- **Build:**
  - Notes that the current listening state will not sound (excluded by I/O, muted lane, not soloed, outside the "Listen to" scope) get a distinct treatment: hollow, or desaturated at reduced alpha with the outline kept.
  - Use a treatment distinct from the 27% context ghosts, the teal pattern preview and the 30% split-preview dimming.
  - The design spec deferred this explicitly: "No visual treatment of excluded notes on the roll this milestone" ([doc] selection-audition-design.md:53-55).
  - Do not hide silenced notes, and keep them selectable.
- **Why:**
  - Hidden listening state is a named cause of confusion in the audit ([code] XV:80-88; EW:850-856).
  - RipX's solo hides blobs, and a reviewer found that made moving misattributed notes harder ([Sound On Sound](https://www.soundonsound.com/reviews/hitnmix-ripx-deepaudio) [PR]).
  - Visual feedback reduces mode errors, though less than kinaesthetic feedback (ω² 4.8% against 15.6%) ([Sellen et al.](https://billbuxton.com/ModeErrors.html) [E]).
  - **Moderate.**
- **Effort:** S–M (four overlapping dim or ghost states need one coherent visual grammar). **Depends on:** easier after R17, but can ship first. **Risk:** visual overload. Keep to at most three note states on screen at once and test with the dense fixture.
- **Worked if:** "why can't I hear this?" moments drop. These are think-aloud codes plus `audition_blocked` and repeated play-stop-play events within 3 s in the log.

### R04 · Restore the selection when an extraction is undone or redone
- **Build:**
  - When a verb that clears the selection is committed (X, U, Move-to-lane, Shift+N; [code] EW:610, 745, 762), record the selection before and after with the history entry.
  - On undo, restore the "before" selection. On redo, restore the "after" one.
  - The interim version keeps a side map in `EW` keyed by history depth. The durable version is part of R15.
- **Why:**
  - A mis-extract currently costs an Undo plus a full reselect ([code] EW:610).
  - Resumption depends on cues left in the environment (Altmann & Trafton 2002 [F], unverified this session).
  - Provisionality and viscosity are core dimensions in the Cognitive Dimensions literature ([Nash 2015](https://uwe-repository.worktribe.com/OutputFile/834139) [F]).
  - **Moderate.**
- **Effort:** S (side map) or M (with R15). **Depends on:** nothing for the interim; R15 for the durable form. **Risk:** a restored selection can include notes the current view hides. Apply R06's message.
- **Worked if:** in the logs, `selection_change` gestures between an `undo` and the next mutating verb fall to near zero for undo-then-retry sequences.

### R05 · Offer "reselect last", and stop clearing the selection where it is safe
- **Build:**
  - Add a command "Reselect previous selection". Choose its key in R18's table, and give it a palette entry.
  - It restores the last non-empty selection, minus notes that are no longer selectable, and says how many were dropped.
  - Separately, after X in **All tracks** view, consider keeping the selection, because its notes stay visible and selectable. Measure whether that causes accidental double extraction.
- **Why:**
  - Helix's jumplist has an explicit save-selection command and back and forward through it ([Helix keymap](https://docs.helix-editor.com/keymap.html) [DOC]).
  - Kakoune saves selections to a register ([Kakoune keys](https://raw.githubusercontent.com/mawww/kakoune/master/doc/pages/keys.asciidoc) [DOC]).
  - Selection is currently cleared by every verb ([code]).
  - **Moderate.**
- **Effort:** S. **Depends on:** R18 for the key. **Risk:** low.
- **Worked if:** reselect is used at all in Dave's diary sessions, and time from a verb to the next equivalent selection falls.

### R06 · Say when the selection is pruned
- **Build:**
  - When a view change, extraction, undo or destination change in Active-track view removes notes from the selection ([code] EW:226-240, 826), set the status: "3 selected notes are hidden by this view and were deselected (Reselect: key)".
  - Never prune silently.
- **Why:**
  - Silent pruning is hidden state ([code]; [doc] "Hidden selections are pruned", reconstruction-workspace.md:14).
  - Audacity's silent partial honouring of a selection is the cautionary case ([Audacity manual](https://manual.audacityteam.org/man/spectral_selection.html) [DOC]).
  - Sibelius filters "can hide material by mistake" ([Scoring Notes](https://www.scoringnotes.com/reviews/sibelius-2025-2/) [PR]).
  - **Our judgement**, consistent with the evidence.
- **Effort:** S. **Depends on:** R05 makes the message actionable. **Risk:** status noise. Show the message only when the count is above zero.
- **Worked if:** in think-aloud, nobody says "where did my selection go?".

### R07 · Generate one key table for docs, cheatsheet and palette
- **Build:**
  - Add a small script or test that renders the `KC` registry to Markdown and fails if `docs/part-extraction.md`'s key table differs.
  - The table currently omits I, O, `,` and `.` ([doc] part-extraction.md:98-114 against [code] KC:304-388).
  - Fix the stale line saying the roll "does not scroll by itself when a drag reaches its edge" ([doc] part-extraction.md:240; superseded by [code] ER:185-199).
  - The cheatsheet and palette already come from the registry ([code] commandCatalog.ts:53-146). This extends that to the docs.
- **Why:** documentation and code disagree [doc]/[code]. **Strong evidence** (verified mismatch).
- **Effort:** S. **Depends on:** nothing. **Risk:** none.
- **Worked if:** a CI check fails whenever the table drifts.

### R08 · Bin the length histogram in musical units
- **Build:**
  - Replace one bar per exact tick length ([code] lengthSplit.ts:8-43; LengthSplitStrip.tsx:17-75) with bins in note values: 1/32 up to whole notes, with dotted and triplet bins, or log-spaced bins with a tolerance.
  - Put the slider steps on bin edges, not on distinct exact lengths.
  - Keep exact-tick mode automatically when the selection has few distinct durations, which is typical of quantised chiptune.
  - Label bins in note names as well as beats.
- **Why:**
  - Durations are compared as exact ticks with no tolerance ([code]).
  - V4 found durations to be the worst-transcribed attribute [research].
  - Performed or Basic Pitch durations should produce many near-identical bars and an unusable slider. This is inferred and untested.
  - **Needs user testing.**
- **Effort:** S–M. **Depends on:** nothing. **Risk:** bins may split a musically single category, so allow the divider to fall inside a bin as a fine-adjust fallback.
- **Worked if:** on a Basic Pitch transcription (file 11, material M3) the histogram shows about 16 or fewer bars. Keep-long or keep-short accuracy against ground truth matches the chiptune case.

### R09 · Keyboard review of pattern matches
- **Build:**
  - When the pattern dock has focus (R19), add next and previous match, audition match, audition match in context, accept, reject and skip.
  - Reuse the wrap-around stepping in `src/domain/midi/reviewQueue.ts`, which the separation editor's Tab review already uses [code].
  - Register the commands in `KC`, which currently has none for patterns ([code] KC:304-388).
  - Follow the VS Code model: add next match, skip this match, select all matches ([VS Code docs](https://code.visualstudio.com/docs/editing/codebasics) [DOC]). Rejected items are skipped, not selected.
- **Why:**
  - V3's flow F1 specifies keyboard stepping [research].
  - Hotkey use stays low unless the expert path is made the cheap path: 28.9% hotkey use in controls against 66.6–72.8% with interventions ([Grossman et al. 2007](https://www.dgp.toronto.edu/~ravin/papers/chi2007_learninghotkeys.pdf), N=42 [E]).
  - **Moderate.**
- **Effort:** S–M. **Depends on:** R19 for clean key routing. **Risk:** arrows are already note stepping, so use dock-scoped keys or a modifier, never ambiguous globals.
- **Worked if:** median review time per match falls, and the key share of review actions is at least half by a participant's second task.

### R10 · Bring E2 in line with V3: five or more notes, no percentages, remembered rejections
- **Build:**
  - Raise the Find-similar enable threshold from 3 to 5 notes. Below that, say "Extend the selection to at least five notes; shorter motifs mostly match by chance" ([code] ReconstructionEditorControls.tsx:109-116).
  - Remove percentage scores from the ranked list and detail panel ([code] PatternPanel.tsx:109, 140-142). Keep rank order, the transformation ("transposed +5") and the correspondence table.
  - Store rejections by the matched note-id set, not the list index, so they survive re-search and variation changes ([code] EW:1541-1547; [doc] pattern-discovery.md:28-30).
  - When chance calibration is integrated ([doc] DECISIONS.md: "remains unintegrated"), split results into **Confident** and **Also possible**.
- **Why:**
  - Dave's own V3 benchmark: three notes return mostly chance matches. From five, calibrated precision is above 97%. Chance calibration raised real-motif precision from 46% to 94% at 63% recall. V3 recommends "no percentages" and abstention [research].
  - Confidence displays calibrate trust but do not reliably raise joint accuracy (Zhang et al. 2020 [E], abstract-level).
  - Uncalibrated network confidences run high (Guo et al. 2017 [E] (K)).
  - **Moderate** (repository benchmark, not user data; the human-factors evidence transfers from classification tasks).
- **Effort:** S for the threshold, removing percentages and keying rejections; M for groups with calibration. **Depends on:** calibration work for the groups. **Risk:** some useful three- or four-note motifs, such as a cadential figure, become unsearchable. Keep an explicit "search anyway" in the palette, and log its use.
- **Worked if:** with the V3 decision rule frozen beforehand, participants reject fewer than one suggestion per two accepted, and false accepts against ground truth do not rise.

### R11 · Label every undo entry
- **Build:**
  - Store a label with each `pushHistory` entry ([code] editorHistory.ts:16-70; App.tsx:2309-2326), for example:
    - "Extract 14 notes to Bass"
    - "Rename track 3"
    - "Voice edit (separation editor)"
  - Show the label on the Undo and Redo buttons, in the palette, and in the status after undo ("Undid: Extract 14 notes to Bass").
  - When the entry was made in the other workspace, say so.
- **Why:**
  - The Undo button cannot say what it will undo ([code] App.tsx:3591-3606).
  - Ctrl+Z here can undo an invisible separation-editor edit ([doc] part-extraction.md:164).
  - Blender binds an undo-history list (Ctrl+Alt+Z, `ed.undo_history`) ([blender_default.py](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py) [SRC], bindings only).
  - **Moderate.**
- **Effort:** S–M (a parallel label array beside `past` and `future`). **Depends on:** nothing. It is the first slice of R15. **Risk:** label quality. Generate labels from the command kind and counts, not free text.
- **Worked if:** an undo immediately followed by redo (overshoot) becomes rarer in the logs.

### R12 · Stop mute and solo silently resetting "Listen to" (interim)
- **Build:**
  - Until R17 lands, keep the reset ([code] EW:850-851, 856) if it is needed for correctness, but say so in the status ("Listening switched to Tracks + unassigned because you changed mute/solo").
  - Persist solo as well as mute, or neither. Today mute is saved and solo is not ([code] EW:205-309; extractionSettings.ts:37-57).
- **Why:** an implicit cross-coupling the user cannot see ([code]). **Our judgement.**
- **Effort:** S. **Depends on:** nothing. **Risk:** none.
- **Worked if:** no "it stopped playing what I chose" moments in think-aloud.

### R13 · Turn on a local, opt-in interaction log now
- **Build:**
  - Implement the event schema in file 11 (§9): JSON Lines in the app data folder, off by default, no note content or audio, one switch to turn it on and one to export a session.
  - Log through the keyboard registry and the command path, so every command, whether key, mouse or palette, emits one event.
- **Why:**
  - Nash's edit–audition cadence came from logged sessions (1,195 sessions, 175 users [E]).
  - Tony's authors measured annotation time per recording [E], though their figures could not be read.
  - There is currently no timing or interaction data in the repo ([doc] DECISIONS.md: simulated gestures do not establish benefit).
  - Without a baseline, no item below can be shown to have worked.
  - **Our judgement**, but it is a precondition for every metric here.
- **Effort:** S–M. **Depends on:** nothing. **Risk:** logging overhead in the 20,000-note case. Buffer the writes and never log inside the render loop.
- **Worked if:** Dave has at least three baseline diary sessions logged before any of R14–R21 starts.

---

## (B) Foundational interaction architecture (proposed milestone "W1.5")

These decide the shape of everything after them. Each is cheaper now than after W2.

### R14 · One note store with ownership as claims on stable note ids
- **Build:**
  - Generalise the existing `NoteOwnership` map ([code] noteOwnership.ts; partExtraction.ts: "The layer stores track metadata and note ids only") into a **claims table** keyed by note id. Each claim holds:
    - `owner`: a track id, or a list of track ids (see the "expensive to reverse" table);
    - `status`: `confirmed | proposed | locked | reviewed`;
    - `source`: `manual | pattern | separator | profile`;
    - a revision.
  - Make the separator's voices (`voiceOverrides`; [doc] part-extraction.md:155-158) **proposed claims of source `separator`** in the same table, shown as a proposal layer in the reconstruction roll. They stop being a parallel part system.
  - Tracks become named owners. MIDI tracks are generated at export, as now ([doc] part-extraction.md:136-147).
  - Keep the invariant "extraction changes who owns a note, never when it plays".
- **Honest framing.** The reconstruction layer is already ids-only, which is the right foundation. The problem is the *second* layer (voices) with its own mute, solo, export and keymap, plus the two rolls. The change is to unify the concepts and add claim status, not to rebuild ownership.
- **Why:**
  - Hidden dependencies and juxtaposability argue against spreading related voices across separate structures ([Nash 2015](https://uwe-repository.worktribe.com/OutputFile/834139) [F]).
  - Nash describes "flow fission" across sub-devices [F].
  - Sibelius 2025.2's linked, filter-defined parts propagate source edits, where Explode copies ([Scoring Notes](https://www.scoringnotes.com/reviews/sibelius-2025-2/) [PR]).
  - Composers build personal representations of parts (Garcia et al. 2014 [E], small qualitative).
  - Model updates should not silently change decisions users already confirmed (Bansal et al. 2019 [F/E] (K)).
  - The symbolic-engine study found shared claims on note ids beat separate tools on consistency and cost [research].
  - **Moderate / Our judgement.**
- **Effort:** L (session format 4, migration from format 3, separation-editor adaptation). **Depends on:** nothing; R15, R20, R25 and R30 depend on it. **Risk:**
  - The separation editor's A/B compare and repair workflows use voices heavily (NEXT_FEATURES_MASTER_PLAN.md M1–M18 [doc]).
  - Migrate behind an adapter that presents claims as voices to the old editor until R25 replaces its views.
- **Worked if:**
  - One roll can render confirmed, proposed and unassigned notes together.
  - Export and reimport tests pass unchanged, including unisons ([doc] W2 acceptance).
  - The UI has one concept called a "part".

### R15 · Labelled command log with scope-aware undo
- **Build:**
  - Extend history entries to `{label, workspace, selectionBefore, selectionAfter, snapshot}`.
  - **Keep the memento snapshot model.** It is robust and makes checkpoints (R24) nearly free, since unchanged parts are shared by reference ([code] editorHistory.ts).
  - Keep one stack, consistent with one store, but:
    - tag entries by workspace;
    - make undo announce cross-workspace targets;
    - coalesce consecutive cosmetic track edits (rename, recolour, reorder) into one entry.
  - Restore the selection on undo and redo (R04, durable form).
  - Consider a 500-step limit warning in the history list. Rapid extraction is why the depth was raised from 50 ([code] editorHistory.ts:19).
- **Why:**
  - History models that capture relations between actions generalise beyond linear undo (Nancel & Cockburn 2014 [F]; abstract not read).
  - "Rich history-keeping" is a creativity-support principle (Shneiderman 2007 [F] (K)).
  - Preview plus linear undo addresses reversibility but not the ability to keep and compare alternatives (Terry et al. 2004 [E], N=3; [Kery et al. 2017](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf) [E], survey N=60).
  - **Moderate / Our judgement.**
- **Effort:** M. **Depends on:** R11. **Risk:** regional or selective undo is tempting ([S] in the literature note) but costly. Defer it until logs show users undoing distant work.
- **Worked if:** undo overshoot falls; participants can say what the next undo will do before pressing it.

### R16 · Selection as a first-class object
- **Build:**
  - Lift the selection out of `EW`'s local `useState(NO_IDS)` ([code] EW:205-206) into a workspace store that survives a visit to the separation editor.
  - Give it:
    - **Selection history** (back and forward) separate from undo.
    - **Named saved selections**, persisted in the session.
    - **Live versus frozen**:
      - a live selection is a query ("unassigned notes ≥ 1/8 in bars 9–16") that re-evaluates as notes change;
      - a frozen one is an id set;
      - the two are clearly marked, after ParaView's Freeze Selection ([ParaView Selecting Data §7.7](https://docs.paraview.org/en/latest/UsersGuide/selectingData.html) [DOC]).
    - A one-line **recipe** in the selection bar, for example "top notes ∩ duration < 1/16 ∩ bars 12–20".
    - **Set operations by modifier** on every selector:
      - Shift adds;
      - Alt subtracts;
      - Shift+Alt intersects;
      - Ctrl/Cmd toggles.
      Today Shift, Ctrl and Cmd all toggle on click, and Alt removes ([code] ER:237-259). The new set follows [Photoshop](https://helpx.adobe.com/si/photoshop/how-to/add-to-subtract-from-selections.html) [DOC] and [SpectraLayers](https://download.steinberg.net/downloads_software/SpectraLayers_13/help/Pro/_harmonics_selection.html) [DOC].
  - Add visible combine-mode buttons as a teaching aid, as Photoshop's Options bar does [DOC].
  - Keep the selection out of document state and out of undo, consistent with DECISIONS.md. History entries only *reference* it (R15).
- **Why:**
  - Reification of selections is the instrumental-interaction principle most relevant here (Beaudouin-Lafon 2000 [F]; Beaudouin-Lafon & Mackay 2000 [F], unverified).
  - Kakoune and Helix make selection the composable unit [DOC].
  - Live, tightly coupled filters beat form or natural-language querying in two N=18 studies: for example 58.8 s against 189.9 s on one task, and QUIS 110 against 68 and 84 ([Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf) [E]).
  - Named or saved selections in piano rolls are a design proposal; no piano-roll documentation of them was found [INF].
  - **Moderate.**
- **Effort:** M–L. **Depends on:** R18 for the modifier table. **Risk:**
  - Live selections that change under the user. Default to frozen, and show a live badge and count change.
  - The double-click modifiers (Alt = same onset, Shift = same release; [code] ER:296-322) need a separate decision, so that Shift does not mean "add" on click and "same release" on double-click without the user seeing why.
- **Worked if:**
  - In logs, the number of selection gestures per committed verb falls.
  - Saved and recalled selections appear in Dave's diary in real use, not only in tests.

### R17 · One listening model with explicit, visible layers
- **Build.** Replace `ListeningMode` and `AuditionMode` ([code] XV:65-138; auditionMode.ts:15-83) with one model of four layers, each drawn on the roll (R03) and summarised in one chip:
  1. **Document mix:** mute and solo, persisted.
  2. **Scope:** which material plays (mix, original, unassigned, one track).
  3. **Temporary filter:** Normal, Only selection, Except selection. Keep I and O.
  4. **Momentary audition:** hold-to-hear (R23) and blips.

  Further rules:
  - Remove "Listen to: Selected notes" and its playhead jump. Offer "play from selection start" as a separate command.
  - Mute and solo never change the scope.
  - One key resets every temporary layer.
- **Why:**
  - Two overlapping controls with different rules on mute, solo and the playhead ([code]; [doc] selection-audition-design.md:44-45 called consolidation "a follow-up").
  - DAW practice separates momentary listening, such as Studio Pro's Listen tool ([Fender Studio Pro manual](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm) [DOC]) and FL's Play-selected tool ([FL manual](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm) [DOC]), from persistent mute.
  - Progressive evaluation (audibility) correlated r = .57 with intrinsic reward (Nash & Blackwell [E]).
  - **Moderate.**
- **Effort:** M. **Depends on:** R03. W3's loops (R22) should be built on this, not on both old controls. **Risk:** regressions in W1.2's mid-run reconciliation (≈15 ms fades, fresh attacks; [code] auditionMode.ts). Keep the engine's `setAudible` path; replace only the state model above it.
- **Worked if:** listening-state errors fall in file 11 tasks, and the edit–audition interval shortens against baseline.

### R18 · One keymap and modifier table for both workspaces, taught by rehearsal
- **Build:**
  - A single data table, the source for `KC`, the cheatsheet, the docs (R07) and an overlay, that lists every binding in both workspaces.
  - Resolve the conflicts where habit could change notes ([code] KC:499-613, 175-279):
    - `1`–`9`: assign in one workspace, choose destination in the other;
    - arrows: nudge or transpose in one, select in the other;
    - `[` `]`: brush size in one, destination in the other.
  - The recommended direction, **Needs user testing**:
    - digits mean "send selection to track n" in both workspaces, the verb that Studio Pro's Transfer Notes names [DOC];
    - Shift+digit, or holding the digit while clicking, chooses the destination;
    - arrows always select or step;
    - Alt+arrows nudge, in both.
  - Add an ExposeHK-style overlay: hold a modifier and every visible button shows its key.
- **Why:**
  - ExposeHK raised hotkey use to 94% against 35% with tooltips (N=36 [E]). Users do not migrate to shortcuts unaided (Grossman: 7 of 14 controls never used them [E]).
  - Beaudouin-Lafon calls WIMP shortcuts "hidden and inconsistent" [F].
  - A destination that silently changes what X does is a mode (Sellen [E] by transfer).
  - **Strong evidence** for teaching by rehearsal; **Needs user testing** for the digit semantics.
- **Effort:** M. **Depends on:** nothing; R05, R09, R16 and R21 use it. **Risk:** retraining Dave's own habits, and existing tests that assume current bindings.
- **Worked if:** the share of commands issued by key rises across sessions (learning curve), and cross-workspace slips (an undo straight after a digit or arrow in the other workspace) are zero.

### R19 · An explicit focus model
- **Build:**
  - Name the focus regions: roll, arrangement, pattern dock, editable fields. Give each a visible focus ring.
  - Route ambiguous keys (arrows, Enter, Delete, Escape) by focus.
  - Write down Escape's order: cancel a drag, then leave a quasimode, then close the strip, then clear the selection, then leave rapid mode. Today a capture-phase drag cancel pre-empts the rest ([code] ER:129-147).
  - Make native selects and sliders return focus after use. The audit lists this as untested ([doc] reconstruction-workspace.md:96).
- **Why:** prerequisite for R09 and for any keyboard-first review. **Our judgement.**
- **Effort:** S–M. **Depends on:** R18. **Risk:** low.
- **Worked if:** no "the key did nothing" incidents after using a select or slider in a native-window test.

### R20 · A generic proposal layer
- **Build:**
  - One proposal type for every assisted source: E2 matches, E3 batches, separator re-solves, profiles, density or anomaly suggestions.
  - Each proposal holds:
    - a set of claim changes `{noteId: from → to}`;
    - provenance;
    - preconditions (the revision it was computed against, already done for E2 at [code] EW:266-309);
    - a state: `pending | accepted | rejected | stale`.
  - Draw it as a diff overlay in the same roll.
  - Make it auditionable as "current" against "proposed" (R38).
  - Accept it as one undo step.
  - Persist rejections as negative constraints keyed by note ids.
- **Why:**
  - Suggestions should live in the editable shared representation (Heer 2019 [F] (K)).
  - People use imperfect algorithms far more when they can modify the output (Dietvorst et al. 2018 [E] (K)).
  - Efficient dismissal and correction are separate guidelines (Amershi et al. 2019 G8/G9 [F]).
  - V3 and V4 rules: "Corrections are constraints"; "A rejection is remembered" [research].
  - **Moderate.**
- **Effort:** M–L. **Depends on:** R14, R15. **Risk:** over-generalising before E3's needs are clear. Build it against the two concrete cases first: E2 matches and one scoped re-solve.
- **Worked if:** E3 and R30 can be built without new acceptance or undo code, and rejections survive re-search.

---

## (C) Medium-term editing capabilities

### R21 · Note correction in the reconstruction roll, modeless (revised W2)
- **Build:**
  - Keep W2's scope and acceptance criteria ([doc] DEVELOPMENT-ROADMAP.md W2).
  - Gesture vocabulary:
    - **Body drag** moves the note.
    - **Edge drag** resizes. This is the single pointer-position distinction, with cursor feedback, because it is a universal DAW convention.
    - **Hold D** (or a key chosen in R18) and drag to draw. Release returns to select.
    - **Hold a modifier** during a drag to lock time or pitch (Blender-style axis constraints, [SRC] bindings). Typed offsets ("+12") are an option.
    - A drag threshold separates selection from move, as the marquee threshold already does ([code] ER:237-259).
  - Never offer latched pencil or erase tools.
  - Delete is a key, not a tool mode. Avoid Live's "clicking a note in Draw Mode deletes it" ([Live 12 manual](https://www.ableton.com/en/live-manual/12/editing-midi/) [DOC]).
  - Add a compact inspector for the selected note, already planned.
- **Why:**
  - Sustained (held) modes cut mode errors and time compared with latched modes, whether the latching was by key or by pedal (Sellen et al. 1992, Exp 1 N=24, Exp 2 N=15 [E]).
  - Temporal activation (modes) is the slower form of instrument activation (Beaudouin-Lafon [F]).
  - Dave's own UX history already records a "Why isn't my click doing what I expect?" problem with the separation editor's modes ([doc] UX_IMPROVEMENTS.md:161-169).
  - Region-dependent tools (Melodyne's blob halves [DOC]; Resolve's trim zones [PR]) are the cautionary limit. Hence one positional distinction only.
  - **Strong evidence** against latched modes (by transfer from text editing). The specific gesture set **Needs user testing**.
- **Effort:** L. **Depends on:** R14, R15, R16, R18, R19. **Risk:**
  - Accidental moves in dense material. Measure them.
  - Reuse `noteRepairGeometry.ts` and `noteRepairGesture.ts` as planned ([doc] reconstruction-workspace.md:57).
- **Worked if:** mode errors (an edit undone within 5 s whose gesture would have selected outside the quasimode) stay rare. Accidental moves (a move of under two grid units followed by undo) are near zero.

### R22 · Loop and region audition (W3)
- **Build:**
  - Loop the selection's time extent, or a dragged passage, with one key.
  - The loop re-reads the live audition state on each pass. The docs say this needs no change to the filter ([doc] reconstruction-workspace.md, W1.2 section).
  - Default the loop to whole bars around the selection.
  - Add an optional ±1 bar context pre-roll, after Praat's "play selection in context" style [DOC]/[S].
- **Why:**
  - Tracker playback episodes have a median of 1.84 s. Sequencer auditions cluster at 2, 4 and 8 s, and users keep a chosen length for long periods (Nash & Blackwell [E]).
  - This workspace has no loop, while the separation editor has one ([doc] README).
  - **Moderate.**
- **Effort:** M. **Depends on:** R17. **Risk:** loop boundaries across tempo changes, already a W3 acceptance item.
- **Worked if:** in logs, loops are used while refining, and the edit–audition interval falls.

### R23 · Hold-to-hear
- **Build:**
  - Hold a key: play only the selection from its start, or from the playhead if inside it. Release: stop.
  - Hold Shift plus the same key: play everything except the selection over the same span.
  - Schedule only the needed span and notes, so onset latency is tens of milliseconds even in large files.
- **Why:**
  - Studio Pro's Listen tool plays while the mouse is held [DOC]. Melodyne confines playback to the selection while Alt is held ([Celemony help](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live) [DOC]).
  - Holding is the mode type with the fewest errors in Sellen et al. [E].
  - Nash's heuristic budget is about 100 ms for control feedback and about 25 ms for real-time audio [S].
  - **Latency risk, measured in Dave's docs:** starting playback took 880–913 ms at 20,000 notes and 109–134 ms at 1,292 notes (headless, no GPU; [doc] part-extraction.md:216-234). A hold-to-hear that goes through the whole-piece scheduler would feel broken on large files.
  - **Moderate.**
- **Effort:** S–M (M if a fast scheduling path is needed). **Depends on:** R17. **Risk:** key auto-repeat. Hold keys must ignore repeat, and the registry already distinguishes repeatable commands ([code] KC:625-687).
- **Worked if:** measured key-down to first audio is under 50 ms on the 20,000-note fixture on Dave's machine, and holds outnumber toggles for short checks in the logs.

### R24 · Checkpoints, variants and A/B
- **Build:**
  - Named checkpoints of the claims state ("before re-splitting the inner voices"), restorable and comparable.
  - A one-key A/B between any two states that keeps the playback position and swaps both display and sound. Lightroom's `\` is the single-key model ([Lightroom Killer Tips](https://lightroomkillertips.com/virtual-copies-and-snapshots-and-history-oh-my/) [PR]). Lightroom users still ask for easier snapshot-against-snapshot comparison [PR], so allow any two states, not only original against current.
  - Later, region-scoped variants: two readings of bars 9–16.
- **Why:**
  - Creators keep alternatives by ad hoc copying when the tool lacks variants: 79% comment out code at least often and 72% duplicate files ([Kery et al. 2017](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf), N=60 [E]).
  - Labelled variants were needed in Parallel Pies (Terry et al. 2004, N=3 [E]).
  - A Melodyne user duplicates the track, repairs, then commits ([PR] forum).
  - No controlled study shows that variants improve outcome quality [E gap].
  - **Needs user testing.**
- **Effort:** M (snapshots make storage cheap; the UI is the work). **Depends on:** R15 (and R14 for the claims-only diff). **Risk:** unused complexity. Ship plain checkpoints first and A/B second.
- **Worked if:** Dave and at least half of the file 11 participants create a checkpoint without prompting on the "compare two readings" task.

### R25 · Voice lanes as views of the same store
- **Build:**
  - A lane-per-track view (each owner's notes in its own band, shared time axis) rendered from the same claims and the same roll component. No second roll implementation.
  - Lanes and the combined roll share selection, listening state and commands.
  - Retire `PianoRoll.tsx` features into this roll over time ([doc] part-extraction.md:170-173 explains why it was not reused).
- **Why:**
  - Separate lanes risk hiding relations between voices: crossings, unisons and doublings (CDN hidden dependencies and juxtaposability [F]).
  - A lane *view* over one store keeps the relations available, which is the Sibelius linked-parts model [PR].
  - Cococo's voice lanes were part of the steering tools that raised controllability from 3.5 to 5.9 (N=21 novices [E]).
  - **Our judgement / Needs user testing.**
- **Effort:** M–L. **Depends on:** R14. **Risk:** porting the separation editor's comparison features.
- **Worked if:** one roll implementation remains, and lane view is used for checking crossings in file 11 task WF6.

### R26 · Select by chord position with an onset tolerance
- **Build:**
  - "Select top, bottom or nth-from-top or -bottom note of each chord in the selection".
  - A chord is defined as notes whose onsets fall within a tolerance window, plus notes sustained across that onset.
  - Highlight which notes counted as each chord, and expose the tolerance.
  - Reuse `chordToleranceTicks(ppq)` and the double-click cluster logic ([code] ER:296-322).
- **Why:**
  - The most repeated practitioner complaint found was the inability to select chord top or bottom notes: at least four independent Cubase posters in 2021, 2023 and 2024 ([Steinberg forum](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888) [PR]).
  - Logic's Select Highest and Lowest Notes are paired with Cut to extract a bass line (Logic 9.1.6 manual only [DOC], old version).
  - Dorico filters by "position in chords" [DOC].
  - Audio-derived onsets are never simultaneous, hence the tolerance [INF].
  - **Moderate.**
- **Effort:** M. **Depends on:** R16 (modifiers and recipe display). **Risk:** tolerance defaults on rubato material. Show the chord grouping before committing.
- **Worked if:** WF4 (bass) and WF3 (melody) task times fall against marquee-only selection, with no loss of accuracy.

### R27 · A property filter strip: dynamic-query selection and a density view
- **Build:**
  - Generalise the split-by-length strip into a filter strip with range sliders for duration (binned, R08), velocity, a pitch "fence" dragged on the keyboard ruler, and metric position.
  - Live highlighting updates as the sliders move, with keep or remove (Kakoune `<a-k>`/`<a-K>` semantics [DOC]) and set modifiers (R16).
  - Offer the same filters as a **non-destructive density view** that hides or dims notes below a velocity or length floor without deleting them, as the commercial research recommended [research].
- **Why:**
  - Dynamic queries [E] (above).
  - Practitioners clean audio-to-MIDI by trimming a pitch range from the top or bottom, then picking good notes by ear ([KVR thread](https://www.kvraudio.com/forum/viewtopic.php?p=8889017) [PR]).
  - The chiptune and VGM practice of "delete low-velocity harmonics" [research].
  - Velocity on audio-derived MIDI is distrusted by practitioners [PR], so label velocity filters as low-trust [INF].
  - **Moderate.**
- **Effort:** M. **Depends on:** R08, R16. **Risk:** a hidden-notes view can hide material by mistake (Sibelius [PR]). Always show the hidden count.
- **Worked if:** WF2 (artefact cleanup) completes faster than with marquee and length split alone, with no wrongly deleted notes.

### R28 · Drag a selection onto a lane or swatch to transfer it
- **Build:** drag the selection onto a track lane, its swatch or the Unassigned lane to move ownership. This adds a drag target to the existing per-lane "Move selection here" buttons ([code] ArrangementPane.tsx:306-309, 359-362).
- **Why:**
  - Studio Pro's Transfer Notes moves selected notes into another visible part [DOC].
  - Dragging is high on Beaudouin-Lafon's degree of compatibility, while dropdowns are low [F].
  - **Our judgement.**
- **Effort:** S–M. **Depends on:** R25 helps. **Risk:** an accidental drop. Show the target highlight and allow one-step undo.
- **Worked if:** it is used at all for interleaved parts (WF6).

### R29 · Overview strip marks
- **Build:** extend the existing arrangement overview ([code] ArrangementPane.tsx:74, 108) to mark:
  - the selection's extent;
  - unassigned density;
  - pattern hits;
  - checkpoints;
  - later, reviewed and ambiguous regions (R33).
- **Why:**
  - Overview plus detail is widely preferred, but results on speed are mixed (Cockburn, Karlson & Bederson 2009 [F] (K)).
  - Participants preferred an overview without being faster (Hornbæk et al. 2002 [E] (K)).
  - **Needs user testing.**
- **Effort:** S–M. **Depends on:** nothing. **Risk:** clutter.
- **Worked if:** in think-aloud, participants use it to find remaining unassigned regions in WF10.

---

## (D) Advanced musical intelligence

### R30 · Locks and local re-solve: E5 first when E-series resumes
- **Build:**
  - Pin notes or regions (claim status `locked`, or confirmed by default).
  - "Re-solve this selection or region with N voices, keeping confirmed notes".
  - Show the result as a proposal diff (R20), audition the alternative (R38), and accept or reject as one step.
  - The separator in `crates/voice-engine` must accept hard constraints and a scope.
- **Why:**
  - In V3's simulations, whole-piece re-solves disturbed a median of 162 already-correct notes per piece. Scoping cut that to 50 and cut gestures from 26 to 18. Segment-by-segment correction reached 100% in a median of 8 simulated gestures on chorales [research]. These are simulated, not human, results.
  - Steering beat a non-steerable baseline on controllability (5.9 against 3.5), ownership and trust with no effort difference ([Louie et al. 2020](https://youralien.github.io/files/cococo_chi2020_copy.pdf), N=21 novices [E]).
  - ISSE's paint, listen, undo loop [E] (K for results).
  - **Moderate.**
- **Effort:** L. **Depends on:** R14, R20, and the separator API. **Risk:** a local edit can change the solution globally, as ISSE warns [E]. Always show what moved outside the selection.
- **Worked if:** in a WF6 study, scoped re-solve plus correction beats manual correction on time, with accuracy within 1 point. This is V3's own E5 rule; freeze it before the session.

### R31 · Confirmed key regions as a cheap musician assertion
- **Build:**
  - An inspector action: "This passage is in E minor" over a time range, stored as an assertion claim.
  - Find-similar and the re-solve read it. Hits show which interpretation they relied on.
- **Why:**
  - Dave's symbolic-engine study found a few musician key confirmations did more for precision than any algorithmic technique tried. Asserted keys plus robust negation took "motif over different harmony" from 37% to 85% precision [research].
  - **Moderate** (repository benchmark).
- **Effort:** M. **Depends on:** R14 (an assertion layer). **Risk:** modulations and ambiguous passages. Allow "no key", and let assertions overlap.
- **Worked if:** E2 precision on the "different harmony" cases rises on Dave's development material.

### R32 · Find-similar with refine-by-example, grouped review and accept-all-confident (E3)
- **Build:**
  - Hits are shown in the overview (R29) and as a list.
  - Grouped into Confident and Also possible (R10).
  - "More like this" and "not like this" on a hit refine the query.
  - Trimming notes from the seed re-runs the search live.
  - "Accept all confident" is one undo step.
  - Partial matches can toggle notes in or out (V3 F1).
- **Why:**
  - SMILY's refine-by-region, refine-by-example and concept sliders raised pathologists' trust and perceived utility without accuracy loss (Cai et al. 2019 [E] (K), N≈12 per K). It is the closest published analogue to "find similar".
  - RX and SpectraLayers use one similarity control with Next, Previous and All ([RX docs](https://downloads.izotope.com/docs/rx6/43-find-similar/index.html) [DOC]; [SpectraLayers](https://download.steinberg.net/downloads_software/SpectraLayers_8/help/Pro/_selecting_similar_patterns.html) [DOC]).
  - **Moderate.**
- **Effort:** M. **Depends on:** R09, R10, R20. **Risk:** over-trust in "Confident" is listed as a V3 usability risk [research]. Measure false accepts.
- **Worked if:** V3's provisional rule holds: completion time at least 20% below manual E1 with no accuracy loss.

### R33 · A passive, in-context anomaly layer before any queue
- **Build:**
  - Markers on the roll and overview for likely ghosts, harmonic duplicates and same-pitch fragments, using V4's R1 detectors, grouped by cause.
  - No list or queue at first.
  - Track **review coverage**: regions the user has listened through or inspected are marked, so "no marker" is not read as "verified".
  - A dismissal suppresses similar markers.
- **Why:**
  - Flag lists cause omission errors in unflagged areas and disuse after false alarms (Parasuraman & Manzey 2010 [F] (K); Parasuraman & Riley 1997 [F] (K)).
  - Pre-populated suggestions reduced expert initiative (Levy et al. 2021 [E]).
  - Google surfaces analysis findings inside the existing workflow and tracks "not useful" clicks (Sadowski et al. 2018 [E/F] (K)).
  - Negotiated interruption is generally best (McFarlane 2002 [F/E] (K)).
  - V4 shows the detectors can be precise: the top 5 per piece were 83–100% precise on corrupted material, and R1 was 86.8% precise. But "it must be allowed to be empty" [research].
  - **Needs user testing.**
- **Effort:** M. **Depends on:** R20, R29. **Risk:** marker clutter. Cap markers per section, as V4 does (at most 5).
- **Worked if:** WF2 artefact detection improves without a rise in missed artefacts in *unmarked* regions. That rise is the omission-error test.

---

## (E) Experimental ideas that need validation first

| ID | Idea | Build (sketch) | Evidence | Strength | Effort | Main risk | Test |
|---|---|---|---|---|---|---|---|
| R34 | **Context blend fader** | One continuous control from "focus only" to "focus + context" to "everything". Exclude-selection is the mirror image. | Melodyne's Editing Mix Fader [DOC] | Needs user testing | M | Overlaps R17's discrete I/O, and a continuous mix is harder to recall | Within-subject: I/O keys against fader on WF9 |
| R35 | **Hover audition (skimming)** | Hover sounds the notes under the pointer, with one toggle key, limited to the hovered track or selection. | FCP skimming, Shift-S, clip skimming ([Apple](https://support.apple.com/guide/final-cut-pro/skim-media-vere9ba3609/mac) [DOC]) | Needs user testing | S–M | Distraction (FCP added the toggle for this), dense chords, latency (see R23) | Diary: is it left on? |
| R36 | **Spectrogram under the roll** (W4 variant) | Spectrogram behind the notes. The selected note's partials are marked shared or unshared. Slow-down at pitch. | Transcription research's smallest credible product [research]; Bitwig audio background [DOC]; Tony sonifies notes alongside audio [DOC] | Needs user testing | L | Low value if Melodyne output is already good, which is unknown | Run the Melodyne missing-note check first ([research] acoustic V2) |
| R37 | **Review queue** | Ranked queue that may be empty, at most 5 per section, keyboard-stepped, inside the roll. Only after R33. | V4 R1 [research]; over-reliance evidence above | Needs user testing | M | Omission errors, alert fatigue | Compare against R33 markers on WF2 |
| R38 | **"Hear the alternative"** | For any proposal, toggle current against proposed in place, keeping position. | Cococo's in-context alternatives [E]; explanations help when they cut verification cost (Vasconcelos 2023 [E] (K)) | Needs user testing | M (cheap after R20) | Choice overload with more than two alternatives | Accuracy of accept and reject decisions with and without it |
| R39 | **Hold-to-extract instead of latched Rapid** | While a key is held, click or marquee extracts to the destination; release returns to select. | Sellen [E]; current Rapid is latched ([code] EW:753-787) | Needs user testing | S | Hand strain on long sessions with a held key | Within-subject: latched against held on WF3 and WF4 (file 11, Study B) |

---

## (F) Features that should probably not be implemented

| ID | Do not build | Reasons | Do this instead |
|---|---|---|---|
| N01 | **Per-note confidence percentages** (including E2's current percentages) | Network confidences run high (Guo 2017 [E] (K)). Confidence calibrates trust without reliably raising accuracy (Zhang 2020 [E]). Discrete formats beat bare numbers (Kay 2016; Fernandes 2018 [E] (K)). V3 and V4 both say "no percentages" [research]. | Calibrated, coarse, regional ambiguity markers linked to an action (R33, R38). Confident and Also-possible groups (R10). |
| N02 | **Latched tool modes, including W2's "explicit edit modes" as latched tools** | Latched modes produced more mode errors and slower work than held modes (Sellen 1992 [E]). Visual indicators help less than holding (ω² 4.8% against 15.6%) [E]. Dave's own UX history records the "why isn't my click doing what I expect?" problem [doc]. | Quasimodes and direct manipulation (R21, R39). Where a latched mode stays (Rapid, if testing prefers it), keep the loud coloured frame and auto-exit and add the mode to the listening/mode chip. |
| N03 | **Fixed pitch-split hand separation as the default** | MuseScore users report "unplayable gibberish" from split-point hand separation ([MuseScore forum](https://musescore.org/en/node/90901) [PR]). Logic documents separate-by-pitch for drums [DOC]. | Offer a split point only as a starting proposal with review (R20). |
| N04 | **A macro language like the Logical Editor as the primary selection UI** | Practitioners find it powerful but opaque, with a four-note chord limit and inconsistent results ([Steinberg forum](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998) [PR]). | Direct selectors and a filter strip (R26, R27). A ParaView-style query builder as an advanced layer ([DOC]). Later, named, visible "recipes" rather than opaque macros. |
| N05 | **Auto-reflow or magnetic behaviour** (moving notes or parts as a side effect) | FCP's magnetic timeline split practitioners: "an interface that is trying to anticipate where I want things" ([Creative COW](https://creativecow.net/forums/thread/magnetic-timeline-opinion-poll/) [PR]). Dave's invariant is that ownership never changes timing [doc]. | Show relations without enforcing them. Keep the invariant. |
| N06 | **A separate beginner mode** | It forks the keymap and stops novice practice rehearsing the expert path. That rehearsal is the mechanism behind marking menus (Kurtenbach & Buxton [E], unverified) and ExposeHK [E]. Switching modality causes a performance dip (Scarr et al. 2011 [F], unverified). | One interface: the overlay (R18), a palette with bindings, and progressive disclosure inside the same keymap. |
| N07 | **Solo or mute that hides notes** | RipX: muting hides blobs and makes moving notes harder [PR]. | Silence and dim; never hide (R03, R17). |
| N08 | **"Why the algorithm decided" explanation panels** | Explanations raised acceptance regardless of correctness (Bansal 2021, about 1,626 participants [E]). Transparency hampered detection of large model errors (Poursabzi-Sangdeh 2021 [E] (K)). Forcing helped but was disliked (Buçinca 2021, N=199 [E]). Only *actionable* explanations helped (Kulesza 2015, N=77 [E]). | Show the rejected alternative, auditionable (R38). Show the musical rule involved as an adjustable constraint (R30). |
| N09 | **Silent automatic overlap resolution on import or move** | Overlaps in transcribed MIDI are evidence: re-attacks, or two voices on one pitch. Live and Studio Pro resolve them automatically [DOC]. | Explicit, previewable "join fragments" and "resolve overlaps in this part" commands, scoped to the selection. Mono per part shown as a constraint before it is enforced [INF]. |

---

## Dependency graph

```mermaid
graph LR
  subgraph A["A · immediate (no model change)"]
    R01[R01 owner colour under selection]
    R02[R02 silentAuditionReason fix]
    R03[R03 draw silenced notes]
    R04[R04 restore selection on undo]
    R05[R05 reselect last]
    R06[R06 say when pruned]
    R07[R07 generated key table]
    R08[R08 binned histogram]
    R09[R09 keyboard match review]
    R10[R10 E2 per V3]
    R11[R11 label undo]
    R12[R12 no silent Listen-to reset]
    R13[R13 local interaction log]
  end
  subgraph B["B · W1.5 foundation"]
    R14[R14 claims store]
    R15[R15 labelled command log]
    R16[R16 selection object]
    R17[R17 one listening model]
    R18[R18 one keymap + overlay]
    R19[R19 focus model]
    R20[R20 proposal layer]
  end
  subgraph C["C · W2-W5"]
    R21[R21 modeless note correction W2]
    R22[R22 loop W3]
    R23[R23 hold-to-hear]
    R24[R24 checkpoints + A/B]
    R25[R25 lanes as views]
    R26[R26 chord position]
    R27[R27 filter strip + density view]
    R28[R28 drag to lane]
    R29[R29 overview marks]
  end
  subgraph D["D · E-series resumed"]
    R30[R30 locks + local re-solve E5]
    R31[R31 key regions]
    R32[R32 refine-by-example E3]
    R33[R33 anomaly layer]
  end
  R11 --> R15
  R04 --> R15
  R05 --> R16
  R18 --> R05
  R18 --> R16
  R18 --> R19
  R19 --> R09
  R03 --> R17
  R12 --> R17
  R14 --> R15
  R14 --> R20
  R15 --> R20
  R14 --> R25
  R14 --> R21
  R15 --> R21
  R16 --> R21
  R18 --> R21
  R19 --> R21
  R17 --> R22
  R17 --> R23
  R15 --> R24
  R16 --> R26
  R08 --> R27
  R16 --> R27
  R25 --> R28
  R20 --> R30
  R14 --> R31
  R09 --> R32
  R10 --> R32
  R20 --> R32
  R29 --> R33
  R20 --> R33
  R13 -.measures.-> B
  R13 -.measures.-> C
```

R13 (logging) is drawn with dotted edges because it gates *evaluation*, not construction. The experimental items (R34–R39) attach to R17 (R34, R35), R20 (R37, R38), W4 (R36) and R18 (R39).

---

## Decisions that are expensive to reverse later

| # | Decision | Why it gets expensive | Recommended decision now | Strength |
|---|---|---|---|---|
| 1 | One ownership store, or two layers (separator voices and destination tracks) | Every new command family (W2 content edits, E3 batches, V4 repairs) is being designed against both layers and one undo stack ([doc] audit Q3). | **One claims store** keyed by stable note id. Separator voices become proposed claims (R14). | Moderate / Our judgement |
| 2 | Single owner per note, or several (unisons and doublings) | The session schema and export semantics freeze it. Transcribed unisons often stand for two parts. | **Schema allows a set of owners.** The UI defaults to one; an explicit "also in…" action adds a second; export duplicates the note into each track. | Our judgement |
| 3 | Whether the selection is in the undo history | Undoable selection makes every click an undo step and floods the 500-step stack. Non-referenced selection loses restore-on-undo. | **Keep the selection out of document state and out of undo** (as DECISIONS.md says). History entries **reference** the selection before and after (R15). Navigation history is separate (R16). | Our judgement |
| 4 | One undo stack across workspaces, or one per workspace | Splitting later means re-tagging every command. | **One stack**, consistent with one store, **labelled and tagged by workspace**, announcing cross-workspace targets (R11, R15). | Our judgement |
| 5 | Memento snapshots, or command inversion | Switching models is a rewrite of history code. | **Keep mementos.** They make checkpoints and A/B cheap (R24). Add labels. | Our judgement |
| 6 | W2 gesture vocabulary: latched modes, or modeless direct manipulation with quasimodes | Gesture habits form fast, and tests and docs accrete around them. | **Modeless plus quasimodes**, one positional distinction only (body moves, edge resizes) (R21, N02). | Strong evidence (transfer) |
| 7 | Meaning of the digit, arrow and bracket keys | Muscle memory, docs, tests, and Dave's own habits. | **One meaning across both workspaces.** Proposed: digit sends to track n; arrows select; Alt+arrows nudge (R18). Test before freezing. | Needs user testing |
| 8 | One roll implementation, or two | Every feature is built twice, and behaviour drifts. | **One roll** (the ExtractionRoll lineage), with voice lanes as a view (R25). | Our judgement |
| 9 | Listening state: one layered model or two controls, and what persists | W3 loops and W4 sync will be built on whichever exists. | **One layered model** (R17). Mute and solo both persist; temporary filters never persist. | Moderate |
| 10 | The proposal representation before E3 | E3, E5, profiles and repair would each invent acceptance, undo and stale handling. | **A generic claim-diff proposal** with preconditions, states and persistent rejections (R20). | Moderate |
| 11 | Session format 4 contents | Each format bump costs a migration, and older builds refuse newer files ([doc] part-extraction.md:197-205). | **Design format 4 once** to hold claim status, assertions (keys), named selections and checkpoints, even if the UI for some comes later. | Our judgement |
| 12 | Selection modifier convention | Every selector added before the change must be retrofitted. | **Shift add, Alt subtract, Shift+Alt intersect, Ctrl/Cmd toggle** (R16). | Moderate |
| 13 | Default landing view after import | Cheap to reverse (a setting). Listed so it is *not* treated as an architectural decision. | Decide after W2 and file 11 sessions. | Our judgement |

---

## Suggested sequencing (phases relative to Dave's milestones)

| Phase | Relative to current plan | Contents | Exit check |
|---|---|---|---|
| **0. Measure and fix** | Now, on top of W1.2 and before W2 design | R01–R13. Three or more baseline diary sessions logged (file 11 §8). One pilot session with one other musician if possible. | Baseline metrics exist. R02 and R07 pass in CI. |
| **1. W1.5 interaction foundation** (new) | Between W1.2 and W2. Pulls parts of W3 (listening consolidation) and W5 (navigable selections, keyboard efficiency) forward. | R14, R15, R16, R17, R18, R19. R20 in a minimal form covering E2 matches only. Session format 4. | File 11 Study A (fixes) and Study B (latched against held, R39) run. The digit-key decision is frozen. |
| **2. W2 revised** | Replaces W2's "explicit edit modes" | R21, R25, R26, R27 (filter strip and density view). | W2's existing acceptance criteria, plus R21's mode-error metric. |
| **3. W3 revised** | As planned, on R17 | R22, R23, R24, R29. R34 and R35 as experiments behind flags. | Edit–audition interval against the Phase 0 baseline. |
| **4. W4 and W5 remainder** | W4 gated by the Melodyne check | R36 only if the Melodyne check shows enough missing notes ([research] acoustic V2: build the named-pitch check if Melodyne leaves 5% or more missing). R28. The rest of W5 is chosen from observed logs. | W4 acceptance. Measured W5 reductions in repetitive actions. |
| **5. W6, then E-series resumes** | W6 as planned; E reordered | W6 using file 11's full protocol. Then: R10 groups with calibration → R20 full → R32 (E3) → R30 (E5) → R31 → E4 profiles as an input to re-solve → R33 → R37 only if R33 data justify it. R38 alongside R30. | V3's frozen decision rules for E2, E3 and E5. The omission-error test for R33. |

**What this changes in the current roadmap order:**
- Foundation work moves before W2.
- E5 (scoped re-solve with locks) moves ahead of E4 (profiles).
- The V4 suspicious-notes queue moves behind a passive marker layer.

**What stays:**
- manual-first priority;
- W2's acceptance criteria;
- W3's scope;
- W4's gating;
- W6 as the end-to-end validation;
- E3 as the next E milestone.

---

## Riskiest assumptions in this roadmap (tested by file 11)

| ID | Assumption | Items that depend on it | Evidence status |
|---|---|---|---|
| RA1 | An owner colour with a selection outline stays legible in dense material and reduces wrong-owner commits. | R01 | Transfer [E]/[F]; untested here |
| RA2 | Musicians lose real time rebuilding selections. Selection fragility is a measurable cost, not a theoretical one. | R04, R05, R06, R16 | Code shows the fragility; cost unmeasured |
| RA3 | One drawn, layered listening model is understood faster than the current two controls, and "except selection" gets used. | R03, R17, R23 | Plausible; no data |
| RA4 | Held quasimodes beat latched modes for extraction and note editing in this task. | R21, R39, N02 | Strong in text editing [E]; untested in music |
| RA5 | Making digits a verb ("send to track n") everywhere saves more than it costs. | R18 | Needs user testing |
| RA6 | Grouped, percentage-free, keyboard review reduces false accepts without slowing review. | R09, R10, R32 | Repository benchmark plus transfer |
| RA7 | Musicians use checkpoints and A/B to compare readings when the tool offers them. | R24 | Transfer from programming [E]; no music data |
| RA8 | Steerable scoped re-solve beats a suspicious-notes queue as the first assisted feature. | R30, R33, R37 | Simulated [research] plus transfer [E] |
| RA9 | Binned durations work on performed (Basic Pitch, Melodyne) MIDI. | R08, R27 | Inferred; untested |
| RA10 | A hold-modifier overlay raises musicians' hotkey share. | R18 | Strong [E] in office-style tasks; untested here |

---

## Principles that also apply to a general-purpose DAW

These generalise beyond reconstruction and are worth carrying into any DAW architecture Dave builds. Each is our synthesis of the evidence above.

1. **One store, many views.** Keep musical events in one store with stable ids. Routing, ownership, take selection and comping become labels or claims on those ids, and tracks, lanes and parts are views generated from them. Copy-based structures (explode, duplicate tracks) are where consistency is lost.
2. **Selection is an object, not a side effect.** Give it history, names, a visible recipe, live or frozen status, and one modifier algebra across every selector. Verbs should not destroy it by default.
3. **Listening state is layered, visible and never confused with data.** Separate persistent mix (mute and solo), temporary filters and momentary holds. Draw what is silent. Never hide material as a side effect of solo. "Everything except this" is a legitimate and apparently unserved listening scope.
4. **Hold, don't latch.** Prefer quasimodes. Where a latched mode is unavoidable, make it loud, scoped and self-exiting.
5. **History is labelled and branchable in practice.** Labelled undo, checkpoints and A/B between any two states make experimentation cheap. Linear undo alone does not. Memento snapshots with structural sharing are a good substrate.
6. **Automation proposes diffs in the user's own representation.** Proposals are auditionable, accepted as one step, invalidated when their inputs change, and constrained by what the user confirmed. Show the alternative and the rule, not a percentage or a prose rationale.
7. **Keyboard-first, taught by rehearsal.** Use one keymap table as the source of the cheatsheet, palette, docs and overlay. Teach keys by overlay and palette bindings, not by more toolbar buttons.
8. **Budget latency per loop.** Audition onset should be in tens of milliseconds, local recomputation within about a second, and nothing should block the edit–audition unit. Nash's heuristics are rules of thumb [S], but the measured 0.9 s playback start on large files in Dave's own docs shows why budgets must be set per path.
9. **Instrument the loop from day one.** Edit–audition interval, edits per audition, mode errors and undo overshoot are cheap to log locally. Without them, design arguments stay arguments.
10. **Never move time as a side effect.** Reassignment, solo and re-analysis must not retime or delete material silently, and overlaps are evidence until a user says otherwise.

---

## What could not be verified

- No user study of a voice-separation or MIDI-reconstruction editor exists in what was found. Every human-factors claim above transfers from trackers, text editing, image editing, programming, classification or clinical annotation.
- No third-party application was run.
- Tony's 2015 timing figures could not be read, so none are cited.
- Several classic sources are marked (K) or unverified. Their figures should be checked before Dave quotes them.
- The current Logic select-highest/lowest command is documented only in the 9.1.6 manual.
- Melodyne's Compare and tool-switching behaviour, and the contents of Blender's Adjust Last Operation panel, were not verified.
- Melodyne error rates on Dave's material are unknown, so the share of his time that goes to note-content correction, against ownership, is unknown. That uncertainty is why W4 and R36 stay gated.
- The "duration filter in about five seconds" observation is Dave's own manual test, not repository data.
- The R02 impact assessment (engine re-check) was read in code, not run.
