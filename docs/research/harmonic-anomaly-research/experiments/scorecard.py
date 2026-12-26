"""Can a hand-checkable scorecard with few whole-number points and no learned harmony tables come close? chosen on dev only."""
import warnings; warnings.filterwarnings('ignore'); from common import *; import model as M, core as C, feats as FT; from fit import *; from joblib import Parallel, delayed; from e1_dev import bars; import sys, json
def handtables():
    deg=np.zeros((2,12)); 
    for m,(s,ex) in enumerate(((C.MAJ,()),(C.NMIN,(9,11)))):
        deg[m]=.012
        for x in s: deg[m,x]=.115
        for x in ex: deg[m,x]=.05
        deg[m,0]=.2; deg[m,7]=.19
    deg/=deg.sum(1,keepdims=True); ch=np.zeros((2,12,C.NQ))
    for m in(0,1):
        pr=C.chord_prior(C.mask(0,C.XMIN if m else C.MAJ))
        for r in range(12):
            for q in range(C.NQ): ch[m,r,q]=pr[r*C.NQ+q]*(3 if r in(0,7) else 1)
    return dict(deg=deg,chord=ch)
def one(p,rate,hand):
    if hand: M.TB=handtables(); M._cache.clear()
    a=crop(p,1200,1); rng=np.random.default_rng([1,int(rate*1e5),sum(map(ord,p['id']))]); on,du,pp,y,tr=FT.corrupt(a[:,0],a[:,1],a[:,2],rate,rng); X,nm,r=FT.feats(on,du,pp,**bars(p,a)); return X,y,nm
if __name__=='__main__':
    d=pickle.load(open('/home/user/lab/f/auto2_dev.pkl','rb')); h=pickle.load(open('/home/user/lab/f/auto2_held.pkl','rb')); nm=np.array(d['nm']); g=np.array(d['corp'])[d['pid']]; y=d['y']; sub=np.random.default_rng(0).random(len(y))<.4
    # forward selection on dev, fast subsample
    # forward selection (dev, 5-fold by corpus, 40% subsample) picked these in this order: AP .296 .528 .581 .615 .636 .654 .671
    ch=[list(nm).index(k) for k in('H_gain','S_minor','S_support','L_long','P_clashgain','T_minor','T_support')]
    m=lr().fit(d['X'][:,ch],y); raw=m.w[1:]/m.s; pts=np.round(raw/np.abs(raw).min()*1) if False else np.round(raw*2)/2; pts=np.where(pts==0,np.sign(raw)*.5,pts); out={'features':[str(nm[c]) for c in ch],'points':pts.tolist()}; print(dict(zip(out['features'],pts)))
    for lab,D in(('dev',d),('held',h)): s=D['X'][:,ch]@pts; print(lab,'8-feature logistic',round(AP(D['y'],m.decision(D['X'][:,ch])),3),'rounded points',round(AP(D['y'],s),3)); out[lab]=[AP(D['y'],m.decision(D['X'][:,ch])),AP(D['y'],s),r_at_p(D['y'],s,.5),r_at_p(D['y'],s,.8)]
    R=Parallel(4)(delayed(one)(p,.02,True) for p in held); X=np.vstack([r[0] for r in R]); z=np.concatenate([r[1] for r in R]); s=X[:,ch]@pts; out['held_handtables']=[AP(z,s),r_at_p(z,s,.5),r_at_p(z,s,.8)]; print('held, hand-set harmony tables + rounded points',out['held_handtables'])
    json.dump(out,open('../scorecard.json','w'),indent=1)
