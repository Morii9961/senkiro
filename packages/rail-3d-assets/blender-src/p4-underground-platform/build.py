"""Export the kit.

blender -b --factory-startup --python-exit-code 1 -P build.py -- --art <textures> --out <folder> [--only island-bay ...]
"""
import argparse
import sys
import time
from pathlib import Path

sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
import bpy  # noqa: E402
import station  # noqa: E402
import textures  # noqa: E402
import tunnel  # noqa: E402
import ug  # noqa: E402

MODULES = {
    "island-bay": station.island_bay, "side-bay": station.side_bay, "island-end": station.island_end,
    **{"column-" + k: (lambda k=k: station.column(k)) for k in ("steel", "tile", "stone")},
    "sign-hanger": station.sign_hanger, "boarding-mark": station.boarding_mark, "tactile-studs": station.tactile_studs,
    "trackway-single": tunnel.trackway_single, "trackway-double": tunnel.trackway_double,
    "tunnel-circle": tunnel.tunnel_circle, "tunnel-box": tunnel.tunnel_box, "portal-circle": tunnel.portal_circle,
}
try:
    import vertical
    MODULES.update(vertical.MODULES)
    import screens
    MODULES.update(screens.MODULES)
except ModuleNotFoundError as error:
    print("SKIP", error)

if __name__ == "__main__":
    assert bpy.app.version == (5, 3, 1)
    ap = argparse.ArgumentParser()
    ap.add_argument("--art", type=Path, required=True)
    ap.add_argument("--out", type=Path, required=True)
    ap.add_argument("--only", nargs="*")
    args = ap.parse_args(sys.argv[sys.argv.index("--") + 1:])
    if not (args.art / "mark.png").exists():
        textures.generate(args.art)
    ug.setup(args.art.resolve())
    for key, make in MODULES.items():
        if args.only and key not in args.only:
            continue
        t = time.time()
        bpy.ops.wm.read_factory_settings(use_empty=True)
        make()
        ug.export(args.out / f"jp-ug-{key}.glb")
        print(f"BUILT {key} in {time.time() - t:.1f}s", flush=True)
