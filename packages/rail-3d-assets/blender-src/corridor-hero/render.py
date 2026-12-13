"""Re-import the delivered Draco GLBs. Props and sample type are preview-only."""
import sys
from pathlib import Path
from math import pi

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from parts import Part, material, xyz


def place(name, x=0, y=0, z=0):
    path = HERE.parents[1] / "assets/glb/corridor-hero" / (name + ".glb")
    bpy.ops.import_scene.gltf(filepath=str(path))
    for obj in bpy.context.selected_objects:
        obj.location += Vector(xyz((x,y,z)))


def label(text, x, y, z, size):
    # Font stays on the host; no text, glyphs or carrier marks in GLB.
    bpy.ops.object.text_add(location=xyz((x,y,z)), rotation=(pi/2,0,0))
    obj = bpy.context.object
    obj.name = "proof"
    obj.data.body = text
    obj.data.align_x = 'CENTER'
    obj.data.align_y = 'CENTER'
    obj.data.size = size
    obj.data.font = bpy.data.fonts.load(r"C:\Windows\Fonts\meiryob.ttc", check_existing=True)
    obj.data.materials.append(material("ink","303A45"))


def setup(view):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 8
    scene.cycles.max_bounces = 4
    scene.cycles.use_denoising = True
    scene.cycles.seed = 17
    scene.render.resolution_x = 1120
    scene.render.resolution_y = 630
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.image_settings.color_mode = 'RGB'
    scene.world = bpy.data.worlds.new("Studio")
    scene.world.use_nodes = True
    scene.world.node_tree.nodes["Background"].inputs["Color"].default_value = (.55,.67,.84,1)
    scene.view_settings.view_transform = 'AgX'
    props = Part()
    ground = material("ground", "91999A", rough=.91)
    if view == "platform":
        for x in (-6,0,6):
            place("canopy",x)
        place("station-sign",0,3.42,2.3)
        place("track-sign",1.85,3.42,2.3)
        place("wayfinding",-4.1,3.42,2.3)
        place("information",-2.53,0,.72)
        place("bench",.12,0,.88)
        place("stair-guard",3.7)
        props.box(ground, 0,-.17,0, 18,.34,7.6)
        props.box(material("edge","DFB453"), 0,.006,2.95, 18,.012,.30)
        stripe = Part()
        stripe.box(material("swatch","7FB62E"), 0,2.49,2.386, 2.47,.078,.002)
        stripe.finish("proof")
        label("新宿   Shinjuku   JY17",0,2.79,2.387,.292)
        label("14",1.85,2.78,2.387,.62)
        label("北通路   North",-4.1,2.77,2.387,.245)
        eye, focus, lens = (2.3,1.55,11), (-.36,2.05,1.25), 31
    elif view == "canopy":
        place("canopy")
        place("station-sign",0,3.42,2.3)
        label("新大久保   Shin-Okubo   JY16",0,2.74,2.387,.246)
        props.box(ground, 0,-.17,0, 6,.34,7.6)
        eye, focus, lens = (-10,2.4,6.5), (0,2.3,0), 32
    elif view == "fittings":
        place("bench",-2.32,0,.35)
        place("information",-.43,0,-.45)
        place("stair-guard",2.28,0,-.24)
        eye, focus, lens = (-4.1,3.45,8.7), (.02,.82,0), 40
    elif view == "reserve":
        place("platform-door")
        eye, focus, lens = (2.3,1.78,4.9), (.1,.68,0), 38
    elif view == "oguard":
        place("oguard")
        for x in (-7.6,7.6):
            place("pier",x)
        props.box(ground, 0,-5.8,0, 80,.2,80)
        eye, focus, lens = (-10,-4.22,18), (-.64,-1.98,0), 38
    elif view == "okubo":
        place("okubo")
        eye, focus, lens = (8,-3.9,10), (.66,-.39,0), 33
    elif view == "portal":
        place("portal")
        place("signal",-2.5)
        place("stop-marker",-2.5)
        eye, focus, lens = (-16.2,3.1,4.3), (0,3.9,0), 33
    if view in ("fittings","reserve","portal"):
        props.box(ground, 0,-.1,0, 80,.2,80)
    if props.faces:
        props.finish("studio")
    bpy.ops.object.camera_add(location=xyz(eye))
    camera = bpy.context.object
    scene.camera = camera
    camera.data.lens = lens
    camera.rotation_euler = (Vector(xyz(focus))-camera.location).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.light_add(type='SUN')
    sun = bpy.context.object
    sun.data.energy = 3.3
    sun.data.angle = .16
    sun.data.color = (1,.9,.79)
    sun.rotation_euler = Vector(xyz((.72,-1,-.56))).to_track_quat('-Z','Y').to_euler()
    bpy.ops.object.light_add(type='AREA', location=xyz((-2,focus[1]+3,5)))
    soft = bpy.context.object
    soft.data.energy = 540
    soft.data.shape = 'DISK'
    soft.data.size = 6
    soft.rotation_euler = (Vector(xyz(focus))-soft.location).to_track_quat('-Z','Y').to_euler()
    return scene


def render(view):
    scene = setup(view)
    for mode in ("color","clay"):
        if mode == "clay":
            clay = material("clay", "BEC2C5", rough=.73)
            for obj in scene.objects:
                if obj.name.startswith("proof"):
                    obj.hide_render = True
                elif obj.type == "MESH" and obj.name != "studio":
                    for slot in obj.material_slots:
                        slot.material = clay
        scene.render.filepath = str(HERE / "proofs" / f"{view}-{mode}.png")
        bpy.ops.render.render(write_still=True)


views = ("platform","canopy","fittings","reserve","oguard","okubo","portal")
for view in (sys.argv[sys.argv.index("--")+1:] if "--" in sys.argv else views):
    render(view)
