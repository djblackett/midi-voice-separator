# Reproducing the V2 experiments

Everything runs offline after installs, on CPU. Times are for a 4-core Linux container.

## 0. Repository build (read-only use)

```sh
git clone https://github.com/EXAMPLE_USER/midi-voice-separator && cd midi-voice-separator
git checkout 5848df626737c5b95e58f4218fc37b0e0561fc99      # feat/m4-5-analysis-lab
cargo build --release --locked --example separation_lab
LAB=$PWD/target/release/examples/separation_lab
```
The experiments only pipe JSON note lists into this example's stdin mode; nothing in the repository is modified.

## 1. Environments

```sh
python3.13 -m venv main && main/bin/pip install -r requirements.txt
python3.11 -m venv bp   && bp/bin/pip install -r requirements-expC.txt
```

## 2. Experiment A / A2 (V1, clean notated polyphony)

```sh
main/bin/python -I experiments/expA_real_corpus/extract.py pieces.jsonl            # ~10 min
main/bin/python -I experiments/expA_real_corpus/run.py pieces.jsonl $LAB results.json
main/bin/python -I experiments/expA_real_corpus/analyze.py results.json > summary.md
main/bin/python -I experiments/expA_real_corpus/a2_membership.py pieces.jsonl $LAB a2.json
```
Expected digests: pieces.jsonl `8af63ce6…0399760`; results.json `1d3d53ea…14080b6`; a2.json `0519f721…a6d86`.

## 3. Experiment B (degradation curves) and B2 (grid snapping)

```sh
main/bin/python -I experiments/expB_robustness/run_b.py  pieces.jsonl $LAB outB  3     # ~45 min
main/bin/python -I experiments/expB_robustness/run_b2.py pieces.jsonl $LAB outB2 1     # ~40 min
main/bin/python -I experiments/expB_robustness/analyze_b.py outB/rows.jsonl outB
main/bin/python -I experiments/expB_robustness/analyze_b2.py outB2/rows.jsonl outB/rows.jsonl outB2
```
All perturbations are seeded by SHA-256 of (piece, kind, level, repetition); results are deterministic.

## 4. Experiment C (render → Basic Pitch → separate)

```sh
bp/bin/python   experiments/expC_audio_roundtrip/synth_transcribe.py pieces.jsonl experiments/expC_audio_roundtrip/ids.txt trans.jsonl 48
main/bin/python -I experiments/expC_audio_roundtrip/align_and_separate.py trans.jsonl $LAB outC
```
Basic Pitch inference on CPU is deterministic in our runs but ONNX runtime versions may differ slightly; the
transcriptions used here are included (`results/expC/transcriptions.jsonl.gz`, SHA-256 `b7754d72…097e35c26`).

## Note on the B2 run

B2 was run in two parts to fit the container: `run_b2.py` wrote `rows.jsonl` for the first conditions, and
`experiments/expB_robustness/run_b2_rest.py` wrote `rows_rest.jsonl` for the rest with 3 workers. Concatenate them
(`cat rows.jsonl rows_rest.jsonl > rows_all.jsonl`) before `analyze_b2.py rows_all.jsonl <expB rows> <outdir>`.
The merged rows are `results/expB2/rows_all.jsonl.gz` (uncompressed SHA-256 `5da9559c…de13710`).
