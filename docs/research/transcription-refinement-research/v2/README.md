# V2 · Targeted hypothesis discovery

Second research round on interactive acoustic–symbolic transcription refinement. It concentrates on V1's open
problem, candidate generation: can targeted, computationally intensive local search find missing notes that no
detector ever proposed? V1 is preserved unchanged one level up ([../README.md](../README.md)).

**Start with [01-executive-summary.md](01-executive-summary.md)**, which answers the brief's twelve questions.
Pre-registered criteria: [success-criteria.md](success-criteria.md).

## Deliverables

| # | Deliverable | File |
|---|---|---|
| 1 | Executive summary and final synthesis | [01-executive-summary.md](01-executive-summary.md) |
| 2 | Audit of the V1 methodology | [02-v1-methodology-audit.md](02-v1-methodology-audit.md) |
| 3 | Targeted hypothesis generation (implementation and results) | [03-targeted-hypothesis-generation.md](03-targeted-hypothesis-generation.md) |
| 4 | Computational-budget experiments | [04-computational-budget.md](04-computational-budget.md) |
| 5 | Stronger acoustic-verifier experiments | [05-stronger-verifier.md](05-stronger-verifier.md) |
| 6 | Independent transcription-engine comparisons | [06-engine-comparison.md](06-engine-comparison.md) |
| 7 | Human-constraint robustness | [07-human-constraints.md](07-human-constraints.md) |
| 8 | Symbolic-guided candidate generation | [08-symbolic-guided-generation.md](08-symbolic-guided-generation.md) |
| 9 | Competing-hypothesis evaluation | [09-competing-hypotheses.md](09-competing-hypotheses.md) |
| 10 | Note-boundary and rhythm experiments | [10-note-boundaries-and-rhythm.md](10-note-boundaries-and-rhythm.md) |
| 11 | Residual and auditioning examples | [11-residual-and-auditioning.md](11-residual-and-auditioning.md), [results/audition/examples/](results/audition/examples/) |
| 12 | Machine-readable benchmark results (and other material) | [12-benchmark-results.md](12-benchmark-results.md), [results/](results/) |
| 13 | Error analyses and negative results | [13-error-analysis-and-negative-results.md](13-error-analysis-and-negative-results.md) |
| 14 | Updated technical feasibility assessment | [14-feasibility-assessment.md](14-feasibility-assessment.md) |
| 15 | Revised, prioritised implementation roadmap | [15-roadmap.md](15-roadmap.md) |
| 16 | Instructions for reproducing all experiments | [16-reproduce.md](16-reproduce.md) |

## Status of the experiments

| Experiment | Status | Notes |
|---|---|---|
| V1 audit (matching, boundaries, offsets, oracle elements, partitions) | completed | |
| 8 additional MAESTRO performances; V1 held-out baseline on them | completed | |
| Targeted search: 6 request kinds, wrong hints, nulls; 3 inputs | completed | 3,670 + 2,732 + 1,460 requests |
| Breadth vs depth: 16 configurations | completed | refitting every cell of a `measure` request extrapolated, not run |
| Stronger verifiers: attack envelopes, durations, resolutions, templates | completed | |
| Stronger verifiers: multiple templates per dynamic, pedal-resonance model, phase/beating | proposed, not done | reasons in [05](05-stronger-verifier.md) |
| Engines: Basic Pitch variants, Transkun, classical NMF | completed | |
| Engines: Kong et al., Onsets and Frames, MT3/YourMT3 | inaccessible | weights on blocked hosts, or non-registry installs needing approval |
| Melodyne comparison | inaccessible here; procedure ready | `experiments/melodyne_compare.py` |
| Human constraints: accurate, imprecise, wrong pitch/range/time, false beliefs, overtone query | completed (simulated hints) | no human participants |
| Symbolic requests: 4 generators, 4 conditions, adversarial unplayed vs missing | completed | adversarial test on synthetic audio only |
| Competing explanations: exhaustive subsets, two objectives, distinct readings | completed | |
| Note boundaries: offsets by pedal state, re-strikes, splits, recovered-note timing | completed | |
| Rhythm interpretation vs notated duration | proposed, not done | no aligned scores in MAESTRO |
| Audition renderings: objective proxies and examples | partially completed | no listening test possible |
| Other material: home-recorded (simulated), sampled, electric (synthetic), plucked (synthetic) | partially completed | real guitar, upright and ensemble datasets unreachable |

## Folders

- [`experiments/`](experiments/): all V2 scripts (and V1's library and pipeline, which they import unchanged).
  `v2lib.py` holds the reusable parts: global preprocessing (`Ctx`), cheap cell evidence, null-hypothesis
  refits (free and attack-constrained), requests and search.
- [`results/`](results/): JSON results per experiment, and audio examples.
- [`manifests/`](manifests/): the 8 new performances and their 16 passages (V1's are in [`../manifests/`](../manifests/)).

## Limits the project owner set, as observed

His repository (EXAMPLE_USER/midi-voice-separator) was not read or changed in V2; no Claude Code or Cowork
sessions were used; nobody was contacted; nothing was bought or signed up for. Datasets and weights used:
MAESTRO v3 (CC BY-NC-SA 4.0, research only), Salamander Grand Piano v3 (CC BY 3.0), Basic Pitch (Apache-2.0),
Transkun 2.0 (MIT; weights in the PyPI package, terms for NC-trained weights unsettled).
