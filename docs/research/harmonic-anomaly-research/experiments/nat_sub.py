"""natural errors by type: does the injected-semitone model work when the real error IS a semitone error?"""
import warnings; warnings.filterwarnings('ignore'); from nat_eval import *; 
def ty(o):
    r,e,rm,em=o['ref'],o['est'],o['rm'],o['em']; miss=np.where(rm<0)[0]; T=[]
    for j in range(len(e)):
        if em[j]>=0: T.append('ok'); continue
        s=r[(r[:,0]<=e[j,0]+.05)&(r[:,1]>e[j,0]+.02)]; iv=set((e[j,2]-s[:,2]).astype(int)); md=set((e[j,2]-r[miss[np.abs(r[miss,0]-e[j,0])<=.05],2]).astype(int))
        T.append('frag' if 0 in iv else 'semitone' if (md|iv)&{1,-1} else 'octave' if (iv|md)&{12,-12} else 'partial' if iv&{19,24,28,31,34,36} else 'other')
    return np.array(T)
if __name__=="__main__":
  R=Parallel(4)(delayed(fe)(o,'auto') for o in J); nm=np.array(R[0][1]); b=np.array([k[0]!='X' for k in nm]); d=pickle.load(open('/home/user/lab/f/auto2_dev.pkl','rb')); inj=lr().fit(d['X'][:,b],d['y'])
  out={}
  for kind in('maestro','render'):
      I=[i for i,o in enumerate(J) if o["kind"]==kind]; X=np.vstack([R[i][0] for i in I]); T=np.concatenate([ty(J[i]) for i in I]); s=inj.decision(X[:,b]); ok=T=='ok'
      for t in('semitone','octave','partial','other','frag'):
          m=ok|(T==t); y=(T[m]==t).astype(int); r=[int(y.sum()),AUC(y,s[m]),AUC(y,X[m,2]),AUC(y,X[m,0]),AP(y,s[m]),y.mean()]; out[f'{kind}/{t}']=r; print(kind,t,'n',r[0],'AUC injected-model %.3f harmony-gain %.3f out-of-coll %.3f | AP %.3f base %.3f'%tuple(r[1:]))
  json.dump(out,open('../nat_sub.json','w'),indent=1)
