# 10 · Competitive landscape and feature comparison

**Bottom line.** Every individual feature in the proposed workbench exists somewhere, usually in a
simpler form. What no product documented does is take an *external* MIDI transcription as a hypothesis,
re-analyse a user-selected passage against the audio, and present ranked, explained alternatives. That is
a real gap on paper. Two facts weaken it: specialised piano transcribers have become so accurate that the
gap is small for solo piano ([06](06-missing-notes-and-residuals.md)), and Melodyne and AnthemScore
already give users graded candidate notes they can switch on and off.

**How claims are labelled.** *Doc* = official documentation or vendor page read in this session;
*press* = review; *prior study* = the project's [midi-reconstruction-commercial](../midi-reconstruction-commercial/05-competitor-comparison.md)
research (19–20 Dec 2026), which read vendor pages I did not re-read; *tested* = run in this repository.
Nothing here speculates about proprietary algorithms. "Not documented" means not found in the pages
read, not "absent".

Machine-readable table: [`data/competitor_features.csv`](data/competitor_features.csv).

## 1. Products and tools

### Celemony Melodyne 5 (editor/studio)
- *Doc* ([Note Assignment Mode](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_1?env=live),
  [tools](https://helpcenter.celemony.com/M5/doc/melodyneEssential5/en/M5tour_NA_Mode_Tools?env=live),
  [Algorithm Inspector](https://helpcenter.celemony.com/M5/doc/melodyneEditor5/en/M5tour_NA_Mode_2?env=live)):
  a separate assignment mode for correcting *detection* without changing sound; potential notes appear
  as hollow silhouettes and can be activated; the activation tool shows the overtone series of a selected
  blob; note separations and starting points can be edited; "Robust pitch curve" re-searches the pitch
  curve of one note only. The Algorithm Inspector applies to the whole source, so no region-specific
  re-detection was documented.
- *Press* ([SOS review of Melodyne DNA](https://www.soundonsound.com/reviews/celemony-melodyne-dna-editor),
  an older version): detections are "graded by probability"; one control sets how many are shown and
  another how many are active; "Venetian blinds" set pitch limits; "a shadowy spectrogram trace" appears
  near the cursor. Whether all of these controls survive unchanged in v5 was not verified.
- *Prior study:* no MIDI import was found, so Melodyne cannot use another transcriber's output as a
  prior; editor $399, studio $699.
- **Meaning here:** Melodyne already offers candidate notes, activation, pitch-range constraints and
  overtone display, i.e. the basic "competing hypotheses + human constraint" loop, inside its own
  detector. It does not take external MIDI, does not show *why* a candidate is rated as it is, and
  documents no local intensive re-analysis or residual audition.

### Hit'n'Mix RipX DAW 9
- *Doc* ([version changes](https://hitnmix.com/?p=6938)): improved note extraction (v9.0.0), Harmonic
  Editor (right-click "Edit Harmonics", v6.3.0), split/join notes and groups, auto-playback of selected
  notes, MIDI import into layers since v7.1.0 (track names become layer names). Re-processing is by
  "re-ripping"; no region-specific re-detection was documented, and nothing aligns imported MIDI to audio.
- *Prior study:* moves notes between layers, filters notes by strength, exports MIDI per layer;
  $99/$198 perpetual.
- **Meaning here:** RipX is the closest product to an "acoustic investigation" tool: every note is an
  editable sound object with harmonics. Its weak spot, as documented, is that its note decisions are its
  own; imported MIDI does not steer its analysis.

### Steinberg SpectraLayers 12
- *Doc* ([Harmonics Selection](https://download.steinberg.net/downloads_software/SpectraLayers_12/help/Pro/_harmonics_selection.html),
  [Unmix Instrument](https://download.steinberg.net/downloads_software/SpectraLayers_12/help/Pro/_unmix_instrument.html)):
  selects "a continous serie of harmonics … by automatically tracking how it changes over time", with
  tolerance and max-harmonics controls; AI unmixing of instruments. It is a spectral editor, not a
  transcriber.
- **Meaning here:** best-in-class *manual* acoustic isolation of one harmonic series, which is the
  auditioning half of the workbench, without note hypotheses.

### Lunaverus AnthemScore 5
- *Doc* ([documentation](https://lunaverus.com/documentation)): spectrogram view with notes drawn on
  it; add/move/resize/delete notes; a side-panel slider that adds or removes notes by the model's scores,
  **limited to a selection if there is one**; an option to "learn note threshold from edits"; harmonic
  lines shown above the cursor; playback speed slider; MIDI files can be opened as a basic MIDI editor.
- **Meaning here:** AnthemScore already ships "higher-sensitivity local retranscription" and "learn from
  corrections", the two cheapest parts of the proposal. Experiment R shows those two are also the
  weakest parts: on real piano, lowering Basic Pitch's thresholds in a window cut F1 from 0.69 to 0.53.

### Seventh String Transcribe!
- *Doc* ([overview](https://seventhstring.com/xscribe/overview.html)): spectrum of a selected chord over a
  keyboard with "note guessing"; slow-down from 1/20 to 2× at constant pitch; loops; EQ. It explicitly
  "does not attempt to do the whole job" and produces no MIDI.
- **Meaning here:** the incumbent tool for professional transcribers by ear. Its users want evidence to
  judge, not decisions, which is the workbench's stated philosophy.

### Roni Music Amazing Slow Downer
- *Doc* ([App Store](https://apps.apple.com/us/app/id308998718)): 25–200% speed with pitch preserved,
  key/tuning change, loops, EQ; no note detection.

### Sonic Visualiser, Silvet and Tony (QMUL, open source)
- *Doc* ([Silvet README](https://code.soundsoftware.ac.uk/hg/silvet/raw-annotate/tip/README),
  [Tony paper](https://code.soundsoftware.ac.uk/attachments/download/1087/SempreTony.pdf)): Sonic
  Visualiser layers audio, spectrograms and note layers; Silvet adds PLCA template transcription
  (GPL; "70–85% of notes" on clear material); Tony offers alternative pitch candidates, split/merge and
  sonification for **monophonic** material.
- **Meaning here:** the research-tool precedent for an inspection workbench and the only documented
  "choose an alternative candidate" UI, monophonic only.

### Neural transcribers (engines, not workbenches)
- **Spotify Basic Pitch** (Apache-2.0; ONNX/TFLite/CoreML; [repo](https://github.com/spotify/basic-pitch)):
  exposes onset/note/contour posteriorgrams. *Tested:* note F1 0.692 on 16 real MAESTRO piano excerpts
  (whole-file run; precision 0.796, recall 0.616).
- **Transkun** (MIT, weights in the PyPI package): *tested* F1 0.985 on the same excerpts.
- **Onsets and Frames, Kong et al., hFT-Transformer**: piano specialists near ceiling on MAESTRO [checked].
- **MT3, YourMT3+**: multi-instrument token models [checked].
- **MuScriptor** (Kyutai/Mirelo, July 2026; CC BY-NC 4.0 weights per NeuralNote's README [read]) and
  **NeuralNote v2**, which replaced Basic Pitch with it and now groups notes by instrument.
- **Meaning here:** engines are improving fast and are the main threat. Each better engine shrinks the
  error budget a refinement tool can address. Token models expose no note confidences, which makes them
  poor *inputs* for refinement but does not stop a workbench from refining their output with its own
  evidence.

### Notation-oriented AI services
- **Klangio** ([fix-transcription guide](https://klang.io/?p=16374)): advises fixing details in a note
  editor and supplying key, time signature or tempo; no region re-transcription, alternative notes,
  confidences or audio comparison documented. Subscriptions (prior study: £6.67–16.99/month).
- **Songscription, MuseScore Audio-to-Score** (prior study): pitch good, rhythm and dense textures weak
  according to reviews.

## 2. Feature matrix (summary)

✓ documented · ◐ partial or older-version evidence · ✗ not documented in pages read · T tested here

| Capability | Melodyne 5 | RipX 9 | SpectraLayers 12 | AnthemScore 5 | Transcribe! | SV + Silvet/Tony | Basic Pitch / Transkun |
|---|---|---|---|---|---|---|---|
| Localised re-transcription | ◐ (one note's pitch curve) | ✗ (whole re-rip) | ✗ | ✓ (slider in selection) | ✗ | ◐ (run plugin on region) | ◐ (crop audio) T |
| Multiple competing note hypotheses | ◐ (potential notes, graded) | ✗ | ✗ | ◐ (score threshold) | ◐ (note guesses) | ◐ (Tony, mono) | ✗ (one output) |
| Harmonic vs fundamental help | ◐ (overtone series display) | ◐ (Harmonic Editor) | ✓ (harmonics selection) | ◐ (harmonic lines) | ✗ | ✗ | ✗ |
| User-constrained detection | ◐ (pitch limits, activation) | ✗ | ✗ | ◐ (selection threshold) | ✗ | ✗ | ✗ |
| Import external MIDI as prior | ✗ | ◐ (import, not used for analysis) | ✗ | ◐ (MIDI editor only) | ✗ | ◐ (overlay layers) | ✗ |
| Audio vs MIDI comparison view | ✗ | ◐ | ✗ | ✓ (notes on spectrogram) | ✗ | ✓ | ✗ |
| Missing-note recovery | ◐ (manual add, activation) | ✗ | ✗ | ◐ (threshold) | ✗ | ✗ | ✗ |
| Residual audition | ✗ | ✗ | ◐ (manual layer subtraction) | ✗ | ✗ | ✗ | ✗ |
| Recording-specific adaptation | ✗ | ✗ | ✗ | ◐ ("learn threshold from edits") | ✗ | ✗ | ✗ |
| Symbolic musical reasoning | ◐ (chord track, lead sheet) | ◐ (scale snapping) | ✗ | ✗ | ✗ | ✗ | ✗ |
| Uncertainty-aware editing | ◐ (graded detections) | ✗ | ✗ | ◐ (scores) | ✗ | ✗ | ✗ |
| Slow-down at pitch | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | – |

## 3. Evidence that musicians hit these problems

This repository did not repeat the user-complaint survey. The [prior study](../midi-reconstruction-commercial/06-documented-user-problems.md)
found about ten independent threads describing transcribed MIDI as cluttered or "a lot of work", but
**no purchase of a clean-up-only tool**, no stated price and no request for its most distinctive
features. Two points from that corpus bear directly on the acoustic angle:

- The usual expert advice is to *separate stems first*, then transcribe each, which shrinks the dense-
  chord ambiguity that local analysis targets.
- Reviewers of Melodyne polyphonic praise the detection but describe "a good deal of time" in note
  assignment, and say they have "yet to have it guess everything right first time" (SOS, older version).
  This is the clearest documented instance of the exact pain the workbench addresses.

## 4. Genuine gaps versus poorly understood existing features

| Proposed feature | Verdict |
|---|---|
| Activate/deactivate candidate notes, pitch limits | **Exists** (Melodyne), poorly known outside Melodyne users |
| Raise sensitivity in a selection, learn from edits | **Exists** (AnthemScore); also shown here to hurt on its own |
| Harmonic-series selection and audition | **Exists** (SpectraLayers, RipX) |
| Slow-down, loop, A/B | **Exists** everywhere |
| Use *any* external MIDI as a prior for local acoustic re-analysis | **Gap** (not documented anywhere) |
| Explain each suggestion with separable acoustic vs musical evidence | **Gap** |
| Residual audition after accepted notes | **Gap**, but of doubtful value ([06](06-missing-notes-and-residuals.md)) |
| Ranked multi-note alternatives for a chord | **Gap**, and joint search did worse than per-note ranking ([07](07-localized-computation.md)) |
| Abstention ("can't tell from this audio") | **Gap** |
