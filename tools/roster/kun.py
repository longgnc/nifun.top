from pathlib import Path
import bpy,json,sys
exec(Path('tools/roster/actors.py').read_text('utf8').split('def pmxrig')[0])
p=tmp/'kun'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.fbx(filepath=str(next(p.rglob('蔡*.Fbx'))),use_image_search=False)
sc=bpy.context.scene
rig=sc.objects['CC3_Base_Plus']
nmap={'Hip':'Pelvis','Waist':'Spine','Spine02':'Spine1','NeckTwist01':'Neck','Head':'Head'}
for side in 'LR':
 for s,d in zip('Clavicle Upperarm Forearm Hand Mid1 Thigh Calf Foot ToeBase'.split(),'Clavicle UpperArm Forearm Hand Finger2 Thigh Calf Foot Toe0'.split()):
  nmap[side+'_'+s]=side+' '+d
motion=[]
for i in range(1,975,2):
 sc.frame_set(i)
 motion.append({dest:[list(rig.matrix_world@rig.pose.bones['CC_Base_'+src].head)] for src,dest in nmap.items()})
(tmp/'kun9.json').write_text(json.dumps({'Stand':[30,motion]}))
rig.animation_data_clear()
for b in rig.pose.bones:b.matrix_basis=Matrix.Identity(4)
for s,d in nmap.items():rig.data.bones['CC_Base_'+s].name='Bip01 '+d
for o in list(sc.objects):
 if o==rig:continue
 if o.type!='MESH' or o.name in ('CC_Base_TearLine','CC_Base_EyeOcclusion','Basketball_0'):
  bpy.data.objects.remove(o,do_unlink=True);continue
 o.shape_key_clear()
for m in bpy.data.materials:
 imgs=[n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image] if m.node_tree else []
 im=next((i for i in imgs if 'Diffuse' in i.name),None)
 if not im:continue
 alpha=next((i for i in imgs if 'Opacity' in i.name),None)
 if im.name.startswith('Std_Cornea'):
  alpha=None;im=bpy.data.images.get(im.name.replace('Cornea','Eye'))
 def image(i):
  path=next(p.rglob(i.name+'.*'),None)
  return bpy.data.images.load(str(path),check_existing=True) if path else i
 im=image(im)
 if alpha:
  import numpy as np
  a=image(alpha)
  a.colorspace_settings.name='Non-Color'
  w,h=im.size
  a.scale(w,h)
  copy=bpy.data.images.new('mask'+m.name,w,h,alpha=True)
  px=np.array(im.pixels[:],dtype=np.float32)
  px[3::4]=np.array(a.pixels[:],dtype=np.float32)[::4]
  copy.pixels.foreach_set(px);copy.update();im=copy
 mat(m,im,bool(alpha),1024 if m.name in ('_','_.001','Std_Skin_Head')else 512)
bpy.context.view_layer.update()
bpy.ops.export_scene.gltf(filepath=str(tmp/'kun-bind.glb'),export_format='GLB',export_animations=False,export_morph=False)
