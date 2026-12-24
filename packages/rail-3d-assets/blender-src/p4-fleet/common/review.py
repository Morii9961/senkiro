"""Cycles plates of the exported GLBs, driven by shots.json in the series folder.

blender -b --factory-startup --python-exit-code 1 -P common/review.py -- \
    --series ../e235-1000 --glb <pack> --out <folder> [--samples 40] [--scale 1] [--only 01-front ...]

A shot: {"cars": {"lead": 0}, "eye": [...], "look": [...], "lens": 41, "size": [1600, 1000],
"doors": 0..1, "ends": 0..1 (gangway doors), "hide": ["node"], "light": "day|cabin"}. cars maps a key to its X offset.
"""
import argparse
import json
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
from build import load_spec  # noqa: E402


def point(obj, eye, look):
    obj.location = (eye[0], -eye[2], eye[1])
    obj.rotation_euler = (Vector((look[0], -look[2], look[1])) - obj.location).to_track_quat("-Z", "Y").to_euler()


def studio(cars, files, samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    for key, offset in cars.items():
        before = set(sc.objects)
        bpy.ops.import_scene.gltf(filepath=str(files[key]))
        for o in set(sc.objects) - before:
            o["car"] = key
            if o.parent is None:
                o.location.x += offset
            o["restX"], o["restY"] = o.location.x, o.location.y
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for dev in prefs.devices:
        dev.use = dev.type == "OPTIX"
    if any(d.use for d in prefs.devices):
        sc.cycles.device = "GPU"
    sc.cycles.samples = samples
    sc.render.use_persistent_data = True
    sc.cycles.use_adaptive_sampling = False
    sc.cycles.max_bounces = 8
    sc.cycles.use_denoising = True
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    # Physical sky and long strip sources live only in this readback scene, so
    # the imported PBR materials stay untouched.
    sc.world = bpy.data.worlds.new("clear_day")
    sc.world.use_nodes = True
    tree = sc.world.node_tree
    bg = tree.nodes.get("Background")
    sky = tree.nodes.new("ShaderNodeTexSky")
    sky.sky_type = "MULTIPLE_SCATTERING"
    sky.sun_elevation, sky.sun_rotation, sky.sun_size, sky.sun_intensity = .61, 2.28, .056, .48
    tree.links.new(sky.outputs[0], bg.inputs[0])
    bg.inputs[1].default_value = .022
    bpy.ops.mesh.primitive_plane_add(size=420, location=(0, 0, -.015))
    ground = bpy.context.object
    ground.name = "review_ground"
    grey = bpy.data.materials.new("asphalt")
    grey.use_nodes = True
    pavement = grey.node_tree.nodes.get("Principled BSDF").inputs
    pavement["Base Color"].default_value = (.077, .085, .093, 1)
    pavement["Roughness"].default_value = .84
    ground.data.materials.append(grey)
    span = max(1, len(cars))
    middle = sum(cars.values()) / span
    for p, q, size, width, power, c in [
            ((middle, 4.25, 10), (middle, 2, 0), 36 * span, .63, 1340 * span, (1, .94, .86)),
            ((middle, 5.6, -9), (middle, 2, 0), 32 * span, 1.3, 1880 * span, (.81, .91, 1)),
            ((14, 5, -4), (8, 2, 0), 5, 3, 520, (1, .95, .86))]:
        bpy.ops.object.light_add(type="AREA")
        light = bpy.context.object
        point(light, p, q)
        light.data.shape = "RECTANGLE"
        light.data.energy, light.data.size, light.data.size_y, light.data.color = power, size, width, c
    bpy.ops.object.camera_add()
    sc.camera = bpy.context.object
    sc.camera.data.clip_start = .017
    return sc


if __name__ == "__main__":
    assert bpy.app.version == (5, 3, 1)
    ap = argparse.ArgumentParser()
    ap.add_argument("--series", type=Path, required=True)
    ap.add_argument("--glb", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--samples", type=int, default=40)
    ap.add_argument("--scale", type=float, default=1)
    ap.add_argument("--only", nargs="*")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    series = args.series.resolve()
    files = {k: args.glb.resolve() / c["file"] for k, c in load_spec(series)["cars"].items()}
    shots = json.loads((series / "shots.json").read_text("utf-8"))
    args.out.mkdir(parents=True, exist_ok=True)
    scene, loaded = None, None
    # Group by content, so each GLB set is imported once.
    order = sorted(shots.items(), key=lambda kv: (json.dumps(kv[1]["cars"], sort_keys=True), kv[0]))
    for name, shot in order:
        if args.only and not any(name.startswith(p) for p in args.only):
            continue
        if shot["cars"] != loaded:
            scene, loaded = studio(shot["cars"], files, args.samples), shot["cars"]
        for o in scene.objects:
            if "strokeX" in o:
                o.location.x = o["restX"] + o["strokeX"] * shot.get("doors", 0)
            if o.name.startswith("gangway_door"):
                o.location.y = o["restY"] - o["slideZ"] * shot.get("ends", 0)
            if o.type == "MESH":
                o.hide_render = any(o.name.startswith(h) for h in shot.get("hide", []))
        # A car at the rear end of the train: white lamps out, red lamps lit.
        for m in bpy.data.materials:
            if m.name.startswith(("mat_v3_head", "mat_v3_tail")) and m.node_tree:
                bs = m.node_tree.nodes.get("Principled BSDF").inputs
                if "runningStrength" not in m:
                    m["runningStrength"], m["runningColor"] = bs["Emission Strength"].default_value, list(bs["Emission Color"].default_value)
                lit = m.name.startswith("mat_v3_tail")
                rear = shot.get("rear", False)
                bs["Emission Color"].default_value = (1, .012, .015, 1) if lit and rear else m["runningColor"]
                if lit:
                    if "runningBase" not in m:
                        m["runningBase"] = list(bs["Base Color"].default_value)
                    bs["Base Color"].default_value = (.10, .002, .004, 1) if rear else m["runningBase"]
                bs["Emission Strength"].default_value = (1.1 if lit else 0) if rear else m["runningStrength"]
        if "cab_master_controller" in bpy.data.objects:
            bpy.data.objects["cab_master_controller"].rotation_euler.y = shot.get("controller", 0)
        point(scene.camera, shot["eye"], shot["look"])
        scene.camera.data.lens = shot["lens"]
        w, h = shot.get("size", [1600, 1000])
        scene.render.resolution_x, scene.render.resolution_y = round(w * args.scale), round(h * args.scale)
        scene.view_settings.exposure = shot.get("exposure", 0)
        scene.render.filepath = str(args.out.resolve() / (name + ".png"))
        print("REVIEW", name, scene.cycles.samples, scene.cycles.device, flush=True)
        bpy.ops.render.render(write_still=True)
