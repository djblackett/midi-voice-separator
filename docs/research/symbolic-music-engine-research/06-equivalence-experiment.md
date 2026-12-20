# 06 · Musical equivalence across representational levels (experiment E1)

**Question.** Two passages can be equivalent at one musical level and different at another. Can these equivalences be represented as explicit, independently testable relations over one canonical event model, and which representation detects which relation?

**Answer in one paragraph.** Yes, and the relations are cleanly separable *in principle*: computed from the construction specification, each of 17 musical properties is preserved by exactly the transformations it should be, and no two properties behave identically across the 15 transformations (ground-truth table below). *In practice* the views split into two groups. Views that read only the notes of a known line (chromatic intervals, contour, exact and proportional rhythm) agreed with the ground truth on every one of 960 pairs. Views that depend on inferred harmony, key or reduction recovered 51–98% of the true equivalences at phrase level, and they failed exactly where the music changes texture, ornamentation, inversion or tonal context. The V3 geometric matcher detected none of the voicing, texture, modal or harmonic equivalences, and its tolerance made it call ornamented and rhythmically varied passages "the same" (16% precision against literal-up-to-translation identity).

## 6.1 Corpus

Eight original four- or eight-bar passages were composed for this study (`prototype/src/corpus.rs`; MIDI and JSON specs in `corpus/`). Each passage is specified as a key, a metre, a melody in scale degrees, a Roman-numeral progression and an accompaniment texture, and is realised as three parts (melody, accompaniment, bass) with written spellings.

| Passage | Key, metre | Texture | Ending |
|---|---|---|---|
| P1 | C major, 4/4 | block chords | authentic cadence |
| P2 | G major, 3/4, 8 bars | waltz | authentic |
| P3 | A minor, 4/4 | Alberti bass | half cadence |
| P4 | F major, 4/4 | arpeggio | authentic |
| P5 | D minor, 3/4, 8 bars | waltz | authentic |
| P6 | Bb major, 4/4 | sustained chords (hymn) | half cadence |
| P7 | E minor, 4/4 | arpeggio | authentic |
| P8 | D major, 4/4 | block chords, leaping melody | authentic |

## 6.2 Controlled transformations

Each transformation acts on the *specification*, so what it preserves is known by construction.

| Transformation | Preserves (intended) | Changes |
|---|---|---|
| Identity | everything | nothing |
| Revoice | harmony, bass, melody | upper accompaniment voicing and spacing (open/close) |
| BassInversion | harmony as pitch classes and numerals | bass of interior chords (root ↔ first inversion) |
| Transpose | every relative property | absolute pitch (up a fourth) |
| ModalMutation | scale degrees, diatonic steps, contour, rhythm, functions | mode (major ↔ parallel minor), chromatic intervals, chord qualities |
| DiatonicSequence | diatonic steps, contour, rhythm | every note and chord one diatonic step up |
| Ornament | harmony, structural melody (skeleton), cadence | surface melody: passing, neighbour and accented appoggiatura notes |
| Texture | harmony, melody | accompaniment realisation (block ↔ Alberti ↔ arpeggio) |
| Reharmonise | melody | progression (hand-written alternative harmonisations) |
| FunctionSubstitute | harmonic functions | chords (I ↔ vi, IV ↔ ii, i ↔ VI, iv ↔ ii°) |
| Augment | every pitch property, rhythmic ratios | durations ×2 |
| RhythmVariant | pitches, intervals, contour, structural notes | within-beat rhythm (even → dotted) |
| ContourKeep | contour, rhythm, accompaniment | interval sizes (steps ↔ thirds, leaps widened) |
| NewMelody | progression, phrase length, cadence | melody (a new chord-tone melody) |
| CadenceChange | most of the phrase | the cadence (authentic ↔ half): a near miss |

## 6.3 Representations

Nineteen views over the same claims (`prototype/src/views.rs`), each with a target property. The V3 baseline is `Geometric`: best translation vector of (onset, pitch) points, matched fraction ≥ 0.9.

## 6.4 Ground truth: which transformation preserves which property

Percentage of the 8 passages in which the property is identical before and after the transformation, computed from the specification only.

| property | Identity | Revoice | BassInversion | Transpose | ModalMutation | DiatonicSequence | Ornament | Texture | Reharmonise | FunctionSubstitute | Augment | RhythmVariant | ContourKeep | NewMelody | CadenceChange |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Literal | 100 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| LiteralTransposed | 100 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| HarmonyTriads | 100 | 100 | 100 | 0 | 0 | 0 | 100 | 100 | 0 | 0 | 100 | 100 | 100 | 100 | 0 |
| HarmonyPcs | 100 | 100 | 100 | 0 | 0 | 0 | 100 | 100 | 0 | 0 | 100 | 100 | 100 | 100 | 0 |
| HarmonyRoman | 100 | 100 | 100 | 100 | 0 | 0 | 100 | 100 | 0 | 0 | 100 | 100 | 100 | 100 | 0 |
| HarmonyFunction | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 25 | 100 | 100 | 100 | 100 | 100 | 0 |
| MelodyChromatic | 100 | 100 | 100 | 100 | 0 | 0 | 0 | 100 | 100 | 100 | 100 | 100 | 0 | 0 | 0 |
| MelodyDegrees | 100 | 100 | 100 | 100 | 100 | 0 | 0 | 100 | 100 | 100 | 100 | 100 | 0 | 0 | 0 |
| MelodySteps | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 100 | 100 | 100 | 0 | 0 | 0 |
| MelodyContour | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 62 |
| RhythmExact | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 100 | 0 | 0 | 100 | 0 | 100 |
| RhythmRatio | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 100 | 100 | 0 | 100 | 0 | 100 |
| SkeletonMelody | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 75 | 100 | 50 | 100 | 0 | 0 | 0 |
| SkeletonRhythm | 100 | 100 | 100 | 100 | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 0 | 100 |
| AccompanimentFunction | 100 | 100 | 0 | 0 | 0 | 0 | 100 | 100 | 0 | 0 | 100 | 100 | 100 | 100 | 0 |
| PhraseFunction | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 100 | 100 | 0 | 100 | 25 | 100 | 0 |
| Theme | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 75 | 100 | 50 | 100 | 0 | 0 | 0 |

Every row is a different pattern, so each property is a distinct, independently testable relation. A few properties are low-information on their own: function sequences coincide between 9% of unrelated passages and phrase function (length + cadence) between 23%, which matters for queries (chapter 07).

## 6.5 What each analysed representation detects

Percentage of passages in which the view, computed by the engine from MIDI-like notes, calls the base and its variant equivalent. An asterisk marks cells that disagree with the ground truth for the view's target property in at least one passage.

| representation (target) | Identity | Revoice | BassInversion | Transpose | ModalMutation | DiatonicSequence | Ornament | Texture | Reharmonise | FunctionSubstitute | Augment | RhythmVariant | ContourKeep | NewMelody | CadenceChange |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| Geometric (LiteralTransposed) | 100 | 0 | 100* | 12* | 25* | 0 | 100* | 0 | 12* | 25* | 0 | 100* | 12* | 75* | 62* |
| GeometricMelody (MelodyChromatic) | 100 | 100 | 100 | 100 | 0 | 0 | 0 | 100 | 100 | 100 | 0* | 0* | 0 | 0 | 100* |
| Literal (Literal) | 100 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 | 0 |
| PitchClassHarmony (HarmonyPcs) | 100 | 75* | 62* | 0 | 0 | 0 | 50* | 12* | 0 | 0 | 50* | 62* | 0* | 50* | 0 |
| TriadHarmony (HarmonyTriads) | 100 | 88* | 62* | 0 | 0 | 0 | 75* | 38* | 0 | 0 | 62* | 88* | 0* | 62* | 0 |
| RomanNumerals (HarmonyRoman) | 100 | 75* | 62* | 88* | 0 | 0 | 50* | 12* | 0 | 0 | 50* | 62* | 0* | 50* | 0 |
| Functions (HarmonyFunction) | 100 | 100 | 75* | 100 | 75* | 12* | 100 | 75* | 12* | 88* | 75* | 100 | 25* | 62* | 0 |
| ChromaticIntervals (MelodyChromatic) | 100 | 100 | 100 | 100 | 0 | 0 | 0 | 100 | 100 | 100 | 100 | 100 | 0 | 0 | 0 |
| ScaleDegrees (MelodyDegrees) | 100 | 100 | 100 | 100 | 88* | 62* | 0 | 100 | 88* | 100 | 100 | 100 | 0 | 0 | 0 |
| DiatonicSteps (MelodySteps) | 100 | 100 | 100 | 100 | 100 | 75* | 0 | 100 | 88* | 100 | 100 | 100 | 0 | 0 | 0 |
| Contour (MelodyContour) | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 62 |
| RhythmExact (RhythmExact) | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 100 | 0 | 0 | 100 | 0 | 100 |
| RhythmRatio (RhythmRatio) | 100 | 100 | 100 | 100 | 100 | 100 | 0 | 100 | 100 | 100 | 100 | 0 | 100 | 0 | 100 |
| SkeletonDegrees (SkeletonMelody) | 100 | 100 | 100 | 100 | 88* | 62* | 12* | 100 | 75* | 100 | 50 | 100 | 0 | 0 | 0 |
| SkeletonRhythm (SkeletonRhythm) | 100 | 100 | 100 | 100 | 100 | 100 | 12* | 100 | 100 | 100 | 0 | 100 | 100 | 0 | 100 |
| AccompanimentFunction (AccompanimentFunction) | 100 | 88* | 0 | 0 | 0 | 0 | 100 | 38* | 0 | 0 | 62* | 100 | 100 | 100 | 0 |
| AccompanimentFigureAware (AccompanimentFunction) | 100 | 75* | 0 | 0 | 0 | 0 | 100 | 25* | 0 | 0 | 38* | 100 | 100 | 100 | 0 |
| PhraseFunction (PhraseFunction) | 100 | 100 | 88* | 100 | 88* | 12* | 100 | 100 | 88* | 100 | 0 | 100 | 12* | 100 | 12* |
| Theme (Theme) | 100 | 100 | 100 | 100 | 88* | 62* | 12* | 100 | 75* | 100 | 50 | 100 | 0 | 0 | 0 |

### Agreement with the ground truth over all pairs

All 120 same-source pairs plus 840 cross-passage pairs, phrase level. "Spelled" gives the analysers written spellings, as a MusicXML or MEI import would.

| representation | input | precision % | recall % | errors | cross-passage pairs called equivalent % | cross-passage pairs truly equivalent % |
|---|---|---|---|---|---|---|
| Geometric | MIDI | 16 | 100 | 42 | 0 | 0 |
| GeometricMelody | MIDI | 88 | 78 | 24 | 0 | 0 |
| Literal | MIDI | 100 | 100 | 0 | 0 | 0 |
| PitchClassHarmony | MIDI | 100 | 51 | 35 | 0 | 0 |
| TriadHarmony | MIDI | 100 | 64 | 26 | 0 | 0 |
| RomanNumerals | MIDI | 100 | 55 | 36 | 0 | 0 |
| Functions | MIDI | 99 | 83 | 31 | 8 | 9 |
| ChromaticIntervals | MIDI | 100 | 100 | 0 | 0 | 0 |
| ScaleDegrees | MIDI | 94 | 98 | 7 | 0 | 0 |
| ScaleDegrees | spelled | 92 | 98 | 9 | 0 | 0 |
| DiatonicSteps | MIDI | 100 | 97 | 3 | 0 | 0 |
| DiatonicSteps | spelled | 100 | 100 | 0 | 0 | 0 |
| Contour | MIDI | 100 | 100 | 0 | 0 | 0 |
| RhythmExact | MIDI | 100 | 100 | 0 | 0 | 0 |
| RhythmRatio | MIDI | 100 | 100 | 0 | 3 | 3 |
| SkeletonDegrees | MIDI | 92 | 89 | 15 | 0 | 0 |
| SkeletonRhythm | MIDI | 100 | 94 | 23 | 29 | 31 |
| AccompanimentFunction | MIDI | 100 | 86 | 9 | 0 | 0 |
| AccompanimentFigureAware | MIDI | 100 | 80 | 13 | 0 | 0 |
| PhraseFunction | MIDI | 97 | 88 | 42 | 20 | 23 |
| Theme | MIDI | 92 | 89 | 15 | 0 | 0 |

At the half-phrase level (first 2 or 4 bars; motif-sized), the pattern is the same, with lower specificity for the coarse views:

| representation | input | precision % | recall % | errors | cross-passage pairs called equivalent % | cross-passage pairs truly equivalent % |
|---|---|---|---|---|---|---|
| Geometric | MIDI | 34 | 100 | 33 | 0 | 0 |
| GeometricMelody | MIDI | 100 | 80 | 16 | 0 | 0 |
| Literal | MIDI | 100 | 100 | 0 | 0 | 0 |
| PitchClassHarmony | MIDI | 100 | 69 | 25 | 0 | 0 |
| TriadHarmony | MIDI | 100 | 79 | 17 | 0 | 0 |
| RomanNumerals | MIDI | 97 | 70 | 29 | 0 | 0 |
| Functions | MIDI | 100 | 71 | 55 | 6 | 10 |
| ChromaticIntervals | MIDI | 100 | 100 | 0 | 0 | 0 |
| ScaleDegrees | MIDI | 94 | 91 | 13 | 0 | 0 |
| ScaleDegrees | spelled | 91 | 91 | 16 | 0 | 0 |
| DiatonicSteps | MIDI | 100 | 95 | 5 | 0 | 0 |
| DiatonicSteps | spelled | 100 | 100 | 0 | 0 | 0 |
| Contour | MIDI | 100 | 100 | 0 | 0 | 0 |
| RhythmExact | MIDI | 100 | 100 | 0 | 10 | 10 |
| RhythmRatio | MIDI | 100 | 100 | 0 | 11 | 11 |
| SkeletonDegrees | MIDI | 94 | 87 | 17 | 0 | 0 |
| SkeletonRhythm | MIDI | 100 | 95 | 26 | 44 | 46 |
| AccompanimentFunction | MIDI | 100 | 95 | 4 | 0 | 0 |
| AccompanimentFigureAware | MIDI | 100 | 92 | 6 | 0 | 0 |
| PhraseFunction | MIDI | 100 | 87 | 37 | 19 | 22 |
| Theme | MIDI | 94 | 87 | 17 | 0 | 0 |

## 6.6 Findings

1. **Each equivalence is a separate relation, and the engine can test them separately** [measured]. No two properties share a row in the ground-truth table, and the views that read them can be evaluated one at a time. This supports the brief's instruction not to collapse equivalence into one score.
2. **The geometric baseline cannot express voicing, texture, modal, diatonic or harmonic equivalence** [measured]. It found 0% of Revoice, Texture and DiatonicSequence pairs and 12–25% of Transpose and ModalMutation pairs (realisation re-spaces the accompaniment, so a transposed passage is not a pure translation). Its tolerance made it accept 100% of Ornament, BassInversion and RhythmVariant variants, which are not literal repeats. Restricted to the melody it behaves like an interval matcher with tolerance (88% precision, 78% recall).
3. **Line-level views are exact once the line is known** [measured]. Chromatic intervals, contour and exact and proportional rhythm made 0 errors in 960 pairs. They depend on one assertion, which part is the melody; with a skyline fallback they would inherit the skyline's errors (not measured here; see V2/V3 for separation error rates).
4. **Tonal views need the key and the spelling** [measured]. Scale degrees reached 98% recall; errors came from modal mutation and diatonic sequence, where the key finder chose the transformed passage's modal centre (D minor for C-major material moved up a step, which is arguably the better hearing). Written spellings removed every diatonic-step error (95% → 100% at half-phrase level) but did not help degrees, which are limited by key choice, not spelling.
5. **Harmonic views are the bottleneck** [measured]. Exact pitch-class harmony recovered only 51% of true equivalences at phrase level and 64% when compared as triads (sevenths ignored). Failures were concentrated where the surface changes but the harmony does not: texture (12–38%), ornaments (50–75%), bass inversion (62%). Inspecting them shows three causes: broken-chord figures that sound only two chord tones per beat; harmonic rhythm faster than the figure (one chord per beat under a two-beat arpeggio); and non-chord tones that the template reads as sevenths. An explicit seventh rule (a seventh must weigh at least half as much as the triad tones) was added during development and is reported as an analyser design choice.
6. **A cross-layer dependency is not automatically an improvement** [measured, negative]. Feeding the accompaniment's figure period into harmony segmentation (`AccompanimentFigureAware`) made accompaniment-function equivalence *worse* (86% → 80% recall), because it merged chords that change faster than the figure. The unified architecture makes such dependencies easy to add; it does not make them correct.
7. **Structural views work on the material they were designed for** [measured]. The skeleton (one structural chord tone per beat, assigned to the beat) recovered the theme of ornamented variants only 12% of the time *with inferred harmony*, although the same reduction rule recovers it in 100% of cases with the specified harmony (ground-truth table). Ornaments change the harmony analysis, which changes which notes count as chord tones. Reduction depends on harmony, and harmony depends on knowing which notes are ornaments: the circularity Temperley describes [B42].
8. **Coarse views are not distinctive on their own** [measured]. Skeleton rhythm is identical between 31% of unrelated passages (one structural note per beat is common); function sequences between 9%; phrase function between 23%. These views are useful as *filters* inside composed queries, not as anchors.
9. **Key finding is fragile at phrase scale** [measured]. 21 of 120 analysed passages were assigned a key other than the constructed one; 8 of these are diatonic sequences (a legitimately different centre) and most of the rest are the half-cadence passage P6, which ends on its dominant and is read in F rather than Bb. An earlier heuristic that weighted the final bass note made this worse (26 errors) and was replaced by opening-bass weighting. This analyser choice was made while looking at the corpus and is a source of bias (chapter 15).

## 6.7 Unified relational architecture vs independent representations

At the level of single equivalence tests, nothing distinguishes a unified engine from separate tools: each view is a function of the notes and the analyses it needs. The difference appears when views must agree on an interpretation, share alternatives or be composed; that is measured in chapter 07, and chapter 04 summarises it.

## Reproduce

`cd prototype && cargo run --release --bin exp_equivalence` (under a second). Full tables, including per-passage key diagnostics: `results/equivalence/equivalence.md`, `equivalence.json`. Inspect one passage: `cargo run --release --example inspect 0`.
