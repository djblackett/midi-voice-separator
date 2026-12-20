# Time the tool on real transcriptions, then ask who'd switch

*Part of the `midi-reconstruction-commercial` research archive (second half). Research date 2026-12-20. This file adapts the V3 human usability study H1 ([V3 09](../external-investigation-v3/v3/09-musician-benefit-protocol.md)) for commercial questions. It reuses H1's tasks, conditions, measures and analysis wherever they serve, and adds only what connects an observed workflow improvement to purchasing, positioning and segmentation. Demo designs come from `research_notes/local_context_and_demo_tasks.md` §5–6. **Nothing here has been run.** **Every baseline timing is an assumption until it is observed.** Recruiting is the project owner's decision; see `10-interview-guide.md` for the screener and consent script.*

The protocol answers a narrower question than V3 did. V3 asked whether a tool design saves an experienced MIDI editor time. This protocol asks whether that saving, on **audio-derived MIDI from the participant's own kind of work**, is large and visible enough to change what they would use next time, and whether they would put money down. It runs four demo tasks. Two of them, **melody plus accompaniment (T1)** and **a polyphonic accompaniment track (T3)**, can be run on the current build (`ad856d3`) under V3's conditions C1, C2 and C5. The other two, **repeated bass patterns (T2)** and **recurring transcription defects (T4)**, need features that are not built, E2.0 query-by-example and the V4 R1 repair queue. Until those exist, T2 and T4 can collect baseline timings and show manual-only workflows, and must be labelled that way. Inputs are restricted to legally clear material: the project owner's own music and recordings, original synthetic files, and items confirmed as CC0 or public domain. Every unclear item is flagged below. Four commercial measures are added to V3's usability measures: a would-you-switch choice, the feature that changed that choice, a transparent pricing-interest check, and pre-order or waitlist conversion within 14 days.

## What changes from V3, and what stays

| Element | V3 H1 | This protocol | Why |
|---|---|---|---|
| Participants | 5–8 musicians who already edit MIDI | 6–8, screened for **recent audio-to-MIDI work** (`10`, screener), with at least two each from S7 and S10 if possible | Product's input is transcription MIDI; editing skill alone selects people efficient at the baseline (local notes §1) |
| Material | 6 excerpts of 16–32 bars, 3 matched pairs incl. audio-transcribed MIDI | Matched pairs per task, **all audio-derived** except one synthetic control; legally clear only | Commercial claims must rest on the real input |
| Task | Melody, bass, accompaniment into three tracks | Four task types, T1–T4 | Mirrors the four representative tasks in `04-workflow-maps.md` |
| Conditions | C1–C6 | C1, C2, C5 today; C3 once E2.0 exists; "C7" (E1 + R1 queue) once R1 exists | C3, C4, C6 depend on unbuilt E2–E5 |
| Measures | Time, gestures, suggestions, accuracy, timing preservation, NASA-TLX, confidence, "never trust" | All kept, plus four commercial measures and a short pre-session behaviour block | Connect workflow change to purchase |
| Analysis | Paired differences vs C1 and C5; medians; no significance claims with n ≤ 8 | Same | Unchanged |
| Decision rule | Ship-to-preview rule for E2, E5 | V3 rule kept for C3; commercial rule added (frozen before sessions) | V3's rule is not a commercial gate |

## Inputs must be legally clear, and most datasets are not

The only material this research supports for sessions, recordings or published demos is listed below, following `13-ip-and-licensing.md` and local notes §6. Excerpts are 16–32 bars, each with a known target, as V3 requires. A target is either the project owner's own notated parts or a musician-agreed reference reconstruction, with acceptable alternative readings listed in advance.

| Source | Status | Use |
|---|---|---|
| **the project owner's own compositions, recorded by him**, transcribed by him with Basic Pitch (Apache-2.0) and with his own Melodyne | Clear for the composition and recording | **Default** for all four tasks. Label the transcriber on every excerpt |
| **A public-domain composition recorded by the project owner**, from **his own encoding** typed from an edition whose rights he has checked | Clear once the edition is checked | T1 (lyric piano piece), T2 (ground bass or ostinato), T3 (hymn or chorale for keyboard). No titles chosen yet, because no edition provenance has been checked |
| `fixtures/extraction-transcription.mid` (original synthetic, 1,292 notes, imitates a dense transcription) | Clear (project's own) | Synthetic control and training excerpt only; label "synthetic, not a real transcription" |
| `fixtures/boss-battle-6-combined.mid` from OpenGameArt "Boss Battle #6 (8 bit)" | **Stated** CC0 in the repository README; **confirm on the source page** before any public use | S10 sessions and T2 fallback; label "chiptune, not a real transcription" |
| Melodyne exports of the project owner's own material | the project owner owns the output; **Celemony's terms for public display are unread** | Use in private sessions; flag before any public video or screenshot |
| Participants' own files | Rights unknown | Session-only, at the participant's request; keep no copy; never record or publish |

**Do not use** the following in sessions that are recorded, in demos, or in anything public. The first group is JKU-PDD, which comes from an unofficial mirror with no licence, and V3's Basic Pitch transcriptions derived from it. Then (n)ASAP and MAESTRO (CC BY-NC-SA) and MAPS (by-nc-sa). Then Lakh, Slakh and GiantMIDI, whose underlying works are uncleared, and POP909, whose song rights are not addressed. Then URMP and Bach10 (terms unread). Finally, **music21 corpus items without a per-item provenance check**, including V4's held-out pieces by recently deceased composers such as Amy Beach (d. 1944), and the repository's reserved test families. All of these are flagged in [13-ip-and-licensing.md](13-ip-and-licensing.md), rows 9–13.

## Four tasks, two runnable today

### T1 · Extract melody and accompaniment from a dense transcription (runnable today)

**Instruction to participant:** "Put the melody on one track and the accompaniment on another, as you would before arranging. Bass may go with the accompaniment or on its own." This is V3's wording, reduced. **Excerpt pair:** two matched 16–32-bar transcriptions of the project owner's piano recordings with a clear melody over figured accompaniment, including one passage where the melody dips below an accompaniment note. That is the documented failure case for "highest note" selection. **Conditions:** C1 in the participant's own DAW, C2 E1 manual extraction, C5 automatic separation plus correction. **Success criteria** (from local notes §5): timing preservation 100%, checked by re-importing the parts export in a DAW and by a separate MIDI reader; final assignment accuracy against the agreed readings; no note lost or duplicated; tempo and meter preserved.

### T2 · Recover repeated bass patterns (needs E2.0)

**Instruction:** "Put every occurrence of the bass figure on the bass track, including the ones that come back moved or slightly changed." **Excerpt:** the project owner's own piece, or a public-domain ground bass he has recorded from his own encoding, with a figure that returns transposed and with one or two variants. **Today:** only exact, bar-aligned repeat propagation exists. "A figure that repeats off the barline, or that returns transposed, is not matched" (README, via local notes §3). So T2 today runs **C1 and C2 only, as a baseline-collection task**, and any showing of "find more like this" must be labelled "prototype, simulated results". **Once E2.0 exists:** add C3 and apply V3's rule (below). Risks to state to participants: in simulation, 3% octave errors cut motif recall from 63.0% to 50.0%, and onset jitter of σ 40 ms cut it to 29.6% ([V3 05](../external-investigation-v3/v3/05-experiments.md)). These are simulated technical results, not evidence of productivity.

### T3 · Reconstruct a polyphonic accompaniment track (runnable today)

**Instruction:** "Put the full accompaniment, every chord tone, on one track, and the melody on another." **Excerpt pair:** the project owner's recording of a public-domain hymn or chorale for keyboard from his own encoding, or his own song arrangement, transcribed. Include sustained chords, identical unisons and one nested same-pitch note. **Conditions:** C1, C2, C5. **Success criteria:** every chord tone of the agreed reading on the accompaniment track; unisons kept as separate notes; nested same-pitch notes exported to an "(overlap n)" companion track without length change; one MIDI track per part, re-importing with positions unchanged. Disclose that controllers such as sustain stay on one separate Controllers track and are not divided per part (local notes §3).

### T4 · Correct recurring transcription defects (needs R1)

**Instruction:** "Fix the wrong notes you'd fix before using this, and leave everything else." **Excerpt:** a Basic Pitch (and, if possible, Melodyne) transcription of the project owner's own piano recording, with its source audio, chosen to contain likely octave ghosts and short same-pitch fragments. **Today:** manual Note repair exists as a sparse layer over the immutable import, with undo; no suggestion queue. So T4 today compares **C1 manual cleanup in the participant's DAW** with **manual repair in the current build**, which tests the non-destructive workflow but not automated help. **Once R1 exists:** add "C7: E1 + R1 suggestion queue". Use V4's acceptance targets for its precision (≥ 85% of suggestions accepted at default, on V4's own material only), and state its scope. R1 proposes only likely ghosts, isolated harmony-foreign short notes and same-pitch fragments under 40 ms. Inserts, splits, duration repair and retiming are "not on the roadmap (measured as not ready)" ([V4 08](../external-investigation-v4/v4/08-roadmap-and-milestones.md)).

## Baselines: name the method, time it, assume nothing

C1 is always the participant's **own** DAW and method, recorded as used. To make C1 comparable across people, ask each participant which of the documented methods below they would normally use, and let them use any other they prefer. **No timing is expected or assumed for any of these. The table lists methods only.** The first half found no source that states how long cleanup takes ([04-workflow-maps.md](04-workflow-maps.md)).

| Task | Documented baseline methods (not tested) | Source | Timing |
|---|---|---|---|
| T1 | Cubase Logical Editor "Highest in Chord from at Least n Notes", then cut to a new track; Pro Tools "Top" select/split; Live Find and Select; RipX Layers reassignment on imported MIDI | [Steinberg help](https://steinberg.help/nuendo/v12/en/cubase_nuendo/topics/logical_editor_transformer_and_input_transformer/logical_editor_chords_filter_r.html); [Avid](https://apps.avid.com/proToolsFirstHelp/version12.0/enu/Pro%20Tools%20First%20Help/Proc3.Operations.38.48.html); [Ableton](https://www.ableton.com/en/manual/editing-midi/); [RipX](https://hitnmix.com/?p=6938) | **Assumption until observed** |
| T2 | Find each recurrence by eye and ear and move it; Cubase Equal Pitch; Live Find and Select by pitch (single pitches, not patterns) | [Cubase Equal Pitch](https://steinberg.help/nuendo/v8/en/cubase_nuendo/topics/midi_editors/midi_editors_note_events_via_select_submenu_selecting_r.html); [Ableton](https://www.ableton.com/en/manual/editing-midi/) | **Assumption until observed** |
| T3 | Pitch-range split (Logic by note pitch, Pro Tools "Notes Between"); MuseScore or Dorico Explode, then re-voice; manual marquee or lasso | [Apple](https://support.apple.com/guide/logicpro/lgcpf7c0f28c/mac); [MuseScore handbook](https://handbook.musescore.org/notation/instruments-staves-and-systems/implode-and-explode); [Dorico thread](https://forums.steinberg.net/t/how-smart-is-explode/986668.md) | **Assumption until observed** |
| T4 | Manual delete and merge in a piano roll; DAW batch cleanup (delete short notes, legato); RipX Filter Notes; Melodyne Note Assignment before export | [RipX](https://hitnmix.com/?p=6938); [Celemony](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live) | **Assumption until observed** |

Before any participant session, the project owner should time **himself** on every task in C1 (his own DAW and his Melodyne), C2 and C5. This developer pilot checks excerpts, targets and logging. Its results are labelled "developer self-test, not user evidence", and they must not appear in marketing. A hands-on **RipX MIDI-import test** of T1 and T3 belongs in the same pilot, because the first half named it the claim most in need of checking ([05-competitor-comparison.md](05-competitor-comparison.md)). RipX offers a 21-day trial ([buy page](https://hitnmix.com/buy-ripx-wp/)). Signing up for it is the project owner's decision.

## Session plan (about 90 minutes; a planning estimate)

1. **Consent and screener confirmation** (5 min), using the script in `10-interview-guide.md`.
2. **Behaviour block** (10 min). From the interview guide, ask Part 2 (last real instance) and Part 4 (tools, purchases, recurring costs) in short form, *before* the participant sees the tool.
3. **Training** (10 min). Five minutes per tool on the synthetic training excerpt, as in V3.
4. **Core tasks** (up to 60 min). T1 and T3, each as a matched pair: one excerpt in C1 and the matched excerpt in C2 or C5, counterbalanced by a Latin square across participants on condition × excerpt. The time limit is 15 minutes per excerpt, as in V3. Add T2 or T4 in their today-form only if time allows, or in a separate short session.
5. **Post-task questions** (10 min). NASA-TLX raw and confidence (1–7) after each condition, as in V3. Then the commercial measures below.
6. **Close** (5 min). "What would you never trust the tool with?" (V3), then the transparent pricing-interest check last.

If the build cannot log gestures and times itself (logging was not verified in the local notes), use screen recording with consent, or an observer with a stopwatch and a tally sheet. Note which method was used.

## Commercial measures added to V3's list

| Measure | How | When | What counts |
|---|---|---|---|
| **Pre-session behaviour** | Interview guide Part 2 and Part 4: last instance, steps, time (their estimate), tools owned and paid for, recurring costs, who pays | Before training | Frequency and purchase context for segmentation; estimates labelled as estimates |
| **Would-you-switch** | "For your next real file like this, which would you use: your current method, this tool, or something else? Why?" Forced choice, then confidence 1–7 | After all tasks | The share choosing the tool, per segment; reasons in their words |
| **Which feature changed the decision** | Open question first ("What, if anything, made the difference?"), then a choice from the features the log shows they actually used | After would-you-switch | Which capability drives choice: timing preservation, polyphonic parts, Unassigned view, automatic first pass, repair layer, export |
| **"How is this different from what you do now?"** | Verbatim answer | After would-you-switch | Whether they see it as more than cut-and-paste (`06`) |
| **Transparent pricing-interest check** | Say: "I'm also testing price. The early-bird pre-order this week is [price], refundable if it doesn't ship by [date]. If you'd like the link I'll send it; there's no pressure, and it makes no difference to this session." Record only whether they ask for the link | Last, after all usability measures | A request for the link is a low-cost commitment; the price shown is whichever one the roadmap's R7 test is showing that week |
| **Pre-order or waitlist conversion** | Count pre-orders and waitlist sign-ups that use a **disclosed participant code** carrying no discount, within 14 days | 14 days after the session | Money (pre-order) or low-cost commitment (waitlist), per participant |
| **Own-file follow-up** | If they agreed to follow-up: "Did you try it on one of your own files? Did you use the result?" | 14 days after | Workflow change |

Three cautions keep these measures honest. Never ask "how much would you pay?". If a participant volunteers a price, record it as stated intent only. **Do not offer a free licence as a session incentive** before the 14-day window closes, because a free licence removes the reason to pre-order and contaminates the money measure. If the project owner wants to thank participants with a licence, offer it after the window. And keep the pricing check at the very end, so it cannot colour the usability or switching answers.

## Decision rules (suggestions, to freeze before the first session)

The thresholds below are **suggested starting values that the project owner should set**, not benchmarks. No input contains comparable rates. They connect to the go/no-go framework in `15-go-no-go-framework.md`.

**Usability rule for the runnable tasks (T1, T3).** The workflow improvement counts as observed if, for at least four of six participants (or the equivalent share of eight), C2 or C5 completion time is at most 70% of their own C1 time on the matched excerpt, with final accuracy no lower and timing preservation at 100%. **Commercial rule.** The improvement counts as commercially relevant if at least half the participants choose the tool in the would-you-switch question for their next real file, *and* at least two pre-order within 14 days. **V3's rule, kept for T2 once E2.0 exists.** E2 ships to preview if C3 cuts median completion time by at least 20% against C2 with no loss of accuracy, and participants reject fewer than one suggestion per two accepted. **T4 once R1 exists.** Apply V4's acceptance targets to suggestion precision, and add the would-you-switch question for defect correction specifically.

Analysis follows V3. Use per-participant paired differences against C1 and C5, report medians and every participant's values, make no significance claims with n ≤ 8, and report failures and abandoned attempts in full. Report S7 and S10 participants separately even when they are few, because segment choice is one of the decisions this study feeds.

## Conclusion

Most of this protocol is V3 unchanged, by design. The commercial additions sit at the edges: a behaviour block before the tool appears, and a choice, a reason and a disclosed price after it is gone. The protocol's most useful property is that it can fail cheaply in three distinct ways, each of which points to a different decision. The tool may not be faster on real transcriptions, which is a product problem. It may be faster, but no one would switch, which is a positioning problem. Or people may switch, but no one pays, which is a pricing or segment problem. Only the first two tasks can be run today. That is itself a finding: the features that would most distinguish the product are the ones the study cannot yet test.
