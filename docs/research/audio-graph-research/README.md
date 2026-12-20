# Transactional, verifiable real-time audio graph execution

An independent study with a standalone Rust research prototype. Built only
from public documentation, appropriately licensed public source code (read,
not copied), the literature, and original code. Start with
`01-executive-summary.md`.

## Contents

| file | content |
|---|---|
| `01-executive-summary.md` | question, answer, findings, limits |
| `02-literature-and-implementations.md` | annotated review: CLAP, VST3, LV2, JUCE, Tracktion, Ardour, PipeWire, JACK2, FunDSP, Firewheel, basedrop, rtrb, literature; each claim marked source-inspected, document-inspected or cited |
| `03-semantics.md` | normative semantics: graph, feedback rule, numbers, parameters, processors, compensation, transitions, edits and state survival |
| `04-reference-interpreter.md` | the reference interpreter and what keeps it independent |
| `05-graph-compilation.md` | compiler passes; which transformations preserve semantics |
| `06-transactions-and-state.md` | control/data plane, publication and reclamation, alternatives compared, Rust specifics, concurrency control, state-preservation policy |
| `07-latency-compensation.md` | compensation objective and limits, three implementations, impulse verification, transition policies measured |
| `08-parallel-execution.md` | parallel executor, determinism, scaling, real-time caveats |
| `09-verification.md` | test families, mutation matrix, what it shows, limits |
| `10-performance-methodology.md` | measurement methodology and results |
| `11-failure-cases-and-roadmap.md` | unresolved problems, which guarantees hold under which assumptions, staged roadmap |
| `12-architecture-diagrams.md` | Mermaid and text diagrams |
| `SOURCES.md` | repositories inspected, commits, licences |
| `REPRODUCE.md` | how to rerun everything |
| `results/` | `verification.md/.json`, `bench.md/.csv`, `dispatch.md`, `transitions.md/.csv`, `numerics.md` |
| `prototype/` | the Rust crate `agx` (no dependencies) |

## Prototype map (`prototype/src`)

| module | role |
|---|---|
| `model.rs` | graph document, operations, transactions, validation, edit sugar (move insert, tail policies) |
| `spec.rs` | configuration and the definitional source functions |
| `latency.rs` | compensation: path enumeration, DP, incremental |
| `reference.rs` | reference interpreter |
| `plan.rs` | plan structures and compiler |
| `exec.rs` | real-time executor: adoption, block splitting, kernels |
| `parallel.rs` | worker pool (dependency counting, levels) |
| `control.rs` | controller: conflicts, validation, publication, reclamation |
| `spsc.rs` | bounded wait-free single-producer single-consumer queue |
| `rtcheck.rs` | counting allocator and context-switch reader |
| `gen.rs`, `harness.rs`, `scenario.rs` | generators, verification families, runners |
| `faults.rs` | the deliberately defective variants |
| `workload.rs` | benchmark sessions |
| `bin/verify.rs`, `bin/bench.rs`, `bin/transitions.rs`, `bin/numerics.rs` | experiments |

## Which experiments were executed

Every result file in `results/` was produced by the binaries above on
2026-12-20 in a 4-vCPU Linux VM. Nothing was run on audio hardware. No
external repository was modified, nothing was pushed, merged or deployed,
and no one was contacted.
