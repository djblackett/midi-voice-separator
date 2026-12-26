"""error_profile.py on the natural transcriptions against their references (seconds used as if they were quarters; tol .05). Checks the script and gives the published error mix."""
import sys, json; sys.path.insert(0,'../pkg/tools'); import error_profile as E; from nat import load
J=load(); out={}
for kind in('maestro','render'):
    tot={}; n=c=r=0
    for o in J:
        if o['kind']!=kind: continue
        g=lambda a:sorted((float(x[0]),float(x[1]-x[0]) if o['kind'] and x[1]>x[0] else float(x[1]),int(x[2]),0) for x in a)
        p=E.profile(g(o['est']),g(o['ref']),.05); n+=p['corrections']; r+=p['raw_notes']
        for k,(v,_) in p['kinds'].items(): tot[k]=tot.get(k,0)+v
    out[kind]=dict(raw_notes=r,corrections=n,kinds={k:[v,round(100*v/n,1)] for k,v in sorted(tot.items(),key=lambda x:-x[1])}); print(kind,json.dumps(out[kind],indent=1))
json.dump(out,open('../profile_nat.json','w'),indent=1)
