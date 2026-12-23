"""Driving cab for commuter trains with a full-width desk and a left-hand T-grip controller.

car["cab"] keys: front and header (windscreen foot and lintel), seat, desk {top, fascia, hood, screens, alarmZ, grilleZ,
slotZ, radioZ, controller, switchZ, handsetZ, aux, lids, panels} and partition {x, door, window}. Every node keeps the names the runtime binds: cab_mfd_*, cab_master_controller, cab_reverser, cab_seat.
"""
from kit import BOTH, UP, Batch, V, cos, pi, rounded, sin

FLOOR = 1.13
LEAN = .42  # fascia leans back by this angle
NORMAL = V((-cos(LEAN), sin(LEAN), 0))


def lift(x, y, z, u, v):
    """Point on the fascia plane through (x, y, z): u runs along z, v up the slope."""
    return V((x + v * sin(LEAN), y + v * cos(LEAN), z + u))


def hood(m, x, top, z0, z1, wings=.022):
    """Binnacle: leaning fascia, padded brow, shading wings at both ends."""
    section = ((x, top), (x + .165, top + .345), (x + .095, top + .372), (x + .095, top + .392), (x + .365, top + .372), (x + .385, top))
    m.solid("binnacle", *[[(a, b, z) for a, b in section] for z in (z0, z1)])
    m.box("pad_black", x + .11, top + .385, (z0 + z1) / 2, .05, .03, z1 - z0, .012, 4)
    side = [(x - .145, top), (x + .385, top), (x + .365, top + .372), (x + .095, top + .394), (x + .015, top + .372), (x - .13, top + .10)]
    for z, d in ((z0, 1), (z1, -1)):
        m.solid("binnacle", *[[(a, b, u) for a, b in side] for u in sorted((z, z + d * wings))])


def screen(m, spec, x, top):
    """Recessed display: rubber frame on the desk batch, the picture on its own node."""
    w, h, z = spec["w"], spec["h"], spec["z"]
    c = lift(x, top, z, 0, spec.get("up", .20))
    for u, v, a, b in ((0, h / 2 + .013, w + .048, .02), (0, -h / 2 - .013, w + .048, .02), (w / 2 + .017, 0, .02, h + .04), (-w / 2 - .017, 0, .02, h + .04)):
        q = lift(*c, u, v)
        m.box("rubber", q.x - .006, q.y + .003, q.z, .022, b, a, .004, 2, -LEAN)
    s = Batch()
    s.panel(spec["material"], c + NORMAL * .004, (0, 0, 1), (sin(LEAN), cos(LEAN), 0), w, h)
    s.emit("cab_mfd_" + spec["node"])


def perforation(m, x, top, z, v, rows, cols, pitch=.016, r=.0045, lift_by=.001):
    for i in range(rows):
        for j in range(cols):
            q = lift(x, top, z, (j - (cols - 1) / 2) * pitch * .8, v + (i - (rows - 1) / 2) * pitch) + NORMAL * lift_by
            m.rod("frit", q, q + NORMAL * .001, r, 8)


def radio(m, x, top, z, v=.20):
    """Train protection radio: raised unit with a red loudspeaker, knobs and a label."""
    q = lift(x, top, z, 0, v)
    m.box("console", q.x - .018, q.y + .002, z, .034, .31, .15, .01, 2, -LEAN)
    c = lift(x, top, z, 0, v + .085) + NORMAL * .034
    m.box("red", c.x - .001, c.y, c.z, .006, .105, .105, .008, 3, -LEAN)
    for r, k in ((.045, "frit"), (.036, "red"), (.024, "frit"), (.012, "red")):
        m.rod(k, c + NORMAL * (.003 + (.045 - r) * .08), c + NORMAL * (.0045 + (.045 - r) * .08), r, 28)
    for u, w, k, r in ((-.045, -.02, "rubber", .012), (-.045, -.09, "rubber", .012), (.05, .13, "cyan", .005)):
        q = lift(x, top, z, u, v + w) + NORMAL * .036
        m.rod(k, q, q + NORMAL * (.014 if k == "rubber" else .002), r, 16)
    perforation(m, x, top, z + .005, v - .03, 4, 4, .013, .004, .0365)
    q = lift(x, top, z, .035, v - .09) + NORMAL * .0365
    m.box("white", q.x, q.y, q.z, .002, .06, .035, 0, 2, -LEAN)


def button(m, x, top, z, v, k, r=.026):
    c = lift(x, top, z, 0, v)
    m.rod("frit", c, c + NORMAL * .008, r + .010, 28)
    m.rod(k, c + NORMAL * .008, c + NORMAL * .022, r, 28, r * .85)


def handset(m, x, y, z, k="white"):
    """Hand microphone in its cradle with a hanging coiled cord."""
    m.box("desktop", x + .01, y + .03, z, .16, .09, .10, .015, 4)
    m.box(k, x, y + .105, z, .18, .042, .068, .016, 5, .12)
    for i in range(5):
        m.box("alloy", x - .045 + i * .014, y + .126 + .0017 * i, z, .006, .003, .045, .001)
    m.tube("rubber", [(x - .10 - .05 * sin(t / 150 * pi) + .009 * cos(t * .9), y + .06 - .30 * sin(t / 150 * pi), z - .05 + .13 * t / 150 + .009 * sin(t * .9)) for t in range(151)], .0034, 6)


def switches(m, x, y, z, keys):
    """Raised panel with rocker levers and two lit push buttons."""
    m.box("desktop", x, y + .016, z, .30, .034, .29, .010, 4)
    n = len(keys)
    for i, k in enumerate(keys):
        u = z - .105 + .21 * i / (n - 1)
        m.box("frit", x + .06, y + .036, u, .082, .006, .034, .003)
        m.box(k, x + .056, y + .046, u, .014, .026, .014, .004, 3, .3)
        m.box("white", x + .122, y + .036, u, .034, .004, .02, .001)
    for u, k in ((-.08, "cyan"), (.0, "white"), (.08, "frit")):
        m.rod("inox", (x - .085, y + .033, z + u), (x - .085, y + .044, z + u), .026, 28)
        m.rod(k, (x - .085, y + .044, z + u), (x - .085, y + .049, z + u), .020, 28)


def controller(x, y, z):
    """Master controller: inclined stalk with a black T grip. The reverser stands beside it."""
    p = (x, y, z)
    m = Batch()
    m.box("rubber", x - .010, y + .055, z, .05, .13, .055, .014, 4, .42)
    m.rod("rubber", (x - .055, y + .150, z - .075), (x - .055, y + .150, z + .075), .023, 24)
    for a, b in ((.075, .092), (-.092, -.075)):
        m.rod("inox", (x - .055, y + .150, z + a), (x - .055, y + .150, z + b), .021, 20)
    m.emit("cab_master_controller", p, axis="Z")
    r = Batch()
    q = (x + .185, y + .015, z - .06)
    r.box("rubber", *q[:1], q[1] + .004, q[2], .07, .003, .02)
    r.rod("inox", q, (q[0] - .010, q[1] + .075, q[2]), .008, 14)
    r.lathe("rubber", (q[0] - .010, q[1] + .065, q[2]), (0, 1, 0), [(0, .008), (.008, .018), (.022, .022), (.036, .018), (.044, .006)], 24)
    r.emit("cab_reverser", q, axis="Z")


def seat(x=8.36, z=-.58):
    """Upholstered driver's seat on a column, side plates and levers in light grey."""
    m = Batch()
    m.box("cast", x - .02, 1.15, z, .42, .035, .40, .012, 3)
    m.rod("graphite", (x - .02, 1.15, z), (x - .02, 1.50, z), .062, 28)
    m.rod("rubber", (x - .02, 1.20, z), (x - .02, 1.40, z), .078, 28)
    m.box("graphite", x, 1.515, z, .42, .05, .40, .014, 3)
    m.box("cab_fabric", x + .02, 1.60, z, .49, .13, .47, .055, 7, .05)
    m.box("cab_fabric", x - .245, 1.93, z, .125, .62, .46, .052, 7, .16)
    m.box("inox", x - .345, 2.13, z, .012, .05, .30, .004, 2, .16)
    m.box("cab_fabric", x - .312, 1.90, z, .03, .56, .42, .012, 4, .16)
    for s in BOTH:
        plate = rounded([(x - .33, 1.92, 0), (x - .22, 1.94, 0), (x + .10, 1.62, 0), (x + .06, 1.50, 0), (x - .26, 1.50, 0), (x - .33, 1.92, 0)], .05, 5)[:-1]
        m.solid("cabwall", *[[(p[0], p[1], z + s * t) for p in plate] for t in (.245, .262)])
        m.rod("rubber", (x - .20, 1.60, z + s * .262), (x - .20, 1.60, z + s * .30), .030, 20)
    m.rod("cast", (x + .10, 1.50, z + .30), (x + .24, 1.48, z + .30), .009, 10)
    m.rod("rubber", (x + .23, 1.48, z + .30), (x + .30, 1.47, z + .30), .016, 14)
    m.emit("cab_seat")


def desk(spec):
    m = Batch()
    top, x = spec["top"], spec["fascia"]
    f, wall = spec["front"], "cabwall"
    # Desk plan: driver's bay on the left, switch panel in the middle, flat assistant's side on the right.
    plan = [(f, -1.30), (f, 1.30), (8.98, 1.30), (8.98, .04), (9.05, -.12), (9.05, -.96), (8.93, -1.04), (8.93, -1.30)]
    m.solid("desktop", *[[(a, y, z) for a, z in plan] for y in (top - .05, top)])
    m.box("pad_black", 9.02, top - .055, -.50, .075, .125, .74, .035, 6)
    m.box("pad_black", 8.925, top - .055, -1.15, .07, .125, .25, .033, 6)
    m.rod("red", (9.01, top - .035, -.955), (8.995, top - .035, -.955), .018, 18)
    m.rod("white", (9.045, top - .035, -.905), (9.030, top - .035, -.905), .018, 18)
    hood(m, x, top, *spec["hood"])
    for item in spec["screens"]:
        screen(m, item, item.get("x", x), top)
    # Between the displays: alarm lamp, push button and cover plate.
    z = spec["alarmZ"]
    q = lift(x, top, z, 0, .19)
    m.box("console", q.x - .003, q.y, z, .008, .34, .105, .004, 2, -LEAN)
    button(m, x, top, z, .295, "red", .030)
    button(m, x, top, z, .19, "rubber", .024)
    q = lift(x, top, z, 0, .095)
    m.rod("white", q, q + NORMAL * .010, .036, 32)
    perforation(m, x, top, spec["grilleZ"], .20, 7, 4)
    q = lift(x, top, spec["slotZ"], 0, .15)
    m.box("frit", q.x - .004, q.y, q.z, .010, .15, .05, .004, 2, -LEAN)
    m.box("white", q.x + .032, q.y + .085, q.z, .003, .016, .05, 0, 2, -LEAN)
    radio(m, x, top, spec["radioZ"])
    q = lift(x, top, spec["radioZ"], .0, .02)
    m.box("cyan", q.x - .008, q.y + .004, q.z, .014, .035, .035, .004, 2, -LEAN)
    y = top + .001
    # Controller well with its lit notch scale.
    cx, cz = spec["controller"]
    m.box("frit", cx + .04, y + .002, cz - .03, .30, .006, .235, .003, 2)
    for i in range(14):
        k = "red" if i == 13 else "cyan" if i == 5 else "white"
        m.box(k, cx - .085 + i * .0135, y + .0055, cz + .055, .005 if i != 13 else .012, .0015, .034)
    m.box("rubber", cx, y + .0055, cz, .17, .002, .022)
    for dz, k, r in ((.30, "white", .018), (.36, "amber", .016), (.80, "white", .02)):
        m.rod("inox", (9.12, y, cz + dz), (9.12, y + .010, cz + dz), r + .007, 24)
        m.rod(k, (9.12, y + .010, cz + dz), (9.12, y + .017, cz + dz), r, 24)
    # Back-up brake grip in front of the right display.
    bz = spec["screens"][1]["z"] - .02
    m.box("rubber", 9.11, y + .03, bz + .10, .05, .06, .05, .012, 4)
    m.box("rubber", 9.09, y + .082, bz, .052, .044, .26, .018, 5)
    switches(m, 9.14, y, spec["switchZ"], spec.get("switches", ["rubber", "rubber", "white", "rubber"]))
    handset(m, 9.08, y, spec["handsetZ"])
    # Separate hooded display for the second crew member.
    if spec.get("aux"):
        a = spec["aux"]
        hood(m, a["x"], top, *a["hood"])
        screen(m, a, a["x"], top)
        perforation(m, a["x"], top, a["grilleZ"], .20, 7, 4)
    m.box("frit", 9.36, y + .002, 1.10, .20, .004, .30, .002)
    # Apron and lower cupboards.
    m.box(wall, 9.24, top - .16, .69, .50, .22, 1.22, .014, 3)
    m.box(wall, 9.29, 1.42, .69, .52, .58, 1.22, .012, 3)
    for z0, z1, y0, y1 in spec["lids"]:
        m.box("seam", 9.029, (y0 + y1) / 2, (z0 + z1) / 2, .003, y1 - y0, z1 - z0, .001)
        m.box(wall, 9.027, (y0 + y1) / 2, (z0 + z1) / 2, .006, y1 - y0 - .008, z1 - z0 - .008, .003)
    for z, yy, w, h, kind in spec["panels"]:
        m.box("seam", 9.026, yy, z, .006, h + .012, w + .012, .003)
        m.box("graphite" if kind != "lever" else "desktop", 9.022, yy, z, .006, h, w, .003)
        if kind == "breakers":
            for i in range(3):
                m.box("switch", 9.012, yy - h * .28 + i * h * .28, z, .014, .034, .028, .005, 3)
                m.box("white", 9.018, yy - h * .28 + i * h * .28 + .036, z, .003, .012, .03)
        elif kind == "rotary":
            m.box("white", 9.018, yy, z, .003, h * .5, w * .8, .001)
            m.rod("frit", (9.018, yy, z), (8.998, yy, z), .022, 24)
            m.box("rubber", 8.992, yy, z, .016, .05, .014, .004)
        elif kind == "lever":
            for dz, k in ((-.055, "red"), (.055, "cyan")):
                m.rod(k, (9.019, yy + h * .30, z + dz), (9.010, yy + h * .30, z + dz), .010, 16)
            m.rod("inox", (9.019, yy + .01, z), (9.004, yy + .01, z), .020, 24)
            m.box("inox", 8.998, yy - .04, z, .014, .11, .026, .008, 4)
        elif kind == "phone":
            m.box("rubber", 9.005, yy + .01, z - .02, .035, h * .80, .055, .016, 5)
            m.box("white", 9.018, yy - .05, z + .045, .003, .035, .03, .001)
            m.tube("rubber", [(9.0 + .010 * cos(t * .9), yy - h * .40 - .11 * sin(t / 80 * pi), z - .02 - .05 * t / 80 + .010 * sin(t * .9)) for t in range(81)], .004, 6)
    # Steel knee well, foot plate, foot heater and pedals.
    m.box("inox", 9.50, 1.52, -.56, .014, .78, 1.02, .004)
    for z in (-.86, -.26):
        m.box("cast", 9.490, 1.86, z, .008, .03, .09, .008, 3)
    m.box("inox", 9.30, 1.165, -.56, .42, .05, 1.02, .008)
    m.box("graphite", 9.42, 1.27, -.86, .14, .14, .24, .02, 3)
    for z in (-.45, -.30):
        m.box("rubber", 9.33, 1.215, z, .16, .02, .085, .006, 3, .3)
    m.box(wall, 9.20, 1.50, -1.18, .62, .74, .27, .014, 3)
    m.box("desktop", 8.886, 1.66, -1.18, .008, .24, .13, .004)
    m.rod("rubber", (8.884, 1.68, -1.18), (8.862, 1.68, -1.18), .018, 18)
    m.box("rubber", 8.862, 1.655, -1.18, .016, .08, .022, .006, 3)
    m.emit("cab_partition_desk_seat")
    controller(cx, top - .015, cz)


def partition(spec):
    """Bulkhead towards the saloon: large window left of centre, sliding door on the right."""
    w, k, px = Batch(), "cabwall", spec["x"]
    dz0, dz1 = spec["door"]
    (wz0, wz1), (wy0, wy1) = spec["window"]
    for a, b, c, d in ((-1.365, wz0, FLOOR, 3.30), (wz0, wz1, FLOOR, wy0), (wz0, wz1, wy1, 3.30), (wz1, dz0, FLOOR, 3.30), (dz1, 1.365, FLOOR, 3.30), (dz0, dz1, 3.0, 3.30)):
        for x, mat in ((px - .02, "ivory"), (px + .02, k)):
            w.box(mat, x, (c + d) / 2, (a + b) / 2, .038, d - c, b - a, .002)
    for y in (wy0, wy1):
        w.box("rubber", px, y, (wz0 + wz1) / 2, .09, .025, wz1 - wz0 + .02, .006)
    for z in (wz0, wz1):
        w.box("rubber", px, (wy0 + wy1) / 2, z, .09, wy1 - wy0, .025, .006)
    w.panel("cab_glass", (px, (wy0 + wy1) / 2, (wz0 + wz1) / 2), (0, 0, 1), UP, wz1 - wz0, wy1 - wy0)
    bar = wy0 - .04
    w.rod("inox", (px - .075, bar, wz0), (px - .075, bar, wz1), .012, 14)
    for z in (wz0 + .03, wz1 - .03):
        w.rod("inox", (px - .075, bar, z), (px - .03, bar, z), .009, 10)
    w.box("inox", px - .042, 1.18, (dz0 - 1.05) / 2, .006, .10, 1.05 + dz0, .002)
    for z in (dz0, dz1):
        w.box("inox", px, 2.06, z, .092, 1.86, .026, .006)
    w.box("inox", px, 3.0, (dz0 + dz1) / 2, .092, .026, dz1 - dz0 + .026, .006)
    w.emit("cab_partition")
    door = Batch()
    c, dw = (dz0 + dz1) / 2, dz1 - dz0 - .03
    for y0, y1, z0, z1 in ((1.145, 2.02, -dw / 2, dw / 2), (2.84, 2.985, -dw / 2, dw / 2), (2.02, 2.84, -dw / 2, -dw / 2 + .11), (2.02, 2.84, dw / 2 - .11, dw / 2)):
        door.box("ivory", px, (y0 + y1) / 2, c + (z0 + z1) / 2, .03, y1 - y0, z1 - z0, .004)
    for y in (2.02, 2.84):
        door.box("rubber", px, y, c, .036, .02, dw - .20, .004)
    door.panel("cab_glass", (px, 2.43, c), (0, 0, 1), UP, dw - .20, .82)
    for s in BOTH:
        door.box("inox", px + s * .02, 1.93, dz1 - .07, .014, .16, .05, .006, 3)
        door.rod("rubber", (px + s * .026, 1.93, dz1 - .07), (px + s * .03, 1.93, dz1 - .07), .013, 14)
    door.box("inox", px - .018, 1.20, c, .004, .10, dw - .04, .001)
    door.emit("cab_sliding_door", (px, FLOOR, c), slideZ=-(dz1 - dz0))


def linings(car, spec):
    """Floor, ceiling, windscreen header with blind, crew-door posts, wall equipment."""
    m, k = Batch(), "cabwall"
    px, hx = spec["partition"]["x"], spec["header"]
    front = spec["front"]
    m.box("cabfloor", (px + front + .02) / 2, FLOOR + .004, 0, front + .02 - px, .008, 2.68, .002)
    m.box("cabceil", (px + hx + .05) / 2, 3.285, 0, hx + .05 - px, .03, 2.66, .006)
    m.box("lamp", 8.75, 3.262, 0, .62, .018, .16, .006, 3)
    m.box(k, hx, 3.235, 0, .16, .10, 2.5, .02, 4)
    m.box("alloy", hx, 3.168, 0, .075, .055, 2.40, .018, 4)
    m.box("graphite", hx + .02, 3.08, 0, .006, .16, 2.30, .002)
    door = car["crewDoor"]
    a, b = door["x"] - door["w"] / 2 - .035, door["x"] + door["w"] / 2 + .035
    post = b + .11
    for s in BOTH:
        m.box(k, front - .16, 2.60, s * 1.30, .14, 1.20, .07, .02, 4)
        m.box("alloy", (b + front - .1) / 2, 3.045, s * 1.33, front - .1 - b, .06, .075, .018, 4)
        m.box("graphite", (b + front - .1) / 2, 3.0, s * 1.345, front - .16 - b, .05, .004)
        for x in (a, b):
            m.box("inox", x, 2.06, s * 1.34, .05, 1.88, .05, .008)
        # Door-control post: buttons, microphone, coiled cord.
        z = s * 1.31
        m.box(k, post, 2.18, z, .15, 1.50, .08, .012, 4)
        for y, x, c in ((2.62, post - .03, "cyan"), (2.62, post + .03, "white"), (2.48, post, "cyan"), (2.34, post, "red")):
            m.rod("inox", (x, y, z - s * .040), (x, y, z - s * .046), .021, 22)
            m.rod(c, (x, y, z - s * .046), (x, y, z - s * .060), .016, 22)
        m.box("white", post, 2.555, z - s * .041, .06, .035, .003)
        m.rod("red", (post, 2.87, z - s * .045), (post, 2.80, z - s * .045), .02, 18)
        m.rod("inox", (post, 2.95, z - s * .045), (post, 2.87, z - s * .045), .028, 18)
        m.box("graphite", post + .10, 2.05, z - s * .035, .05, .17, .055, .016, 5)
        m.tube("graphite", [(post + .10 + .012 * cos(t * .9), 1.97 - t * .0035, z - s * (.035 + .012 * sin(t * .9))) for t in range(100)], .0042, 6)
    for x, w0, c in ((8.72, .15, "white"), (8.90, .14, "alloy"), (9.07, .12, "alloy")):
        m.box(c, x, 3.165, -1.24, w0, .15, .10, .012, 4)
        m.box("frit", x, 3.17, -1.187, w0 * .45, .05, .003, .001)
    # Tall cabinet behind the driver, amber cover, extinguisher.
    x = px + .20
    m.box(k, x, 2.20, -.98, .30, 2.10, .70, .012, 3)
    for y in (1.55, 2.25, 2.90):
        m.box("seam", x + .152, y, -.98, .003, .006, .66)
    m.box("frit", x + .153, 2.55, -.98, .006, .34, .30, .003)
    for i in range(4):
        for j in range(3):
            m.box("switch", x + .160, 2.44 + i * .075, -1.07 + j * .09, .012, .035, .03, .004, 3)
    for i in range(8):
        m.box("graphite", x + .153, 1.24 + i * .022, -.98, .005, .010, .34, .002)
    m.rod("inox", (x + .165, 2.0, -.70), (x + .165, 2.12, -.70), .008, 10)
    m.box("red", px + .08, 1.42, 1.18, .12, .44, .12, .05, 6)
    m.rod("rubber", (px + .08, 1.64, 1.18), (px + .08, 1.72, 1.18), .022, 14)
    m.emit("cab_interior")


def build(car):
    spec = car["cab"]
    desk({**spec["desk"], "front": spec["front"]})
    seat(*spec.get("seat", (8.36, -.58)))
    partition(spec["partition"])
    linings(car, spec)


__all__ = ["build"]
