# 03 · Annotated bibliography

Every entry has a working link found in this session. Marks: **[read]** opened and read here (numbers quoted come from it); **[checked]** existence, authors and venue confirmed by search or index page, content from abstract or established knowledge. Claims marked *(memory)* inside an entry were not re-verified. Machine-readable version with all fields: [`data/bibliography.csv`](data/bibliography.csv).

## Overview

- **Benetos; Dixon; Giannoulis; Kirchhoff; Klapuri (2013).** [Automatic music transcription: challenges and future directions](https://openaccess.city.ac.uk/id/eprint/2524/1/JIIS-MIRrors-AMT-postprint.pdf). *J. Intelligent Information Systems.* [checked]  
  Problem: state of AMT. Approach: survey; argues for user-assisted and score-informed AMT. Assumes: –. Strengths/limits: framing. Relevance here: research direction for this project. Code/data: –. Indie-suitable: –.
- **Benetos; Dixon; Duan; Ewert (2019).** [Automatic Music Transcription: An Overview](https://audiolabs-erlangen.de/content/05_fau/professor/00_mueller/02_teaching/2024s_sarntal/03_group_AMT/2019_BenetosDDE_MusicTranscription_SPM.pdf). *IEEE Signal Processing Magazine.* [checked]  
  Problem: state of AMT. Approach: survey. Assumes: –. Strengths/limits: framing. Relevance here: background. Code/data: –. Indie-suitable: –.

## Multi-F0 / salience

- **Klapuri (2006).** [Multiple fundamental frequency estimation by summing harmonic amplitudes](https://archives.ismir.net/ismir2006/paper/000125.pdf). *ISMIR.* [checked]  
  Problem: several F0s per frame. Approach: harmonic summation + iterative estimate-and-cancel. Assumes: harmonic sources; spectral smoothness. Strengths/limits: fast and interpretable; octave errors. Relevance here: basis of residual-salience candidate generator. Code/data: reimplement (simple). Indie-suitable: yes.

## Multi-F0

- **Duan; Pardo; Zhang (2010).** [Multiple fundamental frequency estimation by modeling spectral peaks and non-peak regions](https://labsites.rochester.edu/air/publications/DuanPardoZhang_MF0E_TASLP10.pdf). *IEEE TASLP.* [checked]  
  Problem: joint F0-set estimation. Approach: ML over peaks and non-peak regions. Assumes: harmonic sources; learned peak models. Strengths/limits: principled joint scoring; training needed. Relevance here: 'where energy should be but is not' scoring of hypotheses. Code/data: paper only. Indie-suitable: yes.

## Piano multipitch + MAPS

- **Emiya; Badeau; David (2010).** [Multipitch estimation of piano sounds using a new probabilistic spectral smoothness principle](https://hal.archives-ouvertes.fr/inria-00510392). *IEEE TASLP.* [checked]  
  Problem: piano chords. Approach: spectral smoothness likelihood; MAPS database. Assumes: piano; smooth envelopes. Strengths/limits: standard piano dataset. Relevance here: template-learning and chord test data. Code/data: MAPS (registration). Indie-suitable: yes.

## NMF

- **Smaragdis; Brown (2003).** [Non-negative matrix factorization for polyphonic music transcription](https://merl.com/publications/TR2003-139). *WASPAA.* [checked]  
  Problem: decompose spectrogram into notes. Approach: V≈WH. Assumes: magnitude additivity; stationary templates. Strengths/limits: foundational; phase interference ignored. Relevance here: core model. Code/data: easy. Indie-suitable: yes.

## Harmonic NMF

- **Vincent; Bertin; Badeau (2010).** [Adaptive harmonic spectral decomposition for multiple pitch estimation](https://hal.archives-ouvertes.fr/inria-00350163). *IEEE TASLP.* [checked]  
  Problem: keep templates harmonic while adapting. Approach: templates = weighted narrowband harmonic patterns. Assumes: harmonic sources. Strengths/limits: robust adaptation. Relevance here: template constraints for recording model. Code/data: paper. Indie-suitable: yes.

## Piano physics

- **Rigaud; Falaize; David; Daudet (2013).** [Does inharmonicity improve an NMF-based piano transcription model?](https://hal.archives-ouvertes.fr/hal-00856734). *ICASSP.* [checked]  
  Problem: inharmonic templates. Approach: parametric partials f_k=k f0 sqrt(1+B k^2). Assumes: string physics. Strengths/limits: better template fit; transcription gain small (memory). Relevance here: inharmonicity too small to separate octaves at short windows (measured here). Code/data: paper. Indie-suitable: yes.

## Piano NMF

- **Cheng; Mauch; Benetos; Dixon (2016).** [An attack/decay model for piano transcription](https://archives.ismir.net/ismir2016/paper/000085.pdf). *ISMIR.* [checked]  
  Problem: model attack and decay. Approach: percussive attack + exponential decay templates. Assumes: piano-like decay. Strengths/limits: explicit attacks; piano-specific. Relevance here: independent-attack evidence for added notes. Code/data: code on SoundSoftware. Indie-suitable: yes.

## PLCA

- **Benetos; Dixon (Silvet plugin) (2012-2015).** [Silvet note transcription (SI-PLCA) README](https://code.soundsoftware.ac.uk/hg/silvet/raw-annotate/tip/README). *QMUL software.* [read]  
  Problem: template transcription. Approach: shift-invariant PLCA on CQT with instrument templates. Assumes: template match. Strengths/limits: '70-85% of notes' on clear material (self-reported). Relevance here: reusable template transcriber. Code/data: GPL plugin. Indie-suitable: as tool only.

## Bayesian

- **Cemgil; Kappen; Barber (2006).** [A generative model for music transcription](https://www.ee.columbia.edu/~dpwe/papers/CemKB06-genmustrans.pdf). *IEEE TASLP.* [checked]  
  Problem: posterior over notes. Approach: generative signal model + inference. Assumes: parametric sources. Strengths/limits: true posteriors; slow. Relevance here: ideal for competing hypotheses. Code/data: paper. Indie-suitable: research-grade.

## Bayesian NMF

- **Peeling; Cemgil; Godsill (2010).** [Generative spectrogram factorization models for polyphonic piano transcription](https://researchr.org/publication/PeelingCG10). *IEEE TASLP.* [checked]  
  Problem: probabilistic piano transcription. Approach: Poisson/gamma spectrogram models with MCMC/variational inference. Assumes: piano model. Strengths/limits: uncertainty; cost. Relevance here: abstention/uncertainty ideal. Code/data: paper. Indie-suitable: research-grade.

## Score-informed NMF

- **Ewert; Müller (2012).** [Using score-informed constraints for NMF-based source separation](https://www.audiolabs-erlangen.com/resources/aps-w23/papers/2012_EwertMueller_ScoreConstrainedNMF_ICASSP.pdf). *ICASSP.* [checked]  
  Problem: separate notes given aligned score. Approach: zero activations outside score notes; harmonic template masks; onset+sustain templates. Assumes: correct aligned score. Strengths/limits: simple and effective. Relevance here: exactly the MIDI-informed model implemented here. Code/data: paper; easy. Indie-suitable: yes.

## Score-informed overview

- **Ewert; Pardo; Müller; Plumbley (2014).** [Score-informed source separation for musical audio recordings: an overview](https://interactiveaudiolab.github.io/assets/papers/score_informed_source_separation.pdf). *IEEE Signal Processing Magazine.* [checked]  
  Problem: survey. Approach: survey. Assumes: –. Strengths/limits: framing. Relevance here: background for MIDI-informed analysis. Code/data: –. Indie-suitable: –.

## Missing/extra notes vs score

- **Benetos; Klapuri; Dixon (2012).** [Score-informed transcription for automatic piano tutoring](https://openaccess.city.ac.uk/id/eprint/2094/1/1569573877.pdf). *EUSIPCO.* [read]  
  Problem: find student mistakes. Approach: transcribe recording and synthesized score with same NMF; strict/relaxed rolls. Assumes: correct score; local errors only. Strengths/limits: missed-note accuracy 70.6% (manual alignment) / 49.2% (automatic); generic templates F 80.4% vs same-piano. Relevance here: closest prior art (inverse trust). Code/data: paper. Indie-suitable: yes.
- **Wang; Ewert; Dixon (2017).** [Identifying missing and extra notes in piano recordings using score-informed dictionary learning](https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2017/WangEwertDixon-TASLP2017.pdf). *IEEE/ACM TASLP.* [read]  
  Problem: find student mistakes. Approach: score-informed spectro-temporal dictionary learning with soft constraints. Assumes: correct score; beginner pieces; ±200 ms. Strengths/limits: extra F 0.849 missing F 0.926 (7 pieces). Relevance here: strongest evidence MIDI-informed verification works on easy material. Code/data: paper. Indie-suitable: yes.
- **Ewert; Wang; Müller; Sandler (2016).** [Score-informed identification of missing and extra notes in piano recordings](https://archives.ismir.net/ismir2016/paper/000123.pdf). *ISMIR.* [checked]  
  Problem: as above. Approach: score-informed NMF. Assumes: as above. Strengths/limits: earlier version. Relevance here: as above. Code/data: paper. Indie-suitable: yes.

## Alignment

- **Ewert; Müller; Grosche (2009).** [High resolution audio synchronization using chroma onset features](https://cris.fau.de/publications/224419216). *ICASSP.* [checked]  
  Problem: audio-score sync. Approach: DTW with chroma onset features. Assumes: similar performance structure. Strengths/limits: frame-level accuracy. Relevance here: needed when MIDI is a score. Code/data: synctoolbox. Indie-suitable: yes.
- **Müller; Özer; Krause; Prätzlich; Driedger (2021).** [Sync Toolbox: a Python package for efficient robust and accurate music synchronization](https://joss.theoj.org/papers/10.21105/joss.03434.pdf). *JOSS.* [checked]  
  Problem: toolkit. Approach: MrMsDTW + onset features. Assumes: –. Strengths/limits: MIT; maintained. Relevance here: prototype alignment. Code/data: MIT package. Indie-suitable: yes.

## User-assisted templates

- **Kirchhoff; Dixon; Klapuri (2013).** [Missing template estimation for user-assisted music transcription](https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2013/Kirchhoff-Dixon-Klapuri-ICASSP2013.pdf). *ICASSP.* [read]  
  Problem: templates for unlabelled pitches. Approach: copy/interpolate/source-filter/adapted database templates. Assumes: user labels a few notes. Strengths/limits: copy/interp best when dense; adapted DB best when sparse. Relevance here: learn instrument from a few confirmed notes. Code/data: paper. Indie-suitable: yes.

## User-assisted transcription

- **Kirchhoff; Dixon; Klapuri (2012).** [Shift-variant non-negative matrix deconvolution for music transcription / user-assisted (ISMIR 2012)](https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2012/Kirchhoff-Dixon-Klapuri-ISMIR-2012.pdf). *ISMIR.* [checked]  
  Problem: user-guided multi-instrument transcription. Approach: shift-variant NMD with user labels. Assumes: –. Strengths/limits: –. Relevance here: interaction precedent. Code/data: paper. Indie-suitable: yes.

## Neural piano AMT

- **Hawthorne et al. (2018).** [Onsets and Frames: dual-objective piano transcription](https://arxiv.org/abs/1710.11153). *ISMIR.* [checked]  
  Problem: piano transcription. Approach: CNN-LSTM onset and frame heads. Assumes: MAESTRO-like training. Strengths/limits: large accuracy jump; posteriorgrams. Relevance here: posterior source for refinement. Code/data: Apache-2.0 (Magenta). Indie-suitable: as dependency.
- **Kong; Li; Song; Wan; Wang (2021).** [High-resolution piano transcription with pedals by regressing onset and offset times](https://arxiv.org/abs/2010.01815). *IEEE/ACM TASLP.* [checked]  
  Problem: precise onsets/offsets. Approach: regression of onset/offset times; pedal. Assumes: MAESTRO training. Strengths/limits: near-ceiling on MAESTRO. Relevance here: strong engine. Code/data: MIT code; weights on Zenodo. Indie-suitable: as dependency.
- **Yan; Duan (2021).** [Skipping the frame-level: event-based piano transcription with neural semi-CRFs](https://par.nsf.gov/biblio/10327747). *NeurIPS.* [checked]  
  Problem: note intervals directly. Approach: semi-CRF over intervals. Assumes: MAESTRO training. Strengths/limits: structured decoding. Relevance here: decoding over note hypotheses. Code/data: transkun (MIT). Indie-suitable: as dependency.
- **Yan; Duan (2024).** [Scoring time intervals using non-hierarchical transformer for automatic piano transcription](https://www.arxiv.org/pdf/2404.09466). *ISMIR.* [read]  
  Problem: as above. Approach: transformer scoring of intervals. Assumes: MAESTRO training. Strengths/limits: 93.48% note-with-offset F1 on MAESTRO v3 test. Relevance here: strong engine; F1 0.985 onset here. Code/data: transkun (MIT; weights bundled). Indie-suitable: as dependency.
- **Toyama et al. (2023).** [Automatic piano transcription with hierarchical frequency-time transformer](https://archives.ismir.net/ismir2023/paper/000024.pdf). *ISMIR.* [checked]  
  Problem: piano transcription. Approach: two-level freq-time transformer. Assumes: MAESTRO training. Strengths/limits: near ceiling. Relevance here: alternative engine. Code/data: code (licence not checked). Indie-suitable: as dependency.

## Neural AMT

- **Bittner et al. (2022).** [A lightweight instrument-agnostic model for polyphonic note transcription and multipitch estimation (Basic Pitch)](https://arxiv.org/pdf/2203.09893). *ICASSP.* [checked]  
  Problem: instrument-agnostic notes. Approach: small CNN with onset/note/contour outputs. Assumes: –. Strengths/limits: tiny and fast; weak on dense piano (F1 0.69 here). Relevance here: imperfect input + posteriors. Code/data: Apache-2.0; ONNX. Indie-suitable: yes.

## Seq2seq AMT

- **Gardner; Simon; Manilow; Hawthorne; Engel (2022).** [MT3: multi-task multitrack music transcription](https://arxiv.org/abs/2111.03017v4). *ICLR.* [checked]  
  Problem: multi-instrument. Approach: T5 encoder-decoder to MIDI-like tokens. Assumes: large training mix. Strengths/limits: multi-instrument; no note confidences. Relevance here: engine; poor input for refinement. Code/data: Apache-2.0 (Magenta). Indie-suitable: as dependency.
- **Chang; Benetos et al. (2024).** [YourMT3+: multi-instrument music transcription with enhanced transformer architectures and cross-dataset stem augmentation](https://arxiv.org/html/2407.04822v3). *MLSP 2024 / arXiv.* [checked]  
  Problem: multi-instrument. Approach: MoE + hierarchical attention. Assumes: –. Strengths/limits: stronger MT3. Relevance here: engine. Code/data: code public (licence not checked). Indie-suitable: as dependency.
- **Rouard; Krause; Roebel; Simon-Gabriel; Défossez (2026).** [MuScriptor: an open model for multi-instrument music transcription](https://arxiv.org/pdf/2607.08168v1). *arXiv 2607.08168.* [read]  
  Problem: multi-instrument in the wild. Approach: decoder-only transformer 60M-1.3B; synthetic pretrain; real fine-tune; RL post-train. Assumes: instrument list conditioning. Strengths/limits: onset F1 60.4 vs 32.5 (YourMT3+) on own test; worse on Bach10 RWC-C; no confidences. Relevance here: engine used in NeuralNote v2. Code/data: weights CC BY-NC 4.0 (per NeuralNote README). Indie-suitable: no (licence).

## Weak supervision

- **Maman; Bermano (2022).** [Unaligned supervision for automatic music transcription in the wild](https://proceedings.mlr.press/v162/maman22a.html). *ICML.* [checked]  
  Problem: train from unaligned scores. Approach: DTW pseudo-labels; iterative. Assumes: score available. Strengths/limits: in-the-wild data. Relevance here: per-recording adaptation idea. Code/data: code public. Indie-suitable: research.

## Generative AMT

- **Cheuk et al. (2023).** [DiffRoll: diffusion-based generative music transcription with unsupervised pretraining capability](https://arxiv.org/abs/2210.05148). *ICASSP.* [checked]  
  Problem: sample piano rolls. Approach: diffusion over piano rolls. Assumes: –. Strengths/limits: samples alternatives. Relevance here: competing hypotheses in neural form. Code/data: code public. Indie-suitable: research.

## Interpretable AMT

- **Kelz; Widmer (2019).** [Towards interpretable polyphonic transcription with invertible neural networks](https://arxiv.org/pdf/1909.01622). *ISMIR.* [checked]  
  Problem: explain outputs. Approach: invertible networks. Assumes: –. Strengths/limits: evidence display. Relevance here: show-me-the-evidence UI idea. Code/data: code (not checked). Indie-suitable: research.

## Music language model

- **Sigtia; Benetos; Dixon (2016).** [An end-to-end neural network for polyphonic piano music transcription](https://arxiv.org/pdf/1508.01774). *IEEE/ACM TASLP (arXiv 1508.01774).* [checked]  
  Problem: combine acoustic + symbolic. Approach: acoustic model + RNN MLM. Assumes: –. Strengths/limits: modest gains from MLM (memory). Relevance here: symbolic prior evidence. Code/data: paper. Indie-suitable: research.
- **Ycart; McLeod; Benetos; Yoshii (2019).** [Blending acoustic and language model predictions for automatic music transcription](https://ir.webis.de/anthology/2019.ismir_conference-2019.54/). *ISMIR.* [checked]  
  Problem: how to blend. Approach: learned blending model. Assumes: –. Strengths/limits: modest gains (memory). Relevance here: symbolic prior evidence. Code/data: paper. Indie-suitable: research.

## Interactive separation

- **Bryan; Mysore (2013).** [Interactive refinement of supervised and semi-supervised sound source separation estimates](https://njb.github.io/research/icassp-preprint-2013.pdf). *ICASSP.* [checked]  
  Problem: user-guided separation. Approach: painted TF annotations + posterior-regularised PLCA. Assumes: user paints regions. Strengths/limits: interactive loop precedent. Relevance here: interaction design. Code/data: ISSE (open source). Indie-suitable: yes.
- **Lefèvre; Bach; Févotte (2012).** [Semi-supervised NMF with time-frequency annotations for single-channel source separation](https://hal.archives-ouvertes.fr/hal-00717366). *ISMIR.* [checked]  
  Problem: annotations as constraints. Approach: semi-supervised NMF. Assumes: user TF annotations. Strengths/limits: –. Relevance here: constraint formulation. Code/data: paper. Indie-suitable: yes.

## User-guided separation

- **Smaragdis; Mysore (2009).** [Separation by humming: user-guided sound extraction from monophonic mixtures](https://www.mit.edu/~paris/pubs/smaragdis-waspaa09.pdf). *WASPAA.* [checked]  
  Problem: extract a source by example. Approach: PLCA with user's hummed example as prior. Assumes: –. Strengths/limits: –. Relevance here: example-based constraints; related patent US8954175B2. Code/data: paper. Indie-suitable: yes (patent check).

## Interactive correction

- **Valero-Mas; Iñesta (2017).** [Interactive user correction of automatically detected onsets: approach and evaluation](https://grfia.dlsi.ua.es/repositori/grfia/pubs/367/EURASIP_Valero-MasInesta-2017.pdf). *EURASIP JASMP.* [read]  
  Problem: reduce correction effort. Approach: threshold re-set at each correction. Assumes: left-to-right review; simulated users. Strengths/limits: up to ~40% less work; percentile variant little gain. Relevance here: effort metric and expected size of savings. Code/data: paper. Indie-suitable: yes.

## Interactive mono transcription

- **Mauch; Cannam; Bittner et al. (2015).** [Computer-aided melody note transcription using the Tony software: accuracy and efficiency](https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf). *conference paper.* [read]  
  Problem: efficient note annotation. Approach: pYIN + HMM notes + alternative candidates UI. Assumes: monophonic. Strengths/limits: ~10 min per 1 min of singing even with tool. Relevance here: UI precedent for alternatives. Code/data: GPL software. Indie-suitable: as reference.

## Time stretching

- **Driedger; Müller (2016).** [A review of time-scale modification of music signals](https://mdpi.com/2076-3417/6/2/57). *Applied Sciences.* [checked]  
  Problem: TSM methods. Approach: review of OLA/WSOLA/PV/hybrids. Assumes: –. Strengths/limits: transient vs tonal artefacts. Relevance here: slow-down audition. Code/data: –. Indie-suitable: yes.

## Dataset

- **Hawthorne et al. (2019).** [Enabling factorized piano music modeling and generation with the MAESTRO dataset](https://arxiv.org/pdf/1810.12247). *ICLR.* [checked]  
  Problem: aligned piano data. Approach: Disklavier recordings. Assumes: –. Strengths/limits: ~3 ms alignment; CC BY-NC-SA. Relevance here: evaluation data used here. Code/data: dataset. Indie-suitable: yes.
- **Thickstun; Harchaoui; Kakade (2017).** [Learning features of music from scratch (MusicNet)](https://arxiv.org/abs/1611.09827). *ICLR.* [checked]  
  Problem: ensemble labels. Approach: aligned scores for recordings. Assumes: –. Strengths/limits: label noise. Relevance here: ensemble evaluation data. Code/data: dataset. Indie-suitable: yes.
- **Manilow; Wichern; Seetharaman; Le Roux (2019).** [Cutting music source separation some Slakh](https://arxiv.org/pdf/1909.08494). *WASPAA.* [checked]  
  Problem: synthetic multitrack. Approach: rendered Lakh MIDI. Assumes: –. Strengths/limits: exact stems; synthetic timbre. Relevance here: mixture tests. Code/data: dataset. Indie-suitable: yes.
- **Xi et al. (2018).** [GuitarSet: a dataset for guitar transcription](https://ismir2018.ismir.net/doc/pdfs/188_Paper.pdf). *ISMIR.* [checked]  
  Problem: guitar truth. Approach: hexaphonic pickup annotations. Assumes: –. Strengths/limits: per-string stems. Relevance here: guitar extension. Code/data: dataset (Zenodo). Indie-suitable: yes.

## Evaluation

- **(authors not checked) (2024).** [Towards musically informed evaluation of piano transcription models](https://arxiv.org/pdf/2406.08454). *arXiv 2406.08454.* [checked]  
  Problem: beyond note F1. Approach: musically informed metrics. Assumes: –. Strengths/limits: –. Relevance here: evaluation design. Code/data: paper. Indie-suitable: –.

## Active learning

- **(authors not checked) (2025).** [Improving active learning for melody estimation by disentangling uncertainties](https://arxiv.org/html/2509.17375v1). *arXiv 2509.17375.* [checked]  
  Problem: which labels to ask for. Approach: uncertainty decomposition. Assumes: –. Strengths/limits: –. Relevance here: active-learning design. Code/data: paper. Indie-suitable: –.

## Product and project sources (not papers)

- Celemony Melodyne 5 help: [Note Assignment Mode](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live), [tools](https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live), [Algorithm Inspector](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_2?env=live) [read]; [SOS review of Melodyne DNA](https://www.soundonsound.com/reviews/celemony-melodyne-dna-editor) [read].
- [RipX DAW version changes](https://hitnmix.com/?p=6938) [read]. [SpectraLayers 12 Harmonics Selection](https://download.steinberg.net/downloads_software/SpectraLayers_12/help/Pro/_harmonics_selection.html) [read]. [AnthemScore documentation](https://lunaverus.com/documentation) [read]. [Transcribe! overview](https://seventhstring.com/xscribe/overview.html) [read]. [Amazing Slow Downer (App Store)](https://apps.apple.com/us/app/id308998718) [read]. [Klangio: fixing transcriptions](https://klang.io/?p=16374) [read].
- [Basic Pitch repository](https://github.com/spotify/basic-pitch) [read]; [NeuralNote README](https://raw.githubusercontent.com/DamRsn/NeuralNote/main/README.md) [read]; [MAESTRO dataset page](https://magenta.tensorflow.org/datasets/maestro) [read]; [Salamander Grand Piano (SFZ)](https://github.com/sfzinstruments/SalamanderGrandPiano) [read: README and LICENSE].
- Patent: [US8954175B2, User-guided audio selection from complex sound mixtures](https://patents.google.com/patent/US8954175B2/en) [checked].
- Project background: [midi-voice-research V1–V4](../external-investigation-v4/README.md), [midi-reconstruction-commercial](../midi-reconstruction-commercial/01-executive-summary.md), music-software-opportunities (external archive `music-software-opportunities/01-executive-summary.md`, unavailable in this checkout), symbolic-music-engine-research.zip (all in this project folder; read, not repeated).
