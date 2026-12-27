"""Hanshin 1000 series driving cab (after Wikimedia Commons File:Hanshin_1000_Series_cab.jpg).

Two-handle console (left power handle with horizontal T-grip, right brake handle with L-grip),
two analog round gauges (white 0-140 km/h speedometer left, pale-yellow 0-1200 kPa duplex brake gauge right),
right color TIMS LCD monitor (driven by displays.json), center reverser, left handset, light cool-grey walls.
"""
from kit import BOTH, UP, Batch, V, cos, pi, plain, rounded, sin

FLOOR = 1.13
WALL = 1.265
LEAN = 0.24
NORMAL = V((-cos(LEAN), sin(LEAN), 0))


def _panel_frame(m, mat, center, right, up, w, h, pad=0.022):
    nrm = right.cross(up).normalized()
    if nrm.x > 0:
        nrm = -nrm
    m.panel(mat, center + nrm * 0.002, right, up, w + pad * 2, h + pad * 2)
    return nrm


def _desk(spec):
    m = Batch()
    top, fx, front = spec["top"], spec["fascia"], spec["front"]
    # Gunmetal-grey sloped desk surface + dark charcoal lower cabinet
    m.box("desk", (fx - 0.36 + front) / 2, top - 0.03, -0.50, front - (fx - 0.36), 0.06, 1.48, 0.016, 3)
    m.box("desk", (fx - 0.22 + front) / 2, (FLOOR + top - 0.03) / 2, 0.62, front - (fx - 0.22), top - FLOOR - 0.03, 1.18, 0.014, 3)
    m.box("desk", fx + 0.14, (FLOOR + top - 0.03) / 2, -0.60, 0.28, top - FLOOR - 0.03, 1.18, 0.012, 3)
    m.box("desk_black", fx + 0.10, top - 0.34, -0.55, 0.04, 0.62, 1.00, 0.008, 2)
    # Upright matte black instrument fascia binnacle (facing -X, tilted slightly upward)
    up_v = V((sin(LEAN), cos(LEAN), 0)).normalized()
    right = V((0, 0, 1))
    sec = ((fx, top), (fx + 0.095, top + 0.34), (fx + 0.28, top + 0.36), (fx + 0.32, top))
    m.solid("desk_black", *[[(a, b, z) for a, b in sec] for z in (-1.12, 0.14)])

    # Two analog round gauges (center-left): speedometer (left) + brake duplex pressure gauge (right)
    # Each gauge is a square panel carrying a crisp circular dial texture.
    for node_name, mat, zc, gs in (
        ("cab_mfd_left", "speed", -0.68, 0.18),
        ("cab_mfd_pressure", "pressure", -0.46, 0.18),
    ):
        c = V((fx + 0.048, top + 0.175, zc))
        nrm = _panel_frame(m, "bezel", c, right, up_v, gs, gs, pad=0.012)
        g = Batch()
        g.panel(mat, c + nrm * 0.006, right, up_v, gs, gs)
        g.emit(node_name)

    # Right color TIMS LCD monitor (driven from displays.json!)
    tc = V((fx + 0.048, top + 0.170, -0.10))
    tw, th = 0.29, 0.218
    tn = _panel_frame(m, "bezel", tc, right, up_v, tw, th, pad=0.018)
    tm = Batch()
    tm.panel("monitor", tc + tn * 0.007, right, up_v, tw, th)
    tm.emit("cab_mfd_right")

    # 2x5 fault indicator lamp bar above analog gauges
    for row in (0, 1):
        for col in range(5):
            zc = -0.80 + col * 0.042
            yc = top + 0.29 + row * 0.024
            m.box("amber" if (row == 0 and col == 1) else "frit", fx + 0.068, yc, zc, 0.012, 0.016, 0.028, 0.002)

    # Vertical ATS indicator strip between pressure gauge and TIMS monitor
    m.box("bezel", fx + 0.056, top + 0.18, -0.30, 0.014, 0.19, 0.042, 0.003)
    for k, dy in (("green_lamp", 0.05), ("amber", 0.0), ("red", -0.05)):
        m.box(k, fx + 0.048, top + 0.18 + dy, -0.30, 0.006, 0.024, 0.024, 0.002)

    # Left two-digit LED run indicator + muted dark-green recessed key tray & switches
    m.box("bezel", fx + 0.054, top + 0.18, -0.96, 0.016, 0.09, 0.11, 0.004)
    m.box("red", fx + 0.045, top + 0.18, -0.96, 0.006, 0.045, 0.06, 0.002)
    m.box("tray_green", fx - 0.12, top + 0.003, -0.60, 0.11, 0.006, 0.18, 0.003)
    for dz, k in ((-0.46, "switch_white"), (-0.41, "amber"), (-0.36, "switch_white"), (-0.31, "red")):
        m.box("bezel", fx - 0.16, top + 0.006, dz, 0.028, 0.012, 0.028, 0.003)
        m.box(k, fx - 0.16, top + 0.015, dz, 0.018, 0.010, 0.018, 0.002)

    # Guarded red pantograph-down button + right brake lever (notched scale plate + inward-pointing L-grip!)
    m.box("bezel", fx - 0.09, top + 0.006, -0.22, 0.055, 0.014, 0.055, 0.004)
    m.rod("red", (fx - 0.09, top + 0.012, -0.22), (fx - 0.09, top + 0.026, -0.22), 0.018, 16)

    # Brake handle (right, vertical slot, L-grip pointing INWARD/LEFT toward console center per cab.jpg)
    bx, bz = fx - 0.18, -0.18
    m.box("frit", bx, top + 0.005, bz, 0.22, 0.010, 0.09, 0.003)
    m.box("alloy", bx, top + 0.011, bz + 0.055, 0.20, 0.004, 0.022, 0.001)
    m.box("cast", bx - 0.02, top + 0.06, bz, 0.036, 0.12, 0.032, 0.008, 2, 0.30)
    m.rod("rubber", (bx - 0.04, top + 0.125, bz - 0.11), (bx - 0.04, top + 0.125, bz + 0.02), 0.020, 18)

    # Left handset & coiled cord tucked against far-left side wall (muted dark grey)
    m.box("desk", fx - 0.14, top + 0.05, -1.16, 0.14, 0.036, 0.052, 0.010, 3, 0.10)
    m.tube("rubber", [(fx - 0.20 - 0.03 * sin(t / 40 * pi), top + 0.03 - 0.18 * sin(t / 40 * pi), -1.16 + 0.04 * t / 40) for t in range(41)], 0.004, 6)

    # Under-desk brake foot pedal & emergency rotary valve on right
    for z in (-0.64, -0.48):
        m.box("rubber", fx + 0.04, FLOOR + 0.06, z, 0.14, 0.018, 0.08, 0.005, 2, 0.32)
    m.rod("red", (fx - 0.02, top - 0.14, 0.08), (fx - 0.08, top - 0.14, 0.08), 0.034, 16)

    m.emit("cab_partition_desk_seat")

    # Left power master controller (moving node + notched scale plate) + small center reverser
    px, pz = fx - 0.18, -0.86
    m.box("alloy", px, top + 0.011, pz - 0.065, 0.20, 0.004, 0.022, 0.001)
    ctrl = Batch()
    ctrl.box("rubber", px, top + 0.055, pz, 0.042, 0.12, 0.046, 0.010, 3, 0.34)
    ctrl.rod("rubber", (px - 0.036, top + 0.125, pz - 0.072), (px - 0.036, top + 0.125, pz + 0.072), 0.021, 18)
    for a, b in ((0.072, 0.088), (-0.088, -0.072)):
        ctrl.rod("inox", (px - 0.036, top + 0.125, pz + a), (px - 0.036, top + 0.125, pz + b), 0.019, 16)
    ctrl.emit("cab_master_controller", (px, top - 0.01, pz), axis="Z")

    rev = Batch()
    rq = (fx - 0.16, top + 0.012, -0.58)
    rev.box("rubber", rq[0], rq[1] + 0.004, rq[2], 0.058, 0.004, 0.022)
    rev.rod("inox", rq, (rq[0] - 0.008, top + 0.068, rq[2]), 0.007, 10)
    rev.lathe("rubber", (rq[0] - 0.008, top + 0.058, rq[2]), (0, 1, 0), [(0, 0.008), (0.012, 0.018), (0.028, 0.020), (0.040, 0.008)], 16)
    rev.emit("cab_reverser", rq, axis="Z")


def _seat(x=7.96, z=-0.58):
    m = Batch()
    m.box("cast", x - 0.02, FLOOR + 0.018, z, 0.40, 0.032, 0.38, 0.010, 3)
    m.rod("graphite", (x - 0.02, FLOOR + 0.02, z), (x - 0.02, FLOOR + 0.38, z), 0.058, 20)
    m.box("graphite", x, FLOOR + 0.39, z, 0.40, 0.046, 0.38, 0.012, 3)
    m.box("cab_fabric", x + 0.02, FLOOR + 0.47, z, 0.46, 0.11, 0.44, 0.045, 5, 0.05)
    m.box("cab_fabric", x - 0.22, FLOOR + 0.78, z, 0.11, 0.58, 0.44, 0.045, 5, 0.15)
    m.box("inox", x - 0.31, FLOOR + 0.96, z, 0.012, 0.05, 0.28, 0.004, 2, 0.15)
    for s in BOTH:
        plate = rounded([(x - 0.29, FLOOR + 0.76, 0), (x - 0.20, FLOOR + 0.78, 0), (x + 0.08, FLOOR + 0.48, 0), (x + 0.04, FLOOR + 0.38, 0), (x - 0.24, FLOOR + 0.38, 0)], 0.045, 4)[:-1]
        m.solid("cabwall", *[[(p[0], p[1], z + s * t) for p in plate] for t in (0.23, 0.246)])
    m.emit("cab_seat")


def _partition(spec):
    """Cab rear partition wall (layout not photographed — representative commuter partition)."""
    w, k, px = Batch(), "cabwall", spec["x"]
    dz0, dz1 = spec["door"]
    (wz0, wz1), (wy0, wy1) = spec["window"]
    for a, b, c, d in (
        (-1.265, wz0, FLOOR, 3.30),
        (wz0, wz1, FLOOR, wy0),
        (wz0, wz1, wy1, 3.30),
        (wz1, dz0, FLOOR, 3.30),
        (dz1, 1.265, FLOOR, 3.30),
        (dz0, dz1, 3.00, 3.30),
    ):
        for x, mat in ((px - 0.02, "ivory"), (px + 0.02, k)):
            w.box(mat, x, (c + d) / 2, (a + b) / 2, 0.038, d - c, b - a, 0.002)
    for y in (wy0, wy1):
        w.box("rubber", px, y, (wz0 + wz1) / 2, 0.09, 0.024, wz1 - wz0 + 0.02, 0.005)
    for z in (wz0, wz1):
        w.box("rubber", px, (wy0 + wy1) / 2, z, 0.09, wy1 - wy0, 0.024, 0.005)
    w.panel("cab_glass", (px, (wy0 + wy1) / 2, (wz0 + wz1) / 2), (0, 0, 1), UP, wz1 - wz0, wy1 - wy0)
    for z in (dz0, dz1):
        w.box("inox", px, 2.06, z, 0.092, 1.86, 0.024, 0.005)
    w.box("inox", px, 3.00, (dz0 + dz1) / 2, 0.092, 0.024, dz1 - dz0 + 0.024, 0.005)
    w.emit("cab_partition")

    door = Batch()
    c, dw = (dz0 + dz1) / 2, dz1 - dz0 - 0.03
    for y0, y1, z0, z1 in ((1.145, 2.02, -dw / 2, dw / 2), (2.84, 2.985, -dw / 2, dw / 2), (2.02, 2.84, -dw / 2, -dw / 2 + 0.11), (2.02, 2.84, dw / 2 - 0.11, dw / 2)):
        door.box("ivory", px, (y0 + y1) / 2, c + (z0 + z1) / 2, 0.03, y1 - y0, z1 - z0, 0.004)
    door.panel("cab_glass", (px, 2.43, c), (0, 0, 1), UP, dw - 0.20, 0.82)
    door.emit("cab_sliding_door", (px, FLOOR, c), slideZ=-(dz1 - dz0))


def _linings(car, spec):
    m, k = Batch(), "cabwall"
    px, hx, front = spec["partition"]["x"], spec["header"], spec["front"]
    m.box("cabfloor", (px + front + 0.02) / 2, FLOOR + 0.004, 0, front + 0.02 - px, 0.008, 2.52, 0.002)
    m.box("cabceil", (px + hx + 0.05) / 2, 3.30, 0, hx + 0.05 - px, 0.03, 2.50, 0.006)
    m.box("lamp", (px + hx) / 2 + 0.10, 3.278, 0, 0.56, 0.016, 0.14, 0.005, 3)
    m.box(k, hx, 3.245, 0, 0.14, 0.10, 2.34, 0.018, 3)
    # Green translucent sun visor spanning driver windscreen
    m.box("visor_green", front - 0.14, 2.94, -0.68, 0.014, 0.18, 0.72, 0.004, 2, -0.18)
    # Low cabinet behind driver seat
    m.box(k, px + 0.18, 2.15, -0.96, 0.26, 2.02, 0.54, 0.012, 3)
    m.emit("cab_interior")


def build(car):
    spec = car["cab"]
    with plain():
        _desk({**spec["desk"], "front": spec["front"]})
        _seat(*spec.get("seat", (7.96, -0.58)))
        _partition(spec["partition"])
        _linings(car, spec)
