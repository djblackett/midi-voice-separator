# 2. Annotated literature and implementation review

**How claims were checked.** Each entry is marked:

* **[S]** source inspected in a public repository at the commit listed in
  `SOURCES.md` (shallow clones made on 2026-12-20, read only, nothing copied
  into the prototype);
* **[D]** specification or documentation text inspected in the same way
  (header comments, Turtle vocabularies, design documents in the repository);
* **[L]** literature cited from the author's knowledge of the publication; not
  re-fetched during this study, so details should be checked before quoting.

A *specification* says what a plug-in or host must do; an *implementation*
note says what one particular codebase does at one commit and may change.

## 2.1 Plug-in and host specifications (what is required)

**CLAP, `ext/latency.h` [D, MIT].** "The latency is only allowed to change
during plugin->activate. If the plugin is activated, call
host->request_restart()". `get` is main-thread only. *Consequence:* a CLAP
host never sees a latency change while the plug-in is processing; every
change goes through deactivate/activate, i.e. a lifecycle transition the
host must schedule off the audio thread. Dynamic latency in our model
(`SetLatency`) corresponds to the host's *reaction* after the restart.

**VST3, `IComponentHandler::restartComponent(kLatencyChanged)` [D; `LICENSE.txt` in
`vst3_pluginterfaces` at this commit is MIT].** "The host has to deactivate and
reactivate the plug-in, then afterwards the host could ask for the current
latency (getLatencySamples)". Same shape as CLAP: latency changes are
lifecycle events, not sample-accurate audio-thread events.

**LV2 core vocabulary [D, ISC].** Latency is reported through an output
control port designated `lv2:latency` ("The latency introduced, in frames");
`lv2:reportsLatency` is deprecated. `lv2:hardRTCapable` is a feature a plug-in
declares to say its `run()` is real-time safe. Unlike CLAP/VST3 the value is
a port, so a plug-in *can* change it while running; the host decides when to
react. The worker extension (not re-inspected here) moves non-real-time work
off the audio thread.

## 2.2 Host and server implementations (what one codebase does)

**JUCE `AudioProcessorGraph` (juce_audio_processors_headless, commit
2c30378, AGPLv3/commercial) [S].**
* A topology change marks the graph dirty; `handleAsyncUpdate` builds a new
  `RenderSequence` on the message thread (synchronously if requested on the
  message thread, otherwise asynchronously), but only when a *signature*
  (settings, nodes, connections, each processor's layout and latency) changed.
* `RenderSequenceExchange`: the message thread stores the new sequence under a
  `SpinLock`; the audio thread, at the top of the callback, takes a
  `ScopedTryLock` and *swaps* pointers ("swap pointers rather than assigning
  to avoid calling delete here"); a 500 ms timer on the message thread
  deletes the retired sequence. If the try-lock fails the old sequence simply
  keeps playing. This is publication by try-lock + swap + deferred
  reclamation.
* Processors are long-lived `Node` objects, so their DSP state survives
  rebuilds. Latency compensation is implemented by `DelayChannelOp` render
  ops whose delay buffers are members of the `RenderSequence`; a rebuild
  constructs new ops with zeroed buffers. **Compensation delay contents are
  therefore not preserved across a rebuild** (inferred from the code: the
  ops are created fresh in `RenderSequenceBuilder`; not observed at runtime).
* Node latency = max input latency + own `getLatencySamples()`; graph latency
  = maximum over output nodes.

**Tracktion Engine `tracktion_graph` (commit f222a3b, GPLv3/commercial) [S].**
* Nodes form a graph built from `getDirectInputNodes()`; `NodeProperties`
  carries `latencyNumSamples` and a `nodeID`.
* Re-initialising a new graph receives `nodeGraphToReplace`; `LatencyNode`
  looks up the node with the same `nodeID` in the old graph and, if its
  `LatencyProcessor` has the same configuration, **reuses that processor**
  (shared pointer), preserving the delay line. This is identity-based state
  transfer, the same idea as this study's incarnation/transfer rule.
* `LockFreeMultiThreadedNodePlayer`: "The setting of Nodes and processing are
  all lock-free" (docs); real-time safe "as long as your provided ThreadPool
  doesn't do any non-real-time operations in the wait/signal methods". New
  graphs are published through `LockFreeObject::pushNonRealTime`; the retired
  object is handed back to the non-real-time caller, which calls
  `threadPool->waitForThreadsToQuiesce()` before destroying it because a pool
  thread may still be reading it. `process()` uses `try_to_lock` on a
  real-time spin lock and returns -1 if `clearNode` holds it.
  `setNumThreads` "will pause processing whilst updating the threads".
  The player accepts a `juce::AudioWorkgroup` (macOS audio workgroups).

**Ardour (libs/ardour, commit 36cb46e, GPLv2+) [S].**
* `GraphChain` holds a node list with per-chain *activation sets* and initial
  reference counts (dependency counters) stored in RCU-managed maps
  (`RCUWriter`). Worker threads take nodes from a trigger queue when their
  count reaches zero.
* `Session` replaces `_graph_chain` with a new `shared_ptr<GraphChain>` whose
  deleter is `rt_safe_delete`: when the last reference is dropped in the
  process thread, deletion is delegated to the butler thread — but if
  delegation fails it falls back to `delete` in place. A comment states "It
  was never rt-safe to re-chain the graph."
* Latency: `update_route_latency` walks routes in process order and restarts
  up to 5 times when sends change latency (an iterative fixed point, because
  a send's own compensation depends on its target). Applying new delays to
  delay lines requires the process lock.
* `DelayLine` changes its delay with fades: when the delay **increases** it
  fades out, inserts silence and fades in (`FADE_LEN` 128); when it
  **decreases** it crossfades. This is the "dip" and "crossfade" policies of
  chapter 7.

**PipeWire (commit 6c5a49d, MIT) [S][D].**
* Scheduling (`doc/dox/internals/scheduling.dox`): each node has an
  *activation record* in shared memory with `required` and `pending`
  counters; a link increments the target's `required`; a cycle starts by
  setting `pending := required`; finishing a node decrements its targets'
  `pending` and wakes those that reach zero (eventfd). A *driver* node (timer
  or hardware interrupt) starts each cycle; multiple links between two nodes
  count once. Loopback links are treated specially "so that the graph remains
  a directed graph"; *async* nodes read the previous cycle's buffers and "will
  therefore always add 1 cycle of latency".
* The activation record keeps two states (`state[2]`: current and next).
* Latency (`latency.dox`): ports carry min/max latency ranges propagated up-
  and downstream, merged by min-of-min / max-of-max; a node adds its
  `ProcessLatency`. The stated goal is to *report* and *detect mismatch*;
  compensation is left to clients.

**JACK2 (commit 1795946, GPL/LGPL) [S].**
* `JackAtomicState` keeps two copies of the state and a packed CAS counter
  (current/next index): writers build the next state (copying if needed) and
  publish by CAS; readers read the current one without locks.
* `JackGraphManager::Connect`: if the new connection would close a loop
  (`IsLoopPath`), it is recorded as a *feedback connection* rather than a
  direct dependency, so a loop becomes an implicit one-period delay instead of
  a scheduling deadlock.
* Latency is exposed per port as capture/playback ranges with a latency
  callback (JACK API; not re-inspected here).

**FunDSP (commit 5595840, MIT/Apache-2.0) [S].** `Net` has a frontend and a
`NetBackend`. `commit()` clones the edited network and sends it through a
bounded lock-free queue (`lfqueue`, capacity 256). On the audio side,
`handle_messages` keeps only the latest network (older ones are sent back
immediately) and `migrate` swaps each unit whose `NodeId` exists in both
networks and is unchanged since the last revision — identity-based state
preservation by `mem::swap`. Replacing a unit can crossfade (`Net::crossfade`,
`fade_in`). Observation: the result of returning a superseded net is ignored
(`if ... .enqueue(...).is_ok() {}`), so if the return queue were full the
value would be dropped, and deallocated, in the callback. Whether that can
happen depends on queue sizing; it was not tested.

**Firewheel (commit 964455d, MIT/Apache-2.0) [S].** A Rust audio graph engine
whose compiler rejects cycles (`CompileGraphError::CycleDetected`) and
assigns buffers with a free-list allocator whose references carry a
*generation*. A compiled schedule is sent to the processor as `NewSchedule`;
the old one is pushed back with `try_push(DropSchedule(...))` and the result
is discarded (`let _ =`), the same rare-path caveat as FunDSP. No latency
compensation was found in the graph compiler at this commit.

**basedrop (commit af93bdc, MIT/Apache-2.0) [S].** `Owned`/`Shared` smart
pointers that push their contents onto a collector queue when dropped, so
destruction happens when a non-real-time thread calls `Collector::collect`.
**rtrb** (commit 778c018) is a wait-free SPSC ring buffer. The prototype
implements both ideas itself (retired-plan queue, `spsc.rs`) instead of using
the crates.

## 2.3 Literature

* **Dataflow semantics.** Lee & Messerschmitt, "Synchronous Data Flow", *Proc.
  IEEE* 75(9), 1987 [L]: static schedules for graphs with fixed token rates;
  a cycle is schedulable only with enough initial tokens (delays) — the
  formal ancestor of "every cycle needs an explicit delay". Kahn, "The
  semantics of a simple language for parallel programming", IFIP 1974 [L]:
  determinism of networks of sequential processes.
* **Functional DSP languages.** Orlarey, Fober & Letz, "FAUST: an efficient
  functional approach to DSP programming", 2009 [L]: block-diagram algebra
  whose recursion operator inserts an implicit one-sample delay, so algebraic
  loops cannot be written.
* **Real-time audio engineering.** Bencina, "Real-time audio programming 101:
  time waits for nothing", 2011 [L]: no locks, allocation, I/O or unbounded
  algorithms on the audio thread. Doumler, "Using locks in real-time audio
  processing, safely", ADC 2020 [L]: try-lock/spin patterns and their
  caveats. Dannenberg & Bencina, "Design patterns for real-time computer
  music systems", ICMC 2005 workshop [L].
* **Servers and node trees.** McCartney, "Rethinking the computer music
  language: SuperCollider", *CMJ* 26(4), 2002 [L]: a server whose node tree is
  edited by time-stamped OSC bundles, the closest classic precedent for
  declared-boundary edits. Puckette, "Pure Data", ICMC 1996 [L]: the DSP chain
  is re-sorted when the patch changes; `delread~`/`delwrite~` provide
  feedback with at least one block of delay. Letz, Orlarey & Fober, "Jack audio
  server for multi-processor machines", ICMC 2005 [L]: the dataflow,
  activation-counter model used by JACK2.
* **Concurrent memory reclamation.** McKenney & Slingwine, "Read-copy update",
  PDCS 1998 [L]; Fraser, *Practical lock-freedom*, PhD thesis, Cambridge 2004
  (epoch-based reclamation) [L]; Michael, "Hazard pointers", *IEEE TPDS* 2004
  [L]; Herlihy, "Wait-free synchronization", *TOPLAS* 1991 [L].
* **Scheduling.** Graham, "Bounds on multiprocessing timing anomalies", 1969
  [L] (list-scheduling bounds, and the anomaly that more processors can make a
  schedule longer); Blumofe & Leiserson, "Scheduling multithreaded
  computations by work stealing", *JACM* 1999 [L]; Chase & Lev, "Dynamic
  circular work-stealing deque", SPAA 2005 [L]; Liu & Layland, 1973 [L].
* **Floating point.** Goldberg, "What every computer scientist should know
  about floating-point arithmetic", 1991; Higham, *Accuracy and Stability of
  Numerical Algorithms*, ch. 4 (summation order) [L].
* **Testing.** McKeeman, "Differential testing for software", *Digital
  Technical Journal* 1998 [L]; Claessen & Hughes, "QuickCheck", ICFP 2000 [L];
  Chen et al., "Metamorphic testing: a review of challenges and
  opportunities", *ACM CSUR* 2018 [L]; DeMillo, Lipton & Sayward, "Hints on
  test data selection", *Computer* 1978 (mutation analysis) [L].

## 2.4 What the survey implies for the design

1. **Publication pattern.** Every inspected system separates building a new
   schedule (non-real-time) from adopting it (real-time) and reclaims the old
   one elsewhere: try-lock swap + timer (JUCE), lock-free object + quiesce
   (Tracktion), RCU + butler delete (Ardour), CAS double state (JACK2),
   queues (FunDSP, Firewheel). The prototype uses two bounded SPSC queues and
   proves the return queue cannot be full (chapter 6), removing the rare path
   in which FunDSP and Firewheel would drop in the callback and Ardour would
   delete in place.
2. **State identity.** Tracktion and FunDSP preserve state by stable node id;
   JUCE preserves processors (objects) but not compensation buffers. The
   prototype makes *both* processor state and compensation history part of
   node identity, and tests it (mutants M01, M02).
3. **Latency changes are lifecycle events in CLAP and VST3,** so a host's
   compensation change is inherently a discrete event; how to make it inaudible
   is the host's policy (Ardour fades). Chapter 7 measures the trade-off.
4. **Feedback.** Mature servers do not solve algebraic loops; they insert a
   period of delay (JACK2, PipeWire async). The prototype makes the delay an
   explicit node and keeps per-sample semantics by chunking.
