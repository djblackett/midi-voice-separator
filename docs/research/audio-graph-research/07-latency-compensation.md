# 7. Dynamic latency compensation

## 7.1 Objective and limits

Compensation aligns every summing point: all aligned inputs of a node arrive
with the same accumulated latency `A(node)` relative to the sources (§3.6).
With sink alignment all outputs also share one total latency. Compensation is
implemented as a *tap* on the source node's output history, so it costs one
ring write per node per sample plus reads, and the same history serves every
consumer of a node and every transition.

What compensation cannot do:

* **Remove latency.** It only adds delay to the faster paths. A send to a bus
  that comes back to the same track is a feedback path; feedback is not
  aligned (aligning it would lengthen the loop, and its "correct" alignment is
  a negative delay).
* **Align live input with playback.** Sources are assumed to be time-aligned
  at the origin; a real engine also needs capture latency and record offsets.
* **Hide lifecycle gaps.** In CLAP and VST3 a plug-in's latency changes only
  across deactivate/activate (chapter 2), so the plug-in's own output is
  discontinuous regardless of what the host does with the other paths.
* **Exceed its capacity.** Taps are bounded by `max_latency`; validation
  rejects graphs that would need more.

## 7.2 Reference and optimised calculations

| implementation | method | used by |
|---|---|---|
| `pdc_paths` | enumerate every path from every node with DFS (exponential) | reference interpreter |
| `pdc_dp` | one pass in topological order | compiler |
| `pdc_incremental` | re-derive only nodes reachable from edited nodes, stop where arrivals do not change | compared in family L |

Family L applied 30 random edits to each of 40 graphs (1118 comparisons at
scale 40) and found all three identical after every edit. Ardour's approach
(iterate route latency updates until sends stop changing, at most 5 times) is
a fixed point over a coarser model in which sends' own compensation feeds back
into their targets; in a DAG with per-edge taps a single topological pass
suffices.

## 7.3 Impulse-response verification

Family F builds random DAGs (up to 14 nodes) of `Latent`, `Gain`, `Bus` and
`Mul` nodes fed by one impulse, including fan-out, re-convergence, nested
buses and sidechain products. If compensation is correct, the sink holds
exactly one nonzero sample at `impulse time + max path latency`, whose value
is the time-free evaluation of the graph (sums of gains; products at `Mul`).
Any misalignment splits the impulse (sums) or makes a product vanish (`Mul`).
The expected time is computed by an independent longest-path loop and the
value by a time-free evaluator, so this family does not use the reference
interpreter. 120 cases passed; it caught mutants M08 (nested latency ignored,
48 of 60 cases) and M10 (buffer freed early, 36 of 60), but M07 (sidechain
excluded) in only 3 of 60, because a random sidechain rarely has a latency
mismatch with its main path; the analytic case A5 and the directed case T1
target it.

## 7.4 Changing compensation during playback

When a latency changes, every compensation tap downstream may change.
`results/transitions.md` measures the direct path of a two-path graph when the
other path's latency changes (0→256, 256→0, 100→117 samples) for three
signals and six policies. Summary:

| policy | exact after change? | continuity | cost |
|---|---|---|---|
| Jump | yes, immediately | step: largest sample step 13–15x the signal's own for a 440 Hz sine (+23 to +25 dB high-frequency energy); repeats or skips \|ΔL\| input samples | none |
| Crossfade N | inexact for N samples, then exact | no step for N ≥ 128; a comb-filter blend of two time-shifted copies: level dips of 1–8 dB on tones, about 3–4 dB on noise | 2 taps for N samples |
| Dip N (Ardour-like fade out/in) | inexact for N samples | no step, but passes through silence (−9 to −24 dB in the lowest 64-sample window) | 1 tap |

All 54 rows matched the reference interpreter bit for bit, i.e. each policy's
*defined* output is produced exactly; what differs is how far that definition
is from the instant switch. No policy is both continuous and equal to an
instant switch, so "exact output equivalence" after a latency change can only
mean equivalence to a *declared* transition, which is what the semantics in
§3.6.1 provides.

Two subtleties that the semantics had to settle:

1. **Several changes in the same sample** (e.g. two transactions both changing
   a latency) must not start two transitions. The rule "same-sample changes
   collapse into one transition from the value before that sample, and none if
   the value returns" makes sequential adoption of several plans equal to one
   combined change (directed case T6).
2. **A change during a transition** restarts from the current target (`old :=
   cur`). This can itself click; smoothing it properly needs a transition
   state with more than two taps or a varispeed delay. Varispeed (resampling
   the delay change over time, as tape-style delays do) avoids both steps and
   comb filtering but changes pitch briefly; it was not implemented.

## 7.5 Mutants specific to compensation

| mutant | what it breaks | caught by |
|---|---|---|
| M02 history reset on swap | compensated paths read zeros after any edit | C, Cburst, D, T, P, A |
| M07 sidechain excluded | key misaligned with main | A5, T1, and F in 3 of 60 cases |
| M08 nested latency ignored | buses after latent buses misaligned | A, B, C, F, P |
| M13 crossfade treated as jump | transitions differ from the declared policy | A8, C, T, P |
