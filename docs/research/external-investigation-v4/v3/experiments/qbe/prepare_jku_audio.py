"""Write JKU-PDD pieces in the V2 Experiment C input format (ticks at 480 PPQ, staff as part,
onsets shifted so the first note starts at 0). Usage: python prepare_jku_audio.py JKU_GROUNDTRUTH OUT.jsonl IDS.txt
Then: venv-bp/bin/python ../../../experiments/expC_audio_roundtrip/synth_transcribe.py OUT.jsonl IDS.txt TRANS.jsonl 100000"""
import json
import sys

import jku

root, out, ids = sys.argv[1:4]
with open(out, "w") as f, open(ids, "w") as g:
    for name in jku.PIECES:
        rows = jku.load_piece(root, name)
        m = min(r[0] for r in rows)
        ev = [[round((on - m) * 480), round((off - m) * 480), p, st] for on, off, p, _, st in rows]
        f.write(json.dumps({"id": name, "corpus": "jkupdd", "events": ev, "offset_q": m}) + "\n")
        g.write(name + "\n")
