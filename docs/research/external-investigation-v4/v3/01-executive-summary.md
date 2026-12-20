# V3 · Executive summary — musician-guided MIDI reconstruction

**Version 3 · 2026-12-20.** Repository read at `feat/t2-timing-consistent-cover` @ `c3e2167` (latest
confirmed milestone T2); nothing in the repository was modified. The E1 part-extraction branch appeared
during the investigation (`ad856d3`); it was read, not run or touched, and the recommendations fit its
ownership model.
V1 and V2 are preserved unchanged in the parent folder.

Labels: **[measured]** run here · **[published]** · **[inferred]** · **[untested]**. Every experiment
listed in [05](05-experiments.md) was executed; no human participant took part.

## Principal findings

1. **Tolerant point-set matching is the right core for "find more like this"** [measured]. Voting on
   (time shift, transposition) and verifying with a one-to-one tolerant correspondence found 86% of planted
   variants in independent crossing lines (exact, transposed, diatonic as partials, ornamented, gapped,
   octave-slipped, rhythmically varied) with 99.6% correct note-to-note pairs, in a few milliseconds.
   Exact and transposition-only matching found under half. It needs no voice separation.
2. **The hard part is refusing chance matches, and a score cannot do it** [measured]. In dense texture a
   chance configuration fits as well as a real recurrence. Rerunning the same query on locally shuffled
   copies of the same piece and withholding anything that does not beat chance kept precision at 97% (0.36
   false positives per minute) where the uncalibrated matcher fell to 55–70%. On real annotated motifs
   (JKU-PDD) this took precision from 46% to 94% at 63% recall; themes and sections were found completely.
3. **Pattern search is robust to the errors that break separation** [measured]. Release bleed and duration
   error, which collapsed every separator in V2, change nothing, because matching uses onsets and pitches
   only. Onset jitter beyond about 40 ms, missing notes and octave errors are what cost recall. On Basic
   Pitch transcriptions of the JKU pieces, calibrated motif search kept 55–59% recall at 76–82% precision;
   themes stayed at 100%. No Melodyne evidence exists yet.
4. **Short selections are not distinctive** [measured]. Three notes return mostly chance matches; from
   five notes calibrated precision is above 97%. The application should abstain and suggest extending the
   selection rather than show weak suggestions.
5. **Anchors do not replace a good separator; they make correction cheap** [measured, simulated user].
   Labelling the repository's Global output from one confirmed fragment per part and then correcting
   segment by segment reached 100% in a median of 8 simulated gestures (chorales 2). Every anchor-first
   solver built here needed more.
6. **Re-solving after a correction must be scoped** [measured]. Whole-piece re-solves disturbed a median of
   162 already-correct notes per piece; scoping to the correction's neighbourhood cut this to 50 and
   reduced gestures from 26 to 18. Confirmed and reviewed notes must be hard constraints.
7. **Few-example profiles should start from register** [measured]. For polyphonic destination tracks (piano
   hands) a split pitch learnt from one example bar per hand (86%) beat a five-feature profile until eight
   bars.
8. **Some textures stay hard** [measured]: re-voiced chord progressions defeat every point-set matcher, and
   equal-range imitative counterpoint stays at 50–68% assignment accuracy even with eight anchors per part.

## Highest-value recommendations

| # | Recommendation | Evidence |
| --- | --- | --- |
| R1 | Build E2.0 as fingerprint retrieval + tolerant one-to-one verification + per-piece chance calibration, modes Exact / Transposed / Similar, results with transformation and correspondences, no percentages | Q1–Q4 |
| R2 | Abstain below five notes; show "Confident" and "Also possible" groups; never uncalibrated suggestions by default | Q1, Q2 |
| R3 | Match on onsets in score time; ignore offsets; index T1's grid readings as alternatives | Q2b, Q3 |
| R4 | E5 = existing Global separator with locks inside the existing scoped re-solve; preview what would move; pin reviewed regions | P1, P2 |
| R5 | E4 profiles: register band and polyphony first; continuation stops at the first ambiguity | P3 |
| R6 | Add *Same harmony* (pitch-class/root sequence) as a separate mode for chordal queries | Q1 |
| R7 | Before freezing transcription gates, get Melodyne exports of 3–5 pieces with known parts | V2, Q4 |
| R8 | Run S2 (simulated cost with gesture weights) and then the 5–8 musician H1 study | [09](09-musician-benefit-protocol.md) |

The smallest independently useful E2 is specified in [13 · E2 handoff](13-E2-handoff.md).

## How this coordinates with the existing work

- E1's destination tracks and `assignNotes` command are the acceptance path for every suggestion; suggestions
  stay in a separate layer until accepted, as E1's guide asks.
- M2 timeline, T1 observation view, M3 keys, M4 harmony and the M4.5 transport pattern are reused; no
  new solver is proposed. E2 is a pure engine function like M2–M4.
- M5A contested-link evidence and M5B/M5C candidate pools are not duplicated. E5 uses M5B's existing
  `required`/`forbidden` pairs as a comparator and addresses T2's long-rest identity problem through
  musician identity anchors.
- No reserved family was parsed. JKU-PDD becomes exposed development material for E2.
