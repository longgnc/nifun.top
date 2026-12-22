import bpy, struct, math, json
from mathutils import Quaternion,Vector
from pathlib import Path
root=Path('C:/Users/longfh/Downloads/角色和坐骑')
tmp=Path('../tmp/courtyard')
unreal={'pelvis':'Pelvis','spine_01':'Spine','spine_03':'Spine1','neck_01':'Neck','head':'Head'}
for s in 'lr':
 for n,tag in zip(['thigh','calf','foot','ball','clavicle','upperarm','lowerarm','hand'],['Thigh','Calf','Foot','Toe0','Clavicle','UpperArm','Forearm','Hand']):
  unreal[n+'_'+s]=s.upper()+' '+tag
def fbx(path,monkey):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 scene=bpy.context.scene
 scene.render.fps=30
 bpy.ops.import_scene.fbx(filepath=str(path),use_image_search=False)
 arm=next(o for o in scene.objects if o.type=='ARMATURE')
 a,b=map(round,arm.animation_data.action.frame_range)
 frames=[]
 for i in range(a,b+1):
  scene.frame_set(i)
  if monkey:
   f={unreal[x.name]:[list((arm.matrix_world@x.head)*.852)] for x in arm.pose.bones if x.name in unreal}
  else:f={x.name[6:]:[list(arm.matrix_world@x.head)]for x in arm.pose.bones if x.name.startswith('Bip01 ')}
  frames.append(f)
 return [scene.render.fps,frames]
psk=next(root.rglob('*J01_01.psk')).read_bytes()
bo=psk.index(b'REFSKELT')+32
def psa(path):
 data=path.read_bytes()
 n=struct.unpack_from('<i',data,60)[0]
 o=data.index(b'ANIMKEYS')+32
 fps=struct.unpack_from('<f',data,data.index(b'ANIMINFO')+32+152)[0]
 frames=[]
 for j in range(struct.unpack_from('<i',data,o-4)[0]//n):
  positions=[];rotations=[];f={}
  for i in range(n):
   name,flags,children,parent=struct.unpack_from('<64siii',psk,bo+i*120)
   bone=name.split(b'\0')[0].decode().lower()
   x,y,z,a,b,c,w=struct.unpack_from('<7f',data,o)
   o+=32
   q=Quaternion((w if not i else -w,a,b,c))
   v=Vector((x,y,z))
   if i:
    v=positions[parent]+rotations[parent]@v
    q=rotations[parent]@q
   positions.append(v);rotations.append(q)
   if bone in unreal:f[unreal[bone]]=[[v.y*.0024,-v.x*.0024,v.z*.0024]]
  for s in ['L ','R ']:
   v=f[s+'Foot'][0]
   f[s+'Toe0']=[[v[0],v[1]-.13,v[2]-.09]]
  frames.append(f)
 return [fps,frames]
queen={'Stand':'J01_Idle02','AttackA':'J01_Attack01','AttackB':'J01_Attack02_01_Loop','SkillA':'J01_Skill01_all','SkillB':'J01_Skill02_01','SkillC':'J01_Skill03','SkillD':'J01_Skill04_all_test','SkillG':'J01_Skill05','DamageA':'Damage01','Dead':'Die01','Enter':'Spawn01'}
wk={'Stand':'Idle','IdleA':'SelectScreen_IdleBreak','Greet':'Emote_ComeHere','Laugh':'Emote_MonkeyTaunt','Yawn':'Emote_Sleepy','DanceA':'Emote_StaffSpin','JumpA':'Jump_Start','Run':'Jog_Fwd','Backward':'Jog_Bwd','DamageA':'HitReact_Front','Dead':'Death','Stun':'Stun_Loop','Cast':'Cast','SkillA':'Q_Flip_Fwd','SkillB':'Q_Flip_Bwd','SkillC':'Q_Slam','SkillD':'RMB_Hit','SkillE':'RMB_Push','SkillG':'Recall_GreatSageSkin','Enter':'Respawn','AttackA':'Primary_Melee_A_Slow','AttackB':'Primary_Melee_B_Slow','AttackC':'Primary_Melee_C_Slow'}
for k,sources in [('queen',queen),('wukong',wk),('anna',{p.stem[1:]:p for p in root.rglob('@*.FBX')})]:
 clips={}
 for tag,name in sources.items():
  if k=='anna':path=name
  else:path=next(root.rglob(('MB109_'+name+'.psa') if k=='queen' else name+'.FBX'),None)
  if not path:print('MISSING',name,flush=True);continue
  result=psa(path) if k=='queen' else fbx(path,k=='wukong')
  if tag=='WalkA':tag='Walk'
  clips[tag]=result
  print(k,tag,result[0],len(result[1]),result[1][0]['Pelvis'],flush=True)
 (tmp/(k+'9.json')).write_text(json.dumps(clips,separators=(',',':')))
