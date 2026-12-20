# Software systems and formats: internal data models

Compiled 2026-12-20. Claims are tied to the docs or pages cited inline. Each page was fetched during this work unless the citation says "search result only". Version and maintenance dates come from the cited page as fetched; some were cached copies, with retrieval dates from Sept–Dec 2026. Where a page did not state something, the notes say so instead of filling the gap from memory. Bibliography cross-references are in `[Bxx]` form.

The last section of each system's notes answers one question: **"as an internal reasoning model vs as interchange"**. That is, would it work as the engine's *core* model, or only as an import/export format?

---

## 1. music21 (Python toolkit) — [B80], [B81]

**Data model**
- **Streams.** Everything is a `Music21Object` in `Stream` containers. Streams nest as Score → Part → Measure, with optional Voice inside Measure. "Element offsets are always relative to the Stream that contains them." `.flatten()` builds a new flat stream with offsets recomputed; `.recurse()` walks all levels. https://www.music21.org/music21docs/usersGuide/usersGuide_06_stream2.html
- **Multiple containment (sites).** An element can belong to several Streams at once. It keeps its sites as *weak references* and resolves context (e.g. `getContextByClass('Measure')`) by searching them. Copies record `.derivation.origin`, but the copy's context disappears unless the new hierarchy is kept alive. https://music21.org/music21docs/usersGuide/usersGuide_58_sitesContext.html ; design rationale in Ariza & Cuthbert 2011, https://www.trecento.com/research/Ariza_Cuthbert_Stream_ICMC_2011.pdf
- **Overlapping structures (spanners).** Slurs, Ottavas, RepeatBrackets and Lines are `Spanner` objects. They *reference* (do not own) elements that may sit in different Measures or Parts, and keep them in an internal `SpannerStorage` stream. Copying a spanner needs `replaceSpannedElement()` to rebind its references. https://music21.org/music21docs/moduleReference/moduleSpanner.html
- **Chords and spelling.** Chords are `Chord` objects holding `Pitch`es. Pitches are spelled (step, accidental, octave). This is implied by the Roman-numeral machinery below; the Stream page does not detail it.
- **Harmony and analysis.** `RomanNumeral` subclasses `Harmony` → `Chord`. It "stores the function and scale degree of a chord within a Key". A RomanNumeral with no key is a "theoretical, keyless" object (realised as C major). Changing `.key` recomputes pitches. The figure parser handles inversions, alterations, secondary dominants (`V/vi`) and `[noX]`/`[addX]`. https://music21.org/music21docs/moduleReference/moduleRoman.html
- **Key analysis.** `analysis.discrete` provides KrumhanslSchmuckler (= KrumhanslKessler), AardenEssen, BellmanBudge, TemperleyKostkaPayne and SimpleWeights key-weight analysers. These can be run over windows via `analysis.windowed`. https://www.music21.org/music21docs/moduleReference/moduleAnalysisDiscrete.html

**License and maintenance**
- BSD 3-clause. Runs on Python 3.12+. https://github.com/cuthbertLab/music21
- Latest release seen: v10.5.2 (28 Oct). Earlier: v10.5.1 (22 Oct) and v10.5.0 (17 Jun). The releases page omitted the year; the cached copy was retrieved 2026-11-13, so these are most likely 2026 dates. https://www.github.com/cuthbertLab/music21/releases

**As internal reasoning model vs interchange**
- *Strengths:*
  - Broadest analysis vocabulary (spelling, keys, Roman numerals, intervals, chord types).
  - Excellent converters (MusicXML, MIDI, kern, ABC).
  - The site/context mechanism lets one note live in several containers.
- *Weaknesses as a core:*
  - Mutable object graph with weak-reference contexts. Derived copies lose context; recomputation is not incremental.
  - Analysis results are mostly *return values*, not persisted, provenance-tagged layers.
  - Python performance.
- *Best use:* a reference implementation and oracle for testing an engine's analyses, and an import/export bridge. Not the core store.

## 2. Humdrum (syntax, toolkit, humlib, humdrumR) — [B07]

**Data model**
- **Syntax.** Plain-text, tab-separated. Columns are *spines*, rows are *records*, entries are *tokens*. "The humdrum syntax lays out a simple *structure* for encoding data, but it says *nothing* about the content."
- **Interpretations.** Exclusive interpretations (`**kern`, etc.) type each spine. Tandem interpretations (`*C:`, `*M4/4`) set state until replaced. Tokens in the same record are simultaneous. https://humdrumr.ccml.gtcmt.gatech.edu/articles/HumdrumSyntax.html
- **`**kern`.** Pitch spelling is explicit as letter plus `#`/`-`/`n`, and accidentals are written even when implied by the key. Durations are reciprocal numbers. Chords are space-separated tokens in one spine and must share a duration.
- **Voices.** Voices are separate spines, created and merged by spine split `*^` and join `*v`.
- **Ties, slurs, phrases.** Ties use `[ _ ]`, slurs `( )`, phrases `{ }`. There is no generic way to encode curved lines. "**kern is designed to facilitate analytic applications rather than music printing or sound generation." https://www.ccarh.org/publications/data/humdrum/vivaldi-op8/files/kern_hlp.txt
- **Analysis annotations.** Analyses are *parallel spines* of other exclusive types, aligned record by record and produced by toolkit filters. The toolkit is reviewed at https://mtosmt.org/issues/mto.96.2.7/mto.96.2.7.wild.html and in Huron 2002 [B07].
- **humlib.** A C++ parsing library built on `HumdrumFile` / `HumdrumLine` / `HumdrumToken`, with ticks-per-quarter timing. It is embedded in Verovio. BSD-2-Clause. The page showed 1,930 commits but no release or last-commit date. https://github.com/craigsapp/humlib
- **humdrumR.** An R package (v0.7.1.1 on the page) from Georgia Tech's Computational and Cognitive Musicology Lab. https://humdrumr.ccml.gtcmt.gatech.edu/articles/HumdrumSyntax.html

**As internal reasoning model vs interchange**
- *Strengths:*
  - The "many typed parallel views on one timeline" idea is exactly right for derived representations.
  - Trivially diffable, so good for corpora.
- *Weaknesses:*
  - The 2-D grid forces all spines onto shared record boundaries.
  - Overlapping and long-range structures need ad-hoc markers.
  - No stable per-note IDs, so annotations cannot reliably point at notes across edits.
- *Best use:* an interchange and corpus format, plus a conceptual model for "analysis spines". Not a mutable core.

## 3. MusicXML 4.0 — [B85]

**Data model (from the cited pages)**
- **Published.** Final W3C Community Group Report, 1 June 2021, editor Michael Good. Described as "a standard open format for exchanging digital sheet music". https://www.w3.org/2021/06/musicxml40
- **New in 4.0.**
  - `<numeral>` and its children (`<numeral-root>`, `<numeral-alter>`, `<numeral-key>`, etc.) for Roman numeral and Nashville analysis, with `<function>` deprecated.
  - Listening and assessment elements, swing, concert-score and transposition support, single-file `.mxl` part linking, and new sounds.
  - https://www.w3.org/2021/06/musicxml40/version-history/40
- **`<harmony>`.** One or more harmony-chord groups, each with `<root>`, `<numeral>` or `<function>`, plus `<kind>`, `<inversion>`, `<bass>` and `<degree>`. Stacked groups encode secondary functions ("V of II"). The `type` attribute distinguishes *explicit*, *implied* and *alternate* analyses. https://www.w3.org/2021/06/musicxml40/musicxml-reference/elements/harmony
- **Not detailed in the pages fetched.** The fetched pages did not detail partwise vs timewise layout, `<chord/>`, `<voice>`, `<backup>`/`<forward>` or `<pitch>` step/alter/octave. These are standard MusicXML features [details from prior knowledge, not re-verified here].

**License and maintenance.** A W3C Community Group report; not a W3C Standard. The Community Group continues to work on it. A "MusicXML 4.1 Draft" mirror appeared in search results: https://davidmatthew-ie.github.io/musicxml/musicxml-reference/elements/numeral/ (search result only).

**As internal reasoning model vs interchange**
- *Strengths:* universal interchange, spelled pitches, notational completeness. Version 4.0 can even carry Roman-numeral analysis and alternate readings.
- *Weaknesses as a core:*
  - Notation-first: time is implicit through `<backup>`/`<forward>`.
  - Measure-bound structure.
  - Analysis attached only at harmony points.
  - No general pointer mechanism for arbitrary note groups.
- *Best use:* interchange only, the primary import/export format for notation apps.

## 4. MEI (Music Encoding Initiative), v5.x — [B22], [B23], [B86]

**Data model**
- **Score hierarchy.** `section` > `measure` > `staff` > `layer`, with layers as voices. Events (`note`, `chord`, `rest`) sit in layers.
- **Control events.** Slurs, dynamics and similar are *control events*, positioned by `@tstamp`/`@tstamp2` (which can reach into later measures) or by ID pointers. `beamSpan` handles beams across barlines with `@plist`/`@startid`/`@endid`.
- **Overlap.** "slurs, unlike ties, may overlap".
- **Pitch.** "MEI always captures written pitches" (`@pname`, `@oct`, `@accid`/`@accid.ges`), with transposition attributes.
- https://music-encoding.org/guidelines/v5/content/cmn.html
- **Annotations.** `<annot>` ("a statement explaining the text or indicating the basis for an assertion") can point at arbitrary participants via `@plist`, or at ranges via `@startid`/`@endid`. This is MEI's main standoff mechanism for overlapping analytic groupings. https://music-encoding.org/guidelines/v5/elements/annot.html
- **Analysis.**
  - Event attributes: `@intm` (melodic interval, Parsons, diatonic or semitone forms), `@inth`, `@deg` (scale degree), `@mfunc` (melodic function, Humdrum embel syntax) and `@pclass`.
  - `<harm>` labels point via `@chordref` to `<chordDef>` in a `<chordTable>`. "MEI separates the encoding of harmonic labels from the encoding of the interpretation of those labels."
  - https://music-encoding.org/guidelines/dev/content/analysisharm.html
- **Presentation vs content.** Layouts are separate trees pointing at content `xml:id`s, so many layouts can share one content tree. https://music-encoding.org/downloads/ISMIR2012.pdf
- **Variants.** MEI inherits TEI-style critical apparatus (`<app>`/`<rdg>`) per [B22] (https://archives.ismir.net/ismir2011/paper/000011.pdf). This was not re-checked in the v5 pages fetched here.

**License and maintenance.** The guidelines PDF v5.1 was released 23 Jan 2025 under the Educational Community License 2.0, DOI 10.5281/zenodo.14795519 (https://zenodo.org/records/10040258/latest). MEI 5.0 was announced Sept 2023 (https://music-encoding.org/update/2023/09/07/mei-5-released.html). A 6.0-dev guidelines tree exists online (https://music-encoding.org/guidelines/dev/mei-all/content/index.html).

**As internal reasoning model vs interchange**
- *Strengths:*
  - Stable IDs everywhere.
  - Pointer-based standoff (`@plist`, `@startid`/`@endid`, `@corresp`) handles overlapping hierarchies.
  - Explicit separation of labels from interpretations.
  - Scholarly provenance and variants.
  - The closest existing format to "events + inferred, attributed structure".
- *Weaknesses:* an XML tree still privileges measure/staff/layer; very large schema; analysis vocabulary is thin compared with the research literature.
- *Best use:* an archival and scholarly interchange format and a design reference for annotation anchoring. Its *pointer discipline* is worth adopting internally.

## 5. partitura (Python) — [B83], [B84]

**Data model**
- A `Part` "acts as a timeline consisting of a number of discrete timepoints". Each timepoint references elements starting or ending there, and each element references its start and end timepoints. https://github.com/CPJKU/partitura/blob/v1.2.0/docs/source/introduction.rst
- Elements can reference each other; for example, a slur references its start and end notes.
- When the data comes from MIDI, the package estimates spelling (ps13s1), voices (VoSA) and key (Krumhansl–Shepard). https://arxiv.org/pdf/2201.13144
- Outputs include note arrays ("lists of timed pitched events") and piano rolls. Inputs are MEI, MusicXML, kern and MIDI. Score–performance alignments are read from match/corresp files. https://www.arxiv.org/abs/2206.01071

**License and maintenance.** Apache-2.0. Version 1.9.1 released 7 Dec 2026 (actively maintained). https://pypi.org/project/partitura

**As internal reasoning model vs interchange**
- *Strengths:* time-point-centric model (not measure-centric), explicit performance alignment, and clean array exports for ML.
- *Weaknesses:* limited analytic annotation layer; inferred attributes (spelling, voice, key) are written into the score without provenance or alternatives.
- *Best use:* a model for the *observable-event + timeline* layer and for performance alignment.

## 6. Verovio (C++ engraving library) — [B82]

- **What it is.** "A library and toolkit for engraving MEI music notation into SVG". C++20, with JS, Python, Java, Swift and Go bindings.
- **Inputs.** MEI (primary), PAE, Humdrum, Musedata, MusicXML, EsAC, ABC.
- **License and version.** LGPL-3.0-only. Version 6.4.1 released 3 Nov 2026 (actively maintained). https://pypi.org/project/verovio/
- **Internals.** Its object model mirrors MEI. It embeds humlib for Humdrum (https://github.com/craigsapp/humlib).
- **As internal reasoning model vs interchange.** A rendering back end, not a reasoning model. It is valuable because it keeps MEI IDs in its output [B82], so an engine can map clicks and highlights back to events.

## 7. OpenMusic (IRCAM, Lisp) — [B71], [B72]

**Data model**
- **Score objects.** Score classes are note, chord and chord-seq (harmonic); voice (rhythmic); and poly and multi-seq (polyphonic).
- **Two time models.** "Linear representations are based on the absolute duration of events - in milliseconds" (chord-seq, multi-seq). Voices and polys use measured rhythm trees. https://openmusic-project.github.io/openmusic/doc/om-manual/Score-Objects-Intro
- **Rhythm trees.** `(D S)` nested lists: D is a time extent and S a list of proportions or sub-trees. Negative numbers are rests, floats are ties, 0 is a grace note. Polyphonies, voices, measures and groups are all expressed as rhythm trees. https://openmusic-project.github.io/openmusic/doc/om-manual/OMRT
- **Patches.** Musical objects are values flowing through visual functional programs (patches and the "maquette" timeline). https://github.com/openmusic-project/openmusic/

**License and maintenance.** GPL-3.0, built with the commercial LispWorks. The repository showed 3,937 commits but no Releases on the fetched page. https://github.com/openmusic-project/openmusic/

**As internal reasoning model vs interchange**
- *Strengths:* functional, value-oriented transformations. Rhythm trees are an elegant hierarchical rhythm representation that keeps proportions.
- *Weaknesses:* hard split between linear (ms) and measured objects; little persistent analysis or provenance.
- *Best use:* inspiration for the transformation API and for rhythm-tree-based metrical views.

## 8. PWGL / PWConstraints / ENP (Laurson et al.) — [B73]

- A visual Lisp environment integrating ENP notation, PWConstraints and score rules over pattern-matched score accessors. https://muse.jhu.edu/article/188575/pdf ; course overview https://ccrma.stanford.edu/courses/2SI/resources/PWGL-Overview.htm ; PWGL book PDF https://ccrma.stanford.edu/courses/124/resources/PWGL-book.pdf
- **License and maintenance.** Not stated on the fetched pages. PWGL is widely reported to be no longer actively developed [prior knowledge; not verified].
- **As internal reasoning model vs interchange.** A model for constraint rules written over score *views* (melodic windows, harmonic slices).

## 9. Strasheela (Oz) — [B74]

- "Strasheela is a highly generic constraint-based computer aided music composition system". The motivation page is dated 2006-06-05. https://strasheela.sourceforge.net/strasheela/doc/StrasheelaMotivation/index.html
- **Score model.** Temporal containers holding notes whose attributes are constraint variables, per the thesis and publications. https://strasheela.sourceforge.net/strasheela/doc/Publications.html
- **Maintenance.** The SourceForge-era pages suggest it is dormant. No recent release was seen.
- **As internal reasoning model vs interchange.** A model for making the score hierarchy *itself* the constraint model. Not usable as a dependency today.

## 10. bach (Max library; Agostini & Ghisi) — [B75]

- Adds rational numbers and the "llll" (Lisp-like linked list) data type to Max. Notation supports classical and proportional notation, rhythm trees, grace notes and polymetre, with MusicXML and MIDI I/O. https://www.bachproject.net/features
- **License and maintenance.** GPLv3 (commercial use by arrangement), funded via Patreon. https://www.bachproject.net/features
- **Version.** The Cycling '74 package page shows v0.8.3, with no date. https://cycling74.com/packages/bach
- **Note slots.** Per-note "slots" for arbitrary user data are described in [B75] (HAL: https://hal.archives-ouvertes.fr/hal-01264453), not on the fetched features page.
- **As internal reasoning model vs interchange.** A real-time CAC model and an example of open-ended per-note annotation (slots). Not a reasoning core.

## 11. Dorico (Steinberg) — semantic notation model

- **Implicit rests and re-notation.** "Implicit rests automatically fill the gaps between the notes you input". Notes are re-notated (split, tied, merged) when the metre or position changes. https://steinberg.help/dorico/v3/en/dorico/topics/program_concepts/program_concepts_notes_rests_c.html
- **Spreadbury's development diary (18 Dec 2014).**
  - The core is a stream of notes with pitches and durations, close to how a listener perceives music.
  - "tied notes are treated as single events, regardless of their duration".
  - Grace notes are stored with the rhythmic note they precede.
  - Musical concepts are kept distinct from engraving details.
  - https://blog.dorico.com/2014/12/development-diary-part-nine/
- **License.** Proprietary.
- **As internal reasoning model vs interchange.** The best industrial evidence for an *event-first* model in which notation (bars, ties, rests) is derived. That is the observable/inferred split applied to notation itself.

## 12. Cubase / Nuendo Chord Track (Steinberg)

- **Follow Chord Track modes:**
  - Chords & Scales: "maintains the intervals of the original chord or scale as far as possible".
  - Root Notes.
  - Voicings: fit to a voicing library.
  - Single Voice: map to one voice of the voicing, with master/slave tracks.
  - Applied to MIDI and VariAudio segments.
  - https://steinberg.help/nuendo/v8/en/cubase_nuendo/topics/chord_functions/chord_functions_follow_chord_track_r.html
- **Overview.** Chord track overview page (search result only): https://steinberg.help/nuendo/v10/en/cubase_nuendo/topics/chord_functions/chord_functions_chord_track_c.html
- **As internal reasoning model vs interchange.** An industrial example of a *harmony layer that constrains note content*: notes are re-mapped when chord or scale events change. It is a one-way re-mapping, with no stored note-to-chord-tone roles and no record of why a note is where it is.

## 13. Logic Pro Chord Track and Session Players (Apple)

- "Chords are contained on the global Chord track in the global tracks area and as region chords on Session Player regions."
- Players follow the Chord track unless the region has its own chords. With no chord at a position, they play the project key's tonic.
- https://support.apple.com/guide/logicpro/lgcp70dd5af3/mac
- **As internal reasoning model vs interchange.** Two-level harmonic scoping (global and per-region override) is a simple, useful pattern for layered harmonic context.

## 14. Scaler 3 (Plugin Boutique)

- "Detect chords, keys and scales from MIDI and Audio, then discover compatible chords that match your music."
- Over 1,000 chord sets, automatic voice leading, voicing options, "Motions" (pattern performance) and plugin hosting. https://www.pluginboutique.com/products/14563-Scaler-3
- **License.** Commercial.
- **As internal reasoning model vs interchange.** Shows market demand for chord, key and scale *detection* feeding *generation*. Its internal model is not documented.

## 15. Melodyne 5 (Celemony) — note objects from audio

- Note Assignment Mode aims "to establish an exact, one-to-one correspondence between the notes displayed and those that were actually played".
- **Kinds of blobs:**
  - Active notes are solid blobs.
  - *Potential* notes are hollow alternative-pitch silhouettes that the user can activate.
  - Silent notes have length but no pitch.
  - Percussive and Universal modes treat chords as single "time-slice" blobs.
- The page treats detection as interpretation (overtone or octave errors, several plausible readings).
- https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live
- **As internal reasoning model vs interchange.** The clearest industrial UI for *ambiguity*: alternative candidates are stored and shown, and the user's choice is a distinct editing act from musical editing. That maps directly onto inferred-layer confirmation in a symbolic engine.

## 16. Ontologies and knowledge graphs (Polifonia, ChoCo, MusicOWL, Music Ontology)

- **Polifonia Music Representation Ontology.**
  - Models *annotations* of musical objects "interpreted through an existing theory", by human or algorithmic agents.
  - Annotations attach to time-identifiable *fragments* and describe nested "musical projections" (notes, chords).
  - "An annotation is either the subjective result of an analysis ... or objective".
  - 78 classes; CC BY 4.0.
  - https://github.com/polifonia-project/music-representation-ontology ; network paper https://cris.unibo.it/retrieve/0aab76bc-aacc-4717-b883-85d6c1a8cdce/978-3-031-47243-5_17.pdf
- **ChoCo.**
  - 20,086 JAMS files from 18 datasets, about 30M triples.
  - Harte and Roman chord ontologies; labels converted via music21.
  - CC BY 4.0, except three subsets under CC BY-NC-SA 4.0.
  - https://www.nature.com/articles/s41597-023-02410-w.pdf
- **MusicOWL.** Score-content OWL ontology, https://github.com/jimjonesbr/musicowl.
- **Music Ontology.** Production-chain RDF ontology, https://archives.ismir.net/ismir2007/paper/000417.pdf.
- **As internal reasoning model vs interchange.** Triples are too verbose and slow for a note-level core. However, the *annotation pattern* (agent + theory + fragment + projection + confidence) is the right schema for the engine's inferred layer, and RDF/JAMS is a sensible export target.

## 17. Incremental computation infrastructure (Rust)

- **Salsa.** Memoised queries over versioned inputs with red-green dependency revalidation. Used by rust-analyzer and rustc. https://rustc-dev-guide.rust-lang.org/queries/salsa.html ; durable incrementality https://rust-analyzer.github.io/blog/2023/07/24/durable-incrementality.html
- **Version.** The crate docs show versions 0.28.x (https://docs.rs/salsa/0.28.5); the license was not checked on that page.
- **Relevance.** A direct architectural template: note and event store as inputs; spelling, key, harmony, voice, pattern and constraint-violation layers as derived queries, recomputed only where an edit invalidates them. See [B93] for the theory.

---

## Summary table

| System | Core unit | Hierarchy | Overlap mechanism | Spelling | Analysis layer | License | Activity (latest seen) |
|---|---|---|---|---|---|---|---|
| music21 | Music21Object in Streams | Score/Part/Measure/Voice | multi-site + Spanners | yes | RomanNumeral, key analysers (computed, not persisted) | BSD-3 | v10.5.2, 28 Oct (2026 likely) |
| Humdrum/kern | token in spine/record | flat grid + spine split/join | parallel spines, markers | yes | analysis spines | humlib BSD-2 | humlib active (no release dates) |
| MusicXML 4.0 | note in measure | part/measure | limited (start/stop types) | yes | `<harmony>`/`<numeral>`, alternate type | W3C CG report | 4.0 June 2021 |
| MEI 5.x | event in layer | section/measure/staff/layer | IDs, @plist, control events, standoff annot | yes (written) | @deg/@intm/@mfunc, harm→chordDef | ECL-2.0 | 5.1 PDF Jan 2025; 6.0-dev |
| partitura | element on timepoints | Part timeline | references | estimated if from MIDI | minimal | Apache-2.0 | 1.9.1, Dec 2026 |
| Verovio | MEI object model | MEI | MEI | — | — | LGPL-3.0 | 6.4.1, Nov 2026 |
| OpenMusic | score object value | rhythm trees | — | yes | — | GPL-3.0 | no releases shown |
| bach | llll / notation objects | rhythm trees | slots | yes | user slots | GPL-3.0 | v0.8.3 (undated) |
| Dorico | note event in flow | derived bars | n/a (proprietary) | yes | — | proprietary | commercial |
| Polifonia / ChoCo | RDF annotation | projection nesting | fragments + annotations | — | theory-relative, attributed | CC BY 4.0 | 2023 |
