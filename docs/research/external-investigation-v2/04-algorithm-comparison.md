# 4 · Algorithm comparison

First pass, 2026-12-19. Formulations of the repository's modes are in [02 §2.2](02-repository-assessment.md#22-mathematical-formulation-of-the-existing-separators).

## 4.1 A common formulation

Let notes be nodes. A separation is a set of chains (directed paths in time) covering every note once. Write
`x_ij ∈ {0,1}` for "j immediately follows i in some chain", with feasibility `onset_j ≥ end_i` (strict monophony).

```
minimize   Σ_ij c_ij x_ij  +  β · (#chains)  +  Φ(x)
subject to Σ_j x_ij ≤ 1,  Σ_i x_ij ≤ 1      (one successor, one predecessor)
           x respects locks, caps, drum routing
```

`#chains = N − Σ x_ij`, so the birth price `β` is equivalent to a reward `−β` per link. Everything that is **additive over
links** (pitch step, gap, channel change, a precomputed structural bonus on one link) lives in `c_ij`. Everything
that depends on **more than one link of the same chain** (register drift, crossing counts against other voices' current
state, triples for resolutions, figures, roles) lives in `Φ`.

- With `Φ = 0` this is an **assignment problem** (minimum-cost path cover of a DAG), solved exactly in
  O(E·√V·log) by sparse bipartite matching or min-cost flow. A voice cap turns it into min-cost flow with a bound on
  total flow from the source (still exact, polynomial).
- With `Φ ≠ 0` it is NP-hard in general; every practical method is either a restriction (Contig), a bounded search
  (Greedy, Global beam, McLeod & Steedman's beam-Viterbi) or a relaxation/reranking.

## 4.2 Methods

| Method | Objective it actually optimizes | Exact? | Time | Can express | Cannot express | Evidence |
| --- | --- | --- | --- | --- | --- | --- |
| Greedy (repo) | each local `c` in order | no | O(NV) | anything computable from the prefix | revisiting; voluntary births | Exp. A: 82.4 collapsed, worst |
| Global beam (repo) | Σ local costs over a 16-note window, width 32 | no | ~10³N expansions | prefix-dependent `Φ` (crossings, register) | anything after the window; pruned alternatives | Exp. A: 93.3 link F1, membership 88.6 (best) |
| Contig (repo; Chew & Wu) | pitch-order inside contigs; alignment across | restricted | ≈O(N log N) | economy at polyphony changes | crossings inside a contig | Exp. A: 94.1 link F1 (best), membership 78.6; 0.13 ms/piece |
| Min-cost path cover (new, Exp. A) | Σ `c_ij` + β·chains, exactly | **yes** for additive `c` | O(E√V) | any per-link score, incl. precomputed structure bonuses | crossings vs *other* voices, register drift, triples | Exp. A: 92.2 link F1 overall; +0.9 on Palestrina but via ~28 extra chains (A2 membership 26 vs 46) |
| Min-cost flow with cap (new) | as above with ≤ K chains | yes | O(K·E log V) | a hard or soft voice count | same | not yet run |
| k-best path covers (new) | the k cheapest covers (Murty-style partitioning) | yes, per k | O(k·N·assignment) | diverse proposals for M5 | same | proposed (R2) |
| HMM / beam-Viterbi (McLeod & Steedman) | product of per-note pitch, gap, order scores; new-voice constant | no (beam 25) | O(N·B) | pitch history | long rests (stated) | lit.: F1 0.97 WTC, 0.79 Haydn |
| GNN link prediction + LA (Karystinaios et al.) | learned `c_ij`, then Hungarian on predicted adjacency | LA step exact | GPU training | learned non-local context *inside* `c_ij` | links beyond 2 bars | lit.: F1 0.976 WTC I, 0.872 Haydn |
| Lagrangian relaxation of `Φ` (new) | dualize the coupling terms into link prices, iterate | gives bounds and a certificate | k × assignment | triples, crossings as soft prices | — | proposed (R4) |
| Joint factor graph (Temperley 2009; repo M8) | joint probability of meter, harmony, streams | approximate | high | everything | tractability, self-reinforcement | lit.: evaluated on meter/harmony, not separation gain |

## 4.3 Why the exact comparator is worth having even though it lost on chorales

1. **It splits model error from search error.** If Global's output costs *more* than the path cover under the same
   additive cost, Global made a search error; if the path cover's optimum scores worse F1, the objective is wrong.
   The repository currently cannot make this distinction (results.md says "an optimal solution of a bad objective is
   a scoring failure" but has no optimum to compare).
2. **It is the natural host for frozen structural evidence.** A structural bonus that rewards a specific link
   (`p → x` completes a resolution) is an additive `c_ij` adjustment. Adding it to an exact solver shows the evidence's
   effect without beam artefacts — the cleanest form of the M5 question.
3. **It is a structurally different proposal generator.** Experiment A: it nearly triples whole-piece selection
   headroom for M5 (+0.17 → +0.43 overall, +1.37 Palestrina).
4. **It is cheap and has no new dependency risk in Rust** — a successive-shortest-path or Hungarian implementation over
   a degree-7 sparse graph (the M2 graph) is a few hundred lines and O(N·k·√N) in practice.

## 4.4 What would make the path cover competitive (testable)

| Change | Hypothesis | Falsified if |
| --- | --- | --- |
| Use the M2 successor graph as the edge set | recall ≥ 99% at degree 7 holds on real music; result unchanged | path cover F1 drops vs the dense window |
| Add a pairwise "momentum" proxy: penalize `|(p_j − p_i) − (p_i − p_h)|` via iterative re-pricing (fix predecessors, re-solve) | recovers crossings that pitch distance gets wrong | Palestrina crossing-stratum F1 does not improve |
| Learn `c_ij` as a small linear model on link features (gap, Δpitch, phase match, rhythm similarity) on dev | matches CPJKU's finding that link scoring, not search, is the bottleneck | gain < 1 point on Palestrina test |
| Soft voice cap via min-cost flow | removes the +28 chain fragmentation on Renaissance pieces | membership metric does not improve |
