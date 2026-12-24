"""Read the exported GLBs back and check them against the sections, the train envelope and the moving parts.

blender -b --factory-startup --python-exit-code 1 -P audit.py -- --glb <folder> --shared <assets/glb> [--json <file>] [--only ...]
"""
import argparse
import json
import struct
import sys
from math import cos, radians, sin
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from mathutils import Matrix, Vector  # noqa: E402
from mathutils.bvhtree import BVHTree  # noqa: E402
import sections as sec  # noqa: E402

GAUGE = (sec.TRAIN_HALF_WIDTH, .12, 3.75)      # half width, bottom and top of the car body above rail top
ISLAND_TRACKS = [s * (sec.ISLAND_WIDTH / 2 + sec.EDGE) for s in (-1, 1)]
SIDE_TRACKS = [sec.SIDE_WIDTH / 2 + sec.EDGE]
TRAINS = {"island-bay": ISLAND_TRACKS, "island-end": ISLAND_TRACKS, "island-stair": ISLAND_TRACKS, "island-lift": ISLAND_TRACKS,
          "side-bay": SIDE_TRACKS, "trackway-single": [0], "tunnel-circle": [0], "portal-circle": [0],
          "trackway-double": [-sec.TWIN, sec.TWIN], "tunnel-box": [-sec.TWIN, sec.TWIN],
          **{k: [sec.EDGE] for k in ("psd-half", "psd-full", "psd-half-filler", "psd-full-filler")}}
ON_RAIL = {"trackway-single", "tunnel-circle", "portal-circle", "trackway-double", "tunnel-box"}
ATTACH = {"atos": ["atos-24-full", "atos-16-full", "atos-fpd-lcd"], "clock": ["station-clock"], "timing": ["timing-display"],
          "repeater": ["conductor-repeater"], "telespi": ["telespi-box"], "stop_button": ["stop-button"],
          "vending": ["vending-machine"], "bins": ["trash-bins"]}


def viewpoints(key):
    """Places a viewer can reach, as (x, y, z) in GLB coordinates."""
    if key in ON_RAIL:
        return [(x, y, z + dz) for x in (-5, 0, 5) for y in (1.2, 2.6) for z in TRAINS[key] for dz in (-.9, .9)] if key != "portal-circle" else [(-3, 2, 0), (-3, 1, 1)]
    if key.startswith("psd"):
        return [(x, y, z) for x in (-2.5, 0, 2.5) for y in (.5, 1.6) for z in (-1.5, 1.2)]
    if key.startswith("column"):
        return [(1.5 * x, y, 1.5 * z) for x, z in ((1, 0), (-1, 0), (0, 1), (0, -1), (.7, .7)) for y in (.6, 1.6)]
    if key == "sign-hanger":
        return [(x, 1.6, z) for x in (-3, 3) for z in (-1, 1)]
    if key in ("boarding-mark", "tactile-studs"):
        return [(x, 1.6, -2) for x in (-1.5, 0, 1.5)]
    if key == "niche":
        return [(-3, 1.6, z) for z in (-1.2, 0, 1.2)] + [(-1, 1.6, z) for z in (-3, 3)] + [(-.3, 1.5, 0), (1, 1.5, 0)]
    if key == "side-bay":
        return [(x, y, z) for x in (-5, 0, 5) for y, z in ((1.6, -1.5), (1.6, 1.8), (.6, 4), (2.4, 4.6))]
    out = [(x, y, s * z) for x in (-5, -1.5, 1.5, 4) for s in (-1, 1) for y, z in ((1.6, 3.2), (.6, 5.2), (2.4, 5.8))]
    if key == "island-stair":
        out += [(-4.4, 1.6, z) for z in (-.8, .8)] + [(x, 1.6 + max(0, x + 3) * .55, z) for x in (-2, 1, 4) for z in (-.8, .8)]
        out += [(8, 6.1, z) for z in (-.9, .9)] + [(9, 1.6, z) for z in (-1, 1, 3)]
    if key in ("island-bay", "island-end"):
        out += [(x, 1.6, 0) for x in (-5, 0, 3.5)]
    return out


def backfaces(key, objects):
    """Single-sided faces seen from behind. A fan of rays from every viewpoint; glass and lamps are looked through."""
    verts, faces, owner = [], [], []
    for o in objects:
        clear = ["glass" in s.material.name for s in o.material_slots]
        base = len(verts)
        verts += [o.matrix_world @ v.co for v in o.data.vertices]
        for f in o.data.polygons:
            if not clear[f.material_index]:
                faces.append([base + i for i in f.vertices])
                owner.append((o.name, o.material_slots[f.material_index].material.name))
    bvh, seen, n = BVHTree.FromPolygons(verts, faces), {}, 1500
    for p in viewpoints(key):
        start = Vector((p[0], -p[2], p[1]))
        for i in range(n):
            h, a = 1 - 2 * (i + .5) / n, i * 2.399963
            r = (1 - h * h) ** .5
            d = Vector((r * cos(a), r * sin(a), h))
            at, normal, index, _ = bvh.ray_cast(start, d, 30)
            # The next bay and the ceiling slab of the trackway are not in this file; what they cover does not count.
            next_bay = at and (at.x > sec.PITCH / 2 + .01 if p[0] < sec.PITCH / 2 else not -.01 < at.x - sec.PITCH / 2 < .1)
            covered = at and key == "island-stair" and p[1] < sec.CEILING and (next_bay or abs(p[2]) > sec.STAIR_HALF and at.z > sec.SOFFIT)
            if at and normal.dot(d) > .02 and not covered:
                hit = seen.setdefault(owner[index], [0, (round(at.x, 2), round(at.z, 2), round(-at.y, 2)), p])
                hit[0] += 1
    # One or two rays of tens of thousands slip through a shared edge.
    return {k: v for k, v in seen.items() if v[0] > 2}


def read(path):
    raw = path.read_bytes()
    return raw, json.loads(raw[20:20 + struct.unpack_from("<I", raw, 12)[0]])


def tree(objects, matrix=None):
    verts, faces = [], []
    for o in objects:
        m = (matrix @ o.matrix_world) if matrix else o.matrix_world
        base = len(verts)
        verts += [m @ v.co for v in o.data.vertices]
        faces += [[base + i for i in p.vertices] for p in o.data.polygons]
    return BVHTree.FromPolygons(verts, faces) if faces else None


def box(x0, x1, y0, y1, z0, z1):
    v = [Vector((x, -z, y)) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
    return BVHTree.FromPolygons(v, [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])


def load(path):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    bpy.context.view_layer.update()
    return [o for o in bpy.data.objects if o not in before]


def inside(objects, x0, x1, y0, y1, z0, z1):
    """Vertices strictly inside the box, for meshes too coarse to cross its sides."""
    return [o.name for o in objects if any(x0 < p.x < x1 and y0 < p.z < y1 and z0 < -p.y < z1 for p in (o.matrix_world @ v.co for v in o.data.vertices))]


def check(key, path, shared):
    problems = []
    bpy.ops.wm.read_factory_settings(use_empty=True)
    objects = load(path)
    meshes = [o for o in objects if o.type == "MESH"]
    names = {o.name for o in objects}
    raw, doc = read(path)
    want = {s["node"] for s in sec.sections(key)}
    if want - names:
        problems.append(f"missing nodes {sorted(want - names)}")
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    lo, hi = [min(p[i] for p in pts) for i in range(3)], [max(p[i] for p in pts) for i in range(3)]
    if key.startswith(("island", "side", "trackway", "tunnel")):
        reach = {"island-stair": 9.4}.get(key, sec.PITCH / 2)
        if abs(lo[0] + sec.PITCH / 2) > .002 or abs(hi[0] - reach) > (.03 if key == "island-stair" else .002):
            problems.append(f"length {lo[0]:.4f}..{hi[0]:.4f}")
    for (name, material), (count, at, eye) in sorted(backfaces(key, meshes).items(), key=lambda i: -i[1][0]):
        problems.append(f"back of {name} [{material}] seen {count}x, at {at} from {eye}")
    moving = [o for o in meshes if "strokeX" in o or "strokeZ" in o or "swingYDeg" in o]
    fixed = [o for o in meshes if o not in moving]
    # Train envelope.
    y = 0 if key in ON_RAIL else -sec.SURFACE
    for z in TRAINS.get(key, []):
        env = (lo[0] - .5, hi[0] + .5, y + GAUGE[1], y + GAUGE[2], z - GAUGE[0], z + GAUGE[0])
        hit = {o.name for o in meshes if tree([o]).overlap(box(*env))} | set(inside(meshes, *env))
        if hit:
            problems.append(f"train envelope at z={z:.2f} touches {sorted(hit)}")
    # Moving parts, against everything fixed and each other's rest position.
    clear = {}
    if moving:
        still = {o.name: tree([o]) for o in fixed}
        for o in moving:
            rest = o.matrix_world.copy()
            for i in range(21):
                t = i / 20
                if "swingYDeg" in o:
                    m = rest @ Matrix.Rotation(radians(o["swingYDeg"] * t), 4, "Z")
                else:
                    m = Matrix.Translation((o.get("strokeX", 0) * t, -o.get("strokeZ", 0) * t, 0)) @ rest
                moved = tree([o], m @ rest.inverted())
                for name, other in still.items():
                    if other.overlap(moved):
                        clear.setdefault((o.name, name), t)
        for (a, b), t in clear.items():
            problems.append(f"{a} meets {b} at {t:.2f}")
    # Shared fittings on their sockets.
    if shared and key in ("island-bay", "side-bay") or key.startswith("column"):
        solid = {o.name: tree([o]) for o in fixed}
        for slot, assets in ATTACH.items():
            at = bpy.data.objects.get("socket_" + slot)
            if not at or (key == "island-bay" and slot in ("telespi", "stop_button")):
                continue
            for asset in assets:
                extra = load(shared / "v2-shared" / (asset + ".glb"))
                shift = Matrix.Translation(at.matrix_world.translation + Vector((0, -.001 if slot in ("telespi", "stop_button") else 0, .001 if slot in ("vending", "bins") else -.001)))
                t = tree([o for o in extra if o.type == "MESH"], shift)
                hit = sorted(n for n, other in solid.items() if other.overlap(t))
                if hit:
                    problems.append(f"{asset} on {slot} touches {hit}")
    images = []
    for im in doc.get("images", []):
        view = doc["bufferViews"][im["bufferView"]]
        images.append((im.get("name"), view["byteLength"]))
    tris = {n["name"]: sum(doc["accessors"][p["indices"]]["count"] // 3 for p in doc["meshes"][n["mesh"]]["primitives"]) for n in doc["nodes"] if "mesh" in n}
    info = {"bytes": len(raw), "triangles": sum(tris.values()), "nodes": tris, "textures": len(images), "textureBytes": sum(b for _, b in images),
            "materials": sorted(m["name"] for m in doc.get("materials", [])),
            "min": [round(lo[0], 3), round(lo[2], 3), round(-hi[1], 3)], "max": [round(hi[0], 3), round(hi[2], 3), round(-lo[1], 3)],
            "sockets": {n["name"]: [round(v, 4) for v in n.get("translation", (0, 0, 0))] for n in doc["nodes"] if n["name"].startswith("socket_")}}
    # README 7.2: roughness of the floor, read back from the exported texture.
    if key == "island-bay":
        import numpy as np
        im = next(i for i in bpy.data.images if i.name.startswith("paving_orm"))
        px = np.empty(len(im.pixels), np.float32)
        im.pixels.foreach_get(px)
        low, high = np.percentile(px[1::4], (.1, 99.9))
        print("    floor roughness", round(float(low), 3), round(float(high), 3), flush=True)
        if low < .21 or high > .43:
            problems.append(f"floor roughness {low:.3f}..{high:.3f}")
    both = sorted(m["name"] for m in doc["materials"] if m.get("doubleSided") != ("glass" in m["name"] or None))
    if both:
        problems.append(f"wrong doubleSided flag on {both}")
    bad = [n["name"] for n in doc["nodes"] if "." in n["name"]]
    if bad:
        problems.append(f"renamed nodes {bad}")
    print("AUDIT", key, info["triangles"], info["bytes"], info["textures"], "OK" if not problems else "FAIL", flush=True)
    for p in problems:
        print("   ", p, flush=True)
    return info, problems


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--glb", type=Path, required=True)
    ap.add_argument("--shared", type=Path)
    ap.add_argument("--json", type=Path)
    ap.add_argument("--only", nargs="*")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    out, failed = {}, []
    for path in sorted(args.glb.glob("jp-ug-*.glb")):
        key = path.stem[len("jp-ug-"):]
        if args.only and key not in args.only:
            continue
        out[key], problems = check(key, path, args.shared)
        failed += [(key, p) for p in problems]
    if args.json:
        args.json.write_text(json.dumps(out, indent=1), "utf-8")
    assert not failed, failed
