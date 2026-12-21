from pymxs import runtime as r
from pathlib import Path
d=Path(r'C:/Users/longfh/Downloads/【强大】3dmax模型 游戏影视动画中国白龙次世代模型+15_爱给网_aigei_com/角色131-白龙模型-次时代飞龙')
o=Path(r'D:/xunjie/shiji/tmp/courtyard')
r.setQuietMode(True)
r.pluginManager.loadClass(r.FBXEXP)
with (o/'dragonlog.txt').open('w',encoding='utf8') as log:
 for f,t in [('sky_fly_idle','hover'),('sky_fly_run','fly'),('sky_fly_begin','takeoff'),('glide_idle','glide'),('glide_left','left'),('glide_right','right'),('sky_fly_back','back'),('ride_idle','rest'),('ride_walk','walk'),('action1','fire')]:
  try:
   p=next(d.glob('2001_'+f+'*.max'))
   r.loadMaxFile(str(p),quiet=True,useFileUnits=True)
   print(t,r.animationRange,r.frameRate,len(r.objects),[(a.name,len(a.modifiers)) for a in r.geometry][:15],file=log,flush=True)
   for k,v in [('Animation',True),('BakeAnimation',True),('BakeFrameStart',int(r.animationRange.start)),('BakeFrameEnd',int(r.animationRange.end)),('BakeFrameStep',1),('Skin',True),('Cameras',False),('Lights',False),('EmbedTextures',False),('SmoothingGroups',True),('ShowWarnings',False),('GenerateLog',False)]:
    r.FBXExporterSetParam(k,v)
   print(r.exportFile(str(o/('snow-'+t+'.fbx')),r.Name('noPrompt'),selectedOnly=False,using=r.FBXEXP),file=log,flush=True)
  except Exception as e: print(str(e),file=log,flush=True)
