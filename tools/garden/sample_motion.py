"""Sample only the supplied skeletal actions, excluding Unity scripts and demo geometry."""
import bpy, json, sys
from pathlib import Path
source, cache = [Path(s) for s in sys.argv[sys.argv.index('--')+1:]]
clips = {}
for tag in ['Walk','Run','Walk_R','Walk_L','Walk_back','Run_L','Run_R','Idle_A','IdleB','IdleC','Jump','Bye','Cutepose','Angpose','Cry','Damage','DieA','DieB']:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    scene.render.fps=30
    bpy.ops.import_scene.fbx(filepath=str(source/'Animations'/('Anim@'+tag+'.fbx')),use_image_search=False)
    rig=bpy.data.objects['Armature']
    start,end=map(round,rig.animation_data.action.frame_range)
    frames=[]
    for key in range(start,end+1):
        scene.frame_set(key)
        joints={b.name:list((rig.matrix_world@b.matrix).to_quaternion()) for b in rig.pose.bones if not b.name.startswith(('joint','Eye','Jaw'))}
        joints['offset']=list(rig.matrix_world@rig.pose.bones['Root_M'].head)
        joints['feet']=[(rig.matrix_world@rig.pose.bones['Toes_'+s].head).z for s in 'LR']
        frames.append(joints)
    clips[tag]=frames
    print('Sampled',tag,len(frames),scene.render.fps,[(round(min(col),4),round(max(col),4)) for col in zip(*(f['offset'] for f in frames))],flush=True)
cache.write_text(json.dumps(clips),encoding='utf8')
