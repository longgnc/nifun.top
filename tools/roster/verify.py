from pathlib import Path
import bpy,shutil,json,hashlib
base=Path('蓬莱骑乘资产')
copy=Path('../output/NifunGarden')/base
report={}
for n in ('筋斗云','云阙浮岛'):
 for a in base.rglob(n+'*'):
  if a.suffix in ('.blend','.glb'):
   d=copy/a.relative_to(base);d.parent.mkdir(exist_ok=True,parents=True);shutil.copyfile(a,d)
for a in base.rglob('*.blend'):
 if a.stem not in ('安娜','冰雪女王','卡提希娅','孙悟空','坤哥','苍狼','金毛狮王','凤凰','霜牙苍狼','筋斗云','如意金箍棒','收棒入耳与取棒','鸡你太美·篮球舞','朝你大胯捏一把','帝国鹰式飞船','TIE战斗机','云阙浮岛'):continue
 d=copy/a.relative_to(base)
 assert d.read_bytes()==a.read_bytes(),a
 bpy.ops.wm.open_mainfile(filepath=str(a.resolve()),load_ui=False,use_scripts=False)
 sc=bpy.context.scene
 def sample(f):
  sc.frame_set(f)
  return [round(v,5)for o in sc.objects if o.type=='ARMATURE' for b in o.pose.bones for v in b.head]
 animated=sample(1)!=sample(50)
 if a.stem=='凤凰':
  shape=next(o.data.shape_keys for o in sc.objects if o.type=='MESH' and o.data.shape_keys)
  def weights(t):
   sc.frame_set(t)
   return [k.value for k in shape.key_blocks]
  assert weights(2)!=weights(11)
  animated=True
 missing=[i.name for i in bpy.data.images if i.type=='IMAGE' and i.source=='FILE' and not i.packed_file and not Path(bpy.path.abspath(i.filepath)).is_file()]
 missing+=[i.name for i in bpy.data.sounds if not i.packed_file]
 if a.stem in ('鸡你太美·篮球舞','朝你大胯捏一把'):assert animated and sc.camera and len(bpy.data.sounds),a
 print('VERIFY',a.stem,len(sc.objects),len(bpy.data.actions),animated,missing,flush=True)
 report[a.stem]=dict(file=a.relative_to(base).as_posix(),objects=len(sc.objects),actions=len(bpy.data.actions),frames=sc.frame_end,cameraMarkers=len(sc.timeline_markers),sounds=len(bpy.data.sounds),missing=missing,sha256=hashlib.sha256(a.read_bytes()).hexdigest())
assert len(report)==17 and not any(r['missing'] for r in report.values())
for path in (base,copy):
 (path/'04_验收'/'新增工程回读.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n',encoding='utf8',newline='\n')
