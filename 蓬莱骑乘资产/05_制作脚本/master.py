import bpy,sys,numpy as np
from pathlib import Path
cord,tang,yu=map(Path,["C:/Users/longfh/Downloads/Max角色模型动作全套Bip骨骼绑定FBX法师untiy剑士_爱给网_aigei_com/E3D-Cordelia","C:/Users/longfh/Downloads/古风动漫美女唐装小姐姐人物模型pos带骨骼绑定_爱给网_aigei_com","C:/Users/longfh/Downloads/永劫无间Naraka 玉玲珑-幻梦寻奇 模型_爱给网_aigei_com"])
folder=Path('D:/xunjie/shiji/output/NifunGarden/蓬莱骑乘资产')
folder.mkdir(exist_ok=True)
def read(k):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 if k=='yu':bpy.ops.wm.open_mainfile(filepath=str(next(p for p in yu.rglob('*.blend')if '宣传' not in p.name and p.stat().st_size>1e6)),load_ui=False,use_scripts=False)
 else:
  path=next(tang.glob('*.fbx')) if k=='tang' else next(cord.rglob(('E3D-Cordelia' if k=='cord' else '@'+k)+'.FBX'))
  bpy.ops.import_scene.fbx(filepath=str(path),use_image_search=False)
 bpy.context.view_layer.update()
 return bpy.context.scene
import json
from mathutils import Vector,Matrix,Quaternion
web=Path('D:/xunjie/shiji/nifun.top/public/assets/avatars')
def arm(s):return next(o for o in s.objects if o.type=='ARMATURE')
def poses():
 frames={}
 for src in cord.rglob('@*.FBX'):
  tag=src.stem[1:]
  s=read(tag);r=arm(s)
  a,b=map(round,r.animation_data.action.frame_range)
  clip=[]
  for i in range(a,b+1):
   s.frame_set(i)
   clip.append({bone.name[6:]:[list(r.matrix_world@bone.head),list((r.matrix_world@bone.matrix).to_quaternion())] for bone in r.pose.bones if bone.name.startswith('Bip01 ')})
  frames[tag]=[s.render.fps,clip];print(tag,len(clip),flush=True)
 (folder/'Cordelia-motion.json').write_text(json.dumps(frames,separators=(',',':')))
def texture(m,img,alpha=False):
 m.use_nodes=True;tree=m.node_tree;tree.nodes.clear()
 out=tree.nodes.new('ShaderNodeOutputMaterial')
 shader=tree.nodes.new('ShaderNodeBsdfPrincipled')
 shader.inputs['Roughness'].default_value=.76
 tree.links.new(shader.outputs[0],out.inputs['Surface'])
 if max(img.size)>2048:img.scale(*(round(2048*x/max(img.size)) for x in img.size))
 node=tree.nodes.new('ShaderNodeTexImage');node.image=img
 tree.links.new(node.outputs[0],shader.inputs['Base Color'])
 if alpha:tree.links.new(node.outputs[1],shader.inputs['Alpha'])
 if m.name=='hair':shader.inputs['Base Color'].default_value=(.068,.032,.086,1)
def export(k):
 s=read(k);r=arm(s)
 for o in s.objects:o.animation_data_clear()
 if k=='tang':
  print('TANG',r.pose.bones['Bip001Pelvis'].head[:],r.data.bones['Bip001Pelvis'].head_local[:],r.pose.bones['Root'].scale[:],flush=True)
  for o in list(s.objects):
   if o.type=='MESH':
    bpy.context.view_layer.objects.active=o
    for m in list(o.modifiers):
     if m.type=='ARMATURE':bpy.ops.object.modifier_apply(modifier=m.name)
  bpy.context.view_layer.objects.active=r
  bpy.ops.object.mode_set(mode='POSE')
  bpy.ops.pose.armature_apply(selected=False)
  bpy.ops.object.mode_set(mode='OBJECT')
  for o in s.objects:
   if o.type=='MESH':o.modifiers.new('Skin','ARMATURE').object=r
 if k=='yu':
  # Preserve the original head attachment whilst extending the loose locks.
  hair=s.objects['hair'];w=hair.matrix_world.copy();hair.parent=None;hair.parent_type='OBJECT';hair.matrix_world=w
  bpy.context.view_layer.objects.active=r
  bpy.ops.object.mode_set(mode='EDIT')
  parent=r.data.edit_bones['gMan Head']
  for j in range(5):
   b=r.data.edit_bones.new('CloudLock'+str(j));b.parent=parent;parent=b
   b.head=r.matrix_world.inverted()@Vector((0,.12+j*.049,1.58-j*.139))
   b.tail=r.matrix_world.inverted()@Vector((0,.169+j*.049,1.441-j*.139))
  bpy.ops.object.mode_set(mode='OBJECT')
  hair.parent=r;hair.matrix_world=w;hair.modifiers.new('Silk','ARMATURE').object=r
  gs=[hair.vertex_groups.new(name=n)for n in ['gMan Head']+['CloudLock'+str(i)for i in range(5)]]
  for v in hair.data.vertices:
   x,y,z=w@v.co
   t=max(0,min(4.999,(1.64-z)/.139))*min(1,max(0,(y+.04)*7))
   i=int(t);gs[i].add([v.index],1-t+i,'REPLACE');gs[i+1].add([v.index],t-i,'REPLACE')
  for m in bpy.data.materials:
   if not m.node_tree:continue
   tex=[n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]
   if not tex:continue
   texture(m,tex[0],m.name in ('eyelash','hair','body02','cloth03','ailisi'))
   if m.name=='hair':
    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    m.node_tree.links.remove(bs.inputs['Base Color'].links[0])
  if 'cloth04' in s.objects:bpy.data.objects.remove(s.objects['cloth04'],do_unlink=True)
 else:
  files={p.stem.lower():p for p in (cord if k=='cord' else tang).rglob('*.png')}
  for m in bpy.data.materials:
   key=m.name.lower() if k=='tang' else {'31':'armor','32':'face','41':'eyes','40':'hair','42':'spear'}.get(m.name[-2:],'')
   if key in files:
    texture(m,bpy.data.images.load(str(files[key])),key in ('hair','hair1','hair2','face','eyes','y1','y2','s'))
 if k=='cord':
  spear=s.objects['CordeliasSpear']
  mesh=spear.data.copy();mesh.transform(Matrix.Translation((-.8662,0,-.976))@spear.matrix_world)
  weapon=bpy.data.objects.new('CordeliaLance',mesh);s.collection.objects.link(weapon)
  bpy.data.objects.remove(spear,do_unlink=True)
 bpy.ops.object.select_all(action='DESELECT')
 for o in s.objects:
  if o.type in ['ARMATURE','MESH'] and o.name!='CordeliaLance':o.hide_set(False);o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(folder/(k+'-bind.glb')),export_animations=False,use_selection=True,export_image_format='WEBP',export_image_quality=94)
 if k=='cord':
  bpy.ops.object.select_all(action='DESELECT');weapon.select_set(True)
  bpy.ops.export_scene.gltf(filepath=str(web/'lance.glb'),export_animations=False,use_selection=True,export_image_format='WEBP',export_image_quality=95)
for tag in ['cord','tang','yu']:export(tag)
poses()
