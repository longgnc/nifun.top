"""Produce packed Blender editing copies alongside checked, deployable assets."""
from pathlib import Path
import bpy,shutil,json,sys
f=Path('蓬莱骑乘资产').resolve()
web=Path('public/assets/avatars').resolve()
tmp=Path('../tmp/courtyard').resolve()
tags={'kun':'坤哥','anna':'安娜','queen':'冰雪女王','cart':'卡提希娅','wukong':'孙悟空','phoenix':'凤凰','wolf':'苍狼','frost':'霜牙苍狼','lion':'金毛狮王','nimbus':'筋斗云'}
bpy.context.preferences.filepaths.save_version=0
for k,n in tags.items():
 d=f/('01_角色' if k in ('kun','anna','queen','cart','wukong') else '02_坐骑与武器')/n
 d.mkdir(exist_ok=True,parents=True)
 game=web/(k+'.glb')
 shutil.copyfile(game,d/(n+'-网页.glb'))
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.context.scene.render.fps=30
 bpy.ops.import_scene.gltf(filepath=str(game),bone_heuristic='TEMPERANCE')
 s=bpy.context.scene
 for a in bpy.data.actions:a.use_fake_user=True
 for o in s.objects:
  if o.type=='ARMATURE' and o.animation_data:
   for track in o.animation_data.nla_tracks:track.mute=True
   act=next((a for a in bpy.data.actions if a.name in ('IdleC','Idle')),None)
   if act:
    o.animation_data.action=act
    o.animation_data.action_slot=act.slots[0]
 for img in bpy.data.images:
  if img.type=='IMAGE' and img.has_data and not img.packed_file:img.pack()
 s.frame_start=0;s.frame_end=max([int(a.frame_range.y)for a in bpy.data.actions]or[60]);s.frame_set(0)
 if k!='nimbus':bpy.ops.wm.save_as_mainfile(filepath=str(d/(n+'.blend')),compress=True)
 dst=Path('../output/NifunGarden')/f.name/d.relative_to(f)
 dst.mkdir(exist_ok=True,parents=True)
 for file in d.iterdir():
  if file.suffix in ('.blend','.glb'):shutil.copyfile(file,dst/file.name)
 plan={'frames':[1,9],'objects':{},'exclude':{}}
 for o in bpy.data.objects:
  if o.type!='MESH':continue
  if o.name.startswith('Icosphere') and not o.data.materials:plan['exclude'][o.name]='Import bone display helper'
  else:plan['objects'][o.name]=dict(materials=True,topology='soup',max_triangles=250000)
 (tmp/(k+'-plan9.json')).write_text(json.dumps(plan))
 print('BUNDLE',k,len(bpy.data.actions),len(s.objects),flush=True)
