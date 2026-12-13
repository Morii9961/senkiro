"""Photograph decoded GLBs, never the source mesh. Grey includes a pixel-width wire overlay."""
import sys
import tempfile
import os
from math import radians, tan
from pathlib import Path

import bpy
from mathutils import Vector

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from geometry import CONTRACT, ROOT, Mesh, ROOF, DARK, BODY, STEEL, GREEN

OUT = Path(os.getenv("E235_INSPECTION", Path(tempfile.gettempdir())/"senkiro-e235-inspection"))
OUT.mkdir(exist_ok=True)
args = sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else []


def load(key, x=0, number=0):
    scene = bpy.context.scene
    before = set(bpy.data.objects)
    path = ROOT/CONTRACT["outputDir"]/CONTRACT["lodBudgets"][key]["file"]
    bpy.ops.import_scene.gltf(filepath=str(path))
    bpy.context.window.scene = scene
    parts = {o.name.split(".")[0]: o for o in set(bpy.data.objects)-before}
    root = next(o for n, o in parts.items() if n.startswith("e235_"))
    root.location.x = x
    for obj in parts.values():
        if obj.name not in scene.collection.objects:
            scene.collection.objects.link(obj)
    if "side_standard" in parts:
        parts["side_standard"].hide_render = number == 10
        parts["side_car10"].hide_render = number != 10
        parts["side_car10"].parent = root
        parts["side_car10"].location = (0, 0, 0)
        parts["side_car10"].hide_set(False)
        parts["pantograph_main"].hide_render = number not in (3, 6, 9)
        parts["pantograph_reserve"].hide_render = number != 6
        if number == 10 and key == "midLod0":
            for name, obj in parts.items():
                if name.startswith(("door_L1", "door_R1")):
                    obj.location.x -= .69
    for n, obj in parts.items():
        if n.startswith("light_tail"):
            obj.hide_render = True
        if n.startswith("wheelset"):
            assert abs(min(v.co.z for v in obj.data.vertices)+obj.location.z) < .0002
    return parts


def setup(index):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    if any(d.type == "OPTIX" for d in prefs.devices):
        for d in prefs.devices:
            d.use = d.type == "OPTIX"
        scene.cycles.device = "GPU"
    scene.cycles.samples = 8
    scene.cycles.max_bounces = 5
    scene.cycles.use_denoising = True
    scene.render.resolution_x, scene.render.resolution_y = 1920, 1080
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 95
    scene.view_settings.view_transform = "AgX"
    scene.world = bpy.data.worlds.new("Day")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes.get("Background").inputs[0].default_value = (.67, .8, 1, 1)
    bpy.ops.object.light_add(type="SUN")
    sun = bpy.context.object
    sun.data.energy = 2.8
    sun.data.angle = .08
    sun.rotation_euler = Vector((.6909, -.1418, .7089)).to_track_quat("Z", "Y").to_euler()
    bpy.ops.object.light_add(type="AREA", location=(1, -6, 7) if index != 5 else (0, 0, 3.2))
    light = bpy.context.object
    light.data.energy = 950 if index != 5 else 60
    light.data.size = 5 if index != 5 else 1.35
    light.rotation_euler = Vector((0, -6, 5) if index != 5 else (0, -.75, 1)).to_track_quat("Z", "Y").to_euler()
    m = Mesh()
    m.box(ROOF, 0, 0, -.345, 440, 140, .3)
    for s in (-1, 1):
        m.box(STEEL, 0, s*.566, -.08, 320, .065, .16)
        m.box(DARK, 0, s*.566, -.168, 320, .165, .054)
        if s < 0 and index != 5:
            continue
        m.box(BODY, 0, s*9, .435, 270, 5, 1.33)
        for i in range(-22, 23):
            m.box(ROOF, i*6+1, s*8.4, 3, .22, .22, 3.8)
            m.box(BODY, i*6, s*12, 3.25, 5.85, .4, 6.5)
        m.box(DARK, 0, s*8, 4.86, 270, 4, .23)
        m.box(GREEN, 0, s*11.7, 2.6, 270, .08, .18)
    m.emit("inspection_only", None)
    bpy.ops.object.camera_add()
    scene.camera = bpy.context.object
    return scene


def shot(scene, id, pos, target, fov):
    cam = scene.camera
    cam.location = (pos[0], -pos[2], pos[1])
    cam.rotation_euler = (Vector((target[0], -target[2], target[1]))-cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.sensor_fit = "VERTICAL"
    cam.data.lens = cam.data.sensor_height/(2*tan(radians(fov/2)))
    cam.data.clip_start = .08 if id.startswith("V5") else .25
    cam.data.clip_end = 4000 if id.startswith("V5") else 6000
    scene.render.filepath = str(OUT/(id+".jpg"))
    bpy.ops.render.render(write_still=True)
    print("SHOT", id, flush=True)


def grey():
    for mat in bpy.data.materials:
        if not mat.node_tree or "glass" in mat.name:
            continue
        tree = mat.node_tree
        tree.nodes.clear()
        bsdf = tree.nodes.new("ShaderNodeBsdfPrincipled")
        wire = tree.nodes.new("ShaderNodeWireframe")
        wire.use_pixel_size = True
        wire.inputs[0].default_value = .65
        ramp = tree.nodes.new("ShaderNodeValToRGB")
        ramp.color_ramp.elements[0].color = (.5, .5, .5, 1)
        ramp.color_ramp.elements[1].color = (.058, .058, .058, 1)
        tree.links.new(wire.outputs[0], ramp.inputs[0])
        tree.links.new(ramp.outputs[0], bsdf.inputs["Base Color"])
        tree.links.new(bsdf.outputs[0], tree.nodes.new("ShaderNodeOutputMaterial").inputs[0])


if not args or "front" in args:
    scene = setup(2)
    load("leadLod0")
    load("midLod0", -20, 10)
    load("midLod0", -40, 9)
    shot(scene, "front", (54, 2.65, 5.7), (8, 2.12, -.82), 6.6)
    shot(scene, "side", (3.4, 2.15, 30), (1, 1.96, 0), 24)

for index, view in enumerate(CONTRACT["inspectionCameras"], 1):
    code = f"V{index}"
    if args and code not in args:
        continue
    scene = setup(index)
    pos, target, fov = view["positionM"], view["targetM"], view["fovDeg"]
    if index == 1:
        parts = load("midLod0", number=7)
    elif index == 2:
        load("leadLod0")
    elif index == 3:
        load("leadLod0", 20)
        load("midLod0", 0, 10)
        load("midLod0", -20, 9)
    elif index == 4:
        load("consistLod2")
    else:
        load("midLod0", number=7)
        load("cabinBay")
        for mat in bpy.data.materials:
            if "glass_ext" in mat.name:
                tree = mat.node_tree
                tree.nodes.clear()
                tree.links.new(tree.nodes.new("ShaderNodeBsdfTransparent").outputs[0],
                               tree.nodes.new("ShaderNodeOutputMaterial").inputs[0])
    shot(scene, code+"-material", pos, target, fov)
    if index == 1:
        for leaf in ["door_R2_a", "door_R2_b"]:
            parts[leaf].location.x += parts[leaf]["slideX"]
        shot(scene, code+"-open", (2.47, 2.17, 4.64), (2.47, 2.05, 1.475), 48)
        for leaf in ["door_R2_a", "door_R2_b"]:
            parts[leaf].location.x -= parts[leaf]["slideX"]
    if index == 3:
        shot(scene, code+"-joint", (11.7, 3.5, 5.7), (9.6, 2.24, 0), 45)
    if index == 4:
        shot(scene, code+"-full", (12, 38, 226), target, 34)
    if index == 5:
        shot(scene, code+"-bay", (-1.15, 2.63, .62), (.52, 2.14, -.86), 64)
        shot(scene, code+"-right", (0, 2.48, -.42), (0, 2.38, 5), 54)
    grey()
    shot(scene, code+"-grey", pos, target, fov)

    if index == 4:
        scene = setup(index)
        for i in range(11):
            parts = load("leadLod1" if i in (0, 10) else "midLod1", 100-i*20, 11-i)
            if i == 10:
                parts["e235_lead_lod1"].rotation_euler.z = radians(180)
        shot(scene, code+"-lod1", pos, target, fov)
