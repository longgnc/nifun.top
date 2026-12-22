"""Blender 5.3: use the skinned Max exports as a common rig per mount."""
from pathlib import Path
import bpy,sys,math
base=Path(sys.argv[-1]).resolve()
dst=Path('public/assets/avatars').resolve()
for name in ['frost','wolf','lion']:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 sc=bpy.context.scene
 sc.render.fps=30
 for tag in ['Idle','Run','Walk','Trot','Jump','Dash','Rest','Leap','Hit']:
  old=set(sc.objects)
  bpy.ops.import_scene.fbx(filepath=str(base/f'pack9-{name}-{tag}.fbx'),use_image_search=False)
  objs=set(sc.objects)-old
  arm=max((o for o in objs if o.type=='ARMATURE'),key=lambda o:len(o.data.bones))
  a=arm.animation_data.action
  a.name=tag
  if tag=='Idle':
   rig=arm
   print('MOUNT',name,rig.name,len(arm.data.bones),list(arm.matrix_world.translation),arm.scale[:],flush=True)
   for m in bpy.data.materials:
    if not m.node_tree:continue
    i=next((n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image),None)
    if not i:continue
    src=next(Path('C:/Users/longfh/Downloads/角色和坐骑').rglob(Path(i.filepath).name),None)
    print('TEX',i.filepath,src,flush=True)
    if src:
     i=bpy.data.images.load(str(base/(src.stem+'.png')))
    m.node_tree.nodes.clear()
    n=m.node_tree.nodes
    mat=n.new('ShaderNodeBsdfPrincipled')
    tex=n.new('ShaderNodeTexImage');tex.image=i
    for x,y in [(tex.outputs[0],mat.inputs['Base Color']),(mat.outputs[0],n.new('ShaderNodeOutputMaterial').inputs[0])]:
     m.node_tree.links.new(x,y)
  print('ANIM',name,tag,a.frame_range[:],sc.render.fps,flush=True)
  a.use_fake_user=True
  if tag!='Idle':
   rig.animation_data.action=a
   for o in objs:bpy.data.objects.remove(o,do_unlink=True)
 rig.animation_data.action=bpy.data.actions['Idle']
 sc.frame_set(int(rig.animation_data.action.frame_range.x))
 bpy.context.view_layer.update()
 from mathutils import Matrix
 corr=Matrix.Rotation(math.pi/2,4,'Z') if name=='lion' else Matrix.Translation((0,-.004,-.0015))@Matrix.Rotation(math.pi/2,4,'X')
 for o in sc.objects:
  if o.type=='MESH':o.data.transform(o.matrix_world.inverted()@corr@o.matrix_world)
 print('HEAD',[(b.name,tuple(round(x,4)for x in rig.matrix_world@b.head)) for b in rig.pose.bones if b.name in ['Bip01 Pelvis','Bip01 Spine1','Bip01 Head','Bip01 L Toe0','Bip01 L Finger0']],flush=True)
 bpy.ops.export_scene.gltf(filepath=str(dst/(name+'.glb')),export_format='GLB',export_animations=True,export_animation_mode='ACTIONS',export_force_sampling=True,export_reset_pose_bones=True,export_anim_single_armature=True,export_negative_frame='SLIDE',export_frame_range=False,export_anim_slide_to_zero=True)
