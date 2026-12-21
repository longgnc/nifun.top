"""Make two woody armatures with continuous ring sweeps and attachment data for live foliage."""
import bpy, math, random
from mathutils import Vector as V
from pathlib import Path
from math import cos,sin,pi
root=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bark=bpy.data.materials.new('Bark')
shader=bark.node_tree.nodes.get('Principled BSDF')
image=bpy.data.images.load(str(root/'src/assets/garden/bark.webp'))
image.pack()
texture=bark.node_tree.nodes.new('ShaderNodeTexImage')
texture.image=image
bark.node_tree.links.new(texture.outputs['Color'],shader.inputs['Base Color'])
bump=bark.node_tree.nodes.new('ShaderNodeBump')
bump.inputs['Distance'].default_value=.036
bark.node_tree.links.new(texture.outputs['Color'],bump.inputs['Height'])
bark.node_tree.links.new(bump.outputs['Normal'],shader.inputs['Normal'])
def build(name,pine):
    random.seed(1235+pine)
    rnd=random.uniform
    points,faces,coords,sprays=[],[],[],[]
    def sweep(centers,radii,sides,flute=0):
        start=len(points)
        length=0
        phase=rnd(0,pi*2)
        for j,(c,r) in enumerate(zip(centers,radii)):
            direction=(centers[min(len(centers)-1,j+1)]-centers[max(0,j-1)]).normalized()
            if not j:
                u=direction.orthogonal().normalized()
            else:
                length+=(c-centers[j-1]).length
                u=(u-u.dot(direction)*direction).normalized()
            v=direction.cross(u)
            for k in range(sides+1):
                t=k*2*pi/sides
                w=t+.088*sin(length*1.5+phase)+length*.08
                factor=1+.045*sin(w*5+phase)+.026*cos(w*9)+.016*cos(w*17-length)+.011*cos(w*39)
                if flute:
                    factor+=.42*max(0,cos(w*7))**3*math.exp(-max(0,c.z)*2.8)
                points.append(c+(cos(t)*u+sin(t)*v)*r*factor)
                coords.append((k/sides*max(.045,radii[0]*2.8)+phase,length*.32))
                if j and k:
                    i=len(points)-1
                    faces.append((i-sides-2,i-sides-1,i,i-1))
        faces.append(tuple(reversed(range(start,start+sides))))
        faces.append(tuple(range(len(points)-sides-1,len(points)-1)))
    def trunk(q):
        return V((.29*sin(q*8.2)+q*.43,.18*sin(q*12-1)+.12,q*6.9))
    ts=[i/100 for i in range(-4,101)]
    sweep([trunk(q) for q in ts],[.021+.315*(1-q)**1.13+.19*math.exp(-max(q,0)*32) for q in ts],68,1)
    def axis(a):
        return V((cos(a),sin(a),0))
    up=V((0,0,1))
    for j in range(9):
        a=j*2.4
        d=rnd(.66,1.31)
        ts=[k/16 for k in range(17)]
        sweep([trunk(0)+axis(a+.17*sin(t*6))*d*t+up*(.43*math.exp(-t*5)-t*.19) for t in ts],
              [.205*(1-t)**1.48+.019 for t in ts],16)
    def branch(origin,a,span,lift,r,level):
        n=[16,9,6,4][level]
        bend=rnd(-.47,.47)
        wav=rnd(.03,.12)
        line=[]
        widths=[]
        for k in range(n+1):
            t=k/n
            p=origin+axis(a+bend*t+wav*sin(t*pi*2.1))*span*t
            p+=up*(lift*t+span*(.12*sin(t*5.4)+.045*sin(t*9)))
            line.append(p)
            widths.append(r*(1-.94*t)**1.14+.002)
        sweep(line,widths,[14,8,5,4][level])
        if level==3:
            for k in (2,4):
                p=line[k]
                sprays.extend([round(p.x,4),round(p.z,4),round(-p.y,4),round(a+bend,4)])
        else:
            for j in range([5,3,3][level]):
                k=round(n*(.31+.68*j/([5,3,3][level]-1)))
                fork=(1 if j%2 else -1)*rnd(.48,1.36)
                branch(line[k],a+bend+fork,span*rnd(.36,.65),rnd(.04,.51)*(.81**level),
                       widths[k]*.64+.003,level+1)
    for i in range(19):
        q=.21+.74*i/19+rnd(-.014,.014)
        length=(1.18 if pine else 1.41)*rnd(.86,1.38)*(1.28-q*.9)
        branch(trunk(q),i*2.399+rnd(-.34,.34),length,rnd(.7,1.66)*(1.06-q*.4)*(.61 if pine else 1),
               .114*(1-q)+.043,0)
    mesh=bpy.data.meshes.new(name)
    mesh.from_pydata(points,[],faces)
    uv=mesh.uv_layers.new()
    for loop in mesh.loops: uv.data[loop.index].uv=coords[loop.vertex_index]
    for poly in mesh.polygons: poly.use_smooth=True
    mesh.materials.append(bark)
    obj=bpy.data.objects.new(name,mesh)
    bpy.context.collection.objects.link(obj)
    obj['tips']=sprays
    print('Built',name,len(points),len(faces),len(sprays)//4)
    return obj
a,b=build('Acer',False),build('Pine',True)
b.location.x=8
bpy.ops.wm.save_as_mainfile(filepath=str(root.parent/'output/NifunGarden/Trees.blend'),compress=True)
b.location.x=0
target=root/'src/assets/garden/trees.glb'
bpy.ops.export_scene.gltf(filepath=str(target),export_format='GLB',export_materials='NONE',export_extras=True,export_yup=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(target))
for n in ('Acer','Pine'):
    o=bpy.data.objects[n]
    assert len(o['tips'])==6840 and o.data.uv_layers
print('Verified tips and UVs',target.stat().st_size)
