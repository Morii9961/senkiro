"""Tokyu Railways 2020 series glass-cockpit driving cab (matched to cab_16.jpg):
- Dark slate-grey wrap-around console inside the 2.778 m body (interior half-width ~1.28 m)
- Twin main glass-cockpit LCDs (left digital speedometer/gauges, center TIMS status)
- Angled right 3rd status LCD, gooseneck mic, handset, central-left T-bar single handle.
"""
from kit import BOTH, UP, Batch, V, cos, pi, rounded, sin

FLOOR = 1.13
LEAN = .42
NORMAL = V((-cos(LEAN), sin(LEAN), 0))


def _lift(x, y, z, u, v):
    return V((x + v * sin(LEAN), y + v * cos(LEAN), z + u))


def _screen(m, node_name, mat, x, top, z, w, h, up=.19):
    c = _lift(x, top, z, 0, up)
    right = V((0, 0, 1))
    up_v = V((sin(LEAN), cos(LEAN), 0))
    nrm = V((-cos(LEAN), sin(LEAN), 0))
    m.panel("bezel", c + nrm * .003, right, up_v, w + .038, h + .036)
    s = Batch()
    s.panel(mat, c + nrm * .008, right, up_v, w, h)
    s.emit("cab_mfd_" + node_name)


def _seat(x=8.70, z=-.48):
    m = Batch()
    m.box("cast", x - .02, 1.15, z, .40, .035, .38, .012, 3)
    m.rod("graphite", (x - .02, 1.15, z), (x - .02, 1.50, z), .060, 22)
    m.rod("rubber", (x - .02, 1.20, z), (x - .02, 1.40, z), .076, 22)
    m.box("graphite", x, 1.515, z, .40, .05, .38, .014, 3)
    m.box("cab_fabric", x + .02, 1.60, z, .46, .12, .44, .05, 6, .05)
    m.box("cab_fabric", x - .23, 1.93, z, .12, .60, .43, .05, 6, .16)
    m.box("inox", x - .325, 2.12, z, .012, .05, .26, .004, 2, .16)
    for s in BOTH:
        plate = rounded([(x - .31, 1.90, 0), (x - .21, 1.92, 0), (x + .10, 1.62, 0), (x + .06, 1.50, 0), (x - .25, 1.50, 0), (x - .31, 1.90, 0)], .045, 4)[:-1]
        m.solid("cabwall", *[[(p[0], p[1], z + s * t) for p in plate] for t in (.225, .242)])
    m.emit("cab_seat")


def _controller(x, y, z):
    m = Batch()
    m.box("graphite", x, y + .05, z, .048, .12, .052, .012, 3, .38)
    m.rod("graphite", (x - .042, y + .135, z - .090), (x - .042, y + .135, z + .090), .023, 20)
    for a, b in ((.090, .106), (-.106, -.090)):
        m.rod("inox", (x - .042, y + .135, z + a), (x - .042, y + .135, z + b), .021, 18)
    m.emit("cab_master_controller", (x, y, z), axis="Z")
    r = Batch()
    q = (x + .15, y + .015, z + .10)
    r.box("graphite", q[0], q[1] + .004, q[2], .062, .003, .02)
    r.rod("inox", q, (q[0] - .010, q[1] + .070, q[2]), .008, 12)
    r.lathe("graphite", (q[0] - .010, q[1] + .060, q[2]), (0, 1, 0), [(0, .008), (.008, .018), (.022, .022), (.036, .018), (.044, .006)], 18)
    r.emit("cab_reverser", q, axis="Z")


def _desk(spec):
    m = Batch()
    top, fx, front = spec["top"], spec["fascia"], spec["front"]
    dx = front - 9.65
    plan = [(front, -1.20), (front, 1.18), (9.14 + dx, 1.18), (9.14 + dx, .20),
            (9.20 + dx, .02), (9.20 + dx, -.88), (9.06 + dx, -.98), (9.06 + dx, -1.20)]
    m.solid("desk_console", *[[(a, y, z) for a, z in plan] for y in (top - .06, top)])
    m.box("graphite", 9.16 + dx, top - .065, -.42, .08, .12, .80, .004, 2)
    sec = ((fx, top), (fx + .16, top + .33), (fx + .10, top + .36), (fx + .10, top + .38), (fx + .38, top + .36), (fx + .40, top))
    m.solid("desk_console", *[[(a, b, z) for a, b in sec] for z in (-1.04, .18)])
    m.box("bezel", fx + .12, top + .385, -.43, .12, .022, 1.24, .006, 2)
    # Twin glass-cockpit main LCDs + angled right 3rd LCD (matched to cab_16.jpg)
    _screen(m, "left", "speed", fx, top, -.74, .27, .19, up=.18)
    _screen(m, "center", "monitor", fx, top, -.36, .27, .19, up=.18)
    _screen(m, "right", "monitor", fx, top, .02, .22, .16, up=.18)
    # 10-car yellow plate
    p10 = _lift(fx, top, -.55, 0, .31)
    m.plate(p10 + NORMAL * .005, (0, 0, 1), .10, .048, [0, 0, 256, 128], up=(sin(LEAN), cos(LEAN), 0), k="labels")
    # Single central-left T-bar handle
    m.box("frit", 9.20 + dx, top + .002, -.56, .24, .006, .18, .003)
    _controller(9.20 + dx, top - .01, -.56)
    # Gooseneck mic + handset
    m.tube("graphite", [(fx + .02, top + .02, -.16), (fx - .04, top + .22, -.18), (fx - .08, top + .36, -.22)], .006, 8)
    m.rod("rubber", (fx - .09, top + .36, -.22), (fx - .07, top + .39, -.23), .016, 12)
    m.box("graphite", 9.22 + dx, top + .04, -.96, .16, .045, .055, .012, 3)
    # Under-desk enclosures
    m.box("cabwall", 9.42 + dx, 1.48, .62, .48, .72, 1.08, .012, 3)
    m.box("inox", 9.62 + dx, 1.50, -.46, .014, .76, .96, .004)
    m.box("inox", 9.44 + dx, 1.16, -.46, .40, .05, .96, .008)
    m.emit("cab_partition_desk_seat")


def _partition(spec):
    w, k, px = Batch(), "cabwall", spec["x"]
    dz0, dz1 = spec["door"]
    (wz0, wz1), (wy0, wy1) = spec["window"]
    half_in = 1.280
    for a, b, c, d in (
        (-half_in, wz0, FLOOR, 3.28),
        (wz0, wz1, FLOOR, wy0),
        (wz0, wz1, wy1, 3.28),
        (wz1, dz0, FLOOR, 3.28),
        (dz1, half_in, FLOOR, 3.28),
        (dz0, dz1, 3.0, 3.28),
    ):
        for x, mat in ((px - .02, "ivory"), (px + .02, k)):
            w.box(mat, x, (c + d) / 2, (a + b) / 2, .038, d - c, b - a, .002)
    for y in (wy0, wy1):
        w.box("rubber", px, y, (wz0 + wz1) / 2, .09, .025, wz1 - wz0 + .02, .006)
    for z in (wz0, wz1):
        w.box("rubber", px, (wy0 + wy1) / 2, z, .09, wy1 - wy0, .025, .006)
    w.panel("cab_glass", (px, (wy0 + wy1) / 2, (wz0 + wz1) / 2), (0, 0, 1), UP, wz1 - wz0, wy1 - wy0)
    for z in (dz0, dz1):
        w.box("inox", px, 2.06, z, .092, 1.86, .026, .006)
    w.box("inox", px, 3.0, (dz0 + dz1) / 2, .092, .026, dz1 - dz0 + .026, .006)
    w.emit("cab_partition")
    door = Batch()
    c, dw = (dz0 + dz1) / 2, dz1 - dz0 - .03
    for y0, y1, z0, z1 in ((1.145, 2.02, -dw / 2, dw / 2), (2.84, 2.985, -dw / 2, dw / 2), (2.02, 2.84, -dw / 2, -dw / 2 + .11), (2.02, 2.84, dw / 2 - .11, dw / 2)):
        door.box("ivory", px, (y0 + y1) / 2, c + (z0 + z1) / 2, .03, y1 - y0, z1 - z0, .004)
    door.panel("cab_glass", (px, 2.43, c), (0, 0, 1), UP, dw - .20, .82)
    door.emit("cab_sliding_door", (px, FLOOR, c), slideZ=-(dz1 - dz0))


def _linings(car, spec):
    m, k = Batch(), "cabwall"
    px, hx, front = spec["partition"]["x"], spec["header"], spec["front"]
    m.box("cabfloor", (px + front + .02) / 2, FLOOR + .004, 0, front + .02 - px, .008, 2.48, .002)
    m.box("cabceil", (px + hx + .05) / 2, 3.265, 0, hx + .05 - px, .03, 2.46, .006)
    m.box("lamp", (px + hx) / 2, 3.242, 0, .58, .018, .15, .006, 3)
    m.box(k, hx, 3.215, 0, .16, .10, 2.30, .02, 4)
    door = car["crewDoor"]
    a, b = door["x"] - door["w"] / 2 - .035, door["x"] + door["w"] / 2 + .035
    for s in BOTH:
        m.box(k, front - .14, 2.60, s * 1.18, .14, 1.20, .07, .02, 4)
        for x in (a, b):
            m.box("inox", x, 2.06, s * 1.26, .05, 1.88, .05, .008)
    m.box(k, px + .20, 2.20, -.92, .26, 2.08, .58, .012, 3)
    m.emit("cab_interior")


def build(car):
    spec = car["cab"]
    _desk({**spec["desk"], "front": spec["front"]})
    _seat(*spec.get("seat", (8.70, -.48)))
    _partition(spec["partition"])
    _linings(car, spec)
