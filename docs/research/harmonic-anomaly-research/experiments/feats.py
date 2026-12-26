"""Contextual features for every note, grouped by evidence family. Works on (onset, duration, pitch[, part]) in quarters."""
import numpy as np, core as C, model as M
GRID=12
GROUPS={}
def feats(on,du,p,part=None,keys='auto',bonus=0.0,loo=True,beat=1.0,bar=4.0,bar0=0.0,maxdp=12,rec=True,grid=GRID):
    n=len(on); pi=np.asarray(p).astype(np.int64); pc=pi%12; r=M.analyse(on,du,pi,keys=keys,bonus=bonus,loo=loo)
    L=np.log(np.maximum(r['pred'],1e-6)); I=np.arange(n); F={}
    F['K_out']=(~r['coll'][I,pc]).astype(float)
    F['H_surprise']=-L[I,pc]
    up=L[I,(pc+1)%12]-L[I,pc]; dn=L[I,(pc-1)%12]-L[I,pc]
    F['H_gain']=np.maximum(up,dn)
    X,S,Lw=C.local(np.asarray(on,float),np.asarray(du,float),pi.astype(float))
    sh=(S[I,pc]+.25)/(S.sum(1)+3); lo=(Lw[I,pc]+.5)/(Lw.sum(1)+6)
    F['L_short']=-np.log(sh); F['L_long']=-np.log(lo)
    F['L_neigh']=np.log((np.maximum(Lw[I,(pc+1)%12],Lw[I,(pc-1)%12])+.5)/(Lw[I,pc]+.5))
    F['P_clash']=np.minimum(X[:,0],2); F['P_clashgain']=np.minimum(X[:,0]-np.minimum(X[:,1],X[:,2]),2)
    F['P_double']=np.minimum(X[:,3],2); F['P_overtone']=X[:,4]; F['P_low']=X[:,5]; F['P_high']=X[:,6]
    pr,nx=C.lines(np.asarray(on,float),np.asarray(du,float),pi.astype(float),np.zeros(n) if part is None else np.asarray(part,float),part is not None)
    a=np.where(pr>=0,pi-pi[np.maximum(pr,0)],99); b=np.where(nx>=0,pi[np.maximum(nx,0)]-pi,99)
    ia,ib=np.abs(a),np.abs(b)
    F['M_step_in']=(ia<=2)*(ia>0)*1.; F['M_step_out']=(ib<=2)*(ib>0)*1.
    F['M_semi_out']=(ib==1)*1.; F['M_semi_in']=(ia==1)*1.
    F['M_pass']=((ia<=2)&(ib<=2)&(ia>0)&(ib>0)&(np.sign(a)==np.sign(b)))*1.
    F['M_neigh']=((ia<=2)&(ia>0)&(a==-b))*1.
    F['M_repeat']=((ia==0)|(ib==0))*1.
    F['M_leap_in']=((ia>4)&(ia<90))*1.; F['M_leap_out']=((ib>4)&(ib<90))*1.
    F['M_odd']=(np.isin(ia,[6,10,11,13])|np.isin(ib,[6,10,11,13]))*1.
    F['M_none']=((ia==99)|(ib==99))*1.
    o=np.asarray(on,float); ph=(o-bar0)%bar
    F['R_logdur']=np.log2(np.maximum(du,.06)); F['R_beat']=(np.abs((o-bar0+.02)%beat)<.05)*1.; F['R_bar']=(np.minimum(ph,bar-ph)<.05)*1.
    if rec:
        s0=np.floor(o.min()); ot=np.round((o-s0)*grid).astype(np.int64); k=np.argsort(ot,kind='stable'); inv=np.empty(n,int); inv[k]=I
        V=C.recur(ot[k],pi[k],int(ot.max())+2,2*grid,5,.75,maxdp,grid)[inv]
        for j,nm in ((0,'S'),(3,'T')):
            sup,m1,p1=V[:,j],V[:,j+1],V[:,j+2]; ag=np.maximum(m1,p1)
            F[nm+'_support']=np.log1p(np.minimum(sup,8)); F[nm+'_against']=np.log1p(np.minimum(ag,8)); F[nm+'_minor']=(ag>sup)*1.
        r['votes']=V
    # interactions kept deliberately few
    F['X_out_surprise']=F['K_out']*F['H_surprise']; F['X_out_step']=F['K_out']*F['M_step_in']*F['M_step_out']; F['X_out_long']=F['K_out']*F['R_logdur']
    names=list(F); r['L']=L; r['pr']=pr; r['nx']=nx; r['in']=a; r['out']=b
    return np.column_stack([F[k] for k in names]),names,r
def corrupt(on,du,p,rate,rng,kind='semitone'):
    """returns arrays, label (1 = altered/spurious), true pitch (-1 = should not exist), kind code"""
    n=len(on); on=on.copy(); du=du.copy(); p=p.astype(int).copy(); tr=p.copy(); y=np.zeros(n,int); m=max(1,int(round(rate*n)))
    occ=set(zip(np.round(on,3),p))
    pick=rng.permutation(n); c=0
    if kind in('semitone','octave','mixsub'):
        for i in pick:
            if c>=m: break
            if kind=='semitone': d=rng.choice([-1,1])
            else: d=rng.choice([-12,12])
            q=p[i]+d
            if (round(on[i],3),q) in occ or not 21<=q<=108: continue
            p[i]=q; occ.add((round(on[i],3),q)); y[i]=1; c+=1
        return on,du,p,y,tr
    add=[]
    for i in pick:
        if c>=m: break
        d={'overtone':lambda:rng.choice([12,19,24,28],p=[.55,.2,.15,.1]),'random':lambda:rng.integers(-24,25),'adjacent':lambda:rng.choice([-1,1])}[kind]()
        q=p[i]+d
        if d==0 or (round(on[i],3),q) in occ or not 21<=q<=108: continue
        occ.add((round(on[i],3),q)); add.append((on[i],du[i]*rng.uniform(.3,1),q)); c+=1
    add=np.array(add).reshape(-1,3)
    on=np.r_[on,add[:,0]]; du=np.r_[du,add[:,1]]; p=np.r_[p,add[:,2].astype(int)]; y=np.r_[y,np.ones(len(add),int)]; tr=np.r_[tr,-np.ones(len(add),int)]
    k=np.lexsort((p,on)); return on[k],du[k],p[k],y[k],tr[k]
