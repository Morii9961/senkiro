"""JR Central N700S low-noise single-arm pantograph and large aerodynamic acoustic barriers.

Equipped on Car 5 (745-327) and Car 12 (745-627).
Reference: Wikimedia File:N700S系電車のパンタグラフ周辺.jpg + JR Central N700S technical press.
- 2-pillar low-noise insulator base (reduced from 3 pillars on N700A)
- Streamlined tapered single arm + flexible multi-segment contact strip with curved yellow aero horns
- Twin streamlined acoustic noise barriers (大型遮音板) flanking the pantograph bay
"""
from math import cos, pi, sin

from kit import BOTH, Batch, spline
import roof


def panto_shinkansen(car, spec):
    """Build N700S low-noise single-arm pantograph + twin aerodynamic noise barriers."""
    m = Batch()
    cx = spec["head"]
    top = spec["contact"]  # 5.00 m overhead wire contact height
    y_roof = roof.camber(car, 0.0)
    turn = -1 if spec.get("turn") else 1

    # --- 1. Low-noise 2-pillar streamlined insulator base ---
    y_base = y_roof + 0.16
    for s in BOTH:
        # Twin aerodynamic teardrop shroud insulators (2-pillar N700S design!)
        z_ins = s * 0.44
        m.lathe(
            "insulator", (cx - turn * 0.20, y_roof - 0.01, z_ins), (0, 1, 0),
            [(0.0, 0.075), (0.04, 0.095), (0.08, 0.068), (0.12, 0.092), (0.16, 0.065), (0.19, 0.072)],
            24,
        )
        m.box("cast", cx - turn * 0.20, y_roof + 0.015, z_ins, 0.34, 0.03, 0.24, 0.01, 3)

    # Streamlined base frame fairing (white/light grey aero base housing)
    m.box("roof_grey", cx - turn * 0.18, y_base + 0.05, 0.0, 1.38, 0.12, 1.02, 0.045, 4)
    m.box("cast", cx - turn * 0.18, y_base + 0.08, 0.0, 1.15, 0.08, 0.86, 0.025, 3)

    # --- 2. Streamlined single-arm linkage ---
    px = cx - turn * 0.62
    py = y_base + 0.14
    kx = cx + turn * 0.68
    ky = y_base + 0.66
    hy = top - 0.11

    # Lower tapered aerodynamic arm (elliptical/streamlined section)
    m.rod("alloy", (px, py, 0.0), (kx, ky, 0.0), 0.062, 24, 0.046)
    m.rod("cast", (px, py, -0.32), (px, py, 0.32), 0.056, 22)
    # Pneumatic raising cylinder & damper rod
    m.rod("graphite", (px + turn * 0.16, py - 0.02, -0.18), (px + turn * 0.64, py + 0.05, -0.14), 0.055, 20)
    m.rod("inox", (px + turn * 0.62, py + 0.05, -0.14), (px + turn * 0.86, py + 0.16, -0.06), 0.020, 14)
    # Parallel guide rod
    m.rod("inox", (px - turn * 0.12, py + 0.02, 0.14), (kx + turn * 0.06, ky - 0.07, 0.09), 0.016, 12)
    # Knee pivot axle
    m.rod("cast", (kx, ky, -0.18), (kx, ky, 0.18), 0.048, 22)

    # Upper twin streamlined arms rising to collector head
    for s in BOTH:
        m.rod("alloy", (kx, ky, s * 0.14), (cx, hy, s * 0.24), 0.026, 18, 0.020)
    for t in (0.35, 0.70):
        ux = kx + (cx - kx) * t
        uy = ky + (hy - ky) * t
        m.rod("alloy", (ux, uy, -(0.14 + 0.10 * t)), (ux, uy, 0.14 + 0.10 * t), 0.014, 12)

    # --- 3. N700S flexible multi-segment collector head with curved yellow aero horns ---
    m.rod("cast", (cx, hy, -0.44), (cx, hy, 0.44), 0.024, 18)
    for s in BOTH:
        m.box("alloy", cx, hy + 0.025, s * 0.40, 0.28, 0.032, 0.055, 0.008, 2)
        for dx in (-0.09, 0.09):
            m.rod("inox", (cx + dx, hy + 0.03, s * 0.40), (cx + dx, top - 0.038, s * 0.40), 0.016, 12)

    # Multi-segment flexible carbon contact strips (たわみ式すり板)
    for dx in (-0.09, 0.09):
        # 10 segmented contact blocks across Z in [-0.52, +0.52]
        for seg in range(10):
            z0 = -0.52 + seg * 0.104 + 0.052
            m.box("graphite", cx + dx, top - 0.012, z0, 0.046, 0.024, 0.098, 0.004, 2)
        m.box("alloy", cx + dx, top - 0.034, 0.0, 0.054, 0.022, 1.08, 0.006, 2)
        # Signature N700S yellow down-curved aero horns (verified in Wikimedia panto photo!)
        for s in BOTH:
            horn_path = spline([
                (cx + dx, top - 0.030, s * 0.54),
                (cx + dx, top - 0.034, s * 0.65),
                (cx + dx, top - 0.072, s * 0.76),
                (cx + dx, top - 0.145, s * 0.84),
                (cx + dx, top - 0.215, s * 0.88),
            ], 5)
            m.tube("amber", horn_path, 0.015, 12)

    # High-voltage roof cable head & ceramic bushing
    m.lathe("insulator", (cx - turn * 1.15, y_roof, 0.0), (0, 1, 0),
            [(0.0, 0.06), (0.04, 0.09), (0.08, 0.06), (0.12, 0.09), (0.16, 0.05)], 20)
    m.tube("rubber", spline([
        (cx - turn * 1.15, y_roof + 0.16, 0.0),
        (cx - turn * 0.92, y_roof + 0.26, 0.0),
        (cx - turn * 0.68, y_base + 0.12, 0.0),
    ], 6), 0.018, 10)

    m.emit(spec.get("node", "pantograph_main"), (cx, y_roof, 0.0))

    # --- 4. Large streamlined aerodynamic acoustic noise barriers (大型遮音板) ---
    # Flanking the pantograph on both sides along the roof shoulders, tapering smoothly fore & aft
    bar = Batch()
    blen = spec.get("barrierLength", 5.80)
    bh = spec.get("barrierHeight", 0.56)
    bz = 1.06  # roof shoulder position
    for s in BOTH:
        # Build tapered aero fairing shell along X from cx - blen/2 to cx + blen/2
        n_seg = 16
        xs = [cx - blen / 2.0 + blen * i / n_seg for i in range(n_seg + 1)]
        rings = []
        for i, xv in enumerate(xs):
            t = i / n_seg
            # Smoothly taper height at front & rear 22% of barrier
            ramp = min(1.0, t / 0.22, (1.0 - t) / 0.22)
            ramp = ramp * ramp * (3.0 - 2.0 * ramp)
            h_cur = 0.04 + bh * ramp
            y0 = roof.camber(car, bz) - 0.03
            y_in = roof.camber(car, bz - 0.14) - 0.02
            # Aero wing cross-section leaning slightly inward toward top
            ring = [
                (xv, y0, s * (bz + 0.06)),
                (xv, y0 + h_cur * 0.55, s * (bz + 0.02)),
                (xv, y0 + h_cur, s * (bz - 0.07)),
                (xv, y0 + h_cur * 0.96, s * (bz - 0.14)),
                (xv, y_in, s * (bz - 0.16)),
            ]
            rings.append(ring)
        for a, b in zip(rings, rings[1:]):
            bar.join("paint_white", a, b)
        bar.face("paint_white", rings[0][::-1])
        bar.face("paint_white", rings[-1])
        # Dark acoustic absorption liner on inside face of noise barrier
        inner_top = [(xv, roof.camber(car, bz) + 0.04 + bh * (min(1.0, (i / n_seg) / 0.22, (1.0 - i / n_seg) / 0.22) ** 2 * (3.0 - 2.0 * min(1.0, (i / n_seg) / 0.22, (1.0 - i / n_seg) / 0.22))) * 0.90, s * (bz - 0.148)) for i, xv in enumerate(xs)]
        inner_bot = [(xv, roof.camber(car, bz - 0.14) + 0.02, s * (bz - 0.165)) for xv in xs]
        if s > 0:
            bar.strip("graphite", inner_top, inner_bot)
        else:
            bar.strip("graphite", inner_bot, inner_top)

    bar.emit("pantograph_noise_barriers", (cx, y_roof, 0.0))
