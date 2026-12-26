# Reproduce

## Fixtures and reference program (no downloads)

See [chapter 8](08-fixtures.md). Tested with rustc 1.97.0, no dependencies. `notectx review FILE [--declare START:TONIC:NAME] [--grid N] [--min POINTS]` prints one line per note; `notectx bench` prints timings.

## Error profile

`python3 -I tools/error_profile.py RAW.mid CORRECTED.mid --declare E:phrygian --json profile.json`

## Experiments

The scripts in `experiments/` are the ones that produced the numbers, unpolished. They expect a working folder `/home/user/lab` with the datasets under `data/` (commits in `data/versions.csv`), Python 3.13 with numpy, scipy, scikit-learn, pandas, joblib and numba, and for natural errors a Python 3.11 environment with `basic-pitch[onnx]` 0.4.0, librosa and FluidSynth.

| Script | Produces |
|---|---|
| `load.py`, `common.py` | note tables, development and held-out split by corpus |
| `core.py`, `model.py`, `feats.py`, `fit.py`, `tables.py` | harmony model, evidence, fitting |
| `e0_base.py` | `results/harmony/res_e0.json`: how often correct notes leave the key |
| `e1_run.py`, `final.py`, `posthoc.py` | `results/injected/final_held.*`, `posthoc_held.*` |
| `e1s.py`, `group.py`, `e1g.py`, `modes.py` | systematic errors, grouped re-scoring, other collections |
| `e2.py`, `e2m4.py` | chord and key accuracy, prototype and current engine |
| `cand.py` | choice of correction |
| `scorecard.py`, `score2.py`, `score2b.py`, `parity8.py`, `local_edit.py` | the eight rules, match with Rust, reach of an edit |
| `nat_fetch.py`, `render_jobs.py`, `nat_bp.py`, `nat.py`, `nat_eval.py`, `nat_sub.py`, `nat_rules.py`, `profile_nat.py` | natural errors |
| `pop.py` | POP909 |

`results/frozen.sha256` holds checksums of 20 files taken before the held-out run. The first held-out run stopped because two development feature files were missing; they were generated and it was rerun unchanged. **Decided after the first held-out reading:** the eighth rule (chosen on development data, then read once), the predictability limit 2.4, and the natural-error rule checks.

`e2m4.py` needs a build of the repository's harmony module at `947e3e1`. It was compiled unmodified in a scratch folder with a small local stand-in for `serde`; a second copy with a declared key was used for the last rows. Neither is included.
