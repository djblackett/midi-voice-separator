import pickle, numpy as np; from fit import *; from joblib import Parallel, delayed
X,y,g,nm=pickle.load(open('/home/user/lab/dev_e1.pkl','rb')); nm=np.array(nm); G=np.array([k.split('_')[0] for k in nm])
def go(lab,mk,idx): 
    s=cv(mk,X[:,idx],y,g); return lab,AP(y,s),AUC(y,s),r_at_p(y,s,.5),r_at_p(y,s,.8),ece(y,s)
base=~np.isin(G,['X']); jobs=[('all LR',lr,base),('all+inter LR',lr,base|True),('all GB',gb,base),('all NB (naive sum)',NB,base)]
for k in 'KHLPMRST': jobs+=[('only '+k,gb,G==k),('minus '+k,gb,base&(G!=k))]
jobs+=[('H+S',gb,np.isin(G,['H','S'])),('H+L',gb,np.isin(G,['H','L'])),('H+M',gb,np.isin(G,['H','M'])),('H+M+P+R',gb,np.isin(G,list('HMPR'))),('K+M+R rule-like',gb,np.isin(G,list('KMR')))]
print('model                AP    AUC   R@P50 R@P80 ECE')
for r in Parallel(4)(delayed(go)(*j) for j in jobs): print(f"{r[0]:20s} "+' '.join(f'{x:.3f}' for x in r[1:]))
Z=X-X[y==0].mean(0); c0=np.corrcoef(X[y==0].T); c1=np.corrcoef(X[y==1].T)
i=[list(nm).index(k) for k in ('K_out','H_surprise','H_gain','L_short','L_long','L_neigh','P_clashgain','M_step_out','R_logdur','S_against')]
print('corr among clean notes'); print(np.round(c0[np.ix_(i,i)],2)); print('corr among errors'); print(np.round(c1[np.ix_(i,i)],2))
