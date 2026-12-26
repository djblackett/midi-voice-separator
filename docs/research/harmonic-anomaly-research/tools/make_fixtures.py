#!/usr/bin/env python3
"""Writes the illustrative passages: fixtures/<name>.tsv (notes), .mid, and fixtures/manifest.json (labels). Standard library only.
All music here was written for this package. usage: python3 -I tools/make_fixtures.py OUTDIR"""
import json, os, struct, sys
N = dict(C=0, D=2, E=4, F=5, G=7, A=9, B=11)
def m(s):
    i = 1; a = 0
    while s[i] in '#b': a += 1 if s[i] == '#' else -1; i += 1
    return 12 * (int(s[i:]) + 1) + N[s[0]] + a
class P:
    def __init__(s): s.n = []
    def line(s, part, t, text):
        """'E5:1 C5:1.5 r:1' -> notes one after another"""
        for w in text.split():
            p, d = w.split(':'); d = float(d)
            if p != 'r': s.n.append([t, d, m(p), part])
            t += d
        return s
    def chord(s, part, t, d, text):
        for p in text.split(): s.n.append([t, d, m(p), part])
        return s
    def done(s): s.n.sort(key=lambda x: (x[0], x[2], x[3])); return s
    def find(s, part=None, t0=-1, t1=1e9, pc=None, p=None):
        return [i for i, x in enumerate(s.n) if (part is None or x[3] == part) and t0 <= x[0] < t1 and (pc is None or x[2] % 12 == pc) and (p is None or x[2] == m(p))]
CH = dict(Em=('E2', 'G3 B3 E4'), Am=('A2', 'A3 C4 E4'), F=('F2', 'A3 C4 F4'), Dm=('D2', 'A3 D4 F4'), G=('G2', 'G3 B3 D4'), C=('C3', 'G3 C4 E4'), Bm=('B2', 'F#3 B3 D4'), Em2=('E2', 'G3 B3 E4'), A=('A2', 'A3 C#4 E4'),
          D=('D2', 'F#3 A3 D4'), Fsm=('F#2', 'A3 C#4 F#4'), G7=('G2', 'F3 B3 D4'), A7=('A2', 'G3 C#4 E4'), D7=('D2', 'F#3 C4 D4'), Cm=('C2', 'G3 C4 Eb4'), Db=('Db3', 'F3 Ab3 Db4'), Ab6=('Ab2', 'Ab3 C4 F#4'), Gd=('G2', 'G3 B3 D4'), Fm=('F2', 'Ab3 C4 F4'),
          Abm=('Ab2', 'Ab3 Cb4 Eb4'), Emaj=('E2', 'G#3 B3 E4'), C7=('C2', 'G3 Bb3 E4'), F7=('F2', 'A3 Eb4 F4'))
def back(p, plan, t=0.0, d=4.0):
    for c in plan.split(): b, v = CH[c]; p.chord('bass', t, d, b); p.chord('keys', t, d, v); t += d
    return p
MOTIF = 'E5:1 C5:1.5 B4:0.5 A4:1'
def phrygian(motif={}, bar5='A4:1 D5:1 F5:1 E5:1', last=None):
    p = back(P(), 'Em Am F Am Dm Am G Em Em Am F Am Dm Am F Em')
    bars = ['G4:1 B4:1 E5:2', None, 'F5:1 E5:1 C5:1 A4:1', None, bar5, None, 'D5:1 B4:1 G4:1 A4:1', 'B4:3 r:1', 'B4:1 E5:1 G5:2', None, 'A5:1 F5:1 E5:1 C5:1', None, 'F5:1 E5:1 D5:1 A4:1', None, 'A4:1 C5:1 F5:1 G5:1', 'E5:4']
    k = 0
    for b, x in enumerate(bars):
        if x is None: k += 1; x = motif.get(k, MOTIF)
        p.line('lead', 4.0 * b, x)
    return p.done()
F = []
def add(name, title, p, declare=None, errors=(), traps=(), kind=None, decidable='yes', note='', truth=None, twin=None, grid=12):
    F.append(dict(name=name, title=title, declare=declare or [], errors=list(errors), traps=list(traps), error_kind=kind, decidable_from_notes=decidable, comment=note, true_pitch=truth or {}, twin=twin, grid=grid, p=p))
EP = [[0, 'E', 'phrygian']]
p = phrygian(); add('p01-phrygian-clean', 'E Phrygian, nothing wrong', p, EP, note='Six statements of one motif over A minor. The correct output is an empty list.')
bad = 'E5:1 C#5:1.5 B4:0.5 A4:1'
p = phrygian({4: bad}); e = p.find('lead', pc=1); add('p02-phrygian-one-wrong', 'One of six statements has C# for C', p, EP, e, kind='semitone', decidable='likely', truth={e[0]: m('C5')}, twin='p03-phrygian-one-varied', note='Held C# over A minor, five other statements with C.')
p = phrygian({4: bad}); add('p03-phrygian-one-varied', 'The same notes, written on purpose', p, EP, traps=p.find('lead', pc=1), decidable='no', twin='p02-phrygian-one-wrong', note='Note for note identical to p02. No symbolic method can tell the two apart; only the musician or the recording can.')
def allbad():
    p = phrygian()
    for i in p.find('lead', pc=0): p.n[i][2] += 1
    return p.done()
p = allbad(); e = p.find('lead', pc=1); add('p04-phrygian-every-c-wrong', 'Every C in the lead became C#', p, EP, e, kind='semitone, systematic', decidable='with a declared collection', truth={i: p.n[i][2] - 1 for i in e}, twin='p05-phrygian-raised-sixth-lead', note='Repeats agree with each other, so repetition speaks for the wrong note.')
p = allbad(); add('p05-phrygian-raised-sixth-lead', 'The same notes as an intended raised sixth', p, EP, traps=p.find('lead', pc=1), decidable='no', twin='p04-phrygian-every-c-wrong')
p = phrygian(bar5='A4:1 C5:0.5 C#5:0.5 D5:1 E5:1'); add('p06-phrygian-passing', 'C# as a passing note between C and D', p, EP, traps=p.find('lead', pc=1), note='Short, off the beat, step in and step out in one direction.')
p = phrygian({6: bad}); 
for i in p.find('keys', 52, 56, pc=0): p.n[i][2] += 1
p.done(); add('p07-phrygian-a-major', 'One bar of A major: every part has C#', p, EP, traps=[i for i in p.find(None, 52, 56, pc=1)], note='Modal mixture supported by the harmony.')
p = phrygian(); p.n.append([4.0, 0.4, m('C#6'), 'lead']); p.done(); e = p.find(p='C#6'); add('p08-overtone-ghost', 'Short C#6 over a held A3', p, EP, e, kind='spurious (fifth partial of A3)', truth={e[0]: -1}, decidable='likely', note='The right correction is to remove the note, not to move it to C.')
p = back(P(), 'Em Am F Em Dm F Em Em'); 
for b, x in enumerate(['G4:1 A4:1 B4:2', 'C5:2 A4:2', 'A4:1 C5:1 F5:2', 'E5:4', 'D5:2 F5:2', 'E5:1 C5:1 A4:2', 'B4:2 G4:2', 'E4:4']): p.line('lead', 4 * b, x)
back(p, 'Bm Em2 Fsm Bm G A Fsm Bm', 32)
for b, x in enumerate(['F#4:1 B4:1 C#5:1 D5:1', 'E5:2 G5:2', 'F#5:1 E5:1 C#5:2', 'D5:4', 'B4:2 D5:2', 'C#5:2 E5:2', 'F#5:1 C#5:1 A4:2', 'B4:4']): p.line('lead', 32 + 4 * b, x)
p.done(); add('m01-modulation', 'E Phrygian, then B minor', p, EP + [[32, 'B', 'minor']], traps=p.find(None, 32, 99, pc=1) + p.find(None, 32, 99, pc=6), note='Declared as two regions. With only the first region declared, every C# and F# after bar 8 is outside.')
p = back(P(), 'C A7 Dm G7 C D7 G7 C'); 
for b, x in enumerate(['E4:2 G4:2', 'E4:1 G4:1 C#5:2', 'D5:2 A4:2', 'F4:2 D4:1 B3:1', 'C5:2 B4:1 A4:1', 'F#4:2 A4:2', 'C5:1 B4:3', 'C5:4']): p.line('lead', 4 * b, x)
p.done(); add('t01-applied-dominants', 'C major with A7, D7 and a suspension', p, [[0, 'C', 'major']], traps=p.find(pc=1) + p.find(pc=6) + p.find('lead', 24, 25))
p = back(P(), 'Cm Fm Db Gd Cm Ab6 Gd Cm')
for b, x in enumerate(['G4:1 C5:1 Eb5:2', 'F5:1 C5:1 Ab4:2', 'Ab4:1 F4:1 Db5:2', 'B4:1 D5:1 G4:2', 'C5:1 D5:1 Eb5:2', 'F#5:2 Eb5:2', 'D5:2 B4:2', 'C5:4']): p.line('lead', 4 * b, x)
p.done(); add('t02-neapolitan-augmented-sixth', 'C minor with D flat major and an augmented sixth', p, [[0, 'C', 'minor']], traps=p.find(pc=1) + p.find(pc=6))
p = P()
for b in range(8):
    up = 1 if b in (4,) else 0
    for q in (0, 1.5, 2.5): p.chord('keys', 4 * b + q, 1.0, ['D3 G3 C4 F4', 'D#3 G#3 C#4 F#4'][up])
    p.chord('bass', 4 * b, 4, 'D2')
for b, x in enumerate(['A4:0.5 C5:0.5 D5:1 F5:1 E5:1', 'G4:1 A4:1 B4:1 C5:1', 'D5:0.5 E5:0.5 F5:0.5 G5:0.5 A5:2', 'G5:1 E5:1 C5:1 A4:1', 'Bb4:0.5 C#5:0.5 Eb5:0.5 F#5:0.5 G#5:1 F#5:1', 'F5:1 E5:1 D5:2', 'C5:1 B4:1 A4:1 G4:1', 'D5:4']): p.line('lead', 4 * b, x)
p.done(); add('j01-modal-jazz-side-slip', 'D Dorian, fourth chords, one bar slipped up a semitone', p, [[0, 'D', 'dorian']], traps=p.find(None, 16, 20))
p = back(P(), 'C7 C7 F7 C7')
for b, x in enumerate(['Eb4:0.5 E4:0.5 G4:1 Bb4:1 G4:1', 'C5:1 Bb4:0.5 G4:0.5 F#4:0.5 F4:0.5 Eb4:1', 'F4:1 Ab4:0.5 A4:0.5 C5:2', 'Eb4:0.5 E4:0.5 C4:3']): p.line('lead', 4 * b, x)
p.done(); add('j02-blues', 'Blues in C: E flat against E, passing F sharp', p, [[0, 'C', 'blues']], traps=p.find('lead', pc=3) + p.find('lead', pc=6) + p.find('lead', pc=8))
p = back(P(), 'Cm Abm Cm Em Cm Abm Em Cm')
for b, x in enumerate(['G4:4', 'Eb5:2 Cb5:2', 'C5:4', 'B4:2 G4:2', 'Eb5:4', 'Eb5:2 Ab4:2', 'E5:2 B4:2', 'C5:4']): p.line('lead', 4 * b, x)
p.done(); add('f01-chromatic-mediants', 'Film-style third relations: C minor, A flat minor, E minor', p, traps=[], note='No single collection holds this. A declared key would mark most of it.')
p = P(); wt = ['C4', 'D4', 'E4', 'F#4', 'G#4', 'A#4', 'C5', 'D5', 'E5', 'F#5']
for b in range(8):
    p.chord('keys', 4 * b, 4, ['C3 E3 G#3', 'D3 F#3 A#3'][b % 2])
    for k in range(4): p.line('lead', 4 * b + k, wt[(b * 3 + k * 2) % 10] + ':1')
p.done(); i = p.find('lead', 18, 19)[0]; tp = p.n[i][2]; p.n[i][2] += 1; e = [i]; add('o01-whole-tone-one-wrong', 'Whole-tone passage with one wrong note', p, [[0, 'C', 'whole-tone']], e, kind='semitone', truth={i: tp}, decidable='with a declared collection')
p = P(); import random; r = random.Random(4)
for t in range(48):
    for v, (lo, hi) in enumerate(((40, 55), (55, 70), (70, 86))): p.n.append([t * 0.5 * 1.0, r.choice((0.5, 1.0, 1.5)), r.randint(lo, hi), 'v%d' % v])
p.done(); add('o02-free-atonal', 'Free atonal texture', p, traps=[], decidable='no', note='Nothing can be called unusual here. The tool should say that it has no basis, and stay quiet.')
p = P()
for b in range(8):
    p.line('ost', 4 * b, 'A3:0.5 E4:0.5 A4:0.5 B4:0.5 C5:0.5 B4:0.5 A4:0.5 E4:0.5'); p.chord('bass', 4 * b, 4, ['A2', 'A2', 'F2', 'F2', 'D2', 'D2', 'E2', 'E2'][b])
p.done(); i = p.find('ost', 18, 18.4)[0]; tp = p.n[i][2]; p.n[i][2] -= 1; add('r01-ostinato-one-wrong', 'Ostinato, eight bars, one wrong note', p, [[0, 'A', 'minor']], [i], kind='semitone', truth={i: tp})
p = back(P(), 'C Dm Em F G Am G C'); s = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'C', 'D', 'E', 'F', 'G']
for b in range(6): x = [s[b + k] + str(4 + (b + k) // 7) for k in (0, 2, 1, 4)]; p.line('lead', 4 * b, f'{x[0]}:1 {x[1]}:1 {x[2]}:1 {x[3]}:1')
p.line('lead', 24, 'D5:2 B4:2 C5:4'); p.done(); add('r02-diatonic-sequence', 'Sequence inside C major: thirds change size', p, [[0, 'C', 'major']], traps=p.find('lead', 0, 24), note='Exact transposition matching sees semitone differences that are simply the scale.')
p = back(P(), 'C F G C C F G C'); a = 'G4:1 A4:1 B4:1 C5:1 '
for k in (0, 16):
    p.line('lead', k, 'E5:2 G4:2 A4:2 C5:2 D5:1 C5:1 B4:2' if k == 0 else 'E5:1 D#5:0.25 E5:0.75 G4:2 A4:1.5 G#4:0.25 A4:0.25 C5:2 D5:0.5 E5:0.25 D5:0.25 C5:1 B4:1.75 A#4:0.25'); p.line('lead', k + 12, 'C5:4')
p.done(); add('r03-ornamented-repeat', 'Second time ornamented with chromatic neighbours', p, [[0, 'C', 'major']], traps=p.find('lead', pc=3) + p.find('lead', pc=8) + p.find('lead', pc=10))
p = phrygian(); i = p.find('bass', 16, 17)[0]; tp = p.n[i][2]; p.n[i][2] += 12; add('x01-octave-error', 'One bass note an octave too high', p, EP, [i], kind='octave', truth={i: tp}, decidable='weakly', note='Pitch class is right, so harmony has nothing to say.')
p = phrygian(); i = p.find('keys', 20, 21, pc=0)[0]; q = p.n.pop(i); add('x02-missing-note', 'The C of one A minor chord is missing', p, EP, [], kind='missing', decidable='no', note='Missing: onset 20, C4. Leaving out a chord tone is ordinary writing.')
p = phrygian(); i = p.find('lead', 5, 5.5)[0]; o = p.n[i]; p.n.append([o[0] + 0.8, 0.7, o[2], o[3]]); o[1] = 0.75; p.done(); add('x03-split-note', 'A held C5 split into two', p, EP, [j for j in p.find('lead', 5.7, 5.9)], kind='fragment', decidable='weakly', note='Could be a repeated note.')
p = phrygian(); i = p.find('lead', 33, 33.5)[0]; p.n[i][0] += 0.3; p.done(); add('x04-late-onset', 'One melody note 0.3 quarters late', p, EP, p.find('lead', 33.2, 33.4), kind='timing', decidable='no', note='Could be phrasing. Not a pitch question.')
p = phrygian()
for i in p.find('lead', 32, 48): p.n.append([p.n[i][0], p.n[i][1], p.n[i][2] + 12, 'keys'])
p.n += [[x[0], x[1], x[2], 'keys'] for x in [p.n[i] for i in p.find('lead', 48, 56)]]; p.done(); add('x05-doublings', 'Octave and unison doublings', p, EP, traps=[], note='Written doublings look like overtones and duplicates.')
p = back(P(), 'Emaj F Emaj Am F Emaj Dm Emaj')
for b, x in enumerate(['G#4:1 B4:1 E5:2', 'F5:1 E5:1 C5:2', 'B4:1 G#4:1 E4:2', 'A4:1 C5:1 E5:2', 'F5:1 C5:1 A4:2', 'G#4:2 B4:2', 'A4:1 D5:1 F5:2', 'E5:4']): p.line('lead', 4 * b, x)
p.done(); i = p.find('lead', 9, 9.5)[0]; tp = p.n[i][2]; p.n[i][2] -= 1; add('p09-phrygian-dominant-one-wrong', 'E Phrygian dominant: G natural for G sharp once', p, [[0, 'E', 'phrygian-dominant']], [i], traps=[j for j in p.find(pc=8)], kind='semitone', truth={i: tp}, decidable='likely')
def vl(x):
    b = [x & 127]; x >>= 7
    while x: b.insert(0, x & 127 | 128); x >>= 7
    return bytes(b)
def smf(notes, path, ppq=480):
    parts = sorted({x[3] for x in notes}); tr = [b'\x00\xff\x51\x03' + (600000).to_bytes(3, 'big') + b'\x00\xff\x58\x04\x04\x02\x18\x08\x00\xff\x2f\x00']
    for c, q in enumerate(parts):
        ev = []
        for t, d, pch, pt in notes:
            if pt == q: a = round(t * ppq); ev += [(a, 1, bytes([0x90 | c, pch, 80])), (a + max(1, round(d * ppq)), 0, bytes([0x80 | c, pch, 0]))]
        ev.sort(key=lambda x: (x[0], x[1])); o = b'\x00\xff\x03' + vl(len(q)) + q.encode(); last = 0
        for t, _, b in ev: o += vl(t - last) + b; last = t
        tr.append(o + b'\x00\xff\x2f\x00')
    with open(path, 'wb') as f:
        f.write(b'MThd' + struct.pack('>IHHH', 6, 1, len(tr), ppq))
        for t in tr: f.write(b'MTrk' + struct.pack('>I', len(t)) + t)
if __name__ == '__main__':
    out = sys.argv[1]; os.makedirs(out, exist_ok=True); man = []
    for f in F:
        p = f.pop('p'); g = lambda x: ('%g' % x)
        with open(f'{out}/{f["name"]}.tsv', 'w') as h:
            h.write(f'# {f["title"]}\n# id onset_quarters duration_quarters midi_pitch part\n')
            for i, (t, d, q, k) in enumerate(p.n): h.write(f'n{i} {g(t)} {g(d)} {q} {k}\n')
        smf(p.n, f'{out}/{f["name"]}.mid'); f['errors'] = [f'n{i}' for i in f['errors']]; f['traps'] = [f'n{i}' for i in f['traps']]; f['true_pitch'] = {f'n{k}': v for k, v in f['true_pitch'].items()}; f['notes'] = len(p.n); man.append(f)
    json.dump(dict(format=1, times='quarter notes from the start', true_pitch='-1 means the note should not exist', fixtures=man), open(f'{out}/manifest.json', 'w'), indent=1); print(len(man), 'fixtures')
