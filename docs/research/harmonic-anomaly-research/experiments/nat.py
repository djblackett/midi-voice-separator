import pickle,json,numpy as np
A=json.load(open('/home/user/lab/data/asap/asap_annotations.json'))
from common import P, regions
import core as C
BY={p['id']:p for p in P}
def match(ref,est,tol=.05):
    """greedy one-to-one, same pitch, nearest onset"""
    rm=-np.ones(len(ref),int); em=-np.ones(len(est),int); c=[]
    for j,(a,b,p) in enumerate(est[:,:3]):
        i0=np.searchsorted(ref[:,0],a-tol); i1=np.searchsorted(ref[:,0],a+tol,'right')
        for i in range(i0,i1):
            if ref[i,2]==p: c.append((abs(ref[i,0]-a),i,j))
    for d,i,j in sorted(c):
        if rm[i]<0 and em[j]<0: rm[i]=j; em[j]=i
    return rm,em
def load():
    out=[]
    for s in range(3): out+=pickle.load(open(f'/home/user/lab/nat_{s}.pkl','rb'))
    J=[]
    for o in out:
        r=o['ref']; e=o['est']; r=r[np.lexsort((r[:,2],r[:,0]))]; e=e[np.lexsort((e[:,2],e[:,0]))]
        if o['kind']=='maestro':
            an=A[o['meta']['key']]; s0=o['meta']['s0']; bt=np.array(an['performance_beats'])-(s0-o['meta']['start']) if False else np.array(an['performance_beats'])+o['meta']['start']-s0
            db=np.array(an['performance_downbeats'])+o['meta']['start']-s0; ks=[(float(t)+o['meta']['start']-s0,v[0],v[1]) for t,v in an['perf_key_signatures'].items()]
            o.update(beats=bt,downs=db,ks=ks)
        else:
            sp=60/o['meta']['bpm']; p=BY[o['meta']['id']]; o.update(beats=np.arange(0,400)*sp,sp=sp,regs=regions(p,'local'))
        o['ref'],o['est']=r,e; o['rm'],o['em']=match(r,e); J.append(o)
    return J
def outkey(o,t,pc):
    if o['kind']=='maestro':
        k=[x for x in o['ks'] if x[0]<=t+.05] or o['ks'][:1]; f=k[-1][2]   # number of sharps
        return not C.mask((7*f)%12,C.MAJ)[pc]
    q=t/o['sp']; k=[x for x in o['regs'] if x[0]<=q+1e-3][-1][1]; return not C.mask(k[1],C.XMIN if k[2] else C.MAJ)[pc]
if __name__=='__main__':
    J=load()
    # sanity: beats vs notes alignment for maestro
    for o in J[:3]: print(o['kind'],o['meta'].get('title',o['meta'].get('id')),len(o['ref']),len(o['est']),(o['rm']>=0).mean().round(2),(o['em']>=0).mean().round(2),o['beats'][:3],o['ref'][:3,0],o.get('ks'))
    import collections
    for kind in('maestro','render'):
        c=collections.Counter(); ivs=collections.Counter(); base=collections.Counter(); tot=collections.Counter(); ok=0
        for o in J:
            if o['kind']!=kind: continue
            r,e,rm,em=o['ref'],o['est'],o['rm'],o['em']; tot['ref']+=len(r); tot['est']+=len(e); tot['hit']+=(em>=0).sum()
            miss=np.where(rm<0)[0]
            for j in range(len(e)):
                pc=int(e[j,2])%12; x=outkey(o,e[j,0],pc); lab='ok' if em[j]>=0 else None
                snd=r[(r[:,0]<=e[j,0]+.05)&(r[:,1]>e[j,0]+.02)]; iv=set((e[j,2]-snd[:,2]).astype(int)); est_s=e[(e[:,0]<=e[j,0]+.05)&(e[:,1]>e[j,0]+.02)]; ive=set((e[j,2]-est_s[:,2]).astype(int))
                if lab is None:
                    mm=miss[np.abs(r[miss,0]-e[j,0])<=.05]; md=set((e[j,2]-r[mm,2]).astype(int))
                    if 0 in iv: lab='same pitch, wrong onset/refrag'
                    elif md&{1,-1}: lab='semitone substitution (a missed note is 1 away)'
                    elif md&{12,-12}: lab='octave substitution'
                    elif iv&{1,-1}: lab='extra semitone beside a sounding note'
                    elif iv&{12}: lab='extra +12'
                    elif iv&{19,24,28,31,34,36}: lab='extra upper partial (+19..+36)'
                    elif iv&{-12}: lab='extra -12'
                    else: lab='other extra'
                c[lab]+=1; tot[lab+'|out']+=x
                for q in (12,19,24,28,31,34,36): 
                    if q in ive: ivs[('ok' if em[j]>=0 else 'false','out' if x else 'in',q)]+=1
                base[('ok' if em[j]>=0 else 'false','out' if x else 'in')]+=1
        print('\n',kind,dict((k,int(v)) for k,v in tot.items() if '|' not in k),'P',tot['hit']/tot['est'],'R',tot['hit']/tot['ref'])
        F=sum(v for k,v in c.items() if k!='ok')
        for k,v in c.most_common(): print(f'{k:50s}{v:6d} {100*v/(F if k!="ok" else tot["est"]):5.1f}%  out-of-key {100*tot[k+"|out"]/v:.1f}%')
        for g in base: print(g,base[g],{q:round(ivs[g+(q,)]/base[g],3) for q in(12,19,24,28,31,34,36)})
