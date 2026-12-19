# Evaluation beyond clean scores

The primary task is to reconstruct editable melodic streams and functional parts in
general polyphonic MIDI, particularly output from audio transcription systems such as
Melodyne. [M1.5](real-music.md) measures only encoded part identity on score data.
Independent compositions help test the detectors outside their synthetic grammar.
They supply no listening judgements or evidence about actual transcription quality.

## Clocks and observations

Assume stable tempo or a supplied map aligned to the performance. Record PPQ, tempo
and meter changes, pickup, beat-map source and known alignment errors. Measure elapsed
time by integrating microseconds per quarter between consecutive tempo changes.
For example, 480 ticks at 480 PPQ last 500 ms at 120 BPM and 750 ms at 80 BPM.
Musical distance stays one quarter in either case. Derive beat phase and grouping
from meter separately. Test notes spanning tempo changes and changes away from attacks.

The [parser test](../../crates/voice-engine/src/midi/parser.rs)
`conductor_tempo_changes_preserve_beat_relative_analysis` checks a format-1
conductor map at ticks 0, 840 and 2760, a spanning note, M2 events and quarter distances,
M3 output and full M4 analysis against the steady version. The
[playback tests](../../src/domain/midi/tempoMap.test.ts) check seconds conversion
and inversion. This covers explicit metrical maps. A map embedded in an inaccurate
transcription still needs review. The legacy gap penalty remains tick-based.

Keep raw attacks and releases immutable. A future rhythmic interpretation can attach
several possible grid positions, durations and signed timing residuals to each event,
with a free or unknown option. Evaluate those hypotheses separately from observed
time. Never silently snap, truncate sustain or edit the source on analysis or export.
Compare key-up and sounding-end conventions separately where sustain information
is available. Automatic tempo, beat and meter tracking and unmapped rubato come later.

## Sampling order and labels

1. **Paired audio.** Start with rights-cleared originals with separate parts and stems.
   Sample melody with chordal backing, bass and inner lines, imitative counterpoint,
   changing density, repeated riffs and exposed rests. Record score, renderer,
   soundbank and mix rights separately. Hash local audio, render settings, sample rate,
   stems, tempo map and transcriber version, settings and postprocessing. Run clean
   symbolic, rendered and retranscribed versions in one work family. Test multiple
   timbres and overlapping registers. Keep originals and stems hidden from inference.
2. **Field transcriptions.** Obtain consent and separate permission for recordings,
   transcriptions and annotations. Include mixed instruments, keyboard sustain and
   transcription artifacts. Ask two independent musicians for alternative lines and
   parts under a specific listening or editing brief. Distinguish what the audio
   reveals from what MIDI alone can support. Keep undecidable identities and report
   agreement, ties, coverage, correction effort and readiness. A proprietary transcriber
   may produce local inputs offline in advance. Never require its installation in CI.
3. **Mapped performances.** Collect aligned expressive takes with supplied beats.
   Check map residuals against manually marked beats. Compare raw performance, score
   and inferred rhythm on matched events, stratifying legato and pedal. Retain naturally
   changing voice counts and rests. Separate boundary errors from alignment errors.
4. **Controlled perturbations.** Run the matrix below on known originals and check
   that artificial error distributions resemble observed ones before generalizing.
5. **Notation and channel controls.** Keep M1.5 and M1. Obtain separately cleared tracker
   originals for channel recovery, tagging stolen channels, echoes and multiplexing.
   Hardware channels, engraved voices, perceptual streams and editorial parts can
   legitimately disagree. Score each against its own reference.

## Separating transcription error from separation error

Maintain an external event lineage table from source ID to zero, one or several
observation IDs. Align rendered time using known audio latency and the supplied map.
Propose time-local matches with pitch, onset and end residuals. Compare a strict
one-to-one assignment with an explicit unmatched cost against separately tagged
octave, split and merge hypotheses. Permit many-to-many groups only with aligned
spans and review. Freeze tolerances on development alignments, audit ambiguous near
ties and random accepted matches by ear, and measure alignment agreement separately.
Never optimize correspondence using predicted or reference voice membership.

- Report onset-only and onset-plus-offset note precision/recall/F1, pitch and
  octave errors, duration residuals, deletions, insertions, splits, merges and
  ambiguous or unmatched mass before scoring separation.
- Score separation conditionally on verified one-to-one endpoints. Build both
  chains before masking. Never bridge a missing interior note. Report the retained
  denominator, overlap-infeasible references and their best feasible bounds.
- Separately report end-to-end recovery against **all** original transitions,
  penalizing missing endpoints, along with false predicted links and part coverage.
  Report event-group results and sensitivity to plausible alignments separately.
  A transcriber can inflate conditional F1 by omitting hard notes.

## Proposed perturbation matrix

Use immutable derivatives with a recorded generator version, seed per work and factor,
ordered operation log and latent mapping. Run zero, low and high levels independently,
then pair onset with duration, sustain with merges, and octave errors with insertions.
Run a combined condition and leave-one-factor-out variants at equal severity.
Initial ranges are hypotheses to check against real transcriptions.

| Factor               | Low and high starting levels                                                                  |
| -------------------- | --------------------------------------------------------------------------------------------- |
| Onset                | symmetric bounded jitter of 1/64 and 1/16 quarter, with common chord shifts tested separately |
| Duration             | independent signed 10% and 30% release error, minimum one tick                                |
| Missing and spurious | delete 2% and 8%, independently insert 2% and 8% from nearby pitches and beats                |
| Octave               | shift 1% and 5% by ±12 within MIDI range                                                      |
| Split                | divide 2% and 8% of eligible notes, preserving the parent ID and logging retrigger gaps       |
| Merge                | fuse 2% and 8% of adjacent near-equal pitches, tagging cross-part ambiguity                   |
| Overlap              | extend 5% and 20% across the next attack by up to 1/8 quarter, plus correlated pedal tails    |

Log actual eligible denominators, clipping, FIFO collisions, unisons and infeasible
monophonic spans. Compare sensitivity curves at equal realized error rates. Keep
the zero-error transform identical. No simulated or audio-derived dataset was built
during M1.5.

## What M6 must represent

A chain has a temporal successor relation. A functional part can contain a sustained
bass and changing chords or several simultaneous streams, and the same stream may
change role or pass between parts. Compare grouping chains over intervals, chord
nodes with internal note identity, and overlapping part memberships. Keep a neutral
state and multiple coherent readings. Evaluate both gold streams and proposed streams
to isolate grouping error. None of these designs requires changing the editor DTOs.

Annotate within-time co-membership, continuation across chord changes and rests,
handoffs, role spans and ambiguous boundaries. Report pair precision and recall for
part grouping, duration-weighted role F1, handoff boundary error, unmatched parts,
whole-work part agreement and blinded correction effort. Score complete alternative
readings and required/forbidden links separately. Over-splitting a chord can improve
monophonic metrics while damaging a useful accompaniment part. Reject that trade
without an independent editing benefit. MIDI alone cannot certify instrument identity,
author intent or routing.

## Reservation and confirmation

Reserve **all** Corelli, Ciconia, Lusitano, Clara Schumann and Joplin directories of
the full music21 10.5.2 corpus as a separate future score pilot. Only directory and
extension inventories were checked here. No content was parsed, tuned or scored.
The extraction allowlist excludes them. Do not use these families in development.
A custodian must still clear rights, check relatives, assess label suitability and
exclude duplicates before a single locked evaluation. This small reserve cannot power
a general claim. If an eligibility screen exposes results, retire that material.

For the primary confirmation commission separate unseen audio families, withhold
all takes, excerpts, arrangements, renders, transcriptions and mutations together,
and reserve an independent rating panel. No sealed audio collection is available yet.
Freeze target, eligibility, event protocol, operating point and uncertainty handling
before unsealing. Use the [paired family protocol](evaluation.md) and
[confirmation criteria](roadmap.md). Retire exposed sets permanently to development.
