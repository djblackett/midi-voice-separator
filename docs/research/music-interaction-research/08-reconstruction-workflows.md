# Part IV. Ten reconstruction workflows, walked through today and proposed

Across the ten workflows, four groups of primitives carry most of the work. The first is selection refinement by musical property (time range, pitch band, duration, chord rank) combined with set algebra. The second is instant, temporary listening (hold-to-hear, selection only, everything except the selection, a context blend). The third is commit-to-owner as one key. The fourth is a selection that survives commits and undo. Today's app has good pieces of the first two, but it spends the musician's time on avoidable work. It re-selects after every verb, renames tracks through the arrangement lanes, leaves listening modes latched and has to be undone by hand, switches the global destination before a single reassignment, and moves to the separation editor (with a different keymap) for any change to note content. By rough Keystroke-Level Model (KLM) estimates, the proposed sequences cut non-listening overhead by about half to three-quarters in most workflows. Listening time does not change, and it should not: hearing is the verification. More automation is not the main lever. In three workflows (ornament/chord separation, arpeggio extraction and suspect-note hunting) a well-designed filter the musician tunes is faster to set, easier to check and easier to trust than a classifier, which is consistent with Dave's own report that the duration split took him about five seconds. Steerable assistance (seed, propose, lock, local re-solve) earns its place where the musician's choice depends on line continuity: interwoven melodies and same-register voices. Two workflows, comparison with the recording and work across sessions, are blocked less by interaction cost than by missing state: there is no audio in the workspace, and nothing records what has been reviewed.

---

## How to read this part

**What "today" means.** Every "today" sequence comes from the read-only audit of `/home/user/src/mvs-audition` at `feat/selection-audition` @ `48f1736` (20 Dec 2026). Nothing was run. Tags: **[code]** is read in source at path:line, and **[doc]** is a repo document claim that was not verified in code. Short paths: `EW` = `src/features/extraction/ExtractionWorkspace.tsx`, `ER` = `ExtractionRoll.tsx`, `XV` = `extractionView.ts`, `KC` = `src/app/keyboard/keyboardCommands.ts`, `PP` = `PatternPanel.tsx`, `REC` = `ReconstructionEditorControls.tsx`, `LS` = `LengthSplitStrip.tsx`, `DX` = `drawExtraction.ts`. **[research]** marks Dave's earlier research archives (V3, V4, acoustic, symbolic, commercial) as summarised in the audit.

**Other evidence labels** follow the shared brief. Literature: [E] empirical, [F] framework, [S] speculative or our design recommendation. Software behaviour: [DOC] official documentation, [PR] practitioner report, [INF] inferred. No third-party application was run. Each recommendation also carries a strength tag: **Strong evidence**, **Moderate**, **Needs user testing** or **Our judgement**.

**Vocabulary.** The proposed sequences use the interaction vocabulary of `04-interaction-vocabulary-and-state-model.md`. Where wording differs, 04 is authoritative. The terms used here are summarised below. Keys named in the proposed sequences are the proposed defaults from `05-expert-interaction.md` §15. They are our judgement, not tested bindings, and 05 is authoritative if they change.

| Term | Meaning in this part |
|---|---|
| Owner | The voice or part a note is claimed by: a label on a stable note id in one shared note store. "Unassigned" is the owner of nothing. Tracks are generated at export. |
| Selection (frozen / live) | A set of note ids (frozen) or a saved predicate that re-evaluates as notes change (live), shown as such (after ParaView's Freeze Selection [DOC]). |
| Set algebra | Replace (plain), add (Shift), subtract (Alt), intersect (Shift+Alt) on every selector: marquee, click, pitch fence, histogram brush, find-similar results (Photoshop [DOC], SpectraLayers [DOC]). |
| Refine by property | Keep or remove notes by duration, pitch band, velocity, chord rank (top, bottom, nth), metric position, owner, "in chord", "same pitch". |
| Selection history | Back and forward through previous selections. Undo restores the selection that produced the undone command. |
| Named selection | A saved selection ("Short notes, bars 1–32") that can be recalled and combined. |
| Hold-to-hear | A quasimode: hold a key to hear the selection (or the proposal) alone, release to stop. No state is left behind. In 05: hold `A` (selection only), hold `Q` (everything except the selection), hold `C` (compare two states). |
| Audition only / exclude (latched) | Today's I and O (Selected only, Exclude selected). In 05 they move to a tap of `A` or `Q`, which latches the filter with a visible indicator. `Shift+Space` plays the selection in context with a bar of pre-roll. |
| Context blend | A continuous control from "selection only" to "selection plus everything" (Melodyne's Editing Mix Fader [DOC]). |
| Commit to owner | Assign the selection to owner n with one key (`1`–`9`; `X` for the focused owner; `` ` `` or `U` for Unassigned), without changing any global destination. The selection stays selected. |
| Paint-to-owner quasimode | Hold `X` while clicking or dragging notes to assign the touched unassigned notes to the focused owner. Release ends it. This replaces Rapid mode. |
| Lock (pin) | A musician-confirmed note that later re-solves and batch operations must not move. |
| Proposal | An algorithm's suggestion drawn as a dashed, hollow outline in the proposed owner's hue. It is never committed silently. |
| Local re-solve | Re-run separation only inside a scope (selection, time range, region) with locks as hard constraints, showing a diff. |
| Review keys | `Tab` / `Shift+Tab` next and previous item (auditioned on arrival), `X` accept, `R` reject (remembered), `Shift+X` accept all confident as one labelled undo step, hold `C` to hear the alternative. |
| Labelled history | Every undo entry has a name ("Assign 14 notes to Bass"). Checkpoints are named snapshots, and variants are alternative readings of a region. |

**How the complexity estimates work.** Each workflow gets a rough KLM-style count for a stated, typical case. Operators: **P** = point and click with the mouse, **D** = drag, **K** = keystroke (a held key counts once), **H** = moving a hand between keyboard and mouse, **M** = a mental decision step. A **context switch (CS)** is counted when attention must move to another pane, panel, dialog, workspace or application, or when a latched state must be remembered and later reset. Rough times use conventional KLM operator values: K ≈ 0.2 s, P ≈ 1.2 s including the click, D ≈ 1.5 s, H ≈ 0.4 s, M ≈ 1.35 s. These are from prior knowledge of Card, Moran and Newell's model and were **not verified this session** [F]. Totals are orders of magnitude, not predictions. **Listening time is excluded** from every total, because it is set by the music and should not shrink. All counts are **estimates**. There is no timing or user data in the repo, and every manual acceptance check is still pending [doc MANUAL_TEST_CASES.md].

**The expert benchmark these sequences aim at.** Nash and Blackwell's tracker logs found that experts edited for a median of **13.2 s between auditions, against 67.2 s for novices**, and made a median of 2.36 edits per audition, against 5.44 ([Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)) [E, descriptive medians, no significance test]. Their flow survey (n = 245) found visibility, progressive evaluation (audibility) and consistency to be the strongest predictors of flow. A workflow whose non-listening overhead per decision is well over 13 s cannot support that cadence. The proposed sequences are designed so that one musical decision costs a few seconds of interaction.

---

## Workflow 1. Separating sustained chords from ornamental notes

### Intention
In a single channel, the musician hears two roles sounding together: a harmonic layer of held chord tones, and decorative material on top of it (grace notes, mordents, turns, quick passing tones, chiptune arpeggio flicks). The goal is to give each role its own part. The pads should come out as clean sustained voicings, and the ornaments as one line or one ornament part that can be voiced, quantised or dropped separately. The musician also wants to check the boundary cases: a short chord stab is harmonic, not ornamental, and a long appoggiatura is ornamental, not harmonic.

### Information required
- The duration distribution of the selection, in musical units, with the gap between "held" and "decorative".
- Which notes fall on which side of a threshold, seen in place on the roll.
- How each side sounds alone and with the other side removed.
- Exceptions: stabs that are short but chordal (onset-synchronous with three or more notes), and long ornaments.
- Velocity is a useful second facet on chiptune and quantised material. It is suspect on audio-derived MIDI, where practitioners distrust transcribed velocity ([KVR thread](https://www.kvraudio.com/forum/viewtopic.php?p=8987277)) [PR].

### Today in the app
1. Drag a marquee over the passage. The marquee pans the view when the pointer dwells at an edge, so one drag can cover several pages [code ER:129-147, 185-213]. In the default "With context" view only unassigned notes can be hit [code XV:31-63].
2. Click **Split by length**. It needs at least 2 notes of at least 2 distinct tick lengths [code REC:100-108]. A strip opens in the selection bar with one histogram bar per distinct exact tick duration and a slider with one step per distinct duration [code LS:17-75].
3. The suggested threshold sits at the widest ratio gap between adjacent durations. There is no tolerance or quantisation [code lengthSplit.ts:8-43]. While the strip is open, the short side is drawn at 30% alpha [code EW:255-261, DX:124-134].
4. Optionally drag the slider. Press `.` (Keep long) or `,` (Keep short). The selection is replaced and the strip closes. Nothing is recorded in history [code EW:874-893].
5. To hear the result, press I (Selected only), Space, listen, Space, then O (Exclude selected) and play again, then press O again to return to Normal [code auditionMode.ts:15-83, EW:895-902].
6. Press Shift+N to create "Track n" from the selection [code EW:738-751]. The selection is cleared [code EW:745]. To give the track a name, double-click its lane name in the arrangement and type it [code ArrangementPane.tsx:147-180].
7. For the other side, select the region again (marquee), because the split result and the complementary set are both gone. Press Shift+N and rename again.

### Proposed
1. Select the time range (marquee, or a keyboard time selection).
2. Press `F` to open the Refine strip and choose the duration test. The duration histogram is **binned in musical units** (1/32 up to several bars, with a tolerance) and opens with the suggested threshold. Whichever side the pointer or focus would drop is **hatched** on the roll (see 09 for the encoding), so the preview is correct for both Keep long and Keep short. Today's preview is correct only for Keep long. The binning matters because each distinct exact tick length gets its own bar, which is unlikely to scale to performed Melodyne or Basic Pitch durations [INF, untested].
3. **Hold `A`** to hear the side that would be kept. Release, then hold `Q` to hear everything else. No listening mode stays latched.
4. Press **Split into two**. The selection becomes "Long", and "Short" is stored as a named selection and in selection history.
5. **Commit to owner** for Long: a new owner with an inline name field, or a digit for an existing owner. The selection stays selected, showing its new owner hue under the selection outline.
6. Press selection-back (or recall "Short") and commit it to the ornament owner.
7. Exceptions: Alt-click short chord stabs out of the Short selection, or intersect Short with "not in chord" (a predicate defined by an onset tolerance, as Logic's chord-rank commands lack and Cubase users complain about ([Steinberg forum](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998)) [PR]).

### Complexity (estimates; typical case: one 16-bar passage, both sides committed and named)

| | Today | Proposed |
|---|---|---|
| Distinct operations | 13 | 7 |
| Pointer actions (P/D) | 6 (2 marquees, split button, slider, 2 lane renames) | 1 (marquee) |
| Keystrokes (K) | about 28, including about 18 for names | about 24, including about 18 for names |
| Hand moves (H) | about 6 | 1 |
| Decisions (M) | about 5 | about 4 |
| Context switches | 4: selection-bar strip; latched I/O state to reset; arrangement lanes for renaming; re-selecting the region | 0: the inspector is beside the roll and nothing is latched |
| Rough time, excluding listening | about 20–25 s | about 10–12 s (about 8 s without typing names) |

Cross-check: steps 2–4 today cost roughly P + M + H + K, about 3–4 s, which is consistent with **Dave's own manual report that the duration filter took about five seconds** (his report in the brief; it does not appear in the repo [doc audit Q4]). The filter itself is already fast. The overhead is in what surrounds it: reselecting, renaming and resetting listening modes.

### Alternatives compared

| Approach | What it looks like here | Wins when | Fails when |
|---|---|---|---|
| Manual | Shift-click ornaments one by one, then commit | A handful of ornaments in a short passage | Dozens of ornaments; fatigue; every judgement is a separate click |
| **Filter (musician-tuned)** | Duration histogram plus threshold, optional velocity facet, set algebra for exceptions | Roles separate by duration, as in chiptune and quantised MIDI, which is the case the feature was designed for [doc split-selection-by-length-design.md:7-31] | Duration distributions overlap (performed MIDI, rubato), or stabs and ornaments share lengths |
| Automatic | A classifier labels each note "ornament" or "chord tone" from duration, onset cluster, metric position and velocity | Overlapping distributions where several weak cues add up | It hides the rule; the musician cannot predict or tune it; the over-reliance literature predicts unchecked acceptance ([Bansal et al. 2021](https://aiweb.cs.washington.edu/ai/pubs/bansal-chi21.pdf)) [E] |
| Steerable | The filter proposes; the musician pins a few exceptions; the same recipe is re-applied to other passages with pins respected | The same texture recurs through a long piece | Exceptions are not consistent across passages |

**Where the simple filter beats the algorithm.** Here the filter is the right primary tool. Dave's five-second report, the design spec's "a musician can see the difference at a glance", and the dynamic-queries evidence all point the same way. That evidence is Williamson and Shneiderman's HomeFinder (N = 18, within-subjects): dynamic-query sliders were faster than natural-language and paper interfaces on 4 of 5 tasks, for example 58.8 s against 189.9 s on one task ([Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf)) [E]. A classifier would add an opaque step to a decision the musician makes at a glance. **Recommendation: keep the filter primary; add musical-unit binning, a correct preview for both sides, and "Split into two" (Moderate: dynamic-query evidence plus Dave's report; binning Needs user testing on performed MIDI).**

### Context switches removed
Re-selecting the region (the complement survives as a named selection), renaming through the arrangement lanes (an inline name at commit), and latched I/O resets (hold-to-hear leaves nothing on).

### Computational assistance, and where not to use it
Assistance worth having: a suggested threshold (exists), musical-unit binning, and the "in chord" predicate with an explicit onset tolerance. **Do not** auto-classify the whole piece. The spec lists this as a non-goal [doc split-selection-by-length-design.md], and that is right. Do not apply the threshold silently to other passages. Re-applying a recipe should be explicit, previewed and one undo step.

### Verification
- **By ear:** hold-to-hear Long, then Short. Use Exclude selection or the context blend to hear whether the pads still make harmonic sense without the ornaments.
- **By eye:** the hatched preview shows what would drop. After commit, the owner hues under the selection outline confirm where each note went. The inspector shows counts per owner.

### Risks
- A single global threshold can misplace stabs. Mitigate with the "in chord" predicate and visible exceptions.
- Binning hides fine differences between distinct lengths. Keep an "exact lengths" toggle for quantised material.
- Hold-to-hear must start within tens of milliseconds, or it feels broken (Nash's heuristic: real-time audio under about 25 ms; [Oxford Handbook chapter](https://uwe-repository.worktribe.com/OutputFile/817284)) [F/S].

---

## Workflow 2. Diagnosing muddy bass textures

### Intention
The low register sounds thick or unclear, and the musician wants to know why before changing anything. The likely causes differ musically:
- **Transcription artefacts:** octave or subharmonic errors, partials detected as notes, or same-pitch fragments.
- **Arrangement density:** close-position chords below roughly C3, or a bass doubled at the octave by two parts.
- **Overlapping sustains:** notes that should have been released before the next bass note.
- **Ownership mistakes:** low notes from the accompaniment part sitting in the bass part.
Each cause has a different remedy, so diagnosis comes before action.

### Information required
- The notes inside a pitch band over a time range, and which owner each one belongs to.
- How many notes sound at once in the band, and where that count peaks.
- Overlaps and fragments at the same pitch.
- Duration and velocity distributions in the band.
- Octave relations to simultaneous notes. Partials fall at +12, +19 and +24 semitones above a louder simultaneous note [INF mapping from Melodyne's overtone display, [DOC](https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live)].
- How the band sounds alone, without the rest, and against the recording if there is one.

### Today in the app
1. Bring the low register into view with the pitch buttons (−, +, ↓/↑ by 6 semitones) or Shift+wheel. Pitch has no keyboard route [code EW:554-591, 1392-1441].
2. Switch to "All tracks" (V cycles; or a segmented button) so that owned notes can be selected [code extractionSettings.ts:7-57].
3. Drag a marquee over the low band. **The selected notes turn white with an orange halo, which hides each note's owner** [code DX:116-133]. The pitch-and-time rectangle is the only way to select by pitch.
4. Hover notes one at a time to read owner, length, velocity and channel in the footer readout [code EW:1552-1559].
5. Press I and Space to hear the band alone. Press O to hear the rest. Press O again to return to Normal.
6. To hear the band against other parts, mute or solo lanes in the arrangement. **Toggling mute or solo silently resets "Listen to" to the mix** [code EW:850-851, 856].
7. To compare with the imported MIDI, choose "Listen to: Original", play, and choose the mix again [code XV:65-138].
8. Count simultaneous notes and overlaps by eye. There is no density, overlap or velocity view.
9. Act. For example, to remove a doubled octave from a part, Shift-click each doubled note, then press U (Unassign).

### Proposed
1. Make a time selection, then **Shift+Alt-drag on the keyboard gutter** over C1–C3 to intersect it with a pitch band. This is a pitch fence, as the practitioner Melodyne range-trim workflow suggests ([KVR thread](https://www.kvraudio.com/forum/viewtopic.php?p=8889017)) [PR].
2. The selection is drawn as an outline, so **owner hues stay visible**. The inspector summarises the band: a count per owner, the peak simultaneity and where it occurs, the number of same-pitch overlaps, and mini duration and velocity histograms.
3. Hold-to-hear the band. Use the context blend to bring the rest in gradually, or Exclude selection to hear the texture without it.
4. Narrow by cause with set algebra on inspector predicates: "overlaps same pitch", "octave of a louder simultaneous note", "owner = Accompaniment", "duration < 1/16".
5. Act on the narrowed set: commit to the right owner, unassign, or (once W2 note editing exists) shorten or join.

### Complexity (estimates; one 8-bar passage, one cause found and fixed)

| | Today | Proposed |
|---|---|---|
| Distinct operations | about 12 | about 8 |
| Pointer actions | about 21: 3 pitch navigation, 1 view, 1 marquee, about 8 hovers, 2 mutes, 2 Listen-to choices, about 4 toggles | about 4: time selection, gutter fence, 1–2 predicate picks |
| Keystrokes | about 8 | about 6 |
| Hand moves | about 6 | about 2 |
| Decisions | about 10 | about 5 |
| Context switches | 5: pitch tool rail, visibility control, arrangement lanes, Listen-to menu, hover readout in the footer | 1: the inspector |
| Rough time, excluding listening | about 40–45 s | about 12–15 s |

Most of the saving comes from two changes: the selection stops hiding ownership, and summaries replace per-note hovering.

### Alternatives compared

| Approach | What it looks like here | Wins when | Fails when |
|---|---|---|---|
| Manual | Look, hover, and listen note by note | Very short passages | Anything longer than a few bars; ownership is hidden while selected |
| **Filter and summarise** | Pitch fence, inspector summary, predicates combined with set algebra | Nearly always. The musician is diagnosing, so seeing the evidence matters more than receiving a verdict | When the cause is acoustic and invisible in the MIDI (needs the recording) |
| Automatic | A "muddiness detector" that flags regions | It could steer attention across a long piece | It needs a definition of muddiness that depends on style and voicing. Unflagged regions would read as verified, the omission error Parasuraman and Manzey describe ([2010](https://doi.org/10.1177/0018720810376055)) [F] |
| Steerable | The musician marks one muddy bar; the system finds bars with similar band statistics | Long pieces with a recurring problem | Statistics are similar but the causes differ |

**Recommendation:** pitch fence plus an inspector that summarises the selection, with ownership kept visible (Moderate: dynamic-query evidence and the practitioner range-trim workflow; the summary contents Need user testing). Do not build a detector first (Our judgement, consistent with the over-reliance evidence).

### Context switches removed
Hovering for owner data (it stays visible), pitch navigation through the tool rail (the gutter fence works where you are looking), and mute/solo silently resetting Listen-to (one listening model; see Part III).

### Computational assistance, and where not to use it
Assistance worth having: simultaneity counts, overlap detection and octave-relation predicates. These are computed facts, not judgements. **Do not** auto-thin the bass, auto-delete low-velocity notes or auto-resolve overlaps. Overlaps in transcribed MIDI are evidence of re-attacks or two voices on one pitch ([software notes on Live and Studio Pro overlap handling](https://www.ableton.com/en/live-manual/12/editing-midi/)) [INF]. V4 found that DAW-style clean-up **lowered note F1 from 0.786 to 0.644** [research v4/01-executive-summary.md].

### Verification
- **By ear:** hold-to-hear the band, sweep the context blend, and A/B the band before and after the change.
- **By eye:** owner hues under the outline, the peak-simultaneity marker in the overview, and (once audio exists) the low end of the spectrogram, where real fundamentals and spurious partials look different (see Workflow 9).

### Risks
- The summary can be misread as a verdict. Keep it factual (counts, not "muddy").
- Octave-relation predicates can catch genuine doublings. They select; they never act.

---

## Workflow 3. Finding harmonically incorrect notes

### Intention
The musician wants to find notes whose pitch is wrong as transcribed: a semitone slip, an octave error, or a partial heard as a fundamental. These must be told apart from intended chromaticism (passing tones, modal mixture, blue notes). This is a judgement against the musical context, and the musician's ear is the authority.

### Information required
- The local key or harmony. Dave's symbolic research found that **a few musician confirmations (key regions) did more for precision than any algorithmic technique tried** [research symbolic-music-engine-research/01-executive-summary.md].
- Each note's pitch class relative to that context and to the notes sounding with it.
- Duration and velocity. Short, quiet, off-key notes are more suspect.
- Partial relations (+12, +19, +24 semitones) to a louder simultaneous note.
- Where a wrong note was heard during playback.
- The recording, where it exists.

### Today in the app
1. Play the passage (Space). On hearing a wrong note, stop (Space). There is no loop region in this workspace [code EW:1138-1209; doc part-extraction.md:241-242].
2. Find the note near the playhead by eye. Click candidates to hear their blips [code EW:791-793], and hover to read the pitch.
3. **To fix the pitch there is no route in the reconstruction roll**, which has no note-content editing [doc audit Q1]. Go to the separation editor (← Separation editor), find the note again in its own roll, enter repair mode, select the note, and transpose it with the arrow keys. In the reconstruction workspace, the same arrows select neighbouring notes [code KC:499-613 vs 175-279].
4. Return to the reconstruction workspace. The selection and listening state were component-local and are reset on remount [code EW:205-309]. Seek back with the ruler and play again to check.

### Proposed
1. **Assert the key** for a region in the inspector ("D minor, bars 1–24"). This is one cheap musician action that stays in the document as an assertion, not a setting.
2. Toggle the pitch-class lens. Out-of-key notes get a small notch marker on a channel separate from owner hue (see 09).
3. Build a review set with a dynamic query: "out of asserted key" ∩ "duration below 1/16" ∩ "velocity below X", tuned live with sliders.
4. Step through it with the arrow keys. Each note blips, and a ±1-bar loop around the focused note plays on hold-to-hear.
5. Fix in place with modeless pitch commands (semitone and octave) once W2 brings content editing. A ghost outline shows the original pitch, and a before/after toggle plays both.
6. Alternatively, during playback, **tap `T` (tag) whenever you hear a wrong note**. This drops a marker at the playhead, so listening is never interrupted. Review the markers later with the same stepping keys (Our judgement, following Nash's finding that experts audition in short, frequent loops).

### Complexity (estimates; a 16-bar passage with 5 wrong notes)

| | Today | Proposed |
|---|---|---|
| Distinct operations | about 9 per note | about 4 per note, plus a setup of 3 |
| Pointer actions | about 7 per note, so about 35 | 2 for setup, 0–1 per note |
| Keystrokes | about 4 per note, so about 20 | about 6 for setup, about 4 per note, so about 26 |
| Hand moves | about 3 per note | about 2 in total |
| Decisions | about 3 per note | about 2 per note |
| Context switches | **3 per note: two workspaces, two keymaps, plus a lost selection** | 0–1 (inspector for setup) |
| Rough time, excluding listening | about 70 s for 5 notes | about 20–25 s for 5 notes |

### Alternatives compared

| Approach | What it looks like here | Wins when | Fails when |
|---|---|---|---|
| Manual (listen and flag) | Play, tap flag, step and fix | Always available; trusts the ear; best when wrong notes are few and audible | Wrong notes hidden in dense texture are not heard |
| **Filter (asserted key ∩ short ∩ quiet)** | A dynamic query the musician tunes and understands | Tonal music with a clear key, and errors that are short partials or slips | Chromatic idioms; the filter catches intended notes, but only as candidates |
| Automatic queue | A "suspicious notes" list ranked by a model | V4's R1 queue for ghosts and same-pitch fragments was **86.8% precise at at most 5 per section** on corrupted material and must be allowed to be empty [research v4/01-executive-summary.md] | Harmonic judgement depends on style. Fixed queues cause omission errors and alert fatigue ([Levy et al. 2021](https://arxiv.org/abs/2103.04725)) [E]; ([Parasuraman & Riley 1997](https://doi.org/10.1518/001872097778543886)) [F] |
| Steerable | The model proposes within the asserted key and learns from "not a problem" dismissals | Long tonal pieces with recurring error types | It needs calibration data that does not yet exist for Melodyne material [research acoustic v2] |

**Where the filter beats the algorithm.** "Harmonically incorrect" is a style judgement, but "short, quiet and outside the key I asserted" is a fact the musician can reason about. The filter shows the candidates and the musician decides. **Recommendation: key assertion plus a pitch-class lens plus a tunable filter first; a queue only later, in context, capped and allowed to be empty, following V4 (Moderate: Dave's symbolic results plus the over-reliance literature; the lens design Needs user testing).**

### Context switches removed
The trip to the separation editor and back for every pitch fix, with its keymap change and lost selection. This is the largest single context switch in the ten workflows.

### Computational assistance, and where not to use it
Useful: the key-relative pitch-class lens, partial-relation predicates and flag markers. **Do not** snap pitches to the asserted scale automatically, and do not mark notes "wrong". Mark them "outside the asserted key", which is a fact. Do not show percentages: V3 and V4 both recommend reasons and ranks instead of percentages [research v3/01, v4/01].

### Verification
- **By ear:** a looped bar around the note, a before/after toggle, and the context blend.
- **By eye:** the notch marker disappears when the fixed note is in key; the ghost outline shows what changed.

### Risks
- An asserted key that is wrong mislabels everything. Show the asserted key as a visible band above the roll, so that a mismatch is visible.
- Musicians may over-trust the lens and stop listening. Keep flag-while-listening as the first path.

---

## Workflow 4. Extracting an interwoven melody

### Intention
A melody passes through accompaniment in the same register and channel. Sometimes it is the top note of a chord, sometimes an inner note, sometimes a lone note between arpeggio tones. The musician hears the line clearly and wants it as one part, with its rhythm and its connection from note to note intact.

### Information required
- Line continuity: pitch proximity from note to note, rhythm, and phrase shape (Huron's voice-leading principles, [2001](https://doi.org/10.1525/mp.2001.19.1.1)) [F].
- Which note of each chord is the melody, where the melody is the top voice.
- The candidate line drawn across the passage, so the musician can see where it is uncertain.
- How the line sounds alone and in context.

### Today in the app
Three routes exist.
- **Shift-click each melody note.** Each click blips, then press X. This needs a destination first: N, or pick one with `[`, `]` or 1–9 [code EW:594-612, 823-839].
- **Rapid extraction.** Press N, then R, then click each note. Each click sends the unassigned notes it touches straight to the destination as one undo step [code EW:753-787]. Selection commands are refused in this mode, and a mistake means Ctrl+Z. Rapid is a true latched mode: the same click means "select" or "commit" depending on state [doc audit Q1 inferences].
- **Arrow stepping.** Left and Right follow onset order, which includes accompaniment notes. Up and Down move to the nearest higher or lower note sounding during the anchor. Shift+arrow extends [code EW:796-821, XV:190-233].

There is no "top note of each chord", "follow line", or semantic ladder in this workspace. The separation editor has the ladder (E), lasso, brush and follow-line, but they were not ported [doc audit Q1].

### Proposed
1. Select 3–4 seed notes of the melody. If the melody is the top voice, use "top note of each chord" (chord rank, with a visible onset tolerance) over the passage instead.
2. Press `P` (Propose) with the seed notes locked, asking for a continuation of the line. A proposal appears as a dashed outline in the melody owner's hue, scoped to the time selection or the visible range.
3. Hold-to-hear the proposal alone, then with the context blend.
4. Where the proposal goes wrong (say in bar 6), click the correct note. It becomes a lock, and the proposal re-solves locally from there.
5. Accept. One labelled undo step ("Assign 32 notes to Melody"). The accepted notes are locked.
6. For short or highly irregular passages, use the **paint-to-owner quasimode** instead: focus the owner, hold `X`, and click or drag across notes, then release. This replaces Rapid mode. Sellen, Kurtenbach and Buxton found that sustained (held) modes cut mode errors and time compared with latched ones (Experiment 2, N = 15 expert vi users) ([Sellen et al. 1992](https://billbuxton.com/ModeErrors.html)) [E].

### Complexity (estimates; a 32-note melody over 8 bars, 2 corrections)

| | Today (Rapid route) | Proposed (seed, propose, lock) | Proposed (paint quasimode) |
|---|---|---|---|
| Distinct operations | about 6 kinds, 32+ repetitions | about 6 | about 3 |
| Pointer actions | about 36: 32 clicks plus 3 re-clicks plus Listen-to | about 6: seeds plus 2 corrections | about 32 |
| Keystrokes | about 8: N, R, 3 undos, R, playback | about 5 | about 2 (held) |
| Decisions | about 32, one per note | about 8 | about 32 |
| Context switches | 2: latched Rapid state, Listen-to menu | 0 | 0 |
| Rough time, excluding listening | about 85–90 s | about 20 s | about 80 s, but no mode errors |

Decisions dominate. Per-note judgement cannot be removed, only reduced, by letting the musician judge a proposed line in chunks rather than note by note.

### Alternatives compared

| Approach | What it looks like here | Wins when | Fails when |
|---|---|---|---|
| Manual (paint quasimode) | Hold owner key, click notes | Short, irregular passages where any proposal would be wrong half the time | Long melodies; fatigue |
| Filter (chord rank, top note) | "Top note of each chord" plus subtract exceptions | The melody is the top voice most of the time | Inner-voice melodies; the Cubase complaints show that chord rank must define "chord" explicitly ([Steinberg forum](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888)) [PR] |
| Automatic | Whole-piece voice separation | Clean textures | Whole-piece re-solves disturbed a **median of 162 already-correct notes per piece** in V3's simulation [research v3/01] |
| **Steerable (seed, lock, local re-solve)** | Propose a line from seeds; locks are hard constraints; re-solve only locally | Long interwoven lines | Equal-range counterpoint and re-voiced progressions stay hard (50–68% in V3) [research v3/01] |

Evidence for the steerable path: in V3's simulation, labelling from one confirmed fragment per part and then correcting segment by segment reached 100% in a **median of 8 simulated gestures** on chorales, and **scoping re-solves cut disturbed notes from 162 to 50 and gestures from 26 to 18** [research v3/01; simulated, not users]. People use imperfect algorithms far more when they can modify the output ([Dietvorst et al. 2018](https://doi.org/10.1287/mnsc.2016.2643)) [E], and steering tools raised controllability from 3.5 to 5.9 on a 7-point scale for novices ([Louie et al. 2020](https://youralien.github.io/files/cococo_chi2020_copy.pdf)) [E]. **Recommendation: seed, propose, lock, local re-solve as the main route, with the paint quasimode as the manual route (Moderate: simulation plus adjacent-domain studies; Needs user testing with musicians).**

### Context switches removed
The Rapid mode latch, the destination change before the work, and the Listen-to menu for checking the result.

### Computational assistance, and where not to use it
Useful: line continuation from seeds, local re-solve with locks, and the chord-rank predicate. **Do not** auto-commit the proposal. **Do not** re-solve outside the scope. **Do not** move a locked note, ever. Per Bansal et al. 2019 on update compatibility, a re-run must never reassign notes the user has confirmed ([AAAI 2019](https://doi.org/10.1609/aaai.v33i01.33012429)) [F/E].

### Verification
- **By ear:** hold-to-hear the proposed line alone (does it sing as one line?), then with the context blend (does the accompaniment still make sense without it?).
- **By eye:** the dashed proposal outline, with the voice-lane view as a check that the line has no gaps or jumps.

### Risks
- The musician accepts a plausible but wrong proposal without listening, the over-reliance pattern. Mitigate by making hold-to-hear the cheapest action next to Accept, and by showing a coarse "uncertain here" band where the re-solve had close alternatives.
- A seed that is too short gives a wrong line. Ask for a few more seeds rather than guessing.

---

## Workflow 5. Reconstructing an arpeggiated accompaniment

### Intention
A broken-chord figure (Alberti bass, guitar picking, harp-like arpeggio, a chiptune channel cycling chord tones) shares a channel with a melody above and maybe a bass below. The musician wants the figure as one accompaniment part. Two musical questions come first: is the lowest note on each beat really the bass line, as in Alberti bass, and is this one instrument's figure, or several sustained voices implied by the arpeggio?

### Information required
- The register band and repetition period of the figure.
- Metric position: arpeggio notes fall on a regular subdivision.
- Duration: uniform short notes, or notes that ring over each other as with sustain.
- Where the figure changes (new chord, new pattern) and where it is interrupted.
- Hearing the figure alone, and the melody and bass without it.

### Today in the app
Two routes.
- **Region route.** Marquee over the band across the passage. Alt-marquee or Alt-click to remove melody and bass notes that intrude [code ER:237-259]. Use Split by length if the figure is uniformly short. I and Space to hear it, then Shift+N and rename.
- **Find similar route.** Select one bar of the figure (3–64 notes) and click Find similar. The side dock opens with a variation choice and a ranked list with **percentage scores** [code PP:54-170]. For each result: click it (the view reframes to it), Audition match (which plays only the excerpt), then **Extract match to {destination}**. A match is blocked as a whole if any of its notes belongs to another track [code EW:707-728]. There are **no keyboard commands for results and no batch accept** [code EW:1541-1547; KC:304-388]. Any roll gesture clears the active match [code EW:770-773]. Rejections are lost on re-search [code EW:266-309].

### Proposed
**Filter path:**
1. Select the time range.
2. Shift+Alt-drag the gutter to intersect with the band.
3. In the inspector, keep duration ≤ 1/8 and, optionally, intersect with "onset on the 1/16 grid" (a metric-position predicate, as in Pro Tools' Select/Split Notes ([DOC](https://apps.avid.com/proToolsFirstHelp/version12.3/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.49.html))).
4. Alt-click strays.
5. Hold-to-hear.
6. Commit.

**Find-similar path, following V3's own rules:**
1. Seed one bar of the figure. Searches below 5 notes abstain and ask for a longer seed.
2. Results appear as marks in the overview strip and as dashed proposals in the roll, grouped **Confident** and **Also possible**, each with its transformation ("transposed +5", "rhythm varied"). No percentages.
3. Accept all confident as one labelled undo step. Step through Also possible with next, previous, accept and skip keys. Hold to hear each in context.
4. Rejections are remembered as constraints.

**Bass question:** intersect the accompaniment selection with "lowest note of each chord" or "on the beat", hear it alone, and commit it to Bass if it forms the line.

### Complexity (estimates; 16 bars of 16th-note arpeggio, about 15 bar-length repeats)

| | Today, region route | Today, find-similar route | Proposed, filter path | Proposed, find-similar path |
|---|---|---|---|---|
| Distinct operations | about 8 | about 6 kinds, 45 repetitions | about 6 | about 6 |
| Pointer actions | 3 drags plus about 4 clicks | 1 drag plus about 47 clicks | 2 drags plus about 3 clicks | 1 drag |
| Keystrokes | about 6 plus name | 0 | about 3 | about 11 |
| Decisions | about 5 | about 15 | about 4 | about 6 |
| Context switches | 2: split strip, arrangement rename | 2 plus a view jump per result: dock, roll, reframed view | 0–1 | 0–1 |
| Rough time, excluding listening | about 18 s | about 75–80 s | about 12–13 s | about 12 s |

### Alternatives compared

| Approach | What it looks like here | Wins when | Fails when |
|---|---|---|---|
| Manual | Shift-click or paint the figure | Two or three bars | Sixteen bars of 16ths |
| **Filter (band ∩ duration ∩ grid)** | A three-predicate dynamic query | The figure is regular in register and rhythm, which is common | The figure crosses the melody's register, or changes register by chord |
| Pattern search (find similar) | Seed one bar, review grouped matches | The figure recurs over changing harmony and moves register | Short seeds (V3: **3 notes return mostly chance matches; from 5 notes calibrated precision is above 97%** [research v3/01]); matches that overlap owned notes |
| Steerable | Seed the figure, lock a bar, re-solve the region into "figure / not figure" | Irregular figures over a long piece | Equal-range interleaving with the melody |

**Where the filter beats the algorithm.** For a regular figure, three predicates the musician understands beat a pattern search. They are faster to set, they do not depend on seed length, and their result can be predicted before it is seen. Pattern search wins when the figure moves register with the harmony. **Recommendation: build the metric-position predicate and the gutter fence before investing further in find-similar review for this use (Our judgement, consistent with the commercial study's finding that a non-destructive density filter answers a documented complaint while E2 does not [research midi-reconstruction-commercial/01]).** When find-similar is used, apply V3's R1/R2 (abstain below 5 notes, Confident/Also possible, no percentages, keyboard review, accept-all-confident as one undo step) (Strong evidence within Dave's own V3 results; the UI form Needs user testing).

### Context switches removed
The dock-to-roll loop with view reframing for every result, the mouse-only review, and renaming through the arrangement.

### Computational assistance, and where not to use it
Useful: grouped, calibrated pattern matches and the predicates. **Do not** decide automatically whether the figure's lowest notes are the bass. That is an arranging decision. Offer the predicate and the audition.

### Verification
- **By ear:** the figure alone (is it continuous?), and Exclude selection (do the melody and bass stand without it?).
- **By eye:** a regular texture in the voice-lane view, and overview marks showing coverage of the figure across the piece.

### Risks
- Grid predicates fail on rubato or performed MIDI. Show the predicate's tolerance.
- Accept-all-confident invites over-trust. Show the count and the list first, and make it one undo step (V4's batch rule [research v4/07]).

---

## Workflow 6. Finding repeated motifs across a composition

### Intention
The musician wants to know where a motif returns, exactly, transposed, or varied, for two reasons. The first is to extract every occurrence consistently into the same part. The second is to use one carefully corrected occurrence to find likely errors in the others. Musically, the variations matter as much as the matches: a motif over different harmony, or with a changed rhythm, is still the motif.

### Information required
- A seed long enough to be distinctive.
- Every hit across the piece in one overview.
- For each hit: what was relaxed (transposition, rhythm), and the note-by-note correspondence.
- A quick way to hear the seed and then the hit, and the hit in context.
- What the musician has already accepted or rejected.

### Today in the app
1. Select the motif (Shift-clicks or a marquee). Find similar is enabled from 3 notes, with only a warning for short seeds [code REC:109-116; PP:92-94].
2. In the dock, choose a variation (changing it re-searches at once).
3. Read the ranked list of bar positions and percentage scores.
4. Click a result: the view reframes around it and its notes are drawn in teal, even if hidden [code EW:672-705]. Audition match (excerpt only), Show seed or Audition seed, then Reject or Extract.
5. Rejections are indices into the current list and vanish on re-search, on a variation change, or when the dock closes [code EW:266-309; doc pattern-discovery.md:28-30].

### Proposed
1. Select a seed of 5 or more notes. Below that, the search abstains and says why.
2. Hits appear as marks in the overview strip, linked to the seed (see 09, pattern correspondence). They are grouped Confident and Also possible, each with a transformation label.
3. Step through with the review keys: `Tab` to the next hit (it plays on arrival), `X` to accept, `R` to reject, `Shift+X` to accept every confident hit as one undo step. This follows VS Code's add-next / skip model, in which a rejected candidate is skipped rather than selected ([VS Code docs](https://code.visualstudio.com/docs/editing/codebasics)) [DOC]. The view moves only when the hit is off screen. An inset shows the hit beside the seed.
4. **A/B the seed and the hit** with one key (hear-the-alternative), and hear the hit in context.
5. Save the accepted hits as a named selection ("Motif A, all occurrences") for later commit or comparison.
6. For repair, compare each hit against a musician-confirmed occurrence. V4 found that **one musician-confirmed occurrence doubles pattern-repair precision**, but repeats are "good at finding where to look and bad at deciding what is wrong": differences were errors only **25–39%** of the time even at match ≥ 0.9 [research v4/01].

### Complexity (estimates; 12 hits)

| | Today | Proposed |
|---|---|---|
| Distinct operations | about 6 kinds, 36 repetitions | about 6 |
| Pointer actions | about 42 | 1 (seed) |
| Keystrokes | 0 | about 36, including about 8 for a name |
| Decisions | about 12 | about 12 |
| Context switches | 2 plus a view jump per hit | 0 |
| Rough time, excluding listening | about 65 s | about 25 s |

### Alternatives compared

| Approach | What it looks like here | Wins when | Fails when |
|---|---|---|---|
| Manual | Scroll, look and listen | A short piece the musician knows by heart | Long or unfamiliar pieces |
| Filter | "Same pitch sequence" or interval-contour query | Exact repeats | Transposed or varied repeats; one-bar contour queries gave **278 false hits (10% precision)** in the symbolic study, while two-bar positive queries were exact [research symbolic 07] |
| **Pattern search with calibrated groups** | Abstain below 5 notes; chance calibration took real-motif precision from **46% to 94% at 63% recall** [research v3/01] | Varied repeats across a long piece | Uncalibrated scores; short seeds |
| Steerable | Refine the query by marking a hit "more like this" or "not like this", and by trimming seed notes (SMILY's refine-by-example ([Cai et al. 2019](https://doi.org/10.1145/3290605.3300234)) [E]) | Ambiguous motifs whose variants matter | Requires more design and testing |

**Recommendation:** apply V3's rules in the UI, keyboard review, seed/hit A/B, and named result sets (Strong evidence within V3; the overview linking Needs user testing). Refine-by-example after that (Moderate, from SMILY).

### Context switches removed
Dock-to-roll round trips, view jumps that lose the musician's place, and lost rejections.

### Computational assistance, and where not to use it
Useful: finding where to look. **Do not** let a pattern match decide what is wrong in a repeat (V4's 25–39% finding). **Do not** propagate a correction to every occurrence automatically. Propose, show the diff, and commit as one step.

### Verification
- **By ear:** seed then hit, back to back; the hit in context.
- **By eye:** the correspondence (which seed note matched which hit note, what moved), and overview marks showing distribution.

### Risks
- Result floods: cap the display and group by confidence.
- Overlapping ghost outlines when hits overlap. V3 listed this as a usability risk [research v3/08].

---

## Workflow 7. Correcting missing, duplicated or incorrectly transcribed notes

### Intention
The note content does not match the performance. A note the musician hears is absent. A note has been transcribed twice, or broken into same-pitch fragments. A note has the wrong onset, length or pitch. The musician wants the MIDI to say what was played, without "cleaning up" information that might matter.

### Information required
- Same-pitch overlaps and near-touching fragments.
- The recording at the note's position: spectrogram, the note's partials, onset evidence.
- For a missing note, the best human input: acoustic V2 found that **only a named pitch plus approximate time recovers missing notes (34% at 10% false accepts)**, and that pitch ranges, "an attack here", and bar-level requests fail [research transcription-refinement v2/01].
- The original note, visible after it is edited.

### Today in the app
- The reconstruction roll has **no note-content editing**: no add, delete, move, pitch, onset, length or velocity [doc audit Q1; W2 plans it, doc reconstruction-workspace.md:57-58]. Every content fix means going to the separation editor, which has paint and repair tools, a different roll, and a different keymap [code KC:499-613]. Returning loses the reconstruction selection and listening state [code EW:205-309].
- Duplicates can be spotted by eye: notes are drawn with a darker leading edge "so repeated and overlapping notes stay countable" [code DX:80-84]. There is no duplicate predicate in this workspace. The separation editor has flagged review (Tab) [code KC].
- A possible workaround, unassigning a duplicate and exporting without "Include unassigned", removes it from the parts but leaves it in the document [INF from code EW:1210-1244]. This is a hack, not a feature.

### Proposed
1. **Modeless content editing in the reconstruction roll** (W2), with no latched edit tools. Drag a note body to move it, with a modifier to lock time or pitch, following Blender's axis constraints ([VERIFIED-SOURCE keymap](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py)). Drag an edge to change length. Hold a draw key and click to add a note (a quasimode). Use pitch keys for semitone and octave moves. Each gesture is one labelled undo step, as the roadmap already plans [doc DEVELOPMENT-ROADMAP.md:25].
2. A **"duplicates and fragments" predicate**: same pitch, overlapping or separated by a gap below a tolerance. Step through the results with review keys, then **Join** or **Remove duplicate** with a preview.
3. A ghost outline of the original note stays visible after an edit, with a before/after toggle (Lightroom's `\` ([PR](https://lightroomkillertips.com/virtual-copies-and-snapshots-and-history-oh-my/))).
4. Once audio exists (Workflow 9): **named-pitch hint**. Click a key in the gutter while the pointer marks "about here", and the system proposes a candidate note from the audio, or says "can't tell". This is gated by the Melodyne reality check: build it only if Melodyne leaves 5% or more of notes missing on Dave's material [research acoustic v2].

### Complexity (estimates; per fix)

| | Today | Proposed |
|---|---|---|
| Distinct operations | about 6 per fix | about 2 per fix |
| Pointer actions | about 6 | 1–2 |
| Keystrokes | about 3 | 1–2 |
| Decisions | about 3 | about 2 |
| Context switches | **3: workspace, keymap, lost selection** | 0 |
| Rough time, excluding listening | about 13–14 s | about 6 s |

### Alternatives compared

| Approach | What it looks like here | Wins when | Fails when |
|---|---|---|---|
| **Manual, modeless** | Direct edits with handles and quasimodes | Most fixes; the musician knows what was played | Hundreds of fragments |
| **Filter (duplicates predicate)** | Same pitch ∩ overlap or small gap, then review and join | Fragmentation from transcription, the most mechanical error | Genuine re-attacks (tremolo, repeated notes) look the same |
| Automatic | Auto-join, auto-remove overlaps, auto-quantise | Never as a default | V4: **do not ship inserts, splits, duration repair or retiming**, and DAW-style clean-up **lowered note F1 from 0.786 to 0.644** [research v4/01] |
| Steerable (named pitch) | Musician names pitch and time; system proposes from audio | Missing notes that are audible | Without audio; and even with a named pitch it recovered only about a third of missing notes (34% at 10% false accepts) |

**Recommendation:** modeless content editing in the reconstruction roll before any further assisted feature (Strong evidence that the current context switch is costly, from Nash's single-context finding and the code; Moderate for the modeless form, from Sellen et al.). Duplicates as a predicate plus review, not auto-fix (Moderate: V4). Named-pitch hint only after the Melodyne check (Strong within Dave's acoustic research).

### Context switches removed
The workspace switch for every content edit, the conflicting keymaps (arrows nudge notes in repair mode but select notes here), and the selection loss on return.

### Computational assistance, and where not to use it
Useful: the duplicates predicate, join with preview, and named-pitch candidates. **Do not** resolve overlaps silently. Live's overwrite-on-overlap and Studio Pro's "No overlap" ([DOC](https://fenderstudiopromanual.fender.com/en/Content/Editing_Topics/Note%20Editor.htm)) are the wrong defaults for transcribed MIDI, because overlaps are evidence. Do not retime, quantise or repair durations in batch.

### Verification
- **By ear:** a before/after toggle on a looped bar; against the recording once it exists.
- **By eye:** the ghost outline of the original; the spectrogram partials under the edited note.

### Risks
- Content editing in the same roll that does ownership raises the chance of accidental moves. Mitigate with a drag threshold, axis locks, and no latched draw mode.
- Every edit must survive re-analysis as an operation on stable note ids, unlike Melodyne, where changing the algorithm loses all edits ([DOC](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)).

---

## Workflow 8. Distinguishing overlapping voices in the same register

### Intention
Two lines share a register: alto and tenor crossing, two violins in unison, a melody doubled at the unison by another instrument. The musician must decide, note by note where necessary, which line each note belongs to. Sometimes the right answer is "both": a unison doubling is one MIDI note claimed by two parts. The repo's own docs say "overlapping identical unisons and ambiguous pattern matches still require musician judgment" [doc reconstruction-workspace.md:91-96].

### Information required
- Both lines' ownership visible at once, including on selected notes.
- Line continuity before and after the crossing.
- Stacked notes: two notes at the same pitch and time must be reachable one by one.
- Where the number of simultaneous voices changes. Chew and Wu's contig approach places errors at those boundaries ([2005](https://doi.org/10.1007/978-3-540-31807-1_1)) [algorithm, (K)].
- Each reading heard alone and in context.

### Today in the app
1. Switch to "All tracks" to make owned notes selectable.
2. **Selecting a note paints it white, hiding its owner.** To check the owner, hover it or deselect it [code DX:116-133].
3. Stacked unisons: the selected note is drawn last, and there is no click-through or cycle gesture. Double-click deliberately swallows the repeat click so it does not "also extract a unison underneath" [code ER:296-322].
4. To move one note to the other line: select it, change the **global destination** (`[`, `]` or a digit), press X, and change the destination back [code EW:594-612, 823-839]. The destination is a sticky argument of X, R, M, S and Accept [doc audit Q1 inferences].
5. To hear each line: solo its lane in the arrangement. This resets Listen-to [code EW:850-856].
6. There is no voice-lane view in the reconstruction roll. The separation editor has one [doc audit Q4].

### Proposed
1. Toggle the **voice-lane view** for the selected band. The roll splits into one lane per owner on the same time axis, with crossings drawn as connecting lines (see 09). Toggle back to the shared roll.
2. The selection outline keeps owner hues visible in both views.
3. **A click gesture cycles through stacked notes** at the pointer. MuseScore uses Ctrl+click for this ([DOC](https://handbook.musescore.org/basics/selecting-elements)), but in 05's modifier table Ctrl+click toggles, so this needs its own binding (an open decision).
4. Commit a note to owner n with that owner's digit. **No destination change.** A "claim by both" action marks a unison doubling.
5. Where local re-solve had two close readings, a coarse **"2 readings" band** marks the region. Hold-to-hear reading A, then B. Pick one, and its notes are locked.
6. Lock the confirmed notes on both lines and re-solve the next region locally.

### Complexity (estimates; 4 bars, about 40 notes, 8 ambiguous notes in about 3 regions)

| | Today | Proposed |
|---|---|---|
| Distinct operations | about 5 per ambiguous note | about 3 per region |
| Pointer actions | about 20 | about 3 |
| Keystrokes | about 30 | about 12 |
| Decisions | about 16 | about 6 |
| Context switches | 3: arrangement lanes for solo, the global destination state, the hover readout | 0 |
| Rough time, excluding listening | about 50 s | about 14 s |

### Alternatives compared

| Approach | What it looks like here | Wins when | Fails when |
|---|---|---|---|
| Manual (select and commit) | Click, cycle, commit to owner | A few ambiguous notes | Long crossing passages |
| Filter | "Same pitch and onset as a note of another owner" finds unisons | Finding all unison stacks at once | It finds them; it cannot decide them |
| Automatic | Whole-piece separation decides | Clear register separation | Equal-range counterpoint: **50–68%** in V3 [research v3/01] |
| **Steerable (alternatives in context)** | Region-scoped re-solve offers 2 readings to audition; pick one; lock | Crossings and unisons, where the musician's ear decides | When there are more than 2–3 plausible readings; then fall back to manual |

Cococo's "multiple alternatives", auditioned in context with reverting always possible, was one of the steering tools in the study that raised controllability and trust ([Louie et al. 2020](https://youralien.github.io/files/cococo_chi2020_copy.pdf)) [E, novices]. **Recommendation:** commit-to-owner without a destination change, ownership-visible selection, stacked-note cycling and the voice-lane toggle first (Our judgement, supported by the CDN juxtaposability argument ([Nash 2015](https://uwe-repository.worktribe.com/OutputFile/834139)) [F]). Region alternatives second (Moderate: Cococo; Needs user testing in this domain).

### Context switches removed
The destination round trip for every reassignment, soloing through the arrangement, and hover-to-read-owner.

### Computational assistance, and where not to use it
Useful: finding where the voice count changes, and offering two readings. **Do not** hide ambiguity behind a single forced answer: Horvitz's principle is to scope precision to uncertainty ([Horvitz 1999](https://doi.org/10.1145/302979.303030)) [F]. **Do not** show per-note percentages. Use a coarse regional marker linked to an action.

### Verification
- **By ear:** hold-to-hear each line; A/B the readings; the context blend.
- **By eye:** the voice-lane view with crossings drawn; locks on confirmed notes.

### Risks
- "Claim by both" complicates export (one note in two tracks). Generate the duplicate only at export, and say so in the export summary.
- The lane view can hide relationships the shared roll shows (CDN hidden dependencies). Keep it a toggle, not a separate editor.

---

## Workflow 9. Comparing MIDI against an original audio recording

### Intention
The musician wants to check, passage by passage, that the MIDI says what the recording plays: right notes, right octave, nothing extra, nothing missing. They want to do this by ear first and by eye where the ear is unsure.

### Information required
- The recording on the same timeline as the notes.
- A spectrogram under the roll, with the selected note's partials marked as shared or not shared with other sounding notes [research transcription-refinement 01].
- A balance from MIDI only to recording only, and a quick toggle between them (Tony sonifies notes "alone or alongside the original" ([arXiv 2111.03895](https://arxiv.org/pdf/2111.03895)) [DOC, secondary]; Melodyne's context fader).
- A loop region and slow-down at pitch.

### Today in the app
**Not possible in the app.** There is no audio in the workspace; W4 plans a waveform pane, not a spectrogram [doc DEVELOPMENT-ROADMAP.md:26-29; doc audit Q5 gaps]. "Listen to: Original" plays the imported MIDI, not a recording [code XV:65-138; INF that no audio path exists]. There is no loop [doc part-extraction.md:241-242]. The comparison happens in another application (a DAW or Melodyne): export or switch, find the position, play both, return, find the position again.

### Proposed
1. Toggle the **spectrogram pane** under the roll, on the same time axis and zoom.
2. Drag on the ruler to set a loop region.
3. Use the **MIDI ↔ recording balance**, or a switch key to flip between them at the same position.
4. Select or arrow-step notes. Each selected note's harmonic series is marked on the spectrogram, with shared partials distinguished from unshared ones (see 09).
5. Slow down at pitch for dense passages.
6. Tag suspect notes with `T` while listening (Workflow 3), and fix them with the content edits of Workflow 7.

### Complexity (estimates; one 4-bar passage)

| | Today | Proposed |
|---|---|---|
| Distinct operations | about 8, across two applications | about 5 |
| Pointer actions | about 6 | 1–2 |
| Keystrokes | about 6 | about 6 |
| Context switches | **at least 2 application switches, plus re-finding the position each way** | 0 |
| Rough time, excluding listening | about 10–15 s per passage after the first; the first alignment costs more [estimate] | about 5 s |

### Alternatives compared

| Approach | What it looks like here | Wins when | Fails when |
|---|---|---|---|
| **Manual comparison with good tools** | Spectrogram plus partials plus balance plus loop | Always; it is the core check | Dense polyphony at speed: slow-down helps |
| Waveform only (W4's plan) | Amplitude envelope under the roll | Finding onsets and sections | Pitch: a waveform shows nothing about which notes sound [INF] |
| Automatic re-transcription | Re-run audio-to-MIDI on the region | Upstream parameter problems (practitioners report NeuralNote needs tweaking ([KVR](https://www.kvraudio.com/forum/viewtopic.php?p=8987277))) [PR] | It replaces the musician's corrections unless they are kept as operations on note ids |
| Steerable (named pitch, review queue limited to two decisions, may be empty, says "can't tell") | As the acoustic research proposes [research transcription-refinement 01] | Audible missing notes | Before the Melodyne error rate is known |

**Recommendation: a spectrogram, not only a waveform, under the roll, with the selected note's partials and a MIDI ↔ recording balance. This is the smallest credible audio feature, as Dave's acoustic research already concluded (Strong within that research; Moderate from Tony and Melodyne precedent).** Challenge to the W4 plan: a waveform answers "where", but this workflow asks "which pitch".

### Context switches removed
All application switches, and re-finding the position on each switch.

### Computational assistance, and where not to use it
Useful: partial marking, snapping to spectral peaks when dragging a note's pitch or onset (Audacity's snap-to-peaks ([DOC](https://manual.audacityteam.org/man/spectral_selection.html))), and named-pitch candidates. **Do not** re-transcribe a region over existing corrections. **Do not** present a queue that cannot say "can't tell".

### Verification
- **By ear:** the balance sweep and switch at the same position, in a loop, slowed if needed.
- **By eye:** partial marks lining up (or not) with energy in the spectrogram.

### Risks
- Spectrogram rendering cost at long durations and high DPI. Render tiles progressively and never block the roll.
- Alignment errors between audio and MIDI make everything look wrong. Show an explicit offset control.

---

## Workflow 10. Reconstructing a complex composition over several editing sessions

### Intention
A full piece, perhaps several thousand notes and six to ten parts, takes several sittings. The musician wants to stop at any point, come back days later, and know at once what is done, what is left, what they were doubting, and how to get back to where they were. They also want to try a different reading of a section without losing the current one.

### Information required
- Progress: unassigned notes in total and per region, **including hidden ones**.
- Which regions have been reviewed (heard through and judged) and which have not.
- The musician's own notes and doubts, anchored to bars.
- Where they stopped: view, selection, and what they were listening to.
- Checkpoints and alternative readings with names.

### Today in the app
- **Persisted in the session:** the document (ownership and tracks), workspace settings (visibility, destination, muted lanes, arrangement height, Include unassigned) [code extractionSettings.ts:37-57; sessionFile.ts:81, 711-726], and named snapshots [code App.tsx:2327-2358].
- **Not persisted:** selection, solo, listening mode, audition mode, pattern results and rejections [code EW:205-309]. Undo history is **intentionally not persisted** ("Named snapshots are the durable restore mechanism") [code sessionFile.ts:54-57].
- **View on reopening:** the per-visit view cache is keyed by a workspace key that increments on session open, so the view does not come back after reopening a session [code EW:104-109, 190-203; App.tsx:448-451] [INF from the keying].
- **Snapshots exist but are out of reach here.** They include extraction state [code App.tsx:2327-2358], but the snapshot panel is rendered only in the separation editor. The reconstruction workspace returns early with its own shell [code App.tsx:3574-3580 vs 5877-5894].
- **Progress readout exists:** "x of y notes extracted (p%) · r remaining" [code EW:1462-1472].
- **Missing:** reviewed regions, annotations, a resume cue.
- **Autosave exists:** "Autosaved HH:MM" after about 5 s idle [doc MANUAL_TEST_CASES.md:483]. This is the only "5 seconds" in the repo, and it is unrelated to Dave's duration-filter report.

**Resume sequence today:**
1. Open the session.
2. Find where you were: switch to the Unassigned view, fit the piece, scan the arrangement or overview.
3. Recall what was decided, which nothing records.
4. Reselect the working set.

### Proposed
See the "Over sessions" section below for the state design. The resume sequence becomes:
1. Open the session. The view, the last selection (as a named selection, "Where I stopped"), and a "where was I" marker are restored. Altmann and Trafton's goal-memory model predicts that resumption depends on cues present at the moment of interruption (cited in the notes as [F], unverified this session).
2. Press "next unreviewed region" to jump to the first region not yet marked reviewed.
3. Open the notes list for doubts left last time.

### Complexity (estimates; resume after a break)

| | Today | Proposed |
|---|---|---|
| Distinct operations | about 6 | about 3 |
| Pointer actions | about 5 | about 2 |
| Keystrokes | about 2 | about 1 |
| Decisions | about 4, plus unbounded recall | about 1 |
| Context switches | 2: overview scan, separation editor for snapshots | 0 |
| Rough time, excluding listening | about 12 s plus the time to remember | about 4 s |

---

## Over sessions: session state, progress, annotations, checkpoints

### What should persist, and what should not

| State | Today | Proposed | Why |
|---|---|---|---|
| Ownership (claims on note ids) | Persisted [code] | Persisted | It is the work |
| Locks / confirmed notes | No such state | **Persisted** | Batch and re-solve operations must respect them across sessions (Melodyne's Quantize macro skips manually fine-tuned notes by default ([DOC](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_MacroTiming?env=logic))) |
| Musician assertions (key regions, phrase marks) | No such state | **Persisted** | Highest-leverage input in Dave's own research [research symbolic 01] |
| Named selections (frozen and live) | No such state | **Persisted** | Working sets ("Short notes", "Motif A") outlive one sitting |
| Current selection | Not persisted; lost on leaving the workspace [code EW:205-206] | Persisted as "Where I stopped" | Resume cue |
| View (time, pitch, zoom) | Per-visit cache only, not restored after reopening [code; INF] | Persisted | Spatial memory |
| Listening filters (solo selection, exclude) | Not persisted [code] | **Not persisted** | Temporary by design: "Selection auditioning is a transient listening filter, never document state" [doc DECISIONS.md]. Reopening with a forgotten filter on would mislead |
| Mute and solo of parts | Mute persisted, **solo not** [code] | Both persisted, or neither, with a visible indicator | Today's asymmetry makes a reopened session sound different in a surprising direction [doc audit Q2 inferences] |
| Pattern results | Not persisted; rejections lost on re-search [code] | Accepted results as named selections; **rejections persisted as constraints** | V3: "Corrections are constraints" [research v3/08] |
| Undo history | Not persisted, intentionally [code sessionFile.ts:54-57] | Not persisted, but **labelled** within a session, with checkpoints as the durable layer | Agree with Dave's decision; labels make the in-session history readable |
| Checkpoints (named snapshots) | Exist, include extraction, **reachable only from the separation editor** [code App.tsx] | Reachable from the reconstruction workspace; auto-checkpoint before any batch or re-solve | Lightroom's three tiers: history, snapshots, virtual copies ([PR](https://lightroomkillertips.com/virtual-copies-and-snapshots-and-history-oh-my/)) |
| Variants of a region | No | Named alternative readings per region, with an A/B key | Terry et al.: unlabelled variations confused users; labels were added ([CHI 2004](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p711.pdf)) [E, N = 3]. Kery et al.: 72% duplicate files to keep alternatives when tools lack variants ([CHI 2017](https://scispace.com/pdf/variolite-supporting-exploratory-programming-by-data-36bj8vdcef.pdf)) [E] |
| Reviewed regions | No | **Persisted**, set by the musician | See below |
| Annotations | No | **Persisted**, anchored to bars or note ids | See below |

### Progress tracking: counts that cannot lie
Three measures, all always visible in the overview strip (see 09, wireframe g):
- **Unassigned count, including hidden notes.** The Sibelius decondensing review warns that filters "can hide material by mistake" ([Scoring Notes](https://www.scoringnotes.com/reviews/sibelius-2025-2/)) [PR]. Today the selection is silently pruned when the view changes [code EW:226-240]. The count must never depend on the view. Show "312 unassigned (48 hidden by the current view)".
- **Unassigned density per bar** as a greyscale strip, so the musician sees where the remaining work is, not only how much.
- **Reviewed regions**, marked explicitly by the musician (select a range, press "mark reviewed"). Separately, and quieter, show **listened-through coverage**: regions the musician has played while a given part was audible. The mixed-initiative notes recommend tracking review coverage so that "no flag" is not read as "verified" (Kandel et al.'s Profiler is cited there as precedent, (K)) [S].

Do not compute a single "percent done" from ownership alone. A piece can be 100% assigned and 0% reviewed. **Recommendation: unassigned count including hidden notes, density strip, explicit reviewed marks and quieter coverage (Moderate for coverage, from the automation-bias literature; Our judgement for the form).**

### Notes and annotations
Secondary notation: free notes the algorithm ignores ("check bar 41, maybe a hidden inner voice"), anchored to a bar range or a set of note ids. Both Nash's heuristics and Garcia et al.'s composer studies stress support for informal, personal annotation ([Oxford Handbook chapter](https://uwe-repository.worktribe.com/OutputFile/817284); [PaperComposer](https://eprints-gro.gold.ac.uk/17308/1/p1-garcia.pdf)) [F, small-N qualitative]. Notes show as small pins in the overview. An open/closed state lets the musician clear a doubt without deleting it. Flags dropped while listening (Workflow 3) are a kind of note. **Recommendation (Our judgement, Moderate support from secondary-notation theory):** pins in the overview, a short list in the inspector, keyboard jump to next open note.

### Checkpoints and variants
- **Checkpoints** are named, whole-document snapshots. The code already has them, including extraction state; they need to be reachable in the reconstruction workspace. Make an automatic checkpoint before every batch accept and every re-solve, named after the operation, so that a large change can be compared and reverted as a unit.
- **Variants** are alternative readings of one region ("bars 33–48 as SATB" against "as melody plus accompaniment"), toggled with one key at the same playback position. Terry et al. and Kery et al. show that people keep alternatives by ad hoc copying when tools do not support them. Today the equivalent is duplicating the session file.
- **Recommendation:** expose existing snapshots in the reconstruction workspace (Our judgement, low cost). Add region variants with A/B (Moderate: small-N studies; Needs user testing in music).

### Labelled history inside a session
The undo stack is one unlabelled snapshot stack, shared with the separation editor, 500 steps deep [code editorHistory.ts:16-70; App.tsx:2309-2326]. Labelled entries ("Assign 14 notes to Bass", "Join 3 fragments at C4, bar 12") make undo readable. Restoring the selection on undo makes it cheap to retry. Keeping track cosmetics (rename, recolour, reorder) off the musical stack keeps steps meaningful. Adding labels is cheap. Splitting history by scope gets harder with every new command family [doc audit Q3 inferences]. **Recommendation: labels and selection-restore now (Our judgement; Moderate support from Kulesza et al.'s "be reversible, always honour user feedback" ([IUI 2015](https://openaccess.city.ac.uk/id/eprint/13819/1/paper326.pdf)) [E, N = 77]).**

---

## Which primitives recur, and therefore which to make fastest

● = central to the workflow's proposed sequence; ○ = used sometimes.

| Primitive | W1 | W2 | W3 | W4 | W5 | W6 | W7 | W8 | W9 | W10 | ● | ● + ○ |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Hold-to-hear (selection or proposal) | ● | ● | ● | ● | ● | ● | ○ | ● | ○ | | 8 | 10 |
| Set algebra (add / subtract / intersect) on every selector | ● | ● | ● | ○ | ● | ○ | ○ | ○ | | | 4 | 8 |
| Commit to owner (one key, no destination change) | ● | ○ | | ● | ● | ○ | | ● | | | 4 | 6 |
| Selection survives commit and undo; selection history | ● | ○ | ○ | ○ | ○ | ○ | ○ | ○ | | ● | 2 | 9 |
| Context blend / exclude selection | ○ | ● | ○ | ● | ● | ○ | | ● | ● | | 5 | 8 |
| Arrow-step with blip | | | ● | ○ | | ○ | ● | ○ | ● | | 3 | 6 |
| Duration filter (musical bins) | ● | ○ | ● | | ● | | ○ | | | | 3 | 5 |
| Pitch fence on the gutter | ○ | ● | | | ● | | | ○ | | | 2 | 4 |
| Ownership-visible selection (outline, not white fill) | ● | ● | | ○ | ○ | | | ● | | | 3 | 5 |
| Labelled undo with selection restore | ○ | ○ | ○ | ● | ● | ○ | ● | ○ | | ● | 4 | 10 |
| Lock / pin confirmed notes | | | | ● | ○ | | ○ | ● | | ● | 3 | 5 |
| Review keys (next, skip, accept, accept-all-confident) | | | ○ | | ● | ● | ● | ○ | | ○ | 3 | 6 |
| Named selections | ● | | ○ | | ○ | ● | | | | ● | 3 | 5 |
| Chord rank / "in chord" predicate | ○ | | | ● | ○ | | | | | | 1 | 3 |
| Metric-position predicate | | | | | ● | | | | | | 1 | 1 |
| Velocity facet | ○ | ○ | ● | | | | | | | | 1 | 3 |
| Local re-solve with diff | | | | ● | ○ | | | ● | | | 2 | 3 |
| Find similar (calibrated groups) | | | | | ○ | ● | | | | | 1 | 2 |
| A/B alternative (seed/hit, before/after, readings, variants) | | ○ | ● | | | ● | ● | ● | ● | ○ | 5 | 7 |
| Loop region | | ○ | ● | | | | ○ | | ● | | 2 | 4 |
| Content edit (pitch, onset, length, join), modeless | | ○ | ● | | | | ● | | ○ | | 2 | 4 |
| Key assertion and pitch-class lens | | | ● | | | | | | | ○ | 1 | 2 |
| Voice-lane view toggle | | | | ○ | ○ | | | ● | | | 1 | 3 |
| Spectrogram with selected-note partials, MIDI ↔ recording balance | | ○ | ○ | | | | ○ | | ● | | 1 | 4 |
| Flag while listening / annotation | | | ● | | | | | | ○ | ● | 2 | 3 |
| Reviewed-region mark, coverage | | | | | | | | | | ● | 1 | 1 |
| Checkpoint / variant | | | | ○ | | | | ○ | | ● | 1 | 3 |

**What the table says.**
- **Make these fastest: one key, no dialog, sub-100 ms feedback.**
  - **Hold-to-hear and the other listening controls** appear in almost every workflow. They must start within tens of milliseconds and leave no state behind. This is the clearest translation of Nash's edit–audition cadence (Strong evidence for frequent audition; Needs user testing for the quasimode form).
  - **Set algebra on every selector** recurs in most workflows (Strong evidence that the Photoshop/SpectraLayers convention is established [DOC]; Moderate for the speed benefit, from dynamic queries).
  - **Commit to owner without a destination change** (Our judgement, supported by the mode-error evidence).
  - **A selection that survives commits and is restored by undo** (Our judgement; supported by Kakoune/Helix selection-first models [DOC] and Kulesza's reversibility principle).
  - **Labelled undo** (Our judgement).
- **Second tier: one key or one inspector control.** Duration filter, pitch fence, ownership-visible selection, review keys, locks, named selections, A/B.
- **Specialised but high value where they apply.** Spectrogram and partials (W9, and through it W7), key assertion (W3), voice-lane view (W8), local re-solve (W4, W8).
- **What the table does not justify.** More special-purpose verbs. The recurring cost is in composing and hearing, not in missing verbs. This agrees with the agreed synthesis: the lever is composability and instant audible feedback, not more primitives as such.

**Recurring context switches today, by cost.** In descending order of the time they waste across the ten workflows:
1. The workspace switch for any content edit (W3, W7).
2. Mouse-only pattern review with view jumps (W5, W6).
3. Destination round trips before a single reassignment (W4, W8).
4. Re-selecting after a verb clears the selection (W1, W2, W5).
5. Renaming tracks through the arrangement lanes (W1, W5).
6. Latched listening modes and Listen-to resets (W1, W2, W8).

Each has a specific fix above. None needs new automation.

## What could not be established
- No timing, gesture or error data exist for any of these workflows in the app. Every number above is an estimate built from the audit, and the KLM operator values are unverified prior knowledge. The first test should be Dave timing himself on Workflows 1, 4 and 5 today, which the commercial research already named as the cheapest falsifier [research midi-reconstruction-commercial].
- No user study of voice-separation or MIDI-reconstruction editors was found. Implications are transferred from trackers, text and image editors, data visualisation and clinical annotation.
- Melodyne error rates on Dave's material are unknown, so the share of time spent on content correction (W3, W7, W9) compared with ownership (W1, W4, W5, W8) is unknown.
- The musical-unit binning, the gutter fence, hold-to-hear latency and the region-alternative display are untested designs.
