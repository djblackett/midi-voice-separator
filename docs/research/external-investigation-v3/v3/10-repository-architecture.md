# V3 · Repository-specific architecture recommendations

Read at `feat/t2-timing-consistent-cover` @ `c3e2167` (2026-12-19 18:47 −0400). Branches present:
main, prep/offline-browser-baseline, docs/structure-aware-separation, feat/separation-baselines,
feat/m2-musical-timeline, feat/m3-musical-figures, feat/m4-harmonic-analysis, feat/m4-5-analysis-lab,
feat/real-music-contested-links, feat/transcription-robustness, feat/m5b-exact-path-cover,
feat/t2-timing-consistent-cover, feat/session-and-shortcuts, and (appearing during this investigation)
**feat/e1-interactive-part-extraction @ `ad856d3`** (2026-12-19 20:31 −0400), which was read but not
touched or run.

## E1 as published (read-only inspection at ad856d3)

- **Destination tracks are a separate layer from voices** (`src/domain/midi/partExtraction.ts`): tracks
  start empty, may be polyphonic, and hold only what the musician confirmed. Voices remain the separator's
  hypothesis.
- **Ownership is a function** (`noteOwnership.ts`): note id → track id, copy-on-write buckets, at most one
  owner per note, absence = unassigned. Every gesture is one `assignNotes` command and one undo step.
  Session format 3 stores it; *Export parts* writes one MIDI track per destination.
- **No note content is held**, so no extraction command can retime or alter a note.
- E1's own guide proposes keeping **suggestions out of `ExtractionState`** in a temporary layer until
  accepted, and accepting a suggestion as an ordinary `assignNotes` command. V3 adopts both.
- E1's guide uses "E2" for *continuation suggestions*; in the V3 brief that is E4, and E2 is pattern search.
  The designs below fit either numbering.

Consequences for E2–E5 [inferred]: an accepted search result or completion = `assignNotes`; a rejection,
"same identity" link or "reviewed" mark needs a small constraint record beside `ExtractionState` (not inside
ownership, which must keep meaning "confirmed"). Confirmed ownership (`noteIdsOwnedBy`) is exactly the anchor
set P1/P2 assumed, and E1's tracks already allow the polyphonic destinations P3 studied.

## Reusable capabilities

| Capability | Where | Reuse for |
| --- | --- | --- |
| M2 `Timeline`: canonical events (`id, start, end, pitch, velocity, channel, track`), onsets, `pitch_events(pitch)`, `active(tick)`, `position(tick)` meter positions, `occupancy` | `crates/voice-engine/src/midi/timeline/mod.rs` | the only input to E2's index; assignment-independent, content-keyed |
| T1 observation `View`: physical and beat-relative boundaries, five rhythmic `alternatives` per boundary (free + grids 2/3/4/6), compatibility policies | `midi/timeline/observations.rs` | timing-tolerant indexing (index each note under its readings) |
| M3 figures: recurrence strands, interval/IOI keys, correspondence pairs, cycles | `midi/figures/` | prior art and tests for E2's keys; occurrence DTO shape (pairs from the first statement) |
| M4 harmony: chord spans, roots, local centres | `midi/harmony/` | *Same harmony* mode; diatonic mapping |
| M4.5 laboratory: immutable content-bound snapshot, stale-result rejection, bounded execution, transport | `src/features/analysis-lab`, `operations/analysis.rs` | the transport pattern for search requests and results |
| M5B / T2 path covers with `required` / `forbidden` pairs, birth price, chain bounds, joint timing feasibility | `path_cover/` | E5 comparator; must/cannot-link constraints |
| Global / Contig / Greedy separators with locks | `midi/voice_assignment.rs` (engine) | E5 solver (with scoped locks) |
| Scoped re-solve, assignment and range rules, repeat groups, selection ladder, review queue, disagreement map | `src/domain/midi/*`, `src/features/piano-roll/*` | E3/E5 UI flows |

## Boundaries

```text
voice-engine (Rust, host-independent)
  midi::search            NEW (E2)  index + matcher + calibration, pure functions over &Timeline
  midi::timeline          M2/T1     unchanged
  path_cover, separators  M5B/T2    unchanged; E5 adds a constraint adapter, not a new solver
operations::search        NEW       request/response DTOs, cancellation, budgets (like operations::analysis)
src/domain/midi/search*   NEW (E3)  suggestion layer (outside ExtractionState), accept = assignNotes, reject log
src/features/piano-roll   E3        ghosts, correspondence lines, keyboard review
```

E2 must not read voices, labels, tracks or editor state (same contract as M2–M4), so that results do not
change when assignments change, and a DAW host can call it.

## Data structures (E2)

```rust
pub struct SearchIndex {            // built once per Timeline (document revision)
    document: String,               // content key of the timeline
    by_pitch: Vec<Vec<(u64, u32)>>, // pitch -> sorted (onset tick, event index)
    pairs: HashMap<(i8, i32), Vec<u32>>,      // (Δpitch, Δonset bin) -> first event index
    triplets: Option<HashMap<(i8, i8, i8), Vec<(u32, u32)>>>, // built lazily for Mode::AnySpeed
    bin_ticks: u64,                 // ε in ticks (from PPQ)
    fan: u8,                        // next-onset fan-out per note (6)
}

pub enum Mode { Exact, Transposed, Similar, SameRhythm, SameHarmony, AnySpeed, Inverted, Backwards }

pub struct Query { notes: Vec<u32>, mode: Mode, min_matched: Ratio, tolerance_ticks: u64,
                   calibrate: bool, limit: usize, budget: Budget }

pub struct Occurrence {
    notes: Vec<u32>,                      // text event indices, canonical order
    pairs: Vec<(u32, u32)>,               // (query event, text event)
    unmatched_query: Vec<u32>,
    extras_in_span: u32,
    shift_ticks: i64, transpose: i8, scale: Option<Ratio>,
    timing_error_ticks: u32,              // mean absolute
    chance: Option<Chance>,               // best null score, expected null hits
    tier: Tier,                           // Confident | Possible
}
pub struct Chance { best_null: Score, expected_hits: Ratio, nulls: u8, seed: u64 }
```

Determinism: integer ticks, canonical tie-breaks by event index, seeded shuffles (seed from document key
and query), so a query on the same revision always returns the same result. Indices refer to one timeline
revision only; results carry the document key and are rejected when stale (as M4.5 does).

## API (operations layer)

```rust
pub fn search_similar(req: SearchRequestDto) -> Result<SearchResultDto, AppError>; // cancellable by id
pub fn cancel_search(request_id: &str) -> bool;
```

`SearchRequestDto { request_id, document_key, note_ids, mode, tolerance, min_matched, calibrate, limit }`;
`SearchResultDto { document_key, occurrences: [OccurrenceDto { note_ids, pairs, transform, matched,
total, extras, timing_error_ms, chance, tier }], abstained: Option<Reason>, diagnostics }`.
`Reason::TooShort | NotDistinctive | Budget`.

## Evaluation criteria and gates for E2

| Gate | Material | Target |
| --- | --- | --- |
| Correctness | unit cases: exact, transposed, ornament, missing, octave, stretto, unison, decoy, too-short; PPQ rescale and input shuffle invariance | exact expected results |
| Parity | Python prototype in this archive on Q1 seeds | same occurrences and pairs on M2/M3/M5 for ≥ 99% of cases (ties excepted) |
| Precision | Q1 dense (8 voices + filler), Similar + calibrate | ≥ 95% precision at ≥ 75% recall |
| Real material | JKU-PDD motifs (exposed development) | ≥ 90% precision; report recall |
| Robustness | Q3 moderate combined | ≥ 95% precision |
| Latency | 2,000-note piece, 8–20 note query | ≤ 50 ms calibrated, ≤ 5 ms uncalibrated on a laptop |
| Purity | results independent of assignments, labels, UI | identical output after arbitrary relabelling |

These are provisional development targets; any confirmatory claim needs new held-out material, per the
repository's evaluation policy.
