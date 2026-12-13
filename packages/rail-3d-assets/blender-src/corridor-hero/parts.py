"""Build in glTF metres (+X along track, +Y up, +Z towards track)."""
from math import cos, sin, tau

import bpy
from mathutils import Vector


def xyz(p):
    x, y, z = p
    return (x, -z, y)


def material(name, rgb, metal=0, rough=.48, light=0, alpha=1):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = alpha == 1
    shader = mat.node_tree.nodes.get("Principled BSDF").inputs
    color = tuple(((v / 255 + .055) / 1.055) ** 2.4 for v in bytes.fromhex(rgb)) + (1,)
    shader["Base Color"].default_value = color
    shader["Metallic"].default_value = metal
    shader["Roughness"].default_value = rough
    shader["Alpha"].default_value = alpha
    if alpha < 1:
        mat.surface_render_method = 'BLENDED'
    if light:
        shader["Emission Color"].default_value = color
        shader["Emission Strength"].default_value = light
    return mat


class Part:
    """One mesh per rigid group, one primitive per material."""
    def __init__(self):
        self.vertices = []
        self.faces = []
        self.slots = []
        self.indices = []

    def add(self, mat, points, faces):
        if mat not in self.slots:
            self.slots.append(mat)
        base = len(self.vertices)
        self.vertices.extend(map(xyz, points))
        for face in faces:
            self.faces.append(tuple(base + i for i in face))
            self.indices.append(self.slots.index(mat))

    def beam(self, mat, a, b, width, depth=None, bevel=0, sides=0):
        # Cross section aligned to the horizontal for sloping rafters.
        a, b = Vector(a), Vector(b)
        axis = (b - a).normalized()
        u = Vector((0, 1, 0)).cross(axis)
        if u.length < .001:
            u = Vector((1, 0, 0))
        u.normalize()
        v = axis.cross(u)
        w, d = width / 2, (depth or width) / 2
        r = bevel
        if sides:
            section = [(w*cos(tau*i/sides), d*sin(tau*i/sides)) for i in range(sides)]
        elif r:
            assert 0 < r < min(w, d)
            section = [(-w+r,-d), (w-r,-d), (w,-d+r), (w,d-r),
                       (w-r,d), (-w+r,d), (-w,d-r), (-w,-d+r)]
        else:
            section = [(-w,-d), (w,-d), (w,d), (-w,d)]
        n = len(section)
        faces = [tuple(reversed(range(n))), tuple(range(n, n*2))]
        for i in range(n):
            j = (i+1) % n
            faces.append((i, j, j+n, i+n))
        self.add(mat, [p + u*x + v*y for p in (a, b) for x, y in section], faces)

    def box(self, mat, x, y, z, w, h, d, bevel=0):
        self.beam(mat, (x,y-h/2,z), (x,y+h/2,z), w, d, bevel)

    def finish(self, name, pos=(0, 0, 0), panel=False):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        for mat in self.slots:
            mesh.materials.append(mat)
        for face, index in zip(mesh.polygons, self.indices):
            face.material_index = index
        if panel:
            uv = mesh.uv_layers.new()
            for loop, xy in zip(uv.data, [(0,0), (1,0), (1,1), (0,1)], strict=True):
                loop.uv = xy
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = xyz(pos)
        return obj


def panels(slot, name, width, height, y, z):
    # Reverse both winding and U direction on the back for readable text.
    for sign, side in [(1, "front"), (-1, "back")]:
        p = Part()
        p.add(slot, [(sign*x*width/2, y+dy*height/2, sign*z)
                     for x, dy in [(-1,-1), (1,-1), (1,1), (-1,1)]], [(0,1,2,3)])
        p.finish(name+"_"+side, panel=True)
