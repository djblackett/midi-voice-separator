# Annotated bibliography: symbolic music representation for a general-purpose musical intelligence engine

Compiled 2026-12-20. Each entry gives a citation, a "Verified via" line naming the public URL where its existence and bibliographic details were confirmed (search result or fetched page), and a short annotation keyed to the report's questions:

- **[REP]** observable events vs inferred structure
- **[HIER]** hierarchy vs overlapping or graph structure
- **[EQ]** equivalence at different levels (pitch class, scale degree, contour, rhythm, harmony, function, theme)
- **[PAT]** pattern discovery and matching
- **[XFORM]** transformations
- **[CONS]** constraints
- **[PROV]** provenance and ambiguity

Conventions:
- A DOI is given only where one appeared in a page or search result seen during this work. Where no DOI was seen, a stable URL is given instead.
- "[unverified — from prior knowledge]" marks details that could not be confirmed online during this pass. No URLs were invented for these.
- "Partly verified" means the work itself was confirmed but one detail, such as a co-author or the venue, comes from prior knowledge. The entry says which detail.

Entry IDs (e.g. `[B07]`) are used for cross-reference in `synthesis-notes.md`.

---

## A. Representation frameworks and foundations

**[B01] Wiggins, G., Miranda, E., Smaill, A., & Harris, M. (1993).** A framework for the evaluation of music representation systems. *Computer Music Journal*, 17(3), 31–42.
Verified via: https://homes.luddy.indiana.edu/donbyrd/Teach/PapersEtcByOthers/Wiggins_EvalOfMusicRepsCMJ93.pdf (fetched; vol/issue/pages confirmed) ; https://www.dai.ed.ac.uk/daidb/papers/documents/jp323.html
The paper rates representations on two orthogonal axes. *Expressive completeness* is how much raw musical detail a system keeps. *Structural generality* is how well it can express and manipulate higher-level structure. A raw waveform scores high on the first and low on the second, and MIDI is weak on hierarchy. **[REP][HIER]** This is the cleanest yardstick for an engine that must hold both observable events and inferred structure, and it argues for keeping the two dimensions separate in the design.

**[B02] Harris, M., Smaill, A., & Wiggins, G. (1991).** Representing music symbolically (the CHARM paper). DAI Research Paper 562, University of Edinburgh; Proc. IX Colloquio di Informatica Musicale.
Verified via: https://www.dai.ed.ac.uk/daidb/papers/documents/rp562.html
The paper introduces CHARM (Common Hierarchical Abstract Representation for Music). Pitch and time are abstract data types defined by the operations and laws they obey, not by one concrete encoding. Arbitrary groupings ("constituents") are defined over event sets. **[REP][HIER][EQ]** Because pitch is abstract, equivalence systems such as pitch class, diatonic or MIDI number become interchangeable implementations. It is the direct ancestor of "typed views over one event store".

**[B03] Smaill, A., Wiggins, G., & Harris, M. (1993).** Hierarchical music representation for composition and analysis. *Computers and the Humanities*, 27(1), 7–17.
Verified via: https://www.dai.ed.ac.uk/papers/documents/jp322.html ; JSTOR record 30200279 shown at https://katalog.lib.cas.cz/KNAV/EdsRecord/edsjsr,edsjsr.30200279
This is the journal statement of CHARM. Constituents are named, attributed groupings of events. Constituents may share events, so the structure is a general set system rather than a strict tree. **[HIER][PROV]** Constituents carry a "specification" saying why they exist (phrase, motif, voice), an early form of typed, explainable annotations over shared events.

**[B04] Wiggins, G., Harris, M., & Smaill, A. (c. 1990).** Music representation — between the musician and the computer. Chapter in a Springer (London) edited volume. *Partly verified*: the title, authors and chapter were confirmed online; the year and the volume's name are from prior knowledge.
Verified via: https://link.springer.com/chapter/10.1007/978-1-4471-3571-5_7 — DOI seen in search result: 10.1007/978-1-4471-3571-5_7 ; https://www.research.ed.ac.uk/en/publications/music-representationbetween-the-musician-and-the-computer/
An early position paper from the CHARM group. It argues that the representation should sit between musician-level concepts and machine encodings. It also argues that the abstraction boundary matters more than any particular file format. **[REP]**

**[B05] Dannenberg, R. B. (1993).** Music representation issues, techniques, and systems. *Computer Music Journal*, 17(3), 20–30.
Verified via: https://kilthub.cmu.edu/articles/journal_contribution/A_Brief_Survey_of_Music_Representation_Issues_Techniques_and_Systems/6587204 (CMU repository record; title there "A Brief Survey of Music Representation Issues, Techniques and Systems"). Pages are from prior knowledge.
This survey covers levels of representation (signal, performance, notation), time models, hierarchy and the problem of multiple simultaneous hierarchies. **[HIER][REP]** It names the core tension that notation, performance and analysis each want a different primary tree. That tension motivates a non-tree core with multiple projected hierarchies.

**[B06] Selfridge-Field, E. (Ed.) (1997).** *Beyond MIDI: The Handbook of Musical Codes.* MIT Press.
Verified via: https://wiki.ccarh.org/wiki/Beyond_MIDI:_The_Handbook_of_Musical_Codes ; review at https://mtosmt.org/issues/mto.99.5.4/mto.99.5.4.schaffer.html
This is the standard comparative survey of music codes such as DARMS, SCORE, MuseData, Humdrum/kern and NIFF. It sorts them by purpose: sound, notation or analysis. **[REP]** Its main lesson is that every code privileges one use, so an engine needs an internal model that is not any one interchange format.

**[B07] Huron, D. (2002).** Music information processing using the Humdrum toolkit: Concepts, examples, and lessons. *Computer Music Journal*, 26(2), 11–26.
Verified via: https://muse.jhu.edu/article/7904/pdf (fetched; vol/issue/pages confirmed). Also review of the toolkit: https://mtosmt.org/issues/mto.96.2.7/mto.96.2.7.wild.html
Humdrum represents music as parallel typed "spines" in time-aligned records. Analysis spines (harmony, scale degree, intervals) sit beside note spines and are produced by small composable filters. **[REP][EQ][PROV]** It shows that derived representations work best as first-class, explicitly typed parallel streams that can be regenerated rather than hand-edited.

**[B08] Conklin, D., & Witten, I. H. (1995).** Multiple viewpoint systems for music prediction. *Journal of New Music Research*, 24(1), 51–73.
Verified via: https://core.ac.uk/download/44290158.pdf ; https://researchcommons.waikato.ac.nz/entities/publication/bfc597ad-fe42-46ed-976e-50a74938a45e. Volume and pages are from prior knowledge.
A *viewpoint* is a typed function from an event sequence to a derived attribute such as pitch interval, contour, scale degree or inter-onset ratio. Viewpoints can be linked (products) or threaded (sampled at selected positions). Predictions from many viewpoints are combined. **[EQ][PAT]** This is the canonical formalism for "equivalence at different levels": each viewpoint *is* an equivalence relation over events, so viewpoints should be computed lazily from a single event layer.

**[B09] Pearce, M. T. (2005).** *The Construction and Evaluation of Statistical Models of Melodic Structure in Music Perception and Composition.* PhD thesis, City University London.
Verified via: https://openaccess.city.ac.uk/id/eprint/8459/
This thesis introduced IDyOM (Information Dynamics of Music). It combines variable-order Markov models over many viewpoints with short-term and long-term models. **[EQ][PAT]** It shows empirically which derived representations best predict listeners' expectations, a useful guide for choosing default "views".

**[B10] Pearce, M. T. (2018).** Statistical learning and probabilistic prediction in music cognition: Mechanisms of stylistic enculturation. *Annals of the New York Academy of Sciences*, 1423(1), 378–395.
Verified via: https://www.ncbi.nlm.nih.gov/pmc/articles/PMC6849749/. Volume and pages are from prior knowledge.
An accessible review of IDyOM and its evidence base. It is useful for justifying probabilistic, expectation-based scoring of candidate interpretations (e.g. segmentation boundaries) inside an engine. **[REP][PROV]**

**[B11] Whorley, R. P. (2013).** *The Construction and Evaluation of Statistical Models of Melody and Harmony.* PhD thesis, Goldsmiths, University of London.
Verified via: https://research.gold.ac.uk/id/eprint/9547
This thesis extends multiple-viewpoint modelling from melody to four-part harmony, with viewpoints spanning voices. **[EQ][HIER]** It shows where the sequence-only viewpoint formalism strains when vertical (chord) and horizontal (voice) structure must be modelled jointly.

**[B12] Conklin, D., & Bergeron, M. (2008).** Feature set patterns in music. *Computer Music Journal*, 32(1), 60–70.
Verified via: https://www.ehu.eus/cs-ikerbasque/conklin/papers/cmj08.pdf ; https://muse.jhu.edu/article/233898. Pages are from prior knowledge.
In this paper a pattern is a sequence of *feature sets* (conjunctions of viewpoint values) rather than concrete notes, and patterns are mined from a corpus. **[PAT][EQ]** This is a strong model for "match by any combination of equivalences" queries, such as "same contour and same rhythm but any pitch".

**[B13] Cambouropoulos, E. (1998).** *Towards a General Computational Theory of Musical Structure.* PhD thesis, University of Edinburgh.
Verified via: https://era.ed.ac.uk/items/e8c06550-bf71-4759-9b5b-4edae27aa666
The thesis integrates local boundary detection, pitch-interval encoding with general pitch interval representations, and similarity-based categorisation of segments (motivic classes) into one theory of musical structure. **[EQ][PAT][HIER]** It argues that segmentation and categorisation are mutually dependent, a key reason inferred structure should be revisable and computed jointly.

**[B14] Marsden, A. (2001).** Representing melodic patterns as networks of elaborations. *Computers and the Humanities*, 35(1), 37–54.
Verified via: https://eprints.lancs.ac.uk/id/eprint/4310/ ; DOI seen via unpaywall link: 10.1023/A:1002705506386. Issue and pages are from prior knowledge.
Melodies are represented as directed networks in which notes are derived from simpler structures by elaboration operations such as passing, neighbour and arpeggiation. The result is a *network*, not a strict tree. **[HIER][XFORM]** It is a clear argument that reduction structure is best seen as a graph of derivations, so the same surface note can participate in several elaborations.

**[B15] Marsden, A. (2010).** Schenkerian analysis by computer: A proof of concept. *Journal of New Music Research*, 39(3), 269–289.
Verified via: https://eprints.lancs.ac.uk/id/eprint/34349/ ; https://www.lancaster.ac.uk/people/marsdena/publications/ProofOfConcept.pdf. Volume and pages are from prior knowledge.
The paper derives candidate Schenkerian reductions by chart parsing over elaboration rules and ranks them with features learned from expert analyses. **[HIER][PROV]** It demonstrates the combinatorial explosion of reductions and the need to keep ranked alternatives rather than one answer.

**[B16] Kirlin, P. B., & Jensen, D. D. (2011).** Probabilistic modeling of hierarchical music analysis. In *Proc. 12th ISMIR*.
Verified via: https://archives.ismir.net/ismir2011/paper/000091.pdf (fetched)
Schenkerian analyses are encoded as maximal outerplanar graphs (MOPs) whose triangles are prolongations among three notes. Analyses are scored as products of learned triangle probabilities and found with dynamic programming (OPT-MOP). **[HIER][PROV]** The MOP is a principled middle ground between trees and arbitrary graphs.

**[B17] Kirlin, P. B., & Jensen, D. D. (2015).** Learning to uncover deep musical structure. In *Proc. AAAI-15*.
Verified via: https://doi.org/10.1609/AAAI.V29I1.9476 (DOI seen in search result) ; Kirlin dissertation page https://cs.rhodes.edu/~kirlinp/diss.html
The later, fuller version of [B16], with a corpus of expert analyses and an evaluation. **[HIER]**

**[B18] Yust, J. (2006).** *Formal Models of Prolongation.* PhD dissertation, University of Washington.
Verified via: https://www.mtosmt.org/docs/diss-index.php?id=261 (fetched abstract)
The dissertation proposes maximal outerplanar graphs as a model of prolongation, treating prolongation as relations among *motions* rather than notes. It extends this to counterpoint using 2-trees. **[HIER]** It is the theoretical source of the MOP representation used in [B16], and the best argument that prolongational structure is not naturally a tree of notes.

**[B19] Yust, J. (2018).** *Organized Time: Rhythm, Tonality, and Form.* Oxford University Press.
Verified via: https://academic.oup.com/book/32678/chapter/270656775 ; review https://mtosmt.org/issues/mto.20.26.4/mto.20.26.4.frederick.php
The book extends MOP-based structure to rhythm and form, treating temporal structure as networks of overlapping spans. **[HIER]**

**[B20] Finkensiep, C., & Rohrmeier, M. (2021).** Modeling and inferring proto-voice structure in free polyphony. In *Proc. 22nd ISMIR*.
Verified via: https://infoscience.epfl.ch/record/290874?ln=en ; https://zenodo.org/record/5624431
The paper introduces a generative model in which notes are explained by "proto-voice" operations (splits, spreads, repetitions) that build a graph over notes and slices, without presupposing fixed voices. **[HIER][REP]** It is directly relevant to any engine that must infer voices and reduction jointly from polyphonic note data, including MIDI.

**[B21] Renear, A., Mylonas, E., & Durand, D. (1996).** Refining our notion of what text really is: The problem of overlapping hierarchies. In N. Ide & S. Hockey (Eds.), *Research in Humanities Computing* 4. Oxford University Press.
Verified via: https://ideals.illinois.edu/items/9468
This paper is a critique of the "text is an ordered hierarchy of content objects" (OHCO) thesis. Real documents have several concurrent hierarchies that overlap, such as the verse and sentence structure of a poem. **[HIER]** The music analogue is exact: measures vs phrases vs slurs vs voices. Text encoding has addressed this with milestones, standoff markup and multiple trees over shared leaves.

**[B22] Hankinson, A., Roland, P., & Fujinaga, I. (2011).** The Music Encoding Initiative as a document-encoding framework. In *Proc. 12th ISMIR*.
Verified via: https://archives.ismir.net/ismir2011/paper/000011.pdf
The paper presents MEI as a framework, not a single format: modular, customisable (ODD), and inheriting TEI practice for critical apparatus and variants. **[PROV][HIER]** It is the best overview of how MEI uses IDs and pointers to cope with structures that a single XML tree cannot contain.

**[B23] Hankinson, A., Kepper, J., Pugin, L., Hartwig, M., & Roland, P. (2012).** Separating presentation and content in MEI. *Proc. ISMIR 2012* (venue inferred from the file name "ISMIR2012.pdf"; the PDF itself gives no venue).
Verified via: https://music-encoding.org/downloads/ISMIR2012.pdf (fetched)
The paper keeps musical content free of layout. Separate `<layout>` trees refer to content elements by `xml:id`, so many layouts can project one content tree. **[HIER][REP]** This is a concrete, implemented instance of "one semantic core, several projected hierarchies".

**[B24] Meredith, D. (Ed.) (2016).** *Computational Music Analysis.* Springer.
Verified via: https://link.springer.com/content/pdf/10.1007/978-3-319-25931-4.pdf — DOI prefix seen: 10.1007/978-3-319-25931-4
This edited volume covers GTTM implementations, Schenkerian modelling, pattern discovery, harmony, and more. Several entries below are chapters of it. **[all]**

## B. Music theory and cognition as computational models

**[B25] Lerdahl, F., & Jackendoff, R. (1983).** *A Generative Theory of Tonal Music.* MIT Press.
Verified via: https://ci.nii.ac.jp/ncid/BB04663124 (catalogue record) ; https://en.wikipedia.org/wiki/Generative_theory_of_tonal_music
GTTM defines four interlocking structures: grouping, metrical, time-span reduction and prolongational reduction. Each is governed by well-formedness and *preference* rules. **[HIER][PROV]** Two design lessons follow. First, separate hierarchies with explicit interaction rules are better than one tree. Second, preference rules naturally yield *ranked* interpretations rather than a single parse.

**[B26] Tojo, S., Hirata, K., & Hamanaka, M. (2013).** Computational reconstruction of cognitive music theory. *New Generation Computing*, 31(2), 89–113.
Verified via: https://dspace.jaist.ac.jp/dspace/bitstream/10119/11580/1/20064.pdf (fetched; details confirmed)
This paper describes exGTTM: each preference rule gets an adjustable weight, and normalised values are combined in cascaded weighted means. The analyser ATTA produces grouping, metrical and time-span structure. **[HIER][PROV]** The authors note that parameters must be tuned per piece, evidence that ambiguity resolution needs context and user control.

**[B27] Hamanaka, M., Hirata, K., & Tojo, S. (2016).** Implementing methods for analysing music based on Lerdahl and Jackendoff's Generative Theory of Tonal Music. In D. Meredith (Ed.), *Computational Music Analysis* (Springer).
Verified via: https://www.springerprofessional.de/implementing-methods-for-analysing-music-based-on-lerdahl-and-ja/6874640
A review chapter of the ATTA, FATTA, σGTTM and PTTA lineage of GTTM analysers and their interactive tools. **[HIER]**

**[B28] Hamanaka, M., Hirata, K., & Tojo, S. (2006).** Implementing "A Generative Theory of Tonal Music". *Journal of New Music Research*, 35(4), 249–277. [unverified — from prior knowledge]
The original journal account of ATTA. The JAIST PDF found in search turned out to be [B26], so this entry's details were not confirmed. **[HIER]**

**[B29] Lewin, D. (1987/2007).** *Generalized Musical Intervals and Transformations.* Yale University Press (1987); Oxford University Press reissue (2007).
Verified via: https://academic.oup.com/book/4583
Lewin defines a Generalized Interval System as a set of musical objects, a group of intervals and an interval function. He then generalises to transformation graphs and networks. **[XFORM][EQ]** This is the foundational formalism for treating transformations (transposition, inversion, and beyond) as first-class, composable objects, and for graphs whose edges are transformations rather than containment.

**[B30] Cohn, R. (1998).** Introduction to neo-Riemannian theory: A survey and a historical perspective. *Journal of Music Theory*, 42(2), 167–180.
Verified via: https://music.arts.uci.edu/abauer/3.1/notes/Cohn_Intro_nRT.pdf. Pages are from prior knowledge.
The standard introduction to P, L, R triadic transformations, parsimonious voice leading and the Tonnetz. **[XFORM][EQ]** Its relevance is that chord relations can be represented as a transformation graph that works without a key context, which complements functional (key-relative) labels.

**[B31] Tymoczko, D. (2006).** The geometry of musical chords. *Science*, 313(5783), 72–74.
Verified via: https://collaborate.princeton.edu/en/publications/the-geometry-of-musical-chords/. Issue and pages are from prior knowledge; no DOI was seen.
The paper models n-note chords as points in orbifolds, quotients of Rⁿ by octave, permutation and transposition equivalences. Voice leadings are paths between these points. **[EQ][XFORM]** It shows precisely how choosing an equivalence (O, P, T, I, C) changes the space, a model for parameterised equivalence in an engine.

**[B32] Callender, C., Quinn, I., & Tymoczko, D. (2008).** Generalized voice-leading spaces. *Science*, 320(5874), 346–348.
Verified via: https://collaborate.princeton.edu/en/publications/generalized-voice-leading-spaces/. Issue and pages are from prior knowledge.
The OPTIC framework: five equivalences (octave, permutation, transposition, inversion, cardinality) generate a family of spaces for chords, set classes, chord types, and so on. **[EQ]** It gives the most systematic menu of equivalence levels for vertical sonorities.

**[B33] Chew, E. (2014).** *Mathematical and Computational Modeling of Tonality: Theory and Applications.* Springer (International Series in Operations Research & Management Science, vol. 204).
Verified via: https://link.springer.com/book/9781461494744 ; series chapter records at https://econpapers.repec.org/RePEc:spr:isochp:978-1-4614-9475-1_3
The book covers the Spiral Array: pitches, chords and keys share one 3-D helical space, and keys are found by "centre of effect". **[EQ][REP]** It shows a geometric representation that lets pitch spelling, key finding and segmentation share one model.

**[B34] Chew, E. (2000).** *Towards a Mathematical Model of Tonality.* PhD thesis, MIT.
Verified via: https://dspace.mit.edu/handle/1721.1/9139
The thesis that originated the Spiral Array (see [B33]). **[EQ]**

**[B35] Longuet-Higgins, H. C. (1976).** Perception of melodies. *Nature*, 263, 646–653.
Verified via: https://www.nature.com/articles/263646a0
An early computational model that infers metre and key/spelling from a melody, with a two-dimensional (fifths by thirds) pitch lattice. **[REP][EQ]** It is the earliest clear case of separating the observable (keys pressed) from the inferred (spelled note names, metrical position).

**[B36] Longuet-Higgins, H. C., & Steedman, M. J. (1971).** On interpreting Bach. In *Machine Intelligence 6*. Edinburgh University Press.
Verified via: https://homepages.inf.ed.ac.uk/steedman/papers/music/longuethigginssteedman1971.pdf
Algorithms for inferring key and metre from fugue subjects. **[REP]** A classic that frames analysis as interpretation of underdetermined data.

**[B37] Rohrmeier, M. (2011).** Towards a generative syntax of tonal harmony. *Journal of Mathematics and Music*, 5(1), 35–53.
Verified via: https://www.bohrium.com/paper-details/towards-a-generative-syntax-of-tonal-harmony/811656954416988161-963. Volume, issue and pages are from prior knowledge.
A context-free grammar for functional harmony in which phrases expand into tonic, dominant and subdominant regions, with rules for applied dominants and modulation. **[HIER][EQ]** The result is harmony as a tree over chord *functions*, a level of equivalence above chord identity.

**[B38] Rohrmeier, M. (2020).** The syntax of jazz harmony: Diatonic tonality, phrase structure, and form. *Music Theory and Analysis*, 7(1), 1–63.
Verified via: https://zenodo.org/records/4618222 ; https://www.epfl.ch/labs/dcml/a-grammar-theory-of-jazz-harmony/. Volume and pages are from prior knowledge.
A full grammar of jazz harmony with prolongation, preparation (dominant/subdominant) and substitution rules. **[HIER][XFORM]** Substitution rules (e.g. tritone substitution) are explicit transformations within the grammar.

**[B39] Rohrmeier, M., & Moss, F. C. (2021).** A formal model of extended tonal harmony. In *Proc. 22nd ISMIR*.
Verified via: https://archives.ismir.net/ismir2021/paper/000071.pdf (fetched)
The paper extends harmonic grammar to "Tonfeld" categories (octatonic, hexatonic, fifth stacks) with no single overarching tonic, and allows multiple concurrent analyses. **[HIER][PROV]**

**[B40] Steedman, M. J. (1984).** A generative grammar for jazz chord sequences. *Music Perception*, 2(1), 52–77.
Verified via: https://www.research.ed.ac.uk/en/publications/a-generative-grammar-for-jazz-chord-sequences/ ; PDF https://homepages.inf.ed.ac.uk/steedman/papers/music/40285282.pdf. Volume and pages are from prior knowledge.
Rewrite rules generate twelve-bar blues variants from a skeleton. **[XFORM][HIER]** It is the founding example of harmony-as-grammar and of variants as derivations from a common source.

**[B41] Harasim, D., Rohrmeier, M., & O'Donnell, T. J. (2018).** A generalized parsing framework for generative models of harmonic syntax. In *Proc. 19th ISMIR*, 152–159.
Verified via: https://ismir2018.ismir.net/doc/pdfs/258_Paper.pdf ; https://ir.webis.de/anthology/2018.ismir_conference-2018.20. Pages are from prior knowledge.
The paper uses semiring parsing to give one implementation for counting, scoring and enumerating harmonic parses. **[HIER][PROV]** Semiring parsing is a good engineering pattern for keeping parse forests (all analyses) and switching between best-parse, k-best and marginal-probability queries.

**[B42] Temperley, D. (2001).** *The Cognition of Basic Musical Structures.* MIT Press.
Verified via: https://libcat.library.tamu.edu/Record/in00001646469 (catalogue) ; search result https://www.penguin.com.au/books/the-cognition-of-basic-musical-structures-9780262701051
Preference-rule models (Melisma) for metre, phrase, counterpoint (stream segregation), pitch spelling, harmony and key. **[REP][HIER][EQ]** It is a single coherent toolkit of *inferred* layers above notes, showing how they depend on one another (e.g. spelling depends on harmony and vice versa).

**[B43] Temperley, D. (2007).** *Music and Probability.* MIT Press.
Verified via: https://mtosmt.org/issues/mto.10.16.2/mto.10.16.2.casacuberta.html (review) ; https://libcat.library.tamu.edu/Record/in00004601997
The book recasts metre, key and pitch models as Bayesian generative models. **[PROV]** It is a principled basis for attaching probabilities and alternatives to inferred structure.

**[B44] Krumhansl, C. L., & Kessler, E. J. (1982).** Tracing the dynamic changes in perceived tonal organization in a spatial representation of musical keys. *Psychological Review*, 89(4), 334–368.
Verified via: https://static1.squarespace.com/static/61509123dbba3159acb3709f/t/615093380580ec0880020ca5/1380667475029/KrumhanslKessler1982TracingPerceviedTonalOrg-SpatialRep-Keys.pdf ; https://bibbase.org/network/publication/krumhansl-kessler-tracingthedynamicchangesinperceivedtonalorganizationinaspatialrepresentationofmusicalkeys-1982. Volume, issue and pages are from prior knowledge.
Probe-tone key profiles, the basis of the Krumhansl–Schmuckler key-finding correlation used in music21 and elsewhere. **[EQ]**

**[B45] Meredith, D. (2006).** The ps13 pitch spelling algorithm. *Journal of New Music Research*, 35(2), 121–159.
Verified via: https://research.gold.ac.uk/id/eprint/1007 ; DOI seen: 10.1080/09298210600834961 (informahealthcare page). Pages are from prior knowledge.
Pitch spelling from MIDI-like pitch numbers using a window of tonic likelihoods, with high accuracy on a large classical corpus. **[REP][PROV]** Spelling is a classic *inferred* attribute: an engine ingesting MIDI must store spelling as a revisable inference with confidence, not as ground truth.

**[B46] Meredith, D. (2007).** Computing pitch names in tonal music: A comparative analysis of pitch spelling algorithms. DPhil thesis, University of Oxford (Goldsmiths repository copy).
Verified via: https://research.gold.ac.uk/1006/1/COMP_Meredith_2007a.pdf (search result title "COMP Meredith 2007a"). The thesis title and degree are from prior knowledge.
A comparison of the Longuet-Higgins, Cambouropoulos, Temperley, Chew–Chen and ps13 spellers. **[REP]**

**[B47] Chew, E., & Chen, Y.-C. (2005).** Real-time pitch spelling using the Spiral Array. *Computer Music Journal*, 29(2), 61–76.
Verified via: https://music.informatics.indiana.edu/courses/I546/pdf/chew_chen.pdf ; https://researchr.org/publication/ChewC05/bibtex. Issue and pages are from prior knowledge.
Spelling by proximity to a moving centre of effect in the Spiral Array. **[REP][EQ]**

**[B48] Cambouropoulos, E. (2003).** Pitch spelling: A computational model. *Music Perception*, 20(4), 411–429.
Verified via: https://esf.ccarh.org/254-old/254_LiteraturePack1/Methods_Models/PitchSpell1_Cambouropoulos_PitchSpellmp2003.pdf. Issue and pages are from prior knowledge.
Spelling by minimising interval-spelling penalties within shifting windows. **[REP]**

**[B49] Foscarin, F., Audebert, N., & Fournier-S'niehotta, R. (2021).** PKSpell: Data-driven pitch spelling and key signature estimation. In *Proc. 22nd ISMIR*.
Verified via: https://arxiv.org/pdf/2107.14009 (fetched)
A recurrent neural network that jointly predicts spelling and key signature from pitch class and duration. **[REP]** It reinforces the point that spelling and key are coupled inferences.

**[B50] Pardo, B., & Birmingham, W. P. (2002).** Algorithms for chordal analysis. *Computer Music Journal*, 26(2), 27–49. *Partly verified*: the title, journal, volume, issue and year were confirmed as a citation in Raphael & Stoddard's paper, https://core.ac.uk/download/4193301.pdf. That citation lists Pardo alone; the co-author and pages are from prior knowledge.
The paper jointly segments and labels chords by template scoring and graph search. **[REP][HIER]** It shows that chord segmentation boundaries are themselves inferred and coupled to labels.

**[B51] Raphael, C., & Stoddard, J. (2004).** Functional harmonic analysis using probabilistic models. *Computer Music Journal*, 28(3), 45–52.
Verified via: https://muse.jhu.edu/article/172092 (fetched; details confirmed) ; earlier ISMIR 2003 version "Harmonic analysis with probabilistic graphical models" at https://core.ac.uk/download/4193301.pdf
An HMM over (key, chord function) states. Key and Roman-numeral function are inferred jointly. **[EQ][PROV]**

**[B52] Chen, T.-P., & Su, L. (2018).** Functional harmony recognition of symbolic music data with multi-task recurrent neural networks. In *Proc. 19th ISMIR*.
Verified via: https://ismir2018.ismir.net/doc/pdfs/178_Paper.pdf
A multi-task network that predicts key, degree, quality and inversion as separate heads. **[EQ]** It factors "Roman numeral" into orthogonal components, which is good evidence for storing harmony as a structured record rather than a string.

**[B53] Nápoles López, N., Gotham, M., & Fujinaga, I. (2021).** AugmentedNet: A Roman numeral analysis network with synthetic training examples and additional tonal tasks. In *Proc. 22nd ISMIR*.
Verified via: https://zenodo.org/records/5624533 ; https://ir.webis.de/anthology/2021.ismir_conference-2021.50/
Multi-task Roman numeral analysis with auxiliary tasks and synthetic data augmentation (transposition). **[EQ][XFORM]** Transposition augmentation is an explicit use of an equivalence class to generate training data.

**[B54] Neuwirth, M., Harasim, D., Moss, F. C., & Rohrmeier, M. (2018).** The Annotated Beethoven Corpus (ABC): A dataset of harmonic analyses of all Beethoven string quartets. *Frontiers in Digital Humanities*, 5, 16.
Verified via: https://www.frontiersin.org/articles/10.3389/fdigh.2018.00016/full — DOI 10.3389/fdigh.2018.00016 ; https://dcmlab.github.io/ABC
The paper introduces the DCML harmonic annotation standard: Roman numerals with local key, global key, phrase and cadence markers, attached to score positions in MuseScore files. **[EQ][PROV]** It is the most practical existing schema for storing functional analysis as structured, position-anchored annotations.

**[B55] Hentschel, J., Neuwirth, M., & Rohrmeier, M. (2021).** The Annotated Mozart Sonatas: Score, harmony, and cadence. *Transactions of the ISMIR*, 4(1).
Verified via: https://dblp.org/rec/journals/tismir/HentschelNR21 ; DOI seen: 10.5334/tismir.63 (https://refworks.reference-global.com/article/10.5334/tismir.63)
A refined DCML standard and corpus, with tooling (ms3) to extract notes, measures and labels into tables. **[EQ][PROV]**

## C. Geometric, string and MIR pattern methods

**[B56] Meredith, D., Lemström, K., & Wiggins, G. A. (2002).** Algorithms for discovering repeated patterns in multidimensional representations of polyphonic music. *Journal of New Music Research*, 31(4), 321–345.
Verified via: https://research.gold.ac.uk/id/eprint/1008. Issue and pages are from prior knowledge.
The paper introduces SIA and SIATEC: music as a point set (onset, pitch), with all maximal translatable patterns and their translational equivalence classes. **[PAT][EQ][XFORM]** Translation in onset by pitch space captures transposition and time-shift, and works natively on polyphony with no voice separation.

**[B57] Ukkonen, E., Lemström, K., & Mäkinen, V. (2003).** Geometric algorithms for transposition invariant content-based music retrieval. In *Proc. 4th ISMIR*.
Verified via: https://cs.helsinki.fi/u/vmakinen/papers/geometric_ismir_abstract.html
The paper presents algorithms P1–P3: exact (P1), partial (P2) and longest-overlap line-segment (P3) matching of a query point set within a polyphonic score, under transposition and time shift. **[PAT]** These are efficient primitives for "find this motif anywhere, in any voice".

**[B58] Meredith, D. (2013).** COSIATEC and SIATECCompress: Pattern discovery by geometric compression. MIREX 2013 submission.
Verified via: https://vbn.aau.dk/en/publications/cosiatec-and-siateccompress-pattern-discovery-by-geometric-compre
Compression-driven selection of translational equivalence classes that encode a piece compactly. **[PAT]** It frames analysis as finding the shortest description, a useful objective for ranking pattern hypotheses.

**[B59] Meredith, D. (2015).** Music analysis and point-set compression. *Journal of New Music Research*, 44(3), 245–270.
Verified via: https://vbn.aau.dk/en/publications/music-analysis-and-point-set-compression-2. Issue and pages are from prior knowledge.
The journal treatment of [B58], with evaluation on folk-song classification and pattern discovery. **[PAT]** See also Meredith's 2016 chapter in [B24]: https://vbn.aau.dk/ws/files/221242362/MeredithCMA2016.pdf

**[B60] Meredith, D. (2022).** Understanding and compressing music with maximal transformable patterns. arXiv:2201.11085.
Verified via: https://arxiv.org/pdf/2201.11085 (fetched)
The paper generalises SIA from translation to other transformations: inversion and a full contrapuntal class including retrograde, augmentation and diminution. **[PAT][XFORM]** It is the closest existing work to "pattern discovery parameterised by transformation group".

**[B61] Janssen, B., van Kranenburg, P., & Volk, A. (2017).** Finding occurrences of melodic segments in folk songs employing symbolic similarity measures. *Journal of New Music Research*, 46(2), 118–134.
Verified via: https://research-portal.uu.nl/en/publications/finding-occurrences-of-melodic-segments-in-folk-songs-employing-s/ ; DOI seen: 10.1080/09298215.2017.1316292. Issue and pages are from prior knowledge.
The paper compares alignment, wavelet, geometric and n-gram measures for finding variant motif occurrences against expert annotations (MTC-ANN). **[PAT][EQ]** It shows that no single equivalence or similarity measure dominates.

**[B62] Janssen, B., de Haas, W. B., Volk, A., & van Kranenburg, P. (2014).** Finding repeated patterns in music: State of knowledge, challenges, perspectives. In *Sound, Music, and Motion* (CMMR 2013), LNCS 8905, 277–297.
Verified via: the reference list of Ren et al. [B63], https://arxiv.org/pdf/2010.12325, which gives the DOI 10.1007/978-3-319-12976-1_18.
A survey of pattern discovery approaches and their evaluation problems. **[PAT]**

**[B63] Ren, I. Y., Volk, A., Swierstra, W., & Veltkamp, R. C. (2020).** A computational evaluation of musical pattern discovery algorithms. arXiv:2010.12325.
Verified via: https://arxiv.org/pdf/2010.12325 (fetched)
The paper compares MIREX pattern-discovery algorithms on JKU-PDD and MTC-ANN using pattern polling, classification and synthetic planted patterns. Algorithms disagree widely. **[PAT][PROV]** This is strong evidence that pattern outputs must be stored as competing hypotheses with provenance.

**[B64] Collins, T. (2011).** *Improved Methods for Pattern Discovery in Music, with Applications in Automated Stylistic Composition.* PhD thesis, The Open University.
Verified via: https://oro.open.ac.uk/30103
The thesis improves on SIA (e.g. SIACT, compactness trawling) and originates the evaluation framework later used in the MIREX "Discovery of Repeated Themes & Sections" task and the JKU Patterns Development Database. **[PAT]** Note: the MIREX task page itself could not be reached in search. Its existence and role are confirmed via the reference lists of [B63].

**[B65] Volk, A., & van Kranenburg, P. (2012).** Melodic similarity among folk songs: An annotation study on similarity-based categorization in music. *Musicae Scientiae*, 16(3), 317–339. *Partly verified*: only the title was confirmed, via a typeset.io PDF listing, https://typeset.io/pdf/melodic-similarity-among-folk-songs-an-annotation-study-on-596tmwscyb.pdf. The journal details are from prior knowledge.
Expert annotation of which musical dimensions (rhythm, contour, motifs, text) make folk-song variants similar. **[EQ][PAT]** It shows that musically meaningful equivalence is multi-dimensional and dimension-weighted, not a single metric.

**[B66] Crawford, T., Iliopoulos, C. S., & Raman, R. (1998).** String-matching techniques for musical similarity and melodic recognition. In W. B. Hewlett & E. Selfridge-Field (Eds.), *Melodic Similarity: Concepts, Procedures, and Applications* (Computing in Musicology 11). MIT Press.
Verified via: review of the volume, which discusses this chapter by title: https://www.mtosmt.org/issues/mto.99.5.4/mto.99.5.4.hofmann-engl.php (the review gives the volume date as 1999)
A catalogue of string-matching problems (exact, approximate, with gaps, transposition-invariant, δ/γ-approximate) mapped onto musical tasks. **[PAT][EQ]** It is the standard bridge between stringology and melody matching. It assumes monophonic sequences, the main contrast with the geometric methods in [B56] and [B57].

## D. Constraint-based and computer-assisted composition

**[B67] Anders, T., & Miranda, E. R. (2011).** Constraint programming systems for modeling music theories and composition. *ACM Computing Surveys*, 43(4), Article 30.
Verified via: https://researchportal.plymouth.ac.uk/en/publications/constraint-programming-systems-for-modeling-music-theories-and-co/. Volume and article number are from prior knowledge.
A survey of music constraint systems (PWConstraints, Situation, OMClouds, Strasheela, Cluster Engine, etc.) and how each represents the score so constraints can be applied to it. **[CONS][REP]** Its key point is that the expressiveness of a constraint system is bounded by the score representation it exposes, so the representation and constraint layer must be co-designed.

**[B68] Anders, T., & Miranda, E. R. (2010).** Constraint application with higher-order programming for modeling music theories. *Computer Music Journal*, 34(2), 25–38.
Verified via: https://muse.jhu.edu/article/383516/pdf. Issue and pages are from prior knowledge.
The paper separates *which* score objects a rule applies to (a higher-order "application" function) from the rule itself. **[CONS]** This is the right abstraction for an engine: constraints quantified over views (all chords, all consecutive soprano notes, all cadences).

**[B69] Pachet, F., & Roy, P. (2001).** Musical harmonization with constraints: A survey. *Constraints*, 6(1), 7–19.
Verified via: https://www.francoispachet.fr/wp-content/uploads/2021/01/pachet-01-Musical_Harmonization_with_Constraints.pdf. Volume and pages are from prior knowledge.
A survey of four-part harmonisation as constraint satisfaction. It argues that object-oriented, structured variables (chords as objects) beat flat note variables for efficiency and readability. **[CONS][REP]**

**[B70] Ebcioğlu, K. CHORAL expert system for Bach chorale harmonisation.** Three versions:
- **AAAI-86:** "An expert system for chorale harmonization", *Proc. AAAI-86*. Verified via: https://aaai.org/?p=41678 (fetched; the page describes CHORAL, its 270+ rules and the BSL logic language; the title was confirmed via the researchr record "Ebcioglu86-0").
- **1988 CMJ:** "An expert system for harmonizing four-part chorales", *Computer Music Journal* 12(3), 43–51. [unverified — from prior knowledge]
- **1992 chapter:** "An expert system for harmonizing chorales in the style of J.S. Bach", in Balaban, Ebcioğlu & Laske (Eds.), *Understanding Music with AI*, 294–333. Verified via: https://bachbib.bw.edu/script/bach2.pl?23=19506
This is the founding rule/constraint-based harmonisation system. Multiple "viewpoints" (chord skeleton, fill-in, melodic lines, Schenkerian sketch) are each governed by generate-and-test rules. **[CONS][HIER]** It is an early instance of several coordinated views of one score.

**[B71] Assayag, G., Rueda, C., Laurson, M., Agon, C., & Delerue, O. (1999).** Computer-assisted composition at IRCAM: From PatchWork to OpenMusic. *Computer Music Journal*, 23(3), 59–72.
Verified via: https://scilit.com/publications/02697435d0c4ba9505ba56393b7b7c95 ; PDF https://www.music.mcgill.ca/~gary/306/week11/Assayag_ComputerAssisted_1998.pdf. Volume, issue and pages are from prior knowledge.
This paper covers the history and design of the Lisp-based visual CAC environments. Musical objects (chord-seq, voice with rhythm trees) are values flowing through functional patches. **[REP][XFORM]** It is the strongest precedent for "music as immutable data transformed by composable functions".

**[B72] Bresson, J., Agon, C., & Assayag, G. (2011).** OpenMusic: Visual programming environment for music composition, analysis and research. In *Proc. 19th ACM International Conference on Multimedia* (open source software competition).
Verified via: https://api.crossref.org/works/10.1145%2F2072298.2072434 — DOI 10.1145/2072298.2072434 ; repository https://github.com/openmusic-project/openmusic/
A short overview of OM6 as open-source software. **[REP]**

**[B73] Laurson, M., Kuuskankare, M., & Norilo, V. (2009).** An overview of PWGL, a visual programming environment for music. *Computer Music Journal*, 33(1), 19–31.
Verified via: https://muse.jhu.edu/article/188575/pdf ; https://ccrma.stanford.edu/courses/2SI/resources/PWGL-Overview.htm. Pages are from prior knowledge.
PWGL integrates the ENP notation, PWConstraints and the score-rule system (pattern-matching rules over score accessors such as harmonic slices and melodic windows). **[CONS][PAT]** Its rules are written against pattern-matched "views" of the score.

**[B74] Anders, T. (2007).** *Composing Music by Composing Rules: Design and Usage of a Generic Music Constraint System.* PhD thesis, Queen's University Belfast.
Verified via: https://strasheela.sourceforge.net/strasheela/doc/Publications.html ; earlier paper Anders, Anagnostopoulou & Alcorn (2005), "Strasheela: Design and usage of a music composition environment based on the Oz programming model", https://rd.springer.com/chapter/10.1007/978-3-540-31845-3_23
Strasheela is a generic constraint system in Oz. Its extensible score model is built from temporal containers (simultaneous and sequential) holding notes whose attributes are constraint variables. **[CONS][HIER]** The score hierarchy *is* the constraint model, and it allows rules over pitch classes, scale degrees and harmony as separate typed variables.

**[B75] Agostini, A., & Ghisi, D. (2015).** A Max library for musical notation and computer-aided composition. *Computer Music Journal*, 39(2), 11–27.
Verified via: https://hal.archives-ouvertes.fr/hal-01264453 ; https://muse.jhu.edu/article/583482/pdf. Pages are from prior knowledge.
The bach library brings CAC into real-time Max via a nested-list data type (llll) and notation editors (bach.roll, bach.score). Notes carry arbitrary user "slots". **[REP][PROV]** User-defined typed slots on notes are a simple, useful annotation model, though with no relations between annotations.

## E. Knowledge graphs and ontologies

**[B76] Raimond, Y., Abdallah, S., Sandler, M., & Giasson, F. (2007).** The Music Ontology. In *Proc. 8th ISMIR*.
Verified via: https://archives.ismir.net/ismir2007/paper/000417.pdf ; https://zenodo.org/record/1415966
An RDF ontology for the music production chain (work, composition event, performance, recording, signal), built on the Event and Timeline ontologies. **[PROV]** Its event-based, time-anchored modelling is a good pattern for linking symbolic objects to performances and sources.

**[B77] Jones, J., de Siqueira Braga, D., Tertuliano, K., & Kauppinen, T. (2017).** MusicOWL: The music score ontology. In *Proc. International Conference on Web Intelligence (WI '17)*, ACM.
Verified via: DOI seen 10.1145/3106426.3110325 (https://unpaywall.org/10.1145%2F3106426.3110325) ; https://github.com/jimjonesbr/musicowl. The co-author list after Jones is from prior knowledge.
An OWL ontology for score content (notes, chords, measures, voices, staves), enabling SPARQL queries over scores. **[REP]** It shows both the possibility and the verbosity of encoding note-level content as triples.

**[B78] de Berardinis, J., Carriero, V. A., Jain, N., Lazzari, N., Meroño-Peñuela, A., Poltronieri, A., & Presutti, V. (2023).** The Polifonia Ontology Network: Building a semantic backbone for musical heritage. In *The Semantic Web — ISWC 2023*, LNCS 14266, 302–322.
Verified via: https://cris.unibo.it/retrieve/0aab76bc-aacc-4717-b883-85d6c1a8cdce/978-3-031-47243-5_17.pdf (fetched; authors and pages confirmed) ; DOI 10.1007/978-3-031-47243-5_17
A network of 15 modules (Core, Source, Instrument, Music Meta, Music Representation, Music Projection, Tunes, and others). Music Representation models *annotations* of musical objects under a chosen theory, by human or algorithmic agents, attached to time-identifiable fragments. **[PROV][EQ]** It is the most explicit existing ontology design for "analysis as attributed, theory-relative annotation". See also the module: https://github.com/polifonia-project/music-representation-ontology

**[B79] de Berardinis, J., Meroño-Peñuela, A., Poltronieri, A., & Presutti, V. (2023).** ChoCo: A chord corpus and a data transformation workflow for musical harmony knowledge graphs. *Scientific Data*, 10, 641.
Verified via: https://www.nature.com/articles/s41597-023-02410-w.pdf (fetched) — DOI 10.1038/s41597-023-02410-w ; PMC10511441. The article number is from prior knowledge.
ChoCo combines 18 chord datasets into 20,086 JAMS files, converts labels to Harte notation via music21, and builds an RDF graph of about 30M triples (Chord Ontology, Roman Chord Ontology). **[EQ][PROV]** It is a worked example of reconciling heterogeneous harmonic label vocabularies, a problem any engine importing annotations will face.

## F. Systems and formats (papers and specifications; details in software-notes.md)

**[B80] Cuthbert, M. S., & Ariza, C. (2010).** music21: A toolkit for computer-aided musicology and symbolic music data. In *Proc. 11th ISMIR*, 637–642.
Verified via: https://ismir2010.ismir.net/proceedings/ismir2010-108.pdf ; https://dspace.mit.edu/handle/1721.1/84963. Pages are from prior knowledge.
The founding paper of the most widely used Python symbolic toolkit. **[REP][EQ]**

**[B81] Ariza, C., & Cuthbert, M. S. (2011).** The music21 Stream: A new object model for representing, filtering, and transforming symbolic musical structures. In *Proc. ICMC 2011*.
Verified via: https://www.trecento.com/research/Ariza_Cuthbert_Stream_ICMC_2011.pdf (fetched)
Streams are ordered containers of timed elements. One element may live in several streams (multiple "sites", held by weak references) and resolve its context (clef, key) by searching those containers. **[HIER]** This is a pragmatic answer to overlapping containment, with the costs noted in software-notes.md.

**[B82] Pugin, L., Zitellini, R., & Roland, P. (2014).** Verovio: A library for engraving MEI music notation into SVG. In *Proc. 15th ISMIR*.
Verified via: https://archives.ismir.net/ismir2014/paper/000221.pdf ; https://boris.unibe.ch/153549
An engraving library whose internal object model mirrors MEI, and which keeps MEI IDs in the SVG output. **[REP]** Its relevance here is ID-stable rendering, which lets an engine map edits and annotations back to notation.

**[B83] Grachten, M., Cancino-Chacón, C., & Gadermaier, T. (2019).** partitura: A Python package for handling symbolic musical data. ISMIR 2019 Late-Breaking/Demo; arXiv:2201.13144.
Verified via: https://arxiv.org/pdf/2201.13144 (fetched)
A Part is a timeline of discrete time points. Elements register their start and end points, and slurs reference notes. MIDI import fills in spelling (ps13s1), voices (VoSA) and key (Krumhansl–Shepard). **[REP][PROV]** It is a clear "time-point-centric" alternative to container hierarchies.

**[B84] Cancino-Chacón, C., Peter, S. D., Karystinaios, E., Foscarin, F., Grachten, M., & Widmer, G. (2022).** Partitura: A Python package for symbolic music processing. In *Proc. Music Encoding Conference 2022* (Halifax); arXiv:2206.01071.
Verified via: https://www.arxiv.org/abs/2206.01071 (fetched)
The paper describes note arrays, piano rolls, MEI, MusicXML, kern and MIDI input, and score–performance alignment. **[REP]**

**[B85] W3C Music Notation Community Group (2021).** *MusicXML 4.0.* Final Community Group Report, 1 June 2021 (editor M. Good).
Verified via: https://www.w3.org/2021/06/musicxml40 (fetched) ; changes https://www.w3.org/2021/06/musicxml40/version-history/40
The interchange standard. Version 4.0 adds `<numeral>` (Roman numeral and Nashville analysis) inside `<harmony>`, and `type="alternate"` analyses. **[REP][EQ]**

**[B86] Music Encoding Initiative (2025).** *MEI Guidelines*, version 5.1 (PDF), released 23 January 2025; MEI 5.0 released September 2023.
Verified via: https://zenodo.org/records/10040258/latest (fetched; DOI 10.5281/zenodo.14795519; ECL-2.0) ; https://music-encoding.org/update/2023/09/07/mei-5-released.html
The scholarly encoding framework, with analytical attributes (`@deg`, `@intm`, `@mfunc`, `@pclass`), control events and `@plist` pointers (see software-notes.md). **[HIER][PROV][EQ]**

## G. Semantic editing and interactive music software research

**[B87] Farbood, M. M., Pasztor, E., & Jennings, K. (2004).** Hyperscore: A graphical sketchpad for novice composers. *IEEE Computer Graphics and Applications*, 24(1), 50–54.
Verified via: https://dblp.org/rec/journals/cga/FarboodPJ04.html ; https://opera.media.mit.edu/papers/IEEE2004.pdf. Issue and pages are from prior knowledge.
Users draw motifs and arrange them along a "sketch" timeline. Harmony is driven by a drawn tension curve, and the system fills in harmonic detail. **[REP][CONS]** It is an early case of editing at the level of motif and tension rather than notes, with the system maintaining consistency underneath.

**[B88] Papadopoulos, A., Roy, P., & Pachet, F. (2016).** Assisted lead sheet composition using FlowComposer. In *Principles and Practice of Constraint Programming (CP 2016)*, LNCS.
Verified via: DOI seen 10.1007/978-3-319-44953-1_48 (https://unpaywall.org/10.1007%2F978-3-319-44953-1_48) ; https://www.francoispachet.fr/wp-content/uploads/2021/01/roy-16b.pdf
Interactive lead-sheet composition: users fix some cells and the system fills the rest with style-consistent material under Markov constraints. **[CONS][REP]** It is the clearest research model of "edit some, regenerate the rest consistently".

**[B89] Pachet, F., Roy, P., & Carré, B. (2020).** Assisted music creation with Flow Machines: Towards new categories of new. arXiv:2006.09232.
Verified via: https://arxiv.org/pdf/2006.09232. The co-authors after Pachet are from prior knowledge.
A retrospective on the Flow Machines tools (FlowComposer, Reflexive Looper, etc.) and lessons from artist use. **[CONS]**

**[B90] Hadjeres, G., Pachet, F., & Nielsen, F. (2017).** DeepBach: A steerable model for Bach chorales generation. In *Proc. ICML 2017*, PMLR 70.
Verified via: https://proceedings.mlr.press/v70/hadjeres17a.html
A pseudo-Gibbs sampling model that supports user constraints (fixed notes, rhythms) and interactive regeneration of regions. **[CONS]** Its steerability via positional constraints is a template for neural "infill" inside a structured editor.

**[B91] Zhang, L. (2025).** Not that Groove: Zero-shot symbolic music editing. arXiv:2505.08203.
Verified via: https://arxiv.org/abs/2505.08203v1 (fetched)
The paper edits drum grooves from natural-language instructions via LLMs and a text grid notation, evaluated with automated symbolic "unit tests". **[XFORM]** The unit-test framing (checking musical properties after an edit) is directly reusable for validating semantic edits.

**[B92] Bougueng Tchemeube, R., Ens, J., Plut, C., Pasquier, P., Safi, M., Grabit, Y., & Rolland, J.-B.** Evaluating human-AI interaction via usability, user experience and acceptance measures for MMM-C: A creative AI system for music composition. arXiv:2504.14071 (2025). The year and venue are inferred from the arXiv identifier.
Verified via: https://arxiv.org/html/2504.14071v1 (fetched)
A user study of bar- and track-level infilling inside Cubase. **[CONS]** It shows that users want selection-scoped regeneration with standard undo, which bears on how edits and provenance should be logged.

## H. Incremental and structural computation analogues

**[B93] Acar, U. A. (2005).** *Self-Adjusting Computation.* PhD thesis, Carnegie Mellon University (CMU-CS-05-129).
Verified via: https://www.csd.cmu.edu/sites/default/files/phd-thesis/CMU-CS-05-129.pdf
Programs record a dynamic dependency graph and re-execute only the parts affected by an input change (change propagation, memoisation). **[REP]** This is the formal basis for recomputing inferred layers (spelling, harmony, patterns) incrementally after a note edit.

**[B94] Salsa / rustc query system documentation.** "How Salsa works", *Rust Compiler Development Guide*; rust-analyzer blog, "Durable incrementality" (24 July 2023).
Verified via: https://rustc-dev-guide.rust-lang.org/queries/salsa.html ; https://rust-analyzer.github.io/blog/2023/07/24/durable-incrementality.html ; crate docs https://docs.rs/salsa/0.28.5
Salsa organises computation as memoised queries over versioned inputs, with "red-green" revalidation of dependencies on change. "Durable" inputs skip revalidation when they rarely change. **[REP]** It is a production-proven architecture for an IDE-like music engine in Rust: notes as inputs, analyses as derived queries.

**[B95] Shapiro, M., Preguiça, N., Baquero, C., & Zawirski, M. (2011).** Conflict-free replicated data types. In *Proc. 13th International Symposium on Stabilization, Safety, and Security of Distributed Systems (SSS 2011)*, LNCS 6976.
Verified via: https://link.springer.com/doi/10.1007/978-3-642-24550-3_29 — DOI 10.1007/978-3-642-24550-3_29 ; PDF https://www.cs.tufts.edu/~nr/cs257/archive/marc-shapiro/CRDTs_SSS-2011.pdf. The LNCS volume number is from prior knowledge.
This paper introduces CRDTs: replicated data types that converge without coordination. **[PROV]** They matter only if collaborative or offline editing of the event layer is in scope. Stable IDs for events (needed anyway for annotation anchoring) are a prerequisite.

---

### Counts

- **Total entries:** 95 (B01–B95). B70 groups three Ebcioğlu items under one entry.
- **Fully verified online (title, authors, venue and year):** 87. B70 is counted here; its 1988 sub-item is flagged separately.
- **Partly verified (one detail from prior knowledge, flagged in the entry):** 7.
  - B04: year and volume.
  - B23: venue inferred from the file name.
  - B50: co-author and pages.
  - B65: journal details.
  - B77: co-authors after the first.
  - B89: co-authors after the first.
  - B92: year and venue.
- **Unverified (from prior knowledge):** 1 entry and 1 sub-item.
  - B28: Hamanaka et al. 2006, JNMR (entry).
  - The 1988 CMJ item inside B70 (sub-item).
- **Most other entries:** volume, issue or page numbers are from prior knowledge where noted, while title, authors, venue and year were confirmed online.
- **DOIs:** only DOIs actually seen in pages or search results are given.
