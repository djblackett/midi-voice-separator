# V2 · Annotated bibliography (additions to V1)

Marks: **[read]** text fetched and read; **[abstract]**; **[listed]** record seen only. V1 entries are in
[../09-annotated-bibliography.md](../../external-investigation-v1/09-annotated-bibliography.md) and still apply.

## Transcription systems and evaluation

- **Bittner, R. M., et al. (2022).** A lightweight instrument-agnostic model for polyphonic note transcription and
  multipitch estimation. *ICASSP 2022.* arXiv:2203.09893. Code: https://github.com/spotify/basic-pitch (Apache-2.0)
  **[read: repository page]** — Basic Pitch. Used in Experiment C (v0.4.0, ONNX model bundled in the package).
  Relevance: the most practical open transcriber for reproducible audio-derived MIDI; not a Melodyne proxy.
- **Riley, X., & Dixon, S. (2023).** FiloBass: A dataset and corpus based study of jazz basslines. *ISMIR 2023.*
  arXiv:2311.02023 **[read]** — The only quantitative Melodyne evaluation found: onset-only F 78.95 (Melodyne,
  uncorrected) vs 62.73 (Basic Pitch) on bass stems. Relevance: Basic Pitch errs more than Melodyne on monophonic
  material; polyphonic comparison absent.
- **McLeod, A., & Steedman, M. (2018).** Evaluating automatic polyphonic music transcription. *ISMIR 2018.*
  https://ismir2018.ismir.net/doc/pdfs/148_Paper.pdf · code https://www.github.com/apmcleod/MV2H **[read]** — MV2H.
  Relevance: the template for separating detection error from separation error.
- **McLeod, A., & Steedman, M. (2019).** Evaluating non-aligned musical score transcriptions with MV2H. arXiv:1906.00566 **[listed]**
- **Hawthorne, C., et al. (2018).** Onsets and Frames: Dual-objective piano transcription. *ISMIR 2018.* **[listed]**
- **Kong, Q., Li, B., Song, X., Wan, Y., & Wang, Y. (2021).** High-resolution piano transcription with pedals by
  regressing onset and offset times. *IEEE/ACM TASLP.* arXiv:2010.01815 **[listed]**
- **Gardner, J., Simon, I., Manilow, E., Hawthorne, C., & Engel, J. (2022).** MT3: Multi-task multitrack music
  transcription. *ICLR 2022.* arXiv:2111.03017 **[listed]**
- **Raffel, C., et al. (2014).** mir_eval: A transparent implementation of common MIR metrics. *ISMIR 2014.* **[listed]**
- **Daniel, A., Emiya, V., & David, B. (2008).** Perceptually-based evaluation of the errors usually made when
  automatically transcribing music. *ISMIR 2008.* https://hal.archives-ouvertes.fr/inria-00452615 **[listed]**

## Datasets with audio

- **Hawthorne, C., et al. (2019).** Enabling factorized piano music modeling and generation with the MAESTRO
  dataset. *ICLR 2019.* https://magenta.tensorflow.org/datasets/maestro **[read: dataset page]** — v3: 1,276
  performances, 198.7 h, Disklavier MIDI aligned to audio "with ~3 ms accuracy", sustain/sostenuto/una corda pedals;
  CC BY-NC-SA 4.0; no score or voice information.
- **Foscarin, F., et al. (2020).** ASAP. *ISMIR 2020.* https://www.github.com/fosfrancesco/asap-dataset
  **[read: repository page, V1]** — 222–236 scores (MusicXML + MIDI), 1,067 performances; CC BY-NC-SA 4.0.
- **Peter, S. D., Cancino-Chacón, C. E., Foscarin, F., et al. (2023).** Automatic note-level score-to-performance
  alignments in the ASAP dataset. *TISMIR.* **[listed]** — (n)ASAP; code `sildater/parangonar`.
- **Thickstun, J., Harchaoui, Z., & Kakade, S. (2017).** Learning features of music from scratch. *ICLR 2017.*
  arXiv:1611.09827; data https://zenodo.org/records/5120004 **[read: record]** — MusicNet: 330 freely licensed
  classical recordings, >1M note labels with instrument, DTW-aligned from scores, estimated 4% label error; CC BY 4.0.
- **Emiya, V., Badeau, R., & David, B. (2010).** Multipitch estimation of piano sounds using a new probabilistic
  spectral smoothness principle. *IEEE TASLP.* MAPS database:
  https://adasp.telecom-paris.fr/resources/2010-07-08-maps-database **[listed]**
- **Duan, Z., Pardo, B., & Zhang, C. (2010).** Multiple fundamental frequency estimation by modeling spectral peaks
  and non-peak regions. *IEEE TASLP 18*(8). Bach10: https://labsites.rochester.edu/air/datasets/Bach10%20Dataset_v1.0.pdf
  **[read: dataset document]** — 10 Bach chorales, each part on its own instrument (violin, clarinet, saxophone,
  bassoon) recorded separately, with MIDI scores, human beat-based alignment and per-part note ground truth; free
  download after a short form; no named licence. **Relevance: the best small real-audio voice-separation test found**,
  because each voice is a separate instrument track with note annotations.

## Functional parts, melody and texture

- **Couturier, L., Bigo, L., & Levé, F. (2022).** A dataset of symbolic texture annotations in Mozart piano sonatas.
  *ISMIR 2022.* https://archives.ismir.net/ismir2022/paper/000061.pdf **[read]** — Layer/function/density syntax.
- **Simonetta, F., Cancino-Chacón, C., Ntalampiras, S., & Widmer, G. (2019).** A convolutional approach to melody
  line identification in symbolic scores. *ISMIR 2019.* arXiv:1906.10547 **[listed]**
- **Rizo, D., Ponce de León, P. J., Pérez-Sancho, C., Pertusa, A., & Iñesta, J. M. (2006).** A pattern recognition
  approach for melody track selection in MIDI files. *ISMIR 2006.* https://archives.ismir.net/ismir2006/paper/000123.pdf **[listed]**
- **Madsen, S. T., & Widmer, G. (2007).** Towards a computational model of melody identification in polyphonic music.
  *IJCAI 2007.* https://ijcai.org/proceedings/2007/72 **[listed]**
- **Friberg, A., & Ahlbäck, S. (2009).** Recognition of the main melody in a polyphonic symbolic score using
  perceptual knowledge. *Journal of New Music Research.* https://doi.org/10.1080/09298210903215900 **[listed]**

## To verify (named, record not yet checked)

URMP (Li et al.), Slakh2100 (Manilow et al. 2019), Dagstuhl ChoirSet, Choral Singing Dataset, GuitarSet,
Benetos et al. 2019 "Automatic music transcription: an overview" (IEEE Signal Processing Magazine), Uitdenbogerd &
Zobel 1998 venue.
