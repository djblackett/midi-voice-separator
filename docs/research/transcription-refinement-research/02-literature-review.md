# 02 · Academic literature review

This review covers what the proposed workbench would stand on. It is organised by problem, not by
method family. For each significant contribution it states the problem, the approach, the assumptions,
what was shown, its relevance here, what can be reused, and whether an independent developer could
implement it. The per-paper fields are also in machine-readable form in
[`data/bibliography.csv`](data/bibliography.csv), and the method-level comparison is in
[04-algorithm-comparison.md](04-algorithm-comparison.md).

**Verification marks.** Every source carries one of three marks.

- **[read]** I opened the paper or official page in this session; numbers quoted come from it.
- **[checked]** I confirmed in this session that the paper exists with this title, authors and venue
  (search result or index page), but did not read it in full. Claims about it come from the abstract or
  from established knowledge of the field and are stated qualitatively.
- **[memory]** Not re-verified in this session. Included because the field relies on it; treat claims as
  unconfirmed until checked.

**Evidence labels for claims.** *Established* (replicated or widely used), *experimental* (shown once,
often on small data), *speculative* (an extension proposed here).

---

## 1. What the problem is, in the literature's terms

The proposed system is **local, MIDI-informed, human-constrained transcription refinement**. In the
literature this sits at the intersection of four lines of work that are rarely combined:

1. **Automatic music transcription (AMT)** and multiple-F0 estimation, which produce the imperfect input.
2. **Score-informed analysis**, which assumes a symbolic description is available and uses it to
   constrain an acoustic decomposition. The closest prior art for this whole project lives here.
3. **User-guided source separation and transcription**, where a person supplies a few labels,
   annotations or examples that the model then respects.
4. **Music language models**, which supply priors over note sequences.

The single most important finding of this review is that **(2) has already solved a mathematically
near-identical problem in a different setting**: detecting notes that a student *failed to play* or
*added* relative to a score, by fitting a score-constrained non-negative matrix factorisation (NMF) to the
recording and looking for unexplained or unsupported energy
([Benetos, Klapuri & Dixon 2012](https://openaccess.city.ac.uk/id/eprint/2094/1/1569573877.pdf) [read];
[Wang, Ewert & Dixon 2017](https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2017/WangEwertDixon-TASLP2017.pdf) [read]).
The proposal inverts which side is trusted (the audio is the truth, the MIDI is doubted), but the
machinery transfers directly. The novelty of the proposal is therefore **not** "MIDI-informed missing-note
detection". It is, at most, the combination of that machinery with an imperfect AMT prior, local
compute, explicit competing hypotheses and an interaction design. Experiments in this repository test
whether that combination adds anything.

---

## 2. Automatic transcription and multiple-F0 estimation

**Overviews.** [Benetos, Dixon, Duan & Ewert, "Automatic Music Transcription: An Overview", IEEE Signal
Processing Magazine 2019](https://audiolabs-erlangen.de/content/05_fau/professor/00_mueller/02_teaching/2024s_sarntal/03_group_AMT/2019_BenetosDDE_MusicTranscription_SPM.pdf)
[checked] and the earlier [Benetos et al., "Automatic music transcription: challenges and future
directions", JIIS 2013](https://openaccess.city.ac.uk/id/eprint/2524/1/JIIS-MIRrors-AMT-postprint.pdf)
[checked] frame the field. The 2013 paper explicitly argued for *user-assisted* and *score-informed*
transcription as ways past the accuracy plateau of fully automatic systems (established as a research
direction; the plateau was later broken for piano by neural models, §7).

**Harmonic summation and pitch salience.** [Klapuri, "Multiple fundamental frequency estimation by
summing harmonic amplitudes", ISMIR 2006](https://archives.ismir.net/ismir2006/paper/000125.pdf)
[checked].
- *Problem:* estimate several F0s in a frame.
- *Approach:* salience of a candidate F0 is a weighted sum of spectral magnitudes at its partials; the
  strongest candidate is detected, its partials are cancelled from the spectrum, and the process repeats.
- *Assumptions:* harmonic sources, moderately accurate F0 grid, spectral smoothness of partial amplitudes.
- *Strengths/limits:* fast, interpretable, the template for "iterative estimation and cancellation";
  octave and harmonic-position errors are its characteristic failure (established).
- *Relevance:* the residual-salience candidate generator in this repository is exactly this idea applied
  to an NMF residual rather than the raw spectrum. Its failure mode (octaves) is the core of section 5.
- *Code/indie:* trivial to implement; no licensing issues.

**Spectral peaks and non-peak regions.** [Duan, Pardo & Zhang, IEEE TASLP 2010](https://labsites.rochester.edu/air/publications/DuanPardoZhang_MF0E_TASLP10.pdf)
[checked]. A maximum-likelihood multi-F0 estimator that scores a set of F0s by how well it explains
observed peaks *and* by the absence of predicted partials in non-peak regions. *Relevance:* the
"non-peak" term is the principled version of a question this project asks of every candidate: if this
note were really there, where would we expect energy that is absent? *Indie:* implementable; joint
evaluation of F0 *sets* is the conceptual ancestor of the hypothesis search in §7 of the brief.

**Spectral smoothness and MAPS.** [Emiya, Badeau & David, IEEE TASLP 2010](https://hal.archives-ouvertes.fr/inria-00510392)
[checked] introduced a probabilistic spectral-smoothness principle for piano multipitch estimation and
the [MAPS database](https://adasp.telecom-paris.fr/resources/2010-07-08-maps-database) [checked], which
remains the standard source of *isolated notes and chords on real pianos*, the data a recording-specific
template learner would want. MAPS requires registration; it was not downloaded here (§12 of the brief).

**Others [memory].** Yeh, Röbel & Rodet (TASLP 2010) on joint multi-F0 estimation with a noise model;
Klapuri (2003) on harmonicity and spectral smoothness; de Cheveigné's YIN for monophonic F0. All support
the same lesson: single-frame multi-F0 estimation is fundamentally ambiguous at harmonic intervals and
needs either temporal context or source models.

---

## 3. Spectrogram factorisation (NMF, PLCA) and harmonic models

**NMF for transcription.** [Smaragdis & Brown, WASPAA 2003](https://merl.com/publications/TR2003-139)
[checked]. Factorises a magnitude spectrogram V ≈ WH with non-negative spectral templates W and
activations H. *Assumptions:* additivity of magnitude (only approximately true; phase interference makes
it wrong where partials overlap), stationary templates. *Relevance:* the workhorse of everything below.

**Harmonic and smoothness constraints.** [Vincent, Bertin & Badeau, "Adaptive harmonic spectral
decomposition for multiple pitch estimation", TASLP 2010](https://hal.archives-ouvertes.fr/inria-00350163)
[checked] constrains each template to a weighted sum of narrowband harmonic patterns so that templates
remain harmonic and smooth while adapting to the recording. *Relevance:* the template masks in this
repository (energy allowed only near partial frequencies) are a crude version. *Indie:* implementable.

**Piano physics in NMF.** [Rigaud, David & Daudet, "Does inharmonicity improve an NMF-based piano
transcription model?", ICASSP 2013](https://hal.archives-ouvertes.fr/hal-00856734) [checked] and the
parametric tuning model of the same group ([hal-00727395](https://hal-imt.archives-ouvertes.fr/hal-00727395),
[checked]) embed string inharmonicity f_k = k f0 √(1 + B k²) into templates. As far as I recall [memory]
the answer to the title question was that inharmonicity helps template *fitting* more than transcription
F-measure. *Relevance:* inharmonicity is the main physical cue that separates an independently played
C4 from C3's second partial (see [05](05-harmonic-ambiguity.md), where it is measured on real samples and
found to be far too small to help at short windows for low partials).

**Attack/decay models.** [Cheng, Mauch, Benetos & Dixon, "An attack/decay model for piano
transcription", ISMIR 2016](https://archives.ismir.net/ismir2016/paper/000085.pdf) [checked] models each
note with a percussive attack template and an exponentially decaying sustain. Code is published on
SoundSoftware ([project page](https://code.soundsoftware.ac.uk/projects/decay-model-for-piano-transcription),
[checked]). *Relevance:* direct support for one of this project's strongest findings: a separately
*attacked* note is far more identifiable than a sustained one ([05](05-harmonic-ambiguity.md)). An
activation model that requires an attack at the claimed onset is the right way to stop an added note
from merely soaking up another note's sustained partials.

**PLCA and Silvet.** Benetos & Dixon's shift-invariant probabilistic latent component analysis led to
**Silvet**, a GPL Vamp plugin for Sonic Visualiser ([README](https://code.soundsoftware.ac.uk/hg/silvet/raw-annotate/tip/README),
[read]). Its own documentation claims "70–85% of notes identified correctly" on clear recordings with
good template correspondence and poor results on pop/rock. *Relevance:* a mature, reusable template
transcriber, but GPL (see [11](11-dependencies-and-licensing.md)).

**Generative/Bayesian models.** [Cemgil, Kappen & Barber, "A generative model for music transcription"](https://www.ee.columbia.edu/~dpwe/papers/CemKB06-genmustrans.pdf)
[checked], [Peeling, Cemgil & Godsill, "Generative spectrogram factorization models for polyphonic piano
transcription", TASLP 2010](https://researchr.org/publication/PeelingCG10) [checked] and Davy & Godsill's
Bayesian harmonic models [memory] give genuine posterior distributions over note configurations.
*Strength:* calibrated uncertainty in principle and natural handling of competing hypotheses.
*Limits:* MCMC or variational inference is slow, and the posteriors are only as good as the generative
model, which for real pianos is poor. *Relevance:* this is the theoretical ideal for the "competing
hypotheses" and "abstention" requirements. *Indie:* research-grade; not a first milestone.

---

## 4. Score-informed and MIDI-informed analysis (closest prior art)

**Score-informed NMF.** [Ewert & Müller, "Using score-informed constraints for NMF-based source
separation", ICASSP 2012](https://www.audiolabs-erlangen.com/resources/aps-w23/papers/2012_EwertMueller_ScoreConstrainedNMF_ICASSP.pdf)
[checked]. After aligning the score, activations are set to zero wherever the score says a pitch is
silent, and templates are set to zero away from harmonic positions; multiplicative updates preserve the
zeros. Separate onset and sustain templates are used. *Relevance:* this is exactly the "MIDI-informed
acoustic model" implemented in [`experiments/trlib.py`](experiments/trlib.py) (`fit_passage`). The
[overview by Ewert, Pardo, Müller & Plumbley, IEEE SPM 2014](https://interactiveaudiolab.github.io/assets/papers/score_informed_source_separation.pdf)
[checked] surveys the family.

**Score-informed transcription for piano tutoring.** [Benetos, Klapuri & Dixon, EUSIPCO 2012](https://openaccess.city.ac.uk/id/eprint/2094/1/1569573877.pdf)
[read]. Transcribes the student's recording *and* a synthesised version of the aligned score with the
same NMF pipeline, so that the transcriber's own systematic errors (for example octave errors) cancel
when the two are compared; strict and relaxed note-tracking rolls separate real mistakes from
transcription errors. Data: seven ABRSM grade 1–2 pieces on a Disklavier with deliberate mistakes.
Reported accuracies: missed notes **70.6%** with manual alignment and **49.2%** with automatic
alignment; extra notes **75.3%** / **60.5%**; correct notes 97.4% / 93.2%. Generic MAPS templates
instead of same-piano templates lowered transcription F-measure to **80.4%**.
*Relevance:* two lessons that this repository's experiments reproduce independently: same-instrument
templates matter a lot, and alignment errors hurt missing-note detection most.

**Missing and extra notes by score-informed dictionary learning.** [Wang, Ewert & Dixon, IEEE/ACM
TASLP 2017](https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2017/WangEwertDixon-TASLP2017.pdf) [read],
extending [Ewert, Wang, Müller & Sandler, ISMIR 2016](https://archives.ismir.net/ismir2016/paper/000123.pdf)
[checked]. Spectro-temporal templates are learned from the recording under soft score constraints, with
regularisers for spectral continuity, temporal structure and decay; pitches absent from the score are
modelled as shifted copies of the nearest score pitch. On seven beginner pieces (1,600 correct, 111
missing and 116 extra notes; ±200 ms tolerance): extra-note **F = 0.849**, missing-note **F = 0.926**,
correct-note F = 0.992. Their stated limits: beginner pieces only, no broken or arpeggiated chords,
repeated notes cause errors, parameters tuned on the same small set, cost rises with template length.
*Relevance:* this is the strongest evidence that MIDI-informed acoustic verification works, **on easy
material with a correct reference and generous tolerance**. It does not show that it works on dense
repertoire, on 50 ms tolerances, or when the reference itself is wrong, which is this project's case.

**What is genuinely different in the proposal.**
- The reference is an imperfect *transcription*, so the constraint mask is itself wrong in places.
  Templates learned under it absorb errors (a false C4 note in the MIDI licenses C4 energy that really
  belongs to C3's partials). This repository measures how much that matters ([06](06-missing-notes-and-residuals.md)).
- The errors are those of AMT systems (octaves, merged repeats, quiet inner notes), not of students
  (wrong keys, omitted notes).
- The decision is local and interactive.

---

## 5. Alignment and synchronisation

Imported MIDI from Melodyne or Basic Pitch is already in the recording's time frame, so global audio-to-
score alignment is mostly needed when the MIDI is a *score* or comes from elsewhere. Relevant work:
dynamic time warping (DTW) over chroma features; [Ewert, Müller & Grosche, "High resolution audio
synchronization using chroma onset features", ICASSP 2009](https://cris.fau.de/publications/224419216)
[checked], which added onset features to reach roughly frame-level accuracy; Dixon & Widmer's MATCH
on-line time warping [memory]; and the MIT-licensed [Sync Toolbox](https://joss.theoj.org/papers/10.21105/joss.03434.pdf)
[checked] (Müller et al., JOSS 2021), which packages multi-resolution DTW with onset features.
*Relevance:* small residual misalignments (tens of ms) are what break waveform subtraction
([06](06-missing-notes-and-residuals.md)) and what makes the tutoring systems' missing-note accuracy drop
(Benetos 2012, above). *Indie:* Sync Toolbox is directly usable in a Python prototype.

---

## 6. Template learning, adaptation and the user-assisted line

**Missing template estimation for user-assisted transcription.** [Kirchhoff, Dixon & Klapuri, ICASSP
2013](https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2013/Kirchhoff-Dixon-Klapuri-ICASSP2013.pdf)
[read]. The user labels a few notes per instrument in a piano-roll; spectra for unlabelled pitches are
estimated by copying, interpolation, a source–filter model or by adapting database templates with a
learned filter. Result (figures only, no exact numbers in text): copying and interpolation win when many
pitches are labelled; adapting database templates wins when labels are sparse; the source–filter model is
worst. Data: woodwind quintet, Bach10, Trios. Their companion ISMIR 2012 paper on shift-variant NMF for
user-assisted transcription is listed ([pdf](https://webspace.eecs.qmul.ac.uk/s.e.dixon/pub/2012/Kirchhoff-Dixon-Klapuri-ISMIR-2012.pdf),
[checked]). *Relevance:* this is the closest published precedent for "learn instrument characteristics
from relatively isolated notes elsewhere in the same recording", with a human choosing the notes.
*Lesson:* the open problem is not learning a template for a pitch that has clean examples; it is
covering pitches that do not.

---

## 7. Neural transcription and access to intermediate predictions

**Piano: from Onsets and Frames to near-ceiling accuracy.**
- [Hawthorne et al., "Onsets and Frames", ISMIR 2018](https://arxiv.org/abs/1710.11153) [checked]:
  separate onset and frame heads; onset-gated frames. Apache-2.0 (Magenta).
- [Hawthorne et al., MAESTRO, ICLR 2019](https://arxiv.org/pdf/1810.12247) [checked]: ~200 hours of
  aligned Disklavier audio and MIDI (CC BY-NC-SA 4.0, [Magenta page](https://magenta.tensorflow.org/datasets/maestro) [read]).
- [Kong et al., "High-resolution piano transcription with pedals by regressing onset and offset times",
  TASLP 2021](https://arxiv.org/abs/2010.01815) [checked]: regression of precise onset/offset times;
  MIT-licensed inference package (`piano-transcription-inference`); weights are hosted on Zenodo, which
  this environment could not reach.
- [Yan & Duan, "Skipping the frame-level", NeurIPS 2021](https://par.nsf.gov/biblio/10327747) [checked]
  and [Yan & Duan, "Scoring time intervals using non-hierarchical transformer for automatic piano
  transcription", ISMIR 2024](https://www.arxiv.org/pdf/2404.09466) [read]: notes as scored time
  intervals decoded with a semi-Markov CRF; **93.48% note-with-offset F1** on MAESTRO v3 test. Code and
  pretrained weights ship in the MIT-licensed `transkun` PyPI package (used in this repository).
- [Toyama et al., hFT-Transformer, ISMIR 2023](https://archives.ismir.net/ismir2023/paper/000024.pdf)
  [checked]: two-level frequency–time transformer, also near ceiling on MAESTRO.

*Established:* on in-domain piano recordings, specialised models are close to the annotation ceiling.
This repository reproduces it: Transkun scored note-onset **F1 0.985** on the 16 MAESTRO test excerpts
used here (precision 0.983, recall 0.986; [06](06-missing-notes-and-residuals.md)). Its remaining
errors were mostly very quiet notes (66% of misses had velocity below 50). *Consequence:* on clean solo
piano the space left for refinement is a few percent of notes.

**Instrument-agnostic and multi-instrument.**
- [Bittner et al., Basic Pitch, ICASSP 2022](https://arxiv.org/pdf/2203.09893) [checked]: a tiny
  (<17k-parameter, per NeuralNote's README) convolutional model with three outputs: onset, note and
  pitch-contour posteriorgrams. Apache-2.0 code; ships TF, CoreML, TFLite and ONNX models
  ([repository](https://github.com/spotify/basic-pitch) [read]). Exposes frame-level posteriors, which
  is what a refinement system needs. On real piano here it reached only F1 0.69 (recall 0.62).
- [Gardner et al., MT3, ICLR 2022](https://arxiv.org/abs/2111.03017v4) [checked]: T5-style sequence-to-
  sequence transcription producing MIDI-like tokens for many instruments.
- [Chang et al., YourMT3+, 2024](https://arxiv.org/html/2407.04822v3) [checked]: MT3 descendant with
  mixture-of-experts and hierarchical attention.
- [Rouard et al., MuScriptor, arXiv 2607.08168, July 2026](https://arxiv.org/pdf/2607.08168v1) [read]:
  decoder-only transformers of 60M–1.3B parameters trained on synthetic then real audio and post-trained
  with reinforcement learning; on the authors' 372-track test set onset F1 **60.4** vs **32.5** for
  YourMT3+, but *lower* onset F1 than YourMT3+ on Bach10 (43.1 vs 59.8), Dagstuhl ChoirSet and RWC-C.
  Argmax token decoding; no note-level confidences reported; cannot represent concurrent same-pitch notes
  of one instrument. Weights are CC BY-NC 4.0 according to [NeuralNote's README](https://raw.githubusercontent.com/DamRsn/NeuralNote/main/README.md)
  [read], which adopted MuScriptor in NeuralNote v2.

*Relevance of the architecture split.* Frame/posteriorgram models (Onsets and Frames, Kong, Basic Pitch)
give dense per-pitch probabilities that a refinement system can re-threshold locally, combine with other
evidence, or condition on user constraints. Sequence-to-sequence models (MT3, YourMT3+, MuScriptor)
give a single argmax sequence; alternatives require beam search or sampling over tokens, and their token
probabilities are not calibrated note confidences (unverified for MuScriptor; the paper reports none).
**A refinement workbench is far easier to build on a posteriorgram model**, or on its own classical
evidence, than on a token model.

**Other relevant directions.**
- [Maman & Bermano, "Unaligned supervision for AMT in the wild", ICML 2022](https://proceedings.mlr.press/v162/maman22a.html)
  [checked]: trains on unaligned scores via DTW-based pseudo-labels; relevant because it shows a score or
  imperfect MIDI can supervise *a model of this recording's domain* (speculative use here: per-recording
  fine-tuning).
- [Cheuk et al., DiffRoll, ICASSP 2023](https://arxiv.org/abs/2210.05148) [checked]: diffusion model
  that generates piano rolls; in principle a sampler of alternative transcriptions, which is the
  "multiple competing hypotheses" idea in neural form (speculative for this use).
- [Kelz & Widmer, invertible networks for interpretable transcription, ISMIR 2019](https://arxiv.org/pdf/1909.01622)
  [checked]: invertibility lets one ask what input would produce an output, a route to "show me the
  evidence" displays.
- [Strahl & Müller, semi-supervised piano transcription with pseudo-labels, ISMIR 2024] [memory].

---

## 8. Music language models and symbolic priors

[Sigtia, Benetos & Dixon, "An end-to-end neural network for polyphonic piano music transcription"](https://arxiv.org/pdf/1508.01774)
[checked] combined an acoustic model with an RNN music language model (MLM); [Ycart, McLeod, Benetos &
Yoshii, "Blending acoustic and language model predictions for automatic music transcription", ISMIR
2019](https://ir.webis.de/anthology/2019.ismir_conference-2019.54/) [checked] studied how to blend them.
My recollection [memory] is that gains from symbolic priors in polyphonic transcription were modest and
concentrated in frame-level smoothing, and that the MLM could not fix errors the acoustic model was
confident about. The V4 study in this project found the same in symbolic form: pattern evidence finds
*where* to look but is a poor judge of *what* is wrong (25–39% precision even at strong matches).
*Relevance:* the brief's warning about musical hallucination is supported by both. This repository's
[hallucination experiment](09-acoustic-symbolic-integration.md) tests it directly.

---

## 9. Human-in-the-loop, interactive separation and interactive transcription

- **Interactive separation with painted annotations.** [Bryan & Mysore, ICASSP 2013](https://njb.github.io/research/icassp-preprint-2013.pdf)
  [checked] let users paint time–frequency regions as belonging to a source, then refit a
  posterior-regularised PLCA and iterate (the "ISSE" tool). [Lefèvre, Bach & Févotte, ISMIR 2012](https://hal.archives-ouvertes.fr/hal-00717366)
  [checked] use the same kind of TF annotations in semi-supervised NMF. *Relevance:* the interaction
  loop the brief describes (constrain, re-analyse, inspect) is established for separation; the
  transcription version mainly differs in that constraints are on notes rather than TF regions.
- **Separation by humming / user-guided selection.** [Smaragdis & Mysore, WASPAA 2009](https://www.mit.edu/~paris/pubs/smaragdis-waspaa09.pdf)
  [checked]; [Smaragdis, "User guided audio selection from complex sound mixtures", UIST 2009](https://paris.web.engr.illinois.edu/pubs/uist231-smaragdis.pdf)
  [checked]. Note the related patent [US8954175B2, "User-guided audio selection from complex sound
  mixtures"](https://patents.google.com/patent/US8954175B2/en) [checked]: interactive TF-selection
  products should get a freedom-to-operate check ([16](16-commercial-assessment.md)).
- **Interactive onset correction.** [Valero-Mas & Iñesta, EURASIP JASMP 2017](https://grfia.dlsi.ua.es/repositori/grfia/pubs/367/EURASIP_Valero-MasInesta-2017.pdf)
  [read]. Each user correction re-sets a detection threshold for later frames. With simulated users,
  corrections relative to manual correction fell to 0.54–0.96, "up to about 40%" less work; the
  percentile variant gave little. *Relevance:* the only quantified evidence found that letting a
  correction update a local detector saves effort, and it is modest. It also supplies the effort metric
  used here (corrections counted as FP + FN).
- **Tony.** [Mauch et al., "Computer-aided melody note transcription using the Tony software", 2015](https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf)
  [read]: monophonic, but with exactly the interaction pattern proposed (alternative pitch candidates,
  split/merge, sonification). Its users reported roughly 10 minutes of annotation per minute of singing
  even with the tool. *Relevance:* a human-verified transcription is expensive even when the hard part
  (monophonic pitch) is solved; the workbench must cut effort per corrected note, not just add features.
- **Commercial precedents of human-steered detection** (verified in [10](10-competitive-landscape.md)):
  AnthemScore's note slider that adds/removes notes by model score within a selection, with an option to
  "learn note threshold from edits"; Melodyne's note-assignment mode with graded candidate notes,
  activation of "potential notes", and pitch-range limits.

---

## 10. Uncertainty, calibration and abstention

Little AMT work reports calibration. The general machine-learning result that modern networks are
overconfident and that post-hoc temperature/Platt scaling fixes much of it (Guo et al. 2017 [memory])
applies. A 2025 paper on active learning for melody estimation that disentangles uncertainty sources
was found ([arXiv 2509.17375](https://arxiv.org/html/2509.17375v1), [checked]). Evaluation work that
goes beyond note F1 ([Towards musically informed evaluation of piano transcription models, arXiv
2406.08454](https://arxiv.org/pdf/2406.08454), [checked]) matters because the workbench's value is
in which errors it fixes, not in average F1.
*Relevance and finding here:* Basic Pitch's raw note posterior is a poor probability for "this candidate
is a real missing note" (ECE 0.23–0.56 across sources and decision types), while a small logistic model over local
evidence, fitted out-of-fold, is reasonably calibrated in aggregate (ECE 0.01–0.03) but **not**
within a single recording; see [08](08-human-in-the-loop.md).

---

## 11. Onsets, offsets, repeated notes, timing and quantisation

- Onset-specific heads (Onsets and Frames) and onset/offset regression (Kong) made repeated-note and
  offset errors much rarer on piano [checked, qualitative]. Basic Pitch remains weak: 16% of its misses
  here were repeated notes merged into one sustained estimate.
- Offsets are intrinsically ill-defined for decaying instruments with pedal: MAESTRO's convention extends
  offsets through sustain pedal (implemented in `trlib.load_maestro_notes`).
- Rhythm transcription (performance MIDI → score rhythm) is a separate problem with its own literature
  (Cemgil's Bayesian quantisation, Nakamura et al.'s merged-output HMMs, Shibata et al.'s non-local
  statistics; all [memory]). *Relevance:* "distinguishing performed timing from intended rhythm" (brief
  §10) is a score-inference problem, not an acoustic one; V4 found every automatic retime undid
  expressive or written timing. It belongs in a notation-export layer with explicit user choice.

---

## 12. Time-scale modification and auditioning

[Driedger & Müller, "A review of time-scale modification of music signals", Applied Sciences 2016](https://mdpi.com/2076-3417/6/2/57)
[checked] covers phase-vocoder, WSOLA and hybrid methods and their transient/tonal artefacts. Slowing
dense piano by 2–4× with any method smears attacks, which is precisely the evidence that separates a
played note from a partial ([05](05-harmonic-ambiguity.md)). *Relevance:* slowed playback helps humans
hear inner voices, but the workbench should pair it with untouched attack audition.

---

## 13. Summary: established, experimental, speculative

| Claim | Status |
|---|---|
| Single-frame multi-F0 estimation is ambiguous at harmonic intervals | Established |
| Score/MIDI-constrained NMF can detect missing and extra notes relative to a correct reference | Experimental (small beginner datasets, ±200 ms) |
| Same-instrument templates matter a lot | Experimental, consistent across papers and reproduced here |
| Specialised neural piano models are near ceiling in-domain | Established (MAESTRO); reproduced here |
| A few user labels can stand in for unlabelled templates | Experimental |
| Letting corrections update local detection reduces effort | Experimental, modest (≤40%, simulated users) |
| Symbolic priors give large accuracy gains in polyphonic AMT | Not supported; gains are modest [memory] |
| Calibrated, abstaining note-level confidence for transcription | Largely unstudied |
| Local intensive analysis beats ordinary local retranscription | Unstudied before this repository; tested in [07](07-localized-computation.md) |
