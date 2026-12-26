"""Label legitimate notes of clean scores with the published harmony annotations."""
from common import *; from e1_dev import bars
BYID={p['id']:p for p in P}
ORDER=['chord tone inside the key','chord tone outside the local key (altered/borrowed)','diatonic non-chord tone','chromatic passing note (step in, step on)','chromatic neighbour (returns)','chromatic, resolves by semitone','other chromatic non-chord tone','suspension-like (held over a chord change, steps down)','grace note','within 4 quarters after a key change','applied dominant or leading-tone chord tone']
def categories(d):
    C0={k:np.zeros(len(d['y']),bool) for k in ORDER}
    for i in np.unique(d['pid']):
        ix=np.where(d['pid']==i)[0]; p=BYID[d['ids'][i]]; a=crop(p,1200,1); assert len(a)==len(ix); on,du,pi=a[:,0],a[:,1],a[:,2].astype(int); pc=pi%12; h=harm_at(p,on); H=p['harm']
        key=np.array([C.mask(x[2],C.XMIN if x[3] else C.MAJ) for x in H])[h]; ct=np.zeros((len(H),12),bool)
        for q,x in enumerate(H): ct[q,list(x[7])]=True
        I=np.arange(len(a)); inn=key[I,pc]; ch=ct[h][I,pc]
        pr,nx=C.lines(on,du,pi.astype(float),np.zeros(len(a)),False); A=np.where(pr>=0,pi-pi[pr],99); B=np.where(nx>=0,pi[nx]-pi,99); sa,sb=(np.abs(A)<=2)&(A!=0),(np.abs(B)<=2)&(B!=0)
        he=harm_at(p,on+du-.01); chE=ct[he][I,pc]; ks=np.array([x[2]+12*x[3] for x in H]); qs=np.array([x[0] for x in H]); cg=qs[1:][ks[1:]!=ks[:-1]]; since=np.array([min([q-c for c in cg if c<=q+1e-6],default=99) for q in on]); gr=np.isclose(du,.12)
        x=~inn&~ch; ps=x&sa&sb&(np.sign(A)==np.sign(B)); ne=x&(A==-B)&sa; se=x&~ps&~ne&(np.abs(B)==1)
        app=np.array([ (x_[6] in('Mm7','%7','o7','o') and any(not C.mask(x_[2],C.XMIN if x_[3] else C.MAJ)[t] for t in x_[7])) for x_ in H])[h]
        for k,v in zip(ORDER,[inn&ch,~inn&ch,inn&~ch,ps,ne,se,x&~ps&~ne&~se,(he!=h)&~chE&ch&(B<0)&sb,gr,since<=4,app&ch&~inn]): C0[k][ix]=v
    return C0
