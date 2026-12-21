import bpy,numpy as np
from pathlib import Path
def load(tag):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.wm.fbx_import(filepath=str(Path('snow-'+tag+'.fbx').resolve()))
 return bpy.context.scene
from mathutils import Matrix,Vector
clips={}
s=load('hover')
names={g.name for n in ['a1_1','a1_2'] for g in s.objects[n].vertex_groups}
names=sorted(names)
for tag,last in [('fly',49),('back',49),('glide',73),('left',73),('right',73),('takeoff',48),('hover',57)]:
 s=load(tag);a=s.objects['biped']
 me=s.objects.get('a1_1') or s.objects['objpolySurface172']
 s.frame_set(1)
 bind={n:a.data.bones[n].matrix_local.inverted()@a.matrix_world.inverted()@me.matrix_world@Matrix.Scale(1/.0254,4) for n in names}
 clips[tag]=[]
 for f in range(1,last+1):
  s.frame_set(f)
  seat=(a.matrix_world@a.pose.bones['biped_bone130'].matrix).translation
  align=Matrix.Translation(-seat)@a.matrix_world
  clips[tag].append([align@a.pose.bones[n].matrix@bind[n] for n in names])
 print(tag,len(names),seat,clips[tag][0][0].to_scale(),flush=True)
objs=[s.objects[k] for k in ('a1_1','a1_2')]
for o in objs:
 o.animation_data_clear();o.parent=None;o.matrix_world=Matrix.Identity(4);o.data.transform(Matrix.Scale(.0254,4));o.modifiers.clear()
for o in list(s.objects):
 if o not in objs:bpy.data.objects.remove(o,do_unlink=True)
for a in list(bpy.data.actions):bpy.data.actions.remove(a)
rig=bpy.data.objects.new('Cloud',bpy.data.armatures.new('Cloud'))
s.collection.objects.link(rig);bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
for n in names:
 b=rig.data.edit_bones.new(n);b.head=(0,0,0);b.tail=(0,.04,0)
bpy.ops.object.mode_set(mode='OBJECT')
mat=bpy.data.materials.new('Porcelain');mat.use_nodes=True
nt=mat.node_tree;bs=nt.nodes.get('Principled BSDF')
for k in ('d','n'):
 node=nt.nodes.new('ShaderNodeTexImage');node.image=bpy.data.images.load('C:/Users/longfh/Downloads/【强大】3dmax模型 游戏影视动画中国白龙次世代模型+15_爱给网_aigei_com/角色131-白龙模型-次时代飞龙/2001_001_'+k+'.bmp')
 if k=='d':nt.links.new(node.outputs[0],bs.inputs['Base Color'])
 else:
  node.image.colorspace_settings.name='Non-Color';nm=nt.nodes.new('ShaderNodeNormalMap');nm.inputs[0].default_value=.56
  nt.links.new(node.outputs[0],nm.inputs['Color']);nt.links.new(nm.outputs[0],bs.inputs['Normal'])
for o in objs:
 o.parent=rig;o.modifiers.new('Skin','ARMATURE').object=rig
 o.data.materials.clear();o.data.materials.append(mat)
s.render.fps=30;s.frame_start=1;s.frame_end=73
for tag,poses in clips.items():
 rig.animation_data_create().action=None
 prev={}
 for f,row in enumerate(poses):
  for n,m in zip(names,row):
   b=rig.pose.bones[n];b.location,q,b.scale=m.decompose()
   if n in prev and prev[n].dot(q)<0:q.negate()
   prev[n]=q;b.rotation_quaternion=q
   for prop in ('location','rotation_quaternion','scale'):b.keyframe_insert(prop,frame=f+1)
 action=rig.animation_data.action;action.name=tag;action.use_fake_user=True
 s.frame_set(8);v=objs[0].evaluated_get(bpy.context.evaluated_depsgraph_get())
 p=np.array([v.matrix_world@a.co for a in v.data.vertices]);print(tag,p.min(0).round(2),p.max(0).round(2),flush=True)
s.frame_set(1)
for img in [n.image for n in nt.nodes if n.type=='TEX_IMAGE']:img.pack()
bpy.ops.wm.save_as_mainfile(filepath=str(Path('../../output/NifunGarden/Cloud.blend').resolve()))
bpy.ops.export_scene.gltf(filepath=str(Path('../../nifun.top/public/assets/avatars/cloud.glb').resolve()),export_animation_mode='ACTIONS',export_image_format='WEBP',export_image_quality=94,export_frame_range=False)

