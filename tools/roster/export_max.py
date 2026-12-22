from pymxs import runtime as r
from pathlib import Path
d=Path('C:/Users/longfh/Downloads/角色和坐骑')
o=Path(__file__).resolve().parents[3]/'tmp'/'courtyard'
r.setQuietMode(True)
r.pluginManager.loadClass(r.FBXEXP)
with (o/'pack9max.txt').open('w',encoding='utf8') as log:
 for p in sorted(d.rglob('*.max')):
  tag={'冰雪女王':'frost','剑师':'lion','鸣潮':'wolf'}.get(p.relative_to(d).parts[0])
  f=p.stem.split('_')[-1].strip()
  if not tag or not p.stem.startswith('坐骑') or f not in ['站立','行走','奔跑','跳跃','休闲','小跑','挥鞭','原地跳跃','受伤']:continue
  t=tag+'-'+{'站立':'Idle','行走':'Walk','奔跑':'Run','跳跃':'Jump','休闲':'Rest','小跑':'Trot','挥鞭':'Dash','原地跳跃':'Leap','受伤':'Hit'}[f]
  try:
   r.loadMaxFile(str(p),quiet=True,useFileUnits=True)
   print(t,r.animationRange,r.frameRate,len(r.objects),[(a.name,len(a.modifiers)) for a in r.geometry][:15],file=log,flush=True)
   for k,v in [('Animation',True),('BakeAnimation',True),('BakeFrameStart',int(r.animationRange.start)),('BakeFrameEnd',int(r.animationRange.end)),('BakeFrameStep',1),('Skin',True),('Cameras',False),('Lights',False),('EmbedTextures',False),('SmoothingGroups',True),('ShowWarnings',False),('GenerateLog',False)]:
    r.FBXExporterSetParam(k,v)
   print(r.exportFile(str(o/('pack9-'+t+'.fbx')),r.Name('noPrompt'),selectedOnly=False,using=r.FBXEXP),file=log,flush=True)
  except Exception as e: print(str(e),file=log,flush=True)
