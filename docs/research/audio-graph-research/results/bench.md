# Benchmark results

Machine: 4 logical CPUs reported by the OS. Build: release, opt-level 3. These are offline or simulated timings in a virtual machine; they say nothing about hard real-time guarantees.

## 1. Offline per-block processing time, serial executor

Each row processes 10 s of 48 kHz audio as fast as possible. A *simulated miss* is a block whose processing time exceeds its period (B / sample rate). Sample rate changes only the deadline, because no processor depends on it.

| tracks | nodes | block | mean µs | p50 | p99 | p99.9 | max | deadline @48k µs | p99/deadline | sim. misses 44.1k / 48k / 96k |
|---|---|---|---|---|---|---|---|---|---|---|
| 4 | 26 | 32 | 4.7 | 4.5 | 9.1 | 33.9 | 85.8 | 667 | 0.014 | 0 / 0 / 0 of 15000 |
| 4 | 26 | 64 | 8.7 | 8.3 | 28.0 | 40.5 | 61.0 | 1333 | 0.021 | 0 / 0 / 0 of 7500 |
| 4 | 26 | 128 | 16.4 | 15.7 | 41.8 | 50.5 | 68.2 | 2667 | 0.016 | 0 / 0 / 0 of 3750 |
| 4 | 26 | 256 | 32.9 | 31.0 | 57.8 | 93.3 | 103.7 | 5333 | 0.011 | 0 / 0 / 0 of 1875 |
| 4 | 26 | 512 | 63.6 | 61.4 | 89.8 | 109.3 | 116.1 | 10667 | 0.008 | 0 / 0 / 0 of 937 |
| 4 | 26 | 1024 | 123.0 | 118.5 | 149.8 | 188.5 | 188.5 | 21333 | 0.007 | 0 / 0 / 0 of 468 |
| 16 | 79 | 32 | 18.5 | 17.7 | 42.0 | 53.0 | 199.4 | 667 | 0.063 | 0 / 0 / 0 of 15000 |
| 16 | 79 | 64 | 34.1 | 32.8 | 59.8 | 77.5 | 93.4 | 1333 | 0.045 | 0 / 0 / 0 of 7500 |
| 16 | 79 | 128 | 66.0 | 63.4 | 95.5 | 147.2 | 274.4 | 2667 | 0.036 | 0 / 0 / 0 of 3750 |
| 16 | 79 | 256 | 126.4 | 122.2 | 153.9 | 179.1 | 204.5 | 5333 | 0.029 | 0 / 0 / 0 of 1875 |
| 16 | 79 | 512 | 255.5 | 245.9 | 305.1 | 770.9 | 793.0 | 10667 | 0.029 | 0 / 0 / 0 of 937 |
| 16 | 79 | 1024 | 506.4 | 507.8 | 568.9 | 1027.8 | 1027.8 | 21333 | 0.027 | 0 / 0 / 0 of 468 |
| 64 | 293 | 32 | 141.8 | 139.5 | 223.1 | 312.8 | 551.5 | 667 | 0.335 | 0 / 0 / 10 of 15000 |
| 64 | 293 | 64 | 165.3 | 154.9 | 230.2 | 300.6 | 726.3 | 1333 | 0.173 | 0 / 0 / 1 of 7500 |
| 64 | 293 | 128 | 388.5 | 384.2 | 534.8 | 736.6 | 1884.6 | 2667 | 0.201 | 0 / 0 / 3 of 3750 |
| 64 | 293 | 256 | 647.1 | 599.4 | 980.0 | 1025.6 | 3701.4 | 5333 | 0.184 | 0 / 0 / 1 of 1875 |
| 64 | 293 | 512 | 1104.0 | 1090.9 | 1480.6 | 2195.8 | 2285.9 | 10667 | 0.139 | 0 / 0 / 0 of 937 |
| 64 | 293 | 1024 | 2671.0 | 2648.2 | 2958.7 | 4287.0 | 4287.0 | 21333 | 0.139 | 0 / 0 / 0 of 468 |
| 256 | 1149 | 32 | 567.5 | 559.3 | 703.1 | 852.2 | 1892.2 | 667 | 1.055 | 103 / 324 / 15000 of 15000 |
| 256 | 1149 | 64 | 824.0 | 821.5 | 1030.1 | 1625.8 | 5064.0 | 1333 | 0.773 | 15 / 21 / 7495 of 7500 |
| 256 | 1149 | 128 | 1362.9 | 1324.8 | 2307.2 | 5161.2 | 7332.9 | 2667 | 0.865 | 22 / 30 / 1600 of 3750 |
| 256 | 1149 | 256 | 2561.4 | 2505.4 | 3857.3 | 4981.3 | 5305.4 | 5333 | 0.723 | 0 / 0 / 220 of 1875 |
| 256 | 1149 | 512 | 4792.2 | 4741.1 | 6005.9 | 6910.8 | 7043.7 | 10667 | 0.563 | 0 / 0 / 32 of 937 |
| 256 | 1149 | 1024 | 9154.2 | 9107.6 | 10302.6 | 12571.9 | 12571.9 | 21333 | 0.483 | 0 / 0 / 3 of 468 |

Voluntary context switches of the processing thread during back-to-back processing (a blocking call such as a lock wait or sleep would show up here; preemption counts as involuntary):

| tracks | block | blocks | voluntary | involuntary |
|---|---|---|---|---|
| 16 | 64 | 7500 | 0 | 1 |
| 64 | 128 | 3750 | 0 | 3 |
| 256 | 256 | 1875 | 0 | 13 |

## 2. Cost of the timing instrumentation itself

Same workload run with and without an `Instant::now()` pair around every block.

| tracks | block | untimed µs/block | timed µs/block | overhead |
|---|---|---|---|---|
| 4 | 32 | 5.02 | 5.09 | +1.4% |
| 16 | 64 | 36.73 | 37.45 | +2.0% |
| 64 | 128 | 335.19 | 341.12 | +1.8% |

## 3. Parallel executor: mean and p99 block time (µs) by thread count

Workers spin between chunks. 'deps' uses activation counters and a shared ready queue; 'levels' runs one barrier-separated batch per dependency level. Speed-up is mean(1 thread) / mean(n threads).

| tracks | nodes | block | mode | 1 | 2 | 3 | 4 | best speed-up | critical path (levels) / tasks |
|---|---|---|---|---|---|---|---|---|---|
| 4 | 26 | 64 | Deps | 9.0 (29) | 14.9 (30) | 14.0 (29) | 12.6 (29) | 1.00x | 8 / 28 |
| 4 | 26 | 64 | Levels | 8.9 (31) | 16.1 (33) | 14.9 (32) | 16.9 (40) | 1.00x | 8 / 28 |
| 4 | 26 | 256 | Deps | 33.8 (63) | 31.0 (54) | 34.1 (87) | 28.8 (60) | 1.17x | 8 / 28 |
| 4 | 26 | 256 | Levels | 33.6 (61) | 31.7 (53) | 33.0 (50) | 28.5 (66) | 1.18x | 8 / 28 |
| 16 | 79 | 64 | Deps | 37.1 (65) | 46.9 (72) | 39.4 (61) | 31.7 (52) | 1.17x | 8 / 81 |
| 16 | 79 | 64 | Levels | 36.3 (64) | 42.1 (64) | 42.2 (74) | 36.4 (73) | 1.00x | 8 / 81 |
| 16 | 79 | 256 | Deps | 133.5 (166) | 102.2 (135) | 90.3 (133) | 65.0 (95) | 2.05x | 8 / 81 |
| 16 | 79 | 256 | Levels | 132.9 (164) | 98.2 (130) | 90.9 (141) | 66.9 (98) | 1.99x | 8 / 81 |
| 64 | 293 | 64 | Deps | 168.5 (241) | 182.7 (219) | 154.0 (199) | 148.0 (210) | 1.14x | 8 / 295 |
| 64 | 293 | 64 | Levels | 158.4 (202) | 207.8 (255) | 168.6 (232) | 145.6 (222) | 1.09x | 8 / 295 |
| 64 | 293 | 256 | Deps | 596.6 (675) | 467.3 (535) | 375.4 (497) | 306.6 (372) | 1.95x | 8 / 295 |
| 64 | 293 | 256 | Levels | 603.1 (701) | 458.6 (584) | 347.5 (462) | 302.4 (486) | 1.99x | 8 / 295 |
| 256 | 1149 | 64 | Deps | 792.2 (1029) | 801.8 (953) | 677.0 (770) | 598.0 (692) | 1.32x | 8 / 1151 |
| 256 | 1149 | 64 | Levels | 835.8 (1082) | 699.8 (830) | 633.1 (782) | 478.0 (591) | 1.75x | 8 / 1151 |
| 256 | 1149 | 256 | Deps | 2524.8 (2779) | 1740.9 (1922) | 1269.2 (1557) | 1041.0 (1181) | 2.43x | 8 / 1151 |
| 256 | 1149 | 256 | Levels | 2531.0 (3034) | 1583.5 (1927) | 1172.9 (1299) | 996.6 (1239) | 2.54x | 8 / 1151 |

## 4. Control-plane compile time and real-time adoption cost

Compile = validate a copy of the document + compile a new plan (control thread). Adoption = what the audio thread does at the swap: move live state into the new plan, apply patches, enqueue the old plan for reclamation. The edit is a parameter change on one track.

| tracks | nodes | compile median µs | compile max µs | adoption median µs | adoption max µs | plan memory MiB |
|---|---|---|---|---|---|---|
| 4 | 26 | 34 | 79 | 0.5 | 0.8 | 1.8 |
| 16 | 79 | 151 | 211 | 1.5 | 1.8 | 5.4 |
| 64 | 293 | 942 | 1045 | 6.5 | 9.6 | 19.8 |
| 256 | 1149 | 3945 | 7251 | 35.0 | 83.1 | 77.8 |
| 1024 | 4573 | 17030 | 17624 | 208.6 | 280.3 | 309.4 |

## 5. Buffer reuse by liveness

| tracks | nodes | buffers without reuse | buffers with reuse |
|---|---|---|---|
| 4 | 26 | 26 | 8 |
| 16 | 79 | 79 | 20 |
| 64 | 293 | 293 | 74 |
| 256 | 1149 | 1149 | 290 |

## 6. Paced callback simulation on OS threads (not an audio device)

A thread wakes once per block period (sleep until 200 µs before the deadline, then spin), processes one block, and records wake-up lateness and processing time. A *miss* is a block whose processing finished after its deadline. Rows without 'fifo' use normal scheduling; 'fifo' rows raise only the processing thread to SCHED_FIFO priority 70 (allowed in this VM). The 'load' rows add 3 busy-looping threads. 'edits' rows run a control thread that submits one edit transaction roughly every 2 ms (add/remove a track, change a latency, change a parameter).

| tracks | block | condition | blocks | wake lateness p99 µs | max µs | process p99 µs | max µs | misses | adopted edits | RT allocs | voluntary ctx switches beyond pacing sleeps |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 64 | 128 | idle | 3000 | 15 | 1045 | 684 | 2600 | 0 | 0 | 0 | 0 |
| 64 | 128 | edits | 3000 | 34 | 1399 | 786 | 2798 | 3 | 2492 | 0 | 0 |
| 64 | 128 | load | 3000 | 86 | 2528 | 727 | 2547 | 1 | 0 | 0 | 0 |
| 64 | 128 | load+edits | 3000 | 840 | 1686 | 579 | 892 | 0 | 2487 | 0 | 0 |
| 64 | 128 | fifo idle | 3000 | 28 | 1921 | 661 | 3342 | 1 | 0 | 0 | 0 |
| 64 | 128 | fifo load+edits | 3000 | 12 | 1050 | 690 | 2099 | 0 | 2335 | 0 | 0 |
| 64 | 64 | idle | 6000 | 52 | 1426 | 406 | 2277 | 8 | 0 | 0 | 0 |
| 64 | 64 | edits | 6000 | 71 | 1945 | 506 | 3278 | 8 | 2516 | 0 | -2 |
| 64 | 64 | load | 6000 | 39 | 1375 | 426 | 1943 | 7 | 0 | 0 | 0 |
| 64 | 64 | load+edits | 6000 | 1042 | 4305 | 483 | 2540 | 74 | 2252 | 0 | 0 |
| 64 | 64 | fifo idle | 6000 | 6 | 1518 | 416 | 2456 | 10 | 0 | 0 | 0 |
| 64 | 64 | fifo load+edits | 6000 | 49 | 2023 | 463 | 1589 | 6 | 2026 | 0 | 0 |
| 16 | 32 | idle | 12000 | 5 | 1806 | 91 | 865 | 11 | 0 | 0 | -1 |
| 16 | 32 | edits | 12000 | 1 | 2412 | 117 | 1906 | 31 | 3277 | 0 | 0 |
| 16 | 32 | load | 12000 | 25 | 2526 | 98 | 2274 | 19 | 0 | 0 | 0 |
| 16 | 32 | load+edits | 12000 | 297 | 2298 | 112 | 1362 | 21 | 3176 | 0 | -1 |
| 16 | 32 | fifo idle | 12000 | 0 | 2303 | 70 | 400 | 9 | 0 | 0 | -1 |
| 16 | 32 | fifo load+edits | 12000 | 34 | 2484 | 135 | 2337 | 33 | 3117 | 0 | -4 |

## 7. Static (enum match) vs dynamic (trait object) dispatch

See `dispatch.md`. The first version of this micro-benchmark reused one buffer across passes; repeated gains drove it into subnormal numbers during the first (enum) loop only, which made enum dispatch look 4.5x slower (921 vs 204 ns). That artefact was removed by refilling the buffer each pass. It is kept here as a reminder that subnormal handling (flush-to-zero) can dominate DSP timings.
