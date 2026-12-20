# V3 · Interaction design for musician-guided extraction

Goal: minimise the musician's *total* effort (selecting, reviewing, correcting, undoing), not maximise
suggestions. Sources: the repository's existing editor ([README](../../../../README.md)
and `src/domain/midi`, read at c3e2167), interactive segmentation (Boykov & Jolly 2001; Rother et al. 2004),
interactive machine learning (Amershi et al. 2014) and our simulations (P2). No human study was run, so every
usability claim here is a hypothesis to test with the protocol in [09](09-musician-benefit-protocol.md).

## What the editor already provides (reuse, do not rebuild)

| Existing capability (file) | Role in the new workflow |
| --- | --- |
| Semantic selection ladder: chord, onset/release cluster, arpeggio, phrase, bar, repeat group, voice (`selectionLadder.ts`) | query creation by direct manipulation; "extend selection" when a query is too short |
| Exact bar repeat groups with positional correspondence (`repeatGroups.ts`) | the existing, exact special case of E2 and its propagation UI |
| Scoped re-solve: pin everything outside a region, hand-corrected notes as seeds (`scopedResolve.ts`) | E5's solver entry point |
| Assignment and range rules (`assignmentRules.ts`, `rangeRules.ts`) | register gates for track profiles |
| Paint masks and follow-line brush | the "segment" gesture assumed in P2 |
| Review queue of low-confidence notes, smart-fix suggestions, disagreement map | review and accept/reject loop |
| A/B playback, voice threads, solo | audition in isolation and in context |
| Session snapshots, undo, recovery | non-destructive operations |
| E1 part-extraction workspace (`ad856d3`): destination tracks, `X` extract, rapid extraction (`R`), views Unassigned / With context / All tracks / Active track, listening choices including "only unassigned" and "selected notes", *Export parts* | the home of every flow below; results are ghosts over the *With context* view and accepting is an extraction gesture |

## Proposed flows

**F1 · Find more like this (E2, E3).**
1. Select notes with the ladder or a lasso (ladder keys grow the selection to a phrase or bar).
2. Press *Find similar* (mode chip: Exact · Transposed · **Similar** · Same rhythm · Same harmony · …).
3. Results appear as outlined ghosts on the piano roll and as a list: position, transformation
   ("up a 4th"), notes matched (7 of 8), extras inside the span, and the chance figure.
   "Confident" and "Also possible" groups are separate.
4. Step through with keys (next/previous, accept, reject, accept and assign to track T). Each result
   auditions alone, then in context (A/B).
5. *Accept all confident* is one gesture, with an undo that restores the whole batch.
6. Partially correct match: open it, toggle individual notes in or out; the correspondence lines update.
7. Refine: rejecting two results with the same problem ("not the inverted one") offers a mode change.
   Adding a missed occurrence by hand offers to add it to the query as a second example.

**F2 · Build a track from examples (E4).**
1. Create a destination track and drop 1–3 fragments into it.
2. The track shows its profile (register band, polyphony, rhythm vocabulary) as an editable chip.
3. *Continue this line* extends from the last confirmed note until the first ambiguity, then stops with the
   rival notes highlighted.
4. *Suggest notes for this track* lists candidates inside the profile gate, ranked by continuity, grouped
   into runs so that one gesture accepts a run.

**F3 · Complete the rest (E5).**
1. With several tracks seeded, *Complete* runs the scoped re-solve over a region (default: visible bars).
2. Before applying, the preview shows how many unreviewed notes would move, coloured by destination;
   reviewed regions are locked and drawn as such.
3. Corrections are segment gestures (follow-line brush) that become anchors and trigger a local re-solve.

## Design rules drawn from the evidence

1. **Prefer abstaining to guessing.** Calibrated results and "selection too short" messages (Q1, Q2).
2. **Batch by confidence, not by count.** Accepting the confident group in one gesture is where time is
   saved; uncalibrated batches would bring half wrong suggestions on real motifs (Q2: 46% precision).
3. **Show what was relaxed.** Transformation and note correspondences, never a percentage (Marsden 2012).
4. **Corrections are constraints.** Every accept, reject and correction is stored as a hard constraint and
   reused by later searches and solves (Boykov & Jolly 2001).
5. **Do not disturb.** Re-solves are scoped, reviewed regions are pinned, and the preview counts what would
   change (P2: 162 → 50 disturbed notes).
6. **Assigned notes stay searchable.** Mark, do not hide, so a recurrence that spans tracks is visible.
7. **Every operation is undoable as one step**, including batches, and nothing edits the original events:
   assignment is metadata on unchanged notes (the repository's existing contract).

## Usability risks to test

| Risk | Why it matters | Mitigation to test |
| --- | --- | --- |
| Result floods in dense passages | review cost exceeds savings | calibrated groups, cap list at confident results, "show more" |
| Ghost outlines overlap in dense textures | the musician cannot see which notes a result uses | correspondence lines on hover; isolate-and-play |
| Musician trusts "confident" too much | wrong notes enter a track silently | spot-check prompts; keep accepted batches visually grouped until reviewed |
| Re-solve moves notes the musician looked at but did not mark | loss of trust | treat "viewed and left alone for N seconds" as reviewed? (needs study) |
| Mode vocabulary is unclear | wrong mode, wrong results | default to Similar; explain each result in words |
| Segment gestures are harder on interleaved lines than P2 assumes | P2's gesture counts are optimistic | measure brush success rate in H1 |
