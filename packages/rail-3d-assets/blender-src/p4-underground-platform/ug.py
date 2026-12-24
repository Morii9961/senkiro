"""Materials, metre-scaled UVs, sweeps and export on top of p4-fleet/common/kit.py (read only)."""
import json
import struct
import sys
from math import cos, pi, radians, sin
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path[:0] = [str(HERE), str(HERE.parent / "p4-fleet" / "common")]
import bmesh  # noqa: E402
import bpy  # noqa: E402
import kit  # noqa: E402
import sections as sec  # noqa: E402
from kit import BOTH, V, node, outline  # noqa: E402, F401

# Plain finishes: sRGB, metallic, roughness, alpha, emission strength.
PLAIN = {
    "nosing": ("3a3d40", 0, .72), "drain": ("24272a", .1, .7), "inox": ("d3d6d6", .95, .26), "zinc": ("9ea5a8", .8, .46),
    "alloy": ("b9bec1", .85, .4), "rail": ("8b8782", .9, .3), "ceiling": ("e6e6e1", .1, .5), "white": ("eeeee9", 0, .42),
    "service": ("8f969a", .45, .5), "cable": ("1b1d1f", 0, .62), "cable_grey": ("5c6164", 0, .6), "stone_dark": ("3a3b3e", 0, .3),
    "rubber": ("191b1d", 0, .85), "graphite": ("33383c", .5, .5), "cast": ("555a5e", .6, .6), "yellow": ("e2a50f", 0, .64),
    "red": ("b8261f", .05, .4), "green": ("1f7a4a", .05, .4), "ivory": ("e6e2d6", .05, .4), "glass": ("dfeeea", 0, .05, .16),
    "door_paint": ("9aa3a6", .25, .42), "fence": ("f1f1ec", .1, .38), "dark": ("0c0d0e", 0, .9),
    "psd_white": ("eceeed", .12, .34), "psd_grey": ("8d9599", .3, .4), "psd_band": ("c8452f", .05, .36), "mask": ("0c1013", .1, .12),
    "lamp_line": ("fbf6ea", 0, .4, 1, 7), "lamp_cove": ("fff1d8", 0, .4, 1, 5), "lamp_tunnel": ("f4f7ff", 0, .4, 1, 9),
    "lamp_door": ("ff5a36", 0, .35, 1, 1.2), "lamp_call": ("ffd9a0", 0, .35, 1, 1.5),
}
FACTOR = {"accent": "b85c78"}       # white tile texture times this colour, which the runtime may change
STRENGTH = {"steel": .6}
ART = Path()
PREFIX = "mat_ug_"


def setup(art):
    global ART
    ART = Path(art)


def linear(h):
    return (*[((v / 255 + .055) / 1.055) ** 2.4 if v > 10 else v / 255 / 12.92 for v in bytes.fromhex(h)], 1)


def material(k):
    name = PREFIX + k
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.use_backface_culling = "glass" not in k      # written as doubleSided: false
    tree = m.node_tree
    bs = tree.nodes.get("Principled BSDF").inputs

    def image(suffix, data):
        t = tree.nodes.new("ShaderNodeTexImage")
        t.image = bpy.data.images.load(str(ART / (k + suffix)), check_existing=True)
        if data:
            t.image.colorspace_settings.name = "Non-Color"
        return t
    if k in sec.TILE:
        base = image("_base.jpg", False).outputs["Color"]
        if k in FACTOR:
            mul = tree.nodes.new("ShaderNodeMix")
            mul.data_type, mul.blend_type = "RGBA", "MULTIPLY"
            mul.inputs[0].default_value = 1
            tree.links.new(base, mul.inputs[6])
            mul.inputs[7].default_value = linear(FACTOR[k])
            base = mul.outputs[2]
        tree.links.new(base, bs["Base Color"])
        split = tree.nodes.new("ShaderNodeSeparateColor")
        tree.links.new(image("_orm.jpg", True).outputs["Color"], split.inputs[0])
        tree.links.new(split.outputs[1], bs["Roughness"])
        tree.links.new(split.outputs[2], bs["Metallic"])
        normal = tree.nodes.new("ShaderNodeNormalMap")
        normal.inputs["Strength"].default_value = STRENGTH.get(k, 1)
        tree.links.new(image("_normal.jpg", True).outputs["Color"], normal.inputs["Color"])
        tree.links.new(normal.outputs["Normal"], bs["Normal"])
        # The exporter reads occlusion from a group with this name.
        group = bpy.data.node_groups.get("glTF Material Output")
        if group is None:
            group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
            group.interface.new_socket("Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
        extra = tree.nodes.new("ShaderNodeGroup")
        extra.node_tree = group
        tree.links.new(split.outputs[0], extra.inputs["Occlusion"])
        return m
    if k == "mark":
        t = image(".png", False)
        tree.links.new(t.outputs["Color"], bs["Base Color"])
        tree.links.new(t.outputs["Alpha"], bs["Alpha"])
        bs["Roughness"].default_value = .55
        m.surface_render_method = "BLENDED"
        return m
    c, metal, rough, *extra = PLAIN[k]
    bs["Base Color"].default_value = linear(c)
    bs["Metallic"].default_value = metal
    bs["Roughness"].default_value = rough
    if extra and extra[0] < 1:
        m.surface_render_method = "BLENDED"
        bs["Alpha"].default_value = extra[0]
        bs["IOR"].default_value = 1.5
    if len(extra) == 2:
        bs["Emission Color"].default_value = linear(c)
        bs["Emission Strength"].default_value = extra[1]
    return m


class Batch(kit.Batch):
    def face(self, k, pts, uv=None):
        if k not in self.slots:
            self.slots.append(k)
        if uv is None and k in sec.TILE:
            a, b = V(pts[1]) - V(pts[0]), V(pts[2]) - V(pts[1])
            n = [abs(c) for c in a.cross(b)]
            tu, tv = sec.TILE[k]
            if n[1] >= max(n[0], n[2]):
                uv = [(p[2] / tu, p[0] / tv) for p in pts]
            elif n[2] >= n[0]:
                uv = [(p[1] / tu, p[0] / tv) for p in pts]
            else:
                uv = [(p[1] / tu, p[2] / tv) for p in pts]
        start = len(self.verts)
        self.verts.extend(map(kit.xyz, pts))
        self.faces.append(range(start, len(self.verts)))
        self.attrs.append((self.slots.index(k), uv))

    def cut(self, k, x0, x1, y0, y1, z, thick, holes=(), face=1):
        """Vertical plate in the X-Y plane with rectangular holes (x0, y0, x1, y1)."""
        xs = sorted({x0, x1, *[v for h in holes for v in (h[0], h[2]) if x0 < v < x1]})
        ys = sorted({y0, y1, *[v for h in holes for v in (h[1], h[3]) if y0 < v < y1]})
        solid = {(i, j): not any(h[0] < (a + b) / 2 < h[2] and h[1] < (c + d) / 2 < h[3] for h in holes)
                 for i, (a, b) in enumerate(zip(xs, xs[1:])) for j, (c, d) in enumerate(zip(ys, ys[1:]))}
        lo, hi = z - thick / 2, z + thick / 2
        for (i, j), on in solid.items():
            if not on:
                continue
            a, b, c, d = xs[i], xs[i + 1], ys[j], ys[j + 1]
            self.face(k, [(a, c, hi), (b, c, hi), (b, d, hi), (a, d, hi)])
            self.face(k, [(b, c, lo), (a, c, lo), (a, d, lo), (b, d, lo)])
            if not solid.get((i - 1, j)):
                self.face(k, [(a, c, lo), (a, c, hi), (a, d, hi), (a, d, lo)])
            if not solid.get((i + 1, j)):
                self.face(k, [(b, c, hi), (b, c, lo), (b, d, lo), (b, d, hi)])
            if not solid.get((i, j - 1)):
                self.face(k, [(a, c, lo), (b, c, lo), (b, c, hi), (a, c, hi)])
            if not solid.get((i, j + 1)):
                self.face(k, [(a, d, hi), (b, d, hi), (b, d, lo), (a, d, lo)])

    def turn(self, other, to):
        """Take over the faces of another batch, moved by to(x, y, z), keeping them facing outwards."""
        a, b, c, o = (V(to(*p)) for p in ((1, 0, 0), (0, 1, 0), (0, 0, 1), (0, 0, 0)))
        flip = (a - o).cross(b - o).dot(c - o) < 0
        for f, (i, uv) in zip(other.faces, other.attrs):
            pts = [to(x, z, -y) for x, y, z in other.verts[f.start:f.stop]]
            self.face(other.slots[i], pts[::-1] if flip else pts, uv and (uv[::-1] if flip else uv))

    def drum(self, k, x, z, r, y0, y1, n=64, r2=None):
        """Vertical cylinder wall, texture columns around it and rows up it."""
        tu, tv = sec.TILE.get(k, (1, 1))
        around = max(1, round(2 * pi * r / tu))
        r2 = r if r2 is None else r2
        for i in range(n):
            a, b = 2 * pi * i / n, 2 * pi * (i + 1) / n
            p = [(x + q * cos(t), y, z - q * sin(t)) for q, y, t in ((r, y0, a), (r, y0, b), (r2, y1, b), (r2, y1, a))]
            self.face(k, p, [(i / n * around, y0 / tv), ((i + 1) / n * around, y0 / tv),
                             ((i + 1) / n * around, y1 / tv), (i / n * around, y1 / tv)])

    def disc(self, k, x, y, z, r0, r1, up=1, n=64):
        for i in range(n):
            a, b = 2 * pi * i / n, 2 * pi * (i + 1) / n
            q = [(x + r * cos(t), y, z - r * sin(t)) for r, t in ((r0, a), (r1, a), (r1, b), (r0, b))]
            if r0 == 0:
                q = q[:3]
            self.face(k, q if up > 0 else q[::-1])

    def sweep(self, s, x0, x1, place, flip=False):
        """Straight run of a section. place maps (u, v) to (y, z); flip when place mirrors u."""
        pts = s["points"]
        length = sec.perimeter(pts, s["closed"])
        tu, tv = s["tileM"] or (1, 1)
        ring = list(zip(pts, pts[1:] + (pts[:1] if s["closed"] else [])))
        for i, (p, q) in enumerate(ring):
            (ya, za), (yb, zb) = place(*p), place(*q)
            f = [(x0, ya, za), (x0, yb, zb), (x1, yb, zb), (x1, ya, za)]
            uv = [(length[i] / tu, x0 / tv), (length[i + 1] / tu, x0 / tv), (length[i + 1] / tu, x1 / tv), (length[i] / tu, x1 / tv)]
            self.face(s["material"], f[::-1] if flip else f, uv[::-1] if flip else uv)
        if s["closed"]:
            for x, turn in ((x0, True), (x1, False)):
                cap = [(x, *place(*p)) for p in pts]
                self.face(s["material"], cap[::-1] if turn != flip else cap)

    def emit(self, name, pivot=(0, 0, 0), parent=None, angle=32, **props):
        if not self.faces:
            return None
        mesh = bpy.data.meshes.new(name)
        origin = V(kit.xyz(pivot))
        mesh.from_pydata([V(p) - origin for p in self.verts], [], self.faces)
        for k in self.slots:
            mesh.materials.append(material(k))
        textured = [k in sec.TILE or k == "mark" for k in self.slots]
        layer = mesh.uv_layers.new() if any(textured) else None
        for poly, (index, uv) in zip(mesh.polygons, self.attrs):
            poly.material_index = index
            if uv and textured[index]:
                for j, t in zip(poly.loop_indices, uv):
                    layer.data[j].uv = t
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5)
        bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        bm.to_mesh(mesh)
        bm.free()
        mesh.shade_smooth()
        mesh.set_sharp_from_angle(angle=radians(angle))
        pos = V(pivot)
        if parent:
            a, b, c = parent.location
            pos -= V((a, c, -b))
        ob = node(name, pos, mesh, parent, **props)
        # Large flat faces keep their own normal beside small bevels.
        w = ob.modifiers.new("weighted", "WEIGHTED_NORMAL")
        w.keep_sharp = True
        return ob


def platform_place(side, half=sec.ISLAND_WIDTH / 2):
    """Track frame to platform coordinates for the edge at z = side * half."""
    return lambda u, v: (v - sec.SURFACE, side * (half + sec.EDGE - u))


def runs(module, spans, sides=(1, -1), half=sec.ISLAND_WIDTH / 2, skip=()):
    """Emit every continuous part of a module as its own node. spans(node) gives the x ranges."""
    nodes = {}
    for s in sec.sections(module):
        if s["node"] in skip:
            continue
        b = nodes.setdefault(s["node"], Batch())
        for x0, x1 in spans(s):
            if s["frame"] == "track" and module.startswith(("island", "side")):
                for side in sides:
                    # Track right is +z, so the edge at +z sees the profile mirrored.
                    b.sweep(s, x0, x1, platform_place(side, half), side > 0)
            elif s["frame"] == "track":
                b.sweep(s, x0, x1, lambda u, v: (v, u))
                if s["sides"] == 2:
                    b.sweep(s, x0, x1, lambda u, v: (v, -u), True)
            elif s["frame"] == "back":
                b.sweep(s, x0, x1, lambda u, v: (v, u - sec.SIDE_WIDTH / 2))
            else:
                b.sweep(s, x0, x1, lambda u, v: (v, u))
                if s["sides"] == 2:
                    b.sweep(s, x0, x1, lambda u, v: (v, -u), True)
    for name, b in nodes.items():
        b.emit(name)
    return nodes


def studs(b, x0, x1, side, half):
    """Raised dots and inner-line bars of JIS T 9251 on the swept blocks."""
    n = round((x1 - x0) / .3)
    for i in range(n):
        x = x0 + .15 + i * .3
        for j in range(5):
            for k in range(5):
                u, z = x + (j - 2) * .06, side * (half - sec.GUIDE[0] - .15 + (k - 2) * .06)
                ring = [[(u + r * cos(2 * pi * t / 16), h, z - r * sin(2 * pi * t / 16)) for t in range(16)]
                        for r, h in ((.011, .0002), (.0098, .0032), (.0082, .0046), (.006, .005))]
                for lo, hi in zip(ring, ring[1:]):
                    b.join("yellow", lo, hi)
                b.face("yellow", ring[-1])
        z = side * (half - sec.GUIDE[1] - .05)
        rings = [[(x + u, h, z - v) for u, v in outline(w, d, d * .49, 5)]
                 for h, w, d in ((.0002, .286, .027), (.0036, .280, .021), (.005, .276, .017))]
        for lo, hi in zip(rings, rings[1:]):
            b.join("yellow", lo, hi)
        b.face("yellow", rings[-1])


def export(path):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", export_yup=True, export_tangents=True, export_apply=True,
        export_extras=True, export_animations=False, export_image_format="AUTO",
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=8,
        export_draco_position_quantization=16, export_draco_texcoord_quantization=16, export_draco_normal_quantization=12)
    raw = path.read_bytes()
    doc = json.loads(raw[20:20 + struct.unpack_from("<I", raw, 12)[0]])
    tris = sum(doc["accessors"][p["indices"]]["count"] // 3 for m in doc.get("meshes", []) for p in m["primitives"])
    print("EXPORT", path.name, len(raw), tris, len(doc["nodes"]), flush=True)
