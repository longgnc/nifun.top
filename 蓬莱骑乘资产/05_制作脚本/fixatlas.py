from pathlib import Path
import json,struct
src=Path('public/assets/avatars/tang.glb')
d=Path('../output/NifunGarden/蓬莱骑乘资产')
def opaque(src):
 b=src.read_bytes()
 n=struct.unpack_from('<I',b,12)[0]
 j=json.loads(b[20:20+n])
 m=next(m for m in j['materials'] if m['name']=='s')
 m['alphaMode']='OPAQUE'
 m.pop('alphaCutoff',None)
 text=json.dumps(j,ensure_ascii=False,separators=(',',':')).encode()
 text+=b' '*(-len(text)%4)
 result=struct.pack('<4sIII4s',b'glTF',2,len(b)+len(text)-n,len(text),b'JSON')+text+b[20+n:]
 assert len(result)==struct.unpack_from('<I',result,8)[0]
 src.write_bytes(result)
 print(src.name,len(result))
for p in (src,d/'03_原动作参考/动作库/tang-full.glb',d/'03_原动作参考/骨架/tang-bind.glb'):
 opaque(p)
(d/'01_角色/沈绯衣/沈绯衣-网页.glb').write_bytes(src.read_bytes())
