"""E-modes: mostly diatonic major-key passages recast into other seven-note collections, then corrupted. Automatic (major/minor only) vs declared collection."""
import sys, json, warnings; warnings.filterwarnings('ignore'); from common import *; import feats as FT, model as M; from fit import *; from joblib import Parallel, delayed; from e1_dev import bars
SC={'ionian':(0,2,4,5,7,9,11),'dorian':(0,2,3,5,7,9,10),'phrygian':(0,1,3,5,7,8,10),'lydian':(0,2,4,6,7,9,11),'mixolydian':(0,2,4,5,7,9,10),'aeolian':(0,2,3,5,7,8,10),'locrian':(0,1,3,5,6,8,10),'harmonic minor':(0,2,3,5,7,8,11),'melodic minor':(0,2,3,5,7,9,11),'phrygian dominant':(0,1,4,5,7,8,10),'lydian dominant':(0,2,4,6,7,9,10),'double harmonic':(0,1,4,5,7,8,11)}
DEG={0:(0,0),1:(0,1),2:(1,0),3:(1,1),4:(2,0),5:(3,0),6:(3,1),7:(4,0),8:(4,1),9:(5,0),10:(6,-1),11:(6,0)}
def recast(p,sc,ton_new=None,maxn=700):
    """longest run annotated in one major key; every note keeps its scale degree, chromatic notes keep their inflection"""
    H=p['harm']; R=regions(p,'local'); a=p['notes']; a=a[a[:,1]>0]; best=None
    for i,(t,k) in enumerate(R):
        e=R[i+1][0] if i+1<len(R) else 1e9
        if k[2]==0:
            m=(a[:,0]>=t)&(a[:,0]<e)
            if m.sum()>=150 and (best is None or m.sum()>best[0].sum()): best=(m,k[1])
    if best is None: return None
    b=a[best[0]][:maxn].copy(); T=best[1]; q=b[:,2].astype(int)-T; o,d=q//12,q%12; n=[]
    for x,y in zip(o,d): g,al=DEG[int(y)]; n.append(12*x+sc[g]+al)
    b[:,2]=np.array(n)+T; return b,T
def one(p,name,mode,kind,seed=5):
    r=recast(p,SC[name]); 
    if r is None: return None
    a,T=r; rng=np.random.default_rng([seed,sum(map(ord,p['id']))]); pp=a[:,2].astype(int).copy(); y=np.zeros(len(a),int); col=C.mask(T,SC[name])
    if kind=='isolated': _,_,pp,y,_=FT.corrupt(a[:,0],a[:,1],a[:,2],.02,rng)
    elif kind=='systematic':
        k=a[:,4]*10+a[:,5]; u,c=np.unique(k,return_counts=True); sel=k==u[c.argmax()]
        for c0 in rng.permutation(12):
            w=np.where((pp%12==c0)&sel)[0]; ds=[d for d in(-1,1) if not col[(c0+d)%12]]
            if col[c0] and len(w)>=6 and ds: pp[w]+=int(rng.choice(ds)); y[w]=1; break
        else: return None
    ks={'auto':'auto','declared':[(-1e9,('c',tuple(col.tolist()),T))],'relative_major_minor':None}[mode]
    X,nm,_=FT.feats(a[:,0],a[:,1],pp,keys=ks,**bars(p,a)); return X,y,nm
if __name__=='__main__':
    Q=(dev[::6] if sys.argv[1]=='dev' else held[::2]); tr={}
    for m,f in(('auto','auto2'),('declared','regions')):
        d=pickle.load(open(f'/home/user/lab/f/{f}_dev.pkl','rb')); nm=np.array(d['nm']); b=np.array([k[0]!='X' for k in nm]); tr[m]=lr().fit(d['X'][:,b],d['y'])
    out={}; print('collection            clean out% auto/decl | isolated 2%: AP auto/decl | systematic: out-of-collection recall auto/decl, precision auto/decl')
    for s in SC:
        v=[]
        for m in('auto','declared'):
            R={k:[r for r in Parallel(4)(delayed(one)(p,s,m,k) for p in Q) if r] for k in('clean','isolated','systematic')}
            X=np.vstack([r[0] for r in R['isolated']]); y=np.concatenate([r[1] for r in R['isolated']]); Z=np.vstack([r[0] for r in R['systematic']]); z=np.concatenate([r[1] for r in R['systematic']]); o=Z[:,0]>0
            v.append([len(R['isolated']),float(100*np.vstack([r[0] for r in R['clean']])[:,0].mean()),AP(y,tr[m].decision(X[:,b])),float(z[o].sum()/z.sum()),float(z[o].mean())])
        out[s]=v; print(f'{s:20s} n{v[0][0]} {v[0][1]:.1f}/{v[1][1]:.1f} | {v[0][2]:.3f}/{v[1][2]:.3f} | {v[0][3]:.2f}/{v[1][3]:.2f}  {v[0][4]:.2f}/{v[1][4]:.2f}',flush=True)
    json.dump(out,open(f'../modes_{sys.argv[1]}.json','w'),indent=1)
