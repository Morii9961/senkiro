"""E235-1000 front mask, skirt, two-stage coupler and driving cab.

Heights come from the 60 px/m side elevation and the straight-on press photo; see
docs/dispatch/reports/p4-fleet-e235-1000.md for the scale used on each picture.
"""
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline

FLOOR = 1.13
NOTCH = ((-.42, 0), (-.33, 1), (.33, 1), (.42, 0))  # z and lift of the coupler clearance


def ring(nose, x, y, w, h, r, lift=0.0, low_r=None, taper=0.0):
    """Cap ring with four extra points in the lower edge for the coupler notch."""
    pts = outline(w, h, r, 32)
    if low_r:
        # The lower corners of the blue surround follow their own radius.
        pts = pts[:66] + outline(w, h, low_r, 32)[66:]
    if taper:
        # Lower part of the front surround draws slightly inwards towards the chin.
        pts = [(u * (1 - taper * max(0.0, (-v - h * .10) / (h * .40)) ** 1.5), v) for u, v in pts]
    cut = 3 * 33  # the lower edge starts where the third quadrant ends
    low = [(-z, -h / 2 + lift * t) for z, t in NOTCH[::-1]]
    return [(x - nose["sag"] * (max(0, abs(u) - nose["sagFrom"]) / nose["sagSpan"]) ** 2, y + v, -u)
            for u, v in pts[:cut] + low + pts[cut:]]


def face_x(z):
    return 9.786 - .012 * z * z - .026 * (max(0, abs(z) - 1.06) / .415) ** 2


def front(car):
    nose = car["nose"]
    m = Batch()
    back = ring(nose, 9.45, 2.275, 2.95, 2.69, .395, .115, .13)
    shoulder = ring(nose, 9.72, 2.275, 2.938, 2.682, .402, .107, .24, .012)
    soft = ring(nose, 9.792, 2.275, 2.905, 2.655, .392, .09, .34, .024)
    lip = ring(nose, 9.82, 2.29, 2.842, 2.60, .37, .055, .41, .036)
    crest = ring(nose, 9.816, 2.33, 2.772, 2.468, .338, 0, .40, .034)
    inner = ring(nose, 9.80, 2.336, 2.728, 2.424, .318, 0, .39, .030)
    reveal = ring(nose, 9.728, 2.336, 2.712, 2.408, .310, 0, .38, .026)
    for a, b in ((back, shoulder), (shoulder, soft), (soft, lip), (lip, crest), (crest, inner)):
        m.join("cap", a, b)
    m.join("cap", inner, reveal)
    # Inner return of the notch and the closed underside behind the lip.
    under = ring(nose, 9.45, 2.275, 2.75, 2.49, .33)
    m.join("graphite", under, back)
    opening = ring(nose, 9.747, 2.67, 2.69, .94, .034)
    m.join("mask", reveal, opening)
    glass = Batch()
    glass.face("cab_glass", opening)
    glass.emit("cab_windscreen")
    # Lower panel: cream, blue checker, then the deep pressed smile groove. Clipped by the corner radius.
    chin = Batch()
    n, half, low, r = 96, 1.345, 1.124, .39

    def edge(z):
        return low + max(0, r - max(0, r ** 2 - max(0, abs(z) - (1.338 - r)) ** 2) ** .5)
    top, base = 1.925, 1.325
    for i in range(n):
        z0, z1 = (-half + 2 * half * (i + t) / n for t in (0, 1))
        quad = []
        for z, h in ((z0, max(base, edge(z0))), (z1, max(base, edge(z1))), (z1, top), (z0, top)):
            quad.append(((face_x(z), h, z), (.5 - z / 2.72, (h - base) / (top - base))))
        chin.face("front", *zip(*quad))
        rows = []
        for z in (z0, z1):
            e, x = edge(z), face_x(z)
            rows.append([(x + dx, max(h, e), z) for dx, h in
                         ((0, base), (-.004, base - .004), (-.050, base - .010), (-.056, base - .028), (-.048, base - .052), (-.018, base - .078), (.008, base - .135), (.020, low))])
        chin.strip("cap", rows[0], rows[1])
    chin.box("frit", face_x(0) + .036, 1.052, 0, .012, .017, .17, .003)
    chin.emit("cab_chin")
    # Frame bar over the windscreen, with rivets, and the glossy lower band.
    m.box("bar", 9.757, 3.185, 0, .026, .066, 2.69, .006, 3)
    for i in range(21):
        z = (i - 10) * .128
        m.rod("cast", (9.768, 3.185, z), (9.773, 3.185, z), .005, 8)
    m.box("rubber", 9.754, 2.196, 0, .02, .02, 2.68, .005)
    m.box("bar", 9.757, 2.158, 0, .02, .05, 2.68, .006, 3)
    m.box("frit", 9.776, 2.004, -.10, .018, .036, 2.22, .004, 3)
    m.box("bar", 9.765, 1.936, 0, .02, .014, 2.66, .004)
    for s in BOTH:
        m.box("bar", 9.750, 2.67, s * 1.332, .024, .96, .035, .006, 3)
    m.box("mask", 9.62, 1.60, 0, .06, 1.0, 2.5, .03, 3)
    # Head lamps: a pale plate with four by four lenses in two halves, corners cut.
    # Only the upper eight are lit in photos of trains in service, so the rest stay clear glass.
    for s, side in SIDES:
        y, z = 3.364, s * .930
        m.box("frit", 9.753, y, z, .010, .129, .130, .004, 3)
        plate = [(a * u, b * v) for a, b, ends in ((-1, 1, 1), (1, 1, -1), (1, -1, 1), (-1, -1, -1))
                 for u, v in ((.0575, .0485), (.0495, .0565))[::ends]]
        m.solid("lamp_plate", *[[(x, y + v, z - u) for u, v in plate] for x in (9.757, 9.7595)])
        m.box("seam", 9.7596, y, z, .0006, .0012, .115)
        head, tail = Batch(), Batch()
        for col in range(4):
            for row, v in enumerate((-.0420, -.0155, .0155, .0420)):
                c = (9.7595, y + v, z + (col - 1.5) * .0272)
                m.rod("cast", c, (9.7605, c[1], c[2]), .0128, 20)
                (head if row > 1 else m).lathe("head" if row > 1 else "head_dark", (9.7605, c[1], c[2]), (1, 0, 0),
                                               [(0, .0118), (.0025, .0104), (.0042, .0055)], 18)
        head.emit("light_head_" + side)
        # Tail lamps are the outer 24 of the 336 x 48 display dots; dark on the leading end.
        dot = 1.43 / 354
        tail.panel("frit", (9.7690, 3.372, s * 156 * dot), (0, 0, -1), UP, 24 * dot, 48 * dot)
        for col in range(24):
            for row in range(48):
                tail.panel("tail", (9.7700, 3.372 + (row - 23.5) * dot, s * (144.5 + col) * dot),
                           (0, 0, -1), UP, .0034, .0034)
        tail.emit("light_tail_" + side)
    display = Batch()
    display.box("frit", 9.758, 3.372, 0, .016, .262, 1.50, .006, 3)
    display.panel("destination", (9.7675, 3.372, 0), (0, 0, -1), UP, 1.43, .234)
    display.box("frit", 9.748, 2.985, 1.02, .012, .108, .408, .003)
    display.panel("service_id", (9.7555, 2.985, 1.02), (0, 0, -1), UP, .40, .10)
    display.plate((9.7520, 2.262, 1.17), (0, 0, -1), .20, .066, (1024, 1280, 512, 168), k="decals")
    display.emit("sign_dest_front")
    wipers(m)
    skirt(m)
    coupler(m)
    m.emit("cab_front_assembly")


def wipers(m):
    for name, z, tip, parts in (("left", -.20, (.44, .30), 1), ("right", -.80, (.50, .30), 1), ("aux_right", -.93, (-.315, .42), 0)):
        w = Batch()
        p = (9.80, 2.055, z)
        w.rod("cast", (9.752, 2.055, z), (9.808, 2.055, z), .026, 24)
        w.rod("rubber", (9.808, 2.055, z), (9.814, 2.055, z), .018, 20)
        end = (9.802, 2.055 + tip[1], z + tip[0])
        for d in (0, .022):
            w.rod("rubber", (9.804, 2.055 + d, z), (end[0], end[1] + d, end[2]), .0062, 10)
        if parts:
            a, b = (9.792, end[1] - .045, end[2] - .36), (9.792, end[1] + .055, end[2] + .36)
        else:
            a, b = (9.792, end[1] - .30, end[2] + .015), (9.792, end[1] + .34, end[2] - .015)
        w.rod("cast", a, b, .010, 12)
        w.solid("rubber", *[[(9.792 + u, q[1] + v, q[2]) for u, v in ((0, -.006), (0, .006), (-.024, .002), (-.024, -.002))] for q in (a, b)])
        for t in (.15, .5, .85):
            c = V(a) * (1 - t) + V(b) * t
            w.box("cast", c.x + .004, c.y, c.z, .016, .028, .028, .004)
        w.emit("cab_wiper_" + name, p)


def skirt(m):
    """Two folded plates with rounded outer lower corners, smooth front face, joined by the low cross bar."""
    for s in BOTH:
        def x(z):
            return 9.70 - .34 * max(0, z - .5)
        r = .13
        arc = [(1.275 - r + r * cos(t), .155 + r - r * sin(t)) for t in (i * pi / 20 for i in range(11))]
        loop = [(.60, .64), (1.275, .64)] + arc + [(.49, .155)]
        front = [(x(z), y, s * z) for z, y in loop]
        back = [(q[0] - .02, q[1], q[2]) for q in front]
        m.solid("apron", front, back)
        # Side return towards the bogie, following the rounded lower corner smoothly.
        side = [(x(1.275), .64), (8.99, .64), (9.10, .285), (x(1.275), .285)]
        m.solid("apron", *[[(u, y, s * z) for u, y in side] for z in (1.255, 1.275)])
        for (z0, y0), (z1, y1) in zip(arc, arc[1:]):
            t0, t1 = (y0 - .155) / r, (y1 - .155) / r
            bx0, bx1 = 9.13 - .03 * t0, 9.13 - .03 * t1
            m.solid("apron", *[[(u, y, s * zz) for u, y, zz in ((x(z0), y0, z0 - d), (bx0, y0 + .015, z0 - d), (bx1, y1 + .015, z1 - d), (x(z1), y1, z1 - d))]
                               for d in (0, .02)])
        # Hangers and dampers visible above the plates.
        m.box("bracket", 9.42, .77, s * .52, .26, .33, .16, .02, 3)
        for i in range(5):
            m.box("rubber", 9.555, .70 + i * .032, s * .52, .006, .014, .085, .004)
        m.rod("bracket", (9.40, .62, s * .80), (9.40, .99, s * .80), .038, 20)
        m.rod("alloy", (9.40, .60, s * .80), (9.40, .66, s * .80), .028, 6)
        m.box("bracket", 9.40, .92, s * .80, .16, .03, .22, .006)
        for t in BOTH:
            m.rod("copper", (9.47, .90, s * (.80 + t * .08)), (9.47, .95, s * (.80 + t * .08)), .012, 6)
        m.box("bracket", 9.42, .74, s * 1.09, .12, .36, .09, .015, 3)
        m.box("cast", 9.36, .66, s * .86, .10, .045, .85, .008)
        m.tube("rubber", spline([(9.47, .98, s * .98), (9.50, .84, s * .96), (9.52, .74, s * 1.01), (9.45, .62, s * 1.03)], 6), .019, 12)
        m.rod("red", (9.50, .87, s * 1.17), (9.50, .87, s * 1.22), .018, 14)
        m.box("alloy", 9.49, .83, s * 1.18, .05, .07, .05, .012, 3)
        m.rod("cast", (9.44, .70, s * 1.18), (9.44, 1.0, s * 1.18), .017, 12)
    m.box("apron", 9.69, .172, 0, .03, .034, 1.02, .006)
    m.box("graphite", 9.30, 1.0, 0, .30, .06, 2.4, .01)


def coupler(m):
    y = .815
    # Draft gear, shank and slack adjuster behind the head.
    m.box("bracket", 9.36, y, 0, .42, .24, .34, .03, 4)
    m.rod("cast", (9.42, y, 0), (9.80, y, 0), .085, 28)
    for s in BOTH:
        m.rod("rubber", (9.46, y - .01, s * .155), (9.66, y - .01, s * .155), .052, 24)
        m.box("bracket", 9.60, y - .02, s * .20, .20, .10, .05, .01)
    # Tight-lock head: grey square cast block, central cone with triangular pocket, rusty upper/lower lugs.
    m.box("bracket", 9.88, y, 0, .17, .26, .26, .020, 4)
    m.box("cast", 9.962, y, 0, .016, .22, .22, .008, 3)
    # Central tapered grey cone with a recessed rounded-triangular interlocking opening.
    m.lathe("bracket", (9.962, y, .022), (1, 0, 0), [(0, .082), (.016, .076), (.038, .054), (.048, .042)], 32)
    tri_outer = [(z, v) for z, v in ((.022, .036), (.054, -.024), (-.010, -.024))]
    tri_inner = [(z, v) for z, v in ((.022, .026), (.044, -.018), (.000, -.018))]
    m.join("cast", [(10.011, y + v, z) for z, v in tri_outer], [(9.985, y + v, z) for z, v in tri_inner])
    m.face("frit", [(9.985, y + v, z) for z, v in tri_inner])
    # Matching left pocket and guide pin.
    m.lathe("frit", (9.968, y, -.072), (1, 0, 0), [(0, .034), (.003, .034)], 24)
    m.box("cast", 9.972, y, -.072, .016, .046, .018, .004)
    # Upper and lower weathered rusty steel lug plates with circular guide sockets.
    for d in BOTH:
        lug = [(-.145, d * .115), (.145, d * .115), (.145, d * .175), (.110, d * .192), (-.110, d * .192), (-.145, d * .175)]
        if d < 0:
            lug = lug[::-1]
        m.solid("rusty", *[[(x, y + b, a) for a, b in lug] for x in (9.935, 9.972)])
        c = (9.970, y + d * .152, 0)
        m.lathe("rusty", c, (1, 0, 0), [(0, .032), (.008, .032), (.012, .026), (.012, .018), (.004, .016)], 28)
        m.lathe("rubber", (9.973, c[1], 0), (1, 0, 0), [(0, .017), (.002, .017)], 24)
    # Two-stage electrical coupler with a curved shutter on each deck.
    b = Batch()
    body = [(z, v) for z, v in outline(.49, .41, .05, 5)]
    b.solid("bracket", *[[(x, .405 + v, z) for z, v in body] for x in (9.60, 9.90)])
    b.solid("seam", *[[(x, .405 + v * .97, z * .97) for z, v in body] for x in (9.90, 9.908)])
    b.solid("bracket", *[[(x, .405 + v * .94, z * .955) for z, v in body] for x in (9.908, 9.920)])
    for c, h in ((.492, .072), (.306, .052)):
        arc = [(9.918 + .062 * cos(t), c + h * sin(t)) for t in (i * pi / 16 for i in range(-8, 9))]
        b.solid("shutter", *[[(x, v, z) for x, v in arc] for z in (-.165, .185)])
        b.box("seam", 9.924, c, .01, .010, 2 * h + .02, .385, .004)
        b.box("inox", 9.935, c, .205, .03, .026, .05, .006, 3)
        b.rod("alloy", (9.93, c, .222), (9.962, c, .222), .011, 12)
    for z in (-.222, .222):
        for v in (.245, .32, .40, .48, .565):
            b.rod("alloy", (9.919, v, z), (9.926, v, z), .0075, 8)
    for z in (-.10, .10):
        b.rod("inox", (9.80, .61, z), (9.80, .665, z), .017, 14)
        b.rod("inox", (9.80, .655, z), (9.80, .672, z), .024, 6)
    for s in BOTH:
        for i in range(4):
            b.tube("rubber", spline([(9.62, .52 - i * .05, s * .235), (9.56, .50 - i * .05, s * .33), (9.46, .56 - i * .03, s * .40), (9.36, .80, s * .40)], 6), .015, 10)
    b.emit("cab_electrical_coupler")


def lift(x, y, z, a, u, v):
    """Point on a plane through (x, y, z) leaning back by a: u runs along z, v up the slope."""
    return x + v * sin(a), y + v * cos(a), z + u


def cab(car):
    desk = Batch()
    wall = "cabwall"
    a = .42
    # Desk plan: driver's bay on the left, switch panel, then the angled assistant's side.
    top = 1.93
    plan = [(9.52, -1.30), (9.52, .30), (8.98, .30), (8.98, .04), (9.05, -.12), (9.05, -.96), (8.93, -1.04), (8.93, -1.30)]
    desk.solid("desktop", *[[(x, y, z) for x, z in plan] for y in (top - .05, top)])
    desk.box("pad_black", 9.02, top - .045, -.54, .075, .105, .82, .035, 6)
    desk.box("pad_black", 8.925, top - .045, -1.17, .07, .105, .27, .033, 6)
    desk.box("red", 8.99, top - .05, -.86, .012, .03, .03, .006)
    # Binnacle: hooded housing, inclined fascia with recessed screens.
    for z0, z1 in ((-1.02, .30),):
        w, c = z1 - z0, (z0 + z1) / 2
        desk.solid("binnacle", *[[(x, y, z) for x, y in ((9.235, top), (9.40, top + .345), (9.33, top + .372), (9.33, top + .392), (9.60, top + .372), (9.62, top))] for z in (z0, z1)])
        desk.box("pad_black", 9.345, top + .385, c, .05, .03, w, .012, 4)
    # Shading wings: the hood wraps round each bank of displays.
    for z, d in ((-1.02, 1), (.30, -1), (.43, 1), (1.30, -1)):
        loop = [(9.09, top), (9.62, top), (9.60, top + .372), (9.33, top + .394), (9.25, top + .372), (9.105, top + .10)]
        desk.solid("binnacle", *[[(x, y, u) for x, y in loop] for u in sorted((z, z + d * .022))])
    def fascia(k, z, v, w, h, d=.0, r=.004):
        p, q, t = (Batch() for _ in range(3))
        x, y, _ = lift(9.235, top, 0, a, 0, v)
        desk.box(k, x - .004 - d / 2, y + .002, z, .008 + d, h, w, r, 2, -a)
        return x - .009 - d, y + .005
    screens = (("left", "speed", -.74), ("right", "monitor", -.145))
    normal = V((-cos(a), sin(a), 0))
    for side, k, z in screens:
        x, y, _ = lift(9.235, top, 0, a, 0, .20)
        for u, v, w, h in ((0, .132, .44, .02), (0, -.132, .44, .02), (.213, 0, .02, .28), (-.213, 0, .02, .28)):
            q = lift(x, y, z, a, u, v)
            desk.box("rubber", q[0] - .006, q[1] + .003, q[2], .022, h, w, .004, 2, -a)
        s = Batch()
        c = V((x, y, z)) + normal * .004
        s.panel(k, c, (0, 0, 1), (sin(a), cos(a), 0), .392, .238)
        s.emit("cab_mfd_" + side)
    # Between the screens: alarm key and push button. Right: radio unit, speaker, card slot.
    for v, k, r in ((.27, "white", .032), (.13, "red", .022)):
        x, y, z = lift(9.235, top, -.445, a, 0, v)
        c = V((x, y, z))
        desk.rod("frit", c, c + normal * .008, r + .010, 28)
        desk.rod(k, c + normal * .008, c + normal * .022, r, 28, r * .85)
    fascia("console", .165, .20, .15, .31, .026, .01)
    x, y, z = lift(9.235, top, .165, a, 0, .285)
    c = V((x, y, z)) + normal * .034
    desk.box("red", c.x - .001, c.y, c.z, .006, .105, .105, .008, 3, -a)
    for r, k in ((.045, "frit"), (.036, "red"), (.024, "frit"), (.012, "red")):
        desk.rod(k, c + normal * (.003 + (.045 - r) * .08), c + normal * (.0045 + (.045 - r) * .08), r, 28)
    for i in range(4):
        for j in range(4):
            q = V(lift(9.235, top, .125 + j * .02, a, 0, .10 + i * .018)) + normal * .034
            desk.rod("frit", q, q + normal * .001, .005, 8)
    for z in (.055, .272):
        for i in range(5):
            for j in range(3):
                q = V(lift(9.235, top, z - .012 + j * .012, a, 0, .17 + i * .016)) + normal * .001
                desk.rod("frit", q, q + normal * .001, .004, 8)
    # Desk top equipment.
    y = top + .001
    desk.box("frit", 9.04, y + .002, -1.165, .20, .006, .235, .003, 2)
    desk.box("frit", 9.215, y + .002, -1.165, .10, .006, .235, .003, 2)
    for i in range(14):
        k = "red" if i == 13 else "cyan" if i == 5 else "white"
        desk.box(k, 8.955 + i * .0135, y + .0055, -1.075, .005 if i != 13 else .012, .0015, .034)
    desk.box("rubber", 9.04, y + .0055, -1.115, .17, .002, .022)
    desk.rod("inox", (9.20, y + .004, -1.245), (9.20, y + .010, -1.245), .024, 24)
    desk.box("frit", 9.20, y + .011, -1.245, .018, .003, .004)
    for z, k, r in ((-.88, "white", .018), (-.33, "white", .02)):
        desk.rod("inox", (9.12, y, z), (9.12, y + .010, z), r + .007, 24)
        desk.rod(k, (9.12, y + .010, z), (9.12, y + .017, z), r, 24)
    desk.box("frit", 9.13, y + .004, -.13, .17, .010, .235, .006, 3)
    desk.box("graphite", 9.13, y + .010, -.13, .12, .004, .185, .004)
    # Brake back-up handle in front of the monitor.
    desk.box("rubber", 9.12, y + .022, -.55, .05, .046, .05, .012, 4)
    desk.box("rubber", 9.105, y + .062, -.56, .058, .046, .225, .018, 5)
    # Raised switch panel.
    desk.box("desktop", 9.14, y + .016, .155, .30, .034, .29, .010, 4)
    for i, (z, k) in enumerate(((.052, "rubber"), (.092, "rubber"), (.145, "white"), (.198, "rubber"))):
        desk.box("frit", 9.20, y + .036, z, .082, .006, .034, .003)
        desk.box(k, 9.196, y + .046, z, .014, .026, .014, .004, 3, .3)
        desk.box("white", 9.262, y + .036, z, .034, .004, .02, .001)
    desk.rod("rubber", (9.21, y + .033, .255), (9.21, y + .065, .255), .018, 20)
    desk.rod("rubber", (9.21, y + .060, .255), (9.21, y + .082, .255), .026, 20)
    for z, k in ((.058, "cyan"), (.145, "white"), (.232, "frit")):
        desk.rod("inox", (9.055, y + .033, z), (9.055, y + .044, z), .026, 28)
        desk.rod(k, (9.055, y + .044, z), (9.055, y + .049, z), .020, 28)
        desk.box("frit", 9.012, y + .034, z, .016, .003, .068)
    # Telephone handset in its cradle with a coiled cord.
    desk.box("desktop", 9.10, y + .03, .355, .26, .09, .10, .015, 4)
    desk.box("white", 9.09, y + .098, .355, .27, .035, .072, .014, 5, .06)
    for i in range(4):
        for j in range(3):
            desk.box("alloy", 9.07 + i * .022, y + .117 + .0013 * i, .335 + j * .020, .014, .004, .013, .002)
    desk.box("frit", 9.185, y + .1215, .355, .034, .003, .05)
    desk.tube("rubber", [(8.95 - .015 * sin(t / 90 * pi) + .010 * cos(t * .9), y + .05 - t * .0045, .355 + .010 * sin(t * .9)) for t in range(110)], .0035, 6)
    # Assistant's console: angled third display.
    desk.box("desktop", 9.30, top - .30, .85, .50, .62, 1.0, .02, 4)
    desk.box(wall, 9.28, 1.40, .80, .46, .54, 1.12, .02, 3)
    for z0, z1 in ((.43, 1.30),):
        desk.solid("binnacle", *[[(x, yy, z) for x, yy in ((9.24, top + .01), (9.40, top + .345), (9.33, top + .372), (9.33, top + .392), (9.60, top + .372), (9.62, top + .01))] for z in (z0, z1)])
        desk.box("pad_black", 9.345, top + .385, (z0 + z1) / 2, .05, .03, z1 - z0, .012, 4)
    x, yy, z = lift(9.24, top + .01, .80, a, 0, .19)
    for u, v, w, h in ((0, .115, .40, .018), (0, -.115, .40, .018), (.192, 0, .018, .24), (-.192, 0, .018, .24)):
        q = lift(x, yy, z, a, u, v)
        desk.box("rubber", q[0] - .007, q[1] + .003, q[2], .022, h, w, .004, 2, -a)
    s = Batch()
    s.panel("monitor_aux", V((x, yy, z)) + normal * .004, (0, 0, 1), (sin(a), cos(a), 0), .365, .212)
    s.emit("cab_mfd_aux")
    # Lower cupboards with black breaker panels, instruction card, louvres.
    desk.box(wall, 9.27, 1.42, .235, .44, .58, .43, .012, 3)
    for z, w, h in ((.10, .13, .36), (.27, .17, .15), (.49, .13, .40), (.70, .10, .40)):
        desk.box("frit", 9.047, 1.60 if h > .2 else 1.70, z, .010, h, w, .004)
        for i in range(3):
            desk.box("switch", 9.038, 1.49 + i * .10 if h > .2 else 1.70, z + (0 if h > .2 else (i - 1) * .05), .014, .034, .028, .005, 3)
            desk.box("white", 9.040, 1.53 + i * .10 if h > .2 else 1.745, z + (0 if h > .2 else (i - 1) * .05), .003, .012, .03)
    desk.box("white", 9.046, 1.52, .99, .004, .20, .15)
    for i in range(12):
        desk.box("frit", 9.047, 1.60 - i * .012, .99, .003, .003, .12)
    for i in range(7):
        desk.box("graphite", 9.046, 1.22 + i * .014, .27, .006, .006, .20, .001)
    # Steel knee well, foot plate, foot heater, pedals.
    desk.box("inox", 9.50, 1.52, -.56, .014, .78, 1.02, .004)
    desk.box("inox", 9.30, 1.165, -.56, .42, .05, 1.02, .008)
    desk.box("graphite", 9.42, 1.27, -.86, .14, .14, .24, .02, 3)
    for z in (-.45, -.30):
        desk.box("rubber", 9.33, 1.215, z, .16, .02, .085, .006, 3, .3)
    desk.box(wall, 9.20, 1.50, -1.18, .62, .74, .27, .014, 3)
    for i in range(5):
        desk.box("graphite", 8.886, 1.30 + i * .022, -1.18, .006, .010, .16, .002)
    desk.box("frit", 8.886, 1.66, -1.18, .008, .11, .09, .004)
    # Fire-control style grey unit on the left shelf.
    desk.box("desktop", 9.32, top + .05, -1.22, .15, .10, .12, .012, 4)
    desk.box("alloy", 9.24, top + .145, -1.215, .36, .10, .13, .012, 4)
    desk.rod("inox", (9.42, top + .145, -1.215), (9.47, top + .145, -1.215), .035, 20)
    desk.box("frit", 9.24, top + .197, -1.215, .025, .002, .09)
    desk.emit("cab_partition_desk_seat")
    controller()
    seat()
    walls()


def controller():
    """Master controller: chrome stalk with a black T grip, plus the reverser beside it."""
    p = (9.04, 1.915, -1.115)
    m = Batch()
    m.rod("inox", p, (8.985, 2.045, -1.115), .014, 18)
    m.box("rubber", 8.975, 2.062, -1.115, .046, .05, .075, .014, 5)
    m.rod("rubber", (8.968, 2.082, -1.185), (8.968, 2.082, -1.035), .021, 24)
    m.rod("inox", (8.968, 2.082, -1.035), (8.968, 2.082, -1.020), .017, 20)
    m.rod("inox", (8.968, 2.082, -1.195), (8.968, 2.082, -1.185), .017, 20)
    m.emit("cab_master_controller", p, axis="Z")
    r = Batch()
    q = (9.215, 1.935, -1.13)
    r.box("rubber", q[0], q[1] + .004, q[2], .07, .003, .02)
    r.rod("inox", q, (9.205, 2.005, -1.13), .008, 14)
    r.lathe("rubber", (9.205, 1.995, -1.13), (0, 1, 0), [(0, .008), (.008, .018), (.022, .022), (.036, .018), (.044, .006)], 24)
    r.emit("cab_reverser", q, axis="Z")


def cushion(m, k, c, w, h, d, tilt=0.0, n=8):
    """Rounded pad with crowned faces."""
    m.box(k, c[0], c[1], c[2], w, h, d, min(w, h) * .42, 7, tilt)


def seat():
    m = Batch()
    x, z = 8.36, -.58
    m.box("cast", x - .02, 1.15, z, .42, .035, .40, .012, 3)
    m.rod("graphite", (x - .02, 1.15, z), (x - .02, 1.50, z), .062, 28)
    m.rod("rubber", (x - .02, 1.20, z), (x - .02, 1.40, z), .078, 28)
    m.box("graphite", x, 1.515, z, .42, .05, .40, .014, 3)
    cushion(m, "cab_fabric", (x + .02, 1.60, z), .49, .13, .47, .05)
    cushion(m, "cab_fabric", (x - .245, 1.93, z), .125, .62, .46, .16)
    m.box("cabwall", x - .315, 1.90, z, .03, .56, .42, .012, 4, .16)
    for s in BOTH:
        plate = rounded([(x - .33, 1.92, 0), (x - .22, 1.94, 0), (x + .10, 1.62, 0), (x + .06, 1.50, 0), (x - .26, 1.50, 0), (x - .33, 1.92, 0)], .05, 5)[:-1]
        m.solid("cabwall", *[[(p[0], p[1], z + s * t) for p in plate] for t in (.245, .275)])
        m.rod("graphite", (x - .20, 1.60, z + s * .275), (x - .20, 1.60, z + s * .285), .026, 20)
        m.tube("cabwall", rounded([(x - .28, 1.80, z + s * .29), (x + .12, 1.80, z + s * .29), (x + .15, 1.74, z + s * .29)], .04, 5), .02, 14)
    m.rod("cast", (x + .10, 1.50, z - .30), (x + .24, 1.48, z - .30), .009, 10)
    m.rod("rubber", (x + .23, 1.48, z - .30), (x + .30, 1.47, z - .30), .016, 14)
    m.emit("cab_seat")


def walls():
    """Cab side of the partition, side linings, sun blinds, equipment cabinets."""
    w = Batch()
    k = "cabwall"
    px = 7.60
    # Bulkhead between saloon and cab: window left of centre, sliding door on the right.
    dz0, dz1 = .20, .86
    wz0, wz1, wy0, wy1 = -.62, .06, 2.02, 2.86
    for a, b, c, d in ((-1.365, wz0, FLOOR, 3.30), (wz0, wz1, FLOOR, wy0), (wz0, wz1, wy1, 3.30), (wz1, dz0, FLOOR, 3.30), (dz1, 1.365, FLOOR, 3.30), (dz0, dz1, 3.0, 3.30)):
        for x, mat in ((px - .02, "ivory"), (px + .02, k)):
            w.box(mat, x, (c + d) / 2, (a + b) / 2, .038, d - c, b - a, .002)
    for a, b, h, y in (((wz0 + wz1) / 2, wz1 - wz0, .025, wy0), ((wz0 + wz1) / 2, wz1 - wz0, .025, wy1)):
        w.box("rubber", px, y, a, .09, h, b + .02, .006)
    for z in (wz0, wz1):
        w.box("rubber", px, (wy0 + wy1) / 2, z, .09, wy1 - wy0, .025, .006)
    w.panel("cab_glass", (px, (wy0 + wy1) / 2, (wz0 + wz1) / 2), (0, 0, 1), UP, wz1 - wz0, wy1 - wy0)
    w.rod("inox", (px - .075, 1.98, wz0), (px - .075, 1.98, wz1), .012, 14)
    for z in (wz0 + .03, wz1 - .03):
        w.rod("inox", (px - .075, 1.98, z), (px - .03, 1.98, z), .009, 10)
    w.box("inox", px - .042, 1.18, -.42, .006, .10, 1.24, .002)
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
    door.emit("cab_sliding_door", (px, 1.13, c), slideZ=-.66)
    m = Batch()
    m.box("cabfloor", 8.56, FLOOR + .004, 0, 1.86, .008, 2.72, .002)
    m.box("cabceil", 8.64, 3.285, 0, 1.92, .03, 2.70, .006)
    m.box("lamp", 8.75, 3.262, 0, .62, .018, .16, .006, 3)
    # Windscreen header with the pull-down blind and its two rods.
    m.box(k, 9.60, 3.235, 0, .22, .10, 2.66, .02, 4)
    m.box("alloy", 9.60, 3.168, 0, .075, .055, 2.52, .018, 4)
    m.box("graphite", 9.64, 3.12, 0, .006, .09, 2.36, .002)
    for z in (-1.14, 1.14):
        m.rod("alloy", (9.655, 2.62, z), (9.655, 3.15, z), .010, 12)
        m.box("alloy", 9.655, 2.61, z, .018, .03, .018, .004)
    for s in BOTH:
        # Side lining strips around the crew door and window.
        m.box(k, 9.56, 2.55, s * 1.335, .16, 1.30, .05, .02, 4)
        m.box("alloy", 9.0, 3.045, s * 1.33, .98, .06, .075, .018, 4)
        m.box("graphite", 9.0, 3.0, s * 1.345, .92, .05, .004)
        m.box("inox", 7.70, 2.06, s * 1.34, .05, 1.88, .05, .008)
        m.box("inox", 8.44, 2.06, s * 1.34, .05, 1.88, .05, .008)
        # Door-control post: buttons, microphone.
        z = s * 1.31
        m.box(k, 8.56, 2.18, z, .15, 1.50, .08, .012, 4)
        for y, x, c in ((2.62, 8.53, "cyan"), (2.62, 8.59, "white"), (2.48, 8.56, "cyan"), (2.34, 8.56, "red")):
            m.rod("inox", (x, y, z - s * .040), (x, y, z - s * .046), .021, 22)
            m.rod(c, (x, y, z - s * .046), (x, y, z - s * .060), .016, 22)
        m.box("white", 8.56, 2.555, z - s * .041, .06, .035, .003)
        m.rod("red", (8.56, 2.87, z - s * .045), (8.56, 2.80, z - s * .045), .02, 18)
        m.rod("inox", (8.56, 2.95, z - s * .045), (8.56, 2.87, z - s * .045), .028, 18)
        m.box("graphite", 8.655, 2.52, z - s * .035, .05, .17, .055, .016, 5)
        m.tube("graphite", [(8.655 + .012 * cos(t * .9), 2.44 - t * .0045, z - s * (.035 + .012 * sin(t * .9))) for t in range(130)], .0042, 6)
    # Upper equipment boxes over the left window, ventilator over the right.
    for x, w0, c in ((8.72, .15, "white"), (8.90, .14, "alloy"), (9.07, .12, "alloy")):
        m.box(c, x, 3.165, -1.26, w0, .15, .10, .012, 4)
        m.box("frit", x, 3.17, -1.207, w0 * .45, .05, .003, .001)
    # Tall cabinets along the bulkhead behind the driver.
    m.box(k, 7.80, 2.20, -.98, .30, 2.10, .70, .012, 3)
    for y in (1.55, 2.25, 2.90):
        m.box("seam", 7.952, y, -.98, .003, .006, .66)
    m.box("frit", 7.953, 2.55, -.98, .006, .34, .30, .003)
    for i in range(4):
        for j in range(3):
            m.box("switch", 7.960, 2.44 + i * .075, -1.07 + j * .09, .012, .035, .03, .004, 3)
    for i in range(8):
        m.box("graphite", 7.953, 1.24 + i * .022, -.98, .005, .010, .34, .002)
    m.rod("inox", (7.965, 2.0, -.70), (7.965, 2.12, -.70), .008, 10)
    m.box("amber", 7.78, 3.05, .50, .16, .17, .62, .05, 5)
    m.box("red", 7.68, 1.42, 1.18, .12, .44, .12, .05, 6)
    m.rod("rubber", (7.68, 1.64, 1.18), (7.68, 1.72, 1.18), .022, 14)
    m.emit("cab_interior")


def build(car):
    if car.get("nose"):
        front(car)
        cab(car)
