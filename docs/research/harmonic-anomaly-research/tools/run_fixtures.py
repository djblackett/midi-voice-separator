#!/usr/bin/env python3
"""Runs the reference program over the fixtures, automatic and declared, and writes fixtures/expected.json and results/fixtures.md.
usage: python3 -I tools/run_fixtures.py PATH_TO_notectx FIXTURE_DIR RESULTS_DIR"""
import json, subprocess, sys
b, fx, res = sys.argv[1:4]; man = json.load(open(fx + '/manifest.json')); exp = {}; NORMAL, STRICT = 3.0, 4.5
def run(f, dec):
    a = [b, 'review', f'{fx}/{f["name"]}.tsv', '--grid', str(f['grid'])]
    for s, t, n in (f['declare'] if dec else []): a += ['--declare', f'{s}:{t}:{n}']
    r = [l.split('\t') for l in subprocess.run(a, capture_output=True, text=True, check=True).stdout.splitlines()[1:]]
    return sorted([dict(id=x[0], onset=float(x[1]), pitch=int(x[2]), points=float(x[3]), outside=x[4] == '1', chord=x[5], alternative=int(x[6]), text=x[8]) for x in r], key=lambda x: -x['points'])
L = ['# What the reference program does on each fixture', '', 'Flagged = 3 points or more ("normal"). "Rank" is the place of the real error among all notes. Traps are correct notes that a naive tool would mark.', '', '| Fixture | Notes | Real errors | Decidable from notes? | Setting | Outside the collection | Flagged | Errors flagged | Best rank of an error | Correct notes flagged |', '|---|--:|--:|---|---|--:|--:|--:|--:|--:|']
T = []
for f in man['fixtures']:
    exp[f['name']] = {}
    for s in (['automatic', 'declared'] if f['declare'] else ['automatic']):
        r = run(f, s == 'declared'); fl = [x for x in r if x['points'] >= NORMAL]; e = set(f['errors']); rank = min([i + 1 for i, x in enumerate(r) if x['id'] in e], default=None)
        exp[f['name']][s] = dict(flagged=[x['id'] for x in fl], outside=sorted([x['id'] for x in r if x['outside']], key=lambda z: int(z[1:])), points={x['id']: round(x['points'], 3) for x in r[:5]}, first_alternative={x['id']: x['alternative'] for x in r if x['id'] in e})
        hit = sum(x['id'] in e for x in fl); L.append(f'| {f["name"]} | {f["notes"]} | {len(e)} | {f["decidable_from_notes"]} | {s} | {sum(x["outside"] for x in r)} | {len(fl)} | {hit} | {rank or "–"} | {len(fl) - hit} |')
        for x in (fl[:2] if s == ('declared' if f['declare'] else 'automatic') else []): T.append(f'- **{f["name"]}** · {x["id"]}, quarter {x["onset"]:g} · {x["points"]:.1f} points · {"real error" if x["id"] in e else "correct note"}: {x["text"]}')
json.dump(exp, open(fx + '/expected.json', 'w'), indent=1); open(res + '/fixtures.md', 'w').write('\n'.join(L + ['', '## The sentences it produces', ''] + T) + '\n'); print('\n'.join(L[4:] + T))
