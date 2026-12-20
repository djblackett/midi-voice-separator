import csv, os, sys
from concurrent.futures import ThreadPoolExecutor
from remotezip import RemoteZip
URL="https://storage.googleapis.com/magentadata/datasets/maestro/v3.0.0/maestro-v3.0.0.zip"
comp=["Domenico Scarlatti","Sergei Rachmaninoff","Franz Schubert","Frédéric Chopin","Claude Debussy","Johann Sebastian Bach","Joseph Haydn","Wolfgang Amadeus Mozart"]
rows=[r for r in csv.DictReader(open('maestro-v3.0.0.csv')) if r['split']=='test' and float(r['duration'])<260]
pick={}
for r in sorted(rows,key=lambda r:float(r['duration'])):
    if r['canonical_composer'] in comp and r['canonical_composer'] not in pick: pick[r['canonical_composer']]=r
def get(name):
    with RemoteZip(URL) as z:
        z.extract('maestro-v3.0.0/'+name, '.')
    return name
names=[]
for r in pick.values(): names += [r['midi_filename'], r['audio_filename']]
with ThreadPoolExecutor(6) as ex:
    for n in ex.map(get,names): print('got',n,flush=True)
with open('manifest.tsv','w') as f:
    for c,r in pick.items(): f.write('\t'.join([c,r['canonical_title'],r['year'],r['midi_filename'],r['audio_filename'],r['duration']])+'\n')
