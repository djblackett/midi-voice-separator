"""E1s: systematic errors. One pitch class (a member of the annotated local key) is shifted by the same semitone in a fraction f of its occurrences."""
from common import *; import feats as FT, sys, warnings; warnings.filterwarnings('ignore'); from fit import *; from joblib import Parallel, delayed; from e1_dev import bars
def one(p,f,keys,bonus,seed=1,scope='all',maxn=1000):
    a=crop(p,maxn,seed); rng=np.random.default_rng([seed,int(f*100),sum(map(ord,p['id']))]); pp=a[:,2].astype(int).copy(); pc=pp%12; i=harm_at(p,a[:,0]); H=p['harm']
    L=[C.mask(h[2],C.NMIN if h[3] else C.MAJ) for h in H]; K=np.array([L[j] for j in i]); cnt=np.bincount(pc,minlength=12)
    k=a[:,4]*10+a[:,5]
    if scope=='part': u,c=np.unique(k,return_counts=True); sel=k==u[c.argmax()]
    else: sel=np.ones(len(a),bool)
    order=rng.permutation(12); done=False
    for c in order:                       # need a class used often enough whose semitone neighbour is outside the key where it occurs
        d=int(rng.choice([-1,1])); w=np.where((pc==c)&sel)[0]
        if len(w)<8 or K[w,c].mean()<.9: continue
        for d in (d,-d):
            if (~K[w,(c+d)%12]).mean()>.9: done=True; break
        if done: break
    if not done: return None
    w=w[rng.random(len(w))<f]; 
    if len(w)<3: return None
    pp[w]+=d; y=np.zeros(len(a),int); y[w]=1
    X,nm,r=FT.feats(a[:,0],a[:,1],pp,keys=keys if keys=='auto' else regions(p,keys),bonus=bonus,**bars(p,a))
    return X,y,nm
if __name__=='__main__':
    Q=dev[2::4] if sys.argv[1]=='dev' else held[::2]; tr={}
    for n in ('auto2','regions','global','guided'):
        d=pickle.load(open(f'/home/user/lab/f/{n}_dev.pkl','rb')); nm=np.array(d['nm']); b=np.array([k[0]!='X' for k in nm]); keep=~np.isin(np.array(d['ids'])[d['pid']],[p['id'] for p in Q])
        tr[n]=lr().fit(d['X'][keep][:,b],d['y'][keep])
    out={}
    print('f    keymode   n_err%  AP   recall@2flags/100notes  | out-of-collection: recall, precision')
    for scope in('all','part'):
      for f in (.1,.3,.6,1.0):
        for n,(k,bo) in dict(auto2=('auto',0),regions=('local',0),**{'global':('global',0),'guided':('global',.5)}).items():
            R=[r for r in Parallel(4)(delayed(one)(p,f,k,bo,1,scope) for p in Q) if r]; X=np.vstack([r[0] for r in R]); y=np.concatenate([r[1] for r in R])
            s=np.concatenate([tr[n].decision(r[0][:,b]) for r in R]); 
            rec=np.mean([ (r[1][np.argsort(-tr[n].decision(r[0][:,b]))[:max(1,round(.02*len(r[1])))]].sum()/r[1].sum()) for r in R])
            o=X[:,0]>0; out[f'{scope}/{f}/{n}']=[len(R),y.mean(),AP(y,s),rec,y[o].sum()/y.sum(),y[o].mean()]
            print(scope,f'{f:.1f} {n:8s} n={len(R)} {100*y.mean():.2f}  {AP(y,s):.3f}  {rec:.3f} | {y[o].sum()/y.sum():.3f} {y[o].mean():.3f}',flush=True)
    import json; json.dump(out,open(f'../e1s_{sys.argv[1]}.json','w'),indent=1)
