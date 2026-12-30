"""JR Central 315 series driving cab (measured from JRC_Kuha314-4_Cab.jpg).

Dark slate-grey stepped desk, two large widescreen LCD monitors side-by-side,
red emergency button between them, twin left handles (reverser + power), right horizontal
brake handle, white coiled handset on right desk corner, vertical left-wall switch box.
"""
from kit import BOTH, UP, Batch, V, cos, pi, rounded, sin

FLOOR = 1.13
LEAN = .36
NORMAL = V((-cos(LEAN), sin(LEAN), 0))


def _lift(x, y, z, u, v):
    return V((x + v * sin(LEAN), y + v * cos(LEAN), z + u))


def _screen(m, node_name, mat, x, top, z, w, h, up=.19):
    c = _lift(x, top, z, 0, up)
    right = V((0, 0, 1))
    up_v = V((sin(LEAN), cos(LEAN), 0))
    nrm = right.cross(up_v).normalized()
    if nrm.x > 0:
        nrm = -nrm
    m.panel("bezel", c + nrm * .003, right, up_v, w + .048, h + .044)
    s = Batch()
    s.panel(mat, c + nrm * .008, right, up_v, w, h)
    s.emit("cab_mfd_" + node_name)


def _seat(x=8.42, z=-.62):
    m = Batch()
    m.box("cast", x - .02, 1.15, z, .40, .035, .40, .012, 3)
    m.rod("graphite", (x - .02, 1.15, z), (x - .02, 1.50, z), .060, 24)
    m.rod("rubber", (x - .02, 1.20, z), (x - .02, 1.40, z), .075, 24)
    m.box("graphite", x, 1.515, z, .42, .05, .40, .014, 3)
    m.box("cab_fabric", x + .02, 1.60, z, .48, .12, .46, .05, 6, .05)
    m.box("cab_fabric", x - .24, 1.93, z, .12, .62, .45, .05, 6, .16)
    m.box("inox", x - .34, 2.13, z, .012, .05, .28, .004, 2, .16)
    for s in BOTH:
        plate = rounded([(x - .32, 1.92, 0), (x - .22, 1.94, 0), (x + .10, 1.62, 0), (x + .06, 1.50, 0), (x - .26, 1.50, 0), (x - .32, 1.92, 0)], .05, 4)[:-1]
        m.solid("cabwall", *[[(p[0], p[1], z + s * t) for p in plate] for t in (.24, .258)])
    m.emit("cab_seat")


def _controller(x, y, z):
    """Left power master controller (moving node) + reverser lever beside it."""
    m = Batch()
    m.box("rubber", x, y + .055, z, .048, .125, .050, .012, 3, .36)
    m.rod("rubber", (x - .040, y + .140, z - .072), (x - .040, y + .140, z + .072), .022, 20)
    for a, b in ((.072, .088), (-.088, -.072)):
        m.rod("inox", (x - .040, y + .140, z + a), (x - .040, y + .140, z + b), .020, 18)
    m.emit("cab_master_controller", (x, y, z), axis="Z")
    r = Batch()
    q = (x + .14, y + .018, z - .11)
    r.box("rubber", q[0], q[1] + .004, q[2], .070, .004, .024)
    r.rod("inox", q, (q[0] - .010, q[1] + .078, q[2]), .008, 12)
    r.lathe("rubber", (q[0] - .010, q[1] + .068, q[2]), (0, 1, 0), [(0, .008), (.008, .018), (.022, .022), (.036, .018), (.044, .006)], 20)
    r.emit("cab_reverser", q, axis="Z")


def _desk(spec):
    m = Batch()
    top, fx, front = spec["top"], spec["fascia"], spec["front"]
    # Contoured dark slate-grey console on driver (-Z) side (open walkway on center/+Z)
    plan = [(front, -1.32), (front, .06), (9.02, .06), (9.02, -1.32)]
    m.solid("desk_console", *[[(a, y, z) for a, z in plan] for y in (top - .06, top)])
    m.box("pad_black", 9.01, top - .065, -.63, .08, .11, 1.32, .030, 5)
    # Recessed binnacle housing for the two large widescreen LCDs (Kuha314-4 Cab)
    sec = ((fx, top), (fx + .145, top + .345), (fx + .08, top + .37), (fx + .08, top + .39), (fx + .38, top + .37), (fx + .40, top))
    m.solid("desk_console", *[[(a, b, z) for a, b in sec] for z in (-1.12, -.10)])
    # Twin side-by-side 16:9 monitors
    _screen(m, "left", "monitor", fx, top, -.88, .33, .19, up=.185)
    _screen(m, "right", "speed", fx, top, -.36, .33, .19, up=.185)
    # Center red emergency button & indicator lights between the two monitors
    em = _lift(fx, top, -.62, 0, .25)
    m.rod("frit", em, em + NORMAL * .010, .034, 16)
    m.rod("red", em + NORMAL * .010, em + NORMAL * .025, .026, 16, .022)
    # Left handles (master controller + reverser) & right horizontal black brake handle
    m.box("frit", 9.10, top + .002, -.92, .26, .006, .22, .003)
    _controller(9.10, top - .01, -.88)
    m.box("frit", 9.10, top + .002, -.34, .26, .006, .20, .003)
    m.box("rubber", 9.10, top + .055, -.34, .048, .12, .052, .012, 3, .34)
    m.rod("rubber", (9.06, top + .14, -.42), (9.06, top + .14, -.26), .023, 20)
    # White handset on right corner of driver's console (Kuha314-4 Cab)
    m.box("ivory", 9.22, top + .35, -.06, .16, .045, .065, .014, 4, .12)
    m.tube("rubber", [(9.14 - .04 * sin(t / 100 * pi), top + .30 - .22 * sin(t / 100 * pi), -.06 + .06 * t / 100 + .008 * cos(t * .9)) for t in range(101)], .0035, 6)
    # Knee well & under-desk cabinet
    m.box("inox", 9.52, 1.50, -.62, .014, .76, 1.10, .004)
    m.box("inox", 9.32, 1.16, -.62, .42, .05, 1.10, .008)
    for z in (-.52, -.36):
        m.box("rubber", 9.34, 1.21, z, .16, .02, .085, .006, 3, .3)
    # Left wall vertical dark switch box (Kuha314-4 Cab)
    m.box("desk_console", 9.04, 2.22, -1.26, .24, .68, .08, .012, 3)
    for i in range(5):
        m.box("switch", 9.04, 2.02 + i * .10, -1.21, .036, .036, .022, .004)
    # Right assistant side lower shelf
    m.box("desk_console", 9.34, top - .02, .86, .46, .06, .88, .012, 3)
    m.box("cabwall", 9.34, 1.48, .86, .44, .70, .86, .012, 3)
    m.emit("cab_partition_desk_seat")


def _partition(spec):
    w, k, px = Batch(), "cabwall", spec["x"]
    dz0, dz1 = spec["door"]
    (wz0, wz1), (wy0, wy1) = spec["window"]
    for a, b, c, d in (
        (-1.365, wz0, FLOOR, 3.30),
        (wz0, wz1, FLOOR, wy0),
        (wz0, wz1, wy1, 3.30),
        (wz1, dz0, FLOOR, 3.30),
        (dz1, 1.365, FLOOR, 3.30),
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
    m.box("cabfloor", (px + front + .02) / 2, FLOOR + .004, 0, front + .02 - px, .008, 2.68, .002)
    m.box("cabceil", (px + hx + .05) / 2, 3.285, 0, hx + .05 - px, .03, 2.66, .006)
    m.box("lamp", 8.78, 3.262, 0, .60, .018, .16, .006, 3)
    m.box(k, hx, 3.235, 0, .16, .10, 2.5, .02, 4)
    door = car["crewDoor"]
    a, b = door["x"] - door["w"] / 2 - .035, door["x"] + door["w"] / 2 + .035
    for s in BOTH:
        m.box(k, front - .14, 2.60, s * 1.30, .14, 1.20, .07, .02, 4)
        for x in (a, b):
            m.box("inox", x, 2.06, s * 1.34, .05, 1.88, .05, .008)
    m.box(k, px + .20, 2.20, -.98, .28, 2.08, .66, .012, 3)
    m.emit("cab_interior")


def build(car):
    spec = car["cab"]
    _desk({**spec["desk"], "front": spec["front"]})
    _seat(*spec.get("seat", (8.42, -.62)))
    _partition(spec["partition"])
    _linings(car, spec)
