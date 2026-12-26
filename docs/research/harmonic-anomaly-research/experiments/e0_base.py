"""E0: how often does clean, published music leave its declared collection / its chord?"""
import pickle, numpy as np, json
P=pickle.load(open('/home/user/lab/cache_dcml.pkl','rb'))
MAJ={0,2,4,5,7,9,11}; NMIN={0,2,3,5,7,8,10}; XMIN=NMIN|{9,11}
def sets(t,mi,ext=True): return {(t+x)%12 for x in ((XMIN if ext else NMIN) if mi else MAJ)}
rows=[]
def interval(H,q,qs): 
    i=np.searchsorted(qs,q+1e-6,'right')-1
    return H[max(i,0)]
for p in P:
    a=p['notes']; H=p['harm']; qs=np.array([h[0] for h in H]); g=(H[0][9],H[0][10])
    ks=p['measures']; mq=np.array([m[0] for m in ks])
    G=sets(*g); Gn=sets(*g,ext=False)
    c=np.zeros(8)
    for n in a:
        q=n[0]; pc=int(n[2])%12; h=interval(H,q,qs)
        L=sets(h[2],h[3]); Ln=sets(h[2],h[3],False)
        k=ks[max(np.searchsorted(mq,q+1e-6,'right')-1,0)][1]; S={(7*k+x)%12 for x in MAJ}
        ch=set(h[7]); 
        ol=pc not in L; oc=pc not in ch
        c+= [1, pc not in S, pc not in G, ol, oc, oc and ol, pc not in Ln, (oc and pc not in Ln)]
    rows.append((p['corpus'],p['id'],c))
import collections
A=collections.defaultdict(lambda:np.zeros(8))
for c,_,v in rows: A[c]+=v; A['ALL']+=v
print(f"{'corpus':28s} notes  keysig global local(ext) nonchord nonch&outlocal local(nat) nonch&outnat")
out={}
for c in sorted(A): 
    v=A[c]; r=100*v[1:]/v[0]; out[c]=dict(notes=int(v[0]),**{k:round(x,2) for k,x in zip(['out_keysig','out_globalkey','out_localkey_extminor','nonchord','nonchord_and_out_local','out_localkey_natural','nonchord_and_out_local_nat'],r)})
    print(f"{c:28s} {int(v[0]):7d} "+' '.join(f'{x:7.2f}' for x in r))
json.dump(out,open('../res_e0.json','w'),indent=1)
