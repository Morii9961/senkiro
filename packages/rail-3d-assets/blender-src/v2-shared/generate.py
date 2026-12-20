"""Reproducible Blender 5.3.1 generator entrypoint for SENKIRO 3D v2-shared assets & fleet.

Run with:
  & 'E:\\Program Files\\Blender Foundation\\Blender 5.3\\blender.exe' --background --factory-startup --python-exit-code 1 --python packages/rail-3d-assets/blender-src/v2-shared/generate.py [-- m1|m2|m3|<asset-id>...]
"""

from __future__ import annotations

import json
from pathlib import Path
import sys

import bpy

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
sys.dont_write_bytecode = True

from common import EVIDENCE_DIR, OUT_DIR, export_glb

TOTAL_SUITE_BUDGET_BYTES = int(2.5 * 1024 * 1024)  # 2,621,440 bytes


def _load_registries() -> tuple[dict, dict]:
    builders: dict = {}
    groups: dict[str, list[str]] = {"m1": [], "m2": [], "m3": []}
    try:
        from m1_platform_widgets import M1_ASSETS
        builders.update(M1_ASSETS)
        groups["m1"] = list(M1_ASSETS.keys())
    except ImportError:
        pass
    try:
        from m2_industrial_viaduct import M2_ASSETS
        builders.update(M2_ASSETS)
        groups["m2"] = list(M2_ASSETS.keys())
    except ImportError:
        pass
    try:
        from m3_fleet_vehicles import M3_ASSETS
        builders.update(M3_ASSETS)
        groups["m3"] = list(M3_ASSETS.keys())
    except ImportError:
        pass
    return builders, groups


if __name__ == "__main__":
    assert bpy.app.version == (5, 3, 1), f"Expected Blender 5.3.1, got {bpy.app.version}"
    builders, groups = _load_registries()
    args = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []

    selected: list[str] = []
    if not args:
        selected = list(builders.keys())
    else:
        for arg in args:
            if arg in groups:
                selected.extend(groups[arg])
            elif arg in builders:
                selected.append(arg)
            else:
                raise SystemExit(f"Unknown target: {arg}")

    results: list[dict] = []
    for asset_id in selected:
        spec = builders[asset_id]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        spec["build"]()
        meta = export_glb(
            asset_id,
            max_bytes=spec["max_bytes"],
            strip_blender_suffix_prefixes=spec.get("strip_prefixes", ()),
        )
        results.append(meta)

    total_bytes = sum(p.stat().st_size for p in OUT_DIR.glob("*.glb"))
    print(f"TOTAL_V2_SHARED_BYTES {total_bytes} / {TOTAL_SUITE_BUDGET_BYTES}", flush=True)
    assert total_bytes <= TOTAL_SUITE_BUDGET_BYTES, (
        f"Total suite size {total_bytes} exceeds 2.5 MiB ({TOTAL_SUITE_BUDGET_BYTES})"
    )

    EVIDENCE_DIR.mkdir(parents=True, exist_ok=True)
    metrics_path = EVIDENCE_DIR / "metrics.json"
    existing: dict[str, dict] = {}
    if metrics_path.exists():
        try:
            existing = json.loads(metrics_path.read_text(encoding="utf-8"))
        except Exception:
            existing = {}
    for r in results:
        existing[r["id"]] = r
    metrics_path.write_text(json.dumps(existing, indent=2, ensure_ascii=False), encoding="utf-8")
