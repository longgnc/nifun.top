import bpy,sys,numpy as np
from pathlib import Path
cord,tang,yu=map(Path,["C:/Users/longfh/Downloads/Max角色模型动作全套Bip骨骼绑定FBX法师untiy剑士_爱给网_aigei_com/E3D-Cordelia","C:/Users/longfh/Downloads/古风动漫美女唐装小姐姐人物模型pos带骨骼绑定_爱给网_aigei_com","C:/Users/longfh/Downloads/永劫无间Naraka 玉玲珑-幻梦寻奇 模型_爱给网_aigei_com"])
folder=Path('D:/xunjie/shiji/output/NifunGarden/蓬莱骑乘资产')
folder.mkdir(exist_ok=True)
def read(k):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 if k=='yu':bpy.ops.wm.open_mainfile(filepath=str(next(p for p in yu.rglob('*.blend')if '宣传' not in p.name and p.stat().st_size>1e6)),load_ui=False,use_scripts=False)
 else:
  path=next(tang.glob('*.fbx')) if k=='tang' else next(cord.rglob(('E3D-Cordelia' if k=='cord' else '@'+k)+'.FBX'))
  bpy.ops.import_scene.fbx(filepath=str(path),use_image_search=False)
 bpy.context.view_layer.update()
 return bpy.context.scene
import json
from mathutils import Vector,Matrix,Quaternion
web=Path('D:/xunjie/shiji/nifun.top/public/assets/avatars')
def arm(s):return next(o for o in s.objects if o.type=='ARMATURE')
def poses():
 frames={}
 for src in cord.rglob('@*.FBX'):
  tag=src.stem[1:]
  s=read(tag);r=arm(s)
  a,b=map(round,r.animation_data.action.frame_range)
  clip=[]
  for i in range(a,b+1):
   s.frame_set(i)
   clip.append({bone.name[6:]:[list(r.matrix_world@bone.head),list((r.matrix_world@bone.matrix).to_quaternion())] for bone in r.pose.bones if bone.name.startswith('Bip01 ')})
  frames[tag]=[s.render.fps,clip];print(tag,len(clip),flush=True)
 (folder/'Cordelia-motion.json').write_text(json.dumps(frames,separators=(',',':')))
def texture(m,img,alpha=False):
 m.use_nodes=True;tree=m.node_tree;tree.nodes.clear()
 out=tree.nodes.new('ShaderNodeOutputMaterial')
 shader=tree.nodes.new('ShaderNodeBsdfPrincipled')
 shader.inputs['Roughness'].default_value=.76
 tree.links.new(shader.outputs[0],out.inputs['Surface'])
 if max(img.size)>2048:img.scale(*(round(2048*x/max(img.size)) for x in img.size))
 node=tree.nodes.new('ShaderNodeTexImage');node.image=img
 tree.links.new(node.outputs[0],shader.inputs['Base Color'])
 if alpha:tree.links.new(node.outputs[1],shader.inputs['Alpha'])
 if m.name=='hair':shader.inputs['Base Color'].default_value=(.068,.032,.086,1)
def export(k):
 s=read(k);r=arm(s)
 for o in s.objects:o.animation_data_clear()
 if k=='tang':
  print('TANG',r.pose.bones['Bip001Pelvis'].head[:],r.data.bones['Bip001Pelvis'].head_local[:],r.pose.bones['Root'].scale[:],flush=True)
  for o in list(s.objects):
   if o.type=='MESH':
    bpy.context.view_layer.objects.active=o
    for m in list(o.modifiers):
     if m.type=='ARMATURE':bpy.ops.object.modifier_apply(modifier=m.name)
  bpy.context.view_layer.objects.active=r
  bpy.ops.object.mode_set(mode='POSE')
  bpy.ops.pose.armature_apply(selected=False)
  bpy.ops.object.mode_set(mode='OBJECT')
  r.data.transform(Matrix.Scale(100,4))
  for o in s.objects:
   if o.type=='MESH':o.modifiers.new('Skin','ARMATURE').object=r
 if k=='yu':
  # Preserve the original head attachment whilst extending the loose locks.
  hair=s.objects['hair'];w=hair.matrix_world.copy();hair.parent=None;hair.parent_type='OBJECT';hair.matrix_world=w
  bpy.context.view_layer.objects.active=r
  bpy.ops.object.mode_set(mode='EDIT')
  parent=r.data.edit_bones['gMan Head']
  for j in range(5):
   b=r.data.edit_bones.new('CloudLock'+str(j));b.parent=parent;parent=b
   b.head=r.matrix_world.inverted()@Vector((0,.12+j*.049,1.58-j*.139))
   b.tail=r.matrix_world.inverted()@Vector((0,.169+j*.049,1.441-j*.139))
  bpy.ops.object.mode_set(mode='OBJECT')
  hair.parent=r;hair.matrix_world=w;hair.modifiers.new('Silk','ARMATURE').object=r
  gs=[hair.vertex_groups.new(name=n)for n in ['gMan Head']+['CloudLock'+str(i)for i in range(5)]]
  for v in hair.data.vertices:
   x,y,z=w@v.co
   t=max(0,min(4.999,(1.64-z)/.139))*min(1,max(0,(y+.04)*7))
   i=int(t);gs[i].add([v.index],1-t+i,'REPLACE');gs[i+1].add([v.index],t-i,'REPLACE')
  for m in bpy.data.materials:
   if not m.node_tree:continue
   tex=[n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image]
   if not tex:continue
   texture(m,tex[0],m.name in ('eyelash','hair','body02','cloth03','ailisi'))
   if m.name=='hair':
    bs=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    m.node_tree.links.remove(bs.inputs['Base Color'].links[0])
  if 'cloth04' in s.objects:bpy.data.objects.remove(s.objects['cloth04'],do_unlink=True)
 else:
  files={p.stem.lower():p for p in (cord if k=='cord' else tang).rglob('*.png')}
  for m in bpy.data.materials:
   key=m.name.lower() if k=='tang' else {'31':'armor','32':'face','41':'eyes','40':'hair','42':'spear'}.get(m.name[-2:],'')
   if key in files:
    texture(m,bpy.data.images.load(str(files[key])),key in ('hair','hair1','hair2','face','eyes','y1','y2','s'))
 if k=='cord':
  spear=s.objects['CordeliasSpear']
  mesh=spear.data.copy();mesh.transform(Matrix.Translation((-.8662,0,-.976))@spear.matrix_world)
  weapon=bpy.data.objects.new('CordeliaLance',mesh);s.collection.objects.link(weapon)
  bpy.data.objects.remove(spear,do_unlink=True)
 bpy.ops.object.select_all(action='DESELECT')
 for o in s.objects:
  if o.type in ['ARMATURE','MESH'] and o.name!='CordeliaLance':o.hide_set(False);o.select_set(True)
 bpy.ops.export_scene.gltf(filepath=str(folder/(k+'-bind.glb')),export_animations=False,use_selection=True,export_image_format='WEBP',export_image_quality=94)
 if k=='cord':
  bpy.ops.object.select_all(action='DESELECT');weapon.select_set(True)
  bpy.ops.export_scene.gltf(filepath=str(web/'lance.glb'),export_animations=False,use_selection=True,export_image_format='WEBP',export_image_quality=95)
export('tang')

import math,struct,json
web=Path('D:/xunjie/shiji/nifun.top/public/assets/avatars')
motion=json.loads((folder/'Cordelia-motion.json').read_text())
def unpack(path):
    data=path.read_bytes()
    n,=struct.unpack_from('<I',data,12)
    return json.loads(data[20:20+n]),bytearray(data[28+n:])
def pack(path,g,b):
    g['buffers'][0]['byteLength']=len(b)
    data=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode()
    data+=b' '*(-len(data)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(data)+len(b),len(data),b'JSON')+data+struct.pack('<I4s',len(b),b'BIN\x00')+b)

def animations(k,path):
    doc,blob=unpack(path)
    nodes=doc['nodes']
    names={n.get('name'):i for i,n in enumerate(nodes)}
    parent={c:i for i,n in enumerate(nodes) for c in n.get('children',[])}
    def rotation(i):
        if i is None:return Quaternion()
        x,y,z,w=nodes[i].get('rotation',[0,0,0,1])
        return rotation(parent.get(i))@Quaternion((w,x,y,z))
    def append(values,kind):
        blob.extend(bytes(-len(blob)%4))
        offset=len(blob)
        floats=[x for row in values for x in row]
        blob.extend(struct.pack('<%df'%len(floats),*floats))
        doc['bufferViews'].append(dict(buffer=0,byteOffset=offset,byteLength=len(blob)-offset))
        a=dict(bufferView=len(doc['bufferViews'])-1,componentType=5126,type=kind,count=len(values))
        if kind=='SCALAR':a.update(min=[min(floats)],max=[max(floats)])
        doc['accessors'].append(a)
        return len(doc['accessors'])-1

    world={None:Matrix.Identity(4)}
    def mat(i):
        if i in world:return world[i]
        n=nodes[i];x,y,z,w=n.get('rotation',[0,0,0,1])
        world[i]=mat(parent.get(i))@Matrix.LocRotScale(Vector(n.get('translation',[0]*3)),Quaternion((w,x,y,z)),Vector(n.get('scale',[1]*3)))
        return world[i]
    def dest(n):
        if k=='cord':return 'Bip01 '+n
        if k=='tang':return 'Bip001'+n.replace(' ','')
        if k=='yu':return 'gMan '+n
        if ' ' not in n:return {'Pelvis':'Hips','Spine1':'Chest'}.get(n,n)
        side,b=n.split()
        return ('Left ' if side=='L' else 'Right ')+{'Thigh':'leg','Calf':'knee','Foot':'ankle','Toe0':'toe','UpperArm':'arm','Forearm':'elbow','Hand':'wrist','Clavicle':'shoulder'}.get(b,b)
    links={'Spine':'Spine1','Spine1':'Neck','Neck':'Head'}
    for side in ('L ','R '):
        for chain in [['Thigh','Calf','Foot','Toe0'],['Clavicle','UpperArm','Forearm','Hand']]:
            for u,v in zip(chain,chain[1:]):links[side+u]=side+v
    order=['Pelvis',*links,'Head']
    index={b:names[dest(b)] for b in {*order,*links.values()} if dest(b) in names}
    pos={b:mat(i).translation for b,i in index.items()}
    print('CHECK',k, list(set(order)-set(pos)),pos['Pelvis'],pos['Head'],pos['L Foot'],flush=True)
    doc['animations']=[]
    doc['asset']['generator']='Nifun Garden / Blender'
    if k=='keqing':
        # Keep previously delivered geometry and textures. No old animation channels are referenced.
        pass
    aliases={'Stand':'IdleC','IdleA':'Idle_A','BattleStand':'IdleB','Backward':'Walk_back','Greet':'Bye','Happy':'Cutepose','Angry':'Angpose','Sad':'Cry','DamageA':'Damage','Dead':'DieA','Stun':'DieB','JumpA':'Jump'}
    basis=Quaternion((1,0,0),-math.pi/2)
    up=Vector((0,1,0));X=Vector((1,0,0))
    h=pos['Pelvis'].y
    for tag in ['Walk','Run',*aliases,'DanceA','DanceB','Pray','AttackA','SkillA','SkillG','Cast','Laugh','SitA','Talk','Yawn','Shy','Ride']:
        fps,frames=motion[tag if tag!='Ride' else 'Stand']
        if tag=='Ride':frames=frames[:61]
        clip=dict(name=aliases.get(tag,tag),samplers=[],channels=[])
        doc['animations'].append(clip)
        times=append([(i/fps,) for i in range(len(frames))],'SCALAR')
        def channel(i,values,typ):
            out=append(values,'VEC3' if typ=='translation' else 'VEC4')
            clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=i,path=typ)))
            clip['samplers'].append(dict(input=times,output=out,interpolation='LINEAR'))
        tracks={n:[]for n in order if n in index}
        translations=[]
        for t,f in enumerate(frames):
            delta={None:Quaternion()}
            def loc(n):return basis@Vector(f[n][0])
            side=loc('L Thigh')-loc('R Thigh')
            pelvis=Quaternion(up,-math.atan2(side.z,side.x))
            pulse=math.sin(t*math.pi/30)
            riding=tag=='Ride'
            for n in tracks:
                i=index[n];p=parent.get(i)
                anc=p
                while anc not in delta:anc=parent.get(anc)
                if n=='Pelvis':q=Quaternion() if riding else pelvis
                elif n=='Head':q=Quaternion(X,-.14) if riding else delta[anc].slerp(Quaternion(),.54)
                elif links[n] in pos:
                    src=pos[links[n]]-pos[n]
                    target=loc(links[n])-loc(n)
                    if riding:
                        sign=1 if n.startswith('L') else -1
                        target=Vector({'Thigh':(sign*.76,-.32,.64),'Calf':(sign*.22,-1,-.35),'Foot':(0,-.26,1),'UpperArm':(sign*.31,-.7,.61),'Forearm':(-sign*.27,-.08+.03*pulse,1),'Clavicle':(sign,0,.14),'Spine':(0,1,.27+.05*pulse),'Spine1':(0,1,.36+.04*pulse),'Neck':(0,1,.09)}[n.split()[-1]])
                    q=(delta[anc]@src).rotation_difference(target)@delta[anc]
                else:q=delta[anc]
                delta[i]=q
                value=(delta[anc]@rotation(p)).inverted()@q@rotation(i)
                value.normalize()
                if tracks[n] and value.dot(Quaternion(tracks[n][-1]))<0:value.negate()
                tracks[n].append(list(value))
            i=index['Pelvis'];p=parent.get(i)
            offset=loc('Pelvis')
            dy=(offset.y-.948)*h/.962 if not riding else .012*pulse
            move=Vector((max(-.09,min(.09,offset.x)) if not riding else 0,dy,0))
            translations.append(Vector(nodes[i].get('translation',[0]*3))+mat(p).to_3x3().inverted()@move)
        for n,track in tracks.items():channel(index[n],[(x,y,z,w)for w,x,y,z in track],'rotation')
        channel(index['Pelvis'],translations,'translation')
    pack(web/((k if k!='keqing' else 'thunder')+'.glb'),doc,blob)
animations('tang',folder/'tang-bind.glb')
