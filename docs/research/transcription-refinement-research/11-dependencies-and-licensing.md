# 11 · Open-source dependency and licensing inventory

**Bottom line.** A commercially distributable workbench can be built entirely from permissively
licensed parts (BSD/MIT/Apache/ISC/MPL) in both Python (prototype) and Rust (product). The traps are
**time-stretching** (Rubber Band is GPL unless licensed commercially), **Essentia** (AGPL), the **QMUL
research tools** (GPL), and above all **model weights**: the strongest piano model used here ships its
weights inside an MIT package but was trained on MAESTRO, whose licence is non-commercial; MuScriptor's
weights are explicitly non-commercial. None of this is legal advice; check with a lawyer before shipping
any neural weights.

Machine-readable inventory: [`data/dependencies.csv`](data/dependencies.csv) (versions and release dates
from PyPI/crates.io on 20 Dec 2026).

## 1. What was actually used in this repository

| Component | Version | Licence | Role here |
|---|---|---|---|
| numpy / scipy | 1.26.4 / 1.13.1 | BSD-3 | all numerics (older versions pinned because Basic Pitch 0.4.0 needs numpy < 2) |
| librosa | 0.11.0 | ISC | STFT/iSTFT |
| soundfile | 0.14.0 | BSD-3 | audio I/O |
| scikit-learn | 1.5.2 | BSD-3 | logistic regression, CV |
| pretty_midi / mir_eval | 0.2.11 / 0.8.2 | MIT | MIDI parsing, metrics |
| basic-pitch (ONNX) + onnxruntime | 0.4.0 / 1.32 | Apache-2.0 / MIT | imperfect transcriber, posteriors |
| transkun (+ torch 2.5.1 CPU) | 2.0.1 | MIT (code; weights bundled, see §3) | strong piano transcriber |
| remotezip | latest | MIT | read single MAESTRO files from the official zip by HTTP range |
| Salamander Grand Piano v3 samples | – | CC BY 3.0 (Alexander Holm; SFZ remap by kinwie) | controllable piano renderings |

## 2. Libraries by function

Status: **OK** permissive and suitable for a closed commercial product; **COND** permitted with
conditions (file-level copyleft, attribution, notice); **AVOID** copyleft that would force the product's
source open, or non-commercial terms.

| Function | Python (prototype) | Rust (product) | Notes |
|---|---|---|---|
| Decode audio | soundfile (BSD) **OK**; audioread **OK** | symphonia 0.6 (MPL-2.0) **COND**; minimp3/hound **OK** | MPL is file-level copyleft: modifications to its files must be published, the app need not be |
| FFT/STFT | numpy/scipy **OK** | rustfft 6.4 (MIT/Apache) **OK**; realfft 3.5 (MIT) **OK** | rustfft is mature and SIMD-accelerated |
| CQT / VQT / multi-resolution | librosa (ISC) **OK**; nnAudio (MIT) **OK** | none mature; build from rustfft | a CQT is ~300 lines; this repository used plain STFTs at two window lengths |
| Pitch/onset (classical) | librosa pYIN/onset **OK**; madmom code BSD but **models CC BY-NC-SA** **AVOID** for models; Essentia **AGPL AVOID** | own code | onset flux and harmonic salience are trivial to port |
| Neural transcription | basic-pitch (Apache-2.0) **OK**; transkun (MIT, weights **?**); piano-transcription-inference (MIT, weights on Zenodo, licence not checked) **?**; MuScriptor weights **CC BY-NC 4.0 AVOID** | ort 2.0-rc (MIT/Apache) or tract (MIT/Apache) to run ONNX **OK** | Basic Pitch ships an ONNX file and needs no TensorFlow |
| Spectral decomposition (NMF) | numpy (own, 60 lines); scikit-learn NMF **OK** (no masks) | ndarray (MIT/Apache) **OK**; own MU loop | masked KL-NMF is easier to write than to wrap |
| Constrained optimisation | scipy.optimize **OK** | good_lp 1.16 + highs (MIT) **OK**; nnls (BSD-2) **OK** | integer programs for joint hypothesis search, if ever needed ([07](07-localized-computation.md) says rarely) |
| Source separation | demucs 4.1 (MIT code; weight licence not checked) **?** | ort + exported model | separating stems first is the standard workaround for mixes |
| Audio-to-MIDI alignment | synctoolbox 1.4 (MIT) **OK**; libfmp (MIT) **OK** | port DTW (small) | only needed when the MIDI is a score, not a transcription of this audio |
| Time stretching | pyrubberband wraps **Rubber Band (GPL-2+ or commercial licence) COND/AVOID**; pytsmod **GPL AVOID** | signalsmith-stretch 0.1 (MIT) **OK**; ssstretch (MIT) **OK**; rubberband-rs **GPL AVOID** | Signalsmith Stretch is the permissive choice; quality on piano attacks should be listened to |
| MIDI | pretty_midi, mido (MIT) **OK**; partitura (Apache-2.0) **OK**; music21 (BSD-3) **OK** | midly 0.5 (Unlicense) **OK** | |
| Metrics | mir_eval (MIT) **OK** | own | |
| Playback | sounddevice (MIT) **OK** | cpal 0.18 (Apache-2.0) **OK** | |
| UI / spectrogram rendering | matplotlib (PSF-style) **OK** for prototypes | egui 0.38 + wgpu 31 (MIT/Apache) **OK** | a GPU texture spectrogram with note overlays is straightforward in wgpu |
| Inference on GPU (optional) | onnxruntime-gpu **OK** | ort with CUDA/CoreML/DirectML **OK**; candle/burn (MIT/Apache) **OK** | not needed for anything in the recommended first product |
| Viewer precedents | Sonic Visualiser, Silvet, Tony (**GPL AVOID** as code; fine to *use* for research) | – | |

## 3. Model weights: the real licensing risk

| Model | Code licence | Weights licence | Training data | Commercial use? |
|---|---|---|---|---|
| Basic Pitch (ICASSP 2022) | Apache-2.0 | shipped in the Apache-2.0 repository; no separate weights licence stated ([repo](https://github.com/spotify/basic-pitch), read) | per the paper, a mix of datasets (not re-read here) | Likely OK as distributed under the repo licence; confirm |
| Transkun 2.0 | MIT | bundled in the MIT PyPI package; no separate statement found | MAESTRO (CC BY-NC-SA 4.0) | **Unclear.** Whether weights trained on NC data inherit NC terms is unsettled |
| Kong et al. piano model | MIT (inference package) | hosted on Zenodo; not checked (host unreachable here) | MAESTRO | **Unclear**, as above |
| MuScriptor (NeuralNote v2) | Apache-2.0 (NeuralNote code) | **CC BY-NC 4.0** per NeuralNote's README | internal 170k recordings | **No** |
| Demucs (htdemucs) | MIT | not checked | MUSDB18 + internal | Unclear |
| madmom models | BSD code | CC BY-NC-SA | – | **No** |

**Implication for strategy.** A product whose value depends on bundling a state-of-the-art piano model
inherits that model's legal uncertainty. A product that *consumes MIDI from whatever transcriber the user
already owns* (Melodyne, Basic Pitch, Klangio, NeuralNote) and adds its own classical, permissively
licensed acoustic evidence avoids it. That is a licensing argument for the "refinement layer" positioning
over the "better transcriber" positioning, independent of the technical results.

## 4. Datasets

See [12](12-datasets-and-evaluation-protocol.md) for suitability. Licence summary: MAESTRO v3 CC BY-NC-SA
4.0 ([Magenta](https://magenta.tensorflow.org/datasets/maestro), read; downloaded here: 8 test-split
performances by HTTP range reads of the official zip). Salamander samples CC BY 3.0 (LICENSE file
downloaded with the samples). MAPS requires registration (not downloaded). Zenodo-hosted datasets
(GuitarSet, MusicNet mirrors, Kong's weights) were blocked by this environment's network policy, so they
were not used; their licences are listed as "not verified here".

## 5. Python first, Rust later: what goes where

| Part | Prototype in Python | Move to Rust when | Why |
|---|---|---|---|
| STFT, masks, KL-NMF, local refits | yes (this repository) | first product milestone | tight loops on small matrices; 45 ms per hypothesis in numpy here, ~5–10 ms expected in Rust with SIMD (estimate, not measured) |
| Candidate generation (residual salience, onset flux) | yes | first product milestone | trivial ports |
| Evidence classifier (logistic regression) | yes (scikit-learn) | ship coefficients; inference is a dot product | training stays in Python |
| Neural transcriber posteriors | yes (ONNX) | via `ort` | keep as an optional plug-in, not a dependency of the core |
| Hypothesis lattice / provenance / non-destructive edits | sketch only | from the start | it is product logic and belongs next to the existing Rust MIDI engine ([14](14-system-architecture.md)) |
| UI, playback, time-stretch | no | from the start | egui/wgpu + cpal + Signalsmith |
| Training anything | yes | never | the recommendation is not to train custom models ([20](20-final-recommendation.md)) |
