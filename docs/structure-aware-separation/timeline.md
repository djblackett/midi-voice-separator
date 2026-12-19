# M2 · Timeline and successor coverage

Measured 2026-12-19 on the [M1 development set](results.md) plus four synthetic
stress passages. **Seven successors per note was the smallest tested cap that kept all
498 scorable M1 links.** It stored 2,374 edges across 640 events. The extra stress
passages expose one retrieval failure even with pruning disabled. These are candidate
sets. A solver could still choose every wrong link.

## Using the timeline independently

The [Rust module](../../crates/voice-engine/src/midi/timeline/mod.rs) accepts an
opaque document name, PPQ, owned events and time signatures. The optional
`Timeline::project` adapter borrows a materialized MIDI project, checks note durations
and projects only musical fields. No host call, state cache, new dependency, assignment,
snap or import-time work is involved. Parser warnings remain with the source project.
An analysis client can use the following operations without constructing a graph.

```rust
let t = Timeline::new("take", ppq, events, signatures)?;
let sounding = t.active(tick);
let classes = t.occupancy(start..end);
let meter = t.position(tick);
let (previous, next) = t.neighbours(tick);
```

- Qualify IDs with `document()`. Resolve a local ID with `index` and scatter by ID
  into any input ordering. The parser's onset, pitch, end, track, channel and ID order
  makes equal-time serialization deterministic given stable IDs. An arbitrary ID tie
  break among duplicates carries no musical meaning.
- Keep simultaneous attacks as one range. Changes at zero, attacks, releases and meter
  changes carry release indices, attack ranges, lowest pitched note and raw class counts
  after releases then attacks. Consecutive changes delimit half-open intervals including
  silence. Zero spans have attacks and no sounding mass. Channel 10 remains in timing
  and active queries but cannot supply tonal mass or graph endpoints. There is no
  assignment-derived routing exception. Drum attacks can occupy local discovery slots.
- A subtree maximum end index skips expired spans. A prefix integral answers capped
  pitch-class occupancy in ticks with two binary searches. Pitch and quarter-phase lists
  contain canonical indices. Use `quarters` for reduced exact distances. Meter position
  uses the denominator beat and resets at signature changes. Before any signature,
  4/4 is explicitly marked as a default. Fractional bars stay rational even when the
  editor's display grid rounds. There is no beat, pickup or compound pulse inference.
- Reject zero PPQ, reversed spans, duplicate IDs, invalid MIDI ranges, unsafe ticks
  or track indices, conflicting signatures, zero numerators and non-power-of-two
  denominators. Limit events and signatures to 100,000 each and IDs to 256 bytes.
  Large silent spans require no expansion. Construction takes O(N log N) time and
  O(N) storage including meter events. The implementation rebuilds from scratch.

## Successor retrieval v1

[Graph implementation](../../crates/voice-engine/src/midi/timeline/successors.rs).
Call `t.successors(k)` with k from 0 through 12. Every pitched event can start or
stop a chain. No chain count is inferred. Strictly later onsets at or after release
prevent overlaps and zero-time cycles. A candidate stores its canonical target, gap,
onset interval, signed motion, channel and quarter-phase matches and first retrieval route.

For each source, probe at most 44 entries before deduplication.

1. Take up to eight attacks around the pitch insertion point in each of four future
   groups. Centre the slice at the lower bound and clamp at both ends.
2. Find the next attack at each pitch within two semitones, two on the same channel
   and two with the same quarter phase using ordered indices.
3. Starting four quarters after release, also take two same-channel attacks and one
   exact pitch repetition.

Rank by absolute semitones plus six per quarter of silence, with exact integer products.
Break ties by gap then canonical index. Take the best remaining immediate attack,
best unrestricted, another immediate, same channel, same phase, long rest, descending,
then ascending, skipping empty categories. Fill in rank order. This reserves alternatives
for exchanges and skipped attacks without imposing a pitch order on voices.
The fixed probe bound and binary lookups keep discovery O(N log N) and retained storage
O(N + Nk). `candidates(i)` replays the full ranked row. `decision(i,j,k)` distinguishes
ineligibility, group truncation, a distant miss, pruning and retention. Row counters count
local omissions before indexed recovery, so they cannot be summed as unique lost links.

## Reproduction and measurements

Run the [M0/M1 commands](results.md#reproduce-offline) including the locked release
example build, then run the following from the checkout root.

```sh
python -B evaluation/test_graph.py
python -B evaluation/graph.py
```

[The scorer](../../evaluation/graph.py) uses the existing blinded SMF round trip, checks
event multisets and reversed input, and keeps references in Python. The same collapsed
duplicate unison is excluded. `target/graph.json` records the manifest digest, canonical
events and ranked targets in the unpruned rows, per-passage misses and sizes for every
prefix, runtime samples and process peaks. The release adapter checks the actual
degree-12 graph against the replay. A Rust test also exercises smaller graph prefixes.
“Before” means the bounded retrieved union before degree pruning. Discovery never
enumerates all feasible pairs.

### M1 curve

Hits are out of 252 links across 324 events with channels and 246 across 316 events
after collapse. Macro recall averages passages within each of the 16 families then
weights families equally, separately per view. Density is edges divided by events.

| Cap    | Channels hits | Edges | Density | Macro % | Collapsed hits | Edges | Density | Macro % |
| ------ | ------------: | ----: | ------: | ------: | -------------: | ----: | ------: | ------: |
| 1      |           199 |   266 |    0.82 |   77.04 |            195 |   260 |    0.82 |   77.04 |
| 2      |           228 |   510 |    1.57 |   92.39 |            223 |   498 |    1.58 |   92.91 |
| 3      |           248 |   715 |    2.21 |   98.96 |            240 |   699 |    2.21 |   98.21 |
| 4      |           252 |   904 |    2.79 |     100 |            244 |   884 |    2.80 |   99.26 |
| 5      |           252 |  1030 |    3.18 |     100 |            245 |  1008 |    3.19 |   99.78 |
| 6      |           252 |  1136 |    3.51 |     100 |            245 |  1112 |    3.52 |   99.78 |
| 7      |           252 |  1199 |    3.70 |     100 |            246 |  1175 |    3.72 |     100 |
| 8      |           252 |  1248 |    3.85 |     100 |            246 |  1225 |    3.88 |     100 |
| 9      |           252 |  1270 |    3.92 |     100 |            246 |  1247 |    3.95 |     100 |
| 10     |           252 |  1283 |    3.96 |     100 |            246 |  1260 |    3.99 |     100 |
| 11     |           252 |  1294 |    3.99 |     100 |            246 |  1271 |    4.02 |     100 |
| 12     |           252 |  1305 |    4.03 |     100 |            246 |  1282 |    4.06 |     100 |
| Before |           252 |  1305 |    4.03 |     100 |            246 |  1282 |    4.06 |     100 |

At four, the two collapsed misses were short-rest and reentry. The short-rest link
survived at five, reentry at seven. All M1 strata therefore clear the provisional
98% overall and 95% per-stratum gates at seven, including crossing and alternating
(each 6/6 in each view). These tiny examples alone barely exercise a cap of twelve.

### Additional synthetic probes

Each cell gives hits / reference and edge count. These deterministic original cases
in `challenges()` use the M1 PPQ and velocity, with exact timing in ticks.
They are exploratory, outside the frozen M1 digest.

| Passage                     | Channels before | Channels at 7 | Collapsed before | Collapsed at 7 |
| --------------------------- | --------------: | ------------: | ---------------: | -------------: |
| Long rest                   |     41/41 · 299 |   41/41 · 257 |      41/41 · 304 |    41/41 · 259 |
| Rest plus leap              |     41/41 · 299 |   41/41 · 257 |      40/41 · 303 |    40/41 · 259 |
| Irregular staggered attacks |     45/45 · 289 |   45/45 · 275 |      45/45 · 296 |    45/45 · 275 |
| Eight simultaneous lines    |  120/120 · 3512 | 120/120 · 840 |   120/120 · 3544 |  120/120 · 840 |

The bass leaves at tick 120 and returns at 4800 under a continuous lead. Moving the
return from pitch 38 to 57 defeats the ±2 pitch lookup from 36. With routing collapsed,
intervening attacks exhaust the channel and phase probes. Edge 0 → 41 never enters the
pool. In isolation only one of two collapsed long-gap returns survives, despite
81/82 whole-passage hits. **Long-gap recovery remains unresolved.** Test more independent
re-entry examples before changing retrieval. Raising the pruning cap cannot help here.

### Resources at the maximum degree

Windows x64, Rust 1.90.0 release, Python 3.13.1, single-threaded analysis with no
machine affinity or memory limit enforced. Other tests ran concurrently. A fresh child
per input times projection through graph construction, excluding import, process startup,
destruction, diagnostics and serialization. Cold is the first construction. Warm p95
uses nearest rank over 30 runs for each repository fixture and three for stress cases
(there the statistic is just the maximum). Peak KiB is the entire process high-water
working set including input and allocator, measured via GetProcessMemoryInfo. Linux
uses VmHWM when available and has not been verified. No graph is sent to a host.

| Workload          |  Probes | Before |   At 7 |  At 12 | Cold ms | Warm p95 ms | Peak KiB |
| ----------------- | ------: | -----: | -----: | -----: | ------: | ----------: | -------: |
| Combined 1,231    |   20183 |  15886 |   8566 |  14113 |   2.337 |       2.087 |     6940 |
| Separate 3,770    |   87119 |  59473 |  20434 |  34938 |   6.031 |       6.454 |     9068 |
| Repeating 10k     |  275769 | 189624 |  69960 | 119904 |  14.422 |      14.243 |    14252 |
| Repeating 50k     | 1380769 | 949624 | 349960 | 599904 |  74.216 |      74.128 |    48176 |
| Two groups of 25k |  365625 | 334373 | 175000 | 296874 |  50.656 |      48.940 |    33928 |
| Sparse 50k        |  781164 | 390564 | 346828 | 390564 |  67.209 |      68.178 |    66868 |

The two dense repository files remain unlabelled. Repeats use groups of four. Giant
ties skip 624,800,000 local entries before indexed recovery. Sparse attacks are
100 billion ticks apart. These are resource tests only. No held-out generalization,
interactive latency, native playback or assignment gain has been established.
Proceed to [M3](roadmap.md) with degree seven as a development starting point,
retaining the exact controls and reporting retrieval losses separately.
