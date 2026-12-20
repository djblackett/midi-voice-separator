# V4 · 03 Annotated literature review

The review is scoped to what a repair system for audio-derived MIDI needs. It builds on V1–V3's reviews of voice
separation and pattern discovery ([../02-literature-review.md](../../external-investigation-v2/v2/02-literature-review-v2.md),
[../v3/02-literature-review.md](../../external-investigation-v3/v3/02-literature-review.md)) and does not repeat them.

**Reading depth is marked on every entry.**

- **[read]**: the paper, its abstract page or its documentation was opened in this session and the annotation
  rests on that text.
- **[record]**: only the bibliographic record was seen in search results during this session. The annotation
  then says only what the title, venue and record establish, plus clearly marked general background.

Links are in [03b-sources.md](03b-sources.md). No paper behind a paywall was claimed as read.

## 1. Symbolic error detection and correction

**McLeod, A., Owers, J. & Yoshii, K. (2020). The MIDI Degradation Toolkit: Symbolic Music Augmentation and
Correction. ISMIR 2020 (arXiv:2010.00059). [read]**

- MDTK applies eight degradations to clean MIDI: `pitch_shift`, `onset_shift`, `offset_shift`, `time_shift`,
  `add_note`, `remove_note`, `split_note` and `join_notes`.
- It defines four tasks:
  - detection (is this excerpt degraded?);
  - classification (which degradation?);
  - location (which 40 ms frames?);
  - correction (recover the original).
- The ACME dataset is built from piano-midi and PPDD-Sep2018 (Lakh-derived). The toolkit is MIT-licensed.
- **Key result for V4:** the correction baseline "almost always outputs empty piano rolls". A rule that returns
  the input unchanged scores better.
- **Relevance:**
  - (a) The detection/classification/location/correction split is the right decomposition. V4 keeps detection
    and correction separate for the same reason.
  - (b) The finding that "do nothing" beats a learned corrector is the strongest published argument for
    abstention.
  - (c) MDTK's degradations are random and context-free. Real transcription errors are not: overtone insertions
    sit at +12/+19/+24, and doublings are written. See [02](02-error-taxonomy-and-identifiability.md) §3.
- **Use:** adopt MDTK's task split and its degradation names as a shared vocabulary. Do not use random-degradation
  results to predict performance on transcriptions.

**Nakamura, E., Yoshii, K. & Katayose, H. (2017). Performance error detection and post-processing for fast and
accurate symbolic music alignment. ISMIR 2017. [read; full summary opened earlier in this investigation]**

- The paper detects performance errors before or while aligning a performance to its score: pitch errors, extra
  notes and missing notes.
- It localises them into error regions (Δ = 0.3 s) and post-processes the alignment around them. The authors
  report roughly halving alignment errors.
- **Relevance:** this is the closest symbolic analogue to V4's pattern-guided repair, where one passage acts as a
  reference for another. The lesson carries over: a reference passage is useful for *locating* disagreements, and
  the disagreements need their own model.
- Nakamura et al. address performer mistakes against a known score. V4 has no score, only other occurrences that
  may differ on purpose. That makes V4's problem strictly harder, and V4 measured how much: 25–39% precision at
  the strongest matches.

**Pati, A., Lerch, A. & Hadjeres, G. (2019). Learning to Traverse Latent Spaces for Musical Score Inpainting.
ISMIR 2019 (arXiv:1907.01164; code: InpaintNet). [read: abstract]**

- A VAE latent space plus an RNN that traverses it, conditioned on the context before and after a gap, generates
  connecting measures.
- **Relevance:** inpainting is the generative counterpart of "insert missing notes". It produces *plausible*
  content, not *the* missing content.
- V4's result that inserts are almost never trustworthy (0.8–4% from pattern consensus) suggests that generative
  fill-in belongs in a creative tool, explicitly labelled as such. It does not belong in a repair tool for
  transcriptions.

## 2. Automatic music transcription (where the errors come from)

**Benetos, E., Dixon, S., Duan, Z. & Ewert, S. (2019). Automatic Music Transcription: An Overview. IEEE Signal
Processing Magazine 36(1). [record]**

- Standard survey reference for AMT. V4 cites it for terminology (multi-pitch estimation, note tracking) and for
  the general point that octave and harmonic confusions are inherent to polyphonic pitch estimation.
- The content was not re-read in this session.

**Klapuri, A. (2006). Multiple Fundamental Frequency Estimation by Summing Harmonic Amplitudes. ISMIR 2006. [read]**

- F0 salience is a weighted sum of the whitened spectrum at a candidate's harmonics, with g(τ, m) ≈ 1/m.
- Sounds are found iteratively: the highest-salience period is detected and its harmonics are cancelled from the
  residual.
- The paper notes that the second or third salience peak is often the same sound at half or double the period,
  which is the octave error.
- **Relevance:** V4's local audio probe (salience at a pitch versus at its octave and its harmonic relatives) is
  a single-hypothesis version of this idea. That explains why audio verification works for octave and ghost
  hypotheses: it asks the exact question Klapuri's cancellation answers. It also explains why it cannot detect
  notated octave doublings, where two real sounds share partials.

**Bittner, R. M., Bosch, J. J., Rubinstein, D., Meseguer-Brocal, G. & Ewert, S. (2022). A Lightweight
Instrument-Agnostic Model for Polyphonic Note Transcription and Multipitch Estimation. ICASSP 2022
(arXiv:2203.09893). [read]**

- This is Basic Pitch.
- A shallow, fully convolutional model with 16,782 parameters produces onset, note and multipitch posteriorgrams.
- It is "instrument-agnostic" in the sense of not specific to an instrument class. It transcribes several
  instruments and voice without retraining. The authors state that it trails specialised piano and vocal models.
- Code and models are public (spotify/basic-pitch). The paper names no licence. The repository's licence was not
  re-checked in V4.
- **Relevance:** all real transcription evidence in V2–V4 is Basic Pitch output, not Melodyne output.

**Hawthorne, C. et al. (2018). Onsets and Frames: Dual-Objective Piano Transcription. ISMIR 2018 (arXiv:1710.11153).
[record]**

- Cited as the piano transcription baseline that Kong et al. compare against.
- General background, not re-read: it conditions frame-level note activity on a separate onset detector.

**Kong, Q., Li, B., Song, X., Wan, Y. & Wang, Y. (2021). High-Resolution Piano Transcription with Pedals by
Regressing Onset and Offset Times. IEEE/ACM TASLP (arXiv:2010.01815). [read: abstract]**

- The model regresses precise onset and offset times instead of frame labels, and transcribes sustain pedal.
- Reported results on MAESTRO: onset F1 96.72% against 94.80% for Onsets and Frames, and pedal onset F1 91.86%.
- **Relevance:** offsets and pedal are where V4 found the largest unrealised export gain. Wrong durations were the
  top category, at +0.165 onset+offset F1 if fixed perfectly. Current systems that model offsets explicitly are
  the right upstream fix. A downstream symbolic repair of durations was not reliable in V4.

**Sigtia, S., Benetos, E. & Dixon, S. (2016). An End-to-End Neural Network for Polyphonic Piano Music
Transcription. IEEE/ACM TASLP (arXiv:1508.01774). [record]**

- Cited as an early example of combining an acoustic model with a symbolic (music language) model.

**Ycart, A., McLeod, A., Benetos, E. & Yoshii, K. (2019). Blending Acoustic and Language Model Predictions for
Automatic Music Transcription. ISMIR 2019. [read: abstract]**

- An LSTM music language model, trainable on any MIDI, is blended with an acoustic model's probabilities to binarise
  a probabilistic piano roll. Scheduled sampling makes the language model robust to noisy input.
- On MAPS it gives a significant note-level F-measure improvement over HMM decoding, and 16th-note steps beat
  40 ms steps.
- **Relevance:** this is the principled form of what V4 does with logistic regression over S/H/A features.
  Symbolic plausibility is a *prior*; acoustic evidence is the *likelihood*; neither alone decides.
- It also points to the best long-term architecture: repair *inside* transcription, while the probabilistic piano
  roll still exists, rather than after binarisation. That is not available for Melodyne exports.

## 3. Alignment

**Dixon, S. & Widmer, G. (2005). MATCH: A Music Alignment Tool Chest. ISMIR 2005. [record]**

- Cited as the standard audio-to-audio alignment tool (online time warping). It would serve if a reference
  recording or score rendering were available. V4 assumes neither.

## 4. Interactive and user-assisted transcription

**Kirchhoff, H., Dixon, S. & Klapuri, A. (2013). Missing Template Estimation for User-Assisted Music Transcription.
ICASSP 2013. [read]**

- The user labels a few notes per instrument from an automatic transcription. The system estimates spectral
  templates for the pitches the user did not label, then re-runs NMF transcription.
- Simple copying and interpolation win when many pitches are labelled. Adapted database templates win when few
  are.
- **Relevance:** this is the audio-side analogue of V3's "one confirmed example" and V4's confirmed-occurrence
  repair. A few musician labels improve the model of *what this instrument sounds like*.
- In the repository's setting a confirmed note could refine the local audio verifier, for example the expected
  harmonic profile of this piano or choir. That is a stronger use of confirmation than copying a figure's notes to
  its other occurrences, which V4 showed propagates the figure's variations as errors.

## 5. Datasets for evaluation

**Hawthorne, C. et al. (2019). Enabling Factorized Piano Music Modeling and Generation with the MAESTRO Dataset.
ICLR 2019 (arXiv:1810.12247). [read: abstract]**

- More than 172 hours of piano performances, with notes and audio aligned to about 3 ms.
- The abstract states no licence. MAESTRO is commonly described as CC BY-NC-SA 4.0, but that was not verified in
  this session; check the dataset page before use.
- **Use:** the right next corpus for real piano transcription errors. Run Basic Pitch, or later Melodyne if the
  user exports it, on MAESTRO audio. The aligned MIDI then gives true error labels without synthetic rendering.
  This was not done in V4: no downloads beyond V1–V3 material.

**Foscarin, F., McLeod, A., Rigaux, P., Jacquemard, F. & Sakai, M. (2020). ASAP: a Dataset of Aligned Scores and
Performances for Piano Transcription. ISMIR 2020. [read: repository page]**

- The repository page lists:
  - 222 scores in MIDI and MusicXML (the text also says 236);
  - about 1,068 performances, 519 with audio from MAESTRO;
  - beat, downbeat, time-signature and key annotations;
  - licence CC BY-NC-SA 4.0.
- **Use:** ASAP separates *score* from *performance*, which is exactly the identifiability axis in
  [02](02-error-taxonomy-and-identifiability.md) §1. It allows measuring how often a repair would "correct"
  expressive timing toward the score. Non-commercial licence: research use only, and not suitable for shipping
  test fixtures in a commercial product.

## 6. Evaluation and calibration

**Raffel, C. et al. (2014). mir_eval: A Transparent Implementation of Common MIR Metrics. ISMIR 2014. [read:
documentation]**

- Transcription metrics use maximum bipartite matching. Defaults are onset 50 ms, pitch 50 cents, and offset
  max(50 ms, 20% of the reference duration).
- V4 uses these tolerances but greedy matching ([04](04-methodology.md) §5). The production evaluation should call
  mir_eval itself.

**Guo, C., Pleiss, G., Sun, Y. & Weinberger, K. Q. (2017). On Calibration of Modern Neural Networks. ICML 2017.
[record]**

- Cited for the general practice of checking that confidence scores mean what they say, and recalibrating on
  held-out data.
- V4's finding that a 90%-precision dev threshold delivered 75% on new real pieces is a calibration failure of
  exactly this kind. It argues for showing ranks and evidence rather than percentages
  ([07](07-repair-architecture.md)).

## 7. What the literature does not cover

No paper found in this investigation evaluates repair of transcribed MIDI where:

- (a) a musician's own track assignments must be preserved;
- (b) repeated passages are used as evidence while deliberate variation is expected; and
- (c) the output objective (performance, score, accompaniment, arrangement) changes what counts as an error.

V4's experiments are an initial, synthetic-plus-Basic-Pitch measurement of that combination, not a replication of
a published result.
