# 10 · Incremental analysis and computational cost (experiment E6)

Section 7 of the brief. A musical intelligence engine has to coexist with editing: a note edit should update analysis within an interaction frame, and the result must equal what a full recomputation would give, or the engine must say that it is provisional.

## 10.1 Dependency structure of the prototype's layers

| Layer | Locality | Why |
|---|---|---|
| Chord segmentation | **bar-local** | segments never cross a barline, and only notes sounding in the bar contribute |
| Key-window scores | **window-local** (±½ window of context) | profile correlation of the pitch-class histogram over the window and its context |
| Key path (which key each window gets) | **global** | a Viterbi pass with a modulation penalty: one changed window score can change decisions anywhere |
| Numerals | depend on chord (bar-local) and key (global) | re-derived where either changed |
| Melodic degrees | depend on key (global) | re-derived where the key changed or the note changed |
| Phrase / cadence (not in this experiment) | global in principle | depends on the last chords, the key and the final melody note |

The incremental analyser (`prototype/src/incremental.rs`) recomputes the bars the edit touches, rescores the key windows whose context includes the edit, **re-runs the global Viterbi pass** (cheap: 24 states per window), and then re-derives numerals and degrees only where a chord or a key decision changed. After every edit its result is compared with a full recomputation.

## 10.2 Results

Pieces are random sequences of transformed corpus passages in many keys; edits are random pitch changes, deletions and insertions (`results/incremental/incremental.md`) [measured, release build, one core].

| segments | notes | bars | full analysis ms (median) | unified engine full analyze ms | snapshot clone ms | claims in the engine store | incremental ms median / p95 | speed-up (median) | exact after every edit | edits changing any key window | key change reach: 0 / 1–4 / 5–16 / >16 bars |
|---|---|---|---|---|---|---|---|---|---|---|---|
| 10 | 626 | 40 | 3.4 | 10.0 | 0.01 | 551 | 0.12 / 0.19 | 30× | 200/200 | 2/200 | 0 / 0 / 2 / 0 (max 9) |
| 40 | 2464 | 168 | 14.2 | 53.8 | 0.13 | 2287 | 0.15 / 0.23 | 96× | 200/200 | 8/200 | 0 / 2 / 6 / 0 (max 11) |
| 160 | 9918 | 684 | 60.0 | 377.5 | 0.21 | 8948 | 0.27 / 0.41 | 253× | 100/100 | 5/100 | 1 / 1 / 2 / 1 (max 17) |
| 640 | 39191 | 2712 | 465.2 | 9604.3 | 0.75 | 36588 | 0.85 / 1.04 | 698× | 40/40 | 1/40 | 1 / 0 / 0 / 0 (max 0) |


## 10.3 Findings

1. **Exact incremental update is possible, and fast** [measured]. 540 of 540 incremental updates equalled full recomputation. The median update took 0.12–0.85 ms against 3.4–465 ms for full analysis (30× to 700×). The cost grows slowly with piece size because the onset index and the Viterbi pass are the only parts that see the whole piece.
2. **A local edit can have non-local tonal consequences** [measured]. 16 of 540 edits changed at least one key decision; their reach (distance from the edited bar to the farthest changed key window) went up to 17 bars. An update that re-decided keys only within a few bars of the edit would have been wrong on most of these. The brief's caution is borne out: musical dependency is not always geographically local.
3. **The right split is "local evidence, global decision"** [measured, argued]. Evidence (chord templates, window histograms) is local and cheap to recompute; decisions that couple regions (Viterbi, phrase segmentation) are global but cheap *given the evidence*. Recomputing all evidence is what makes full analysis slow; recomputing all decisions is not.
4. **The naive claim store does not scale** [measured]. The prototype's unified engine (`engine.rs`) re-analyses everything in 10 ms for 626 notes but 9.6 s for 39,191 notes, because providers look up claims by scanning. Claims need indices by provider, by note and by span before the store is used on real pieces; the incremental analyser's onset index shows the difference.
5. **Snapshots are cheap enough to copy at small sizes, not at large ones** [measured]. Cloning the score took 0.01 ms at 626 notes and 0.75 ms at 39,191. For background analysis on large documents, snapshots should be persistent (structurally shared) rather than cloned; `Arc`-shared immutable chunks per bar would suffice.

## 10.4 Recommended policy

| Concern | Recommendation |
|---|---|
| Synchronous with the edit | bar-local and window-local evidence; global decisions that are cheap given evidence (Viterbi) |
| Background | expensive global layers (phrase segmentation, motif discovery across the piece, calibration nulls); results carry the revision they were computed for |
| Stale results | discard a background result whose revision is not current (`incremental::accept_result`); never merge partial results from different revisions |
| Cancellation | providers poll a cancellation flag between regions; the repository's M4.5 controller already does this between phases |
| Approximate results | acceptable for *display* (show the previous key reading greyed until the new one arrives); not acceptable as the basis of a proposal: proposals record the readings they used and are refused if those change (chapter 09) |
| Versioned hypotheses | each claim carries provider version and revision; an analysis-version change invalidates the provider's claims and their dependants |
| Memory | about one claim per note in this corpus (36,588 claims for 39,191 notes); index by provider, note and span; persist only assertions and accepted edits, recompute claims on load |

## 10.5 Interoperability between native Rust and browser hosts

The same library compiles unchanged to `wasm32-unknown-unknown`. A probe crate (`prototype/wasm-probe`) exports one function that builds and analyses a piece; Node 22 runs it (`results/interop/interop.md`) [measured]:

| Piece | Native, release | WebAssembly in Node (first call includes compilation) | Claims (identical in both) |
|---|---|---|---|
| 10 passages | 10.3 ms | 24.1 ms | 586 |
| 40 passages | 53.4 ms | 75.9 ms | 2,314 |

The WebAssembly module is 243 KB (release, LTO, no `wasm-opt`). Results were identical across hosts. The library uses no threads, clocks or file access, which is what makes this possible; timing, threading and cancellation belong to the host adapter.

## Reproduce

```bash
cd prototype
cargo run --release --bin exp_incremental      # about 1 minute → results/incremental/
cargo run --release --bin exp_native_probe
rustup target add wasm32-unknown-unknown
cd wasm-probe && cargo build --release --target wasm32-unknown-unknown
node run.mjs <target>/wasm32-unknown-unknown/release/sme_wasm_probe.wasm
```
