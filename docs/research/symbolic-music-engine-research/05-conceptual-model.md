# 05 · Proposed conceptual model, data schemas and diagrams

The model has five layers. Each layer may read the layers below it and never writes to them. The prototype implements every layer at small scale; the type names below are the prototype's (`prototype/src`).

```mermaid
flowchart TB
    subgraph Host["Application host (not the engine)"]
        UI["Piano roll / notation view"]
        PB["Audio playback"]
        FS["Files, sessions, undo-history UI"]
    end
    subgraph Engine["Musical intelligence library"]
        O["1 · Observations<br/>Score snapshot: notes with stable ids,<br/>parts, meter, tempo, revision"]
        A["2 · Assertions<br/>musician statements (key, role,<br/>phrase end, motif)"]
        P["3 · Providers<br/>versioned analyses with declared locality"]
        C["4 · Claim store<br/>claims on note ids, alternatives,<br/>dependencies, provenance"]
        Q["5a · Queries<br/>predicate algebra + chance estimate"]
        T["5b · Transformations<br/>proposals with invariants,<br/>questions, infeasibility"]
        V["Validator<br/>independent invariant checks"]
    end
    UI -->|selection, requests| Q
    UI -->|requests| T
    FS -->|import| O
    O --> P
    A --> P
    P --> C
    C --> Q
    C --> T
    O --> T
    T --> V
    T -->|proposal: preview / accept / reject| UI
    UI -->|accept = ChangeSet| O
    O -->|revision| PB
```

## 5.1 Observations

```text
Score {
  revision: u64                      // bumped by every applied ChangeSet
  parts:  [Part { id, name, role?: Role, role_origin: Observed|Asserted|Inferred }]
  meter:  [MeterChange { tick, num, den }]
  tempo:  [TempoChange { tick, us_per_quarter }]
  notes:  { NoteId -> Note }
}
Note {
  id: NoteId          // stable across edits; never reused
  onset: Tick         // score time (PPQ 480)
  dur: Tick
  pitch: u8
  vel: u8
  part: PartId
  micro: i32          // expressive deviation: performed onset = onset + micro
  spelling?: Spelling // only when the source is notation (an observation of that source)
}
ChangeSet { edits: [Insert(Note) | Delete(Note) | Modify{before: Note, after: Note}], meter?: (before, after) }
```

Design rules [argued, implemented]:

- Every edit carries the full before-state, so `inverse()` is exact and a stale change set is detected note by note (`Score::apply` refuses if any before-state differs).
- Score time and performance time are separate fields. Quantising a performance moves `onset` and stores the deviation in `micro`; playback uses `onset + micro`. Chapter 09 shows performed MIDI is byte-identical after clarification on 96/96 runs.
- Note ids are opaque and stable. The repository's M2 timeline already maps string ids to canonical indices; that map is what claims should reference (chapter 12).

## 5.2 Claims

```text
Claim {
  id: ClaimId
  provider: "key" | "harmony" | "accompaniment" | "numeral" | "degree" | "skeleton" | "phrase" | ...
  version: u16
  origin: Inferred | Asserted
  notes: [NoteId]            // what the claim is about (may overlap other claims)
  span: (Tick, Tick)
  depends: [ClaimId]         // input claims
  revision: u64              // snapshot it was computed for
  body: one of
    Key      { key, alternatives: [(Key, r)], ambiguous }
    Chord    { label: (root, quality), bass_pc, alternatives: [(label, score)], scope: FullTexture|Accompaniment }
    Numeral  { roman, function }                   // depends on a Key claim and a Chord claim
    Degree   { note, degree, index, alter, convention }  // depends on a Key claim
    Structural { note, beat }                      // depends on a Chord claim
    OrnamentOf { ornament, host }                  // depends on a Chord claim
    Phrase   { bars, cadence }                     // depends on Numeral and Degree claims
}
```

A real instance is in `results/schemas/claims.example.json`. The dependency chain of a phrase claim, as printed by `Engine::explain`:

```text
phrase of 4 bars ending Authentic #54 [Inferred, phrase v1]
  numeral I function T #27
    key C major (alternatives: C minor r=0.57, G major r=0.55, A minor r=0.55) #1
    chord C bass pc 0 (FullTexture) #8
  numeral V7 function D #26
    chord G7 bass pc 7 (FullTexture) #7
  degree 1 #40
```

```mermaid
flowchart LR
    N((notes)) --> K[Key]
    N --> H[Chord<br/>full texture]
    N --> AH[Chord<br/>accompaniment]
    K --> NU[Numeral + function]
    H --> NU
    K --> D[Degree]
    H --> SK[Structural / OrnamentOf]
    NU --> PH[Phrase + cadence]
    D --> PH
    AS[[Assertion: key]] -.outranks.-> K
```

Rules [implemented]:

1. A claim names notes, not only a span. Two claims may name the same note; nothing forces nesting.
2. Alternatives live inside the claim that ranks them. Queries can ask for the preferred reading or for "any plausible reading" (chapter 07's robust negation).
3. Assertions are claims with `origin = Asserted`. The **effective** reading at a position is the assertion if one covers it, otherwise the preferred inference.
4. A claim's `revision` is the snapshot it was computed for; a background result for an older revision is discarded (`incremental::accept_result`).

## 5.3 Views (analytical representations)

A view is a signature computed from claims for a note set, plus an equivalence relation. The prototype implements 19 (`views::Rep`), grouped by the level they read:

| Level | Views | Reads |
|---|---|---|
| Surface | Literal, Geometric (V3 baseline), GeometricMelody | notes |
| Melodic line | ChromaticIntervals, Contour, RhythmExact, RhythmRatio | notes + part role |
| Tonal | ScaleDegrees, DiatonicSteps | + key claim + spelling |
| Harmonic | PitchClassHarmony, TriadHarmony, RomanNumerals, Functions | + chord claims (+ key) |
| Structural | SkeletonDegrees, SkeletonRhythm, Theme | + chord claims + meter (reduction) |
| Textural | AccompanimentFunction, AccompanimentFigureAware | + part roles + accompaniment chord claims (+ figure period) |
| Formal | PhraseFunction | + numerals + degrees + cadence rule |

Equivalence is always per view. The engine never combines views into one similarity score; composed queries (chapter 07) combine **predicates**, each with its own meaning.

## 5.4 Queries

```text
Predicate =
    Melodic { view: Chromatic|DiatonicSteps|ScaleDegrees|Contour|Skeleton, part? }
  | Harmony { view: PitchClasses|Triads|RomanNumerals|Functions }
  | Rhythm  { view: Exact|Ratio|Skeleton }
  | AccompanimentFunction
  | InPart(PartId)
  | And([Predicate])
  | Not { inner: Predicate, robust: bool }   // only inside And with a positive anchor

QueryResult = Hits { revision, hits: [Hit { notes, region, evidence }], chance_hits }
            | Abstain { reason, chance_hits }
```

`chance_hits` is the expected number of hits in a null model of the same piece (bar-local melodic shuffles or bar rotations of the accompaniment), extending V3's calibration from single matches to composed predicates. Example: `results/schemas/query.example.json`.

## 5.5 Transformations

```text
Outcome = Proposals([Proposal])                   // ranked competing outcomes
        | NeedsInput { question, options }        // a decisive fork the engine will not guess
        | Infeasible { reasons }                  // constraints cannot all hold; nothing relaxed

Proposal {
  op, summary, base_revision
  changes: ChangeSet
  guarantees: [Invariant]          // re-checked independently by the validator
  may_change: [property]           // documented, intentionally not preserved
  validation: [(invariant, Ok | Err(reason))]
  provenance: [(ClaimId, description)]   // what it relied on
  keys_used: [(tick, key)]               // effective readings at proposal time
  affects: [(ClaimId, description)]      // claims about touched notes that may no longer hold
  rank, of
}
Invariant = NotesUnchanged | OnsetsUnchanged | DurationsUnchanged | PitchesUnchanged
          | IntervalsPreserved | DiatonicStepsPreserved{key} | RhythmRatiosPreserved
          | PerformedTimingPreserved | SpanEndUnchanged | MeterMapUnchanged | TempoMapUnchanged
          | PartAssignmentsUnchanged | OnlyTheseNotesChange | ChordTones{mask}
          | PitchRange{lo,hi} | NoParallelPerfects | NoUnisonOverlap
```

Examples: `results/schemas/outcome.proposal.example.json` and `outcome.infeasible.example.json` (the same request with an added "intervals preserved" requirement, which a diatonic step cannot satisfy).

The session lifecycle:

```mermaid
stateDiagram-v2
    [*] --> Requested
    Requested --> Proposed: Proposals
    Requested --> Asking: NeedsInput
    Requested --> Refused: Infeasible
    Asking --> Requested: musician answers (becomes a parameter)
    Proposed --> Previewed: preview (copy + re-analysis + claim diff)
    Previewed --> Accepted: accept (before-states and readings still valid)
    Previewed --> Rejected: reject
    Proposed --> Stale: notes or effective readings changed
    Accepted --> Undone: undo (exact inverse)
    Undone --> Accepted: redo
```

## 5.6 Responsibilities left to hosts

The engine exposes observations, claims and evidence, assertions, queries, transformation requests, proposals, validation and provenance. Hosts keep: audio playback and the DAW audio graph, piano-roll and notation rendering, file and session management, the presentation of undo history, device input and gesture handling, and any decision about *when* to show background results. Chapter 11 turns this into a Rust API.
