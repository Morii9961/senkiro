"""Run with Blender 5.3.1 --background --factory-startup --python-exit-code 1."""
import json
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True
from station import STATION
from signs import SIGNS
from canopy import SHELTER
from bridge import BRIDGE

OUT = HERE.parents[1] / "assets/glb/corridor-hero"
OUT.mkdir(parents=True, exist_ok=True)
assert bpy.app.version == (5, 3, 1)


def export(name, build):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build()
    path = OUT / (name + ".glb")
    bpy.ops.export_scene.gltf(
        filepath=str(path), export_format="GLB", export_yup=True, export_extras=True,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=8,
        export_draco_position_quantization=16)
    data = path.read_bytes()
    doc = json.loads(data[20:20+int.from_bytes(data[12:16], "little")])
    assert "KHR_draco_mesh_compression" in doc["extensionsRequired"]
    assert len(data) <= (400000 if name.startswith(("station-sign","track-sign","canopy","oguard","okubo")) else 250000), (name,len(data))
    lo, hi = [float("inf")]*3, [-float("inf")]*3
    triangles = 0
    for node in doc["nodes"]:
        assert not {"scale", "matrix", "rotation", "children"}.intersection(node)
        for primitive in doc["meshes"][node["mesh"]]["primitives"]:
            assert "KHR_draco_mesh_compression" in primitive["extensions"]
            triangles += doc["accessors"][primitive["indices"]]["count"] // 3
            position = doc["accessors"][primitive["attributes"]["POSITION"]]
            for i, delta in enumerate(node.get("translation", [0,0,0])):
                lo[i] = min(lo[i], round(position["min"][i]+delta, 6))
                hi[i] = max(hi[i], round(position["max"][i]+delta, 6))
    print("ASSET", name, triangles, len(data), lo, hi,
          [m["name"] for m in doc["materials"]], [n["name"] for n in doc["nodes"]])
    return len(data)


assets = STATION | BRIDGE | SIGNS | SHELTER
if '--' in sys.argv:
    assets = {key: assets[key] for key in sys.argv[sys.argv.index('--')+1:]}
assert sum(export(name, build) for name, build in assets.items()) <= 2621440
