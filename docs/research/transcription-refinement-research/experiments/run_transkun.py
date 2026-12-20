"""Run Transkun (MIT, pretrained weights shipped in the PyPI package) on each passage, real and synthetic.
Run in venv-tk:  python -I run_transkun.py CACHE_DIR"""
import json, os, pickle, subprocess, sys
import numpy as np
from scipy.io import wavfile
import pretty_midi
cache = sys.argv[1]
P = pickle.load(open(os.path.join(cache, "passages.pkl"), "rb"))
out = {}
for p in P:
    for kind in ("audio", "syn"):
        wav = os.path.join(cache, "tk", f"{p['pid']}_{kind}.wav"); mid = wav[:-4] + ".mid"
        wavfile.write(wav, 22050, (np.clip(p[kind], -1, 1) * 32767).astype(np.int16))
        subprocess.run(["transkun", wav, mid, "--device", "cpu"], check=True, capture_output=True)
        pm = pretty_midi.PrettyMIDI(mid)
        notes = sorted((n.start, n.end, n.pitch, n.velocity) for i in pm.instruments for n in i.notes)
        out[f"{p['pid']}_{kind}"] = notes
        print(p['pid'], kind, len(notes), flush=True)
json.dump(out, open(os.path.join(cache, "transkun.json"), "w"))
