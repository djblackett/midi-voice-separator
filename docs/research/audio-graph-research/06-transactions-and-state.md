# 6. Transactional live edits and state preservation

## 6.1 Control plane and data plane

```
 edits ──► Controller (non-real-time)                         Executor (audio callback)
           1. footprint / conflict check                       at each sample boundary t:
           2. apply to a copy of the document, validate          adopt every plan with act_time ≤ t
           3. compile Plan (allocates)                           apply parameter events ≤ t
           4. push Box<Plan> ──── publish SPSC (cap Q) ───►      process chunk up to next boundary
           6. drop retired plans ◄── return SPSC (cap Q+1) ──  5. push the old plan back
```

* **Immutable plans.** A plan's schedule, routing and buffer layout never
  change after publication. Mutable state (processor state, output histories,
  parameter ramps, compensation taps) lives in the plan's slots but is moved
  in from the previous plan by the audio thread, never copied across threads
  while in use.
* **Ownership transfer instead of sharing.** The audio thread owns the current
  plan exclusively (`Option<Box<Plan>>`). Adoption moves live `NodeRt` values
  with `mem::swap` into the new plan's placeholders (`mig_nodes`), copies the
  small edge state (`mig_edges`), swaps state and history for compatible
  replacements (`transfers`), applies patches, and pushes the old box — now
  holding placeholders and removed processors — onto the return queue. No
  reference counting, no shared mutable state, no locks.
* **Deferred reclamation.** All `Drop` of plans and processors happens on the
  control thread in `Controller::reclaim`. The counting allocator confirms no
  allocation or deallocation in the callback (family R, the concurrency
  family X, and every benchmark run: 0 events). Mutant M20, which drops the
  retired plan in the callback, is caught only by family R.
* **Exact activation.** A plan carries `act_time`. The executor splits the host
  block at that sample, so edits take effect at declared sample boundaries
  independent of the host block size. Mutants M03 (adopt at block start) and
  M04 (one sample late) are caught by the differential families.
* **Late plans.** If the control thread publishes a plan after its activation
  time has passed, the executor adopts it at the next chunk boundary and logs
  the realised time. The real-thread test (family X) submits edits "as soon as
  possible" and replays the reference with the realised times; output matched
  bit for bit while roughly 7–10 % of adoptions were late.

### Why the return queue can never be full

A plan is *outstanding* from publication until it comes back. The controller
refuses new work (`Busy`) when `max_outstanding = Q` plans are outstanding.
The publish queue holds at most Q; the return queue holds at most the number
of retired-but-not-reclaimed plans, which is ≤ Q (the current plan is
outstanding but not in either queue). With capacity Q + 1 the audio thread's
push cannot fail. If it ever did, the executor leaks the plan and counts it
(`retire_push_failures`) rather than freeing in the callback; this counter was
0 in every run. FunDSP and Firewheel, by contrast, ignore a failed return push
(the value is then dropped in the callback) and Ardour's deleter falls back to
deleting in place if delegation fails (chapter 2).

Back-pressure is on the non-real-time side only: under bursts (family X with
Q = 8) the controller returned `Busy` thousands of times and retried; the
audio thread never waited.

## 6.2 Alternatives compared

| approach | publication | reclamation | callback cost | notes |
|---|---|---|---|---|
| **this prototype**: immutable plan + state migration + two SPSC queues | wait-free push/pop | control thread drains return queue | O(nodes) moves at adoption (0.5 µs at 26 nodes, 35 µs at 1149, 209 µs at 4573) | no shared ownership; bounded by construction |
| try-lock + pointer swap (JUCE) | spin lock, audio thread try-locks | timer on message thread | O(1) | if the try-lock fails the swap is postponed; compensation buffers not preserved |
| versioned double state with CAS (JACK2) | CAS on packed counter | in place (two slots) | O(1) | writer may need to copy the whole state; readers never block |
| RCU-style shared pointers (Ardour) | atomic pointer + refcounts | last reference may drop in the callback, so deletion is delegated | O(1) | needs a deleter that never runs in the callback |
| lock-free object + quiesce (Tracktion) | lock-free push/retain | caller destroys after worker threads quiesce | O(1) | the non-real-time side waits for workers |
| deferred-drop smart pointers (basedrop) | any | collector thread | O(1) | general tool; does not decide *when* state moves |
| double buffering of one mutable graph | swap at boundary | none | O(1) | the inactive copy must be brought up to date, i.e. state copied, which is unsafe while the other is live |

The O(nodes) adoption cost is this design's main weakness at scale: at 4573
nodes it is about 16 % of a 1.33 ms (64-sample) period. A *persistent slab*
design — processor state lives in a slab of stable slots owned by the audio
thread, plans refer to slots by index, and only new or removed slots are
touched at adoption — would make adoption O(changes). That is the first item
on the roadmap.

## 6.3 Rust specifics

* `Box<Plan>` moving through SPSC queues gives the audio thread unique
  ownership; the borrow checker then guarantees no other thread holds a
  reference to the running plan.
* Rust does not make this real-time safe by itself. Hazards that type
  checking does not catch, and how the prototype handles them:
  * **Drop in the callback** — any `Box`, `Vec` or `Arc` going out of scope
    frees memory. Retired plans are pushed back, never dropped; `mem::swap`
    replaces assignment wherever the old value could own memory. Verified by
    the deallocation counter.
  * **Hidden allocation** — `Vec::push` beyond capacity, `format!`, `clone`,
    collecting iterators. The callback path uses only preallocated vectors;
    verified by the allocation counter (also counts `realloc`).
  * **Arc drops** — the SPSC rings use `Arc`, but only at creation/shutdown.
  * **Panics** — a panic in the callback unwinds and may allocate. The
    prototype keeps kernels branch-based (state mismatches output silence
    instead of panicking) but bounds checks on slices remain; a production
    engine would also abort on panic and audit every indexing site.
  * **Locks and system calls** — not detectable by the allocator. The
    benchmarks count the processing thread's voluntary context switches while
    processing back to back: 0 in all runs, i.e. no blocking call happened
    (preemption shows up as involuntary switches).
  * **Unsafe code** — kernels use raw pointers so serial and parallel
    executors share them. The invariants are documented in `parallel.rs`; the
    serial executor holds exclusive access, so its use is sound trivially.
* Not addressed: priority inversion between the audio thread and worker
  threads, page faults on first touch of newly published plans (plans are
  zero-filled by the control thread, which touches the pages, but the OS may
  still reclaim them), and denormal numbers (a micro-benchmark first
  showed a 4.5x slowdown caused only by subnormals).

## 6.4 Concurrent edits and conflicts

`Controller::submit(txn, base)` implements optimistic concurrency control:

* `base = None`: apply to the head graph (single-writer use).
* `base = Some(v)`: if any commit after `v` has a footprint (node and edge ids
  read or written) intersecting this transaction's footprint, reject with
  `Conflict`; otherwise *rebase*: apply to the head and fully re-validate.

Full re-validation matters: two edits with disjoint footprints can each be
valid and still form a delay-free cycle together ("write skew": `A→X` added by
one client, `Y→B` by another, with `X→Y` and `B→A` already present). Family E
checks that the second is rejected as `DelayFreeCycle`, and that two edits of
the same edge conflict. The commit order is the serialisation order; activation
times must be non-decreasing in commit order (`TimeOrder` otherwise), so the
audio thread's FIFO adoption is consistent with it.

**Coalescing is not free.** Merging several pending commits with the same
activation time into one plan looks like a harmless optimisation, but it
changes meaning unless every rule is defined on "the state before this
sample": a node created and then given a parameter ramp in two commits
behaves differently if merged naively. The prototype therefore publishes one
plan per commit, and defines same-sample compensation changes (§3.6.1) so that
sequential adoption equals a single combined change. A burst of K commits for
the same sample costs K adoptions.

## 6.5 State-preservation policy

The policy is the table in §3.7. In implementation terms:

| case | detected by | what moves |
|---|---|---|
| unchanged / moved / reconnected node | same incarnation in previous layout | whole `NodeRt` (processor state, history ring, parameter ramps) |
| modified (delay, latency, bypass, mute, parameter) | same incarnation + diff patch or effect patch | whole `NodeRt`, then patched in place (O(1)) |
| replaced, compatible, transfer requested | transfer chain to an incarnation in the previous layout | processor state and history swapped into the new node; new parameters |
| replaced otherwise / added | not in previous layout | nothing; fresh state built on the control thread |
| removed | absent from new graph | stays in the old plan; freed on the control thread |
| compensation delay | edge incarnation | tap state (offset, transition progress); history is the source node's ring |

Interactions:

* **Bypass** freezes processor state; parameters keep advancing; history keeps
  recording the bypassed output. `Latent` bypass is latency-preserving so the
  rest of the graph stays aligned.
* **Transport changes** (locate, loop) are modelled by `ResetState(None)`,
  which clears processor state, histories and running transitions in bounded
  time (memset of preallocated storage) on the audio thread. With large delay
  buffers this memset is the largest single callback cost; a production
  engine would clear lazily or on the control thread before publishing.
* **Plug-in lifecycle.** CLAP and VST3 require deactivate/activate for latency
  changes, and activation may allocate. In this model a real plug-in latency
  change is a `Replace` with transfer (new instance prepared off-thread) or a
  `SetLatency` issued after the host has restarted the plug-in; either way the
  host must hide a lifecycle gap that the graph model cannot.
* **Accidental resets** are what mutants M01 (all state reset on every swap)
  and M02 (histories reset) simulate; metamorphic family D (unrelated edits,
  no-op transactions, an isolated stateful subgraph on its own sink) and the
  differential families detect both.
