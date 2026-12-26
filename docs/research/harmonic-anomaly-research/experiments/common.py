import pickle, numpy as np
P=pickle.load(open('/home/user/lab/cache_dcml.pkl','rb'))
DEV={'beethoven_piano_sonatas','ABC','mozart_piano_sonatas','corelli','chopin_mazurkas','schumann_kinderszenen','tchaikovsky_seasons','schubert_winterreise'}
dev=[p for p in P if p['corpus'] in DEV]; held=[p for p in P if p['corpus'] not in DEV]
import core as C
QI={q:i for i,(q,_) in enumerate(C.QUAL)}
def crop(p,maxn=1500,seed=0):
    """contiguous window starting on a note onset, at most maxn notes; harmony list clipped lazily"""
    a=p['notes']; a=a[a[:,1]>0]
    if len(a)<=maxn: return a
    r=np.random.default_rng([seed,len(a)]); s=r.integers(0,len(a)-maxn); 
    return a[s:s+maxn]
def harm_at(p,q):
    H=p['harm']; qs=np.array([h[0] for h in H]); i=np.maximum(np.searchsorted(qs,np.asarray(q)+1e-6,'right')-1,0)
    return i
def regions(p,level):
    H=p['harm']
    if level=='global': return [(-1e9,('k',H[0][9],H[0][10]))]
    out=[]
    for h in H:
        k=('k',h[2],h[3])
        if not out or out[-1][1]!=k: out.append((h[0] if out else -1e9,k))
    return out
