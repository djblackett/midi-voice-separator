# V4 · Reproduction

**Environment used:**

- Linux, 4 vCPU, Python 3.13 with [requirements.txt](requirements.txt).
- Basic Pitch ran in V2's separate environment (`../v2/requirements-expC.txt`). No GPU.
- No network access is needed once V2's and V3's inputs are in place.

Run the commands from `v4/experiments/`. Keep the archive layout, because the scripts import V2's
`experiments/expB_robustness/{perturb,run_b}.py` and `experiments/expC_audio_roundtrip/{align_and_separate,synth_transcribe}.py`,
and V3's `v3/experiments/qbe/qbe.py`, by relative path.

## Inputs

| Input | How to get it | Environment variable |
| --- | --- | --- |
| V2 Basic Pitch transcriptions (dev) | V2 `results/expC/transcriptions.jsonl.gz`, gunzipped, or V2 REPRODUCE §4 | `V2_TRANS` |
| V3 Basic Pitch transcriptions of JKU-PDD pieces (dev) | V3 REPRODUCE, Q4. **Needs JKU-PDD, which is not redistributed** ([../v3/04-datasets-and-licensing.md](../../external-investigation-v3/v3/04-datasets-and-licensing.md)) | `V3_TRANS` |
| Held-out pieces | `python prepare_heldout.py heldout/pieces.jsonl heldout/ids.txt 96` (music21 10.5.2 corpus) | `HO_PIECES` |
| Held-out Basic Pitch transcriptions | included: `../results/heldout-transcriptions.jsonl.gz`. To regenerate: `bp/bin/python ../../experiments/expC_audio_roundtrip/synth_transcribe.py heldout/pieces.jsonl heldout/ids.txt heldout/trans.jsonl 100000` | `HO_TRANS` |

Expected SHA-256 values:

- `heldout/pieces.jsonl`: `0c594ef4970a2075eb57df7128009c3031c5e23bde7f1570b3e68c7084037240`
- `heldout/trans.jsonl` (uncompressed): `67c674e1e9ae4d990f60b70eff40bfab7241d607ba4b37f0d53ec21ab463ae77`

Without JKU-PDD the dev partition loses the 10 V3 cases. Results will then differ slightly from those reported,
since the models are trained on dev.

## Steps

```sh
export V2_TRANS=/path/to/v2_trans.jsonl V3_TRANS=/path/to/v3_trans.jsonl \
       HO_PIECES=$PWD/heldout/pieces.jsonl HO_TRANS=$PWD/heldout/trans.jsonl

# 1. Generate and label hypotheses (≈ 3 min each on 4 cores; ~125 MB and ~165 MB)
python gen_hyps.py dev  dev_hyps.jsonl
sha256sum detectors.py pattern.py evidence.py v4lib.py gen_hyps.py synth4.py   # compare with ../manifests/frozen-design.sha256
python gen_hyps.py eval eval_hyps.jsonl

# 2. Evidence variants: dev cross-validation, then the single held-out analysis
python analyze.py dev  dev_hyps.jsonl summary_dev
python analyze.py eval dev_hyps.jsonl eval_hyps.jsonl summary_eval

# 3. Experiment 2 (confirmation bias, guards, relatedness vs error)
python exp2.py dev_hyps.jsonl  exp2_dev
python exp2.py eval_hyps.jsonl exp2_eval

# 4. Experiment 3 (downstream; trains and caches models in $V4_MODELS, default ./models.pkl)
export V4_MODELS=$PWD/models.pkl
python downstream.py dev_hyps.jsonl down        # ≈ 3 min
python summ_downstream.py down.jsonl summary_downstream
python sep_overlap.py sep_overlap.json

# 5. Costs, abstention, R1 parity, examples, figures
python cost.py dev_hyps.jsonl eval_hyps.jsonl cost_eval
python r1_parity.py dev_hyps.jsonl eval_hyps.jsonl R1-parity.json
python examples.py examples.json
python figures.py dev_hyps.jsonl eval_hyps.jsonl summary_downstream.json sep_overlap.json ../figures
```

## Determinism

- synth4 pieces are seeded by their seed.
- Corruption is seeded by SHA-256 of (piece id + condition, family).
- M5c nulls use `numpy.default_rng(0)`.
- Logistic regression is deterministic (L-BFGS from zeros).

Timings in the results will differ by machine. Basic Pitch output can differ slightly across ONNX or TensorFlow
runtime versions, which is why the held-out transcriptions are included.

The hypothesis files themselves (`dev_hyps.jsonl`, `eval_hyps.jsonl`) are not shipped because of their size. Their
SHA-256 values in this run were:

- dev: `0752150df36f5b2b5837a36a83103b39074da67e11314a9efca665d52271ead4`
- eval: `ff7f37809de2b9696e328410f7d5e6ec1f0d70d5fedc19630ac7565cf36ad9d0`

Without JKU-PDD the dev digest will differ.

`results/SHA256SUMS.txt` lists the digests of every shipped result file.

Archive portability note: the four input path defaults in `gen_hyps.py` are relative to the working
directory. The original frozen-design digest (4b3b401f7c39a272599d184b0a447d92db573597ebdb037912e7efdf92130ec6) remains in the original manifest.
The archived script digest is `fc2906c3c64765a55cbd5626725fe142467e46a7d57a19b28e765013a2d10895`. The input environment variables and generation
logic are retained. The other frozen-design scripts match their original digests.
