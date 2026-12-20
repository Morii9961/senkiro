"""Review either version of the exported GLB with the same camera and lighting."""
from math import radians
from pathlib import Path
import subprocess
import tempfile

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
shots = [
    ("near", (17,1.78,25), (-15,10,-27), 20),
    ("reverse", (-19,1.78,17.3), (42,7,33), 22),
    ("gate", (20,1.78,34), (54,4.5,54), 22),
    ("perimeter", (-30,2.1,4), (-132,12,-4), 32),
    ("aerial", (-4,188,26), (0,0,3), 32),
]


def xyz(point):
    x, y, z = point
    return (x, -z, y)


def render(scene, before=False):
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 4
    scene.cycles.max_bounces = 3
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1280, 800
    scene.render.resolution_percentage = 100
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
    for view, eye, aim, lens in (shots[:2] if before else shots):
        if before:
            view = "before-" + view
        cam.location = xyz(eye)
        cam.rotation_euler = (Vector(xyz(aim))-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens = lens
        scene.render.filepath = str(HERE / (view + ".png"))
        bpy.ops.render.render(write_still=True)
    print("PROOFS OK", "before" if before else "R1")


if __name__ == "__main__":
    ref = "815d895e84bfa5b1a866c9ae6779b9870aeec825:packages/rail-3d-assets/assets/glb/v2-hero-shibuya/shibuya.glb"
    with tempfile.TemporaryDirectory(dir=HERE) as temp:
        path = Path(temp) / "before.glb"
        path.write_bytes(subprocess.check_output(["git", "show", ref], cwd=HERE))
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(path))
        render(bpy.context.scene, before=True)
