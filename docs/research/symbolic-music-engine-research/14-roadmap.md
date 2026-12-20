# 14 · Staged development roadmap

The roadmap is ordered so that each stage produces something a musician can use or a measurement that decides the next stage. It assumes the repository plan in chapter 12 (S1–S7) and adds the research and evaluation work around it. Durations are deliberately not estimated.

## Phase 0 — Decide on the foundations (no product code)

| Step | Output | Decision it enables |
|---|---|---|
| 0.1 | Adopt the three-kinds-of-fact policy (observation, assertion, inference) and the stable-note-id rule | every later stage stores facts with their origin |
| 0.2 | Fix the claim vocabulary for the first providers: key, chord, numeral, degree, occurrence, voice identity | adapter work in S1–S2 has a target |
| 0.3 | Choose the persistence rule: save observations, assertions, accepted edits; recompute claims | session format change can be designed once |

## Phase 1 — A shared claim layer under existing analysis (repository S1–S3)

- Note ids in M4.5 reports; provider versions.
- Read-only claim store with indices (provider, note, span) built from M2/M3/M4 outputs; reports produced from it are identical.
- New spelling and degree provider; cross-checked against music21 on the repository fixtures (cheap; music21 is BSD-licensed and needs only to be run offline as a test oracle).
- **Exit criterion**: store build time and size on the real fixtures within interactive budgets (chapter 10 suggests one claim per note; target under 50 ms for a typical file).

## Phase 2 — One semantic operation, end to end (repository S4)

- Diatonic transposition of a selection as a Rust proposal: stated key, chromatic question, preview of harmony consequences, exact undo, stale refusal.
- **Musician check** (5 people, their own material): Do they understand the stated key? Do they want the chromatic question or a remembered default? Is the preview of harmony consequences useful or noise?
- **Exit criterion**: participants accept proposals without needing to undo and redo manually; the key statement is understood.

## Phase 3 — Interpretations musicians can correct (D3 inspector)

- Key and chord readings with alternatives and evidence; confirm or correct a key region; the correction becomes an assertion every query and operation sees.
- **Measurement**: repeat chapter 07's composed queries on real annotated material (development-only material, never redistributed) with and without a few confirmed key regions.

## Phase 4 — The two demonstration applications (D1, D2)

- Motif workbench: grouped relations (exact, transposed, diatonic, rhythmic variant, contour), chance estimates and abstention, overlap policy, family transformation.
- Revoicing assistant: range, pinned notes, two ranked voicings, parallels check, broken-chord question.
- **Falsification test** (chapter 13): neither host interprets claim bodies directly or re-derives analysis.

## Phase 5 — Incremental and background analysis (repository S5)

- Bar-local harmony and key evidence recomputed synchronously; global key decision re-run; background layers carry revisions and are discarded when stale.
- **Measurement**: record real editing sessions (anonymised timings only) and replay them, checking incremental = full on every edit, as chapter 10 did synthetically.

## Phase 6 — Second host and packaging (repository S7)

- Only when a second host exists (browser editor or DAW plug-in): split modules into crates; publish a versioned JSON or columnar wire format; WebAssembly adapter.

## Research tracks running alongside

| Track | Question | First experiment |
|---|---|---|
| R1 | Can harmony claims survive texture and ornamentation? | figure-aware segmentation that uses the figure's period *and* allows faster harmonic rhythm when non-chord-tone evidence is weak (the naive version failed, chapter 06) |
| R2 | How should "different" be defined in composed queries? | user study: show "certainly different" and "possibly different" groups; measure which musicians trust |
| R3 | Which equivalences do musicians actually use? | card-sort or think-aloud with the corpus pairs: which pairs do composers call "the same idea"? |
| R4 | Non-functional and modal music | add a modal-centre provider and a pitch-class-set provider; rerun chapter 06 on modal and post-tonal passages |
| R5 | Phrase claims | combine cadence, rest and grouping-preference evidence [B25, B42]; evaluate against annotated phrase boundaries |
| R6 | Cost at scale | indexed claim store; persistent snapshots; measure on 50k–100k-note files |
