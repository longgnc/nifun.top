"""Run with Blender in background. Metres, front faces +Z after glTF conversion."""
from collections import defaultdict
from pathlib import Path
import math
import random
import bpy
import bmesh
from mathutils import Vector

random.seed(63)
root = Path(__file__).resolve().parents[2]
out = root.parent / 'output' / 'NifunGarden'
out.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
colors = dict(cedar='99532c', larch='bc7944', heart='683520', lacquer='47241c',
              slate='494752', cap='696674', stone='978477', lime='f8ead5',
              screen='ffce87', silk='ffb351', brass='be8441', flax='d5b17f',
              teal='385953', ink='303538', clay='bc5630', reed='84834a')
batches = defaultdict(lambda: ([], []))

def mesh(mat, verts, faces, bevel=0, smooth=False):
    v, f = batches[mat, bevel, smooth]
    k = len(v)
    v.extend((x,-z,y) for x,y,z in verts)
    f.extend(tuple(i+k for i in face) for face in faces)

cube = [(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]
def box(m,x,y,z,w,h,d,b=0):
    mesh(m,[(x+i*w/2,y+j*h/2,z+k*d/2) for k in (-1,1) for j in (-1,1) for i in (-1,1)],cube,b)

def spindle(mat,a,b,profile,n=12):
    a,b=Vector(a),Vector(b)
    axis=(b-a).normalized()
    u=axis.orthogonal().normalized()
    v=axis.cross(u)
    rings=[]
    faces=[]
    for i,(t,r) in enumerate(profile):
        for j in range(n):
            s=j*math.tau/n
            rings.append(a.lerp(b,t)+(u*math.cos(s)+v*math.sin(s))*r)
            if i:
                k=(i-1)*n+j
                l=(i-1)*n+(j+1)%n
                faces.append((k,l,l+n,k+n))
    faces.extend([tuple(reversed(range(n))),tuple(range(len(rings)-n,len(rings)))])
    mesh(mat,rings,faces,0,True)
def rod(m,a,b,r,n=10):
    spindle(m,a,b,[(0,r),(1,r)],n)

# Raised engawa and stone piers
box('stone',0,.04,0,9.6,.38,5.9,.025)
for x in (-4.8,-3,-1.5,0,1.5,3,4.8):
    for z in (-3.55,3.55):
        box('stone',x,.1,z,.32,.36,.32,.022)
        box('heart',x,.32,z,.22,.28,.22,.012)
for z in (-3.62,3.62,-2.96,2.96):
    box('heart',0,.38,z,10,.16,.14,.009)
for i in range(42):
    box(random.choice(['cedar','larch','larch']),0,.49,(i-20.5)*.18,10,.085,.175,.004)
for i in range(3):
    box('stone',.8,.07+i*.14,4.4-i*.29,3.35,.14,.34,.016)

# Interior perimeter, post-and-beam, sliding screens
for x in (-4.78,4.78):
    box('lime',x,1.93,0,.2,2.8,5.86,.008)
    for z in (-2.93,0,2.93):
        box('cedar',x,1.93,z,.245,2.85,.21,.008)
    for y in (.65,2.96):
        box('heart',x,y,0,.24,.14,5.86,.008)
    for i in range(13):
        box('heart',x*1.03,1.9,-2+i*.09,.045,2.5,.045)
for z in (-2.9,2.9):
    for i in (-4.74,-3.16,-1.58,0,3.16,4.74):
        box('cedar',i,1.94,z,.18,2.89,.18,.008)
        box('heart',i,.61,z,.19,.15,.19,.004)
    for y,h,m in ((3.15,.34,'heart'),(2.92,.13,'larch'),(.562,.06,'heart')):
        box(m,0,y,z,9.6,h,.24,.006)
    for i in range(6):
        x=(i-2.5)*1.58
        if z>0 and i in (0,3,4): continue
        if i==5 or (z<0 and i in (2,3)):
            box('lime',x,1.74,z,1.54,2.28,.12)
            continue
        box('screen',x,1.72,z,1.55,2.25,.038)
        for side in (-1,1):
            for j in range(7):
                box('cedar',x,.64+j*.36,z+side*.034,1.56,.026,.03)
            for j in range(5):
                box('cedar',x+(j-2)*.35,1.74,z+side*.042,.032,2.26,.035)
            box('heart',x,1.74,z+side*.05,.065,2.28,.04)
for i in range(6):
    for j in range(3):
        box('reed',(i-2.5)*1.55,.542,(j-1)*1.85,1.55,.02,1.85)
        box('flax',(i-2.5)*1.55,.556,(j-1)*1.85,1.495,.018,1.83,.003)
box('cedar',0,3.31,0,10,.12,6.5)
for z in (-3.32,3.32):
    box('heart',0,3.35,z,11,.23,.18,.01)
    for x in (-4.74,-3.16,0,3.16,4.74):
        box('larch',x,3.04,z,.18,.16,.97,.006)
        box('cedar',x,3.19,z,.56,.14,.65,.007)

# Curved hip roof. Each slope has an independent fascia, battens and overlapping caps.
def roof(x,z):
    t=max(abs(z),abs(x)-1.55)/4.15
    return 5.65-2.8*t+.64*t*t+.18*(abs(x)/5.7)**6*t*t
for flip in (True,False):
    for sign in (-1,1):
        def at(x,t,dy=0):
            a,b=(x,t) if flip else (sign*(t+1.55),x)
            if flip: b*=sign
            return (a,roof(a,b)+dy,b)
        half=5.7 if flip else 4.15
        n=round(half/.106)
        for j in range(8):
            u,v=4.15*j/8,4.15*(j+1)/8
            a=u+(1.55 if flip else 0)
            b=v+(1.55 if flip else 0)
            bottom=[at(-a,u),at(a,u),at(-b,v),at(b,v)]
            mesh('slate',bottom+[(x,y-.155,z) for x,y,z in bottom],cube)
        for i in range(n+1):
            x=half*(2*i/n-1)
            end=max(.005,abs(x)-(1.55 if flip else 0))
            if i==n:continue
            a,b=x,x+2*half/n
            mesh('heart',[at(k,t,d) for d in (-.28,-.12) for t in (4.01,4.14) for k in (a,b)],cube)
            mesh('larch',[at(k,t,d) for d in (-.19,-.15) for t in (4.11,4.16) for k in (a,b)],cube)
            if i==0:continue
            for j in range(8):
                u,v=4.15*j/8,4.15*(j+1)/8
                if v<=end+.001: continue
                rod('cap',at(x,max(u,end),.018),at(x,v+.016,.018),.05,8)
            rod('cap',at(x,4.145,.018),at(x,4.2,.018),.071)
            rod('slate',at(x,4.19,.018),at(x,4.205,.018),.043)
            if i%2:
                rod('larch',at(x,3.04,-.2),at(x,4.08,-.2),.065,6)
for a in (-1,1):
    for b in (-1,1):
        def hip(t):
            x,z=a*(1.55+t),b*t
            return (x,roof(x,z)+.052,z)
        for j in range(16):
            rod('slate',hip(j*.26),hip((j+1)*.26+.028),.115)
            rod('cap',hip(j*.26),hip(j*.26+.028),.125)
rod('slate',(-1.72,5.74,0),(1.72,5.74,0),.15,16)
for i in range(-7,8):
    rod('cap',(i*.24-.02,5.74,0),(i*.24+.02,5.74,0),.165)

# Tea room: tokonoma scroll, writing desk, cushions, ceramics and hanging lamps
box('teal',0,1.9,-2.78,.95,1.84,.055)
box('flax',0,1.93,-2.74,.8,1.53,.03)
rod('clay',(0,2.31,-2.72),(0,2.31,-2.707),.186,40)
for i in range(25):
    h=.07+.27*(.5+.5*math.sin(i*.4))
    box('ink',i*.029-.35,1.35+h/2,-2.711,.03,h,.017)
for y in (1,2.81): rod('heart',(-.55,y,-2.76),(.55,y,-2.76),.033)
for x in (-3.32,3.32):
    for y in (.68,1.18,1.68,2.18,2.68):
        box('heart',x,y,-2.32,2.48,.065,.53,.007)
        if y<2.68:
            for j in range(14):
                h=random.uniform(.21,.395)
                box(random.choice(['teal','clay','flax','ink']),x-1.05+j*.09,y+.032+h/2,-2.31,.081,h,.29)
    for s in (-1,1): box('heart',x+s*1.23,1.65,-2.32,.07,2.22,.54)
for x in (.22,2.74):
    for z in (.3,1.31): box('lacquer',x,.77,z,.11,.42,.11,.01)
    for z in (-.21,1.86):
        box('teal',x*.55+.68,.65,z,.78,.165,.62,.05)
box('cedar',1.48,1,.8,2.85,.125,1.32,.02)
box('flax',1.48,1.068,.8,.67,.01,1.29)
for x,z,r in ((1.43,.74,.136),(1.65,1.03,.063),(1.3,1.12,.063),(1.64,.53,.06)):
    spindle('teal',(x,1.075,z),(x,1.075+1.62*r,z),[(0,r*.6),(.3,r),(.7,r),(.94,r*.78),(1,r*.85)],20)
    rod('brass',(x,1.075+1.62*r,z),(x,1.085+1.62*r,z),r*.87,20)
for x,z in ((1.48,.82),(-3.75,1.8),(3.72,-1)):
    rod('ink',(x,2.55,z),(x,3.26,z),.015)
    spindle('silk',(x,2.13,z),(x,2.61,z),[(0,.112),(.13,.205),(.5,.242),(.87,.205),(1,.112)],24)
    for j,r in enumerate([.112,.21,.235,.243,.235,.21,.112]):
        rod('brass',(x,2.13+.08*j,z),(x,2.143+.08*j,z),r,24)

materials={}
for key,c in colors.items():
    m=bpy.data.materials.new(key)
    m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    rgba=[(v/255)**2.2 for v in bytes.fromhex(c)]+[1]
    p.inputs['Base Color'].default_value=rgba
    m.diffuse_color=rgba
    p.inputs['Roughness'].default_value=.68
    if key in ('silk','screen'):
        p.inputs['Emission Color'].default_value=rgba
        p.inputs['Emission Strength'].default_value=1 if key=='silk' else .25
    materials[key]=m
for (key,b,smooth),(v,f) in batches.items():
    geo=bpy.data.meshes.new(key)
    geo.from_pydata(v,[],f)
    bm=bmesh.new()
    bm.from_mesh(geo)
    bmesh.ops.remove_doubles(bm,verts=list(bm.verts),dist=.00001) if key=='slate' and not smooth else None
    bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    uv=bm.loops.layers.uv.new()
    for face in bm.faces:
        face.smooth=smooth and len(face.verts)==4
        e=max(face.edges,key=lambda edge:edge.calc_length())
        a=(e.verts[0].co-e.verts[1].co).normalized()
        d=a.cross(face.normal)
        for loop in face.loops:
            co=loop.vert.co
            loop[uv].uv=(a.dot(co)/3,d.dot(co)/3)
    bm.to_mesh(geo)
    bm.free()
    geo.materials.append(materials[key])
    obj=bpy.data.objects.new(key,geo)
    bpy.context.collection.objects.link(obj)
    if b:
        mod=obj.modifiers.new('Soft edges','BEVEL')
        mod.width=b
        mod.segments=2
        mod.harden_normals=True
bpy.ops.wm.save_as_mainfile(filepath=str(out/'Study.blend'),compress=True)
target=root/'src/assets/garden/study.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_apply=True,export_yup=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(target))
from math import isfinite
for obj in bpy.context.scene.objects:
    if obj.type=='MESH':
        assert all(isfinite(f) for v in obj.data.vertices for f in v.co)
        assert obj.data.uv_layers and obj.data.materials
print('Reopened GLB:',len(bpy.context.scene.objects),'objects',sum(len(o.data.polygons) for o in bpy.context.scene.objects if o.type=='MESH'),'triangles',target.stat().st_size,'bytes')
