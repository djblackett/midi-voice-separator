# 05 · Harmonic ambiguity and false-positive notes

**Bottom line.** Whether "is this C4 really played, or is it C3's second partial?" can be answered depends
almost entirely on **two things the musician cannot change: the interval and the timing.** With a
recording-specific model of the lower note, a twelfth or double octave above it is detectable even 18 dB
quieter (AUC 0.94–1.00). An **octave played together with its fundamental is the hard case**: at −18 dB
nothing tested beats AUC 0.72, and Basic Pitch scores 0.60. An *independent attack* changes that: the
same octave entering 200 ms later is detected at AUC 0.85 by combining the adapted model with onset flux.
Non-harmonic intervals are trivially resolved by every detector. Generic harmonic templates are nearly
useless at harmonic intervals; templates learned from the same piano at a *different* dynamic were about
as good as perfect ones. So: a ranked set of explanations is right, and for a quiet simultaneous octave
the honest output is "can't tell from the audio".

Results: [`results/harmonic/auc_table.csv`](results/harmonic/auc_table.csv),
[`results/harmonic/tilt_inharmonicity.json`](results/harmonic/tilt_inharmonicity.json), figure
[`results/harmonic/auc_harmonic.png`](results/harmonic/auc_harmonic.png). Code:
[`experiments/harmonic.py`](experiments/harmonic.py).

![AUC by interval, delay and level](results/harmonic/auc_harmonic.png)

## 1. The experiment (benchmark B1)

- **Sound:** Salamander Grand Piano samples (real recordings of one Yamaha C5). Base notes C2, C3, C4,
  G4, in three velocity layers. Upper note q at +12 (octave), +19 (twelfth), +24 (double octave), and
  three controls: +7, +4, +1. Level of q relative to the base: −18, −12, −6, 0 dB. Onset delay of q: 0,
  30, 200 ms. Negatives: the base note alone, scored for the same q and onset.
- **Detectors** (each scores "q is present"):
  - Basic Pitch note posterior near q's onset;
  - MIDI-informed NMF (the base note is known): KL decrease when q is allowed, with *generic* comb
    templates, *adapted* templates (learned from the same pitches in another velocity layer: "elsewhere in
    the recording, at another dynamic"), or *oracle* templates (the same samples);
  - onset flux at q's partials at q's onset;
  - combination of the adapted-model and onset z-scores.
- **Size:** 12 positives and 12 negatives per cell (4 bases × 3 layers), so AUC steps are coarse; the
  pattern across cells, not any single value, is the result.

## 2. Results

AUC of the adapted-template model / Basic Pitch / best combination, simultaneous onsets:

| Upper note level | +12 (octave) | +19 (twelfth) | +24 (2 octaves) | +7 / +4 / +1 |
|---|---|---|---|---|
| −18 dB | 0.72 / 0.60 / 0.72 | 0.96 / 0.63 / 0.96 | 0.94 / 0.71 / 0.99 (oracle) | 1.00 for all detectors |
| −12 dB | 0.79 / 0.75 / 0.87 (oracle) | 1.00 / 0.75 | 0.98 / 0.92 | 1.00 |
| −6 dB | 0.92 / 0.87 / 0.96 (oracle) | 1.00 / 0.87 | 1.00 / 1.00 | 1.00 |
| 0 dB | 1.00 / 0.96 | 1.00 / 0.98 | 1.00 / 1.00 | 1.00 |

Effect of an independent attack (octave):

| Octave at −18 dB | AUC adapted | AUC onset flux | AUC combined | Detected at 5% false alarms (combined) |
|---|---|---|---|---|
| simultaneous | 0.72 | 0.56 | 0.68 | 42% |
| 30 ms later | 0.66 | 0.50 | 0.61 | 25% |
| 200 ms later | 0.73 | 0.83 | **0.85** | 67% |

Generic templates: AUC 0.54–0.62 for the octave and 0.61–0.65 for the twelfth below −6 dB, i.e. barely
better than chance. With templates from the same piano at another dynamic, the twelfth becomes trivially
decidable.

## 3. Why the octave is special: three measured reasons

1. **Every partial is shared.** An octave's partials coincide with every *even* partial of the base note.
   A twelfth hits only every third partial, and a double octave every fourth, so most of the base note's
   spectrum is untouched and a template can expose the excess.
2. **Playing strength moves the same partials.** In the Salamander samples, the share of energy in even
   partials changed by 0.7–2.2 percentage points between soft and loud layers of the same key (C2: 0.580 →
   0.558; C3: 0.432 → 0.452). A quiet octave at −18 dB adds about 1.6% of the base note's energy, which is
   inside that range: the model cannot tell "a quiet octave" from "the base note played a little harder".
   This is a fundamental ambiguity, not a modelling weakness.
3. **Inharmonicity is too small to help at short windows.** Measured on the samples, the k-th partial of
   C4 differed from the 2k-th partial of C3 by 0.05–4 cents for k = 1–7 (about 0.1–2 Hz); resolving such a
   difference needs analysis windows of about 0.6–1.9 s (24 s for the closest pair), during which the notes decay
   and other notes arrive. Only partials above about the 6th–7th separate quickly (C4/C5: 11 cents at k =
   7, resolvable in 40 ms), and those are weak. Physical models of inharmonicity (Rigaud et al.) are
   therefore not a practical discriminator for octave ghosts in piano music.

Phase was not used. In principle, two strings sounding at nearly the same frequency produce beating
whose rate reveals two sources; the measured 0.1–2 Hz differences imply beat periods of 0.5–10 s, again
too slow for most notes.

## 4. Which distinctions are identifiable

| Situation | Identifiable? | Deciding evidence |
|---|---|---|
| Non-harmonic interval (any level) | Yes | any detector |
| Twelfth, double octave, 17th above a known note | Yes, with recording-specific templates | template excess at the shared partials |
| Octave, loud (≥ −6 dB) | Mostly | template excess; the transcriber's posterior |
| Octave, quiet, own attack ≥ ~100 ms apart | Mostly | onset flux at the octave's partials |
| Octave, quiet, simultaneous | **No** (fundamentally ambiguous) | only musical context or the player's knowledge |
| Octave below (missing fundamental illusions) | Not tested here | low partial present or absent |
| Same pitch re-struck vs sustain | Usually | onset flux; attack template |
| Unison doubling by two parts | **No** from audio alone | needs score knowledge (V4: 194 notated unisons in one song) |

## 5. Ranked explanations, not binary labels

For every note at a harmonic position above another, the workbench should present the alternatives
explicitly, with separate evidence:

```
C4 at 12.40 s
  1. C4 is an independent note       acoustic support: possible   (own attack: no; excess at even partials: small)
  2. C4 is C3's 2nd partial          acoustic support: possible
  3. C4 doubles a C4 in another part  musical: see voices
  → The recording cannot settle this. Listen to the attack (A) or keep both versions.
```

Implementation: evaluate the add/remove hypothesis under the recording model, report the decision only
when the onset evidence or the template excess is decisive, and otherwise label it **can't tell**. The
review queue should not contain "can't tell" items unless the user asks for them.

## 6. Visualising harmonic evidence without misleading

- Draw the **partial grid of the selected note**, and colour each partial by whether it is shared with
  another sounding note. Shared partials should look different (hatched), because they are not evidence.
- Show **"explained by"** links: "energy at C4 is ~90% explained by C3 below".
- Show **onset markers only where an attack was measured** at unshared partials.
- Never paint a candidate in the same visual language as an accepted note. Use outlines with a
  confidence level, as Melodyne's hollow "potential notes" do.
- Audition the candidate's **unshared** partials (comb-filtered), not its whole harmonic series: for a
  simultaneous octave there are no unshared partials, and the interface should say so instead of playing
  something that sounds convincing.

## 7. Relation to the experiments on real music

In real passages ([06](06-missing-notes-and-residuals.md)), candidate additions at harmonic positions
above a sounding note were the weakest decision (AUC 0.71 on Basic Pitch input vs 0.83 for others), and
removals of ghost octaves were among the strongest (AUC 0.85–0.95). That is the same asymmetry: proving
that an octave note *is* there is hard; showing that a note the transcriber added is *explained* by a
lower note and has no attack of its own is easier.
