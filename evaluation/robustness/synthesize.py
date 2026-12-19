"""Experiment C, step 1: render known-source pieces to audio and transcribe them with Basic Pitch.

Runs in a Python 3.11 environment with `basic-pitch[onnx]==0.4.0` (see requirements-expC.txt).
Synthesis is our own additive synthesis: each note is a sum of
harmonics with amplitude 1/k, a 10 ms attack and either an exponential decay ("piano") or a
sustained envelope with light vibrato ("choir"). Tempo 120 quarters per minute (1 quarter = 0.5 s).

Input:  PIECES jsonl from experiment A, the C manifest, and an excerpt length in quarters.
Output: OUT jsonl, one line per (piece, timbre): reference notes (ticks, part) and transcribed notes
        (onset s, offset s, MIDI pitch, amplitude) as returned by basic_pitch.inference.predict.
Run: venv-bp/bin/python synthesize.py PIECES IDS_FILE OUT [quarters]
"""
import csv
import json
import os
import sys
import tempfile

import numpy as np
from scipy.io import wavfile

SR = 22050
SEC_PER_TICK = 0.5 / 480


def note_wave(pitch, dur, timbre, rng):
    f0 = 440.0 * 2 ** ((pitch - 69) / 12)
    n = int(dur * SR) + int(0.15 * SR)  # small release tail
    t = np.arange(n) / SR
    if timbre == "choir":
        vib = 1 + 0.004 * np.sin(2 * np.pi * 5.5 * t + rng.uniform(0, 6.28))
        phase = 2 * np.pi * f0 * np.cumsum(vib) / SR
    else:
        phase = 2 * np.pi * f0 * t
    y = np.zeros(n)
    for k in range(1, 9):
        if f0 * k > SR / 2 - 500:
            break
        y += np.sin(k * phase) / k * (0.6 ** (k - 1) if timbre == "choir" else 1.0)
    env = np.minimum(1.0, t / 0.01)
    if timbre == "piano":
        env *= np.exp(-t * (1.5 + f0 / 400.0))
    hold = int(dur * SR)
    rel = np.ones(n)
    rel[hold:] = np.exp(-(np.arange(n - hold) / SR) / 0.04)
    return y * env * rel


def render(events, timbre, seed=0):
    rng = np.random.default_rng(seed)
    end = max(e for s, e, p, part in events) * SEC_PER_TICK + 1.0
    out = np.zeros(int(end * SR))
    for s, e, p, part in events:
        w = note_wave(p, (e - s) * SEC_PER_TICK, timbre, rng) * 0.15
        i = int(s * SEC_PER_TICK * SR)
        out[i:i + len(w)] += w[: len(out) - i]
    out /= max(1e-9, np.abs(out).max()) / 0.8
    return out


def main(pieces_path, ids_path, out_path, quarters="48"):
    from basic_pitch import ICASSP_2022_MODEL_PATH
    from basic_pitch.inference import predict
    limit = int(float(quarters) * 480)
    with open(ids_path) as f:
        ids = [r["music21_corpus_path"] for r in csv.DictReader(f, delimiter="\t")]
    with open(pieces_path) as f:
        pieces = {p["id"]: p for p in map(json.loads, f)}
    model = os.path.join(os.path.dirname(ICASSP_2022_MODEL_PATH), "nmp.onnx")
    with open(out_path, "w") as fh:
        for pid in ids:
            ev = [e for e in pieces[pid]["events"] if e[0] < limit]
            ev = [[s, min(e, limit), p, part] for s, e, p, part in ev]
            for timbre in ("piano", "choir"):
                audio = render(ev, timbre)
                with tempfile.TemporaryDirectory() as d:
                    path = os.path.join(d, "x.wav")
                    wavfile.write(path, SR, (audio * 32767).astype(np.int16))
                    _, _, notes = predict(path, model)  # library defaults
                trans = [[float(a), float(b), int(p), float(v)] for a, b, p, v, *_ in notes]
                fh.write(json.dumps({"id": pid, "corpus": pieces[pid]["corpus"], "timbre": timbre,
                                     "ref": ev, "trans": trans}) + "\n")
                fh.flush()
                print(pid, timbre, len(ev), "ref notes,", len(trans), "transcribed", flush=True)


if __name__ == "__main__":
    main(*sys.argv[1:])
