"""Blender 5.3, launched at the site root. Source files are always read-only."""
import bpy,sys,math,re,json
from pathlib import Path
from mathutils import Vector, Matrix
import numpy as np
sys.path.insert(0,str(Path(__file__).parent))
import pmx
root=Path('C:/Users/longfh/Downloads/角色和坐骑')
tmp=Path('../tmp/courtyard').resolve()
def mat(m,im=None,alpha=False,res=1024):
 m.use_nodes=True
 n=m.node_tree.nodes
 n.clear()
 p=n.new('ShaderNodeBsdfPrincipled')
 link=m.node_tree.links.new
 link(p.outputs[0],n.new('ShaderNodeOutputMaterial').inputs[0])
 if not im:
  p.inputs['Base Color'].default_value=(.052,.029,.02,1)
  return
 im.colorspace_settings.name='sRGB'
 w,h=im.size
 if max(w,h)>res:im.scale(round(w*res/max(w,h)),round(h*res/max(w,h)))
 tex=n.new('ShaderNodeTexImage');tex.image=im
 link(tex.outputs[0],p.inputs['Base Color'])
 if alpha:
  link(tex.outputs[1],p.inputs['Alpha'])
  m.surface_render_method='DITHERED'
def pmxrig():
 path=next(root.rglob('*.pmx'))
 verts,faces,uv,weights,mats,bones=pmx.load(path)
 sc=bpy.context.scene
 mesh=bpy.data.meshes.new('Cartethyia')
 ob=bpy.data.objects.new('Cartethyia',mesh);sc.collection.objects.link(ob)
 mesh.from_pydata(verts,[],faces)
 mesh.uv_layers.new()
 mesh.uv_layers.active.data.foreach_set('uv',np.float32(uv)[np.int32(faces).flatten()].ravel())
 mi=[]
 used={}
 for name,tex,a,count in mats:
  key=Path(tex).name
  if key not in used:
   used[key]=len(used)
   m=bpy.data.materials.new(key.split('.')[0])
   im=bpy.data.images.load(str(path.parent/tex))
   mat(m,im,any(x in key for x in ['Alpha','Hi','face+','xing','bqb']))
   mesh.materials.append(m)
  mi.extend([used[key]]*count)
 mesh.polygons.foreach_set('material_index',np.array(mi,dtype='i'))
 mesh.polygons.foreach_set('use_smooth',np.ones(len(faces),dtype=bool))
 mesh.update()
 arm=bpy.data.armatures.new('CartethyiaRig')
 rig=bpy.data.objects.new('CartethyiaRig',arm)
 sc.collection.objects.link(rig)
 bpy.context.view_layer.objects.active=rig
 bpy.ops.object.mode_set(mode='EDIT')
 names={17:'Pelvis',19:'Spine',21:'Spine1',22:'Neck',23:'Head'}
 for side,off,leg in [('R ',0,785),('L ',40,789)]:
  for i,key in zip([32+off,34+off,39+off,44+off,57+off,leg,leg+1,leg+2,leg+3],['Clavicle','UpperArm','Forearm','Hand','Finger2','Thigh','Calf','Foot','Toe0']):names[i]=side+key
 bind=[]
 for i,(n,parent,pos) in enumerate(bones):
  tag=('Bip01 '+names[i]) if i in names else ('CloudLock' if 'hair' in n.lower() and 'pin' not in n.lower() else 'Skirt' if 'skirt' in n.lower() else 'K')+str(i)
  b=arm.edit_bones.new(tag)
  b.head=pos;b.tail=b.head+Vector((0,0,.06))
  bind.append(b)
 for i,(n,parent,pos) in enumerate(bones):
  if i in (19,785,789):parent=17
  if parent>=0:bind[i].parent=bind[parent]
 bn=[b.name for b in bind]
 bpy.ops.object.mode_set(mode='OBJECT')
 groups=[ob.vertex_groups.new(name=n)for n in bn]
 for i,row in enumerate(weights):
  for j,w in row:groups[j].add([i],w,'REPLACE')
 ob.modifiers.new('Skin','ARMATURE').object=rig
 ob.parent=rig
 rig.scale*=.083
 return rig
def actor(k):
 bpy.ops.wm.read_factory_settings(use_empty=True)
 w=k=='wukong'
 if k=='cart':rig=pmxrig()
 else:
  if w:bpy.ops.wm.open_mainfile(filepath=str(next(root.rglob('*.blend'))),load_ui=False,use_scripts=False)
  else:bpy.ops.import_scene.fbx(filepath=str(next(root.rglob('E3D-Anna.FBX' if k=='anna' else 'MB109.FBX'))),use_image_search=False)
  sc=bpy.context.scene
  rig=max((o for o in sc.objects if o.type=='ARMATURE'),key=lambda o:len(o.data.bones))
  rig.animation_data_clear()
  rig.data.pose_position='REST'
  if k!='anna':
   mapping={'pelvis':'Pelvis','spine_01':'Spine','spine_03':'Spine1','neck_01':'Neck','head':'Head'}
   for side in 'lr':
    for n,v in zip(['clavicle','upperarm','lowerarm','hand','middle_01','thigh','calf','foot','ball'],['Clavicle','UpperArm','Forearm','Hand','Finger2','Thigh','Calf','Foot','Toe0']):
     mapping[n+'_'+side]=side.upper()+' '+v
   for b in list(rig.data.bones):
    key=b.name.split(':')[-1].lower()
    if key in mapping:
     if ':' in b.name and ('thigh' in key or 'calf' in key) and 'foot_' not in b.name:continue
     if ':' in b.name and key in ['neck_01','head'] and 'head_' not in b.name:continue
     b.name='Bip01 '+mapping[key]
   bpy.context.view_layer.objects.active=rig
   bpy.ops.object.mode_set(mode='EDIT')
   ed=rig.data.edit_bones
   for side in 'LR':
    foot=ed['Bip01 '+side+' Foot']
    if not ed.get('Bip01 '+side+' Toe0'):
     b=ed.new('Bip01 '+side+' Toe0');b.parent=foot;b.head=foot.head+Vector((.19,0,-.09)if w else (.55,0,-.27));b.tail=b.head+Vector((.05,0,0))
    if not ed.get('Bip01 '+side+' Finger2'):
     hand=ed['Bip01 '+side+' Hand'];b=ed.new('Bip01 '+side+' Finger2');b.parent=hand;b.head=hand.head+Vector((0,0,-.12));b.tail=b.head+Vector((0,0,-.05))
   bpy.ops.object.mode_set(mode='OBJECT')
  for b in rig.pose.bones:
   b.matrix_basis=Matrix.Identity(4)
   for c in list(b.constraints):b.constraints.remove(c)
  bpy.context.view_layer.update()
  mats=set()
  for o in list(sc.objects):
   if o==rig:continue
   if o.type!='MESH' or o.name=='Plane' or 'DaSheng.mo' in o.name:
    bpy.data.objects.remove(o,do_unlink=True);continue
   if w:
    if o.name.startswith('SM_'):
     mw=o.matrix_world.copy()
     o.parent=rig;o.parent_type='OBJECT';o.matrix_world=mw
     g=o.vertex_groups.new(name='Bip01 Head');g.add(range(len(o.data.vertices)),1,'REPLACE')
     o.modifiers.new('Skin','ARMATURE').object=rig
    for g in list(o.vertex_groups):
     end=g.name.split(':')[-1]
     if ':' not in g.name or end not in mapping:continue
     dest='Bip01 '+mapping[end]
     group=o.vertex_groups.get(dest)
     if not group:g.name=dest
     else:
      for v in o.data.vertices:
       for item in v.groups:
        if item.group==g.index:group.add([v.index],item.weight,'ADD');break
      o.vertex_groups.remove(g)
    bpy.context.view_layer.objects.active=o
    for mod in o.modifiers:mod.show_viewport=False
    dec=o.modifiers.new('Web','DECIMATE');dec.ratio=.063 if o.name.startswith('SM_') else .18 if 'body_' in o.name else .28
    bpy.ops.object.modifier_move_to_index(modifier=dec.name,index=0)
    bpy.ops.object.modifier_apply(modifier=dec.name)
    for mod in o.modifiers:mod.show_viewport=True
   mats.update(o.data.materials)
  for m in mats:
   if not m:continue
   imgs=[n.image for n in m.node_tree.nodes if n.type=='TEX_IMAGE' and n.image] if m.node_tree else []
   im=next((i for i in imgs if '_d.' in i.name.lower()),imgs[0] if imgs else None)
   if k=='queen':
    im=bpy.data.images.load(str(next(root.rglob('MB109_Shield_B_1.png' if m.name in ('MB109_Water_MI','Material #559') else 'MB109_B_1.png'))),check_existing=True)
   mat(m,im,m.name in ['hair2','Material #59','Material #60'] or 'touguanmao' in m.name,768 if w else 1024)
  rig.data.pose_position='POSE'
  if k!='anna':
   transform=Matrix.Rotation(-math.pi/2,4,'Z')@Matrix.Scale(.78 if w else .249,4)
   for o in sc.objects:
    if not o.parent:o.matrix_world=transform@o.matrix_world
 bpy.context.view_layer.update()
 print('OUT',k,[(b.name,tuple(round(x,3) for x in rig.matrix_world@b.head_local))for b in rig.data.bones if b.name in ['Bip01 Head','Bip01 Pelvis','Bip01 L Foot','Bip01 L Hand']],flush=True)
 bpy.ops.export_scene.gltf(filepath=str(tmp/(k+'-bind.glb')),export_format='GLB',export_animations=False,export_image_format='AUTO',export_jpeg_quality=88,export_def_bones=False,export_morph=False,export_yup=True)
for k in sys.argv[sys.argv.index('--')+1:]:actor(k)
