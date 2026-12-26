"""Held-out evaluation of everything trained on dev. usage: final.py {devcheck|held}  (devcheck = train on half of dev corpora, test on the rest)"""
import sys, json, warnings; warnings.filterwarnings('ignore'); from common import *; from fit import *; from joblib import Parallel, delayed; import harm_cat
W=sys.argv[1]; OUT={}
def ld(n,s): return pickle.load(open(f'/home/user/lab/f/{n}_{s}.pkl','rb'))
def split(n):
    if W=='held': return ld(n,'dev'),ld(n,'held')
    d=ld(n,'dev'); c=np.array(d['corp'])[d['pid']]; te=np.isin(c,['ABC','chopin_mazurkas','corelli','tchaikovsky_seasons'])
    f=lambda m:{k:(v[m] if isinstance(v,np.ndarray) and len(v)==len(m) else v) for k,v in d.items()}; return f(~te),f(te)
def boot(y,s,g,n=300,fn=AP):
    u=np.unique(g); r=np.random.default_rng(0); o=np.argsort(g,kind='stable'); st=np.searchsorted(g[o],u); en=np.r_[st[1:],len(g)]; v=[]
    for _ in range(n): k=np.concatenate([o[st[i]:en[i]] for i in r.integers(0,len(u),len(u))]); v.append(fn(y[k],s[k]))
    return [float(x) for x in np.quantile(v,[.025,.975])]
tr,te=split('auto2'); nm=np.array(tr['nm']); G=np.array([k.split('_')[0] for k in nm]); b=G!='X'; y=te['y']; pid=te['pid']; j={k:i for i,k in enumerate(nm)}
# 1 main table and ablations
jobs=[('all evidence, logistic',lr,b),('all evidence, boosted trees',gb,b),('all evidence, naive sum',NB,b)]
NAMES=dict(K='key membership',H='chord context (leave-one-out)',L='local pitch-class use',P='simultaneous notes',M='melodic motion',R='duration and metre',S='repetition, same pitch level',T='repetition, transposed')
for k in 'KHLPMRST': jobs+=[(f'without {NAMES[k]}',lr,b&(G!=k)),(f'only {NAMES[k]}',lr,G==k)]
jobs+=[('without K and L',lr,b&~np.isin(G,['K','L'])),('without H and L',lr,b&~np.isin(G,['H','L'])),('without S and T',lr,b&~np.isin(G,['S','T'])),('without K, H and L',lr,b&~np.isin(G,['K','H','L'])),('H + S',lr,np.isin(G,['H','S'])),('H + M',lr,np.isin(G,['H','M'])),('H + S + M + P',lr,np.isin(G,list('HSMP')))]
def job(n,mk,ix):
    m=mk().fit(tr['X'][:,ix],tr['y']); s=m.predict_proba(te['X'][:,ix])[:,1]; s=s if mk is not lr else m.decision(te['X'][:,ix]); return n,[AP(y,s),*boot(y,s,pid,100),AUC(y,s),r_at_p(y,s,.5),r_at_p(y,s,.8)],s
R=Parallel(4)(delayed(job)(*q) for q in jobs); T={n:v for n,v,_ in R}
for k in('K_out','H_gain','H_surprise','L_long','P_clash','S_minor'): s=te['X'][:,j[k]]; T['single feature '+k]=[AP(y,s),*boot(y,s,pid,100),AUC(y,s),r_at_p(y,s,.5),r_at_p(y,s,.8)]
n0,n1=ld('noloo','held' if W=='held' else 'dev'),None
OUT['table']=T; print(f"{'':44s} AP [95% CI]          AUC   R@P.5 R@P.8")
for n,v in T.items(): print(f'{n:44s} {v[0]:.3f} [{v[1]:.3f},{v[2]:.3f}] {v[3]:.3f} {v[4]:.3f} {v[5]:.3f}')
S=dict((n,s) for n,_,s in R)['all evidence, logistic']; corp=np.array(te['corp'])[pid]
OUT['by_corpus']={c:[int((corp==c).sum()),AP(y[corp==c],S[corp==c]),AP(y[corp==c],te['X'][corp==c,j['K_out']]),float(te['X'][corp==c,j['K_out']][y[corp==c]==0].mean())] for c in np.unique(corp)}
print('\nby corpus: n, AP all, AP scale, clean out-of-collection rate'); [print(f'{c:30s}',*np.round(v,3)) for c,v in OUT['by_corpus'].items()]
# 2 thresholds from dev CV
M=lr().fit(tr['X'][:,b],tr['y']); cs=np.zeros(len(tr['y'])); tc=np.array(tr['corp'])[tr['pid']]
for c in np.unique(tc): q=tc==c; cs[q]=lr().fit(tr['X'][~q][:,b],tr['y'][~q]).decision(tr['X'][q][:,b])
def thr(P): k=np.argsort(-cs); t=np.cumsum(tr['y'][k])/np.arange(1,len(k)+1); return cs[k[np.where(t>=P)[0][-1]]]
TH={P:float(thr(P)) for P in(.3,.5,.8)}; OUT['thresholds']=TH; OUT['transfer']={}
print('\nthreshold transfer (chosen on dev at 2% errors): realised precision / recall / flags per 100 notes')
for n in(['auto2','r005','r05','r10','clean','octave','overtone','random','adjacent'] if W=='held' else ['auto2','clean','r10']):
    d=split(n)[1]; s=M.decision(d['X'][:,b]); 
    for P,t in TH.items(): f=s>=t; v=[float(d['y'][f].mean()) if f.any() else None,float(d['y'][f].sum()/max(1,d['y'].sum())),float(100*f.mean())]; OUT['transfer'][f'{n}/{P}']=v; print(f'{n:9s} target {P}: ',v)
# 3 negative controls on clean held-out
d=split('clean')[1]; s=M.decision(d['X'][:,b]); cat=harm_cat.categories(d); OUT['negative_controls']={}
print('\nclean music, flagged % by category of legitimate note:  n | scale flag | P.3 | P.5 | P.8')
for c in harm_cat.ORDER:
    m=cat[c]; v=[int(m.sum()),float(100*d['X'][m,j['K_out']].mean()),*[float(100*(s[m]>=t).mean()) for t in TH.values()]]; OUT['negative_controls'][c]=v; print(f'{c:48s}',v[0],*[f'{x:.2f}' for x in v[1:]])
# 4 calibration
OUT['calibration']={}
print('\ncalibration: mean stated probability vs observed error rate, notes with stated p in bins')
for n in(['auto2','r005','r10'] if W=='held' else ['auto2','r10']):
    d=split(n)[1]; pr=M.predict_proba(d['X'][:,b])[:,1]; o=[]
    for lo,hi in((.02,.1),(.1,.3),(.3,.5),(.5,.7),(.7,.9),(.9,1.01)):
        m=(pr>=lo)&(pr<hi); o.append([lo,hi,int(m.sum()),float(pr[m].mean()),float(d['y'][m].mean())])
    OUT['calibration'][n]=o; print(n,' '.join(f'{x[3]:.2f}->{x[4]:.2f}(n{x[2]})' for x in o))
# 5 recurrence table
d=te; sup=np.rint(np.expm1(d['X'][:,j['S_support']])); ag=np.rint(np.expm1(d['X'][:,j['S_against']])); sT=np.rint(np.expm1(d['X'][:,j['T_support']])); aT=np.rint(np.expm1(d['X'][:,j['T_against']]))
c=split('clean')[1]; cs1=np.rint(np.expm1(c['X'][:,j['S_support']])); ca1=np.rint(np.expm1(c['X'][:,j['S_against']])); cT=np.rint(np.expm1(c['X'][:,j['T_support']])); cA=np.rint(np.expm1(c['X'][:,j['T_against']])); OUT['recurrence']={}
print('\nrecurrence: note stands alone (0 occurrences agree), k occurrences have the semitone neighbour: n | share that are errors at 2% | same pattern per 1000 clean notes')
for lab,(s0,a0,s1,a1) in dict(same_level=(sup,ag,cs1,ca1),transposed=(sT,aT,cT,cA)).items():
    for k in(1,2,3,4,(5,99)):
        q=(lambda s_,a_:(s_==0)&((a_==k) if not isinstance(k,tuple) else (a_>=k[0]))); m=q(s0,a0); v=[int(m.sum()),float(d['y'][m].mean()) if m.any() else None,float(1000*q(s1,a1).mean())]; OUT['recurrence'][f'{lab}/{k}']=v; print(lab,k,v)
print('errors with any repetition evidence at same level:',float(((sup+ag)[y==1]>0).mean()),' of all notes:',float(((sup+ag)>0).mean())); OUT['recurrence']['coverage']=float(((sup+ag)[y==1]>0).mean())
# 6 correlations
Z=te['X']; ii=[j[k] for k in('K_out','H_surprise','H_gain','L_short','L_long','L_neigh','P_clash','M_semi_out','R_logdur','S_against')]; OUT['corr']={'names':[nm[i] for i in ii],'clean':np.corrcoef(Z[y==0][:,ii].T).round(2).tolist(),'errors':np.corrcoef(Z[y==1][:,ii].T).round(2).tolist()}
OUT['weights']={'names':nm[b].tolist(),'mean':M.m.tolist(),'sd':M.s.tolist(),'w':M.w.tolist()}
json.dump(OUT,open(f'../final_{W}.json','w'),indent=1)
