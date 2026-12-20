"""Read only the production GLB in a fresh Blender process. No model overrides."""
from math import radians
from pathlib import Path
import sys

import bpy
from mathutils import Vector

args = sys.argv[sys.argv.index("--")+1:]
out = Path(args[0])
glb = Path(__file__).resolve().parents[2] / "assets/glb/v2-hero-shibuya/shibuya-hero.glb"
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
scene = bpy.context.scene
assert not bpy.data.libraries
assert all(i.packed_file and i.size[0] for i in bpy.data.images if i.source == 'FILE')
scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'OPTIX'
prefs.refresh_devices()
if any(d.type == 'OPTIX' for d in prefs.devices):
    for d in prefs.devices:
        d.use = d.type == 'OPTIX'
    scene.cycles.device = 'GPU'
scene.cycles.samples = 8
scene.render.use_persistent_data = True
scene.cycles.max_bounces = 5
scene.cycles.use_denoising = True
scene.render.resolution_x, scene.render.resolution_y = 1600,1000
scene.render.resolution_percentage = 100
scene.world = bpy.data.worlds.new("Sky")
sky = scene.world.node_tree.nodes.get("Background").inputs
scene.view_settings.look = 'AgX - Medium High Contrast'
bpy.ops.object.light_add(type='SUN', rotation=(radians(39),radians(24),radians(-27)))
sun = bpy.context.object.data
sun.angle, sun.color = .075,(1,.86,.7)
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.clip_end = 1200


def xyz(p):
    x,y,z = p
    return Vector((x,-z,y))


for view,eye,aim,lens in [
    ("near", (15,1.78,21), (-10,13,-25), 19),
    ("reverse", (-19,1.78,17.3), (42,7,33), 22),
    ("gate", (63.6,1.68,52.7), (67,1.88,59.6), 17),
    ("perimeter", (-61,2.1,2), (-132,21,-4), 28),
    ("aerial", (-4,134,26), (0,0,3), 33),
    ("dusk_night", (6,2.3,22), (-4,13,-26), 21),
    ("hachiko", (15.5,1.55,50.3), (11.79,1.35,51.27), 30),
    ("entrance", (28,1.7,44), (46,4.87,51), 31),
    ("yamanote", (46,13,-2), (60,9.3,8), 26),
    ("ginza", (113,22,62), (129,15,77), 31),
    ("magnet", (9,1.8,20), (33,14,-10), 18),
    ("signal", (23,3,19), (19,4,16), 32),
]:
    if args[1:] and view not in args[1:]:
        continue
    night = view == "dusk_night"
    sky["Color"].default_value = (.12,.21,.48,1) if night else (.58,.76,1,1)
    sky["Strength"].default_value = .18 if night else .75
    sun.energy = 0 if night else 3.45
    scene.view_settings.exposure = .64 if night else (1.25 if view in ("gate","ginza") else .28)
    cam.location = xyz(eye)
    cam.rotation_euler = (xyz(aim)-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(out / (view + ".png"))
    bpy.ops.render.render(write_still=True)
    print("READBACK",view,flush=True)
