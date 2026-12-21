"""Seamless ridged bark relief. Use alongside grain.py."""
from pathlib import Path
import numpy as np
from PIL import Image
n=4096
rng=np.random.default_rng(865)
def noise(x,y):
    f=rng.standard_normal((y,x),dtype=np.float32)
    return np.asarray(Image.fromarray(np.pad(f,2,mode='wrap')).resize((n,n),Image.Resampling.BICUBIC,box=(2,2,x+2,y+2)))
warp=(noise(9,6)*14+noise(33,19)*6+noise(88,47)*2+noise(280,160)*1.4).astype(np.int32)
x=(np.arange(n,dtype=np.int32)[None,:]+warp)%n
y=np.arange(n,dtype=np.int32)[:,None]
grain=noise(149,24)*1.17+noise(348,62)*.78+noise(75,8)*1.2
ridges=(1-np.exp(-np.abs(grain)*.98))*96
texture=(81+ridges+noise(40,19)*20+noise(569,147)*12+noise(958,430)*12)[y,x]
texture+=noise(n,n)*10+noise(133,459)*7
Image.fromarray(np.clip(texture,0,255).astype('uint8')).save(Path(__file__).resolve().parents[2]/'src/assets/garden/bark.webp', quality=78)
