# 10. Real-time performance and deadline methodology

## 10.1 Four kinds of measurement, kept apart

| kind | what it measures | what it can show | what it cannot show |
|---|---|---|---|
| **Offline throughput** | blocks processed back to back, each timed | per-block cost distribution, scaling with graph size and block size, relative cost of designs | anything about scheduling or devices |
| **Simulated deadlines** | the same timings compared with the block period B/sr | whether *computation alone* fits, with what headroom | wake-up latency, interference, device timing |
| **OS scheduling** | a paced thread sleeping to absolute deadlines on a real OS (here a VM) | wake-up lateness, preemption, effect of load, priority and edit bursts | the timing of a real audio interrupt and driver |
| **Audio-device measurement** | a callback driven by an audio interface | real xruns under real drivers | — |

This study produced the first three. **No audio-device measurement was made**
(the environment is a cloud VM with no audio hardware), and nothing here is a
hard real-time guarantee: a VM adds hypervisor scheduling, the OS was not
PREEMPT_RT (the kernel reports `PREEMPT_DYNAMIC`), CPU frequency was not
fixed, and measurements are short.

Machine: 4 vCPUs, "Intel Xeon Processor @ 2.30GHz" as reported by
`/proc/cpuinfo`, Linux 6.18, release build (opt-level 3, one codegen unit).

## 10.2 Protocol

* Warm up 20 blocks; then time every block with `Instant::now()` pairs.
  Report mean, p50, p99, p99.9 and max; maxima in a VM are dominated by
  preemption and are reported, not hidden.
* Workload: `workload::session(tracks)`: per track noise → gain → one-pole →
  compressor (every 4th sidechained) → latent (every 3rd) → group bus, plus
  two aux buses with feedback loops; ~4.5 nodes per track.
* Block sizes 32–1024 at 48 kHz; 44.1 and 96 kHz change only the deadline.
* **Instrumentation overhead** measured by running the same workload with and
  without per-block timing: +1.4 % to +2.0 %. Per-node timing would cost much
  more and is not used.
* **Allocation** counted by a global allocator that tallies calls made while
  the thread is flagged as inside the callback (including `realloc` and
  deallocation).
* **Blocking** detected by the processing thread's *voluntary* context
  switches (from `/proc/thread-self/status`) while processing back to back:
  any lock wait, sleep or blocking system call increments it; preemption
  increments the involuntary count instead.
* **Paced runs** sleep until 200 µs before each period start, spin to it,
  process, and count a miss if processing ends after the period. Conditions:
  idle, with an edit thread (~1 transaction per 2 ms), with 3 busy threads,
  both, and with the processing thread raised to `SCHED_FIFO` priority 70 via
  `chrt -p` on its thread id (permitted in this VM).

## 10.3 Results (full tables in `results/bench.md`)

* **Cost scales roughly linearly** with nodes and block length: about 0.3–0.7 µs per
  node per 64-sample block, rising with size because the per-node output
  histories (64 KiB per stereo node at the configured 4096-sample maximum
  latency) exceed cache. At 256 tracks (1149 nodes) the p99 block time is 77 %
  of the period at 64 samples and over the period at 32 samples; at 96 kHz the
  same graph misses almost every deadline at 32- and 64-sample blocks.
* **The callback never blocked and never allocated**: 0 voluntary context
  switches over 1875–7500 back-to-back blocks; 0 allocations in every paced
  run, including about 2,000–3,300 adopted edits per run.
* **Edits are cheap for the audio thread** but not free: adoption takes
  0.5 µs (26 nodes), 6.5 µs (293), 35 µs (1149) and 209 µs (4573) at the
  median, because live state is moved node by node. Compilation is 34 µs to
  17 ms on the control thread.
* **Scheduling dominates misses in the VM.** With 64 tracks at 64 samples,
  processing p99 was ~410–510 µs against a 1333 µs period, yet 6–10 blocks in
  6000 missed in every condition but one, from wake-ups up to 1.4–4.3 ms late. Under
  load plus edits at normal priority wake-up p99 rose to ~1 ms and misses to
  74; with `SCHED_FIFO` the same condition had a wake-up p99 of 49 µs and 6
  misses. The residual misses at FIFO priority are consistent with hypervisor
  preemption, which a guest cannot prevent.
* **Instrumentation affects timing** mostly through cache: timing per block
  costs ~2 %; collecting the 6000-entry timing vectors is preallocated.

## 10.4 What would be needed for stronger claims

1. Run on bare metal with a PREEMPT_RT kernel (or macOS with audio
   workgroups), fixed CPU frequency, isolated cores, and a real audio device;
   log driver xruns alongside callback timings.
2. Run for hours, with edit bursts, and record the full distribution's tail.
3. Bound worst-case execution time analytically for the engine's own code
   (all loops are bounded by plan sizes fixed at compile time; adoption is
   O(nodes + edges + patches)); plug-ins remain unbounded.
4. Measure memory bandwidth and page-fault behaviour of newly published plans
   (first-touch on the audio thread).
