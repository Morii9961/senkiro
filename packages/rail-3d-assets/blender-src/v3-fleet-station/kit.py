"""Blender 5.3.1 mesh batches. Arguments and pivots are always glTF metres."""
import json
import struct
import sys
from functools import lru_cache
from math import pi, sin, cos
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector as V

OUT = Path(__file__).resolve().parents[2] / "assets/glb"
ART = Path(sys.argv[sys.argv.index("--") + 1])
BOTH = (-1, 1)
# sRGB, metallic, roughness. Extra fields: alpha, emission.
PALETTE = {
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
    **{k: ("ffffff", 0, .25, 1, .75) for k in ("speed","monitor","lcd","exit")},
    "destination": ("ffffff", 0, .42, 1, 1.65), "side_led": ("ffffff", 0, .42, 1, 1.65),
    "apron": ("373b40", .48, .48), "cab_glass": ("102532", .3, .095, .61),
    "labels": ("ffffff",.05,.41), "service_id": ("ffffff",0,.46,1,1.55),
    "frit": ("080f12",.22,.15), "seam": ("626970",.84,.29),
    "service": ("505458", .39, .72), "switch": ("22292b", .18, .51),
}
STEEL={"brushed","dull"}
TEX = STEEL | {"labels","service_id","header","side_led","speed","monitor","lcd","exit","destination","grip","print","front","door","moquette","pad"}


def xyz(p):
    return p[0], -p[2], p[1]


def material(k):
    name = "mat_v3_" + k
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bs = m.node_tree.nodes.get("Principled BSDF").inputs
    c, metal, rough, *extra = PALETTE[k]
    rgba = (*[((v/255+.055)/1.055)**2.4 for v in bytes.fromhex(c)], 1)
    bs["Base Color"].default_value = rgba
    bs["Metallic"].default_value = metal
    bs["Roughness"].default_value = rough
    if k in ("side_led","destination","labels","service_id"):
        bs["Specular IOR Level"].default_value=.08
    if k=="train_glass":
        bs["IOR"].default_value=1.52
        bs["Coat Weight"].default_value=.78
        bs["Coat Roughness"].default_value=.045
        bs["Specular IOR Level"].default_value=.58
    if extra and extra[0] < 1:
        m.surface_render_method = "BLENDED"
        bs["Alpha"].default_value = extra[0]
    if len(extra) == 2:
        bs["Emission Color"].default_value = rgba
        bs["Emission Strength"].default_value = extra[1]
    if k in STEEL:
        import steel
        steel.connect(m,bs,k,ART)
    elif k in TEX:
        im = m.node_tree.nodes.new("ShaderNodeTexImage")
        im.image = bpy.data.images.load(str(ART / (k + ".png")))
        for target in ["Base Color"] + (["Emission Color"] if len(extra) == 2 else []):
            m.node_tree.links.new(im.outputs["Color"], bs[target])
    return m


def node(name, at=(0,0,0), mesh=None, parent=None, **props):
    ob = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(ob)
    ob.location = xyz(at)
    ob.parent = parent
    for k,v in props.items():
        ob[k] = v
    return ob


@lru_cache(None)
def block(w,h,d,r,steps):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=(w,h,d), verts=list(bm.verts))
    if r:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(r,min(w,h,d)*.49),
                        segments=steps, profile=.5, affect='EDGES')
    faces = [[v.co.copy() for v in f.verts] for f in bm.faces]
    bm.free()
    return faces


def outline(w,h,r,n=8):
    return [(sx*(w/2-r)+r*cos(t), sy*(h/2-r)+r*sin(t))
            for i,(sx,sy) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1)))
            for j in range(n+1) for t in [(i+j/n)*pi/2]]


class Batch:
    def __init__(self):
        self.verts, self.faces, self.attrs, self.slots = [], [], [], []

    def face(self,k,pts,uv=None):
        if k not in self.slots:
            self.slots.append(k)
        if k in TEX and uv is None:
            scale = {"grip":5,"pad":8,"moquette":8,"brushed":.49,"dull":.49}.get(k,1)
            uv = [((x+z)*scale,(y-1.06 if k in STEEL else y+z*.3)*scale) for x,y,z in pts]
        start = len(self.verts)
        self.verts.extend(map(xyz,pts))
        self.faces.append(range(start,len(self.verts)))
        self.attrs.append((self.slots.index(k),uv))

    def box(self,k,x,y,z,w,h,d,r=0,steps=2,tilt=0):
        for f in block(w,h,d,r,steps):
            self.face(k,[(x+a*cos(tilt)-b*sin(tilt),y+a*sin(tilt)+b*cos(tilt),z+c)
                         for a,b,c in f])

    def join(self,k,a,b):
        for i in range(len(a)):
            self.face(k,[a[i-1],a[i],b[i],b[i-1]])

    def solid(self,k,a,b):
        self.join(k,a,b)
        self.face(k,a[::-1])
        self.face(k,b)

    def rod(self,k,a,b,r,n=12,r2=None):
        axis=(V(b)-V(a)).normalized()
        u=V((0,1,0)) if abs(axis.z)==1 else axis.orthogonal().normalized()
        v=axis.cross(u)
        ring=[u*cos(2*pi*i/n)+v*sin(2*pi*i/n) for i in range(n)]
        self.solid(k,*[[V(p)+t*rad for t in ring] for p,rad in ((a,r),(b,r2 or r))])

    def tube(self,k,path,r,n=10):
        prev=None
        for i,p in enumerate(path):
            axis=(V(path[min(i+1,len(path)-1)])-V(path[max(i-1,0)])).normalized()
            u=axis.orthogonal().normalized() if i==0 else v.cross(axis).normalized()
            v=axis.cross(u)
            ring=[V(p)+r*(u*cos(2*pi*j/n)+v*sin(2*pi*j/n)) for j in range(n)]
            if prev:
                self.join(k,prev,ring)
            prev=ring

    def panel(self,k,center,u,v,w,h):
        self.face(k,[V(center)+V(u)*(w*(a-.5))+V(v)*(h*(b-.5))
                     for a,b in ((0,0),(1,0),(1,1),(0,1))],[(0,0),(1,0),(1,1),(0,1)])

    def emit(self,name,pivot=(0,0,0),parent=None,**props):
        mesh=bpy.data.meshes.new(name)
        origin=V(xyz(pivot))
        mesh.from_pydata([V(p)-origin for p in self.verts],[],self.faces)
        for k in self.slots:
            mesh.materials.append(material(k))
        if TEX.intersection(self.slots):
            layer=mesh.uv_layers.new()
        for poly,(index,uv) in zip(mesh.polygons,self.attrs):
            poly.material_index=index
            if uv and self.slots[index] in TEX:
                for j,t in zip(poly.loop_indices,uv):
                    layer.data[j].uv=t
        if STEEL.intersection(self.slots) or name.startswith(("door_L","door_R","cab_partition_desk")):
            # Blender tangent generation requires triangles or quads.
            bm=bmesh.new()
            bm.from_mesh(mesh)
            bmesh.ops.triangulate(bm,faces=[f for f in bm.faces if len(f.verts)>4])
            bm.to_mesh(mesh)
            bm.free()
        pos=V(pivot)
        if parent:
            a,b,c=parent.location
            pos-=V((a,c,-b))
        return node(name,pos,mesh,parent,**props)


def export(folder,name):
    path=OUT/folder/(name+".glb")
    path.parent.mkdir(exist_ok=True)
    bpy.context.scene["dracoLevel"]=8
    bpy.context.scene["positionBits"]=16
    bpy.ops.export_scene.gltf(filepath=str(path),export_format="GLB",export_yup=True,
        export_tangents=folder=="v3-fleet",export_extras=True,export_animations=False,export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=8,export_draco_position_quantization=16,
        export_draco_texcoord_quantization=16,export_draco_normal_quantization=12)
    raw=path.read_bytes()
    doc=json.loads(raw[20:20+struct.unpack_from("<I",raw,12)[0]])
    assert "KHR_draco_mesh_compression" in doc["extensionsRequired"]
    tris=sum(doc["accessors"][p["indices"]]["count"]//3 for m in doc["meshes"] for p in m["primitives"])
    print("EXPORT",name,len(raw),tris,len(doc["nodes"]),flush=True)
