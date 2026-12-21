from pathlib import Path
import bpy,bmesh
f=Path('D:/xunjie/shiji/output/NifunGarden/蓬莱骑乘资产')
bpy.context.preferences.filepaths.save_version=0
p=f/'01_角色/柯黛莉娅/柯黛莉娅.blend'
bpy.ops.wm.open_mainfile(filepath=str(p),load_ui=False,use_scripts=False)
m=bpy.data.objects['ArmorClothes'].data
bm=bmesh.new();bm.from_mesh(m)
edges=[e for e in bm.edges if len(e.link_faces)>2]
print('nonmanifold',len(edges))
if edges:bmesh.ops.split_edges(bm,edges=edges)
bm.to_mesh(m);bm.free();m.update()
bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
for p in (f/'03_原动作参考/白龙').glob('*.blend'):
 bpy.ops.wm.open_mainfile(filepath=str(p),load_ui=False,use_scripts=False)
 for o in list(bpy.context.scene.objects):
  if o.type=='MESH' and o.name not in ('a1_1','a1_2','objpolySurface172','objMesh'):bpy.data.objects.remove(o,do_unlink=True)
 for i in list(bpy.data.images):
  if i.type!='IMAGE':continue
  path=Path('C:/Users/longfh/Downloads/【强大】3dmax模型 游戏影视动画中国白龙次世代模型+15_爱给网_aigei_com/角色131-白龙模型-次时代飞龙')/i.name
  if path.exists():i.filepath=str(path);i.reload();i.pack()
  else:bpy.data.images.remove(i,do_unlink=True)
 bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)

