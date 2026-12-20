# 03 · Literature and software review

The detailed review is in three companion files:

- `lit/bibliography.md` — 95 annotated sources (B01–B95), each with a citation, the URL where it was verified and what it contributes. 87 are fully verified online, 7 partly, 1 from prior knowledge; each exception is marked in its entry.
- `lit/software-notes.md` — data models, licences and maintenance status of 17 systems and formats, with documentation URLs.
- `lit/synthesis-notes.md` — eight representational lessons and seven open debates.

This chapter condenses them into the findings that shaped the architecture and experiments, and adds what this study measured.

## 3.1 Areas covered

| Area | Key sources | What it contributes here |
|---|---|---|
| Representation frameworks | Wiggins et al. 1993 [B01]; CHARM [B02–B04]; Dannenberg 1993 [B05]; Selfridge-Field 1997 [B06] | Expressive completeness vs structural generality; constituents over shared events |
| Multiple viewpoints | Conklin & Witten 1995 [B08]; Pearce IDyOM [B09, B10]; Whorley [B11]; Conklin & Bergeron [B12] | Derived and linked views of one event sequence: the closest published precursor of "multiple synchronized analytical views" |
| General theory of musical structure | Cambouropoulos [B13]; Marsden [B14, B15]; Kirlin & Jensen [B16, B17]; Yust [B18, B19]; Finkensiep & Rohrmeier [B20] | Elaboration networks and proto-voices: reductions are graphs, not trees |
| Overlapping hierarchies | Renear, Mylonas & Durand 1996 [B21]; MEI [B22, B23] | Stand-off pointers and id references as the established answer to overlap |
| Generative and grammatical theories | GTTM [B25] and its implementations [B26–B28]; Rohrmeier [B37–B39]; Steedman [B40]; Harasim et al. [B41] | Hierarchical structure where it exists; parsing with ambiguity |
| Transformational and geometric theory | Lewin [B29]; Cohn [B30]; Tymoczko [B31]; Callender, Quinn & Tymoczko [B32]; Chew [B33, B34]; Longuet-Higgins [B35, B36] | Transformations as objects; voice-leading spaces; equivalence as a choice of symmetry group (O, P, T, I, C) |
| Cognition and probability | Temperley [B42, B43]; Krumhansl & Kessler [B44] | Interdependence of meter, key, spelling and harmony; key profiles used here |
| Pitch spelling | Meredith [B45, B46]; Chew & Chen [B47]; Cambouropoulos [B48]; PKSpell [B49] | Spelling is an inference from MIDI |
| Harmonic analysis | Pardo & Birmingham [B50]; Raphael & Stoddard [B51]; Chen & Su [B52]; AugmentedNet [B53]; DCML corpora [B54, B55] | Template-and-segmentation analysis (the prototype's method); Roman numerals as a learned task; annotation standards |
| Geometric and string pattern matching | SIA/SIATEC [B56]; P1–P3 [B57]; COSIATEC [B58–B60]; Janssen et al. [B61, B62]; Ren et al. [B63]; Collins [B64]; Volk & van Kranenburg [B65]; Crawford et al. [B66] | The V3 baseline; point sets vs viewpoint strings; evaluation of variant finding |
| Constraint-based composition | Anders & Miranda [B67, B68]; Pachet & Roy [B69]; Ebcioğlu CHORAL [B70]; OpenMusic [B71, B72]; PWGL [B73]; Strasheela [B74]; bach [B75] | Declarative constraints over musical variables; report-infeasibility rather than relax |
| Knowledge graphs | Music Ontology [B76]; MusicOWL [B77]; Polifonia [B78]; ChoCo [B79] | Attributed, theory-relative annotations with provenance |
| Systems and formats | music21 [B80, B81]; Verovio [B82]; partitura [B83, B84]; MusicXML 4.0 [B85]; MEI 5 [B86] | Object models and what they leave out |
| Interactive and semantic editing | Hyperscore [B87]; FlowComposer and Flow Machines [B88, B89]; DeepBach [B90]; zero-shot symbolic editing [B91]; co-creation study [B92] | Constraint- or model-driven editing; no published work found on musically aware MIDI editing as such |
| Incremental computation | Acar 2005 [B93]; Salsa / rustc queries [B94]; CRDTs [B95] | Dependency tracking, red-green recomputation, revisioned snapshots |

## 3.2 Findings that shaped this study

1. **Observed vs inferred is the oldest consistent lesson** [B01, B05, B06]. Partitura infers spelling, voice and key on MIDI import [B83, B84]; Dorico stores note events and derives bars and ties (software-notes §11); Melodyne makes choosing between pitch candidates an explicit user act (§15). → Chapter 02's three kinds of fact.
2. **Multiple viewpoints already show that views over one event sequence compose** [B08, B09]. IDyOM derives viewpoints (interval, contour, scale degree, inter-onset ratio) and links them (e.g. interval × duration). It does not keep alternatives or provenance, and it is a prediction model, not an editing engine. → Chapter 06 tests a viewpoint-like family against controlled transformations.
3. **Equivalence is a choice of symmetry, not one number** [B29–B32]. Tymoczko's OPTIC framework names the equivalences (octave, permutation, transposition, inversion, cardinality) and shows that each yields a different space. → The brief's instruction not to collapse equivalence into one score is consistent with the theory; chapter 06 measures which representation realises which equivalence.
4. **Geometric matching is powerful but surface-bound** [B56–B60]. Point-set methods find transposed and partial repeats in polyphony and need no voice separation (confirmed by V3). They have no notion of key, chord or function, so they cannot see diatonic, modal or harmonic equivalence without explicit transformation classes [B60]. → V3's failure on re-voiced chords is expected, and chapter 06 measures it.
5. **Pattern evaluation needs controlled variation** [B61–B65]. Folk-song studies show that annotators' notion of "the same melody" mixes contour, rhythm and structural notes. → The corpus in chapter 06 varies one property at a time.
6. **Constraint systems separate rules from search and report failure** [B67–B74]. → Operations declare invariants and report infeasibility (chapter 08).
7. **Knowledge graphs attribute every annotation to a theory and an agent** [B76–B79]. ChoCo keeps harmonic annotations relative to their source theory. → Claims carry provider, version and origin.
8. **No peer-reviewed research was found on musically aware MIDI editing as such** (synthesis-notes, "Open debates"). Commercial chord tracks (Cubase, Logic; software-notes §12–13) and Scaler (§14) are the nearest industrial examples, and none documents its internal model. This is the clearest gap the engine could fill.

## 3.3 Existing systems as internal reasoning models

| System | Strength for reasoning | Weakness as this engine's core | Reuse here |
|---|---|---|---|
| **music21** [B80, B81] | Rich theory vocabulary (Roman numerals, keys, intervals, spelling); multiple containment; spanners | Python; analysis results are computed on demand and not persisted with provenance or alternatives; Stream hierarchy is notation-shaped | Reference implementation and test oracle for spelling and Roman numerals; not embeddable in a Rust/browser host |
| **Humdrum** [B07] | Parallel aligned spines; analyses as new spines; mature analytic tools | Text grid; edits rewrite spines; overlap only by spine split/join and markers | Model for "analysis as a parallel aligned view"; exchange format for analysis exports |
| **MusicXML 4.0** [B85] | Universal interchange; written spelling, voices, harmony and numeral elements | Interchange, not reasoning: part/measure tree, overlap only through start/stop markers | Import and export only; written spelling becomes an observation |
| **MEI 5** [B86] | IDs everywhere; stand-off annotation; `@plist`; analytic attributes | XML tree; heavy for interactive edits; analysis attributes are not versioned claims | Best model for **referencing** notes by id from analytical statements; export target for analyses |
| **partitura** [B83, B84] | Clean timeline of timepoints; performance–score alignment; MIDI inference of spelling, key, voice | Python; analysis is minimal and not stored with alternatives | Reference for score/performance separation |
| **OpenMusic, PWGL, Strasheela, bach** [B71–B75] | Constraint and functional composition over musical objects | Environment-specific; rhythm trees; no incremental analysis of an evolving document | Pattern for declarative constraints and search |
| **Ontologies** [B76–B79] | Provenance, theory-relativity, linking | Query cost and tooling unsuited to interactive editing | Export claims as RDF if research interchange matters |
| **Salsa / rustc queries** [B94] | Revisioned, dependency-tracked recomputation in Rust | Generic; no musical semantics | Architectural model for chapter 10 |

**Conclusion.** No surveyed representation combines stable note identity, analytical claims with alternatives and provenance, musician assertions, transactional edits and incremental recomputation. File formats (MusicXML, MEI, MIDI) should remain import and export formats. A project-specific core is justified, but it should borrow MEI's id-and-pointer discipline, IDyOM's derived viewpoints, music21's vocabulary and Salsa's dependency model rather than invent new ones. The prototype does exactly that at small scale.

## 3.4 What this study could not check

- music21, partitura and Humdrum tools were not run on the corpus; their behaviour is taken from documentation. A cross-check of the prototype's Roman numerals against music21's would be a cheap next step (chapter 15).
- No commercial chord-track implementation documents its model; descriptions are from vendor manuals.
- The MIREX pattern-discovery task page could not be reached; its role is confirmed through Collins [B64] and Ren et al. [B63].
