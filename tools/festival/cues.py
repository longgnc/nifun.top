"""Align licensed replacement cuts from a local directory, never copy full songs.
Run after pack.py. Estimate each spotlight from the simultaneous hand and foot
accent and musical attack, away from the static intro and end pose."""
from pathlib import Path
import subprocess, json, sys
import numpy as np

out=Path("public/assets/festival")
music=Path(sys.argv[1])
tracks={"B02":("*Zero2*Phut Hon*",21.88,128),"B08":("偶像YOASOBI*",49.02,166),"B09":("INTERNET YAMERO*",23.4,185),"B11":("Fly Project*Toca Toca*",118.04,126)}
cues={}
for path in sorted(out.glob("[AB][0-9][0-9].bin")):
    key=path.stem
    destination=path.with_suffix(".mp3")
    pose=np.fromfile(path,"<i2").reshape(-1,80)
    if key in tracks and (len(sys.argv)==2 or key in sys.argv[2:]):
        pattern,at,bpm=tracks[key]
        original=next(music.glob(pattern+"aigei_com.mp3"))
        duration=len(pose)/30
        subprocess.run(["ffmpeg","-y","-v","error","-ss",str(at),"-t",str(duration),"-i",str(original),"-vn","-map_metadata","-1","-af",f"afade=t=in:d=0.09,afade=t=out:st={duration-.22}:d=0.18,loudnorm=I=-16:TP=-1.5:LRA=7","-ar","44100","-ac","2","-b:a","192k",str(destination)],check=True)
    audio=np.frombuffer(subprocess.check_output(["ffmpeg","-v","error","-xerror","-i",str(destination),"-ar","12000","-ac","1","-f","f32le","-"]),"<f4")
    N=len(audio)//400
    power=abs(np.fft.rfft(audio[:400*N].reshape(N,400),axis=-1))
    beats=np.maximum(0,np.diff(power,axis=0,prepend=power[:1])).sum(1)
    joints=pose[:,4:].reshape(-1,19,4).astype(float)/32767
    speed=np.sqrt(np.clip(1-np.sum(joints[:-1]*joints[1:],axis=-1)**2,0,1)).mean(1)
    offset=dict(zip([f"A{i:02}" for i in range(1,11)],[90,101,60,80,90,40,90,100,80,60])).get(key,0)
    energy=np.convolve(speed,np.ones(13)/13,mode="same")[offset:offset+N]
    score=energy/np.max(energy)+.72*beats[:len(energy)]/np.max(beats)
    triggers=[]
    for peak in np.argsort(-score):
        t=peak/30
        if 2<t<N/30-2.45 and all(abs(x-t)>8 for x in triggers):
            triggers.append(round(float(t),3))
        if len(triggers)>=max(1,int(N/30/14)):break
    cues[key]=dict(accents=sorted(triggers),licensed=key in tracks)
    print(key,round(N/30,2),cues[key])
Path("src/world/cues.js").write_text("export default "+json.dumps(cues,indent=2)+";\n",encoding="utf8")
