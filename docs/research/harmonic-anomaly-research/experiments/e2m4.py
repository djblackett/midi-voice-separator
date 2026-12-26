"""What would declaring the key do inside the repository's own M4 decoder? (scratch copy, one override)"""
from e2 import *
def run4(p,rate,seed=1):
    a=crop(p,1200,seed); rng=np.random.default_rng([seed,int(rate*1e4),sum(map(ord,p['id']))]); s0,nf,ok,R,T,K=gold(p,a); pp=a[:,2]
    if rate: _,_,pp,_,_=FT.corrupt(a[:,0],a[:,1],a[:,2],rate,rng)
    tk=lambda x:int(round((x-s0)*480)); N='\n'.join(f"{tk(o)} {max(tk(o+d),tk(o)+1)} {int(q)}" for o,d,q in zip(a[:,0],a[:,1],pp)); end=(a[:,0]+a[:,1]).max(); out={}
    reg=[(max(t,s0),k) for t,k in regions(p,'local') if t<end]; reg=[r for i,r in enumerate(reg) if i==len(reg)-1 or reg[i+1][0]>s0]; D='\n'.join(f"D {tk(t)} {k[1]+12*k[2]}" for t,k in reg)
    for n,pre in (('auto',''),('declared','W 1\n'+D+'\n'),('declared_x6','W 6\n'+D+'\n'),('declared_x15','W 15\n'+D+'\n'),('auto_x6','W 6\n')):
        o=subprocess.run(['/home/user/lab/rs/m4d/target/release/m4d'],input='P x\n'+pre+N,capture_output=True,text=True).stdout.split('\n'); root=np.full(nf,-9); mid=(np.arange(nf)+.5)*C.FR*480
        for l in o[1:]:
            w=l.split()
            if w and w[0]=='C': root[(mid>=int(w[1]))&(mid<int(w[2]))]=int(w[3])
        out[n]=[int(((root==R)&ok).sum()),int(((root>=0)&ok).sum())]
    return int(ok.sum()),rate,out
Q=(dev[1::5] if sys.argv[1]=='dev' else held[::2]); R=Parallel(4)(delayed(run4)(p,r) for p in Q for r in(0,.05)); o={}
for r in(0,.05):
    S=[x for x in R if x[1]==r]; n=sum(x[0] for x in S)
    for k in S[0][2]: h=sum(x[2][k][0] for x in S); c=sum(x[2][k][1] for x in S); o[f'{k}/{r}']=[h/n,c/n,h/c]; print(r,k,f'root {100*h/n:.1f}% of all frames; names a chord on {100*c/n:.1f}%, right {100*h/c:.1f}% of those')
json.dump(o,open(f'../e2m4_{sys.argv[1]}.json','w'),indent=1)
