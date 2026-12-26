from common import *
deg=np.ones((2,12))*5; ch=np.zeros((2,12,C.NQ))+2.0; sizes=[]
for p in dev:
    a=p['notes']; i=harm_at(p,a[:,0]); H=p['harm']
    ton=np.array([h[2] for h in H])[i]; mi=np.array([h[3] for h in H])[i]
    np.add.at(deg,(mi,(a[:,2].astype(int)-ton)%12),np.minimum(a[:,1],2))
    for h in H:
        t={'It':'Mm7','Ger':'Mm7','Fr':'Mm7','mM7':'m','+7':'+','+M7':'+'}.get(h[6],h[6])
        if t in QI: ch[h[3],(h[4]-h[2])%12,QI[t]]+=h[1]
deg/=deg.sum(1,keepdims=True); ch/=ch.sum((1,2),keepdims=True)
pickle.dump(dict(deg=deg,chord=ch),open('/home/user/lab/tables.pkl','wb'))
print(np.round(deg,4)); 
for m in (0,1): print([(int(r),C.QUAL[q][0],round(ch[m,r,q],3)) for r,q in zip(*np.unravel_index(np.argsort(-ch[m].ravel())[:12],(12,C.NQ)))])
