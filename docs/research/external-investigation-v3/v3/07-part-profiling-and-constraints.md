# V3 · Musician-guided part profiling and human-constrained separation (E4/E5)

## What the experiments say

- **Start from the existing separator, not from the anchors** [measured, P1/P2]. Labelling Global's voices
  from one confirmed fragment per part gave 72.5% (chorales 92.9%) and needed a median of 8 simulated
  corrections to reach 100% (chorales 2). Every anchor-first solver built here started lower.
- **Anchors help where identity is lost** [measured]: the bidirectional anchored sweep rises from 80% to 97%
  on chorales as fragments go from 1 to 8 per part; exact path covers fix only conflicts they witness.
- **Re-solving must be scoped and must respect what the musician has seen** [measured]. Global re-solves
  disturbed a median of 162 correct notes per piece; scoped re-solves 50.
- **Few-example profiles: register first** [measured, P3]. For polyphonic hands, a split pitch learnt from
  one bar per hand (86%) beat a five-feature naive-Bayes profile (76%) until eight bars.
- **Equal-range imitative counterpoint stays hard** [measured]: Palestrina and Monteverdi remain at 50–68%
  even with eight fragments per part; here the musician's anchors must come with motif occurrences (E2) to
  carry identity across entries [inferred].

## Two problems, kept apart

| | E2/E3 pattern occurrence | E4/E5 part membership |
| --- | --- | --- |
| Question | where else does *this material* occur? | which other notes belong to *this track*? |
| Evidence | geometry of the selection | register, continuity, texture, rhythm vocabulary, role, confirmed occurrences |
| A good answer | a set of occurrences with correspondences | a labelling of notes with confidence, scoped to a region |

The bridge: when the musician accepts an occurrence of a motif *into a destination track*, the accepted notes
become anchors for that track (E3 → E5).

## Recommended design for E4 (profiles and continuations)

1. **Profile = what the confirmed notes show, nothing more.** Register band (robust median and spread),
   polyphony (max simultaneous notes in the track), rhythm vocabulary (IOI histogram), beat-phase histogram,
   typical duration, and the track's position relative to other tracks (above/below). Store it with the
   confirmed note ids; recompute when the track changes.
2. **Use the profile as a gate, not a classifier.** Candidates outside the register band or polyphony limit
   are excluded; candidates inside are ranked by continuity. With fewer than ~8 bars of confirmed material,
   use register (and polyphony) only (P3).
3. **Positive-unlabelled, not positive-negative.** Unconfirmed notes are unlabelled. Only explicit
   rejections are negatives (Elkan & Noto 2008).
4. **"Continue this line"** = the M2 successor graph from the last confirmed note, filtered by the profile,
   extended greedily while the next link is unambiguous (one candidate within the strict or bounded T1
   policy and no rival within 2 semitones); stop and ask at the first ambiguity. This is the anchored sweep
   restricted to one track and one direction.

## Recommended design for E5 (user-constrained reconstruction)

1. **Constraints.** *Belongs to* (note → track, hard), *same part* (must-link), *different parts*
   (cannot-link), *same identity* (two fragments → one track), *reviewed* (the musician has looked at this
   region and accepted it; treated as hard for later solves), *region* (scope of a re-solve).
2. **Solver.** The repository's Global separator with locks inside the existing scoped re-solve path
   (`scopedResolve.ts` already expresses scope as locks). M5B's exact cover already accepts `required`
   and `forbidden` pairs; use it as the comparator and for must/cannot-link on direct edges.
3. **Identity across rests.** Fragments that the musician marks as the same identity become one track's
   anchors; a link across a long rest between two such fragments is *required* if no other note of the
   track lies between them. This targets T2's finding that strict covers select none of 584 long-rest
   returns [repository result].
4. **Never move confirmed or reviewed notes.** Report how many unreviewed notes a re-solve would change and
   show them before applying (P2 disturbance).
5. **Polyphonic tracks.** For a destination with polyphony > 1 (accompaniment, left hand), do not run the
   monophonic separator; assign by register gate + onset-group membership + continuity of the track's
   chord tones. Start with the split-pitch method and add the time-varying split only with more examples.

## Does anchoring simplify the identity problem?

Partly [inferred from P1/P2 and T2]. It removes the need to *infer* how many parts and which is which,
and it breaks the long-rest identity problem into short, local decisions between confirmed fragments.
It does not remove crossing and equal-range ambiguity, where anchors must be dense. The measured
benefit is largest where the automatic separator is already good (chorales: 2 corrections) and smallest
where it is weak (Monteverdi: 78).
