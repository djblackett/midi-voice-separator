import numpy as np, pickle, core as C, os
TB=None
def tables():
    global TB
    if TB is None: TB=pickle.load(open('/home/user/lab/tables.pkl','rb'))
    return TB
_cache={}
def colltab(key):
    """key: ('k',tonic,mode) learned major/minor; ('c',mask tuple, tonic or None) custom collection"""
    if key not in _cache:
        if key[0]=='k':
            m=C.mask(key[1],C.XMIN if key[2] else C.MAJ)
            _cache[key]=(C.emission_table(m),C.chord_prior(m,key[1],key[2],tables()['chord']),m)
        else:
            m=np.array(key[1],bool); _cache[key]=(C.emission_table(m),C.chord_prior(m),m)
    return _cache[key]
def key_emission(W):
    LP=np.log(tables()['deg'])            # [2,12]
    E=np.zeros((len(W),24)); w=np.minimum(W,1.5)
    for t in range(12):
        idx=(np.arange(12)-t)%12
        E[:,t]=w@LP[0][idx]; E[:,12+t]=w@LP[1][idx]
    return E
def analyse(on,du,p,keys='auto',pen=14.0,stay=0.75,kappa=1.5,cap=1.5,bonus=0.0,loo=True,kb=0.4):
    """keys: 'auto' | list of (start_q, keyspec) declared regions; with bonus>0 a declared region is a prior (guided)."""
    on=np.asarray(on,float); s0=np.floor(on.min()/4)*4; o=on-s0; du=np.asarray(du,float); p=np.asarray(p).astype(np.int64); pc=p%12
    nf=int(np.ceil((o+np.maximum(du,.05)).max()/C.FR))+1
    W=C.occupancy(o,du,pc,nf,C.FR)
    specs=[('k',t,m) for m in (0,1) for t in range(12)]
    if keys=='auto' or bonus>0:
        E=key_emission(W)
        if bonus>0:
            st=np.array([k[0]-s0 for k in keys]); fi=np.maximum(np.searchsorted(st,np.arange(nf)*C.FR+1e-6,'right')-1,0)
            idx=np.array([specs.index(k[1]) for k in keys])[fi]; E[np.arange(nf),idx]+=bonus
        kp=C.viterbi_key(E,pen)
    else:
        specs=[]; 
        for _,k in keys:
            if k not in specs: specs.append(k)
        st=np.array([k[0]-s0 for k in keys]); fi=np.maximum(np.searchsorted(st,np.arange(nf)*C.FR+1e-6,'right')-1,0)
        kp=np.array([specs.index(k[1]) for k in keys],np.int32)[fi]
    TAB=np.array([colltab(s)[0] for s in specs]); PRI=np.array([colltab(s)[1] for s in specs]); COL=np.array([colltab(s)[2] for s in specs])
    low,lowi,low2=C.lowest(o,du,p.astype(float),nf,C.FR); LE=C.log_emit(W,kp,TAB,kappa,cap,low,C.BASS,kb); A,B=C.fb(LE,kp,PRI,stay)
    pred,post=C.cavity(o,du,pc,W,LE,A,B,kp,PRI,TAB,stay,C.FR,kappa,cap,loo,low,lowi,low2,C.BASS,kb)
    G=A*B; G/=G.sum(1,keepdims=True)
    f0=np.minimum((o//C.FR).astype(int),nf-1)
    return dict(pred=pred,post=post,kp=kp,specs=specs,coll=COL[kp[f0]],G=G,W=W,s0=s0,LE=LE)
