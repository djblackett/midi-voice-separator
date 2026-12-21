# 07 · Bibliography with links and evidence classifications

Forty-six external sources and four of Dave's own research archives. The same list, with more fields, is in `sources.csv`. The interaction package's 298 sources (`../music-interaction-research/12-source-index.md`) are not repeated; where this package leans on one of them (Nash & Blackwell, Bansal et al., Levy et al., Sellen et al., Liu & Heer, Parasuraman & Manzey, Perlin & Fox, Shneiderman), it cites the interaction package.

**Evidence class:** E = empirical study; F = framework, review or analysis; S = speculative, system or design proposal without evaluation; DOC = official documentation; PR = practitioner or press report; research = Dave's own archives (simulated or benchmarked, not measured with musicians).

**Verification this session:** *read* = the source itself was read (in full or the parts cited); *abstract only*, *captions only*, *slides read*, *preview*, *index page*, *title and venue* = only that part; *existence only* = the source was found but its content was not read, so any detail cited is from prior knowledge; *(K)* = prior knowledge, not re-checked. Of the 46 external sources, 27 were read, 6 only in part, and 13 are existence-only or prior knowledge. Check every *existence only* and *(K)* entry before quoting it in public.


## Music visualization and music information retrieval

| ID | Source | Class | Verified | What it supports here |
|---|---|---|---|---|
| S01 | Khulusi, Kusnick, Meinecke, Gillmann, Focht, Jänicke (2020). [A Survey on Visualizations for Musical Data](https://imada.sdu.dk/~stjaenicke/data/papers/A_Survey_on_Visualizations_for_Musical_Data.pdf). Computer Graphics Forum 39(6). | F | read (first 100k chars) | 129 works; piano roll most common; no surveyed work shows noise in similarity analysis; low backflow into practice |
| S02 | Isaacson (2005). [What You See Is What You Get: On Visualizing Music](https://archives.ismir.net/ismir2005/paper/000129.pdf). ISMIR 2005. | F | read | Critiques of arc diagrams, keyscapes, colour distance |
| S13 | Sapp (2005). [Visual Hierarchical Key Analysis](https://esf.ccarh.org/254-old/254_LiteraturePack1/Harmony/Sapp_VisualHierKeyAnal05.pdf). ACM Computers in Entertainment 3(4). | F | read | Keyscape; window trade-off; profile dependence |
| S14 | Herremans, Chew (2016). [Tension Ribbons: Quantifying and Visualising Tonal Tension](https://www.dorienherremans.com/sites/default/files/paper_tenor_dh_preprint_small.pdf). TENOR 2016. | E | read | Compared with Farbood data: ~58-60% and 30-36% of responses |
| S15 | Wattenberg (2002). [Arc Diagrams: Visualizing Structure in Strings](https://cs.lnu.se/isovis/courses/spring07/dac751/papers/TR2002-11.pdf). IEEE InfoVis 2002. | S | read | Exact matching, top note of chords, static |
| S16 | Foote (1999). [Visualizing Music and Audio using Self-Similarity](https://www.cs.princeton.edu/courses/archive/spr99/cs598b/foote.pdf). ACM Multimedia 1999. | F | existence only; content (K) |  |
| S17 | Müller, Jiang (2012). [A Scape Plot Representation for Visualizing Repetitive Structures of Music Recordings](https://www.audiolabs-erlangen.com/content/05_fau/professor/00_mueller/03_publications/2012_MuellerJiang_StructureVisualization_ISMIR.pdf). ISMIR 2012. | F | read | Qualitative evaluation only; parameter sensitivity |
| S18 | Heyen, Ngo, Sedlmair (2023). [Visual Overviews for Sheet Music Structure](https://arxiv.org/pdf/2308.06140). ISMIR 2023. | E | read | 4 guitarists, think-aloud; colouring helped; metric sometimes misleading |
| S19 | Miller, Bonnici, El-Assady (2019). [Augmenting Music Sheets with Harmonic Fingerprints](https://arxiv.org/pdf/1908.00003). ACM DocEng 2019. | E | read | 8 participants; non-experts preferred glyphs; experts relied on notation |
| S20 | Ciuha, Klemenc, Solina (2010). [Visualization of Concurrent Tones in Music with Colours](https://core.ac.uk/download/19730312.pdf). ACM Multimedia 2010. | S | read | No formal study |
| S21 | De Prisco, Malandrino, Pirozzi, Zaccagnino, Zaccagnino (2017). [Understanding the structure of musical compositions: Is visualization an effective approach?](https://music.di.unisa.it/musicvisualization.html). Information Visualization 16. | E | title and venue only; results not read | Harmony visualization evaluations by this group; check before citing results |
| S22 | Malinowski. [Music Animation Machine (handout)](https://esf.ccarh.org/253-old/Handouts/1B.%20The%20Music%20Animation%20Machine.pdf). CCARH course handout. | DOC | captions only | Colour by chromatic tone |
| S23 | Bigo, Andreatta. HexaChord (Tonnetz visualization software and papers). various. | F | (K) not opened this session |  |
| S24 | Tymoczko (2006). [The Geometry of Musical Chords](https://collaborate.princeton.edu/en/publications/the-geometry-of-musical-chords/). Science 313. | F | existence only | Background for voice-leading geometry; not used for a recommendation |
| S25 | Volk (2008). [The study of syncopation using Inner Metric Analysis (tech. report)](https://ics-archive.science.uu.nl/research/techreps/repo/CS-2008/2008-006.pdf). Utrecht University. | F | existence only; content (K) |  |
| S32 | Cannam, Landone, Sandler (2010). [Sonic Visualiser: An Open Source Application for Viewing, Analysing, and Annotating Music Audio Files](https://www.SonicVisualiser.org/sv2010.pdf). ACM Multimedia 2010. | DOC | read | Panes and layers aligned on time |
| S33 | Sonic Visualiser team. [Aligning recordings (tutorial)](https://www.SonicVisualiser.org/doc/tutorial/en/sv-alignment.pdf). sonicvisualiser.org. | DOC | read | MATCH alignment to a reference recording |
| S34 | Mauch, Cannam, Bittner, Fazekas, Salamon, Dai, Bello, Dixon (2015). [Computer-aided Melody Note Transcription Using the Tony Software: Accuracy and Efficiency](https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf). TENOR 2015. | DOC | slides read; paper results not obtained | ~10 minutes per minute of singing (slide); candidate pitch tracks |
| S35 | Park, Jeong (2025). [WaveRoll: JavaScript Library for Comparative MIDI Piano-Roll Visualization](https://arxiv.org/pdf/2511.09562). arXiv 2511.09562 (late-breaking demo). | S | read | Layered piano roll for comparing transcriptions; no evaluation |
| S36 | Foscarin, Jacquemard, Fournier-S'niehotta (2019). [A diff procedure for music score files](https://www.doi.org/10.1145/3358664.3358671). DLfM 2019. | F | existence only (site blocked) |  |
| S37 | Kurth, Müller et al. (2005). [SyncPlayer: An Advanced System for Multimodal Music Access](https://archives.ismir.net/ismir2005/paper/000025.pdf). ISMIR 2005. | DOC | existence only |  |

## Transcription errors and their perception

| ID | Source | Class | Verified | What it supports here |
|---|---|---|---|---|
| S03 | Ycart, Liu, Benetos, Pearce (2020). [Investigating the Perceptual Validity of Evaluation Metrics for Automatic Piano Music Transcription](https://core.ac.uk/download/326029946.pdf). TISMIR 3(1). | E | read | 186 participants, 4,501 answers; onset-only F best; rhythm features most important; out-of-key and specific pitch error features not helpful |
| S04 | Ycart, Liu, Benetos, Pearce (2020). [Musical Features for Automatic Music Transcription Evaluation (technical report)](https://arxiv.org/pdf/2004.07171). arXiv 2004.07171. | S | read | States assumptions (bass/melody errors salient; out-of-key FPs noticeable) as motivation |
| S05 | Benetos, Dixon, Duan, Ewert (2019). [Automatic Music Transcription: An Overview](https://audiolabs-erlangen.de/content/05_fau/professor/00_mueller/02_teaching/2024s_sarntal/03_group_AMT/2019_BenetosDDE_MusicTranscription_SPM.pdf). IEEE Signal Processing Magazine 36(1). | F | read (error passages) | Octave, semitone, missed notes in dense chords, harmonic errors, spurious notes sharing harmonics, ambiguous offsets |
| S38 | Daniel, Emiya, David (2008). [Perceptually-based evaluation of the errors usually made when automatically transcribing music](https://hal.archives-ouvertes.fr/inria-00452615). ISMIR 2008. | E | existence only (site blocked); results not read | Error classes with perceptual weights; numbers not obtained |

## Psychoacoustics and music cognition

| ID | Source | Class | Verified | What it supports here |
|---|---|---|---|---|
| S06 | Plomp, Levelt (1965). [Tonal Consonance and Critical Bandwidth](https://www.mpi.nl/publications/item66382/tonal-consonance-and-critical-bandwidth). JASA 38(4). | E | abstract only | Consonance when difference exceeds critical bandwidth; partial density in Bach and Dvořák follows critical bandwidth |
| S07 | Huron (2001). [Tone and Voice: A Derivation of the Rules of Voice-Leading from Perceptual Principles](https://www.scilit.net/publications/94cabd5623d929e69eb16f5bd5ad72a0). Music Perception 19(1). | F | existence + principle list via encyclopedia entry; spacing details (K) | Six principles incl. toneness, temporal continuity, pitch proximity, tonal fusion |
| S08 | Sage Encyclopedia of Music in the Social and Behavioral Sciences (2014). [Voice leading rules](https://sk.sagepub.com/ency/edvol/embed/music-in-the-social-and-behavioral-sciences/chpt/voice-leading-rules). Sage. | F | preview read | Names Huron's six principles |
| S09 | Glasberg, Moore (1990). Derivation of auditory filter shapes from notched-noise data (ERB formula). Hearing Research 47. | E | (K) not re-checked | ERB = 24.7(4.37f/1000+1) |
| S10 | Sethares (1993). Local consonance and the relationship between timbre and scale. JASA 94(3). | F | (K) not re-checked | Parameterisation of the Plomp-Levelt curve used for the roughness model |
| S26 | Cheng et al. (2024). [Exploring the comprehensibility of ten different musical notation systems and underlying factors](https://eprints.whiterose.ac.uk/220861/1/cheng-et-al-2024-exploring-the-comprehensibility-of-ten-different-musical-notation-systems-and-underlying-factors.pdf). Music & Science. | E | read | 213 participants; position most discriminable; piano roll least complex; complexity r=-0.73 with accuracy; monophonic excerpts |

## Information visualization and perception

| ID | Source | Class | Verified | What it supports here |
|---|---|---|---|---|
| S11 | Gleicher (2018). [Considerations for Visualizing Comparison](https://par.nsf.gov/servlets/purl/10062070). IEEE TVCG 24(1). | F | read (first 100k chars) | Juxtaposition, superposition, explicit encoding |
| S12 | Gleicher, Albers, Walker, Jusufi, Hansen, Roberts (2011). [Visual Comparison for Information Visualization](https://experts.colorado.edu/display/pubid_153663). Information Visualization 10(4). | F | existence only; content (K) | Origin of the three-way comparison taxonomy |
| S27 | MacEachren, Roth, O'Brien, Li, Swingley, Gahegan (2012). [Visual Semiotics & Uncertainty Visualization: An Empirical Study](https://geography.wisc.edu/cartography/projects/publications/MacEachrenEtAl_2012_TVCG.pdf). IEEE TVCG 18(12). | E | read | 72 participants; fuzziness, location, value intuitive; hue, saturation not |
| S28 | Healey, Enns (2012). [Attention and Visual Memory in Visualization and Computer Graphics](https://www.csc2.ncsu.edu/faculty/healey/download/tvcg.12a.pdf). IEEE TVCG 18(7). | F | read (first 100k chars) | Conjunctions not preattentive; up to seven isoluminant colours |
| S29 | Rosenholtz, Li, Nakano (2007). [Measuring Visual Clutter](https://dspace.mit.edu/handle/1721.1/37593). Journal of Vision 7(2). | E | existence only; model (K) | Feature congestion |
| S30 | Ellis, Dix (2007). [A Taxonomy of Clutter Reduction for Information Visualisation](https://eprints.lancs.ac.uk/id/eprint/12942). IEEE TVCG 13(6). | F | existence only; content (K) |  |
| S31 | Weiskopf (2022). [Uncertainty Visualization: Concepts, Methods, and Applications in Biological Data Visualization](https://pmc.ncbi.nlm.nih.gov/articles/PMC9580861). Frontiers in Bioinformatics 2. | F | read (first 100k chars) | General review; pitfalls of overplotting, false boundaries |

## Software documentation and practitioner sources

| ID | Source | Class | Verified | What it supports here |
|---|---|---|---|---|
| S39 | Celemony. [Melodyne 5: Note Assignment Mode](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live). Celemony help center. | DOC | read | Possible notes as hollow silhouettes |
| S40 | Lunaverus. [AnthemScore documentation](https://lunaverus.com/documentation). lunaverus.com. | DOC | read | Spectrogram with notes; note slider using AI scores within a selection; harmonic lines; lock |
| S41 | Image-Line. [FL Studio manual: Piano roll](https://www.image-line.com/fl-studio-learning/fl-studio-online-manual/html/pianoroll.htm). image-line.com. | DOC | read | Ghost notes; piano roll shading for scales; colour groups |
| S42 | Ableton. [Keys and Scales in Live 12 FAQ](https://help.ableton.com/hc/articles/11425083250972). help.ableton.com. | DOC | read | Scale mode; Fit to Scale (visual details on other pages) |
| S43 | Sound On Sound (2018). [Cubase: Piano roll chord tools](https://www.soundonsound.com/techniques/cubase-piano-roll-chord-tools). soundonsound.com. | PR | read | Chord Editing panel names selected notes' chord |
| S44 | Hooktheory. [Hookpad user guide](https://hooktheory.com/support/hookpad). hooktheory.com. | DOC | read | Scale-degree colours |
| S45 | MuseScore community. [Check Harmony Rules plugin](https://musescore.org/en/project/check-harmony-rules). musescore.org. | DOC | read | Recolours rule-breaking notes red, adds text |
| S46 | Apple. [Logic Pro User Guide: Piano Roll Editor section](https://support.apple.com/guide/logicpro/lgcpf1472792/mac). support.apple.com. | DOC | index page only | No harmonic display found on the page read; not concluded absent |

## Dave's earlier research archives

| ID | Source | Class | Verified | What it supports here |
|---|---|---|---|---|
| R01 | Dave Andrea (research archive) (2026). Music interaction research package (`/mnt/project-files/music-interaction-research/`). research archive. | research | read (README, 01, 08 WF2, 09, 10 headings, audit notes) | Built on; channel table, roadmap R-numbers, workflow 2 |
| R02 | Dave Andrea (research archive) (2026). MIDI voice separation research V4 (`/mnt/project-files/midi-voice-research/v4/`). research archive. | research | executive summary read | Differences 25-39% errors; doublings; release overlaps; queue precision |
| R03 | Dave Andrea (research archive) (2026). Transcription refinement research (`/mnt/project-files/transcription-refinement-research/`). research archive. | research | 01 and 05 read | Local verification; octave AUC ≤ 0.72; residuals as pointers; symbolic context as bias risk |
| R04 | Dave Andrea (research archive) (2026). Symbolic music engine research (`/mnt/project-files/symbolic-music-engine-research/`). research archive. | research | via memory and interaction package | Musician-confirmed keys the largest precision lever; incremental analysis |

## Not obtained this session

- Tony's published accuracy and efficiency results (Mauch et al. 2015): only slides were readable.
- Daniel, Emiya & David (2008) perceptual weights for octave, fifth and other errors: the archive refused automated access.
- De Prisco, Malandrino et al.'s evaluations of harmony visualizations: titles and venues only.
- Foscarin et al.'s music diff: the archive refused automated access, so how differences are drawn was not checked.
- Plomp & Levelt's full paper (the abstract was read); Huron's spacing argument (only the list of principles was confirmed).
- Transcribe!'s spectrum help page (robots-disallowed).
