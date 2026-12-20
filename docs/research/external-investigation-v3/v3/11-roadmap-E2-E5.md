# V3 · Proposed E2–E5 roadmap

Each milestone is independently useful, reversible and offline-first. None changes the default
separation behaviour. Order follows measured value per unit of work.

## E2 · Musician-seeded pattern search

**Smallest independently useful version (E2.0):** *Find similar* on a selection, modes Exact / Transposed /
Similar, calibrated, results as a navigable list with ghost outlines and per-occurrence correspondence.
No assignment, no batch actions. A musician can already see where a figure recurs and select those notes
with one key.

- Engine: `midi::search` (index, M5 voting, Hungarian verification, M5c calibration) per
  [10](10-repository-architecture.md).
- Defaults from [06](06-query-by-example-recommendations.md); abstain under five notes.
- Gates: the E2 table in [10](10-repository-architecture.md).
- Defer: Same harmony, diatonic, any-speed, inverted/backwards modes (E2.1–E2.3), each with its own test set.

## E3 · Reviewed and assisted batch extraction

- Accept / reject / edit per occurrence; *Accept all confident*; *Accept into track T* (an E1 `assignNotes`
  command, one undo step per batch); suggestions live in a temporary layer outside `ExtractionState`.
- Accepted occurrences become constraints (belongs-to-track) for E4/E5; rejections become negatives for
  the query's refinement.
- One undo step per batch. Original events never change.
- Measure in S2: total simulated cost vs C2/C5.

## E4 · Destination-part profiling and continuations

- Track profile from confirmed notes: register band, polyphony, rhythm vocabulary (register-only until
  ~8 bars are confirmed, per P3).
- *Continue this line*: M2 successors from the last confirmed note, stop at the first ambiguity.
- *Suggest notes for this track*: profile-gated candidates grouped into runs.
- Gate: on development chorales, continuation precision ≥ 95% at the first stop; never extend into a
  locked or reviewed region.

## E5 · User-constrained automatic reconstruction

- Constraint store: belongs-to, must-link, cannot-link, same identity, reviewed, region.
- Solver: existing Global with locks inside the existing scoped re-solve; M5B exact cover with
  `required`/`forbidden` as comparator.
- Preview of how many unreviewed notes would move; reviewed regions locked.
- **First experiment (before UI work):** rerun P2 with the repository's Global *with locks* in a scoped
  re-solve (needs a lab entry point that accepts locks; the current lab does not). Target: fewer gestures
  than "Global then correct" (median 8) with disturbance under 10 notes per piece.

## Cross-cutting

| Item | Why | When |
| --- | --- | --- |
| Melodyne calibration set: 3–5 pieces with known parts, exported from Melodyne by the project owner with the tempo map | the only valid evidence about Melodyne errors; replaces Basic Pitch assumptions | before E2 gates on transcription are frozen |
| Multi-reading timing index (T1 alternatives) | generalises the 1/16 snap without breaking triplets | E2.1 |
| S2 simulated cost model | rank E3–E5 designs before recruiting people | with E3 |
| H1 study (5–8 musicians) | the only test of real time saving | after E3 preview |

## Questions to settle before implementation

1. *Answered by E1 (ad856d3):* destination tracks may be polyphonic and ownership is metadata on unchanged
   notes. Still open: where rejections, same-identity links and "reviewed" marks live. They must survive
   reload and undo but stay outside `ExtractionState` (E1's rule).
2. Whether suggestions should consider notes already owned by another track (V3 recommends: search them,
   mark them, never move them without an explicit gesture).
3. Is calibration's ~10× cost acceptable in the interactive path, or should nulls be precomputed per piece?

## Questions that can wait

- Learned embeddings or neural similarity (nothing measured needs them).
- Library-scale search (MSM, Clifford et al. 2006).
- Transportation-distance re-ranking.
- Automatic tempo-map inference (outside the brief).
