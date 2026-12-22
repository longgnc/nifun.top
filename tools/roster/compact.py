"""Repack only opaque color maps to JPEG. Preserve transparency of hair and lace."""
from pathlib import Path
import struct,json,io
from PIL import Image
web=Path('public/assets/avatars')
tmp=Path('../tmp/courtyard')
import sys
for k in sys.argv[1:] or ['kun','anna','cart','queen','wukong']:
 data=(tmp/(k+'-full.glb')).read_bytes()
 n=struct.unpack_from('<I',data,12)[0]
 g=json.loads(data[20:20+n]);b=data[28+n:]
 alpha=set()
 for m in g['materials']:
  if m.get('alphaMode','OPAQUE')!='OPAQUE':
   alpha.add(g['textures'][m['pbrMetallicRoughness']['baseColorTexture']['index']]['source'])
 imgs={x['bufferView']:(i,x) for i,x in enumerate(g['images'])}
 out=bytearray()
 for j,v in enumerate(g['bufferViews']):
  a=v.get('byteOffset',0);raw=b[a:a+v['byteLength']]
  if j in imgs:
   i,img=imgs[j]
   im=Image.open(io.BytesIO(raw))
   dst=io.BytesIO()
   if i not in alpha:
    im.convert('RGB').save(dst,'JPEG',quality=90,optimize=True)
    img['mimeType']='image/jpeg'
   else:
    im.thumbnail((768,768));im.save(dst,'PNG',optimize=True)
    img['mimeType']='image/png'
   raw=dst.getvalue()
  out.extend(bytes(-len(out)%4));v.update(byteOffset=len(out),byteLength=len(raw));out.extend(raw)
 out.extend(bytes(-len(out)%4))
 g['buffers'][0]['byteLength']=len(out)
 doc=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode()
 doc+=b' '*(-len(doc)%4)
 (web/(k+'.glb')).write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(doc)+len(out),len(doc),b'JSON')+doc+struct.pack('<I4s',len(out),b'BIN\x00')+out)
 print(k,len(out),len(g['animations']),alpha)
