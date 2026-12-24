"""Driving cab of the 9300: black binnacle with a bent face, drum shaped controller, wood-lined walls.

Layout read on the desks of 9304 (2014), 9300 and 9301 (2021), all photographed from the partition window. The desk
functions draw it in their own scale; settle() then fits it between the side wall and the gangway post, which makes
the monitor an 8.4 inch panel. Top edge of the binnacle: .23 m above the windscreen frame on a front photograph.
"""
from kit import BOTH, UP, Batch, V, cos, pi, plain, rounded, sin
from surface import Plan, fill, loop as corners, mirrored, offset, reveal

FLOOR, WALL = 1.150, 1.268
SCALE, DESK, EDGE = .875, 1.887, -1.262  # size of the desk, its height above rail, its left end
LEAN = .36
TOP = 1.847  # driving desk before settle()
LEFT, BEND = -1.335, -.755
LOW = TOP - (DESK - FLOOR) / SCALE  # cab floor before settle()
FOOT, SLOPE = 8.78, .34
ATLAS = 1060  # first row of the cab block in the decal atlas


class Facet:
    """Leaning part of the binnacle face: u along its foot from the left, v up the slope, h towards the driver."""

    def __init__(self, foot, angle):
        self.o = V(foot)
        self.a = V((-sin(angle), 0, cos(angle)))
        self.f = V((cos(angle), 0, sin(angle)))
        self.b = self.f * sin(LEAN) + V(UP) * cos(LEAN)
        self.n = -self.f * cos(LEAN) + V(UP) * sin(LEAN)

    def at(self, u, v, h=0):
        return self.o + self.a * u + self.b * v + self.n * h

    def frame(self, m, k, u, v, w, h, r, low, high, back=None):
        """Raised or sunk plate with rounded corners. Returns nothing; the edge joins the levels low and high."""
        ring = loop(w, h, r)
        a, b = ([self.at(u + p, v + q, z) for p, q in ring] for z in (low, high))
        m.join(k, a, b)
        m.face(back or k, b)

    def rim(self, m, k, u, v, outer, inner, r, low, high):
        """Open frame between two rounded rectangles."""
        a, b = loop(*outer, r), loop(*inner, max(.002, r - (outer[0] - inner[0]) / 2))
        lines = [[self.at(u + p, v + q, z) for p, q in ring] for ring, z in ((a, low), (a, high), (b, high), (b, low))]
        for x, y in zip(lines, lines[1:]):
            m.join(k, x, y)

    def disc(self, m, k, u, v, r, low, high, r2=None, n=32):
        m.rod(k, self.at(u, v, low), self.at(u, v, high), r, n, r2)

    def label(self, m, u, v, w, h, rect, lift=.0012):
        x, y, a, b = rect
        m.plate(self.at(u, v, lift), self.a, w, h, (x, ATLAS + y, a, b), self.b, 1, "decals")


def loop(w, h, r, n=6):
    out = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        out += [(sx * (w / 2 - r) + r * cos(t), sy * (h / 2 - r) + r * sin(t)) for t in ((i + j / n) * pi / 2 for j in range(n + 1))]
    return out


def settled(p):
    return FOOT + (p[0] - FOOT) * SCALE, DESK + (p[1] - TOP) * SCALE, EDGE + (p[2] - LEFT) * SCALE


def settle(m, name, pivot=None, **props):
    """Bring a part of the desk to its size and place, then emit it."""
    m.verts = [(x, -z, y) for x, y, z in (settled((a, c, -b)) for a, b, c in m.verts)]
    m.emit(name, settled(pivot) if pivot else (0, 0, 0), **props)


A = Facet((FOOT, TOP, LEFT), 0)
B = Facet((FOOT, TOP, BEND), .35)


def upper(u):
    """Distance on the face measured down from its top edge."""
    return SLOPE - u


def binnacle(m):
    """Face, rounded brow and top shelf in one sweep; the shelf follows the windscreen."""
    stations = [(A, 0, .19), (A, .10, .234), (A, .20, .274), (A, .36, .32), (A, BEND - LEFT, .366), (B, 0, .366), (B, .285, .50)]
    mid = Facet((FOOT, TOP, BEND), .175)
    stations.insert(5, (mid, 0, .366))
    rows = []
    for f, u, deep in stations:
        x, y = SLOPE * sin(LEAN), SLOPE * cos(LEAN)
        section = rounded([(0, 0, 0), (x, y, 0), (max(x + .02, deep), y + .004, 0)], .026, 6) + [V((max(x + .02, deep), y - .10, 0))]
        rows.append([f.o + f.a * u + f.f * p[0] + V(UP) * p[1] for p in section])
    for a, b in zip(rows, rows[1:]):
        m.strip("desk", a, b)
    # Right-hand cheek: one flat plate from the brow down to the floor.
    f = B
    outline = [(-.25, -.07), (-.22, -.02), (-.02, 0)] + [(SLOPE * sin(LEAN) - .004, SLOPE * cos(LEAN) - .006), (SLOPE * sin(LEAN) + .02, SLOPE * cos(LEAN) + .004), (.50, SLOPE * cos(LEAN) + .006), (.50, LOW - TOP), (-.16, LOW - TOP), (-.16, -.19), (-.25, -.19)]
    m.solid("desk_side", *[[f.at(.285 + t, 0) + f.f * p + V(UP) * q for p, q in outline] for t in (0, .014)])
    for p, q in ((-.21, -.12), (.10, -.12), (.10, .20), (.28, -.30), (-.10, -.45), (.28, -.62)):
        c = f.at(.299, 0) + f.f * p + V(UP) * q
        m.rod("inox", c, c + f.a * .004, .009, 16)


def worktop(m):
    """Driving desk: flat top, rounded front, black apron and the knee space below."""
    front = [((8.53, LEFT), (-1, 0)), ((8.53, -.86), (-1, 0)), ((8.525, -.80), (-.985, -.17)), ((8.447, -.575), (-.94, -.34))]
    r = .055
    lines = []
    for (x, z), (dx, dz) in front:
        base = V((x, TOP, z))
        d = V((dx, 0, dz))
        arc = [base - d * r + d * (r * sin(t)) + V(UP) * (r * cos(t) - r) for t in (i / 6 * pi / 2 for i in range(7))]
        lines.append([*arc, base - V(UP) * .19, base - d * .05 - V(UP) * .205, base - d * .16 - V(UP) * .205])
    for a, b in zip(lines, lines[1:]):
        m.strip("desk", a, b)
    inner = [line[0] for line in lines]
    back = [B.at(.285, 0), V((FOOT, TOP, BEND)), V((FOOT, TOP, LEFT))]
    m.face("desk", [inner[0], inner[1], back[1], back[2]])
    m.face("desk", [inner[1], inner[2], inner[3], back[0], back[1]])
    # Box under the binnacle, cupboard on the right and the steel foot well.
    m.box("desk_side", 8.90, (TOP + LOW) / 2 - .02, (LEFT + BEND) / 2, .05, TOP - LOW - .05, BEND - LEFT, .004)
    c = B.at(.14, 0) - B.f * .02
    m.box("desk_side", c.x + .05, LOW + .285, c.z, .22, .56, .25, .006)
    m.box("inox", 8.72, LOW + .035, -1.04, .30, .02, .54, .006, 2, .10)
    m.box("rubber", 8.66, LOW + .060, -.93, .10, .014, .075, .005, 3, .35)


def monitor(m):
    """Sunk bezel with the touch panel, sounder holes, two keys and the brightness knob."""
    u, v = .205, upper(.197)
    A.rim(m, "rubber", u, v, (.312, .226), (.296, .210), .024, 0, .003)
    A.frame(m, "bezel", u, v, .296, .210, .018, .002, .0014)
    A.rim(m, "frit", u + .004, v + .006, (.212, .162), (.200, .150), .004, .001, .0035)
    s = Batch()
    s.panel("monitor", A.at(u + .004, v + .006, .0024), A.a, A.b, .200, .150)
    settle(s, "cab_mfd_left")
    for i in range(4):
        for j in range(4):
            A.disc(m, "frit", u - .136 + i * .0065, v + .050 + j * .0065, .0019, .0014, .0020, n=8)
    A.label(m, u - .124, v - .058, .026, .016, (0, 640, 160, 98), .002)
    A.frame(m, "frit", u - .124, v - .080, .020, .020, .003, .0014, .004)
    A.frame(m, "switch_white", u - .124, v - .080, .013, .013, .002, .004, .007)
    A.label(m, u + .128, v - .034, .020, .012, (170, 640, 130, 80), .002)
    A.disc(m, "rubber", u + .128, v - .055, .0085, .0014, .014)


def indicators(m):
    A.frame(m, "frit", .205, upper(.040), .236, .030, .003, 0, .004)
    for i in range(9):
        A.frame(m, "lens_dark", .205 + (i - 4) * .0255, upper(.040), .0225, .0245, .002, .004, .0062)


def dials(m):
    """Digital speedometer above, pressure gauge below, both sunk behind bevelled rings."""
    u = .441
    v = upper(.067)
    A.disc(m, "rubber", u, v, .046, 0, .003, .043, 48)
    s = Batch()
    ring = [(cos(i * pi / 32), sin(i * pi / 32)) for i in range(64)]
    s.face("speed", [A.at(u + .0385 * a, v + .0385 * b, .0042) for a, b in ring], [(.5 + a / 2.03, .5 + b / 2.03) for a, b in ring])
    settle(s, "cab_mfd_right")
    A.rim(m, "inox", u, v, (.082, .082), (.077, .077), .0409, .002, .0060)
    v = upper(.194)
    A.disc(m, "rubber", u, v, .054, 0, .003, .050, 48)
    x, y, w = 1240, 0, 400
    m.face("decals", [A.at(u + .0455 * a, v + .0455 * b, .0042) for a, b in ring], [((x + w / 2 + a * w * .49) / 2048, 1 - (ATLAS + y + w / 2 - b * w * .49) / 2048) for a, b in ring])
    A.rim(m, "inox", u, v, (.098, .098), (.092, .092), .0489, .002, .0065)
    for angle, k, length in ((.55, "red", .034), (2.35, "frit", .040)):
        d = A.a * cos(angle) + A.b * sin(angle)
        c = A.at(u, v, .0062)
        m.rod(k, c - d * .008, c + d * length, .0011, 8, .0005)
    A.disc(m, "inox", u, v, .0075, .0042, .0085)


def ats(m):
    """Train stop panel as it was before the renewal: two dark figures, knob, sounder, red reset button."""
    u, v = .546, upper(.081)
    A.rim(m, "rubber", u, v, (.114, .150), (.104, .140), .006, 0, .004)
    A.frame(m, "bezel", u, v, .104, .140, .003, .004, .0022)
    A.label(m, u - .010, v + .057, .066, .012, (0, 760, 420, 76), .0028)
    A.frame(m, "frit", u, v + .006, .084, .084, .004, .0022, .0050)
    s = Batch()
    s.panel("monitor_aux", A.at(u, v + .006, .0056), A.a, A.b, .078, .078)
    settle(s, "cab_mfd_aux")
    A.disc(m, "inox", u + .040, v + .057, .0065, .0022, .0055, n=20)
    A.disc(m, "rubber", u - .028, v - .051, .0125, .0022, .0075)
    A.disc(m, "inox", u - .028, v - .051, .0088, .0075, .0170, .0082)
    for i in range(5):
        for j in range(5 - abs(i - 2)):
            A.disc(m, "frit", u + .008 + (j - (4 - abs(i - 2)) / 2) * .0052, v - .054 + (i - 2) * .0046, .0015, .0022, .0028, n=8)
    A.disc(m, "rubber", u + .037, v - .051, .0105, .0022, .0055)
    A.disc(m, "red", u + .037, v - .051, .0082, .0055, .0125, .0076)
    A.label(m, u + .037, v - .034, .026, .010, (440, 760, 210, 81), .0028)


def watch(m):
    """Recess for the pocket watch lined with green felt."""
    u, v = .561, upper(.232)
    shape = [(.0245 * cos(t), .0245 * sin(t)) for t in (pi / 2 + .42 + i * (2 * pi - .84) / 28 for i in range(29))]
    shape += [(.0098, .042), (.013, .046), (.013, .050), (-.013, .050), (-.013, .046), (-.0098, .042)]
    a, b = ([A.at(u + p, v + q, h) for p, q in shape] for h in (.0010, .0016))
    m.join("rubber", [A.at(u + p * 1.12, v + q * 1.05, .0002) for p, q in shape], a)
    m.face("felt", b)
    A.disc(m, "inox", u + .045, upper(.176), .0075, 0, .010, n=20)
    A.disc(m, "inox", .055, upper(.323), .0065, 0, .003, n=20)


def staff(m):
    """Steel holder for the running card on the bent part, with stickers and the formation card."""
    u, v = .098, upper(.140)
    B.rim(m, "rubber", u, v, (.176, .246), (.164, .234), .006, 0, .005)
    B.frame(m, "holder", u, v, .164, .234, .003, .005, .0012)
    B.frame(m, "inox", u - .072, v, .010, .226, .002, .0012, .012)
    B.frame(m, "inox", u + .076, v, .006, .226, .002, .0012, .012)
    for a in (-.055, .056):
        B.disc(m, "frit", u + a, v - .008, .0065, .0014, .0022, n=20)
    B.label(m, .222, upper(.112), .044, .066, (1020, 0, 200, 300))
    B.label(m, .222, upper(.166), .044, .034, (1020, 310, 200, 154))
    B.label(m, .222, upper(.207), .044, .026, (1020, 474, 200, 118))
    B.label(m, .222, upper(.241), .044, .026, (1020, 602, 200, 118))
    c = B.at(.092, upper(.305), .008)
    up = (B.b * .93 + B.n * .30).normalized()
    m.box("rubber", c.x, c.y, c.z, .008, .012, .02, .002)
    m.plate(c + B.n * .003, B.a, .140, .082, (0, ATLAS, 1000, 586), up, 1, "decals")
    n = B.a.cross(up)
    m.solid("inox", *[[c + B.n * .002 - n * t + B.a * p + up * q for p, q in ((-.072, -.043), (.072, -.043), (.072, .043), (-.072, .043))] for t in (0, .003)])


def desktop(m):
    """Keys and plates on the flat desk, left and right of the controller."""
    y = TOP + .0005

    def tag(x, z, w, h, rect, turn=0):
        a, b, c, d = rect
        right = V((-sin(turn), 0, cos(turn)))
        m.plate((x, y + .0022, z), right, w, h, (a, ATLAS + b, c, d), (cos(turn), 0, sin(turn)), 1, "decals")

    m.box("bezel", 8.665, y + .001, -1.225, .098, .003, .120, .0012)
    tag(8.638, -1.225, .100, .022, (0, 850, 480, 106))
    m.box("frit", 8.700, y + .003, -1.197, .034, .004, .050, .001)
    m.box("frit", 8.700, y + .003, -1.257, .034, .004, .042, .001)
    m.box("switch_white", 8.703, y + .009, -1.257, .006, .012, .030, .002, 3, .3)
    for z, k in ((-1.255, "red"), (-1.205, "frit")):
        m.rod("inox", (8.656, y, z), (8.656, y + .005, z), .0150, 28)
        m.rod(k, (8.656, y + .005, z), (8.656, y + .010, z), .0115, 28)
    m.rod("rubber", (8.700, y, -1.115), (8.700, y + .004, -1.115), .024, 32, .021)
    m.rod("switch_white", (8.700, y + .004, -1.115), (8.700, y + .013, -1.115), .0165, 32, .0155)
    tag(8.668, -1.118, .070, .016, (490, 850, 330, 76))
    # Right-hand side: reverser gate is a separate node.
    m.rod("rubber", (8.560, y, -.690), (8.560, y + .003, -.690), .030, 32, .027)
    m.rod("inox", (8.560, y + .001, -.690), (8.560, y + .008, -.690), .0215, 32)
    m.rod("red", (8.560, y + .008, -.690), (8.560, y + .013, -.690), .0185, 32)
    tag(8.558, -.630, .070, .017, (830, 850, 360, 88), .30)
    tag(8.592, -.820, .056, .015, (1200, 850, 300, 80))
    tag(8.587, -.763, .056, .017, (1510, 850, 220, 67))
    m.box("rubber", 8.533, TOP - .010, -.795, .045, .040, .064, .014, 5, .5)
    m.box("bezel", 8.520, TOP - .012, -.795, .026, .030, .052, .010, 5, .5)
    # Keys on the apron.
    c = B.at(.10, 0) - B.f * .252 - V(UP) * .125
    m.rod("inox", c + B.f * .004, c - B.f * .005, .017, 28)
    m.rod("frit", c - B.f * .005, c - B.f * .006, .006, 16)
    d = B.at(.15, 0) - B.f * .17 - V(UP) * .29
    ends = [d + B.a * p + V(UP) * q for p, q in ((-.115, -.075), (.115, -.075), (.115, .075), (-.115, .075))]
    m.solid("bezel", [p + B.f * .01 for p in ends], ends)
    for p in (-.06, .045):
        q = d + B.a * p
        m.rod("rubber", q, q - B.f * .012, .017, 24)
        m.rod("rubber", q - B.f * .012, q - B.f * .034, .009, 20, .013)


CX, CZ, CY, R = 8.690, -.957, TOP - .135, .170


def drum(m):
    """Two curved scale plates of the controller running over the edge of the desk, with the slot between them."""
    angles = [.735 - i * (.735 + 1.62) / 28 for i in range(29)]

    def line(r, z):
        return [V((CX + r * sin(t), CY + r * cos(t), z)) for t in angles]

    for d, column in ((-.058, 1660), (.058, 1800)):
        a, b = CZ + d - .031, CZ + d + .031

        def uv(i, side, column=column):
            return ((column + 2 + 126 * side) / 2048, 1 - (ATLAS + 2 + 836 * i / 28) / 2048)

        m.strip("decals", line(R, a), line(R, b), uv)
        m.strip("bezel", line(R - .02, a), line(R, a))
        m.strip("bezel", line(R, b), line(R - .02, b))
    m.strip("frit", line(R - .008, CZ - .030), line(R - .008, CZ + .030))
    for z in (CZ - .092, CZ + .092):
        m.face("desk", [V((CX, CY, z)), *[V((p.x, p.y, z)) for p in line(R - .004, z)]])
    m.strip("desk", line(R - .004, CZ - .092), line(R - .004, CZ - .088))
    m.strip("desk", line(R - .004, CZ + .088), line(R - .004, CZ + .092))


def controller():
    """One-handle controller: grey steel stem out of the drum, black T grip. Rests in the coasting notch."""
    p = (CX, CY, CZ)
    t = -.10
    out, along = V((sin(t), cos(t), 0)), V((cos(t), -sin(t), 0))
    c = V(p)
    m = Batch()
    def bar(k, r0, r1, w0, w1, d, lift=0):
        a, b = [[c + out * r + along * (s * d / 2 + lift) + V((0, 0, q * w / 2)) for s, q in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for r, w in ((r0, w0), (r1, w1))]
        m.solid(k, a, b)
    bar("lever", R - .06, R + .035, .040, .040, .040)
    bar("lever", R + .035, R + .060, .040, .062, .040)
    bar("lever", R + .060, R + .172, .062, .062, .036)
    g = c + out * (R + .165)
    ring = [(.024 * cos(a), .024 * sin(a)) for a in (i * pi / 14 for i in range(28))]
    ring = [(max(-.017, x), y) for x, y in ring]
    ends = []
    for z, k in ((-.142, .82), (-.136, 1), (-.031, 1)):
        ends.append([g + along * (x * k) + out * (y * k) + V((0, 0, z)) for x, y in ring])
    for s in (1, -1):
        rows = [[V((q.x, q.y, CZ + s * (q.z - CZ))) for q in row] for row in ends]
        if s < 0:
            rows = [row[::-1] for row in rows]
        for a, b in zip(rows, rows[1:]):
            m.join("grip_black", a, b)
        m.face("grip_black", rows[0][::-1])
        m.face("grip_black", rows[-1])
    settle(m, "cab_master_controller", p, axis="Z")
    r = Batch()
    q = V((8.660, TOP, -.655))
    d, w = V((cos(.12), 0, sin(.12))), V((-sin(.12), 0, cos(.12)))
    plate = [q + d * a + w * b for a, b in ((-.068, -.045), (.072, -.045), (.072, .045), (-.068, .045))]
    r.solid("bezel", plate, [v + V((0, .003, 0)) for v in plate])
    r.plate(q + V((0, .0036, 0)), w, .086, .134, (1240, ATLAS + 420, 330, 420), d, 1, "decals")
    settle(r, "cab_reverser_gate")
    r = Batch()
    f = q + w * .012
    r.rod("inox", f - V((0, .02, 0)), f + V((-.010, .052, 0)), .0085, 18)
    r.rod("rubber", f + V((-.004, .018, 0)), f + V((-.009, .046, 0)), .0110, 20)
    r.lathe("grip_black", f + V((-.010, .046, 0)), (-.12, 1, 0), [(.0, .008), (.004, .0165), (.012, .0235), (.022, .0258), (.032, .0238), (.041, .0165), (.046, .006)], 28)
    settle(r, "cab_reverser", tuple(f), axis="Z")


def front_lining(m, car):
    """Inside of the front: wood sheet with bright frames round the windscreens and the gangway door."""
    n, back = car["nose"], -.050
    plan = Plan(n["plan"])

    def flat(points):
        return corners([(plan.u(z), y, r) for z, y, r in points])

    window = offset(flat(n["window"]["outline"]), -.030)
    d = n["door"]
    for s in BOTH:
        half = flat([(s * a, y, 0) for a, y in ((0, 3.14), (0, 3.45), (.90, 3.45), (1.262, 3.10), (1.262, FLOOR), (d["half"] + .012, FLOOR), (d["half"] + .012, 3.14))])
        hole = window if s > 0 else mirrored(window)
        fill(m, "wood", plan, half if s < 0 else half[::-1], [hole], .06, back)
        reveal(m, "rubber", plan, hole, -.012, back)
        ring_a, ring_b = offset(hole, .022), hole
        m.join("inox", [plan.place(u, y, back - .005) for u, y in ring_a], [plan.place(u, y, back - .005) for u, y in ring_b])
        m.join("inox", [plan.place(u, y, back) for u, y in ring_a], [plan.place(u, y, back - .005) for u, y in ring_a])
        m.box("inox", 9.140, (FLOOR + 3.14) / 2, s * (d["half"] + .020), .075, 3.14 - FLOOR, .020, .003)
    m.box("inox", 9.140, 3.14, 0, .075, .020, d["half"] * 2 + .06, .003)
    # Inside of the emergency door with its own window frame.
    w, h, y, shift = d["window"]
    leaf = corners([(q * (d["half"] - .006), v, .01) for q, v in ((-1, d["y0"]), (1, d["y0"]))] + [(q * (d["half"] - .006), 3.12, .01) for q in (1, -1)])
    pane = corners([(shift + q * (w / 2 - .034), y + v * (h / 2 - .034), .055) for q, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    fill(m, "wood_dark", plan, leaf, [pane], .08, -.058)
    for u, v in (((0, -.058), (0, -.064)), ((0, -.064), (.026, -.064)), ((.026, -.064), (.026, -.058))):
        m.join("inox", [plan.place(*q, v[1]) for q in offset(pane, v[0])], [plan.place(*q, u[1]) for q in offset(pane, u[0])])


def wall_gear(m, car):
    """Left wall between the crew door and the windscreen: gauges, number plate, blind switch, bell."""
    z = -WALL + .012

    def tile(k, x, y, w, h, d):
        m.box(k, x, y, z + d / 2, w, h, d, .006, 3)

    def tag(x, y, w, h, rect, d):
        a, b, c, e = rect
        m.plate((x, y, z + d + .0012), (1, 0, 0), w, h, (a, ATLAS + b, c, e), UP, 1, "decals")

    tile("bezel", 8.700, 2.560, .150, .330, .075)
    for y in (2.640, 2.490):
        c = V((8.700, y, z + .075))
        m.lathe("rubber", c, (0, 0, 1), [(0, .064), (.012, .064), (.014, .058), (.006, .056)], 36)
        ring = [(cos(i * pi / 24), sin(i * pi / 24)) for i in range(48)]
        x0, y0, w = 1240, 0, 400
        m.face("decals", [c + V((.055 * a, .055 * b, .0075)) for a, b in ring], [((x0 + w / 2 + a * w * .49) / 2048, 1 - (ATLAS + y0 + w / 2 - b * w * .49) / 2048) for a, b in ring])
        m.rod("frit", c + V((0, 0, .010)), c + V((-.034, .022, .010)), .0011, 8)
        m.rod("frit", c + V((0, 0, .008)), c + V((0, 0, .013)), .007, 16)
    tag(8.700, 2.412, .070, .010, (350, 640, 280, 40), .075)
    tile("switch_white", 8.735, 2.345, .096, .042, .003)
    tag(8.735, 2.345, .092, .038, (660, 600 if car["number"][1] == "3" else 690, 340, 84), .003)
    tile("bezel", 8.630, 2.335, .060, .062, .012)
    m.rod("rubber", (8.630, 2.335, z + .012), (8.630, 2.335, z + .030), .012, 20)
    tile("bezel", 8.655, 2.235, .125, .092, .022)
    m.rod("inox", (8.622, 2.235, z + .022), (8.622, 2.235, z + .040), .006, 16)
    for x in (8.662, 8.692):
        tile("frit", x, 2.238, .024, .026, .028)
    m.lathe("bell", (8.655, 2.120, z), (0, 0, 1), [(0, .046), (.010, .046), (.014, .040), (.026, .036), (.030, .029), (.042, .025), (.046, .016), (.056, .012), (.060, .004)], 36)
    # Telephone handset with its cord beside the gauges.
    m.box("switch_white", 8.795, 2.690, z + .045, .052, .190, .042, .014, 5)
    m.box("bezel", 8.795, 2.560, z + .025, .060, .300, .030, .006, 3)
    m.tube("switch_white", [(8.795 + .008 * cos(t * .9), 2.600 - .10 * sin(t / 90 * pi), z + .060 + .05 * sin(t / 90 * pi) + .008 * sin(t * .9)) for t in range(91)], .0032, 6)


def driver_seat(x=8.06, z=-.86):
    m = Batch()
    m.box("cast", x, FLOOR + .012, z, .36, .024, .34, .010, 3)
    m.rod("graphite", (x, FLOOR + .02, z), (x, FLOOR + .36, z), .052, 28)
    m.box("graphite", x, FLOOR + .375, z, .34, .035, .34, .010, 3)
    m.box("velour", x + .01, FLOOR + .440, z, .43, .10, .43, .045, 7, .03)
    m.box("velour", x - .205, FLOOR + .700, z, .085, .42, .42, .036, 7, .13)
    m.box("graphite", x - .252, FLOOR + .690, z, .016, .36, .34, .008, 3, .13)
    m.rod("cast", (x + .06, FLOOR + .37, z + .20), (x + .16, FLOOR + .36, z + .23), .007, 10)
    m.emit("cab_seat")


def partition(car):
    """Wall behind the driver: wood towards the passengers, two large windows, brown door in the middle."""
    spec = car["cab"]["partition"]
    px, half, top = spec["x"], spec["door"], spec["top"]
    (wz0, wz1), (wy0, wy1) = spec["window"]
    m, faces = Batch(), ((px - .022, spec.get("saloon", "wood")), (px + .022, "wood"))
    ceiling = 3.46
    for s in BOTH:
        for a, b, c, d in ((half, wz0, FLOOR, 3.24), (wz1, 1.266, FLOOR, 3.24), (wz0, wz1, FLOOR, wy0), (wz0, wz1, wy1, 3.24)):
            for x, k in faces:
                m.box(k, x, (c + d) / 2, s * (a + b) / 2, .042, d - c, b - a, 0)
        # Above the windows the wall follows the underside of the roof.
        for x, k in faces:
            head = [(half, 3.24), (1.264, 3.24), (1.228, 3.31), (1.070, 3.415), (.95, ceiling), (half, ceiling)]
            m.solid(k, *[[(x + q, y, s * z) for z, y in head] for q in (-.021, .021)])
        zc, yc, w, h = s * (wz0 + wz1) / 2, (wy0 + wy1) / 2, wz1 - wz0, wy1 - wy0
        for side in BOTH:
            x = px + side * .044
            a, b, c = loop(w + .05, h + .05, .085), loop(w - .012, h - .012, .065), loop(w - .012, h - .012, .065)
            la, lb = [V((x, yc + q, zc + p)) for p, q in a], [V((x + side * .008, yc + q, zc + p)) for p, q in a]
            lc, ld = [V((x + side * .008, yc + q, zc + p)) for p, q in b], [V((px, yc + q, zc + p)) for p, q in c]
            for i, j in ((la, lb), (lb, lc), (lc, ld)):
                m.join("inox", i, j)
        # Corners of the cut-out behind the rounded frame.
        for a in BOTH:
            for b in BOTH:
                m.box("rubber", px, yc + b * (h / 2 - .012), zc + a * (w / 2 - .012), .05, .024, .024)
        g = loop(w - .012, h - .012, .065)
        m.face("cab_glass", [V((px, yc + q, zc + p)) for p, q in g])
        # Rail and removable panel below the window on the passenger side.
        m.rod("chrome", (px - .070, wy0 - .070, s * (wz0 - .02)), (px - .070, wy0 - .070, s * (wz1 + .03)), .0085, 14)
        for q in (wz0 + .02, wz1 - .02):
            m.rod("chrome", (px - .070, wy0 - .070, s * q), (px - .040, wy0 - .070, s * q), .006, 10)
        for q in (wz0 - .06, wz1):
            m.box("inox", px - .044, 1.52, s * q, .004, .50, .012, .001)
        # Door posts.
        m.box("inox", px, (FLOOR + top) / 2, s * (half + .012), .100, top - FLOOR, .026, .004)
    for x, k in faces:
        m.box(k, x, (top + ceiling) / 2, 0, .042, ceiling - top, half * 2, 0)
    m.box("inox", px, top + .012, 0, .100, .026, half * 2 + .05, .004)
    for s in BOTH:
        m.box("skirting", px - .046, FLOOR + .05, s * (half + 1.268) / 2, .004, .10, 1.268 - half - .03, .001)
    m.emit("cab_partition")
    d = Batch()
    w, lo, hi = half - .004, 2.02, 2.90
    glass = .235
    for x, k in ((px - .012, "wood_dark"), (px + .012, "wood_dark")):
        for a, b, c, e in ((FLOOR + .01, lo, -w, w), (hi, top - .004, -w, w), (lo, hi, -w, -glass), (lo, hi, glass, w)):
            d.box(k, x, (a + b) / 2, (c + e) / 2, .023, b - a, e - c, 0)
    for side in BOTH:
        x = px + side * .024
        a, b = loop(glass * 2 + .05, hi - lo + .05, .07), loop(glass * 2 - .01, hi - lo - .01, .045)
        yc = (lo + hi) / 2
        for i, j in zip(*[[[V((x + side * t, yc + q, p)) for p, q in ring] for ring, t in rows] for rows in (((a, 0), (a, .006), (b, .006)), ((a, .006), (b, .006), (b, -.02)))]):
            d.join("inox", i, j)
        d.rod("inox", (x, 2.0 - .09, w - .06), (x + side * .045, 2.0 - .09, w - .06), .010, 16)
        d.rod("inox", (x + side * .045, 2.0 - .09, w - .06), (x + side * .045, 2.0 - .09, w - .17), .009, 16)
    d.face("cab_glass", [V((px, (lo + hi) / 2 + q, p)) for p, q in loop(glass * 2 - .01, hi - lo - .01, .045)])
    d.emit("cab_partition_door", (px, FLOOR, -half), hinge="Y")


def linings(car):
    """Floor, ceiling, windscreen header with sun visors, door posts, conductor's side."""
    m = Batch()
    px = car["cab"]["partition"]["x"]
    floor = [(px, -1.27), (8.90, -1.27)] + [(x - .045, z) for z, x in ((-q[0], q[1]) for q in car["nose"]["plan"][::-1] if q[0] < 1.27)] + [(x - .045, z) for z, x in car["nose"]["plan"][1:] if z < 1.27] + [(8.90, 1.27), (px, 1.27)]
    m.solid("cabfloor", *[[(x, y, z) for x, z in floor] for y in (FLOOR - .010, FLOOR)])
    m.box("ivory", (px + 8.70) / 2, 3.455, 0, 8.70 - px, .02, 1.9, .004)
    m.box("lamp", 8.20, 3.440, 0, .60, .014, .12, .005, 3)
    for s in BOTH:
        # Header over the windscreen: dark board, bright rail, visor wire.
        m.box("frit", 8.985, 3.02, s * .800, .010, .400, .69, .002)
        m.box("alloy", 8.965, 2.815, s * .80, .022, .018, .69, .005, 3)
        for z in (.640, .930):
            m.rod("inox", (8.960, 2.795, s * z), (8.960, 2.795, s * (z + .055)), .010, 14)
        m.tube("inox", [tuple(p) for p in rounded([(8.960, 2.795, s * .72), (8.950, 2.735, s * .72), (8.950, 2.735, s * .90), (8.960, 2.795, s * .90)], .018, 5)], .0032, 8)
        # Wood wall ahead of the crew door.
        m.box("wood", 8.690, 2.24, s * (WALL + .002), .40, 2.18, .006, .001)
        for x in (7.972, 8.492):
            m.box("inox", x, 2.07, s * (WALL - .004), .030, 1.86, .022, .004)
        m.box("inox", 8.232, 3.005, s * (WALL - .004), .55, .030, .022, .004)
    # Intercom strip on the post beside the gangway door and stickers on the driver's screen.
    m.box("frit", 9.100, 2.62, -.405, .030, .46, .034, .004)
    m.plate((9.026, 2.262, -1.060), V((.32, 0, .95)).normalized(), .115, .066, (1740, ATLAS + 850, 230, 132), UP, 1, "decals")
    # Conductor's side: shallow cupboard with the door switches, folded seat.
    m.box("wood", 8.905, 1.545, .815, .15, .77, .67, .006)
    m.box("desk", 8.875, 1.945, .815, .22, .035, .69, .012, 4)
    m.box("bezel", 8.70, 2.36, WALL - .030, .13, .42, .050, .008, 3)
    for y, k in ((2.50, "switch_white"), (2.42, "red"), (2.34, "bezel")):
        m.rod("inox", (8.70, y, WALL - .055), (8.70, y, WALL - .061), .020, 24)
        m.rod(k, (8.70, y, WALL - .061), (8.70, y, WALL - .072), .015, 24)
    m.box("velour", px + .11, FLOOR + .62, .98, .06, .40, .40, .022, 5)
    m.box("wood", px + .10, 2.18, -1.12, .12, 2.04, .28, .006)
    m.box("bezel", px + .163, 2.62, -1.12, .006, .46, .22, .002)
    for i in range(4):
        for j in range(3):
            m.box("frit", px + .169, 2.48 + i * .09, -1.18 + j * .06, .010, .040, .028, .003)
    m.box("red", px + .10, FLOOR + .24, .56, .11, .40, .11, .045, 6)
    m.rod("rubber", (px + .10, FLOOR + .44, .56), (px + .10, FLOOR + .52, .56), .018, 14)
    front_lining(m, car)
    wall_gear(m, car)
    m.emit("cab_interior")


def build(car):
    with plain():
        m = Batch()
        for part in (binnacle, worktop, monitor, indicators, dials, ats, watch, staff, desktop, drum):
            part(m)
        settle(m, "cab_partition_desk_seat")
        controller()
        driver_seat()
        partition(car)
        linings(car)

