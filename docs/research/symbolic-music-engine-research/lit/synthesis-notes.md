# Literature synthesis: representational lessons for a general-purpose symbolic musical intelligence engine

Compiled 2026-12-20. Citations refer to entries in `bibliography.md`, for example [B08]. Notes on specific software are in `software-notes.md`. This is my own synthesis of the sources, not a summary of any single one.

## 1. Separate what was observed from what was inferred

The oldest and most consistent lesson in the field is that a representation must keep raw musical detail apart from higher-level structure. Wiggins et al. call these two axes *expressive completeness* and *structural generality* [B01]. Dannenberg makes the same point when he notes that notation, performance and analysis each want a different primary structure [B05]. Selfridge-Field's survey shows that every interchange code privileges one use [B06].

A whole family of work treats basic notational facts as *inferences* from more primitive data:
- pitch spelling [B35, B45–B49]
- key [B44, B51]
- metre [B35, B36, B42]
- voices [B20, B83]

Temperley shows these inferences depend on one another: spelling needs harmony, and harmony needs spelling [B42, B43]. Partitura fills in spelling, voice and key when it imports MIDI [B83]. Melodyne exposes alternative pitch candidates and makes the user's choice an explicit act [software-notes §15]. Dorico goes furthest. It stores note events and *derives* bars, ties and rests [software-notes §11].

**Implication.** The core should hold observable events: onset, duration, pitch number, velocity, channel, and source IDs. Everything else should be a *derived layer*. That includes spelling, voice, metre position, key, chord, function, phrase and motif. Each derived value should record:
- its inference method
- its confidence
- whether a human has confirmed or overridden it

When the source *is* notation, such as MusicXML or MEI, the written spelling and voice are observed facts from that source. They should be stored as observations with that provenance, not recomputed.

## 2. One hierarchy is never enough: overlapping and graph structure

Text encoding learned from the OHCO debate that documents carry several concurrent hierarchies that overlap [B21]. Music has the same problem in a sharper form:
- measures vs phrases
- slurs vs beams
- voices vs staves
- grouping vs metre vs time-span vs prolongation, the four separate structures of GTTM [B25]

The systems handle it in four ways:
1. **Multiple containment.** music21 lets an element belong to several streams [B81]. It also uses reference-holding Spanners.
2. **Pointers and standoff markup.** MEI uses `@plist`, `@startid`/`@endid`, control events, and layouts that point at content IDs [B22, B23].
3. **Parallel aligned views.** Humdrum puts typed spines side by side [B07].
4. **Constituents over shared events.** CHARM groups events into named, attributed sets that may share members [B02, B03].

On the analytic side, the strongest theoretical work argues that reduction is *not* a tree of notes:
- Marsden models melodies as networks of elaborations [B14].
- Yust models prolongation as maximal outerplanar graphs over motions [B18, B19], which Kirlin & Jensen made probabilistic and learnable [B16, B17].
- Finkensiep & Rohrmeier build proto-voice graphs in which voices themselves emerge from the derivation [B20].
- Grammar-based harmony still produces trees [B37–B41], but it explicitly allows multiple concurrent analyses [B39], and semiring parsing keeps the whole forest [B41].

**Implication.** Store a flat event set with stable IDs. Express every structure as a separate typed relation over those IDs:
- groupings, as sets or intervals
- trees, as parent links
- elaboration and prolongation graphs
- spans

Trees then become *projections* you query, not the storage model. MEI's pointer discipline and CHARM's constituents are the best precedents.

## 3. Equivalence is plural, parameterised and layered

Multiple-viewpoint theory makes "equivalence at different levels" concrete [B08–B11]. Each viewpoint is a function from events to a derived attribute, and therefore an equivalence relation: pitch class, interval, contour, scale degree, inter-onset ratio, and so on. Viewpoints can be linked or threaded, and feature-set patterns let a query combine them freely [B12].

The geometric theorists give the same idea a mathematical frame for chords. The OPTIC equivalences (octave, permutation, transposition, inversion, cardinality) generate a lattice of spaces [B31, B32]. The Spiral Array puts pitch, chord and key in one metric space [B33, B34]. Harmonic function sits one level up: Roman numerals relative to a key [B51–B55]. Above that, grammatical function — tonic, dominant or subdominant *region* — groups different chords as equivalent [B37, B38].

Folk-song studies show that human similarity judgements weight several dimensions at once, and that no single measure wins [B61, B65].

**Implication.** Equivalence should be a first-class, composable *parameter* of every query:
- "find matches of this motif under T and contour, ignoring rhythm"
- "group chords by function within local key"

It should never be a fixed property of the data. Harmony labels should be structured records (root/degree, quality, inversion, local key, applied-to), not strings. This matches the factorisation in recent harmony models [B52, B53] and MusicXML 4.0's `<numeral>` [B85].

## 4. Pattern discovery and matching: points vs strings

There are two traditions:
- **String methods** [B66] assume monophonic sequences and handle approximation and gaps well.
- **Geometric point-set methods** [B56–B60] work on raw polyphony without voice separation. They find all translatable patterns (SIA/SIATEC) and do transposition-invariant partial matching (P1–P3) efficiently.

Meredith extends translation to inversion, retrograde and augmentation [B60], and uses compression as a criterion for choosing among patterns [B58, B59]. That ties pattern discovery to transformation theory [B29].

Evaluation studies are sobering. Algorithms disagree with each other and with annotators [B61–B64]. Pattern output is therefore a *hypothesis set*, not a fact.

**Implication.**
- Provide both kinds of primitives: point-set matching for "anywhere, any voice" queries, and sequence alignment over derived viewpoints for melodic-variant queries.
- Parameterise both by transformation group and equivalence (§3).
- Store discovered patterns as ranked, attributed hypotheses.

## 5. Transformations as first-class objects

Lewin's GIS and transformation networks [B29] and neo-Riemannian theory [B30] treat transformations as objects that can be composed, inverted and placed on graph edges. Computer-assisted composition environments realise this practically: musical objects are immutable values flowing through functional patches [B71–B73], and rhythm trees keep proportional structure under transformation [software-notes §7].

Grammar rules for substitution and preparation [B38, B40] are also transformations, but on *analysis* rather than surface. Commercial "follow chord track" features [software-notes §12–13] are crude one-way surface transformations driven by a harmony layer. They show demand for transformations that stay musically coherent, and the cost of not recording *why* a note sits where it does — for example, its chord-tone role.

**Implication.** A semantic edit, such as "re-harmonise bar 5 with a tritone sub" or "invert this motif", should be expressed as a transformation on the relevant layer. The engine then propagates it to events and records it in the edit log. The chord-tone, passing and neighbour roles from the elaboration graph (§2) are what let a note follow a re-harmonisation intelligently.

## 6. Constraints need the right representation

The surveys agree that what a constraint system can express is bounded by the score representation it exposes [B67, B69]. Strasheela shows the payoff of making the score hierarchy *itself* the constraint model: notes in temporal containers whose attributes are constraint variables [B74]. Rules quantified over *views* — all consecutive soprano notes, all harmonic slices — are the scalable way to write music theory [B68, B73]. Ebcioğlu's CHORAL already coordinated several views of one score [B70].

Interactive systems such as Hyperscore, FlowComposer and DeepBach show the user-facing form of this idea: fix some parts, constrain the rest, regenerate consistently [B87–B90].

**Implication.** Constraints and checks — parallel fifths, range, voice-crossing, "stay in key" — should be declared over the same views used for queries. Violations should be computed as one more derived layer, so they update incrementally.

## 7. Provenance and ambiguity are central

Ambiguity is not an edge case:
- GTTM is built from *preference* rules [B25], and its implementations need per-piece weighting [B26].
- Schenkerian parsers produce many candidate reductions [B15, B16].
- Harmonic grammars admit concurrent analyses [B39].
- MusicXML 4.0 has an explicit `type="alternate"` for harmony [B85].
- MEI separates harmonic labels from their interpretation [B86].
- The Polifonia Music Representation ontology defines an annotation as the result of an *agent* analysing a *fragment* under a *theory*, and classes it as either subjective or objective [B78].
- ChoCo shows how much work it takes to reconcile label vocabularies across corpora [B79].
- The DCML standard is a working, position-anchored schema for human functional analyses [B54, B55].

**Implication.** Every inferred item should carry:
- the agent (algorithm and version, or human)
- the theory or vocabulary used
- the anchoring fragment (event IDs or a span)
- a confidence or score
- status: proposed, accepted or overridden
- optional alternatives, k-best or a forest [B41]

Human overrides should be "sticky": recomputation must not clobber them.

## 8. Incremental computation makes it usable

An editor-grade engine must recompute derived layers after each edit without starting over. Self-adjusting computation [B93] and the salsa / rust-analyzer query model [B94] give a proven architecture:
- events are versioned inputs
- each analysis is a memoised query
- red-green revalidation limits recomputation to what an edit affects

Stable event IDs are needed anyway for MEI-style anchoring (§2). They are also the prerequisite if collaborative editing via CRDTs is ever wanted [B95].

## Open debates and gaps

1. **Trees vs graphs for reduction.** Grammars give tractable parsing and clear semantics [B37–B41]. MOPs and proto-voice graphs fit voice-leading reality better [B16, B18, B20]. No consensus format exists for storing either interoperably.
2. **Notation-first vs event-first.** MEI and MusicXML privilege written notation; Dorico and partitura privilege time and events. It is unresolved how to keep *both* as first-class observations when a source provides notation and the engine also needs performance timing.
3. **Where do voices live?** As observed (notation layers), inferred (voice separation), or emergent from reduction [B20]? Most systems hard-code one answer.
4. **Equivalence weighting.** Human similarity is multi-dimensional [B61, B65]. Principled, learnable weighting of viewpoints for retrieval is still open; IDyOM-style prediction [B09, B10] is one candidate.
5. **Evaluation of inferred structure.** Pattern-discovery evaluation is unsettled [B63]. Annotator disagreement in harmony and form is high. Engines should expose uncertainty rather than hide it.
6. **Label interoperability.** Roman-numeral dialects (DCML, music21, MusicXML `<numeral>`, RomanText) do not map cleanly onto one another [B54, B79]. A 2026 arXiv preprint, "Dilemmadata: On the interoperability of heterogeneous Roman numeral datasets" (https://arxiv.org/pdf/2606.31595), appeared in a search result but was not read. It is a candidate follow-up.
7. **Semantic editing research is thin.** Research is thin on editing where an edit at one level (function, motif) propagates coherently to the surface. Industrial chord tracks do one-way re-mapping. Research systems regenerate under constraints [B87–B92]. Neither keeps a persistent, explainable link between surface notes and their analytic roles. This is the clearest gap an engine could fill.
