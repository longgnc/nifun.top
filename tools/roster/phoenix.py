"""Extract one bird from the supplied multi-instance preview, preserving all morph targets and their sampler."""
from pathlib import Path
import json,struct
p=next(Path('../tmp/courtyard/kun').rglob('phoenix_king.glb'))
data=p.read_bytes()
n=struct.unpack_from('<I',data,12)[0]
g=json.loads(data[20:20+n]);raw=data[n+28:]
a=g['animations'][0]
ch=next(c for c in a['channels'] if c['target']['node']==7)
a.update(samplers=[a['samplers'][ch['sampler']]],channels=[ch],name='Soar')
ch['sampler']=0
g['nodes']=g['nodes'][:8]
for i,node in enumerate(g['nodes'][:-1]):node['children']=[i+1]
g['meshes']=g['meshes'][:1]
g['materials']=g['materials'][:1]
g['textures']=g['textures'][:2]
g['images']=g['images'][:max(t['source']for t in g['textures'])+1]
used=[];views=[]
def record(obj,key):
 idx=obj[key]
 if idx not in used:used.append(idx)
 obj[key]=used.index(idx)
for prim in g['meshes'][0]['primitives']:
 for x in [prim['attributes'],*prim['targets']]:
  for k in x:record(x,k)
 record(prim,'indices')
for k in ['input','output']:record(a['samplers'][0],k)
g['accessors']=[g['accessors'][i]for i in used]
for x in g['images']+g['accessors']:
 i=x['bufferView']
 if i not in views:views.append(i)
 x['bufferView']=views.index(i)
g['bufferViews']=[g['bufferViews'][i]for i in views]
out=bytearray()
for v in g['bufferViews']:
 s=v.get('byteOffset',0);out.extend(bytes(-len(out)%4));v['byteOffset']=len(out)
 out.extend(raw[s:s+v['byteLength']])
out.extend(bytes(-len(out)%4));g['buffers'][0]['byteLength']=len(out)
doc=json.dumps(g,separators=(',',':')).encode()
doc+=b' '*(-len(doc)%4)
Path('public/assets/avatars/phoenix.glb').write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(doc)+len(out),len(doc),b'JSON')+doc+struct.pack('<I4s',len(out),b'BIN\x00')+out)
