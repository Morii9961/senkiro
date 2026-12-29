"""Read exported GLBs back in a fresh Blender scene and check them against spec.json.

blender -b --factory-startup --python-exit-code 1 -P common/audit.py -- --series ../e235-1000 --glb <pack> [--car lead ...]
"""
import argparse
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import numpy as np  # noqa: E402
from mathutils import Vector  # noqa: E402
from build import load_spec  # noqa: E402
from doors import door_at  # noqa: E402


def vertices(obj):
    p = np.empty(len(obj.data.vertices) * 3, dtype=np.float32)
    obj.data.vertices.foreach_get("co", p)
    mat = np.array(obj.matrix_world)
    a = p.reshape(-1, 3) @ mat[:3, :3].T + mat[:3, 3]
    return a[:, [0, 2, 1]] * [1, 1, -1]


def load(path):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(path))
    bpy.context.view_layer.update()
    return {o.name: vertices(o) for o in bpy.context.scene.objects if o.type == "MESH"}


def steel_channels():
    for name, metal, lo, hi in (("brushed", .92, .22, .30), ("dull", .85, .34, .44)):
        nodes = bpy.data.materials["mat_v3_" + name].node_tree.nodes
        images = {n.image.name.split(".")[0]: n.image for n in nodes if n.type == "TEX_IMAGE"}
        for suffix in ("_mr", "_normal"):
            im = images[name + suffix]
            assert tuple(im.size) == (2048, 2048)
            pixels = np.empty(len(im.pixels), dtype=np.float32)
            im.pixels.foreach_get(pixels)
            rgb = pixels.reshape(-1, 4)[:, :3]
            if suffix == "_mr":
                r = rgb[:, 1]
                assert lo - .005 <= r.min() < lo + .01 and hi - .01 < r.max() <= hi + .005
                assert np.allclose(rgb[:, 2], metal, atol=.005)
            else:
                assert rgb[:, 1].std() > .005 and rgb[:, 2].min() > .98


# Built outside the tapered body section.
UPRIGHT = ("bogie", "wheelset", "underfloor", "cab_", "light_", "sign_dest_front", "pantograph", "hvac", "roof")


def upright(p, points):
    """Undo the tumblehome, so that swept boxes compare parts of one vertical side."""
    q = p.copy()
    shift = np.interp(p[:, 1], [a for a, _ in points], [b for _, b in points])
    z = np.abs(p[:, 2])
    blend = (z - 1.10) / (1 - shift / .15) + 1.10
    out = np.where(z + shift >= 1.25, z + shift, np.where(z > 1.10, blend, z))
    q[:, 2] = np.sign(p[:, 2]) * out
    return q


def triangles(name, p):
    obj = bpy.data.objects[name]
    idx = np.empty(len(obj.data.loop_triangles) * 3, dtype=np.int32)
    obj.data.loop_triangles.foreach_get("vertices", idx)
    return p[idx.reshape(-1, 3)]


def audit(car, folder):
    key = car["key"]
    meshes = load(folder / car["file"])
    if car["audit"].get("steel", True):
        steel_channels()
    else:
        # A painted car has no bare steel sheet left on it.
        assert not any(m.name in ("mat_v3_brushed", "mat_v3_dull") for m in bpy.data.materials), key
    body, want = meshes["body_shell"], car["audit"]
    tip = meshes["cab_front_assembly"] if car.get("nose") else body
    tip = tip[tip[:, 1] > 1.13]  # coupler below the floor reaches the pitch plane
    shell = np.concatenate([body, meshes["side_glazing"]]) if want.get("widthWithTrim") else body
    lean = car["body"].get("taper")
    if lean:
        meshes = {k: p if k.startswith(UPRIGHT) else upright(p, lean) for k, p in meshes.items()}
    width, length = np.ptp(shell[:, 2]), tip[:, 0].max() - body[body[:, 1] > .9][:, 0].min()
    print(f"CHECK {key} width {width:.4f} length {length:.4f}", flush=True)
    # A 20 m primitive has a Q16 position grid of 0.3 mm.
    assert abs(width - car["body"]["width"]) < want.get("widthTolerance", .0003), width
    assert abs(length - want["length"]) < .0004, length
    d = car["doors"]
    leaves = [k for k in meshes if k.startswith(("door_L", "door_R"))]
    assert len(leaves) == len(d["x"]) * (4 if d["kind"] == "double" else 2), leaves
    fixed = {}
    for name, p in meshes.items():
        if name not in leaves:
            t = triangles(name, p)
            fixed[name] = t.min(1), t.max(1)

    def clear(label, lo, hi):
        # Conservative swept AABB vs every fixed triangle's AABB, in metres.
        for other, (lower, upper) in fixed.items():
            hits = ((upper > lo) & (lower < hi)).all(1)
            assert not hits.any(), (key, label, other, int(hits.sum()), lower[hits][0].round(4), upper[hits][0].round(4))
    for k in leaves:
        p = meshes[k]
        lo, hi = p.min(0), p.max(0)
        stroke = bpy.data.objects[k]["strokeX"]
        i = int(k.split("_")[1][1:]) - 1
        x = d["x"][i]
        width = door_at(d, i)["leaf"]
        assert abs(abs(stroke) - width) < .0004, (k, stroke, width)
        centre = x + stroke / 2 if d["kind"] == "double" else x
        assert abs((lo[0] + hi[0]) / 2 - centre) < .0004 and abs(hi[0] - lo[0] - width) < .0004, (k, lo, hi)
        lo[0] += min(0, stroke)
        hi[0] += max(0, stroke)
        clear(k, lo, hi)
    for i, (a, b) in enumerate(want["clear"]):
        clear(f"walk {i}", np.array(a), np.array(b))
    for k, p in meshes.items():
        if k.startswith("wheelset"):
            assert abs(p[:, 1].min() + want.get("flange", 0)) < .0002, k  # treads stand on the rail, flanges hang below it
    if car.get("pantograph"):
        assert abs(meshes["pantograph_main"][:, 1].max() - want["contactHeight"]) < .0003
    scene = bpy.context.scene
    deps = bpy.context.evaluated_depsgraph_get()

    def ray(eye, target):
        eye = Vector((eye[0], -eye[2], eye[1]))
        target = Vector((target[0], -target[2], target[1]))
        return scene.ray_cast(deps, eye, target - eye, distance=(target - eye).length + .05)
    # Instrument screens must stay readable from the driver's eye, through a grid of targets.
    for view in want.get("screens", []):
        c, u, v = (Vector(view[k]) for k in ("center", "right", "up"))
        n = 0
        for turn in view.get("controller", [0]):
            if "cab_master_controller" in bpy.data.objects:
                bpy.data.objects["cab_master_controller"].rotation_euler.y = turn
                deps.update()
            for a in np.linspace(-view["w"] / 2, view["w"] / 2, 9):
                for b in np.linspace(-view["h"] / 2, view["h"] / 2, 7):
                    hit, _, _, _, o, _ = ray(view["eye"], c + u * a + v * b)
                    assert hit and o.name == view["node"], (view["node"], a, b, o and o.name)
                    n += 1
        print(f"CHECK {key} {view['node']} visible {n}/{n}", flush=True)
    # Stairs: a tread under every step point, and clear air above it for a walking passenger.
    for x, y, z in want.get("steps", []):
        for dx, dz in ((0, 0), (.08, 0), (-.08, 0), (0, .08), (0, -.08)):
            hit, p, _, _, o, _ = ray((x + dx, y + 1.70, z + dz), (x + dx, y - .5, z + dz))
            assert hit and p.z < y + .25, (key, "blocked step", x, y, z, dx, dz, o and o.name, p.z)
            assert dx or dz or abs(p.z - y) < .003, (key, "tread height", x, y, z, p.z)
    # Outer steel carries a normal map, so its outermost sheet has to face outwards.
    for o in bpy.context.scene.objects:
        if o.type != "MESH" or not o.name.startswith(("body_shell", "side_glazing", "deck_shell", "door_L", "door_R")):
            continue
        steel = {i for i, m in enumerate(o.data.materials) if m.name in ("mat_v3_dull", "mat_v3_brushed")}
        turn, back = o.matrix_world.to_3x3(), o.matrix_world.inverted()
        for poly in o.data.polygons:
            c, n = o.matrix_world @ poly.center, turn @ poly.normal
            if poly.material_index not in steel or abs(c.y) < 1.3 or n.y * c.y > -.5 * abs(c.y):
                continue
            # Inner faces of the skin and sill boxes may point inwards: the same mesh covers them.
            out = Vector((0, 1 if c.y > 0 else -1, 0))
            covered = o.ray_cast(back @ (c + out * .0002), back.to_3x3() @ out, distance=.15)[0]
            assert covered, (key, o.name, "steel faces inwards", tuple(round(v, 3) for v in (c.x, c.z, -c.y)))
    # Cast across the car. Only the two panes may be hit: no backing plate, no wall.
    for x, y in want["glazing"]:
        z, hits = -2, []
        while z < 2:
            hit, p, _, i, o, _ = scene.ray_cast(deps, (x, z, y), (0, 1, 0), distance=2 - z)
            if not hit:
                break
            hits.append(o.data.materials[o.data.polygons[i].material_index].name)
            z = p.y + .0001
        assert len(hits) == 2 and all(h.startswith("mat_v3_train_glass") for h in hits), (x, y, hits)
    print(f"AUDIT {key} OK: {len(meshes)} meshes, {len(leaves)} door sweeps, {len(want['clear'])} walkway boxes, "
          f"{len(want['glazing'])} glazing rays, {len(want.get('steps', []))} stair treads", flush=True)


if __name__ == "__main__":
    assert bpy.app.version == (5, 3, 1)
    ap = argparse.ArgumentParser()
    ap.add_argument("--series", type=Path, required=True)
    ap.add_argument("--glb", type=Path, required=True)
    ap.add_argument("--car", nargs="*")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    for name, item in load_spec(args.series.resolve())["cars"].items():
        if not args.car or name in args.car:
            audit(item, args.glb.resolve())
