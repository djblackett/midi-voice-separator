"""Core prototype: key layer, chord layer with exact leave-one-note-out (cavity), contextual features.
Times are quarter notes. Deterministic. Only numpy + numba."""
import numpy as np, numba as nb
FR=0.5                                   # frame, quarters
QUAL=[('M',(0,4,7)),('m',(0,3,7)),('o',(0,3,6)),('+',(0,4,8)),('Mm7',(0,4,7,10)),('mm7',(0,3,7,10)),('MM7',(0,4,7,11)),('%7',(0,3,6,10)),('o7',(0,3,6,9))]
NQ=len(QUAL); NC=12*NQ
CH=np.zeros((NC,12),bool)
for q,(n,iv) in enumerate(QUAL):
    for r in range(12):
        for x in iv: CH[r*NQ+q,(r+x)%12]=True
CSIZE=CH.sum(1)
MAJ=(0,2,4,5,7,9,11); XMIN=(0,2,3,5,7,8,9,10,11); NMIN=(0,2,3,5,7,8,10)
def mask(t,s): 
    m=np.zeros(12,bool); m[[(t+x)%12 for x in s]]=True; return m
def emission_table(coll, p_ct=0.80, p_in=0.165, p_out=0.035):
    """log P(pc | chord, collection). coll: bool[12]. Chord tones share p_ct, other collection members p_in, the rest p_out."""
    T=np.zeros((NC,12))
    for c in range(NC):
        ct=CH[c]; inn=coll&~ct; out=~coll&~ct
        a,b,o=p_ct,p_in,p_out
        if not inn.any(): o+=b; b=0
        if not out.any(): b+=o; o=0
        T[c,ct]=a/ct.sum()
        if b: T[c,inn]=b/inn.sum()
        if o: T[c,out]=o/out.sum()
    return np.log(T)
def chord_prior(coll, tonic=None, mode=None, table=None, d_in=1.0, d_out=0.06):
    """P(chord | key): learned degree table if given, else members of the collection favoured."""
    if table is not None and tonic is not None and mode in (0,1):
        pr=np.zeros(NC)
        for r in range(12):
            for q in range(NQ): pr[r*NQ+q]=table[mode,(r-tonic)%12,q]
        return pr/pr.sum()
    inside=np.array([coll[CH[c]].all() for c in range(NC)])
    cx=np.array([1,1,.35,.1,.45,.35,.25,.25,.2]*12)
    pr=np.where(inside,d_in,d_out)*cx
    return pr/pr.sum()
@nb.njit(cache=True)
def occupancy(on,du,pc,nf,fr):
    W=np.zeros((nf,12))
    for i in range(len(on)):
        a=on[i]; b=on[i]+max(du[i],0.05); f0=int(max(a,0)//fr); f1=int(max(b-1e-6,0)//fr)
        for f in range(f0,min(f1,nf-1)+1):
            ov=min(b,(f+1)*fr)-max(a,f*fr)
            W[f,pc[i]]+=ov/fr
    return W
@nb.njit(cache=True)
def viterbi_key(E,pen):
    T,K=E.shape; s=E[0].copy(); bk=np.zeros((T,K),np.int32)
    for t in range(1,T):
        j=int(np.argmax(s)); m=s[j]-pen
        for k in range(K):
            if s[k]>=m: bk[t,k]=k
            else: bk[t,k]=j; s[k]=m
        s=s+E[t]
    p=np.zeros(T,np.int32); p[-1]=int(np.argmax(s))
    for t in range(T-1,0,-1): p[t-1]=bk[t,p[t]]
    return p
@nb.njit(cache=True)
def fb(LE,kp,PRI,stay):
    """forward/backward with factorised transitions: stay, else draw from PRI[key]. LE log-emission [T,C]."""
    T,C=LE.shape; A=np.zeros((T,C)); B=np.ones((T,C)); 
    for t in range(T):
        m=LE[t].max(); e=np.exp(LE[t]-m)
        if t==0: v=PRI[kp[0]]*e
        else: v=(stay*A[t-1]+(1-stay)*PRI[kp[t]])*e
        A[t]=v/v.sum()
    for t in range(T-2,-1,-1):
        m=LE[t+1].max(); e=np.exp(LE[t+1]-m)*B[t+1]
        z=(1-stay)*(PRI[kp[t+1]]*e).sum()
        v=stay*e+z; B[t]=v/v.max()
    return A,B
CAP=1.5
@nb.njit(cache=True)
def log_emit(W,kp,TAB,kappa,cap,low,BT,kb):
    T=W.shape[0]; C=TAB.shape[1]; LE=np.zeros((T,C))
    for t in range(T):
        for p in range(12):
            w=min(W[t,p],cap)*kappa
            if w>0: LE[t]+=w*TAB[kp[t],:,p]
        if kb>0 and low[t]<900: LE[t]+=kb*BT[:,int(low[t])%12]
    return LE
@nb.njit(cache=True)
def cavity(on,du,pc,W,LE,A,B,kp,PRI,TAB,stay,fr,kappa,cap,loo,low,lowi,low2,BT,kb):
    """Predictive distribution over the 12 pitch classes for each note, with the note itself removed (loo=True)
    or left in (loo=False). Exact given the key path: only frames under the note are recomputed."""
    n=len(on); T,C=LE.shape; out=np.zeros((n,12)); post=np.zeros((n,C))
    for i in range(n):
        a=on[i]; b=a+max(du[i],0.05); f0=min(int(max(a,0)//fr),T-1); f1=min(int(max(b-1e-6,0)//fr),T-1); f1=max(f0,f1)
        f1=min(f1,f0+7)
        L=f1-f0+1; F=np.zeros((L,C)); Es=np.zeros((L,C))
        for k in range(L):
            f=f0+k; le=LE[f].copy()
            if loo:
                ov=(min(b,(f+1)*fr)-max(a,f*fr))/fr
                w0=min(W[f,pc[i]],cap); w1=min(max(W[f,pc[i]]-ov,0.0),cap)
                le=le-(w0-w1)*kappa*TAB[kp[f],:,pc[i]]
                if kb>0 and lowi[f]==i:
                    le=le-kb*BT[:,pc[i]]
                    if low2[f]<900: le=le+kb*BT[:,int(low2[f])%12]
            m=le.max(); e=np.exp(le-m); Es[k]=e
            if f==0: v=PRI[kp[0]]*e
            elif k==0: v=(stay*A[f-1]+(1-stay)*PRI[kp[f]])*e
            else: v=(stay*F[k-1]+(1-stay)*PRI[kp[f]])*e
            F[k]=v/v.sum()
        bt=B[f1].copy(); tot=0.0
        for k in range(L-1,-1,-1):
            f=f0+k; g=F[k]*bt; g/=g.sum()
            ov=(min(b,(f+1)*fr)-max(a,f*fr))/fr
            for p in range(12):
                s=0.0
                for c in range(C): s+=g[c]*np.exp(TAB[kp[f],c,p])
                out[i,p]+=ov*s
            post[i]+=ov*g
            tot+=ov
            if k>0:
                e=Es[k]*bt; z=(1-stay)*(PRI[kp[f]]*e).sum(); bt=stay*e+z; bt/=bt.max()
        out[i]/=max(tot,1e-9); post[i]/=max(tot,1e-9)
    return out,post
BASS=np.full((NC,12),np.log(0.02))
for c in range(NC):
    r=c//NQ; iv=QUAL[c%NQ][1]
    for k,x in enumerate(iv): BASS[c,(r+x)%12]=np.log([.62,.17,.10,.06][k])
@nb.njit(cache=True)
def lowest(on,du,p,nf,fr):
    """lowest sounding pitch per frame and the note that carries it (-1 = silence)"""
    L=np.full(nf,999.0); I=-np.ones(nf,np.int64); L2=np.full(nf,999.0)
    for i in range(len(on)):
        a=max(on[i],0.0); b=a+max(du[i],0.05); f0=int(a//fr); f1=min(int((b-1e-6)//fr),nf-1)
        for f in range(f0,f1+1):
            if min(b,(f+1)*fr)-max(a,f*fr)<0.3*fr: continue
            if p[i]<L[f]: L2[f]=L[f]; L[f]=p[i]; I[f]=i
            elif p[i]<L2[f]: L2[f]=p[i]
    return L,I,L2
# ---- contextual features -------------------------------------------------
@nb.njit(cache=True)
def lines(on,du,p,part,use_part):
    n=len(on); pr=-np.ones(n,np.int64); nx=-np.ones(n,np.int64)
    for i in range(n):
        best=1e9; end=on[i]+du[i]
        j=i-1
        while j>=0 and on[j]>=on[i]-4:
            if on[j]<on[i]-1e-3 and on[j]+du[j]>=on[i]-1.0 and on[j]+du[j]<=on[i]+0.13 and (not use_part or part[j]==part[i]):
                c=abs(p[j]-p[i])+0.5*(on[i]-on[j]) 
                if c<best: best=c; pr[i]=j
            j-=1
        best=1e9; j=i+1
        while j<n and on[j]<=end+1.0:
            if on[j]>on[i]+1e-3 and on[j]>=end-0.13 and (not use_part or part[j]==part[i]):
                c=abs(p[j]-p[i])+0.5*(on[j]-end)
                if c<best: best=c; nx[i]=j
            j+=1
    return pr,nx
@nb.njit(cache=True)
def local(on,du,p):
    """per note: [clash, clash if -1, clash if +1, octave/unison doubling, overtone(+12,+19,+24,+28 over a longer/lower note), lowest?]
    and pitch-class mass in the surroundings excluding the note itself (short and long window)."""
    n=len(on); X=np.zeros((n,8)); S=np.zeros((n,12)); Lw=np.zeros((n,12)); mxd=0.0
    for i in range(n): mxd=max(mxd,du[i])
    mxd=min(mxd,16.0)
    for i in range(n):
        a=on[i]; b=a+max(du[i],0.05); d=b-a; low=1.0; high=1.0
        j=i
        while j>=0 and on[j]>=a-16-mxd: j-=1
        j+=1
        while j<n and on[j]<=b+16:
            if j!=i:
                a2=on[j]; b2=a2+max(du[j],0.05); ov=min(b,b2)-max(a,a2); pc=int(p[j])%12
                if ov>0:
                    iv=int(p[i]-p[j]); m=iv%12; f=ov/d
                    if m==1 or m==11: X[i,0]+=f
                    if (m-1)%12==1 or (m-1)%12==11: X[i,1]+=f
                    if (m+1)%12==1 or (m+1)%12==11: X[i,2]+=f
                    if m==0 and iv!=0: X[i,3]+=f
                    if (iv==12 or iv==19 or iv==24 or iv==28 or iv==31) and a2<=a+0.12 and b2-a2>=0.8*d: X[i,4]=1; 
                    if iv==28 and a2<=a+0.12: X[i,7]=1
                    if iv>0: low=0.0
                    if iv<0: high=0.0
                o=min(b2,b+2)-max(a2,a-2)
                if o>0: S[i,pc]+=min(o,2.0)
                o=min(b2,b+16)-max(a2,a-16)
                if o>0: Lw[i,pc]+=min(o,2.0)
            j+=1
        X[i,5]=low; X[i,6]=high
    return X,S,Lw
@nb.njit(cache=True)
def recur(ot,p,nT,ctx,min_ctx,ratio,maxdp,step):
    """Repetition votes. ot: integer onset grid (12 per quarter). For each time shift dt (multiple of step) and transposition dp,
    if the notes around note i (excluding i) recur, record whether i itself recurs exactly or a semitone away."""
    n=len(ot); R=np.zeros((nT+2*ctx+4,128+2*maxdp+4),np.bool_)
    for i in range(n): R[ot[i],p[i]+maxdp+2]=True
    out=np.zeros((n,6)) # same-level: support, -1, +1 ; any transposition: support, -1,+1
    lo=np.zeros(n,np.int64); hi=np.zeros(n,np.int64); l=0; h=0
    for i in range(n):
        while ot[l]<ot[i]-ctx: l+=1
        while h<n and ot[h]<=ot[i]+ctx: h+=1
        lo[i]=l; hi[i]=h
    hit=np.zeros(n+1,np.int64)
    for dt in range(-(nT//step)*step,nT,step):
        if dt==0: continue
        for dp in range(-maxdp,maxdp+1):
            for i in range(n):
                t=ot[i]+dt
                hit[i+1]=hit[i]+(1 if (t>=0 and t<nT and R[t,p[i]+dp+maxdp+2]) else 0)
            if hit[n]<min_ctx*ratio: continue
            for i in range(n):
                t=ot[i]+dt
                if t<0 or t>=nT: continue
                me=hit[i+1]-hit[i]; m=hit[hi[i]]-hit[lo[i]]-me; k=hi[i]-lo[i]-1
                if k>=min_ctx and m>=ratio*k:
                    q=p[i]+dp+maxdp+2; o=0 if (dp==0 or dp==12 or dp==-12) else 3
                    if me: out[i,o]+=1
                    else:
                        if R[t,q-1]: out[i,o+1]+=1
                        elif R[t,q+1]: out[i,o+2]+=1
    return out
@nb.njit(cache=True)
def logz(LE,kp,PRI,stay):
    T,C=LE.shape; a=np.zeros(C); z=0.0
    for t in range(T):
        m=LE[t].max(); e=np.exp(LE[t]-m)
        v=PRI[kp[0]]*e if t==0 else (stay*a+(1-stay)*PRI[kp[t]])*e
        s=v.sum(); a=v/s; z+=m+np.log(s)
    return z
