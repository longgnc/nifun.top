from pathlib import Path
import bpy,shutil,json,sys
f=Path('D:/xunjie/shiji/output/NifunGarden/蓬莱骑乘资产')
web=Path('D:/xunjie/shiji/nifun.top/public/assets/avatars')
tags={'cord':'柯黛莉娅','tang':'沈绯衣','yu':'玉玲珑','keqing':'刻晴','riko':'梨子','cloud':'白龙','mystic':'魔龙','lance':'星芒枪'}
bpy.context.preferences.filepaths.save_version=0
for k,n in tags.items():
 d=f/('01_角色' if k in ('cord','yu','keqing','riko','tang') else '02_坐骑与武器')/n
 d.mkdir(exist_ok=True,parents=True)
 game=web/(('thunder' if k=='keqing' else k)+'.glb')
 shutil.copyfile(game,d/(n+'-网页.glb'))
 asset=f/(k+'-full.glb')
 if not asset.exists():asset=game
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.context.scene.render.fps=30
 bpy.ops.import_scene.gltf(filepath=str(asset),bone_heuristic='TEMPERANCE')
 s=bpy.context.scene
 for a in bpy.data.actions:a.use_fake_user=True
 for o in s.objects:
  if o.type=='ARMATURE' and o.animation_data:
   for track in o.animation_data.nla_tracks:track.mute=True
   act=next((a for a in bpy.data.actions if a.name.startswith('IdleC')),None)
   if act and o.animation_data.action:o.animation_data.action=act
 for img in bpy.data.images:
  if img.type=='IMAGE' and img.has_data and not img.packed_file:img.pack()
 s.frame_start=0;s.frame_end=max([int(a.frame_range.y)for a in bpy.data.actions]or[60]);s.frame_set(0)
 bpy.ops.wm.save_as_mainfile(filepath=str(d/(n+'.blend')),compress=True)
 print('BUNDLE',k,len(bpy.data.actions),len(s.objects),flush=True)
for k in ['Cloud','Mystic']:
 n=tags[k.lower()];shutil.copyfile(f.parent/(k+'.blend'),f/'02_坐骑与武器'/n/(n+'-制作母版.blend'))
shutil.copyfile(Path('C:/Users/longfh/Downloads/魔龙 怪兽 野怪 npc boos boss 飞龙_爱给网_aigei_com/4')/'license.txt',f/'02_坐骑与武器/魔龙/license.txt')
for tag in ['rest','fire','walk']:
 bpy.ops.wm.read_factory_settings(use_empty=True)
 bpy.ops.wm.fbx_import(filepath=str(Path('snow-'+tag+'.fbx').resolve()))
 d=f/'03_原动作参考/白龙';d.mkdir(parents=True,exist_ok=True)
 bpy.ops.wm.save_as_mainfile(filepath=str(d/(tag+'.blend')),compress=True)

