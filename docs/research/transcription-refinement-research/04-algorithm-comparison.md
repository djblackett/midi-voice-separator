# 04 · Algorithm comparison matrix

**Bottom line.** For an independent developer the winning stack is classical and small: MIDI-informed KL-NMF with recording-adapted templates as the acoustic model, onset flux at unshared partials as the independent-attack test, a neural transcriber's posteriors as an *optional* extra feature, and a logistic combiner for calibrated, abstaining decisions. Re-running or ensembling transcribers, joint subset search, residual audio and symbolic priors as evidence all tested worse or no better. Bayesian generative models are the principled answer to competing hypotheses and uncertainty, but are research-grade.

Machine-readable: [`data/algorithm_matrix.csv`](data/algorithm_matrix.csv). "Tested here" results come from this repository's experiments ([05](05-harmonic-ambiguity.md)–[09](09-acoustic-symbolic-integration.md)).

| Method | Role | Compute (per 2 s window) | More compute helps? | Harmonic ambiguity | Uncertainty | User constraints | Licence | Indie effort | Result here |
|---|---|---|---|---|---|---|---|---|---|
| Harmonic summation (Klapuri) | candidate generation | <10 ms | no | poor (octave errors) | heuristic salience | pitch range/onset filters | own code | days | top residual pitch = missing pitch 58% (real); weak alone |
| Harmonic summation on MIDI-informed residual | candidate generation | <50 ms after global fit | little | moderate | heuristic | yes | own code | days | 264/1181 BP-input candidates true; adds coverage BP-sensitive misses |
| Neural transcriber at higher sensitivity (Basic Pitch) | candidate generation | ~0.3-1 s | no | poor on quiet octaves | posteriors (uncalibrated) | thresholds only | Apache-2.0 | hours | best single candidate source (284/1688 true); as a direct edit F1 0.69->0.53 |
| Local retranscription with the same engine | re-detection | ~0.3-1 s | no | as engine | none | thresholds only | engine's | hours | F1 0.692->0.691 (no gain); crop edges slightly worse than whole file |
| Ensemble vote (input + 2 BP settings + residual) | re-detection | ~1-2 s | no | poor | vote count | no | – | days | F1 0.692->0.664 (more recall many false notes) |
| Score/MIDI-informed KL-NMF (Ewert & Müller) | verification model | global 3.6-7 s per 15 s; local refit 20-50 ms per hypothesis | saturates by ~30 iterations | good with adapted templates except simultaneous octaves | ΔKL (needs calibration) | locks/rejects/ranges/polyphony caps | own code (~200 lines) | 1-2 weeks | with BP posteriors F1 0.692->0.737 (BP input); 0.825->0.872 (corruptions) |
| Recording-adapted templates (learned under MIDI mask) | acoustic model | part of global fit | – | large gain at 12th/2-octave (AUC 0.6->0.96+) | – | confirmed notes improve it (proposed) | own code | days | small gain in real passages (F1 0.708->0.715 acoustic-only); large in controlled trials |
| Onset flux at unshared partials | verification feature | <5 ms | no | decisive when attacks are >=~100 ms apart; useless for simultaneous octave | heuristic | onset hints | own code | days | top feature for removals (coef -1.96); octave at 200 ms: AUC 0.83 alone |
| Spectral-peak/non-peak likelihood (Duan et al.) | verification/joint F0 sets | ~10-100 ms | somewhat | good | likelihood | yes | paper | weeks | not tested |
| Attack/decay NMF (Cheng et al.) | acoustic model | ~2x NMF | no | better via attacks | ΔKL | yes | code on SoundSoftware | weeks | not tested |
| Inharmonic parametric templates (Rigaud et al.) | acoustic model | ~1.5x NMF | no | little at short windows (0.05-4 cents at k<=7) | – | – | paper | weeks | partial mismatch needs 0.6-1.9 s windows to resolve |
| Bayesian generative models (Cemgil; Peeling et al.) | joint inference + uncertainty | seconds-minutes | yes | principled | posterior | natural | papers | months | not tested |
| Logistic evidence combiner (this repo) | decision/calibration | <1 ms | no | inherits features | calibrated in aggregate (ECE 0.01-0.03) | thresholds; hint filters | own code | days | AUC 0.81-0.90 additions; 0.85-0.97 removals (excl. Transkun) |
| Greedy / beam / exhaustive subset search on local KL | joint hypothesis search | greedy O(K^2) fits; exhaustive 2^K fits | exhaustive exponential | can trade explanations between overlapping candidates | objective value only | polyphony caps | own code | days | see 07: little or no gain over independent decisions |
| Integer programming / constraint programming over candidate lattice | joint hypothesis search | ms-s for K<=50 with MILP | yes | depends on scores | none | hard constraints natural | HiGHS (MIT) | weeks | not tested |
| Masked residual audio | audition | <1 s | no | – | – | – | own code | days | SI-SDR -6.6 dB (adapted) vs true missing stem: mostly modelling error |
| Render-and-subtract waveform residual | audition | <1 s | no | – | – | – | – | days | meaningless on real audio (removes 0.3% energy); fails with 8 ms jitter even with identical sampler |
| DTW alignment (Sync Toolbox) | alignment | seconds per minute | no | – | path cost | anchor points | MIT | days | not tested |
| Music language model prior | symbolic prior | ms | no | can choose between acoustically equal options | model probability | yes | various | weeks | F1 +0.001 on BP input; AUC 0.48 for played-missing vs unplayed |
| Strong piano transcriber (Transkun) | replacement engine | ~10 s per 15 s CPU | no | good | none exposed (CLI) | no | MIT (weights unclear) | hours | F1 0.985 (clean) 0.972 (reverb) 0.982 (phone-like) |

## Mathematical core (as implemented)

**Spectrogram model.** V ∈ ℝ₊^{F×T} (|STFT|, 4096-point Hann, hop 256 at 22.05 kHz, F = 1100 bins up to ~5.9 kHz). V ≈ Λ = WH with W ∈ ℝ₊^{F×89} (88 pitch templates + 1 broadband noise template) and H ∈ ℝ₊^{89×T}.

**Loss.** Generalised KL divergence D(V‖Λ) = Σ V log(V/Λ) − V + Λ.

**MIDI-informed constraints.** H ← H ⊙ M_H, where M_H(p,t) = 1 iff the imported MIDI has a note at pitch p with onset − 60 ms ≤ t ≤ offset + 350 ms (noise row always 1). W ← W ⊙ M_W, where M_W(f,p) = 1 iff f is within ±35 cents (≥ 1.6 bins) of a partial f_k = k f₀(p) √(1 + B(p) k²), k ≤ 24. Multiplicative updates H ← H ⊙ (Wᵀ(V/Λ)) / (Wᵀ1) and W ← W ⊙ ((V/Λ)Hᵀ) / (1Hᵀ) preserve the zeros; W columns are renormalised.

**Hypothesis score (add).** For candidate (p, t₀, t₁) and window frames [a, b): L₀ = min_H D(V_{:,a:b} ‖ W H_{:,a:b}) under M_H; L₁ = the same with M_H(p, t₀−40 ms … t₁+350 ms) = 1. Features ΔKL = L₀ − L₁ and ΔKL/L₀ (30 multiplicative updates from the global solution, W fixed). Removal is symmetric (cells of the note set to 0).

**Independent-attack evidence.** With a 1024-point STFT, flux(f,t) = max(0, log(1+100|X(f,t)|) − log(1+100|X(f,t−1)|)); for pitch p and the sounding notes S, U(p,S) = partials of p (k ≤ 12) farther than 40 cents from every partial of every q ∈ S; feature = mean_{f∈U} max_{t∈[t₀−2,t₀+3]} flux − baseline; also |U|.

**Decision.** P(error-fix | features) = σ(βᵀz) with standardised features z, fitted by logistic regression out-of-fold; display levels strong (≥ 0.8), possible (0.5–0.8), can't tell (otherwise, or |U| = 0 at a harmonic position).

**Joint search.** Choose S ⊆ top-K candidates minimising L(S) + λ L(∅) |S| by greedy forward selection, beam search (width 4) or exhaustive enumeration (2^K local refits).

## Pseudocode

```text
refine(audio, midi, window, hints):
  V, flux      ← spectra(audio)                         # cached per recording
  W, H, M_H    ← fit_recording_model(V, midi)            # cached; versioned
  cands        ← residual_salience_peaks(V − W H, window) ∪ engine_posterior_peaks(window) ∪ hinted_cells(hints)
  cands        ← cands − already_in(midi)
  for h in cands ∪ {remove(n) : n ∈ midi ∩ window}:
      z_h      ← [ΔKL(h), ΔKL(h)/L₀, onset_unshared(h), |U(h)|, harmonic_relation(h), posteriors(h), ...]
      A_h      ← σ(βᵀ standardise(z_h))                  # acoustic support only
  prior      ← estimate_input_error_rate(midi, audio)    # gate for strong engines (PoC 3)
  queue      ← top_k({h : A_h ≥ τ(prior)}), possibly empty
  for h in queue: attach M_h from symbolic engine (ordering only); attach 'explained_by', 'alternatives'
  return queue  # nothing is applied until the musician accepts
```
