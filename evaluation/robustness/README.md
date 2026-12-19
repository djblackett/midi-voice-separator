# Offline transcription experiments · T0/T1

See the [criteria](../../docs/structure-aware-separation/timing-gates.md)
and [findings](../../docs/structure-aware-separation/timing.md).
Run at the repository root. Only the research environment needs the
[real-score pins](../real/requirements.txt) on Python 3.13. Follow the
[extraction and rights instructions](../real/README.md) first. The normalized
LF digest of `target/pieces.jsonl` must match M1.5. No new corpus search.
The two TSVs fix the development selections. The historical split called
“test” is exposed. Never use the reserved directories for these runs.

```sh
cargo build --offline --locked --release --example separation_lab --example timing_lab
python -B -m unittest evaluation.robustness.test_robustness evaluation.real.test_real
python -B -m evaluation.robustness.replay
python -B -m evaluation.robustness.report
python -B -m evaluation.robustness.audit
python -B -m evaluation.robustness.retrieval
python -B -m evaluation.robustness.controls
```

The local, unchanged investigation is under
`docs/research/external-investigation-v2/`. Only C needs its
`v2/results/expC/transcriptions.jsonl.gz` (or supply the same compressed
observations via `--trans PATH`). Without that private file use
`replay --suites B B2`, `report --scores-only` and `retrieval --scores-only`,
skipping audit. Run individual suites via `--suites C` etc. Limit CPU with
`--workers 1` on replay and retrieval, or allow three workers by default.
Set `OPENBLAS_NUM_THREADS=1` to avoid nested parallelism. Expect long sweeps.

All outputs stay under ignored `target/robustness/`. Replay produces B,
B2 and C JSONL and profiles. Report checks SHA-256 of sorted JSON rows
(sorted keys, LF joins, no trailing newline) against the decompressed
historical multisets, including every error row. It checks the original
ordered C profiles at 12 decimal places. Curves contain macro means by
piece, “all” and by repertoire, with counts and rates as fractions. The
combined level field identifies the repetition. Audit writes pooled C
counts, also regenerating the waveforms in memory. Retrieval writes pooled
counts and timings. Controls runs eight explicit timing examples on the
original note arrays, bypassing sequencer truncation. Compare these four CSVs to the
[recorded tables](../../docs/structure-aware-separation/timing/), ignoring
`graph_ns` for determinism. The B/B2 condition lists and generator live in
`historical.py` and `perturb.py`. Graph experiments use all B2 settings
plus the highest bleed and duration stress, repetition zero. They include
all 498 usable M1.5 scores and the collapsed primary readings of the 32 M1
and four M2 controls. These are overlapping samples, never independent folds.

## Optional regeneration of audio observations

Use a separate, pre-provisioned Python 3.11 environment with
`requirements-expC.txt`. The supplied Linux environment inventory
`requirements-expC.lock.txt` is historical, with no promise of
cross-platform wheel availability. Use local weights and no downloads.
After checking the score digest and rights as above, run

```sh
python -B -m evaluation.robustness.synthesize target/pieces.jsonl evaluation/robustness/expC_excerpts.tsv target/transcriptions.jsonl 48
```

The renderer uses seeded additive harmonics, short attack and decaying tails,
22,050 Hz mono PCM and two envelopes. Inference uses the bundled ONNX model
and library defaults. Compare the LF JSONL digest to `TRANS` in replay before
compressing as gzip. A different output needs its own versioned audit, never
replace the historical control. The score-derived notes and audio stay local.

## Provenance

Adapted from the supplied V2 research code for this project. B's seeded
generator is preserved. Historical scoring, cover and B2 transforms come from
`run_b.py` and `run_b2.py`. Audio alignment and synthesis come from
`align_and_separate.py` and `synth_transcribe.py`. The runner now uses
package imports, checked manifests, frozen lab presets and matched row counts.
It replaces the installation-specific restart and plotting scripts. No V2
narrative, personal details, raw observations, third-party editions, model
weights or audio are included. The local package contains private paths and
identifiers. No blanket permission for redistributing these editions or
their derived event data was established. Keep original files outside commits.
