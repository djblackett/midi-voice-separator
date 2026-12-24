# Chord reading (H1)

How the harmony lane names chords, how that compares with the M4 diagnostic it stands beside, and
what a declared key changes. Using the lane is described in the
[workspace guide](reconstruction-workspace.md#harmonic-guidance-h1).

## What it does

The reader takes the sounding notes and the declared tonality and returns chord spans and tonal
areas. It is about 600 lines in
[reading.rs](../crates/voice-engine/src/midi/harmony/reading.rs), uses the existing timeline and
chord vocabulary, and needs no trained model, extra dependency or network.

1. Time is cut into quarter-beat frames. Each frame has the weight of each pitch class sounding in it
   and its lowest note.
2. Each of 144 chords (12 roots, 12 qualities) is scored by how well it explains those weights and
   that bass. Plain triads need less evidence than sevenths and other extras.
3. Two passes, forwards and backwards, let neighbouring frames support each other. Chords prefer to
   stay. The meter plays no part.
4. A key path runs alongside, so chords that fit the surrounding key are slightly preferred. A
   declared tonality adds evidence to that path. It never rules a chord out.
5. The key that the panel suggests comes from a second path without any declaration, so it never repeats
   what the musician declared.
6. Neighbouring frames with the same best chord become one span, with its alternatives.

A span is one of four things: silent; **sparse** (fewer than two pitch classes, so no name);
**unclear** (shown with "?": the best root has under 45% of the support); or a **chord**.

### What the support figure means

Support is the share of the readings compared that a chord holds. It is a ranking aid, not the
probability of being right. In the evaluation below, spans with at least 45% support had the right
root 71% of the time and those with at least 70% support 77% of the time.

## Compared with M4

M4 stays as it was and still serves the Analysis Laboratory, where its witnesses and melodic
resolutions are useful. Both readers got identical notes: 451 annotated movements from the DCML
corpora that were not used to choose any setting, cut into windows of at most 1,200 notes, because
M4 is bounded. Scores are shares of annotated time in half-beat steps.

| Measure                                     | M4      | New reader |
| ------------------------------------------- | ------- | ---------- |
| Root right                                  | 53.7%   | **66.6%**  |
| Root and triad quality right                | 46.1%   | **59.5%**  |
| Key right (no declaration)                  | 39.8%   | **65.7%**  |
| Chord boundaries, F1                        | 66.8    | **73.5**   |
| Time given a name (coverage)                | 79.9%   | **97.7%**  |
| Right among the time it names               | 67%     | 68%        |
| Root right, 5% of notes damaged             | 46.6%   | **62.8%**  |
| Root right, 10% of notes damaged            | 39.9%   | **58.9%**  |
| Time per window, mean                       | 29.9 ms | **4.7 ms** |
| Project's synthetic cases, root and quality | 94.6%   | **99.1%**  |

Read the coverage row with the first one. The gain in "root right" is mostly that the new reader
names 18 points more of the music at the same precision. It is not that M4's names were bad. If the
reader stays silent below 45% support it covers 91% at 71% precision.

"Damaged" means randomly chosen notes moved up or down a semitone. It imitates one kind of
transcription error. Missing, extra and octave-shifted notes were not tested.

### What a declaration adds

Same movements, with every annotated local key declared for the stretch it covers, or a wrong key
derived from it.

| Declared               | Root right |
| ---------------------- | ---------- |
| Nothing                | 66.6%      |
| The annotated key      | 67.0%      |
| Its dominant           | 65.0%      |
| Its parallel           | 65.9%      |
| Its relative           | 63.2%      |
| The key a tritone away | 67.2%      |

So **declaring the right key hardly improves chord names**, and a wrong one costs at most 3.4 points.
The notes outweigh a distant key, while a relative key is near enough to mislead a little. The value
of declaring a key lies in the scale guidance, the selection commands and the spelling of note names.

## Research findings reproduced, and not

The starting point was a prototype in the harmonic anomaly research (an untracked folder, not part of
this repository). Its chord claims were measured again here with separately written scoring code.

| Finding                                                      | Published | Here                                    | Verdict                     |
| ------------------------------------------------------------ | --------- | --------------------------------------- | --------------------------- |
| Prototype, root right, no declaration (113 movements)        | 70.2%     | 70.6%                                   | Reproduced                  |
| Prototype, root and triad right                              | 68.1%     | 68.5%                                   | Reproduced                  |
| Prototype, key right                                         | 67.9%     | 70.0%                                   | Reproduced, slightly higher |
| M4 on the same movements, root right                         | –         | 53.5%                                   | New measurement             |
| A declaration used as evidence is safer than one that forces | –         | 70.5% against 60.0% for a tritone error | Reproduced in direction     |

- The prototype learned its tables from other movements of the same corpora. The production reader
  uses tables set by hand, so nothing derived from the corpora is shipped. That is one reason why it
  scores a little lower; its larger test set is another.
- The research's figures for finding wrong notes were not re-measured. They belong to H3.

## How the numbers were made, and their limits

- The scoring program called the shipped `read` function. It was run again after the independent review
  changed the reader, and every chord figure above was the same.
- Settings were chosen on separate development movements and then frozen. One earlier variant (root
  67.0%, triad 58.3%) was scored on the held-out movements before the freeze because of a script
  error. No setting was changed in response, but the held-out set was seen twice.
- The corpora are annotated classical scores under a non-commercial licence. They are not in this
  repository, and neither are the scripts that read them. What the repository can rerun are the
  tests in [chord_reading.rs](../crates/voice-engine/tests/chord_reading.rs).
- The corpora are not chiptunes, game music or Melodyne output. **Accuracy on the music this
  application is for has not been measured.**
- Annotators disagree with each other. A score of 100% is neither possible nor meaningful.

### Known weaknesses

- A pedal note under changing chords is often read into the chord or named as its bass. Five ways of
  treating pedals were tried on development material and none helped.
- Equal divisions of the octave (augmented, diminished seventh) have no certain root. The bass
  decides, and the alternatives are shown.
- Ninths and larger chords are named by the nearest smaller chord. The added tones appear as other
  notes heard.
- Modes are not inferred. The notes can suggest a major or minor key only, so a mode always has to be
  declared.
- Notes marked as drums (channel 10) are ignored.

## Contract for callers

`read_harmony` exists on both hosts and is read-only, bounded (50,000 notes, 32,768 frames) and
cancellable. It shares the engine's two analysis slots with the Analysis Laboratory and pattern search. The frontend's
[harmonyReader.ts](../src/features/extraction/harmonyReader.ts) waits 250 ms after an edit, keeps at
most one request running and one wanted, and shows an answer as current only for the exact notes and
declarations it was made from. Readings are never stored and never overwrite a name the musician kept.
