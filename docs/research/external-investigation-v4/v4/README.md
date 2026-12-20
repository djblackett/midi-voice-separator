# MIDI Voice Separator — Research Investigation V4: intelligent repair of audio-derived MIDI

2026-12-20.

- **Basis:** `EXAMPLE_USER/midi-voice-separator`, read-only, at `feat/e1-interactive-part-extraction` `ad856d3` and
  `feat/t2-timing-consistent-cover` `c3e2167`.
- **Cumulative:** builds on [V1](../README.md), [V2](../v2/README.md) and [V3](../v3/README.md), which are archived
  unchanged. V4's own deliverables are everything in this folder.

**Primary contribution.** A repair-*hypothesis* and *verification* system, not a new pattern-retrieval engine.
Repairs are proposed, checked against evidence independent of the pattern match, and offered as suggestions in a
non-destructive layer that never overrides a musician's own track assignments.

| # | Document | Brief deliverable |
| --- | --- | --- |
| 01 | [Executive summary](01-executive-summary.md) | 1 |
| 02 | [Error taxonomy and identifiability](02-error-taxonomy-and-identifiability.md) | 2 (brief §1–2) |
| 03 | [Annotated literature review](03-literature-review.md), [source links](03b-sources.md) | 3 |
| 04 | [Methodology](04-methodology.md) | 4 (brief §7–8) |
| 05 | [Results: baselines, Experiments 1–4, costs, abstention](05-results.md) | 6 (brief §4–6, 8) |
| 06 | [Algorithm recommendations](06-algorithm-recommendations.md) | 9 |
| 07 | [Non-destructive repair architecture](07-repair-architecture.md) | 10 (brief §9) |
| 08 | [Repository integration and staged roadmap](08-roadmap-and-milestones.md) | 11 (brief §10) |
| 09 | [Negative results, limitations, open questions](09-negative-results-and-open-questions.md) | 12 |
| 10 | [Coding-agent handoff: R1](10-coding-agent-handoff.md) | 13 |
| 11 | [Error examples and visualisations](11-error-examples.md) | 8 |
| — | [REPRODUCE.md](REPRODUCE.md), [requirements.txt](requirements.txt), [manifests/](manifests/), [results/](results/), [figures/](figures/) | 5–7 |

## Code

[`experiments/`](experiments/) contains the following, all CPU-only Python using numpy and scipy:

| Area | Files |
| --- | --- |
| Generation | `prepare_heldout.py`, `synth4.py`, `v4lib.py`, `detectors.py`, `pattern.py`, `evidence.py`, `gen_hyps.py` |
| Analysis | `analyze.py`, `exp2.py`, `downstream.py`, `summ_downstream.py`, `sep_overlap.py`, `cost.py`, `r1_parity.py` |
| Presentation | `examples.py`, `figures.py` |

## Executed

- Baselines B1–B8.
- Consensus and confirmed pattern repair, with and without guards.
- Seven evidence variants, evaluated by dev cross-validation and once on sealed held-out material.
- Experiment 2: double counting, guards, relatedness versus error.
- Experiment 3: downstream effects on export, QBE, correspondence, separation and repair debt, plus the overlap
  diagnostic.
- Experiment 4: audio versus symbolic at matched precision, and cost.
- Asymmetric costs and the abstaining queue.
- R1 parity.

## Not executed

- Any human study.
- Any Melodyne material (all real transcription evidence is Basic Pitch).
- Any Rust implementation.
- Any change, commit, push or deployment to the repository.
- Full retranscription timing.
- Per-project recalibration simulation.

## Boundaries kept

- JKU-PDD and V2/V3 synthetic material are development material only, never confirmation.
- No JKU-PDD data is included. The V4 archive also leaves out V3's `results/q4/jku_basicpitch_transcriptions.jsonl.gz`
  (Basic Pitch notes of audio rendered from JKU-PDD encodings, reference notes already removed). It is derived from
  the mirror whose licence is unclear, so it stays out until permission is established. It remains in the shared
  project folder and in the earlier V3 archive.
- The held-out pieces avoid the repository's reserved families (Corelli, Ciconia, Lusitano, Clara Schumann, Joplin)
  and the trecento collection.
- The design was frozen by checksum before the single held-out run ([manifests/frozen-design.sha256](manifests/frozen-design.sha256)).
