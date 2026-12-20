# 12 · Repository-specific recommendations

Section 9 of the brief. The repository `EXAMPLE_USER/midi-voice-separator` was read, not modified: branch `feat/e1-interactive-part-extraction` at `ad856d3` (the newest branch on 2026-12-20), plus `main` at `ba986fb`. Nothing was built, committed or pushed. Statements about the code are from reading it; statements about benefit are from this study's experiments, labelled as such.

## 12.1 What already supports the broader vision

| Component | Where | What it already is in this study's terms |
|---|---|---|
| **M2 timeline** | `crates/voice-engine/src/midi/timeline/mod.rs` | an immutable observation snapshot: events sorted into canonical order, an id → index map, onset groups, sounding pitch-class counts, metric positions with reduced phases, an interval structure for active notes. Explicitly "document-local" and assignment-independent. |
| **Sparse successor graph** | `timeline/successors.rs` | a voice-leading relation with typed routes and bounded degree: a provider of "which note may follow which" claims |
| **Timing observations** | `timeline/observations.rs` | timing hypotheses classified Strict / Plausible / Ambiguous / Incompatible: alternatives with explicit uncertainty |
| **M3 figures** | `midi/figures/` | occurrence claims (notes, offset, transposition, paired correspondences) with rejection reasons and competing readings (`Reading`, `Rejection`) |
| **M4 harmony** | `midi/harmony/` | key centres with ranked alternatives and an `ambiguous` flag; chord segments whose candidates carry support, contrary and missing evidence and alternatives; functions; resolutions; modulations; and `witnesses_in`, which returns the notes behind a chord segment |
| **M4.5 analysis lab** | `crates/voice-engine/src/analysis/` | a host-independent request/report boundary with a columnar snapshot, request ids, bounded concurrency, deadlines and cancellation between phases |
| **E1 part extraction** | `docs/part-extraction.md`, `src/domain/midi/partExtraction*` | musician assertions of part ownership ("extraction changes who owns a note, never when it plays"), with whole-gesture undo |
| **Editor commands and history** | `src/app/editor/editorCommand.ts`, `src/app/editorHistory.ts` | an explicit command vocabulary (`assignNotes`, `transposeNotes`, `moveNotes`, …), snapshot-based undo with structural sharing, assignment provenance |

In short: the repository already separates observations (M2) from hypotheses (M3, M4), keeps alternatives and evidence in M4, and has a host boundary (M4.5). What it lacks is a **shared, persistent, note-addressed claim layer** that these modules write to and that queries and operations read.

## 12.2 What would need meaningful redesign

1. **Results address canonical indices of one snapshot.** M3 occurrences and M4 witnesses refer to positions in the M2 order; M4.5 maps them back to request positions. That works for read-only reports, but an edit changes the order. Claims that must survive edits (or be compared across revisions) need stable note ids. *Change*: emit note ids in reports alongside indices. *Evidence*: operations and stale detection in chapter 09 depend on ids.
2. **No persistent store or dependency record.** Each analysis is recomputed for the whole document. *Change*: wrap outputs as claims with provider version, inputs and revision, starting read-only. *Evidence*: chapter 10's exact incremental update needs to know what each result depends on.
3. **No pitch spelling or scale degrees.** M4 decides keys and chord roots by pitch class. Diatonic operations and the tonal views need degrees under a key, and spelling when the source has it. *Evidence*: written spelling removed every diatonic-step error (chapter 06); diatonic transposition depends on degree under the effective key (chapter 09).
4. **Alternatives stop at the module that computed them.** M4 ranks key and chord alternatives, but nothing downstream can ask "is there any plausible reading in which…". *Evidence*: robust negation with alternatives and assertions raised composed-query precision from 37% to 85% (chapter 07).
5. **Edit semantics live in TypeScript; analysis lives in Rust.** Semantic operations need both: analysis to decide, the editor to apply. *Change*: Rust returns proposals as data (note edits with before-states, invariants, provenance); TypeScript applies an accepted proposal as one new command kind (for example `applyProposal`) through the existing history, refusing it if any before-state differs. This keeps the editor's undo model and avoids moving editing into Rust.

## 12.3 What should remain specialised to voice separation

- `voice_assignment.rs` (Global beam search), `path_cover/` (M5B exact covers and timing-consistent covers), `assignment_metric.rs` and the separation baselines. They are *consumers* of observations and claims (they could read key and chord claims as features) and *producers* of one claim type: voice identities, with alternatives. They should not become the general engine.
- `content_matching.rs` and the cross-import diffing and round-trip verification code: document-comparison infrastructure, valuable but orthogonal.
- E1's ownership model: keep as is; it is the musician-assertion layer for parts.

## 12.4 Abstractions that would be premature

- A general `Provider` trait over every existing module *now*. Introduce it when the second provider (after a spelling/degree provider) needs the same scheduling.
- A probabilistic knowledge graph or belief propagation core (chapter 04: global updates, uncheckable numbers).
- A general constraint solver. The revoicing search in the prototype is 150 lines; build specific searches until two operations need the same solver.
- Splitting `voice-engine` into several crates before a second host exists.
- Reharmonisation and phrase-level operations before harmony and phrase claims are reliable (chapter 06: harmony is the weakest layer).

## 12.5 Can M2–M4 become reusable providers?

Yes, without replacement [argued from reading the code; consistent with the prototype]:

| Module | As a provider | Needed change |
|---|---|---|
| M2 timeline | observation index (not a claim provider) | expose note ids next to canonical indices |
| Successor graph | "possible continuation" claims for voice-leading queries | none beyond ids |
| Timing observations | grid/timing alternative claims (input to rhythmic clarification) | ids; reuse its Strict/Plausible/Ambiguous classes as claim alternatives |
| M3 figures | motif occurrence claims (with transposition and pairs) | ids; keep `Reading` and `Rejection` as alternatives and evidence |
| M4 harmony | key, chord, function and resolution claims with alternatives | ids via `witnesses_in`; a version number; downstream access to alternatives |
| Voice separation (Global, M5B) | voice-identity claims with alternatives | treat output as inference; E1 assignments as assertions that outrank it |

## 12.6 A staged plan that preserves production behaviour

Each stage is gated by evidence; none changes existing outputs.

| Stage | Change | Gate (evidence required before the next stage) |
|---|---|---|
| S1 | M4.5 reports carry note ids and a provider version | report snapshots identical except for the new fields |
| S2 | Adapter that turns M2/M3/M4 outputs into claims in a read-only store, indexed by provider, note and span | same reports produced from the store; store size and build time measured on the real fixtures |
| S3 | Spelling and degree provider (written spelling when imported from notation; convention otherwise) | agreement with music21 spelling on the fixtures; diatonic-step equivalence matches chapter 06 |
| S4 | One semantic operation end to end: diatonic transposition of a selection, as a Rust proposal applied by a new TypeScript command | invariants validated; undo exact; 3–5 musicians try it on their own material and say whether the stated key and the chromatic question make sense |
| S5 | Bar-local incremental harmony and key evidence with a global Viterbi re-run | incremental equals full on recorded edit sessions (chapter 10 method) |
| S6 | Composed queries in V3's E2 search: robust negation and key assertions in the UI | precision on real annotated material (JKU-PDD stays development-only; see V3) |
| S7 | Only now: extract `music-core`/`music-analysis`/`music-edit` modules into crates, if a second host (browser editor or DAW plug-in) exists | two hosts compile against the same API |

## 12.7 Coordination with the other research

- **V3 (pattern matching)** is the baseline: its geometric matcher is the anchor for surface similarity; this study adds the tonal, harmonic and structural views and composed predicates on top. V3's R6 ("Same harmony" mode) is supported, with the caution from chapter 07 that harmonic predicates need asserted or confirmed keys to be precise.
- **V4 (transcription repair, running separately)** was not read or duplicated. If V4 proposes corrections, the proposal format here (change set with before-states, declared invariants, provenance, questions when ambiguous) is a candidate format for them; that is a suggestion, not a dependency.
- **E1** destination tracks remain the acceptance path for part-related proposals, as V3 recommended.
