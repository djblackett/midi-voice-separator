"""Group hypothesis: 'all C# in this part are really C'. Score = change in model evidence when the whole pitch-class group moves by a semitone."""
import numpy as np, core as C, model as M
def evidence(on,du,p,keys='auto',pen=14.0,stay=.75,kappa=1.5,cap=1.5,kb=.4):
    on=np.asarray(on,float); s0=np.floor(on.min()/4)*4; o=on-s0; p=np.asarray(p).astype(np.int64); pc=p%12; nf=int(np.ceil((o+np.maximum(du,.05)).max()/C.FR))+1
    W=C.occupancy(o,np.asarray(du,float),pc,nf,C.FR); extra=0.
    if keys=='auto':
        specs=[('k',t,m) for m in (0,1) for t in range(12)]; E=M.key_emission(W); kp=C.viterbi_key(E,pen); extra=E[np.arange(nf),kp].sum()-pen*(np.diff(kp)!=0).sum()
    else:
        specs=[]
        for _,k in keys:
            if k not in specs: specs.append(k)
        st=np.array([k[0]-s0 for k in keys]); fi=np.maximum(np.searchsorted(st,np.arange(nf)*C.FR+1e-6,'right')-1,0); kp=np.array([specs.index(k[1]) for k in keys],np.int32)[fi]
    TAB=np.array([M.colltab(s)[0] for s in specs]); PRI=np.array([M.colltab(s)[1] for s in specs]); COL=np.array([M.colltab(s)[2] for s in specs])
    low,_,_=C.lowest(o,np.asarray(du,float),p.astype(float),nf,C.FR); LE=C.log_emit(W,kp,TAB,kappa,cap,low,C.BASS,kb)
    f0=np.minimum((o//C.FR).astype(int),nf-1); out=~COL[kp[f0]][np.arange(len(p)),pc]
    return C.logz(LE,kp,PRI,stay)+extra,out
def groups(on,du,p,part,keys='auto',minn=3,only_out=False):
    z0,out=evidence(on,du,p,keys); R=[]; p=np.asarray(p).astype(int)
    for q in np.unique(part):
        for c in range(12):
            w=np.where((p%12==c)&(part==q))[0]
            if len(w)<minn: continue
            if only_out:
                w=w[out[w]]
                if len(w)<minn: continue
            for d in(-1,1):
                pp=p.copy(); pp[w]+=d; z,_=evidence(on,du,pp,keys); R.append((z-z0,(z-z0)/len(w),int(q),c,d,len(w),out[w].mean()))
    return R
