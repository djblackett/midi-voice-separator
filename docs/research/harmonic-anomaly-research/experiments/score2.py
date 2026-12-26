"""Second round on the scorecard, chosen on dev, then read once on held-out: melodic rule, one-question-per-clash, abstention where nothing is predictable."""
import warnings; warnings.filterwarnings('ignore'); from scorecard import *; import harm_cat
SC=json.load(open('../scorecard.json')); BASE=SC['features']
def go(p,rate):
    M.TB=handtables(); M._cache.clear(); a=crop(p,1200,1); rng=np.random.default_rng([1,int(rate*1e5),sum(map(ord,p['id']))]); on,du,pp=a[:,0],a[:,1],a[:,2].astype(int); y=np.zeros(len(a),int)
    if rate: on,du,pp,y,_=FT.corrupt(on,du,pp,rate,rng)
    X,nm,r=FT.feats(on,du,pp,**bars(p,a)); j={k:i for i,k in enumerate(nm)}; ia,ib=np.abs(r['in']),np.abs(r['out'])
    orn=((X[:,j['M_pass']]+X[:,j['M_neigh']])>0)&((ia==1)|(ib==1)); short=du<=1.0
    F=np.column_stack([X[:,[j[k] for k in BASE]],orn*1.,(orn&short)*1.,(ib==1)*1.])
    hs=X[:,j['H_surprise']]; w=40; c=np.cumsum(np.r_[0,hs]); n=len(hs); lo=np.maximum(np.arange(n)-w,0); hi=np.minimum(np.arange(n)+w+1,n); amb=(c[hi]-c[lo]-hs)/(hi-lo-1)
    # partners a semitone apart (mod octave) sounding together
    pr=[]; 
    for i in range(n):
        k=i+1
        while k<n and on[k]<on[i]+du[i]:
            if (pp[k]-pp[i])%12 in(1,11): pr.append((i,k))
            k+=1
    return F,y,amb,np.array(pr).reshape(-1,2)
def run(Q,rate): return Parallel(4)(delayed(go)(p,rate) for p in Q)
if __name__=='__main__':
    D=run(dev,.02); X=np.vstack([r[0] for r in D]); y=np.concatenate([r[1] for r in D]); g=np.concatenate([[p['corpus']]*len(r[1]) for p,r in zip(dev,D)]); b=list(range(7))
    for lab,ix in(('seven rules',b),('+ passing/neighbour',b+[7]),('+ short passing/neighbour',b+[8]),('+ semitone out',b+[9]),('+ short orn + semitone out',b+[8,9])):
        s=cv(lr,X[:,ix],y,g); m=lr().fit(X[:,ix],y); print(f'{lab:32s} dev AP {AP(y,s):.3f}  raw weights',np.round(m.w[1:]/m.s,2))
    pickle.dump((D,),open('/home/user/lab/score2_dev.pkl','wb'))
