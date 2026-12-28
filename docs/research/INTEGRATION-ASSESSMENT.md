# Research tools: what could go into the application

Assessed on 2026-12-28 for the musical tool integration. For each prototype: what runs, what was
shown, and what a safe version in the application needs. The state of the application itself is in
the [capability inventory](../capability-inventory.md).

## Summary

| Work                                                                      | Decision                                                                                                           |
| ------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| [Harmonic anomaly](harmonic-anomaly-research/), repetition evidence       | **Integrated as an experiment**, reduced to a statement of fact: "a semitone off in 3 other places"                |
| Harmonic anomaly, full ranking of notes                                   | Not integrated. Below chance on real transcription errors                                                          |
| [Symbolic engine](symbolic-music-engine-research/), scale steps           | **Integrated as an experiment**, written anew for declared keys                                                    |
| Symbolic engine, claim store, revoicing, clarification                    | Not integrated. They need layers the application does not have                                                     |
| [Repair V4](external-investigation-v4/)                                   | Not integrated. Tuned to one transcriber; Python; unclear data licence                                             |
| [Acoustic refinement V2](transcription-refinement-research/v2/)           | Not integrated. W4 supplies the aligned recording it needs; the Python pipeline and its evidence do not carry over |
| [Exact path cover](../structure-aware-separation/path-cover.md) (M5B, T2) | Stays an offline control                                                                                           |
| [Audio graph](audio-graph-research/)                                      | Out of scope: playback, not musical knowledge                                                                      |

## Harmonic anomaly research

- **Runs:** the Rust reference crate, standard library only. Its 10 tests passed on this machine from
  a copy outside the repository (inside it, Cargo refuses a crate that is not in the workspace).
- **Shown:** on held-out music with injected semitone errors, average precision 0.531 for the
  scorecard against 0.106 for "outside the key". Repetition was the strongest evidence.
- **Not shown:** on real errors of an automatic transcriber the ranking scored AUC 0.41 and 0.43,
  worse than chance. It was never tried on Melodyne output or by a musician.
- **Notes and ids:** onset, duration and pitch are enough. Findings refer to positions, which map to
  note ids directly.
- **Guarantees:** deterministic, changes nothing, "keep" always comes first.
- **Integrated:** `repeat_compare.rs` keeps the votes at the same pitch or an octave away and drops
  points, transposed votes and every harmony rule. Differences from the reference: integer ticks,
  doubled notes vote once, a neighbour that also sounds here does not count, a limit of 30,000 notes,
  and cancellation. Its input order does not matter.
- **For the full ranking, first:** an error profile from the target transcriber (the package's own
  condition). The [tool record](../musical-tools.md#evaluating-the-tools-on-real-music) can collect
  it: every **Keep** and **Change** on real files shows how often a difference is an error. Then
  measure the ranking on those notes before any interface is built.

## Symbolic engine

- **Runs:** the prototype with its own validation: 979 proposals, no broken invariant, exact undo.
- **Shown:** diatonic transposition reverses exactly when alterations are kept (372 of 372), not when
  notes snap to the scale. Revoicing satisfied 15 of 32 requests.
- **Not shown:** any use by musicians.
- **Integrated:** moving a selection by steps of the declared key (`scaleSteps.ts`). The application
  stores pitches, not spellings, so a note outside the scale can land on a scale note and then does
  not return exactly by moving back. Undo always does.
- **For the rest:** clarification needs a separate score-time layer beside played time; revoicing
  needs chords the musician has confirmed. Neither helps extraction, so both can wait.

## Transcription repair V4

- **Runs:** in Python with pinned packages, on the output of one open transcriber.
- **Shown:** gains on that transcriber's typical errors. Differences between repeats were often
  written variations.
- **Needs:** proposals as sparse note edits (the application has these), a port to Rust, and an error
  profile for the musician's own transcriber. The licence of part of its test data is unclear, so
  none of it may enter this repository.

## Acoustic refinement V1 and V2

- **Runs:** in Python on rendered and public recordings.
- **Not shown:** Melodyne material and listening trials. Its negative results are documented.
- **Now easier:** W4 aligns a recording with the notes and computes attacks (`recordingAnalysis.ts`).
  _Smallest useful step:_ show, for a selected note, whether the recording has an attack near its
  start, as evidence without a verdict. That is one lookup in data that already exists.

## Exact path cover (M5B) and timing-consistent cover (T2)

- **Runs:** as Rust examples in `crates/voice-engine`, up to 8,192 notes.
- **Shown:** the exact optimum of an additive cost, and how far the production separator is from it.
- **Not shown:** that the optimum sounds more like the parts. A long rest still loses a part's
  identity, which is the error that costs a musician most.
- **Safe interface, if wanted:** a second engine for "Continuing a track", with the tracks fixed as
  now, compared through the tool record. The solver has no fixed notes yet; that is the work.

## Prioritized plan

1. **Use the integrated tools on real transcriptions and rate them.** Everything below depends on it.
2. **Longer and interrupted figures** in the M3 recogniser: start new chains where other parts
   interfere, and allow statements longer than 12 notes. The evidence so far: a six-note motif in a
   four-part mixture on one channel is not found at all, and is found once its part is analysed alone.
3. **Compare a separator run with the tracks**: list notes the run would place in another track.
   Reuses `disagreementMap.ts`; advisory only.
4. **Attack evidence for a selected note** from the attached recording.
5. **Ranking suspicious notes**, only if the record shows that differences between repeats are
   usually errors.
