# 16 · Reproducing V2

Everything runs on CPU. Times are for 4 cores of the research VM (numpy, one BLAS thread per process).
V2 needs V1's environment and caches first ([../REPRODUCE.md](../REPRODUCE.md)): `venv` (Python 3.11,
Basic Pitch ONNX, librosa, mir_eval, scikit-learn, pandas) and `venv-tk` (Transkun 2.0.1, torch 2.5.1).
Since V1 the `venv` numpy is 2.4 (pulled in by pandas); SciPy 1.13 warns about it but V1's numbers reproduce
exactly ([02](02-v1-methodology-audit.md)).

The V2 scripts are in [`experiments/`](experiments/). In the original research VM
they were copied into the programme's top-level [`../experiments/`](../experiments/) beside V1's library.
For reproduction, copy the entire transcription-refinement archive to a scratch directory, run the V1
pipeline first, then from the scratch programme root copy `v2/experiments/*.py` into `experiments/`
(overwriting the V1 versions of shared modules only in the scratch copy). Run V2 scripts there with
`python -I`; they write intermediate files to `cache/` and outputs to `v2/results/` under that root.
The special `fetch_maestro_v2.py` step is run from `data/maestro` using the script path.

| Step | Command | Writes | Time |
|---|---|---|---|
| 0 | V1 pipeline: `fetch_maestro.py`, `prep.py`, `run_transkun.py` (venv-tk), `refine.py`, `analyze.py` | `cache/passages.pkl`, `cache/feat_*.pkl`, `cache/probs_*.pkl` | see V1 |
| 1 | `audit_v1.py` | `v2/results/audit/audit_v1.json` | 3 min |
| 2 | from `data/maestro`: `python -I ../../experiments/fetch_maestro_v2.py` (8 more test-split performances by HTTP range reads) | `data/maestro/manifest_v2.tsv`, audio and MIDI | 2 min |
| 3 | `prep_v2.py` | `cache/passages_v2.pkl` | 5 min |
| 4 | `run_transkun_v2.py ../cache` (venv-tk) | `cache/transkun_v2.json` | 25 min |
| 5 | `refine_v2.py bp corrupt tk` (V1's unchanged pipeline on the new pieces) | `cache/feat_v2_*.pkl` | 15 min |
| 6 | `v1_on_new_pieces.py` | `v2/results/audit/v1_on_new_pieces.json` | 2 min |
| 7 | `v2_collect.py bp corrupt tk` | `cache/v2/collect_*.pkl` | 60 min |
| 8 | `v2_refits.py bp corrupt` then `v2_refits.py tk` | screening models, completed refits | 30 min |
| 9 | `v2_targeted.py bp corrupt tk`, `v2_targeted_extra.py` | `v2/results/targeted/*.json` | 3 min |
| 10 | `v2_budget.py` | `v2/results/budget/budget_v2_results.json` | 20 min |
| 11 | `v2_symbolic.py` | `v2/results/symbolic/symbolic_results.json` | 15–45 min |
| 12 | `v2_engines.py` | `v2/results/engines/engines_results.json` | 15 min |
| 13 | `v2_joint.py`, `v2_boundaries.py`, `v2_audition.py` | `v2/results/{joint,boundaries,audition}/` | 15 min |
| 14 | `v2_material.py` | `v2/results/material/material_results.json` | 20 min |

Set `NW` to the number of worker processes (default 3). Steps 9–14 need step 8; steps 10–14 need step 9's
`cache/v2/analysis_bp.pkl`. Scripts 11 and 13 write a `cache/v2/done_*.flag` marker when they finish and skip
on a second run; delete the marker to rerun.

**Randomness.** Request sampling and corruptions use fixed seeds per passage; results reproduce exactly given
the same caches. Basic Pitch and Transkun are deterministic on CPU.

**Melodyne.** [`experiments/melodyne_compare.py`](experiments/melodyne_compare.py) has the procedure: `export`
writes the 32 passages as WAV with reference MIDI; after exporting Melodyne's MIDI for each into
`OUTDIR/melodyne/`, `evaluate` reports Melodyne's F1 against Basic Pitch and Transkun, its missing-note rate,
and V2's targeted recovery on Melodyne's misses, with the roadmap's go/no-go rule.

**Licences.** MAESTRO v3 (CC BY-NC-SA 4.0): research use only; audio examples in `results/audition/examples`
are derived from it and carry the same terms. Salamander Grand Piano v3 samples: CC BY 3.0 (Alexander Holm).
Basic Pitch: Apache-2.0. Transkun: MIT (weights shipped in the PyPI package; whether weights trained on NC data
inherit NC terms is unsettled, see V1 doc 11). All V2 code: written for this research, no third-party code copied.
