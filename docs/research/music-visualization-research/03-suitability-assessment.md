# 03 · Suitability for interactive MIDI reconstruction

This file judges the catalogue's techniques against the job: helping a musician locate, inspect, audition and correct reconstruction problems in imperfect polyphonic MIDI, without the tool deciding what was intended. It ends with the rules that keep the useful techniques from turning into clutter.

## 1. Five criteria

Each technique was judged on five questions. The first two decide most cases.

1. **Does it show a relationship the piano roll hides?** The roll already shows every note's pitch, time and length. A representation earns screen space only if it makes a *relation* perceptible: spacing against register, simultaneity, overtone relation, agreement with the recording, correspondence between passages, change against the original.
2. **Is what it draws a computed fact, or a guess?** Facts (counts, intervals, energy at a pitch, onset offsets) can be drawn on the notes. Guesses (which voice a note belongs to, whether a note is wrong, what the key is) must be drawn as proposals or readings, and only where they have been calibrated (interaction package 07).
3. **Does it use the roll's own axes?** In-place encodings (on the notes, or in lanes aligned to the time axis) need no mapping between views. Abstract spaces (Tonnetz, similarity matrix, keyscape triangle) need the musician to translate back to notes, which is the work the tool should be doing.
4. **Does it lead to a held audition?** A representation that ends in "hear this with and without that" lets the ear confirm it. One that ends in a verdict invites over-reliance (interaction package 07: Bansal et al. 2021, Levy et al. 2021 [E]).
5. **What does it cost?** Screen height, a visual channel that something else needs (hue above all), computation latency, and how often it is wrong.

## 2. Technique × problem matrix

H = directly helps with this problem; M = helps with orientation or a narrow case; · = little or no help. **Status**: Est = established (shipped or studied), Est-else = established outside music editing, Exp = experimental proposal. **Verdict**: Build, Build later, Lens only, Do not build.

| # | Technique | Mud | Wrong harmony | Octave / overtone / duplicate | Voice doubt | Motif / phrase | Rhythm | Original vs corrected | Audio alignment | Status | Verdict |
|---|---|---|---|---|---|---|---|---|---|---|---|
| T1 | Chord-span brackets | · | H | M | M | · | · | · | · | Est | Build (with T2) |
| T2 | Pitch-class strip or clock | · | H | M (octaves invisible to it) | · | M | · | · | · | Est (small studies) | Build, inspector only |
| T3 | Asserted key/chord band + notch | · | H | · | · | · | · | · | · | Est | Build (interaction R31) |
| T4 | Rare clashing pitch class | M | H | · | · | · | · | · | · | Exp | Build as lane + inspector fact |
| T5 | Pitch-class colouring | · | M | M | · | · | · | · | · | Est | Lens only (held) |
| T6 | Keyscape / Tonnetz / tension ribbons | · | M | · | · | M | · | · | · | Est (research) | Do not build |
| T7 | Voice-leading connectors | M | · | M | H | M | · | · | · | Est / Exp marks | Build after ownership claims |
| T8 | Crossing / register-overlap marks | · | · | · | H | · | · | · | · | Exp | Build later |
| T9 | Register-band density heatmap | H | · | M | M | · | · | M | · | Est-else | Build (overview lane) |
| T10 | Simultaneity line | H | · | M | M | · | · | H | · | Est-else | Build |
| T11 | Critical-band spacing brackets + roughness | H | M | M | · | · | · | M | · | Exp (established psychoacoustics) | Build, lens only |
| T12 | Held-over and duplicate marks | H | M | H | M | · | M | · | · | Exp display | Build |
| T13 | Onset-deviation stems | · | · | M (fragments) | · | · | H | · | · | Est-else | Build later |
| T14 | Beat-weighted grid / IMA | · | · | · | · | M | M | · | · | Est / research | Grid: build; IMA: do not |
| T15 | Rhythmic grouping brackets | · | · | · | M | M | M | · | · | Exp | Do not build (filter strip covers it) |
| T16 | Arc diagrams | · | · | · | · | M | · | · | · | Est | Overview overlay only, constant height |
| T17 | Self-similarity / scape plot | · | · | · | · | M | · | · | · | Est (research) | Do not build |
| T18 | Similarity colouring of bars | · | · | · | · | M | · | · | · | Est (N = 4) | Build later, overview only |
| T19 | Aligned correspondence stack | M | M | M | M | H | M | · | · | Est-else | Build (E2 review) |
| T21 | Partial-relation links | H | · | H | M | · | · | · | M | Est (audio tools) / Exp (MIDI) | Build, on selection |
| T22 | Hollow candidate notes | · | M | H | M | · | · | · | M | Est | Build with proposal layer |
| T24 | Region bands with readings | M | M | H | H | M | · | · | M | Est-else | Build |
| T25 | Per-note confidence | · | · | · | · | · | · | · | · | Est (commercial) | Do not build |
| T27 | Superposition diff | M | M | M | · | · | · | H | · | Est-else | Build, scoped |
| T29 | Spectrogram under roll | H | H | H | M | · | M | · | H | Est | Build (interaction R36) |
| T30 | Own-pitch support strip | M | H | H | · | · | · | · | H | Exp | Build with T29 |
| T31 | Partial comb | M | · | H | · | · | · | · | H | Est | Build with T29 |
| T32 | Unexplained-energy marks | · | · | · | · | M | · | · | M | Exp | Region only, later |
| T33 | Waveform | · | · | · | · | · | M | · | M | Est | Low priority |
| T35 | Diagnosis lanes | H | H | H | M | · | M | · | H | Exp | Build |
| T36 | Lenses | H | H | H | H | · | · | · | · | Est-else | Build (the container for T11, T12, T21) |
| T39 | Register-split audition | H | M | M | M | · | · | · | · | Exp (from established parts) | Build first |

(T20, T23, T26, T28, T34, T37 and T38 are covered by the interaction package or are out of scope; see `02`.)

## 3. When representations improve understanding

The evidence and the example point to five conditions.

1. **The relation is between notes the musician cannot compare by eye.** Spacing against register (T11) is the clearest case: the same visual gap of four rows is consonant at C4 and rough at C2. The roll draws them identically; the bracket draws them differently. Plomp & Levelt's critical-band result is the reason [E].
2. **The fact is cheap to state and checkable by ear.** Counts, overlaps and relations can be heard the moment they are shown (split audition, with and without the note). Cheng et al.'s 213-participant study found position the most discriminable and least complex visual variable for pitch and duration, and complexity ratings correlated −0.73 with accuracy ([Music & Science 2024](https://eprints.whiterose.ac.uk/220861/1/cheng-et-al-2024-exploring-the-comprehensibility-of-ten-different-musical-notation-systems-and-underlying-factors.pdf)) [E, short monophonic excerpts]: keep the facts on the position axes the roll already uses, and keep each added mark simple.
3. **Two sources of evidence are put side by side, not merged.** The spectrogram under the roll (T29–T31) and the correspondence stack (T19) put an independent check next to the MIDI. The transcription research found that symbolic context used as independent evidence nearly quadrupled false acceptances, while local audio verification was the one thing that helped [research]. A display that keeps "the recording says" and "the music suggests" in separate places preserves that distinction.
4. **The view is scoped to a question the musician just asked.** A lens over a focused region (T36) shows a lot without clutter because the musician knows what it is for. The overview lanes (T35) are the exception that proves the rule: they are always visible, but each is one row and draws nothing on the notes.
5. **Doubt is shown as readings that can be heard.** Region bands with "2 readings · hear A / B" (T24) put the uncertainty where a musician can resolve it. MacEachren et al. found location, fuzziness and value read as uncertainty; hue and saturation did not [E].

## 4. When they only add clutter

1. **When they take a channel that already has a meaning.** Pitch-class colouring (T5) and similarity colouring of notes (T18) compete with ownership for hue (F15). Healey & Enns: only about seven isoluminant colours are rapidly distinguishable, and conjunctions ("this hue and in the bass") are not preattentive [F]. Per-note opacity for confidence (T25) collides with "dimmed = silent".
2. **When they are always on.** F14 shows the same facts drawn at once and through one lens. All-at-once is the "feature congestion" Rosenholtz et al. measure as clutter ([J. Vision 2007](https://dspace.mit.edu/handle/1721.1/37593)) (K for the model's details); Ellis & Dix's taxonomy lists filtering, sampling and spatial distortion among the remedies ([TVCG 2007](https://eprints.lancs.ac.uk/id/eprint/12942)) (K). Filtering by question is the remedy used here.
3. **When the rule is too loose.** The first partial-relation rule (upper note merely quieter) linked every accompaniment chord tone that started with the bass. The first self-overlap threshold (25 ms) marked nearly every note. A mark that fires everywhere carries no information. Thresholds must be visible and adjustable, and tuned on real transcriptions (Melodyne output is still unmeasured).
4. **When they live in an abstract space.** Keyscapes, Tonnetz trajectories and similarity matrices (T6, T17) are respected research views, but each needs the reader to map a point in a triangle or a lattice back to bars and notes, and each depends on an automatic analysis of the very material in doubt. Khulusi et al.'s survey of 129 music visualizations notes how little these views have flowed back into practice ("the backflow into a mainstream practice is rather low") [F].
5. **When they look like verdicts.** A red note says "wrong". MuseScore's harmony-rule plugin recolours notes red [DOC]; that is acceptable in a counterpoint exercise and harmful here, where the written C#5 and the written octave in bar 8 trigger the same rules as errors.

## 5. A visual budget

These rules extend the interaction package's channel table (09 §3). They are Our judgement, built on the perceptual frameworks above.

| Channel | Reserved for | Never used for |
|---|---|---|
| Fill hue | Ownership | Pitch class (except a held lens), confidence, analysis |
| Outline (solid / dashed) | Selection (frozen / live) | Analysis facts |
| Hollow | Proposals and candidate notes | Removed notes (use dotted + strike) |
| Dimming | Silent now | Confidence, de-emphasis of context (use half-height) |
| Hatching | Transient previews | Permanent facts |
| **Analysis hue** (one, outside the owner palette) | Spacing brackets, density, region bands | Ownership |
| **Recording colour** (one, distinct from the analysis hue) | Disagreement with the recording | Musical-context facts |
| White marks (flags, dotted lines, arrows) | Relations and diffs | Selection |
| Lanes above the roll | Region-level facts over time, one fact per lane | Note-level marks |
| Inspector | Facts in words, with counts and comparisons | Verdicts |

**Limits.** At most one lens at a time on the roll. At most six diagnosis lanes. Relation arrows only for the selection or hovered note. Text labels on notes only at near zoom.
