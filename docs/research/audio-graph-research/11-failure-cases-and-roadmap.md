# 11. Failure cases, open problems and a staged roadmap

## 11.1 The hardest unresolved problems

| problem | why it is hard | what the prototype does | what would be needed |
|---|---|---|---|
| **Processor failure** (panic, NaN/Inf, crash) | a panic unwinds through the callback; a NaN propagates through feedback forever | nothing: processors are trusted and analytic | per-node fault containment: catch at a process boundary (out-of-process plug-in hosting, which some DAWs offer) or abort-on-panic plus NaN detection and muting of the offending node; define "failed node outputs silence and keeps its latency" |
| **Unbounded third-party plug-ins** | `process()` may allocate, lock, or take arbitrarily long; LV2's `hardRTCapable` is a declaration, not a proof | not modelled | watchdogs, per-plug-in budgets, isolation; graceful degradation (bypass late nodes and report) — no guarantee is possible in-process |
| **Concurrent lifecycle operations** | CLAP/VST3 activation and latency changes are main-thread lifecycle steps that interleave with graph edits | `Replace` with transfer prepares the new instance off-thread | a lifecycle state machine per node in the document, so a transaction can say "swap to the re-activated instance at t" and validation knows which instances are active |
| **Audio-graph feedback** | delay-free loops have no per-sample meaning; tiny feedback delays force tiny chunks | rejected unless an explicit FbDelay ≥ 1 sample; chunking keeps exact semantics | cost model for short loops; optional "one block" feedback semantics as a declared alternative |
| **Plug-in state serialisation** | state transfer between incompatible versions; saving while running | only in-memory transfer between compatible instances | serialise on the control thread from a snapshot requested at a block boundary (a transaction that *reads*) |
| **Device changes** (sample rate, block size, device lost) | plans and buffers are sized for `max_block`; delays in samples change meaning with the rate | not handled | treat as a stop-the-world transaction: drain, re-plan with new sizes, re-prepare plug-ins, define what histories survive (probably none) |
| **Scheduling interference** | VM and OS preemption caused every observed miss | measured only | RT priority, workgroups, isolated cores; the engine can only report, not prevent |
| **Parameter and topology edits together** | ordering at the same sample, ramps across replacements | defined: transactions before events at the same sample; ramps start from the last used value; tests T4, M14 | sample-accurate automation curves owned by the plan rather than events |
| **Latency transition artefacts** | no policy is continuous and exact (chapter 7) | jump, crossfade, dip; same-sample collapse rule | varispeed transitions; per-edge choice by content; user-visible "latency change pending" |
| **Memory reclamation** | destructors must never run in the callback; queues must never be full | two SPSC queues with a proved capacity bound; leak-and-count fallback | the same, plus page-fault avoidance (pre-touch, locked memory) and bounded adoption time (persistent slab) |
| **Adoption cost** | moving every node's state is O(nodes) | 209 µs at 4573 nodes | persistent state slab: O(changes) adoption |
| **Dead-node elimination** | a node's past may be observed later through compensation | disabled; shown unsound (O1) | history-free connection semantics, or keep histories warm cheaply |

## 11.2 Which guarantees hold, and under which assumptions

**Achieved under the prototype's assumptions** (processors are the built-in,
bounded ones; the OS schedules the audio thread in time):

* *Semantic equivalence*: for every tested graph, edit sequence, event
  sequence and block partition, compiled serial and parallel output equals the
  reference interpreter bit for bit.
* *Atomicity*: an invalid transaction leaves the graph and the output exactly
  unchanged.
* *State preservation*: processor state and output history survive every edit
  that keeps the incarnation, and nothing else survives.
* *Exact activation*: edits take effect at the declared sample, independent
  of host block size; late publications are adopted at the next boundary and
  logged.
* *Bounded callback work*: no allocation, deallocation, lock or blocking call
  in the callback (measured), and all loops bounded by plan sizes;
  adoption is O(nodes + edges + patches).
* *Bounded memory for reclamation*: at most Q + 1 plans exist; the return
  queue cannot be full.

**Require stronger operating-system guarantees**: meeting deadlines at all
(scheduling latency, priority, no hypervisor preemption); parallel execution
without priority inversion (worker priority/workgroups); no page faults in the
callback (locked, pre-touched memory).

**Require stronger plug-in guarantees**: bounded `process()` time, no locks or
allocation inside plug-ins, deterministic output (for bit-exact parallel
rendering), latency changes only through the host's lifecycle, and state that
can be serialised and transferred between versions.

## 11.3 Staged roadmap

Each stage lists core problem, semantics, reference, verification, acceptance
criteria, measurements and known limits. Stages 1–4 are implemented here (as
a research prototype); 5–9 are outstanding.

**Stage 1 — Static graph semantics (done).**
Core problem: what a graph means. Semantics: chapter 3, per-sample, bit-exact
f32. Reference: `reference.rs`. Verification: families A, B, F, G. Acceptance:
zero mismatches across block sizes 1, 64, random. Measurements: per-block cost.
Limits: small built-in processor set.

**Stage 2 — Transactions and state preservation (done).**
Core problem: live edits without glitches or lost state. Semantics: §3.7,
sequential commit order, incarnation identity. Reference: diff at the edit
sample. Verification: C, D, E, T, R, X and mutants M01–M04, M09, M14, M15, M20.
Acceptance: zero mismatches; every state mutant caught; zero callback
allocations. Measurements: compile and adoption time. Limits: O(nodes)
adoption; no coalescing.

**Stage 3 — Latency compensation and transitions (done).**
Core problem: alignment through arbitrary routing, sidechains and changes.
Semantics: §3.6. Reference: path enumeration. Verification: A4/A5/A8, F, L,
T1/T6/T7, mutants M02, M07, M08, M13. Acceptance: impulse alignment for
random DAGs; three implementations equal. Measurements: transition artefacts.
Limits: no varispeed; feedback not aligned; capture latency not modelled.

**Stage 4 — Deterministic parallel execution (prototype).**
Core problem: use cores without changing output. Semantics: unchanged.
Reference: serial executor and interpreter. Verification: H, P, numerics
reproducibility, mutants M18, M19. Acceptance: bit-identical across runs and
thread counts. Measurements: speed-up vs. size and block (≤ 2.5x on 4 vCPUs;
slower for small graphs). Limits: spinning workers, priority inversion, no
buffer reuse, no work stealing.

**Stage 5 — O(changes) adoption.**
Core problem: adoption cost grows with session size. Semantics: unchanged.
Reference: unchanged; the old migration path becomes a second oracle.
Verification: all families plus a differential test between the two adoption
schemes. Acceptance: adoption time independent of untouched nodes (< 5 µs for
a one-node edit at 5000 nodes). Measurements: adoption vs. size and vs.
number of changed nodes. Limits: slab fragmentation; compaction must itself
be transactional.

**Stage 6 — Incremental compilation and coalescing.**
Core problem: 17 ms compiles at 4500 nodes limit edit responsiveness.
Semantics: a coalesced batch must equal sequential application; define and
prove a merge of effects. Reference: sequential plans. Verification:
coalesced vs. sequential differential tests on bursts. Acceptance: identical
output; compile time proportional to the edited region. Limits: global
analyses (latency, cycles) still need incremental algorithms (the incremental
latency pass is a start).

**Stage 7 — Real plug-in hosting (CLAP first).**
Core problem: unbounded, stateful, lifecycle-bound processors. Semantics: node
lifecycle states in the document; latency changes only across
deactivate/activate, expressed as transactions. Reference: a mock CLAP plug-in
implementing the built-in processors, so the existing harness still applies.
Verification: lifecycle fuzzing (activate/deactivate/restart requests
interleaved with edits); fault injection (slow, allocating, panicking mock
plug-ins). Acceptance: no engine-side real-time violation regardless of
plug-in behaviour; failures contained to the node. Measurements: per-plug-in
budget overruns. Limits: in-process plug-ins can always break the callback.

**Stage 8 — Device and transport.**
Core problem: sample-rate/block-size/device changes and locate/loop.
Semantics: stop-the-world transactions with defined state loss; transport
resets as lazily-cleared state. Verification: device-change fuzzing with the
reference re-instantiated at the new rate. Acceptance: no callback work above
budget during transport operations (memset moved off the audio thread).
Measurements: worst-case transport latency. Limits: plug-in re-prepare time.

**Stage 9 — Real-time evidence on real hardware.**
Core problem: everything measured so far is in a VM. Method: bare-metal Linux
PREEMPT_RT and macOS with an audio interface; hour-long runs with edit bursts;
xrun logs correlated with callback timings; worker threads in audio
workgroups. Acceptance: defined per buffer size (for example zero xruns in
one hour at 128 samples with 256 tracks and one edit per 10 ms). Limits:
results hold for the measured hardware and OS only.
