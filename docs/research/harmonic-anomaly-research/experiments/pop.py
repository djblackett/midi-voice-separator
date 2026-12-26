"""POP909 (MIT licence): pop arrangements, human-made MIDI with expressive timing. Extra held-out style."""
from common import *; import feats as FT, pretty_midi, os, warnings; warnings.filterwarnings('ignore'); from joblib import Parallel, delayed
D='/home/user/lab/data/pop909/POP909/'; PC=dict(C=0,D=2,E=4,F=5,G=7,A=9,B=11)
def song(i,rate,kind='semitone',seed=1):
    d=f'{D}{i:03d}/'; k=[l.split() for l in open(d+'key_audio.txt')]
    if len(k)!=1: return None
    n,m=k[0][2].split(':'); T=(PC[n[0]]+n.count('#')-n[1:].count('b'))%12; mi=int(m.startswith('min'))
    bt=np.array([float(l.split()[0]) for l in open(d+'beat_midi.txt')]); db=[j for j,l in enumerate(open(d+'beat_midi.txt')) if float(l.split()[2])==1]
    pm=pretty_midi.PrettyMIDI(d+f'{i:03d}.mid'); N=[(z.start,z.end,z.pitch,c) for c,ins in enumerate(pm.instruments) for z in ins.notes]; a=np.array(sorted(N)); 
    q=lambda t:np.interp(t,bt,np.arange(len(bt)))
    a=a[(a[:,0]>=bt[0])&(a[:,0]<bt[-1])]; on=q(a[:,0]); du=np.maximum(q(a[:,1])-on,.06); s=min(300,max(0,len(a)-1000)); on,du,p=on[s:s+1000],du[s:s+1000],a[s:s+1000,2].astype(int)
    if len(on)<200: return None
    rng=np.random.default_rng([seed,i]); y=np.zeros(len(on),int); tr=p
    if rate: on,du,p,y,tr=FT.corrupt(on,du,p,rate,rng,kind)
    out=[]
    for ks in('auto',[(-1e9,('k',T,mi))]): X,nm,_=FT.feats(on,du,p,keys=ks,grid=4,bar=4.,bar0=float(db[0]) if db else 0.); out.append(X.astype(np.float32))
    return out,y,nm,tr,p,i
if __name__=='__main__':
    for n,r in(('auto2',.02),('clean',0)):
        R=[x for x in Parallel(4)(delayed(song)(i,r) for i in range(1,910,6)) if x]
        for c,l in((0,''),(1,'decl')):
            pickle.dump(dict(X=np.vstack([x[0][c] for x in R]),y=np.concatenate([x[1] for x in R]),nm=R[0][2],tr=np.concatenate([x[3] for x in R]),p=np.concatenate([x[4] for x in R]),pid=np.concatenate([[i]*len(x[1]) for i,x in enumerate(R)]),ids=[x[5] for x in R],corp=['pop909']*len(R)),open(f'/home/user/lab/f/pop{l}_{n}.pkl','wb'))
        print(n,len(R),len(np.concatenate([x[1] for x in R])))
