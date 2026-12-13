"""Small mesh primitives in Blender coordinates (metres, X forward, Y left)."""
from math import cos, sin, pi
import json
from pathlib import Path

import bpy
from paint import paint
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[4]
SPEC = json.loads((ROOT / "docs/3d-research/e235-dimensions.json").read_text(encoding="utf8"))
CONTRACT = SPEC["blenderContract"]
CARS = SPEC["carTemplates"]
SIDES = [(1, "L"), (-1, "R")]
BODY, MATTE, GREEN, MASK, GLASS, ROOF, AC, SILVER, SEAL, DARK, STEEL, HEAD, TAIL, DEST, WALL, FLOOR, SEAT, POLE, STRAP, INNER, LIGHT, SCREEN = range(22)
PALETTE = [
    ("959A9F", .86, .29), ("797F88", .72, .42), ("90D334", .06, .36),
    ("14181E", .1, .14), ("121F25", .05, .08), ("8E959E", .14, .74),
    ("AEB5BD", .25, .56), ("383C42", .38, .52), ("22252A", 0, .82),
    ("2E333B", .45, .68), ("8A9098", .88, .28), ("FFF5DC", 0, .18),
    ("E52820", 0, .20), ("121417", 0, .22), ("E8E7E1", .02, .62),
    ("6C7178", 0, .78), ("6FA838", 0, .88), ("D2D6DC", .90, .24),
    ("84BD3E", 0, .58), ("D8E8E2", 0, .06), ("F6F9FF", 0, .30), ("181C22", 0, .20)
]


def rgb(index):
    return tuple(((v / 255 + .055) / 1.055) ** 2.4 for v in bytes.fromhex(PALETTE[index][0]))


def material(index):
    name = CONTRACT["materialSlots"][index]
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = index == INNER
    bsdf = mat.node_tree.nodes.get("Principled BSDF").inputs
    bsdf["Base Color"].default_value = (*rgb(index), 1)
    bsdf["Metallic"].default_value, bsdf["Roughness"].default_value = PALETTE[index][1:]
    if index in (HEAD, TAIL, LIGHT, DEST, SCREEN):
        bsdf["Emission Color"].default_value = (*rgb(index), 1)
        bsdf["Emission Strength"].default_value = {HEAD: .6, TAIL: .5, LIGHT: 1.8}.get(index, .3)
    if index in (INNER, GLASS):
        mat.surface_render_method = "BLENDED"
        bsdf["Alpha"].default_value = .14 if index == INNER else .84
    if index in (GREEN, DEST, FLOOR):
        paint(mat, {GREEN: "dots", DEST: "route", FLOOR: "floor"}[index])
    return mat


def node(name, parent=None, at=(0, 0, 0), mesh=None):
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = at
    return obj


def rounded(w, h, r, steps=4):
    if not r:
        return [(-w/2, -h/2), (w/2, -h/2), (w/2, h/2), (-w/2, h/2)]
    return [(sx*(w/2-r)+r*cos(a), sy*(h/2-r)+r*sin(a))
            for i, (sx, sy) in enumerate([(1, 1), (-1, 1), (-1, -1), (1, -1)])
            for j in range(steps+1) for a in [(i+j/steps)*pi/2]]


class Mesh:
    def __init__(self):
        self.vertices, self.polygons, self.slots = [], [], []

    def face(self, mat, points, uv=None, smooth=False, tint=None):
        start = len(self.vertices)
        self.vertices.extend(points)
        if mat not in self.slots:
            self.slots.append(mat)
        self.polygons.append((range(start, len(self.vertices)), self.slots.index(mat), uv, smooth, tint))

    def bridge(self, mat, a, b):
        for i in range(len(a)):
            self.face(mat, [a[i-1], a[i], b[i], b[i-1]])

    def solid(self, mat, a, b):
        self.bridge(mat, a, b)
        self.face(mat, a[::-1])
        self.face(mat, b)

    def box(self, mat, x, y, z, w, d, h, radius=0):
        outline = rounded(w, d, radius, 3)
        self.solid(mat, *[[(x+u, y+v, height) for u, v in outline] for height in (z-h/2, z+h/2)])

    def rod(self, mat, start, end, radius, n=8):
        direction = (Vector(end)-Vector(start)).normalized()
        # Align a tread vertex to the rail instead of resting on a polygon chord.
        u = Vector((0, 0, 1)) if abs(direction.y) == 1 else direction.orthogonal().normalized()
        v = direction.cross(u)
        ring = [radius*(u*cos(2*pi*i/n)+v*sin(2*pi*i/n)) for i in range(n)]
        self.solid(mat, *[[Vector(p)+a for a in ring] for p in (start, end)])

    def side(self, mat, x, y, z, w, h, sign, uv=False, tint=None):
        self.face(mat, [(x-sign*u, y, z+v) for u, v in rounded(w, h, 0)],
                  [(0, 0), (1, 0), (1, 1), (0, 1)] if uv else None, tint=tint)

    def pane(self, x, y, z, w, h, sign, glass, trim, r=.06, steps=4, corner=None):
        # Cover a rectangular opening with a recessed rounded gasket, never a backing wall.
        outer = rounded(w, h, r, steps)
        edge = [(x-sign*u, y, z+v) for u, v in outer]
        inner = [(x-sign*u, y-sign*.006, z+v)
                 for u, v in rounded(w-.04, h-.04, r-.02, steps)]
        for i, (u, v) in enumerate(outer):
            if i % (steps+1):
                self.face(trim if corner is None else corner, [edge[i], edge[i-1], (x-sign*(w/2 if u > 0 else -w/2),
                                                       y, z+(h/2 if v > 0 else -h/2))])
        self.bridge(trim, edge, inner)
        self.face(glass, inner)

    def emit(self, name, parent, at=(0, 0, 0), batch=False):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], [list(p[0]) for p in self.polygons])
        for m in ([BODY] if batch else self.slots):
            mesh.materials.append(material(m))
        needs_uv = (not batch and (GREEN in self.slots or FLOOR in self.slots)) or any(p[2] for p in self.polygons)
        uv = mesh.uv_layers.new() if needs_uv else None
        colors = mesh.color_attributes.new(name="Color", type="FLOAT_COLOR", domain="CORNER") if (
            batch or any(p[4] for p in self.polygons)) else None
        for poly, (_, slot, coords, smooth, tint) in zip(mesh.polygons, self.polygons):
            poly.material_index = 0 if batch else slot
            poly.use_smooth = smooth
            if colors:
                color = tint or (1, 1, 1)
                if batch:
                    color = [v*c/b for v, c, b in zip(color, rgb(self.slots[slot]), rgb(BODY))]
                for i in poly.loop_indices:
                    colors.data[i].color = (*color, 1)
            if uv:
                for j, i in enumerate(poly.loop_indices):
                    uv.data[i].uv = coords[j] if coords else (.5, .05)
        return node(name, parent, at, mesh)
