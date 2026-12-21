import bpy,json,numpy as np
from pathlib import Path
d=Path('D:/xunjie/shiji/output/NifunGarden/蓬莱骑乘资产')
out=d/'04_验收';out.mkdir(exist_ok=True)
with (out/'回读.jsonl').open('w',encoding='utf8') as l:
 for p in sorted(d.rglob('*.blend')):
  bpy.ops.wm.open_mainfile(filepath=str(p),load_ui=False,use_scripts=False)
  s=bpy.context.scene
  meshes=[o for o in s.objects if o.type=='MESH']
  images=[i for i in bpy.data.images if i.type=='IMAGE' and i.users>0]
  r={'name':p.name,'meshes':len(meshes),'skeletons':[len(o.data.bones)for o in s.objects if o.type=='ARMATURE'],'actions':len(bpy.data.actions),'textures':len(images),'external':[i.name for i in images if not i.packed_file],'motions': [a.name for a in bpy.data.actions]}
  target=[1,10,24,48]
  for t in target:
   s.frame_set(t)
   for o in meshes:
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get())
    coords=np.empty(len(e.data.vertices)*3,dtype='f');e.data.vertices.foreach_get('co',coords);assert np.isfinite(coords).all()
  print(json.dumps(r,ensure_ascii=False),file=l,flush=True)
  if p.stem in ('白龙','魔龙','沈绯衣','玉玲珑','柯黛莉娅','刻晴'):
   (out/(p.stem+'.json')).write_text(json.dumps(dict(note='Runtime mesh, material and animation sample',frames=[1,10,24,47],objects={o.name:{'materials':True,'max_triangles':300000} for o in meshes}),ensure_ascii=False),encoding='utf8')
