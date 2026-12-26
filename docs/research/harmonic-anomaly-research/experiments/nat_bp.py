"""Basic Pitch on (a) MAESTRO crops, (b) soundfont renders of DCML crops. usage: nat_bp.py shard nshard"""
import sys, json, os, pickle, warnings, subprocess, tempfile; warnings.filterwarnings('ignore')
import numpy as np, soundfile as sf, pretty_midi
sh,ns=int(sys.argv[1]),int(sys.argv[2])
from basic_pitch.inference import predict, Model
from basic_pitch import ICASSP_2022_MODEL_PATH, build_icassp_2022_model_path, FilenameSuffix
model=Model(build_icassp_2022_model_path(FilenameSuffix.onnx))
D='/home/user/lab/data/'; out=[]
jobs=[('maestro',i,p) for i,p in enumerate(json.load(open(D+'maestro/pick.json')))]+[('render',i,p) for i,p in enumerate(pickle.load(open('/home/user/lab/render_jobs.pkl','rb')))]
def run(wav):
    _,_,ev=predict(wav,model); return np.array([[a,b,p,v] for a,b,p,v,_ in ev],float)
for n,(k,i,p) in enumerate(jobs):
    if n%ns!=sh: continue
    with tempfile.TemporaryDirectory() as t:
        w=t+'/a.wav'
        if k=='maestro':
            info=sf.info(D+'maestro/maestro-v3.0.0/'+p['audio']); s0=p['start']+5; e=min(s0+80,p['end'] or 1e9,info.duration)
            x,sr=sf.read(D+'maestro/maestro-v3.0.0/'+p['audio'],start=int(s0*info.samplerate),stop=int(e*info.samplerate)); sf.write(w,x.mean(1) if x.ndim>1 else x,sr)
            pm=pretty_midi.PrettyMIDI(D+'maestro/maestro-v3.0.0/'+p['midi'])
            ref=np.array([[z.start-s0,z.end-s0,z.pitch,z.velocity] for z in pm.instruments[0].notes if s0<=z.start<e-.05])
            meta=dict(s0=s0,e=e,**p)
        else:
            pm=pretty_midi.PrettyMIDI(initial_tempo=p['bpm']); ins={}
            for a,b,q,st in p['notes']:
                if st not in ins: ins[st]=pretty_midi.Instrument(p['prog'][int(st)%len(p['prog'])]); pm.instruments.append(ins[st])
                ins[st].notes.append(pretty_midi.Note(80,int(q),a,b))
            pm.write(t+'/a.mid'); sf2=os.path.join(os.path.dirname(pretty_midi.__file__),'TimGM6mb.sf2')
            subprocess.run(['fluidsynth','-ni','-r','22050','-g','0.5','-F',w,sf2,t+'/a.mid'],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            ref=np.array(p['notes'])[:,:3]; ref=np.c_[ref,np.full(len(ref),80)]; meta={k2:v for k2,v in p.items() if k2!='notes'}
        tr=run(w)
    out.append(dict(kind=k,meta=meta,ref=ref,est=tr)); print(n,k,len(ref),len(tr),flush=True)
pickle.dump(out,open(f'/home/user/lab/nat_{sh}.pkl','wb'))
