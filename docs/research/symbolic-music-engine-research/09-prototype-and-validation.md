# 09 · Executable proof of concept and validation (experiments E4 and E5)

The prototype is a standalone Rust crate (`prototype/`, about 6,000 lines including experiments and tests, dependencies `serde`, `serde_json`, `midly`). It does not import or modify the MIDI Voice Separator repository. It implements the five layers of chapter 05 and the operations of chapter 08, and every claim below can be regenerated with the commands at the end.

## 9.1 Map of the crate

| Module | Role |
|---|---|
| `theory.rs` | vocabulary: spellings, keys, degrees, chord qualities, Roman numerals, functions |
| `model.rs` | observations: notes with stable ids, score and performance time, parts, meter, tempo, revisions, reversible change sets, MIDI export |
| `corpus.rs` | the eight original passages, 15 controlled transformations, oracle signatures from the specification |
| `analysis.rs` | pure algorithms: Krumhansl–Kessler key profiles with Viterbi smoothing, DP chord segmentation, spelling convention, reduction, geometric matching |
| `engine.rs` | the unified claim store and providers; assertions; `explain` |
| `views.rs` | 19 analytical representations and their equivalence relations |
| `query.rs`, `independent.rs` | composed predicates on claims; the separate-tools comparison |
| `invariants.rs` | declared invariants and the independent validator |
| `ops.rs` | operations returning proposals, questions or infeasibility; the session (preview, accept, reject, undo, redo) |
| `incremental.rs` | dependency-scoped recomputation (chapter 10) |
| `api.rs` | the proposed host-independent facade (chapter 11), implemented over the prototype |

## 9.2 Demonstrations (`results/operations/operations.md`)

### A. Motif-level: diatonic transposition (P1, bar 1: E F G C G)

- One proposal: E→F, F→G, G→A, C→D, G→A "in C major (preferred key claim)". 7/7 declared invariants hold. It relied on the key claim and five degree claims, and it lists 13 claims about the touched notes that may no longer hold.
- **Preview** re-analyses a copy: the chord on beats 1–4 changes from C to C followed by Am7 on beat 4, the I numeral splits, and an ornament relation moves. The musician sees these consequences before accepting.
- **Accept → undo** restores every note exactly; **redo** reproduces the accepted state.
- **Provenance**: `explain` prints the chain from the phrase claim down to the key and chord claims (chapter 05).
- **Contradictory requirement**: adding "chromatic intervals preserved" makes the request infeasible: "intervals changed [1, 2, 5, −5] → [2, 2, 5, −5]". Nothing is relaxed.
- **Chromatic notes** (P3, bar 4: C B G#): with no policy the engine asks; *keep alteration* gives D C A#; *use the diatonic note* gives D C A.
- **The key decides the result** (P6, bar 3: D Eb F G). The engine reads the passage in F major; it was written in Bb major. Under Bb the step gives Eb F G A; under F it gives E Fb G A. Both proposals are valid; only the musician knows which key was meant.
- **Stale proposals**: after the musician asserts A minor, accepting an earlier C-major proposal is refused ("computed in C major, but the effective key at tick 0 is now A minor"). After another proposal changed the same notes, accepting is refused ("note 1 changed since the proposal was made").

### B. Harmonic: revoicing under constraints (P1, block chords)

- Two ranked proposals, 13/13 invariants hold each (melody and bass unchanged, chord tones only, range, no unison overlap, no parallel fifths or octaves with the bass). Re-analysis of the preview finds the same harmony (0 chord claims lost or gained).
- One accompaniment note pinned: still two proposals; the pinned note keeps its pitch.
- Range E3 and above: **infeasible**, with the reason: at the last bar the melody is on C4, so a C chord would have to fit between E3 and B3.
- Range 60–62: infeasible at every attack, each listed.
- Broken-chord accompaniment (P4): the engine **asks**, because revoicing an arpeggio changes the figure.

### C. Rhythmic

- **Clarification** of the P7 melody played with deviations of up to ±26 ticks: two proposals (sixteenths, eighth triplets), because both grids fitted within tolerance; all 5 invariants hold. After accepting the first, the **performed MIDI is byte-identical** and every score onset is on the sixteenth grid.
- Four notes played at ticks 0, 140, 300, 470: sixteenth reading 0, 120, 360, 480; triplet reading 0, 160, 320, 480. Both offered.
- **Augmentation ×2** of bar 1: refusing collisions → question (3 later notes overlap); shifting later material → proposal (13 notes change, declared); shifting but requiring the phrase length → **infeasible** ("span end moved 7200 → 7680"). Diminution ×½ and scaling by ⅔ succeed.

### D. Overlapping structures (an original scale-run passage in G major)

- The figure "two rising steps in eighths" occurs **6 times** in two bars; **6 notes** belong to more than one occurrence. Each shared note carries 6–7 claims (key, chord, numeral, degree, skeleton or ornament, and two or three occurrences).
- Default policy: the engine **asks**. *Union*: 10 notes move once each. *Skip overlapping*: 2 of 6 occurrences kept, 6 notes move. Preview lists the claims on the moved notes and the harmony and phrase claims that re-analysis changes.

## 9.3 Validation across the corpus (`results/validation/validation.md`)

Eight passages × four versions (original, modal mutation, transposition, texture change), bar by bar. "Round trip" means applying the operation and then its musical inverse (−k steps, ×½, revoicing again, re-quantising) as a *new* request; "undo" means applying the stored inverse change set.

| operation | runs | proposals | invariant failures | round trip returns the original | undo returns the original | other |
|---|---|---|---|---|---|---|
| augment ×2 then diminish ×1/2 (shift later material) | 124 | 124 | 0 | 4 | 124 |  |
| diatonic transpose ±1 (KeepAlteration) | 124 | 124 | 0 | 124 | 124 |  |
| diatonic transpose ±1 (Snap) | 124 | 124 | 0 | 106 | 124 | not invertible: 18 |
| diatonic transpose ±2 (KeepAlteration) | 124 | 124 | 0 | 124 | 124 |  |
| diatonic transpose ±2 (Snap) | 124 | 124 | 0 | 106 | 124 | not invertible: 18 |
| diatonic transpose ±3 (KeepAlteration) | 124 | 124 | 0 | 124 | 124 |  |
| diatonic transpose ±3 (Snap) | 124 | 124 | 0 | 106 | 124 | not invertible: 18 |
| revoice (whole passage) | 32 | 15 | 0 | 0 | 15 | accompaniment harmony re-analysed identically: 14; infeasible: 2; needs input: 15 |
| rhythmic clarification (±30 tick deviations) | 96 | 96 | 0 | 96 | 96 | performed MIDI byte-identical: 96; score onsets equal the composed rhythm: 96 |


Findings [measured]:

1. **Declared invariants held in every run**: 0 failures over 979 proposals from 996 requests across five operation types. The validator is independent of the operations (it recomputes intervals, steps, ratios, chord membership, parallels and performed onsets from the before and after scores).
2. **Undo is exact in every run** (979/979), because change sets carry full before-states.
3. **Diatonic transposition is invertible with *keep alteration*** (372/372 round trips) and **not with *snap*** (318/372; the 54 failures are the bars that contain chromatic notes). This is the expected many-to-one behaviour and is why *snap* is never the default.
4. **Augmentation followed by diminution is not an inverse** when collisions shifted later material (4/124 returned the original). The inverse of an operation with side effects is its stored change set, not its musical opposite.
5. **Revoicing is many-to-one** (0/15 round trips), as expected. Of 32 passages it produced proposals for 15, asked for 15 (broken-chord textures) and found 2 infeasible under the "below the melody" constraint; in 14 of the 15 the accompaniment harmony re-analysed identically.
6. **Clarification preserved the performance in every run** (96/96 byte-identical performed MIDI) and recovered the composed rhythm from ±30-tick deviations in every run.

Unit and integration tests (`cargo test --release`) cover spelling and numerals, realisation of every transformation, transposition round trips with exact undo, stale proposal refusal, and incremental–full agreement.

## 9.4 What the prototype shows about the architecture

- **Different operations reuse the same layers.** Diatonic transposition, family transposition and the degree views share key and degree claims; revoicing and the accompaniment views share accompaniment chord claims; clarification and rhythm views share the meter map. Each new operation added a module, not a new representation.
- **Provenance is cheap when claims name their inputs.** Every proposal lists what it relied on and what it affects; staleness detection uses the same record.
- **Explicit forks replace hidden heuristics.** Six distinct `NeedsInput` cases and five `Infeasible` cases arose naturally from the operations; each corresponds to a decision that conventional editors make silently.
- **What it does not show.** The prototype has not been used by musicians; its analyses are simple (template harmony, profile keys) and were developed on the same corpus they are tested on; and operations act on one passage at a time in a small claim store.

## Reproduce

```bash
cd prototype
cargo run --release --bin exp_ops         # demonstrations → results/operations/
cargo run --release --bin exp_validation  # corpus-wide validation → results/validation/
cargo test --release
```
