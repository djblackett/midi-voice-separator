# 5. Graph compilation

`plan::compile` turns a validated graph document into an immutable `Plan`.
It runs on the control thread and may allocate freely.

## 5.1 Passes

1. **Cycle detection and ordering.** Kahn's algorithm on the dependency graph
   (FbDelay out-edges cut), ties broken by node id. Failure means a delay-free
   cycle and the transaction is rejected before compilation.
2. **Slots.** Node slot = position in the topological order. Every node has
   one `NodeRt` slot; nodes already running get a *placeholder* plus an entry
   in the migration table `(old slot, new slot)` (chapter 6).
3. **Latency analysis.** One DP pass in topological order (`pdc_dp`). An
   incremental version (`pdc_incremental`, re-deriving only nodes an edit can
   reach) and the path-enumeration reference were compared on 30-step edit
   sequences (family L): identical on every step.
4. **Routing tables.** For each node, the list of incoming edge slots in
   ascending edge id (CSR layout `in_off`/`in_list`), each edge with its
   source slot, port, source channel count, gain state and tap.
5. **Steps.** All `FbRead` steps first, then the topological order with each
   FbDelay appearing as an `FbWrite`. Feedback correctness also requires
   splitting blocks into chunks of at most the smallest FbDelay delay
   (`max_chunk`).
6. **Buffer allocation.** Greedy interval allocation over the step sequence:
   a node's output buffer is live from its step until its last consumer's
   step, then returned to a free list. On the benchmark sessions this needs
   roughly a quarter of the buffers (290 instead of 1149 at 256 tracks).
7. **Patches.** Differences from the previously published plan that must be
   applied to *live* state at adoption: delay/latency/flag changes, tap
   retargets when compensation changes, parameter ramps, resets, transfers.
8. **Task graph** for the parallel executor: predecessors are the producer
   steps of a node's inputs; levels are longest distance from a root.
9. **Lookup tables** id → slot for parameter events.

Dispatch is static: one `match` on the node kind per step and chunk. A
micro-benchmark (`results/dispatch.md`) found no difference between enum
matching and trait objects at this granularity (40.8 ns per processor per
64-sample block for both); dispatch cost only matters if made per sample.

## 5.2 Which transformations preserve semantics

| transformation | exact? | why |
|---|---|---|
| any topological order (tie-break) | yes | nodes only interact through inputs; per-node arithmetic unchanged |
| block / chunk size | yes | per-sample semantics; verified for block sizes 1, 64, random 1–512 |
| chunking to the minimum feedback delay | yes (required) | an FbDelay output in a chunk of length ≤ d depends only on earlier chunks |
| buffer reuse by liveness | yes if liveness is correct | mutant M10 (one consumer early) is caught by 6 of 12 families |
| fast path for steady gains and zero taps | yes | same products and sums in the same order |
| summation in edge-id order | yes (this *is* the semantics) | |
| reversed or pairwise (tree) summation | **no** | f32 addition is not associative; mutants M05/M17 differ in low bits, at most 4.6e-7 of the column peak in `results/numerics.md` |
| incremental parameter ramps (`v += step`) | **no** | rounding drift (M06) |
| dead-node elimination of stateful nodes | **no** | their state must advance while unheard (M12) |
| dead-node elimination of *stateless* nodes | **no under this semantics** | a later edge with nonzero compensation reads the node's past output history, which was never computed (variant O1, caught only by directed case T3b and the edit-burst family) |
| level-based or dependency-counting parallel execution | yes | each node computed by one thread in the same order (chapter 8) |
| crossfaded compensation changes | defined, but not equal to an instant switch | chapter 7 |

The dead-node result is worth stating generally: **any optimisation that skips
computing an unobserved node is unsound if a later edit can observe that
node's past**, here through compensation taps or crossfades. A sound version
needs either a semantics in which an edge carries signal only from the moment
it is created (history-free connections), or keeping histories of skipped
nodes warm, or proving no compensated edge can ever be added from them.

## 5.3 Compile cost

Validation (which clones the document) plus compilation grows roughly
linearly: 34 µs for 26 nodes, 0.94 ms for 293, 3.9 ms for 1149, 17 ms for
4573 nodes (`results/bench.md` §4). That is control-thread time, but it bounds
how quickly bursts of edits can become audible: at 4573 nodes a single edit
cannot be heard sooner than about one 1024-sample block at 48 kHz.
Incremental compilation (reusing unchanged routing tables and buffer
assignments) is outstanding work.

## 5.4 Feedback chunking cost

With an FbDelay of `d` samples and a host block of `B > d`, each block is
processed as `⌈B/d⌉` chunks, multiplying per-chunk overhead. The benchmark
sessions use `d = 2000` (no splitting). A graph with a 2-sample feedback delay
is processed two samples at a time — correct, but expensive; DAWs usually
avoid this by giving feedback paths at least one block of delay.
