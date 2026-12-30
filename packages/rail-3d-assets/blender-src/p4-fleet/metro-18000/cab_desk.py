"""Tokyo Metro 18000 series driving cab (fleet-east.md §9.sup).

Glass-cockpit desk inside the 2.780 m body (interior half-width ~1.28 m):
- Dark grey curved desk with dual wide LCD panels (left digital speedometer/gauges, right TIMS monitor)
- Yellow 10両 formation card plate
- Right-hand T-bar one-handle master controller + reverser lever.
"""
from kit import BOTH, UP, Batch, V, cos, pi, rounded, sin

FLOOR = 1.14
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


def _seat(x=8.74, z=-.56):
    m = Batch()
    m.box("cast", x - .02, 1.16, z, .40, .035, .38, .012, 3)
    m.rod("graphite", (x - .02, 1.16, z), (x - .02, 1.51, z), .060, 22)
    m.rod("rubber", (x - .02, 1.21, z), (x - .02, 1.41, z), .076, 22)
    m.box("graphite", x, 1.525, z, .40, .05, .38, .014, 3)
    m.box("cab_fabric", x + .02, 1.61, z, .46, .12, .44, .05, 6, .05)
    m.box("cab_fabric", x - .23, 1.94, z, .12, .60, .43, .05, 6, .16)
    m.box("inox", x - .325, 2.13, z, .012, .05, .26, .004, 2, .16)
    for s in BOTH:
        plate = rounded([(x - .31, 1.91, 0), (x - .21, 1.93, 0), (x + .10, 1.63, 0), (x + .06, 1.51, 0), (x - .25, 1.51, 0), (x - .31, 1.91, 0)], .045, 4)[:-1]
        m.solid("cabwall", *[[(p[0], p[1], z + s * t) for p in plate] for t in (.225, .242)])
    m.emit("cab_seat")


def _controller(x, y, z):
    m = Batch()
    m.box("graphite", x, y + .05, z, .048, .12, .052, .012, 3, .38)
    m.rod("graphite", (x - .042, y + .135, z - .078), (x - .042, y + .135, z + .078), .022, 20)
    for a, b in ((.078, .094), (-.094, -.078)):
        m.rod("inox", (x - .042, y + .135, z + a), (x - .042, y + .135, z + b), .020, 18)
    m.emit("cab_master_controller", (x, y, z), axis="Z")
    r = Batch()
    q = (x + .15, y + .015, z + .06)
    r.box("graphite", q[0], q[1] + .004, q[2], .062, .003, .02)
    r.rod("inox", q, (q[0] - .010, q[1] + .070, q[2]), .008, 12)
    r.lathe("graphite", (q[0] - .010, q[1] + .060, q[2]), (0, 1, 0), [(0, .008), (.008, .018), (.022, .022), (.036, .018), (.044, .006)], 18)
    r.emit("cab_reverser", q, axis="Z")


def _desk(spec):
    m = Batch()
    top, fx, front = spec["top"], spec["fascia"], spec["front"]
    dx = front - 9.56
    plan = [(front, -1.24), (front, 1.24), (9.06 + dx, 1.24), (9.06 + dx, .12),
            (9.14 + dx, -.06), (9.14 + dx, -.94), (9.00 + dx, -1.04), (9.00 + dx, -1.24)]
    m.solid("desk_console", *[[(a, y, z) for a, z in plan] for y in (top - .06, top)])
    m.box("graphite", 9.10 + dx, top - .065, -.52, .08, .12, .78, .004, 2)
    sec = ((fx, top), (fx + .155, top + .335), (fx + .09, top + .36), (fx + .09, top + .38), (fx + .38, top + .36), (fx + .40, top))
    m.solid("desk_console", *[[(a, b, z) for a, b in sec] for z in (-1.04, .04)])
    m.box("bezel", fx + .12, top + .385, -.50, .12, .022, 1.08, .006, 2)
    # Dual wide glass cockpit LCDs (speed/gauges left, TIMS right)
    _screen(m, "left", "speed", fx, top, -.74, .30, .17, up=.19)
    _screen(m, "right", "monitor", fx, top, -.34, .30, .17, up=.19)
    p10 = _lift(fx, top, -.06, 0, .25)
    m.plate(p10 + NORMAL * .005, (0, 0, 1), .10, .05, [0, 0, 256, 128], up=(sin(LEAN), cos(LEAN), 0), k="labels")
    em = _lift(fx, top, -.06, 0, .12)
    m.rod("frit", em, em + NORMAL * .010, .030, 8)
    m.rod("red", em + NORMAL * .010, em + NORMAL * .024, .022, 8, .018)
    # Right-hand T-bar one-handle controller (18000 series uses right-hand master controller)
    m.box("frit", 9.14 + dx, top + .002, -.24, .24, .006, .16, .003)
    _controller(9.14 + dx, top - .01, -.24)
    # Cab cabinet & radio handset
    m.box("cabwall", 9.34 + dx, 1.49, .62, .50, .72, 1.18, .012, 3)
    m.box("inox", 9.56 + dx, 1.51, -.52, .014, .76, .96, .004)
    m.box("inox", 9.38 + dx, 1.17, -.52, .40, .05, .96, .008)
    m.box("dull", 9.02 + dx, 1.57, -1.16, .20, .58, .035, .008)
    m.box("ivory", 9.10 + dx, top + .09, -1.08, .15, .04, .058, .014, 4, .12)
    m.tube("rubber", [(9.02 + dx - .04 * sin(t / 80 * pi), top + .05 - .22 * sin(t / 80 * pi), -1.08 + .07 * t / 80) for t in range(81)], .0035, 6)
    m.emit("cab_partition_desk_seat")


def _partition(spec):
    w, k, px = Batch(), "cabwall", spec["x"]
    dz0, dz1 = spec["door"]
    (wz0, wz1), (wy0, wy1) = spec["window"]
    half_in = 1.280
    for a, b, c, d in (
        (-half_in, wz0, FLOOR, 3.30),
        (wz0, wz1, FLOOR, wy0),
        (wz0, wz1, wy1, 3.30),
        (wz1, dz0, FLOOR, 3.30),
        (dz1, half_in, FLOOR, 3.30),
        (dz0, dz1, 3.0, 3.30),
    ):
        for x, mat in ((px - .02, "ivory"), (px + .02, k)):
            w.box(mat, x, (c + d) / 2, (a + b) / 2, .038, d - c, b - a, .002)
    for y in (wy0, wy1):
        w.box("rubber", px, y, (wz0 + wz1) / 2, .09, .025, wz1 - wz0 + .02, .006)
    for z in (wz0, wz1):
        w.box("rubber", px, (wy0 + wy1) / 2, z, .09, wy1 - wy0, .025, .006)
    w.panel("cab_glass", (px, (wy0 + wy1) / 2, (wz0 + wz1) / 2), (0, 0, 1), UP, wz1 - wz0, wy1 - wy0)
    for z in (dz0, dz1):
        w.box("inox", px, 2.07, z, .092, 1.86, .026, .006)
    w.box("inox", px, 3.0, (dz0 + dz1) / 2, .092, .026, dz1 - dz0 + .026, .006)
    w.emit("cab_partition")
    door = Batch()
    c, dw = (dz0 + dz1) / 2, dz1 - dz0 - .03
    for y0, y1, z0, z1 in ((1.155, 2.02, -dw / 2, dw / 2), (2.84, 2.985, -dw / 2, dw / 2), (2.02, 2.84, -dw / 2, -dw / 2 + .11), (2.02, 2.84, dw / 2 - .11, dw / 2)):
        door.box("ivory", px, (y0 + y1) / 2, c + (z0 + z1) / 2, .03, y1 - y0, z1 - z0, .004)
    door.panel("cab_glass", (px, 2.43, c), (0, 0, 1), UP, dw - .20, .82)
    door.emit("cab_sliding_door", (px, FLOOR, c), slideZ=-(dz1 - dz0))


def _linings(car, spec):
    m, k = Batch(), "cabwall"
    px, hx, front = spec["partition"]["x"], spec["header"], spec["front"]
    m.box("cabfloor", (px + front + .02) / 2, FLOOR + .004, 0, front + .02 - px, .008, 2.52, .002)
    m.box("cabceil", (px + hx + .05) / 2, 3.285, 0, hx + .05 - px, .03, 2.50, .006)
    m.box("lamp", (px + hx) / 2, 3.262, 0, .58, .018, .15, .006, 3)
    m.box(k, hx, 3.235, 0, .16, .10, 2.34, .02, 4)
    door = car["crewDoor"]
    a, b = door["x"] - door["w"] / 2 - .035, door["x"] + door["w"] / 2 + .035
    for s in BOTH:
        m.box(k, front - .14, 2.60, s * 1.22, .14, 1.20, .07, .02, 4)
        for x in (a, b):
            m.box("inox", x, 2.07, s * 1.26, .05, 1.88, .05, .008)
    m.box(k, px + .20, 2.20, -.92, .26, 2.08, .62, .012, 3)
    m.emit("cab_interior")


def build(car):
    spec = car["cab"]
    _desk({**spec["desk"], "front": spec["front"]})
    _seat(*spec.get("seat", (8.74, -.56)))
    _partition(spec["partition"])
    _linings(car, spec)
