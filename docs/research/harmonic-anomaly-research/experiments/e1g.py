from common import *; import feats as FT, group as Gp, sys, json; from joblib import Parallel, delayed; import e1s
def one(p,f,mode,seed=1,maxn=800):
    a=crop(p,maxn,seed); k=(a[:,4]*10+a[:,5]).astype(int); u,c=np.unique(k,return_counts=True); big=u[c.argmax()]; part=np.where(k==big,1,0)
    pp=a[:,2].astype(int).copy(); truth=None
    if f:
        rng=np.random.default_rng([seed,int(f*100),sum(map(ord,p['id']))]); i=harm_at(p,a[:,0]); H=p['harm']; L=np.array([C.mask(h[2],C.NMIN if h[3] else C.MAJ) for h in H])[i]; pc=pp%12
        for c0 in rng.permutation(12):
            w=np.where((pc==c0)&(part==1))[0]
            if len(w)<8 or L[w,c0].mean()<.9: continue
            ds=[d for d in(-1,1) if (~L[w,(c0+d)%12]).mean()>.9]
            if ds: d=int(rng.choice(ds)); break
        else: return None
        w=w[rng.random(len(w))<f]
        if len(w)<3: return None
        pp[w]+=d; truth=((c0+d)%12,-d)
    ks='auto' if mode=='auto' else regions(p,'local')
    R=[r for r in Gp.groups(a[:,0],a[:,1],pp,part,ks,only_out=(mode!='auto')) if r[2]==1]
    # trivial rival: the most frequent out-of-collection class of the part (needs a declaration or inference), moved to the nearest member
    base=None
    X=FT.feats(a[:,0],a[:,1],pp,keys=ks,rec=False)[0][:,0]>0; q=pp[X&(part==1)]%12
    if len(q): base=int(np.bincount(q,minlength=12).argmax())
    if not R: return truth,[],len(a),base
    return truth,sorted([(r[1],r[0],r[3],r[4],r[5]) for r in R],reverse=True),len(a),base
if __name__=='__main__':
    Q=dev[2::6] if sys.argv[1]=='dev' else held[::4]; out={}
    for mode in('auto','declared'):
        cl=[r for r in Parallel(4)(delayed(one)(p,0,mode) for p in Q) if r]; 
        mx=np.array([max([x[0] for x in r[1]],default=-9) for r in cl]); th=np.quantile(mx,.9); print(mode,'clean: best per-note gain quantiles',np.round(np.quantile(mx,[.5,.75,.9,.95]),2),'pieces with any positive group',round((mx>0).mean(),2))
        out[mode+'/clean']=[len(cl),*np.quantile(mx,[.5,.75,.9,.95]),(mx>0).mean()]
        for f in(.3,.6,1.0):
            R=[r for r in Parallel(4)(delayed(one)(p,f,mode) for p in Q) if r]
            t1=np.mean([bool(r[1]) and (r[1][0][2],r[1][0][3])==r[0] for r in R]); t3=np.mean([r[0] in [(x[2],x[3]) for x in r[1][:3]] for r in R])
            det=np.mean([any((x[2],x[3])==r[0] and x[0]>th for x in r[1]) for r in R]); tb=np.mean([r[3]==r[0][0] for r in R]); tc=np.mean([bool(r[1]) and r[1][0][2]==r[0][0] for r in R]); print(mode,f,len(R),f'class only: count rule {tb:.2f} group test {tc:.2f};  class and direction: top1 {t1:.2f} top3 {t3:.2f} found above clean-90% threshold {det:.2f}',flush=True); out[f'{mode}/{f}']=[len(R),t1,t3,det,tb,tc]
    json.dump(out,open(f'../e1g_{sys.argv[1]}.json','w'),indent=1)
