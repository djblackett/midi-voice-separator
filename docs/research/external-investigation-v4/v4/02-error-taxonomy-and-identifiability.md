# V4 · 02 Error taxonomy and identifiability

## 1. What can be known, from what

A transcription error is a disagreement between the MIDI and *what the musician wants the MIDI to say*. That
target is not unique, so whether a disagreement is detectable depends on two things: which evidence is
available, and which output the musician wants.

### Evidence levels

| Level | Available | Can establish | Cannot establish |
| --- | --- | --- | --- |
| E0 MIDI only | the notes | Physical impossibilities: two attacks of one pitch inside 30 ms on one channel, a note outside an instrument's range. Statistical oddities: a pitch class foreign to its surroundings, a lone note two octaves from its neighbours | Whether an oddity was written. Chromaticism, suspensions, ornaments, unison and octave doublings, syncopation and rubato are all statistically odd and all intended |
| E1 musical context | repeated figures, harmony, metre, other parts | That two passages are probably the same figure (V3's M5c chance check makes this calibrated). Where a note is unusual *relative to its other occurrences* | Whether a difference between occurrences is an error or a written variation. V4 measured this: at match ≥ 0.9, only 25–39% of differences are errors |
| E2 local audio | the signal around one hypothesis | Whether energy exists at a pitch at a moment. Whether that energy is better explained as a harmonic of a lower note. Whether an attack is present | Notated doublings: two equal tones sum to one louder tone. A missing inner note whose frequency coincides with a harmonic of another note. Notes masked in dense chords. Instrument-specific attack shapes |
| E3 instrumentation | which instruments, their ranges, their typical artefacts | Range violations. Instrument-specific ghosts, such as piano overtone notes and the octave errors typical of low strings. Whether a part can play two notes at once | Anything inside the range and idiom |
| E4 musician judgement | the person's intent | Everything above, including "I meant that" | Nothing technical, but it costs the musician's time. Each question must be worth asking |

**Practical consequence.** E0 and E1 can *propose*. E2 can *verify* a narrow class of proposals: overtones,
duplicates, transients and octave choices. Only E4 settles variations, doublings and intent. V4's results line up
with this table:

- Pattern evidence alone never reached 90% precision.
- Audio verification made deletions and octave fixes reliable on synthetic material.
- Notated doublings defeated both on real pieces ([05-results.md](05-results.md) §6).

### Output objectives change what an "error" is

| Objective | Example use | A notated unison doubling is… | A 25 ms release overlap is… | A flam played as written is… |
| --- | --- | --- | --- | --- |
| Performance MIDI | playback, DAW production | a collision: two note-ons for one key on one channel | harmless, often desirable legato | correct |
| Score | engraving, MusicXML | correct: two parts share a note | an error, to be quantised away | correct, notated as grace notes |
| Functional accompaniment | practice tracks, choir parts | correct; each part needs its note | harmless | merge to one attack |
| Arrangement material | re-voicing, orchestration | correct; it is voicing information | irrelevant | a detail to keep or drop by taste |

**Design rule.** The repair system must know the objective, or ask once per project. It should label a
hypothesis as an *event change*, such as deleting a note-on, or an *interpretation change*, such as "these two
notes are one part's note doubled". It should never resolve an objective-dependent disagreement silently. E1
already takes the score-like position that identical unisons stay separate notes.

### Expressive timing versus error, and when to abstain

- **Measured fact:** every retime proposed by any method on synth4 was wrong. The design jitter (10 ms) was below
  the 50 ms threshold, and the expressive model (15–30 ms melody lead, ±3% tempo warp) was the only systematic
  deviation. Grid retiming (B1-grid) produced thousands of false corrections on clean expressive input.
- **Rule:** retiming is not a repair. It is a *quantisation choice* that belongs to the score objective and to an
  explicit user action. A repair system should only flag attacks that are inconsistent with the same figure
  elsewhere by much more than the piece's own timing spread. It should present those as alignment information,
  not as corrections.
- **Abstain when:**
  - the hypothesis's own evidence group is the only support (pattern-only, harmony-only);
  - audio is absent for kinds that need it (octave, delete of a doubled pitch);
  - the target note is owned by a musician-confirmed track;
  - the difference coincides with a recurring variation, which is a hypothesis the system can test: does the same
    "error" recur in the same place across occurrences?
  - the piece is clean. Show nothing when no hypothesis clears the absolute threshold.

## 2. Error taxonomy

Prevalence comes from V4's measurements where they exist (Basic Pitch on V2's chorale and corpus excerpts, plus
the 11 held-out pieces; additive piano and choir renders). Melodyne relevance is reasoned from how the software
is documented to work, not measured. V4 has no Melodyne material.

| # | Error | How it arises | Seen in V4 Basic Pitch output | Detectable from | V4 repair status | Melodyne relevance (not measured) |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | Spurious notes / overtones (ghost at +12, +19, +24) | harmonic energy read as a separate pitch | most common error: 5,432 spurious notes in dev, 1,882 in held-out | E2 (harmonic explained by a lower note), E3 | **Reliable on synth (audio-assisted); 75% precision on new real pieces** | likely: polyphonic detection makes the same harmonic ambiguity |
| 2 | Missing fundamentals | weak fundamental, strong harmonics | inside "octave" counts | E2 | not separated from octave errors in V4 | likely for low registers |
| 3 | Octave errors | fundamental vs harmonic confusion | 143 dev, 349 held-out | E2 (sub-octave and super-octave salience), E1 weakly | **Reliable on synth (60 / 1); not on Basic Pitch (0 accepted)**; the cause was not diagnosed | likely |
| 4 | Incorrect pitch (semitone) | mistuning, vibrato centre | rare | E2, E1 | not attempted separately; the variant guard protects chromatic neighbours | pitch drift is Melodyne's own domain and is usually corrected in its editor |
| 5 | Missing notes | masking in chords, short notes, soft inner voices | 711 dev, 957 held-out | E1 (expected slot), E2 weakly | **Not trustworthy**: 0.8–4% of pattern inserts correct; audio does not rescue them | likely in dense textures |
| 6 | Split notes (one note → fragments) | amplitude dips, vibrato, beating | 1,480 fragments dev, 910 held-out | E0 (same-pitch gap), E2 | **Works for same-pitch gaps on synth (94%)**; fails for vibrato fragments that differ in pitch | Melodyne's blob segmentation can split as well; its editor has a merge tool |
| 7 | Merged repeated notes | re-attack below onset threshold | 154 dev, 256 held-out | E2 (onset gain), E1 | **Not trustworthy** (split R@P90 ≤ 0.7%) | likely for fast repetitions |
| 8 | Onset jitter / displaced attacks | frame quantisation, soft attacks | > 50 ms displacements become spurious + missing pairs | E1, E2 | **Untested above 50 ms**; below 50 ms "repair" hurts expressive timing | Melodyne exposes timing for manual editing |
| 9 | Release bleed / long tails | reverberation, damper, decay threshold | 1,889 duration errors dev, 2,006 held-out | E2 (energy decay), E3 | **Not trustworthy as a repair**; for separation, handle overlap *in the separator* (+0.17–0.38 link F1) | likely |
| 10 | Incorrect durations (short) | decay threshold, legato | (in #9) | E2 | as above | likely |
| 11 | Duplicate events | two detectors fire, or the notation doubles | held-out families only (synthetic) | E0, but confounded with notated doublings | **Unsafe to auto-repair** (§6 of results); objective-dependent | Melodyne note blobs are unique per pitch, so less likely |
| 12 | Sustain pedal effects | pedal extends notes past the key release | not modelled (no pedal in renders) | E2, E3, controller data if present | not tested | n/a in audio-to-notes; MIDI has no pedal information unless inferred |
| 13 | Vibrato or bend as separate notes | pitch modulation crossing a semitone | held-out family (vibrato .3) | E2 (continuous f0), E0 (alternating neighbours) | **Not repaired**: merge needs a cross-pitch rule | Melodyne represents vibrato inside one blob, so it is less likely to fragment |
| 14 | Dense chord omissions | masking | held-out family (chord_omission .3) | E1, E2 weakly | **Not repaired** (inserts) | likely |
| 15 | Percussive transients | attack noise read as short notes | held-out family (transient .05) | E2 (no harmonic support), E0 (very short) | **Audio-assisted delete works** on synth (part of the 77% held-out-family recall) | possible |
| 16 | Overlapping instruments | same pitch region from two sources | not modelled | E3, E2 timbre | not tested | inherent limit of single-stream export |

**Serialization and round-trip defects are separate from transcription errors.** Examples:

- tick rounding;
- zero-length notes;
- overlapping same-pitch notes collapsed by the sequencer rule;
- channel or program loss;
- controller loss on part export, which E1 documents.

These are deterministic and should be fixed or flagged at import and export, never by a probabilistic repair
system. V2's renderer already enforces the one-sounding-note-per-pitch rule. The repository's export verifier
covers the round trip.

## 3. Taxonomy mapped to the MIDI Degradation Toolkit

MDTK's eight degradations (McLeod, Owers & Yoshii 2020, verified from the paper) are `pitch_shift`,
`onset_shift`, `offset_shift`, `time_shift`, `add_note`, `remove_note`, `split_note` and `join_notes`. They map
onto rows 4/3, 8, 9/10, 8, 1/11/15, 5/14, 6 and 7 respectively.

MDTK has no category for:

- harmonic-related insertions as opposed to random ones (#1);
- octave errors as distinct from arbitrary pitch shifts (#3);
- notated doublings;
- vibrato fragments (#13);
- objective-dependent cases.

This matters for evaluation. Random insertions are much easier to reject than overtone insertions, which sit at
consonant intervals. A detector tuned on MDTK-style random corruption would be over-confident on real
transcriptions. V4's design families inject overtone-shaped insertions for this reason.
