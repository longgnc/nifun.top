"""Generate the editable high resolution island and a separate game mesh in Blender 5.
blender -b --factory-startup -P tools/festival/cliff.py -- <output directory>
"""
import bpy, bmesh, sys, math, json
import numpy as np
from pathlib import Path
from math import sin,cos,pi
from mathutils import Vector

folder=Path(sys.argv[-1]).resolve()
folder.mkdir(exist_ok=True,parents=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system="METRIC"
scene.render.fps=30
scene.frame_end=3307
base=bpy.data.collections.new("Cloudgate")
scene.collection.children.link(base)
m=bpy.data.materials.new("Weathered slate")
m.diffuse_color=(.24,.31,.28,1)
m.use_nodes=True
nodes=m.node_tree.nodes
links=m.node_tree.links
bs=nodes.get("Principled BSDF")
bs.inputs["Roughness"].default_value=.84
tex=nodes.new('ShaderNodeTexNoise')
tex.inputs['Scale'].default_value=7
tex.inputs['Detail'].default_value=7
ramp=nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position=.29
ramp.color_ramp.elements[0].color=(.014,.034,.046,1)
ramp.color_ramp.elements[1].position=.76
ramp.color_ramp.elements[1].color=(.39,.345,.23,1)
links.new(tex.outputs['Fac'],ramp.inputs[0])
links.new(ramp.outputs[0],bs.inputs["Base Color"])
bump=nodes.new("ShaderNodeBump")
bump.inputs["Distance"].default_value=.11
links.new(tex.outputs['Fac'],bump.inputs['Height'])
links.new(bump.outputs['Normal'],bs.inputs["Normal"])
def noise(a,h,n,k,rng):
    g=rng.uniform(-1,1,(k+3,n))
    x=a*n
    z=h*k
    i,j=np.floor(x).astype(int),np.floor(z).astype(int)
    t,u=x-i,z-j
    u=u*u*(3-2*u)
    return ((1-t)*g[j,i%n]+t*g[j,(i+1)%n])*(1-u)+u*((1-t)*g[j+1,i%n]+t*g[j+1,(i+1)%n])
def generate(index,N,H):
    rng=np.random.default_rng(8367+index)
    a,h=np.meshgrid(np.arange(N)/N,np.linspace(0,1,H))
    n=lambda f,k:noise(a,h,f,k,rng)
    theta=a*2*pi
    if index==0:
        # Angular erosion channels crossing slanted beds of differing hardness.
        seam=a+.010*n(6,2)+.003*n(19,4)+.00064*n(78,12)
        fault=lambda f,k:noise(seam,h,f,k,rng)
        bed=h+.033*n(4,2)+.011*n(12,3)+.003*n(41,6)
        layers=bed*6.8+.29*np.sin(bed*16)+.15*n(9,3)
        step=layers%1
        rim=np.minimum(h*16,1)*np.minimum((1-h)*12,1)
        flutes=3.1*fault(18,3)+1.94*fault(42,3)+.84*fault(93,5)
        cleft=np.maximum(0,1-6*np.abs(fault(26,2)-.23))**1.4
        ridge=2.8*n(6,3)+flutes-3.6*cleft
        ledge=.68*np.tanh((step-.19)*14)-.49*np.tanh((step-.82)*10)
        strata=.27*np.cos(bed*160)+.14*np.sin(bed*377)
        r=np.interp(h,[0,.055,.17,.29,.32,.5,.56,.69,.82,.96,1],[47.8,49.5,46,42,38,31,25,20,11,5,1.4])
        detail=.23*n(160,37)+.11*n(310,78)
        r+=rim*(ridge+ledge+strata+detail)
        r=np.maximum(1.1,r)
        x,y=r*np.cos(theta)+4*h,r*np.sin(theta)-6*h
        z=-1.92-47*h
    else:
        # Each fracture follows its own oblique split plane, taper and ridgeline.
        u=rng.uniform(.14,.83)
        w=rng.uniform(.65,1.3)
        taper=np.interp(h,[0,.12,u*.47+.28,.82,1],[.29,.84,1,.59,.08])
        s=h+.079*n(3,1)+.02*n(9,2)
        r=taper*(1+.36*n(5,1)+.205*n(11,2)+.084*n(22,4)+.058*np.tanh(4*np.sin(s*rng.uniform(8,18)))+.045*n(44,13))
        x=r*np.cos(theta)+(.5-h)*rng.uniform(-.8,.8)
        y=r*np.sin(theta)*w
        z=(.42-h)*rng.uniform(1.44,2.87)+.25*x-.1*y
    coords=np.stack([x,y,z],-1).reshape(-1,3)
    i=np.arange(N*(H-1))
    right=i//N*N+(i+1)%N
    faces=np.stack([i,i+N,right+N,right],-1).tolist()
    faces.extend([list(range(N)),list(reversed(range(N*(H-1),N*H)))])
    name='Crag%02d'%index if index else 'Cloudroot'
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(coords.tolist(),[],faces)
    mesh.materials.append(m)
    mesh.polygons.foreach_set("use_smooth",np.ones(len(faces),dtype=bool))
    mesh.update()
    obj=bpy.data.objects.new(name,mesh)
    base.objects.link(obj)
    if index:
        a=(index-1)*pi/16
        r=63+5.2*sin(4*a+.2)
        size=(2.05+1.22*u) if index%4==1 else (.48+.93*u)
        obj.location=(r*sin(a),-r*cos(a),-11+5*sin(a*3)+2.5*cos(a*5))
        obj.scale=(size,)*3
        obj.rotation_euler=(.28*sin(index),.28*cos(index*3),a)
    return obj

objects=[generate(0,768,241)]+[generate(i,80,41) for i in range(1,33)]
# The master stays editable. Only the export copy is decimated.
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(folder/'云阙浮岛.blend'),compress=True)
plan={"frames":[1],"objects":{}}
for i,o in enumerate(objects):
    bpy.context.view_layer.objects.active=o
    mod=o.modifiers.new('Screen error','DECIMATE')
    mod.ratio=.174 if not i else (.22 if i%4==1 else .12)
    mod.use_collapse_triangulate=True
    bpy.ops.object.modifier_apply(modifier=mod.name)
    bm=bmesh.new()
    bm.from_mesh(o.data)
    assert all(e.is_manifold for e in bm.edges) and bm.calc_volume(signed=True)>0
    bm.free()
    plan['objects'][o.name]={"topology":"closed","positive_volume":True,"max_triangles":70000 if not i else 1800}
    if not i:plan['objects'][o.name].update(spans_mm=[None,None,47000],tolerance_mm=15)
(folder/'precision-plan.json').write_text(json.dumps(plan),encoding="utf8")
bpy.ops.export_scene.gltf(filepath=str(folder/'Cloudroot.glb'),export_format='GLB',export_materials='NONE',export_texcoords=False,export_normals=False,export_animations=False)
