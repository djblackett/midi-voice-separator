# 08 · Symbolic-guided candidate generation

**Bottom line.** Letting musical structure ask the acoustic questions found more genuinely missing notes than
any other unprompted method (238 distinct notes over 32 passages, 71 of them never proposed by a detector), but
at a precision of only 41%: 351 of its 599 accepted answers were false. An acoustic sweep without any symbolic
input added fewer notes (112) at 88% precision. The separation of evidence from expectation held where it was
tested directly: when a note that the structure expected had in fact **not** been played, the verifier accepted
that note 3% of the time, against 47% when it had been played. But the same requests then added some *other*
note in 49% of cases. Pre-registered H5 is **falsified** on precision. Symbolic structure is a useful source of
questions only if a person answers them.

Code: [`experiments/v2_symbolic.py`](experiments/v2_symbolic.py). Results:
[`results/symbolic/symbolic_results.json`](results/symbolic/symbolic_results.json).

## Generators

All read only the imported MIDI (Basic Pitch) and emit requests (a pitch set and an onset interval) that go
through the same search and verifier as a musician's request, with models and thresholds from the other fold.
Musical expectation never enters the verifier's features.

| Generator | Musical idea | Requests | Contain a missing note | Accepted, correct | Accepted, false |
|---|---|---|---|---|---|
| voice_gap | a pitch-proximity voice has a gap of about 2–4 local inter-onset intervals | 904 | 0.36 | 89 | 105 |
| motif | a note present in one occurrence of a repeated pattern is absent from another (time-shift self-similarity) | 906 | 0.22 | 96 | 163 |
| grid | a regular onset stream (arpeggio, figuration) skips one position; chord tones of the last second | 315 | **0.60** | 53 | 74 |
| bass_gap | the lowest line skips a beat | 160 | 0.40 | 10 | 9 |
| **all symbolic** | | 2,285 | 0.34 | 248 | 351 |

The voice separation is a simple pitch-proximity streamer written for this experiment; the project owner's voice-separation
engine was not used or read (the brief kept V2 separate and his repository read-only).

## The four conditions

| Condition | Requests | Accepted | Precision | Distinct correct notes added | Of which previously uncovered |
|---|---|---|---|---|---|
| Acoustic sweep alone (2 s tiles, any pitch, top hypothesis per tile) | 224 | 128 | **0.88** | 112 | 20 |
| Musician's bar requests (`measure`, [03](03-targeted-hypothesis-generation.md)), sampled around missing notes | 160 | 96 | 0.91 | 87 (not de-duplicated) | 8 |
| Symbolic requests | 2,285 | 599 | 0.41 | **238** | **71** |
| Musician's bar ∩ symbolic requests inside it | 160 | 94 | 0.70 | – | 1 |

Combining the musician's bar with symbolic requests did not help: the targeted note fell inside one of the
symbolic requests in only 41% of bars (median 8 symbolic requests per bar), and the targeted note was recovered
in 5% (1% for uncovered ones).

## Adversarial test: expected but not played

On Salamander renders, up to six notes per passage that belong to a repeated pattern were removed from the MIDI
(188 notes). In version M they were still in the audio (missing from the MIDI); in version U they were removed
from the audio as well (an intentional variation in the repeat). The symbolic requests are identical in both,
because the MIDI is identical; only the audio differs.

| Version | Notes | Asked about by a symbolic request | That note accepted, given asked | Some note accepted, given asked |
|---|---|---|---|---|
| M: played, missing from the MIDI | 188 | 79% | **47%** | 85% |
| U: not played (deliberate variation) | 188 | 79% | **2.7%** | 49% |

The verifier keeps expectation and evidence apart for the note in question. The failure is around it: asked to
look for an expected note that is not there, it finds something else to accept half the time, usually a
neighbouring pitch or a re-attack of a sounding note. That is exactly the "manufactured because asked" risk the
brief warned about.

The real recordings contain their own adversarial cases (chromatic passages, irregular phrasing, varied repeats
in the Bach, Scriabin and Debussy excerpts); the 41% precision on real audio is the measured effect of all of
them together. They were not separated by type.

## Verdict

Symbolic analysis can raise the right questions (60% of grid requests contained a missing note) but the
acoustic verifier cannot answer them reliably enough to act on unprompted. If used at all, symbolic requests
belong in a review queue as questions for the musician ("is there a note here, like in bar 3?"), with the
acoustic score shown as evidence and never as the answer.
