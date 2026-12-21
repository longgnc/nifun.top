import bpy,json
from pathlib import Path
folder=Path('../../output/NifunGarden/蓬莱骑乘资产').resolve()
bpy.context.preferences.filepaths.save_version=0
for kind,id in [('cloud','白龙'),('mystic','魔龙')]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 data=json.loads(Path(kind+'-saddle.json').read_text())
 for part in data:
  mesh=bpy.data.meshes.new(part['name'])
  verts=part['p'];inds=part['faces']
  mesh.from_pydata([(x,-z,y) for x,y,z in zip(*[iter(verts)]*3)],[],list(zip(*[iter(inds)]*3)))
  assert not mesh.validate()
  mesh.update()
  for poly in mesh.polygons:poly.use_smooth=True
  obj=bpy.data.objects.new(part['name'],mesh)
  bpy.context.collection.objects.link(obj)
  m=bpy.data.materials.new(part['name']);m.use_nodes=True
  shader=m.node_tree.nodes.get('Principled BSDF')
  m.diffuse_color=(*part['colors'],1)
  shader.inputs['Base Color'].default_value=m.diffuse_color
  shader.inputs['Roughness'].default_value=part['rough']
  shader.inputs['Metallic'].default_value=part['metal']
  obj.data.materials.append(m)
 out=folder/'02_坐骑与武器'/id/(id+'-鞍具.blend')
 bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
 bpy.ops.wm.open_mainfile(filepath=str(out),load_ui=False,use_scripts=False)
 assert len(bpy.context.scene.objects)==4
p=folder/'01_角色/沈绯衣/沈绯衣.blend'
bpy.ops.wm.open_mainfile(filepath=str(p),load_ui=False,use_scripts=False)
m=bpy.data.materials['s']
for n in m.node_tree.nodes:
 if n.type=='BSDF_PRINCIPLED':
  for link in list(n.inputs['Alpha'].links):m.node_tree.links.remove(link)
  n.inputs['Alpha'].default_value=1.0
assert len(bpy.data.actions)==56
bpy.ops.wm.save_as_mainfile(filepath=str(p),compress=True)
exec(Path('checkall.py').read_text(encoding='utf8'))
