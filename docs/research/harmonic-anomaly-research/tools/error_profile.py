#!/usr/bin/env python3
"""What kinds of mistakes does a transcription contain? Compares the raw MIDI export with the version corrected by hand.
Standard library only. Prints and writes counts and pitch-class names, never the notes themselves.

    python3 -I tools/error_profile.py RAW.mid CORRECTED.mid [--declare E:phrygian] [--tol 0.125] [--json OUT.json]

Both files must share one timeline (same start, same tempo map): save the export, correct a copy, compare the two.
Every difference is counted as a correction. Changes made for taste look exactly like corrections, so keep them out of the copy."""
import json, struct, sys
NAMES = 'C C# D Eb E F F# G Ab A Bb B'.split()
SCALES = {'major': '0 2 4 5 7 9 11', 'ionian': '0 2 4 5 7 9 11', 'dorian': '0 2 3 5 7 9 10', 'phrygian': '0 1 3 5 7 8 10', 'lydian': '0 2 4 6 7 9 11', 'mixolydian': '0 2 4 5 7 9 10', 'aeolian': '0 2 3 5 7 8 10',
          'locrian': '0 1 3 5 6 8 10', 'minor': '0 2 3 5 7 8 9 10 11', 'harmonic-minor': '0 2 3 5 7 8 11', 'melodic-minor': '0 2 3 5 7 9 11', 'phrygian-dominant': '0 1 4 5 7 8 10', 'lydian-dominant': '0 2 4 6 7 9 10'}
PARTIALS = {12: 'octave', 19: 'twelfth', 24: 'two octaves', 28: 'fifth partial', 31: 'sixth partial'}
def read_midi(path):
    """[(onset, duration, pitch, track)] in quarters"""
    b = open(path, 'rb').read()
    if b[:4] != b'MThd': raise SystemExit(f'{path}: not a MIDI file')
    hl, _, ntr, div = struct.unpack('>IHHH', b[4:14]); at = 8 + hl; out = []
    if div & 0x8000: raise SystemExit(f'{path}: SMPTE time division is not supported')
    for tr in range(ntr):
        if b[at:at + 4] != b'MTrk': raise SystemExit(f'{path}: track {tr} is damaged')
        n = struct.unpack('>I', b[at + 4:at + 8])[0]; i = at + 8; end = i + n; at = end; t = 0; run = 0; on = {}
        def var(i):
            v = 0
            while True:
                c = b[i]; i += 1; v = v << 7 | c & 127
                if c < 128: return v, i
        while i < end:
            d, i = var(i); t += d
            if b[i] & 128: run = b[i]; i += 1
            s = run
            if s == 0xFF: i += 1; n, i = var(i); i += n; continue
            if s in (0xF0, 0xF7): n, i = var(i); i += n; continue
            k = s >> 4; x = b[i]; i += 1
            if k in (0xC, 0xD): continue
            y = b[i]; i += 1
            if k == 9 and y: on.setdefault((s & 15, x), []).append(t)
            elif k in (8, 9) and on.get((s & 15, x)):
                a = on[(s & 15, x)].pop(0); out.append((a / div, max(t - a, 1) / div, x, tr))
    return sorted(out)
def compare(raw, cor, tol=.125):
    """Pairs raw and corrected notes, strictest rule first. Returns the kind of each raw note and the corrected notes that had no raw counterpart."""
    kind = [None] * len(raw); mate = [None] * len(raw); used = [False] * len(cor)
    def rule(name, dt, ok, overlap=False):
        c = []; lo = 0
        for i, r in enumerate(raw):
            if kind[i]: continue
            while lo < len(cor) and cor[lo][0] < r[0] - dt - 1e-9: lo += 1
            j = lo
            while j < len(cor) and cor[j][0] <= r[0] + dt + 1e-9:
                if not used[j] and ok(cor[j][2] - r[2]) and (not overlap or min(r[0] + r[1], cor[j][0] + cor[j][1]) > max(r[0], cor[j][0])): c.append((abs(cor[j][0] - r[0]) + .01 * abs(cor[j][1] - r[1]) + (0 if cor[j][3] == r[3] else .001), i, j))
                j += 1
        for _, i, j in sorted(c):
            if not kind[i] and not used[j]: kind[i], mate[i], used[j] = name, j, True
    rule('same', tol, lambda d: d == 0)
    rule('semitone', tol, lambda d: abs(d) == 1)
    rule('octave', tol, lambda d: abs(d) in (12, 24))
    rule('moved in time', 1.0, lambda d: d == 0, overlap=True)
    rule('other pitch change', tol, lambda d: abs(d) <= 7)
    kept = [cor[m] for m, k in zip(mate, kind) if m is not None]
    for i, r in enumerate(raw):
        if kind[i]: 
            if kind[i] == 'same' and abs(cor[mate[i]][1] - r[1]) > max(.25, .5 * r[1]): kind[i] = 'length changed'
            continue
        near = [k for k in kept if k[0] - tol <= r[0] < k[0] + k[1]]
        if any(k[2] == r[2] for k in near): kind[i] = 'fragment or repeat removed'
        elif any(r[2] - k[2] in PARTIALS for k in near): kind[i] = 'removed, at an overtone of a kept note'
        else: kind[i] = 'removed, other'
    return kind, mate, [j for j, u in enumerate(used) if not u]
def profile(raw, cor, tol=.125, declare=None):
    kind, mate, added = compare(raw, cor, tol); n = {}
    for k in kind: n[k] = n.get(k, 0) + 1
    n['added (the transcription missed it)'] = len(added); same = n.pop('same', 0); total = sum(n.values())
    out = dict(raw_notes=len(raw), corrected_notes=len(cor), unchanged=same, corrections=total, per_100_raw_notes=round(100 * total / max(len(raw), 1), 1), kinds={k: [v, round(100 * v / max(total, 1), 1)] for k, v in sorted(n.items(), key=lambda x: -x[1])})
    # the same note name wrong again and again: of all true C's in a track, how many came out as C#?
    grp = {}; tot = {}
    for r, k, m in zip(raw, kind, mate):
        if m is None: continue
        pc = cor[m][2] % 12; tot[(r[3], pc)] = tot.get((r[3], pc), 0) + 1
        if k == 'semitone': key = (r[3], pc, r[2] - cor[m][2]); grp[key] = grp.get(key, 0) + 1
    out['same_note_name_wrong_repeatedly'] = [dict(track=t, should_be=NAMES[p], came_out_as=NAMES[(p + d) % 12], wrong=c, of_all_such_notes=tot[(t, p)]) for (t, p, d), c in sorted(grp.items(), key=lambda x: -x[1]) if c >= 3 and c >= .4 * tot[(t, p)]]
    rep = sum(g['wrong'] for g in out['same_note_name_wrong_repeatedly']); semi = n.get('semitone', 0)
    if declare:
        t, s = declare.split(':'); t = t.replace('Db', 'C#').replace('D#', 'Eb').replace('Gb', 'F#').replace('G#', 'Ab').replace('A#', 'Bb'); inside = {(NAMES.index(t) + int(x)) % 12 for x in SCALES[s].split()}
        wrong = [i for i, k in enumerate(kind) if k in ('semitone', 'octave', 'other pitch change') or k.startswith('removed') or k.startswith('fragment')]; o = lambda i: raw[i][2] % 12 not in inside
        out['declared_collection'] = dict(name=declare, notes_outside=sum(map(o, range(len(raw)))), outside_that_were_wrong=sum(map(o, wrong)), wrong_notes=len(wrong), semitone_errors_outside=sum(o(i) for i, k in enumerate(kind) if k == 'semitone'))
    share = semi / max(total, 1); mistakes = max(total, 1)
    say = []
    if total < 30: say.append('Fewer than 30 corrections: too few to decide anything. Compare more music first.')
    else:
        if rep >= .3 * semi and rep >= 6: say.append('Whole note names are wrong: the declared scale with its counted list of outside notes (milestone 1) fits directly.')
        if semi - rep >= .2 * mistakes: say.append('At least a fifth of the corrections are single semitone changes: the review list (milestone 4) has something to find.')
        elif semi - rep < .05 * mistakes: say.append('Fewer than one correction in twenty is a single semitone change: do not build the review list for this source.')
        else: say.append('Single semitone changes are a small part (5 to 20 %): try the review list on this file before building it.')
        oct_ = n.get('octave', 0) + n.get('removed, at an overtone of a kept note', 0)
        if oct_ >= .2 * mistakes: say.append('Octaves and overtones are at least a fifth: that needs loudness or audio, not harmony (milestones 5 and 6).')
        if n.get('fragment or repeat removed', 0) + n.get('length changed', 0) + n.get('moved in time', 0) >= .3 * mistakes: say.append('Fragments, lengths and timing are at least 30 %: joining and trimming tools matter more than harmony here.')
    out['reading'] = say; return out
def main(a):
    opt = {k: None for k in ('--declare', '--tol', '--json')}; pos = []; i = 0
    while i < len(a):
        if a[i] in opt: opt[a[i]] = a[i + 1]; i += 2
        else: pos.append(a[i]); i += 1
    if len(pos) != 2: raise SystemExit(__doc__)
    r = profile(read_midi(pos[0]), read_midi(pos[1]), float(opt['--tol'] or .125), opt['--declare'])
    print(f"{r['raw_notes']} raw notes, {r['corrected_notes']} corrected, {r['corrections']} corrections ({r['per_100_raw_notes']} per 100 raw notes)")
    for k, (v, p) in r['kinds'].items(): print(f'  {v:6d}  {p:5.1f} %  {k}')
    for g in r['same_note_name_wrong_repeatedly']: print(f"  track {g['track']}: {g['should_be']} came out as {g['came_out_as']} {g['wrong']} times out of {g['of_all_such_notes']}")
    if 'declared_collection' in r: d = r['declared_collection']; print(f"  declared {d['name']}: {d['notes_outside']} notes outside, {d['outside_that_were_wrong']} of them wrong; {d['wrong_notes']} wrong notes in all")
    for s in r['reading']: print('*', s)
    if opt['--json']: json.dump(r, open(opt['--json'], 'w'), indent=1)
if __name__ == '__main__': main(sys.argv[1:])
