"""Domain-shift probe: degrade the real passages (reverb, phone-like band and noise, detuning) and
re-run Transkun (venv-tk) so that refinement can be tested where a strong piano model fails more.
Run in venv-tk: python -I degrade.py CACHE_DIR  (first excerpt of each piece; reverb and phone)"""
import json, os, pickle, subprocess, sys
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, sosfilt, fftconvolve
import pretty_midi
SR = 22050
cache = sys.argv[1]
P = pickle.load(open(os.path.join(cache, "passages.pkl"), "rb"))
rng = np.random.default_rng(11)

def reverb(x, rt60=1.4, wet=0.6):
    n = int(rt60 * SR)
    t = np.arange(n) / SR
    ir = rng.normal(0, 1, n) * np.exp(-6.9 * t / rt60)
    ir[0] = 0
    y = fftconvolve(x, ir)[: len(x)]
    y = y / (np.abs(y).max() + 1e-9) * np.abs(x).max()
    return (1 - wet) * x + wet * y

def phone(x):
    sos = butter(4, [150, 6500], btype="band", fs=SR, output="sos")
    y = sosfilt(sos, x)
    y = np.tanh(3 * y) / 3
    noise = rng.normal(0, 1, len(y)) * np.sqrt(np.mean(y ** 2)) * 10 ** (-22 / 20)
    return y + noise

def detune(x, cents=40):
    r = 2 ** (cents / 1200)
    idx = np.arange(0, len(x) - 1, r)
    return np.interp(idx, np.arange(len(x)), x)[: len(x)]

out, audio = {}, {}
for p in [q for q in P if q["pid"].endswith("a")]:
    for name, fn in (("reverb", reverb), ("phone", phone)):
        y = fn(p["audio"].astype(np.float64))
        y = (y / (np.abs(y).max() + 1e-9) * 0.8).astype(np.float32)
        wav = os.path.join(cache, "tk", f"{p['pid']}_{name}.wav"); mid = wav[:-4] + ".mid"
        wavfile.write(wav, SR, (y * 32767).astype(np.int16))
        if not os.path.exists(mid):
            subprocess.run(["transkun", wav, mid, "--device", "cpu"], check=True, capture_output=True)
        pm = pretty_midi.PrettyMIDI(mid)
        out[f"{p['pid']}_{name}"] = sorted((n.start, n.end, n.pitch, n.velocity) for i in pm.instruments for n in i.notes)
        audio[f"{p['pid']}_{name}"] = y
        print(p["pid"], name, len(out[f"{p['pid']}_{name}"]), flush=True)
json.dump(out, open(os.path.join(cache, "transkun_degraded.json"), "w"))
pickle.dump(audio, open(os.path.join(cache, "degraded_audio.pkl"), "wb"))
