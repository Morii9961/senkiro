"""Keihan 8000 Mc. Run with Blender --background --factory-startup --python-exit-code 1 --python <this file>."""
from math import cos, sin, pi
from pathlib import Path
import json
import struct
import sys
import tempfile

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent.parent
SPEC = json.loads(Path(__file__).with_suffix(".json").read_text(encoding="utf8"))
length, width, height = [v / 1000 for v in SPEC["official"]["maxMm"]]
kw = SPEC["bogie"]
gauge = kw["gaugeMm"] / 1000
radius = kw["wheelDiameterMm"] / 2000
axle = kw["wheelbaseMm"] / 2000
door = SPEC["door"]["widthMm"] / 1000
side = width / 2 - .034
nose = length / 2 - .16
back = -length / 2 + .27

bpy.ops.wm.read_factory_settings(use_empty=True)
materials = {}
vertices, faces, slots, rounded = [], [], [], []


def paint(name, color, metal=0, rough=.43, glow=0):
    mat = bpy.data.materials.new(name)
    p = mat.node_tree.nodes.get("Principled BSDF")
    rgb = [((int(color[i:i+2], 16) / 255 + .055) / 1.055) ** 2.4 for i in (0, 2, 4)]
    p.inputs["Base Color"].default_value = (*rgb, 1)
    p.inputs["Metallic"].default_value = metal
    p.inputs["Roughness"].default_value = rough
    if glow:
        p.inputs["Emission Color"].default_value = (*rgb, 1)
        p.inputs["Emission Strength"].default_value = glow
    materials[name] = mat
    return len(materials) - 1


red = paint("Carmine", "bb1834", .09, .27)
gold = paint("Ochre", "ffbb35", .06, .31)
edge = paint("Waist", "d99223", .17)
black = paint("Mask", "13171d", .12, .24)
rubber = paint("Rubber", "29272b")
glass = paint("Tint", "607885", .17, .18)
shine = paint("Sky", "839aa1", .12, .19)
steel = paint("Frame", "afafb0", .38)
roof = paint("Roof", "919096", .18)
grey = paint("Skirt", "74767d", .17)
iron = paint("Bogie", "43464c", .25)
dark = paint("Chassis", "272932", .13)
white = paint("Ivory", "faf5db", .12)
lamp = paint("Headlamp", "fff3ca", .1, .24, 1.3)
amber = paint("Marker", "ffb447", .08, .27, .42)


def loop(points):
    start = len(vertices)
    vertices.extend(points)
    return list(range(start, len(vertices)))


def face(mat, ids, smooth=False):
    faces.append(ids)
    slots.append(mat)
    rounded.append(smooth)


def join(mat, a, b, smooth=False):
    for i in range(len(a)):
        face(mat, (a[i-1], a[i], b[i], b[i-1]), smooth)


def rect(w, h, r=0, steps=3):
    for q, (a, b) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        for i in range(steps+1 if r else 1):
            t = (q + i/steps) * pi/2
            yield a*(w/2-r) + r*cos(t), b*(h/2-r) + r*sin(t)


def slab(mat, points, offset):
    a = loop(points)
    b = loop([(x+offset[0], y+offset[1], z+offset[2]) for x, y, z in points])
    join(mat, a, b)
    face(mat, a[::-1])
    face(mat, b)


def box(mat, x, y, z, w, d, h, r=0):
    slab(mat, [(x+u, y+v, z-h/2) for u, v in rect(w, d, r)], (0, 0, h))


def front(mat, u, z, w, h, depth, r=0):
    slab(mat, [(nose+depth-.016, u+a, z+b) for a, b in rect(w, h, r)], (.016, 0, 0))


def rod(mat, start, end, rad, n=8):
    v = (Vector(end) - Vector(start)).normalized()
    u = v.orthogonal().normalized()
    w = v.cross(u)
    rim = [rad*(u*cos(i*2*pi/n)+w*sin(i*2*pi/n)) for i in range(n)]
    a, b = [loop([Vector(p)+r for r in rim]) for p in (start, end)]
    join(mat, a, b, True)
    face(mat, a[::-1])
    face(mat, b)


# Stacked cross-sections. Wider corner radii and a small setback towards the crown.
def shell():
    sections = [
        (.95, .04, .04, .16, dark), (1.01, 0, 0, .19, gold),
        (1.86, 0, 0, .19, gold), (1.904, 0, 0, .19, edge),
        (3.38, 0, 0, .19, red), (3.48, .014, .015, .20, red),
        (3.57, .055, .045, .22, red), (3.64, .12, .11, .23, red),
        (3.69, .23, .19, .24, red), (3.72, .36, .26, .24, roof),
        (3.75, .56, .32, .22, roof), (3.77, .89, .36, .16, roof)]
    prev = None
    for z, inset, dx, r, mat in sections:
        ring = loop([((nose+back)/2+x, y, z) for x, y in
                     rect(nose-back-2*dx, (side-inset)*2, r, 7)])
        if prev:
            join(mat, prev, ring, True)
        else:
            face(mat, ring[::-1])
        prev = ring
    face(roof, prev)


def cab():
    # Bowed apron below the three windscreens, constructed analytically.
    for i in range(24):
        u = (i-12)*.099
        v = u+.099
        floor = lambda y: 1.39 + .52*(y/1.19)**2
        face(black, loop([(nose+.006, y, z) for y,z in
                          [(u,floor(u)), (v,floor(v)), (v,2), (u,2)]]))
    front(black, 0, 2.712, 2.39, 1.60, .012, .125)
    # Quarter glass wraps around each front pillar.
    for s in (-1, 1):
        for i in range(9):
            def point(j, z):
                a = j*pi/18
                return (nose-.19+.20*cos(a), s*(side-.19+.20*sin(a)), z)
            for z0,z1,m in [(1.92,2,black),(2,3.075,glass),(3.075,3.16,black),
                            (3.16,3.37,glass),(3.37,3.425,black)]:
                pts = [point(i,z0),point(i+1,z0),point(i+1,z1),point(i,z1)]
                face(m, loop(pts if s==1 else pts[::-1]), True)
        u = .80*s
        front(rubber,u,2.535,.793,1.164,.022,.035)
        front(glass,u,2.535,.733,1.102,.029,.026)
        front(shine,u,3.011,.728,.093,.034,.018)
        front(black,u,3.061,.73,.038,.038)
        front(steel,u,1.96,.74,.017,.04)
        # Thin articulated wiper arms with pivots and a separate blade.
        for j in (0,.039):
            rod(iron,(nose+.052,u+s*(.075+j),1.91),
                (nose+.072,u-s*(.195-j),2.323),.012)
        rod(black,(nose+.079,u-s*.175,2.11),(nose+.079,u-s*.196,2.87),.018)
        rod(steel,(nose+.04,u+s*.08,1.91),(nose+.075,u+s*.08,1.91),.034)
        # Parked sun shades behind the glazing.
        front(iron,u,2.968,.725,.012,.04)
        front(steel,u-s*.314,2.549,.012,1.025,.041)
        front(iron,u-s*.283,2.538,.014,1.033,.041)
        # Paired high lamp wells, recessed amber marker lenses and silver surrounds.
        front(glass,s*.908,3.31,.534,.257,.022,.057)
        front(steel,s*.908,3.323,.258,.164,.036,.036)
        front(lamp,s*.908,3.321,.195,.102,.044,.02)
        front(rubber,s*.906,1.376,.416,.205,.02,.027)
        front(steel,s*.906,1.376,.391,.183,.048,.02)
        front(iron,s*.906,1.376,.327,.125,.055,.015)
        front(amber,s*.906,1.38,.293,.086,.06,.013)
        for j in (-1,1):
            front(white,s*.906+j*.12,1.38,.011,.076,.064)
        # Door gap and grab rails.
        front(black,s*.384,2.161,.019,1.966,.021)
        front(iron,s*.354,2.464,.022,1.235,.045)
        front(steel,s*.344,2.469,.009,1.208,.049)
    # Deliberately leave the central emblem plate blank.
    front(rubber,0,1.69,.561,.333,.041,.034)
    front(black,0,1.69,.53,.3,.047,.032)
    front(black,0,1.185,.784,.018,.025)
    front(black,0,2.23,.746,1.616,.032,.046)
    front(rubber,0,2.471,.631,1.151,.044,.042)
    front(glass,0,2.473,.576,1.105,.051,.032)
    front(shine,0,2.958,.565,.11,.057,.016)
    front(iron,0,3.12,2.38,.046,.05)
    front(black,0,3.31,1.185,.283,.045,.028)
    front(red,-.273,3.309,.386,.157,.05,.015)
    # Abstract destination pixels, no operator mark or copied signage.
    for x in (-.36,-.22,.14,.255,.37,.485):
        for z,w in [(3.342,.079),(3.307,.062),(3.272,.074)]:
            front(white,x,z,w,.014,.056)
    # Car number, geometric strokes.
    strokes = ('abcdefg','abcdef','abcdef','bc')
    for i,digit in enumerate(strokes):
        u=-.856+i*.091
        for letter,x,z,w,h in [('a',0,1,.061,.012),('b',1,.5,.012,.052),
                               ('c',1,-.5,.012,.052),('d',0,-1,.061,.012),
                               ('e',-1,-.5,.012,.052),('f',-1,.5,.012,.052),
                               ('g',0,0,.061,.012)]:
            if letter in digit:
                front(white,u+x*.026,1.783+z*.052,w,h,.021)
    # Split skirt and open coupler pocket.
    for s in (-1,1):
        box(grey,nose-.213,s*.91,.576,.36,.754,.755,.13)
        box(iron,nose-.218,s*.91,.201,.345,.731,.04,.12)
        box(dark,nose-.04,s*.541,.577,.065,.033,.73)
    front(dark,.78,.674,.246,.326,-.022,.02)
    box(grey,nose-.193,0,.375,.318,1.06,.371,.03)
    box(dark,nose-.421,0,.747,.084,1.088,.38)
    box(iron,nose-.124,0,.744,.415,.175,.168)
    box(grey,nose+.07,0,.744,.167,.236,.237,.028)
    front(dark,0,.744,.124,.11,.16,.014)
    for s in (-1,1):
        rod(iron,(nose-.17,s*.32,.79),(nose-.01,s*.2,.502),.026)
        rod(iron,(nose-.01,s*.2,.502),(nose+.06,0,.586),.026)

def flank(s):
    def panel(mat, x, z, w, h, depth, r=0):
        slab(mat, [(x+a, s*(side+depth-.009), z+b) for a,b in rect(w,h,r)],
             (0,s*.009,0))

    def window(x, z, w, h, depth):
        panel(black,x,z,w,h,depth,.065)
        panel(steel,x,z,w-.046,h-.05,depth+.004,.05)
        panel(glass,x,z,w-.079,h-.079,depth+.009,.042)
        panel(shine,x,z+h*.32,w-.084,h*.103,depth+.012,.021)
        panel(rubber,x,z-h*.38,w-.086,.034,depth+.014)

    panel(iron,.09,1.006,18.01,.039,.004)
    panel(steel,.09,3.481,17.94,.025,.002)
    panel(black,nose-.425,2.68,.477,1.511,.012,.024)
    panel(glass,nose-.416,2.546,.428,1.07,.018,.022)
    panel(iron,nose-.41,3.121,.46,.044,.022)
    # Driver door, then two single-leaf passenger doors.
    for x, w in ((8.204,.754),(6.019,door),(-6.198,door)):
        panel(rubber,x,2.158,w+.034,2.201,.007,.04)
        panel(gold,x,1.483,w-.018,.792,.013,.01)
        panel(edge,x,1.882,w-.018,.044,.015)
        panel(red,x,2.57,w-.018,1.332,.013,.014)
        window(x,2.515,w*.65,.937,.018)
        panel(steel,x,1.069,w,.038,.034)
        panel(iron,x-w*.39,1.752,.032,.197,.021)
        panel(steel,x-w*.39,1.766,.018,.169,.026)
        panel(edge,x,3.29,w+.134,.019,.013)
    window(7.20,2.514,.962,1.112,.009)
    for i in range(6):
        window(4.457-i*1.821,2.514,1.735,1.112,.009)
    for x in (-7.314,-8.414):
        window(x,2.514,.996,1.112,.009)
    panel(black,-5.08,3.267,.83,.199,.018,.028)
    panel(red,-4.858,3.267,.294,.109,.023)
    for i in range(4):
        panel(white,-5.082-i*.076,3.263,.045,.046,.024)
    # Small service panels, latch below the belt and step under the cab.
    panel(iron,8.195,.887,.706,.061,.021)
    for x in (7.954,8.436):
        panel(iron,x,.951,.052,.099,.021)
    for x in (4.896,-4.982):
        panel(edge,x,1.286,.342,.188,.008,.021)
        panel(gold,x,1.286,.316,.162,.014,.019)
        panel(iron,x,1.335,.054,.011,.018)


def running_gear():
    box(dark,.064,0,.948,17.802,2.502,.165)
    for center in (-6.27,6.27):
        for x in (center-axle,center+axle):
            rod(iron,(x,-1.074,radius),(x,1.074,radius),.092)
            for s in (-1,1):
                y = s*gauge/2
                rod(steel,(x,y-s*.07,radius),(x,y+s*.07,radius),radius,24)
                rod(dark,(x,y+s*.07,radius),(x,y+s*.089,radius),radius-.041,24)
                rod(grey,(x,y+s*.086,radius),(x,y+s*.107,radius),.201,16)
                box(iron,x,s*1.049,.468,.397,.235,.268,.053)
                rod(grey,(x,s*1.164,radius),(x,s*1.219,radius),.12,12)
                rod(dark,(x,s*1.219,radius),(x,s*1.234,radius),.058)
                for i in (-1,1):
                    rod(grey,(x+i*.127,s*1.08,.571),(x+i*.127,s*1.08,.705),.076)
        for s in (-1,1):
            box(iron,center,s*1.011,.709,2.863,.202,.196,.08)
            box(grey,center,s*1.107,.591,1.372,.102,.196,.049)
            for i in range(3):
                z=.692+i*.072
                rod(dark,(center,s*.966,z),(center,s*.966,z+.061),.302,16)
            for i in (-1,1):
                rod(steel,(center+i*.50,s*1.192,.492),(center+i*.817,s*1.192,.72),.032)
                box(dark,center+i*1.32,s*.89,.46,.13,.195,.399)
    for s in (-1,1):
        for i,x in enumerate((-4.03,-2.623,-1.244,.256,1.81,3.438)):
            box(iron,x,s*.804,.615,1.263,.589,.557,.048)
            box(grey,x,s*1.103,.611,1.177,.035,.451)
            if i%2 == 0:
                for j in range(7):
                    box(dark,x,s*1.13,.467+j*.049,1.056,.023,.024)
            else:
                for k in (-1,1):
                    box(iron,x+k*.41,s*1.131,.62,.036,.042,.382)
        rod(iron,(-4.55,s*.342,.438),(4.68,s*.342,.438),.096)
    box(dark,back-.135,0,.778,.27,.236,.18)
    box(black,back-.033,0,2.163,.07,1.134,2.268)
    box(grey,back-.079,0,2.163,.034,.98,2.158)
    box(glass,back-.102,0,2.46,.02,.796,1.106,.009)


def rooftop():
    for s in (-1,1):
        rod(steel,(-8.951,s*.861,3.726),(8.77,s*.861,3.726),.031)
        for j in range(12):
            box(grey,-8.47+1.52*j,s*.844,3.704,.051,.296,.064)
    for x in (-3.08,0,3.08):
        box(iron,x,0,3.789,2.845,1.538,.101,.094)
        box(roof,x,0,3.926,2.902,1.612,.24,.107)
        for s in (-1,1):
            box(iron,x,s*.806,3.929,2.574,.018,.149)
            for i in range(17):
                box(steel,x-1.22+i*.1525,s*.822,3.929,.032,.021,.156)
            u=x+s*.683
            rod(iron,(u,0,4.043),(u,0,4.06),.536,24)
            rod(dark,(u,0,4.06),(u,0,4.07),.465,24)
            for j in range(-4,5):
                d=(.465**2-(j*.094)**2)**.5
                box(roof,u,j*.094,4.079,d*2,.028,.021)
    # Folded diamond frames with insulated bases.
    for x in (-6.72,6.43):
        for s in (-1,1):
            for k in (-1,1):
                u=x+k*.77
                for i in range(3):
                    z=3.765+i*.048
                    rod(white,(u,s*.49,z),(u,s*.49,z+.032),.089-i*.01)
                rod(iron,(x,s*.409,3.937),(x+k*1.029,s*.402,4.025),.033)
                rod(steel,(x+k*1.029,s*.402,4.025),(x,s*.377,4.165),.027)
            box(iron,x,s*.484,3.908,1.798,.092,.073)
            rod(iron,(x+s*1.029,-.437,4.025),(x+s*1.029,.437,4.025),.044)
            box(dark,x+s*.09,0,height-.022,.061,1.612,.044)
            for k in (-1,1):
                rod(iron,(x+s*.09,k*.801,height-.023),(x+s*.09,k*.979,height-.112),.017)
    box(grey,8.141,0,3.828,.364,.286,.143,.071)
    rod(iron,(8.141,0,3.889),(8.141,0,4.179),.035)


shell()
cab()
for sign in (-1,1):
    flank(sign)
running_gear()
rooftop()
mesh = bpy.data.meshes.new("Keihan 8000 Mc")
mesh.from_pydata(vertices, [], faces)
for material in materials.values():
    mesh.materials.append(material)
for poly, slot, smooth in zip(mesh.polygons, slots, rounded):
    poly.material_index = slot
    poly.use_smooth = smooth

bm = bmesh.new()
bm.from_mesh(mesh)
bmesh.ops.recalc_face_normals(bm, faces=[f for f in bm.faces if all(not e.is_boundary for e in f.edges)])
bm.to_mesh(mesh)
bm.free()

# Soft paint falloff and cool sky gradients. No images, UVs or external textures.
colors = mesh.color_attributes.new(name="Color", type="BYTE_COLOR", domain="CORNER")
for poly in mesh.polygons:
    m = poly.material_index
    for idx in poly.loop_indices:
        x, y, z = mesh.vertices[mesh.loops[idx].vertex_index].co
        value = 1
        if m in (glass, shine):
            t = min(1, max(0, (z-1.98)/1.1))
            value = .038 + .62*t*t if m == glass else .16 + .38*t*t
            value *= .78 + .20*sin(x*.86 + y + z*.65)
        elif m == gold:
            value = min(1, .65 + (z-1)*.45)
        elif m == red:
            value = min(1, .68 + (z-1.86)*.23)
        elif m in (iron, dark, grey, steel) and z < 1.03:
            value = max(.31, 1.13 - z*.64)
        colors.data[idx].color = (value, value, value, 1)

obj = bpy.data.objects.new("Keihan 8000 Mc", mesh)
bpy.context.collection.objects.link(obj)
obj["dimensions"] = SPEC["note"]
obj["source"] = SPEC["official"]["source"]
bpy.context.view_layer.update()
assert all(abs(a-b)<.001 for a,b in zip(obj.dimensions,(length,width,height))), obj.dimensions[:]


def export(path, codec):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_yup=True,
                              export_vertex_color="ACTIVE", export_extras=True, export_animations=False, **codec)
    data = path.read_bytes()
    doc = json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    triangles = sum(doc["accessors"][p["indices"]]["count"]//3
                    for m in doc["meshes"] for p in m["primitives"])
    print(path.name, len(data), "bytes", triangles, "triangles", doc.get("extensionsUsed"))
    return doc


if "--meshopt-probe" in sys.argv:
    with tempfile.TemporaryDirectory() as tmp:
        export(Path(tmp)/"probe.glb", {"export_meshopt_compression_enable": True})
else:
    doc = export(ROOT/"assets/models/keihan-8000.glb",
                 {"export_draco_mesh_compression_enable": True,
                  "export_draco_mesh_compression_level": 8,
                  "export_draco_position_quantization": 16})
    assert "KHR_draco_mesh_compression" in doc["extensionsRequired"]
