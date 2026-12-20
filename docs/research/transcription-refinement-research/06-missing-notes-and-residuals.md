# 06 · Missing-note recovery and residual analysis

**Bottom line.** MIDI-informed acoustic refinement works, modestly, on a *weak* transcription and does
nothing on a strong one. On real piano, it raised Basic Pitch's note F1 from **0.692 to 0.737** inside
musician-selected windows, recovering 221 of 1,059 missing notes and removing 169 of 439 false ones, at a
cost of 110 correct notes lost and 58 new false notes. On Transkun's output (F1 0.977 in its flagged
windows) it proposed nothing useful, because Transkun's few misses were notes too quiet for any
candidate generator to find. The binding constraint is not the verifier but **candidate coverage**: even
perfect decisions on the generated candidates would only reach F1 0.874 on Basic Pitch input. Residual
*audio* is mostly artefact (masked residual SI-SDR about −7 dB against the true missing-note stem), but
the residual is a useful *pointer*: the missing pitch was the top residual pitch at its onset 58% of the
time on real audio, against 38% without any model.

All numbers: [`results/refine/refine_results.md`](results/refine/refine_results.md),
[`results/residual/residual_results.json`](results/residual/residual_results.json).
Code: [`experiments/refine.py`](experiments/refine.py), [`experiments/analyze.py`](experiments/analyze.py),
[`experiments/residual.py`](experiments/residual.py).

## 1. Method actually tested

1. **Global preprocessing** (once per 15 s excerpt, 3.6–7 s on one CPU core in numpy):
   STFT (4096/256 at 22.05 kHz) magnitude V; KL-NMF V ≈ WH with one template per pitch (88) plus one
   broadband noise component. Activations are allowed only where the *imperfect* MIDI has a note (onset −
   60 ms to offset + 350 ms); templates are allowed only near inharmonic partial positions
   f_k = k f0 √(1 + B k²) (±35 cents) and are **adapted to the recording** by updating W under that
   mask (score-informed NMF, after Ewert & Müller 2012). Pitches without notes keep a generic 1/k comb.
2. **Candidates** in each 2 s window: Basic Pitch at high sensitivity on the cropped audio (onset 0.3,
   frame 0.25), and peaks of harmonic summation over the positive residual max(V − WH, 0).
3. **Evidence per hypothesis** (45–55 ms each in numpy):
   - ΔKL from a local refit in a window around the note with W fixed: allowing the candidate's
     activation (add) or removing an existing note's cells (remove);
   - onset flux at the candidate's *unshared* partials (partials not within 40 cents of any sounding
     note's partials) and the number of such partials;
   - whether the pitch sits at a low-order harmonic interval above or below a sounding note;
   - Basic Pitch's own note and onset posteriors at that pitch and time;
   - (condition 6 only) five symbolic features.
4. **Decision:** logistic regression, leave-one-piece-out; accept at p ≥ 0.5 (or 0.8 for a
   high-precision variant). All edits stay local to the window.

## 2. Results on real piano (flagged windows)

| Input → condition | F1 | Missing recovered | False removed | Correct lost | New false |
|---|---|---|---|---|---|
| **Basic Pitch** original | 0.692 | – | – | – | – |
| local retranscription (BP, default) | 0.691 | 95/1059 | 439/439* | 95 | 444 |
| local retranscription (BP, sensitive) | 0.528 | 289/1059 | 439/439* | 370 | 1,720 |
| ensemble vote | 0.664 | 265/1059 | 25/439 | 17 | 729 |
| MIDI-informed, acoustic only | 0.715 | 151/1059 | 82/439 | 78 | 56 |
| MIDI-informed, generic templates | 0.708 | 129/1059 | 82/439 | 80 | 60 |
| **MIDI-informed + BP posteriors** | **0.737** | 221/1059 | 169/439 | 110 | 58 |
| same, high precision (p ≥ 0.8) | 0.726 | 131/1059 | 16/439 | **1** | **14** |
| bound: perfect decisions on candidates | 0.874 | 458/1059 | 430/439 | 0 | 8 |
| **Corrupted ground truth** original | 0.825 | – | – | – | – |
| MIDI-informed + BP posteriors | 0.872 | 157/582 | 219/332 | 81 | 38 |
| high precision | 0.858 | 90/582 | 122/332 | 25 | 8 |
| bound | 0.964 | 400/582 | 332/332 | 0 | 10 |
| **Transkun** original | 0.977 | – | – | – | – |
| MIDI-informed + BP posteriors | 0.977 | 0/27 | 0/4 | 0 | 0 |
| bound | 0.980 | 2/27 | 2/4 | 0 | 0 |

Domain-shifted audio (first excerpt of each piece, Transkun on the degraded audio): reverb F1 0.964 in
28 flagged windows (42 misses, 5 false notes; candidates covered 12 misses), phone-like 0.973 in 18
flagged windows. Refinement accepted nothing in either case; perfect decisions on the candidates would
have reached 0.975 and 0.982.

\* Local retranscription replaces the window wholesale, so every input note, right or wrong, is
"removed". All 112 windows were flagged for Basic Pitch and the corruptions; 23 for Transkun.

**Reading the table.**
- *Retranscribing a selected window with the same engine changes nothing* (0.692 → 0.691); raising
  sensitivity makes things much worse. Those are what "re-detect this region" means in existing tools.
- *Ensembling* raises recall but pays for it in false notes.
- *MIDI-informed verification is the only condition that improves both precision and recall.* Its
  gains come mostly from combining local NMF evidence with the transcriber's own posteriors: each alone
  is weaker (AUC for additions 0.76 acoustic-only, 0.75 BP-posterior-only, 0.81 together).
- *Recording-adapted templates beat generic ones*, but only slightly here (0.715 vs 0.708). The adapted
  templates are learned under a mask that is itself wrong in 20–40% of places.
- *The damage is real.* At the default threshold, every 10 fixes cost about 4 new errors. The
  high-precision variant is the one a musician can trust: on Basic Pitch input it made 147 fixes for 15
  errors; on corrupted input 212 fixes for 33 errors.

**Synthetic vs real audio.** The same corruptions on Salamander renders went from 0.825 to 0.898, against
0.872 on the real recordings. Real rooms, pedal resonance and the real piano's timbre cost a third of
the gain, which is why conclusions from synthetic audio alone overstate this approach.

## 3. Where the misses go

| | Basic Pitch input | Corrupted input | Transkun input |
|---|---|---|---|
| Missing notes covered by any candidate | 43% | 69% | 6.5% |
| … of those, from BP-sensitive / residual salience | 284 / 264 true among 1,688 / 1,181 | 351 / 173 among 2,038 / 1,203 | 2 / 0 |
| Rank of the true candidate in its window (median) | 5 | 4 | 1 |

Real Basic Pitch misses cluster in fast and dense passages (Debussy's chromatic étude: input F1 0.41–
0.53), where neither generator proposes the right note. Transkun's misses are mostly *very quiet* notes
(66% below velocity 50), which leave little detectable trace in a dense texture. **A better verifier
cannot fix a note nobody proposed.** Improving candidate generation (a second, different transcriber's
posteriors; multi-resolution salience) is the first lever; the experiments on joint search
([07](07-localized-computation.md)) show that more search over the *same* candidates is not.

## 4. Additions versus removals, and harmonic positions

- **Removing octave/twelfth ghosts is the most reliable decision:** for false notes at a harmonic
  interval above a sounding note, the removal model reached AUC 0.85 (BP input) to 0.95 (synthetic),
  with precision 0.66–0.81 at p ≥ 0.5.
- **Adding a note at a harmonic interval above a sounding note is the least reliable:** AUC 0.71 (BP
  input) vs 0.83 for non-harmonic candidates. This is the identifiability limit of
  [05](05-harmonic-ambiguity.md) showing up in real music.

## 5. Residuals: what they contain

Part 1, Salamander renders, three notes deleted per excerpt, residual compared with the deleted notes'
true audio (48 notes):

| Residual method | SI-SDR vs true stem (dB, mean) | Residual energy vs stem (dB) | Missing pitch is top residual pitch |
|---|---|---|---|
| Waveform subtraction, identical sampler and timing | +125 (exact) | 0.0 | – |
| Waveform subtraction, onsets jittered ±8 ms | −17.4 | +17.4 | – |
| Waveform subtraction, different velocity layer ("another piano") | −14.3 | +14.4 | 44% |
| Masked NMF residual, generic templates | −11.5 | +9.6 | 60% |
| Masked NMF residual, adapted templates | −6.6 | +1.6 | 69% |

Part 2, real MAESTRO audio (no stems), rank of the deleted pitch in residual salience at its onset:

| Method | top-1 | top-5 |
|---|---|---|
| No model (salience of the mixture) | 38% | 60% |
| Render with Salamander, subtract from the real recording | 40% | 60% |
| Masked NMF residual, generic templates | 50% | 75% |
| Masked NMF residual, adapted templates | **58%** | **79%** |

**Conclusions.**
- *Rendering the MIDI with a virtual instrument and subtracting it is meaningless on real audio.* The
  least-squares gain of the Salamander render against the real recording was essentially zero (the
  residual kept 99.7% of the energy, −0.01 dB): waveforms of two different pianos are uncorrelated.
  Even the *same* sampler fails once onsets move by 8 ms, which is less than ordinary alignment error.
  Subtraction works only when the model is sample-identical, which never happens with real recordings.
- *Magnitude-domain residuals are evidence, not audio.* With adapted templates the residual still
  carries about as much unrelated energy as missing-note energy (+1.6 dB), so playing it to a musician
  would mostly play modelling error. As a *pointer* to "something unexplained here at pitch X", it is
  useful and cheap.
- *Spectral vs complex vs waveform residuals.* Spectral (magnitude) residuals are what the decomposition
  produces; complex residuals require phase models of every note (not attempted; inharmonic partials,
  beating and reverberation make it a research problem); waveform residuals need sample-exact models.
  For audition, a masked residual (mixture STFT × residual/mixture mask) is the only practical option,
  and it should be labelled as "what the model cannot explain", never as "the missing note".

## 6. Can the system tell a missing note from a modelling error?

Partly. Standardised logistic coefficients on Basic Pitch input
([`results/refine/coefficients.json`](results/refine/coefficients.json)):

- **Additions:** local ΔKL (+0.89), Basic Pitch's note posterior (+0.80), being proposed by the sensitive
  Basic Pitch crop (+0.74), onset flux at the candidate's unshared partials (+0.70), BP onset posterior
  (+0.58). The residual-salience score itself carries almost no weight once ΔKL is known.
- **Removals:** onset flux at the note's unshared partials dominates (−1.96: an independent attack makes
  a note very unlikely to be false), then the note posterior (−0.84), then the number of unshared
  partials (+0.56: a note whose partials are all shared with others is more likely to be a ghost).

A residual blob with *no new attack* and *no unshared partials* is usually modelling error (the sustain
of an existing note poorly matched by its template). The decision is weakest exactly where it matters
most for piano: inner voices at octave and twelfth positions above sustained bass notes.

## 7. Learning instrument characteristics from elsewhere in the recording

Two versions were tested. Template adaptation under the imperfect MIDI over the whole excerpt (the
default here) improved additions modestly over generic templates (AP 0.56 vs 0.53 on BP input; F1 0.715 vs
0.708). In the controlled harmonic trials ([05](05-harmonic-ambiguity.md)), templates learned from the same
pitch played at a *different dynamic* were nearly as good as oracle templates for most intervals, but not
for simultaneous octaves. The published evidence agrees: same-piano templates matter (Benetos 2012: generic
MAPS templates cut transcription F from 96.8% to 80.4%), and the hard part is pitches with no clean
example (Kirchhoff 2013). A practical design is to let the musician confirm a few clean, isolated notes,
learn templates from them first, and only then learn from the imperfect MIDI under a mask that excludes
notes the system already doubts.
