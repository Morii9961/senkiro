"""Mesh batches, materials and export. Arguments and pivots are always glTF metres.

+X forward, +Y up, +Z right, rail top at Y=0. Call setup() once per process with
the series spec before creating any material.
"""
import json
import struct
from contextlib import contextmanager
from functools import lru_cache
from math import cos, pi, radians, sin
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector as V

BOTH = (-1, 1)
SIDES = ((-1, "L"), (1, "R"))
UP = (0, 1, 0)
# sRGB, metallic, roughness. Extra fields: alpha, emission.
BASE_PALETTE = {
    "brushed": ("c1c7cd", .92, .256), "dull": ("a3a9ad", .85, .384), "alloy": ("bac4cb", .68, .4),
    "inox": ("dce4ea", .92, .23), "roof": ("a0a8ad", .32, .63),
    "graphite": ("343e47", .55, .53), "cast": ("555961", .52, .63),
    "rubber": ("21252a", 0, .8), "mask": ("0d161b", .18, .14),
    "green": ("88c62c", .08, .32), "header": ("ffffff", .35, .29), "door": ("ffffff", .35, .29),
    "front": ("ffffff", .09, .28), "train_glass": ("102f2c", .18, .059, .41),
    "ivory": ("e8e7df", .04, .54), "white": ("faf9ee", .09, .36),
    "grip": ("ffffff", 0, .85), "pad": ("ffffff", 0, .92),
    "moquette": ("ffffff", 0, .94), "print": ("ffffff", 0, .68),
    "strap": ("8ec843", .04, .52), "amber": ("ffb831", .1, .48),
    "copper": ("a36842", .66, .42), "console": ("314354", .16, .44),
    "red": ("c73726", .11, .35), "cyan": ("50d3d0", .1, .28, 1, 1),
    "lamp": ("fff2da", 0, .27, 1, 5), "head": ("e8f6ff", 0, .15, 1, 8),
    "tail": ("431419", .26, .22),
    **{k: ("ffffff", 0, .25, 1, .75) for k in ("speed", "monitor", "lcd", "exit")},
    "destination": ("ffffff", 0, .42, 1, 1.65), "side_led": ("ffffff", 0, .42, 1, 1.65),
    "apron": ("373b40", .48, .48), "cab_glass": ("102532", .3, .095, .61),
    "labels": ("ffffff", .05, .41), "service_id": ("ffffff", 0, .46, 1, 1.55),
    "frit": ("080f12", .22, .15), "seam": ("626970", .84, .29),
    "service": ("505458", .39, .72), "switch": ("22292b", .18, .51),
}
BASE_TEXTURED = {"labels", "service_id", "header", "side_led", "speed", "monitor", "lcd", "exit",
                 "destination", "grip", "print", "front", "door", "moquette", "pad"}
STEEL = {"brushed", "dull"}
# "paint": true in a spec starts from these: a metallic base coat below a clear lacquer.
PAINT = {"metallic": .45, "roughness": .38, "clearcoat": .92, "clearcoatRoughness": .06}
FLAT_SPECULAR = {"side_led", "destination", "labels", "service_id"}
UV_SCALE = {"grip": 5, "pad": 8, "moquette": 8, "brushed": .49, "dull": .49}
PALETTE, TEX, OPTIONS, MESH = {}, set(), {}, {}
ART = Path()


def setup(art, materials=None, mesh=None):
    """materials: {name: {color, metallic, roughness, alpha, emission, texture, uvScale, paint, clearcoat, clearcoatRoughness, ...}}

    unlit: colour of a lamp lens that is switched off; color and texture then feed the emission only.
    """
    global ART
    ART = Path(art)
    PALETTE.clear()
    PALETTE.update(BASE_PALETTE)
    TEX.clear()
    TEX.update(STEEL | BASE_TEXTURED)
    OPTIONS.clear()
    MESH.clear()
    MESH.update({"smoothAngleDeg": None, **(mesh or {})})
    for k, v in (materials or {}).items():
        assert not (v.get("paint") and k in STEEL), k + ": bare steel is not lacquered"
        v = {**(PAINT if v.get("paint") else {}), **v}
        old = PALETTE.get(k, ("ffffff", 0, .5))
        row = [v.get("color", old[0]), v.get("metallic", old[1]), v.get("roughness", old[2])]
        alpha = v.get("alpha", old[3] if len(old) > 3 else None)
        glow = v.get("emission", old[4] if len(old) > 4 else None)
        if alpha is not None or glow is not None:
            row.append(1 if alpha is None else alpha)
        if glow is not None:
            row.append(glow)
        PALETTE[k] = tuple(row)
        if v.get("texture"):
            TEX.add(k)
        elif v.get("texture") is False:
            TEX.discard(k)
        OPTIONS[k] = v


def xyz(p):
    return p[0], -p[2], p[1]


def material(k):
    name = "mat_v3_" + k  # the runtime binds lamps, glass and screens by this prefix
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF").inputs
    c, metal, rough, *extra = PALETTE[k]
    opt = OPTIONS.get(k, {})
    rgba = (*[((v / 255 + .055) / 1.055) ** 2.4 for v in bytes.fromhex(c)], 1)
    bs["Base Color"].default_value = rgba
    bs["Metallic"].default_value = metal
    bs["Roughness"].default_value = rough
    if k in FLAT_SPECULAR or opt.get("flatSpecular"):
        bs["Specular IOR Level"].default_value = .08
    if k == "train_glass":
        bs["IOR"].default_value = 1.52
        bs["Coat Weight"].default_value = .78
        bs["Coat Roughness"].default_value = .045
        bs["Specular IOR Level"].default_value = .58
    if "clearcoat" in opt:  # exported as KHR_materials_clearcoat
        bs["Coat Weight"].default_value = opt["clearcoat"]
        bs["Coat Roughness"].default_value = opt.get("clearcoatRoughness", .06)
    if extra and extra[0] < 1:
        m.surface_render_method = "BLENDED"
        bs["Alpha"].default_value = extra[0]
    if len(extra) == 2:
        bs["Emission Color"].default_value = rgba
        bs["Emission Strength"].default_value = extra[1]
    if "unlit" in opt:
        bs["Base Color"].default_value = (*[((v / 255 + .055) / 1.055) ** 2.4 for v in bytes.fromhex(opt["unlit"])], 1)
    if k in STEEL:
        import steel
        steel.connect(m, bs, k, ART)
    elif k in TEX:
        im = m.node_tree.nodes.new("ShaderNodeTexImage")
        im.image = bpy.data.images.load(str(ART / (k + ".png")))
        for target in (["Base Color"] if "unlit" not in opt else []) + (["Emission Color"] if len(extra) == 2 else []):
            m.node_tree.links.new(im.outputs["Color"], bs[target])
        if opt.get("alphaClip"):
            # A Round node is what the glTF exporter writes as alphaMode MASK.
            clip = m.node_tree.nodes.new("ShaderNodeMath")
            clip.operation = "ROUND"
            m.node_tree.links.new(im.outputs["Alpha"], clip.inputs[0])
            m.node_tree.links.new(clip.outputs[0], bs["Alpha"])
    return m


def node(name, at=(0, 0, 0), mesh=None, parent=None, **props):
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.location = xyz(at)
    ob.parent = parent
    for k, v in props.items():
        ob[k] = v
    return ob


@lru_cache(None)
def block(w, h, d, r, steps):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=list(bm.verts))
    if r:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r, min(w, h, d) * .49),
                        segments=steps, profile=.5, affect='EDGES')
    faces = [[v.co.copy() for v in f.verts] for f in bm.faces]
    bm.free()
    return faces


def outline(w, h, r, n=8):
    return [(sx * (w / 2 - r) + r * cos(t), sy * (h / 2 - r) + r * sin(t))
            for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1)))
            for j in range(n + 1) for t in [(i + j / n) * pi / 2]]


def spline(points, steps=6):
    """Centripetal-free Catmull-Rom through the control points, end points included."""
    p = [V(q) for q in points]
    p = [2 * p[0] - p[1], *p, 2 * p[-1] - p[-2]]
    out = []
    for i in range(1, len(p) - 2):
        a, b, c, d = p[i - 1:i + 3]
        for j in range(steps):
            t = j / steps
            out.append(.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t
                             + (3 * b - a - 3 * c + d) * t ** 3))
    return out + [p[-2]]


def rounded(points, r, n=6):
    """Polyline with every interior corner replaced by a tangent arc of radius r."""
    p = [V(q) for q in points]
    out = [p[0]]
    for a, b, c in zip(p, p[1:], p[2:]):
        u, v = (a - b), (c - b)
        half = u.angle(v) / 2
        cut = min(r / max(.05, abs(sin(half) / cos(half))), u.length * .49, v.length * .49)
        u, v = u.normalized() * cut, v.normalized() * cut
        out += [b + u * (1 - t) ** 2 + v * t * t for t in (i / n for i in range(n + 1))]
    return out + [p[-1]]


class Batch:
    def __init__(self):
        self.verts, self.faces, self.attrs, self.slots = [], [], [], []

    def face(self, k, pts, uv=None):
        if k not in self.slots:
            self.slots.append(k)
        if k in TEX and uv is None:
            scale = OPTIONS.get(k, {}).get("uvScale") or UV_SCALE.get(k, 1)
            uv = [((x + z) * scale, (y - 1.06 if k in STEEL else y + z * .3) * scale) for x, y, z in pts]
        start = len(self.verts)
        self.verts.extend(map(xyz, pts))
        self.faces.append(range(start, len(self.verts)))
        self.attrs.append((self.slots.index(k), uv))

    def face_out(self, start, s):
        """Turn steel added since start towards the side s: its normal map and its smoothing need that."""
        for i in range(start, len(self.faces)):
            index, uv = self.attrs[i]
            if self.slots[index] not in STEEL:
                continue
            at = self.faces[i]
            pts = self.verts[at.start:at.stop]  # Blender axes: +Z of the model is -Y
            if s * sum(a[2] * b[0] - a[0] * b[2] for a, b in zip(pts, pts[1:] + pts[:1])) > 0:
                self.verts[at.start:at.stop] = pts[::-1]
                self.attrs[i] = index, uv and uv[::-1]

    def box(self, k, x, y, z, w, h, d, r=0, steps=2, tilt=0):
        for f in block(w, h, d, r, steps):
            self.face(k, [(x + a * cos(tilt) - b * sin(tilt), y + a * sin(tilt) + b * cos(tilt), z + c)
                          for a, b, c in f])

    def join(self, k, a, b):
        for i in range(len(a)):
            self.face(k, [a[i - 1], a[i], b[i], b[i - 1]])

    def strip(self, k, a, b, uv=None):
        """Open ribbon between two polylines of equal length."""
        for i in range(1, len(a)):
            self.face(k, [a[i - 1], a[i], b[i], b[i - 1]],
                      uv and [uv(i - 1, 0), uv(i, 0), uv(i, 1), uv(i - 1, 1)])

    def solid(self, k, a, b):
        self.join(k, a, b)
        self.face(k, a[::-1])
        self.face(k, b)

    def prism(self, k, section, x0, x1):
        """Extrude a (y, z) section along X."""
        self.solid(k, *[[(x, y, z) for y, z in section] for x in (x0, x1)])

    def rod(self, k, a, b, r, n=12, r2=None):
        axis = (V(b) - V(a)).normalized()
        u = V((0, 1, 0)) if abs(axis.z) == 1 else axis.orthogonal().normalized()
        v = axis.cross(u)
        ring = [u * cos(2 * pi * i / n) + v * sin(2 * pi * i / n) for i in range(n)]
        self.solid(k, *[[V(p) + t * rad for t in ring] for p, rad in ((a, r), (b, r2 or r))])

    def lathe(self, k, base, axis, profile, n=32):
        """Revolve (distance along axis, radius) pairs around axis from base."""
        axis = V(axis).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        rings = [[V(base) + axis * d + r * (u * cos(2 * pi * i / n) + v * sin(2 * pi * i / n))
                  for i in range(n)] for d, r in profile]
        for a, b in zip(rings, rings[1:]):
            self.join(k, a, b)
        self.face(k, rings[0][::-1])
        self.face(k, rings[-1])

    def tube(self, k, path, r, n=10):
        prev = None
        for i, p in enumerate(path):
            axis = (V(path[min(i + 1, len(path) - 1)]) - V(path[max(i - 1, 0)])).normalized()
            u = axis.orthogonal().normalized() if i == 0 else v.cross(axis).normalized()
            v = axis.cross(u)
            ring = [V(p) + r * (u * cos(2 * pi * j / n) + v * sin(2 * pi * j / n)) for j in range(n)]
            if prev:
                self.join(k, prev, ring)
            prev = ring

    def panel(self, k, center, u, v, w, h):
        self.face(k, [V(center) + V(u) * (w * (a - .5)) + V(v) * (h * (b - .5))
                      for a, b in ((0, 0), (1, 0), (1, 1), (0, 1))], [(0, 0), (1, 0), (1, 1), (0, 1)])

    def plate(self, center, right, w, h, rect, up=UP, inset=3, k="labels"):
        """Decal quad. rect is x, y, width, height in a 2048 px atlas: labels, or the clipped decals."""
        x, y, a, b = rect
        self.face(k, [V(center) + V(right) * ((u - .5) * w) + V(up) * ((v - .5) * h)
                      for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))],
                  [((x + inset + (a - 2 * inset) * u) / 2048, 1 - (y + inset + (b - 2 * inset) * (1 - v)) / 2048)
                   for u, v in ((0, 0), (1, 0), (1, 1), (0, 1))])

    def emit(self, name, pivot=(0, 0, 0), parent=None, **props):
        inset = MESH.get("inset")
        if inset:
            # Narrower bodies reuse every side fitting: |Z| beyond 1.25 m moves in, blended from 1.10 m.
            self.verts = [(x, y - (1 if y > 0 else -1) * inset * min(1, max(0, (abs(y) - 1.10) / .15)), z)
                          for x, y, z in self.verts]
        mesh = bpy.data.meshes.new(name)
        origin = V(xyz(pivot))
        mesh.from_pydata([V(p) - origin for p in self.verts], [], self.faces)
        for k in self.slots:
            mesh.materials.append(material(k))
        if TEX.intersection(self.slots):
            layer = mesh.uv_layers.new()
        for poly, (index, uv) in zip(mesh.polygons, self.attrs):
            poly.material_index = index
            if uv and self.slots[index] in TEX:
                for j, t in zip(poly.loop_indices, uv):
                    layer.data[j].uv = t
        angle = MESH["smoothAngleDeg"]
        bm = bmesh.new()
        bm.from_mesh(mesh)
        if MESH.get("taper"):
            lean(bm, origin, MESH["taper"])
        if angle:
            bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        # Tangent generation requires triangles or quads.
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.to_mesh(mesh)
        bm.free()
        if angle:
            mesh.shade_smooth()
            mesh.set_sharp_from_angle(angle=radians(angle))
        pos = V(pivot)
        if parent:
            a, b, c = parent.location
            pos -= V((a, c, -b))
        return node(name, pos, mesh, parent, **props)


def taper_at(points, y):
    """Inward shift of the car side at height y, linear between the given [y, shift] points."""
    if y <= points[0][0]:
        return points[0][1]
    for (a, p), (b, q) in zip(points, points[1:]):
        if y <= b:
            return p + (q - p) * (y - a) / (b - a)
    return points[-1][1]


def lean(bm, origin, points):
    """Bend side fittings to the body section: cut them at the given heights, then move |Z| > 1.25 m inwards."""
    for y, _ in points:
        faces = [f for f in bm.faces if max(abs(v.co.y + origin.y) for v in f.verts) > 1.10]
        geom = {e for f in faces for e in (f, *f.edges, *f.verts)}
        if not geom:
            return
        order = {"BMVert": 0, "BMEdge": 1, "BMFace": 2}
        geom = sorted(geom, key=lambda g: (order[type(g).__name__], g.index))
        bmesh.ops.bisect_plane(bm, geom=geom, dist=1e-6, plane_co=(0, 0, y - origin.z), plane_no=(0, 0, 1))
        for seq in (bm.verts, bm.edges, bm.faces):
            seq.index_update()
    for v in bm.verts:
        w = v.co.y + origin.y
        v.co.y -= (1 if w > 0 else -1) * taper_at(points, v.co.z + origin.z) * min(1, max(0, (abs(w) - 1.10) / .15))


@contextmanager
def taper(points):
    """Give the car sides a tumblehome while the block runs. points is None or [[y, inward shift], ...] upwards."""
    MESH["taper"] = points
    try:
        yield
    finally:
        MESH.pop("taper")


@contextmanager
def upright():
    """Emit furniture that stands clear of the walls without the tumblehome."""
    points = MESH["taper"]
    MESH["taper"] = None
    try:
        yield
    finally:
        MESH["taper"] = points


@contextmanager
def inset(value):
    """Bring the car sides in by value while the block runs."""
    old = MESH.get("inset")
    MESH["inset"] = value
    try:
        yield
    finally:
        MESH["inset"] = old


@contextmanager
def plain():
    """Emit parts written in true coordinates: neither tumblehome nor inset applies."""
    old = {k: MESH.get(k) for k in ("taper", "inset")}
    MESH.update({"taper": None, "inset": None})
    try:
        yield
    finally:
        MESH.update(old)


def export(path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.context.scene["dracoLevel"] = 8
    bpy.context.scene["positionBits"] = 16
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", export_yup=True, export_tangents=True,
        export_extras=True, export_animations=False, export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=8, export_draco_position_quantization=16,
        export_draco_texcoord_quantization=16, export_draco_normal_quantization=12)
    raw = path.read_bytes()
    doc = json.loads(raw[20:20 + struct.unpack_from("<I", raw, 12)[0]])
    assert "KHR_draco_mesh_compression" in doc["extensionsRequired"]
    tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for m in doc["meshes"] for p in m["primitives"])
    print("EXPORT", path.name, len(raw), tris, len(doc["nodes"]), flush=True)
