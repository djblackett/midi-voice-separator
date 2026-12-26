"""Rust reference vs Python prototype (hand-set tables): points per note on corrupted scores; then thresholds on dev and clean flag rates."""
import warnings; warnings.filterwarnings('ignore'); from scorecard import *; import subprocess, os, tempfile
SC=json.load(open('../scorecard.json')); BIN='/home/user/lab/target/release/notectx'
def py(p,rate):
    X,y,nm=one(p,rate,True); return X[:,[list(nm).index(k) for k in SC['features']]]@np.array(SC['points']),y
def rs(p,rate):
    a=crop(p,1200,1); rng=np.random.default_rng([1,int(rate*1e5),sum(map(ord,p['id']))]); on,du,pp,y,tr=FT.corrupt(a[:,0],a[:,1],a[:,2],rate,rng); k=np.lexsort((pp,on))
    with tempfile.NamedTemporaryFile('w',suffix='.tsv',delete=False) as f:
        for i in k: f.write(f'{i} {float(on[i])!r} {float(du[i])!r} {int(pp[i])}\n')
    o=subprocess.run([BIN,'review',f.name],capture_output=True,text=True).stdout.split('\n')[1:-1]; os.unlink(f.name); s=np.zeros(len(on))
    for l in o: w=l.split('\t'); s[int(w[0])]=float(w[3])
    return s
def cl(p):
    M.TB=handtables(); M._cache.clear(); a=crop(p,1200,1); X,nm,r=FT.feats(a[:,0],a[:,1],a[:,2].astype(int),**bars(p,a)); return X[:,[list(nm).index(k) for k in SC['features']]]@np.array(SC['points'])
if __name__=='__main__':
    Q=(dev[::40]+held[::40]); R=Parallel(4)(delayed(lambda p:(py(p,.02)[0],rs(p,.02)))(p) for p in Q); d=np.concatenate([np.abs(a-b) for a,b in R]); print('parity: notes',len(d),'max abs diff',d.max(),'share >0.01',(d>.01).mean())
    T=Parallel(4)(delayed(py)(p,.02) for p in dev[::2]); s=np.concatenate([t[0] for t in T]); y=np.concatenate([t[1] for t in T]); k=np.argsort(-s); pr=np.cumsum(y[k])/np.arange(1,len(k)+1); th={P:float(s[k[np.where(pr>=P)[0][-1]]]) for P in(.8,.5,.3)}; print('dev thresholds',th)
    for lab,Q in(('dev clean',dev[1::4]),('held clean',held[::3])): z=np.concatenate([py(p,0)[0] if False else r for r in Parallel(4)(delayed(lambda p:cl(p))(p) for p in Q)]); print(lab,{P:round(100*float((z>=t).mean()),2) for P,t in th.items()})
    H=Parallel(4)(delayed(py)(p,.02) for p in held[::2]); s=np.concatenate([t[0] for t in H]); y=np.concatenate([t[1] for t in H]); out={}
    for P,t in th.items(): f=s>=t; out[P]=[t,float(y[f].mean()),float(y[f].sum()/y.sum())]; print('held-out at threshold',P,out[P])
    json.dump(out,open('../score_thresholds.json','w'))
