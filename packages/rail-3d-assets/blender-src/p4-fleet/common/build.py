"""Export cars from a series folder.

blender -b --factory-startup --python-exit-code 1 -P common/build.py -- \
    --series ../e235-1000 --art <textures> --out <pack folder> [--car lead ...]
"""
import argparse
import importlib.util
import json
import sys
import time
from pathlib import Path

sys.dont_write_bytecode = True
HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import bpy  # noqa: E402
import kit  # noqa: E402
import steel  # noqa: E402


def merge(base, extra):
    """Deep merge of dictionaries. Lists and scalars in extra replace those in base."""
    out = dict(base)
    for k, v in extra.items():
        out[k] = merge(out[k], v) if isinstance(v, dict) and isinstance(out.get(k), dict) else v
    return out


def load_spec(series):
    spec = json.loads((Path(series) / "spec.json").read_text("utf-8"))
    spec["cars"] = {k: {**merge(merge(spec["defaults"], spec.get("groups", {}).get(v.get("group"), {})), v), "key": k}
                    for k, v in spec["cars"].items()}
    for car in spec["cars"].values():
        if car["sides"]["R"] == "L":
            car["sides"] = {**car["sides"], "R": car["sides"]["L"]}
    return spec


def load_parts(series):
    """Optional bespoke geometry of the series: parts.py."""
    path = Path(series) / "parts.py"
    if not path.exists():
        return None
    sys.path.insert(0, str(path.parent))
    module = importlib.util.spec_from_file_location("series_parts", path)
    parts = importlib.util.module_from_spec(module)
    module.loader.exec_module(parts)
    return parts


def build_car(car, parts):
    import body
    import doors
    import roof
    import underframe
    with kit.taper(car["body"].get("taper")), kit.inset(car["body"].get("inset")):
        if car.get("deck"):
            import doubledeck
            doubledeck.build(car, parts)
        else:
            body.shell(car, parts)
            doors.doors(car)
            importlib.import_module("saloon_" + car["saloon"]["kit"]).build(car)
    underframe.build(car)
    roof.equipment(car)
    if parts and hasattr(parts, "build"):
        parts.build(car)


if __name__ == "__main__":
    assert bpy.app.version == (5, 3, 1)
    ap = argparse.ArgumentParser()
    ap.add_argument("--series", type=Path, required=True)
    ap.add_argument("--art", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--car", nargs="*")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    spec = load_spec(args.series.resolve())
    parts = load_parts(args.series.resolve())
    kit.setup(args.art.resolve(), spec.get("materials"), spec.get("mesh"))
    if not (args.art / "dull_normal.png").exists():
        steel.generate(args.art)
    for key, car in spec["cars"].items():
        if args.car and key not in args.car:
            continue
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        build_car(car, parts)
        kit.export(args.out / car["file"])
        print(f"BUILT {key} in {time.time() - t:.1f}s", flush=True)
