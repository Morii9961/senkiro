"""Hakodate City Tram type 9600 ("Rakkuru-go" / 9601A+9601B) bespoke geometry.

Registers Sumitomo SS05 1.372 m low-floor bogie (+ wheel-less articulation pivot cradle),
compact Z-type single-arm tram pantograph, and no-op crew door without touching common/.
Builds the panoramic raked front nose, curved Evening Blue-Purple A-pillars, 4 round lamps,
trapezoidal lower bumper cutout, tram side mirrors, continuous Snow White roof shrouds,
asymmetric diagonal doors (L front bifold exit, R rear single sliding entrance), and
pleated low-floor articulated bellows.

Honest no-cab: missing cab interior photos -> opaque dark backing plate behind windshield.
Zero "らっくる号" trademarks, zero bureau crests, zero commercial advertisements.
"""
from math import atan2, sqrt

import bpy
import kit
import roof
import trim
import underframe
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline


# ---------------------------------------------------------------------------
# Dynamic registration on common modules (leaves common/ 100% untouched)
# ---------------------------------------------------------------------------
_ORIG_CREW_PAINTED = trim.crew_painted
_ORIG_WHEELSETS = underframe.wheelsets


def _crew_painted_or_none(m, spec, s):
    if spec.get("none"):
        return
    return _ORIG_CREW_PAINTED(m, spec, s)


trim.crew_painted = _crew_painted_or_none


def _bogie_ss05_or_pivot(car, sign, label):
    """Sumitomo Metal SS05 1.372 m low-floor bogie (front) or wheel-less articulation cradle (rear)."""
    spec = car["bogies"]
    x = spec["centers"][0 if sign < 0 else 1]
    b, r = spec["wheelbase"] / 2.0, spec["wheel"] / 2.0
    rail = spec.get("gauge", 1.372) / 2.0  # 0.686 m half-gauge
    m = Batch()
    if sign < 0:
        # Articulated joint turntable pivot ring & twin hydraulic yaw dampers (NO wheelsets!)
        m.lathe("bogie", (x, 0.25, 0.0), (0, 1, 0),
                [(0.0, 0.34), (0.04, 0.38), (0.09, 0.38), (0.11, 0.28)], 32)
        m.box("bogie", x - 0.14, 0.31, 0.0, 0.34, 0.09, 1.32, 0.015, 3)
        for s in BOTH:
            m.rod("cast", (x + 0.10, 0.31, s * 0.56), (x - 0.32, 0.31, s * 0.56), 0.032, 16)
            m.rod("rubber", (x - 0.11, 0.31, s * 0.56), (x - 0.26, 0.31, s * 0.56), 0.042, 16)
        pivot = m.emit("bogie_rear", (x, 0, 0))
        return x, b, pivot

    # Front: Sumitomo SS05 bolsterless ultra-low-floor tram bogie (tucked inside body skirt |Z|<=1.06)
    zf = 0.895
    # Low-slung drop crossbeams clearing the 0.38 m center aisle
    for d in BOTH:
        u = x + d * 0.30
        m.box("bogie", u, 0.23, 0.0, 0.16, 0.09, 2.0 * zf, 0.015, 3)
    for s in BOTH:
        z = s * zf
        # Pressed low-floor side frame beam
        m.box("bogie", x, 0.31, z, 2.0 * b + 0.44, 0.13, 0.14, 0.022, 3)
        # Secondary rubber/coil mountings under wheel-arch plinths
        m.lathe("rubber", (x, 0.36, z), (0, 1, 0),
                [(0.0, 0.11), (0.03, 0.145), (0.07, 0.148), (0.10, 0.12)], 28)
        # Magnetic track brake shoe slung low between the two wheels above rail
        m.box("graphite", x, 0.065, s * rail, 0.92, 0.075, 0.072, 0.010, 2)
        for d in BOTH:
            m.rod("cast", (x + d * 0.34, 0.095, s * rail), (x + d * 0.34, 0.24, s * rail), 0.018, 12)
        # Axle boxes & primary chevrons
        for d in BOTH:
            u = x + d * b
            m.box("bogie", u, r, z, 0.24, 0.21, 0.18, 0.024, 3)
            m.rod("cast", (u, r, z + s * 0.07), (u, r, z + s * 0.12), 0.082, 24)
            m.rod("rubber", (u, r + 0.11, z), (u, r + 0.16, z), 0.055, 16)
            # Inboard traction motor & gearbox tucked beside wheel
            m.rod("cast", (u - d * 0.24, r, s * (rail - 0.18)), (u - d * 0.24, r, s * (rail - 0.36)), 0.135, 24)
    pivot = m.emit("bogie_front", (x, 0, 0))
    return x, b, pivot


def _wheelsets_ss05(car, x, b, label, pivot):
    if car["bogies"].get("type") != "tram_ss05":
        return _ORIG_WHEELSETS(car, x, b, label, pivot)
    if pivot.name != "bogie_front":
        return  # Articulated joint has no wheelsets!
    r = car["bogies"]["wheel"] / 2.0  # 0.305 m
    rail = car["bogies"]["gauge"] / 2.0  # 0.686 m (1.372 m gauge)
    flange = car["audit"].get("flange", 0.025)
    for d in BOTH:
        w = Batch()
        u = x + d * b
        # Stub/cranked low-floor axle shaft
        w.rod("graphite", (u, r, -0.92), (u, r, 0.92), 0.062, 24)
        for s in BOTH:
            # Rolled tram wheel: flange dips exactly `flange` below Y=0, tread rests on Y=0
            z_in = rail - 0.055
            w.lathe("inox", (u, r, s * z_in), (0, 0, s), [
                (0.0, r - 0.045),
                (0.0, r + flange * 0.65),
                (0.009, r + flange),
                (0.020, r + flange * 0.80),
                (0.030, r + 0.002),
                (0.105, r - 0.002),
                (0.112, r - 0.010),
                (0.112, r - 0.032),
            ], 64)
            # Wheel disc web & hub
            w.lathe("wheel", (u, r, s * (z_in + 0.02)), (0, 0, s), [
                (0.0, r - 0.030), (0.075, r - 0.030), (0.075, 0.10), (0.0, 0.10)
            ], 48)
            w.rod("cast", (u, r, s * (z_in + 0.01)), (u, r, s * (z_in + 0.095)), 0.105, 28)
        w.emit("wheelset_" + label + str(d + 2), (u, r, 0), pivot)


underframe.BOGIES["tram_ss05"] = _bogie_ss05_or_pivot
underframe.wheelsets = _wheelsets_ss05


def _panto_tram_single(car, spec):
    """Compact Z-type single-arm tram pantograph mounted on 4 insulators at car-a rear roof."""
    m = Batch()
    px, py = spec["pivot"]
    kx, ky = spec["knee"]
    hx = spec["head"]
    top = spec["contact"]  # exact 4.950 m for audit
    deck = 2.86

    # Low steel mounting frame + 4 ribbed porcelain insulators
    b0, b1 = px - 0.52, px + 0.34
    for u in (b0 + 0.08, b1 - 0.08):
        for s in BOTH:
            z = s * 0.42
            m.box("cast", u, deck + 0.015, z, 0.14, 0.03, 0.14, 0.005)
            m.lathe("insulator", (u, deck + 0.03, z), (0, 1, 0),
                    [(0.0, 0.046)] + [(0.02 + 0.034 * i + t, q) for i in range(4)
                                      for t, q in ((0.0, 0.034), (0.008, 0.056), (0.018, 0.056), (0.026, 0.036))]
                    + [(0.17, 0.040)], 24)
    fy = deck + 0.21
    for s in BOTH:
        m.box("panto_arm", (b0 + b1) / 2.0, fy, s * 0.42, b1 - b0 + 0.08, 0.042, 0.046, 0.008, 2)
    for u in (b0 + 0.08, px, b1 - 0.08):
        m.box("panto_arm", u, fy, 0.0, 0.048, 0.042, 0.88, 0.008, 2)
    # Drive spring cylinder inside base frame
    m.rod("graphite", (px - 0.34, fy + 0.035, 0.0), (px + 0.18, fy + 0.035, 0.0), 0.042, 20)
    m.rod("cast", (px, py, -0.22), (px, py, 0.22), 0.038, 24)

    # Lower arm tapering from pivot to knee + parallel control rod
    m.rod("panto_arm", (px, py, 0.0), (kx, ky, 0.0), 0.038, 20, 0.028)
    m.rod("inox", (px + 0.14, py - 0.02, 0.08), (kx + 0.08, ky - 0.09, 0.06), 0.012, 12)
    m.rod("cast", (kx, ky, -0.13), (kx, ky, 0.13), 0.032, 20)

    # Upper V-frame spreading toward collector head
    hy = top - 0.105
    for s in BOTH:
        m.rod("panto_arm", (kx, ky, s * 0.09), (hx, hy, s * 0.22), 0.020, 16, 0.016)
    for t in (0.35, 0.70):
        u = kx + (hx - kx) * t
        v = ky + (hy - ky) * t
        half = 0.09 + 0.13 * t
        m.rod("panto_arm", (u, v, -half), (u, v, half), 0.011, 10)
    m.rod("inox", (kx - 0.04, ky + 0.04, 0.0), (hx + 0.04, hy + 0.02, 0.0), 0.009, 10)
    m.rod("cast", (hx, hy, -0.38), (hx, hy, 0.38), 0.020, 16)

    # Collector head: twin carbon contact strips (top face EXACTLY at `top`) + curved tram end horns
    for s in BOTH:
        m.box("panto_arm", hx, hy + 0.024, s * 0.34, 0.26, 0.024, 0.036, 0.006, 2)
        for dx in (-0.095, 0.095):
            m.rod("cast", (hx + dx, hy + 0.024, s * 0.34), (hx + dx, top - 0.030, s * 0.34), 0.014, 12)
    for dx in (-0.095, 0.095):
        # Carbon strip top sits at (top - 0.010) + 0.020/2 = top (exact 4.950 m)
        m.box("graphite", hx + dx, top - 0.010, 0.0, 0.034, 0.020, 0.88, 0.0, 1)
        m.box("alloy", hx + dx, top - 0.028, 0.0, 0.040, 0.018, 0.94, 0.004, 2)
        for s in BOTH:
            m.tube("panto_arm", spline([
                (hx + dx, top - 0.026, s * 0.46),
                (hx + dx, top - 0.034, s * 0.55),
                (hx + dx, top - 0.088, s * 0.65),
                (hx + dx, top - 0.180, s * 0.72),
            ], 5), 0.011, 10)
    m.emit(spec.get("node", "pantograph_main"), (hx, 3.00, 0.0))


roof.PANTO["tram_single"] = _panto_tram_single


# ---------------------------------------------------------------------------
# Parametric nose surface (matches 9603b_front, 9601a_34_std, 9601_20110826)
# ---------------------------------------------------------------------------
def _lerp(a, b, t):
    return a + (b - a) * t


def _interp(pts, y):
    if y <= pts[0][0]:
        return pts[0][1]
    for (y0, v0), (y1, v1) in zip(pts, pts[1:]):
        if y <= y1:
            return _lerp(v0, v1, (y - y0) / max(1e-9, y1 - y0))
    return pts[-1][1]


def _nose_x_center(y):
    """Centerline X(Y). For y > 1.13 m, strict max is 3.0750 m at y=1.15 m -> body length 6.1500 m."""
    prof = [
        (0.22, 3.035),
        (0.32, 3.065),
        (0.54, 3.082),
        (0.76, 3.082),
        (0.95, 3.078),
        (1.13, 3.075),
        (1.15, 3.075),
        (1.48, 3.034),
        (1.96, 2.952),
        (2.50, 2.842),
        (2.96, 2.734),
        (3.12, 2.690),
        (3.20, 2.640),
    ]
    return _interp(prof, y)


def _nose_half_w(y):
    """Half-width Z(Y) at the nose front, matching straight body 1.170 m and upper roof shroud taper."""
    pts = [
        (0.22, 1.158),
        (0.32, 1.170),
        (2.74, 1.170),
        (3.04, 1.115),
        (3.20, 1.070),
    ]
    return _interp(pts, y)


def _nose_pt(u, y, offset=0.0):
    """Point on the smooth convex front face: u in [-1, 1], y in [0.22, 3.20]."""
    hw = _nose_half_w(y)
    au = abs(u)
    # Gentle plan curvature across the front with crisp rounded corner turn-in
    sag = 0.145 * (au ** 2.35)
    x = _nose_x_center(y) - sag + offset
    z = u * hw
    return (x, y, z)


def _emit_nose_strip(m, mat, us, ys, offset=0.0, flip=False):
    rows = [[_nose_pt(u, y, offset) for u in us] for y in ys]
    for r0, r1 in zip(rows, rows[1:]):
        if flip:
            m.strip(mat, r1, r0)
        else:
            m.strip(mat, r0, r1)


# ---------------------------------------------------------------------------
# body_extra hook: window transoms, skirt notches, doorway frames & decals
# ---------------------------------------------------------------------------
def body_extra(car, m, windows):
    """Adds tram-specific details to body_shell and side_glazing without exceeding 2.340 m width."""
    # Upper inward-tilting hopper window transom bars (visible in 9601_20110826 & 9600_inside)
    for s, side in SIDES:
        for bay_spec in car["sides"][side]:
            for p in bay_spec["panes"]:
                # Horizontal black transom across upper ~26% of each side window (kept inside |Z|<=1.168)
                windows.box("mask", p["x"], p["y"] + 0.22, s * 1.160, p["w"] - 0.02, 0.028, 0.014, 0.002)
                # Subtle bright aluminium inner sill rail
                windows.box("alloy", p["x"], p["y"] - p["h"] / 2.0 - 0.006, s * 1.095, p["w"] - 0.02, 0.020, 0.036, 0.004)
                # Vertical glossy-black window-band mullion trim flush with skin (|Z|<=1.1685)
                windows.box("mask", p["x"] + p["w"] / 2.0 + 0.012, p["y"], s * 1.1665, 0.018, p["h"] + 0.06, 0.004, 0.001)

    # Doorway thresholds, frames & pocket trims (kept strictly <= 1.169 m so door sweeps never collide)
    for s, side in SIDES:
        dx = car["doors"]["xBySide"][side][0]
        dw = car["doors"]["leafBySide"][side][0]
        # Low-floor stainless doorway threshold plate at Y=0.375 m
        m.box("inox", dx, 0.372, s * 1.105, dw + 0.04, 0.014, 0.12, 0.003)
        m.box("yellow_trim", dx, 0.380, s * 1.045, dw, 0.003, 0.055)
        # Side rubber & dark frame jambs inside the doorway opening (Z <= 1.168)
        for d in BOTH:
            m.box("mask", dx + d * (dw / 2.0 + 0.016), 1.32, s * 1.120, 0.028, 1.88, 0.092, 0.003)
        # Header rubber drip rail above doorway (Y=2.305)
        m.box("mask", dx, 2.306, s * 1.162, dw + 0.08, 0.020, 0.016, 0.002)

    # Crisp horizontal cant-rail rain gutter along Y=2.74 m & lower white skirt wheel-inspection seams
    # Kept strictly inside |Z| <= 1.1695 m so body_shell width stays exact at 2.3400 m
    for s in BOTH:
        m.box("seam", -0.44, 2.742, s * 1.1670, 5.26, 0.014, 0.005, 0.001)
        for sx in (-2.90, -1.78, -0.10, 1.98):
            m.box("seam", sx, 0.49, s * 1.1675, 0.006, 0.52, 0.004)
        # Low recessed dark wheel-arch shadow strip along bottom edge over SS05 bogie (X=+0.12..+1.88)
        m.box("floor_under", 1.00, 0.245, s * 1.1655, 1.72, 0.055, 0.008)

    # Entrance (入口) and Exit (出口) decals beside the doors (pure functional text, zero logos)
    windows.plate((1.06, 0.96, -1.1705), (-1, 0, 0), 0.16, 0.068, [580, 340, 440, 180], k="decals")
    windows.plate((-1.66, 0.96, 1.1705), (1, 0, 0), 0.16, 0.068, [64, 340, 440, 180], k="decals")


# ---------------------------------------------------------------------------
# Main bespoke parts builder: nose, roof shroud, HVAC, asymmetric doors, bellows
# ---------------------------------------------------------------------------
def _build_front_nose(car):
    """Build cab_front_assembly, sign_dest_front, light_head_front, light_tail_front."""
    m = Batch()
    x_join = car["body"]["front"]  # +2.20 m
    us_full = [-1.0 + 2.0 * i / 24 for i in range(25)]

    # 1. Snow White lower front bumper (Y=0.22..0.68 m) with central dark trapezoidal cutout
    # Upper bumper continuous band (Y=0.44..0.68 m)
    _emit_nose_strip(m, "snow_white", us_full, [0.44, 0.54, 0.61, 0.68])
    # Lower bumper left & right cheeks flanking the trapezoidal apron cutout (Y=0.22..0.44 m)
    u_cut_lo, u_cut_hi = 0.50, 0.44
    for s in BOTH:
        pts_y = [0.22, 0.30, 0.38, 0.44]
        rows = []
        for y in pts_y:
            t = (y - 0.22) / 0.22
            uc = _lerp(u_cut_lo, u_cut_hi, t)
            us_side = [s * _lerp(uc, 1.0, k / 6.0) for k in range(7)]
            if s < 0:
                us_side.reverse()
            rows.append([_nose_pt(u, y) for u in us_side])
        for r0, r1 in zip(rows, rows[1:]):
            m.strip("snow_white", r0, r1)
        # Inner bevel return walls of the trapezoidal cutout
        for r0, r1 in zip(rows, rows[1:]):
            p0 = r0[0] if s > 0 else r0[-1]
            p1 = r1[0] if s > 0 else r1[-1]
            q0 = (p0[0] - 0.18, p0[1], p0[2] * 0.95)
            q1 = (p1[0] - 0.18, p1[1], p1[2] * 0.95)
            m.face("floor_under", [p0, q0, q1, p1] if s > 0 else [p1, q1, q0, p0])

    # Recessed matte-dark under-bumper cavity backing + horizontal white lower cowcatcher bar
    m.box("floor_under", 2.86, 0.33, 0.0, 0.08, 0.22, 1.24)
    m.box("floor_under", 2.94, 0.44, 0.0, 0.22, 0.025, 1.12)
    # Recessed horizontal Snow White cowcatcher beam across the cutout (signature 9600 look!)
    m.box("snow_white", 2.97, 0.265, 0.0, 0.065, 0.062, 1.12, 0.012, 2)
    # Dark narrow coupler-access slot below the blue fascia (Y=0.635 m)
    m.box("mask", 3.076, 0.635, 0.0, 0.016, 0.022, 0.28, 0.004, 2)
    # Crisp dark horizontal parting seam between white bumper and blue fascia (Y=0.68 m)
    _emit_nose_strip(m, "mask", us_full, [0.676, 0.684], offset=0.003)

    # 2. Evening Blue-Purple front lamp fascia (Y=0.68..1.14 m)
    _emit_nose_strip(m, "evening_blue", us_full, [0.68, 0.82, 0.98, 1.14])

    # 3. Sweeping sleek Evening Blue-Purple A-pillars (|u| in [0.87, 1.00], Y=1.14..3.12 m)
    ys_ws = [1.14, 1.48, 1.96, 2.50, 2.92, 3.12]
    for s in BOTH:
        us_pil = [s * _lerp(0.87, 1.0, k / 5.0) for k in range(6)]
        if s < 0:
            us_pil.reverse()
        _emit_nose_strip(m, "evening_blue", us_pil, ys_ws)

    # Top Evening Blue-Purple header brow above windshield (Y=3.12..3.20 m)
    _emit_nose_strip(m, "evening_blue", us_full, [3.12, 3.165, 3.20])

    # 4. Side cheeks & wrap-around cab side windows bridging x_join (+2.20 m) to nose corner (u=+-1)
    for s in BOTH:
        # Lower white bumper side return (Y=0.22..0.66 m)
        ys_lo = [0.22, 0.32, 0.50, 0.66]
        r_front = [_nose_pt(s * 1.0, y) for y in ys_lo]
        r_back = [(x_join, y, s * _nose_half_w(y)) for y in ys_lo]
        m.strip("snow_white", r_front if s > 0 else r_back, r_back if s > 0 else r_front)

        # Evening Blue-Purple side cheek (Y=0.66..1.14 m)
        ys_ch = [0.66, 0.90, 1.14]
        r_front = [_nose_pt(s * 1.0, y) for y in ys_ch]
        r_back = [(x_join, y, s * _nose_half_w(y)) for y in ys_ch]
        m.strip("evening_blue", r_front if s > 0 else r_back, r_back if s > 0 else r_front)

        # Blue-purple vertical pillar strip along front edge of cab side (from corner back 0.13 m)
        ys_cab = [1.14, 1.48, 1.96, 2.50, 2.74, 3.04, 3.20]
        r_front = [_nose_pt(s * 1.0, y) for y in ys_cab]
        r_pil_back = [(p[0] - 0.13, p[1], p[2]) for p in r_front]
        m.strip("evening_blue", r_front if s > 0 else r_pil_back, r_pil_back if s > 0 else r_front)

        # Cab side black window surround + dark-tinted quarter glass (Y=1.14..2.54 m)
        ys_qw = [1.14, 1.48, 1.96, 2.50]
        r_qw_f = [(p[0] - 0.13, p[1], p[2]) for p in (_nose_pt(s * 1.0, y) for y in ys_qw)]
        r_qw_b = [(x_join, y, s * _nose_half_w(y)) for y in ys_qw]
        # Inset cab side glass slightly with black surround frame
        m.strip("mask", r_qw_f if s > 0 else r_qw_b, r_qw_b if s > 0 else r_qw_f)
        # Actual quarter glass pane sitting 1.5 mm proud of dark backing
        r_gl_f = [(p[0] - 0.04, p[1] + (0.06 if i == 0 else -0.06 if i == 3 else 0.0), s * (abs(p[2]) + 0.0015))
                  for i, p in enumerate(r_qw_f)]
        r_gl_b = [(x_join + 0.05, y + (0.06 if i == 0 else -0.06 if i == 3 else 0.0), s * (_nose_half_w(y) + 0.0015))
                  for i, y in enumerate(ys_qw)]
        m.strip("cab_glass", r_gl_f if s > 0 else r_gl_b, r_gl_b if s > 0 else r_gl_f)

        # Upper Snow White cant-rail & roof shroud side return (Y=2.50..3.20 m)
        ys_hi = [2.50, 2.74, 3.04, 3.20]
        r_hi_f = [(p[0] - 0.13, p[1], p[2]) for p in (_nose_pt(s * 1.0, y) for y in ys_hi)]
        r_hi_b = [(x_join, y, s * _nose_half_w(y)) for y in ys_hi]
        m.strip("snow_white", r_hi_f if s > 0 else r_hi_b, r_hi_b if s > 0 else r_hi_f)

    # Top roof cap closing the nose top (Y=3.20 m from X=2.20 to nose brow X=2.64)
    r_top_f = [_nose_pt(u, 3.20) for u in us_full]
    r_top_b = [(x_join, 3.20, u * _nose_half_w(3.20)) for u in us_full]
    m.strip("roof_white", r_top_b, r_top_f)
    # Under-nose bottom plate closing floor up to X=2.92 m
    m.box("floor_under", 2.58, 0.25, 0.0, 0.78, 0.06, 2.20)

    # 5. Panoramic raked front windshield (|u| <= 0.87, Y=1.14..3.12 m) + opaque dark cab backing (honest no-cab!)
    us_gl = [-0.87 + 1.74 * i / 18 for i in range(19)]
    # Matte black ceramic frit border around windshield perimeter
    _emit_nose_strip(m, "mask", us_gl, [1.14, 1.22], offset=-0.004)
    _emit_nose_strip(m, "mask", us_gl, [3.03, 3.12], offset=-0.004)
    for s in BOTH:
        us_edge = [s * 0.82, s * 0.87] if s > 0 else [-0.87, -0.82]
        _emit_nose_strip(m, "mask", us_edge, [1.22, 1.60, 2.10, 2.60, 3.03], offset=-0.004)
    # Main curved panoramic windshield glazing
    _emit_nose_strip(m, "cab_glass", us_gl, [1.15, 1.48, 1.96, 2.50, 2.92, 3.11], offset=-0.006)
    # Opaque dark backing plate behind windshield & cab side windows (honest no-cab: never hollow!)
    _emit_nose_strip(m, "cab_back", [-0.86, -0.45, 0.0, 0.45, 0.86], [1.10, 1.60, 2.20, 2.68, 3.12], offset=-0.16)
    m.box("cab_back", 2.26, 1.62, 0.0, 0.06, 2.36, 2.12)  # Solid dark cab-saloon bulkhead

    # 6. Twin parallel black pantograph windshield wipers (after 9603b_front.jpg)
    # Pivot mounted at Y=1.105 m on upper blue fascia lip (just below windshield lower edge Y=1.15)
    # so upper cab_front_assembly (Y>1.13) preserves exact 3.0750 m nose tip length (6.1500 m body).
    for wz in (-0.36, 0.20):
        px_b = _nose_x_center(1.105) - 0.145 * ((abs(wz) / 1.17) ** 2.35)
        m.rod("mask", (px_b - 0.02, 1.105, wz), (px_b + 0.014, 1.105, wz), 0.016, 14)
        # Swept wiper arm rising cleanly along raked windshield glass
        p0 = (px_b + 0.008, 1.110, wz)
        p1 = (_nose_x_center(1.86) - 0.145 * ((abs(wz - 0.42) / 1.17) ** 2.35) + 0.014, 1.86, wz - 0.42)
        m.rod("mask", p0, p1, 0.008, 10)
        # Vertical wiper blade rubber resting along the glass
        b_top = (_nose_x_center(2.14) - 0.145 * ((abs(wz - 0.42) / 1.17) ** 2.35) + 0.010, 2.14, wz - 0.42)
        b_bot = (_nose_x_center(1.42) - 0.145 * ((abs(wz - 0.42) / 1.17) ** 2.35) + 0.010, 1.42, wz - 0.42)
        m.rod("rubber", b_bot, b_top, 0.009, 10)

    # 7. Iconic large black tram rear-view side mirrors on curved tubular upper arms!
    for s in BOTH:
        # Upper mounting bracket on curved A-pillar (Y=2.66 m)
        ax = _nose_x_center(2.66) - 0.145 + 0.01
        az = s * (_nose_half_w(2.66) - 0.02)
        # Tubular gooseneck arm curving forward and outward
        arm_pts = rounded([
            (ax, 2.66, az),
            (ax + 0.16, 2.68, s * 1.28),
            (ax + 0.20, 2.58, s * 1.33),
            (ax + 0.20, 2.48, s * 1.33),
        ], 0.05, 5)
        m.tube("mask", arm_pts, 0.012, 10)
        m.box("mask", ax, 2.66, az, 0.05, 0.07, 0.04, 0.006, 2)
        # Large vertical rectangular matte-black mirror housing (0.16 w x 0.34 h x 0.08 d)
        mx, my, mz = ax + 0.19, 2.42, s * 1.34
        m.box("mask", mx, my, mz, 0.075, 0.34, 0.16, 0.022, 4)
        # Reflective mirror glass on the rear (-X) face
        m.box("mirror_glass", mx - 0.036, my, mz, 0.008, 0.30, 0.125, 0.004, 2)
        # Lower auxiliary curb mirror on L (-Z) side (seen in 9603b_front & 9601a_34_std)
        if s < 0:
            m.rod("mask", (mx, my - 0.16, mz), (mx + 0.04, my - 0.26, mz + 0.04), 0.009, 8)
            m.box("mask", mx + 0.04, my - 0.30, mz + 0.04, 0.055, 0.11, 0.11, 0.018, 3)

    # 8. Crisp white car number decals (9601A / 9601B) on front blue fascia & both L/R blue cheeks
    rect = car["carNumberRect"]
    # Front center car number just below lamps at Y=0.77 m
    fx_num = _nose_x_center(0.77) + 0.004
    m.plate((fx_num, 0.77, 0.0), (0, 0, -1), 0.34, 0.076, rect, k="decals")
    # Left & right blue cheek car numbers (X=+2.58, Y=0.90)
    for s in BOTH:
        m.plate((2.58, 0.90, s * 1.172), (s, 0, 0), 0.30, 0.068, rect, k="decals")

    # 9. Four round recessed lamp housings oriented cleanly along the curved nose normal (zero clipping!)
    head_batch = Batch()
    tail_batch = Batch()

    def _nose_normal(u, y):
        hw = _nose_half_w(y)
        au = abs(u)
        dx_dz = -0.145 * 2.35 * (au ** 1.35) * (1.0 if u >= 0 else -1.0) / hw
        n = V((1.0, 0.0, -dx_dz)).normalized()
        return n

    for s in BOTH:
        # Outer round headlight: Y=0.89 m, |Z|=0.80 m, radius 0.076 m
        hy = 0.89
        hz = s * 0.80
        hu = hz / _nose_half_w(hy)
        hx = _nose_x_center(hy) - 0.145 * (abs(hu) ** 2.35)
        nh = _nose_normal(hu, hy)
        th = V((0.0, 1.0, 0.0)).cross(nh).normalized()  # horizontal tangent in XZ plane
        uh = V((0.0, 1.0, 0.0))
        # Proud bezel pod sitting 14 mm forward along surface normal so curve never clips outer rim
        c_bez = V((hx, hy, hz)) - nh * 0.012
        m.lathe("mask", tuple(c_bez), tuple(nh),
                [(0.0, 0.098), (0.022, 0.098), (0.030, 0.088), (0.026, 0.080), (0.016, 0.076)], 36)
        m.lathe("lamp_bezel", tuple(c_bez + nh * 0.014), tuple(nh),
                [(0.0, 0.084), (0.012, 0.084), (0.015, 0.077), (0.005, 0.074)], 36)
        # Lit warm-white headlight disc flush inside bezel
        c_disc = V((hx, hy, hz)) + nh * 0.015
        ring_h = [tuple(c_disc + th * (0.074 * cos(i * 2 * pi / 32)) + uh * (0.074 * sin(i * 2 * pi / 32)))
                  for i in range(32)]
        uv_h = [(0.5 + 0.48 * cos(i * 2 * pi / 32), 0.5 + 0.48 * sin(i * 2 * pi / 32)) for i in range(32)]
        head_batch.face("head", ring_h, uv_h)
        m.rod("lamp_glass", tuple(c_disc + nh * 0.002), tuple(c_disc + nh * 0.006), 0.076, 32)

        # Inner round taillight: Y=0.86 m, |Z|=0.54 m, radius 0.046 m
        ty = 0.86
        tz = s * 0.54
        tu = tz / _nose_half_w(ty)
        tx = _nose_x_center(ty) - 0.145 * (abs(tu) ** 2.35)
        nt = _nose_normal(tu, ty)
        ct_bez = V((tx, ty, tz)) - nt * 0.008
        m.lathe("mask", tuple(ct_bez), tuple(nt),
                [(0.0, 0.062), (0.018, 0.062), (0.023, 0.052), (0.012, 0.047)], 32)
        c_tail = V((tx, ty, tz)) + nt * 0.010
        tail_batch.rod("tail", tuple(c_tail - nt * 0.006), tuple(c_tail + nt * 0.003), 0.046, 32)
        m.rod("lamp_glass", tuple(c_tail + nt * 0.004), tuple(c_tail + nt * 0.007), 0.048, 28)

    # 10. Front LED destination sign box behind upper windshield (Y=2.66..3.00 m, w=1.12, h=0.35)
    # Angle follows windshield rake (~13 deg)
    sy = 2.83
    sx = _nose_x_center(sy) - 0.055
    rake = 0.22  # radians
    up_led = V((-sin(rake), cos(rake), 0.0)).normalized()
    m.box("mask", sx - 0.03, sy, 0.0, 0.06, 0.39, 1.22, 0.008, 2, tilt=rake)
    sign_batch = Batch()
    # Panel faces +X (u = (0,0,-1) so left of text is on passenger-left/viewer-left when looking at front!)
    sign_batch.panel("destination", (sx + 0.004, sy, 0.0), (0, 0, -1), up_led, 1.12, 0.35)

    m.emit("cab_front_assembly")
    head_batch.emit("light_head_front")
    tail_batch.emit("light_tail_front")
    sign_batch.emit("sign_dest_front")


def _build_roof_shroud_and_hvac(car):
    """Build the iconic tall Snow White side roof fairing shroud and tucked roof equipment."""
    m = Batch()
    x0, x1 = car["body"]["rear"], car["body"]["front"]  # -3.075 to +2.20
    # Left & right continuous tapered Snow White side roof shrouds (Y=2.74..3.20 m)
    sec_out = [(2.74, 1.170), (2.98, 1.132), (3.16, 1.090), (3.20, 1.070),
               (3.20, 0.990), (2.84, 1.030), (2.74, 1.060)]
    for s in BOTH:
        m.prism("roof_white", [(y, s * z) for y, z in (sec_out if s > 0 else sec_out[::-1])], x0, x1)
        # Subtle panel joint lines along the roof shroud
        for jx in (-1.75, -0.35, 1.05):
            m.box("seam", jx, 2.97, s * 1.134, 0.006, 0.44, 0.004)
    # Recessed roof deck floor between shrouds (Y=2.84 m)
    m.box("roof", (x0 + x1) / 2.0, 2.835, 0.0, x1 - x0 - 0.02, 0.03, 2.04)
    # Rear roof shroud end cap (closing above articulated bellows)
    m.box("roof_white", x0 + 0.02, 3.01, 0.0, 0.04, 0.38, 2.14, 0.006, 2)

    # Low-profile roof HVAC & VVVF/SIV electrical boxes inside the central trough
    has_panto = bool(car.get("pantograph"))
    if has_panto:
        # car-a: HVAC + inverter in front/middle (-0.95..+2.05), open bay at rear (-2.95..-1.05) for pantograph
        m.box("hvac", 0.55, 3.05, 0.0, 2.86, 0.40, 1.66, 0.035, 3)
        for u in (-0.30, 0.55, 1.40):
            m.rod("graphite", (u, 3.250, 0.0), (u, 3.258, 0.0), 0.32, 32)
            for k in range(11):
                dz = (k - 5) * 0.054
                hw = sqrt(max(0.001, 0.32 ** 2 - dz ** 2))
                m.rod("hvac", (u - hw, 3.262, dz), (u + hw, 3.262, dz), 0.005, 6)
        # High-voltage roof conduit & lightning arrester beside pantograph base
        m.box("cast", -1.12, 2.98, 0.55, 0.28, 0.24, 0.24, 0.015, 2)
        m.tube("copper", [(-1.62, 3.05, 0.42), (-1.12, 3.05, 0.55), (-0.88, 3.02, 0.45)], 0.012, 8)
    else:
        # car-b: twin low-profile HVAC + SIV/battery housings filling the trough (-2.75..+2.05)
        m.box("hvac", 0.65, 3.05, 0.0, 2.65, 0.40, 1.66, 0.035, 3)
        m.box("hvac", -1.78, 3.02, 0.0, 1.85, 0.34, 1.56, 0.030, 3)
        for u in (-0.10, 0.70, 1.45):
            m.rod("graphite", (u, 3.250, 0.0), (u, 3.258, 0.0), 0.31, 32)
        for j in range(10):
            m.box("graphite", -2.35 + j * 0.12, 3.194, 0.0, 0.06, 0.008, 1.10)
    m.emit("roof_shroud_and_hvac")


def _build_asymmetric_doors(car):
    """Emit photo-faithful asymmetric diagonal doors:
    - door_L1_a: Left (-Z) front 2-leaf bifold exit door at x=+1.64 m (w=0.86 m, strokeX=-0.86)
    - door_R1_a: Right (+Z) rear single sliding entrance door at x=-2.30 m (w=0.96 m, strokeX=+0.96)
    Placed at |Z| in [1.171, 1.191] (exterior plug-door plane, 1 mm clear of 1.170 body skin)
    so swept AABBs have zero collision with body_shell, side_glazing or saloon.
    """
    z_in, z_out = 1.174, 1.194
    z_mid = (z_in + z_out) / 2.0
    t = z_out - z_in  # 0.020 m leaf thickness
    y0, y1 = 0.38, 2.28
    ym, yh = (y0 + y1) / 2.0, y1 - y0

    # --- door_L1_a: Left (-Z) front bifold exit door (authentic full-height dark frame + twin tall glass panes, NO livery stripe!) ---
    xl = car["doors"]["xBySide"]["L"][0]  # +1.64 m
    wl = car["doors"]["leafBySide"]["L"][0]  # 0.86 m
    stroke_l = -wl
    ml = Batch()
    # Outer perimeter matte-black frame members (top, bottom, left, right, center folding stile, mid-transom)
    ml.box("mask", xl, y1 - 0.036, -z_mid, wl, 0.072, t, 0.002)
    ml.box("mask", xl, y0 + 0.080, -z_mid, wl, 0.160, t, 0.002)
    ml.box("mask", xl, 1.06, -z_mid, wl - 0.04, 0.048, t, 0.002)  # Horizontal mid-rail matching photo
    for d in BOTH:
        ml.box("mask", xl + d * (wl / 2.0 - 0.026), ym, -z_mid, 0.052, yh, t, 0.002)
    ml.box("mask", xl, ym, -z_mid, 0.048, yh - 0.04, t, 0.002)  # Center bifold hinge seam
    ml.box("rubber", xl, ym, -z_out + 0.001, 0.012, yh - 0.04, 0.004)
    # Twin tall vertical dark-tinted vision panes (upper + lower vision glass per real 9601B photo!)
    for d in BOTH:
        px = xl + d * (wl * 0.24)
        pw = wl * 0.38
        # Upper tall glass pane (Y=1.09..2.21 m)
        ml.face("train_glass", [
            (px - pw / 2, 1.09, -z_mid), (px + pw / 2, 1.09, -z_mid),
            (px + pw / 2, 2.21, -z_mid), (px - pw / 2, 2.21, -z_mid),
        ])
        # Lower vision glass pane (Y=0.54..1.03 m)
        ml.face("train_glass", [
            (px - pw / 2, 0.54, -z_mid), (px + pw / 2, 0.54, -z_mid),
            (px + pw / 2, 1.03, -z_mid), (px - pw / 2, 1.03, -z_mid),
        ])
        ml.box("rubber", px, 2.21, -z_mid, pw + 0.01, 0.014, t)
        ml.box("rubber", px, 0.54, -z_mid, pw + 0.01, 0.014, t)
    ml.emit("door_L1_a", (xl, ym, -z_mid), strokeX=stroke_l, castShadow=True)

    # --- door_R1_a: Right (+Z) rear single-leaf sliding entrance door (authentic full-height dark glazed door!) ---
    xr = car["doors"]["xBySide"]["R"][0]  # -2.30 m
    wr = car["doors"]["leafBySide"]["R"][0]  # 0.96 m
    stroke_r = +wr
    mr = Batch()
    mr.box("mask", xr, y1 - 0.036, z_mid, wr, 0.072, t, 0.002)
    mr.box("mask", xr, y0 + 0.080, z_mid, wr, 0.160, t, 0.002)
    mr.box("mask", xr, 1.06, z_mid, wr - 0.04, 0.048, t, 0.002)
    for d in BOTH:
        mr.box("mask", xr + d * (wr / 2.0 - 0.040), ym, z_mid, 0.080, yh, t, 0.002)
    # Full-height wide glass (upper + lower vision glass)
    gw = wr - 0.160
    mr.face("train_glass", [
        (xr - gw / 2, 1.09, z_mid), (xr + gw / 2, 1.09, z_mid),
        (xr + gw / 2, 2.21, z_mid), (xr - gw / 2, 2.21, z_mid),
    ])
    mr.face("train_glass", [
        (xr - gw / 2, 0.54, z_mid), (xr + gw / 2, 0.54, z_mid),
        (xr + gw / 2, 1.03, z_mid), (xr - gw / 2, 1.03, z_mid),
    ])
    mr.box("rubber", xr, 2.21, z_mid, gw + 0.012, 0.014, t)
    mr.box("rubber", xr, 0.54, z_mid, gw + 0.012, 0.014, t)
    mr.emit("door_R1_a", (xr, ym, z_mid), strokeX=stroke_r, castShadow=True)


def _replace_low_floor_gangway(car):
    """Replace common high-floor gangway_rear with authentic low-floor pleated tram bellows & turntable."""
    old = bpy.data.objects.get("gangway_rear")
    if old is not None:
        mesh = old.data
        bpy.data.objects.remove(old, do_unlink=True)
        if mesh and mesh.users == 0:
            bpy.data.meshes.remove(mesh)

    e = abs(car["body"]["rear"])  # 3.075 m
    m = Batch()
    # End bulkhead corner frames closing the car rear edge around the wide low-floor walk-through (|Z|<=0.76)
    for s in BOTH:
        m.box("snow_white", -e - 0.010, 0.44, s * 0.96, 0.030, 0.44, 0.42, 0.004)
        m.box("evening_blue", -e - 0.010, 0.90, s * 0.96, 0.030, 0.48, 0.42, 0.004)
        m.box("mask", -e - 0.010, 1.72, s * 0.96, 0.030, 1.16, 0.42, 0.004)
        m.box("snow_white", -e - 0.010, 2.52, s * 0.96, 0.030, 0.44, 0.42, 0.004)
        m.box("wall_in", -e + 0.020, 1.48, s * 0.90, 0.035, 2.14, 0.32, 0.004)
    # Upper lintel above articulated walk-through
    m.box("snow_white", -e - 0.010, 2.58, 0.0, 0.030, 0.32, 1.56, 0.004)
    m.box("wall_in", -e + 0.020, 2.48, 0.0, 0.035, 0.24, 1.54, 0.004)

    # Dark pleated accordion articulation bellows (half-length 0.475 m: X = -3.075 to -3.550 m, tucked cleanly under roof shroud)
    n_pleats = 7
    step = 0.460 / n_pleats
    for i in range(n_pleats):
        x = -(e + 0.015 + (i + 0.5) * step)
        bulge = 0.018 if i % 2 == 0 else -0.012
        for s in BOTH:
            m.box("bellows", x, 1.66, s * (1.03 + bulge), step * 0.86, 2.74, 0.085, 0.012, 2)
        m.box("bellows", x, 3.04 + bulge * 0.5, 0.0, step * 0.86, 0.085, 2.08, 0.012, 2)
        m.box("bellows", x, 0.31, 0.0, step * 0.86, 0.070, 2.04, 0.008, 2)

    # Interior circular turntable floor disc & yellow rim (seen in 9601b_inside.jpg)
    m.rod("floor", (-e - 0.24, 0.360, 0.0), (-e - 0.24, 0.382, 0.0), 0.74, 36)
    m.lathe("yellow_trim", (-e - 0.24, 0.382, 0.0), (0, 1, 0),
            [(0.0, 0.74), (0.004, 0.74), (0.004, 0.70), (0.0, 0.70)], 36)
    # Interior vertical articulation stanchions & safety bar
    for s in BOTH:
        m.rod("panto_arm", (-e + 0.04, 0.38, s * 0.74), (-e + 0.04, 2.38, s * 0.74), 0.018, 12)
    m.emit("gangway_rear")


def build(car):
    """Build all bespoke Hakodate 9600 assemblies in true glTF coordinates."""
    # Remove empty placeholder door_headers_and_sills created when doors.x is empty
    old_hdr = bpy.data.objects.get("door_headers_and_sills")
    if old_hdr is not None and len(old_hdr.data.vertices) == 0:
        mesh_h = old_hdr.data
        bpy.data.objects.remove(old_hdr, do_unlink=True)
        if mesh_h and mesh_h.users == 0:
            bpy.data.meshes.remove(mesh_h)

    with kit.plain():
        _build_front_nose(car)
        _build_roof_shroud_and_hvac(car)
        _build_asymmetric_doors(car)
        _replace_low_floor_gangway(car)
