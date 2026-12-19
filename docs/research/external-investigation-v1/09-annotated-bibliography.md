# 9 · Annotated bibliography

First pass, 2026-12-19. Marks: **[read]** text fetched and read for this programme; **[abstract]** abstract or
publisher record read; **[listed]** bibliographic record seen in a search result or citing paper only. DOIs are given
only where a publisher or Crossref record was seen; otherwise the archive URL that was seen is given.
"To verify" marks references named in the documents whose record has not yet been checked.

## Symbolic voice separation

- **Kilian, J., & Hoos, H. H. (2002).** Voice separation — a local optimisation approach. *ISMIR 2002.*
  https://www.cs.ubc.ca/~hoos/Publ/KilHoo02.pdf **[read]** — Weighted penalties (pitch, gap, chord, overlap) with
  stochastic local search per slice; allows chords in a voice. Relevance: the repository's local cost is the same
  family; their reported re-entry failure is the same one M2 found.
- **Chew, E., & Wu, X. (2005).** Separating voices in polyphonic music: A contig mapping approach. In *Computer Music
  Modeling and Retrieval* (LNCS), pp. 1–20. https://doi.org/10.1007/978-3-540-31807-1_1 **[abstract]** — Origin of the
  contig method; the repository's Contig mode. The project page describes VoSA and ~90% precision on Bach.
- **Madsen, S. T., & Widmer, G. (2006).** Separating voices in MIDI. *ISMIR 2006.*
  https://archives.ismir.net/ismir2006/paper/000163.pdf **[read]** — Look-ahead branch-and-bound, leap cost
  `d + 0.05d²`, soundness/completeness; over-splitting. Relevance: shows high link precision can coexist with poor
  completeness — report fragmentation beside link F1.
- **Karydis, I., Nanopoulos, A., Papadopoulos, A., Cambouropoulos, E., & Manolopoulos, Y. (2007).** Horizontal and
  vertical integration/segregation in auditory streaming: A voice separation algorithm for symbolic musical data
  (VISA). *SMC 2007.* https://datalab-old.csd.auth.gr/~apostol/pubs/smc2007.pdf **[read]** — Streams may fuse synchronous
  notes; order-preserving DP matching; implements Huron's principles. Relevance: a worked design for the
  "perceived line" target.
- **Cambouropoulos, E. (2008).** Voice and stream: Perceptual and computational modeling of voice separation.
  *Music Perception, 26*(1), 75–94. https://doi.org/10.1525/mp.2008.26.1.75 **[abstract]** — Distinguishes voice and
  stream. Relevance: theoretical basis for the repository's three-target distinction.
- **Rafailidis, D., Cambouropoulos, E., & Manolopoulos, Y. (2009).** Musical voice integration/segregation: VISA
  revisited. *SMC 2009.* **[listed]**
- **Duane, B., & Pardo, B. (2009).** Streaming from MIDI using constraint satisfaction optimization and sequence
  alignment. *ICMC 2009.* **[listed]** — Baseline in McLeod & Steedman.
- **Ishigaki, A., Matsubara, M., & Saito, H. (2011).** Prioritized contig combining to segregate voices in polyphonic
  music. Venue (SMC 2011) to verify; cited as IMS by Guiomard-Kagan et al. 2016. **[listed]**
- **de Valk, R., Weyde, T., & Benetos, E. (2013).** A machine learning approach to voice separation in lute
  tablature. *ISMIR 2013.* **[listed]**
- **Guiomard-Kagan, N., Giraud, M., Groult, R., & Levé, F. (2015).** Comparing voice and stream segmentation
  algorithms. *ISMIR 2015*, pp. 493–499. https://zenodo.org/records/1414916 **[listed]** — Shared metrics for voices and streams.
- **Guiomard-Kagan, N., Giraud, M., Groult, R., & Levé, F. (2016).** Improving voice separation by better connecting
  contigs. *ISMIR 2016*, pp. 164–170. https://archives.ismir.net/ismir2016/paper/000129.pdf **[read]** — GA-learned contig
  connection weights; pitch features dominate; crossings get near-zero weight; stopping at 75% of connections gives
  ~98% transition precision. Relevance: direct improvement path for the repository's Contig mode, and evidence that
  abstaining on uncertain connections is cheap.
- **Gray, P., & Bunescu, R. (2016).** A neural greedy model for voice separation in symbolic music. *ISMIR 2016.*
  https://archives.ismir.net/ismir2016/paper/000296.pdf **[listed]**
- **McLeod, A., & Steedman, M. (2016).** HMM-based voice separation of MIDI performance. *Journal of New Music
  Research, 45*(1), 17–26. https://doi.org/10.1080/09298215.2015.1136650 **[read]** — Beam-Viterbi over voice lists;
  F 0.97 WTC, 0.79 Haydn; names long rests, patterns, rhythm and harmony as missing. Code and data:
  https://www.github.com/apmcleod/voice-splitting. Relevance: the metric the repository uses; the obvious external baseline.
- **de Valk, R., & Weyde, T. (2018).** Deep neural networks with voice entry estimation heuristics for voice
  separation in symbolic music representations. *ISMIR 2018*, pp. 281–288.
  https://ismir2018.ismir.net/doc/pdfs/304_Paper.pdf **[read]** — 33 handcrafted features, ≤ 5 voices; entry heuristics
  reduce error propagation; publishes a 72,891-note Bach benchmark. Relevance: voice entry (taxonomy row 8) as an
  explicit sub-problem.
- **Gray, P., & Bunescu, R. (2020).** From note-level to chord-level neural network models for voice separation in
  symbolic music. arXiv:2011.03028. https://arxiv.org/abs/2011.03028 **[read]** — Chord-level joint ranking; allows a
  note in two voices; popular-music dataset (20 songs). Relevance: chord-level decisions are what Contig approximates.
- **Hsiao, C.-W., & Su, L. (2021).** Learning note-to-note affinity for voice segregation and melody line
  identification of symbolic music data. *ISMIR 2021.* https://archives.ismir.net/ismir2021/paper/000035.pdf **[listed]**
- **Karystinaios, E., Foscarin, F., & Widmer, G. (2023).** Musical voice separation as link prediction: Modeling a
  musical perception task as a multi-trajectory tracking problem. *IJCAI 2023*, paper 430.
  https://www.ijcai.org/proceedings/2023/430 · arXiv:2304.14848 **[read]** — Heterogeneous GNN link prediction plus
  Hungarian assignment; 1,136 pieces; F1 0.976 WTC I, 0.872 Haydn. Code: https://github.com/manoskary/vocsep_ijcai2023.
  Relevance: the current state of the art on the shared benchmarks; confirms that exact assignment after link scoring helps.
- **Foscarin, F., Karystinaios, E., Nakamura, E., & Widmer, G. (2024).** Cluster and separate: A GNN approach to voice
  and staff prediction for score engraving. *ISMIR 2024.* arXiv:2407.21030 **[read]** — Polyphonic voices (chords in a
  voice) via clustering then linear assignment. Code: https://github.com/CPJKU/piano_svsep. Relevance: if the app ever
  allows chord voices (taxonomy row 13).
- **de Valk, R. (2015).** *Structuring lute tablature and MIDI data: Machine learning models for voice separation in
  symbolic music representations.* PhD thesis, City University London.
  https://openaccess.city.ac.uk/15659/ **[listed]**

## Perception and cognition

- **Bregman, A. S. (1990).** *Auditory scene analysis.* MIT Press. **[listed]**
- **Huron, D. (2001).** Tone and voice: A derivation of the rules of voice-leading from perceptual principles.
  *Music Perception, 19*(1), 1–64. https://doi.org/10.1525/mp.2001.19.1.1 **[listed]** — Perceptual principles behind
  voice-leading rules. Relevance: predicts where perceived streams and composed parts diverge.
- **Wright, J. K., & Bregman, A. S. (1987).** Auditory stream segregation and the control of dissonance in polyphonic
  music. *Contemporary Music Review.* **[listed]**
- **Davis, S. (2006).** Implied polyphony in the solo string works of J. S. Bach. *Music Perception.* **[listed]**
- **Krumhansl, C. L., & Kessler, E. J. (1982).** Tracing the dynamic changes in perceived tonal organization in a
  spatial representation of musical keys. *Psychological Review, 89.* **[listed]**
- To verify: van Noorden (1975) thesis on temporal coherence; Bregman & Campbell (1971); Deutsch (1975) scale illusion;
  Narmour (1990); Huron (2006) *Sweet Anticipation*; Lerdahl & Jackendoff (1983) *GTTM*.

## Computational music theory

- **Temperley, D., & Sleator, D. (1999).** Modeling meter and harmony: A preference-rule approach. *Computer Music
  Journal, 23*(1), 10–27. https://doi.org/10.1162/014892699559616 **[listed]**
- **Temperley, D. (2009).** A unified probabilistic model for polyphonic music analysis. *Journal of New Music
  Research, 38.* https://doi.org/10.1080/09298210902928495 **[abstract]** — Joint meter, harmony and streams.
  Relevance: the precedent for M8; evaluated on meter and harmony, not on separation gain.
- **Raphael, C., & Stoddard, J. (2004).** Functional harmonic analysis using probabilistic models. *Computer Music
  Journal, 28*(3), 45–52. https://doi.org/10.1162/0148926041790676 **[listed]**
- **Pardo, B., & Birmingham, W. P. (2002).** Algorithms for chordal analysis. *Computer Music Journal.* **[listed]**
- **Meredith, D., Lemström, K., & Wiggins, G. A. (2002).** Algorithms for discovering repeated patterns in
  multidimensional representations of polyphonic music. *Journal of New Music Research, 31*(4).
  https://doi.org/10.1076/jnmr.31.4.321.14162 **[listed]** — SIA/SIATEC; repetition without prior voice separation.
  Relevance: voice-independent repetition evidence that cannot reinforce separation errors.
- **Nakamura, E., Yoshii, K., & Sagayama, S. (2017).** Rhythm transcription of polyphonic piano music based on
  merged-output HMM for multiple voices. *IEEE/ACM TASLP.* arXiv:1701.08343 **[listed]**
- To verify: Temperley (1999) "What's key for key?"; Conklin & Witten (1995) multiple viewpoints; Pearce (2005) IDyOM.

## Adjacent fields

- **Zhang, L., Li, Y., & Nevatia, R. (2008).** Global data association for multi-object tracking using network flows.
  *CVPR 2008.* **[listed]** — Tracks as min-cost flow with entry/exit costs; the template for R3.
- To verify: Murty (1968) k-best assignments (needed for R2's k-best covers).

## Datasets and tools

- **Aljanaki, A., Kalonaris, S., Micchi, G., & Nichols, E. (2021).** MCMA: A symbolic multitrack contrapuntal music
  archive. *Empirical Musicology Review.* https://mcma.readthedocs.io/ **[read: docs page]**
- **Foscarin, F., et al. (2020).** ASAP: A dataset of aligned scores and performances for piano transcription.
  *ISMIR 2020.* https://www.github.com/fosfrancesco/asap-dataset **[read: repository page]** — CC BY-NC-SA 4.0.
- **Long, P., Novack, Z., Berg-Kirkpatrick, T., & McAuley, J. (2025).** PDMX: A large-scale public domain MusicXML
  dataset for symbolic music processing. *ICASSP 2025.* arXiv:2409.10831 **[read: arXiv page]**
- **Wang, Z., et al. (2020).** POP909: A pop-song dataset for music arrangement generation. *ISMIR 2020.*
  https://www.github.com/music-x-lab/POP909-Dataset **[read: repository page]**
- **humdrum-tools/humdrum-data** (KernScores collections). https://www.github.com/humdrum-tools/humdrum-data **[read]**
- To verify: music21 (Cuthbert & Ariza 2010); Lakh MIDI (Raffel 2016); OpenScore collections.
