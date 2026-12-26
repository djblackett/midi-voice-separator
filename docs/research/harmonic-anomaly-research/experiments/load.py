"""Load DCML corpora note tables + harmony labels, and POP909, into plain arrays. Read-only on data."""
import csv, glob, os, pickle, sys
from fractions import Fraction
import numpy as np
D='/home/user/lab/data/'
STEP={'C':0,'D':2,'E':4,'F':5,'G':7,'A':9,'B':11}
def pc_of(name):
    p=STEP[name[0].upper()]
    return (p+name.count('#')-name[1:].count('b'))%12
MAJ=[0,2,4,5,7,9,11]; MIN=[0,2,3,5,7,8,10]
ROM={'I':0,'II':1,'III':2,'IV':3,'V':4,'VI':5,'VII':6}
def rel(num, minor):
    """semitones of a roman numeral above a tonic; returns (semi, is_minor)"""
    acc=0; s=num
    while s and s[0] in '#b':
        acc+=1 if s[0]=='#' else -1; s=s[1:]
    base=(MIN if minor else MAJ)[ROM[s.upper()]]
    return (base+acc)%12, s.islower()
def fr(x):
    if x in ('',None): return None
    return float(Fraction(x)) if '/' in x else float(x)
def dcml_piece(corp,name):
    base=f'{D}dcml_{corp}/'
    rows=list(csv.DictReader(open(f'{base}notes/{name}.notes.tsv'),delimiter='\t'))
    out=[]; open_={}
    for r in rows:
        q=fr(r['quarterbeats']); 
        if q is None or not r['midi']: continue
        d=fr(r['duration_qb']) or 0.0
        g=bool(r.get('gracenote')); m=int(float(r['midi'])); tp=int(float(r['tpc'])); st=int(float(r['staff'])); v=int(float(r['voice']))
        t=r['tied']
        mo=fr(r['mn_onset']) or 0.0
        if g: out.append([q-0.12,0.12,m,tp,st,v,mo*4,1]); continue
        if t in ('0','-1'):
            k=open_.get((st,m))
            if k is not None and abs(out[k][0]+out[k][1]-q)<1e-6:
                out[k][1]+=d
                if t=='-1': open_.pop((st,m),None)
                continue
        out.append([q,d,m,tp,st,v,mo*4,0])
        if t in ('1','0'): open_[(st,m)]=len(out)-1
    a=np.array(out,float)
    if len(a)<50: return None
    a=a[np.lexsort((a[:,2],a[:,0]))]
    ts=rows[0]['timesig']
    # measures
    ms=[]
    for r in csv.DictReader(open(f'{base}measures/{name}.measures.tsv'),delimiter='\t'):
        q=fr(r.get('quarterbeats') or '')
        if q is not None: ms.append((q,int(r['keysig'] or 0),r['timesig']))
    H=[]
    p=f'{base}harmonies/{name}.harmonies.tsv'
    if not os.path.exists(p): return None
    for r in csv.DictReader(open(p),delimiter='\t'):
        q=fr(r['quarterbeats']); 
        if q is None or not r.get('chord') or not r.get('chord_tones') or not r['globalkey']: continue
        gk=r['globalkey']; gm=gk[0].islower(); g=pc_of(gk)
        try:
            tonic=g; mi=gm
            for part in reversed(r['localkey'].split('/')):
                s,mi=rel(part,mi); tonic=(tonic+s)%12
            ct=[(tonic+7*int(x))%12 for x in r['chord_tones'].split(',')]
            at=[(tonic+7*int(x))%12 for x in r['added_tones'].split(',')] if r.get('added_tones') else []
            root=(tonic+7*int(float(r['root'])))%12; bass=(tonic+7*int(float(r['bass_note'])))%12
        except Exception as e: continue
        H.append((q,fr(r['duration_qb']) or 0.0,tonic,int(mi),root,bass,r['chord_type'],tuple(ct),tuple(at),g,int(gm)))
    if len(H)<5: return None
    return dict(corpus=corp,id=f'{corp}/{name}',notes=a,harm=H,measures=ms,ts=ts)
def load_dcml():
    P=[]
    for d in sorted(glob.glob(D+'dcml_*')):
        c=os.path.basename(d)[5:]
        for f in sorted(glob.glob(d+'/notes/*.notes.tsv')):
            n=os.path.basename(f)[:-10]
            try: p=dcml_piece(c,n)
            except Exception as e: print('ERR',c,n,repr(e)[:100]); continue
            if p: P.append(p)
    return P
if __name__=='__main__':
    P=load_dcml(); pickle.dump(P,open('/home/user/lab/cache_dcml.pkl','wb'))
    import collections
    C=collections.Counter(); N=collections.Counter()
    for p in P: C[p['corpus']]+=1; N[p['corpus']]+=len(p['notes'])
    for c in C: print(c,C[c],N[c])
    print(len(P),sum(N.values()))
