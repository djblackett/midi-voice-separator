# 13 · Experimental benchmark designs

Each benchmark below is specified so that it can be run again on new material (for example on real
Melodyne exports) and compared with this repository's numbers. The machine-readable specification is
[`data/benchmarks.json`](data/benchmarks.json). Benchmarks B1–B7 were run here at small scale; B8–B10 are
designed but not run.

## B1 · Harmonic identifiability (run: [05](05-harmonic-ambiguity.md))
- **Stimuli:** base note p ∈ {C2, C3, C4, G4}, three velocity layers; upper note q = p + d with
  d ∈ {+12, +19, +24, +7, +4, +1}; level of q relative to p ∈ {−18, −12, −6, 0} dB; onset delay of q ∈
  {0, 30, 200} ms. Negatives: base note alone, scored at the same q and onset.
- **Detectors:** Basic Pitch posterior; MIDI-informed NMF with generic, adapted (other-velocity) and
  oracle templates; onset flux at q's partials.
- **Metric:** AUC and detection rate at 5% false alarms, per interval × level × delay.
- **Question answered:** when is "is q really played?" decidable from audio, and which evidence decides it?

## B2 · Local refinement conditions 1–8 (run: [06](06-missing-notes-and-residuals.md), [07](07-localized-computation.md))
- **Material:** 16 × 15 s real piano excerpts (MAESTRO test split) and Salamander renders.
- **Inputs:** Basic Pitch, Transkun, controlled corruptions (real and rendered audio), Transkun on
  degraded audio.
- **Windows:** 2 s; flagged and all.
- **Conditions:** (1) original; (2) local retranscription, default thresholds; (3) local retranscription,
  sensitive; (4) ensemble vote; (5) MIDI-informed acoustic refinement (+ ablations: acoustic only,
  generic templates, high-precision threshold); (6) + symbolic context (and symbolic only); (7) human
  counts; (8) combined; plus the bound "perfect decisions on the generated candidates".
- **Metrics:** P/R/F1, missing recovered, false removed, correct kept, new false notes, correct lost.

## B3 · Candidate generation and ranking (run)
- Coverage of missing notes by candidate source (Basic Pitch at onset 0.3 / frame 0.25 on the crop;
  residual harmonic salience); rank of the true candidate; AUC/AP per feature set; recall at ≥ 90%
  precision.

## B4 · Human constraints (run, simulated)
- For each missing note in a flagged window: no hint; onset hint (true onset ± 100 ms, search ± 150 ms);
  pitch-range hint (± 4 semitones); both; "the window contains k missing notes".
- **Metric:** probability that the top remaining candidate is the true note; damage when a count is
  enforced.

## B5 · Calibration and recording-specific adaptation (run)
- Out-of-fold reliability tables, ECE; raw Basic Pitch posterior as a naive probability.
- Recalibration after the user reviews the first m = 8 proposals of a recording (one-parameter logit
  shift with a Gaussian prior); test on the rest of that recording.

## B6 · Residuals (run: [06](06-missing-notes-and-residuals.md))
- Three notes deleted per excerpt. Synthetic: SI-SDR and log-spectral correlation of each residual
  against the deleted notes' true stem; real: rank of each deleted pitch in residual salience.
- Methods: waveform subtraction with the identical sampler, with ±8 ms onset jitter, with a different
  velocity layer; masked NMF residual with generic and adapted templates; Salamander render subtracted
  from real audio.

## B7 · Compute budget and joint search (run: [07](07-localized-computation.md))
- Local NMF iterations 5–120 vs AUC and time; independent decisions vs greedy, beam(4) and exhaustive
  subset search over the top-8 candidates, penalty tuned on pieces 0–3 and tested on 4–7; exhaustive
  scaling to K = 12.

## B8 · Symbolic hallucination (run: [09](09-acoustic-symbolic-integration.md))
- Planted "expected but unplayed" notes versus truly missing notes of equal symbolic plausibility;
  acceptance rates under four policies.

## B9 · Real-tool, real-user correction study (designed, not run)
- **Inputs:** Melodyne editor polyphonic MIDI export, Basic Pitch/NeuralNote, and Transkun output, on 20
  excerpts of the participant's own repertoire type (piano solo first, then guitar).
- **Task:** produce a trustworthy transcription of a 30 s passage.
- **Arms:** current tool alone; current tool + workbench suggestions; workbench with suggestions hidden
  (inspection only).
- **Measures:** time to completion, actions, final note errors against a reference made by two
  annotators, NASA-TLX-style workload, and whether the participant would pay.
- **Go/no-go:** ≥ 25% time reduction with no increase in final errors, in at least 6 of 8 participants.

## B10 · Domain robustness of strong engines (designed; small probe run)
- Re-transcribe with the strongest available piano model under reverb, phone capture, detuning,
  upright-piano recordings and home recordings; the error budget left for refinement is the deciding
  number for the piano product.
