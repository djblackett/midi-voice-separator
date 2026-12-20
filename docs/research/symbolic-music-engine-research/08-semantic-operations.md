# 08 · Semantic musical editing operations

Section 4 of the brief. This chapter specifies operations that act on musical structure, chooses a subset for prototyping, and for each states its semantics, required context, preconditions, invariants, ambiguities, competing outcomes and the points where the musician must decide. Chapter 09 reports what the prototype did with them.

## 8.1 Selection

The brief asks for at least one motif-level, one harmonic or voice-leading, one rhythmically informed operation and one involving overlapping structures. The subset was chosen to stress *different* layers of the model, not to maximise features:

| Operation | Layer it stresses | Why it tests the architecture |
|---|---|---|
| **Diatonic transposition of a motif** | key claims, degrees, spelling | the result depends on an *interpretation*; it must use, record and expose that interpretation |
| **Revoicing under melodic and range constraints** | chord claims, part roles, constraint search | an edit that must keep a harmonic property and other parts fixed; feasibility is a real question |
| **Rhythmic clarification keeping expression** | meter, score vs performance time | two time bases; exact reversibility; grid ambiguity |
| **Rhythmic augmentation and diminution** | rhythm ratios, part-level collisions | an operation whose side effects reach notes outside the selection |
| **Transforming every occurrence of a figure** | occurrence claims that overlap, all claims on shared notes | overlapping structures; consequences across layers |

Deferred, with reasons, in §8.7.

## 8.2 Common contract

Every operation is a function `(snapshot, claims, request, required invariants) → Outcome`:

- `Proposals`: one or more complete `ChangeSet`s, ranked, each with **declared guarantees** (invariants the operation promises), **may-change** properties (what it intentionally alters), **provenance** (the claims and readings it used), **affects** (claims about touched notes that may no longer hold), and a **validation** report from an independent checker.
- `NeedsInput`: a fork where the outcomes differ musically and the engine has no basis to choose. The musician's answer becomes an explicit parameter of a new request; nothing is remembered implicitly.
- `Infeasible`: the request and its required invariants cannot all hold. The reasons name the invariant and the place. **Nothing is relaxed silently.**

Proposals are never applied by the operation. A session previews (applies to a copy and re-analyses, reporting which claims would disappear or appear), accepts (only if the edited notes' before-states and the readings the proposal used are still current), rejects, undoes and redoes (exact inverse change sets).

## 8.3 Diatonic transposition of a motif

**Semantics.** Move each selected note by *n* scale steps in a key *K*, so that the pattern of diatonic steps between the notes is unchanged. This is not a semitone translation: in C major, E–F–G up one step becomes F–G–A (intervals 1, 2 → 2, 2).

**Required context.** The key *K* at the selection (effective key claim: assertion if present, otherwise the preferred inference); each note's degree and alteration under *K* (from written spelling if observed, otherwise from the pitch-class convention).

**Preconditions.** A key covers the selection. Every note has a degree under *K*.

**Guarantees.** Onsets, durations, parts, meter and tempo unchanged; only the selected notes change; diatonic steps between the selected notes preserved under *K*.

**May change.** Pitches, chromatic intervals, the harmony of the span (and therefore numerals and cadences).

**Ambiguities and how they are handled.**

| Ambiguity | Handling |
|---|---|
| The key is ambiguous (close alternatives in the key claim) | two proposals, one per reading, ranked, each stating its key |
| The musician knows the key | `KeyChoice::This(key)` — an assertion scoped to this operation |
| Chromatic notes (G# in A minor, Eb in F major) | `Chromatic::Ask` returns a question; `KeepAlteration` moves the alteration with the note (invertible); `Snap` replaces it by the diatonic note (not invertible) |
| The selection crosses a key change | proposals use the effective key at each note; `keys_used` lists them |
| The musician also requires chromatic intervals preserved | infeasible unless *n* = 0 or the step happens to preserve them; reported with the first violated interval |

**Musician input required** when chromatic notes are present and no policy was given, and whenever the musician disagrees with the reading the proposal states.

## 8.4 Revoicing under melodic and range constraints

**Semantics.** Replace the pitches of accompaniment chord attacks by other tones of the same chord, keeping the melody and bass and minimising voice motion.

**Required context.** Accompaniment chord claims (scope: accompaniment); part roles (which part is melody, accompaniment, bass); the melody note sounding at each attack.

**Preconditions.** The accompaniment consists of simultaneities (more than half of its attacks have two or more notes). A chord claim covers each attack.

**Guarantees.** Melody, bass and pinned notes unchanged; accompaniment onsets and durations unchanged; only accompaniment notes change; every revoiced note is a tone of its chord; pitch range respected; no unison overlaps inside the part; optionally no parallel fifths or octaves between the lowest accompaniment voice and the bass.

**Search.** Per attack, all combinations of chord tones of the same cardinality inside the range and below the sounding melody note, containing the third and the root (or the root in the bass), with no gap above an octave; then a Viterbi pass that minimises total motion, forbids parallels if requested, and penalises leaving a chord unchanged. A second proposal is found by excluding the first solution's costliest choice.

**Ambiguities.** Many voicings satisfy the constraints; two ranked proposals are offered. Pinned notes keep their exact pitch. Seventh chords with three voices omit the fifth.

**Infeasibility** is reported per attack, with the chord and the available range (for example "no voicing of C with 3 voices fits between 52 and 59 at tick 5760": the melody note there is C4, so a C chord must fit between E3 and B3).

**Musician input required** when the accompaniment is a broken-chord figure: revoicing it changes the figure's note order, which is a different operation.

**Not invertible**: many voicings map to one harmony. Undo is exact; "revoice again" does not return the original.

## 8.5 Rhythmic operations

### Clarification that keeps the performance

**Semantics.** Move score onsets of the selected notes onto a metrical grid and store each deviation as expressive timing (`micro`), so that the performed onsets are unchanged.

**Context.** Meter map; a grid choice (sixteenths or eighth-note triplets).

**Guarantees.** Performed onsets unchanged; pitches unchanged; only the selected notes change; parts and meter unchanged.

**Ambiguity.** When both grids fit the played onsets about equally (total deviation within 1/48 of a quarter per note), two proposals are returned, sixteenths first. The musician chooses; the engine does not.

**Invertible.** Exactly, by the change set's inverse; and the performance is byte-identical either way.

### Augmentation and diminution

**Semantics.** Scale onsets (relative to the first selected note) and durations by *p/q*.

**Guarantees.** Rhythm ratios, pitches and intervals of the selection preserved; meter unchanged; only declared notes change.

**Preconditions.** The scaled rhythm is representable exactly at the engine's resolution (480 ticks per quarter): otherwise infeasible.

**Ambiguity.** Augmentation may run into later notes of the same part. `Collision::Refuse` asks; `Collision::ShiftLater` moves the rest of the part later (and declares those notes as changed). If the musician also requires the phrase length to stay the same, the request is infeasible and says by how much the span end would move.

**Not invertible in general.** Diminishing after a shifting augmentation does not move later material back: in the validation run it returned the original only 4 times in 124 (chapter 09).

## 8.6 Transforming every occurrence of a figure (overlapping structures)

**Semantics.** Find every occurrence of the selected figure in its part (same diatonic steps and proportional rhythm) and apply one transformation (here, diatonic transposition) to all of them.

**Context.** The figure's occurrences (claims that may share notes); the key; every other claim on the notes that will move.

**Ambiguity.** Occurrences overlap in sequences and scale runs: in the test passage, six occurrences of "two rising steps" share six notes. Moving each occurrence independently would move shared notes twice.

| Policy | Result |
|---|---|
| `Ask` (default) | question: move shared notes once, or skip overlapping occurrences |
| `Union` | each shared note moved once; all occurrences transformed |
| `SkipOverlapping` | only occurrences that share no note with an earlier kept one (2 of 6 in the test) |

**Guarantees.** Those of diatonic transposition, over the union of moved notes.

**Consequences.** The proposal lists every claim on the moved notes (chords, numerals, degrees, ornaments, other occurrences); preview re-analyses and reports which harmony and phrase claims would change.

## 8.7 Operations considered and deferred

| Operation | Status | Reason |
|---|---|---|
| Rhythmic augmentation/diminution of a motif | **prototyped** (§8.5) | — |
| Selection and manipulation of all related occurrences | **prototyped** (§8.6) | — |
| Melodic inversion within a tonal context | deferred | same machinery as diatonic transposition (degrees under a key) with an axis parameter; adds no new layer |
| Harmonically informed melodic transposition | deferred | diatonic transposition plus a chord-tone constraint per beat: a combination of §8.3 and §8.4's validator |
| Reharmonisation under voice-leading constraints | deferred | needs a model of which chords may follow which (a grammar or corpus prior) [B37, B69]; the constraint layer is ready, the musical knowledge is not |
| Functional bass-line transformations | deferred | depends on reliable function claims, which chapter 06 shows are the weakest layer |
| Arpeggiation and de-arpeggiation | deferred, specified | de-arpeggiation = collapse a broken-chord figure into its chord claim's simultaneity; requires the figure period, which chapter 06 shows is not yet reliable (the figure-aware harmony was worse) |
| Phrase-level emphasis and articulation | deferred | phrase boundaries are the least certain claims; an operation on them should wait for musician-asserted phrases |
| Motif development under transformation constraints | deferred | a search over sequences of the implemented operations; worth building only after the single operations are validated with musicians |

## 8.8 What the operations require of the representation

Across the five operations, the representation needed: stable note ids; effective readings with alternatives (key, chord); written spelling when available; part roles; meter; two time bases; claims that name their notes; a dependency or at least a "claims on these notes" index; and an independent invariant checker. None needed a single hierarchical tree.
