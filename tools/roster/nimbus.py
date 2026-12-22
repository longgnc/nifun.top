"""Editable density lobes in Blender and a lightweight WebGL volume carrier."""
import bpy, json, shutil
from pathlib import Path

bpy.ops.wm.read_factory_settings(use_empty=True)
sc=bpy.context.scene
# Local game coordinates. +Z is forward, +Y is up, boots at Y=0.
lobes=[
 (0,-.32,.02,.88,.54,1.13),(-.29,-.24,.56,.54,.46,.66),
 (.28,-.21,.52,.54,.53,.54),(.05,-.29,.93,.41,.33,.38),
 (-.58,-.24,.14,.42,.48,.50),(.57,-.29,-.05,.52,.4,.54),
 (.64,-.41,.37,.29,.29,.36),(-.67,-.48,-.25,.42,.32,.47),
 (-.30,-.50,.44,.45,.40,.6),(.32,-.56,.15,.46,.36,.55),
 (-.16,-.31,-.69,.68,.54,.69),(.45,-.16,-.5,.33,.39,.43),
 (-.48,-.2,-.47,.39,.46,.43),(.16,-.48,-.96,.46,.38,.48),
 (-.22,-.38,-1.17,.36,.32,.47),(.07,-.45,-1.44,.31,.23,.42)]
data=bpy.data.metaballs.new('Cumulus')
data.resolution=.042
data.render_resolution=.028
data.threshold=.55
o=bpy.data.objects.new('Nimbus',data)
sc.collection.objects.link(o)
for x,y,z,w,h,d in lobes:
 e=data.elements.new()
 e.type='ELLIPSOID'
 e.co=x,-z,y
 e.radius=1.34
 e.size_x,e.size_y,e.size_z=w,d,h
o['cloudLobes']=json.dumps(lobes,separators=(',',':'))
m=bpy.data.materials.new('积云 · 多重散射')
m.use_nodes=True
nt=m.node_tree
nt.nodes.clear()
def node(t,x,y):
 n=nt.nodes.new(t);n.location=x,y;return n
out=node('ShaderNodeOutputMaterial',660,0)
vol=node('ShaderNodeVolumePrincipled',360,0)
vol.inputs['Color'].default_value=(.86,.92,1,1)
vol.inputs['Anisotropy'].default_value=.28
tex=node('ShaderNodeTexNoise',-250,0)
tex.noise_dimensions='4D'
tex.inputs['Scale'].default_value=3.6
tex.inputs['Detail'].default_value=5.
tex.inputs['W'].driver_add('default_value').driver.expression='frame/135'
ramp=node('ShaderNodeMapRange',80,0)
for k,v in [('From Min',.32),('From Max',.72),('To Min',0),('To Max',8)]:ramp.inputs[k].default_value=v
nt.links.new(tex.outputs['Fac'],ramp.inputs[0])
nt.links.new(ramp.outputs[0],vol.inputs['Density'])
nt.links.new(vol.outputs[0],out.inputs['Volume'])
data.materials.append(m)
sc.world=bpy.data.worlds.new('天光')
sc.world.color=(.46,.57,.74)
bpy.ops.object.light_add(type='SUN',location=(0,0,5),rotation=(.43,-.63,0))
bpy.context.object.data.energy=4
sc.render.engine='CYCLES'
bpy.ops.object.select_all(action='DESELECT')
bpy.context.view_layer.objects.active=o
o.select_set(True)
dst=Path('蓬莱骑乘资产/02_坐骑与武器/筋斗云').resolve()
dst.mkdir(parents=True,exist_ok=True)
bpy.context.preferences.filepaths.save_version=0
web=Path('public/assets/avatars/nimbus.glb').resolve()
bpy.ops.wm.save_as_mainfile(filepath=str(dst/'筋斗云.blend'),compress=True)
bpy.ops.object.convert(target='MESH')
o=bpy.context.object
o['cloudLobes']=json.dumps(lobes,separators=(',',':'))
o.data.materials.clear()
mat=bpy.data.materials.new('Cloud proxy')
mat.diffuse_color=(.8,.87,1,.15)
o.data.materials.append(mat)
dec=o.modifiers.new('Web','DECIMATE');dec.ratio=.14
bpy.ops.export_scene.gltf(filepath=str(web),use_selection=True,export_extras=True,export_animations=False,export_apply=True)
shutil.copyfile(web,dst/'筋斗云-网页.glb')
