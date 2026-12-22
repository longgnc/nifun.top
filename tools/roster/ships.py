"""Convert the supplied craft to metre-scale, positive Z forward flight meshes."""
from pathlib import Path
import bpy,math,shutil,json
from mathutils import Matrix
out=Path('public/assets/avatars').resolve()
for p in Path('C:/Users/longfh/Downloads/新建文件夹 (2)').rglob('*.blend'):
 if p.name not in ('帝国鹰式飞船.blend','benjob_tie.blend'):continue
 bpy.ops.wm.open_mainfile(filepath=str(p),load_ui=False,use_scripts=False)
 bpy.context.preferences.filepaths.save_version=0
 sc=bpy.context.scene;bpy.context.view_layer.update()
 tie='tie' in p.name
 k='tie' if tie else 'eagle'
 bpy.ops.object.select_all(action='DESELECT')
 objs=[o for o in sc.objects if o.type=='MESH' and not o.hide_render]
 for o in objs:o.select_set(True)
 bpy.context.view_layer.objects.active=objs[0]
 if len(objs)>1:bpy.ops.object.join()
 obj=bpy.context.object
 obj.name=k
 bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
 if not tie:obj.data.transform(Matrix.Rotation(-math.pi/2,4,'Z')@Matrix.Translation((-1.81,-.08,0)))
 for m in obj.data.materials:
  colors={'hullblue':0x91a1b8,'mid_gray':0x313943,'panl_blk':0x101728,'rib_gray':0x475567,'drk_gray':0x26313b,'gray':0x65768a,'blackred':0x0c1926,'hull':0xeae9e4,'carbonfiber':0x1b2e46,'glass':0x142c40,'redmetallic':0x97281c,'darkMetallic2':0x263548,'redthingy':0xdf581e,'lightMetallic':0x859ab4}
  emit=m.name in ['blueExhaust','hotExhaust','whiteLed','bluetrimlights','lasered','englored']
  c=0x88ddff if emit else colors.get(m.name,0x50657a)
  color=tuple(((c>>i&255)/255)**2.2 for i in (16,8,0))+(1.,)
  m.use_nodes=True;n=m.node_tree.nodes;n.clear()
  b=n.new('ShaderNodeBsdfPrincipled')
  b.inputs['Base Color'].default_value=color
  b.inputs['Metallic'].default_value=.3
  b.inputs['Roughness'].default_value=.21 if m.name=='glass' else .46
  if emit:b.inputs['Emission Color'].default_value=color;b.inputs['Emission Strength'].default_value=2
  m.node_tree.links.new(b.outputs[0],n.new('ShaderNodeOutputMaterial').inputs[0])
 d=Path('蓬莱骑乘资产/04_空战')/('TIE战斗机' if tie else '帝国鹰式飞船')
 d.mkdir(exist_ok=True,parents=True)
 bpy.ops.wm.save_as_mainfile(filepath=str((d/(d.name+'.blend')).resolve()),compress=True)
 mod=obj.modifiers.new('Flight','DECIMATE')
 mod.ratio=.32 if tie else .27
 bpy.ops.object.modifier_apply(modifier=mod.name)
 import bmesh
 bm=bmesh.new();bm.from_mesh(obj.data)
 bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=0.00001)
 bmesh.ops.dissolve_degenerate(bm,edges=list(bm.edges),dist=.00001)
 bm.to_mesh(obj.data);bm.free()
 bpy.ops.export_scene.gltf(filepath=str(out/(k+'.glb')),use_selection=True,export_animations=False,export_apply=True)
 shutil.copyfile(out/(k+'.glb'),d/(d.name+'-网页.glb'))
 shutil.copytree(d,Path('../output/NifunGarden')/d,dirs_exist_ok=True)
 Path('../tmp/courtyard/'+k+'-plan9.json').write_text(json.dumps(dict(frames=[1],objects={k:dict(materials=True,topology='soup',max_triangles=80000)})))
