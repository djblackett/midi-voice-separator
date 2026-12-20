# 15 · Limitations and unresolved research questions

Section 11 of the brief, plus the unresolved questions the deliverables list asks for.

## 15.1 What is established, and what is provisional

| Established computationally (in this study's setting) | Provisional musical interpretation |
|---|---|
| Seventeen properties of a passage are distinct relations under fifteen controlled transformations (chapter 06 ground truth) | that these seventeen are the ones musicians care about |
| Line-level views (intervals, contour, rhythm) are exact given the line | which part *is* the line, when no musician says so |
| Inferred harmony, keys and reductions are the weak layer; texture, ornament and inversion changes break them | why a given analyser is wrong in a given passage, and what a "correct" analysis would be where theorists disagree |
| Negated predicates turn analysis errors into false hits; confirmed keys and robust negation reduce them (37% → 85% precision) | how much confirmation musicians will actually do |
| Declared invariants held in 979/979 proposals; undo is exact; diatonic transposition with alteration kept is invertible | whether the declared invariants match what musicians expect each operation to keep |
| Incremental update equalled full recomputation on 540/540 edits, 30–700× faster | that the measured speeds hold with real analysers of realistic complexity |
| A local pitch edit changed key decisions up to 17 bars away | how often this happens in real music, and whether musicians want it to |

## 15.2 Limitations

1. **Western tonal assumptions.** Key profiles [B44], a nine-quality chord dictionary, Roman numerals and a small Riemann-style function table are all tonal and mostly common-practice. Functions outside the table are reported as `Other`, which is honest but uninformative. Modal music would need a modal-centre provider; post-tonal music would need pitch-class-set and transformational views [B29–B32]; jazz needs extended chords and a grammar [B38, B40].
2. **Modal, chromatic and non-functional music.** The corpus is diatonic with a few chromatic leading tones. Spelling conventions for chromatic notes are fixed rules (`Key::degree_of_pc`), flagged as conventions, not inferred from context.
3. **Ambiguity of interpretation.** The engine ranks readings and states which one it used; it never decides the meaning of a passage. Where readings tie, it offers both. This is a design stance, not a solution: some ambiguities are part of the music.
4. **Phrase boundaries.** The prototype treats each passage as one phrase and classifies its cadence; it does not infer boundaries. Phrase claims are the least certain layer and the roadmap defers operations on them.
5. **Different mental models.** Composers may group the same notes differently (motif boundaries, what counts as an ornament, which voice continues). Claims allow several groupings, but the *defaults* encode one view; musician testing is required before defaults are trusted.
6. **Corpus bias.** The eight passages and their transformations were written by the same author as the analysers, in the same session. Analyser choices (the seventh rule, opening-bass key weighting) were made while looking at the corpus. Transformations are clean; real variation is messier. The corpus is small (8 passages, 120 variants, six long pieces assembled from them). All of this favours the analysers and limits generalisation; results on real annotated corpora are needed (Phase 3).
7. **Simple analysers.** Template harmony and profile keys are deliberately simple so that the architecture, not the algorithm, is under test. Better analysers (learned Roman-numeral models [B53], probabilistic key models [B43]) would change the numbers in chapter 06, not the architectural conclusions.
8. **No musician involvement.** No person used the prototype; all "musician input" was simulated by parameters. Questions such as "is the chromatic question helpful?" are open.
9. **Limits of explainability.** Provenance chains say which claims a proposal relied on, not *why* a provider produced a claim beyond its evidence values. A template score is explainable; a learned model would not be in the same way.
10. **Risk of overengineering.** The architecture adds layers (claims, assertions, proposals, invariants) that a single-purpose tool does not need. Chapter 04 found no detection advantage from the architecture itself; its value is consistency, shared alternatives and assertions, cost, note identity for editing and precise invalidation. If an application needs none of these, a specialised tool is simpler. The staged plan in chapter 12 is designed so that each layer is added only when a measured need appears.
11. **Scale.** The unified prototype engine is quadratic at 40,000 notes (9.6 s); claim indices are required before real use. The incremental analyser is fast, but its layers are simpler than M4's.
12. **What was not run.** music21, partitura and Humdrum were reviewed from documentation, not run on the corpus. No audio or transcription was involved (V2–V4 cover that). No repository code was executed.

## 15.3 Unresolved research questions

1. **Which equivalences do musicians use when they say "the same idea"?** The ground truth here is by construction. Do composers treat diatonic sequences, modal mutations and reharmonisations as the same motif, and in which contexts?
2. **Can harmony claims be made robust to texture?** Broken-chord figures and faster-than-figure harmonic rhythm defeated both segmentations tried. Is a joint model of figure and harmony (with alternatives) tractable interactively?
3. **What is the right null model for composed predicates?** Bar-local shuffles estimated chance well for positive anchors and not at all for analysis errors under negation. Is there a null model that captures analyser instability (for example, re-analysing under perturbed parameters)?
4. **How should "different" be presented?** Robust negation trades recall for precision; is a "possibly different" group understood and trusted?
5. **Which interpretations are worth asking musicians to confirm?** Key regions had the largest effect here. Is that true of real music, and are phrase boundaries or part roles next?
6. **How far do tonal consequences of local edits travel in real repertoire?** The synthetic maximum was 17 bars; real music with long tonicisations may differ.
7. **Which operations are invertible in musicians' eyes?** Revoicing is many-to-one, and diatonic transposition with snapping is not invertible; does that matter if undo is exact?
8. **Where does the voice-separation engine end and the general engine begin?** Voice identities as claims with alternatives is the proposal here; whether the Global separator can expose its alternatives cheaply is open.
9. **Is one claim vocabulary enough across hosts?** A DAW, a notation editor and a teaching tool may want different granularity of chords and functions. The test in chapter 13 is designed to answer this.
