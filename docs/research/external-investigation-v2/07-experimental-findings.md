# 7 · Experimental findings

All experiments use isolated code under [`experiments/`](experiments/) and only public-domain musical material.
The repository was built locally and used read-only. Nothing in the repository was changed.

## Experiment A — the repository's separators on real polyphony (2026-12-19)

**Repository basis:** `feat/m4-5-analysis-lab` @ `5848df6`, `separation_lab` example built with
`cargo build --release --locked`. The separator code is unchanged since `prep/offline-browser-baseline` (algorithm v1).

### Question

The repository's ranking of its own modes rests on 32 authored synthetic passages. Does it hold on real, independently
composed polyphony with notated voices? And does an exact optimizer of a simple additive objective (minimum-cost path
cover, the comparator the roadmap lists for M7) beat the bounded searches?

### Material and method

- **Corpus.** music21 10.5.2 bundled corpus, scores whose compositions are public domain: 368 four-part Bach chorales,
  a deterministic sample of 80 Palestrina movements (SHA-256 order of path), 46 Monteverdi madrigals, 4 string-quartet
  movements. 669 scores were read; 171 were excluded before any scoring (118 with chords inside a part — mostly
  double stops and divisi —, 45 chorale files that are not four-part, 8 Josquin parse failures, 3 overlaps inside a
  part). Extraction digest `8af63ce6…0399760` (`pieces.jsonl`).
- **Ground truth** is the notated part. This is *notated voice identity*, not perceptual streams and not tracker
  channels (see the taxonomy in [05](05-musical-challenge-taxonomy.md)).
- **Views.** *Collapsed*: every note on channel 0, single track, PPQ 480, velocity 88 — no routing information.
  *Channels*: part *k* on channel *k* (sanity check). One MIDI channel cannot hold two sounding notes of one pitch, so
  in the collapsed view an earlier note is cut at a later same-pitch attack and equal attacks share the shorter end;
  on average 5.3 such edits per chorale and ~35–56 per Renaissance piece. Events whose observable tuple is not unique
  are masked from scoring, as the repository's protocol does (3.8% of chorale notes, 4.5–8.5% elsewhere).
- **Systems.** The repository's 12 configurations, untuned (uncapped, no locks). Two independent comparators written
  for this experiment:
  - *Path cover*: exact minimum-cost path cover. A link `i → j` is allowed when `onset_j ≥ end_i`, `j` lies in the next
    four onset groups and within 8 quarters. Link cost `|Δpitch| + α·gap_quarters − λ`, end-of-chain cost 0, so `λ` is the
    price of a chain. Solved exactly by sparse bipartite matching (SciPy `min_weight_full_bipartite_matching`).
    No crossing, channel or register term.
  - *Pitch rank*: a note's voice is its pitch rank among sounding notes at its onset, clipped to (true number of parts − 1).
    It is given the true part count and is therefore optimistic.
- **Split and tuning.** Pieces with SHA-256(id) starting 0–4 form the dev split (143), the rest test (346). The path
  cover's (α, λ) and the "best repository configuration" were both chosen on dev macro link F1 before test numbers were
  read. Repository configurations were not tuned.
- **Metric.** Consecutive-note link F1 per piece in temporal order, as in the repository's `evaluation.md`, then macro
  average over pieces. 9 collapsed pieces whose observations changed in the MIDI round trip were dropped from every
  column. Paired bootstrap over test pieces, 10,000 replicates, seed 0.

### Results — collapsed view (test split, macro link F1 %)

| Corpus | pieces | notes | Greedy/Balanced (import default) | Global/Balanced | Contig/StrictChannel (best on dev) | Pitch rank (oracle count) | Path cover α=16 λ=32 |
| --- | --: | --: | --: | --: | --: | --: | --: |
| Bach chorales | 254 | 58,906 | 84.93 | 97.55 | **97.79** | 95.73 | 95.04 |
| Monteverdi | 32 | 26,182 | 76.26 | 81.94 | 85.23 | 74.94 | **85.34** |
| Palestrina | 58 | 29,219 | 74.59 | 80.84 | 82.76 | 75.20 | **83.69** |
| Quartets | 2 | 3,130 | 80.82 | 88.56 | **90.47** | 83.32 | 83.25 |
| All | 346 | 117,437 | 82.37 | 93.26 | **94.07** | 90.30 | 92.17 |

Path cover minus Contig/StrictChannel, paired bootstrap 95% interval: chorales −2.76 [−3.02, −2.49];
Monteverdi +0.11 [−0.50, +0.70]; Palestrina +0.93 [+0.46, +1.36]; all −1.90 [−2.17, −1.62].

Within a mode the preset barely matters once channels are gone (Contig presets span 82.2–82.8 on Palestrina); the
mode matters a great deal. Full 12-configuration table: [`output/summary.md`](experiments/expA_real_corpus/output/summary.md).

**Whole-piece selection headroom** (choosing, per piece, the best complete output with hindsight):

| Corpus | best fixed | best of the 12 per piece | best of 12 + path cover per piece |
| --- | --: | --: | --: |
| Bach chorales | 97.79 | 97.95 | 97.96 |
| Monteverdi | 85.23 | 85.32 | 86.02 |
| Palestrina | 82.76 | 83.07 | 84.13 |
| All | 94.07 | 94.24 | 94.50 |

### Results — channels view (sanity check)

StrictChannel recovers the parts almost perfectly (Global 99.99, Greedy 99.80), as it should. The import default
Balanced/Greedy reaches only 91.80 even with one part per channel, because its channel bonus (3) is outweighed by pitch
distance. The repository's suggestion logic would normally pick StrictChannel for such files, so this matters only
when the suggestion is overridden or not applied.

### What this shows

1. **The synthetic M1 ranking replicates on real music.** M1 found Contig/StrictChannel best collapsed and
   Global/StrictChannel best with channels. On 346 real test pieces the same two win. This is useful external support
   for the repository's harness: its small benchmark pointed the right way.
2. **The import default loses about 12 points of link F1 on collapsed real polyphony** (and 30–40 points of
   membership, see A2) (82.4 vs 94.1 for Contig;
   chorales 84.9 vs 97.8). Greedy's inability to revisit a choice is costly on real textures. Contig is also the
   *fastest* full-quality mode here (median 0.13 ms per piece versus 32 ms for Global). This is the single most
   actionable finding of the first round. Caveat: notated-voice ground truth on vocal and chorale textures is not the
   app's chiptune target; this finding needs confirmation on known-source tracker material before any default changes.
3. **Renaissance polyphony is far harder than chorales** (≈83–85 vs ≈98). Its frequent crossings, rests, staggered
   entries and unisons are exactly the repository's challenge-table cases. It is a free, large, public-domain stress
   set for the cases the M1 passages were written to imitate.
4. **The pool of existing outputs has almost no selection headroom: +0.17 points.** The roadmap's M5 reranks complete
   assignments produced by Greedy, Global and Contig and seeks ≥ 1 point over the strongest control. On real music
   the best possible pick from those twelve outputs gains 0.17 points overall, 0.3 on Palestrina. **M5 as specified
   cannot pass its gate on this material, whatever the evidence quality**, because its candidates make the same
   mistakes. Adding one structurally different generator (the path cover) roughly triples the headroom (+0.43 overall,
   +1.37 on Palestrina). M5 needs diverse proposal generators, or partial (segment-level) recombination, before
   structural evidence can show anything. See recommendation R2 in [08](08-research-roadmap.md).
5. **Exact optimization of a naive objective is not a free win.** The path cover is exact but loses 2.8 points to
   Contig on chorales; it wins 0.9 points on Palestrina. Its errors differ in kind: it fragments heavily (mean
   +28–30 chains over the true part count on Renaissance pieces; essentially exact on chorales), which link F1
   forgives, and it has no crossing or register term. The result is a **negative result for "just solve it exactly"**
   with this cost, and a positive one for "exact assignment is a different, complementary proposal generator".
   **A2 below shows the Palestrina win is mostly a fragmentation artefact.**
6. **Pitch rank with the true part count is a strong chorale baseline (95.7) and a weak Renaissance one (≈75).**
   The gap between the two repertoires is largely a measure of how often voices cross or enter and leave.

### Limitations

- Notated voices, quantized score timing, one velocity. No performance timing, no tracker effects, no pedal.
- Chorales dominate the pooled numbers (254/346 test pieces). Per-corpus numbers are the meaningful ones.
- Many chorales share a melody (same chorale tune, different harmonizations); pieces were not grouped by tune, so
  dev/test leakage of *melody* is possible for the path cover's two tuned parameters. This cannot affect the untuned
  repository configurations.
- The best (α, λ) sits at the edge of the tuning grid (α = 16); a wider grid might help the path cover somewhat.
- Link F1 alone under-penalizes fragmentation; the membership metric was not yet computed (next step).
- Quartets are almost absent because double stops were excluded rather than split.
- The collapsed rendering edits same-pitch overlaps; a different rendering policy could change Contig's contig boundaries.

### Reproduce

```sh
# in a scratch directory, with the repository checked out at 5848df6 and built
python3 -I experiments/expA_real_corpus/extract.py pieces.jsonl        # ~10 min, music21 10.5.2
python3 -I experiments/expA_real_corpus/run.py pieces.jsonl <repo>/target/release/examples/separation_lab results.json
python3 -I experiments/expA_real_corpus/analyze.py results.json > summary.md
```

`results.json` SHA-256 for this run: `1d3d53ea10fdd3ec7e1539bad6c1257db33bccc2dbb081a2035e15f5f14080b6` (gzip copy in `output/`).

## Experiment A2 — membership, fragmentation and link-union recall (2026-12-19)

Same test pieces, collapsed view (`a2_membership.py`; output digest `0519f721…a6d86`). *Membership* is the share
of unmasked notes kept with their true part under the best one-to-one matching of output chains to parts (the
repository's "global membership"). *Link-union recall* is the share of reference links present in at least one of the
13 outputs — the ceiling for a method that can splice outputs link by link.

| Corpus | Greedy/Balanced F1 / memb. | Global/Balanced F1 / memb. | Contig/StrictChannel F1 / memb. | Path cover F1 / memb. / extra chains | Union recall |
| --- | --: | --: | --: | --: | --: |
| Bach chorales (254) | 84.93 / 50.43 | 97.55 / **97.14** | **97.79** / 90.87 | 95.04 / 64.59 / +0.1 | 98.61 |
| Monteverdi (32) | 76.26 / 35.97 | 81.94 / **57.61** | 85.23 / 42.05 | **85.34** / 20.86 / +30.2 | 90.38 |
| Palestrina (58) | 74.59 / 42.09 | 80.84 / **69.13** | 82.76 / 46.19 | **83.69** / 25.96 / +28.4 | 88.11 |
| All (346) | 82.37 / 47.64 | 93.26 / **88.61** | **94.07** / 78.61 | 92.17 / 53.81 / +7.8 | 96.06 |

All repository configurations produce exactly the true number of chains on average (chain-count error 0.0); their
membership errors are therefore **swaps**, not splits or merges. Full table: [`output/a2_summary.md`](experiments/expA_real_corpus/output/a2_summary.md).

### What A2 changes

1. **"Which mode is best" depends on the metric.** Contig has the best local links; Global keeps whole voices together
   far better (Palestrina membership 69 vs 46; chorales 97 vs 91). Contig makes locally correct continuations but
   exchanges voices at contig boundaries — the exact failure the repository's unit test describes ("a single
   exchange … can leave almost all links correct while swapping half the work"). For an editor exporting one track per
   voice, membership is arguably the metric that matters. **Finding 2 of Experiment A is qualified:** Contig is not
   uniformly better than Global; Greedy is uniformly worst on both metrics.
2. **The path cover's Palestrina win is a link-F1 artefact of fragmentation.** It creates ~28 extra chains and the
   lowest membership of any system. Link F1 alone would have overstated it. This is a concrete demonstration that the
   repository is right to require membership beside link F1.
3. **Recombination headroom exists at the link level, not the whole-piece level.** Whole-piece selection gains +0.17
   points; link-union recall exceeds the best fixed system by ~2 points overall and by **5.3–5.4 points on Palestrina
   and Monteverdi**. A reranker that can splice outputs at boundaries where they agree (R2(d)) has room to work; one that
   only picks whole outputs (M5 as written) does not.
4. **A combined target suggests itself:** Global's membership with Contig's local links. Because both produce the right
   chain count, a constrained re-solve that keeps Global's chain identities and lets Contig's links override inside
   segments is a cheap, testable generator (added to R2).

### Next experiments queued

- A3: path cover with a crossing proxy and a register term; widen the α grid; k-best path covers as an M5 generator.
- A4: the repository's M3 figure and M4 harmony evidence on contested links in Palestrina (does structure pick the
  right predecessor where the separators disagree?).
