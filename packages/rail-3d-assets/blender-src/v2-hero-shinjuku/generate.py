"""Local metre study. GLB +X east, +Y up, +Z south. Only horizontal offsets are sourced."""
import json
from math import pi, cos, sin, radians, atan2, hypot
from pathlib import Path
import sys

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
PKG = Path(sys.argv[sys.argv.index("--")+1]) if "--" in sys.argv else HERE.parents[1]
sys.dont_write_bytecode = True
sys.path.insert(0, str(PKG / "blender-src/corridor-hero"))
from parts import Part, material, xyz

assert bpy.app.version == (5, 3, 1)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
scene.unit_settings.scale_length = 1
evidence = json.loads((HERE / "anchors.odbl.json").read_text(encoding="utf8"))
city = evidence["city"]
out = HERE  # Historical study only. Keep legacy exports out of the runtime glob.
out.mkdir(parents=True, exist_ok=True)
glb = out / (city + ".glb")
hooks = {}


def anchor(key, pos, kind):
    obj = bpy.data.objects.new(key, None)
    scene.collection.objects.link(obj)
    obj.location = xyz(pos)
    obj["kind"] = kind
    obj["connected"] = False
    hooks[key] = pos


def at(key, height=0):
    x, z = evidence["references"][key]["xzM"]
    return (x, height, z)


for key in evidence["references"]:
    anchor(key, at(key), "horizontal_reference")

asphalt = material("asphalt", "454854", .03, .85)
paving = material("paving", "ADA795", .03, .74)
concrete = material("concrete", "887F74", .02, .81)
white = material("stripe", "EEE9D9", .06, .51)
iron = material("steel", "38424A", .54, .39)
black = material("gasket", "151C26", .15, .46)
silver = material("zinc", "AFB9B9", .65, .32)
glass = material("spandrel", "344D60", .48, .21)
yellow = material("tactile", "EEB43C", .08, .55)
lamp = material("lamp_diffuser", "FFDFAD", light=1.45)
sides = (-1, 1)

# Import each V1 module once, then instance the mesh across the assembly.
def repeat(asset, points):
    path = PKG / "assets/glb/corridor-hero" / (asset + ".glb")
    bpy.ops.import_scene.gltf(filepath=str(path))
    for template in list(bpy.context.selected_objects):
        for i, pos in enumerate(points):
            obj = template if not i else template.copy()
            if i:
                scene.collection.objects.link(obj)
            obj["module"] = path.name
            obj.location = xyz(pos)
            obj.rotation_mode = 'XYZ'
            obj.rotation_euler.z = -pi/2


centres = [4.4*i for i in range(-3, 4)]
repeat("oguard", [(x, 5.7, 0) for x in centres])
repeat("pier", [(x, 5.7, s*7.6) for x in centres for s in sides])
anchor("span_datum", (0, 5.7, 0), "structure")
p = Part()
p.box(asphalt, -9, -.14, 0, 120, .28, 14)
for s in sides:
    p.box(paving, -9, -.07, s*9.6, 120, .38, 5.2)
    p.box(concrete, 0, 2.07, s*11, 30.6, 4.14, 5.5)
    p.box(iron, 0, 4.32, s*11, 30.6, .36, 6)
    p.box(iron, 0, 5, s*13.9, 30.6, 1.03, .15)
    for x in range(-66, 51, 6):
        if x not in (-36,-30):
            p.box(white, x, .005, s*3.4, 2.85, .01, .14)
    for z in (6.65, .16):
        for x, length in ((-53,32),(11,80)):
            p.box(white, x, .006, s*z, length, .012, .1)
    for x in centres:
        p.box(lamp, x, 4.47, s*4.7, 1.6, .09, .24)
for i in range(15):
    p.box(white, -33, .014, i*.93-6.51, 5, .012, .49)
for x in (-36.8, -29.2):
    p.box(white, x, .015, 3.38 if x < -33 else -3.38, .34, .015, 6.38)
for z in (-7.4, 7.4):
    for x in (-40, -24, 22):
        p.beam(iron, (x,.12,z), (x,6.6,z), .14, sides=10)
        p.beam(iron, (x,6.55,z), (x,6.55,z*.62), .11)
        p.box(lamp, x, 6.44, z*.62, .32, .16, .92)
p.finish("Ome_underpass")
anchor("lamp_socket", (-24,6.55,7.4), "service")

# Shopfront rhythm and the narrow, partly hidden lane are studies, not signage.
red = material("lantern", "DE3922", light=.55)
wood = material("cedar", "77422C", .04, .68)
jade = material("awning", "186662", .1, .6)
paper = material("paper", "FFD387", light=.68)
p = Part()
p.box(paving, 0, -.08, 7, 18, .37, 28)
for s in sides:
    for i in range(6):
        z = -4.6+4.5*i
        h = (7.5, 6.9, 9.4, 7.9, 6.6, 8.5)[i] + .5*s
        p.box((concrete, wood, paving)[i%3], s*4.98, h/2, z, 6.44, h, 4.48)
        p.box(iron, s*4.98, h, z, 6.88, .25, 4.54)
        p.box(black, s*1.74, 1.33, z, .14, 2.45, 4.43)
        for j in range(5):
            zz = z-1.72+j*.86
            p.box(glass, s*1.72, 4.6, zz, .15, 1.75, .79)
            p.box(paper, s*1.65, 1.62, zz, .06, 1.49, .77)
            for k in range(4):
                p.box(wood, s*1.59, 1.39, zz-.32+.21*k, .08, 2.5, .044)
        p.beam((jade, red, iron)[i%3], (s*1.8,3.06,z),(s*.94,2.65,z),4.47,.125)
        p.box(wood,s*1.24,.94,z,.69,.14,4.34)
        for j in range(4):
            zz = z-1.58+j*1.04
            p.beam(black,(s*1.1,2.3,zz),(s*1.1,2.85,zz),.038)
            p.lathe(red if (i+j)%3 else paper, (s*1.1,2.07,zz),(0,1,0),
                    [(0,.082),(.06,.148),(.22,.17),(.38,.148),(.44,.082)])
            for h2 in (2.06,2.51):
                p.box(black,s*1.1,h2,zz,.19,.044,.19)
    for j in range(4):
        x = s*(2.5+j*1.53)
        p.box(wood,x,1.45,-6.9,1.5,2.82,.21)
        p.box(paper,x,1.68,-7.04,1.32,1.46,.08)
        for k in range(7):
            p.box(wood,x-.57+k*.19,1.62,-7.1,.047,1.8,.06)
        p.box(glass,x,4.9,-6.91,1.39,1.8,.16)
    p.beam(jade,(s*5,3.5,-6.9),(s*5,2.91,-7.86),6.6,.14)
    p.box(iron,s*1.52,2.12,-6.87,.15,4.22,.2)
    for y in (4.6,4.9,5.05):
        p.tube(black,[(s*1.61,y,-7),(s*1.38,y-.41,0),(s*1.6,y,9)],.043)
p.box(jade,0,3.87,-6.9,3.49,.89,.32)
p.box(paper,0,3.88,-7.07,3.19,.55,.055)
p.box(iron,0,4.37,-6.9,3.76,.14,.7)
p.finish("Omoide_lane", at("SJ-06")).rotation_euler.z = radians(10)

# Two 6 m bays plus a third for occlusion. No door or track alignment.
x0, y0, z0 = at("CP-08", 6.8)
repeat("canopy", [(x0,y0,z0+i) for i in (3,9,15)])
p = Part()
p.box(concrete,0,-.78,9,7.14,1.22,18)
for i in range(18):
    p.box(paving,0,-.091,i+.5,5.56,.182,.988)
    for s in sides:
        p.box(white,s*3.45,-.09,i+.5,.72,.18,.987,.015)
        p.box(black,s*3.67,.003,i+.5,.14,.009,.98)
        for j in range(3):
            z = i+(j+.5)/3
            p.box(yellow,s*2.934,-.087,z,.303,.18,.324)
            for k in range(4):
                p.box(yellow,s*(2.825+.072*k),.006,z,.034,.009,.29)
p.finish("Platform14", (x0,y0,z0))
anchor("platform_bay", (x0,y0,z0), "structure")
anchor("rack_end", (x0-.744,y0+3.728,z0), "service")
anchor("luminaire", (x0-2.3,y0+3.42,z0+6), "service")
green = material("clock_enamel", "A8C943", .29, .31)
led = material("ATOS_window_off", "10191B")
timing = material("timing_window_off", "281C13")
p = Part()
for x in (-2.65,-1.03):
    p.beam(silver,(x,3.12,0),(x,3.85,0),.046,sides=12)
    p.box(iron,x,3.41,0,.13,.07,.16)
p.box(silver,-1.8,3.14,0,2.99,.085,.142)
p.box(iron,-1.64,2.748,0,2.18,.713,.22,.038)
p.box(black,-1.64,2.748,-.115,2.135,.665,.018)
for y in (2.62,2.84):
    p.box(led,-1.64,y,-.126,1.982,.184,.009)
for x in (-2.66,-.62):
    for y in (2.45,3.04):
        p.rivet(silver,(x,y,-.126),(0,0,-1),.013)
p.box(green,-3.033,2.813,0,.571,.57,.197,.026)
p.box(white,-3.033,2.813,-.101,.491,.491,.014)
for i in range(60):
    a = i*pi/30
    p.beam(black,(-3.033+.23*sin(a),2.813+.23*cos(a),-.112),
           (-3.033+.19*sin(a),2.813+.19*cos(a),-.112),.012 if i%5==0 else .004,.006)
p.lathe(iron,(-3.033,2.813,-.115),(0,0,-1),[(0,.021),(.019,.019)])
p.finish("Service_yoke", (x0,y0,z0+6))
p = Part()
for x in (-.89,-.51):
    p.box(silver,x,2.37,0,.025,.777,.066)
    p.beam(black,(x,2.2,0),(x,2.2,-.17),.037,sides=8)
p.box(silver,-.7,1.98,0,.41,.033,.066)
p.box(iron,-.7,2.203,0,.341,.355,.232,.026)
p.box(timing,-.7,2.203,-.12,.258,.258,.016)
p.beam(iron,(-.7,2.394,-.083),(-.7,2.365,-.29),.391,.029)
for x in (-.78,-.62):
    p.beam(silver,(x,1.945,0),(x,2.04,0),.045,sides=8)
    p.tube(black,[(x,1.95,0),(x,1.9,.06),(x,1.95,.18),(x,2.52,.18),(x,2.61,.1)],.016)
p.box(iron,-.7,2.71,.16,.42,.053,.44)
p.box(iron,-1.15,2.71,.31,1.31,.058,.09)
p.finish("Timing_bracket", (x0+.43,y0+.435,z0+5.69))
for key, x, y, z in [("ATOS", -1.64,2.73,-.132),("timing",-.27,2.638,-.441),
                     ("hour",-3.033,2.813,-.14),("minute",-3.033,2.813,-.15),
                     ("second",-3.033,2.813,-.16)]:
    anchor(key,(x0+x,y0+y,z0+6+z),"service")
required = {"ATOS_window_off","timing_window_off","lamp_diffuser","clock_enamel"}
shots = [
    ("near",(-46,2.25,1),(-19,3.38,6.8),29),
    ("platform",(x0-1.29,y0+1.53,z0+2.22),(x0-1.67,y0+2.54,z0+6),31),
    ("lane",(-25.95,1.67,9.2),(-24,2.07,21.5),24),
    ("aerial",(-65,71,-49),(-8,1,6),32),
]

# Save the editable assembly separately. Cameras and lights below are proof fixtures only.
bpy.context.view_layer.update()
assert not bpy.data.libraries
for img in bpy.data.images:
    if img.source == 'FILE':
        assert img.packed_file and img.size[0], img.name
bpy.context.preferences.filepaths.save_version = 0
bpy.context.preferences.filepaths.file_preview_type = 'NONE'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type == 'VIEW_3D':
            space = area.spaces.active
            space.clip_end = 1500
            space.region_3d.view_location = xyz(shots[-1][2])
            space.region_3d.view_distance = 100
            space.shading.color_type = 'MATERIAL'
bpy.ops.wm.save_as_mainfile(filepath=str(HERE / (city + ".blend")), compress=True)
bpy.ops.export_scene.gltf(filepath=str(glb), export_format='GLB', export_yup=True,
    export_extras=True, export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=8, export_draco_position_quantization=16)
data = glb.read_bytes()
assert data[:4] == b"glTF" and int.from_bytes(data[8:12], 'little') == len(data)
doc = json.loads(data[20:20 + int.from_bytes(data[12:16], 'little')])
assert doc["asset"]["version"] == "2.0" and "animations" not in doc
assert not any("uri" in v for k in ("buffers", "images") for v in doc.get(k, []))
assert all("bufferView" in i for i in doc.get("images", []))
names = {n["name"]: n for n in doc["nodes"]}
assert all("scale" not in n and "matrix" not in n for n in names.values())
for key, pos in hooks.items():
    node = names[key]
    assert not node["extras"]["connected"]
    assert (Vector(node.get("translation", [0]*3))-Vector(pos)).length < .0001, key
assert required <= {m["name"] for m in doc["materials"]}
def faces(mesh):
    total = 0
    for p in mesh["primitives"]:
        assert p.get("mode", 4) == 4 and "material" in p
        assert "KHR_draco_mesh_compression" in p["extensions"]
        total += doc["accessors"][p["indices"]]["count"] // 3
    return total

counts = [faces(m) for m in doc["meshes"]]
tris = sum(counts[n["mesh"]] for n in doc["nodes"] if "mesh" in n)
print("AUDIT", city, "bytes", len(data), "uniqueTris", sum(counts), "placedTris", tris,
      "meshes", len(counts), "nodes", len(names), "hooks", len(hooks),
      "materials", len(doc["materials"]), "images", len(doc.get("images", [])))
# Local review ceiling only. No V2 production budget is implied.
assert len(data) <= 2621440
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=str(glb))
scene = bpy.context.scene
assert not bpy.data.libraries
assert sum(len(o.data.loop_triangles) for o in scene.objects if o.type == 'MESH') == tris
assert all(i.packed_file and i.size[0] for i in bpy.data.images if i.source == 'FILE')
for key, pos in hooks.items():
    assert (scene.objects[key].location - Vector(xyz(pos))).length < .0001
scene.render.engine = 'CYCLES'
scene.cycles.samples = 6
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
for view, eye, aim, lens in shots:
    cam.location = xyz(eye)
    cam.rotation_euler = (Vector(xyz(aim))-cam.location).to_track_quat('-Z','Y').to_euler()
    cam.data.lens = lens
    scene.render.filepath = str(HERE / (view + ".png"))
    bpy.ops.render.render(write_still=True)
print("PROOFS OK", city)
