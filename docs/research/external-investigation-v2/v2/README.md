# MIDI Voice Separator — Research Investigation V2

Basis: `EXAMPLE_USER/midi-voice-separator`, branch `feat/m4-5-analysis-lab`, commit `5848df6` (read-only).
V2 targets MIDI transcribed from audio (Melodyne and similar); V1 (clean notated polyphony) is preserved in `../`.

| # | Document |
| --- | --- |
| 01 | [Executive summary](01-executive-summary-v2.md) |
| 02 | [Literature review](02-literature-review-v2.md) |
| 03 | [Annotated bibliography (additions)](03-annotated-bibliography-v2.md) |
| 04 | [Dataset assessment](04-dataset-assessment-v2.md) |
| 05 | [Experiments B, B2, C](05-experiments-v2.md) |
| 06 | [Functional part recovery architecture](06-functional-parts-architecture.md) |
| 07 | [Evaluation methodology](07-evaluation-methodology-v2.md) |
| 08 | [Timing and architectural implications](08-timing-architecture.md) |
| 09 | [Recommendations and roadmap amendments](09-recommendations-and-roadmap-amendments.md) |

- Reproduction: [REPRODUCE.md](REPRODUCE.md) · dependencies: `requirements.txt`, `requirements-expC.txt`,
  `requirements-expC.lock.txt`
- Dataset manifests: `manifests/`
- Raw results and figures: `results/expB/`, `results/expB2/`, `results/expC/`
- Experimental code: `../experiments/expA_real_corpus/`, `../experiments/expB_robustness/`,
  `../experiments/expC_audio_roundtrip/`

Labels throughout: **measured** (this programme), **published**, **inferred**, **untested**.
