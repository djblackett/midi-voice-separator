# Local context and demonstration tasks for "Recovering editable musical structure from audio and MIDI"

Prepared 2026-12-20 from local project materials only (no web research, no contact with anyone, nothing installed, nothing in the repository modified). Sources are cited by local path. Repository facts were read with `git show` / `git ls-tree` / `git grep` on the read-only clone at `EXAMPLE_READ_ONLY_CHECKOUT` (remote branches as already fetched; newest is `origin/feat/e1-interactive-part-extraction` @ `ad856d3`, 2026-12-19 20:31 -0400; the clone was not re-fetched, so anything pushed later is not covered). Repository citations use the form `repo@<commit>:<path>`.

**How to read these notes.** Three kinds of statement are kept apart throughout:
- **[doc claim]**: what a research document says (with its date). V3, V4 and the symbolic-engine study are all dated 2026-12-20, the same day as these notes, and related technical research may be running concurrently. Their conclusions are recorded as claims, not as established facts.
- **[verified in code]**: something I checked directly in the repository (file present, function present, string absent).
- **[inference]**: my reasoning from the above. Timings for baseline workflows are always **[assumption]** unless someone observes them.

No human participant took part in any of the technical research. Every "musician" in V3/V4 is simulated.

Source documents read:

| Short name | Path | Date |
|---|---|---|
| V3 (musician-guided MIDI reconstruction) | /mnt/project-files/midi-voice-research/v3/ | 2026-12-20; repo basis `c3e2167` (T2), E1 `ad856d3` read but not run |
| V4 (repair of audio-derived MIDI) | /mnt/project-files/midi-voice-research/v4/ | 2026-12-20; repo basis `ad856d3` and `c3e2167` |
| Symbolic engine study | /mnt/project-files/symbolic-music-engine-research/01-executive-summary.md | 2026-12-20; independent of V1–V4 |
| V1/V2 dataset tables | /mnt/project-files/midi-voice-research/06-datasets-and-evaluation.md; /mnt/project-files/midi-voice-research/v2/04-dataset-assessment-v2.md | 2026-12-19 ("licence statements are as read on the cited page that day") |
| Earlier commercial research | /mnt/project-files/music-software-opportunities/ (01, 07, 08, 09, 10, 12, data/*.csv) | 2026-12-19 |

---

## 1. What V3's musician-benefit protocol (09) already covers, and which commercial questions it leaves open

### Takeaway
V3 09 is a usability/effort protocol: it measures whether the tool saves an experienced MIDI editor time and effort on fixed excerpts versus manual DAW editing and versus automatic separation plus correction. It contains no question about who has this problem, how often, what they use or pay today, or what would make them buy; those must be added for the commercial investigation, and the protocol should otherwise be reused as written.

### Cited Findings
**Structure (doc claim, V3 09, 2026-12-20).**
- Two study types, "never mixed in reporting": **S** = simulated interaction cost (a scripted user with a gesture model; "cheap, repeatable, and blind to perception, fatigue and trust"), executed in P2 for E5-like strategies; **H** = human usability study, **not executed** — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)
- **Participants (H1):** 5–8 musicians who already edit MIDI (arrangers, transcribers, producers); record years of MIDI editing and DAW. Stated purpose: "Enough to find large effects and usability failures; not enough for population claims." — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)
- **Material:** 6 excerpts of 16–32 bars, each with a known target (notated parts or a musician-agreed reference reconstruction), in three matched pairs: (a) chorale or string-quartet texture, (b) piano with accompaniment figures, (c) audio-transcribed MIDI (Melodyne if available; label the source). Include one excerpt with a recurring motif and one with an arpeggiated accompaniment. Development or new material only; never the repository's reserved families — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)
- **Task:** "Extract the melody, the bass and the accompaniment into three tracks, as you would before arranging." Target interpretation agreed before the session; acceptable alternative readings listed — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)
- **Conditions (within-subject, Latin square on condition × excerpt pair):** C1 conventional manual editing in the participant's own DAW (baseline, record DAW); C2 progressive manual extraction in E1; C3 E1 + query-by-example (E2/E3); C4 E1 + part-profile suggestions (E4); C5 automatic separation (Global) + manual correction; C6 hybrid seed–search–complete–correct (E2–E5). 5 minutes training per tool on a separate excerpt; 15-minute limit per excerpt — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)
- **Measures:** completion time; selection gestures (selection, brush, lasso); suggestions accepted/rejected/edited with time on each; review time; incorrect notes needing correction; final accuracy vs agreed reading(s); timing preservation (onset and release of every note unchanged, "should be exactly 100%: assignment is metadata"); NASA-TLX raw after each condition; confidence 1–7; think-aloud on one excerpt; post-session interview question "what would you never trust the tool with?" — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)
- **Analysis:** per-participant paired differences against C1 and C5 (time, accuracy at fixed time limit, TLX); medians and every participant's values; "with n ≤ 8, no significance claims beyond large consistent effects"; report failures and abandoned suggestions in full — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)
- **Provisional decision rule (to freeze before the session):** E2 ships to preview if C3 cuts median completion time ≥ 20% vs C2 with no loss of final accuracy and participants reject fewer than one suggestion per two accepted; E5 ships if C6 beats C5 on time with accuracy within 1 point — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)
- **S2 (to run before H1):** extend P2 with gesture costs (e.g. click 1, lasso 3, brush stroke 2, review of one suggestion 1.5) and ±50% sensitivity; strategies C2, C3, C5, C6; flag ranking flips; inputs development material plus "the musician's own Melodyne exports once available" — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)
- V4 open question 5 points back to this protocol to measure the cost ratio c that decides whether a repair queue is worth opening — [V4 09](../../external-investigation-v4/v4/09-negative-results-and-open-questions.md)
- V3 lists risks H1 should measure: result floods in dense passages, overlapping ghost outlines, over-trust of "confident", re-solves moving notes the musician looked at, unclear mode vocabulary, and segment gestures being harder on interleaved lines than P2 assumes ("measure brush success rate in H1") — [V3 08](../../external-investigation-v3/v3/08-interaction-design.md)

**What 09 does not ask (checked against the full text of V3 09).** None of the following appears in the protocol:
- Who encounters this workflow, and how frequently (per week/month/project); which segments (transcribers, arrangers, producers, choir/education, copyists) — participants are screened only for already editing MIDI.
- How they solve it now outside the session: which tools (DAW split functions, Melodyne's editor, notation import, hiring someone), how long it takes in their real work. C1 records only the DAW used in-session.
- What they have purchased (transcription software, Melodyne edition, DAW, Divisimate-type tools, paid human cleanup) and recurring costs (subscriptions, per-job fees, their own billable hours).
- Adoption motivation and switching triggers; who decides/pays (self, employer, school).
- Which capabilities affect purchase (e.g. timing preservation, query-by-example, repair, MusicXML vs MIDI export, local-first processing, price model), and minimum acceptable quality ("what would you never trust" is a trust question, not a purchase question).
- Willingness to pay of any kind; the decision rule is a ship-to-preview rule, not a commercial gate.

**Material in the earlier commercial research that can fill these gaps.**
- The playbook's signal ladder: compliment → stated intent → past behaviour described → low-cost commitment → workflow change → money, with "a proposal advances only on the last two" — 09-validation-playbook.md (external archive `music-software-opportunities/09-validation-playbook.md`, unavailable in this checkout)
- Draft interview guides (DAW-first composers, copyists, MuseScore hobbyists, etc.) built on "ask about the last real time, not about the future, and do not pitch until the end", including "Have you ever paid someone or a tool to do any of this? What, and how much?" and "What would make you not trust a tool that changed your notes?" — 09-validation-playbook.md (external archive `music-software-opportunities/09-validation-playbook.md`, unavailable in this checkout). All are marked "Draft — not sent or published; needs the project owner's approval before any use."
- Ground rules: say plainly that he is the developer, follow venue rules, collect only what a decision needs, take deposits only through a merchant of record — 09-validation-playbook.md (external archive `music-software-opportunities/09-validation-playbook.md`, unavailable in this checkout)

### Inferences
- The writer can adapt 09 by adding a short pre-session screener/interview block (frequency, current method and time, purchases and recurring costs, who pays, last real instance) and a post-session purchase block (which capabilities mattered, would they switch, price band as weak evidence only), keeping tasks, conditions, measures and analysis unchanged.
- Recruiting "musicians who already edit MIDI" selects people who can already do C1 efficiently; for commercial questions the screener should also record whether they work with **audio-transcription MIDI** specifically (Melodyne, Basic Pitch, Klangio, etc.), because the product's distinctive input is that.
- C3–C6 depend on E2–E5, none of which is built (section 3). Today only C1, C2 and C5 are runnable.

### Gaps
- No participant pool, recruitment route or incentive is defined in 09.
- 09 gives no rule for excerpt licensing beyond "development or new material"; the demo/legal constraints in section 6 have to be added.

---

## 2. What V3's simulated correction-effort experiments found (simulation only)

### Takeaway
All "effort" numbers in V3 come from a scripted user correcting the earliest wrong segment with one gesture; they rank strategies against each other on notated (not transcribed) polyphony and say nothing about real productivity, demand or willingness to pay. The headline: an automatic first pass ("Global") labelled from one confirmed fragment per part, then corrected, needed a median of 8 simulated gestures to reach 100% over 60 pieces (2 for chorales), fewer than any anchor-first strategy; whole-piece re-solving disturbed already-correct notes.

### Cited Findings
**Setup (doc claim, V3 05 §P1–P2).**
- Material: 60 development pieces already exposed in V1/V2 (30 Bach chorales, 15 Palestrina, 15 Monteverdi) from the music21 10.5.2 corpus; none from the repository's reserved families. These are notated scores, not transcriptions — [V3 05](../../external-investigation-v3/v3/05-experiments.md)
- Simulated musician starts by confirming one 4-note fragment per part, then repeatedly corrects the earliest wrong *segment* (maximal run of consecutive notes of one true part sharing one wrong label) with one gesture "as with the editor's follow-line brush", or with "click" confirms only its first note. "Scoped" re-solves within 8 quarters of the correction; "fixed" changes only corrected notes. Medians over pieces; cap 120 gestures — [V3 05](../../external-investigation-v3/v3/05-experiments.md)
- Parameters (scope window 8 quarters etc.) were set once, not tuned — [V3 05 "What was not done"](../../external-investigation-v3/v3/05-experiments.md)

**P2 results, all 60 pieces (doc claim, labelled [measured, simulated user] in V3).**

| Strategy | start accuracy % | gestures to 95% | to 100% | unfinished at cap | notes confirmed | correct notes disturbed |
|---|--:|--:|--:|--:|--:|--:|
| Global, then correct (fixed) | 80.5 | 6 | 8 | 6 | 49 | 0 |
| Contig, then correct | 53.3 | 13 | 15 | 5 | 125 | 0 |
| anchored sweep, scoped re-solve | 61.1 | 15 | 18 | 13 | 58 | 50 |
| anchored sweep, global re-solve | 61.1 | 21 | 26 | 16 | 70 | 162 |
| anchored sweep, scoped, click gestures | 61.1 | 26 | 30 | 21 | 30 | 76 |
| constrained path cover, scoped | 38.6 | 31 | 34 | 11 | 172 | 70 |
| path cover, then correct | 40.9 | 32 | 35 | 8 | 176 | 0 |
| register, then correct | 69.3 | 32 | 40 | 18 | 98 | 0 |

Source: [V3 05 §P2](../../external-investigation-v3/v3/05-experiments.md)
- By family, Global-then-correct reached 100% in a median of **2** gestures on chorales, **54** on Palestrina, **78** on Monteverdi — [V3 05](../../external-investigation-v3/v3/05-experiments.md)
- Whole-piece re-solving disturbed a median of 162 correct notes per piece (a median of 1,878 in the Monteverdi madrigals); scoping cut that to 50 and gestures from 26 to 18 — [V3 05 finding 13](../../external-investigation-v3/v3/05-experiments.md)
- Click gestures: 30 notes confirmed vs 58 but 30 gestures vs 18; "Which is less effort for a person depends on gesture cost; only a human study can say (H1)" — [V3 05 finding 14](../../external-investigation-v3/v3/05-experiments.md)
- The most promising combination (repository Global with hard locks inside scoped re-solve) was **not runnable** from the offline lab and is untested — [V3 05 finding 15](../../external-investigation-v3/v3/05-experiments.md)
- Stated limitation: the segment-gesture model "may be optimistic for interleaved lines" — [V3 12 Limitations](../../external-investigation-v3/v3/12-open-questions-and-negative-findings.md)

**P1 (few-example completion accuracy, simulated anchors).** Repository Global/Balanced then label from anchors: 72.5% at k=1 fragment per part (chorales 92.9%); bidirectional anchored sweep best at k=8 (80.8%, chorales 97.0%); Palestrina/Monteverdi 50–68% for every method even at k=8 — [V3 05 §P1](../../external-investigation-v3/v3/05-experiments.md)

**P3 (polyphonic destination parts, piano hands, 3 JKU piano pieces).** Fixed split pitch from one example bar per hand: 85.8% (k=1) → 88.8% (k=8); five-feature naive-Bayes profile 75.9% → 86.4% — [V3 05 §P3](../../external-investigation-v3/v3/05-experiments.md)

**Related cost model in V4 (also not a user study).** "Downstream manual effort is a cost model (debt = residual + 2 × false corrections), not a user study or an E1 simulation" — [V4 09](../../external-investigation-v4/v4/09-negative-results-and-open-questions.md). Recommended policy reduced debt on all five corrupted subsets (−0.6% to −31%); unrestricted audio-assisted repair increased debt by +27% on held-out pieces with design errors — [V4 05 lines ~241–244](../../external-investigation-v4/v4/05-results.md)

### Inferences
- These results can support only a claim like "in simulation, an automatic first pass plus musician correction needed fewer correction gestures than the alternatives tested on notated chorales and Renaissance polyphony". They cannot support time saved per real file, frequency of need, demand, or price.
- The material is notated polyphony, not audio-transcription MIDI; P2 was not run on Basic Pitch or Melodyne output, so the product's core input case has no correction-effort evidence at all.
- Gesture counts are unweighted; S2 (weights + sensitivity) was proposed but not run.

### Gaps
- No real gesture costs, no timing per gesture, no human data (H1 not executed).
- No correction-effort simulation on transcription MIDI or on the E1 workspace itself.

---

## 3. Current product capability inventory (implemented / partial / planned)

### Takeaway
As of `ad856d3` (2026-12-19), the product is a desktop (Tauri) and localhost-browser editor that can: separate voices automatically with locks and confidence, let a musician correct them with many selection/paint tools, extract notes by hand into named polyphonic destination tracks without changing timing, preserve controllers, and export **MIDI only** (parts export or voices export). Query-by-example, batch extraction, track profiles, user-constrained reconstruction (E2–E5), the repair suggestion layer (R1–R5) and any MusicXML export are **not implemented**. There is still **no LICENSE file** on any branch.

### Cited Findings
**Repository state (verified in code unless marked).**
- Branch heads (verified via `git log`): `ad856d3` E1 2026-12-19 20:31; `4279837` workspace 20:14; `668004f` ownership layer + session format 3 20:01; `c3e2167` T2 18:47; `e9548d0` M5B; `b5d729d` T0/T1 timing replay; `2b29016` real-music contested links; `5848df6` M4.5 analysis lab; `origin/main` `ba986fb` 2026-07-16; `feat/session-and-shortcuts` `708522c` 2026-08-10; `prep/offline-browser-baseline` `82daed4` 2026-12-12. Several branches are grafted (shallow), so per-feature first-commit dates are not recoverable; dates below are "present by" dates.
- **No LICENSE/COPYING file on any of the 14 remote branches** (verified with `git ls-tree -r` on each). `package.json` has `"private": true`; the Rust workspace sets `publish = false`; neither declares a licence (verified, `repo@ad856d3:package.json`, `repo@ad856d3:Cargo.toml`).
- Product still named "Chiptune Voice Separator" (`repo@ad856d3:README.md`); the earlier commercial research recommends rebranding — 10-development-strategy.md (external archive `music-software-opportunities/10-development-strategy.md`, unavailable in this checkout)
- Rust engine crate dependencies: `serde`, `serde_json`, `midly 0.5.3` (verified, `repo@ad856d3:crates/voice-engine/Cargo.toml`). Workspace members: `crates/voice-engine`, `crates/browser-server` ("the localhost host for browser mode (standard library HTTP)"); `src-tauri` excluded (verified, `repo@ad856d3:Cargo.toml`, README).
- No WebAssembly build: `wasm` appears only in `agents.md` (toolchain note) and as a MIME type in the browser server; `std::time::Instant` is still used in `crates/voice-engine/src/analysis/control.rs` (verified). "Browser mode" is a localhost Rust server, not in-browser processing (README, verified).

**Inventory.**

| Capability | Status | Evidence |
|---|---|---|
| MIDI import (Standard MIDI File via `midly`), normalization | Implemented | README "Current capabilities" (`repo@ad856d3:README.md`) |
| Audio import / audio decoding | **Not present** | README "Non-capabilities: … audio separation, or machine learning"; V4 07 §6 "The app imports MIDI only today. No audio decoding exists in `voice-engine`" — [V4 07](../../external-investigation-v4/v4/07-repair-architecture.md) |
| Automatic voice separation (heuristic, strategies Balanced/Channel/Register/Strict channel; Greedy or Global search; confidence + reason codes; locks survive re-run) | Implemented (present by `708522c`, 2026-08-10 and earlier) | README |
| Correction tools: paint (pencil, brush, lasso, wand, follow-line brush), paint protection, pitch-range markers, assignment rules, selection ladder (`E`/`Shift+E`: chord → onset/release cluster → arpeggio → phrase → bar → repeats → voice → all), review queue, smart-fix suggestions (voice-level), "Why this voice?", second-opinion disagreement queue, voice lanes, voice threads, arpeggio-figure detection | Implemented (all present in README by `708522c`, 2026-08-10) | README; files `src/features/piano-roll/selectionLadder.ts`, `src/domain/midi/reviewQueue.ts` (verified present) |
| Scoped re-solve (re-decide only a selected region; corrections as fixed seeds; outside pinned) | Implemented (by `708522c`) | README; `src/domain/midi/scopedResolve.ts` (verified) |
| Repeat propagation (copy corrected assignment to identical bars) | Implemented, **exact and bar-aligned only**: "a figure that repeats off the barline, or that returns transposed, is not matched" | README; `src/domain/midi/repeatGroups.ts` (verified) |
| Manual note repair (edit pitch/timing/duration/velocity, draw, delete), stored as "a sparse layer over the immutable import" | Implemented (by `708522c`) — manual only, no suggestions | README ("Note repair mode"; "Note repair is a small correction workflow, not a DAW") |
| A/B comparison, snapshots, assignment diff, sessions (`.cvsproj`), crash recovery, undo/redo | Implemented | README |
| **E1 part-extraction workspace**: destination tracks (`N`, `Shift+N`), extract `X`, unassign `U`, rapid extraction `R`, views Unassigned / With context / All tracks / Active track (`V`), five listening choices, mute/solo, Export parts | **Implemented** in `668004f`/`4279837`/`ad856d3` (2026-12-19) | `repo@ad856d3:docs/part-extraction.md`; roadmap "E1 … Implemented" (`repo@ad856d3:docs/structure-aware-separation/roadmap.md`) |
| Ownership layer: stores note ids only, 256-bucket copy-on-write map; invariants "Every note is unassigned or on exactly one track", "Note content is the same object before and after any extraction command", "Identical unisons stay separate notes"; checked by seeded random sessions in `partExtraction.test.ts` | Implemented (`668004f`) | `repo@ad856d3:docs/part-extraction.md`; files `src/domain/midi/partExtraction.ts`, `noteOwnership.ts` (verified) |
| Polyphonic destination tracks | Implemented ("A destination track starts empty, may be polyphonic") | `repo@ad856d3:docs/part-extraction.md` |
| Timing preservation on extraction/export | Implemented by design: "Extraction changes who owns a note, never when it plays"; parts export keeps ticks, lengths, pitch, velocity, channel, PPQ, tempo, time signatures; nested same-pitch/channel notes go to an "(overlap n)" companion track so no length changes; browser e2e compares export with original "by a separate MIDI reader" | `repo@ad856d3:docs/part-extraction.md`; `buildPartsExport` in `src/domain/midi/partExtraction.ts` (verified: "Notes keep their original channel, pitch, velocity and ticks") |
| Controllers in parts export | Implemented (`ad856d3`): controllers, pitch bend, program, pressure kept on a per-source "Controllers" track, **not divided among parts**; key signatures, lyrics, markers, text, SysEx **not exported** | `repo@ad856d3:docs/part-extraction.md`; `crates/voice-engine/src/midi/control_events.rs` (verified present) |
| Parts export format | **MIDI only** (one MIDI track per destination track; optional "Unassigned" track) via the existing Rust exporter and round-trip verifier | `repo@ad856d3:docs/part-extraction.md` |
| MusicXML export or import | **Not present.** No occurrence of "musicxml" in code on any branch; only in archived research docs on `feat/transcription-robustness` (verified with `git grep`). The commercial research lists a MusicXML writer as the shared foundation still to build (4–8 weeks estimate) | 08-product-proposals.md (external archive `music-software-opportunities/08-product-proposals.md`, unavailable in this checkout), 10-development-strategy.md (external archive `music-software-opportunities/10-development-strategy.md`, unavailable in this checkout) |
| Pitch spelling, beat/meter/quantization stage | Not present ("the engine currently takes meter only from time signatures") | 08-product-proposals.md (external archive `music-software-opportunities/08-product-proposals.md`, unavailable in this checkout) (commercial doc claim); no spelling module found in `crates/voice-engine/src` listing (verified) |
| Harmonic / figure analysis | **Partial (diagnostic, read-only)**: M2 timeline, M3 recurring figures (motifs with transposition offsets, ostinatos), M4 chords/keys/resolutions, shown in the M4.5 Analysis Laboratory (`5848df6`, 2026-12-19). "Scores are uncalibrated and incomparable across detector kinds." Not wired into extraction suggestions | `repo@ad856d3:docs/structure-aware-separation/analysis-lab.md`; `crates/voice-engine/src/midi/{timeline,figures,harmony}/` (verified) |
| Transcription robustness | **Offline research only** (T0/T1 timing replay `b5d729d`; M5B path covers `e9548d0`; T2 timing-consistent covers `c3e2167`). "No timing rule is ready to become a default." "Keep the comparator offline." | `repo@ad856d3:docs/structure-aware-separation/timing.md`; PROGRESS_LOG (`repo@ad856d3:docs/history/PROGRESS_LOG.md`) |
| E2 query-by-example ("Find similar"), E3 batch extraction, E4 track profiles/continuations, E5 user-constrained reconstruction | **Planned only** ("Proposed" in roadmap). No `search_similar`, `midi::search` or "Same harmony" in code (verified). E2.0 spec exists in V3 13 | `repo@ad856d3:docs/structure-aware-separation/roadmap.md`; [V3 13](../../external-investigation-v3/v3/13-E2-handoff.md), [V3 11](../../external-investigation-v3/v3/11-roadmap-E2-E5.md) |
| Non-destructive repair suggestion layer (R1 suspicious-notes queue, R2 attach audio, R3 objective, R5 real calibration) | **Planned only** (V4). No `effectiveNotes` in code (verified) | [V4 08](../../external-investigation-v4/v4/08-roadmap-and-milestones.md), [V4 07](../../external-investigation-v4/v4/07-repair-architecture.md) |
| Validation of E1 | Automated only. PROGRESS_LOG for E1: 1,079 Vitest, 257 Rust, 251 mocked-host and 20 real-browser Playwright tests passed on Windows; "No listening test and no native window or WebDriver run." Manual acceptance (using "a real transcription, such as a polyphonic Melodyne export") "Not yet performed" | `repo@ad856d3:docs/history/PROGRESS_LOG.md`; `repo@ad856d3:docs/MANUAL_TEST_CASES.md` |
| Performance (E1, headless Chromium, one Windows machine) | 20,000 notes: open 56–85 ms, box select 30–33 ms, one rapid extraction 78–80 ms, undo 75–80 ms, start playback 880–913 ms; "treat these as a guide rather than a limit" | `repo@ad856d3:docs/part-extraction.md` |
| Known E1 limits | No auto-scroll on drag; no loop region in workspace; notes not editable in workspace (use Note repair in separation editor; changes appear on tracks); controllers not divided | `repo@ad856d3:docs/part-extraction.md` |

### Inferences
- "Rapid extraction without retiming", "polyphonic destination parts" and "MIDI export of parts" are real today; everything about suggestion (search, profiles, repair queue, harmonic context driving suggestions) is design and offline prototype.
- A demo recorded today can show manual progressive extraction (C2) and automatic separation + correction (C5), not E2–E5 or R1.

### Gaps
- No observed timing of any real user (including the project owner) using E1 on a real transcription.
- Licence of `midly` and the 452 crates in `src-tauri/Cargo.lock` remain unaudited (commercial doc claim, 12-open-questions.md (external archive `music-software-opportunities/12-open-questions.md`, unavailable in this checkout) Q19); I did not audit them.

---

## 4. How each proposed differentiator maps to existing code and research findings

### Takeaway
Two differentiators are backed by shipped code (extraction without retiming; polyphonic destination parts with MIDI export), one by shipped manual tools plus research (progressive density reduction), and the rest (query-by-example/batch, anchors driving suggestions, repair, harmonic/rhythmic context) by research prototypes and negative findings that also set limits on what can be claimed.

### Cited Findings
| Differentiator | Code today (verified) | Research findings (doc claims) | Limits to state |
|---|---|---|---|
| **Rapid extraction without retiming** | E1 `R` mode: each click/box sends touched unassigned notes to the destination, one undo step each; ownership stores ids only so "no extraction command is able to retime or duplicate a note" (`repo@ad856d3:docs/part-extraction.md`) | V3 09 makes timing preservation a measure that "should be exactly 100%" ([V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md)); V4 found DAW-style preprocessing (drop notes < 40 ms, join same-pitch gaps < 30 ms, drop duplicates) lowered Basic Pitch note F1 0.786 → 0.644 and QBE recall 0.94 → 0.65 ([V4 01](../../external-investigation-v4/v4/01-executive-summary.md); method in [V4 04 line ~154](../../external-investigation-v4/v4/04-methodology.md)) | Controllers kept together, not per part; key sigs/lyrics/markers/text/SysEx dropped; overlap companion tracks |
| **Progressive density reduction** (work down what is left) | Views Unassigned / With context; listening "only what is unassigned"; Include-unassigned export with omitted-note count (`repo@ad856d3:docs/part-extraction.md`) | V3 08 proposes suggestions as ghosts over the *With context* view, "accepting is an extraction gesture" ([V3 08](../../external-investigation-v3/v3/08-interaction-design.md)) | No evidence yet that it is faster than DAW editing (H1 not run) |
| **Polyphonic destination parts** | Destination tracks may be polyphonic; not tied to MIDI channels (>16 allowed) (`repo@ad856d3:docs/part-extraction.md`) | P3: split pitch from one bar per hand 85.8% vs 75.9% for a five-feature profile; "Few-example profiling should start from register" ([V3 05](../../external-investigation-v3/v3/05-experiments.md)) | E4 profiles not built; re-voiced chord progressions defeat point-set matching |
| **Query-by-example and batch extraction** | None (E2/E3 proposed). Nearest existing: exact bar-aligned repeat groups; M3 figure recognition in the read-only Analysis Lab | Tolerant point-set matching + per-piece chance calibration (M5c): 85.3% recall / 98.2% precision (4 synthetic voices), 80.0% / 96.6% (8 voices + filler, 0.36 false positives/min), JKU-PDD motifs 63.0% / 94.4%, Basic Pitch renders of JKU pieces 55–59% / 76–82%, themes 100%; uncalibrated tolerant matching on real motifs 46% precision; below five notes abstain ([V3 01](../../external-investigation-v3/v3/01-executive-summary.md), [V3 05](../../external-investigation-v3/v3/05-experiments.md)). Recommended "Accept all confident" as one undoable gesture ([V3 08](../../external-investigation-v3/v3/08-interaction-design.md)) | Python prototypes; 8 real motif patterns from 5 pieces ("directional"); re-voiced chords 0–36%; no Melodyne evidence; onset jitter > ~40 ms collapses recall at default tolerance |
| **Confirmed identity anchors** | Locks in re-run separation; scoped re-solve with hand corrections as fixed points; `noteIdsOwnedBy` gives a track's confirmed examples (`repo@ad856d3:docs/part-extraction.md` "Starting points for E2") | "Anchors do not replace a good separator; they make correction cheap" (P1/P2, simulated) ([V3 01](../../external-investigation-v3/v3/01-executive-summary.md)); symbolic-engine study: "A few musician confirmations (key regions) did more for precision than any algorithmic technique tried" ([symbolic 01](../../symbolic-music-engine-research/01-executive-summary.md)) | V4: repair toward one confirmed occurrence "is the most persuasive wrong-change generator on clean music" (1,938 proposals on clean held-out synth, all wrong, 377 undoing written variations) ([V4 09](../../external-investigation-v4/v4/09-negative-results-and-open-questions.md)) — anchors must not override other musician decisions |
| **Non-destructive repair** | Manual note repair as a sparse layer over the immutable import; no automatic proposals | V4: proposal layer by note id, derived `effectiveNotes`, owned notes protected, one undo step per decision ([V4 07](../../external-investigation-v4/v4/07-repair-architecture.md)); R1 restricted rules ran at 158 correct / 24 wrong (86.8%) on held-out Basic Pitch, 19 wrong suggestions on 30 clean held-out pieces ([V4 08](../../external-investigation-v4/v4/08-roadmap-and-milestones.md)); dev 90%-precision threshold gave 75% on new Basic Pitch pieces; notated doublings (194 unisons in one Beach song) defeat duplicate detection; inserts, splits, durations, retimes "never trustworthy" ([V4 01](../../external-investigation-v4/v4/01-executive-summary.md)) | Basic Pitch and synthetic only; "no Melodyne material in V4"; "show reasons and ranks, not percentages" |
| **Harmonic/rhythmic context** | M2 timeline, M3 figures, M4 harmony in Analysis Lab: diagnostic, uncalibrated (`repo@ad856d3:docs/structure-aware-separation/analysis-lab.md`) | V3 proposes a separate *Same harmony* mode (untested) ([V3 06](../../external-investigation-v3/v3/06-query-by-example-recommendations.md)); symbolic study: "The weakest layer is inferred harmony and key"; negated filters 37% precision, raised to 85% with robust negation + musician-asserted keys ([symbolic 01](../../symbolic-music-engine-research/01-executive-summary.md)); commercial research: "Pause … M5 to M10 except role analysis (M6)"; harmony analysis validated only on synthetic material (10-development-strategy.md (external archive `music-software-opportunities/10-development-strategy.md`, unavailable in this checkout)) | Optional; claims about harmonic help are untested on transcription MIDI |
| **MIDI export** | Parts export (one MIDI track per destination) and voices export via Rust exporter + round-trip verifier | — | MusicXML not built; earlier commercial research ranked MusicXML output as the main paid value (OPP-02) (07-ranked-shortlist.md (external archive `music-software-opportunities/07-ranked-shortlist.md`, unavailable in this checkout)) |

### Inferences
- The defensible near-term claim set is: exact timing preservation, polyphonic parts, controller-safe MIDI parts export, non-destructive/undoable workflow, local processing. Pattern search and repair can be shown only as prototypes/roadmap with their measured caveats.
- V4's finding that conventional DAW-style clean-up hurts transcription MIDI is a usable positioning point, but it is V4's own emulation of clean-up rules, not a measurement of any named DAW.

### Gaps
- No evidence that any of these differentiators affects purchase (section 1 gaps).
- No measurement of these capabilities on Melodyne output, which E1's own manual tests name as the intended real input.

---

## 5. Draft designs for four demonstration tasks

### Takeaway
All four demos can be built on legally clear inputs if the project owner (a) records his own performances of public-domain compositions from his own or verified-public-domain encodings, or uses his own music, and (b) transcribes them himself with Basic Pitch (Apache-2.0, per V3 04) and/or his own Melodyne. The repository's CC0 and original fixtures give a fallback. Demo A and C are runnable on today's code; B needs E2.0 (or must be shown as "manual today, prototype tomorrow"); D needs R1 and should be framed around the manual non-destructive repair that exists. All baseline timings are assumptions until observed.

### Cited Findings (constraints the designs rely on)
- V3 09 material rules: excerpts 16–32 bars with known target; include audio-transcribed MIDI (Melodyne if available, label the source); include a recurring motif and an arpeggiated accompaniment; never the repository's reserved families (Corelli, Ciconia, Lusitano, Clara Schumann, Joplin directories of music21 10.5.2) — [V3 09](../../external-investigation-v3/v3/09-musician-benefit-protocol.md), [V3 04](../../external-investigation-v3/v3/04-datasets-and-licensing.md)
- V2 recommends a "small Melodyne-produced set made by the project itself (the project owner owns Melodyne output on material he may use)"; "Nothing from Melodyne should be redistributed without checking terms" — [V2 04](../../external-investigation-v2/v2/04-dataset-assessment-v2.md)
- V3/V4 ask the project owner for Melodyne exports of 3–5 pieces with known parts, with tempo map, plus source audio for V4 — [V3 11](../../external-investigation-v3/v3/11-roadmap-E2-E5.md), [V4 09](../../external-investigation-v4/v4/09-negative-results-and-open-questions.md)
- Basic Pitch 0.4.0: Spotify, Apache-2.0 (as recorded in V2) — [V3 04](../../external-investigation-v3/v3/04-datasets-and-licensing.md)
- Repository fixtures: `boss-battle-6-combined.mid` (1,231 notes, one track, one channel, up to 8 notes overlapping) and `boss-battle-6-separate-tracks.mid` (3,770 notes, 8 tracks, 13 channels) from "Boss Battle #6 (8 bit)" by cynicmusic on OpenGameArt, stated as **CC0**; `extraction-transcription.mid`, original synthetic, 1,292 notes on one channel imitating a dense transcription (bass, chords, arpeggio, melody, inner line crossing, uneven timing, tempo and meter changes) — `repo@ad856d3:fixtures/README.md`
- Playback piano samples (Salamander Grand, CC-BY-3.0, attribution provided) — `repo@ad856d3:public/samples/salamander/ATTRIBUTION.md`
- Baseline tools documented in the earlier commercial research: Logic's "Separate MIDI Events" offers only by event channel and by note pitch (EV-002); Cubase/Nuendo Score "Explode" splits into tracks or polyphonic voices but "alters the original data" and gives no method (EV-003); an Ableton user concluded a 4-part MIDI track must be split manually (EV-001); Divisimate is real-time voicing, not offline file processing (EV-004/005); MidiBro 2 bundles "MIDI split (channel, chord, and drum extraction)" (EV-009) — data/demand_evidence_register.csv (external archive `music-software-opportunities/data/demand_evidence_register.csv`, unavailable in this checkout)
- Melodyne 5 Editor priced $399 regular, $174 sale (EV-216); Melodyne relevance in V4's taxonomy (e.g. "its editor has a merge tool") is "reasoned from how the software is documented to work, not measured" — demand register (external archive `music-software-opportunities/data/demand_evidence_register.csv`, unavailable in this checkout), [V4 02](../../external-investigation-v4/v4/02-error-taxonomy-and-identifiability.md)
- Earlier commercial research did not search Melodyne-to-notation workflows ("The shared search budget ran out before … Melodyne-to-notation workflows") — 12-open-questions.md (external archive `music-software-opportunities/12-open-questions.md`, unavailable in this checkout)

### Demo A — Extract melody and accompaniment from a dense transcription
- **Purpose:** show progressive extraction with exact timing on real audio-derived MIDI (the core E1 claim). Runnable today.
- **Inputs (legally clear options):**
  1. Preferred: the project owner records himself (piano, own instrument and room) playing a public-domain lyric piano piece with a clear melody over figured accompaniment, 16–32 bars; ground truth = the project owner's own encoding of the score (typed by him from a public-domain edition) or a musician-agreed reference reconstruction, as V3 09 allows. Transcribe with Basic Pitch 0.4.0 and, separately, Melodyne; label each source.
  2. Alternative: a passage of the project owner's own composition, recorded by him (no third-party rights at all).
  3. Fallback/illustration only: `fixtures/extraction-transcription.mid` (original synthetic, in repo) or `boss-battle-6-combined.mid` (CC0). Label as synthetic/chiptune, not a real transcription.
- **Task:** "Extract the melody and the accompaniment (bass optional) into separate tracks, as you would before arranging" (V3 09 wording, reduced).
- **Success criteria:** (a) timing preservation 100%: every exported note has the same tick, length, pitch, velocity and channel as the import (V3 09 measure; E1 invariant), verified by reimporting the parts export in a DAW and by a separate MIDI reader; (b) final assignment accuracy against the agreed reading(s), best-matching reading; (c) no note lost or duplicated (tracks + unassigned = original note count; E1 invariant); (d) tempo/meter preserved in DAW (manual case in `MANUAL_TEST_CASES.md`); (e) completion time and gesture count logged.
- **Conditions to compare:** C2 (E1 manual) and C5 (Global + correction) vs C1 baseline.
- **Baselines to time [all assumptions until observed]:** (1) Logic: Separate MIDI Events by note pitch then reassemble regions (EV-002 says only channel/pitch options exist); (2) Cubase Explode then manual fix (EV-003, destructive); (3) Ableton/any DAW: manual select-and-move into new clips (EV-001); (4) Melodyne editor separation before MIDI export (capabilities not documented in local sources — must be checked hands-on). Time each from file open to clean exported tracks, recording number of operations and whether note timing changed.

### Demo B — Recover repeated bass patterns
- **Purpose:** show "find more like this" for a recurring bass figure (ostinato, walking pattern, ground bass) including transposed and slightly varied returns.
- **Inputs:** (1) the project owner's own composition/arrangement with a recurring bass figure that returns transposed and with one or two variants, recorded by him and transcribed (Basic Pitch / Melodyne); ground truth = his own MIDI or notation of the bass part. (2) A public-domain ground-bass or ostinato composition performed and recorded by the project owner from his own encoding. (3) Fallback: `boss-battle-6-combined.mid` (CC0; chiptune is loop-based per README "Repeat propagation").
- **Capability dependency:** today only exact, bar-aligned repeat propagation exists ("a figure that repeats off the barline, or that returns transposed, is not matched", README) and read-only M3 motif display in the Analysis Lab. A true demo needs E2.0 (spec in V3 13) — otherwise show it as manual extraction today plus the V3 prototype output.
- **Success criteria (if E2.0 exists):** from one confirmed occurrence of ≥ 5 notes (V3: abstain below five), the Confident tier contains only real occurrences (precision target for real motifs in V3 13: ≥ 90% on JKU-PDD dev material; no real-transcription target exists); occurrences listed with transformation ("up a 4th · 7 of 8 notes") not percentages; "Accept all confident" moves them into the bass track in one undoable gesture; no timing change; missed occurrences counted.
- **Risks to disclose:** bass registers in transcriptions are prone to octave errors and missing fundamentals (V4 taxonomy rows 2–3); in V3 Q2b, 3% octave errors cut motif recall from 63.0% to 50.0%; onset jitter σ 40 ms cut it to 29.6% at default tolerance — [V3 05](../../external-investigation-v3/v3/05-experiments.md), [V4 02](../../external-investigation-v4/v4/02-error-taxonomy-and-identifiability.md)
- **Baselines to time [assumptions]:** DAW manual: find each recurrence by eye/ear and move notes; DAW "select same pitch" style tools where present; MidiBro "MIDI split" (EV-009, capability unverified for this task). Time to extract all occurrences and count misses.

### Demo C — Reconstruct a polyphonic accompaniment track
- **Purpose:** show a single destination track that holds chords (e.g. piano left hand plus inner chord tones, or a pad), kept apart from a melody, with unisons and overlapping same-pitch notes preserved.
- **Inputs:** (1) the project owner's own recording of a public-domain hymn/chorale harmonised for keyboard, or a public-domain song accompaniment, from his own encoding; transcribed. (2) the project owner's own song arrangement. (3) Fallback: `extraction-transcription.mid` (contains chords, a pad "that encloses some notes of the same pitch", and crossing lines).
- **Capability today:** polyphonic destination tracks, box selection, double-click chord selection, same-start/same-end selection, overlap companion tracks in export (README; part-extraction guide). E4 split-pitch suggestion is not built.
- **Success criteria:** accompaniment track contains every chord tone of the agreed reading; identical unisons remain separate notes; any nested same-pitch notes exported to "(overlap n)" without length change; one MIDI track per part reimports in a DAW with positions unchanged; controller events (e.g. sustain) appear on the separate Controllers track, which the demo must disclose is not divided per part.
- **Risks to disclose:** V3: re-voiced chord progressions defeat every point-set matcher (0–36%); Same harmony mode untested; symbolic study: exact chord-sequence equivalence recovered 51% of true cases — so do not promise automatic chord-part search.
- **Baselines to time [assumptions]:** Logic separate by pitch (one region per note number, EV-002) — likely unsuitable for chords; Cubase Explode into polyphonic voices (EV-003); manual marquee/lasso in a DAW piano roll; Divisimate is not a comparable (real-time) (EV-004/005).

### Demo D — Correct recurring transcription defects
- **Purpose:** show that transcription errors can be fixed without destroying the import or the musician's track decisions.
- **Inputs:** Basic Pitch (and, if possible, Melodyne) transcription of the project owner's own piano recording of a public-domain piece or his own music, plus the source audio (V4 R2 needs audio attached). Do not use V3's `results/q4/jku_basicpitch_transcriptions.jsonl.gz` (derived from the licence-unclear JKU-PDD mirror; V4 excluded it from its archive).
- **Capability today:** manual Note repair (edit/draw/delete) as a sparse layer over the immutable import, with undo; repairs appear on extraction tracks. No suggestion queue; R1 not built.
- **Success criteria (for an R1 demo once built, from V4 08 acceptance targets):** accepted-at-default suggestions ≥ 85% precise (parity target on V4's own material only; "claims about real users' material need R5"); zero or ≤ 1 suggestion per piece on clean input; zero proposals on owned notes; undo round-trip exact; observed notes unchanged and export can choose observed vs effective notes. For today's manual demo: imported observations unchanged (verify "show original"/A-B), each fix one undo step, fixes carried into parts export.
- **Scope to disclose:** only likely ghosts (+12/+19/+24 above a sounding note), isolated harmony-foreign short notes and same-pitch fragments < 40 ms are proposed for R1; inserts, splits, duration repair and retiming are "not on the roadmap (measured as not ready)"; real-recording precision unknown — [V4 08](../../external-investigation-v4/v4/08-roadmap-and-milestones.md)
- **Baselines to time [assumptions]:** manual deletion/merge in a DAW piano roll; DAW batch clean-up (e.g. delete short notes / legato) — V4's emulation of such rules hurt note F1 (0.786 → 0.644); Melodyne editor correction before export (the project owner has it; capability "reasoned, not measured" in V4).

### Inferences
- Demos A and C can be filmed on the current build; B and D need E2.0 and R1 respectively, or must be clearly labelled as prototype/roadmap.
- Using the project owner's own recordings of his own music removes composition, edition and recording rights questions entirely and also produces the Melodyne evidence V3/V4 lack; it should be the default.
- A public-domain composition is not enough on its own: the score encoding/edition and any recording also need clear rights (see section 6).

### Gaps
- No baseline workflow has been timed by anyone; all comparison timings are assumptions.
- Melodyne's own separation/editing capabilities and terms for showing its output publicly are not documented in local sources.
- Which specific public-domain pieces to use is not decided in any local document; I did not choose titles because edition provenance has not been checked.

---

## 6. Dataset and corpus licensing issues relevant to demos and commercial use

### Takeaway
The only materials in the research trail that are clearly usable in public demos and commercial work are: original synthetic material generated by the project, the repository's CC0 OpenGameArt fixtures, Basic Pitch (Apache-2.0) as a tool, and anything the project owner records/composes himself. JKU-PDD is unlicensed, ASAP/MAESTRO are non-commercial (CC BY-NC-SA 4.0), and several others are "to confirm".

### Cited Findings
- **JKU-PDD:** used via an unofficial GitHub mirror (`ns2max/jkupdd_dataset`, commit `7592734`); "No licence file in the copy. Compositions are public domain; the encodings (kern/csv) and annotations are third-party works with unstated terms." Not redistributed; "Before any redistribution, ask the dataset's author about terms" — [V3 04](../../external-investigation-v3/v3/04-datasets-and-licensing.md). Now "exposed development material" for E2 — same source.
- **V3 Basic Pitch transcriptions of JKU pieces** (`results/q4/jku_basicpitch_transcriptions.jsonl.gz`): derived from the unclear mirror; V4 left it out of its archive "until permission is established"; it remains in the shared folder and the V3 archive — [V4 README](../../external-investigation-v4/v4/README.md)
- **music21 10.5.2 corpus:** BSD-licensed software "with a bundled corpus whose items carry their own provenance" — [V3 04](../../external-investigation-v3/v3/04-datasets-and-licensing.md); V1 records "Compositions public domain; corpus distributed with music21" — [V1 06](../../external-investigation-v1/06-datasets-and-evaluation.md). V4's held-out set uses 11 music21 pieces (Handel, Schubert, Schumann, C. P. E. Bach, Verdi, Weber, Amy Beach) — [V4 04](../../external-investigation-v4/v4/04-methodology.md). Reserved families (Corelli, Ciconia, Lusitano, Clara Schumann, Joplin) must not be used — [V3 04](../../external-investigation-v3/v3/04-datasets-and-licensing.md)
- **ASAP / (n)ASAP:** CC BY-NC-SA 4.0 ("research only" per V4 08) — [V4 08](../../external-investigation-v4/v4/08-roadmap-and-milestones.md), [V2 04](../../external-investigation-v2/v2/04-dataset-assessment-v2.md). Commercial research: do not ship weights trained on (n)ASAP or DCML — 08-product-proposals.md (external archive `music-software-opportunities/08-product-proposals.md`, unavailable in this checkout), 10-development-strategy.md (external archive `music-software-opportunities/10-development-strategy.md`, unavailable in this checkout)
- **MAESTRO v3:** CC BY-NC-SA 4.0 — [V2 04](../../external-investigation-v2/v2/04-dataset-assessment-v2.md)
- **MusicNet:** CC BY 4.0 (as read 2026-12-19) — [V2 04](../../external-investigation-v2/v2/04-dataset-assessment-v2.md)
- **Bach10:** "free after a registration form; no licence named"; "Can't redistribute" — [V2 04](../../external-investigation-v2/v2/04-dataset-assessment-v2.md)
- **MAPS:** "research licence (to be confirmed)"; **Slakh/Lakh:** "to verify" / "CC BY 4.0 (to confirm)"; **FiloBass:** "to verify" (the only dataset found documenting Melodyne's raw error rate, onset F 78.95, bass only) — [V2 04](../../external-investigation-v2/v2/04-dataset-assessment-v2.md), [V1 06](../../external-investigation-v1/06-datasets-and-evaluation.md)
- **POP909:** MIT (repository) — [V2 04](../../external-investigation-v2/v2/04-dataset-assessment-v2.md)
- **OpenScore String Quartets / Lieder:** "CC0 (to be confirmed per collection)"; **PDMX:** "Described as public domain", uncurated; **KernScores:** "no single licence"; **MCMA:** "Not stated"; **CPJKU vocsep, J-Pop + DCML:** "Not yet checked" — [V1 06](../../external-investigation-v1/06-datasets-and-evaluation.md)
- **MTC-ANN:** "licence not checked" — [V3 04](../../external-investigation-v3/v3/04-datasets-and-licensing.md)
- **Chiptune/tracker originals:** "most game music is copyrighted. Only self-authored or explicitly licensed modules are usable" — [V1 06](../../external-investigation-v1/06-datasets-and-evaluation.md)
- **Repository material:** boss-battle fixtures CC0 (OpenGameArt, cynicmusic); `extraction-transcription.mid` and evaluation cases original synthetic; Salamander samples CC-BY-3.0 — `repo@ad856d3:fixtures/README.md`, `repo@ad856d3:public/samples/salamander/ATTRIBUTION.md`
- **Symbolic-engine study corpus:** "small, original and written alongside the analysers (bias in their favour)" — [symbolic 01](../../symbolic-music-engine-research/01-executive-summary.md)
- **Melodyne output:** the project owner "owns Melodyne output on material he may use"; "Nothing from Melodyne should be redistributed without checking terms" — [V2 04](../../external-investigation-v2/v2/04-dataset-assessment-v2.md)
- **Repository licence:** no LICENSE file (verified section 3); commercial research recommends keeping the engine closed until a paid product exists and auditing `midly` and 452 Tauri-graph crates — 10-development-strategy.md (external archive `music-software-opportunities/10-development-strategy.md`, unavailable in this checkout), 12-open-questions.md (external archive `music-software-opportunities/12-open-questions.md`, unavailable in this checkout)
- Research models with unstated licences (e.g. MIDI2ScoreTransformer) should not be shipped — 08-product-proposals.md (external archive `music-software-opportunities/08-product-proposals.md`, unavailable in this checkout)

### Inferences
- **Flag for demos:** a public-domain composition does not make an encoding public domain. music21 corpus items, KernScores files, JKU-PDD encodings and PDMX/OpenScore uploads each need their own provenance checked before appearing in marketing material; the local docs do not establish this per item.
- **Flag:** MIT on POP909's repository and CC BY on Lakh's files do not, by themselves, show that the underlying pop songs' compositions are cleared; neither should be used in demos without a rights check (not examined in local docs).
- **Flag:** music21 corpus pieces whose composers died relatively recently (e.g. Amy Beach, d. 1944, in V4's held-out set) need a jurisdiction-specific public-domain check for any public demo; the local docs only state "compositions public domain" generally.
- Results computed on non-commercial datasets (ASAP/MAESTRO) can inform internal development but should not be presented as product benchmarks in commercial copy without checking the NC terms; no local document settles this.

### Gaps
- No local document checks per-item licences for music21, OpenScore or PDMX, or Melodyne's terms for public display of its exports.
- No legal advice has been sought on any of this.

---

## 7. How the earlier commercial research positions this product (context for the writer)

### Takeaway
The 2026-12-19 commercial research did not evaluate "musician-guided part reconstruction from transcription MIDI" as a product of its own; its closest rows are OPP-01 (offline voice separation, rank 3, judged "a feature, best sold inside OPP-02"), OPP-45 (human-in-the-loop transcription workbench, rank 14) and OPP-02 (MIDI to notation-ready MusicXML, rank 1). Its central caution applies directly: no candidate had direct evidence of anyone buying software for its exact problem.

### Cited Findings
- OPP-02 scored 68 (rank 1), OPP-01 64 (rank 3), OPP-45 56 (rank 14); "Differences of five points or less are within the noise" — 07-ranked-shortlist.md (external archive `music-software-opportunities/07-ranked-shortlist.md`, unavailable in this checkout)
- OPP-01: users conclude "there is no way to separate eg a Bach 3-part invention midi into 3 tracks except manually" (Ableton forum); WTP scored 2; "it sells best as the engine inside OPP-02 and OPP-09, not as a standalone splitter" (inference) — 07-ranked-shortlist.md (external archive `music-software-opportunities/07-ranked-shortlist.md`, unavailable in this checkout)
- OPP-45 row: target "Transcribers, students, arrangers"; comparables Transcribe! US$39 perpetual, Klang.io Transcription Studio £6.67/mo annual or £16.99 monthly, Melodyne 5 Editor $399 ($174 sale); risk "Well-funded AI rivals; audio work is outside the repo's focus" — data/opportunity_database.csv (external archive `music-software-opportunities/data/opportunity_database.csv`, unavailable in this checkout)
- OPP-65 audio-to-MIDI engine rejected as commoditized (Basic Pitch, MT3, ByteDance piano all Apache-2.0; Klangio claims 1.7M+ users); "the gap is downstream" — 11-rejected-opportunities.md (external archive `music-software-opportunities/11-rejected-opportunities.md`, unavailable in this checkout) (via grep of that file)
- "Of 249 evidence rows, only nine are direct purchasing signals, and all of them concern adjacent products"; base-case revenue for every proposal "in the low thousands of US dollars a year" — 01-executive-summary.md (external archive `music-software-opportunities/01-executive-summary.md`, unavailable in this checkout)
- Development strategy: build MusicXML export first as the shared foundation; pause analysis-lab milestones M5–M10 except M6; deterministic, local-first; perpetual pricing; merchant of record other than Lemon Squeezy (stops 31 March 2027) — 10-development-strategy.md (external archive `music-software-opportunities/10-development-strategy.md`, unavailable in this checkout)
- Open technical question 21 ("How accurate is the voice separation on real, non-synthetic music…? The sibling thread … owns this question") and 22 (WASM never compiled) — 12-open-questions.md (external archive `music-software-opportunities/12-open-questions.md`, unavailable in this checkout)
- Reddit and the REAPER forum were unreadable; no interviews were done — 01-executive-summary.md (external archive `music-software-opportunities/01-executive-summary.md`, unavailable in this checkout), 12-open-questions.md (external archive `music-software-opportunities/12-open-questions.md`, unavailable in this checkout)

### Inferences
- The new investigation's product sits between OPP-01 (engine), OPP-45 (correction-first transcription workflow) and OPP-02 (export to notation). The earlier research's recommendation to lead with MusicXML implies that "MIDI export only" (today's state) may be a weaker commercial offer than the technical research's focus suggests; the writer should treat this as an open tension, not a resolved finding.
- The earlier validation playbook (free tool + usage counts + pre-orders + ten interviews) can be reused nearly unchanged for this product, with the screener/purchase questions from section 1.

### Gaps
- No local evidence about how many people work with audio-transcription MIDI specifically, or what Melodyne/Klangio users do after transcription.
