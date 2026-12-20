# 12 · Machine-readable benchmark results and other material

Every number in the V2 documents comes from one of these files (JSON, written by the scripts named):

| File | Script | Contents |
|---|---|---|
| [`results/audit/audit_v1.json`](results/audit/audit_v1.json) | `audit_v1.py` | matching, onset/offset, boundary re-scoring, per-passage F1, bootstrap intervals, hint realism |
| [`results/audit/v1_on_new_pieces.json`](results/audit/v1_on_new_pieces.json) | `v1_on_new_pieces.py` | V1 pipeline and classifiers (trained on pieces 0–7) on pieces 8–15 |
| [`results/targeted/targeted_results.json`](results/targeted/targeted_results.json) | `v2_targeted.py` | per input source: verifier AUCs, confusable categories, every request kind (all / uncovered / covered / new pieces / null), wrong hints, categories, operating curves, per-performance, costs |
| [`results/targeted/targeted_extra.json`](results/targeted/targeted_extra.json) | `v2_targeted_extra.py` | chance baselines, request-level AUCs, per-fold, V1 vs V2 on the same targets, overtone queries |
| [`results/targeted/verifier_top1_uncovered.json`](results/targeted/verifier_top1_uncovered.json) | inline in [05](05-stronger-verifier.md) | top-1 by verifier variant |
| [`results/budget/budget_v2_results.json`](results/budget/budget_v2_results.json) | `v2_budget.py` | 16 configurations × 2 request kinds |
| [`results/engines/engines_results.json`](results/engines/engines_results.json) | `v2_engines.py` | engine accuracy, coverage, overlap, disagreement flag, adjudication, reliability |
| [`results/symbolic/symbolic_results.json`](results/symbolic/symbolic_results.json) | `v2_symbolic.py` | symbolic requests by generator, conditions, adversarial unplayed vs missing |
| [`results/joint/joint_results.json`](results/joint/joint_results.json) | `v2_joint.py` | objectives A/B/I, tuned parameters, distinct interpretations |
| [`results/boundaries/boundaries_results.json`](results/boundaries/boundaries_results.json) | `v2_boundaries.py` | offsets by pedal state, re-strike scan, split notes, recovered-note timing |
| [`results/audition/audition_results.json`](results/audition/audition_results.json) | `v2_audition.py` | contrast AUCs, misleading rates, SDR |
| [`results/material/material_results.json`](results/material/material_results.json) | `v2_material.py` | other recording conditions and instruments |

Conventions: onset tolerance 50 ms, same MIDI pitch, maximum-cardinality matching (`mir_eval`); offsets, where
reported, use mir_eval's 20%/50 ms rule against pedal-extended sounding ends unless stated; "uncovered" means
not within 50 ms and the same pitch of any V1 candidate for that passage; folds are pieces 0–7 and 8–15, and
every model or threshold that scores a fold was fitted on the other.

## Other material and recording conditions

The brief asked to broaden beyond concert-grand piano. Real guitar (GuitarSet), upright or home piano, and small
ensemble recordings (URMP, Bach10) were not reachable from this environment, so these conditions are partly
synthetic and labelled as such. Models and thresholds were trained on real concert-grand recordings of pieces
0–7 and **not retrained**; the test is on pieces 8–15. All missing notes count here (no V1-coverage split),
Basic Pitch input on each condition's audio.

| Condition | Audio | Basic Pitch F1 | range9 top-1 | range9 recovered (transferred threshold) | null false accepts | attack recovered | attack null false accepts | range9 recovered with threshold re-set on this condition |
|---|---|---|---|---|---|---|---|---|
| Concert grand | real (MAESTRO) | 0.654 | 0.27 | 0.16 | 0.10 | 0.10 | 0.10 | 0.16 |
| Home-recorded piano | real audio, simulated small room, phone band, clipping, noise | 0.593 | 0.29 | 0.13 | 0.04 | 0.08 | 0.04 | 0.15 |
| Sampled piano | Salamander render | 0.722 | 0.44 | 0.29 | 0.05 | 0.20 | 0.08 | 0.30 |
| Electric piano | additive synthesis | 0.719 | 0.56 | 0.35 | 0.05 | 0.31 | 0.08 | 0.40 |
| Plucked string, guitar range | Karplus–Strong synthesis | 0.507 | 0.28 | 0.13 | 0.00 | 0.10 | **0.26** | 0.20 |

About 120–128 missing notes and 70–86 null requests per condition.

Reading: the search works better on clean synthetic instruments, whose notes match the template model, than on
real pianos. That is the opposite of the product need (the real recordings are where users struggle). The
home-recorded degradation cost Basic Pitch 6 points of F1 but did not make targeted search worse in relative
terms. On the plucked synthetic the transferred threshold accepted a note on 26% of null `attack` requests:
calibration does not transfer across instruments, which matters for any non-piano extension.
