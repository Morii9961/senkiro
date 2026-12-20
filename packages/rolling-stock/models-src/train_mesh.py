"""Blender geometry and export for one lead car per background process (metres)."""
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


def rod(mat, start, end, rad, n=8):
    v = (Vector(end) - Vector(start)).normalized()
    u = v.orthogonal().normalized()
    w = v.cross(u)
    rim = [rad*(u*cos(i*2*pi/n)+w*sin(i*2*pi/n)) for i in range(n)]
    a, b = [loop([Vector(p)+r for r in rim]) for p in (start, end)]
    join(mat, a, b, True)
    face(mat, a[::-1])
    face(mat, b)


def running_gear(back, gauge, radius, axle, centers=(-6.27,6.27)):
    box(dark,.064,0,.948,17.802,2.502,.165)
    for center in centers:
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



def finish(name, note, source):
    mesh = bpy.data.meshes.new(name)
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

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj["dimensions"] = note
    obj["source"] = source
    bpy.context.view_layer.update()
    return obj


def export(path, codec):
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_yup=True,
                              export_vertex_color="ACTIVE", export_extras=True, export_animations=False, **codec)
    data = path.read_bytes()
    doc = json.loads(data[20:20+struct.unpack_from("<I",data,12)[0]])
    triangles = sum(doc["accessors"][p["indices"]]["count"]//3
                    for m in doc["meshes"] for p in m["primitives"])
    print(path.name, len(data), "bytes", triangles, "triangles", doc.get("extensionsUsed"))
    assert len(data) <= 400_000, path
    assert sum(f.stat().st_size for f in path.parent.glob("*.glb")) <= 6 * 1024 * 1024
    return doc



def write_model(slug):
    if "--meshopt-probe" in sys.argv:
        with tempfile.TemporaryDirectory() as tmp:
            export(Path(tmp)/"probe.glb", {"export_meshopt_compression_enable": True})
    else:
        doc = export(ROOT/"assets/models"/f"{slug}.glb",
                     {"export_draco_mesh_compression_enable": True,
                      "export_draco_mesh_compression_level": 8,
                      "export_draco_position_quantization": 16})
        assert "KHR_draco_mesh_compression" in doc["extensionsRequired"]
