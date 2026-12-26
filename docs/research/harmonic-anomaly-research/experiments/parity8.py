"""Rust reference (all eight rules) against the Python prototype, note by note, on corrupted scores."""
from score2 import *; from parity import rs
W=np.r_[np.array(SC['points']),0,-1.5,0]
def f(p): F,y,a,_=go(p,.02); return F@W,rs(p,.02),y
if __name__=='__main__':
    Q=dev[::40]+held[::40]; R=Parallel(4)(delayed(f)(p) for p in Q); d=np.concatenate([np.abs(a-b) for a,b,_ in R]); s=np.concatenate([b for _,b,_ in R]); y=np.concatenate([r[2] for r in R])
    out=dict(pieces=len(Q),notes=len(d),max_abs_diff=float(d.max()),share_over_0_01=float((d>.01).mean()),rust_AP=float(AP(y,s))); print(out); json.dump(out,open('../parity8.json','w'),indent=1)
