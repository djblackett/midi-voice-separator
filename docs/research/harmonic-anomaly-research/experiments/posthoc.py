import json,warnings; warnings.filterwarnings('ignore'); from common import *; from fit import *; import sys
ld=lambda n:pickle.load(open(f'/home/user/lab/f/{n}.pkl','rb')); tr=ld('auto2_dev'); nm=np.array(tr['nm']); b=np.array([k[0]!='X' for k in nm]); M=lr().fit(tr['X'][:,b],tr['y']); TH=json.load(open('../final_held.json'))['thresholds']; o={}
def rep(lab,d,c=None,M=M):
    s=M.decision(d['X'][:,b]); y=d['y']; v=dict(n=len(y),AP=AP(y,s),AP_scale=AP(y,d['X'][:,0]),AP_harmony=AP(y,d['X'][:,2]),AUC=AUC(y,s)); 
    for P,t in TH.items(): f=s>=t; v[f'prec@{P}']=float(y[f].mean()); v[f'rec@{P}']=float(y[f].sum()/y.sum())
    if c is not None: s=M.decision(c['X'][:,b]); v['clean_out_%']=float(100*c['X'][:,0].mean()); v.update({f'clean_flags@{P}':float(100*(s>=t).mean()) for P,t in TH.items()})
    o[lab]=v; print(lab,{k:round(x,3) for k,x in v.items()})
rep('pop909 auto',ld('pop_auto2'),ld('pop_clean')); r=ld('regions_dev'); rep('pop909 declared',ld('popdecl_auto2'),ld('popdecl_clean'),lr().fit(r['X'][:,b],r['y']))
print('\nconfigurations on held-out, each trained on its own dev version')
for n in('auto2','noloo','regions','global','guided','parts','solo_auto','solo_regions','solo_global','solo_ctx','octave','overtone','random','adjacent','r10'):
    d=ld(n+'_dev'); h=ld(n+'_held'); m=lr().fit(d['X'][:,b],d['y']); s=m.decision(h['X'][:,b]); y=h['y']; v=[len(y),AP(y,s),AUC(y,s),r_at_p(y,s,.5),AP(y,h['X'][:,2]),AP(y,h['X'][:,0]),float(100*h['X'][y==0,0].mean())]; o['cfg/'+n]=v; print(f'{n:14s} n{v[0]} AP {v[1]:.3f} AUC {v[2]:.3f} R@P.5 {v[3]:.3f} | harmony gain alone {v[4]:.3f} scale alone {v[5]:.3f} clean out% {v[6]:.1f}')
json.dump(o,open('../posthoc_held.json','w'),indent=1)
