# 2 · Literature review

**Bottom line.** Nobody has published a tool that flags wrong notes in audio-derived MIDI without a score and shows it works on real transcription errors. The nearest work, a "spellchecker" for optical music recognition, reached 50 % precision at 99 % recall on raw output and 11 % precision at 90 % recall on partly corrected files. Work that corrected transcriptions with a language model made the music more diatonic and *less* accurate.

Reading depth: **[full]** the relevant sections were read; **[part]** some sections; **[abstract]** only the abstract or landing page; **[record]** only a bibliographic record; the claim attached to it is limited accordingly. Machine-readable list: [`data/sources.csv`](data/sources.csv).

## 2.1 Error detection without a reference

- **de Reuse and Fujinaga 2022** [full]. A transformer marks suspicious notes in recognised string quartets. On raw recognition output it reached 99 % recall at 50 % precision; on partly corrected files, precision 0.11 at recall 0.90. Training on carefully modelled synthetic errors was barely better than on random ones. *Relevance:* closest task, similar conclusion. When errors get rare, precision collapses. Our threshold table shows the same mechanism (chapter 10).
- **de Reuse 2024, PhD thesis** [part]. Extends the same line of work.
- **Chou et al. 2025** [abstract]. Finds performance errors by comparing audio *with the score* (error F1 of 64.1 %). *Relevance:* even with a reference score this is hard. It does not transfer, because no score exists here.
- **Hiramatsu et al. 2021** [full]. Combined a note language model with a transcription error model to correct sung melodies. The share of diatonic notes rose from 95.9 to 97.5 %, and the error rate rose too, from 21.4 to 22.7–22.8 %. *Relevance:* direct published evidence that plausibility is not correctness. **[E]**
- **Raphael and Stoddard 2004** [record]; **Temperley 2009** [abstract]. Generative models of harmony (and metre and streams) from notes, the origin of the joint approach used in the prototype.

## 2.2 Transcription errors as they occur

- **Ycart et al. 2020** [full]. Listeners compared transcriptions. The authors assumed out-of-key errors would be salient and built a feature for it; removing the feature did not hurt prediction (p = .40). *Relevance:* "outside the key" is not a proven proxy for what bothers musicians.
- **Hu et al. 2024** [abstract]. Standard note metrics say little about musical quality, and models do noticeably worse on recordings unlike their training data.
- **Shibata, Nakamura and Yoshii 2021** [abstract]. Whole-piece statistics, including repetition, help when turning performance into notation. *Relevance:* supports using non-local repetition.
- **Klapuri 2006** and **Bittner et al. 2022 (Basic Pitch)** [read for the earlier packages]. Octave and overtone confusions come from how harmonics overlap in the spectrum.
- **Melodyne documentation** [part]. The Note Assignment page names wrong octaves and overtones as the typical errors and shows unassigned "potential notes" as hollow outlines. The key track supports the church modes, and chords are detected with alternatives. *Relevance:* Celemony's own description does not mention semitone errors, which fits finding 3 rather than the brief's C♯ example. A manual is not a measurement.

## 2.3 Chord and key inference from notes

| Source | Method | Reported | Reading |
|---|---|---|---|
| Pardo and Birmingham 2002 | templates and dynamic programming | – | [record] |
| Masada and Bunescu 2018 | segment-level CRF | root of events: 88.9 % (Bach chorales), 86.0 % (TAVERN), 79.3 % (KP corpus), 86.1 % (rock) | [full] |
| Ju et al. 2017 | small network for non-chord tones | F1 of 70 to 72 % on 140 chorales | [slides] |
| Nápoles López et al. 2019 | HMM over 24 keys | 94.4 % global key; local keys not evaluated | [full] |
| McLeod and Rohrmeier 2021 | modular networks and search | root 77.6 %, key 70.2 % on their corpus | [full] |
| Micchi, Gotham and others, collected in *When in Rome* 2023 | annotated corpora | benchmark material | [full] |

The prototype here has 70 % roots and 68 % local keys on held-out composers. The corpora and scoring differ, so these are only the same order of magnitude. None of these papers reports how accuracy changes when the *correct* key is supplied; we found no published ablation of it. Our own (chapter 5) is therefore the evidence used.

## 2.4 Repetition as evidence

- **Bountouridis et al. 2017** [full]. For recovering a melody from variants, majority vote over an alignment was the *worst* consensus method (mean average precision .46–.53) and a profile HMM the best (.76). *Relevance:* variants should not simply be outvoted. Here votes count only when the surrounding notes match, and a single vote is weak (see 4.3).
- Pattern discovery itself is covered in the V1 to V4 packages and not repeated.

## 2.5 Evaluation tooling

- **McLeod, Owers and Yoshii 2020 (MDTK)** [read for V4]. A toolkit that degrades MIDI with pitch, onset, duration and missing or added notes. We could not clone it here, so the corruption code is our own; the kinds match.

## 2.6 What the literature does not answer

1. The error mix of Melodyne or any commercial tool. Not found.
2. Whether musicians review flagged notes faster than they find errors by ear. Not found for this task.
3. Published false-alarm rates on deliberately chromatic music. Not found; measured here.

## 2.7 Could not be opened

The Zenodo copy of Raphael and Stoddard (rate-limited), the MDTK repository, and the Weimar Jazz Database site. Nothing here rests on them.

## 2.8 Sources

- de Reuse, T.; Fujinaga, I (2022). [A Transformer-Based 'Spellchecker' for Detecting Errors in OMR Output](https://archives.ismir.net/ismir2022/paper/000095.pdf). ISMIR. [full]
- de Reuse, T (2024). [PhD thesis, McGill University (error detection in recognised scores)](https://escholarship.mcgill.ca/downloads/08612v24d). McGill eScholarship. [part]
- Chou, B. S.-H.; Jajal, P.; Eliopoulos, N. J.; Nadolsky, T.; Yang, C.-Y.; Ravi, N.; Davis, J. C.; Yun, K. Y.-J.; Lu, Y.-H (2025). [Detecting Music Performance Errors with Transformers](https://arxiv.org/abs/2501.02030). arXiv. [abstract]
- Hiramatsu, Y.; Shibata, G.; Nishikimi, R.; Nakamura, E.; Yoshii, K (2021). [Statistical Correction of Transcribed Melody Notes Based on Probabilistic Integration of a Music Language Model and a Transcription Error Model](https://eita-nakamura.github.io/articles/Hiramatsu_etal_TranscriptionCorrection_ICASSP2021.pdf). ICASSP. [full]
- Ycart, A.; Liu, L.; Benetos, E.; Pearce, M (2020). [Investigating the Perceptual Validity of Evaluation Metrics for Automatic Piano Music Transcription](https://core.ac.uk/download/326029946.pdf). TISMIR. [full]
- Hu, P.; Marták, L. S.; Cancino-Chacón, C.; Widmer, G (2024). [Towards Musically Informed Evaluation of Piano Transcription Models](https://arxiv.org/abs/2406.08454). arXiv. [abstract]
- Shibata, K.; Nakamura, E.; Yoshii, K (2021). [Non-Local Musical Statistics as Guides for Audio-to-Score Piano Transcription](https://arxiv.org/abs/2008.12710). arXiv 2008.12710; DOI 10.1016/j.ins.2021.03.014. [abstract]
- Masada, K.; Bunescu, R (2018). [Chord Recognition in Symbolic Music: A Segmental CRF Model, Segment-Level Features, and Comparative Evaluations on Classical and Popular Music](https://arxiv.org/abs/1810.10002). arXiv. [full]
- Ju, Y.; Condit-Schultz, N.; Arthur, C.; Fujinaga, I (2017). [Non-chord Tone Identification Using Deep Neural Networks](https://simssa.ca/assets/files/Non-chord-ToneID.pdf). DLfM. [slides]
- Nápoles López, N.; Arthur, C.; Fujinaga, I (2019). [Key-Finding Based on a Hidden Markov Model and Key Profiles](https://napulen.github.io/media/justkeydding/napoles19key.pdf). DLfM. [full]
- McLeod, A.; Rohrmeier, M (2021). [A Modular System for the Harmonic Analysis of Musical Scores using a Large Vocabulary](https://infoscience.epfl.ch/record/292857/files/ismir-harmony.pdf). ISMIR. [full]
- Gotham, M.; Micchi, G.; Nápoles López, N.; Sailor, M (2023). [When in Rome: A Meta-corpus of Functional Harmony](https://github.com/MarkGotham/When-in-Rome). TISMIR. [full]
- Hentschel, J.; and others (2023). [An Annotated Corpus of Tonal Piano Music from the Long 19th Century](https://zenodo.org/records/8329516). Empirical Musicology Review. [part]
- Bountouridis, D.; Brown, D. G.; Koops, H. V.; Wiering, F.; Veltkamp, R. C (2017). [Melody Retrieval and Classification Using Biologically-Inspired Techniques](https://webspace.science.uu.nl/~veltk101/publications/art/evomusart2017-melody.pdf). EvoMUSART. [full]
- Raphael, C.; Stoddard, J (2004). [Functional Harmonic Analysis Using Probabilistic Models](https://muse.jhu.edu/article/172078). Computer Music Journal. [record]
- Pardo, B.; Birmingham, W. P (2002). [Algorithms for Chordal Analysis](https://muse.jhu.edu/article/172092). Computer Music Journal. [record]
- Temperley, D (2009). [A Unified Probabilistic Model for Polyphonic Music Analysis](https://doi.org/10.1080/09298210902928495). Journal of New Music Research. [abstract]
- McLeod, A.; Owers, J.; Yoshii, K (2020). [The MIDI Degradation Toolkit: Symbolic Music Augmentation and Correction](https://arxiv.org/abs/2010.00059). ISMIR; arXiv 2010.00059. [read for V4]
- Bittner, R. M.; Bosch, J. J.; Rubinstein, D.; Meseguer-Brocal, G.; Ewert, S (2022). [A Lightweight Instrument-Agnostic Model for Polyphonic Note Transcription and Multipitch Estimation](https://arxiv.org/abs/2203.09893). ICASSP; arXiv 2203.09893. [read for V4]
- Klapuri, A (2006). Multiple Fundamental Frequency Estimation by Summing Harmonic Amplitudes. ISMIR. [read for the transcription package]
- Wang, Z.; and others (2020). [POP909: A Pop-song Dataset for Music Arrangement Generation](https://arxiv.org/abs/2008.07142). ISMIR; arXiv 2008.07142. [dataset README]
- Foscarin, F.; and others (2020). [ASAP: a dataset of aligned scores and performances for piano transcription](https://github.com/fosfrancesco/asap-dataset). ISMIR. [dataset README]
- Celemony (2026). [Melodyne help centre: Note Assignment; key track; chord track](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live). manual. [part]
