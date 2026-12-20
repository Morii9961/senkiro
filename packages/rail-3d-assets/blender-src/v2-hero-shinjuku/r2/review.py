"""Fresh-process review of decoded production geometry. Cameras never enter the GLB."""
from math import radians
from pathlib import Path
import sys

import bpy
from mathutils import Vector


def xyz(p):
    x,y,z = p
    return Vector((x,-z,y))


args = sys.argv[sys.argv.index("--")+1:]
out = Path(args[0]).resolve()
preview = "--preview" in args
pkg = Path(__file__).resolve().parents[3]
glb = (out if preview else pkg / "assets/glb/v2-hero-shinjuku") / "shinjuku-hero.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
scene = bpy.context.scene
assert not bpy.data.libraries
assert all(i.packed_file and i.size[0] for i in bpy.data.images if i.source == 'FILE')
assert scene.objects["SJ-08"].location.length == 0
for name in ("atos_window_front","atos_window_back","timing_window_front"):
    mesh = scene.objects[name].data
    assert {tuple(round(t,4) for t in v.uv) for v in mesh.uv_layers.active.data} == {
        (0,0),(1,0),(1,1),(0,1)}
for hand in ("clock_hour","clock_minute","clock_second"):
    obj = scene.objects[hand]
    assert obj.matrix_world.to_quaternion().angle < .0001
    tip = max(obj.data.vertices, key=lambda v: v.co.z).co
    assert tip.z > .09 and abs(tip.x) < .013

# Relative center of the PLATEAU crop in the SJ-08 frame, +Z south.
for obj in scene.objects:
    if obj.type == 'MESH':
        for corner in obj.bound_box:
            x,north,_ = obj.matrix_world @ Vector(corner)
            assert abs(x-3.304) <= 150 and abs(north+99.964) <= 150, obj.name
print("DECODE OK", glb, sum(len(o.data.loop_triangles) for o in scene.objects if o.type=='MESH'))

x0,y0,z0 = (14.915,6.8,213.696)
shots = [
    ("aerial",(-65,71,-49),(-8,1,6),32),
    ("arcade",(-22.8,1.73,17.45),(-26.9,2.39,22.05),22),
    ("inside",(-25.08,1.64,24.51),(-23.72,2.17,32.15),19),
    ("platform",(x0-1.18,y0+1.19,z0+13.55),(x0-1.18,y0+2.81,z0+10.1),29),
    ("west",(-55,1.7,-4),(-15,4,0),28),
    ("walk",(11,1.72,-17.4),(-15,1.65,-17.7),23),
    ("near",(-40,2.25,7),(-19,4,16.8),29),
    ("seam",(-11,1.67,20.94),(-19,3.06,22.75),19),
]
scene.render.engine = 'CYCLES'
scene.cycles.samples = 3 if preview else 6
scene.cycles.max_bounces = 3
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1280, 800
scene.render.resolution_percentage = 60 if preview else 100
scene.world = bpy.data.worlds.new("Overcast")
sky = scene.world.node_tree.nodes.get("Background").inputs
sky["Color"].default_value = (.62, .74, .92, 1)
sky["Strength"].default_value = .75
scene.view_settings.look = 'AgX - Medium High Contrast'
scene.view_settings.exposure = .35
bpy.ops.object.light_add(type='SUN', rotation=(radians(38), radians(-25), radians(-28)))
sun = bpy.context.object.data
sun.angle, sun.energy, sun.color = .13, 3.6, (1, .84, .65)
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.clip_end = 1200
for view, eye, aim, lens in shots:
    cam.location = xyz(eye)
    cam.rotation_euler = (Vector(xyz(aim))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(out / (("preview-" if preview else "") + view + ".png"))
    bpy.ops.render.render(write_still=True)
print("PROOFS OK", glb)
