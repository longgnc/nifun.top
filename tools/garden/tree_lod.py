"""Bake small, matching silhouettes for trees outside the close-up radius."""
from pathlib import Path
import bpy

folder = Path(__file__).resolve().parents[2] / "src/assets/garden"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(folder / 'trees.glb'))
for name in ('Acer', 'Pine'):
    trunk = bpy.data.objects[name]
    bpy.context.view_layer.objects.active = trunk
    decimate = trunk.modifiers.new("Distant branches", 'DECIMATE')
    decimate.ratio = .125
    decimate.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=decimate.name)
    assert trunk.data.uv_layers and 8000 < len(trunk.data.polygons) < 16000
    print(name, len(trunk.data.polygons))
bpy.ops.export_scene.gltf(filepath=str(folder / 'branches.glb'), export_format='GLB',
                          export_materials='NONE', export_extras=False, export_yup=True)
