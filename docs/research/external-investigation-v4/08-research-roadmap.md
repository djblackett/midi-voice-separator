# 8 · Research roadmap

First pass, 2026-12-19, against `feat/m4-5-analysis-lab` @ `5848df6`. This roadmap **amends** the repository's
M0–M10 plan rather than replacing it. Each item says whether it *extends* a repository milestone, *challenges* one, or
is *new*, and gives a hypothesis, the evidence for it, what would falsify it, how it fits the Rust architecture, and a
measurable success criterion. Items are ordered by value per effort.

```text
R1 real-music dev set ─┬─► R2 diverse generators ─► M5 (amended) ─► M7/M8 as planned
                       ├─► R3 exact comparator (also feeds R2)
                       ├─► R5 error attribution by taxonomy row
R4 published-split validation (any time after R1)
R6 default-mode decision (after R1 + chip-material confirmation)
R7 re-entry and long gaps (after R5)
```

## R1 · Add a public-domain real-music development set — *extends M1*

- **Hypothesis.** Mode rankings and failure modes measured on real notated polyphony transfer better to new material
  than rankings measured on 32 authored passages.
- **Evidence.** Experiment A: on 346 test pieces the M1 ranking held, but the magnitude of differences changed a lot
  (Greedy −12 points collapsed) and Renaissance polyphony exposed a hard stratum (≈83 F1) that M1 cannot resolve.
- **Why not the alternative** (keep growing synthetic passages): synthetic passages remain the right tool for isolating
  mechanisms, but they cannot measure how *often* a mechanism matters.
- **Falsified if** later chip-material results rank modes differently from both synthetic and score corpora; then
  score corpora are a poor proxy and should be demoted to robustness checks.
- **Integration.** No Rust change. Add `evaluation/real/` with the extractor's *output event lists* (not the scores),
  a manifest with corpus path, edition source and digest, and a scorer reusing `benchmark.py`'s link and membership code.
  The `separation_lab` stdin adapter already accepts these events unchanged (verified in Experiment A).
- **Success.** Manifest of ≥ 400 pieces with tune/work grouping; dev/validation split by group; scorer reports link F1,
  membership, chain-count error per repertoire; runtime under 5 minutes.

## R2 · Make M5's candidate pool diverse before testing structural evidence — *challenges M5*

- **Hypothesis.** M5 cannot reach its +1 point gate with Greedy/Global/Contig as the only proposal generators,
  because their errors coincide.
- **Evidence.** Experiment A: the best of all twelve outputs per piece gains only +0.17 points over the best fixed
  configuration (+0.3 on Palestrina). M1's results.md made the same observation on synthetic data. Adding one
  exact path cover raises the ceiling to +0.43 (+1.37 Palestrina).
- **Proposal.** Add generators that err differently: (a) exact min-cost path cover (R3), (b) k-best covers (Murty-style
  partitioning, k ≤ 8), (c) Global with alternative tie policies, (d) segment-level recombination: splice candidates
  at points where all candidates agree on the sounding-voice set (contig boundaries are natural splice points),
  (e) "Global identities, Contig links": keep Global's chain identities (best membership) and accept Contig's links
  inside segments where they do not change identities (A2 shows both produce the true chain count).
- **A2 evidence for (d)/(e).** Link-union recall over the 13 outputs is 96.1% overall and 88.1% on Palestrina, against
  94.1% / 82.8% for the best fixed system: there is 2–5 points of link-level headroom even though whole-piece headroom
  is 0.17.
- **Falsified if** link-union recall (fraction of reference links present in *any* candidate) stays within 1 point
  of the best single candidate after (a)–(d); then the bottleneck is retrieval/objective, and M7 should come before M5.
- **Integration.** Generators live beside `voice_assignment.rs` behind the existing `AssignmentMode` dispatch in an
  experimental module; M5's reranker consumes complete assignments as already specified. No UI or persistence change.
- **Success.** Report link-union recall and per-piece oracle F1 for each pool on R1 dev; proceed to M5 only when the
  oracle exceeds the best fixed configuration by ≥ 2 points on at least one repertoire.

## R3 · Implement the exact min-cost path cover now, not at M7 — *moves part of M7 earlier*

- **Hypothesis.** An exact solver of the additive part of the objective separates search error from model error and
  is the cleanest host for frozen per-link structural evidence.
- **Evidence.** Experiment A's Python prototype runs in milliseconds per piece. Its link-F1 edge on Palestrina (+0.9)
  disappears under the membership metric (A2: it fragments into ~28 extra chains), so its value is as a comparator and
  evidence host, not as a separator. CPJKU's systems get their best numbers only after an exact assignment pass —
  over *learned* link scores, which the prototype lacks. Add a voice cap (min-cost flow) before comparing membership.
- **Falsified if** on R1 dev the Global beam's outputs are almost always cost-optimal under the same additive cost
  (then search error is negligible and effort should go to the objective).
- **Integration.** Pure Rust, new module `midi/cover.rs`: input = M2 `Timeline` + `successors(k)` edge set; costs as
  checked fixed-point integers; successive-shortest-path min-cost flow (no new dependency). Optional cap via flow bound.
  Deterministic tie keys (canonical index) as the roadmap requires. Expose only through the lab example first.
- **Success.** Exact agreement with brute force on ≤ 8-note cases (roadmap M7 already asks for this); cost-gap report
  "Global vs optimum" on R1 dev; runtime ≤ 50 ms on 3,770 notes.

## R4 · Report on published splits — *new*

- **Hypothesis.** Comparing on the WTC/Inventions/Haydn splits used by McLeod & Steedman (2016) and Karystinaios et
  al. (2023) tells the project where an interpretable, CPU-only separator stands relative to the published state of
  the art (F1 ≈ 0.97 WTC, 0.78–0.87 Haydn).
- **Falsified / limits.** Kern quartet spines contain double stops; results depend on the monophonic preprocessing
  (CPJKU removed 0.72% of notes). Use their published preprocessed data where its licence permits.
- **Success.** One table with the repo's best configuration, path cover, and published numbers on identical splits.

## R5 · Attribute residual errors to taxonomy rows — *extends the evaluation "where errors happen" item*

- For every missed reference link on R1 dev, tag local context: crossing within ±1 beat, unison neighbour, rest
  > 1 quarter before the target, entry after > 2 bars, polyphony change, suspension pattern. Report error share per tag
  for each system.
- **Why.** It turns "Renaissance is 15 points harder" into a ranked list of mechanisms, which decides whether M3
  figures, M4 resolutions or re-entry handling (R7) should be tested first in M5.
- **Success.** ≥ 80% of missed links carry at least one tag; tag shares stable across dev folds (±5 points).

## R6 · Decide the import default with real evidence — *new; feeds the repository's "changing a default needs a separate decision"*

- **Evidence.** Collapsed real polyphony: Greedy/Balanced is worst on both metrics (link F1 82.4, membership 47.6).
  The best replacement depends on the target: Contig for local links (94.1, 0.13 ms median per piece), Global for whole
  voices (membership 88.6 vs Contig 78.6, 32 ms median). Choose the target first (evaluation.md's "two questions").
- **Not yet sufficient.** Ground truth was notated voices on vocal/chorale textures. The app's target is chip music.
- **Next step.** Repeat on S5 (chip/tracker, known source channels) from [06 §6.5](06-datasets-and-evaluation.md).
- **Success.** If Contig (or the suggested preset logic with Contig) beats Greedy by ≥ 5 points on S5 with no new
  lock/cap violations, propose changing the default through the repository's existing decision process.

## R7 · Re-entry after long rests — *extends M2's open "long-gap recovery" item*

- **Hypothesis.** A per-chain register memory (median of last k pitches, decaying with rest length) recovers re-entries
  that the saturating gap cost (constant beyond 960 ticks) cannot distinguish.
- **Evidence.** Literature names long rests as a failure of every family (Kilian & Hoos; Madsen & Widmer; McLeod &
  Steedman; CPJKU's two-bar window). M2 found a retrieval miss for a re-entry at a different pitch.
- **Falsified if** re-entry link recall on R5's "entry after > 2 bars" tag does not improve by ≥ 10 points.
- **Integration.** A link-cost term in the path cover (R3) and Global; a dedicated long-rest retrieval route already
  exists in M2 and can be widened.

## Items in the repository roadmap I would keep exactly as planned

- Frozen evidence before feedback (M5 before M8), with self-dependence tests — consistent with the literature, where
  joint models (Temperley 2009) were never shown to improve separation itself.
- Roles (M6) as optional diagnostics; GNNs deferred "until a measured error justifies it". Experiment A gives one
  argument for learned *link scoring* later (the exact solver is not the bottleneck on chorales), but no argument yet
  for an end-to-end neural model in the app.

## Implementation tasks a coding agent could take directly

1. `evaluation/real/extract.py` + manifest (R1). Inputs: music21 corpus paths. Output: JSON lines of
   `[start, end, pitch, part]` at PPQ 480; same exclusion rules as Experiment A.
2. `evaluation/real/score.py` (R1, R2): link F1, membership, chain-count error, per-piece oracle, link-union recall.
3. `crates/voice-engine/src/midi/cover.rs` (R3): min-cost path cover over `Timeline::successors(7)`; brute-force test
   for ≤ 8 notes; `separation_lab cover` subcommand.
4. `separation_lab` flag to print each candidate's total additive cost (R3 cost-gap report).
5. Error tagger (R5) over the scorer's missed-link list.
