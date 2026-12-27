"""JR West 323 series driving cab (measured from Driver's_cabin_JR_West_Mc322-1.jpg).

Contoured dark charcoal console, two front 16:9 monitors (left gauges, right 0-160 km/h speedometer),
angled right TIMS display, twin horizontal T-bar handles, octagonal red emergency button, left handset.
"""
from kit import BOTH, UP, Batch, V, cos, pi, rounded, sin

FLOOR = 1.13
LEAN = .40
NORMAL = V((-cos(LEAN), sin(LEAN), 0))


def _lift(x, y, z, u, v):
    return V((x + v * sin(LEAN), y + v * cos(LEAN), z + u))


def _screen(m, node_name, mat, x, top, z, w, h, up=.19, angle_z=0.0):
    """Recessed 16:9 LCD on sloped fascia. angle_z tilts the right-wing console monitor inboard."""
    c = _lift(x, top, z, 0, up)
    right = V((sin(angle_z), 0, cos(angle_z)))
    up_v = V((sin(LEAN) * cos(angle_z), cos(LEAN), -sin(LEAN) * sin(angle_z)))
    nrm = right.cross(up_v).normalized()
    if nrm.x > 0:
        nrm = -nrm
    # Oriented matte bezel backing frame flush with the sloped/angled monitor plane
    m.panel("bezel", c + nrm * .003, right, up_v, w + .048, h + .044)
    s = Batch()
    s.panel(mat, c + nrm * .008, right, up_v, w, h)
    s.emit("cab_mfd_" + node_name)


def _seat(x=8.36, z=-.58):
    m = Batch()
    m.box("cast", x - .02, 1.15, z, .42, .035, .40, .012, 3)
    m.rod("graphite", (x - .02, 1.15, z), (x - .02, 1.50, z), .062, 24)
    m.rod("rubber", (x - .02, 1.20, z), (x - .02, 1.40, z), .078, 24)
    m.box("graphite", x, 1.515, z, .42, .05, .40, .014, 3)
    m.box("cab_fabric", x + .02, 1.60, z, .48, .12, .46, .05, 6, .05)
    m.box("cab_fabric", x - .24, 1.93, z, .12, .62, .45, .05, 6, .16)
    m.box("inox", x - .34, 2.13, z, .012, .05, .28, .004, 2, .16)
    for s in BOTH:
        plate = rounded([(x - .32, 1.92, 0), (x - .22, 1.94, 0), (x + .10, 1.62, 0), (x + .06, 1.50, 0), (x - .26, 1.50, 0), (x - .32, 1.92, 0)], .05, 4)[:-1]
        m.solid("cabwall", *[[(p[0], p[1], z + s * t) for p in plate] for t in (.24, .258)])
    m.emit("cab_seat")


def _controller(x, y, z):
    """Twin horizontal T-bar handles: left power master controller (moving node) + right brake lever."""
    m = Batch()
    m.box("rubber", x, y + .05, z, .048, .12, .052, .012, 3, .38)
    m.rod("rubber", (x - .042, y + .135, z - .078), (x - .042, y + .135, z + .078), .023, 20)
    for a, b in ((.078, .094), (-.094, -.078)):
        m.rod("inox", (x - .042, y + .135, z + a), (x - .042, y + .135, z + b), .021, 18)
    m.emit("cab_master_controller", (x, y, z), axis="Z")
    # Reverser key beside left handle
    r = Batch()
    q = (x + .17, y + .015, z - .06)
    r.box("rubber", q[0], q[1] + .004, q[2], .065, .003, .02)
    r.rod("inox", q, (q[0] - .010, q[1] + .072, q[2]), .008, 12)
    r.lathe("rubber", (q[0] - .010, q[1] + .062, q[2]), (0, 1, 0), [(0, .008), (.008, .018), (.022, .022), (.036, .018), (.044, .006)], 20)
    r.emit("cab_reverser", q, axis="Z")


def _desk(spec):
    m = Batch()
    top, fx, front = spec["top"], spec["fascia"], spec["front"]
    # Contoured charcoal-black console wrapping around the driver (-Z) side
    plan = [(front, -1.32), (front, 1.32), (9.00, 1.32), (9.00, .14), (9.08, -.06), (9.08, -.96), (8.94, -1.06), (8.94, -1.32)]
    m.solid("desk_console", *[[(a, y, z) for a, z in plan] for y in (top - .06, top)])
    m.box("pad_black", 9.04, top - .065, -.52, .08, .12, .80, .035, 5)
    # Recessed flat binnacle housing for the two front LCDs + solid angled right wing pedestal for TIMS
    sec = ((fx, top), (fx + .155, top + .335), (fx + .09, top + .36), (fx + .09, top + .38), (fx + .38, top + .36), (fx + .40, top))
    m.solid("desk_console", *[[(a, b, z) for a, b in sec] for z in (-1.02, -.02)])
    # Solid angled TIMS console wing resting flush on the main desk (no floating overhang!)
    ax, az, aw, ah, aup, aang = fx - .04, .16, .28, .16, .17, -.48
    ac = _lift(ax, top, az, 0, aup)
    aright = V((sin(aang), 0, cos(aang)))
    aup_v = V((sin(LEAN) * cos(aang), cos(LEAN), -sin(LEAN) * sin(aang)))
    anrm = aright.cross(aup_v).normalized()
    if anrm.x > 0:
        anrm = -anrm
    bw, bh = aw / 2 + .035, ah / 2 + .032
    f_pts = [ac + aright * (su * bw) + aup_v * (sv * bh) - anrm * .002 for su, sv in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    b_pts = [V((p.x - anrm.x * .24, top - .01 if sv < 0 else p.y - anrm.y * .22, p.z - anrm.z * .24)) for p, (_, sv) in zip(f_pts, ((-1, -1), (1, -1), (1, 1), (-1, 1)))]
    bot_f = [V((f_pts[0].x, top - .01, f_pts[0].z)), V((f_pts[1].x, top - .01, f_pts[1].z))]
    m.face("desk_console", [f_pts[0], f_pts[1], f_pts[2], f_pts[3]])
    m.face("desk_console", [b_pts[3], b_pts[2], b_pts[1], b_pts[0]])
    m.face("desk_console", [f_pts[3], f_pts[2], b_pts[2], b_pts[3]])
    m.face("desk_console", [f_pts[0], b_pts[0], b_pts[3], f_pts[3]])
    m.face("desk_console", [f_pts[1], f_pts[2], b_pts[2], b_pts[1]])
    m.face("desk_console", [bot_f[0], bot_f[1], f_pts[1], f_pts[0]])
    m.face("desk_console", [bot_f[0], f_pts[0], b_pts[0]])
    m.face("desk_console", [bot_f[1], b_pts[1], f_pts[1]])
    # Left front LCD (gauges) + right front LCD (0-160 km/h speedometer) + right angled dark wing LCD
    _screen(m, "left", "monitor", fx, top, -.78, .32, .18, up=.18)
    _screen(m, "right", "speed", fx, top, -.28, .32, .18, up=.18)
    _screen(m, "aux", "tims_off", ax, top, az, aw, ah, up=aup, angle_z=aang)
    # Center stack between the front LCDs: octagonal red emergency button + speaker + yellow dimmer lever
    em = _lift(fx, top, -.53, 0, .24)
    m.rod("frit", em, em + NORMAL * .010, .038, 8)
    m.rod("red", em + NORMAL * .010, em + NORMAL * .026, .030, 8, .026)
    dim = _lift(fx, top, -.53, 0, .10)
    m.box("amber", dim.x, dim.y, dim.z, .032, .038, .028, .006, 2, -LEAN)
    # Twin horizontal handles: left power controller (with recessed base plate) + right brake handle
    m.box("frit", 9.08, top + .002, -.92, .26, .006, .16, .003)
    _controller(9.08, top - .01, -.92)
    m.box("frit", 9.10, top + .002, -.34, .28, .006, .18, .003)
    m.box("rubber", 9.10, top + .05, -.34, .046, .12, .052, .012, 3, .35)
    m.rod("rubber", (9.06, top + .135, -.42), (9.06, top + .135, -.26), .023, 20)
    for a, b in ((.078, .094), (-.094, -.078)):
        m.rod("inox", (9.06, top + .135, -.34 + a), (9.06, top + .135, -.34 + b), .021, 18)
    # ATS & toggle switches between twin handles
    for dz, k in ((-.72, "white"), (-.64, "red"), (-.56, "white")):
        m.rod("inox", (9.12, top, dz), (9.12, top + .010, dz), .020, 18)
        m.rod(k, (9.12, top + .010, dz), (9.12, top + .016, dz), .015, 18)
    # Under-desk cabinets & knee well
    m.box("cabwall", 9.26, 1.48, .66, .52, .72, 1.24, .012, 3)
    m.box("inox", 9.48, 1.50, -.56, .014, .76, 1.00, .004)
    m.box("inox", 9.30, 1.16, -.56, .42, .05, 1.00, .008)
    for z in (-.46, -.30):
        m.box("rubber", 9.33, 1.21, z, .16, .02, .085, .006, 3, .3)
    # Left wall stainless vertical switch panel + cream handset
    m.box("dull", 8.96, 1.56, -1.24, .22, .62, .035, .008)
    for i in range(4):
        m.box("switch", 8.94, 1.42 + i * .09, -1.215, .024, .034, .022, .004)
    m.box("ivory", 9.04, top + .09, -1.16, .16, .04, .062, .014, 4, .12)
    m.tube("rubber", [(8.96 - .04 * sin(t / 100 * pi), top + .05 - .24 * sin(t / 100 * pi), -1.16 + .08 * t / 100 + .008 * cos(t * .9)) for t in range(101)], .0035, 6)
    # Twin extinguisher/flare cans below left desk
    for dz in (-1.02, -.88):
        m.rod("red", (9.16, 1.14, dz), (9.16, 1.48, dz), .055, 18)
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
    # Sliding partition door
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
    m.box("lamp", 8.75, 3.262, 0, .62, .018, .16, .006, 3)
    m.box(k, hx, 3.235, 0, .16, .10, 2.5, .02, 4)
    door = car["crewDoor"]
    a, b = door["x"] - door["w"] / 2 - .035, door["x"] + door["w"] / 2 + .035
    for s in BOTH:
        m.box(k, front - .14, 2.60, s * 1.30, .14, 1.20, .07, .02, 4)
        for x in (a, b):
            m.box("inox", x, 2.06, s * 1.34, .05, 1.88, .05, .008)
    # Tall cabinet behind driver
    m.box(k, px + .20, 2.20, -.98, .28, 2.08, .66, .012, 3)
    m.emit("cab_interior")


def build(car):
    spec = car["cab"]
    _desk({**spec["desk"], "front": spec["front"]})
    _seat(*spec.get("seat", (8.36, -.58)))
    _partition(spec["partition"])
    _linings(car, spec)
