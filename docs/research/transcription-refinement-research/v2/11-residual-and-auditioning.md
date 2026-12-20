# 11 · Residual auditioning as human evidence

**Bottom line.** No rendering made a played note easier to tell from an unplayed one than the original audio,
measured objectively: attack contrast at the candidate's partials separated played from not-played pitches
with AUC 0.70 in the original and 0.70–0.72 in every filtered, masked or residual rendering (real recordings).
Filtering and the model residual made it *more* likely that a pitch which was not played looked as if it had an
attack (16–20% of not-played cases with a ≥ 3 dB attack, against 11% in the original). Source-reconstruction
quality was unrelated to that discriminability: the rendering closest to the true note's waveform (comb mask,
SDR −4.9 dB) was no more discriminative than the residual (SDR −9.8 dB). So poor reconstruction metrics do not
by themselves mean a rendering is useless, but nothing here shows that any rendering helps a listener. **No
listening test was possible**; the examples below are for one.

Code: [`experiments/v2_audition.py`](experiments/v2_audition.py). Results:
[`results/audition/audition_results.json`](results/audition/audition_results.json). Examples:
[`results/audition/examples/`](results/audition/examples/).

## Objective test

Cases: 376 named-pitch requests at genuinely missing notes and 128 at pitches not played at that moment (real
recordings, Basic Pitch input); and on Salamander renders, 128 notes deleted from the MIDI but present in the
audio (true stem known) against 115 pitches a tritone away that were not played.

| Rendering | Real: AUC played vs not | Real: not-played with ≥ 3 dB "attack" | Synthetic: AUC | Synthetic: SDR vs true stem |
|---|---|---|---|---|
| Original | 0.70 | 0.11 | 0.75 | −13.3 dB |
| Band-pass, one third-octave around f0 | 0.72 | **0.16** | 0.75 | −7.9 dB |
| Comb mask at the candidate's partials | 0.70 | 0.12 | 0.75 | **−4.9 dB** |
| Unshared partials only | 0.70 | 0.12 | 0.72 | −7.4 dB (empty when no partial is unshared) |
| Model residual (audio minus MIDI-informed model) | 0.70 | **0.20** | 0.77 | −9.8 dB |

On previously uncovered missing notes only, AUCs were 0.63–0.69, band-pass highest.

The contrast measure is itself crude: a listener uses timbre, context and timing, not 8 partial bins. The
result says the renderings do not *create* evidence; it cannot say whether they make existing evidence easier to
hear.

## How filtering misleads

- **Band-pass around a fundamental** passes the partials of any lower note whose harmonic falls in the band; an
  attack of that lower note sounds like an attack at the candidate pitch. This is the most common false
  impression and exactly the octave/twelfth confusion that the verifier also struggles with.
- **The residual** contains every modelling error: template mismatch at a re-struck note, pedal resonance, and
  energy the imperfect MIDI left unexplained. At an onset of any other note it produces a burst that reads as an
  attack. It was the most misleading rendering (20%).
- **Masks at unshared partials** are honest but often empty: for a note an octave above a sounding note, no
  partial below the 16th is unshared, so the musician hears nothing and may conclude, wrongly, that nothing was
  played.

## Examples for a listening test

Recording 8a (Beethoven, MAESTRO 2015; CC BY-NC-SA 4.0, research use only). Each case has the same set of
renderings:

| Case | What it is | Files |
|---|---|---|
| 1 | a missing note at MIDI 59 that no V1 detector proposed | `case1_missing_note_p59_*.wav` |
| 2 | a missing note at MIDI 71 that no V1 detector proposed | `case2_missing_note_p71_*.wav` |
| 3 | pitch 63 at a time when it was **not** played (null request) | `case3_not_played_p63_*.wav` |

Renderings per case: `original`, `slowed_x0.5` (pitch-preserving), `bandpass`, `comb`, `unshared`, `residual`,
`original+candidate_note` (a sampled piano note at the candidate pitch mixed in), `midi_A_imported` and
`midi_B_with_candidate` (the two MIDI interpretations rendered with Salamander samples, for A/B).

A proper test would ask musicians, blind to the case, whether a note at the stated pitch is present, under each
rendering, with time limits, and measure accuracy and confidence. Case 3 is the important control: any
rendering under which musicians say "yes" to case 3 is dangerous.
