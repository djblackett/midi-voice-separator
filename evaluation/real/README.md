# Real-score evaluation · v1

Optional offline research companion to [M1](../../docs/structure-aware-separation/results.md).
See the [results and definitions](../../docs/structure-aware-separation/real-music.md).
Run at the repository root with Python 3.13 (tested with 3.13.1), full music21 corpus,
NumPy and SciPy from [requirements.txt](requirements.txt) in a separate environment.
These packages are specific to the real-music experiments. They are unnecessary for any host,
synthetic test or build. On a restricted machine pre-provision matching wheels,
including their dependencies and the corpus where permitted. There is no automatic download.

Use only local editions you have permission to analyze. Keep extracted data under
ignored `target/`. The [music21 corpus notice](https://music21.org/music21docs/about/about.html#licensing-and-copyright)
and installed `music21/corpus/license.txt` distinguish the BSD code from individual
encodings. A public-domain composition alone does not clear an edition, electronic
transcription, performance, recording or derived fixture. The frozen sources include
80 Palestrina and three Bach Kern files reserving electronic derivative rights.
Two Monteverdi scores contain edition notices. Missing XML rights tags elsewhere
give no positive grant. No blanket redistribution permission was verified for
scores, encodings or event tables. Accordingly none is shipped. Review each edition
and its agreement before any reuse beyond authorized local analysis.

## Run

With the environment activated, use the following commands. On Windows add
`.exe` to the example path if required. Use UTF-8 output for the historical reports
(`PYTHONUTF8=1` on Windows). Keep Python assertions enabled.

```sh
cargo build --locked --offline --release --example separation_lab
python -B -m unittest evaluation.real.test_real
python -B -m evaluation.real.extract target/pieces.jsonl
python -B -m evaluation.real.manifest target/pieces.jsonl > target/manifest.tsv
git diff --no-index --ignore-cr-at-eol evaluation/real/manifest.tsv target/manifest.tsv

python -B -m evaluation.real.run target/pieces.jsonl target/release/examples/separation_lab target/a.json
python -B -m evaluation.real.analyze target/a.json > target/summary.md
python -B -m evaluation.real.a2_membership target/pieces.jsonl target/release/examples/separation_lab target/a2.json > target/a2_summary.md
python -B -m evaluation.real.replay target/a.json target/a2.json

python -B -m evaluation.real.study
python -B -m evaluation.real.report target/study.jsonl target/music
```

[manifest.tsv](manifest.tsv) fixes the 669 source-relative paths, repertoire labels,
source and normalized row SHA-256s, exclusions, family, exploratory fold and historical
split. The extractor checks source bytes and uses three workers in manifest order.
Compare the regenerated manifest before accepting results. The study independently
checks every extracted row and uses batches of eight. An altered observation multiset
is quarantined. Missing outputs, analysis refusals or illegal paths fail the study.
Do not use the legacy split for new tuning. Compare the six aggregate CSVs with
[the recorded tables](../../docs/structure-aware-separation/real/).
CSV rates are fractions, empty cells unavailable, window 0 is a single link.
`study.jsonl` retains local per-piece scores and contested target indices in
canonical order, vote signs (+1 Global, −1 Contig, 0 abstain), context and outcome.
The normalized study digest printed by the v1 runner is
`044597a27a2c422e69cd18f0c0fb228d66a2eec9dc46ca2e4f8b6600b44a88a2`.

## Provenance and isolation

The supplied investigation at `docs/research/external-investigation-v1/` is a
historical local input. Preserve it byte-for-byte. No checkout needs it to rerun.
The four A scripts here adapt its `experiments/expA_real_corpus/` scripts directly.
Extraction now fixes paths across installations. The scoring programs retain the
original rendering, mask, comparators, tuning grid and historical reports, with
portable imports, batch checks and file handling. `replay` also accepts the two
original gzip files as arguments (results first). It checks frozen normalized
digests after dropping only lab runtimes and microseconds.

The new study uses the same rendering and path-cover routine, sorted blind input,
the same engine example as M1, a separate evidence call, and A2 rectangular matching.
The legacy pitch-rank diagnostic receives the true count and can overlap. It stays
outside the candidate pool. Production Rust, both hosts and the editor receive no
answer keys or new scoring logic. The historical Python comparator and all oracles
remain evaluation-only.
