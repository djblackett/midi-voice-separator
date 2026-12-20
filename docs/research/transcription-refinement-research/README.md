# Interactive acoustic–symbolic transcription refinement: research repository

Research date 20 December 2026. A skeptical investigation of whether local acoustic analysis, guided by
an imperfect MIDI transcription, musical structure and a musician's constraints, can recover what
automatic transcription misses, and which version of such a workbench, if any, is worth building.

This repository is deliberately **separate from the earlier MIDI research** in this project folder
(the voice-separation programme V1–V4 in `../midi-voice-research/`, the symbolic engine research and the
two commercial studies). It builds on their conclusions where relevant and links to them; relative links
of the form `../…` work only inside the project folder, not inside the zip.

**Start here:** [01 Executive summary](01-executive-summary.md) → [20 Final recommendation](20-final-recommendation.md).

## Deliverables (brief §17)

| # | Deliverable | File |
|---|---|---|
| 1 | Executive summary and principal findings | [01-executive-summary.md](01-executive-summary.md) |
| 2 | Academic literature review | [02-literature-review.md](02-literature-review.md) |
| 3 | Annotated bibliography (verified links) | [03-annotated-bibliography.md](03-annotated-bibliography.md), [data/bibliography.csv](data/bibliography.csv) |
| 4 | Algorithm comparison matrix (+ formulation, pseudocode) | [04-algorithm-comparison.md](04-algorithm-comparison.md), [data/algorithm_matrix.csv](data/algorithm_matrix.csv) |
| 5 | Harmonic ambiguity investigation | [05-harmonic-ambiguity.md](05-harmonic-ambiguity.md) |
| 6 | Missing-note and residual-analysis investigation | [06-missing-notes-and-residuals.md](06-missing-notes-and-residuals.md) |
| 7 | Localized computational analysis investigation | [07-localized-computation.md](07-localized-computation.md) |
| 8 | Human-in-the-loop inference investigation | [08-human-in-the-loop.md](08-human-in-the-loop.md) |
| 9 | Acoustic–symbolic integration proposal | [09-acoustic-symbolic-integration.md](09-acoustic-symbolic-integration.md) |
| 10 | Competitive landscape and feature comparison | [10-competitive-landscape.md](10-competitive-landscape.md), [data/competitor_features.csv](data/competitor_features.csv) |
| 11 | Open-source dependency and licensing inventory | [11-dependencies-and-licensing.md](11-dependencies-and-licensing.md), [data/dependencies.csv](data/dependencies.csv) |
| 12 | Dataset and evaluation protocol | [12-datasets-and-evaluation-protocol.md](12-datasets-and-evaluation-protocol.md), [data/datasets.csv](data/datasets.csv) |
| 13 | Experimental benchmark designs | [13-benchmark-designs.md](13-benchmark-designs.md), [data/benchmarks.json](data/benchmarks.json) |
| 14 | Proposed system architecture | [14-system-architecture.md](14-system-architecture.md) |
| 15 | Incremental implementation roadmap | [15-implementation-roadmap.md](15-implementation-roadmap.md) |
| 16 | Commercial feasibility assessment | [16-commercial-assessment.md](16-commercial-assessment.md) |
| 17 | Technical risk register | [17-risk-register.md](17-risk-register.md), [data/risks.csv](data/risks.csv) |
| 18 | Research gaps and unresolved questions | [18-research-gaps.md](18-research-gaps.md) |
| 19 | Prioritized proof-of-concept experiments | [19-proof-of-concept-experiments.md](19-proof-of-concept-experiments.md) |
| 20 | Final recommendation (answers to the 12 questions of §18) | [20-final-recommendation.md](20-final-recommendation.md) |

## Experiments and results

| Folder | Contents |
|---|---|
| [experiments/](experiments/) | All code. `trlib.py` (audio, Salamander rendering, MIDI-informed NMF, candidates, metrics), `refine.py` + `analyze.py` (refinement conditions 1–8), `harmonic.py`, `residual.py`, `hallucination.py`, `budget.py`, `effort.py`, `transfer.py`, `degrade.py`, `run_transkun.py`, `prep.py`, `fetch_maestro.py` |
| [results/refine/](results/refine/) | `refine_results.{json,md}` (all conditions, classifiers, calibration, human constraints, review queue), `coefficients.json`, `transfer.json`, `effort_simulation.json` |
| [results/harmonic/](results/harmonic/) | `auc_table.{json,csv}`, `trials.json`, `tilt_inharmonicity.json`, `auc_harmonic.png` |
| [results/residual/](results/residual/) | `residual_results.json`, `audio_examples/` (8 s WAVs: each residual and the true deleted notes) |
| [results/hallucination/](results/hallucination/) | planted-note acceptance under four policies |
| [results/budget/](results/budget/) | iterations vs AUC and time; joint search vs independent decisions |
| [manifests/](manifests/) | the 16 MAESTRO excerpts, the 8 performances, the Salamander samples |
| [REPRODUCE.md](REPRODUCE.md), [requirements.txt](requirements.txt), [requirements-transkun.txt](requirements-transkun.txt) | environments and run order |

## Conventions

- **Evidence labels:** literature marked **[read]**, **[checked]** or **[memory]** (see
  [02](02-literature-review.md)); claims marked *established*, *experimental* or *speculative*;
  competitor features marked *doc*, *press*, *prior study* or *tested*.
- **Metrics:** note onset within 50 ms and exact pitch, one-to-one; leave-one-piece-out cross-validation
  for every learned component; damage (correct notes lost, new false notes) reported beside gains.
- **Inputs to refinement:** Basic Pitch 0.4.0 and Transkun 2.0.1 on real MAESTRO audio, controlled
  corruptions modelled on Basic Pitch's measured errors (real and rendered audio), Transkun on degraded
  audio. **No Melodyne output was available**; nothing here transfers to Melodyne without testing.

## Licences and data

Code in `experiments/` is written for this project (no licence chosen; the project owner's decision). MAESTRO v3
(CC BY-NC-SA 4.0) and the Salamander Grand Piano v3 samples (CC BY 3.0, Alexander Holm) were downloaded
from their official hosts for research use and are not redistributed, apart from short derived examples
in `results/residual/audio_examples/`. Zenodo-hosted resources (GuitarSet, Kong et al.'s weights) were not
reachable from this environment. Nothing was purchased, no account was created, no one was contacted, and
The project owner's repository was not read or changed.
