# Usability testing protocol: measuring the reconstruction loop with three to eight musicians

**What this is.** A practical protocol Dave can run alone or with three to eight musicians. It tests the riskiest assumptions behind `10-implementation-roadmap.md` before the expensive items (R14–R21) are built.

**How it works.**
- **Materials** are made from public-domain or original music. Ground truth is built in, so accuracy can be scored automatically.
- **Tasks** are mapped to the ten reconstruction workflows (`08-reconstruction-workflows.md`).
- **Comparisons** are small within-subject: the current build against a prototype build, switched by feature flags.
- **Measurement** uses a local, opt-in interaction log, so the main metrics come from behaviour rather than opinion:
  - edit–audition interval in the style of Nash & Blackwell;
  - mode errors;
  - recovery time;
  - undo use;
  - hotkey share;
  - accuracy against ground truth.

**What it cannot show.** With n ≤ 8 it detects large effects and outright failures, not small differences, and none of it supports population claims.

**Status.** Nothing here has been run. Dave has not authorised contacting anyone, so recruitment ideas below are for him to act on himself if he chooses. The evidence labels follow the package brief ([E], [F], [S]; [DOC], [PR], [INF]; [code], [doc], [research]). "(K)" marks source details from prior knowledge that were not re-checked.

---

## 1. Goals and research questions

The protocol has three goals:
1. Get a **baseline** of how the current workspace (branch `feat/selection-audition` @ `48f1736`) is used.
2. Test the **riskiest assumptions** (RA1–RA10 in file 10) before building the foundation milestone ("W1.5") and W2.
3. Leave behind instrumentation that W6's end-to-end validation can reuse.

| RQ | Question | Roadmap assumption | Items | Primary measure | Study |
|---|---|---|---|---|---|
| RQ1 | Does keeping the owner colour under selection reduce wrong-owner commits? | RA1 | R01 | Wrong-owner commits per task; "which tracks are selected?" answer time | A |
| RQ2 | How much time goes into rebuilding selections, and do reselect, restore-on-undo and the prune message cut it? | RA2 | R04–R06, R16 | Selection gestures per committed verb; reselect time after undo | 0, A |
| RQ3 | Is one drawn listening model understood faster than the two current controls? Is "except selection" used? | RA3 | R03, R12, R17, R23 | Listening-confusion events; edit–audition interval | D |
| RQ4 | Does hold-to-extract cause fewer mode errors than latched Rapid extraction, at no time cost? | RA4 | R39, R21, N02 | Mode-error count; task time | B |
| RQ5 | Do percentage-free, grouped, keyboard-reviewed matches reduce false accepts without slowing review? | RA6 | R09, R10, R32 | False accepts; review time per match | C |
| RQ6 | Is the binned length histogram usable on performed durations? | RA9 | R08, R27 | Split accuracy; time on WF5 with transcribed material | A |
| RQ7 | Do musicians reach for checkpoints and A/B when comparing two readings? | RA7 | R24 | Unprompted use; WF9 decision quality | D (later) |
| RQ8 | Does a hold-modifier key overlay raise hotkey share over a session? | RA10, RA5 | R18 | Hotkey share by task index (learning curve) | 0, later |
| RQ9 | Which is the better first assisted feature: scoped re-solve, passive markers, or a queue? | RA8 | R30, R33, R37 | Time and accuracy; misses in **unmarked** regions | E (after D-series work) |

The evidence basis for each assumption is summarised in file 10. Two points are worth repeating here, because they shape the measures:
- Nash & Blackwell found that experts edited for a median of **13.2 s** between auditions, against **67.2 s** for novices. Experts also made **2.36** edits per audition against **5.44** ([NIME 2012](https://nime.org/proceedings/2012/nime2012_217.pdf) [E], tracker and sequencer composition, descriptive medians). The edit–audition interval is therefore the headline behavioural metric. Treat those figures as a reference point, not a target, because Dave's task is reconstruction rather than composition.
- Mark et al. found that interrupted participants worked faster but with more stress and frustration ([CHI 2008](https://interruptions.net/literature/Mark-CHI08.pdf) [E], N=48). Time alone can therefore hide costs, so workload and frustration are measured too.

---

## 2. Studies at a glance

| Study | Who | Design | Builds compared | Tasks | When (file 10 phases) |
|---|---|---|---|---|---|
| **0 · Diary baseline** | Dave | Repeated single-user sessions, ABAB by session once prototypes exist | Current build; then each prototype | Any WF on rotating material | Phase 0, then ongoing |
| **A · Immediate fixes** | 4–8 musicians | 2 conditions × 2 matched materials, counterbalanced | Current against "A-fixes" flag (R01, R03, R04, R05, R06, R08, R11, R12) | WF3, WF4, WF5, WF6 | End of Phase 0 |
| **B · Held vs latched** | Same people, same session as A if time allows | 2 × 2 counterbalanced | Latched Rapid against hold-to-extract (R39) | WF3, WF4 | End of Phase 0 |
| **C · Pattern review** | 4–8 | 2 × 2 counterbalanced | Current E2 against R09+R10 | WF7 | Phase 1 |
| **D · Listening model** | 4–8 | 2 × 2 counterbalanced | Current I/O + "Listen to" against R17 prototype (+R03, R23) | WF9, WF6 | Phase 1 |
| **E · First assisted feature** | 5–8 | 3 conditions, Latin square | Scoped re-solve, passive markers, queue | WF2, WF6 | Phase 5 |
| **W6 end-to-end** | 3–8 | Single condition, full pipeline | Release candidate | WF1–WF10 | Phase 5 |

**Two studies per session at most.** Run A+B together, and C+D together. A session longer than about 90 minutes adds fatigue that contaminates the second condition.

**Build flags.** Each prototype must sit behind a flag that is read at startup and written into every log event as `cond`. The facilitator sets the flags from a hidden study panel. Two conditions must differ **only** in the features under test. Check this in the pilot (§13).

---

## 3. Participants

**Profiles.** Aim for a mix. Record years of MIDI editing, the main DAW or notation program, and whether the person is keyboard-heavy.

| Profile | Why include | Target count |
|---|---|---|
| Arranger or orchestrator who edits MIDI weekly | Closest to the primary user; knows Logic, Cubase or Dorico conventions | 2–3 |
| Producer or beatmaker (piano-roll-first, mouse-heavy) | Tests the mouse-to-keyboard transition (RQ8) and Studio Pro / FL / Live habits | 1–2 |
| Chiptune or tracker user | Keyboard-first expert baseline, the population in Nash's data; closest to the chiptune use case | 1–2 |
| Choir or ensemble musician who reads parts but rarely edits MIDI | Novice-to-intermediate check on discoverability and on listening comprehension | 0–1 |

**Screening.** Participants must:
- be adults;
- have edited MIDI notes in some program in the last 12 months (except the optional novice);
- have normal or corrected hearing for music (self-report).

Colour vision is **optional** to ask. It is relevant to RQ1, but it is health information, so ask only with the reason stated, record it only with consent, and never require it.

**N.** Four is the minimum useful number for a 2 × 2 counterbalanced study, giving one participant per order. Eight gives two per order. With n ≤ 8, report every participant's values (§10).

**Recruitment ideas for Dave to act on himself.** None of these has been done, and none was authorised in this research.
- Musicians he already knows personally who arrange, compose or produce.
- Local ensembles, choirs or community music groups, through a director he already knows.
- Online communities for chiptune or tracker music, MIDI arranging, or a DAW's user forum, posting a short call where the community's rules allow research calls.
- Former collaborators from composition or music-theory circles.

**Avoid** recruiting anyone he teaches, supervises or employs, because a power relationship makes refusal hard and biases ratings.

**Compensation.** Offer a modest thank-you, such as a gift card or a future licence. It must not depend on completing the session.

**Remote or in person.**
- In person on Dave's machine is simplest, because the build, the audio latency and the logs are under his control.
- Remotely, prefer screen-sharing with remote control of Dave's machine over asking participants to install an unsigned build. If they do install it, say plainly that it is unsigned development software.
- Remote audio adds latency and compression, so do not use remote sessions for latency-sensitive items (R23, R35).

---

## 4. Materials and ground truth

Every task needs material with a known answer. Build the answer into the material instead of labelling it afterwards wherever possible.

**General rules.**
- Use only public-domain, CC0 or original material, and check the licence on the specific file.
- Do not use the repository's reserved evaluation families. Dave's docs say to protect them ([doc] TASK-GUIDE.md; [research] V3 protocol: "never the repository's reserved families"), and using them in user tests would contaminate algorithm evaluation.
- Make materials in **matched pairs** (A and B versions) of similar length (16–32 bars), note count (within about 10%), density and difficulty, so that each condition gets an equivalent piece.
- Keep a manifest per material: source, licence, generator script and version, random seed, PPQ, note count, and the ground-truth file.

| ID | Material | How to make it | Ground truth | Best for |
|---|---|---|---|---|
| **M1** | Bach chorale pair, clean | Parse two chorales from the music21 corpus (e.g. `bach/bwv66.6`, music21's standard example; confirm it parses in your music21 version, since V3 used 10.5.2 [research]). Write every note of the four parts onto **one track, one channel**, PPQ 480. | A CSV mapping each note `(onset_tick, pitch, occurrence_index)` to its part (S, A, T or B). Mark **unisons** explicitly: either keep both identical notes, which tests the unison case Dave's docs flag as needing judgement ([doc] reconstruction-workspace.md), or merge them and record "S+A". Decide per study and write the choice in the manifest. | WF3, WF4, WF6 |
| **M2** | Perturbed chorale ("transcription-like") | Apply seeded perturbations to M1: onset jitter (about ±10–30 ms in ticks), duration jitter (about ±20%), random velocities (about 40–110), low-velocity ghost notes at +12 and +19 semitones on about 5% of notes, 2–3-piece same-pitch fragmentation on about 3% of long notes, and deletion of about 2% of notes. Reuse the V2/V3 perturbation scripts if they fit; V3 imports V2's perturbation code ([doc] VALIDATION.md). | M1's part labels plus a perturbation log. Each ghost is marked `artefact`, each fragment carries a `fragment_group` id, and each deleted note is marked `missing`, so it cannot be extracted but counts for WF8. | WF2, WF6, WF8 |
| **M3** | Basic Pitch transcription of a public-domain piano recording | Choose a piece with both a recording whose licence allows this use (public domain or CC0, checked on the file's own page) and a public-domain score. Run Basic Pitch locally and record its version and parameters. Use a 16–24 bar excerpt. | Align the score to the transcription (a tempo map or DTW). Then match notes by equal pitch and onset within a tolerance. About 50 ms is the common default in note-level transcription evaluation (prior knowledge (K); check the evaluation library you use). Unmatched transcription notes are `artefact`, unmatched score notes are `missing`, and parts are hands or lines from the score. **Dave checks every 4 bars by ear.** Notes he cannot decide are labelled `either`, and scoring accepts either answer. | WF2, WF5 (R08), WF9 |
| **M4** | **Original composition** rendered and transcribed (recommended primary for transcription-like work) | Dave writes or reuses a short multi-part piece of his own (16–32 bars) with a recurring motif (at least 4 occurrences, some transposed or rhythmically varied), an interleaved line, and a chord-plus-decoration texture. Export multitrack MIDI, render it to audio with any instrument, and transcribe with Basic Pitch, plus Melodyne if available, labelling the source. | His multitrack MIDI is exact ground truth. Estimate the global render or transcription offset first, then match as in M3. Licensing is clean, and the pipeline mirrors his real one (arrangement → audio → MIDI) ([doc] product-vision.md). | WF2, WF5, WF7, WF8, WF10 |
| **M5** | Chiptune texture | Take `fixtures/boss-battle-6-separate-tracks.mid` (CC0, [doc] fixtures/README.md). Choose 3–4 tracks, including one with sustained chord tones and one with short arpeggio notes, and flatten them to one channel. | Exact: each note's source track. **Do not** treat the separate-tracks file as note-for-note truth for `boss-battle-6-combined.mid`. The README gives 1,231 notes for the combined file and 3,770 for the separate one, so they are not the same note set. | WF5 (split-by-length's design case), WF3 |
| **P** | Practice material | A short chorale or M4-style piece **not** used in any condition. | Not scored. | Training |

**Scoring script (to write before the pilot).** Inputs: the imported MIDI, the exported parts MIDI and the ground-truth CSV. It should:
1. Match exported notes to ground truth by pitch, onset within tolerance, and occurrence order.
2. Map each exported track to a ground-truth part by the largest overlap, using the Hungarian method or a greedy match.
3. Report, per part, precision, recall, misplaced notes, omissions (true notes left unassigned), duplicates, and artefacts wrongly assigned.
4. Check **timing preservation**: every onset and duration is unchanged from import. This should be exactly 100%, because assignment is metadata ([research] V3 protocol; [doc] "Extraction changes who owns a note, never when it plays").
5. Run on a perfect solution (expect 100%) and on an empty one (expect 0% recall) before any session.

---

## 5. Tasks mapped to the ten workflows

The workflow names below are the ones used in this file. If `08-reconstruction-workflows.md` numbers them differently, match by name.

Time limits are per task. **Success criteria are provisional.** Freeze them, with the decision rules in §10, before the first real session.

| WF | Workflow | Task card wording (shortened) | Material | Success criterion | Limit | Note on current build |
|---|---|---|---|---|---|---|
| WF1 | Orient in a new import | "Take two minutes to look and listen. Tell me how many parts you hear and where the melody sits." | M1, M4 | Part count within ±1 of truth; melody register correct | 3 min | Mostly qualitative; log the first-audition time |
| WF2 | Clean transcription artefacts | "Move every note that isn't really in the music (ghosts, harmonics, broken fragments) to a track called Junk." | M2, M3, M4 | ≥80% of artefacts in Junk; ≤5% of real notes in Junk | 10 min | There is no delete in the reconstruction roll before W2, so "Junk track" stands in for deletion. Say so on the card. |
| WF3 | Extract a melody | "Put the melody (top line) in a track called Melody." | M1, M5 | ≥95% precision and recall for the melody part | 8 min | |
| WF4 | Extract a bass line | "Put the bass line in a track called Bass." | M1, M4 | ≥95% precision and recall | 8 min | |
| WF5 | Separate chord tones from decoration | "This channel mixes held chord tones and quick arpeggio notes. Split them into Pad and Arp." | M5 (quantised), then M4 or M3 (performed) for R08 | ≥95% (M5); ≥90% (M3/M4) | 8 min | This is split-by-length's design case ([doc] split-selection-by-length-design.md) |
| WF6 | Separate interleaved or crossing voices | "Put the alto and tenor into separate tracks. They cross in places." | M1, M2 | ≥90% per part | 12 min | V3 found equal-range counterpoint hard for algorithms (50–68%) [research], so expect human effort here |
| WF7 | Propagate across repeats | "This figure (selected for you) comes back several times. Put every occurrence in Motif." | M4 | All exact and transposed occurrences found; ≤1 false accept | 10 min | Uses Find similar (E2) |
| WF8 | Correct note content | "Fix the five wrong notes marked in bars 3–8 and join the broken notes." | M2 | All fixed; no new errors | 10 min | **After W2 only.** Before W2, skip it, or run it in the separation editor and record that |
| WF9 | Verify by ear and compare readings | "Check by listening that Alto has no stray notes and fix any you find." Later (R24): "Two readings of bars 9–16 are saved. Which is better, and why?" | M2, M4 | Finds ≥3 of 4 planted strays; later, chooses the truth-matching reading and gives a musical reason | 8 min | Plant the four strays in the material beforehand |
| WF10 | Final check and export | "Make sure nothing that belongs in a part is left unassigned, then export the parts." | Any completed task | No omissions or duplicates against truth; timing preserved 100% | 5 min | Optionally reimport into the participant's DAW |

**Planted state.** For tasks that start mid-way (WF9, WF10), prepare a session file (`.cvsproj`) with the earlier work already done. This removes carry-over from a participant's own earlier mistakes. Version these files with the materials.

---

## 6. Within-subject comparisons and counterbalancing

**Two conditions (Studies A–D).** Each participant does both conditions, each on one of a matched material pair, and the same task set in each condition. Use four orders and fill them evenly:

| Order | First condition (material) | Second condition (material) |
|---|---|---|
| 1 | Current (A) | Prototype (B) |
| 2 | Prototype (A) | Current (B) |
| 3 | Current (B) | Prototype (A) |
| 4 | Prototype (B) | Current (A) |

**Three conditions (Study E).** Use a 3 × 3 Latin square over conditions and three matched materials, with six orders if n = 6.

**Controls for carry-over.**
- **Same training per condition.** Read a scripted 3–5 minute walkthrough of the keys and controls that condition uses, on practice material P. Hand over a one-page key card.
- **Think-aloud only on the first task of each condition.** Concurrent think-aloud slows people down, so time measures come from the other tasks.
- **A break between conditions** (5 minutes).
- **A new session file per condition.** Reset settings: the visibility mode, the destination, and the session-persisted mute state ([code] extractionSettings.ts:37-57).

**What not to compare.** Do not compare a participant's own DAW against this app in Studies A–D. V3's H1 protocol includes "C1 conventional manual MIDI editing in the participant's own DAW" ([research] V3 protocol). That belongs in W6, where the question is product value, not interaction design.

---

## 7. Measures

| Measure | Definition | Source | When |
|---|---|---|---|
| **Task time** | First action after "start" to the participant saying "done", or the limit | Log (`task_start`/`task_end`) | Every task |
| **Completion** | Done, gave up, or timed out | Log and facilitator | Every task |
| **Accuracy** | Precision and recall per part, omissions, duplicates, artefacts assigned, timing preservation | Scoring script (§4) | Every scored task |
| **Interaction counts** | Selection gestures, verbs, view changes, auditions and undos per task. **Selection gestures per committed verb** is the main RQ2 metric. | Log | Every task |
| **Hotkey share** | Key-invoked commands ÷ all commands. Report palette commands separately. | Log (`input` field) | Every task; plotted by task index |
| **Edit–audition interval** | Nash-style editing episode: time from the end of one audition to the start of the next, counting only episodes with at least one mutating verb. Also edits per audition and median audition length. | Log (derived, §9.4) | Every task |
| **Errors** | Wrong-owner commits (X or U on notes whose prior owner the participant did not intend, confirmed by quick undo or think-aloud); wrong notes left at the end (scoring) | Log, observation, scoring | Every task |
| **Mode errors** | An action whose effect differed from what the same gesture does outside an active mode, that the participant then reverses or remarks on. Log proxy: a mutating verb undone within 5 s while a mode flag was active (Rapid on, split strip open, a quasimode not held when expected). Confirm each against the screen recording. | Log and video | Study B especially |
| **Recovery time** | From an erroneous action to the moment the intended state is restored. That is undo or reverse, **plus** any reselection until the next correct verb. This captures the cost of the selection being thrown away. | Log (derived) | Every error |
| **Undo use** | Undo count; **undo overshoot** (undo then redo within 3 s); quick-undo rate (a verb undone within 5 s) | Log | Every task |
| **Listening confusion** | `audition_blocked` events; play → stop → listening-control change → play within 10 s; think-aloud code C3 | Log and think-aloud | Studies A and D |
| **Single Ease Question** | "Overall, this task was…" from 1 (very difficult) to 7 (very easy). A short single-item ease rating, attributed to Sauro (K). | Questionnaire | After every task |
| **Workload** | Raw NASA-TLX: six 0–100 subscales (mental, physical, temporal, performance, effort, frustration), unweighted mean. Report frustration separately, after Mark et al. | Questionnaire | After each condition |
| **Notation-dimension items** | Eight short statements (§14.4) covering visibility, progressive evaluation (audibility), consistency, viscosity, premature commitment, provisionality, hidden dependencies and error-proneness. **These are our paraphrases, not Nash's wording.** For his validated items, see [Nash 2015](https://uwe-repository.worktribe.com/OutputFile/834139) [F]. Visibility, progressive evaluation and consistency were his strongest flow predictors (n = 245) [E]. | Questionnaire | After each condition |
| **Flow and creativity support (optional, W6)** | The Creativity Support Index (Cherry & Latulipe 2014 [E] (K)): its Exploration, Results-Worth-Effort, Immersion and Expressiveness factors. The Collaboration items do not fit solo work; report them as not applicable and say so. A validated flow scale such as the FSS-2 (used by McCormack et al. 2019 [E] (K)); check its licence terms before use. | Questionnaire | End of session, W6 only |
| **Confidence** | "How confident are you that every note is in the right track?" from 1 to 7 ([research] V3 protocol item) | Questionnaire | After each scored task |
| **Think-aloud** | Concurrent, on the first task of each condition | Audio and screen recording | First task per condition |
| **Retrospective interview** | Replay two logged moments (the longest recovery, and one mode error or listening confusion) and ask what the participant expected | Interview (§14.5) | End of session |

---

## 8. Self-test diary protocol for Dave (solo expert user)

**Purpose.** To get a baseline (Phase 0) and a running record of the loop while Dave builds. This includes the commercial research's "cheapest falsifier", which has not yet been run: Dave timing himself on four demo tasks, plus a hands-on RipX MIDI-import check ([doc]/[research] audit Q4).

**Protocol.**
1. **Cadence.** At least three real working sessions of 20 minutes or more per week during Phase 0. After that, at least three sessions after each prototype flag lands, before deciding on it.
2. **Logging.** Logging stays on (§9). Before each session, set `cond` and `task` in the study panel.
3. **Material rotation.** Use a different piece or excerpt each session where possible, from M1–M5 or real projects, and note it. Reusing a piece makes you faster because you remember it, not because the tool improved.
4. **ABAB by session** once a prototype exists. Alternate the current build and the prototype across sessions (A, B, A, B, at least four sessions) rather than switching once. This separates the build's effect from your own improvement over time.
5. **Write a diary entry within five minutes of stopping** (template §14.6). Record:
   - material and build;
   - tasks;
   - minutes;
   - the three worst frictions, each with an approximate clock time so you can find it in the log;
   - one surprise or mode error;
   - one "wanted to do but couldn't";
   - your Single Ease Question score;
   - your confidence in the result.
6. **Weekly review.**
   - Run the derived metrics (§9.4).
   - Tag diary frictions with the codebook (§10.4).
   - Write one paragraph: what changed, and what decision it supports.
7. **Four demo tasks, timed.** Before any redesign, time WF3, WF4, WF5 and WF7 on M4 with the current build. Repeat them on the same material only at the end of a phase, and expect a practice effect.

**Honest note on bias.** Dave's diary is useful but limited, and this should be stated wherever its results are reported.
- He designed the system and knows its keys, its intent and its workarounds. So it **cannot reveal discoverability or learnability problems**. Grossman's control group shows that many people never find hotkeys without scaffolding [E].
- His ratings will **favour builds he expects to be better**. Prefer behavioural metrics from the log over ratings.
- **Practice effects** run across every session. ABAB helps but does not remove them.
- He is one person, an expert theorist, with one machine and one audio setup.
- **Rule.** No expensive-to-reverse decision (file 10's table) should rest on the diary alone. Each needs at least three other musicians in Studies A–D.

---

## 9. Instrumentation specification

### 9.1 Principles

- **Local only.** Logs never leave the machine unless the participant or Dave exports them by hand.
- **Opt-in.** Logging is off by default. Turning it on shows a one-screen explanation. A persistent "Logging on" indicator sits in the status footer while it runs.
- **No audio content.** Do not log audio buffers or rendered sound.
- **Minimal musical content.** Do not log note pitches, velocities, exact onsets or durations, file names or track names. Log counts, opaque note-id counts, bar indices, and durations in milliseconds.
- **One emission point.** Log through the command path and the keyboard registry ([code] KC) so that every command emits exactly one event, whether invoked by key, mouse, palette or button. Pointer gestures emit from the gesture commit in `ER`.
- **Cheap.** Buffer writes, flush every few seconds and on window blur, never inside the render loop, and measure the overhead on the 20,000-note case ([doc] part-extraction.md:216-234 gives the current timings to compare against).

### 9.2 File format and location

- **Format.** JSON Lines, one event per line, UTF-8.
- **Location.** The app's data folder, under `interaction-logs/`, named `YYYY-MM-DD_<sid>.jsonl`. Use Tauri's app-data path; no other location.
- **Export.** A study-panel button copies the selected sessions into a zip that the user saves where they choose. **Delete.** A study-panel button deletes the selected sessions.
- **Envelope.** These fields appear on every event:

| Field | Type | Meaning |
|---|---|---|
| `v` | int | Schema version |
| `sid` | string | Random session id (UUID), not derived from anything personal |
| `pid` | string | Participant code set by the facilitator (P01…), or `self` |
| `app` | string | App version and git commit |
| `cond` | string | Condition or flag set, e.g. `current`, `A-fixes`, `R39-hold` |
| `task` | string | Task id from the card, e.g. `WF3-M1a`, or `free` |
| `seq` | int | Monotonic event counter |
| `t` | int | Milliseconds since session start, from a monotonic clock |
| `ev` | string | Event name (§9.3) |
| `ws` | string | `reconstruction` or `separation` |
| `modes` | array | Active mode flags at emission, e.g. `["rapid"]`, `["split_strip"]`, `["hold_extract"]` |

### 9.3 Events

| `ev` | Payload fields | Notes |
|---|---|---|
| `session_start` | `material_id` (set by the facilitator), `note_count`, `ppq`, `track_count`, `flags` | No file name. Hash the file only with consent. |
| `session_end` | `reason` (`quit`, `new_import`, `export`) | |
| `task_start` / `task_end` | `outcome` (`done`, `gave_up`, `timeout`) | Started and ended from the study panel |
| `selection_change` | `gesture` (`click`, `toggle`, `marquee`, `double_click_chord`, `double_click_onset`, `double_click_release`, `arrow_step`, `arrow_extend`, `select_all`, `split_keep_long`, `split_keep_short`, `reselect`, `saved_recall`, `filter`, `chord_rank`), `combine` (`replace`, `add`, `subtract`, `intersect`, `toggle`), `input` (`mouse`, `key`, `palette`), `size_before`, `size_after`, `pages_swept` (marquee) | One event per committed gesture, not per pointer move |
| `selection_pruned` | `reason` (`visibility`, `verb`, `undo`, `destination`), `count` | Emitted even when the UI says nothing (current behaviour) |
| `verb` | `command_id` (registry id), `input`, `affected`, `already_owned`, `dest_index`, `owners_before` (counts per owner index), `latency_ms` | Mutating commands: extract, unassign, move to lane, new track, accept match, and later W2 edits |
| `view_change` | `kind` (`zoom_time`, `zoom_pitch`, `pan`, `page`, `fit`, `reveal_playhead`, `visibility`, `overview_drag`), `input` | Debounce wheel events (one event per 300 ms burst) |
| `audition_start` | `kind` (`transport`, `blip`, `arrow_blip`, `hold`, `loop`, `excerpt`, `match`, `match_in_context`), `filter` (`normal`, `only`, `except`), `scope` (`mix`, `original`, `unassigned`, `active`, `selected_legacy`), `start_bar`, `audible`, `eligible`, `onset_latency_ms` | `onset_latency_ms` = command to first scheduled note; for R23, also measure on an audio-capable machine |
| `audition_stop` | `kind`, `duration_ms`, `reason` (`user`, `end`, `excerpt_end`, `release`) | |
| `audition_blocked` | `reason_code` (enumerate the `silentAuditionReason` and scope-empty messages) | |
| `listening_change` | `control` (`listen_to`, `audition_mode`, `mute`, `solo`, `blend`), `from`, `to`, `implicit` (true when the app changed it, e.g. the mute/solo reset at [code] EW:850-856) | |
| `mode_change` | `mode` (`rapid`, `split_strip`, `pattern_dock`, `hold_extract`, later W2 quasimodes), `on`, `input` | Held modes log on and off at key-down and key-up |
| `undo` / `redo` | `label` (once R11 exists), `depth_after`, `crossed_ws` (bool), `since_last_verb_ms` | |
| `pattern_search` | `seed_size`, `variation`, `results`, `duration_ms`, `blocked_short_seed` (bool) | |
| `pattern_review` | `action` (`focus`, `audition`, `accept`, `reject`, `skip`, `accept_all_confident`), `rank`, `group` (`confident`, `possible`, or none), `input`, `match_size`, `blocked_reason` | |
| `help` | `kind` (`cheatsheet`, `palette_open`, `overlay_shown`), `command_id` for palette runs | Measures discovery |
| `status_shown` | `code` (enumerated status messages) | Lets listening and prune messages be counted |
| `focus_change` | `region` (`roll`, `arrangement`, `dock`, `field`, `window_blur`, `window_focus`) | Used to exclude idle time |
| `checkpoint` (later) | `action` (`create`, `restore`, `ab_toggle`), `count` | R24 |
| `proposal` (later) | `source`, `action` (`show`, `audition_alt`, `accept`, `reject`), `size`, `moved_outside_scope` | R20, R30, R33 |

### 9.4 Derived metrics (analysis script, not the app)

- **Editing episode** (Nash-style): for each `audition_start`, find the previous `audition_stop`. If at least one `verb` falls between them, the episode length is the gap. Report the median per participant per condition, plus **edits per audition** and median `audition_stop.duration_ms`.
- **Edit → hear latency:** the time from each `verb` to the next `audition_start`. Report the median.
- **Selection gestures per committed verb:** `selection_change` count ÷ `verb` count, per task.
- **Reselect after undo:** `selection_change` events between an `undo` and the next `verb`.
- **Hotkey share:** commands with `input: key` ÷ all commands, per task in sequence. This gives the learning curve.
- **Quick undo:** a `verb` followed by `undo` within 5 s. Report its rate per 100 verbs.
- **Mode-error candidate:** a quick undo where `modes` at the verb was non-empty, or where the gesture is one whose meaning depends on a mode. Each candidate goes to video review (confirmed, rejected, unclear).
- **Recovery time:** from an erroneous verb (confirmed in review) to the next verb that achieves the intended change.
- **Listening confusion:** count `audition_blocked`, plus the pattern play → stop → `listening_change` → play within 10 s.
- **Idle exclusion:** remove gaps longer than 60 s, and periods after `window_blur`, from time measures. Report how much time was removed.

### 9.5 What is never logged

Audio; note pitches, velocities, onsets or durations; file paths or names; track names; free text typed into fields; screen images. The screen recording, if consented, is separate from the logs (§12).

---

## 10. Analysis plan

### 10.1 Before any session: freeze the decision rules

Write the rules down and date them. The thresholds below are proposals (our judgement). Change them before the pilot if you like, never after you have seen the data.

| Study | Ship the prototype as default if… | Drop or redesign if… |
|---|---|---|
| A (fixes) | Median task time is not worse by more than 10%, **and** selection gestures per verb fall for at least n−1 participants, **and** wrong-owner commits do not rise | Any participant's accuracy falls by more than 5 points with no other explanation |
| B (held vs latched) | Confirmed mode errors with hold are at most half those with latched Rapid, with median time within 10% | Two or more participants report strain or abandon the held key |
| C (pattern review) | False accepts do not rise, and review time per match falls; V3's own rule: fewer than one rejection per two accepts ([research]) | False accepts rise for two or more participants |
| D (listening) | Listening-confusion events fall for at least n−1 participants, and the median editing episode shortens | Accuracy on WF9 falls |
| E (first assisted) | V3's E5 rule: scoped re-solve beats manual correction on time with accuracy within 1 point ([research]); markers produce no rise in misses in **unmarked** regions | Misses in unmarked regions rise; this is the omission test (Parasuraman & Manzey [F] (K)) |

### 10.2 Quantitative analysis for small N

- **Report every participant's value** in a table or a paired-dot plot, one line per person from condition A to condition B. With n ≤ 8, the individual pattern is the result.
- **Paired difference per participant** (prototype minus current) for time, accuracy, gestures per verb, editing-episode median, TLX and SEQ. Summarise with the **median difference** and **"k of n participants improved"**.
- **Inference, used descriptively only.**
  - An exact sign test on k of n is acceptable. Note that with n = 4 even 4 of 4 gives p = .125 two-sided, so no small study here is "significant", and that is expected.
  - A Wilcoxon signed-rank test only for n ≥ 6, reported as descriptive.
  - A bootstrap interval on the median difference is optional; say it is unstable at this size.
- **No multiple-comparison fishing.** Each study has one primary measure (§1 table). Everything else is secondary and labelled exploratory.
- **Order effects.** Compare first-condition against second-condition performance regardless of build. If the second condition is consistently faster whatever the build, practice dominates. Report it, and lean on within-order comparisons.
- **Accuracy and time together.** Report time at the accuracy achieved. A faster but less accurate condition is not a win. Where the limit was hit, report accuracy at the limit.

### 10.3 Learning curves

- Plot hotkey share, task time and gestures per verb against task index within a session, and against session number for the diary.
- Do not fit models to n ≤ 8. Describe the shape: flat, falling, plateau.
- For RQ8, a rising hotkey share in the overlay condition alongside a flat one in the control is the pattern ExposeHK produced (94% against 35% with tooltips, N=36 [E]). Look for the shape, not the numbers.

### 10.4 Qualitative coding

**Codebook** (start with these codes and add as needed):

| Code | Meaning |
|---|---|
| C1 lost selection | The selection disappeared, or had to be rebuilt |
| C2 ownership uncertainty | Unsure which track notes belong to before committing |
| C3 listening confusion | Couldn't hear what they expected, or heard what they didn't |
| C4 mode surprise | A gesture did something different from what was expected because of a mode or a sticky destination |
| C5 key discovery | Found, asked for or failed to find a shortcut |
| C6 viscosity | Repetitive actions; "I have to do this one by one" |
| C7 over-trust | Accepted a suggestion without checking it |
| C8 omission | Didn't check an unflagged region that had errors |
| C9 musical disagreement | The participant's reading differs from the ground truth, so score both and discuss |
| C10 flow or delight | Moments of fluent work, or praise |

**Process.**
1. Code the think-aloud and interview notes within 48 hours, against the log timeline.
2. Count codes per participant per condition.
3. Pull one or two verbatim quotes per code.
4. If possible, have a second person code one session independently and discuss the disagreements. Do not report an agreement statistic at this size.

**C9 matters.** Ground truth is a reading, not the only right answer. Voice and stream separations are task-relative (Cambouropoulos 2008 [F] (K)). Where a participant gives a defensible musical reason, rescore against their reading and report both.

---

## 11. Session script with timings (about 90 minutes, two studies)

| Clock | Duration | Step | Facilitator notes |
|---|---|---|---|
| 0:00 | 5 min | Welcome and consent (§12; form §14.7) | Explain the purpose: "We're testing the software, not you." Ask for screen and voice recording consent separately. Turn logging on in front of the participant. |
| 0:05 | 5 min | Background questions | MIDI editing years, main tools, keyboard or mouse habit, optional colour-vision question (with the reason stated) |
| 0:10 | 5 min | Condition 1 training on practice material P | Read the scripted walkthrough for this condition. Hand over its key card. Let them try for two minutes. |
| 0:15 | 25 min | **Condition 1 tasks** (2–3 task cards) | First task with think-aloud ("say what you're looking for and what you expect to happen"); the others silent. SEQ and confidence after each task. Don't help unless the participant is stuck for 60 s, and log each assist. |
| 0:40 | 4 min | Post-condition questionnaire | NASA-TLX raw; the eight notation-dimension items (§14.4) |
| 0:44 | 5 min | Break | Load the next condition: new session file, settings reset, flags set |
| 0:49 | 5 min | Condition 2 training | Same script structure |
| 0:54 | 25 min | **Condition 2 tasks** | Same protocol, matched material |
| 1:19 | 4 min | Post-condition questionnaire | As before |
| 1:23 | 5 min | Retrospective interview (§14.5) | Replay two marked moments from the log or video |
| 1:28 | 2 min | Debrief | Thanks, compensation, how to withdraw later. Stop logging and export in front of them. |

**During tasks the facilitator:** watches without leading; notes timestamps for anything surprising on the observation sheet (§14.2); writes down every assist; never says whether an answer is right.

---

## 12. Consent and ethics

Dave is an independent developer, so no institutional ethics board reviews this. The practices below are the ordinary standard for low-risk usability research and should be followed anyway. If he ever wants to publish the results academically, he would need an ethics review before collecting data.

- **Informed consent, in writing.** The form should say, in plain language:
  - what the study is;
  - what is recorded: interaction logs, and optionally screen and voice;
  - how long the session takes;
  - that participation is voluntary;
  - that the participant can stop at any time without giving a reason, and still receive the thank-you.
- **Separate opt-ins** for:
  - screen recording;
  - voice recording;
  - quoting their words in anything shared, anonymously;
  - keeping their data for a future study.
- **Data minimisation.**
  - Collect only what the measures need.
  - Logs carry no names, only participant codes (P01…). The code-to-name key is stored separately from the data, or not kept at all.
  - Ask colour vision and similar health-adjacent questions only when relevant, optionally.
- **Storage and retention.**
  - Keep data on an encrypted disk.
  - Delete raw screen and voice recordings once coding is done, by a date stated on the form.
  - Keep anonymised logs and coded notes longer only if consented.
- **Right to withdraw.** Participants can withdraw their data after the session by contacting Dave, up to a stated date (for example, when the results are written up). After that the data are anonymised and cannot be singled out.
- **No deception.** Prototype conditions are described neutrally ("version 1", "version 2"), without saying which is new. Not disclosing which build is the prototype is acceptable blinding; say so in the debrief.
- **Their music.** Never ask participants to bring their own or clients' MIDI or audio. Use the prepared materials only, so no third-party or confidential music enters the logs or recordings.
- **Power and pressure.** Do not recruit people Dave teaches, supervises or employs. Compensation must not depend on completing the session or on ratings.
- **Adults only.**
- **Software risk.** If the participant's own machine is used, say that the build is unsigned development software, and offer the alternative of using Dave's machine.

---

## 13. Pilot checklist

Run a full pilot with one person, ideally not Dave, and fix what breaks before the first real session.

- [ ] Each condition's flags produce exactly the intended differences. Click through every changed feature in both builds.
- [ ] Logging: turns on and off; the indicator shows; events appear for key, mouse and palette invocations of the same command; export and delete work; there is no measurable slowdown on the 20,000-note case.
- [ ] Every material loads. Note counts match the manifests. Seeds are recorded.
- [ ] The scoring script gives 100% on a perfect solution, 0% recall on an empty one, and sensible numbers on a deliberately half-done solution.
- [ ] Timing preservation check passes on an untouched export.
- [ ] Planted session files (WF9, WF10) open in both builds.
- [ ] Audio: the device and buffer settings are fixed and written down. Measure the onset latency of a blip and of transport start on this machine (the docs report only headless timings; [doc] part-extraction.md:216-234).
- [ ] Screen recorder runs; the clock is visible or synced with the log `t`.
- [ ] Task cards, key cards, observation sheets, questionnaires and consent forms are printed or ready on a second screen.
- [ ] The reset procedure between conditions is written down: new session, settings, flags, logging `cond`.
- [ ] The decision rules (§10.1) and success criteria (§5) are frozen and dated.
- [ ] The whole session fits in 90 minutes with the pilot participant. If not, cut a task, not the break.
- [ ] Analysis scripts run end to end on the pilot logs.

---

## 14. Templates

### 14.1 Task card

```
TASK  WF3-M1a                         Time limit: 8 minutes
------------------------------------------------------------
Material: "Chorale A" (already open)
Goal:     Put the melody (the top line) into a track called "Melody".
          Leave everything else where it is.
Done when: you say "done". You don't need to export.
Notes:    You can listen as often as you like.
          If you get stuck, say so; that is useful to us.
------------------------------------------------------------
After the task: two quick questions on the next card.
```

### 14.2 Observation sheet (one per task)

```
Participant: P__   Condition: ____   Task: ____   Order: _
Start (clock): __:__   End: __:__   Outcome: done / gave up / timeout
Assists (time, what was said): ______________________________

Time   | What happened                          | Code (C1-C10) | Log check?
-------|----------------------------------------|---------------|-----------
       |                                        |               |
       |                                        |               |

Moments to replay in the interview (time + why): ____________
Facilitator's one-line summary: ____________________________
```

### 14.3 Post-task questions

1. Overall, this task was: 1 very difficult · 2 · 3 · 4 · 5 · 6 · 7 very easy
2. How confident are you that every note is in the right track? 1 not at all · … · 7 completely
3. (First task of each condition only) Was there a moment where the software did something you didn't expect? What was it?

### 14.4 Post-condition questionnaire

Raw NASA-TLX: six sliders from 0 to 100 (mental demand, physical demand, temporal demand, performance, effort, frustration).

Notation-dimension items. These are **our paraphrases** and not Nash's validated wording; use his items from Nash (2015) if you want comparability with his data. Rate each from 1 (strongly disagree) to 7 (strongly agree).

1. *Visibility:* I could see which part each note belonged to whenever I needed to.
2. *Progressive evaluation:* I could hear the result of a change as soon as I wanted to.
3. *Consistency:* the same key or gesture always did the same kind of thing.
4. *Viscosity:* changing my mind about a group of notes was quick.
5. *Premature commitment:* I had to decide things before I was ready to.
6. *Provisionality:* I could try an idea out without committing to it.
7. *Hidden dependencies:* things changed that I didn't expect, or I couldn't tell why I heard what I heard.
8. *Error-proneness:* it was easy to make mistakes I then had to undo.

Items 5, 7 and 8 are negatively phrased. Reverse-score them when you summarise.

### 14.5 Retrospective interview guide (about 5 minutes)

1. Play the first marked moment: "What were you expecting to happen here? What happened instead?"
2. Play the second marked moment: same questions.
3. "Which version would you rather use for a real arrangement, and why?" The versions are referred to neutrally as 1 and 2.
4. "Was there anything you wanted to do and couldn't find?"
5. "Is there anything you'd never trust the software to do for you?" ([research] V3 protocol question)
6. "Anything else?"

### 14.6 Diary entry (Dave)

```
Date / session id: ________   Build/flags: ________   Minutes: ___
Material: ________ (new / repeated)
Tasks (WF ids): ________
Worst three frictions (approx clock time, what, code):
  1. __:__ ____________________________________ C__
  2. __:__ ____________________________________ C__
  3. __:__ ____________________________________ C__
One surprise or mode error: _______________________________
Wanted to do but couldn't: ________________________________
Ease (1-7): __   Confidence in result (1-7): __
Would this change a roadmap decision? Which R-id? __________
```

### 14.7 Consent form outline

```
Study: Testing a MIDI part-extraction editor            Facilitator: [your name]
What you'll do: about 90 minutes of editing tasks on prepared music, plus short
questionnaires and a brief interview.
What we record: anonymous interaction logs (which commands you used and when; no
music content, no audio). Optional (tick to agree):
  [ ] screen recording     [ ] voice recording
  [ ] anonymous quotes of what I say may be used in written results
  [ ] my anonymised data may be kept for a future study
Your rights: taking part is voluntary. You can stop at any time without giving a
reason, and you will still receive the thank-you. You can ask for your data to be
withdrawn until [date]; after that it is anonymised and can't be singled out.
Storage: encrypted disk; recordings deleted by [date]; you are identified only by
a code.
Contact for questions or withdrawal: [how to reach the facilitator]
I have read this and agree to take part.  Signature/date: ____________
```

### 14.8 Decision-rule record (freeze before the pilot)

```
Study: __   Date frozen: ____   Primary measure: ______________
Ship-as-default rule: _____________________________________
Drop/redesign rule: _______________________________________
Success criteria per task (from §5), any changes and why: _______
Signed (Dave): ____
```

---

## What this protocol cannot settle

- **Generalisation.** With n ≤ 8 and one facilitator who is also the designer, results show large effects and clear failures for these materials and these people, not for musicians in general.
- **Material dependence.** Chorales, chiptune and Basic Pitch transcriptions may not represent Melodyne output, whose error rates on Dave's material are unknown.
- **Ground truth is a reading.** Where musicians disagree with it, both readings are reported (code C9).
- **Latency.** Latency-sensitive features (hold-to-hear, skimming) need an audio-capable machine and in-person sessions. The repo's timings are from headless Chromium with no GPU ([doc]).
- **Unverified references.** The Single Ease Question, CSI, FSS-2 and the 50 ms matching tolerance are cited from prior knowledge (K). Check their exact wording, licence or defaults before use.
