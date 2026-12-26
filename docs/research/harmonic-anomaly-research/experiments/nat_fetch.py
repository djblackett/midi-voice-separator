import csv, json, os, sys
from concurrent.futures import ThreadPoolExecutor
from remotezip import RemoteZip
D='/home/user/lab/data/'; URL="https://storage.googleapis.com/magentadata/datasets/maestro/v3.0.0/maestro-v3.0.0.zip"
A=json.load(open(D+'asap/asap_annotations.json')); M=list(csv.DictReader(open(D+'asap/metadata.csv')))
v3={r['midi_filename'] for r in csv.DictReader(open(D+'maestro/v3.csv'))}
seen=set(); pick=[]; cnt={}
for r in M:
    if not r['maestro_audio_performance']: continue
    mf=r['maestro_midi_performance'].replace('{maestro}/',''); af=r['maestro_audio_performance'].replace('{maestro}/','')
    if mf not in v3: continue
    k=(r['composer'],r['title']); an=A.get(r['midi_performance'])
    if k in seen or an is None or not an['perf_key_signatures'] or not an['score_and_performance_aligned']: continue
    if cnt.get(r['composer'],0)>=3: continue
    seen.add(k); cnt[r['composer']]=cnt.get(r['composer'],0)+1
    pick.append(dict(comp=r['composer'],title=r['title'],midi=mf,audio=af,start=float(r['start'] or 0),end=float(r['end']) if r['end'] else None,key=r['midi_performance'],folder=r['folder']))
print(len(pick),cnt)
def get(n):
    if os.path.exists(D+'maestro/maestro-v3.0.0/'+n): return n
    with RemoteZip(URL) as z: z.extract('maestro-v3.0.0/'+n,D+'maestro/')
    return n
names=sorted({n for p in pick for n in (p['midi'],p['audio'])})
with ThreadPoolExecutor(6) as ex:
    for n in ex.map(get,names): pass
json.dump(pick,open(D+'maestro/pick.json','w'),indent=1); print('done')
