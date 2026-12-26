"""E1 on dev: 5-fold by corpus. injected semitone errors at 2%."""
from common import *; import feats as FT, time, sys
from joblib import Parallel, delayed
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.metrics import average_precision_score as AP, roc_auc_score as AUC
def bars(p,a):
    m=p['ts'].split('/'); bar=4*int(m[0])/int(m[1]); q=p['measures']; b0=next((x[0] for x in q[1:2]),0.0) 
    return dict(bar=bar,beat=1.5 if m[1]=='8' and int(m[0])%3==0 else 1.0,bar0=b0)
def one(p,rate=.02,kind='semitone',keys='auto',bonus=0.,loo=True,part=False,seed=1,maxn=1500):
    a=crop(p,maxn,seed); rng=np.random.default_rng([seed,abs(hash(p['id']))%1000 if False else sum(map(ord,p['id']))])
    on,du,pp,y,tr=FT.corrupt(a[:,0],a[:,1],a[:,2],rate,rng,kind)
    ks=keys if keys=='auto' else regions(p,keys)
    X,nm,r=FT.feats(on,du,pp,keys=ks,bonus=bonus,loo=loo,part=(a[:,4]*10+a[:,5]) if part and kind in('semitone','octave') else None,**bars(p,a))
    return X,y,nm,tr,pp
if __name__=='__main__':
    t=time.time(); R=Parallel(4)(delayed(one)(p) for p in dev[::3]); nm=R[0][2]; print('feat',time.time()-t,len(R))
    X=np.vstack([r[0] for r in R]); y=np.concatenate([r[1] for r in R]); g=np.concatenate([[p['corpus']]*len(r[1]) for p,r in zip(dev[::3],R)])
    pickle.dump((X,y,g,nm),open('/home/user/lab/dev_e1.pkl','wb')); print(X.shape,y.mean())
    for j,k in enumerate(nm): 
        print(f"{k:16s} AUC {AUC(y,X[:,j]):.3f} AP {max(AP(y,X[:,j]),AP(y,-X[:,j])):.3f}")
