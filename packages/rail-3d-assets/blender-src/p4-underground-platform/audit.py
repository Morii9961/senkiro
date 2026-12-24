"""Read the exported GLBs back and check them against the sections, the train envelope and the moving parts.

blender -b --factory-startup --python-exit-code 1 -P audit.py -- --glb <folder> --shared <assets/glb> [--json <file>] [--only ...]
"""
import argparse
import json
import struct
import sys
from math import radians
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
    size = {i.name: tuple(i.size) for i in bpy.data.images}
    memory = sum(w * h * 4 * 4 / 3 for w, h in size.values()) if key not in ("island-bay", "side-bay") else None
    tris = {n["name"]: sum(doc["accessors"][p["indices"]]["count"] // 3 for p in doc["meshes"][n["mesh"]]["primitives"]) for n in doc["nodes"] if "mesh" in n}
    info = {"bytes": len(raw), "triangles": sum(tris.values()), "nodes": tris, "textures": len(images), "textureBytes": sum(b for _, b in images),
            "materials": sorted(m["name"] for m in doc.get("materials", [])),
            "min": [round(lo[0], 3), round(lo[2], 3), round(-hi[1], 3)], "max": [round(hi[0], 3), round(hi[2], 3), round(-lo[1], 3)],
            "sockets": {n["name"]: [round(v, 4) for v in n.get("translation", (0, 0, 0))] for n in doc["nodes"] if n["name"].startswith("socket_")}}
    del memory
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
