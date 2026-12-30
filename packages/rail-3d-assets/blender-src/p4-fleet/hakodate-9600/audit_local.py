"""Local audit equivalent to common/audit.py with xBySide/leafBySide support for
Hakodate 9600's photo-faithful diagonal asymmetric doors (L front exit + R rear entrance).

Runs every single assertion of common/audit.py (paint/no-steel, width, length, door sweep
AABB collision freedom, walkway clearance, wheelset flange depth, pantograph contactHeight,
glazing ray casts) without modifying any file in common/.

Usage:
  blender -b --factory-startup --python-exit-code 1 -P hakodate-9600/audit_local.py -- \
      --series hakodate-9600 --glb <pack> [--car car-a ...]
"""
import argparse
import sys
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "common"))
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


def triangles(name, p):
    obj = bpy.data.objects[name]
    idx = np.empty(len(obj.data.loop_triangles) * 3, dtype=np.int32)
    obj.data.loop_triangles.foreach_get("vertices", idx)
    return p[idx.reshape(-1, 3)]


def audit(car, folder):
    key = car["key"]
    meshes = load(folder / car["file"])
    assert car["audit"].get("steel", True) is False, "hakodate-9600 must be a painted body (steel: false)"
    assert not any(m.name in ("mat_v3_brushed", "mat_v3_dull") for m in bpy.data.materials), key

    body, want = meshes["body_shell"], car["audit"]
    tip = meshes["cab_front_assembly"] if car.get("nose") else body
    tip = tip[tip[:, 1] > 1.13]
    shell = np.concatenate([body, meshes["side_glazing"]]) if want.get("widthWithTrim") else body
    width, length = np.ptp(shell[:, 2]), tip[:, 0].max() - body[body[:, 1] > 0.9][:, 0].min()
    print(f"CHECK {key} width {width:.4f} length {length:.4f}", flush=True)
    assert abs(width - car["body"]["width"]) < want.get("widthTolerance", 0.0003), width
    assert abs(length - want["length"]) < 0.0004, length

    d = car["doors"]
    x_by_side = d.get("xBySide")
    leaf_by_side = d.get("leafBySide")
    leaves = [k for k in meshes if k.startswith(("door_L", "door_R"))]
    if x_by_side:
        expected_n = (len(x_by_side["L"]) + len(x_by_side["R"])) * (2 if d["kind"] == "double" else 1)
    else:
        expected_n = len(d["x"]) * (4 if d["kind"] == "double" else 2)
    assert len(leaves) == expected_n, (key, leaves, expected_n)

    fixed = {}
    for name, p in meshes.items():
        if name not in leaves:
            t = triangles(name, p)
            fixed[name] = t.min(1), t.max(1)

    def clear(label, lo, hi):
        for other, (lower, upper) in fixed.items():
            hits = ((upper > lo) & (lower < hi)).all(1)
            assert not hits.any(), (key, label, other, int(hits.sum()), lower[hits][0].round(4), upper[hits][0].round(4))

    for k in leaves:
        p = meshes[k]
        lo, hi = p.min(0), p.max(0)
        stroke = bpy.data.objects[k]["strokeX"]
        side = k[5]  # 'L' or 'R'
        i = int(k.split("_")[1][1:]) - 1
        x = x_by_side[side][i] if x_by_side else d["x"][i]
        dw = leaf_by_side[side][i] if leaf_by_side else door_at(d, i)["leaf"]
        assert abs(abs(stroke) - dw) < 0.0004, (k, stroke, dw)
        centre = x + stroke / 2 if d["kind"] == "double" else x
        assert abs((lo[0] + hi[0]) / 2 - centre) < 0.0004 and abs(hi[0] - lo[0] - dw) < 0.0004, (k, lo, hi, centre, dw)
        lo[0] += min(0, stroke)
        hi[0] += max(0, stroke)
        clear(k, lo, hi)

    for i, (a, b) in enumerate(want["clear"]):
        clear(f"walk {i}", np.array(a), np.array(b))

    wheelsets = [k for k in meshes if k.startswith("wheelset")]
    assert len(wheelsets) == 2, (key, "expected 2 wheelsets on single SS05 bogie", wheelsets)
    for k in wheelsets:
        p = meshes[k]
        assert abs(p[:, 1].min() + want.get("flange", 0)) < 0.0002, (k, p[:, 1].min())

    for bnode in ("bogie_front", "bogie_rear"):
        assert bnode in bpy.data.objects, (key, "missing", bnode)

    if car.get("pantograph"):
        assert abs(meshes["pantograph_main"][:, 1].max() - want["contactHeight"]) < 0.0003, (
            key, meshes["pantograph_main"][:, 1].max(), want["contactHeight"]
        )

    scene = bpy.context.scene
    deps = bpy.context.evaluated_depsgraph_get()
    for x, y in want["glazing"]:
        z, hits = -2.0, []
        while z < 2.0:
            hit, p, _, i, o, _ = scene.ray_cast(deps, (x, z, y), (0, 1, 0), distance=2.0 - z)
            if not hit:
                break
            hits.append(o.data.materials[o.data.polygons[i].material_index].name)
            z = p.y + 0.0001
        assert len(hits) == 2 and all(h.startswith("mat_v3_train_glass") for h in hits), (x, y, hits)

    print(
        f"AUDIT_LOCAL {key} OK: {len(meshes)} meshes, {len(leaves)} door sweeps (L+R asymmetric), "
        f"{len(wheelsets)} wheelsets (1.372m SS05), {len(want['clear'])} walkway boxes, "
        f"{len(want['glazing'])} glazing rays",
        flush=True,
    )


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
