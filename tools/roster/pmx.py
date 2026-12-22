"""Read the Catethyia 2.0 mesh, deformation weights, material groups and bones."""
from pathlib import Path
import struct
def load(path):
 f=path.open('rb')
 def get(t):
  return struct.unpack('<'+t,f.read(struct.calcsize('<'+t)))
 def one(t='i'):return get(t)[0]
 def txt():return f.read(one()).decode('utf-16le' if not enc else 'utf8')
 assert f.read(4)==b'PMX '
 version,header=get('fB')
 enc,adds,v,t,m,b,morph,body=get('8B')
 vi,ti,bi=['xbhxi'[j] for j in (v,t,b)]
 for i in range(4):txt()
 vertices=[];uv=[];weights=[]
 for _ in range(one()):
  x,y,z,nx,ny,nz,u,w=get('8f')
  vertices.append((x,z,y));uv.append((u,1-w))
  f.read(16*adds)
  kind=one('B')
  if kind==0:j=[one(bi)];a=[1]
  elif kind in (1,3):
   j=get(bi*2);weight=one('f');a=[weight,1-weight]
   if kind==3:f.read(36)
  else:j=get(bi*4);a=get('4f')
  weights.append([(k,l) for k,l in zip(j,a) if k>=0 and l>0])
  f.read(4)
 faces=[get(vi.upper()*3)[::-1] for _ in range(one()//3)]
 textures=[txt() for _ in range(one())]
 mats=[]
 for _ in range(one()):
  name=txt();txt()
  color=get('4f');f.read(7*4+1+5*4)
  index=one(ti);f.read(t+1)
  f.read(1 if one('B') else t)
  txt()
  mats.append((name,textures[index] if index>=0 else '',color[3],one()//3))
 bones=[]
 for _ in range(one()):
  name=txt();txt()
  x,y,z=get('3f')
  parent=one(bi);layer,flags=get('iH')
  f.read(b if flags&1 else 12)
  if flags&768:f.read(b+4)
  if flags&1024:f.read(12)
  if flags&2048:f.read(24)
  if flags&8192:f.read(4)
  if flags&32:
   f.read(b+8)
   for _ in range(one()):
    f.read(b)
    if one('B'):f.read(24)
  bones.append((name,parent,(x,z,y)))
 return vertices,faces,uv,weights,mats,bones
if __name__=='__main__':
 v,f,u,w,m,b=load(next(Path('C:/Users/longfh/Downloads/角色和坐骑').rglob('*.pmx')))
 print(len(v),len(f),len(b))
 print([(x[0],x[1],x[2]) for x in m[:25]])
 print([(i,x[0]) for i,x in enumerate(b[:68])])
