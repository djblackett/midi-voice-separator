# V3 · Reproduction

Environment used: Linux, 4 vCPU, Python 3.13 with `requirements.txt`; Basic Pitch in a separate Python 3.11
environment (`../v2/requirements-expC.txt`). No network access is needed after the data are in place.

```sh
pip install -r v3/requirements.txt          # numpy, scipy (music21 only for P1/P2's piece extraction)
cd v3/experiments/qbe

# Q1 synthetic benchmark (original material, ~25 s on 4 cores)
python run_q1.py q1.jsonl 40 4
python analyze_q1.py q1.jsonl summary_q1

# Q2 JKU-PDD (obtain the dataset first: ../../04-datasets-and-licensing.md; check manifests/jkupdd_pieces.tsv)
JKU=/path/to/JKUPDD-Aug2013/groundTruth
python run_q2.py $JKU q2_clean.jsonl clean
python analyze_robust.py q2_clean.jsonl summary_clean band
# Q2b: the 47 conditions used (≈ 5 min)
python run_q2.py $JKU q2_robust.jsonl clean onset:10 onset:20 onset:40 onset:80 overlap:25 overlap:50 \
  overlap:100 overlap:200 duration:0.25 duration:0.5 missing:0.05 missing:0.1 missing:0.2 spurious:0.05 \
  spurious:0.1 spurious:0.2 octave:0.03 octave:0.06 split:0.05 split:0.1 merge:0.5 merge:1.0 mild moderate \
  severe onset:20@snap4 onset:20@snap12 onset:20@wide onset:40@snap4 onset:40@snap12 onset:40@wide \
  onset:80@snap4 onset:80@snap12 onset:80@wide mild@snap4 mild@snap12 mild@wide moderate@snap4 \
  moderate@snap12 moderate@wide severe@snap4 severe@snap12 severe@wide clean@snap4 clean@snap12 clean@wide
python analyze_robust.py q2_robust.jsonl summary_robust band

# Q3 synthetic robustness (≈ 2 min)
python run_q3.py q3.jsonl 30 && python analyze_robust.py q3.jsonl summary_q3

# Q4 Basic Pitch on JKU pieces
python prepare_jku_audio.py $JKU jku_pieces.jsonl ids.txt
/path/to/venv-bp/bin/python ../../../experiments/expC_audio_roundtrip/synth_transcribe.py jku_pieces.jsonl ids.txt trans.jsonl 100000
python run_q4.py $JKU trans.jsonl q4.jsonl && python analyze_robust.py q4.jsonl summary_q4 band

# P1/P2 part completion (needs V1's pieces.jsonl from experiments/expA_real_corpus/extract.py
# and the repository's separation_lab built at 5848df6 or later, as in V1)
cd ../parts
python run_p1.py /path/to/pieces.jsonl /path/to/separation_lab p1 60 && python analyze_p1.py p1.jsonl summary_p1.md
python run_p3.py $JKU summary_p3
```

Determinism: all randomness is seeded (synthetic seeds, SHA-256-seeded perturbations, numpy default_rng(0)
nulls, `random.Random(piece id)` anchors). `results/SHA256SUMS.txt` lists the digests of the uncompressed
result files produced here; Q2–Q4 depend on the JKU-PDD copy matching `manifests/jkupdd_pieces.tsv`.
Latencies will differ by machine.

Paths: the QBE scripts import V2's `experiments/expB_robustness/perturb.py` and
`experiments/expC_audio_roundtrip/align_and_separate.py` by relative path, so keep the archive layout.

Archive note: the original checksum for `bp/trans.jsonl` is retained in the results manifest.
The full reference-containing file must be regenerated locally from JKU-PDD. V3 includes only
the reference-stripped transcription export; that file is omitted from the V4 copy.
