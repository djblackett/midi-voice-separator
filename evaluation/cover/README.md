# M5B offline path-cover experiment

Read the [formulation and results](../../docs/structure-aware-separation/path-cover.md).
The engine API lives in [path_cover](../../crates/voice-engine/src/path_cover/mod.rs).
It has no host dependencies. The line-oriented JSON adapter is a Cargo example.
There are no new application commands or dependencies.

## Reproduce

Use the same offline Python 3.13 environment and authorized local extraction as
[M1.5](../real/README.md). Follow [T0/T1](../robustness/README.md) for the archived,
digest-checked C observations. Keep event tables, raw observations, per-piece
reports and original research packages out of commits. The example below assumes
the private C file is already available under ignored `target/m5b/`. Omit
`--trans` for a scores-only run. No reserved families enter either run.
Run from the root, assertions enabled, one BLAS thread recommended.

```sh
cargo test --offline --locked --test path_cover
cargo build --offline --locked --release --examples
python -B -m unittest evaluation.cover.test_cover
python -B -m evaluation.cover.profile
python -B -m evaluation.cover.study --trans target/m5b/transcriptions.jsonl.gz
python -B -m evaluation.cover.report
python -B -m evaluation.cover.study --trans target/m5b/transcriptions.jsonl.gz --output target/m5b/repeat.jsonl
python -B -m evaluation.cover.report target/m5b/repeat.jsonl
```

The report prints the ordered SHA-256 including local trial IDs, the hash of
each candidate row set and partition, scores, conflicts and scan counts.
The recorded full run including C gives
`fa6913bb694e84ce8e6d7e7b15277e308703e51fd4cceeb6da0cba91db073e37`.
Compare the two digests and the [aggregate table](../../docs/structure-aware-separation/cover.csv)
excluding `ns`, `graph_ns` and `solve_p95_ns`. The table is written to
`target/m5b/cover.csv`. The report rejects incomplete populations, missing
runs and support drift, and drops the entire paired trial on solver refusal.
The CLI refuses malformed graph requests. Any unexpected input or failed
parity check stops the study.

## Interface

For a single line to `target/release/examples/cover_lab`, use e.g.

```json
{
  "notes": [
    [0, 490, 60, 0, 88],
    [480, 960, 62, 0, 88]
  ],
  "graph": "bounded12",
  "runs": [
    [16, 32, 0, null],
    [16, 32, 240, [1, 2]]
  ]
}
```

Compact this JSON onto one line. The five fields are onset, end, pitch,
channel and velocity. Use 480 PPQ, default tempo and observation-only order.
Each run gives gap price per quarter, birth in semitones, flat overlap
surcharge in 1/480 semitone and optional inclusive chain bounds.
Graphs are `A`, `soft`, `strict7`, `strict12`, `bounded12`, `bounded16`,
`matched`, `half12`, `absolute12` and `beat12`. The last two are available
for further controls. Each request builds its graph once. No score, label,
part count, mask, file path or source index from the references enters Rust.
The example uses the observation ordinal as an opaque tie key and maps
paths and rows back to that order. Conflict indices use the returned
`canonical` mapping from M2 indices to observation ordinals.

For arbitrary input graphs use Rust directly. Build an `Experiment` on
a canonical timeline, tempo slice and validation policy. Keep `Candidate`
values for evidence and create a parallel `Vec<Link>` with `price` or any
other integer cost function. Supply that slice and `Settings` to `solve`.
The settings take prices in the same units as the weighted links.
Changing a constraint requires a new solve. `tiny_joint` is the separate
timing-constrained enumerator. See [tests](../../crates/voice-engine/tests/path_cover.rs)
for arbitrary signed graphs, simultaneous attacks, conflicts and work refusals.

## Reading the measurements

All rates are fractions computed from pooled counts. No averaging over
nonempty scorers. Empty denominators give blank cells. The repeated samples
overlap, so do not combine populations. Each comparison is within a group.

- `original` counts all source adjacencies. `known` counts uniquely identified
  observed notes throughout every copy. `common` counts original links with
  both endpoints known. `available` is the intersection with the candidate
  graph. `hits` are selected correct links and `rejected` is available minus hits.
  `rests` uses at least four quarters of source silence.
- `predicted` counts selected links between known endpoints. Conditional
  precision and recall divide hits by predicted and common respectively.
  Full precision and recall divide the same hits by all selected and all
  original links. Both F1s use twice hits over the sum of the corresponding
  denominators. Full scores conservatively give zero credit to ambiguity.
- `correct` counts notes matched by optimal one-to-one A2 assignment within
  each piece. Membership divides by known. Breaks count common reference
  links across different chains. Switches join different known parts.
  Exchanges pair reciprocal switches at one raw observed attack. Chain counts
  include all notes. The table sums counts, including objectives and scans.
- `bad_paths` counts failed individual paths. `shared` counts further cover
  failures when equal observed attacks must stay synchronized. `relaxed`
  counts affected covers once. Timing failures remain in all scores.
- `graph_ns` covers graph and view creation after M2. `ns` covers pricing,
  flow and audit. Shared construction times repeat for runs on one graph.
  `work` counts residual adjacency entries scanned during shortest paths.
  `profile` measures both dense fixture note arrays at benchmark PPQ, including
  cold and 30 warm costs, subprocess round trip and process high-water memory.
  It reuses M0 extraction and M2 resource instrumentation.
