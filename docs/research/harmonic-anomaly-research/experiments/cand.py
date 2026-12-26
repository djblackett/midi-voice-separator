"""E6: ranking corrections for notes that are known to be wrong. Candidates: keep, -1, +1, -12, +12, remove."""
import sys, json, warnings; warnings.filterwarnings('ignore'); from common import *; import feats as FT; from fit import *; from joblib import Parallel, delayed; from e1_dev import bars
from sklearn.linear_model import LogisticRegression; from sklearn.preprocessing import StandardScaler; from sklearn.pipeline import make_pipeline
CAN=['-1','+1','-12','+12','remove','keep']
def one(p,seed=3,maxn=1000):
    a=crop(p,maxn,seed); rng=np.random.default_rng([seed,sum(map(ord,p['id']))]); on,du,pp=a[:,0],a[:,1],a[:,2].astype(int); T=pp.copy(); y=np.zeros(len(a),int)
    for k,r in(('semitone',.015),('octave',.005)):
        _,_,q,z,_=FT.corrupt(on,du,pp,r,rng,k); ch=(z==1)&(y==0); pp=np.where(ch,q,pp); y|=ch
    n0=len(on); on2,du2,p2,z2,_=FT.corrupt(on,du,pp,.01,rng,'overtone')
    # carry labels through the sort by tagging
    tag={}; 
    for o,q,t,w in zip(np.round(on,4),pp,T,y): tag.setdefault((o,int(q)),[]).append((t,w))
    lab=[]
    for o,q,z in zip(np.round(on2,4),p2,z2):
        if z: lab.append(4); continue
        t,w=tag[(o,int(q))].pop(0); lab.append(5 if t==q else {-1:0,1:1,-12:2,12:3}[int(t-q)])
    lab=np.array(lab); X,nm,r=FT.feats(on2,du2,p2,**bars(p,a)); I=np.arange(len(p2)); pc=p2%12; L=r['L']; V=r['votes']; S,_,_=C.local(on2,du2,p2.astype(float))
    fa=lambda c:np.where((r['in']==99),0,np.abs(r['in']+c))+np.where(r['out']==99,0,np.abs(r['out']-c)); lf=np.column_stack([np.minimum(fa(c)-fa(0),24) for c in(-1,1,-12,12)])
    E=np.column_stack([L[I,(pc-1)%12]-L[I,pc],L[I,(pc+1)%12]-L[I,pc],np.log((V[:,1]+V[:,4]*.3+.3)/(V[:,0]+V[:,3]*.3+.3)),np.log((V[:,2]+V[:,5]*.3+.3)/(V[:,0]+V[:,3]*.3+.3)),S[:,0]-S[:,1],S[:,0]-S[:,2],lf,S[:,7]])
    return np.column_stack([X,E]).astype(np.float32),lab
if __name__=='__main__':
    A=[p for p in dev]; B=held if sys.argv[1]=='held' else dev[1::2]; A=A if sys.argv[1]=='held' else dev[::2]
    RA=Parallel(4)(delayed(one)(p) for p in A); RB=Parallel(4)(delayed(one)(p) for p in B); X=np.vstack([r[0] for r in RA]); l=np.concatenate([r[1] for r in RA]); Z=np.vstack([r[0] for r in RB]); m=np.concatenate([r[1] for r in RB]); g=np.concatenate([[i]*len(r[1]) for i,r in enumerate(RB)]); out={}
    e=(m<5); w=(l<5); c0=X.shape[1]-11
    # (a) direction only, for real semitone errors
    s=m<=1; dn,up=Z[s][:,c0],Z[s][:,c0+1]; t=m[s]; ds=Z[s][:,c0+3]-Z[s][:,c0+2]; has=np.abs(ds)>1e-6; hit=((up>dn)==(t==1))
    out['direction']={'n':int(s.sum()),'chord_context':float(hit.mean()),'votes_when_present':float(((ds>0)==(t==1))[has].mean()),'votes_coverage':float(has.mean()),'chord_context_where_votes_exist':float(hit[has].mean())}
    q=make_pipeline(StandardScaler(),LogisticRegression(max_iter=300)); wl=l<=1; q.fit(X[wl],l[wl]); out['direction']['all_evidence']=float((q.predict(Z[s])==t).mean()); print(out['direction'])
    # (b) given that the note is wrong, rank the five changes; (c) including keep, over all notes, using class posteriors
    q=make_pipeline(StandardScaler(),LogisticRegression(max_iter=300)); q.fit(X[w],l[w]); pr=q.predict_proba(Z[e]); r=(np.argsort(-pr,1)==m[e][:,None]).argmax(1); out['given_wrong']={'n':int(e.sum()),'top1':float((r==0).mean()),'top2':float((r<=1).mean()),'top3':float((r<=2).mean()),'mrr':float((1/(r+1)).mean()),'by_true':{CAN[k]:[int((m[e]==k).sum()),float((r[m[e]==k]==0).mean()),float((r[m[e]==k]<=1).mean())] for k in range(5)}}; print(out['given_wrong'])
    pr0=np.bincount(l[w],minlength=5)/w.sum(); r0=(np.argsort(-pr0)[None,:]==m[e][:,None]).argmax(1); out['given_wrong']['prior_only_top1']=float((r0==0).mean()); print('prior only',out['given_wrong']['prior_only_top1'])
    # (d) end-to-end: detector (logistic on same mix) picks top 2% notes; how often is the first/any-of-3 proposal right, and how often should it have been kept
    det=lr().fit(X,(l<5).astype(int)); sc=det.decision(Z); k=np.argsort(-sc)[:int(.02*len(sc))]; pk=q.predict_proba(Z[k]); od=np.argsort(-pk,1); hit1=od[:,0]==m[k]; hit3=(od[:,:3]==m[k][:,None]).any(1); out['end_to_end_top2pct']={'n':len(k),'flag_is_error':float((m[k]<5).mean()),'first_proposal_right':float(hit1.mean()),'one_of_three_right':float(hit3.mean()),'should_be_kept':float((m[k]==5).mean())}; print(out['end_to_end_top2pct'])
    json.dump(out,open(f'../cand_{sys.argv[1]}.json','w'),indent=1)
