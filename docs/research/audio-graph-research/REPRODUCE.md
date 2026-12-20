# Reproducing the results

Requirements: a Rust toolchain (tested with rustc 1.97.0 / cargo 1.97.0 on
Linux x86-64). No crates are downloaded; the prototype depends only on `std`.
The context-switch counter reads `/proc/thread-self/status` and reports `n/a`
elsewhere; `chrt` is used only for the optional SCHED_FIFO rows.

Copy the entire audio-graph research directory to a standalone scratch location outside the application Cargo workspace before running these commands. This preserves the archived outputs and avoids workspace membership conflicts.

```sh
cd prototype
cargo test --release            # unit tests, small versions of every family, every mutant detected
cargo run --release --bin verify -- 40 ../results          # ~2 min on 4 vCPUs
cargo run --release --bin bench  -- full ../results        # ~4.5 min; timings are machine-specific
cargo run --release --bin bench  -- dispatch ../results
cargo run --release --bin transitions -- ../results
cargo run --release --bin numerics -- ../results
```

| output | produced by | deterministic? |
|---|---|---|
| `results/verification.md`, `.json` | `verify` | yes, except the two concurrency families (X), whose edit timing depends on thread scheduling; their pass/fail result was stable across runs |
| `results/transitions.md`, `.csv` | `transitions` | yes (bit-exact) |
| `results/numerics.md` | `numerics` | the serial rows yes; parallel M18 rows by design no |
| `results/bench.md`, `.csv`, `dispatch.md` | `bench` | no: timings |

All generated cases are reproducible from their seeds (`src/gen.rs` uses its
own SplitMix64 generator). Seeds are fixed in `src/harness.rs` per family
(e.g. family C uses seeds 2000 + i).

To try one defective variant on its own, for example from a test:

```rust
use agx::{faults::Faults, harness::*, scenario::RunOpts};
let o = RunOpts { faults: Faults::RESET_STATE_ON_SWAP, ..base_opts() };
for f in all_families(10, &o) { println!("{} {}/{}", f.name, f.failures, f.cases); }
```

The full list of fault flags is `Faults::TABLE` in `src/faults.rs`.
