"""Reconstruct global bone directions; complete missing leg poses in cropped shots."""
from pathlib import Path
import sys,json
tmp=Path('../tmp/courtyard').resolve()
sys.path.insert(0,str(tmp/'posekit'))
import numpy as np
from scipy.spatial.transform import Rotation
from scipy.ndimage import gaussian_filter1d as smooth, median_filter
from scipy.signal import find_peaks
out=Path('public/assets/festival')
def unit(a):
 return a/np.maximum(.000001,np.linalg.norm(a,axis=-1,keepdims=True))
def frame(x,y):
 z=unit(np.cross(x,y)); x=unit(np.cross(y,z))
 return Rotation.from_matrix(np.stack([x,unit(y),z],axis=2))
def fill(a):
 x=np.arange(len(a))
 flat=a.reshape(len(a),-1)
 for row in flat.T:
  good=np.isfinite(row)
  row[:]=np.interp(x,x[good],row[good])
 return a
def bake(song,fps,source):
 ball=song=='Hoops'
 n=round(len(source)/fps*30)
 idx=np.minimum(len(source)-1,np.round(np.arange(n)*fps/30).astype(int))
 data=source[idx]
 screen=fill(data[:,33:66,:].copy())
 t=np.arange(n)/30
 beat=t*np.pi*120/60
 pts=fill(data[:,:33,:3].copy())*[1,-1,-1]
 pts=smooth(median_filter(pts,size=(3,1,1)),1.18,axis=0)
 pelvis=(pts[:,23]+pts[:,24])/2
 chest=(pts[:,11]+pts[:,12])/2
 up=unit(chest-pelvis)
 hips=pts[:,23]-pts[:,24];shoulders=pts[:,11]-pts[:,12]
 mix=smooth(np.clip((screen[:,27:29,3].mean(1)-.32)*2,0,1),2)
 if not ball:
  # Keep off-screen legs planted and alternate the free leg on half beats.
  hips=mix[:,None]*hips+(1-mix[:,None])*np.stack([t*0+.21,t*0,.045*np.sin(beat)],axis=1)
  up=unit(up*[.88,1,.64]+[0,.34,0])
 hip=frame(smooth(hips,1.6,axis=0),up*.29+[0,.71,0])
 spine=frame(hips+shoulders,up)
 torso=frame(shoulders,up)
 face=frame(pts[:,7]-pts[:,8],unit((pts[:,7]+pts[:,8])*.5-chest)+[0,1,0])
 rot=[hip,None,None,None,None,hip,hip,spine,torso,torso,face,torso,torso,None,None,None,None,None,None]
 for s in [0,1]:
  sign=1-2*s
  for j,b in enumerate([23,25,11,13]):
   i=[1,3,13,15][j]+s
   direction=unit(pts[:,b+s+2]-pts[:,b+s])
   if j<2 and not ball:
    lift=np.maximum(0,sign*np.sin(beat))
    leg=np.stack([sign*(.19+lift*.115)+.11*np.cos(beat),-np.ones(n),.1+.46*lift if j==0 else -.18-.34*lift],axis=1)
    direction=unit(mix[:,None]*direction+(1-mix[:,None])*leg)
   parent=hip if j<2 else torso
   axis=parent.apply([0,-1,0] if j<2 else [sign,0,0])
   cross=np.cross(axis,direction)
   q=Rotation.from_rotvec(unit(cross)*np.arccos(np.clip((axis*direction).sum(1),-1,1))[:,None])
   rot[i]=q*parent
   if j==3:rot[17+s]=rot[i]
 result=np.zeros((n,80))
 if ball:
  result[:,0]=np.clip(smooth((screen[:,23:25,0].mean(1)-.5)*3.3,2),-.72,.72)
  result[:,2]=np.clip((screen[:,23:25,1].mean(1)-.56)*1.8,-.23,.25)
  result[:,3]=np.clip((.91-screen[:,27:29,1].max(1))*1.9,0,.21)
 else:
  result[:,0]=.14*np.cos(beat)+.08*np.sin(beat*.5)
  result[:,3]=.024*(1-np.cos(beat*2))
 for i,q in enumerate(rot):
  qs=q.as_quat()
  signs=np.cumprod(np.where(np.sum(qs[1:]*qs[:-1],axis=1)<0,-1,1))
  qs[1:]*=signs[:,None]
  result[:,4+i*4:8+i*4]=unit(smooth(qs,1.05,axis=0))*3.999
 assert np.isfinite(result).all()
 (result*8192).round().astype('<i2').tofile(out/(song+'.bin'))
 if ball:
  rect=data[:,-1,:]; center=rect[:,:2]+rect[:,2:]/2
  valid=(rect[:,2]>36)&(rect[:,3]>29)&(t<10.32)
  center[~valid]=np.nan
  xy=fill(center)
  # Ball depth is inferred from the nearest wrist. Use a continuous floor constraint.
  x=(xy[:,0]-480)/250-result[:,0]*.94
  h=np.maximum(.122,(535-xy[:,1])/250)
  z=np.ones(n)*.36
  for i in range(n):
   hand=15+np.argmin(np.linalg.norm(screen[i,15:17,:2]*[960,540]-xy[i],axis=1))
   z[i]=np.clip(pts[i,hand,2]+.06,.16,.64)
  end=np.where(valid)[0][-1]+1
  path=np.stack([x,h,smooth(z,2)],axis=1)[:end]
  delta=np.clip(path[-1]-path[-3],-.18,.18)*.5
  for k in range(1,12):path=np.vstack([path,path[end-1]+[min(-.16,delta[0])*k,.09*k-.005*k*k,.06*k]])
  (out/'Hoops.ball').write_bytes((path*4096).round().astype('<i2').tobytes())
  print('ball',end/30)
 else:
  delta=source[:,-1,0]
  cuts=[0,*find_peaks(delta,height=41,distance=10)[0],len(source)]
  frames=[]
  for a,b in zip(cuts,cuts[1:]):
   ratio=screen[round(a*30/fps):round(b*30/fps)]
   # Ear-to-shoulder height and shoulder width remain observable in torso closeups.
   scale=np.median(np.abs(ratio[:,11,0]-ratio[:,12,0]))*1.78
   height=float(np.clip(.41/max(.08,scale),.97,2.56))
   target=1.79-height*.39
   frames.append([round(float(a/fps),2),round(height,2),round(target,2)])
  Path('src/world/shots.js').write_text('export default '+json.dumps(frames)+';\n')
  print('shots',len(frames))
 print(song,n,n/30)
bake('Hoops',30,np.load(tmp/'tracked.npy')[36:966])
bake('Kua',25,np.load(tmp/'kua.npy'))
