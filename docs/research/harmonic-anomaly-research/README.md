# Context-aware harmonic anomaly detection in imperfect MIDI transcriptions

Research package, 23 December 2026. Start with [01-executive-summary.md](01-executive-summary.md).

**Read against** `djblackett/midi-voice-separator`, branch `feat/w3-1-reconstruction-refinements`, commit `947e3e1` (22 December 2026). The repository was only read. The app was not run.

## Contents

| File | Holds |
|---|---|
| [01-executive-summary](01-executive-summary.md) | findings, priorities |
| [02-literature-review](02-literature-review.md) | sources, what each supports, how deeply each was read |
| [03-algorithm-comparison](03-algorithm-comparison.md) | eleven families compared, with measurements |
| [04-taxonomy](04-taxonomy.md) | kinds of errors, kinds of evidence, what notes alone can decide |
| [05-architecture](05-architecture.md) | recommended design, tonal modes, existing capabilities checked in code |
| [06-data-structures-and-pseudocode](06-data-structures-and-pseudocode.md) | types, scoring functions, algorithms |
| [07-musical-examples](07-musical-examples.md) | worked examples, E Phrygian first |
| [08-fixtures](08-fixtures.md) | format and use of the 25 test passages |
| [09-datasets](09-datasets.md) | datasets, licences, limits |
| [10-validation-protocol](10-validation-protocol.md) | experiments run, protocol for the next ones |
| [11-interface](11-interface.md) | what the musician sees and does |
| [12-roadmap](12-roadmap.md) | milestones with entry and exit conditions |
| [13-limitations](13-limitations.md) | limits, open questions, what only Dave can supply |
| [REPRODUCE](REPRODUCE.md) | how to rerun everything |
| `reference/` | Rust crate `note-context`, standard library only, 10 tests |
| `fixtures/` | 25 original passages as `.tsv` and `.mid`, labels in `manifest.json` |
| `tools/` | `error_profile.py` (raw against corrected) with its test, fixture generator and runner |
| `experiments/` | the Python used for the measurements |
| `results/injected/`, `results/natural/`, `results/harmony/` | raw numbers. Injected and natural errors are never mixed. |

## Instructions for coding agents

1. **The repository's own documents win.** `docs/research/DEVELOPMENT-ROADMAP.md` puts W1 to W6 first and pauses automation until W6. Milestone 1 here is a manual aid and fits W5. So does milestone 2, which shows repeats of a passage the musician selected. Milestones 3 and later need Dave's decision to resume automation.
2. **Do not start milestone 4 before the error profile exists** (milestone 0). If Dave's semitone share is below 5 %, the review list has nothing to find.
3. **Hard rules.** Never change a note without an explicit action. *Keep* is always the first choice. Scores are points, never probabilities or percentages. A flagged note is "worth checking", never "wrong". Marking a note as intentional silences it for good and survives a save.
4. **Tests to carry over.** Port `reference/tests/fixtures.rs`. The most important one is `twins_get_identical_answers`: if two passages with the same notes get different answers, something is leaking.
5. **Do not raise the claims.** Numbers from `results/injected` say nothing about real transcriptions. Quote them with the words "injected semitone errors".
6. **Reuse, do not duplicate.** Sparse edits, the review queue, ownership, stale-proposal checks, seeded patterns and selection audition already exist. [Chapter 5](05-architecture.md) says where.
7. **Licences.** The datasets are non-commercial. Do not add them, or tables learned from them, to the repository. The scorecard's harmony tables were set by hand for this reason; its weights were chosen by looking at development results ([chapter 9](09-datasets.md)).
8. **Reference code is a specification, not a drop-in.** It uses `f64` quarters and recomputes everything. The engine uses integer ticks and needs work limits and cancellation.

## How this relates to the earlier packages

| Earlier finding | Here |
|---|---|
| Symbolic plausibility was at chance (AUC 0.48) for telling a missed note from one never played | **Confirmed and sharpened** for false notes: 0.41 and 0.43, below chance |
| Simultaneous octaves are ambiguous even with audio (AUC ≤ 0.72) | Not retested. Here octave errors are also invisible to harmony. |
| Musician-asserted keys raised composed-query precision from 37 % to 61 %, and to 85 % with alternatives | **Limited**: that holds for queries that compare functions. For finding wrong notes and naming chords a declared key added almost nothing, except when one note name is wrong throughout. |
| Exact harmony recall 51 to 64 % | **Consistent**: the current engine named the root correctly on 54 % of held-out time |
| Thresholds do not transfer between sources | **Confirmed**, also between error rates on the same music |
| Melodyne's error rate has never been measured | **Still true.** `tools/error_profile.py` is the tool for it. |
