"""Import the runtime joint samples and pack timing references in Blender 5.3."""
from pathlib import Path
import bpy,math,json,struct,shutil
tmp=Path('../tmp/courtyard').resolve()
archive=Path('蓬莱骑乘资产')
web=Path('public/assets/festival').resolve()
bpy.context.preferences.filepaths.save_version=0
def save(path):
 path.parent.mkdir(exist_ok=True,parents=True)
 bpy.ops.file.pack_all()
 bpy.ops.wm.save_as_mainfile(filepath=str(path.resolve()),compress=True)
 dest=Path('../output/NifunGarden')/path
 dest.parent.mkdir(exist_ok=True,parents=True)
 shutil.copyfile(path,dest)
for k,n in [('Hoops','鸡你太美·篮球舞'),('Kua','朝你大胯捏一把')]:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 sc=bpy.context.scene
 sc.render.fps=30
 bpy.ops.import_scene.gltf(filepath=str(tmp/(k+'.glb')),bone_heuristic='TEMPERANCE')
 sc.frame_start=0;sc.frame_end=int((web/(k+'.bin')).stat().st_size/160)-1
 sc.frame_set(0)
 perf=bpy.data.objects['Performance']
 if k=='Hoops':
  bpy.ops.mesh.primitive_uv_sphere_add(segments=32,ring_count=20,radius=.124)
  ball=bpy.context.object;ball.name='篮球'
  m=bpy.data.materials.new('橙皮篮球');m.use_nodes=True
  tree=m.node_tree;tex=tree.nodes.new('ShaderNodeTexImage');tex.image=bpy.data.images.load(str(web/'basketball.jpg'))
  tree.links.new(tex.outputs[0],tree.nodes.get('Principled BSDF').inputs[0])
  ball.data.materials.append(m)
  for t,(x,y,z) in enumerate(struct.iter_unpack('<3h',(web/'Hoops.ball').read_bytes())):
   sc.frame_set(t)
   ball.location=(x/4096+perf.location.x,-z/4096+perf.location.y,y/4096)
   ball.rotation_euler=(t*.2,t*.107,t*.06)
   for name in ('location','rotation_euler'):ball.keyframe_insert(data_path=name,frame=t)
  ball.scale=(1,1,1);ball.keyframe_insert(data_path='scale',frame=t-1)
  ball.scale=(0,0,0);ball.keyframe_insert(data_path='scale',frame=t)
 sc.sequence_editor_create().strips.new_sound(n,str(web/(k+'.mp3')),1,0)
 sc.render.use_sequencer=False
 bpy.ops.object.camera_add(location=(0,-3.2,1.04),rotation=(math.pi/2,0,0))
 cam=bpy.context.object;sc.camera=cam;cam.name='舞台主机位'
 cam.data.angle=math.radians(63)
 if k=='Kua':
  for i,(t,h,y) in enumerate(json.loads((tmp/'cuts.json').read_text())):
   frame=round(t*30)
   if frame>0:cam.keyframe_insert(data_path='location',frame=frame-1)
   cam.location=(0,-max(h,1.16)/(2*math.tan(math.radians(19.5)))-.16,y)
   cam.keyframe_insert(data_path='location',frame=frame)
   sc.timeline_markers.new('镜头%02d'%(i+1),frame=frame)
 bpy.ops.object.light_add(type='AREA',location=(0,-3,4),rotation=(.7,0,0))
 bpy.context.object.data.energy=450;bpy.context.object.data.size=4
 sc.frame_set(0)
 save(archive/'06_舞道大会'/(n+'.blend'))
bpy.ops.wm.read_factory_settings(use_empty=True)
colors={}
for r,h,z,c in [(.022,1.94,0,0x712821)]+[(r,h,z*s,c)for s in [-1,1]for r,h,z,c in [(.029,.34,.87,0xe5af59),(.034,.032,.69,0xffdf86),(.034,.045,1.04,0xffdf86),(.03,.014,.77,0x973618),(.03,.014,.82,0x973618),(.03,.014,.96,0x973618)]]:
 bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=h,vertices=32,location=(0,0,z))
 if c not in colors:
  m=bpy.data.materials.new('描金' if c>0x990000 else '朱漆');m.diffuse_color=tuple(((c>>i&255)/255)**2.2 for i in (16,8,0))+(1.,);m.metallic=.47;m.roughness=.34;colors[c]=m
 bpy.context.object.data.materials.append(colors[c])
save(archive/'02_坐骑与武器'/'如意金箍棒'/'如意金箍棒.blend')
