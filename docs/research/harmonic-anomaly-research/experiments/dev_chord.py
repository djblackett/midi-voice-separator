"""tune on dev: chord root / triad accuracy and key accuracy"""
from common import *; import model as M, sys, time
from joblib import Parallel, delayed
TRI={'M':0,'Mm7':0,'MM7':0,'m':1,'mm7':1,'o':2,'%7':2,'o7':2,'+':3}
def ev(p,cfg):
    a=crop(p,1200); 
    kw=dict(cfg); mode=kw.pop('mode','auto'); 
    ks='auto' if mode=='auto' else regions(p,mode)
    r=M.analyse(a[:,0],a[:,1],a[:,2],keys=ks,**kw)
    q=np.arange(len(r['G']))*C.FR+r['s0']; end=(a[:,0]+a[:,1]).max(); ok=(q<end)&(r['W'].sum(1)>0); 
    i=harm_at(p,q); H=p['harm']; c=r['G'].argmax(1)
    root=np.array([h[4] for h in H])[i]; tri=np.array([TRI.get({'It':'M','Ger':'M','Fr':'M','mM7':'m'}.get(h[6],h[6]),9) for h in H])[i]
    kt=np.array([h[2]+12*h[3] for h in H])[i]
    cr=c//C.NQ; ct=np.array([TRI[C.QUAL[x%C.NQ][0]] for x in c])
    kk=np.array([ (s[1]+12*s[2]) for s in r['specs']])[r['kp']]
    A=(cr==root); return ok.sum(),(A&ok).sum(),(A&(ct==tri)&ok).sum(),((kk==kt)&ok).sum()
if __name__=='__main__':
    sub=dev[::6]
    t=time.time()
    for cfg in [dict(mode='auto',stay=s,kappa=k,kb=b) for s in (.75,.85) for k in (1.5,2.2) for b in (0,.4,.8,1.2)]:
        R=np.array(Parallel(4)(delayed(ev)(p,cfg) for p in sub)).astype(float); s=R.sum(0); print(cfg,np.round(100*s[1:]/s[0],1),round(time.time()-t,1),flush=True)
