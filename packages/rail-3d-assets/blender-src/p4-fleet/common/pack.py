"""Publish exported GLBs as a pack and refresh the manifest entry of the series (stdlib only).

python common/pack.py --series e235-1000 --glb <exported folder> --out <packs>/p4-fleet --version 2026.12.22-1 \
    --commit <sha of the sources> [--manifest ../../src/manifests/p4-fleet.ts]

Copies the files named in spec.json, writes pack-index.json and replaces the block between
"// <series>" and "// end <series>" in the manifest. Run biome on the manifest afterwards.
"""
import argparse
import hashlib
import json
import shutil
import sys
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from compare import read  # noqa: E402


def merge(base, extra):
    """Same deep merge as build.py, which cannot be imported outside Blender."""
    out = dict(base)
    for k, v in extra.items():
        out[k] = merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


def entry(car, path):
    info = read(path)
    doors = [{"node": n, "x": round(v["at"][0], 4), "strokeX": round(v["extras"]["strokeX"], 4)}
             for n, v in sorted(info["nodes"].items()) if n.startswith("door_") and "strokeX" in v["extras"]]
    body = car["body"]
    raw = path.read_bytes()
    return {
        "file": path.name, "number": car["number"], "position": car["position"],
        "bytes": len(raw), "sha256": hashlib.sha256(raw).hexdigest(), "triangles": info["tris"],
        "bodyLengthM": car["audit"]["length"], "couplingLengthM": car["couplingLength"],
        "bodyWidthM": body["width"], "topM": round(info["hi"][1], 3),
        "bogieCentersM": car["bogies"]["centers"],
        "doors": doors, "nodes": sorted(info["nodes"]),
    }


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--series", type=Path, required=True)
    ap.add_argument("--glb", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--version", required=True)
    ap.add_argument("--commit", required=True)
    ap.add_argument("--manifest", type=Path)
    args = ap.parse_args()
    spec = json.loads((args.series / "spec.json").read_text("utf-8"))
    series = spec["series"]
    folder = args.out / series / args.version
    folder.mkdir(parents=True, exist_ok=True)
    cars = {}
    for key, car in spec["cars"].items():
        car = merge(merge(spec["defaults"], spec.get("groups", {}).get(car.get("group"), {})), car)
        target = folder / car["file"]
        shutil.copyfile(args.glb / car["file"], target)
        cars[key] = entry(car, target)
    index = {
        "schemaVersion": 1, "packId": "p4-fleet/" + series, "kind": "fleet-glb", "version": args.version,
        "files": [{"path": c["file"], "bytes": c["bytes"], "sha256": c["sha256"], "mediaType": "model/gltf-binary"}
                  for c in cars.values()],
        "attributions": spec["attributions"],
        "builtFrom": {"commit": args.commit,
                      "command": f"blender -b --factory-startup --python-exit-code 1 -P common/build.py -- --series {args.series.name} --art <textures> --out <folder>"},
    }
    (folder / "pack-index.json").write_text(json.dumps(index, ensure_ascii=False, indent=2) + "\n", "utf-8", newline="\n")
    if args.manifest:
        start, end = f"  // {series}\n", f"  // end {series}\n"
        block = json.dumps({"packId": index["packId"], "version": args.version, "title": spec["title"], "sources": spec["sources"], "estimated": spec["estimated"], "cars": cars}, ensure_ascii=False)
        text = args.manifest.read_text("utf-8")
        new = f"{start}  {json.dumps(series)}: {block},\n{end}"
        if start in text:
            text = text[:text.index(start)] + new + text[text.index(end) + len(end):]
        else:
            text = text.replace("  // new series go above\n", new + "  // new series go above\n")
        args.manifest.write_text(text, "utf-8", newline="\n")
    for key, c in cars.items():
        print("PACK", key, c["bytes"], c["triangles"], len(c["nodes"]), c["sha256"][:12])


if __name__ == "__main__":
    main()
