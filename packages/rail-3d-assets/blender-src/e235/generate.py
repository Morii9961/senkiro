"""Run with Blender 5.3.1 --background --factory-startup --python-exit-code 1."""
import json
from pathlib import Path
import struct
import sys

import bpy

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from geometry import ROOT, CONTRACT
from exterior import exterior
from cabin import cabin
from distance import middle_distance, distant


def export(key, root):
    budget = CONTRACT["lodBudgets"][key]
    path = ROOT / CONTRACT["outputDir"] / budget["file"]
    path.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(path), export_format="GLB", export_yup=True,
        export_vertex_color="ACTIVE", export_extras=True, export_animations=False,
        export_draco_mesh_compression_enable=True, export_draco_mesh_compression_level=8,
        export_draco_position_quantization=16)
    raw = path.read_bytes()
    end = 20 + struct.unpack_from("<I", raw, 12)[0]
    doc = json.loads(raw[20:end])
    assert "KHR_draco_mesh_compression" in doc["extensionsRequired"]
    nodes = doc["nodes"]
    for i, obj in enumerate(nodes):
        # Blender adds .001 for equal names under different bogies.
        if obj["name"].startswith("wheelset_"):
            obj["name"] = obj["name"].split(".")[0]
        if obj["name"] == "side_car10":
            next(n for n in nodes if n["name"] == root.name)["children"].remove(i)
            doc["scenes"].append({"name": "car10_replacement", "nodes": [i]})
    header = json.dumps(doc, separators=(",", ":")).encode()
    header += b" " * (-len(header) % 4)
    size = 20+len(header)+len(raw)-end
    path.write_bytes(struct.pack("<4sIII4s", b"glTF", 2, size, len(header), b"JSON")+header+raw[end:])
    triangles = sum(doc["accessors"][p["indices"]]["count"]//3 for n in nodes if "mesh" in n
                    for p in doc["meshes"][n["mesh"]]["primitives"])
    print("RESULT", key, triangles, size, len(nodes), flush=True)
    assert size <= budget["maxBytes"]
    assert triangles <= budget.get("maxTriangles", 1800*11)


if __name__ == "__main__":
    assert bpy.app.version == (5, 3, 1)
    for key, build in [("leadLod0", lambda: exterior(True)), ("midLod0", lambda: exterior(False)),
                       ("leadLod1", lambda: middle_distance(True)), ("midLod1", lambda: middle_distance(False)),
                       ("consistLod2", distant), ("cabinBay", cabin)]:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        export(key, build())
    assert sum(p.stat().st_size for p in (ROOT/CONTRACT["outputDir"]).glob("*.glb")) <= CONTRACT["totalSuiteBudgetBytes"]
