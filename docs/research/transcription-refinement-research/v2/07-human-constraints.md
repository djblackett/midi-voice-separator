# 07 · Realistic human constraints

**Bottom line.** The only hint that pays its way is a named pitch with an approximate time (within about
0.15 s): it recovered 34% of the missing notes no detector proposed. Every vaguer hint ("somewhere in this bar",
"another inner voice", "an attack here, any pitch", "between E4 and A4 in this bar") recovered 0–5% of them.
When the musician was wrong, the system invented a note about as often as when nothing was asked: 13–19% of
wrong hints and 8–21% of false beliefs got a note. That is too often for a tool that must not manufacture notes
because it was asked to look. The abstention mechanism works on average but is not calibrated across
recordings.

Same experiment as [03](03-targeted-hypothesis-generation.md); Basic Pitch input; previously uncovered missing
notes unless stated. Results: [`results/targeted/`](results/targeted/).

## The musician's requests from the brief

| Request | Modelled as | Recovered (uncovered) | Recovered (V1-covered) | System's answer when the belief is false |
|---|---|---|---|---|
| "I think there is a missing note somewhere in this measure" | `measure`: any pitch, 2 s | 0.00 | 0.10 | a note on 8% of null bars |
| "There seems to be another inner voice around here" | `inner`: pitches between the outer voices, 2 s | 0.00 | 0.16 | a note on 10% |
| "I hear an attack that isn't represented in the MIDI" | `attack`: any pitch, 0.3 s | 0.04 | 0.32 | a note on 21% |
| "I think the missing pitch is somewhere between E4 and A4" (in this bar) | `between5`: 5 semitones, 2 s | 0.03 | 0.27 | a note on 16% |
| "Roughly this register, about here" | `range9`: 9 semitones, 0.3 s | 0.11 | 0.41 | a note on 21% |
| "It's this pitch, about here" | `point`: 1 pitch, 0.3 s | **0.34** | 0.57 | a note on 10% |
| "This note might be an overtone" | removal check of an imported note at a harmonic interval above a sounding note (V1 verifier) | AUC 0.83 on 1,212 such notes; at 0.5: 210 false notes removed, 122 real notes removed wrongly; 483 in the 0.3–0.7 "can't tell" band | | |

A bar-level request is still useful, for a different reason. Its accepted answers were genuinely missing notes
91% of the time (39 of 43; `inner`: 98 of 112), but almost all were notes V1's detectors had already proposed
(4 of 39 were new). It re-ranks existing evidence rather than discovering anything. Its scores also tell bars
with a missing note from bars without one (AUC 0.79), while the top hypothesis was the targeted uncovered note
in none of 87 bars.

## Accurate, imprecise and wrong hints

| Hint | Accepted | of which another genuinely missing note | False accepts |
|---|---|---|---|
| Null request (nothing missing; the musician is wrong that something is) | 0.08–0.21 by shape | – | 0.08–0.21 |
| Wrong pitch (±1, ±2 or ±12 semitones from the missing note) | 0.18 | 0.05 | **0.14** |
| Wrong range (the adjacent 9 semitones) | 0.20 | 0.07 | **0.13** |
| Wrong time (0.35–0.7 s away) | 0.46 | 0.28 | **0.19** |
| Imprecise onset (±0.25 s instead of ±0.1 s, V1 candidates) | top-1 0.30 instead of 0.36 | | |

Wrong-time hints often still land on *some* missing note (28%) because Basic Pitch's misses cluster in dense
passages; that is luck, not understanding of the hint. Octave-wrong pitch hints are the dangerous case: the
system then tends to accept the harmonic of a sounding note.

## Abstention

The system answers "no supported note" unless the top hypothesis exceeds a threshold chosen on the other
fold's null requests to give 10% false accepts. Observed on held-out folds: 3–5% on the new pieces, 17–38% on
the V1 pieces (models trained on the new pieces). Per performance it ranged from 0 to 63%. Abstention is
therefore real but its rate depends on the recording, and a fixed threshold cannot promise a false-accept rate.
A per-recording calibration (for example from a few musician-confirmed "nothing missing here" answers) is the
obvious fix and is untested; V1's within-recording recalibration from 8 reviews did not help.

## What this means for the interface

- Ask for a pitch, not a region. A note-name or keyboard click plus "about here" is the one request worth
  offering for notes the transcriber did not propose; region requests should only re-rank existing proposals.
- Treat "something is wrong in this bar" as a flag for listening, not as a search the system can complete.
- Show the system's own "can't tell" band and the false-accept risk of the request kind; never fill a request
  with a note because the user asked.
- Do not offer the request types in the first four rows of the table above for previously unproposed notes.
