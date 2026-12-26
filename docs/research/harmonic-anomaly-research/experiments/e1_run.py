"""extract features for one configuration. usage: e1_run.py name  -> /home/user/lab/f/{name}_{dev|held}.pkl"""
from common import *; import feats as FT, sys, os, time
from joblib import Parallel, delayed
from e1_dev import bars
CF={'auto2':{},'clean':dict(rate=0),'regions':dict(keys='local'),'global':dict(keys='global'),'guided':dict(keys='global',bonus=.5),'noloo':dict(loo=False),'parts':dict(part=True),
 'r005':dict(rate=.005),'r05':dict(rate=.05),'r10':dict(rate=.10),'octave':dict(kind='octave'),'overtone':dict(kind='overtone'),'random':dict(kind='random'),'adjacent':dict(kind='adjacent'),
 'solo_auto':dict(solo=True),'solo_regions':dict(solo=True,keys='local'),'solo_global':dict(solo=True,keys='global'),'solo_ctx':dict(solo='ctx')}
def one(p,rate=.02,kind='semitone',keys='auto',bonus=0.,loo=True,part=False,seed=1,maxn=1200,solo=False):
    a=crop(p,maxn,seed); rng=np.random.default_rng([seed,int(rate*1e5),sum(map(ord,p['id']))])
    if solo:  # keep only the busiest part (staff+voice); 'ctx' = corrupt that part only but keep the others as context
        k=a[:,4]*10+a[:,5]; u,c=np.unique(k,return_counts=True); sel=k==u[c.argmax()]
        if sel.sum()<60: return None
        if solo is True: a=a[sel]; sel=np.ones(len(a),bool)
        else:
            on,du,pp,y,tr=FT.corrupt(a[sel,0],a[sel,1],a[sel,2],rate,rng,kind); P2=a[:,2].astype(int).copy(); P2[sel]=pp; Y=np.zeros(len(a),int); Y[sel]=y; T2=a[:,2].astype(int).copy()
            X,nm,r=FT.feats(a[:,0],a[:,1],P2,keys=keys if keys=='auto' else regions(p,keys),bonus=bonus,loo=loo,part=k,**bars(p,a)); return X[sel],Y[sel],nm,T2[sel],P2[sel],a[sel]
    if rate: on,du,pp,y,tr=FT.corrupt(a[:,0],a[:,1],a[:,2],rate,rng,kind)
    else: on,du,pp=a[:,0],a[:,1],a[:,2].astype(int); y=np.zeros(len(a),int); tr=pp
    ks=keys if keys=='auto' else regions(p,keys)
    X,nm,r=FT.feats(on,du,pp,keys=ks,bonus=bonus,loo=loo,part=(a[:,4]*10+a[:,5]) if part else None,**bars(p,a))
    return X.astype(np.float32),y,nm,tr,pp,(a if kind in('semitone','octave') else np.c_[on,du,pp])
if __name__=='__main__':
    os.makedirs('/home/user/lab/f',exist_ok=True)
    for name in sys.argv[2:]:
        for s,Q in (('dev',dev),('held',held)):
            if s not in sys.argv[1].split(','): continue
            t=time.time(); R=Parallel(4)(delayed(one)(p,**CF[name]) for p in Q); k=[i for i,r in enumerate(R) if r is not None]
            pickle.dump(dict(X=np.vstack([R[i][0] for i in k]),y=np.concatenate([R[i][1] for i in k]),nm=R[k[0]][2],tr=np.concatenate([R[i][3] for i in k]),p=np.concatenate([R[i][4] for i in k]),
              pid=np.concatenate([[i]*len(R[i][1]) for i in k]),ids=[p['id'] for p in Q],corp=[p['corpus'] for p in Q]),open(f'/home/user/lab/f/{name}_{s}.pkl','wb')); print(name,s,len(k),round(time.time()-t,1),flush=True)
