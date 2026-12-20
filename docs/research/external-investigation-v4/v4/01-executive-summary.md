# V4 · 01 Executive summary

**Question.** Can reliable pattern correspondences, together with other evidence, detect and repair errors in
audio-derived MIDI well enough to help a musician, without silently changing what they decided?

**Short answer.** Only for a narrow set of repairs, only when each repair is checked against evidence that does not
come from the pattern match, and only as suggestions a musician accepts.

- **Repeated passages are good at finding where to look and bad at deciding what is wrong.** At the strongest,
  chance-checked matches, a difference between two occurrences was an error 25–39% of the time.
- **Local audio verification is what made repairs reliable.** It is cheap and CPU-only, and looks at the audio around
  one hypothesis only.
- **New real music broke the calibration.** Notated unison and octave doublings look like transcription artefacts to
  both symbolic and audio checks.

## What was built and run

- **Repair hypotheses** from eight symbolic baselines and from pattern alignment on V3's M5/M5c matchers, used
  unchanged.
- **Two kinds of pattern repair:**
  - consensus across occurrences;
  - repair toward one musician-confirmed occurrence.
- **A verifier per repair kind** that combines three evidence groups:
  - pattern evidence;
  - symbolic context;
  - a local constant-Q audio probe.
- **Material.** Development and a sealed held-out partition. The held-out set includes error families never used in
  design (vibrato fragments, chord omissions, transients, duplicates) and Basic Pitch transcriptions of 11 music21
  pieces never used in V1–V3.
- **The freeze.** The design was frozen by checksum before the held-out run, which was done once.
- **Downstream effects** were measured on export fidelity, QBE retrieval, note correspondence, automatic separation
  and a manual-effort cost model.

Everything is Basic Pitch or synthetic evidence. **There is no Melodyne material in V4.**

## Main findings (held-out unless noted)

| # | Finding | Evidence |
| --- | --- | --- |
| 1 | Pattern support alone never reaches 90% precision for any repair kind, and multiplying match confidence in (double counting) adds nothing | [05](05-results.md) §1, §3 |
| 2 | Relatedness and error are different questions: even at match ≥ 0.9, differences are errors only 25–39% of the time | §2b |
| 3 | One musician-confirmed occurrence doubles pattern-repair precision over consensus (64% vs 28% on synth; 53% vs 9% on Basic Pitch). On clean music it produced 1,938 proposals, all wrong, 377 undoing written variations | §2a |
| 4 | Audio verification makes octave fixes possible (0 → 60 correct / 1 wrong on synth) and roughly doubles reliable ghost and transient deletion | §1, §5 |
| 5 | Inserts, splits, durations and retimes were never trustworthy with any evidence. Every retime undid expressive timing or a written push | §1, §5 |
| 6 | The dev threshold for 90% precision gave 75% on new Basic Pitch pieces and 36% on corrupted real pieces. The cause is notated doublings, 194 unisons in one Beach song alone, which neither symbolic nor audio checks can tell from duplicates | §6 |
| 7 | For exported MIDI, wrong durations cost most (+0.165 onset+offset F1 if fixed perfectly), then spurious notes. Of those, only spurious notes are repairable today | §4 |
| 8 | For automatic separation, small release overlaps matter 4–10 times more than every error category combined. Fix overlap in the separator, not in the notes | §4 |
| 9 | QBE retrieval and note correspondence hardly change with repair; V3's M5c already tolerates these errors | §4 |
| 10 | DAW-style clean-up hurts: Basic Pitch note F1 0.786 → 0.644 and QBE recall 0.94 → 0.65 | §4 |
| 11 | A review queue that shows the top 5 suggestions per piece is 83–100% precise on corrupted material, but it must be allowed to be empty: on clean pieces every suggestion is wrong | §7 |
| 12 | Audio verification costs about 1.2 ms per hypothesis in unoptimised Python, about 1 s per 40 s excerpt | §5 |

## Recommendations

1. **Never modify imported MIDI automatically.** Build a non-destructive repair layer beside voices and E1's
   destination tracks. It holds proposals and decisions by note id, derives the effective notes, and leaves
   musician-owned notes alone ([07](07-repair-architecture.md)).
2. **Smallest useful feature (R1):**
   - a "Suspicious notes" review queue with explained, rejectable suggestions for likely ghosts and same-pitch
     fragments;
   - at most 5 per section, and empty when nothing qualifies;
   - no audio needed;
   - restricted to its three rules, it ran at 86.8% precision on held-out Basic Pitch output
     ([08](08-roadmap-and-milestones.md)).
3. **Next (R2):** attach the source recording, verify locally on the CPU, and add octave fixes and audio-checked
   deletions.
4. **Then (R3):** ask the output objective once (playback, score, parts or arranging) before offering anything to do
   with duplicates or timing.
5. **Do not ship** inserts, splits, duration repair, retiming or default clean-up as repairs.
6. **Calibrate on real recordings** (R5) before quoting precision to users. Show reasons and ranks, not percentages.

## Deliverables

| Brief deliverable | Where |
| --- | --- |
| Executive summary | this file |
| Error taxonomy and identifiability | [02](02-error-taxonomy-and-identifiability.md) |
| Annotated literature review | [03](03-literature-review.md), [03b](03b-sources.md) |
| Methodology | [04](04-methodology.md) |
| Executable prototypes | [experiments/](experiments/) |
| Machine-readable results | [results/](results/) (JSON alongside every table) |
| Reproduction instructions | [REPRODUCE.md](REPRODUCE.md), [requirements.txt](requirements.txt), [manifests/](manifests/) |
| Error examples and visualisations | [11](11-error-examples.md), [figures/](figures/) |
| Algorithm recommendations | [06](06-algorithm-recommendations.md) |
| Proposed architecture | [07](07-repair-architecture.md) |
| Implementation milestones | [08](08-roadmap-and-milestones.md) |
| Negative results and open questions | [09](09-negative-results-and-open-questions.md) |
| Coding-agent handoff | [10](10-coding-agent-handoff.md) |
