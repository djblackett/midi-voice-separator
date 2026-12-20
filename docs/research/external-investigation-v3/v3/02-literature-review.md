# V3 · Annotated literature review

Scope: user-specified pattern matching (query by example) in polyphonic symbolic music, the
transformations under which a match is musically meaningful, few-example part modelling, constrained
separation and interactive correction. V1's bibliography (voice separation) and V2's (transcription,
functional parts) remain valid and are not repeated.

**Verification.** Every entry below was checked against a publisher, proceedings archive, institutional
repository or author page found in this session; the column says what was seen. *Abstract/page* means we
read the abstract or a landing page; *full text* means we read the paper; *listing* means a search result
showed the title, authors and venue but we did not open it. We claim no more about any paper than its
row says. Claims marked **[published]** elsewhere in V3 rest on these rows.

## 1. Point-set representations and geometric matching

| Reference | What it contributes | Seen |
| --- | --- | --- |
| Meredith, Lemström & Wiggins (2002). Algorithms for discovering repeated patterns in multidimensional representations of polyphonic music. *J. New Music Research* 31(4), 321–345. doi:10.1076/jnmr.31.4.321.14162 | SIA (all maximal translatable patterns, O(kn² log n)) and SIATEC (their translational equivalence classes, O(kn³)). The founding point-set view: a note is a point (onset, pitch, …) and a repetition is a translation. Discovery, not query. | listing + repository page |
| Wiggins, Lemström & Meredith (2002). SIA(M)ESE: An algorithm for transposition invariant, polyphonic content-based music retrieval. *ISMIR 2002*. | The query-by-example counterpart of SIA: vote on difference vectors between query and text points; the most frequent vectors give the best partial matches. Our M3 is in this family. | listing (author PDF + dblp) |
| Ukkonen, Lemström & Mäkinen (2003). Geometric algorithms for transposition invariant content-based music retrieval. *ISMIR 2003*. | P1 exact occurrences O(mn); P2 partial occurrences O(mn log m); P3 maximal shared duration with line segments O(n log n + mn log m). Our M2 is P1; M3 is a tolerant P2. | abstract page (venue from listing) |
| Lubiw & Tanur (2004). Pattern matching in polyphonic music as a weighted geometric translation problem. *ISMIR 2004*. | Weights per point (e.g. salience) inside the translation problem: a basis for "this note matters more" in a musician's query. | listing (ISMIR archive) |
| Clifford, Christodoulakis, Crawford, Meredith & Wiggins (2006). A fast, randomised, maximal subset matching algorithm for document-level music retrieval. *ISMIR 2006*. | Maximal subset matching (MSM) via FFT-based randomised methods: near-linear partial matching for large collections. Relevant if E2 ever searches a library rather than one piece. | listing (ISMIR archive, dblp) |
| Romming & Selfridge-Field (2007). Algorithms for polyphonic music retrieval: the Hausdorff metric and geometric hashing. *ISMIR 2007*. | Geometric hashing (index invariant point configurations, vote, verify) and the Hausdorff distance for approximate point-set matching. The pattern behind our M5. | listing (ISMIR archive, dblp) |
| Lemström (2010). Towards more robust geometric content-based music retrieval. *ISMIR 2010*, 577–582. | Robustness of geometric retrieval to timing distortion. | record page (no abstract on record) |
| Lemström & Laitinen (2011). Transposition and time-warp invariant geometric music retrieval algorithms. *IEEE ICME 2011* (workshop proceedings). | Exact O(mwn log n) and partial O(mnw² log n) occurrences invariant to transposition and local time warp, window w. Argues real queries always carry local tempo change and jitter. Directly relevant to transcribed MIDI. | abstract page |
| Meredith (2006). Point-set algorithms for pattern discovery and pattern matching in music. *Dagstuhl Seminar Proceedings 06171*. | Overview tying SIA/SIATEC/SIA(M)ESE together. | listing |
| Meredith (n.d., arXiv 2201.11085). Understanding and compressing music with maximal transformable patterns. | Generalises SIA from translations to any user-specified transformation class: translation; translation + inversion; scaling + translation + reflection (covers retrograde, augmentation, diminution). Complexity grows as n^(2β). Broader classes improved folk-tune classification but not compression. Basis for explicit transformation modes. | full text (venue not stated in the text) |

## 2. Pattern discovery (unsupervised) and its evaluation

| Reference | Contribution | Seen |
| --- | --- | --- |
| Collins, Thurlow, Laney, Willis & Garthwaite (2010). A comparative evaluation of algorithms for discovering translational patterns in Baroque keyboard works. *ISMIR 2010*. | SIACT (compactness trawling) and evaluation of discovery against analysts' patterns. | listing (Open University repository) |
| Collins, Arzt, Flossmann & Widmer (2013). SIARCT-CFP: Improving precision and the discovery of inexact musical patterns in point-set representations. *ISMIR 2013*. | Compactness, fingerprinting and categorisation to raise precision and handle inexact occurrences; one of the JKU-PDD authors' systems. | listing (ISMIR archive, Zenodo) |
| Janssen, de Haas, Volk & van Kranenburg (2013). Finding repeated patterns in music: state of knowledge, challenges, perspectives. *CMMR 2013* (LNCS). | Survey: what "a pattern" is, the gap between algorithmic and annotated patterns, evaluation problems. | listing (UvA repository, dblp) |
| Ren, Volk, Swierstra & Veltkamp. A computational evaluation of musical pattern discovery algorithms. arXiv 2010.12325. | Compares SIA-family, MotivesExtractor, compression and other discovery algorithms on JKU-PDD (monophonic pieces) and MTC-ANN; documents that algorithms disagree with each other and with annotators. | full text (venue not stated) |
| JKU Patterns Development Database (JKUPDD-Aug2013), T. Collins, for the MIREX *Discovery of Repeated Themes & Sections* task. | Five pieces with expert-annotated patterns and occurrences as (onset, MIDI pitch) pairs, from Barlow & Morgenstern, Bruhn, Schoenberg, sectional repetitions and Collins. Used in Q2/Q4. | dataset readme (unofficial mirror; see [04](04-datasets-and-licensing.md)) |

**Discovery vs query** [inferred from the above]. Discovery algorithms must decide *which* repetitions are
significant (compactness, coverage, compression) and that is where they disagree with annotators. A
musician's query removes that decision: the selection *is* the pattern. What remains is matching under the
right invariances and refusing chance matches. This is why the discovery literature's low precision does
not transfer to E2, and why our calibration step (Q1 finding 2) replaces the significance heuristics.

## 3. Sequence alignment, transportation and other similarity measures

| Reference | Contribution | Seen |
| --- | --- | --- |
| Mongeau & Sankoff (1990). Comparison of musical sequences. *Computers and the Humanities* 24, 161–175. doi:10.1007/BF00117340 | Edit distance for melodies with fragmentation and consolidation operations (one note ↔ several). The model for split and merged transcription notes. | listing (dblp, HAL) |
| Typke, Veltkamp & Wiering (2004). Searching notated polyphonic music using transportation distances. *ACM Multimedia 2004*. doi:10.1145/1027527.1027551 | Earth Mover's Distance and the Proportional Transportation Distance between weighted point sets; a graded rather than all-or-nothing match; handles polyphony. | listing (Utrecht repository, Crossref) |
| Arzt, Böck & Widmer (2012). Fast identification of piece and score position via symbolic fingerprinting. *ISMIR 2012*. | Tempo-invariant fingerprints from note triplets (pitch intervals + IOI ratios) with voting; robust to transcription errors from live audio. Basis of our M5s. | listing (JKU repository, CP JKU PDF) |
| Marsden (2012). Interrogating melodic similarity: a definitive phenomenon or the product of interpretation? *J. New Music Research* 41(4). doi:10.1080/09298215.2012.740051 | Argues that melodic similarity is not one measurable quantity but depends on interpretation and task. Grounds our refusal of a single similarity percentage. | listing (Lancaster repository) |

## 4. Interactive segmentation, few-example learning and constrained clustering (outside music)

| Reference | Contribution | Seen |
| --- | --- | --- |
| Boykov & Jolly (2001). Interactive graph cuts for optimal boundary and region segmentation of objects in N-D images. *ICCV 2001*. | Seeds ("hard constraints") from user strokes plus a global optimum; corrections are added as more seeds and re-solved. The repository's scoped re-solve cites this idea. | abstract page |
| Rother, Kolmogorov & Blake (2004). "GrabCut": interactive foreground extraction using iterated graph cuts. *ACM Trans. Graphics* (SIGGRAPH 2004). | A coarse gesture initialises a model that is re-estimated iteratively; a few touch-up strokes fix residual errors. Template for E4/E5 interaction. | listing (Microsoft Research, author page) |
| Wagstaff, Cardie, Rogers & Schroedl (2001). Constrained k-means clustering with background knowledge. *ICML 2001*. | Must-link and cannot-link constraints inside clustering: the formal analogue of "these notes belong together / apart". | listing (ML anthology, author PDF) |
| Elkan & Noto (2008). Learning classifiers from only positive and unlabeled data. *KDD 2008*. | Positive-unlabelled learning: a musician's confirmed notes are positives, everything else is unlabelled, not negative. | listing (PDF mirror) |
| Amershi, Cakmak, Knox & Kulesza (2014). Power to the people: the role of humans in interactive machine learning. *AI Magazine* 35(4). | Case studies: people want to give richer feedback than labels, dislike being asked to label endlessly, and need to see why the model acts. | listing (AAAI OJS) |

## 5. Gaps found

- **No published evaluation of query-by-example on transcription MIDI** with ground-truth occurrences was
  found. Lemström & Laitinen (2011) and Arzt et al. (2012) motivate robustness to timing and errors, but
  we found no benchmark with occurrence labels on audio-derived MIDI. Q4 is a first, small one.
- **No published study measuring how much time musician-guided extraction saves** was found. Interactive
  machine-learning work outside music (Amershi et al. 2014) supplies principles, not music numbers.
- **No polyphonic Melodyne evaluation** (as in V2) and no published description of how Melodyne assigns
  notes to "blobs" beyond product documentation, which we did not treat as evidence.
- **Not verified, therefore not used:** specific claims about Themefinder, Humdrum pattern tools and
  commercial DAWs' "select similar" features. We did not open their documentation in this session.
