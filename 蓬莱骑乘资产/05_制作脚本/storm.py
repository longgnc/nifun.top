import bpy,numpy as np,math
from mathutils import Vector
from pathlib import Path
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath='C:/Users/longfh/Downloads/魔龙 怪兽 野怪 npc boos boss 飞龙_爱给网_aigei_com/4/scene.gltf')
scene=bpy.context.scene
objs=[a for a in scene.objects if a.type=='MESH']
arm=bpy.data.armatures.new('Storm')
rig=bpy.data.objects.new('Mystic',arm);scene.collection.objects.link(rig)
bpy.context.view_layer.objects.active=rig
bpy.ops.object.mode_set(mode='EDIT')
def bone(name,x,y,z,parent='core'):
 b=arm.edit_bones.new(name);b.head=(x,y,z);b.tail=(x,y+.3,z)
 if parent:b.parent=arm.edit_bones[parent]
bone('core',0,.62,3.14,None)
bone('neck',0,-.35,3.15)
bone('face',0,-1.35,3.42,'neck')
for i in range(11):bone('tail'+str(i),0,1.9+i*.87,2.45-.14*min(6,i),'tail'+str(i-1) if i else 'core')
for side in [-1,1]:
 for small in [False,True]:
  tag=('fin' if small else 'wing')+str(side)+'_'
  for j,x in enumerate([.49,1.89,3.45,4.97]):
   bone(tag+str(j),x*side*(.55 if small else 1),1.1 if small else -.14,2.85 if small else 3.55,tag+str(j-1) if j else 'core')
 for j in range(2):bone('claw'+str(side)+'_'+str(j),side*.55,1.86 if j else -.57,2.1)
bpy.ops.object.mode_set(mode='OBJECT')
for ob in objs:
 m=ob.matrix_world.copy();ob.parent=None;ob.matrix_world.identity();ob.data.transform(m)
 groups={b.name:ob.vertex_groups.new(name=b.name)for b in arm.bones}
 ob.parent=rig;ob.modifiers.new('Flight','ARMATURE').object=rig
 wing='00_1' in ob.name or '00_2' in ob.name
 small=ob.name.startswith('wing')
 for v in ob.data.vertices:
  x,y,z=v.co;sg=1 if x>0 else -1;x=abs(x)
  def blend(a,b,t):
   s=min(1,max(0,t));s=s*s*(3-2*s)
   if s<1:groups[a].add([v.index],1-s,'REPLACE')
   if s>0:groups[b].add([v.index],s,'REPLACE')
  if wing and (small or (x>.46 and y<.68+x*.98 and z>1.19)):
   tag=('fin' if small else 'wing')+str(sg)+'_'
   t=(x/(.55 if small else 1)-.5)/1.5
   i=min(3,max(0,int(t+.5)));blend('core' if not i else tag+str(i-1),tag+str(i),t-i+.5)
  elif y>2.75 or (y>1.5 and z>1.48):
   t=(y-1.94)/.87;i=min(10,max(0,int(t+.5)))
   blend('core' if not i else 'tail'+str(i-1),'tail'+str(i),t-i+.5)
  elif z<2.25 and x>.26:blend('core','claw'+str(sg)+'_'+str(int(y>.64)),(2.28-z)/.75)
  elif y<-.92:blend('neck','face',(-y-.92)/.86)
  else:blend('core','neck',.8-y)
for o in list(scene.objects):
 if o not in objs and o!=rig:bpy.data.objects.remove(o,do_unlink=True)
for mat in bpy.data.materials:
 if mat.surface_render_method=='BLENDED':mat.surface_render_method='DITHERED'
scene.render.fps=30
scene.frame_start=1;scene.frame_end=49
from math import sin,cos,pi
for f in range(49):
 a=f/48*pi*2
 def rot(n,x,y,z):
  b=rig.pose.bones[n];b.rotation_mode='XYZ';b.rotation_euler=(x,y,z);b.keyframe_insert('rotation_euler',frame=f+1)
 rot('neck',.12+.06*sin(a-.6),0,.034*sin(a))
 rot('face',-.18-.075*sin(a-.8),0,.021*sin(a))
 for i in range(11):rot('tail'+str(i),.06*sin(a-i*.41)+(.09 if i==0 else 0),.027*sin(a-i*.24),.05*cos(a-i*.44))
 for side in [-1,1]:
  for small in [False,True]:
   tag=('fin' if small else 'wing')+str(side)+'_';h=a-(.48 if small else 0)
   for j in range(4):
    wave=sin(h-j*.48)
    rot(tag+str(j),.09*cos(h-.4*j),-side*([.59,.24,.2,.12][j]*wave+[.09,.08,-.07,-.08][j]),side*.075*cos(h-.28*j))
  for j in range(2):rot('claw'+str(side)+'_'+str(j),.7+j*.32+.073*cos(a+j),side*.1,0)
rig.animation_data.action.name='Stroke'
scene.frame_set(1)
bpy.ops.file.pack_all()
bpy.ops.wm.save_as_mainfile(filepath=str(Path('../../output/NifunGarden/Mystic.blend').resolve()))
bpy.ops.export_scene.gltf(filepath=str(Path('../../nifun.top/public/assets/avatars/mystic.glb').resolve()),export_animation_mode='ACTIVE_ACTIONS',export_image_format='WEBP',export_image_quality=92,export_frame_range=True)

