# Reproducing the experiments

Everything ran on one 4-core CPU machine, no GPU, on 20 December 2026. Total compute was a few CPU-hours.

## 1. Environments

```bash
uv venv -p 3.11 venv && source venv/bin/activate && uv pip install -r requirements.txt
uv venv -p 3.11 venv-tk && source venv-tk/bin/activate && uv pip install -r requirements-transkun.txt
```

**Set one BLAS thread per process** (`OPENBLAS_NUM_THREADS=1`; every script does this itself). With the
default thread count and several processes running, the NMF loops ran about 60 times slower.

## 2. Data

`TR_DATA` (default `./data`) must contain:

- `maestro/maestro-v3.0.0.csv` from `https://storage.googleapis.com/magentadata/datasets/maestro/v3.0.0/maestro-v3.0.0.csv`
  and the 8 performances in `manifests/maestro_performances.tsv` (MIDI + WAV), extracted from the official
  zip by HTTP range requests (`experiments/fetch_maestro.py`, which also writes `maestro/manifest.tsv`).
  Licence: CC BY-NC-SA 4.0 (research use).
- `salamander/` with `<name>v4.flac`, `<name>v8.flac`, `<name>v12.flac` for the 30 names in
  `manifests/salamander_samples.txt`, from `https://raw.githubusercontent.com/sfzinstruments/SalamanderGrandPiano/master/Samples/`.
  Licence: CC BY 3.0.

No audio or MIDI from these datasets is redistributed in this repository, apart from a few derived
8-second WAV examples in `results/residual/audio_examples/` (renders of MAESTRO MIDI with Salamander
samples; CC BY-NC-SA 4.0 and CC BY 3.0 apply).

## 3. Order of runs (from `experiments/`)

| Step | Command | Output | Time on this machine |
|---|---|---|---|
| 1 | `python -I prep.py` | `cache/passages.pkl`: 16 excerpts, Basic Pitch on whole pieces and passages, Salamander renders | ~15 min |
| 2 | `venv-tk/bin/python -I run_transkun.py CACHE` | `cache/transkun.json` | ~20 min |
| 3 | `python -I err_stats.py` | error mix of each engine | 1 min |
| 4 | `python -I refine.py bp`, `... tk`, `... corrupt`, `... corrupt_syn` (parallel) | `cache/feat_*.pkl` | ~10 min each |
| 5 | `venv-tk/bin/python -I degrade.py CACHE`; then `python -I refine_degraded.py` | Transkun on degraded audio; `feat_tkdeg_*.pkl` | ~30 min |
| 6 | `python -I analyze.py` (edit the source list in `main` to include `tkdeg_reverb`, `tkdeg_phone`) | `results/refine/refine_results.{json,md}`, `cache/probs_*.pkl` | ~5 min |
| 7 | `python -I coefs.py`, `python -I transfer.py`, `python -I effort.py` | coefficients, transfer, effort | 2 min |
| 8 | `python -I harmonic.py`, then `python -I plot_harmonic.py` | `results/harmonic/` | ~60 min |
| 9 | `python -I residual.py` | `results/residual/` | ~15 min |
| 10 | `python -I hallucination.py`, then `python -I hallucination_eval.py` | `results/hallucination/` | ~20 min |
| 11 | `python -I budget.py rows <pids>` (4 parallel workers), `python -I budget.py iters`, then `python -I budget.py` | `results/budget/budget_results.json` | ~60 min |

Random seeds are fixed in each script. Basic Pitch and Transkun are deterministic on CPU in our runs.
Leave-one-piece-out folds are by MAESTRO performance (8 folds).

## 4. Known deviations

- The corruption seed uses the passage's piece index and letter (`refine.corrupt`).
- `bp_crops.pkl` was written concurrently by three processes; entries are recomputed when missing, so
  this affected only run time.
- The compute-budget experiment's iteration ablation used 4 excerpts (one per piece for pieces 0, 2, 4,
  6) and 3 iteration settings to save time.
