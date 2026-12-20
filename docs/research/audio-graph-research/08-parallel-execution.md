# 8. Deterministic parallel execution

## 8.1 What was built

`parallel.rs` adds a persistent worker pool to the same executor. The audio
thread prepares each chunk, wakes the workers through an epoch counter, works
on the chunk itself, and waits until every task is done and every worker is
idle. Two schedules are implemented:

* **Dependency counting** ("deps"): each task has a pending counter reset to
  its in-degree; finishing a task decrements its successors' counters with
  `AcqRel`, and a task that reaches zero is appended to a shared ready array.
  This is the activation-counter model of PipeWire and Ardour (chapter 2),
  inside one process.
* **Levels**: tasks grouped by longest distance from a root; one
  barrier-separated batch per level. Simpler, more synchronisation.

Not implemented, discussed below: work stealing, static partitioning by
track, deadline-aware priorities.

Parallel plans give every node its own output buffer: liveness-based reuse
depends on a fixed execution order and would race under dynamic scheduling.
Reuse restricted to pairs ordered by dependencies is possible but was not
built; the cost is memory (1149 instead of 290 buffers at 256 tracks).

## 8.2 Determinism

Floating-point addition is not associative, so parallel output is
reproducible only if every reduction has a fixed order. Here each node sums
its own inputs in edge-id order on whichever thread runs it, and no reduction
is split across threads. Consequently:

* parallel output was **bit-identical** to serial output and to the reference
  in every run (families H and P: 126 cases; `results/numerics.md`: 0 of
  720,000 samples differ; 10 repeated runs of 10 scenarios gave one distinct
  output each);
* the deliberately defective M18 sums inputs in the order predecessors
  *finished*: every one of 10 scenarios produced several distinct outputs
  over 10 runs, with differences up to 2.7e-7 of the column peak.

**When to require bit-identity.** It is reasonable, and cheap, when
reductions are per node and the arithmetic is the same on every thread: it
makes rendering reproducible, lets tests be exact, and lets an offline bounce
equal the real-time output. It stops being reasonable when a single large
reduction (a 200-input bus) is split across threads for speed, when different
threads may use different SIMD widths or FMA contraction, or when plug-ins are
themselves nondeterministic. Then a *bounded tolerance* is appropriate — but a
tolerance check is much weaker: all three summation-order mutants (M05, M17,
M18) stay below 5e-7 relative and would pass any 1e-5 check, while incremental
ramps (M06, 5e-5) would not.

## 8.3 Performance (results/bench.md §3; 4-vCPU VM, offline)

Mean block time, serial vs. best of 2–4 threads:

| tracks (nodes) | block 64 | block 256 |
|---|---|---|
| 4 (26) | 9.0 µs serial; every parallel setting slower (12.6–16.9) | 33.8 → 28.5 µs (1.18x) |
| 16 (79) | 37.1 → 31.7 µs (1.17x, 4 threads) | 133.5 → 65.0 µs (2.05x) |
| 64 (293) | 168.5 → 145.6 µs (1.14x) | 596.6 → 302.4 µs (1.99x) |
| 256 (1149) | 792.2 → 478.0 µs (1.75x, levels) | 2524.8 → 996.6 µs (2.54x, levels) |

* For small graphs and short blocks, extra threads make things **slower**:
  per-chunk wake-up and the end-of-chunk wait cost more than the work. With 2
  threads, the small cases are consistently worse than 1.
* Speed-up grows with work per chunk (larger blocks, more tracks) and reaches
  2.5x on 4 virtual CPUs; the critical path is only 8 levels, so the limit is
  synchronisation and memory bandwidth, not dependency depth.
* Level and dependency scheduling are within noise of each other on this
  workload, which is wide and shallow.

## 8.4 Real-time considerations not solved by the prototype

* **On the critical path.** The audio thread waits for workers at the end of
  every chunk. If a worker is preempted, the callback waits for it: priority
  inversion. Workers must run at real-time priority (on macOS, joined to the
  device's audio workgroup — Tracktion's player accepts a
  `juce::AudioWorkgroup` for this reason). The audio thread taking tasks
  itself mitigates but does not remove the problem: it cannot steal a task a
  descheduled worker has already claimed.
* **Spinning.** Workers spin between chunks (and yield after a long spin);
  sleeping would need a futex wake from the audio thread, which is a system
  call on the critical path. Spinning wastes CPU and, on laptops, power.
* **Work stealing** (Blumofe–Leiserson, Chase–Lev deques) reduces contention
  on one shared counter; with ~1000 tasks per chunk the shared ready array was
  not the bottleneck here, so it was not built.
* **Partitioning by track** (one thread per independent subgraph) avoids
  per-node synchronisation but balances poorly when tracks differ in cost.
* **Deadline-aware ordering** (start the longest remaining path first) matters
  when the critical path is long; this workload's is 8 tasks.
* **Outside the callback.** Parallelism that is *not* on the critical path —
  compiling plans, rendering frozen tracks ahead, look-ahead disk streaming —
  needs none of the above and is where extra cores help most safely.
