# 04 · Computational breadth versus depth

**Bottom line.** Neither breadth nor depth helped. On held-out pieces, for previously uncovered missing notes,
every configuration from "screen only" (0.06 s per request) to "refit every cell" (5.6 s) to 30 iterations put
the target first in 7–16% of `attack` requests and recovered at most 5% at 10% null false accepts; for `measure`
requests none recovered anything. Refitting more cells made top-1 slightly *worse* (K=10: 0.12, K=30–120: 0.10),
because each extra hypothesis is another chance for a false note to outscore the real one. The one quantity
that rose with breadth was the ability to tell that *something* was missing in the request (target-vs-null AUC
0.59 screen only → 0.86 refitting every cell), not which note. Pre-registered H4 is **falsified**. The useful
budget is the one a named-pitch request needs: about 0.1 s.

Code: [`experiments/v2_budget.py`](experiments/v2_budget.py). Results:
[`results/budget/budget_v2_results.json`](results/budget/budget_v2_results.json).

## Setup

Requests from the new pieces 8–15 only, models trained on pieces 0–7: 105 `attack` requests (any pitch, 0.3 s)
and 49 `measure` requests (any pitch, 2 s) around missing notes that V1 never proposed, plus 46 and 13 null
requests. Every configuration ran end to end and was timed on one core (numpy). Global preprocessing per
15 s passage (templates, spectra, posteriors): median 3.5 s, shared by all requests on that recording.

## Results (`attack` requests; `measure` in the second block)

| Configuration | Axis | Top-1 | Top-5 | Target-vs-null AUC | Recovered at 10% null false accepts | Seconds per request |
|---|---|---|---|---|---|---|
| screen only, no refit | – | 0.105 | 0.181 | 0.586 | 0.000 | 0.06 |
| K=5 refits, 1 duration, V1-like features | breadth ↓ | 0.143 | 0.305 | 0.692 | 0.019 | 0.10 |
| K=10, 1 duration, V1-like | | **0.162** | **0.371** | 0.705 | 0.019 | 0.13 |
| K=10, full verifier | | 0.124 | 0.362 | 0.735 | 0.048 | 0.25 |
| **K=30, full (default)** | | 0.095 | 0.343 | 0.755 | 0.048 | 0.57 |
| K=60 | breadth ↑ | 0.095 | 0.343 | 0.754 | 0.048 | 0.99 |
| K=120 | breadth ↑ | 0.095 | 0.343 | 0.754 | 0.048 | 1.86 |
| refit every cell (≈1,390 cells; 14 nulls, 42 targets) | breadth ↑↑ | 0.071 | 0.286 | **0.861** | 0.048 | 5.55 |
| K=30, 30 iterations | depth | 0.095 | 0.333 | 0.757 | 0.048 | 2.23 |
| K=30, onset step 10 ms | onset resolution ↑ | 0.076 | 0.343 | 0.770 | 0.038 | 0.65 |
| K=30, onset step 40 ms | onset resolution ↓ | 0.105 | 0.352 | 0.738 | 0.048 | 0.50 |
| K=30, adaptive 40 → 20 ms | coarse-to-fine | 0.086 | 0.219 | 0.757 | 0.038 | 1.25 |
| K=30, single duration | durations ↓ | 0.133 | 0.324 | 0.749 | 0.048 | 0.23 |
| K=30, no generic templates | alternative templates ↓ | 0.095 | 0.362 | 0.762 | 0.048 | 0.46 |
| K=30, no multi-resolution | time–frequency resolutions ↓ | 0.124 | 0.352 | 0.735 | 0.038 | 0.56 |
| K=30 + Transkun notes as extra candidates | second engine | 0.095 | 0.314 | 0.755 | 0.048 | 0.58 |

`measure` requests (49 targets, 13 nulls): top-1 0.00–0.06 and recovery 0.00 in every configuration;
top-5 0.06 (screen only) to 0.18 (K ≥ 60); target-vs-null AUC 0.74–0.80; 0.37 s (screen only) to 2.9 s
(30 iterations). Refitting all ≈8,800 cells of a `measure` request was not run; extrapolated cost is about
35 s per request in numpy.

Joint evaluation of interacting hypotheses (axis 8 of the brief) is in [09](09-competing-hypotheses.md): it
cost about 70 refits (0.37 s) per bar and did not beat independent decisions. Multiple independent engines
(axis 9) are in [06](06-engine-comparison.md).

## Coverage versus verification

The screening model already forwards the true cell in 98% of `range9` requests and 81% of `attack` requests
(previously uncovered notes; [03](03-targeted-hypothesis-generation.md)); "refit every cell" makes coverage 100%
by construction. Coverage of the targeted note was therefore never the limit inside a request. What V2 changed
about coverage is the *request* itself: a named pitch turns an uncovered note into a 16-cell question that the
verifier can answer 34% of the time. All the axes above only change verification, and none helped.

## What fits in each budget (single core, numpy; Rust would be faster by an unmeasured factor)

| Budget | What it buys | Worth it? |
|---|---|---|
| 100 ms | a named-pitch request (16 cells, ~50 refits), or screening an `attack` request | **yes**: this is the only request kind that recovers uncovered notes |
| 1 s | the default `attack` or `measure` request; a joint check of six hypotheses in a bar (0.37 s) | as a re-ranker of existing evidence only |
| 10 s | refitting every cell of an `attack` request; global preprocessing of 40 s of audio | no: improves "is something missing here" (AUC 0.86), not "which note" |
| 60 s | refitting every cell of a `measure` request (estimated); preprocessing a 4-minute piece | no evidence it helps; not run |
| 5 min | a stronger engine (Transkun ≈ 0.8 s per second of audio on CPU) over a 6-minute piece | **yes, if the instrument is piano**: replacing the first pass beats any local search ([06](06-engine-comparison.md)) |

**The best use of a 10 s or 60 s budget** is not more local search. It is (in order): run the strongest
available engine on the selection, answer the musician's named-pitch questions (0.1 s each), and spend the rest
on presenting evidence for listening.
