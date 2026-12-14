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
        self.smooth = set()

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

    def lathe(self, mat, center, normal, profile, n=12):
        # Axial distance and radius pairs. Profiles may turn inward for rims.
        axis = Vector(normal).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        points = [Vector(center)+axis*z+r*(u*cos(tau*j/n)+v*sin(tau*j/n))
                  for z,r in profile for j in range(n)]
        faces = [tuple(reversed(range(n))), tuple(range(len(points)-n,len(points)))]
        for k in range(len(profile)-1):
            for j in range(n):
                a,b = k*n+j,k*n+(j+1)%n
                faces.append((a,b,b+n,a+n))
        self.add(mat, points, faces)

    def rivet(self, mat, point, normal, r=.018):
        self.lathe(mat, point, normal, [(-.002,r),(.35*r,r*.94),(.73*r,r*.48)],8)

    def stud(self,mat,point,normal,r):
        # Raised half head, no hidden base. Smooth the crown without splitting
        # the normal at every facet of a repeated fastener.
        axis = Vector(normal)
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        rings = [Vector(point)+axis*z+r*scale*(u*cos(tau*i/7)+v*sin(tau*i/7))
                 for z,scale in [(-.001,1),(.55*r,.82)] for i in range(7)]
        faces = []
        for i in range(7):
            j = (i+1)%7
            faces.extend([(i,j,j+7,i+7),(i+7,j+7,14)])
        self.add(mat,rings+[Vector(point)+axis*r*.81],faces)

    def tube(self, mat, pts, diameter, n=10):
        # Sweep one continuous skin around bends, without exposed end caps.
        path = list(map(Vector,pts))
        verts,faces = [],[]
        for i,point in enumerate(path):
            axis = (path[min(i+1,len(path)-1)]-path[max(i-1,0)]).normalized()
            if not i:
                u = axis.orthogonal().normalized()
            v = axis.cross(u).normalized()
            u = v.cross(axis)
            verts.extend(point+(diameter/2)*(u*cos(tau*j/n)+v*sin(tau*j/n)) for j in range(n))
            if i:
                for j in range(n):
                    a,b = i*n+j,i*n+(j+1)%n
                    faces.append((a-n,b-n,b,a))
        faces.extend([tuple(reversed(range(n))),tuple(range(len(verts)-n,len(verts)))])
        self.add(mat,verts,faces)

    def finish(self, name, pos=(0, 0, 0), panel=False):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        for mat in self.slots:
            mesh.materials.append(mat)
        for face, index in zip(mesh.polygons, self.indices):
            face.material_index = index
            if name=="girder_rivets" or face.index in self.smooth:
                face.use_smooth = True
        if panel:
            uv = mesh.uv_layers.new()
            for loop, xy in zip(uv.data, [(0,0), (1,0), (1,1), (0,1)], strict=True):
                loop.uv = xy
        elif any(m.node_tree.nodes.get("Patina") for m in self.slots):
            # Shared world-scale weathering tile; project along dominant face axis.
            uv = mesh.uv_layers.new()
            for face in mesh.polygons:
                axis = max(range(3), key=lambda i: abs(face.normal[i]))
                for i in face.loop_indices:
                    x,y,h = mesh.vertices[mesh.loops[i].vertex_index].co
                    uv.data[i].uv = ((y if axis==0 else x)*.79,(y if axis==2 else h)*.79)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.location = xyz(pos)
        return obj



def panels(slot, name, width, height, y, z, x=0):
    for s,side in [(1,"front"),(-1,"back")]:
        mat = slot[0 if s==1 else 1] if isinstance(slot,tuple) else slot
        p = Part()
        p.add(mat, [(x+s*dx*width/2, y+dy*height/2, s*z)
                    for dx,dy in [(-1,-1),(1,-1),(1,1),(-1,1)]], [(0,1,2,3)])
        p.finish(name+"_"+side, panel=True)
