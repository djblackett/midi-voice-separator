import warnings; warnings.filterwarnings('ignore'); from score2 import *
PT=np.array(SC['points']); 
def prep(R,wo): return [(r[0][:,:7]@PT+wo*r[0][:,8],r[1],r[2],r[3]) for r in R]
def supp(s,pr,t):
    f=s>=t; f=f.copy()
    if len(pr):
        both=f[pr[:,0]]&f[pr[:,1]]; q=pr[both]; f[np.where(s[q[:,0]]>=s[q[:,1]],q[:,1],q[:,0])]=False
    return f
def clean_cat(Q,R,wo,t):
    c={k:[0,0] for k in harm_cat.ORDER}
    d=dict(pid=np.concatenate([[i]*len(r[1]) for i,r in enumerate(R)]),y=np.concatenate([r[1] for r in R]),ids=[p['id'] for p in Q]); cat=harm_cat.categories(d); s=np.concatenate([x[0] for x in prep(R,wo)]); return {k:round(100*float((s[m]>=t).mean()),1) for k,m in cat.items()}
if __name__=='__main__':
    which=sys.argv[1]; Q=dev if which=='dev' else held; R=run(Q,.02) if which=='held' else pickle.load(open('/home/user/lab/score2_dev.pkl','rb'))[0]; Cn=run(Q,0); out={}
    WS=(0,-.5,-1,-1.5,-2) if which=='dev' else (0,-1.5)
    for wo in WS:
        p=prep(R,wo); s=np.concatenate([x[0] for x in p]); y=np.concatenate([x[1] for x in p]); k=np.argsort(-s); P=np.cumsum(y[k])/np.arange(1,len(k)+1)
        TH={q:float(s[k[np.where(P>=q)[0][-1]]]) for q in(.8,.5,.3)} if which=='dev' else json.load(open('../score2_dev.json'))['TH'][str(wo)]; TH={float(a):b for a,b in TH.items()}; out.setdefault('TH',{})[wo]=TH
        cc=clean_cat(Q,Cn,wo,TH[.5]); print(f'\nornament weight {wo}: AP {AP(y,s):.3f} thresholds',{a:round(b,2) for a,b in TH.items()}); print('  clean % flagged at .5:',[(k[:28],v) for k,v in cc.items() if 'chrom' in k or 'altered' in k or 'inside' in k]); out[f'AP/{wo}']=AP(y,s); out[f'cat/{wo}']=cc
        for q,t in TH.items():
            f0=np.concatenate([x[0]>=t for x in p]); f1=np.concatenate([supp(x[0],x[3],t) for x in p]); print(f'  t={q}: plain P {y[f0].mean():.3f} R {y[f0].sum()/y.sum():.3f} | one per clash P {y[f1].mean():.3f} R {y[f1].sum()/y.sum():.3f} flags/100 {100*f0.mean():.2f}->{100*f1.mean():.2f}'); out[f'pair/{wo}/{q}']=[float(y[f0].mean()),float(y[f0].sum()/y.sum()),float(y[f1].mean()),float(y[f1].sum()/y.sum()),float(100*f0.mean()),float(100*f1.mean())]
    wo=-1.5; p=prep(R,wo); TH=out['TH'][wo]; s=np.concatenate([x[0] for x in p]); y=np.concatenate([x[1] for x in p]); am=np.concatenate([x[2] for x in p]); cs=np.concatenate([x[0] for x in prep(Cn,wo)]); ca=np.concatenate([r[2] for r in Cn]); e=[0,1.6,1.8,2.0,2.2,2.4,2.7,9]; print('\nunpredictability of surroundings (mean surprise of 80 neighbours): share of notes | precision, recall at normal | clean flags per 100')
    for a,b in zip(e,e[1:]):
        m=(am>=a)&(am<b); f=m&(s>=TH[.5]); mc=(ca>=a)&(ca<b); v=[float(m.mean()),float(y[f].mean()) if f.any() else 0,float(y[f].sum()/max(1,y[m].sum())),float(100*(cs[mc]>=TH[.5]).mean())]; out[f'amb/{a}-{b}']=v; print(f'{a}-{b}: {v[0]:.2f} | {v[1]:.2f} {v[2]:.2f} | {v[3]:.2f}')
    json.dump(out,open(f'../score2_{which}.json','w'),indent=1)
