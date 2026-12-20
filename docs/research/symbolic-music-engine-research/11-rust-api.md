# 11 · Proposed host-independent Rust API

Section 8 of the brief. The proposal is written as compiling Rust in `prototype/src/api.rs` and implemented over the prototype by the `Prototype` adapter, so its types are checked against working code. Example wire documents are in `results/schemas/`.

## 11.1 What the engine exposes

| Surface | Types (prototype) | Notes |
|---|---|---|
| Canonical observations | `Snapshot { revision, score: Arc<Score> }`, `Note`, `ChangeSet` | immutable, revisioned; change sets carry before-states |
| Analytical claims and evidence | `Claim`, `ClaimView` (`claims_of`, `claims_on`, `effective`) | claims name notes, inputs, provider, version, origin, alternatives |
| User assertions | `Assertion` (key span, phrase end; extensible to part roles, motifs) | assertions are claims with `Origin::Asserted` |
| Providers | `trait Provider { name, version, inputs, locality, run }` | pure; locality drives scheduling (chapter 10) |
| Query interface | `QueryRequest { revision, selection, predicate }`, `Predicate`, `QueryResult::{Hits, Abstain}` | `Not` only inside `And`, with `robust`; every result carries `chance_hits` |
| Transformation requests | `Request { base_revision, transform, require }`, `TransformRequest` | every former heuristic is a field: key, chromatic policy, collision policy, overlap policy, grid |
| Proposed edit transactions | `Outcome::{Proposals, NeedsInput, Infeasible}`, `Proposal` | proposals are data; the host decides when to preview or accept |
| Constraint validation | `Invariant`, `RequiredInvariant` | the validator is independent of the operation |
| Provenance | `Proposal::{provenance, keys_used, affects}`, `MusicEngine::explain` | stale detection uses the same record |

```rust
pub trait MusicEngine {
    fn snapshot(&self) -> Snapshot;
    fn apply(&mut self, base_revision: u64, changes: &ChangeSet) -> Result<u64, String>;
    fn assert(&mut self, a: Assertion) -> u64;
    fn query(&self, q: &QueryRequest) -> QueryResult;
    fn propose(&self, r: &Request) -> Outcome;
    fn explain(&self, claim: u32) -> Vec<String>;
}

pub trait Provider: Send + Sync {
    fn name(&self) -> &'static str;
    fn version(&self) -> u16;
    fn inputs(&self) -> &'static [&'static str];
    fn locality(&self) -> Locality;            // BarLocal | Window { bars } | Global
    fn run(&self, snap: &Snapshot, region: Region, claims: &dyn ClaimView) -> Vec<ClaimDraft>;
}

pub trait Host {
    fn analysis_ready(&self, revision: u64);   // never called for a stale revision
}
```

## 11.2 What stays in hosts

Audio playback and the DAW audio graph; piano-roll and notation rendering; file and session management; undo-history *presentation* (the engine supplies exact inverses, the host decides how history is shown and grouped into gestures); device input and gesture interpretation; threads, timers and cancellation tokens; when to show background results. The prototype library uses no clocks, threads or files and compiles unchanged to WebAssembly (chapter 10).

## 11.3 Design rules

1. **Ids, not indices, cross the boundary.** Hosts address notes by stable `NoteId`; internal canonical indices (as in the repository's M2 timeline) stay internal.
2. **Every request names its base revision.** Proposals for an old revision are refused if the notes they edit or the readings they used have changed; otherwise they may be rebased.
3. **No hidden choices.** Where an operation would need to guess (key, chromatic policy, overlap, collision, grid), the request has a field and the default is `Ask`.
4. **Infeasible is a result, not an error.** It carries reasons that name the invariant and the place.
5. **Claims are recomputable; assertions and edits are the document.** Persist observations, assertions and accepted change sets; recompute claims on load with the current provider versions, and report claims whose provider version changed.
6. **Results are deterministic.** The same snapshot, assertions and provider versions give the same claims on every host (claim counts were identical native and in WebAssembly).

## 11.4 Serialization and versioning

- Wire format: JSON via `serde`, externally tagged enums (see `results/schemas/*.json`). A request round-trips through JSON in `export_schemas`.
- `API_VERSION = (major, minor)`. Hosts refuse unknown majors; minors add optional fields with defaults (`#[serde(default)]`).
- Claim bodies are versioned by `provider` + `version`, not by the API version, so a better key finder can ship without an API change.
- For large snapshots across a process or WebAssembly boundary, a columnar note layout (parallel arrays of onset, duration, pitch, velocity, part, id) is preferable to an array of objects; the repository's M4.5 `MusicSnapshotDto` already does this and should be the model.

## 11.5 Packaging without premature splitting

Keep one crate with modules until two hosts use it:

```text
music-core        observations, ids, change sets, meter/tempo maps (no analysis)
music-theory      vocabulary (spelling, keys, chords, numerals) — pure, tiny
music-analysis    providers (key, harmony, degrees, reduction, figures …) behind the Provider trait
music-claims      claim store with indices, assertions, effective readings, dependency invalidation
music-query       predicate algebra, chance estimates
music-edit        operations, invariants, validator, proposals, session
music-wasm        thin wasm-bindgen adapter (host)
```

These are module boundaries first; split them into crates only when a second host (a browser editor or a DAW plug-in) needs a subset, or compile times demand it. Chapter 12 maps the repository's existing modules onto this layout.
