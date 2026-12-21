"""Tileable material detail for the WebGL scene. Requires numpy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image

assets = Path(__file__).resolve().parents[2] / 'src/assets/garden'
rng = np.random.default_rng(81)
n = 4096
def noise(w, h):
    a = rng.standard_normal((h,w),dtype=np.float32)
    pad = 2
    pixels=Image.fromarray(np.pad(a,pad,mode='wrap'))
    return np.asarray(pixels.resize((n,n),Image.Resampling.BICUBIC,box=(pad,pad,w+pad,h+pad)))
def save(name,field):
    Image.fromarray(np.clip(field,0,255).astype('uint8')).save(assets/(name+'.webp'), quality=82)
stone=sum(noise(2**i,2**i)*(13-i*.47) for i in range(2,13))
save('mineral',189+stone*.66)
warp=noise(5,11)*3+noise(13,25)
grain=np.arange(n,dtype=np.float32)[:,None]*np.pi*2/n*97+warp
wood=220+8*noise(10,92)+9*noise(13,560)+7*noise(50,1800)+4*noise(950,3500)
save('cedar',wood-24*np.abs(np.cos(grain))**12-6*np.cos(grain*3))
