"""M1 nose verification renderer for JR Central N700S.

Outputs 5 40-sample Cycles verification plates to --out:
  - m1-01-nose-front.png   (straight front)
  - m1-02-nose-side.png    (straight side elevation)
  - m1-03-nose-quarter.png (3/4 45-degree view)
  - m1-04-nose-top.png     (top-down plan view)
  - m1-05-nose-zebra.png   (high-contrast zebra reflection stripe map to check surface continuity)
"""
import argparse
import sys
from pathlib import Path

sys.dont_write_bytecode = True
COMMON = Path(__file__).resolve().parent.parent / "common"
sys.path.insert(0, str(COMMON))

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402
import review  # noqa: E402


def apply_zebra(scene):
    """Replace nose/body paint with mirror chrome reflecting high-frequency world zebra stripes."""
    world = bpy.data.worlds.new("zebra_world")
    world.use_nodes = True
    nt = world.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    tex_coord = nt.nodes.new("ShaderNodeTexCoord")
    wave = nt.nodes.new("ShaderNodeTexWave")
    wave.wave_type = "BANDS"
    wave.bands_direction = "Z"
    wave.wave_profile = "SAW"
    wave.inputs["Scale"].default_value = 8.0
    wave.inputs["Distortion"].default_value = 0.0
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.interpolation = "CONSTANT"
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0.04, 0.04, 0.05, 1.0)
    ramp.color_ramp.elements[1].position = 0.5
    ramp.color_ramp.elements[1].color = (0.95, 0.96, 0.98, 1.0)
    nt.links.new(tex_coord.outputs["Generated"], wave.inputs["Vector"])
    nt.links.new(wave.outputs["Fac"], ramp.inputs["Fac"])
    nt.links.new(ramp.outputs["Color"], bg.inputs["Color"])
    bg.inputs["Strength"].default_value = 1.4
    nt.links.new(bg.outputs["Background"], out.inputs["Surface"])
    scene.world = world

    # Pure glossy mirror material for paint_white / paint_blue / skirt_grey / roof_grey to expose any surface crease
    zebra_mat = bpy.data.materials.new("zebra_chrome")
    zebra_mat.use_nodes = True
    bs = zebra_mat.node_tree.nodes.get("Principled BSDF").inputs
    bs["Base Color"].default_value = (0.96, 0.96, 0.96, 1.0)
    bs["Metallic"].default_value = 1.0
    bs["Roughness"].default_value = 0.015

    for obj in scene.objects:
        if obj.type == "MESH" and obj.name in ("cab_front_assembly", "body_shell", "roof_skin", "aero_skirts"):
            for idx, slot in enumerate(obj.material_slots):
                if slot.material and slot.material.name in (
                    "mat_v3_paint_blue", "mat_v3_paint_white", "mat_v3_skirt_grey", "mat_v3_roof", "mat_v3_roof_grey"
                ):
                    obj.data.materials[idx] = zebra_mat


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--glb", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--samples", type=int, default=40)
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    args.out.mkdir(parents=True, exist_ok=True)

    files = {"lead-1": args.glb.resolve() / "lead-1.glb"}
    scene = review.studio({"lead-1": 0.0}, files, args.samples)
    if args.samples < 10:
        scene.render.resolution_percentage = 55

    shots = [
        ("m1-01-nose-front", [24.5, 1.95, 0.0], [10.0, 1.80, 0.0], 70, (1400, 1100)),
        ("m1-02-nose-side", [0.0, 2.00, -48.0], [0.0, 1.90, 0.0], 62, (2800, 820)),
        ("m1-03-nose-quarter", [20.7, 4.25, 12.50], [8.2, 1.80, 0.0], 58, (1600, 1000)),
        ("m1-04-nose-top", [8.6, 17.5, 0.01], [8.6, 1.8, 0.0], 50, (1600, 1000)),
    ]
    for name, eye, look, lens, (w, h) in shots:
        review.point(scene.camera, eye, look)
        scene.camera.data.lens = lens
        scene.render.resolution_x, scene.render.resolution_y = w, h
        scene.view_settings.exposure = 0.0
        scene.render.filepath = str(args.out / f"{name}.png")
        print("M1_RENDER", name, scene.cycles.samples, scene.cycles.device, flush=True)
        bpy.ops.render.render(write_still=True)

    # Zebra reflection pass (3/4 elevated view showing full Dual Supreme Wing nose continuity)
    apply_zebra(scene)
    review.point(scene.camera, [20.5, 3.4, 8.2], [8.2, 1.80, 0.0])
    scene.camera.data.lens = 50
    scene.render.resolution_x, scene.render.resolution_y = 1600, 1000
    scene.view_settings.exposure = 0.0
    scene.render.filepath = str(args.out / "m1-05-nose-zebra.png")
    print("M1_RENDER m1-05-nose-zebra", scene.cycles.samples, scene.cycles.device, flush=True)
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    main()
