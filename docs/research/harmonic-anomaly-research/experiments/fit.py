import numpy as np
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler
from sklearn.pipeline import make_pipeline
from sklearn.ensemble import HistGradientBoostingClassifier
from sklearn.metrics import average_precision_score as AP, roc_auc_score as AUC
class LR:
    """ridge logistic regression by Newton steps; plain numpy so the weights are easy to port"""
    def fit(s,X,y,l=1.0):
        X=np.asarray(X,float); s.m=X.mean(0); s.s=X.std(0)+1e-9; Z=np.c_[np.ones(len(X)),(X-s.m)/s.s]; w=np.zeros(Z.shape[1]); w[0]=np.log(y.mean()/(1-y.mean())); R=np.eye(len(w))*l; R[0,0]=0
        L=lambda v:np.logaddexp(0,Z@v).sum()-(Z@v)[y==1].sum()+.5*(v@R@v)
        cur=L(w)
        for _ in range(40):
            q=1/(1+np.exp(-np.clip(Z@w,-35,35))); g=Z.T@(q-y)+R@w; H=(Z*(q*(1-q)+1e-9)[:,None]).T@Z+R; d=np.linalg.solve(H+1e-9*np.eye(len(w)),g); t=1.0
            while t>1e-4 and L(w-t*d)>cur: t/=2
            new=L(w-t*d); w=w-t*d
            if cur-new<1e-6*abs(cur): break
            cur=new
        s.w=w; return s
    def decision(s,X): return s.w[0]+((np.asarray(X,float)-s.m)/s.s)@s.w[1:]
    def predict_proba(s,X): q=1/(1+np.exp(-s.decision(X))); return np.c_[1-q,q]
def lr(): return LR()
def gb(): return HistGradientBoostingClassifier(max_iter=150,learning_rate=.08,max_leaf_nodes=15,l2_regularization=1.0,random_state=0)
class NB:
    """naive evidence sum: each feature binned, log-likelihood ratios learned separately then added as if independent"""
    def fit(s,X,y):
        s.e=[np.unique(np.quantile(X[:,j],np.linspace(0,1,11)[1:-1])) for j in range(X.shape[1])]; s.t=[]
        for j in range(X.shape[1]):
            b=np.searchsorted(s.e[j],X[:,j],'right'); k=len(s.e[j])+1
            a=np.bincount(b[y==1],minlength=k)+1.; n=np.bincount(b[y==0],minlength=k)+1.
            s.t.append(np.log(a/a.sum())-np.log(n/n.sum()))
        s.b=np.log(y.mean()/(1-y.mean())); return s
    def predict_proba(s,X):
        z=s.b+sum(s.t[j][np.searchsorted(s.e[j],X[:,j],'right')] for j in range(X.shape[1])); q=1/(1+np.exp(-np.clip(z,-50,50))); return np.c_[1-q,q]
def cv(mk,X,y,g):
    o=np.zeros(len(y))
    for c in np.unique(g):
        te=g==c; o[te]=mk().fit(X[~te],y[~te]).predict_proba(X[te])[:,1]
    return o
def r_at_p(y,s,P=.5):
    k=np.argsort(-s); t=np.cumsum(y[k]); pr=t/np.arange(1,len(y)+1); ok=np.where(pr>=P)[0]
    return t[ok[-1]]/y.sum() if len(ok) else 0.
def ece(y,s,b=10):
    q=np.quantile(s,np.linspace(0,1,b+1)); i=np.clip(np.searchsorted(q,s,'right')-1,0,b-1)
    return sum((i==k).mean()*abs(y[i==k].mean()-s[i==k].mean()) for k in range(b) if (i==k).any())
