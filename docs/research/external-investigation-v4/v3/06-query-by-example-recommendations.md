# V3 · Recommendations for query-by-example matching (E2/E3)

## The recommended pipeline

```text
selection (note ids) ─► query point set ─► mode (representation + transformation group)
        │
        ▼
 piece index (built once per document revision, from the M2 timeline)
   • pitch → sorted onsets            (exact lookup, verification)
   • (Δpitch, Δonset-bin) pairs       (candidate voting)
   • (Δp1, Δp2, IOI-ratio) triplets   (only for "any speed")
        │
        ▼
 candidates: votes for (time shift, transposition[, scale])  ── top C by votes
        │
        ▼
 verification: one-to-one assignment of query notes to text notes within ε (Hungarian)
        │                     → matched pairs, unmatched query notes, extra notes in span, timing error
        ▼
 calibration: same query on N locally pitch-shuffled copies → best chance score, chance hits
        │                     → withhold matches that do not beat chance (abstain)
        ▼
 results: ranked occurrences, each with its transformation, correspondence and "chance" figure
```

This is M5 + M5c from [05](05-experiments.md): on synthetic material 85% recall at 98% precision (four
voices) and 80% / 97% in the densest texture; on JKU-PDD motifs 63% / 94%; on Basic Pitch motifs
55–59% / 76–82%; on themes and sections 100% recall.

## Decisions

1. **Default mode: "Similar"** = translation + transposition, ε = 1/8 quarter in score time, at least
   60% of query notes matched, calibrated. Offer *Exact* and *Transposed* as high-precision tiers that skip
   calibration (they produced no false positives in any condition).
2. **Two operating points, shown separately.** "Confident" (calibrated, ≥ 80% of notes matched) and
   "Also possible" (calibrated, 60–80%). Never show uncalibrated matches by default. Measured precision of
   the uncalibrated tolerant matcher on real motifs was 46%, which would cost the musician one rejection per
   acceptance.
3. **Short selections.** Below five notes, say that the selection is not distinctive enough in this piece
   and offer to extend it (selection ladder: phrase or bar). Do not return the chance matches. (Q1: three
   notes → 23% precision uncalibrated.)
4. **Timing.** Match on raw onsets with ε in *score* time (requires the musician's tempo map, as the brief
   assumes). Index each note under its T1 grid readings as well as its raw onset (T1 `Boundary.alternatives`)
   and accept a candidate pair if any reading agrees: this generalises the 1/16 snap that helped synthetic
   material without breaking triplets [inferred from Q2b/Q3; the multi-reading index is untested]. Ignore
   offsets entirely in matching: they carry no benefit and transcribers get them wrong.
5. **Transpositions.** Chromatic by default. Add a *diatonic* option that maps pitches to diatonic steps
   using the M4 local centre (or spelled pitches when the import has them) [untested].
6. **Polyphonic chordal queries.** Use *Same harmony* mode: per onset group, a pitch-class set (or M4 root
   and quality), matched as a sequence with onset ratios. Point sets failed on every voicing change [measured].
7. **Inversion, retrograde, augmentation.** Explicit modes only (Meredith's transformation classes;
   M5s triplets for scale). Never mixed into the default, because each extra invariance adds chance matches.
8. **Exclusions.** Do not delete assigned notes from the index. Mark them in results, and let the musician
   choose "only unassigned notes" as a filter, which is applied after verification so correspondences stay
   honest.
9. **No percentages.** Report what was relaxed: "transposed up a 4th · 7 of 8 notes · 1 extra note · timing
   within 20 ms · a match this good occurs by chance ~0.3 times in this piece".

## Performance targets for the Rust implementation

| | Python prototype (measured) | Target (Rust, desktop) |
| --- | --- | --- |
| Index build, 2,000 notes | 50 ms | ≤ 20 ms, incremental per revision |
| Motif query (≤ 20 notes), uncalibrated | 5 ms median | ≤ 5 ms |
| Motif query, calibrated (3 nulls) | 80 ms median, 190 ms max | ≤ 50 ms; nulls can be cached per piece and per query length |
| Section query (> 80 notes) | 88 ms (M5), 477 ms calibrated | ≤ 100 ms; skip calibration above 30 notes (no chance matches observed there) |
| Memory | 47k index entries for 2,075 notes | ≤ 2 MB per 2,000 notes |

## What not to build first

- DP alignment as the retrieval stage (4–25× slower, worse precision in density). Keep it for explaining or
  refining one candidate.
- Transportation distances or learned embeddings. Nothing measured here needs them, and they are harder to
  explain.
- A single continuous "similarity" slider.
