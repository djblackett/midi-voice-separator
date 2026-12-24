# Specification: correction diagnostics

Status: **specified, not built**. Deferred from H1 on 2026-12-23. A prerequisite for H3.

## Question

Which errors does a musician actually correct in real transcriptions, and how often? The anomaly
research ranked suspicious notes on artificially damaged scores. Before H3 ranks anything, it needs to
know whether real Melodyne errors are mostly semitones, octaves, missing notes or timing.

## Why it is not in H1

- Counting commands gives wrong answers. An edit undone, a transposition done in three key presses or
  a melody rewritten on purpose are not three corrections.
- The useful record is the difference between the imported notes and the finished ones. That needs a
  moment the musician calls finished, which the application does not have.
- It needs its own consent text, export format and review. H1 is usable without it.

## Design

**Compare states, do not log actions.** The document already keeps the imported notes unchanged and the
edits as a sparse layer (`src/domain/midi/noteEdits.ts`), with stable note ids. A summary can therefore
be computed at any time from a saved session. No event log, no timing of the person, no background work.

A pure function `summarizeCorrections(imported, current, ownership)` returns counts per part and in
total. Each imported note falls into the first class that fits, and secondary changes are counted beside
it.

| Class         | Rule                                                          |
| ------------- | ------------------------------------------------------------- |
| Deleted       | The id no longer exists and no split descends from it         |
| Drawn         | An id created by drawing or pasting                           |
| Split, joined | Descends from an imported note through split or join          |
| Semitone      | Pitch differs by exactly 1                                    |
| Octave        | Pitch differs by a multiple of 12                             |
| Other pitch   | Any other pitch difference, with the interval kept            |
| Onset         | Start differs by more than 1 tick, with the distance in beats |
| Duration      | Length differs by more than 1 tick, with the ratio            |
| Unchanged     | None of the above                                             |

- **Ownership is separate.** Giving a note to a track, moving it or unassigning it is reported in its
  own table and never counts as a correction.
- A whole-part transposition (90% or more of a part's notes moved by one interval) is reported once as
  such and not as many errors.
- Split and join need a record of descent. Today the created ids do not say where they came from. This
  is the only change to the document model, an optional field on a created note.

**Observed is not confirmed.** Every count is labelled an _observed edit_. The musician can say for a
part, once, when they choose to: "these were transcription errors", "this was my arrangement", or
nothing. Unlabelled edits stay unlabelled and are never treated as errors by default. H1's intentional
marks are reported too: they are the only direct evidence of chromatic notes that are correct.

**Local and asked for.** One command, **Summarize corrections…**, in the command palette. It opens a
panel with the tables and a **Save summary…** button that writes a JSON file to a place the musician
picks. Nothing is written otherwise, nothing is sent, and the application never prompts.

The file holds counts, intervals and distances, the application version and a format number. It holds no
file names, track names, note ids, pitches in sequence or absolute times, so the music cannot be rebuilt
from it.

## Acceptance

- Unit tests over seeded random edit sessions compare the summary with a separately written model,
  including undo, split, join, re-created ids and whole-part transposition.
- An unedited import summarizes to zero, and so does an import whose edits were all undone.
- Moving every note between tracks reports no correction.
- The saved file contains none of the forbidden fields.
- 20,000 notes summarize in under 100 ms.

## What H3 would take from it

The mix of error classes from several finished reconstructions, to replace the artificial damage in the
research, and a baseline rate of intentional chromatic notes. Three to five pieces will show which
classes matter. They will not support a trained model.
