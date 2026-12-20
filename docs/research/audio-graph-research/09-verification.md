# 9. Independent verification

Full results: `results/verification.md` and `.json` (scale 40 for the correct
implementation, scale 20 for the mutation matrix). Everything below was
executed; nothing is extrapolated.

## 9.1 Families

| family | what it checks | oracle | cases (scale 40) | failures |
|---|---|---|---|---|
| A analytic | delay, one-pole, ramps, two-path and nested/sidechain compensation, feedback echoes (delay larger and smaller than the block), fade-out and ring-out removal, latency crossfade, bypass freeze, replace with/without transfer, moving an insert keeps its buffered signal; each at block sizes 1, 64 and random | closed forms (f64) | 42 | 0 |
| B static | random valid graphs, no edits | reference interpreter | 120 | 0 |
| C edits | random graphs with 20 edits and 20 parameter events, three transition policies | reference | 120 | 0 |
| C burst | 120 edits + 60 events in 2500 samples (many at the same sample) | reference | 63 | 0 |
| D metamorphic | disconnected node changes nothing; no-op transactions change nothing; invalid transactions change nothing and are all rejected; independent same-time transactions commute; an isolated stateful subgraph (filter, delay, compressor, feedback loop) on its own sink is bit-identical with and without 25 unrelated edits | the system itself under a transformation | 105 | 0 |
| E invalid | delay-free cycles, channel mismatches, self-loops, duplicate ids, bad ports, partially valid transactions, out-of-range latency; write skew rejected on rebase; real conflicts detected | expected rejection; graph unchanged | 210 | 0 |
| F impulse alignment | random latent/gain/bus/sidechain DAGs: exactly one nonzero output sample at the predicted time with the predicted value | independent longest path + time-free evaluation | 120 | 0 |
| T directed | sidechain with latency, feedback delay shorter than a block and changed mid-stream, revived dead stateful and stateless nodes, event and transaction at the same sample, bypass toggles, same-sample latency changes, reset during a crossfade | reference | 24 | 0 |
| G block sizes | executor at block 64 vs random blocks | executor itself | 21 | 0 |
| H parallel vs serial | 2–3 threads, both schedules | serial executor | 63 | 0 |
| P parallel vs reference | 2–4 threads, random blocks | reference | 63 | 0 |
| R real-time safety | 60 edits + 40 events per run, 1 and 3 threads: no allocation, no deallocation in the callback, no failed retire, all plans reclaimed | allocator counters | 22 | 0 |
| L latency | path enumeration vs DP vs incremental after each of 30 edits | each other | 1118 | 0 |
| X concurrency | real OS threads: control thread submits bursts "as soon as possible" with back-pressure while the audio thread runs at 4x real time; reference replayed at the *realised* adoption times | reference + allocator | 21 + 11 | 0 |

## 9.2 Deliberately defective implementations

21 variants (20 injected faults and one tempting optimisation) were run
through every family. **All 21 were detected.** Detection by family, as
failing cases / cases:

| variant | A | B | C | Cb | D | E | F | T | G | H | P | R |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| M01 reset state on swap | 21 | – | 60 | 33 | 31 | – | – | 21 | – | – | 33 | – |
| M02 reset history on swap | 3 | – | 48 | 33 | 13 | – | – | 9 | – | – | 27 | – |
| M03 edit at block start | 11 | – | 40 | 22 | – | – | – | 14 | 11 | – | 33 | – |
| M04 edit one sample late | 33 | 57 | 60 | 33 | – | – | – | 24 | – | – | 33 | – |
| M05 reverse summation | – | 33 | 51 | 33 | – | – | – | – | – | – | 33 | – |
| M06 incremental ramps | – | – | 57 | 33 | – | – | – | 3 | – | – | 33 | – |
| M07 sidechain not compensated | 3 | – | – | – | – | – | 3 | 3 | – | – | – | – |
| M08 nested latency ignored | 3 | 15 | 42 | 33 | – | – | 48 | – | – | – | 30 | – |
| M09 migrate by position | 3 | – | 57 | 33 | 12 | – | – | – | – | – | 30 | – |
| M10 buffer freed early | – | 48 | 48 | 33 | 16 | – | 36 | – | – | 27 | – | – |
| M11 no feedback chunking | 3 | 11 | 11 | 3 | 18 | – | – | 2 | 5 | – | 9 | – |
| M12 dead-node elim. (stateful) | – | – | 3 | 9 | – | – | – | 6 | – | – | – | – |
| M13 crossfade as jump | 3 | – | 33 | 21 | – | – | – | 6 | – | – | 27 | – |
| M14 events before transactions | – | – | – | – | – | – | – | 3 | – | – | – | – |
| M15 bypass advances state | 3 | – | – | – | – | – | – | 3 | – | – | – | – |
| M16 no cycle check | – | – | 27 | 30 | – | 11 | – | – | 4 | 12 | 18 | – |
| M17 pairwise summation | – | 27 | 51 | 33 | – | – | – | – | – | – | 33 | – |
| M18 parallel arrival-order sum | – | – | – | – | – | – | – | – | – | 20 | 22 | – |
| M19 parallel dependency off by one | – | – | – | – | – | – | – | – | – | 20 | 22 | – |
| M20 drop retired plan in callback | – | – | – | – | – | – | – | – | – | – | – | 12 |
| O1 dead-node elim. (stateless) | – | – | – | 3 | – | – | – | 3 | – | – | – | – |

(Case totals per column: A 42, B 60, C 60, Cb 33, D 55, E 110, F 60, T 24,
G 11, H 33, P 33, R 12; "–" = 0. M11 shows that a bug can surface only
for some graphs: it needs a feedback delay shorter than the block.)

## 9.3 What the matrix shows

1. **Comparing two implementations that share an algorithm misses most
   bugs.** Family G (the executor against itself at other block sizes) caught
   only 3 of 21 variants (M03, M11, M16). Family H (parallel vs serial, both
   compiled by the same compiler) caught only the parallel-specific bugs plus
   M10 and M16, which happen to behave differently without buffer reuse.
   Faults in compensation, state migration, ramps or summation are invisible
   to both, because both sides contain them.
2. **Random differential testing is strong but not sufficient.** The random
   families with edits (C and P) caught 14 variants each; without edits (B),
   only 6. Four variants (M07 sidechain compensation, M14 event ordering, M15
   bypass freezing, O1 stateless dead-node elimination) were caught by at most
   3 random cases each, or only by directed and analytic cases, because the generator rarely builds the exact
   coincidence (a sidechain with a latency mismatch; an event and a
   transaction on the same sample; a bypass on a stateful node followed by
   un-bypass; a dead node later connected through a compensated edge).
3. **Some properties need their own oracle.** Only family R sees M20
   (destroying plans in the callback produces correct audio), and only
   families comparing against something independent of the scheduler see
   M18/M19 *reliably* (H, P; the faults are timing-dependent and appeared in
   20–22 of 33 cases).
4. **Tolerances hide summation-order bugs.** M05, M17 and M18 differ from the
   reference by at most 4.6e-7 of the signal peak (`results/numerics.md`); a
   harness using a 1e-5 relative tolerance would pass all three.

## 9.4 Limits of this verification

* The graph document, validation and compatibility rule are shared code. They
  are checked only by family E's hand-written expectations and mutant M16.
* Generated graphs are small (≤ 6 tracks, ≤ ~50 nodes) so the reference's path
  enumeration stays tractable; large graphs are only checked for RT safety
  and performance.
* Runs are seconds of audio. "Long-running playback" is covered by the paced
  benchmarks (8 s, about 2,500 edits each, zero callback allocations) and by
  the concurrency family, not by a reference comparison over hours.
* The executor's unsafe parallel code is argued, not proven; no model checker
  (e.g. loom) or sanitizer run was done.
* Processors are simple and analytic; real plug-ins add arbitrary state,
  non-determinism and lifecycle rules.
