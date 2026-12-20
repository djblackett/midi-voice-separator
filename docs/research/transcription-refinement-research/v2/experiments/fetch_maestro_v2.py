"""V2: fetch 8 further MAESTRO v3 test-split performances (new pieces, new years) by HTTP range reads.
Run from data/maestro: python -I ../../exp/fetch_maestro_v2.py   -> writes manifest_v2.tsv"""
import csv
from concurrent.futures import ThreadPoolExecutor
from remotezip import RemoteZip
URL = "https://storage.googleapis.com/magentadata/datasets/maestro/v3.0.0/maestro-v3.0.0.zip"
rows = [r for r in csv.DictReader(open('maestro-v3.0.0.csv')) if r['split'] == 'test']
old = [l.split('\t')[1] for l in open('manifest.tsv')]
want = ["Ludwig van Beethoven", "Franz Liszt", "Robert Schumann", "Alexander Scriabin", "Frédéric Chopin",
        "Johann Sebastian Bach", "Franz Schubert", "Claude Debussy"]
pick = []
for c in want:
    cand = sorted([r for r in rows if r['canonical_composer'] == c and r['canonical_title'] not in old
                   and float(r['duration']) < 300], key=lambda r: float(r['duration']))
    pick.append(cand[0])
def get(name):
    with RemoteZip(URL) as z:
        z.extract('maestro-v3.0.0/' + name, '.')
    return name
names = [n for r in pick for n in (r['midi_filename'], r['audio_filename'])]
with ThreadPoolExecutor(6) as ex:
    for n in ex.map(get, names):
        print('got', n, flush=True)
with open('manifest_v2.tsv', 'w') as f:
    for r in pick:
        f.write('\t'.join([r['canonical_composer'], r['canonical_title'], r['year'], r['midi_filename'],
                           r['audio_filename'], r['duration']]) + '\n')
