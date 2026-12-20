# 10 · Note boundaries and rhythm

**Bottom line.** Local acoustic analysis is weak at every boundary question tested. A re-strike hidden inside a
note that the transcriber merged was detected with AUC 0.60; a false split was removed with AUC 0.74 but at
the cost of almost as many real repeated notes; the acoustic estimate of where a note stops sounding was
250–370 ms off. The most useful finding is about the reference itself. Transkun's offsets match the key-release
times in the performance MIDI to within 6 ms (pedal up) and 23 ms (pedal down), while V1 scored offsets against
pedal-extended sounding ends. "Offset accuracy" therefore depends on which of three different things is meant,
and acoustic analysis can only address one of them.

Code: [`experiments/v2_boundaries.py`](experiments/v2_boundaries.py). Results:
[`results/boundaries/boundaries_results.json`](results/boundaries/boundaries_results.json).

## 1. Three different things called "duration"

| Concept | Where it is in the data | Can audio reveal it? |
|---|---|---|
| Physical key release | MAESTRO MIDI note-off | Only when the pedal is up and the damper stops the string quickly |
| Sounding end | key release extended to pedal release (V1's reference, Onsets-and-Frames convention) | Partly: the decay is gradual, and the "end" depends on a threshold |
| Notated duration | not in MAESTRO (no aligned scores) | No: it is a symbolic interpretation; not attempted |

Matched notes, 32 passages, median absolute differences (notes cut short by a later note of the same pitch
excluded):

| Input, pedal state at key release | n | Input offset − key release | Input offset − sounding end | Acoustic end estimate − key release | Acoustic end − sounding end | Sounding end − key release (median) |
|---|---|---|---|---|---|---|
| Basic Pitch, pedal up | 303 | 133 ms | 133 ms | 276 ms | 276 ms | 0 ms |
| Basic Pitch, pedal down | 390 | 221 ms | 119 ms | 365 ms | 207 ms | 314 ms |
| Transkun, pedal up | 413 | **5.5 ms** | 5.5 ms | 258 ms | 258 ms | 0 ms |
| Transkun, pedal down | 563 | **23 ms** | 330 ms | 316 ms | 169 ms | 315 ms |

The acoustic estimate (the recording-adapted activation of the note's pitch falling 20 dB below its peak) was
worse than both engines against both references. Transkun reports key releases, Basic Pitch something nearer
the sounding end. V1's onset+offset F1 for Transkun (0.553, [02](02-v1-methodology-audit.md)) is therefore an
artefact of the reference convention, not a weakness of Transkun.

## 2. Repeated notes merged into one sustained note

Every Basic Pitch note longer than 0.3 s (1,649 notes, 320 hiding a real re-strike of the same pitch) was
scanned at 20 ms steps for an internal re-strike with the V2 verifier:

| Flag threshold | Flagged | Precision | Recall | Re-strike located within 50 ms, when right |
|---|---|---|---|---|
| 0.3 | 500 | 0.28 | 0.44 | 0.75 |
| 0.5 | 67 | 0.45 | 0.09 | 0.83 |
| 0.7 | 2 | 0.50 | 0.003 | – |

AUC 0.60. A musician who names the pitch and the approximate time does better (36% of such notes recovered,
[03](03-targeted-hypothesis-generation.md)), but an unprompted scan for merged repeats is not usable.

## 3. Sustained notes split into two

Imported notes of the same pitch that start while an earlier note of that pitch is still sounding
(715 cases on the V1 pieces: 211 false splits, 504 genuine repeated notes). V1's removal verifier separated them
with AUC 0.74; at its default threshold it removed 65 false splits and 56 genuine repeats. Not good enough to act
without the musician.

## 4. Onsets and durations of recovered notes

Notes recovered by the targeted search (420, Basic Pitch input) had a median onset error of 19 ms (90th
percentile 44 ms), against 6 ms for notes Basic Pitch got right. The 20 ms search grid explains part of it. The
duration chosen by the refit (0.15, 0.4 or 1.0 s) was 0.15 s for 368 of them; the recovered notes really were
short (median reference duration 0.09–0.13 s), which is part of why the transcriber missed them, but the
duration estimate carried no information about longer notes.

## 5. Rhythm interpretation

Choosing between rhythmic readings (dotted vs even, a grace note vs a beat) is a question about notated
duration, the third row of the table in section 1. Audio constrains it only through onsets, which the engines
already measure to 3–6 ms. No acoustic experiment could test it without aligned scores, so none was run. The
consistent design is: acoustic analysis supplies onset times and their uncertainty, a symbolic rhythm model
proposes readings, and the musician chooses; performance timing is never rewritten automatically.
