"""Editable, reversible right-ear weapon path, aligned with the web timing."""
import bpy,math,shutil
from mathutils import Vector,Euler
from pathlib import Path
root=Path('蓬莱骑乘资产')
folder=root/'02_坐骑与武器/如意金箍棒'
bpy.ops.wm.open_mainfile(filepath=str((root/'01_角色/孙悟空/孙悟空.blend').resolve()),load_ui=False,use_scripts=False)
bpy.context.preferences.filepaths.save_version=0
sc=bpy.context.scene
rig=next(o for o in sc.objects if o.type=='ARMATURE')
with bpy.data.libraries.load(str((folder/'如意金箍棒.blend').resolve()),link=False)as (src,dst):
 dst.objects=list(src.objects)
staff=bpy.data.objects.new('如意金箍棒 · 右耳收放',None);sc.collection.objects.link(staff)
for ob in dst.objects:
 sc.collection.objects.link(ob);ob.parent=staff
def smooth(x):
 x=max(0,min(1,x));return x*x*(3-2*x)
sc.render.fps=30;sc.frame_start=1;sc.frame_end=90
staff.rotation_mode='QUATERNION'
for f in range(1,91):
 sc.frame_set(f)
 state=max(0,min(1,(f-8)/22,(72-f)/22))
 u=smooth((state-.12)/.88);shrink=smooth(state/.86)
 size=(1-.965*shrink)*(1-smooth((state-.86)/.14))
 def point(key):return rig.matrix_world@rig.pose.bones[key].head
 a=point("Bip01 R Hand")+Vector((-.055,-.082,.165))
 b=point("EarRt01Joint")
 staff.location=a.lerp(b,u)+math.sin(math.pi*u)*Vector((-.285,-.115,.18))
 staff.rotation_quaternion=Euler((-.88,-.21,0)).to_quaternion().slerp(Euler((.06,1.46,0)).to_quaternion(),u)
 staff.scale=(math.sqrt(size),math.sqrt(size),size)
 for key in ('location','scale','rotation_quaternion'):staff.keyframe_insert(data_path=key,frame=f)
for f,n in [(8,'缩棒'),(30,'入耳'),(50,'出耳'),(72,'回掌')]:sc.timeline_markers.new(n,frame=f)
sc.frame_set(1)
output=folder/'收棒入耳与取棒.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(output.resolve()),compress=True)
shutil.copyfile(output,Path('../output/NifunGarden')/output)
