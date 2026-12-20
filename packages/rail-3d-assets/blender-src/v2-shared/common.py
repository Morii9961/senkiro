"""Shared glTF Y-Up geometry, material, Draco export & verification helpers for SENKIRO 3D v2-shared.

Coordinate convention (matching corridor-hero & e235):
- 1 unit = 1 metre, glTF 2.0 Y-Up
- Local +X along platform / track / train forward
- Local +Y up
- Local +Z towards track / front face
Converted into Blender Z-Up via xyz((x, y, z)) -> (x, -z, y) and exported with export_yup=True.
"""

from __future__ import annotations

import json
from math import cos, pi, sin, tau
from pathlib import Path
import struct
from typing import Iterable, Sequence

import bpy
from mathutils import Vector

HERE = Path(__file__).resolve().parent
PKG_ROOT = HERE.parents[1]
OUT_DIR = PKG_ROOT / "assets" / "glb" / "v2-shared"
EVIDENCE_DIR = Path(
    r"E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-blender-rail-fleet"
)
DRACO_CODEC = "KHR_draco_mesh_compression"


def xyz(p: Sequence[float]) -> tuple[float, float, float]:
    """Convert glTF Y-Up (x, y, z) to Blender Z-Up (x, -z, y)."""
    x, y, z = p
    return (float(x), float(-z), float(y))


def hex_to_linear_rgb(hex_str: str) -> tuple[float, float, float]:
    cleaned = hex_str.lstrip("#")
    vals = bytes.fromhex(cleaned)
    return tuple(((v / 255.0 + 0.055) / 1.055) ** 2.4 if v > 10 else (v / 255.0) / 12.92 for v in vals)


def get_or_create_material(
    name: str,
    hex_color: str = "80848A",
    *,
    metallic: float = 0.0,
    roughness: float = 0.55,
    emission_hex: str | None = None,
    emission_strength: float = 0.0,
    alpha: float = 1.0,
    backface_culling: bool | None = None,
) -> bpy.types.Material:
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = (alpha >= 0.999) if backface_culling is None else backface_culling
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    assert bsdf is not None
    inputs = bsdf.inputs
    rgb = hex_to_linear_rgb(hex_color)
    inputs["Base Color"].default_value = (*rgb, 1.0)
    inputs["Metallic"].default_value = metallic
    inputs["Roughness"].default_value = roughness
    inputs["Alpha"].default_value = alpha
    if alpha < 0.999:
        mat.surface_render_method = "BLENDED"
    if emission_strength > 0.0 or emission_hex is not None:
        e_rgb = hex_to_linear_rgb(emission_hex or hex_color)
        inputs["Emission Color"].default_value = (*e_rgb, 1.0)
        inputs["Emission Strength"].default_value = emission_strength
    return mat


def rounded_rect_2d(w: float, h: float, r: float = 0.0, steps: int = 4) -> list[tuple[float, float]]:
    if r <= 1e-6:
        return [(-w / 2, -h / 2), (w / 2, -h / 2), (w / 2, h / 2), (-w / 2, h / 2)]
    r = min(r, w / 2 - 1e-5, h / 2 - 1e-5)
    pts: list[tuple[float, float]] = []
    corners = [(1, 1), (-1, 1), (-1, -1), (1, -1)]
    for i, (sx, sy) in enumerate(corners):
        cx = sx * (w / 2 - r)
        cy = sy * (h / 2 - r)
        for j in range(steps + 1):
            a = (i + j / steps) * (pi / 2)
            pts.append((cx + r * cos(a), cy + r * sin(a)))
    return pts


def make_empty(
    name: str,
    pos: Sequence[float] = (0.0, 0.0, 0.0),
    parent: bpy.types.Object | None = None,
    extras: dict | None = None,
) -> bpy.types.Object:
    obj = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(obj)
    obj.parent = parent
    obj.location = xyz(pos)
    if extras:
        for k, v in extras.items():
            obj[k] = v
    return obj


class Part:
    """Builds a single clean glTF Y-Up mesh with multiple materials, smooth groups and optional explicit UVs."""

    def __init__(self) -> None:
        self.vertices: list[tuple[float, float, float]] = []
        self.faces: list[tuple[int, ...]] = []
        self.slots: list[bpy.types.Material] = []
        self.mat_indices: list[int] = []
        self.face_uvs: list[list[tuple[float, float]] | None] = []
        self.smooth_faces: set[int] = set()

    def _slot_index(self, mat: bpy.types.Material) -> int:
        if mat not in self.slots:
            self.slots.append(mat)
        return self.slots.index(mat)

    def add(
        self,
        mat: bpy.types.Material,
        points: Sequence[Sequence[float]],
        faces: Sequence[Sequence[int]],
        *,
        uvs: Sequence[Sequence[tuple[float, float]] | None] | None = None,
        smooth: bool = False,
    ) -> None:
        slot = self._slot_index(mat)
        base = len(self.vertices)
        self.vertices.extend(xyz(p) for p in points)
        for idx, face in enumerate(faces):
            f_idx = len(self.faces)
            self.faces.append(tuple(base + i for i in face))
            self.mat_indices.append(slot)
            if uvs is not None and idx < len(uvs):
                u = uvs[idx]
                self.face_uvs.append(list(u) if u is not None else None)
            else:
                self.face_uvs.append(None)
            if smooth:
                self.smooth_faces.add(f_idx)

    def quad(
        self,
        mat: bpy.types.Material,
        p0: Sequence[float],
        p1: Sequence[float],
        p2: Sequence[float],
        p3: Sequence[float],
        *,
        uv: Sequence[tuple[float, float]] | None = None,
        smooth: bool = False,
    ) -> None:
        self.add(
            mat,
            [p0, p1, p2, p3],
            [(0, 1, 2, 3)],
            uvs=[uv] if uv is not None else None,
            smooth=smooth,
        )

    def beam(
        self,
        mat: bpy.types.Material,
        a: Sequence[float],
        b: Sequence[float],
        width: float,
        depth: float | None = None,
        *,
        bevel: float = 0.0,
        sides: int = 0,
        smooth: bool = False,
        cap_a: bool = True,
        cap_b: bool = True,
    ) -> None:
        va, vb = Vector(a), Vector(b)
        diff = vb - va
        if diff.length < 1e-7:
            return
        axis = diff.normalized()
        u = Vector((0.0, 1.0, 0.0)).cross(axis)
        if u.length < 1e-3:
            u = Vector((1.0, 0.0, 0.0))
        u.normalize()
        v = axis.cross(u)
        w, d = width / 2.0, (depth if depth is not None else width) / 2.0
        if sides:
            section = [(w * cos(tau * i / sides), d * sin(tau * i / sides)) for i in range(sides)]
        elif bevel > 1e-6:
            r = min(bevel, w - 1e-5, d - 1e-5)
            section = [
                (-w + r, -d), (w - r, -d), (w, -d + r), (w, d - r),
                (w - r, d), (-w + r, d), (-w, d - r), (-w, -d + r),
            ]
        else:
            section = [(-w, -d), (w, -d), (w, d), (-w, d)]
        n = len(section)
        pts = [p + u * sx + v * sy for p in (va, vb) for sx, sy in section]
        faces: list[tuple[int, ...]] = []
        if cap_a:
            faces.append(tuple(reversed(range(n))))
        if cap_b:
            faces.append(tuple(range(n, 2 * n)))
        side_start = len(faces)
        for i in range(n):
            j = (i + 1) % n
            faces.append((i, j, j + n, i + n))
        base_f = len(self.faces)
        self.add(mat, pts, faces, smooth=False)
        if smooth or sides >= 8:
            for k in range(side_start, len(faces)):
                self.smooth_faces.add(base_f + k)

    def box(
        self,
        mat: bpy.types.Material,
        x: float,
        y: float,
        z: float,
        w: float,
        h: float,
        d: float,
        *,
        bevel: float = 0.0,
    ) -> None:
        self.beam(mat, (x, y - h / 2.0, z), (x, y + h / 2.0, z), w, d, bevel=bevel)

    def cylinder(
        self,
        mat: bpy.types.Material,
        a: Sequence[float],
        b: Sequence[float],
        radius: float,
        *,
        sides: int = 12,
        smooth: bool = True,
        cap_a: bool = True,
        cap_b: bool = True,
    ) -> None:
        self.beam(
            mat,
            a,
            b,
            radius * 2.0,
            radius * 2.0,
            sides=sides,
            smooth=smooth,
            cap_a=cap_a,
            cap_b=cap_b,
        )

    def lathe(
        self,
        mat: bpy.types.Material,
        center: Sequence[float],
        normal: Sequence[float],
        profile: Sequence[tuple[float, float]],
        *,
        n: int = 16,
        cap_start: bool = True,
        cap_end: bool = True,
        smooth: bool = True,
    ) -> None:
        axis = Vector(normal).normalized()
        u = axis.orthogonal().normalized()
        v = axis.cross(u)
        c = Vector(center)
        pts = [
            c + axis * z + r * (u * cos(tau * j / n) + v * sin(tau * j / n))
            for z, r in profile
            for j in range(n)
        ]
        faces: list[tuple[int, ...]] = []
        if cap_start and profile[0][1] > 1e-6:
            faces.append(tuple(reversed(range(n))))
        if cap_end and profile[-1][1] > 1e-6:
            faces.append(tuple(range(len(pts) - n, len(pts))))
        side_start = len(faces)
        for k in range(len(profile) - 1):
            for j in range(n):
                a = k * n + j
                b = k * n + (j + 1) % n
                faces.append((a, b, b + n, a + n))
        base_f = len(self.faces)
        self.add(mat, pts, faces, smooth=False)
        if smooth:
            for k in range(side_start, len(faces)):
                self.smooth_faces.add(base_f + k)

    def tube(
        self,
        mat: bpy.types.Material,
        pts: Sequence[Sequence[float]],
        diameter: float,
        *,
        n: int = 10,
        smooth: bool = True,
        caps: bool = True,
    ) -> None:
        path = [Vector(p) for p in pts]
        if len(path) < 2:
            return
        verts: list[Vector] = []
        faces: list[tuple[int, ...]] = []
        u = Vector((1.0, 0.0, 0.0))
        for i, point in enumerate(path):
            axis = (path[min(i + 1, len(path) - 1)] - path[max(i - 1, 0)]).normalized()
            if i == 0:
                u = axis.orthogonal().normalized()
            v = axis.cross(u).normalized()
            u = v.cross(axis).normalized()
            verts.extend(
                point + (diameter / 2.0) * (u * cos(tau * j / n) + v * sin(tau * j / n))
                for j in range(n)
            )
            if i > 0:
                for j in range(n):
                    a = i * n + j
                    b = i * n + (j + 1) % n
                    faces.append((a - n, b - n, b, a))
        side_count = len(faces)
        if caps:
            faces.append(tuple(reversed(range(n))))
            faces.append(tuple(range(len(verts) - n, len(verts))))
        base_f = len(self.faces)
        self.add(mat, verts, faces, smooth=False)
        if smooth:
            for k in range(side_count):
                self.smooth_faces.add(base_f + k)

    def loft(
        self,
        mat: bpy.types.Material,
        rings: Sequence[Sequence[Sequence[float]]],
        *,
        cap_start: bool = True,
        cap_end: bool = True,
        smooth: bool = False,
    ) -> None:
        """Loft a sequence of equal-length 3D rings (glTF Y-Up)."""
        if len(rings) < 2:
            return
        n = len(rings[0])
        pts = [p for ring in rings for p in ring]
        faces: list[tuple[int, ...]] = []
        for k in range(len(rings) - 1):
            for j in range(n):
                jn = (j + 1) % n
                a = k * n + j
                b = k * n + jn
                faces.append((a, b, b + n, a + n))
        side_count = len(faces)
        if cap_start:
            faces.append(tuple(reversed(range(n))))
        if cap_end:
            faces.append(tuple(range(len(pts) - n, len(pts))))
        base_f = len(self.faces)
        self.add(mat, pts, faces, smooth=False)
        if smooth:
            for k in range(side_count):
                self.smooth_faces.add(base_f + k)

    def extrude_xy(
        self,
        mat: bpy.types.Material,
        profile_xy: Sequence[tuple[float, float]],
        z0: float,
        z1: float,
        *,
        smooth: bool = False,
    ) -> None:
        """Extrude a CCW 2D profile in the XY plane from z0 to z1 (z0 < z1)."""
        r0 = [(x, y, z0) for x, y in profile_xy]
        r1 = [(x, y, z1) for x, y in profile_xy]
        self.loft(mat, [r0, r1], cap_start=True, cap_end=True, smooth=smooth)

    def extrude_yz(
        self,
        mat: bpy.types.Material,
        profile_yz: Sequence[tuple[float, float]],
        x0: float,
        x1: float,
        *,
        smooth: bool = False,
    ) -> None:
        """Extrude a 2D profile in the YZ plane along X from x0 to x1 (x0 < x1)."""
        # Ensure outward normals: in glTF (+X right, +Y up, +Z front),
        # ring order CW in (y, z) gives outward normals when advancing +X.
        r0 = [(x0, y, z) for y, z in profile_yz]
        r1 = [(x1, y, z) for y, z in profile_yz]
        self.loft(mat, [r0, r1], cap_start=True, cap_end=True, smooth=smooth)

    def uv_panel(
        self,
        mat: bpy.types.Material,
        center: Sequence[float],
        width: float,
        height: float,
        *,
        facing: str = "+Z",
    ) -> None:
        """Add a single outward-facing UV [0,1]x[0,1] rectangular panel for shaders or decals."""
        cx, cy, cz = center
        hw, hh = width / 2.0, height / 2.0
        uv = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
        if facing == "+Z":
            pts = [(cx - hw, cy - hh, cz), (cx + hw, cy - hh, cz), (cx + hw, cy + hh, cz), (cx - hw, cy + hh, cz)]
        elif facing == "-Z":
            pts = [(cx + hw, cy - hh, cz), (cx - hw, cy - hh, cz), (cx - hw, cy + hh, cz), (cx + hw, cy + hh, cz)]
        elif facing == "+X":
            pts = [(cx, cy - hh, cz + hw), (cx, cy - hh, cz - hw), (cx, cy + hh, cz - hw), (cx, cy + hh, cz + hw)]
        elif facing == "-X":
            pts = [(cx, cy - hh, cz - hw), (cx, cy - hh, cz + hw), (cx, cy + hh, cz + hw), (cx, cy + hh, cz - hw)]
        elif facing == "+Y":
            pts = [(cx - hw, cy, cz + hh), (cx + hw, cy, cz + hh), (cx + hw, cy, cz - hh), (cx - hw, cy, cz - hh)]
        elif facing == "-Y":
            pts = [(cx - hw, cy, cz - hh), (cx + hw, cy, cz - hh), (cx + hw, cy, cz + hh), (cx - hw, cy, cz + hh)]
        else:
            raise ValueError(f"Unsupported facing: {facing}")
        self.quad(mat, *pts, uv=uv, smooth=False)

    def finish(
        self,
        name: str,
        pos: Sequence[float] = (0.0, 0.0, 0.0),
        *,
        parent: bpy.types.Object | None = None,
        extras: dict | None = None,
        auto_uv_scale: float = 0.75,
        force_uv: bool = False,
    ) -> bpy.types.Object:
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        for mat in self.slots:
            mesh.materials.append(mat)
        for idx, (face, m_idx) in enumerate(zip(mesh.polygons, self.mat_indices)):
            face.material_index = m_idx
            if idx in self.smooth_faces:
                face.use_smooth = True
        has_explicit_uv = any(u is not None for u in self.face_uvs)
        has_textured_mat = any(
            m.use_nodes and any(n.type == "TEX_IMAGE" for n in m.node_tree.nodes)
            for m in self.slots
        )
        if has_explicit_uv or has_textured_mat or force_uv:
            uv_layer = mesh.uv_layers.new(name="UVMap")
            for face, explicit in zip(mesh.polygons, self.face_uvs):
                if explicit is not None and len(explicit) == len(face.loop_indices):
                    for loop_idx, coord in zip(face.loop_indices, explicit):
                        uv_layer.data[loop_idx].uv = coord
                else:
                    axis = max(range(3), key=lambda i: abs(face.normal[i]))
                    for loop_idx in face.loop_indices:
                        vx, vy, vz = mesh.vertices[mesh.loops[loop_idx].vertex_index].co
                        if axis == 0:
                            uv_layer.data[loop_idx].uv = (vy * auto_uv_scale, vz * auto_uv_scale)
                        elif axis == 1:
                            uv_layer.data[loop_idx].uv = (vx * auto_uv_scale, vz * auto_uv_scale)
                        else:
                            uv_layer.data[loop_idx].uv = (vx * auto_uv_scale, vy * auto_uv_scale)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        obj.parent = parent
        obj.location = xyz(pos)
        if extras:
            for k, v in extras.items():
                obj[k] = v
        return obj


def _compute_world_bounds(doc: dict) -> tuple[list[float], list[float]]:
    nodes = doc.get("nodes", [])
    meshes = doc.get("meshes", [])
    accessors = doc.get("accessors", [])
    parent_map: dict[int, int] = {}
    for idx, node in enumerate(nodes):
        for ch in node.get("children", []):
            parent_map[ch] = idx

    def world_translation(idx: int) -> list[float]:
        t = list(nodes[idx].get("translation", [0.0, 0.0, 0.0]))
        cur = idx
        while cur in parent_map:
            cur = parent_map[cur]
            pt = nodes[cur].get("translation", [0.0, 0.0, 0.0])
            t[0] += pt[0]
            t[1] += pt[1]
            t[2] += pt[2]
        return t

    lo = [float("inf")] * 3
    hi = [float("-inf")] * 3
    for idx, node in enumerate(nodes):
        if "mesh" not in node:
            continue
        t = world_translation(idx)
        for prim in meshes[node["mesh"]]["primitives"]:
            pos = accessors[prim["attributes"]["POSITION"]]
            for axis in range(3):
                lo[axis] = min(lo[axis], round(pos["min"][axis] + t[axis], 6))
                hi[axis] = max(hi[axis], round(pos["max"][axis] + t[axis], 6))
    return lo, hi


def export_glb(
    asset_id: str,
    max_bytes: int = 250_000,
    *,
    strip_blender_suffix_prefixes: Iterable[str] = (),
) -> dict:
    """Export current Blender scene to Draco L8/Q16 GLB and verify invariants."""
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    path = OUT_DIR / f"{asset_id}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_yup=True,
        export_extras=True,
        export_animations=False,
        export_materials="EXPORT",
        export_image_format="AUTO",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=8,
        export_draco_position_quantization=16,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )
    raw = path.read_bytes()
    assert raw[:4] == b"glTF", f"{asset_id}: invalid GLB magic"
    version, total_len = struct.unpack_from("<II", raw, 4)
    assert version == 2 and total_len == len(raw), f"{asset_id}: invalid GLB header"
    json_len = struct.unpack_from("<I", raw, 12)[0]
    end = 20 + json_len
    doc = json.loads(raw[20:end].decode("utf-8"))

    prefixes = tuple(strip_blender_suffix_prefixes)
    if prefixes:
        changed = False
        for node in doc.get("nodes", []):
            if node["name"].startswith(prefixes) and "." in node["name"]:
                node["name"] = node["name"].split(".")[0]
                changed = True
        if changed:
            header = json.dumps(doc, separators=(",", ":")).encode("utf-8")
            header += b" " * (-len(header) % 4)
            new_size = 20 + len(header) + len(raw) - end
            raw = struct.pack("<4sIII4s", b"glTF", 2, new_size, len(header), b"JSON") + header + raw[end:]
            path.write_bytes(raw)
            json_len = len(header)
            end = 20 + json_len

    assert DRACO_CODEC in doc.get("extensionsRequired", []), f"{asset_id}: missing Draco required"
    for img in doc.get("images", []):
        assert "uri" not in img, f"{asset_id}: external image URI forbidden"
    for buf in doc.get("buffers", []):
        assert "uri" not in buf, f"{asset_id}: external buffer URI forbidden"

    triangles = 0
    for node in doc.get("nodes", []):
        assert "matrix" not in node, f"{asset_id}: node {node['name']} must not use matrix"
        scale = node.get("scale", [1.0, 1.0, 1.0])
        assert all(abs(s - 1.0) < 1e-5 for s in scale), f"{asset_id}: non-uniform scale {scale} on {node['name']}"
        if "mesh" in node:
            mesh = doc["meshes"][node["mesh"]]
            for prim in mesh["primitives"]:
                assert DRACO_CODEC in prim.get("extensions", {}), f"{asset_id}: uncompressed primitive"
                triangles += doc["accessors"][prim["indices"]]["count"] // 3

    size_bytes = len(raw)
    assert size_bytes <= max_bytes, f"{asset_id}: {size_bytes} bytes exceeds cap {max_bytes}"
    lo, hi = _compute_world_bounds(doc)
    meta = {
        "id": asset_id,
        "glbPath": f"assets/glb/v2-shared/{asset_id}.glb",
        "bytes": size_bytes,
        "triangles": triangles,
        "boundingBoxM": {"min": lo, "max": hi},
        "materialSlots": [m["name"] for m in doc.get("materials", [])],
        "nodes": [n["name"] for n in doc.get("nodes", [])],
    }
    print(
        f"ASSET {asset_id}: tris={triangles} bytes={size_bytes} "
        f"bounds=({lo}..{hi}) mats={meta['materialSlots']} nodes={meta['nodes']}",
        flush=True,
    )
    return meta
