"""E5: detectors on real Basic Pitch errors. Train on injected errors (dev scores) or on natural errors (leave-one-piece-out)."""
import warnings; warnings.filterwarnings('ignore'); import nat, feats as FT, pickle, numpy as np, json; from fit import *; from joblib import Parallel, delayed
J=nat.load()
def toq(o,t):
    b=o['beats']; i=np.arange(len(b)); return np.interp(t,b,i,left=None,right=None)+np.where(t<b[0],(t-b[0])/(b[1]-b[0]),0)+np.where(t>b[-1],(t-b[-1])/(b[-1]-b[-2]),0)
def fe(o,mode):
    e=o['est']; a=toq(o,e[:,0]); d=np.maximum(toq(o,e[:,1])-a,.06); bar=4.; b0=0.
    if o['kind']=='maestro':
        ks=[(float(toq(o,np.array([k[0]]))[0]),('k',(7*k[2])%12,0)) for k in o['ks']]; ks[0]=(-1e9,ks[0][1])
        dq=toq(o,o['downs']); bar=float(np.median(np.diff(dq))) if len(dq)>2 else 4.; b0=float(dq[0]) if len(dq) else 0.
    else: ks=o['regs']
    X,nm,_=FT.feats(a,d,e[:,2].astype(int),keys='auto' if mode=='auto' else ks,grid=4,bar=bar,bar0=b0)
    r=o['ref']; y=(o['em']<0).astype(int); same=np.zeros(len(e),bool)
    for j in np.where(y)[0]: same[j]=((r[:,0]<=e[j,0]+.05)&(r[:,1]>e[j,0]+.02)&(r[:,2]==e[j,2])).any()
    return X,nm,y,same,e[:,3]
def boot(y,s,g,n=200):
    u=np.unique(g); r=np.random.default_rng(0); ix=[np.where(g==x)[0] for x in u]; v=[]
    for _ in range(n): k=np.concatenate([ix[i] for i in r.integers(0,len(u),len(u))]); v.append(AP(y[k],s[k]))
    return np.quantile(v,[.025,.975])
if __name__=='__main__':
    out={}
    for mode in('auto','declared'):
        R=Parallel(4)(delayed(fe)(o,mode) for o in J); nm=np.array(R[0][1]); b=np.array([k[0]!='X' for k in nm]); grp=np.array([k.split('_')[0] for k in nm])
        d=pickle.load(open('/home/user/lab/f/auto2_dev.pkl','rb')); inj=lr().fit(d['X'][:,b],d['y']); ov=pickle.load(open('/home/user/lab/f/overtone_dev.pkl','rb')); inv=lr().fit(ov['X'][:,b],ov['y'])
        for kind in('maestro','render'):
            I=[i for i,o in enumerate(J) if o['kind']==kind]; X=np.vstack([R[i][0] for i in I]); y=np.concatenate([R[i][2] for i in I]); sm=np.concatenate([R[i][3] for i in I]); v=np.concatenate([R[i][4] for i in I]); g=np.concatenate([[i]*len(R[i][2]) for i in I])
            k=~sm; X,y,v,g=X[k],y[k],v[k],g[k]       # wrong-pitch / spurious only; fragments of a right pitch are a different task
            L={}; L['out of collection']=X[:,0]; L['harmony gain']=X[:,2]; L['injected-semitone model']=inj.decision(X[:,b]); L['injected-overtone model']=inv.decision(X[:,b]); L['short duration']=-X[:,list(nm).index('R_logdur')]; L['engine amplitude (low)']=-v
            L['natural-trained, symbolic']=cv(lr,X[:,b],y,g); L['natural-trained, H+K+L only']=cv(lr,X[:,np.isin(grp,list('HKL'))],y,g); L['natural-trained, P+R+M']=cv(lr,X[:,np.isin(grp,list('PRM'))],y,g); L['natural-trained, symbolic GB']=cv(gb,X[:,b],y,g); L['natural-trained, symbolic+amplitude']=cv(lr,np.c_[X[:,b],v],y,g); L['natural-trained, amplitude+duration']=cv(lr,np.c_[X[:,nm=='R_logdur'],v],y,g)
            print('\n',mode,kind,len(y),'base rate',y.mean().round(3))
            for n,s in L.items(): ci=boot(y,s,g); print(f'{n:38s} AP {AP(y,s):.3f} [{ci[0]:.3f},{ci[1]:.3f}] AUC {AUC(y,s):.3f} R@P.8 {r_at_p(y,s,.8):.3f}'); out[f'{mode}/{kind}/{n}']=[len(y),y.mean(),AP(y,s),*ci,AUC(y,s),r_at_p(y,s,.8)]
    json.dump(out,open('../nat_eval.json','w'),indent=1)
