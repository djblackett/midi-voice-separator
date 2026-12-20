# 1. Executive summary

**Question.** How can a real-time audio engine compile and update arbitrary
process graphs while preserving unaffected DSP state, keeping latency
compensation right and meeting audio deadlines — and how can that be
verified independently?

**Answer in one paragraph.** Treat the graph as a *document* edited by
all-or-nothing transactions with declared activation samples; compile each
committed version off the audio thread into an immutable plan; let the audio
thread adopt the plan at the exact sample by *moving* live state into it by
processor identity (incarnation), and send the old plan back to be destroyed
elsewhere. Make latency compensation part of the semantics (taps on each
node's output history, with an explicit, declared transition policy when
compensation changes), forbid delay-free feedback, and define everything per
sample so block size cannot change meaning. Then verify the optimised engine
against a deliberately naive per-sample reference interpreter *and* against
analytic and metamorphic oracles, and prove the harness has teeth with
deliberately broken variants. A standalone Rust prototype (standard library
only, about 6,000 lines) does all of this.

## What was built (all executed)

* Formal semantics (chapter 3): graph, channel rules, feedback rule,
  parameter ramps, per-processor formulas, compensation and transitions, edit
  semantics and an explicit table of which state survives which edit.
* A reference interpreter (per sample, demand-driven, path-enumerated
  compensation) and a compiled executor (topological plan, liveness buffer
  reuse, sample-accurate block splitting, feedback chunking), plus an
  experimental parallel executor (dependency counting and level barriers).
* A transactional control plane: validation on a copy, optimistic conflict
  detection with re-validation on rebase, bounded publish and return queues
  with a proof that the return queue cannot overflow, back-pressure on the
  non-real-time side only.
* Generated verification (15 families, 2,123 checks), a 21-variant mutation
  matrix, benchmarks, a latency-transition experiment and a numerical-
  equivalence experiment.

## Main findings

1. **Equivalence holds.** Across 2,123 checks — random graphs, edit bursts of
   120 edits in 2,500 samples, block sizes 1/64/random, 1–4 threads, and real
   threads editing "as soon as possible" — the compiled serial and parallel
   executors matched the reference interpreter **bit for bit**, and the
   callback performed **zero allocations, zero deallocations and zero blocking
   context switches**.
2. **The harness detects meaningful failures.** All 21 defective variants
   were caught (state reset on swap, history reset, off-by-one activation,
   wrong summation order, incremental ramps, missing sidechain or nested
   compensation, migration by position, buffer freed early, no feedback
   chunking, crossfade-as-jump, event ordering, bypass not freezing, no cycle
   check, parallel ordering and dependency bugs, freeing in the callback,
   dead-node elimination).
3. **Same-algorithm comparisons are weak.** The executor compared with itself
   at other block sizes caught 3 of 21 variants; parallel compared with serial
   caught 4. Random differential testing against the reference caught 14, but
   4 variants were caught only (or almost only) by directed and analytic
   cases. Exact (bit-level) comparison mattered: summation-order bugs stay
   below 5e-7 of the signal peak and pass any ordinary tolerance.
4. **Compensation is hidden state.** Preserving processors is not enough: the
   delay lines that implement compensation also hold audio, and resetting them
   on rebuild (JUCE's graph creates them fresh on every rebuild at the inspected
   commit, according to its source)
   is audible. Here they are the nodes' output histories, preserved with node
   identity and tested by mutant M02.
5. **Dead-node elimination is unsound under live editing**, even for stateless
   nodes: a later connection through a compensated edge reads the node's past
   output. This was found by the harness (variant O1), not anticipated.
6. **No compensation transition is both continuous and exact.** A jump is
   exact but produces a step 13–15x larger than the signal's own on a 440 Hz
   tone; crossfades remove the step but comb-filter for N samples (level
   dips up to ~8 dB); dips pass through silence. Exactness after a latency
   change can only mean equality with a *declared* policy.
7. **Coalescing same-time edits is a semantic hazard,** not a free
   optimisation; the prototype publishes one plan per commit and defines
   same-sample compensation changes so that sequential adoption equals one
   combined change.
8. **Performance (offline, 4-vCPU VM; not real-time guarantees).** Roughly
   0.3–0.7 µs per node per 64-sample block; 256 tracks (1149 nodes) use 77 %
   of a 64-sample period at p99. Parallel execution reaches 2.5x on 4 vCPUs
   for large graphs and long blocks but is *slower* than serial for small
   graphs or short blocks. Adopting a new plan costs O(nodes) on the audio
   thread (209 µs at 4,573 nodes) — the main scalability weakness. In paced
   runs on the VM, deadline misses came from wake-up latency, not computation;
   SCHED_FIFO cut misses under load from 74 to 6 in 6,000 blocks.

## What it does not show

No audio device was used; all timings are offline or simulated on a VM, and
nothing here is a hard real-time guarantee. Processors are simple built-ins,
not third-party plug-ins. Validation code is shared by both implementations.
The parallel executor's unsafe code is argued, not proven.

## Outstanding stages

O(changes) adoption via a persistent state slab; incremental compilation and
provably equivalent coalescing; real plug-in hosting (CLAP first) with
lifecycle states and fault containment; device and transport changes;
varispeed transitions; measurements on bare-metal real-time systems with
audio hardware (chapter 11).
