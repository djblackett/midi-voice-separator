import pickle,numpy as np,sys,warnings; warnings.filterwarnings('ignore'); from fit import *; from joblib import Parallel,delayed
def go(n):
    d=pickle.load(open(f'/home/user/lab/f/{n}_dev.pkl','rb')); nm=np.array(d['nm']); b=np.array([k[0]!='X' for k in nm]); g=np.array(d['corp'])[d['pid']]
    s=cv(lr,d['X'][:,b],d['y'],g); y=d['y']; H=d['X'][:,list(nm).index('H_gain')]; K=d['X'][:,list(nm).index('K_out')]
    return n,len(y),AP(y,s),AUC(y,s),r_at_p(y,s,.5),r_at_p(y,s,.8),AP(y,H),AP(y,K),K[y==0].mean()
print('config n AP AUC R@P50 R@P80 | H_gain alone AP, K_out alone AP, clean out-of-coll rate')
for r in Parallel(4)(delayed(go)(n) for n in sys.argv[1:]): print(f'{r[0]:14s} {r[1]:7d} '+' '.join(f'{x:.3f}' for x in r[2:]))
