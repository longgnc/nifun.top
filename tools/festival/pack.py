"""Bake from DanceBake.cs output and the supplied 6_ATgrKm2B_sd.mp4.
Usage: python tools/festival/pack.py path/to/Baked path/to/video
Run at repository root. Requires NumPy and FFmpeg.
"""
from pathlib import Path
import json, sys, subprocess
import numpy as np

source = Path(sys.argv[1])
out = Path("public/assets/festival")
out.mkdir(exist_ok=True, parents=True)
rate = 32000
audio = np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-i",sys.argv[2],"-vn","-ac","1","-ar",str(rate),"-f","f32le","-"]), "<f4")
cuts = [0,490,1510,2300,2640,4030,4390,5350,5690,6510,6972]
offsets = [90,101,60,80,90,40,90,100,80,60]
titles = """Catcher In The Ui|Go-Getters|I'll Miku-Miku You|Nico Nico Ni|Pai Pai Marine|Conan Dance|Fatal Challenge|Shikanoko Dance Challenge|SUPADOPA|Untaka Challenge|Loli God Dance|Zerotwo Dance|Buri Buri Dance|Sweet Pepper Dance|Sign is B|I'm Your Treasure Box|Mother and Children · Light|Mother and Children|Internet Yamero|Ppyeyong Dance|Toca Toca Dance|Sad Cat Dance""".split("|")
catalog = []
bind = np.fromfile(source/"bind.raw","<f4").reshape(-1,7)
assert len(bind)==52

def percussion(poses, seconds, seed):
    # Find the dominant periodicity of hand gestures, foot strikes and hip bounces.
    signal = np.diff(poses[:,[0,5,6,17,18],:3],axis=0)
    speed = np.linalg.norm(signal,axis=-1)
    waves = np.column_stack((speed,poses[1:,0,1]))
    waves = (waves-waves.mean(0))/(waves.std(0)+.001)
    t = np.arange(len(waves))/30
    bpms = np.arange(88,174,.25)
    def energy(h):
        return np.abs(np.exp(2j*np.pi*h*bpms[:,None]*t/60)@waves).mean(1)
    bpm = bpms[np.argmax(energy(1)+.55*energy(2)+.34*energy(.5))]
    beat = 60/bpm
    offset = (np.angle(np.exp(2j*np.pi*t/beat)@(-waves[:,-1]+waves[:,3]))/(2*np.pi))%1
    rng = np.random.default_rng(seed)
    y = np.zeros(round(seconds*rate))
    root = [62,59,64,57,65,60,57,62,64,60,62,67][seed]
    scale = np.array([0,2,4,7,9]) if seed%3 else np.array([0,3,5,7,10])
    motif = rng.integers(0,5,8)
    def note(at, length, pitch=0, kind="koto", vol=1):
        start=round(at*rate)
        u=np.arange(round(rate*length))/rate
        a=2*np.pi*440*2**((pitch-69)/12)*u
        if kind=="drum":
            w=np.sin(2*np.pi*(49*u+1.73*(1-np.exp(-u*49))))*np.exp(-13*u)
        elif kind=="hat":
            w=np.diff(rng.standard_normal(len(u)+1))*np.exp(-55*u)
        elif kind=="snare":
            w=(.52*rng.standard_normal(len(u))+np.sin(u*1160))*np.exp(-22*u)
        elif kind=="pad":
            w=(np.sin(a)+.5*np.sin(a*1.005)+.24*np.sin(2*a))*np.sin(np.pi*u/length)**2
        else:
            w=(np.sin(a)+.42*np.sin(2.001*a)+.17*np.sin(3*a)*np.exp(-12*u))*np.exp(-4*u/length)
        w*=np.minimum(1,u*350)*np.minimum(1,(length-u)*60)
        lo=max(0,-start)
        hi=min(len(w),len(y)-start)
        if hi>lo:y[start+lo:start+hi]+=vol*w[lo:hi]
    for i in range(-4,int(seconds/beat)+1):
        at=(i+offset)*beat
        bar=i//4
        step=[0,3,4,2][(bar+seed)%4]
        bass=root-24+scale[step]
        note(at,.43,kind="drum",vol=.62 if i%2==0 else .38)
        note(at+beat*.5,.12,kind="hat",vol=.08)
        if i%2:note(at,.18,kind="snare",vol=.21)
        note(at,beat*.95,bass,vol=.29)
        if i%4==0:
            for pitch in [bass+12,bass+19,bass+24]:
                note(at-.07,beat*4.5,pitch,"pad",.12)
        for j in range(2):
            if (i*2+j+seed)%7==4:continue
            k=(motif[(i*2+j)%8]+bar%2+step)%6
            note(at+j*beat/2,beat*1.8,root+scale[k%5]+12*(k//5),vol=.24 if j==0 else .15)
    for delay,vol in [(.75,.16),(1.5,.09)]:
        n=round(delay*beat*rate)
        y[n:]+=y[:-n]*vol
    return y,bpm

for i,f in enumerate(sorted(source.glob("[AB][0-9][0-9].raw"))):
    duration=float(np.fromfile(f,"<f4",count=1)[0])
    pose=np.fromfile(f,"<f4",offset=8).reshape(-1,len(bind),7)
    # Store all frames. Play only the matched section in the festival for pack A.
    joints=[*range(19)]
    joints[8]=51
    q=pose[:,joints,3:]
    ref=bind[joints,3:]
    a,w=q[:,:,:3],q[:,:,3:]
    b,v=-ref[:,:3],ref[:,3:]
    rel=np.concatenate([a*v+b*w+np.cross(a,b),w*v-(a*b).sum(-1,keepdims=True)],axis=-1)
    hips=pose[:,0,:3]-bind[0,:3]
    lift=np.maximum(0,pose[:,19:21,1].min(1)-.012)
    data=np.column_stack([hips,lift,rel.reshape(len(q),-1)])
    np.rint(data*np.array([8192]*4+[32767]*76)).astype("<i2").tofile(out/(f.stem+".bin"))
    if i<10:
        start=offsets[i]/30
        y=audio[round(cuts[i]*rate/30):round(cuts[i+1]*rate/30)].astype(float)
        bpm=0
    else:
        start=0
        y,bpm=percussion(pose,duration,i-10)
    fade=np.linspace(0,1,round(rate*.085))
    y[:len(fade)]*=fade
    y[-len(fade):]*=fade[::-1]
    y=np.tanh(y*(.14/(np.std(y)+1e-7)))
    subprocess.run(["ffmpeg","-v","error","-y","-f","f32le","-ar",str(rate),"-ac","1","-i","-","-b:a","96k",str(out/(f.stem+".mp3"))],input=y.astype("<f4").tobytes(),check=True)
    catalog.append(dict(id=f.stem,title=titles[i],duration=round(duration,6),start=round(start,6),length=round(len(y)/rate,6),bpm=float(bpm)))
assert len(catalog)==22
Path("src/world/dances.js").write_text("export default "+json.dumps(catalog,ensure_ascii=False,indent=2)+"\n",encoding="utf8")
