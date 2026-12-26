"""On real Basic Pitch output: the shipped scorecard, and V4's overtone rule (B7), with and without +28."""
import warnings; warnings.filterwarnings('ignore'); from nat_eval import *; from nat_sub import ty; import scorecard as SCd, model as M
SC=json.load(open('../scorecard.json'))
def sc(o):
    M.TB=SCd.handtables(); M._cache.clear(); X,nm,y,same,v=fe(o,'auto'); return X[:,[list(nm).index(k) for k in SC['features']]]@np.array(SC['points'])
S=Parallel(4)(delayed(sc)(o) for o in J); out={}
def boots(v,g,n=300):
    r=np.random.default_rng(0); u=np.unique(g); w=[]
    for _ in range(n): k=np.concatenate([np.where(g==x)[0] for x in r.choice(u,len(u))]); w.append(v[k].mean() if len(k) else np.nan)
    return [round(float(x),3) for x in np.nanquantile(w,[.025,.975])]
for kind in('maestro','render'):
    I=[i for i,o in enumerate(J) if o['kind']==kind]; T=np.concatenate([ty(J[i]) for i in I]); s=np.concatenate([S[i] for i in I]); wrong=np.isin(T,['semitone','octave','partial','other']); keep=T!='frag'
    print(kind,'scorecard AUC, wrong vs right notes',round(AUC(wrong[keep],s[keep]),3)); r={'auc':float(AUC(wrong[keep],s[keep]))}
    for lab,t in(('strict',4.75),('normal',3.25)): f=(s>=t)&keep; print('  ',lab,'flags per 100',round(100*f.mean(),2),'right',round(wrong[f].mean(),3),'base',round(wrong[keep].mean(),3)); r[lab]=[float(100*f.mean()),float(wrong[f].mean()),float(wrong[keep].mean())]
    for lab,iv in(('B7 +12/19/24',(12,19,24)),('+12',(12,)),('+19',(19,)),('+24',(24,)),('+28',(28,)),('B7 and outside key',(12,19,24,28))):
        F=[]; W=[]; g=[]
        for i in I:
            e=J[i]['est']; t=ty(J[i]); 
            for j in range(len(e)):
                a=np.abs(e[:,0]-e[j,0])<=.03; q=a&np.isin(e[j,2]-e[:,2],iv)&((e[j,1]-e[j,0])<.8*(e[:,1]-e[:,0]))
                if q.any() and (lab[-3:]!='key' or nat.outkey(J[i],e[j,0],int(e[j,2])%12)): W.append(t[j]!='ok'); g.append(i)
        W=np.array(W,float); g=np.array(g); r[lab]=[len(W),float(W.mean()),*boots(W,g)]; print('  rule',lab,'n',len(W),'wrong',round(W.mean(),3),boots(W,g))
    out[kind]=r
json.dump(out,open('../nat_rules.json','w'),indent=1)
