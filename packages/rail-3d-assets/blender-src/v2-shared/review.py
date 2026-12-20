"""Independent GLB re-import & Blender 5.3.1 Cycles GPU review renderer.

Re-imports actual exported Draco GLBs from assets/glb/v2-shared/ (never source meshes),
verifies decoded geometry bounds and renders studio inspection shots to the out-of-repo
evidence directory: E:\\Workteree\\SENKIRO-evidence\\2026-12-20\\p35-3dv2-blender-rail-fleet\\.
"""

from __future__ import annotations

from math import radians, tan
from pathlib import Path
import sys

import bpy
from mathutils import Vector
import numpy as np

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

from common import EVIDENCE_DIR, OUT_DIR, xyz

# Camera presets: (azimuth_deg, elevation_deg, distance_factor, lens_mm, dark_backdrop)
CAMERA_PRESETS: dict[str, tuple[float, float, float, float, bool]] = {
    "atos-16-3color": (22.0, 8.0, 1.55, 50.0, False),
    "atos-16-full": (22.0, 8.0, 1.55, 50.0, False),
    "atos-24-full": (22.0, 8.0, 1.55, 50.0, False),
    "atos-fpd-lcd": (22.0, 8.0, 1.55, 50.0, False),
    "timing-display": (30.0, 10.0, 1.85, 50.0, False),
    "station-clock": (18.0, 8.0, 1.75, 50.0, False),
    "signal-mast": (26.0, 6.0, 1.65, 45.0, False),
    "conductor-repeater": (26.0, 10.0, 1.75, 50.0, False),
    "cable-rack": (32.0, 18.0, 1.65, 48.0, False),
    "telespi-box": (30.0, 10.0, 1.85, 50.0, False),
    "stop-button": (28.0, 10.0, 1.85, 50.0, False),
    "vending-machine": (26.0, 10.0, 1.75, 48.0, True),
    "trash-bins": (28.0, 18.0, 1.75, 48.0, False),
    "street-mast": (32.0, 10.0, 1.65, 42.0, False),
    "luminaire": (36.0, -18.0, 1.85, 50.0, True),
    "viaduct-yamanote": (38.0, 24.0, 1.55, 42.0, False),
    "viaduct-ginza": (38.0, 24.0, 1.55, 42.0, False),
    "e235-cabin-bay-v2": (18.0, 4.0, 0.95, 28.0, False),
    "e235-bogie-detail": (34.0, 18.0, 1.65, 50.0, False),
    "e233-0-consist": (34.0, 16.0, 1.35, 50.0, False),
    "n700s-sandbox-consist": (34.0, 16.0, 1.35, 50.0, False),
}


def _configure_cycles(scene: bpy.types.Scene, width: int, height: int, dark: bool) -> None:
    scene.render.engine = "CYCLES"
    prefs = bpy.context.preferences.addons["cycles"].preferences
    prefs.compute_device_type = "OPTIX"
    prefs.refresh_devices()
    if any(d.type == "OPTIX" for d in prefs.devices):
        for dev in prefs.devices:
            dev.use = dev.type == "OPTIX"
        scene.cycles.device = "GPU"
    scene.cycles.samples = 16
    scene.cycles.max_bounces = 6
    scene.cycles.use_denoising = True
    scene.cycles.seed = 2026
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGB"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"

    world = bpy.data.worlds.new("ReviewWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        if dark:
            bg.inputs[0].default_value = (0.04, 0.055, 0.085, 1.0)
            bg.inputs[1].default_value = 0.65
        else:
            bg.inputs[0].default_value = (0.36, 0.42, 0.50, 1.0)
            bg.inputs[1].default_value = 0.95
    scene.world = world


def _scene_mesh_bounds() -> tuple[Vector, Vector]:
    lo = Vector((float("inf"), float("inf"), float("inf")))
    hi = Vector((float("-inf"), float("-inf"), float("-inf")))
    found = False
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or obj.name.startswith("_studio_"):
            continue
        found = True
        for corner in obj.bound_box:
            w = obj.matrix_world @ Vector(corner)
            lo.x, lo.y, lo.z = min(lo.x, w.x), min(lo.y, w.y), min(lo.z, w.z)
            hi.x, hi.y, hi.z = max(hi.x, w.x), max(hi.y, w.y), max(hi.z, w.z)
    if not found:
        raise RuntimeError("No mesh objects imported from GLB")
    return lo, hi


def _add_studio_backdrop(lo: Vector, hi: Vector, dark: bool) -> None:
    size = max((hi - lo).length * 4.5, 8.0)
    cx = (lo.x + hi.x) * 0.5
    cy = (lo.y + hi.y) * 0.5
    z_floor = lo.z - 0.005
    bpy.ops.mesh.primitive_plane_add(size=size, location=(cx, cy, z_floor))
    plane = bpy.context.object
    plane.name = "_studio_floor"
    mat = bpy.data.materials.new("_studio_floor_mat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (0.05, 0.055, 0.065, 1.0) if dark else (0.24, 0.26, 0.29, 1.0)
        bsdf.inputs["Roughness"].default_value = 0.85
    plane.data.materials.append(mat)


def _add_lights(center: Vector, radius: float, dark: bool) -> None:
    scale = max(0.04, (radius / 2.0) ** 2)
    bpy.ops.object.light_add(type="SUN")
    sun = bpy.context.object
    sun.name = "_studio_sun"
    sun.data.energy = 1.4 if dark else 2.4
    sun.data.angle = 0.06
    sun.data.color = (1.0, 0.94, 0.86)
    sun.rotation_euler = Vector((0.65, -0.55, 0.72)).to_track_quat("Z", "Y").to_euler()

    bpy.ops.object.light_add(
        type="AREA",
        location=(center.x - radius * 2.2, center.y - radius * 2.4, center.z + radius * 1.8),
    )
    fill = bpy.context.object
    fill.name = "_studio_fill"
    fill.data.energy = (160.0 if dark else 300.0) * scale
    fill.data.size = max(0.8, radius * 1.5)
    fill.data.color = (0.86, 0.92, 1.0)
    fill.rotation_euler = (center - fill.location).to_track_quat("-Z", "Y").to_euler()

    bpy.ops.object.light_add(
        type="AREA",
        location=(center.x + radius * 2.0, center.y + radius * 2.2, center.z + radius * 1.2),
    )
    rim = bpy.context.object
    rim.name = "_studio_rim"
    rim.data.energy = (130.0 if dark else 220.0) * scale
    rim.data.size = max(0.6, radius * 1.2)
    rim.data.color = (1.0, 0.95, 0.88)
    rim.rotation_euler = (center - rim.location).to_track_quat("-Z", "Y").to_euler()


def render_asset(asset_id: str, width: int = 960, height: int = 640) -> Path:
    glb_path = OUT_DIR / f"{asset_id}.glb"
    assert glb_path.exists(), f"Missing GLB: {glb_path}"
    EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(glb_path))

    # Special cabin interior framing: camera inside aisle looking at dual door LCDs, luggage rack, LED strips & seats
    az_deg, el_deg, dist_factor, lens_mm, dark = CAMERA_PRESETS.get(
        asset_id, (28.0, 14.0, 1.65, 48.0, False)
    )
    scene = bpy.context.scene
    _configure_cycles(scene, width, height, dark)

    lo, hi = _scene_mesh_bounds()
    center = (lo + hi) * 0.5
    ext = hi - lo
    radius = max(ext.length * 0.5, 0.25)

    if asset_id == "e235-cabin-bay-v2":
        # Interior aisle perspective showing seats, poles, luggage rack, ceiling LEDs and dual door LCDs
        bpy.ops.object.camera_add(location=xyz((-1.35, 2.38, 0.58)))
        cam = bpy.context.object
        target = Vector(xyz((1.85, 2.22, -0.78)))
        cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = 24.0
        cam.data.clip_start = 0.05
        cam.data.clip_end = 100.0
        scene.camera = cam
        # Soft interior ambient fill
        bpy.ops.object.light_add(type="AREA", location=xyz((0.0, 3.05, 0.0)))
        in_light = bpy.context.object
        in_light.data.energy = 120.0
        in_light.data.size = 2.4
        in_light.rotation_euler = (Vector(xyz((0.0, 1.5, 0.0))) - in_light.location).to_track_quat("-Z", "Y").to_euler()
    elif asset_id in ("e233-0-consist", "n700s-sandbox-consist"):
        # Close hero front-quarter shot of lead car + trailing cars rather than tiny dot from 400m away
        _add_studio_backdrop(lo, hi, dark)
        _add_lights(Vector((hi.x - 12.0, 0.0, 2.0)), 14.0, dark)
        lead_tip_x = hi.x
        cam_loc = Vector((lead_tip_x + 11.5, -10.5, 4.2))
        target = Vector((lead_tip_x - 10.0, 0.0, 1.85))
        bpy.ops.object.camera_add(location=cam_loc)
        cam = bpy.context.object
        cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = 46.0
        cam.data.clip_start = 0.1
        cam.data.clip_end = 2000.0
        scene.camera = cam
    else:
        if el_deg >= 0.0:
            _add_studio_backdrop(lo, hi, dark)
        _add_lights(center, radius, dark)
        az = radians(az_deg)
        el = radians(el_deg)
        # In Blender Z-Up, glTF +Z (front) maps to -Y.
        dir_vec = Vector((
            np.sin(az) * np.cos(el),
            -np.cos(az) * np.cos(el),
            np.sin(el),
        )).normalized()
        fov_rad = 2.0 * np.arctan(24.0 / (2.0 * lens_mm))
        dist = (radius / max(tan(fov_rad * 0.5), 0.15)) * dist_factor
        cam_loc = center + dir_vec * dist
        bpy.ops.object.camera_add(location=cam_loc)
        cam = bpy.context.object
        cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
        cam.data.lens = lens_mm
        cam.data.clip_start = 0.02
        cam.data.clip_end = max(500.0, dist * 10.0)
        scene.camera = cam

    out_png = EVIDENCE_DIR / f"{asset_id}.png"
    scene.render.filepath = str(out_png)
    bpy.ops.render.render(write_still=True)
    print(f"REVIEW_RENDER {asset_id} -> {out_png}", flush=True)
    return out_png


def build_contact_sheet(sheet_name: str, asset_ids: list[str], cols: int = 3) -> Path:
    """Assemble individual rendered PNGs into a clean contact sheet using Blender's image loader + numpy."""
    imgs: list[np.ndarray] = []
    for aid in asset_ids:
        p = EVIDENCE_DIR / f"{aid}.png"
        if not p.exists():
            continue
        im = bpy.data.images.load(str(p), check_existing=False)
        w, h = im.size
        arr = np.array(im.pixels[:], dtype=np.float32).reshape((h, w, 4))[:, :, :3]
        arr = np.flipud(arr)  # Blender image bottom-to-top -> top-to-bottom
        # Downsample 2x for compact contact sheet
        arr_small = np.clip(arr[::2, ::2] * 255.0, 0, 255).astype(np.uint8)
        imgs.append(arr_small)
        bpy.data.images.remove(im)
    if not imgs:
        return EVIDENCE_DIR / f"{sheet_name}.png"
    th, tw, _ = imgs[0].shape
    rows = (len(imgs) + cols - 1) // cols
    pad = 8
    sheet = np.full((rows * th + (rows + 1) * pad, cols * tw + (cols + 1) * pad, 3), 24, dtype=np.uint8)
    for idx, tile in enumerate(imgs):
        r, c = divmod(idx, cols)
        y0 = pad + r * (th + pad)
        x0 = pad + c * (tw + pad)
        sheet[y0 : y0 + th, x0 : x0 + tw] = tile
    from textures import _encode_png_rgb
    out_path = EVIDENCE_DIR / f"{sheet_name}.png"
    out_path.write_bytes(_encode_png_rgb(sheet))
    print(f"CONTACT_SHEET {sheet_name} -> {out_path}", flush=True)
    return out_path


if __name__ == "__main__":
    assert bpy.app.version == (5, 3, 1)
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    M1 = [
        "atos-16-3color", "atos-16-full", "atos-24-full", "atos-fpd-lcd",
        "timing-display", "station-clock", "signal-mast", "conductor-repeater",
    ]
    M2 = [
        "cable-rack", "telespi-box", "stop-button", "vending-machine",
        "trash-bins", "street-mast", "luminaire", "viaduct-yamanote", "viaduct-ginza",
    ]
    M3 = [
        "e235-cabin-bay-v2", "e235-bogie-detail", "e233-0-consist", "n700s-sandbox-consist",
    ]
    groups = {"m1": M1, "m2": M2, "m3": M3}
    targets: list[str] = []
    sheet_tags: list[str] = []
    if not args:
        targets = M1 + M2 + M3
        sheet_tags = ["m1", "m2", "m3"]
    else:
        for arg in args:
            if arg in groups:
                targets.extend(groups[arg])
                sheet_tags.append(arg)
            else:
                targets.append(arg)
    for aid in targets:
        render_asset(aid)
    for tag in sheet_tags:
        build_contact_sheet(f"{tag}-sheet", groups[tag], cols=4 if tag == "m1" else (3 if tag == "m2" else 2))
