# Part VII. Steer, don't approve: human-guided musical intelligence

The evidence points one way for nearly every analytical capability this editor could offer: give the musician a control that steers or constrains the algorithm, and let them verify the result by ear in context, rather than handing them a verdict to accept or reject. Fully automatic application is safe only where the computation is a plain fact (an onset tolerance, a duration, a count of sounding notes) and dangerous wherever it is a guess. Advisory suggest-and-accept is defensible only when results are calibrated, sparse, batched by confidence and editable. Three experimental findings carry the argument. Experts given pre-populated suggestions accepted wrong ones and took less initiative (Levy et al. 2021, N = 18). Explanations raised acceptance whether or not the AI was right (Bansal et al. 2021, about 1,626 participants). Steering tools raised controllability from 3.5 to 5.9 on a 7-point scale with no extra effort (Louie et al. 2020, N = 21). Dave's own simulations agree. Scoping a re-solve and treating corrections as hard constraints cut disturbed correct notes from a median of 162 to 50, and five-note seeds with chance calibration took motif precision from 46% to 94%. Musician-confirmed key regions did more for precision than any algorithm tried. For that reason this part recommends a different first assisted feature from V4's suspicious-notes queue. Build musician-held filters and chord-rank selection first, then bring E2 up to V3's own specification, then add confirmed key regions, then locks with region-scoped re-solve. Suspicious-note markers come later and in context. The queue is not wrong: its measured precision (86.8%, at most five per section, allowed to be empty) is unusually honest, and expectation-setting research gives it some support. It is simply not the highest-leverage place to start. None of these studies tested music editing by experts, so every recommendation here needs Dave's own timing and listening tests before it is treated as settled.

**Labels.** Literature: [E] empirical, [F] framework, [S] speculative or our recommendation. Software: [DOC], [SRC], [PR], [INF]; nothing in any third-party app was run. App: [code] path:line, [doc] repo docs, [research] earlier archives in /mnt/project-files (V3 and V4 figures are simulated or computed on corrupted material, not measured with musicians). **(unverified this session)** marks prior-knowledge citations whose numbers were not re-checked. Strength: Strong evidence / Moderate / Needs user testing / Our judgement. Code paths are relative to the repo root at feat/selection-audition @48f1736; `EW` = `src/features/extraction/ExtractionWorkspace.tsx`, `KC` = `src/app/keyboard/keyboardCommands.ts`, `XV` = `src/features/extraction/extractionView.ts`, `ER` = `src/features/extraction/ExtractionRoll.tsx`. The principles referred to by number are in 06-design-principles.md.

---

## Three ways to put an algorithm in front of a musician

| Style | What the musician sees | What the musician holds | When it is right |
|---|---|---|---|
| **A. Fully automatic** | The result, already applied | Undo | The computation is a fact, not a judgement, and is cheap to reverse |
| **B. Advisory (suggest / accept)** | Proposals to accept or reject | Accept, reject, sometimes "accept all" | Proposals are calibrated, sparse, grouped by confidence, and accepting part of one is possible |
| **C. Directly manipulable (filter / steer / constrain)** | A live result that responds to the musician's control | A slider, a seed, a lock, a region, a confirmed key | The algorithm's output depends on a judgement the musician is better placed to make |

What the literature says about each style:

- **A is fragile wherever the algorithm guesses.** Melodyne re-analysis discards all prior note edits [DOC] ([Celemony](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live)). Users of Final Cut Pro's magnetic timeline distrust "an interface that is trying to anticipate where I want things" [PR] ([Creative COW](https://creativecow.net/forums/thread/magnetic-timeline-opinion-poll/)). Dorico's Explode is criticised for inconsistent results on condensed or two-voice material [PR, 2025] ([Steinberg forum](https://forums.steinberg.net/t/how-smart-is-explode/986668.md)). In V4, DAW-style automatic clean-up lowered note F1 from 0.786 to 0.644 [research] `/mnt/project-files/midi-voice-research/v4/01-executive-summary.md:7-70`.
- **B invites over-reliance and omission.**
  - Pre-populated suggestions: experts accepted improper ones and added less themselves [E, N = 18 clinicians, abstract-level] ([Levy et al. 2021](https://arxiv.org/abs/2103.04725)).
  - Flag lists: unflagged errors go unchecked [F, unverified this session] ([Parasuraman & Manzey 2010](https://doi.org/10.1177/0018720810376055)).
  - False alarms: they lead to disuse [F, unverified this session] ([Parasuraman & Riley 1997](https://doi.org/10.1518/001872097778543886)).
  - Redeeming conditions: confidence-only display gave better-than-either team performance (Beer task: team 0.89, human 0.82, AI 0.84) [E] ([Bansal et al. 2021](https://doi.org/10.1145/3411764.3445717)), and a high-recall assistant was more acceptable than a high-precision one at equal accuracy, especially with expectation-setting designs [E, unverified this session] ([Kocielnik et al. 2019](https://doi.org/10.1145/3290605.3300641)).
- **C has the most consistent support.**
  - Modifiable output: people adopt imperfect algorithms far more when they can modify the output [E, unverified this session] ([Dietvorst et al. 2018](https://doi.org/10.1287/mnsc.2016.2643)).
  - Steering in music: Cococo's voice lanes, sliders and alternatives raised controllability, ownership and trust without raising effort [E, N = 21 novices] ([Louie et al. 2020](https://doi.org/10.1145/3313831.3376739)).
  - Refining similarity search: refine-by-region and refine-by-example raised trust and utility for pathologists [E, unverified this session] ([Cai et al. 2019](https://doi.org/10.1145/3290605.3300234)).
  - Live filters: dynamic-query sliders beat form or natural-language querying in two N = 18 studies [E] ([Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf)).
  - The closest editing precedents: ISSE (paint to steer separation, listen, undo) [E, study details unverified] ([Bryan et al. 2014](https://doi.org/10.1145/2556288.2557253)) and Tony (correct an automatic draft with sound) [DOC] ([sonicvisualiser.org/tony](https://sonicvisualiser.org/tony)) both follow this pattern.

The styles are not exclusive. The recurring best answer is **C with an advisory default**: the control starts at the algorithm's best guess (a suggested threshold, an estimated key, a proposed split), which the musician moves or confirms.

---

## Capability by capability

### Summary

| Capability | Recommended style | Control the musician holds | Verified by ear as | Main failure mode | Strength |
|---|---|---|---|---|---|
| Duration and pitch filters | C, with suggested threshold | Range sliders, pitch fence, velocity floor | Selection only / remainder, live while dragging | Exact-tick durations on performed MIDI | Strong evidence (dynamic queries) |
| Onset simultaneity (chords) | C | Onset tolerance; chord rank (top, bottom, nth) | Hear the picked line alone, then in context | Rolled or smeared onsets; sustained notes | Moderate (practitioner demand) |
| Rhythmic similarity | C inside find-similar | Seed, "same rhythm" criterion, tolerance | Seed then match, A/B | Chance matches from short seeds | Needs user testing |
| Melodic continuity | C (seed and grow) | Seed note, step key, stop | Each step sounds; line alone and in context | Crossings, unisons, interleaved lines | Moderate (V3 simulation) |
| Harmonic membership | C, with estimated key as draft | Confirmed key regions | Chord tones vs non-chord tones in context | A silently wrong key poisons every query | Strong evidence (prior research, simulated) |
| Repeated motifs | B made steerable | Seed of at least 5 notes, variation filters, partial toggles | Seed vs match, alone then in context | Floods of chance matches; over-trust in "Confident" | Strong evidence (V3, simulated) |
| Voice-leading relationships | C, as constraints shown before enforced | Per-part range, monophony, max leap | Part alone; violations highlighted while playing | Counterpoint rules misapplied to arrangements | Our judgement |
| Local density | A for display, C for thinning | Density thresholds; non-destructive thinning | Thinned vs full, A/B | Thinned notes forgotten | Moderate |
| Anomaly detection | B, as in-context markers, later | Section scope; "not a problem" memory | With vs without the note | Omission bias; alert fatigue | Moderate (V4 precision, untested with users) |
| Confidence-based review | B/C hybrid, region-level | "Next ambiguous region"; coverage marks | The region, then its alternative | Unflagged read as verified | Moderate |
| User-guided refinement of separation | C | Locks, pinned fragments, region, part profile | Before vs after the re-solve, diff highlighted | Local edits with global effects | Strong evidence (V3 simulation + ISSE/Cococo) |

### 1. Duration and pitch filters

**What it computes.** Which notes in the selection or piece fall inside a duration, pitch or velocity range. This is a fact, not a judgement, except for the suggested threshold.

| Style | What it would look like | Verdict |
|---|---|---|
| A | "Remove short notes" applied to the piece | Reject. Short notes in audio-derived MIDI are sometimes artefacts and sometimes ornaments, and only the musician can tell. |
| B | "These 40 notes look like artefacts. Accept?" | Weak. It turns a fact into a verdict. |
| C | A live range slider over a duration histogram, with the suggested split as the default | **Recommended** |

**Control.** Range sliders for duration and velocity, and a pitch "fence" dragged on the keyboard ruler, each acting as a selector (with the usual add, subtract and intersect modifiers) or as a non-destructive view filter. The current split-by-length strip is the right seed: it suggests the upper side of the widest ratio gap between adjacent durations [code] `src/features/extraction/lengthSplit.ts:8-43`, and Dave reports that using it took about five seconds on his own test material (his brief; there is no timing data in the repo).

**Shown and verified by ear.** The selection updates while the slider moves (tight coupling, under 100 ms). Holding the hear-selection key while dragging plays only the notes currently inside the range; the hear-remainder key plays what would stay. The count of notes on each side is always shown.

**Failure modes.**
- Durations are compared as exact ticks with no tolerance, and the histogram has one bar per distinct tick length [code] `lengthSplit.ts:8-43`; `src/features/extraction/LengthSplitStrip.tsx:17-75`. Humanised Melodyne or Basic Pitch durations could produce dozens of near-identical bars and an unusable slider [INF, untested]. Bin durations into musical values with a tolerance.
- V4 found durations to be the worst-transcribed attribute [research], so a duration filter on audio-derived MIDI is a coarse tool. Practitioners also distrust audio-to-MIDI velocity [PR] ([KVR thread](https://www.kvraudio.com/forum/viewtopic.php?p=8987277)).
- Notes filtered out of view can be forgotten (principle 5). Show the hidden count.

**Evidence.** Dynamic queries were faster than natural-language or paper interfaces in 4 of 5 tasks, for example 58.8 s against 189.9 s, and more satisfying (QUIS 110 against 68 and 84) [E, N = 18] ([Williamson & Shneiderman 1992](https://www.cs.umd.edu/users/ben/papers/Williamson1992dynamic.pdf)). Practitioners clean audio-to-MIDI output by trimming a pitch range from the top or bottom and then picking good notes by playback, which they call "a lot of work" [PR] ([KVR thread](https://www.kvraudio.com/forum/viewtopic.php?p=8889017)). The commercial research named a non-destructive length and velocity density view as the one small unbuilt piece worth building [research] `/mnt/project-files/midi-reconstruction-commercial/01-executive-summary.md:15-17`. Rule-based Select Notes dialogs exist in Studio Pro, Pro Tools and Logic [DOC]. **Strength: Strong evidence** for the style; the musical transfer is inferred.

### 2. Onset simultaneity (what counts as a chord)

**What it computes.** Which notes sound together, and each note's rank within its chord (top, bottom, second from top). In clean MIDI this is a fact; in audio-derived MIDI it depends on a tolerance.

| Style | What it would look like | Verdict |
|---|---|---|
| A | A hidden fixed tolerance decides chords | Reject as the only option. Cubase users report inconsistent top-note results and a four-note chord limit [PR]. |
| B | "Is this a chord?" per cluster | Reject. Too many questions. |
| C | Visible tolerance; chord-rank selectors; counted notes highlighted | **Recommended** |

**Control.** An onset tolerance in musical terms (a fraction of a beat, or milliseconds where there is no reliable tempo), shown as a small bracket on the ruler. Chord-rank selectors: top note, bottom note, nth from top or bottom, with "sustained across this onset" included or excluded. The app already computes a tolerance for double-click chord selection from `chordToleranceTicks(ppq)` [code] ER:296-322; the gap is that it is fixed and invisible.

**Shown and verified by ear.** Before the command is applied, the notes counted as each chord get a light bracket. After selecting "top notes", the musician hears that line alone, then the remainder. A wrong chord definition is usually audible at once as a jagged line.

**Failure modes.** Rolled or arpeggiated chords exceed any small tolerance. Notes held across later onsets belong musically to the chord but start earlier. A tolerance wide enough for smeared audio-derived onsets may merge a fast melody note into the next chord. Expose the tolerance; do not tune it invisibly.

**Evidence.** Inability to select chord top or bottom notes reliably is the most repeated complaint found: at least four independent Cubase posters from 2021 to 2024, a Logical Editor approach limited to four-note chords, and workarounds called "inelegant" [PR] ([2021](https://forums.steinberg.net/t/no-selection-of-top-note-really/713998); [2023](https://forums.steinberg.net/t/still-no-way-to-select-top-note-in-chord-with-more-than-four-notes-as-of-12-0-70/871888)). The same need appears in MuseScore threads [PR, titles only]. Logic's Select Highest/Lowest Notes, paired with Cut to move a bass line into its own region, is documented in the 9.1.6 manual only [DOC] ([Apple](https://help.apple.com/logicpro/mac/9.1.6/en/logicpro/usermanual/chapter_23_section_4.html)). Dorico filters by "position in chords" [DOC]. Voice-separation errors concentrate where the number of simultaneous voices changes [F, unverified this session] ([Chew & Wu 2005](https://doi.org/10.1007/978-3-540-31807-1_1)). **Strength: Moderate** (strong, repeated practitioner demand; no study of the solution).

### 3. Rhythmic similarity

**What it computes.** Passages whose onset pattern resembles a seed, regardless of pitch. E2's "Allow timing and rhythm variation" is the current default variation [code] `src/features/extraction/PatternPanel.tsx:54-170`, but rhythm alone is not a separate criterion.

| Style | What it would look like | Verdict |
|---|---|---|
| A | Auto-tag rhythmic repeats | Reject. Rhythmic matches are very common by chance in metrical music [INF]. |
| B | A ranked list of rhythm matches | Acceptable only with abstention and calibration (see repeated motifs). |
| C | "Same rhythm" as one named criterion in find-similar, with a tolerance, on a seed the musician sets | **Recommended** |

**Control.** The seed, a "match rhythm" criterion that can be combined with or separated from pitch contour, and an onset tolerance. Blender's Select Similar is a menu of named criteria, not one opaque score [SRC] ([blender_default.py](https://raw.githubusercontent.com/blender/blender/main/scripts/presets/keyconfig/keymap_data/blender_default.py), l.5670); SpectraLayers uses separate Match Tonal, Transient, Noise and Power checkboxes [DOC] ([Steinberg](https://download.steinberg.net/downloads_software/SpectraLayers_8/help/Pro/_selecting_similar_patterns.html)).

**Shown and verified by ear.** Hits are marked on an overview strip and in the roll. Each can be heard as seed then match. Because pitch is ignored, playing the match with a click or neutral timbre makes the rhythmic comparison easier [S].

**Failure modes.** Short rhythmic seeds match everywhere by chance. Onsets in audio-derived MIDI are smeared. Durations are unreliable [research V4], so rhythm should be defined by onset intervals, not note lengths [INF].

**Evidence.** No study of rhythmic similarity search interfaces was found. The general rules from V3 apply: three-note selections return mostly chance matches, and abstention is better than weak suggestions [research] `v3/01-executive-summary.md:15-31`. The symbolic-engine study recommends abstaining "when expected chance hits exceed about one per piece" [research] `/mnt/project-files/symbolic-music-engine-research/07-query-composition.md:109-122`. **Strength: Needs user testing.**

### 4. Melodic continuity

**What it computes.** Which notes continue a line: the next note by pitch proximity and timing, as a listener would follow it. The separation editor already has a follow-line selector that was not ported to the reconstruction roll [code] KC:175-279 (audit inference).

| Style | What it would look like | Verdict |
|---|---|---|
| A | Auto-trace every line in the piece | That is automatic separation, treated under capability 11. |
| B | "Is this the next note?" per step | Too many questions. |
| C | Seed a note, then grow the line one step per key press, each step audible; stop when it goes wrong | **Recommended** |

**Control.** A seed note, a "grow along the line" key that repeats while held, a "shrink" key, and the option to pin the grown fragment as belonging to a part. This is Blender's select linked and select more/less [SRC] applied to musical lines, and Melodyne's arrow-key stepping that sounds each note [DOC] ([Celemony](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_PlaybackScrollZoom_studio_2?env=live)).

**Shown and verified by ear.** Each newly added note sounds as it is added. At any point the musician can hear the grown line alone and then in context. Because growth is stepwise, the moment it jumps to the wrong voice is audible and visible.

**Failure modes.**
- Voice crossings and unisons, where two lines meet on one pitch and the continuation is ambiguous.
- Large leaps, where pitch proximity points to the wrong line.
- Interleaved parts in one register: V3 listed segment gestures as harder on interleaved lines [research] `v3/08-interaction-design.md:27-73`.

At ambiguous steps, offering the two candidate continuations to hear is better than guessing [S].

**Evidence.**
- V3 simulation: labelling the repository's output from one confirmed fragment per part, then correcting segment by segment, reached 100% in a median of 8 simulated gestures on chorales [research] `v3/01-executive-summary.md:32-42`.
- Cococo users preferred generating one voice or one measure at a time, which made problems easier to trace [E] ([Louie et al. 2020](https://doi.org/10.1145/3313831.3376739)).
- Pitch proximity and avoided crossing are perceptual principles musicians already understand [F, unverified this session] ([Huron 2001](https://doi.org/10.1525/mp.2001.19.1.1)).

**Strength: Moderate.**

### 5. Harmonic membership (with musician-confirmed key regions)

**What it computes.** Whether each note belongs to the local key or chord: a chord tone, a diatonic non-chord tone, or chromatic. It underlies "motif over different harmony" queries, spotting stray harmonics, and voice-leading checks.

| Style | What it would look like | Verdict |
|---|---|---|
| A | Automatic key and chord analysis drives every query silently | Reject. One wrong key estimate silently corrupts every query that depends on it. |
| B | "Key here appears to be D minor. Accept?" | Acceptable as the entry point to C. |
| C | The musician confirms or corrects key regions on a band above the roll; harmonic filters name the region they rely on | **Recommended** |

**Control.** A key-region band above the roll. The automatic estimate appears as a dashed "estimated" region; one action confirms it, changes it, or splits it at a modulation. A confirmed region is a musician claim (principle 6) and every harmonic query uses it. Filters such as "non-chord tones in the selection" or "notes outside the key region" act as selectors.

**Shown and verified by ear.** Every hit says which key region it relied on ("outside D minor, bars 9–16, confirmed"). Hearing the selection's chord tones alone against the bass tells the musician whether the analysis is plausible in seconds.

**Failure modes.**
- Modulations, modal mixture and chromatic passing tones are flagged as outside the key when they are idiomatic.
- Overtone artefacts in audio-derived MIDI are often in the key, an octave or a twelfth above a real note, so harmonic membership does not catch them. "Partials of a louder simultaneous note", in the manner of Melodyne's overtone hover [DOC], is the better selector for those.
- The commercial research recommended postponing harmonic analysis because "none answers a documented complaint" [research] `/mnt/project-files/midi-reconstruction-commercial/01-executive-summary.md:15-17`. That is a fair caution about building heavy analysis. Key confirmation itself is cheap.

**Evidence.**
- The symbolic-engine research found that "a few musician confirmations (key regions) did more for precision than any algorithmic technique tried", and recommended making key confirmation "a first-class, cheap musician action" [research] `/mnt/project-files/symbolic-music-engine-research/01-executive-summary.md:12, 32-33`.
- In the same study, robust negation plus asserted keys raised "motif over different harmony" precision from 37% to 85%.
- It also recommended showing "which interpretation each hit relied on… so that a musician can correct the interpretation once and have every query benefit" [research] `07-query-composition.md:109-122`.

This is the single biggest precision lever in the prior research. **Strength: Strong evidence** within simulation; untested with musicians.

### 6. Repeated motifs

**What it computes.** Other occurrences of a seed motif, exact or transformed. This is E2 today.

| Style | What it would look like | Verdict |
|---|---|---|
| A | Auto-extract every repeat | Reject. V4: even matches at 0.9 or above were real differences only 25–39% of the time, so repeats are "good at finding where to look and bad at deciding what is wrong" [research]. |
| B | Today's E2: ranked list, percentages, accept one at a time | Keep the B shape but fix it to V3's own specification |
| C | Seed editing, transformation filters, refine by example, partial toggles | Add to B |

**Recommended: B made steerable**, exactly as V3 specified [research] `v3/08-interaction-design.md:27-73`; `v3/01-executive-summary.md:15-31, 49-50`:
- Abstain below five seed notes and suggest extending the selection, rather than warning.
- Calibrate against chance on shuffled copies.
- Show two groups, Confident and Also possible, with transformation and correspondences, never percentages.
- Review by keyboard: next, previous, accept, skip, accept and assign to a part.
- "Accept all confident" is one gesture and one undo step.
- Toggle individual notes in or out of a partial match.
- Store rejections as constraints that survive a new search.
- Audition alone, then in context.

**Control.** The seed (trim or extend and re-run), the variation filters (exact, transposed, rhythm-varied), per-note toggles inside a match, and the VS Code-style "add next / skip" stepping [DOC] ([VS Code](https://code.visualstudio.com/docs/editing/codebasics)), which is a better review loop than Find Next/All because rejected items are skipped rather than selected.

**Shown and verified by ear.** All hits appear on an overview strip, grouped. The primary hit is auditioned as seed then match, then in context with the other parts. A one-key A/B flips between seed and match without moving the playhead.

**Failure modes.** Floods of chance matches from short seeds. Overlapping hits whose ghost outlines collide. Over-trust in the "Confident" group, a risk V3 itself listed. Acceptance that is blocked because one note belongs to another track.

**Current gaps against V3** [code]:
- Find similar is enabled from 3 notes with only a warning [code] `ReconstructionEditorControls.tsx:109-116`; `PatternPanel.tsx:92-94`.
- Results and their details are shown as percentages [code] `PatternPanel.tsx:109, 140-142`.
- There is no calibration ("Provisional… remains unintegrated") [doc] `docs/research/DECISIONS.md`.
- Matches are accepted one at a time, and a whole match is blocked if any note belongs to another track [code] EW:707-728.
- No keyboard commands for results [code] KC:304-388.
- Rejections are indices lost on re-search [code] EW:1541-1547.
- Audition plays the excerpt only [code] EW:672-705.

**Evidence.** V3: from five notes, calibrated precision is above 97%, and chance calibration took real-motif precision from 46% to 94% at 63% recall [research]. The symbolic study: one-bar contour queries gave 278 false hits (10% precision), while two-bar positive queries were exact [research]. V4: one musician-confirmed occurrence doubles pattern-repair precision [research]. Refinement controls on similarity search raised trust [E, unverified this session] ([Cai et al. 2019](https://doi.org/10.1145/3290605.3300234)). RX and SpectraLayers use one similarity control with Next/Previous/All [DOC]. **Strength: Strong evidence** (simulated), and the fixes are cheap.

### 7. Voice-leading relationships

**What it computes.** How notes within a part connect: leaps, crossings with other parts, range, monophony, parallel motion.

| Style | What it would look like | Verdict |
|---|---|---|
| A | Auto-correct crossings and leaps | Reject. Crossings are often real, and the editor must never move notes as a side effect (FCP magnetic-timeline lesson [PR]). |
| B | A list of "voice-leading problems" | Weak. Most arrangement-derived MIDI is not chorale writing, so rule violations are mostly noise [INF]. |
| C | Per-part constraints set by the musician, shown as highlighted violations first, enforced only on request | **Recommended** |

**Control.** Each destination part can carry a profile: range, monophonic or not, maximum leap. A profile can be set from one example bar, as V3 tested. Violations appear as a mark on the offending note. A separate command enforces the profile on a selection, with a preview. FL Studio attaches monophony to a colour group [DOC] ([FL manual](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm)); E4 plans destination profiles "register and polyphony first" [doc] `docs/research/DEVELOPMENT-ROADMAP.md:41-43`.

**Shown and verified by ear.** Thin connecting lines between successive notes of a part give a redundant cue alongside colour [S]. Hearing the part alone makes a wrong leap obvious.

**Failure modes.** Counterpoint rules applied to arrangements produce noise. Re-voiced chord progressions and equal-range counterpoint stay hard (V3: 50–68%), so constraint-based help is weakest exactly where the musician most needs it.

**Evidence.** V3: register-based profiles from one example bar per hand reached 86% [research] `v3/01-executive-summary.md:32-42`. No study of voice-leading displays was found. **Strength: Our judgement**, with the V3 simulation as partial support.

### 8. Local density

**What it computes.** How many notes sound at once, and how many notes fall in each beat or bar. This is a fact.

| Style | What it would look like | Verdict |
|---|---|---|
| A | A density lane in the overview, always on | **Recommended for display.** It is a fact, needs no calibration, and points to where separation will be hard. |
| B | "This passage is too dense; thin it?" | Reject. |
| C | Non-destructive thinning by velocity or length threshold, scoped to a region | **Recommended for action** |

**Control.** Thresholds for thinning (velocity floor, length floor) that dim or hide notes without deleting them, scoped to the selection or a region, with an A/B between thinned and full.

**Shown and verified by ear.** A density lane in the overview strip, where peaks show where voice counts change (Chew & Wu's error zones [F, unverified this session]). Thinned notes are drawn hollow and counted, never simply removed.

**Failure modes.** Hidden notes forgotten, as with Sibelius filters that "can hide material by mistake" [PR] ([Scoring Notes](https://www.scoringnotes.com/reviews/sibelius-2025-2/)). Muting that hides notes, as in RipX [PR]. Velocity thresholds on audio-derived MIDI, where velocity is distrusted [PR].

**Evidence.** The commercial research's chiptune and VGM workflow is "delete low-velocity harmonics, redraw by ear, assign one tracker channel per line", with a complaint of pausing "every 10 seconds" [research] `/mnt/project-files/midi-reconstruction-commercial/04-workflow-maps.md:39, 45-57, 103`. Practitioners describe NeuralNote defaults as a "dot matrix printout" [PR] ([KVR](https://www.kvraudio.com/forum/viewtopic.php?p=8987277)). **Strength: Moderate.**

### 9. Anomaly detection (V4 "suspicious notes")

**What it computes.** Notes likely to be artefacts: ghosts and same-pitch fragments. V4 recommended a queue of at most five per section, empty when nothing qualifies, at 86.8% precision, with reasons and ranks rather than percentages. It also recommended not shipping inserts, splits, duration repair or retiming [research] `v4/01-executive-summary.md:7-70`.

| Style | What it would look like | Verdict |
|---|---|---|
| A | Auto-delete suspicious notes | Reject. V4's own data: DAW-style clean-up hurts. |
| B as a detached queue | A side list stepped with next/previous | Defensible, but not first (see the critique below) |
| B as in-context markers | Small marks on suspicious notes in the roll and overview, attended when the musician chooses | **Recommended, later** |

**Control.** Section scope (the musician asks for suggestions in the region they are working on). A "not a problem" response that is remembered and suppresses that flag. Grouping by cause ("same pitch as a louder note 12 ms earlier"), so a whole cause can be reviewed or dismissed at once.

**Shown and verified by ear.** The contrastive check: hear the passage with the note and without it, A/B, one key. That is the explanation (see below). V4's own spec includes audition "as observed, as repaired and as audio, with A/B" [research] `v4/07-repair-architecture.md:80-115`.

**Failure modes.**
- Omission bias: unflagged artefacts go unchecked.
- Alert fatigue if precision drops on Dave's real material.
- Disuse after false alarms.
- V4 measured precision on corrupted material, and "there is no Melodyne material in V4" [research], so precision on Melodyne output is unknown.

**Evidence.**
- Static-analysis tools are abandoned mainly because of false positives and poor workflow integration [E, interviews, unverified this session] ([Johnson et al. 2013](https://doi.org/10.1109/ICSE.2013.6606613)).
- Google surfaces findings inside code review rather than in a separate queue, and holds checks to a low effective false-positive rate (about 10%) [E/F, unverified this session] ([Sadowski et al. 2018](https://doi.org/10.1145/3188720)).
- Repeated alerts lower acceptance [E, unverified this session] ([Ancker et al. 2017](https://doi.org/10.1186/s12911-017-0430-8)).

**Strength: Moderate.**

### 10. Confidence-based review

**What it computes.** Where the automatic separation or analysis is least sure, so the musician can look there first.

| Style | What it would look like | Verdict |
|---|---|---|
| A | Show only confident results; hide the rest | Reject. It hides exactly what needs a human. |
| B | Per-note confidence percentages, or a per-note review queue | Reject. Uncalibrated, overconfident, too fine-grained. |
| C/B hybrid | Region-level ambiguity bands; "next ambiguous region" key; review coverage marks | **Recommended** |

**Control.** A key that moves to the next ambiguous region. A "select ambiguous notes" selector, so doubt becomes a filter rather than a conjunction the eye has to find (colour plus texture does not pop out preattentively [F, unverified this session] ([Healey & Enns 2012](https://doi.org/10.1109/TVCG.2011.127))). A mark that the musician has listened through a region.

**Shown and verified by ear.** A coarse band per region (Confident, Also possible, Can't tell), linked to an action: hear the region, then hear the alternative assignment. Review coverage drawn on the overview, so an unflagged, unheard region reads as unchecked, not as fine.

**Failure modes.** Unflagged regions read as verified. Bands that are not calibrated. Bands drawn on the same channel as ownership colour.

**Evidence.**
- Confidence alone gave complementary team performance [E] ([Bansal et al. 2021](https://doi.org/10.1145/3411764.3445717)).
- Confidence calibrated trust but did not reliably improve joint accuracy [E, abstract-level] ([Zhang et al. 2020](https://doi.org/10.1145/3351095.3372852)).
- Horvitz's principle: "scope the precision of service to match uncertainty" [F, unverified this session] ([Horvitz 1999](https://doi.org/10.1145/302979.303030)).
- Bansal's adaptive condition (explanations only when confidence was low) is a precedent for region-scoped attention.

**Strength: Moderate.**

### 11. User-guided refinement of automatic separation

**What it computes.** A complete voice separation of a region or piece, re-solved after the musician pins, locks or reassigns notes.

| Style | What it would look like | Verdict |
|---|---|---|
| A | Whole-piece separation, re-run on demand, replacing earlier output | Reject as the default. V3: whole-piece re-solves disturbed a median of 162 already-correct notes per piece. |
| B | "Here is the separation; accept it?" | Reject. An all-or-nothing verdict on hundreds of decisions. |
| C | Locks and pinned fragments, a region-scoped re-solve, a visible diff, audition of the alternative, one undo | **Recommended** |

**Control.**
- **Lock** a note, a region or a whole part. A lock is a hard constraint.
- **Pin a fragment**: "these notes are the bass". The pin seeds the part.
- **Region**: re-solve only the selected bars.
- **Profile**: range and polyphony, from one example bar.

E5 already plans "anchor constraints with a scoped re-solve, pinned reviewed regions and preview of moves" [doc] `docs/research/DEVELOPMENT-ROADMAP.md:41-43`. Melodyne's skip-hand-edited default is the model for what a batch operation leaves alone [DOC] ([Celemony Quantize Time](https://helpcenter.celemony.com/M5/doc/melodyneStudio5/en/M5tour_MacroTiming?env=logic)).

**Shown and verified by ear.** Before applying, the notes that would change owner are highlighted, with a count ("re-solve moves 11 notes; 3 locked notes skipped"). A/B plays the region as it is and as re-solved. Accept is one labelled undo step. ISSE's loop is the template: annotate, listen, refine or undo [E] ([Bryan et al. 2014 slides](https://njb.github.io/research/ISSE-I.pdf)).

**Failure modes.**
- Local edits with global effects: ISSE warns that one annotation can change the separation globally.
- Re-solves moving notes the musician "looked at but did not mark", a risk V3 listed. Mitigation [S]: treat notes in regions the musician has listened through as soft-protected, and list any that would move.
- Latency above about a second breaks the loop (see the latency section).

**Evidence.**
- V3: scoping cut disturbed notes from 162 to 50 and gestures from 26 to 18. One confirmed fragment per part plus segment correction reached 100% in a median of 8 simulated gestures. "Confirmed and reviewed notes must be hard constraints" [research] `v3/01-executive-summary.md:32-42`.
- Interactive pattern recognition feeds each correction back as a constraint and re-decodes the rest [F, unverified this session] ([Toselli et al. 2011](https://doi.org/10.1007/978-0-85729-479-1)).
- Update compatibility: a re-run must not break what the user had learned to trust [F/E, unverified this session] ([Bansal et al. 2019](https://doi.org/10.1609/aaai.v33i01.33012429)).
- Cococo's per-voice, per-region steering [E].

All V3 figures are simulated gestures; no musician has used such a loop in this app. **Strength: Strong evidence** (simulation plus closely analogous systems); Needs user testing.

---

## When explanations help and when they distract

**What the experiments show.** Explanations are not automatically good.
- **Uncritical acceptance.** In Bansal et al.'s large study, explanations did not improve on confidence alone and raised acceptance of the AI's recommendation whether or not it was correct [E, about 1,626 participants] ([Bansal et al. 2021](https://doi.org/10.1145/3411764.3445717)).
- **Overload.** A more transparent model helped people simulate it but hampered their detection of its large errors, attributed to information overload [E, unverified this session] ([Poursabzi-Sangdeh et al. 2021](https://doi.org/10.1145/3411764.3445315)).
- **Forcing.** Cognitive forcing reduced over-reliance more than simple explanations, but the most effective designs were the least liked [E, N = 199] ([Buçinca et al. 2021](https://doi.org/10.1145/3449287)).

Two conditions reverse the picture:
- **Actionable explanations.** When the user could edit the very features shown, mental-model scores rose about 52% (15.8 against 10.4) and F1 gain per action roughly doubled [E, N = 77] ([Kulesza et al. 2015](https://doi.org/10.1145/2678025.2701399)). Note the qualifier: with a comprehensive feature set the control group reached higher final F1 by labelling far more instances.
- **Explanations that lower verification cost.** Explanations reduce over-reliance when they make checking the AI cheaper, and fail to help when checking costs as much as doing the task [E, unverified this session] ([Vasconcelos et al. 2023](https://doi.org/10.1145/3579605)).

**What that means in music.** In this editor, verification is listening. The explanation that lowers verification cost most is "hear the alternative": a contrastive, auditionable comparison that takes two seconds, paired with the musical rule involved, exposed as something the musician can change. Prose rationales and score breakdowns raise acceptance without making checking cheaper.

| Instead of | Show |
|---|---|
| "Match 87%" with coverage, pitch, timing and articulation percentages (current E2 detail) | "Transposed up a 4th, same rhythm, 1 note missing (bar 14, beat 3)". Keys: hear seed, hear match, flip |
| "Assigned to Alto because of pitch proximity and crossing penalty" | "Alternative: Tenor." Hear both. Lock either. If a weight is exposed, it is a control, not a sentence |
| "Suspicious note (0.91)" | "Likely ghost: same pitch as a louder note 12 ms earlier." Hear with, hear without |
| "Key: D minor" in a log | An "estimated" band over bars 1–8 with confirm and change actions; every hit that used it says so |
| "Low confidence region" | "2 readings possible here." Hear reading A, hear reading B, pick one or lock |

**When explanations distract.**
- **Inside the loop.** The edit–audition loop runs at about a bar every 13 s for experts [E] ([Nash & Blackwell 2012](https://nime.org/proceedings/2012/nime2012_217.pdf)). A dense detail panel, such as E2's correspondence table with four percentage readouts [code] `PatternPanel.tsx:54-170`, belongs on demand, not in the default view.
- **Prose per note.** Long text per note invites reading where listening would be faster.
- **Forcing.** Buçinca's results suggest forcing ("hear the region before the proposal appears") should be optional, offered only for high-stakes ambiguous regions [S].

**Strength:** Strong evidence that read-only explanations increase uncritical acceptance; Moderate that contrastive, auditionable explanations help, by transfer from Kulesza and Vasconcelos. Needs user testing in music.

---

## How to communicate uncertainty

**1. Calibrate first, or show nothing.**
- **The risk.** Modern networks are overconfident until recalibrated [E, unverified this session] ([Guo et al. 2017](https://proceedings.mlr.press/v70/guo17a.html)). An uncalibrated display miscalibrates trust, which is the opposite of what trust research asks for [F, unverified this session] ([Lee & See 2004](https://doi.org/10.1518/hfes.46.1.50_30392)).
- **A method already exists.** Dave's research has a usable calibration method: chance calibration against shuffled copies of the piece [research V3].
- **Rule.** No band is shown until it has been calibrated on held-out material, including Melodyne-derived files (none were in V3 or V4).

**2. Use coarse, named bands, not numbers.**
- **The bands.** Confident (calibrated precision above a stated threshold), Also possible, and Can't tell (abstain, and say what input would help, such as "extend the seed to five notes" or "confirm the key here").
- **Evidence.** Discrete framings outperform bare numbers for decisions [E, unverified this session] ([Kay et al. 2016](https://doi.org/10.1145/2858036.2858558); [Fernandes et al. 2018](https://doi.org/10.1145/3173574.3173718)). V3 and V4 both said no percentages [research].

**3. Put doubt on regions, not notes.**
- **Where errors live.** Separation errors concentrate where the number of sounding voices changes [F, unverified this session] ([Chew & Wu 2005](https://doi.org/10.1007/978-3-540-31807-1_1)), at crossings and at unisons.
- **What to mark.** Mark those regions ("2 readings possible here") rather than speckling notes with values. This also matches Horvitz's advice to scope a service's precision to its uncertainty [F, unverified this session].

**4. Use a separate visual channel.**
- **Channels.** Ownership uses hue; doubt uses luminance, hatching or an outline style.
- **Why.** A conjunction such as "uncertain and alto" does not pop out [F, unverified this session], so provide "select ambiguous" as a filter.
- **Redundant cue.** About 8% of men of European ancestry have red-green deficiency [E, unverified this session] ([Birch 2012](https://doi.org/10.1364/JOSAA.29.000313)), so colour is never the only cue.

**5. Guard against automation bias in unflagged regions.**
- **Omission errors.** The failure that matters most is not distrust but "no flag, so it's fine". Omission errors occur in experts and are not removed by instructions [F, unverified this session] ([Parasuraman & Manzey 2010](https://doi.org/10.1177/0018720810376055)). Pre-populated suggestions reduced experts' own initiative [E] ([Levy et al. 2021](https://arxiv.org/abs/2103.04725)).
- **Countermeasure.** Review coverage: an overview lane showing which bars the musician has heard since the last change, and a count of unheard bars. An absent flag never reads as a pass [S].

**6. Tune recall and precision per band.**
- **Expectations.** People accepted a high-recall assistant more readily than a high-precision one at equal accuracy, especially when expectations were set in advance [E, unverified this session] ([Kocielnik et al. 2019](https://doi.org/10.1145/3290605.3300641)).
- **Rule.** The two-band design reconciles this with abstention: Confident is tuned for precision, Also possible for recall. The interface says plainly which is which, for example by stating how often Also-possible items turn out to be real, once calibration on Dave's material supports a figure.

**Strength: Moderate.** Each point is supported outside music; none has been tested in a music editor.

---

## The proposal lifecycle

Every assisted feature (pattern hits, re-solves, suspicious notes, key estimates) should share one lifecycle. One model means one set of keys, one undo behaviour and one way to see where anything came from.

```
                 musician edits seed, params, locks, key
                 ┌─────────────────────────────────────┐
                 v                                     │
  [computed] ──> [shown as draft] ──> [auditioned] ──> [modified]
                     │    │                 │
                     │    │                 ├──> [accepted: all / part] ──> becomes a claim
                     │    │                 │        (one labelled undo step, provenance kept)
                     │    │                 └──> [rejected] ──> remembered as a constraint
                     │    │
                     │    └── a dependency is edited ──> [stale] ──> recompute or discard
                     │
                     └── locked or confirmed notes are never inside a draft
                         ("3 locked notes skipped" is shown)
```

**Provenance.** Each accepted note carries where its claim came from: which feature, which seed or region, which parameters, and when. The musician can then select "everything accepted from the bar-9 motif search" and inspect it or undo it as a group. A musician's own assignment is a different kind of claim from an accepted proposal, and both differ from the separator's hypothesis (principle 4). The current state model has no provenance on E1 tracks; V4's architecture proposes `protected` and `stale` statuses [research] `v4/07-repair-architecture.md:72-115`.

**Accept all confident, as one undo.** One gesture, one labelled undo step ("Accept 6 confident matches to Bass"), with a count and a list shown first. V4 specifies that a batch "shows a count and a list first, and is one undo step" [research]. E3 plans "one undoable batch, no implicit ownership changes" [doc] `DEVELOPMENT-ROADMAP.md:41-43`. Today acceptance is one match at a time [code] EW:707-728.

**Rejection memory.** A rejection is stored by the note ids it concerned, plus the feature and parameters, not by its position in a list, so it survives a new search, a change of variation and closing the dock. Rejections can be listed and forgotten per region. Today they are indices discarded on any of those events [code] EW:1541-1547; [doc] `pattern-discovery.md:28-30`. V4's spec says "A rejection is remembered so the proposal is not offered again" [research].

**Locks protect.** No draft contains a locked or confirmed note, and the draft says how many it skipped. E2's `protectExisting=true` is the right instinct [code] EW:707-728. The improvement is to accept the unclaimed part of a match and report the rest, rather than block the whole match.

**Staleness.** A proposal records the state it was computed against. When a note it depends on changes, it is marked stale and either recomputed or withdrawn, never applied blindly. E2 already invalidates proposals when notes or PPQ change and re-checks acceptance preconditions when ownership changes [code] EW:266-309, which is a good foundation.

**Conflicts.** Overlapping proposals that claim the same note are shown as a conflict that the musician resolves, never by silent precedence. E3 names this "overlapping-candidate conflicts" [doc].

**Strength: Our judgement**, consistent with V3/V4 specifications and with Amershi et al.'s guidelines on efficient dismissal, correction and remembering recent interactions [F, guideline wording unverified this session] ([Amershi et al. 2019](https://doi.org/10.1145/3290605.3300233)).

---

## Latency and anytime computation

**Evidence.**
- An added 500 ms of latency reduced interaction rate and coverage in exploratory visual analysis, lowered the rate of observations and hypotheses, and had order effects: people exposed to high latency first did worse later even at low latency [E, abstract-level, N not confirmed] ([Liu & Heer 2014](https://doi.org/10.1109/TVCG.2014.2346452)).
- The classic thresholds (about 0.1 s for direct manipulation, 1 s to keep a train of thought, 10 s before attention goes) are hypotheses rather than measurements [F, unverified this session] (Miller 1968; Card et al. 1991).
- Nash's heuristics put real-time audio under about 25 ms [F].
- Analysts were comfortable acting on incrementally refined results shown with bounds [E, small, unverified this session] ([Fisher et al. 2012](https://doi.org/10.1145/2207676.2208294)).
- Progressive analytics lets users steer computation in progress [F, unverified this session] ([Stolper et al. 2014](https://doi.org/10.1109/TVCG.2014.2346574)).
- Anytime algorithms return improving results and can be interrupted [F, unverified this session] ([Zilberstein 1996](https://doi.org/10.1609/aimag.v17i3.1232)).

**Budget by tier.**

| Tier | Target | Operations | Behaviour if over budget |
|---|---|---|---|
| Direct | under 100 ms | Filter sliders, chord-rank selection, selection highlight, grow-line step | Must not be over; precompute indexes |
| Audition | well under 100 ms to first sound (Nash's target for real-time audio is about 25 ms) | Hear selection, remainder, A/B flip | Start from a local loop, not the whole piece |
| Local | about 1 s or less | Find similar on a seed, region-scoped re-solve, key-region re-analysis | Show partial results as they arrive; keep editing live |
| Background | any | Whole-piece separation, calibration, suspicious-note scan | Anytime, progressive, results marked stale or current; never blocks editing; reports at a task boundary |

**The app today.** The repo's own benchmark (headless Chromium, no GPU, one Windows machine) gives:
- box select 17–33 ms, extraction 18–80 ms and undo 18–80 ms, all within the direct tier;
- playback start 109–134 ms at 1,292 notes, but 880–913 ms at 20,000 notes, with the interface pausing "about 0.2 seconds" while it plays [doc] `docs/part-extraction.md:216-234`.

Audition at large sizes is therefore the tier most at risk. Changing E2's variation re-runs the search at once [code] `PatternPanel.tsx:54-170`, which is correct for a local-tier operation if it stays near a second. These numbers were not measured on Dave's target hardware.

**Interruptions.** Findings from background analysis should be negotiated, not pushed: a count badge or overview marks the musician opens at a task boundary [F, unverified this session] ([McFarlane 2002](https://doi.org/10.1207/S15327051HCI1701_2)). Interruptions at task boundaries cut annoyance by 56% compared with mid-task [E, N = 16] ([Adamczyk & Bailey 2004](https://hci.rwth-aachen.de/materials/conferences/CHI2004/1p271.pdf)). No pop-ups during editing or playback.

**Strength: Moderate.** No study measured latency in a music-editing tool.

---

## Is "suspicious notes first" the right first assisted feature?

V4's recommendation R1 is a "Suspicious notes" review queue for likely ghosts and same-pitch fragments: "at most 5 per section, and empty when nothing qualifies… 86.8% precision", with reasons and ranks, reusing the separation editor's `reviewQueue.ts` stepping, each decision one undo step, rejections remembered [research] `v4/01-executive-summary.md:7-70`; `v4/07-repair-architecture.md:80-115`. It is a careful proposal. The question is whether it should come first.

### The case against putting it first

1. **It targets the musician's attention where the algorithm already looked.** A queue of flagged notes invites omission errors elsewhere: what is not flagged goes unchecked [F, unverified this session] ([Parasuraman & Manzey 2010](https://doi.org/10.1177/0018720810376055)). Pre-populated suggestions made expert annotators take less initiative [E, N = 18] ([Levy et al. 2021](https://arxiv.org/abs/2103.04725)). A five-item cap makes this worse in one respect: on Melodyne output with many artefacts, the queue empties while most of the work remains, and "No suggestions here" can be misread as "nothing wrong here".
2. **It is advisory accept/reject, the style with the weakest evidence.** The strongest results favour modifiable output and steering ([Dietvorst et al. 2018](https://doi.org/10.1287/mnsc.2016.2643), unverified this session; [Louie et al. 2020](https://doi.org/10.1145/3313831.3376739)), and richer feedback than accept or reject [F, unverified this session] ([Amershi et al. 2014](https://doi.org/10.1609/aimag.v35i4.2513)).
3. **A detached queue pulls attention out of the notation.** Nash's "flow fission" across sub-devices [F] and the static-analysis lesson to put findings inside the existing workflow rather than a separate queue [E/F, unverified this session] ([Sadowski et al. 2018](https://doi.org/10.1145/3188720)) both argue for in-context markers over a side list.
4. **Its precision is measured on corrupted material, not on Dave's actual input.** "There is no Melodyne material in V4" [research]. Precision on real Melodyne or Basic Pitch output is unknown, and false alarms on real material drive disuse [F, unverified this session] ([Parasuraman & Riley 1997](https://doi.org/10.1518/001872097778543886)).
5. **It does not answer a documented complaint.** The commercial research found that none of E2, E3, E4/E5, the R1 queue or harmonic analysis "answers a documented complaint", while users already filter and redraw by hand [research] `/mnt/project-files/midi-reconstruction-commercial/01-executive-summary.md:15-17`. The documented complaints are chord-rank selection, non-destructive thinning, and picking good notes by ear [PR].
6. **It is not where the measured leverage is.** In Dave's own research the largest gains came from musician assertions (confirmed key regions; one confirmed occurrence doubling repair precision) and from scoping plus locks (162 to 50 disturbed notes) [research]. V4 itself found that repeats are "good at finding where to look and bad at deciding what is wrong".

### Where the queue is still defensible

1. **Its precision is honest and high for a first feature.** 86.8% means roughly 13% false positives. That is close to the roughly 10% effective false-positive target that Google reportedly holds static-analysis checks to [E/F, unverified this session] ([Sadowski et al. 2018](https://doi.org/10.1145/3188720)). Capping at five per section and allowing the queue to be empty directly address alert fatigue ([Ancker et al. 2017](https://doi.org/10.1186/s12911-017-0430-8), unverified this session).
2. **Expectation-setting works.** Kocielnik et al. found that imperfect assistants were accepted more readily when expectations were set in advance [E, unverified this session] ([Kocielnik et al. 2019](https://doi.org/10.1145/3290605.3300641)). A queue that says up front "at most five per section; about one in eight is not a real problem" is exactly such a design.
3. **It is negotiated, not interrupting.** A queue the musician opens at a task boundary fits McFarlane's best-performing coordination method [F, unverified this session].
4. **It builds infrastructure the later features need.** A review queue forces the proposal lifecycle into existence: keyboard stepping, accept, reject and remember, one undo per decision, stale handling. E3 and E5 need the same machinery. V4's spec already includes the contrastive A/B audition recommended above.

### Verdict

Keep the queue, but present it as in-context markers with a short list (not a detached panel), scope it to the section the musician is working on, show review coverage, and build it after a Melodyne reality check on Dave's own files. Earlier steps should be the ones that give the musician control. **Strength: Moderate** for the critique; **Our judgement** for the order. Both are falsifiable by Dave timing himself, as described in 11-usability-testing-protocol.md.

### Recommended order of assisted features

| Step | Feature | Style | Why now | Precondition or gate |
|---|---|---|---|---|
| 1 | Musician-held filters: duration (binned in note values), velocity floor, pitch fence, as selectors and as non-destructive thinning views | C | Answers documented practice (range-trim, thin, pick by ear); dynamic-query evidence; cheapest | Selection kept as a first-class object (06, principle 7) |
| 2 | Chord rank with a visible onset tolerance (top, bottom, nth) | C | The most repeated practitioner complaint | Tolerance shown in musical units |
| 3 | E2 brought up to V3's own specification: abstain under 5 notes, chance calibration, Confident / Also possible, no percentages, keyboard review, accept all confident as one undo, rejection memory by note ids, partial toggles, in-context A/B | B made steerable | Already built; fixes are cheap and backed by V3's measured precision | Labelled undo (06, principle 11) |
| 4 | Musician-confirmed key regions, with harmonic filters that name the region they used | C | The biggest precision lever in prior research; a cheap musician action | A claims layer for musician assertions |
| 5 | Locks, pinned fragments and region-scoped re-solve of automatic separation, with diff and A/B | C | V3: 162 to 50 disturbed notes; closest analogues (ISSE, Cococo, Melodyne skip-hand-edited) | One note store with ownership as claims (06, principle 4); local re-solve near 1 s |
| 6 | Region-level ambiguity bands, "next ambiguous region", review coverage in the overview | B/C | Directs attention without per-note numbers | Calibration on held-out material |
| 7 | Suspicious-note markers in context, at most 5 per section, with reasons, A/B, and remembered dismissals | B | V4's measured precision; reuses the lifecycle built in steps 3–5 | Melodyne reality check on Dave's files; precision re-measured there |

Never automatic: inserts, splits, duration repair and retiming of note content, per V4 [research]; whole-piece re-separation that replaces confirmed work.

---

## What would change these recommendations

- **Dave's own timing.** If Dave, timing himself on the four demo tasks proposed in the commercial research, finds that cleaning artefacts dominates and ownership is quick, step 7 should move earlier. The commercial research calls this the cheapest test [research].
- **The Melodyne reality check.** If Melodyne output on Dave's material has few ghosts and fragments, the queue matters less. If it leaves 5% or more of notes missing, the named-pitch check from the transcription-refinement research ("Ask for a pitch, not a region") becomes a candidate [research] `/mnt/project-files/transcription-refinement-research/v2/01-executive-summary.md:3-25`.
- **Musicians ignoring the controls.** If they leave seeds and locks alone and simply accept, the style C advantage seen with Cococo novices did not transfer to experts correcting analysis. In that case simpler batch acceptance with good calibration may be enough.
- **Calibration failure.** If calibration on Melodyne-derived files proves unreliable, no bands should be shown at all, and capabilities 6, 9 and 10 fall back to unranked, in-context markers with A/B audition.

None of the studies cited here involved experts correcting algorithmic music analysis; Cococo's participants were novices composing new material. Every recommendation in this part is a transfer, and the evaluation methods in 05-expert-interaction.md and 11-usability-testing-protocol.md exist to test it.
