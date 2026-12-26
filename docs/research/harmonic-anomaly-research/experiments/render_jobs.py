from common import *
PR={'monteverdi_madrigals':[52,53],'couperin_concerts':[73,6],'grieg_lyric_pieces':[0],'bach_en_fr_suites':[6],'wf_bach_sonatas':[24],'mahler_kindertotenlieder':[48,60,42],'corelli':[40,40,42],'ABC':[40,40,41,42],'medtner_tales':[4],'dvorak_silhouettes':[24],'c_schumann_lieder':[71,0],'bartok_bagatelles':[11],'scarlatti_sonatas':[25],'debussy_suite_bergamasque':[88],'poulenc_mouvements_perpetuels':[89],'liszt_pelerinage':[48]}
J=[]
for c,prog in PR.items():
    q=[p for p in P if p['corpus']==c]; 
    for p in q[len(q)//3::max(1,len(q)//3)][:2 if c!='ABC' else 3]:
        a=p['notes']; a=a[a[:,1]>=.05]; bpm=84.; s=60/bpm; i0=0; a=a[(a[:,0]<a[0,0]+112)]
        a=a[a[:,0]>=0]; J.append(dict(id=p['id'],corpus=c,bpm=bpm,prog=prog,notes=np.c_[a[:,0]*s,(a[:,0]+a[:,1]*.97)*s,a[:,2],a[:,4]]))
pickle.dump(J,open('/home/user/lab/render_jobs.pkl','wb')); print(len(J),sum(len(j['notes']) for j in J))
