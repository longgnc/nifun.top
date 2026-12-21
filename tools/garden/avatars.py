"""Convert supplied, clothed FBX models only. Retarget in world space for different bind poses."""
from pathlib import Path
import sys, bpy, json, math, struct
from mathutils import Quaternion, Vector
src,folder=[Path(s).resolve() for s in sys.argv[sys.argv.index('--')+1:]]
folder.mkdir(exist_ok=True,parents=True)
motion=json.loads((src/'actions.json').read_text())
riko=src/'riko/Assets/Suriyun/Riko'
keqing=src/'keqing/Assets/keqing'
def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=str(path),use_image_search=False,use_anim=False)
    rig=bpy.data.objects['Armature']
    bpy.context.view_layer.update()
    return rig
def bind(rig):
    return {b.name: (rig.matrix_world@b.matrix_local).to_quaternion() for b in rig.data.bones}
def heads(rig):
    return {b.name:rig.matrix_world@b.head_local for b in rig.data.bones}
def texture(mat,file,limit):
    mat.use_nodes=True
    tree=mat.node_tree
    tree.nodes.clear()
    output=tree.nodes.new('ShaderNodeOutputMaterial')
    shader=tree.nodes.new('ShaderNodeBsdfPrincipled')
    shader.inputs['Roughness'].default_value=.84
    tree.links.new(shader.outputs[0],output.inputs['Surface'])
    if not file:return
    img=bpy.data.images.load(str(file),check_existing=True)
    if max(img.size)>limit:
        s=limit/max(img.size)
        img.scale(*(round(x*s) for x in img.size))
    node=tree.nodes.new('ShaderNodeTexImage')
    node.image=img
    tree.links.new(node.outputs[0],shader.inputs['Base Color'])
    if mat.name.lower() in ['cheek','riko_eyel','riko_eyer','alpha','新規','髪s+']:
        tree.links.new(node.outputs[1],shader.inputs['Alpha'])
def prepare(is_k):
    root=keqing if is_k else riko
    rig=load(root/('kq.fbx' if is_k else 'FBX/Riko_optimized.fbx'))
    files={p.name.lower():p for p in root.rglob('*') if p.suffix.lower() in ('.png','.tga')}
    maps={'星目':'颜.png','新規':'髪.png','髪s+':'髪.png','alpha':'体.png','腿':'黑丝.png',
          'riko_eyel':'riko_eyel.tga','riko_eyer':'riko_eyer.tga','riko_eyebase':'riko_eyeline.png',
          'cheek':'cheek.tga','bikini':'bikini5.png','riko_tech':None}
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    materials=set()
    for obj in bpy.context.scene.objects:
        if obj.type!='MESH':continue
        print('mesh',obj.name,obj.parent_type,obj.parent_bone)
        obj.select_set(True)
        materials.update(obj.data.materials)
        if obj.data.shape_keys:
            for key in list(obj.data.shape_keys.key_blocks):
                key.value=0
                if is_k and key!=obj.data.shape_keys.reference_key and key.name not in ('まばたき','笑い','にこり','口角上げ','悲しむ','怒り','あ'):
                    obj.shape_key_remove(key)
            print('shapes',obj.name,list(obj.data.shape_keys.key_blocks.keys())[:12])
    for m in sorted(materials,key=lambda m:m.name):
        key=m.name.lower()
        name=maps.get(key,key+'.png')
        texture(m,files[name] if name else None,2048 if key in ('riko_cloth','alpha','新規','髪s+') else 1024)
    return rig
def unpack(path):
    data=path.read_bytes()
    n,=struct.unpack_from('<I',data,12)
    return json.loads(data[20:20+n]),bytearray(data[28+n:])
def pack(path,g,b):
    g['buffers'][0]['byteLength']=len(b)
    data=json.dumps(g,ensure_ascii=False,separators=(',',':')).encode()
    data+=b' '*(-len(data)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(data)+len(b),len(data),b'JSON')+data+struct.pack('<I4s',len(b),b'BIN\x00')+b)

def animations(rig,path,is_k):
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
    mapping={'Hips':'Root_M','Spine':'Spine1_M','Chest':'Chest_M','Head':'Head_M','Neck':'Neck_M'} if is_k else {n:n for n in ['Root_M','RootPart1_M','Spine1_M','Chest_M','Neck_M','Head_M']}
    align={}
    pos=heads(rig)
    for side,s in [('Left','L'),('Right','R')]:
        for dest,bone_name in [('shoulder','Scapula'),('arm','Shoulder'),('elbow','Elbow'),('wrist','Wrist'),('leg','Hip'),('knee','Knee'),('ankle','Ankle'),('toe','Toes')]:
            key=bone_name+'_'+s
            mapping[side+' '+dest if is_k else key]=key
        for digit in ['Thumb','MiddleFinger','IndexFinger','PinkyFinger','RingFinger']:
            for j in range(1,4):
                a=(digit if digit!='Thumb' else 'ThumbFinger')+str(j)+'_'+s
                b=digit.replace('Pinky','Little')+str(j-int(digit=='Thumb'))+'_'+s
                mapping[b if is_k else a]=a
        if is_k:
            for bone,nextbone in [('arm','elbow'),('elbow','wrist'),('leg','knee'),('knee','ankle')]:
                n,t=side+' '+bone,side+' '+nextbone
                align[n]=(pos[t]-pos[n]).rotation_difference(refpos[mapping[t]]-refpos[mapping[n]])
                print('Result',n, list(pos[n]), round(align[n].angle,3))
            for n in list(mapping):
                if n==side+' wrist' or n.endswith('_'+s):align[n]=align[side+' elbow']
    basis=Quaternion((1,0,0),-math.pi/2)
    root='Hips' if is_k else 'Root_M'
    world={i:rotation(i) for i in range(len(nodes))}
    world[None]=Quaternion()
    doc['animations']=[]
    for key,frames in motion.items():
        times=append([(i/(24 if key=='IdleC' else 30),) for i in range(len(frames))],'SCALAR')
        clip=dict(name=key,samplers=[],channels=[])
        doc['animations'].append(clip)
        def channel(i,values,typ):
            out=append(values,'VEC3' if typ=='translation' else 'VEC4')
            clip['channels'].append(dict(sampler=len(clip['samplers']),target=dict(node=i,path=typ)))
            clip['samplers'].append(dict(input=times,output=out,interpolation='LINEAR'))
        changes={}
        for n,source in mapping.items():
            if n not in names or source not in frames[0] or source not in ref:continue
            q=ref[source].inverted()@align.get(n,Quaternion())@basis.inverted()
            changes[names[n]]=[basis@Quaternion(f[source])@q for f in frames]
        for i,sequence in changes.items():
            p=parent.get(i)
            ancestor=p
            while ancestor is not None and ancestor not in changes:ancestor=parent.get(ancestor)
            track=[]
            last=None
            for j,delta in enumerate(sequence):
                rotation_parent=changes[ancestor][j]@world[p] if ancestor is not None else world[p]
                value=rotation_parent.inverted()@delta@world[i]
                value.normalize()
                if last and value.dot(last)<0:value.negate()
                track.append((value.x,value.y,value.z,value.w))
                last=value
            channel(i,track,'rotation')
        i=names[root]
        base=Vector(nodes[i]['translation'])
        p=parent[i]
        inv=world[p].inverted()@basis
        size=pos[root].z/refpos['Root_M'].z
        scale=nodes[p].get('scale',[1])[0]
        channel(i,[base+(inv@(Vector(f['offset'])-refpos['Root_M']))*(size/scale) for f in frames],'translation')
    assert len(changes)>=45, len(changes)
    pack(path,doc,blob)
    print('Result',path.name,len(changes),len(doc['animations']),path.stat().st_size)
for k in (False,True):
    rig=prepare(k)
    if not k:
        ref=bind(rig)
        refpos=heads(rig)
    file=folder/('keqing.glb' if k else 'riko.glb')
    bpy.ops.export_scene.gltf(filepath=str(file),export_format='GLB',use_selection=True,export_animations=False,export_skins=True,export_morph=True,export_morph_normal=False,export_yup=True,export_image_format='JPEG',export_jpeg_quality=94)
    animations(rig,file,k)
