"""E2: chord/key accuracy by key mode and corruption rate; compares the repository's M4 engine. usage e2.py dev|held out.json"""
from common import *; import model as M, feats as FT, subprocess, sys, json, time
from dev_chord import TRI
from joblib import Parallel, delayed
QM={'Major':0,'Dominant7':0,'Major7':0,'Minor':1,'Minor7':1,'Diminished':2,'HalfDiminished7':2,'Diminished7':2,'Augmented':3,'Sixth':0}
def gold(p,a):
    s0=np.floor(a[:,0].min()/4)*4; nf=int(np.ceil((a[:,0]-s0+np.maximum(a[:,1],.05)).max()/C.FR))+1; q=np.arange(nf)*C.FR+s0
    W=C.occupancy(a[:,0]-s0,a[:,1],a[:,2].astype(np.int64)%12,nf,C.FR); ok=W.sum(1)>0; i=harm_at(p,q); H=p['harm']
    g=lambda f:np.array([f(h) for h in H])[i]
    return s0,nf,ok,g(lambda h:h[4]),g(lambda h:TRI.get({'It':'M','Ger':'M','Fr':'M','mM7':'m'}.get(h[6],h[6]),9)),g(lambda h:h[2]+12*h[3])
def wrong(r,how):
    def f(k):
        _,t,m=k
        return {'relative':('k',(t+(9 if m==0 else 3))%12,1-m),'parallel':('k',t,1-m),'dominant':('k',(t+7)%12,m),'tritone':('k',(t+6)%12,m)}[how]
    return [(a,f(k)) for a,k in r]
def run(p,rate,seed=1,BON=1.0):
    a=crop(p,1200,seed); rng=np.random.default_rng([seed,int(rate*1e4),sum(map(ord,p['id']))]); s0,nf,ok,R,T,K=gold(p,a)
    pp=a[:,2]
    if rate: _,_,pp,_,_=FT.corrupt(a[:,0],a[:,1],a[:,2],rate,rng)
    out={}
    def sc(root,tri,key): return [int(((root==R)&ok).sum()),int(((root==R)&(tri==T)&ok).sum()),int(((key==K)&ok).sum())]
    G,Lr=regions(p,'global'),regions(p,'local')
    cf={'auto':dict(keys='auto'),'manual_global':dict(keys=G),'manual_regions':dict(keys=Lr),'guided_global':dict(keys=G,bonus=BON),'guided_regions':dict(keys=Lr,bonus=BON)}
    if rate in(0,.05):
        for h in('relative','parallel','dominant','tritone'): cf['manual_wrong_'+h]=dict(keys=wrong(Lr,h)); cf['guided_wrong_'+h]=dict(keys=wrong(Lr,h),bonus=BON)
        cf['auto_nobass']=dict(keys='auto',kb=0.)
    for n,k in cf.items():
        r=M.analyse(a[:,0],a[:,1],pp,**k); c=r['G'].argmax(1); kk=np.array([s[1]+12*s[2] for s in r['specs']])[r['kp']]
        out[n]=sc(c//C.NQ,np.array([TRI[C.QUAL[x%C.NQ][0]] for x in c]),kk)
    # repository engine
    tk=lambda x:int(round((x-s0)*480))
    s=f"P x\n"+'\n'.join(f"{tk(o)} {max(tk(o+d),tk(o)+1)} {int(q)}" for o,d,q in zip(a[:,0],a[:,1],pp))
    o=subprocess.run(['/home/user/lab/rs/m4/target/release/m4'],input=s,capture_output=True,text=True).stdout.split('\n')
    root=np.full(nf,-9); tri=np.full(nf,-9); key=np.full(nf,-9)
    if ' ok ' in o[0]:
        mid=(np.arange(nf)+.5)*C.FR*480
        for l in o[1:]:
            w=l.split()
            if not w or w[0] not in'KC': continue
            m=(mid>=int(w[1]))&(mid<int(w[2]))
            if w[0]=='K': key[m]=int(w[3])
            else: root[m]=int(w[3]); tri[m]=QM.get(w[4],7)
        out['repo_M4']=sc(root,tri,key)
    return p['corpus'],rate,int(ok.sum()),out
if __name__=='__main__':
    which=sys.argv[1]; Q=dev[1::5] if which=='dev' else held; t=time.time()
    if len(sys.argv)>3: Q=Q[int(sys.argv[3])::int(sys.argv[4])]
    BON=float(__import__('os').environ.get('BON','1.0')); globals()['BON']=BON
    R=Parallel(4)(delayed(run)(p,r,1,BON) for p in Q for r in(0,.02,.05,.10))
    json.dump(R,open(sys.argv[2],'w')); import collections
    A=collections.defaultdict(lambda:np.zeros(4))
    for c,r,n,o in R:
        for k,v in o.items(): A[k,r]+=[n]+v
    print(which,len(Q),'pieces',round(time.time()-t),'s   root/triad/key %')
    for k in dict.fromkeys(k for k,_ in A): print(f"{k:22s}"+'  '.join(f"{r:.2f}: "+'/'.join(f'{100*x/A[k,r][0]:.1f}' for x in A[k,r][1:]) for r in(0,.02,.05,.10) if (k,r) in A))
else: BON=1.0
