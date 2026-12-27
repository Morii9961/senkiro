"""Hankyu 2300 driving cab (after 2302F photos: cab_2302.jpg & cab_partition_2302.jpg).

- Black matte dashboard console with central single-handle T-grip master controller and vertical E..6..N..1..P drum slot.
- Twin wide rectangular LCD displays (left: car status monitor, right: digital speedometer & brake gauges).
- White coiled radio handset mounted on the right of the console.
- Warm ochre wood-grain partition wall with one wide central rounded silver-framed window, two large wood inspection
  panels below it, and a right-side narrow wood door with rounded window.
"""

from kit import BOTH, UP, Batch, V, cos, pi, plain, rounded, sin
from surface import Plan, fill, loop as corners, mirrored, offset, reveal

FLOOR, WALL = 1.150, 1.268


def loop(w, h, r, n=6):
    out = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        out += [(sx * (w / 2 - r) + r * cos(t), sy * (h / 2 - r) + r * sin(t)) for t in ((i + j / n) * pi / 2 for j in range(n + 1))]
    return out


def desk_console(car):
    """Black binnacle with twin LCD monitors, central T-handle controller, white radio handset."""
    m = Batch()
    # Main console body under windscreen (driver sits on L = -Z side, centred near z = -0.85)
    m.box("desk", 8.62, 1.56, -0.84, 0.44, 0.80, 0.86, 0.02, 4)
    # Upper sloped binnacle facing driver (-X, top leaned back toward +X)
    m.box("desk", 8.70, 2.02, -0.84, 0.34, 0.28, 0.86, 0.025, 4, -0.28)
    # Flat worktop shelf with rounded front edge
    m.box("desk", 8.48, 1.88, -0.84, 0.34, 0.04, 0.88, 0.015, 3)
    # Right-side raised housing for radio & brake valves
    m.box("desk_side", 8.62, 1.98, -0.34, 0.38, 0.36, 0.22, 0.02, 3)
    # Lower switch cabinet on right side
    m.box("desk_side", 8.56, 1.48, -0.36, 0.34, 0.66, 0.22, 0.015, 3)
    # White radio handset + coiled cord on right shelf (pulled clear of binnacle lip)
    m.box("switch_white", 8.43, 1.93, -0.44, 0.19, 0.055, 0.055, 0.016, 4)
    m.box("bezel", 8.43, 1.905, -0.44, 0.22, 0.022, 0.075, 0.008, 3)
    # Small indicator strip between the two LCDs
    m.box("bezel", 8.54, 2.06, -0.84, 0.02, 0.10, 0.06, 0.004, 2)
    m.box("felt", 8.53, 2.07, -0.84, 0.006, 0.03, 0.04, 0.002)
    # Central drum slot for T-handle controller
    m.box("bezel", 8.46, 1.905, -0.84, 0.22, 0.016, 0.12, 0.006, 3)
    m.box("frit", 8.46, 1.912, -0.84, 0.19, 0.008, 0.036, 0.002)
    # Reverser gate small knob on left
    m.box("bezel", 8.48, 1.905, -1.06, 0.10, 0.014, 0.08, 0.005, 2)
    m.rod("inox", (8.48, 1.91, -1.06), (8.48, 1.955, -1.06), 0.008, 12)
    m.rod("grip_black", (8.48, 1.955, -1.06), (8.48, 1.97, -1.06), 0.018, 16)
    # Switch buttons left & right of controller
    for z in (-1.14, -1.00, -0.68, -0.60, -0.52):
        m.box("bezel", 8.44, 1.908, z, 0.032, 0.014, 0.032, 0.003, 2)
        m.box("switch_white" if abs(z + 0.60) < 0.01 else "red" if z < -1.1 else "frit", 8.44, 1.918, z, 0.022, 0.010, 0.022, 0.002)
    m.emit("cab_partition_desk_seat")

    # Twin wide rectangular LCD screens proud of binnacle front face (8.53), tilted facing driver eye
    tilt = 0.28
    up = V((sin(tilt), cos(tilt), 0)).normalized()
    for name, mat, zc, w, h in (
        ("cab_mfd_left", "monitor", -1.06, 0.24, 0.18),
        ("cab_mfd_right", "speed", -0.64, 0.24, 0.18),
    ):
        c = V((8.488, 2.04, zc))
        bz = Batch()
        bz.box("bezel", c.x + 0.016, c.y, c.z, 0.022, h + 0.036, w + 0.036, 0.008, 3, -tilt)
        bz.emit(name.replace("cab_mfd_", "cab_bezel_"))
        sc = Batch()
        sc.panel(mat, c, (0, 0, 1), up, w, h)
        sc.emit(name)

    # Central T-handle one-handle master controller
    ctrl = Batch()
    piv = (8.46, 1.85, -0.84)
    ctrl.rod("lever", piv, (8.40, 1.97, -0.84), 0.016, 12)
    ctrl.rod("grip_black", (8.40, 1.97, -0.94), (8.40, 1.97, -0.74), 0.022, 16)
    ctrl.emit("cab_master_controller", piv, axis="Z")


def driver_seat(x=8.04, z=-0.84):
    m = Batch()
    m.box("cast", x, FLOOR + 0.012, z, 0.36, 0.024, 0.34, 0.010, 3)
    m.rod("graphite", (x, FLOOR + 0.02, z), (x, FLOOR + 0.36, z), 0.052, 24)
    m.box("graphite", x, FLOOR + 0.375, z, 0.34, 0.035, 0.34, 0.010, 3)
    m.box("velour", x + 0.01, FLOOR + 0.440, z, 0.43, 0.10, 0.43, 0.045, 6, 0.03)
    m.box("velour", x - 0.205, FLOOR + 0.700, z, 0.085, 0.42, 0.42, 0.036, 6, 0.13)
    m.box("graphite", x - 0.252, FLOOR + 0.690, z, 0.016, 0.36, 0.34, 0.008, 3, 0.13)
    m.emit("cab_seat")


def partition(car):
    """Cab partition wall matching cab_partition_2302.jpg:
    - Wide central rounded silver-framed window (z in [-0.72, +0.34], y in [2.10, 2.94])
    - Two large wood-framed inspection panels below the central window
    - Narrow wood door on right (+Z side, z in [0.46, 1.06]) with tall rounded window."""
    px = car["cab"]["partition"]["x"]
    m = Batch()
    ceil = 3.45
    # Main wall slabs (left solid, below central win, above central win, right pillar)
    for x, k in ((px - 0.022, "wood"), (px + 0.022, "wood")):
        m.box(k, x, (FLOOR + ceil) / 2, -1.00, 0.042, ceil - FLOOR, 0.56, 0)
        m.box(k, x, (FLOOR + 2.10) / 2, -0.19, 0.042, 2.10 - FLOOR, 1.06, 0)
        m.box(k, x, (2.94 + ceil) / 2, -0.19, 0.042, ceil - 2.94, 1.06, 0)
        m.box(k, x, (FLOOR + ceil) / 2, 0.40, 0.042, ceil - FLOOR, 0.12, 0)
        m.box(k, x, (2.96 + ceil) / 2, 0.76, 0.042, ceil - 2.96, 0.60, 0)
        m.box(k, x, (FLOOR + ceil) / 2, 1.16, 0.042, ceil - FLOOR, 0.22, 0)
    # Two large wood inspection panels below central window (with thin silver perimeter strips)
    for zc in (-0.45, 0.07):
        m.box("alloy", px - 0.046, 1.58, zc, 0.008, 0.72, 0.48, 0.004)
        m.box("wood", px - 0.048, 1.58, zc, 0.008, 0.69, 0.45, 0.003)
    # Central wide rounded silver-framed window + glass
    zc, yc, w, h = -0.19, 2.52, 1.04, 0.84
    for side in BOTH:
        x = px + side * 0.044
        a, b = loop(w + 0.05, h + 0.05, 0.09), loop(w - 0.012, h - 0.012, 0.065)
        la = [V((x, yc + q, zc + p)) for p, q in a]
        lb = [V((x + side * 0.008, yc + q, zc + p)) for p, q in a]
        lc = [V((x + side * 0.008, yc + q, zc + p)) for p, q in b]
        ld = [V((px, yc + q, zc + p)) for p, q in b]
        for i, j in ((la, lb), (lb, lc), (lc, ld)):
            m.join("inox", i, j)
    m.face("cab_glass", [V((px, yc + q, zc + p)) for p, q in loop(w - 0.012, h - 0.012, 0.065)])
    # Door jambs & baseboard skirting
    m.box("inox", px, (FLOOR + 2.96) / 2, 0.46, 0.09, 2.96 - FLOOR, 0.022, 0.003)
    m.box("inox", px, (FLOOR + 2.96) / 2, 1.06, 0.09, 2.96 - FLOOR, 0.022, 0.003)
    m.box("skirting", px - 0.046, FLOOR + 0.045, -0.45, 0.004, 0.09, 1.66, 0.001)
    m.emit("cab_partition")

    # Right-side narrow hinged door with tall rounded glass window
    d = Batch()
    dz, dw = 0.76, 0.58
    lo, hi = 2.02, 2.84
    gw = 0.34
    for x in (px - 0.012, px + 0.012):
        d.box("wood", x, (FLOOR + lo) / 2, dz, 0.022, lo - FLOOR, dw, 0)
        d.box("wood", x, (hi + 2.95) / 2, dz, 0.022, 2.95 - hi, dw, 0)
        d.box("wood", x, (lo + hi) / 2, dz - (dw + gw) / 4, 0.022, hi - lo, (dw - gw) / 2, 0)
        d.box("wood", x, (lo + hi) / 2, dz + (dw + gw) / 4, 0.022, hi - lo, (dw - gw) / 2, 0)
    for side in BOTH:
        x = px + side * 0.024
        a, b = loop(gw + 0.04, hi - lo + 0.04, 0.07), loop(gw - 0.01, hi - lo - 0.01, 0.05)
        yc_d = (lo + hi) / 2
        la = [V((x, yc_d + q, dz + p)) for p, q in a]
        lb = [V((x + side * 0.006, yc_d + q, dz + p)) for p, q in a]
        lc = [V((x + side * 0.006, yc_d + q, dz + p)) for p, q in b]
        d.join("inox", la, lb)
        d.join("inox", lb, lc)
        d.rod("inox", (x, 1.92, dz - dw / 2 + 0.05), (x + side * 0.04, 1.92, dz - dw / 2 + 0.05), 0.010, 12)
    d.face("cab_glass", [V((px, (lo + hi) / 2 + q, dz + p)) for p, q in loop(gw - 0.01, hi - lo - 0.01, 0.05)])
    d.emit("cab_partition_door", (px, FLOOR, 0.46), hinge="Y")


def linings(car):
    """Floor, ceiling, lamp, inner front wood lining & crew-door side jambs."""
    m = Batch()
    px = car["cab"]["partition"]["x"]
    floor = [(px, -1.27), (8.90, -1.27)] + [
        (x - 0.045, z) for z, x in ((-q[0], q[1]) for q in car["nose"]["plan"][::-1] if q[0] < 1.27)
    ] + [(x - 0.045, z) for z, x in car["nose"]["plan"][1:] if z < 1.27] + [(8.90, 1.27), (px, 1.27)]
    m.solid("cabfloor", *[[(x, y, z) for x, z in floor] for y in (FLOOR - 0.010, FLOOR)])
    m.box("ivory", (px + 8.70) / 2, 3.455, 0, 8.70 - px, 0.02, 1.9, 0.004)
    m.box("lamp", 8.20, 3.440, 0, 0.56, 0.014, 0.12, 0.005, 3)
    # Inner wood sheet behind curved front face
    plan = Plan(car["nose"]["plan"])
    window = offset(corners([(plan.u(z), y, r) for z, y, r in car["nose"]["window"]["outline"]]), -0.028)
    d = car["nose"]["door"]
    for s in BOTH:
        half = corners([(plan.u(s * a), y, 0) for a, y in (
            (0, 3.04), (0, 3.45), (0.90, 3.45), (1.262, 3.10), (1.262, FLOOR), (d["half"] + 0.012, FLOOR), (d["half"] + 0.012, 3.04),
        )])
        hole = window if s > 0 else mirrored(window)
        fill(m, "wood", plan, half if s < 0 else half[::-1], [hole], 0.06, -0.050)
        reveal(m, "rubber", plan, hole, -0.012, -0.050)
        m.box("inox", 9.140, (FLOOR + 3.04) / 2, s * (d["half"] + 0.020), 0.075, 3.04 - FLOOR, 0.020, 0.003)
    m.box("inox", 9.140, 3.04, 0, 0.075, 0.020, d["half"] * 2 + 0.06, 0.003)
    # Side cab wall ahead of crew door
    for s in BOTH:
        m.box("wood", 8.690, 2.24, s * (WALL + 0.002), 0.40, 2.18, 0.006, 0.001)
    m.emit("cab_interior")


def build(car):
    with plain():
        desk_console(car)
        driver_seat()
        partition(car)
        linings(car)
