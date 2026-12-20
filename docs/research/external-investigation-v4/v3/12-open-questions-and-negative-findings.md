# V3 · Open questions and negative findings

## Negative findings [measured]

1. **A fit score cannot separate real from chance occurrences in dense texture.** Thresholds on the
   matched fraction gave no precision gain (R@P95 ≈ recall); chance matches also fit 100%.
2. **Uncalibrated tolerant matching on real motifs returns about one false match per true one** (JKU-PDD
   motifs, 46% precision; Basic Pitch 30–40%).
3. **Three-note queries are not usable** without abstention (23% precision).
4. **Scale invariance and DP alignment both lower precision** in dense material.
5. **No point-set method finds re-voiced chord progressions** (0–36%).
6. **Our anchor-driven solvers did not beat the repository's Global separator** labelled from the same
   anchors at low k, and lost to it on correction effort (18 vs 8 median gestures).
7. **Exact path covers with must/cannot-link on direct edges barely use anchors**: one wrong link still
   swaps a whole chain (chorales 59% at k = 1).
8. **Whole-piece re-solving disturbs correct work** (median 162 notes per piece).
9. **Richer few-example profiles lost to a split pitch** for polyphonic hands until eight example bars.
10. **Equal-range imitative counterpoint** (Palestrina, Monteverdi) stayed at 50–68% for every method and
    needed a median of 54–78 simulated corrections.
11. **Snapping to a 1/16 grid** helped grid-aligned synthetic material but not the real pieces as much
    (triplets and ornaments).

## Limitations

- Python prototypes; latencies are upper bounds.
- JKU-PDD offers 27 usable patterns, 8 of them motifs with 54 targets: small, directional evidence.
- No Melodyne exports; Basic Pitch on synthetic renders is the only audio-derived evidence.
- All "musician" behaviour in P2 is simulated with a segment-gesture model that may be optimistic for
  interleaved lines.
- The JKU-PDD copy is an unofficial mirror without a licence statement.
- Q2b converts milliseconds to quarters at an assumed 120 quarters per minute; the pieces' real tempos
  differ, so jitter levels are nominal for those pieces.

## Open research questions

| Question | Needed to answer it | Blocks |
| --- | --- | --- |
| How do Melodyne's onset, ghost and split errors compare with Basic Pitch's on the same audio? | the project owner's Melodyne exports of known pieces | freezing E2's transcription gates |
| Does a multi-reading (T1 alternatives) index beat a single snap on real music? | implement in E2.1, test on JKU + ASAP | E2.1 |
| Does Global with locks in a scoped re-solve beat "Global then correct"? | a lab entry point that accepts locks | E5 |
| What gesture costs do real musicians have (lasso vs brush vs click vs review)? | H1 pilot | S2 weighting, E3 design |
| Can motif occurrences carry identity across imitative entries (fugue, madrigal)? | E2 + E5 combined experiment on development counterpoint | E5 for counterpoint |
| How should "reviewed" be inferred without explicit marks? | H1 observation | E5 preview |
| What is a usable *Same harmony* representation for transcription MIDI with ghost notes? | M4 on Basic Pitch / Melodyne output | E2.2 |
