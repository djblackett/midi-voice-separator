# 07 · Localized computational analysis

**Bottom line.** Letting the musician point at a passage is valuable because it tells the system *where*
to apply verification and *where not to*, not because it unlocks expensive computation. In these
experiments more computation per hypothesis bought nothing (5, 30 and 120 NMF iterations gave the same
AUC, 0.727–0.729 for additions, at 6, 24 and 89 ms per hypothesis), and searching jointly over subsets of
candidates was *worse* than deciding each candidate with the evidence model (F1 0.63 vs 0.69 on held-out
pieces), with exhaustive search costing nine times greedy search for an identical answer. Cropping audio
for a transcriber slightly *hurt* (whole file F1 0.694, 15 s crops 0.675). The limits are missing
acoustic information (simultaneous octaves, very quiet notes) and missing candidates, not compute.

Results: [`results/budget/budget_results.json`](results/budget/budget_results.json),
timing fields in [`results/refine/refine_results.json`](results/refine/refine_results.json).
Code: [`experiments/budget.py`](experiments/budget.py).

## 1. Conditions compared

| Approach | What it does | Result here (Basic Pitch input, flagged 2 s windows unless noted) |
|---|---|---|
| Whole-recording transcription | engine on the full performance | F1 0.694 (16 excerpts) |
| Ordinary transcription of cropped audio | engine on 15 s excerpts | F1 0.675: context at the edges is lost |
| Same engine on the selected window | replace the window's notes | 0.691 vs 0.692 input: no change |
| Higher-sensitivity local transcription | onset 0.3, frame 0.25 | 0.528: many more false notes |
| Multi-resolution analysis | long window (186 ms) for pitch evidence, short (46 ms) for onsets | used inside the verifier; the onset feature was the strongest removal cue |
| Ensemble of transcriber settings + residual | vote ≥ 2 of 4 sources | 0.664 |
| Iterative spectral decomposition | more KL-NMF iterations in local refits | no AUC change from 5 to 120 iterations |
| Joint optimisation of competing note combinations | subset search on local loss + per-note penalty | worse than independent decisions (below) |
| MIDI-constrained local inference | local refits under the imported MIDI's masks; evidence model | **0.737** |
| Human-constrained local inference | onset + pitch-range hints | top candidate right 35% (BP) to 61% (rendered) vs 8–16% |

## 2. Does more computation help? (benchmark B7, part 1)

Four excerpts (one each from four pieces), controlled corruptions on real audio, out-of-fold AUC:

| Local NMF iterations | Additions AUC (ΔKL only / acoustic model) | Removals AUC (ΔKL only / acoustic) | ms per hypothesis |
|---|---|---|---|
| 5 | 0.629 / 0.727 | 0.882 / 0.874 | 5.8 |
| 30 (default) | 0.617 / 0.729 | 0.880 / 0.873 | 23.8 |
| 120 | 0.618 / 0.729 | 0.880 / 0.873 | 88.6 |

The local refit starts from the global solution, so a few iterations already find the relevant change in
loss. The decision quality is set by the features and the model, not by convergence.

## 3. Joint hypothesis search (benchmark B7, part 2)

In 109 flagged windows (controlled corruptions on real audio), the top 8 candidate additions by evidence-
model probability were searched for the subset S minimising local KL + λ·L(∅)·|S|; λ tuned on pieces 0–3
(56 windows), tested on pieces 4–7 (53 windows). Labels: whether each candidate is a true missing note.

| Method | Precision | Recall (within top 8) | F1 | Local fits per window | Estimated time per window* |
|---|---|---|---|---|---|
| Independent decisions (evidence model, p ≥ 0.5) | **0.782** | 0.610 | **0.685** | 0 extra | – |
| Greedy forward selection | 0.554 | 0.723 | 0.628 | 28 | 1.5 s |
| Beam search (width 4) | 0.555 | 0.716 | 0.625 | 66 | 3.6 s |
| Exhaustive (2^8 subsets) | 0.555 | 0.716 | 0.625 | 256 | 13.8 s |

\* fits × 49 ms measured for one local fit in this window size (numpy, single thread).

Why the joint search loses: reconstruction loss rewards explaining *any* unexplained energy, so it
accepts candidates that soak up template mismatch, reverberation or the sustain of other notes. The
evidence model sees things the loss does not: whether the candidate has its own attack, whether the
transcriber's posterior supports it, whether it sits at a harmonic position. Exhaustive search found
exactly the greedy/beam optimum, so the objective is not hard to optimise; it is the wrong objective on its
own. A joint search would need the evidence terms inside the objective (an energy model or factor graph),
which is research (M9 in [15](15-implementation-roadmap.md)).

**Combinatorial growth.** Exhaustive cost doubles per candidate: estimated 0.8 s for 4 candidates, 13 s for
8, 50 s for 10, 200 s for 12 in this window. Greedy needs at most K(K+1)/2 + 1 fits (79 for K = 12).
Polyphony caps and the musician's hints shrink K far more than any search trick: an onset and a pitch range
reduce the plausible (pitch, onset) cells by roughly 60×.

## 4. What fits in each budget

Measured in single-threaded numpy on one core (Rust estimates are not measurements):

| Budget | What it can do | Use in the workbench |
|---|---|---|
| ~100 ms | 2–4 hypothesis evaluations (20–50 ms each), or onset/harmonic evidence for one note | hover: "is this note explained by another?" |
| ~1 s | one 2 s window's ~45 hypotheses in Rust (estimate; ~2 s in numpy) | "check this passage" |
| ~10 s | global preprocessing of 20–40 s of audio (3.6–7 s per 15 s in numpy); a greedy joint search over 8 candidates | background analysis when a file is opened |
| ~60 s | global preprocessing of a 3–4 minute piece in numpy; Basic Pitch on 70 minutes of audio (0.014 s per second) | whole-piece sweep for suspicious spans |
| ~5 min | Transkun on ~6 minutes of audio on CPU (about 0.8 s per second here) | replacing the first pass with a stronger engine, which outperforms any local analysis on piano |

**CPU vs GPU vs browser.** Every component used here is CPU-friendly; matrices for a 2 s window are
1,100 × ~30 × ~240. A GPU would help only the optional neural engines. The classical pipeline would run
in a browser through WebAssembly, but nothing in the evidence says the browser is a differentiator.

**Scaling is not linear in passage length.** Global preprocessing scales linearly with duration;
local verification scales with the number of hypotheses, which grows with polyphony and with how
permissive candidate generation is; joint search grows exponentially with candidates per window. Caching
the global fit is what keeps local requests fast: a local refit never touches frames outside its window.

## 5. Architecture implication

Global preprocessing (instrument templates, tuning, inharmonicity, alignment check, a first fit under the
imported MIDI) once per recording in the background; local verification on demand, capped at a few dozen
hypotheses per request; no exhaustive search. This is the execution model in [14](14-system-architecture.md).
