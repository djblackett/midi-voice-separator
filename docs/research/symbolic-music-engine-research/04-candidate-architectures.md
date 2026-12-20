# 04 · Candidate architectural models

Section 3 of the brief asks for several plausible architectures to be compared before committing. This chapter compares five on the brief's seven representational challenges, then reports what the experiments say about the two that were built (a unified claim store and a collection of independent tools).

## 4.1 The candidates

| # | Model | Core idea | Closest precedent |
|---|---|---|---|
| A | **Richly attributed event graph** | Notes are nodes; every analysis adds attributes or edges to the same graph | music21 objects with attributes; successor graphs in the repository |
| B | **Synchronized analytical views over canonical events** | Canonical events are immutable; each analysis is a separate view keyed by event ids and time spans | Humdrum spines [B07]; IDyOM viewpoints [B08, B09] |
| C | **Probabilistic musical knowledge graph** | Every statement is a weighted triple; inference propagates beliefs | Polifonia / ChoCo [B78, B79]; Temperley's probabilistic models [B43] |
| D | **Hierarchy plus cross-cutting relations** | One primary tree (e.g. bars or GTTM time spans) with extra links for overlap | MEI tree + stand-off [B22, B23]; GTTM [B25] |
| E | **Hybrid: event index + explicit claims + constraint layer** | Immutable indexed events; versioned claims with alternatives and dependencies; constraints evaluated on demand for edits | The prototype; Salsa-style queries [B94]; constraint systems [B67] |

## 4.2 How each represents the hard cases

Ratings: ● handles it naturally · ◐ possible with discipline · ○ awkward or lossy. The justifications are design arguments [argued] unless an experiment is cited.

| Challenge | A event graph | B views | C prob. KG | D tree + links | E hybrid |
|---|---|---|---|---|---|
| Competing harmonic interpretations | ◐ attributes overwrite unless multi-valued | ● each view can hold ranked readings | ● weights | ○ one parent | ● ranked alternatives per claim |
| Overlapping motifs | ● edges | ◐ an occurrence view keyed by ids | ● | ○ links bypass the tree | ● occurrence claims share notes (6 overlapping occurrences measured, ch. 09) |
| A note in several structures | ● | ● | ● | ◐ | ● (7 claims on one note measured) |
| Uncertain phrase boundaries | ◐ | ● alternatives in the phrase view | ● | ○ tree needs one segmentation | ● |
| Different valid voice identities | ◐ | ● one view per reading | ● | ○ | ● |
| Polyphonic functional parts | ● | ● | ● | ◐ | ● |
| Music outside functional harmony | ◐ | ● add a different view | ● | ○ tree encodes one theory | ● providers are pluggable and labelled by theory |
| Dependency tracking for edits | ○ attributes do not say what they were derived from | ◐ only if views record inputs | ◐ belief propagation is global | ◐ | ● claims name their inputs (ch. 10: exact incremental update) |
| Provenance and explanation | ○ | ◐ | ● | ◐ | ● `explain` chains (ch. 09) |
| Cost of interactive updates | ◐ | ● views can be recomputed independently | ○ global inference | ◐ | ● measured 0.1–0.9 ms per edit (ch. 10) |
| Composed queries across levels | ◐ | ◐ needs a join on ids or spans | ● | ◐ | ● joins on note ids and shared claims |

**Reading of the table.** A and D fail mostly on *alternatives* and *dependencies*: once an attribute is overwritten or a node has a single parent, the engine cannot say what else was plausible or what to recompute. C is expressive but makes every update a global inference problem and gives musicians probabilities that they cannot check. B and E are close: E is B with three additions — claims name their notes and their input claims, musician assertions are claims with a higher standing, and edits are proposals checked against declared invariants.

## 4.3 What the experiments add

Two architectures were implemented with **the same analysis functions** (`analysis.rs`), so that differences come from composition rather than algorithm quality:

- **Unified (E)**: one engine analyses the piece once; queries join predicates on claims about the same note ids (`engine.rs`, `query.rs`).
- **Independent tools (B without shared ids)**: each tool takes MIDI, parses it, finds its own key and harmony, and returns time spans; queries join by span overlap (`independent.rs`). Run twice: with the same parameters as the unified engine, and with each tool's own defaults (as separately written tools usually have).

Results over six 164–176-bar pieces, nine composed queries, 1- and 2-bar selections (`results/queries/queries.md`) [measured]:

| | Unified | Independent, same parameters | Independent, own defaults |
|---|---|---|---|
| Detection (precision, recall) | baseline | **identical on every query** | lower recall on degree queries (8/10 vs 10/10 at 2 bars) |
| Interpretation conflicts (degree tool's key ≠ harmony tool's key) | 0 by construction | 0 | **31** of the candidates examined |
| MIDI parses / key analyses / harmony analyses | 6 / 6 / 18 | 156 / 84 / 72 | 156 / 84 / 72 |
| Time (one run; varies with machine load) | 0.50 s (analysis once + queries) | 1.47 s | 1.46 s |
| Robust negation using alternatives | possible (`possibly_same`) | **not expressible**: tools return labels, not alternatives | not expressible |
| Musician-asserted keys reaching every predicate | yes (one assertion) | each tool would need its own input | same |

The honest conclusion: **a unified architecture does not detect more by itself**. Given the same algorithms and parameters, span joins reproduce every hit. Its advantages are elsewhere:

1. **Consistency**: predicates that depend on an interpretation (key) read the same claim. Separately configured tools disagreed on the key for 31 candidates.
2. **Alternatives and assertions are shared**: robust negation and musician-asserted keys lifted the precision of "same motif, different harmony" from 37% to 85% (chapter 07). Neither is possible when tools return only their preferred label.
3. **Cost**: one analysis instead of one per predicate per query (about 3× less time here; the gap grows with the number of predicates).
4. **Note identity for editing**: an edit needs the notes, not a span. In this corpus span-to-note recovery happened to be unambiguous because no two occurrences overlapped inside one part; in the scale-run example (chapter 09) they do, and only id-based occurrences can say which notes are shared.
5. **Dependencies**: only claims that name their inputs can be invalidated precisely after an edit (chapter 10).

## 4.4 How musician decisions relate to inferred claims

The prototype implements this policy, and the experiments support it:

1. **Assertions are claims with `Origin::Asserted`.** They are inputs to providers and outrank inference when a query or operation asks for the *effective* reading (`Engine::key_at`). Inference is not deleted; the inferred claim stays as an alternative.
2. **Operations record the readings they used** (`Proposal::keys_used`, `provenance`). If an assertion later changes the effective reading, accepting the old proposal is refused as stale (chapter 09 §A).
3. **Assertions are scoped.** A key assertion covers a span; a part-role assertion covers a part; a "this is a motif" assertion covers a note set. None silently propagates elsewhere.
4. **Asking is better than guessing at decisive forks.** Operations return `NeedsInput` when a choice changes the result and the engine has no basis to choose: chromatic notes under diatonic transposition, overlapping occurrences, collisions under augmentation, revoicing a broken-chord figure.
5. **The engine never claims to determine "the meaning" of a passage.** It ranks readings, says what each reading implies, and reports which one an operation used.

## 4.5 Recommendation

Adopt **E (hybrid)**, built incrementally from B: canonical immutable events with stable ids; providers that emit claims naming their notes, inputs, version and alternatives; assertions as claims; queries that join on ids; edits as proposals with declared invariants. Do not build a probabilistic knowledge graph (C) as the core; export claims to RDF if research interchange becomes useful. Do not impose a primary tree (D); derive hierarchies (bars, phrases) as claims.
