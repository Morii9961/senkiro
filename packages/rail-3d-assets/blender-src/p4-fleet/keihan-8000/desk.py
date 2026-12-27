"""Keihan 8000 classic driving cab (after cab_8059.jpg).

- Warm brown moulded console shelf with dark upper instrument fascia.
- Single-handle T-grip master controller (horizontal bar on left-centre drum) + reverser lever.
- Twin circular analog white-faced dial gauges (speedometer left, MR/BC pressure right).
- Black coiled radio handset mounted on the right shelf.
- Pale warm-grey partition wall with central rounded window, inspection plates, and narrow hinged door.
"""

from kit import BOTH, Batch, V, cos, pi, plain, rounded, sin
from surface import Plan, fill, loop as corners, mirrored, offset, reveal

FLOOR, WALL = 1.150, 1.268


def ring_2d(w, h, r, n=6):
    out = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        out += [
            (sx * (w / 2 - r) + r * cos(t), sy * (h / 2 - r) + r * sin(t))
            for t in ((i + j / n) * pi / 2 for j in range(n + 1))
        ]
    return out


def desk_console():
    m = Batch()
    # Warm brown console lower body & flat worktop shelf (driver sits on L = -Z side)
    m.box("desk_brown", 8.64, 1.56, -0.82, 0.44, 0.80, 0.90, 0.022, 4)
    m.box("desk_brown", 8.48, 1.88, -0.82, 0.36, 0.06, 0.92, 0.018, 3)
    # Recessed lower dark cabinet under right desk side
    m.box("desk_dark", 8.56, 1.46, -0.36, 0.34, 0.62, 0.24, 0.014, 3)
    # Upper sloped matte-black instrument hood holding analog dials & toggle switches
    m.box("desk_dark", 8.71, 2.04, -0.82, 0.32, 0.30, 0.90, 0.022, 4, -0.26)
    # Horizontal black indicator eyebrow & switch bank
    for z in (-0.54, -0.48, -0.42):
        for y in (1.99, 2.05, 2.11):
            m.rod("switch_white", (8.53, y, z), (8.52, y, z), 0.008, 10)
    # Black radio handset resting on right brown shelf + cradle
    m.box("bezel", 8.44, 1.915, -0.46, 0.20, 0.024, 0.075, 0.008, 3)
    m.box("grip_black", 8.44, 1.945, -0.46, 0.18, 0.052, 0.052, 0.016, 4)
    # Small master-controller drum slot & reverser lever
    m.box("bezel", 8.46, 1.915, -0.86, 0.22, 0.016, 0.12, 0.005, 3)
    m.box("frit", 8.46, 1.922, -0.86, 0.19, 0.008, 0.036, 0.002)
    m.box("bezel", 8.48, 1.915, -1.10, 0.10, 0.014, 0.08, 0.005, 2)
    m.rod("inox", (8.48, 1.92, -1.10), (8.48, 1.97, -1.10), 0.009, 12)
    m.rod("grip_black", (8.48, 1.97, -1.10), (8.48, 1.985, -1.10), 0.019, 16)
    # Indicator lamps (amber/green/red) in upper switch panel
    for i, k in enumerate(("green", "amber", "red", "cyan")):
        m.rod(k, (8.55, 2.13, -0.58 + i * 0.05), (8.54, 2.13, -0.58 + i * 0.05), 0.009, 12)
    m.emit("cab_partition_desk_seat")

    # Twin circular analog white-faced dials proud of the black fascia (facing driver eye -X)
    tilt = 0.26
    up = V((sin(tilt), cos(tilt), 0)).normalized()
    for name, mat, zc in (
        ("cab_mfd_left", "speed", -0.98),
        ("cab_mfd_right", "monitor", -0.74),
    ):
        c = V((8.515, 2.045, zc))
        bz = Batch()
        bz.box("bezel", c.x + 0.014, c.y, c.z, 0.022, 0.19, 0.19, 0.028, 4, -tilt)
        bz.emit(name.replace("cab_mfd_", "cab_bezel_"))
        sc = Batch()
        sc.panel(mat, c, (0, 0, 1), up, 0.165, 0.165)
        sc.emit(name)

    # Classic single-handle T-grip master controller (horizontal bar grip)
    ctrl = Batch()
    piv = (8.46, 1.86, -0.86)
    ctrl.rod("lever", piv, (8.39, 1.99, -0.86), 0.016, 12)
    ctrl.rod("grip_black", (8.39, 1.99, -0.97), (8.39, 1.99, -0.75), 0.023, 16)
    ctrl.emit("cab_master_controller", piv, axis="Z")


def driver_seat(x=8.02, z=-0.86):
    m = Batch()
    m.box("cast", x, FLOOR + 0.012, z, 0.36, 0.024, 0.34, 0.010, 3)
    m.rod("graphite", (x, FLOOR + 0.02, z), (x, FLOOR + 0.36, z), 0.052, 24)
    m.box("graphite", x, FLOOR + 0.375, z, 0.34, 0.035, 0.34, 0.010, 3)
    m.box("velour", x + 0.01, FLOOR + 0.440, z, 0.43, 0.10, 0.43, 0.045, 5, 0.03)
    m.box("velour", x - 0.205, FLOOR + 0.700, z, 0.085, 0.42, 0.42, 0.036, 5, 0.13)
    m.box("graphite", x - 0.252, FLOOR + 0.690, z, 0.016, 0.36, 0.34, 0.008, 3, 0.13)
    m.emit("cab_seat")


def partition(car):
    px = car["cab"]["partition"]["x"]
    m = Batch()
    ceil = 3.42
    for x in (px - 0.022, px + 0.022):
        m.box("ivory", x, (FLOOR + ceil) / 2, -1.00, 0.042, ceil - FLOOR, 0.56, 0)
        m.box("ivory", x, (FLOOR + 2.08) / 2, -0.18, 0.042, 2.08 - FLOOR, 1.08, 0)
        m.box("ivory", x, (2.92 + ceil) / 2, -0.18, 0.042, ceil - 2.92, 1.08, 0)
        m.box("ivory", x, (FLOOR + ceil) / 2, 0.41, 0.042, ceil - FLOOR, 0.10, 0)
        m.box("ivory", x, (2.96 + ceil) / 2, 0.76, 0.042, ceil - 2.96, 0.60, 0)
        m.box("ivory", x, (FLOOR + ceil) / 2, 1.16, 0.042, ceil - FLOOR, 0.22, 0)
    # Dark wood inspection plates beneath central window
    for zc in (-0.44, 0.08):
        m.box("alloy", px - 0.046, 1.56, zc, 0.008, 0.68, 0.46, 0.004)
        m.box("wood_dark", px - 0.048, 1.56, zc, 0.008, 0.65, 0.43, 0.003)
    zc, yc, w, h = -0.18, 2.50, 1.02, 0.82
    for side in BOTH:
        x = px + side * 0.044
        a, b = ring_2d(w + 0.05, h + 0.05, 0.09), ring_2d(w - 0.012, h - 0.012, 0.065)
        la = [V((x, yc + q, zc + p)) for p, q in a]
        lb = [V((x + side * 0.008, yc + q, zc + p)) for p, q in a]
        lc = [V((x + side * 0.008, yc + q, zc + p)) for p, q in b]
        ld = [V((px, yc + q, zc + p)) for p, q in b]
        for i, j in ((la, lb), (lb, lc), (lc, ld)):
            m.join("inox", i, j)
    m.face("cab_glass", [V((px, yc + q, zc + p)) for p, q in ring_2d(w - 0.012, h - 0.012, 0.065)])
    m.box("inox", px, (FLOOR + 2.96) / 2, 0.46, 0.09, 2.96 - FLOOR, 0.022, 0.003)
    m.box("inox", px, (FLOOR + 2.96) / 2, 1.06, 0.09, 2.96 - FLOOR, 0.022, 0.003)
    m.box("skirting", px - 0.046, FLOOR + 0.045, -0.45, 0.004, 0.09, 1.66, 0.001)
    m.emit("cab_partition")

    d = Batch()
    dz, dw = 0.76, 0.58
    lo, hi, gw = 2.02, 2.82, 0.34
    for x in (px - 0.012, px + 0.012):
        d.box("ivory", x, (FLOOR + lo) / 2, dz, 0.022, lo - FLOOR, dw, 0)
        d.box("ivory", x, (hi + 2.95) / 2, dz, 0.022, 2.95 - hi, dw, 0)
        d.box("ivory", x, (lo + hi) / 2, dz - (dw + gw) / 4, 0.022, hi - lo, (dw - gw) / 2, 0)
        d.box("ivory", x, (lo + hi) / 2, dz + (dw + gw) / 4, 0.022, hi - lo, (dw - gw) / 2, 0)
    for side in BOTH:
        x = px + side * 0.024
        a, b = ring_2d(gw + 0.04, hi - lo + 0.04, 0.07), ring_2d(gw - 0.01, hi - lo - 0.01, 0.05)
        yc_d = (lo + hi) / 2
        la = [V((x, yc_d + q, dz + p)) for p, q in a]
        lb = [V((x + side * 0.006, yc_d + q, dz + p)) for p, q in a]
        lc = [V((x + side * 0.006, yc_d + q, dz + p)) for p, q in b]
        d.join("inox", la, lb)
        d.join("inox", lb, lc)
        d.rod("inox", (x, 1.92, dz - dw / 2 + 0.05), (x + side * 0.04, 1.92, dz - dw / 2 + 0.05), 0.010, 12)
    d.face("cab_glass", [V((px, (lo + hi) / 2 + q, dz + p)) for p, q in ring_2d(gw - 0.01, hi - lo - 0.01, 0.05)])
    d.emit("cab_partition_door", (px, FLOOR, 0.46), hinge="Y")


def linings(car):
    m = Batch()
    px = car["cab"]["partition"]["x"]
    floor = (
        [(px, -1.27), (8.90, -1.27)]
        + [(x - 0.045, z) for z, x in ((-q[0], q[1]) for q in car["nose"]["plan"][::-1] if q[0] < 1.27)]
        + [(x - 0.045, z) for z, x in car["nose"]["plan"][1:] if z < 1.27]
        + [(8.90, 1.27), (px, 1.27)]
    )
    m.solid("cabfloor", *[[(x, y, z) for x, z in floor] for y in (FLOOR - 0.010, FLOOR)])
    m.box("ivory", (px + 8.70) / 2, 3.43, 0, 8.70 - px, 0.02, 1.9, 0.004)
    m.box("lamp", 8.20, 3.415, 0, 0.56, 0.014, 0.12, 0.005, 3)
    plan = Plan(car["nose"]["plan"])
    window = offset(corners([(plan.u(z), y, r) for z, y, r in car["nose"]["window"]["outline"]]), -0.028)
    d = car["nose"]["door"]
    for s in BOTH:
        half = corners(
            [
                (plan.u(s * a), y, 0)
                for a, y in (
                    (0, 3.04), (0, 3.42), (0.90, 3.42), (1.262, 3.08),
                    (1.262, FLOOR), (d["half"] + 0.012, FLOOR), (d["half"] + 0.012, 3.04),
                )
            ]
        )
        hole = window if s > 0 else mirrored(window)
        fill(m, "ivory", plan, half if s < 0 else half[::-1], [hole], 0.06, -0.050)
        reveal(m, "rubber", plan, hole, -0.012, -0.050)
        m.box("inox", 9.10, (FLOOR + 3.04) / 2, s * (d["half"] + 0.020), 0.075, 3.04 - FLOOR, 0.020, 0.003)
    m.box("inox", 9.10, 3.04, 0, 0.075, 0.020, d["half"] * 2 + 0.06, 0.003)
    for s in BOTH:
        m.box("ivory", 8.69, 2.24, s * (WALL + 0.002), 0.40, 2.18, 0.006, 0.001)
    m.emit("cab_interior")


def build(car):
    with plain():
        desk_console()
        driver_seat()
        partition(car)
        linings(car)
