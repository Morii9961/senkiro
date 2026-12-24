"""Front plates with the head lamps or the tail lamps lit.

blender -b --factory-startup -P e235-1000/lamps.py -- <lead.glb> <out folder> [samples]

The GLB carries the leading end: head lamps lit, tail lamps dark. The second plate swaps
them in memory only. Take the render lock first.
"""
import sys
from pathlib import Path

import bpy

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "common"))
import review  # noqa: E402


def glow(name, colour, strength):
    shader = bpy.data.materials["mat_v3_" + name].node_tree.nodes["Principled BSDF"]
    socket = shader.inputs["Emission Color"]
    for link in list(socket.links):
        bpy.data.materials["mat_v3_" + name].node_tree.links.remove(link)
    socket.default_value = (*colour, 1)
    shader.inputs["Emission Strength"].default_value = strength


glb, out, *rest = sys.argv[sys.argv.index("--") + 1:]
scene = review.studio({"lead": 0}, {"lead": Path(glb)}, int(rest[0]) if rest else 40)
review.point(scene.camera, (16.5, 2.2, .35), (9.75, 3.24, 0))
scene.camera.data.lens = 88
scene.render.resolution_x, scene.render.resolution_y = 1920, 900
scene.view_settings.exposure = -.4
for name in ("75-lamps-head", "76-lamps-tail"):
    if name.endswith("tail"):
        glow("head", (0, 0, 0), 0)
        glow("tail", (1, .02, .01), 2.2)
    scene.render.filepath = str(Path(out).resolve() / (name + ".png"))
    bpy.ops.render.render(write_still=True)
