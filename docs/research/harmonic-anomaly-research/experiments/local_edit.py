"""How far does one edited note reach? Rust reference on development pieces: change one note by a semitone, compare points before and after, by distance in quarters."""
from score2 import *; import subprocess, tempfile, os
BIN='/home/user/lab/target/release/notectx'
def pts(on,du,pp):
    with tempfile.NamedTemporaryFile('w',suffix='.tsv',delete=False) as f:
        for i in range(len(on)): f.write(f'{i} {float(on[i])!r} {float(du[i])!r} {int(pp[i])}\n')
    o=subprocess.run([BIN,'review',f.name],capture_output=True,text=True).stdout.split('\n')[1:-1]; os.unlink(f.name); s=np.zeros(len(on))
    for l in o: w=l.split('\t'); s[int(w[0])]=float(w[3])
    return s
def f(p):
    a=crop(p,1200,1); a=a[np.lexsort((a[:,2],a[:,0]))]; on,du,pp=a[:,0],a[:,1],a[:,2].astype(int); b=pts(on,du,pp); rng=np.random.default_rng(5); R=[]
    for i in rng.choice(len(on),5,replace=False):
        q=pp.copy(); q[i]+=rng.choice([-1,1]); d=np.abs(pts(on,du,q)-b); dist=np.abs(on-on[i]); d[i]=0; R.append([[int(((dist>=l)&(dist<h)).sum()),int(((dist>=l)&(dist<h)&(d>.1)).sum()),int(((dist>=l)&(dist<h)&((b>=3)!=(b+0*b>=3))).sum())] for l,h in((0,4),(4,8),(8,16),(16,32),(32,64),(64,1e9))]+[[float(dist[d>.1].max()) if (d>.1).any() else 0,0,0]])
    return R
R=np.array([x for r in Parallel(4)(delayed(f)(p) for p in dev[::9]) for x in r],float)
out={'edits':len(R)}
for k,l in enumerate(('0-4','4-8','8-16','16-32','32-64','64+')): out[l]=dict(notes=int(R[:,k,0].sum()),share_changed_over_0_1=float(R[:,k,1].sum()/R[:,k,0].sum()))
out['furthest_change_quarters_quantiles_50_90_max']=np.quantile(R[:,6,0],[.5,.9,1]).tolist(); print(json.dumps(out,indent=1)); json.dump(out,open('../local_edit.json','w'),indent=1)
