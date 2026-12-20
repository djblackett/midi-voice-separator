"""V2: Transkun (MIT; weights in the PyPI package) on the V2 passages, real and synthetic. Run in venv-tk:
python -I run_transkun_v2.py CACHE_DIR   -> CACHE_DIR/transkun_v2.json"""
import json, os, pickle, subprocess, sys
import numpy as np
from scipy.io import wavfile
import pretty_midi
cache = sys.argv[1]
P = pickle.load(open(os.path.join(cache, "passages_v2.pkl"), "rb"))
out = {}
os.makedirs(os.path.join(cache, "tk"), exist_ok=True)
for p in P:
    for kind in ("audio", "syn"):
        wav = os.path.join(cache, "tk", f"{p['pid']}_{kind}.wav"); mid = wav[:-4] + ".mid"
        wavfile.write(wav, 22050, (np.clip(p[kind], -1, 1) * 32767).astype(np.int16))
        subprocess.run([os.path.join(os.path.dirname(sys.executable), "transkun"), wav, mid, "--device", "cpu"], check=True, capture_output=True)
        pm = pretty_midi.PrettyMIDI(mid)
        out[f"{p['pid']}_{kind}"] = sorted((n.start, n.end, n.pitch, n.velocity) for i in pm.instruments for n in i.notes)
        print(p['pid'], kind, len(out[f"{p['pid']}_{kind}"]), flush=True)
json.dump(out, open(os.path.join(cache, "transkun_v2.json"), "w"))
