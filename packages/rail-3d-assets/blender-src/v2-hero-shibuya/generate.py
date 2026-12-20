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
out = HERE if "--" in sys.argv else PKG / "assets/glb" / ("v2-hero-" + city)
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

# Five crossings. Road widths, gradients and striping are composition studies.
p = Part()
p.box(asphalt, -21, -.16, 0, 202, .32, 24)
p.beam(asphalt, (0,-.17,-10),(23,-.17,-68),19,.322)
p.beam(asphalt, (0,-.17,10),(-9,-.17,86),19,.322)
for s in sides:
    p.beam(asphalt,(-120,-.18+.009*s,0),(-185,-.18+.009*s,52*s-16),12,.32)
    for i in range(12):
        x = -24-i*8
        p.box(white,x,.009,s*3.55,3.7,.017,.15)
    for x, w in ((-70,100),(46,52)):
        p.box(white,x,.009,s*10.6,w,.017,.16)
        p.box(yellow,x,.009,s*.15,w,.017,.13)
    p.box(white,20*s,.011,s*5.25,.38,.019,10.4)
    for x in (26,35,44,53,62):
        p.box(white,x,.009,s*3.55,3.7,.015,.15)
p.finish("street_sections")


def crossing(name, start, end, width, count):
    x,z = start
    dx,dz = end[0]-x,end[1]-z
    length = hypot(dx,dz)
    p = Part()
    for i in range(count):
        p.box(white,(i+.5)*length/count,.006,0,.51,.012,width)
    p.finish(name,(x,0,z)).rotation_euler.z = -atan2(dz,dx)


crossing("diagonal",(-10,-10),(10,10),5.6,28)
crossing("west",(-15,-12),(-15,12),5.6,23)
crossing("east",(15,-12),(15,12),5.6,23)
crossing("north",(-7,-15),(12,-15),5.7,18)
crossing("south",(-10,15),(9,15),5.7,18)
p = Part()
p.box(paving,34,-.08,46,50,.42,68,.45)
p.box(paving,-33,-.08,-39,50,.42,54,.45)
p.box(paving,-32,-.08,31,42,.42,38,.45)
p.box(paving,46,-.08,-20,62,.42,16,.45)
# Edge infills follow the splayed approaches and close the study surface.
for a,b,c in [((9,12),(9,80),(1,80)),((-11,12),(-11,50),(-15,50)),
              ((-8,-12),(-8,-66),(14,-66)),((15,-12),(15,-28),(10,-12))]:
    tri = [a,b,c]
    if (b[0]-a[0])*(c[1]-a[1]) > (b[1]-a[1])*(c[0]-a[0]):
        tri.reverse()
    p.add(paving,[(x,.128,z) for x,z in tri],[(0,1,2)])
for i in range(21):
    p.box(concrete,11+i*2,.132,43,.024,.007,61.8)
for i in range(30):
    p.box(concrete,32,.132,13+i*2,43.5,.007,.024)
p.box(yellow,15,.14,37,.42,.026,49.8)
p.box(yellow,32,.14,61.7,34,.026,.42)
p.finish("plaza_paving")
p = Part()
p.box(concrete,0,.47,0,1.2,.74,1.6,.12)
p.box(iron,0,.88,0,1.32,.11,1.72,.09)
p.finish("Hachiko_datum_only",at("SB-02"))

# Neutral, unlit signal shells and suspended street lamps.
for i,(x,z,side) in enumerate([(-19,-13,1),(-19,13,-1),(19,13,-1),(19,-13,1)]):
    p = Part()
    p.lathe(iron,(0,.13,0),(0,1,0),[(0,.26),(.34,.26),(.48,.153),(7.1,.086)],16)
    for h in (2.6,4.9,5.55,6.3):
        p.lathe(silver,(0,h,0),(0,1,0),[(0,.156),(.08,.156)])
    p.beam(iron,(0,5.48,0),(0,5.48,side*4.5),.127,sides=10)
    p.beam(iron,(0,6.3,0),(0,5.48,side*3.7),.073,sides=10)
    p.box(iron,0,5.05,side*3.8,.37,.67,1.58,.13)
    for dz in (-.47,0,.47):
        p.lathe(black,(-.26,5.05,3.8*side+dz),(1,0,0),[(0,.193),(.53,.193)],16)
    p.beam(iron,(0,7,0),(1.6*side,7.41,0),.105,sides=10)
    p.box(lamp,1.64*side,7.38,0,.89,.16,.49,.052)
    p.finish("street_mast_"+str(i),(x,0,z))
anchor("lamp_socket",(17.36,7.38,13),"service")

# Hachiko concourse. Folded fascia, exposed cantilever ribs and recessed bays.
tile = material("terracotta", "A76C54", .02, .65)
enamel = material("ivory", "E1D9C7", .23, .38)
teal = material("glazing", "507481", .28, .23)
p = Part()
p.box(concrete,8,4.3,0,12,8.55,43)
p.box(glass,1.8,5.53,0,.43,3.55,42.95)
p.box(black,1.64,1.8,0,.21,3.52,42.96)
for i in range(11):
    z = i*4-20
    p.box(tile,.59,2.1,z,.95,4,.67,.055)
    p.box(iron,.59,.39,z,1.06,.53,.78,.055)
    p.box(iron,.59,3.79,z,1.13,.38,.89,.055)
    p.beam(silver,(.45,3.77,z),(-4.75,4.79,z),.157,.23)
    p.beam(iron,(.42,5.84,z),(-4.73,4.83,z),.068,.09)
    p.box(silver,1.46,6.12,z,.3,4.63,.16)
    if i == 10:
        break
    p.box(lamp,-2.1,4.54,z+2,.24,.08,3.32)
    for dz in (.5,1.5,2.5,3.5):
        p.box(teal,1.486,1.89,z+dz,.13,3.14,.9)
        p.box(silver,1.399,5.97,z+dz,.12,3.39,.065)
        p.beam(iron,(.55,4.37,z+dz),(-4.72,4.78,z+dz),.066,.18)
for i in range(5):
    x = -.48-i
    p.box(enamel,x,4.53+i*.089,0,1.03,.098,41)
p.box(iron,-4.93,4.82,0,.22,.48,41.3)
p.box(enamel,-5.05,4.91,0,.05,.23,41.31)
p.box(enamel,1.3,7.96,0,.55,1.18,43)
for z in (-12,0,12):
    p.box(iron,-.1,3.57,z,.7,.74,6.16)
    p.box(black,-.465,3.57,z,.067,.56,5.8)
    for j in range(7):
        p.box(silver,-.23,.615,z-2.64+.88*j,1.51,.971,.27,.075)
        p.box(black,-.23,1.11,z-2.64+.88*j,1.52,.083,.28,.076)
p.finish("Hachiko_gate",at("SB-03"))
gx,_,gz = at("SB-03")
anchor("gate_lamp",(gx-2.1,4.54,gz+2),"service")

# Segmented glass facade and empty screen, facing the crossing.
screen = material("screen_off", "243645", .12, .29)
p = Part()
p.box(iron,0,19,-1,31,38,21,.58)
for i in range(16):
    x = -15+i*2
    z = 12.6-.012*x*x
    p.box(teal if i%3 else glass,x,18.7,z-1.15,1.98,37.4,2.28)
    p.box(silver,x-.95,19,z,.066,38,.13)
    for j in range(10):
        p.box(iron,x,j*3.7+.28,z,2,.164,.23)
    p.box(silver,x,37.7,z-1.22,2,.6,2.79)
p.box(iron,0,22,12.4,26.4,15.4,1.86)
p.box(screen,0,22,13.39,25.4,14.35,.16)
p.box(glass,0,39,-1,22,2,14)
for i in range(3):
    p.box(enamel,0,5+i*.45,12,31.7,.19,2.5)
p.finish("QFRONT",at("SB-09")).rotation_euler.z = radians(17)

# SB-08 is a peripheral witness, outside the proposed 300 m crop.
p = Part()
p.add(paving,[(-29,.028,-48),(31,.028,5),(-29,.028,40)],[(2,1,0)])
p.box(enamel,-5,19,0,27,38,18,.78)
p.lathe(silver,(7,0,0),(0,1,0),[(0,8),(3,9),(38,9),(40,8.8)],48)
for i in range(11):
    y = 2+i*3.42
    p.lathe(glass,(7,y,0),(0,1,0),[(0,9.04),(.42,9.04)],48)
    for s in sides:
        p.box(iron,-6,y,9*s,24,.56,.23)
p.lathe(enamel,(7,38,0),(0,1,0),[(0,9.11),(5,9.11),(5.45,8.65)],48)
p.finish("109_peripheral",at("SB-08"))

# Separate local silhouettes. No rail heads, spline fitting or stop points.
def deck(key, towards, name, h, start, end, width, band):
    x,_,z = at(key)
    tx,_,tz = at(towards)
    angle = atan2(tz-z,tx-x)
    p = Part()
    mid = (start+end)/2
    length = end-start
    p.box(concrete,mid,h-1,0,length,1.62,width-2,.18)
    p.box(paving,mid,h-.16,0,length,.32,width)
    for s in sides:
        p.box(iron,mid,h+.37,s*(width/2-.18),length,.79,.29)
        p.box(band,mid,h+.55,s*width/2,length,.22,.09)
        p.box(silver,mid,h+.83,s*(width/2-.18),length,.13,.39)
    for i in range(start+6,end-2,18):
        if name == "Yamanote" and -23 < i < 9:
            continue
        if name == "Ginza" and -114 < i < -86:
            continue
        p.box(concrete,i,(h-2.6)/2,0,2.4,h-2.6,3.6,.45)
        p.box(iron,i,h-2.17,0,2.82,.86,width-1,.1)
        for s in sides:
            p.beam(concrete,(i,h-5,1.5*s),(i,h-2.6,(width/2-1)*s),2.1,.88)
    p.finish(name,(x,0,z)).rotation_euler.z = -angle
    anchor(name+"_deck",(x,h,z),"structure")
    return angle


green = material("JY_study", "94AD64")
amber = material("G_study", "EA9832")
jr = deck("SB-05","SB-04","Yamanote",8,-48,191,14,green)
g = deck("SB-06","SB-07","Ginza",15,-132,40,12,amber)
p = Part()
p.box(enamel,0,.46,0,52,.92,7)
for i in range(-24,25,6):
    p.box(silver,i,2.72,0,.36,3.66,.54)
    p.box(iron,i,4.39,0,.25,.32,8.7)
    for s in sides:
        p.beam(iron,(i,3,0),(i,4.4,s*2.25),.17)
p.box(enamel,0,4.66,0,53,.22,9.55)
p.box(iron,0,4.1,-1.6,52,.13,.48)
p.finish("island_study",at("SB-04",8)).rotation_euler.z = -jr
x,_,z = at("SB-04")
anchor("rack_end",(x+1.6*sin(jr),12.1,z-1.6*cos(jr)),"service")
# Repeating arched envelopes around the upper station mass.
p = Part()
for i in range(-36,37,3):
    for s in sides:
        path = [(i,0,s*5.87),(i,3.1,s*5.87),(i,4.41,s*5.42),
                (i,5.46,s*4.4),(i,5.89,s*2.96),(i,5.06,0)]
        for a,b in zip(path,path[1:]):
            p.beam(enamel,a,b,.32,.27)
            if i<36:
                p.beam(glass,(i+1.5,*a[1:]),(i+1.5,*b[1:]),2.9,.083)
p.finish("Ginza_envelope",at("SB-06",15)).rotation_euler.z = -g
required = {"screen_off","lamp_diffuser","JY_study","G_study"}
shots = [
    ("near",(17,3.04,25),(-9,10,-26),23),
    ("gate",(31,2.35,48),(49,3.19,60),30),
    ("perimeter",(-77,12,18),(-153,20,-9),31),
    ("aerial",(-54,248,325),(11,0,42),32),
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
