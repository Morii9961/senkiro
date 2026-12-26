"""Cycles plates of a station put together from the exported GLBs.

blender -b --factory-startup --python-exit-code 1 -P review.py -- --glb <pack> --shared <assets/glb> --out <folder> \
    [--samples 64] [--scale 1] [--only 01-eye ...]

Every position below is built only from manifest data: the 12 m pitch, the socket nodes and the frames of sections.py.
"""
import argparse
import sys
from math import radians
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
from mathutils import Euler, Matrix, Vector  # noqa: E402
import sections as sec  # noqa: E402

P = sec.PITCH
TRACK = sec.ISLAND_WIDTH / 2 + sec.EDGE
DOORS = [(-7.4, 1), (-2.46, 1), (2.46, 1), (7.4, 1)]   # 20 m car, four doors a side


def tracks(first, last, tunnels, portal=True):
    out = []
    for s, turn in ((-1, 0), (1, 180)):
        out += [("trackway-single", x * P, -sec.SURFACE, s * TRACK, turn) for x in range(first, last + 1)]
        for end, d in ((last, 1), (first, -1)):
            face = end * P + d * P / 2
            if portal:
                # The portal is drawn for a tunnel towards +x with the platform on its right.
                out.append(("portal-circle" if (d > 0) == (s < 0) else "portal-circle!", face, -sec.SURFACE, s * TRACK, 0 if d > 0 else 180))
            out += [("tunnel-circle", face + d * P * (i + .5), -sec.SURFACE, s * TRACK, 0 if (d > 0) == (s < 0) else 180) for i in range(tunnels)]
    return out


def island(finish="steel", rows=2, stair=0, psd=None, lift=None, columns=True):
    """Seven bays: ends at -3 and 3, a stair bay and a lift bay between them when given."""
    out = tracks(-3, 3, 3)
    kinds = {-3: "island-end", 3: "island-end"}
    if stair is not None:
        kinds[stair] = "island-stair"
    if lift is not None:
        kinds[lift] = "island-lift"
    for i in range(-3, 4):
        kind = kinds.get(i, "island-bay")
        out.append((kind, i * P, 0, 0, 180 if i == -3 else 0))
        if kind == "island-bay" and columns:
            for x in (-3, 3):
                for s in ((-1, 1) if rows == 2 else (0,)):
                    out.append(("column-" + finish, i * P + x, 0, s * 1.95, 180 if s > 0 else 0))
            out.append(("sign-hanger", i * P + 5.4, 3.0, 0, 0))
    if stair is not None:
        out.append(("niche", stair * P - 3.6, 0, 0, 0))
    if psd:
        for s, turn in ((1, 0), (-1, 180)):
            for car in (-1, 0, 1):
                for x, _ in DOORS:
                    out.append(("psd-" + psd, car * 20 + x, 0, s * sec.ISLAND_WIDTH / 2, turn))
            xs = sorted(car * 20 + x for car in (-1, 0, 1) for x, _ in DOORS)
            for a, b in zip(xs, xs[1:]):
                out.append((f"psd-{psd}-filler", (a + b) / 2, 0, s * sec.ISLAND_WIDTH / 2, turn, b - a))
    else:
        for s, turn in ((1, 0), (-1, 180)):
            # No mark where a column would stand on it, or beside the stairs and the lift.
            posts = [i[1] for i in out if i[0].startswith("column")]
            spots = [car * 20 + x for car in (-1, 0, 1) for x, _ in DOORS]
            taken = [(i * P + o["fromX"] - .6, i * P + o["toX"] + .6) for i, k in kinds.items() if k in sec.OPENINGS for o in (sec.OPENINGS[k]["footprint"],)]
            spots = [x for x in spots if not any(a < x < b for a, b in taken)]
            out += [("boarding-mark", x, 0, s * sec.ISLAND_WIDTH / 2, turn) for x in spots
                    if rows == 1 or all(abs(x - p) > 1.3 for p in posts)]
    for i, name, at in ((1, "bench", (0, 0, 0)), (-1, "bench", (0, 0, 0)), (2, "vending", (-4.587, 0, 0)), (-2, "bins", (4.806, 0, 0)),
                        (1, "atos", (0, 3.5895, .864)), (-1, "atos", (0, 3.5895, .864)), (1, "clock", (1.902, 3.5895, .864)),
                        (2, "atos", (0, 3.5895, .864)), (-2, "atos", (0, 3.5895, .864))):
        if kinds.get(i, "island-bay") == "island-bay":
            out.append((name, i * P + at[0], *at[1:], 0))
    return out


def side():
    out = []
    z = sec.TWIN + sec.EDGE + sec.SIDE_WIDTH / 2
    for i in range(-2, 3):
        out += [("trackway-double", i * P, -sec.SURFACE, 0, 0), ("side-bay", i * P, 0, -z, 0), ("side-bay", i * P, 0, z, 180)]
    for s in (-1, 1):
        out += [("tunnel-box", s * P * (2.5 + .5 + i), -sec.SURFACE, 0, 0) for i in range(3)]
    for i in (-1, 1):
        out += [("bench", i * P + 2.4, 0, -z - sec.SIDE_WIDTH / 2 + .6, 0), ("atos", i * P, sec.CEILING, -z + 1.2, 0)]
    return out


SHARED = {"bench": "corridor-hero/bench.glb", "vending": "v2-shared/vending-machine.glb", "bins": "v2-shared/trash-bins.glb",
          "atos": "v2-shared/atos-24-full.glb", "clock": "v2-shared/station-clock.glb"}
LAYOUTS = {
    "open": lambda: island(stair=None), "tile": lambda: island("tile", stair=None), "stone": lambda: island("stone", 1, stair=None),
    "stair": lambda: island(stair=0, lift=-2), "psd-half": lambda: island(stair=0, psd="half", lift=-2),
    "psd-full": lambda: island("tile", stair=0, psd="full"), "side": side,
}
SHOTS = {
    "01-eye": ("open", (-9.2, 1.58, .95), (8, 1.45, -.25), 24, {}),
    "02-platform-end": ("open", (33.2, 1.6, .9), (42, 1.0, -3.4), 22, {}),
    "03-portal": ("open", (39.6, 1.1, -2.7), (47, 1.0, -5.3), 24, {"exposure": 3.2}),
    "04-edge": ("open", (3.4, 1.25, 1.6), (9.5, -.25, 4.0), 30, {}),
    "05-tunnel": ("open", (44, .9, -4.6), (60, .6, -5.4), 22, {"exposure": 4}),
    "06-floor": ("open", (-1.0, .75, -.6), (3.4, 0, 2.9), 35, {}),
    "07-stone": ("stone", (-16.5, 1.6, 1.3), (4, 1.4, 0), 24, {}),
    "08-tile": ("tile", (-9.6, 1.6, -.4), (0, 1.75, 2.2), 24, {}),
    "10-escalator": ("stair", (-9.4, 1.6, .25), (0, 2.0, 0), 24, {}),
    "11-stair-side": ("stair", (-7.4, 1.6, 3.0), (4, 1.7, 1.3), 24, {}),
    "12-lift": ("stair", (-31.6, 1.6, -1.6), (-24.5, 1.5, .1), 26, {}),
    "13-psd-half": ("psd-half", (15.75, 1.6, .7), (18.3, .85, 3.6), 22, {"doors": .55}),
    "14-psd-full": ("psd-full", (15.75, 1.6, .4), (18.3, 1.3, 3.6), 21, {"doors": .55}),
    "15-side": ("side", (-16, 1.6, -5.4), (4, 1.4, -4.2), 24, {}),
    "16-side-box": ("side", (31, .9, -1.0), (50, .4, .3), 22, {"exposure": 3.2}),
    "17-station": ("psd-half", (-19.5, 1.62, -1.2), (2, 1.5, .3), 21, {}),
    "18-landing": ("stair", (8.6, 6.1, -.3), (0, 2.2, .1), 22, {}),
}


def library(glb, shared, name):
    key = "lib_" + name
    if key in bpy.data.collections:
        return bpy.data.collections[key]
    path = shared / SHARED[name] if name in SHARED else glb / f"jp-ug-{name}.glb"
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    col = bpy.data.collections.new(key)
    for o in set(bpy.data.objects) - before:
        for c in list(o.users_collection):
            c.objects.unlink(o)
        col.objects.link(o)
    # Imports of the same finish share one material, as at run time.
    for o in col.objects:
        for slot in o.material_slots if o.type == "MESH" else ():
            base = slot.material.name.rsplit(".", 1)[0]
            if base in bpy.data.materials:
                slot.material = bpy.data.materials[base]
    return col


BACKFACES = False


def flagged(material):
    """Grey towards the viewer, glowing red from behind: a face wound the wrong way is invisible at run time."""
    name = "glass_flag" if "glass" in material.name else "flag"
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    out = t.nodes.get("Material Output")
    geo, mix, red, grey = (t.nodes.new(k) for k in ("ShaderNodeNewGeometry", "ShaderNodeMixShader", "ShaderNodeEmission", "ShaderNodeEmission"))
    red.inputs[0].default_value, red.inputs[1].default_value = (1, 0, 0, 1), 1
    light = t.nodes.new("ShaderNodeLayerWeight")
    t.links.new(light.outputs["Facing"], grey.inputs[1])
    grey.inputs[0].default_value = (.3, .32, .35, 1)
    if name == "glass_flag":
        grey = t.nodes.new("ShaderNodeBsdfTransparent")
        red = grey
    t.links.new(geo.outputs["Backfacing"], mix.inputs[0])
    t.links.new(grey.outputs[0], mix.inputs[1])
    t.links.new(red.outputs[0], mix.inputs[2])
    t.links.new(mix.outputs[0], out.inputs["Surface"])
    return m


def place(glb, shared, item, doors):
    name, x, y, z, turn, *length = item
    flip = name.endswith("!")
    col = library(glb, shared, name.rstrip("!"))
    m = Matrix.Translation((x, -z, y)) @ Euler((0, 0, radians(turn))).to_matrix().to_4x4()
    if flip:
        m = m @ Matrix.Scale(-1, 4, (0, 1, 0))
    copies = {}
    for o in col.objects:
        c = o.copy()
        c.animation_data_clear()
        bpy.context.scene.collection.objects.link(c)
        copies[o] = c
    for o, c in copies.items():
        if o.parent in copies:
            c.parent = copies[o.parent]
        else:
            c.matrix_world = m @ o.matrix_world
            if "stretchX" in o and length:
                c.matrix_world = c.matrix_world @ Matrix.Diagonal(((length[0] - o["clearX"]) / o["stretchX"], 1, 1, 1))
        if BACKFACES and o.type == "MESH":
            for i, slot in enumerate(c.material_slots):
                slot.link = "OBJECT"
                slot.material = flagged(o.material_slots[i].material)
        if doors and "strokeX" in o:
            c.location.x += o["strokeX"] * doors * (-1 if turn == 180 else 1)
        if doors and "strokeZ" in o:
            c.location.y -= o["strokeZ"] * doors * (-1 if turn == 180 else 1)


def scene(samples):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    for dev in prefs.devices:
        dev.use = dev.type == "OPTIX"
    if any(d.use for d in prefs.devices):
        sc.cycles.device = "GPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = False
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 10
    sc.cycles.sample_clamp_indirect = 6
    sc.render.image_settings.file_format = "PNG"
    sc.view_settings.view_transform = "AgX"
    sc.view_settings.look = "AgX - Medium High Contrast"
    sc.world = bpy.data.worlds.new("underground")
    sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs[1].default_value = 0
    cam = bpy.data.objects.new("camera", bpy.data.cameras.new("camera"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.clip_start = .02
    return sc


if __name__ == "__main__":
    assert bpy.app.version == (5, 3, 1)
    ap = argparse.ArgumentParser()
    ap.add_argument("--glb", type=Path, required=True)
    ap.add_argument("--shared", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--samples", type=int, default=64)
    ap.add_argument("--scale", type=float, default=1)
    ap.add_argument("--backfaces", action="store_true", help="check the winding instead of rendering the finish")
    ap.add_argument("--only", nargs="*")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    BACKFACES = args.backfaces
    args.out.mkdir(parents=True, exist_ok=True)
    glb, shared = args.glb.resolve(), args.shared.resolve()
    built = None
    for name, (layout, eye, look, lens, opt) in sorted(SHOTS.items(), key=lambda kv: (kv[1][0], kv[1][4].get("doors", 0), kv[0])):
        if args.only and not any(name.startswith(o) for o in args.only):
            continue
        want = (layout, opt.get("doors", 0))
        if want != built:
            sc = scene(args.samples)
            for item in LAYOUTS[layout]():
                place(glb, shared, item, want[1])
            built = want
        cam = sc.camera
        cam.location = (eye[0], -eye[2], eye[1])
        cam.rotation_euler = (Vector((look[0], -look[2], look[1])) - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens
        sc.view_settings.exposure = 0 if BACKFACES else opt.get("exposure", 2.3)
        w, h = opt.get("size", (1920, 1080))
        sc.render.resolution_x, sc.render.resolution_y = round(w * args.scale), round(h * args.scale)
        sc.render.filepath = str(args.out.resolve() / (name + ".png"))
        print("REVIEW", name, args.samples, sc.cycles.device, flush=True)
        bpy.ops.render.render(write_still=True)
