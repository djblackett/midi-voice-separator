# Reproducing the results

Requirements: Rust 1.80 or later (tested with 1.97.0), internet access once to fetch `serde`, `serde_json` and `midly` from crates.io. Optional: Node 18+ and the `wasm32-unknown-unknown` target for the WebAssembly measurement.

```bash
cd prototype
cargo test --release                              # unit and integration tests
cargo run --release --bin export_corpus           # ../corpus/ (MIDI + JSON specs)
cargo run --release --bin exp_equivalence         # E1 → ../results/equivalence/   (< 1 s)
cargo run --release --bin exp_queries             # E2/E3 → ../results/queries/    (~30 s)
cargo run --release --bin exp_ops                 # E4 → ../results/operations/
cargo run --release --bin exp_validation          # E5 → ../results/validation/    (~10 s)
cargo run --release --bin exp_incremental         # E6 → ../results/incremental/   (~1 min)
cargo run --release --bin export_schemas          # ../results/schemas/
cargo run --release --bin exp_native_probe        # native half of the interop probe
cargo run --release --example inspect 0           # chords and keys of passage P1 under every transformation

# WebAssembly (optional)
rustup target add wasm32-unknown-unknown
cd wasm-probe && cargo build --release --target wasm32-unknown-unknown
node run.mjs ../target/wasm32-unknown-unknown/release/sme_wasm_probe.wasm   # adjust to your CARGO_TARGET_DIR
```

All experiments are deterministic (fixed seeds, no clocks in the library). Timings vary with the machine; every other number should reproduce exactly. Measured on a 4-core cloud container, release build.
