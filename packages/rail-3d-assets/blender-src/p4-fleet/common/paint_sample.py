"""Small body section that proves the lacquer survives the export. Not a train.

blender -b --factory-startup --python-exit-code 1 -P common/paint_sample.py -- \
    --out <packs>/p4-fleet --version 2026.12.23-1 --commit <sha of the sources>
"""
import argparse
import hashlib
import json
import sys
from math import cos, pi, sin
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy  # noqa: E402
import kit  # noqa: E402


def section():
    """(material key, outline) strips of a body side, sill to roof shoulder, as (y, z)."""
    curve = [(3.0 + .45 * sin(a), 1.02 + .45 * cos(a)) for a in (i / 16 * pi / 2 for i in range(17))]
    return [("body", [(1.10, 1.47), (1.85, 1.47)]), ("band", [(1.85, 1.47), (2.15, 1.47)]),
            ("body", [(2.15, 1.47), *curve])]


def build():
    for name, x, body, band in (("sample_lacquered", 0, "paint_body", "paint_band"),
                                ("sample_plain", 1.3, "plain", "plain")):
        m = kit.Batch()
        for part, line in section():
            m.strip({"body": body, "band": band}[part],
                    [(x - .6, y, z) for y, z in line], [(x + .6, y, z) for y, z in line])
        m.emit(name)


if __name__ == "__main__":
    assert bpy.app.version == (5, 3, 1)
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--version", required=True)
    ap.add_argument("--commit", required=True)
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    spec = json.loads((HERE / "paint_sample.json").read_text("utf-8"))
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kit.setup(HERE, spec["materials"], {"smoothAngleDeg": 38})
    build()
    folder = args.out / spec["series"] / args.version
    target = folder / (spec["series"] + ".glb")
    kit.export(target)
    raw = target.read_bytes()
    index = {
        "schemaVersion": 1, "packId": "p4-fleet/" + spec["series"], "kind": "fleet-glb", "version": args.version,
        "files": [{"path": target.name, "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest(),
                   "mediaType": "model/gltf-binary"}],
        "attributions": [{"text": "Material sample modelled for this project.", "url": None,
                          "license": "AGPL-3.0-only"}],
        "builtFrom": {"commit": args.commit,
                      "command": "blender -b --factory-startup --python-exit-code 1 -P common/paint_sample.py -- --out <folder>"},
    }
    (folder / "pack-index.json").write_text(json.dumps(index, indent=2) + "\n", "utf-8", newline="\n")
