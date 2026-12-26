"""Double-deck trailer: flat ends over the bogies, two decks between them, stairs at both ends.

car["deck"] holds every dimension; heights are above rail top. The ends reuse body.py, doors.py
and the moulded kit. Side coordinates are those of a 2.95 m body, brought in by deck["inset"].

Optional keys: finish (materials by part), labels (atlas rectangles), screen (size of the saloon displays),
skirt.end (wheel-arch wings), cover.duct "full", posts, vents, seat.cloth, and for each end pocket (sliding
door between vestibule and saloon) and room.
"""
from contextlib import nullcontext

import kit
import body
import doors
import saloon_moulded
from kit import BOTH, SIDES, UP, Batch, V, cos, pi, rounded, sin, spline

FLOOR = 1.13
WALL = 1.365  # inner face of the side lining
FINISH = {"side": "dull", "skirt": "dull", "dado": "wood", "lower": "carpet", "upper": "carpet", "end": "carpet"}
LABELS = {"seatBack": [416, 1536, 512, 256], "seatSide": [160, 1792, 768, 256], "alarm": [0, 1024, 1024, 256], "panel": [160, 1792, 768, 256],
          "wall": [160, 1792, 768, 256], "mark": [160, 1536, 256, 256], "door": [160, 1792, 768, 256], "washroom": [1024, 1792, 1024, 256]}


def finish(deck, part):
    return deck.get("finish", {}).get(part, FINISH[part])


def label(deck, part):
    return deck.get("labels", {}).get(part, LABELS[part])


class Curve:
    """Smooth (y, z) section addressed by arc length, with an inward offset."""

    def __init__(self, points, steps=8):
        self.p = [(q[0], q[1]) for q in spline([(y, z, 0) for y, z in points], steps)]
        self.a = [0]
        for (y, z), (v, w) in zip(self.p, self.p[1:]):
            self.a.append(self.a[-1] + ((v - y) ** 2 + (w - z) ** 2) ** .5)
        self.length = self.a[-1]

    def at(self, a, depth=0.0):
        i = next((j for j in range(1, len(self.a)) if self.a[j] >= a), len(self.a) - 1)
        t = (a - self.a[i - 1]) / (self.a[i] - self.a[i - 1])
        (y, z), (v, w) = self.p[i - 1], self.p[i]
        lo, hi = self.p[max(0, i - 2)], self.p[min(len(self.p) - 1, i + 1)]
        dy, dz = hi[0] - lo[0], hi[1] - lo[1]
        n = (dy * dy + dz * dz) ** .5
        return y + (v - y) * t + dz / n * depth, z + (w - z) * t - dy / n * depth

    def arc(self, y):
        i = next(j for j in range(1, len(self.p)) if self.p[j][0] >= y)
        (a, _), (b, _) = self.p[i - 1], self.p[i]
        return self.a[i - 1] + (self.a[i] - self.a[i - 1]) * (y - a) / (b - a)


def loop(w, h, r, n=6, side=8):
    """Rounded rectangle (u, v) whose upright edges are subdivided to follow the curved side."""
    out = []
    for i, (sx, sy) in enumerate(((1, 1), (-1, 1), (-1, -1), (1, -1))):
        out += [(sx * (w / 2 - r) + r * cos(t), sy * (h / 2 - r) + r * sin(t), i)
                for t in ((i + j / n) * pi / 2 for j in range(n + 1))]
        if i in (1, 3):
            y0 = h / 2 - r
            out += [(sx * w / 2, (y0 - 2 * y0 * j / side) * (1 if i == 1 else -1), -1) for j in range(1, side)]
    return out


def curved_side(m, glass, deck, s, side):
    """Upper side wall: outer sheet, lining and glazing all follow the same section."""
    spec = deck["side"]
    curve = Curve(spec["curve"])
    a0, a1 = curve.arc(spec["window"]["y0"]), curve.arc(spec["window"]["y1"])
    mid, h, r = (a0 + a1) / 2, a1 - a0, spec["window"]["r"]
    depth, start = spec["depth"], len(m.faces)
    panes = [p for p in spec["panes"] if side in p.get("sides", "LR")]

    def P(x, a, d):
        y, z = curve.at(min(max(a, 0), curve.length), d)
        return x, y, s * z

    def grid(k, x0, x1, lo, hi, d, n):
        rows = [lo + (hi - lo) * i / n for i in range(n + 1)]
        m.strip(k, [P(x0, a, d) for a in rows], [P(x1, a, d) for a in rows])

    for k, d in ((finish(deck, "side"), 0), ("ivory", depth)):
        edge = deck["from"]
        for p in sorted(panes, key=lambda p: p["x"]):
            l, q = p["x"] - p["w"] / 2, p["x"] + p["w"] / 2
            grid(k, edge, l, 0, curve.length, d, 18)
            grid(k, l, q, 0, a0, d, 2)
            grid(k, l, q, a1, curve.length, d, 5)
            ring = loop(p["w"], h, r)
            for (u, v, c), (u2, v2, c2) in zip(ring, ring[1:]):
                if c == c2 and c >= 0:
                    corner = P(p["x"] + (p["w"] / 2 if u > 0 else -p["w"] / 2), mid + (h / 2 if v > 0 else -h / 2), d)
                    m.face(k, [P(p["x"] + u, mid + v, d), P(p["x"] + u2, mid + v2, d), corner])
            edge = q
        grid(k, edge, deck["to"], 0, curve.length, d, 18)
    m.face_out(start, s)
    for p in panes:
        x, w = p["x"], p["w"]

        def ring(g, d):
            return [P(x + u, mid + v, d) for u, v, _ in loop(w - g, h - g, r - g / 2)]
        a, b, c = ring(0, 0), ring(.046, .007), ring(.078, .007)
        glass.join("rubber", a, b)
        glass.join("inox", ring(.010, -.001), ring(.020, -.002))
        glass.join("frit", b, c)
        glass.join("ivory", b, ring(.030, depth - .02))
        glass.join("ivory", ring(.030, depth - .02), ring(-.012, depth + .006))
        glass.join("ivory", ring(-.012, depth + .006), ring(-.05, depth + .006))
        glass.join("ivory", ring(-.05, depth + .006), ring(-.066, depth))
        # Glass in slices, so that it bends with the sheet.
        gw, gh, gr = w - .078, h - .078, r - .039
        vs = [-gh / 2 + gr * (1 - cos(i * pi / 12)) for i in range(7)]
        vs += [-gh / 2 + gr + (gh - 2 * gr) * i / 8 for i in range(1, 8)] + [-v for v in vs[::-1]]
        half = [gw / 2 - gr + max(0, gr ** 2 - max(0, abs(v) - gh / 2 + gr) ** 2) ** .5 for v in vs]
        glass.strip(spec.get("tint", "train_glass"), [P(x - q, mid + v, .007) for v, q in zip(vs, half)],
                    [P(x + q, mid + v, .007) for v, q in zip(vs, half)])
        if p.get("mullion"):
            rows = [mid - h / 2 + .02 + (h - .04) * i / 8 for i in range(9)]
            for d, k in ((-.002, "frit"), (.018, "frit")):
                glass.strip(k, [P(x - .013, v, d) for v in rows], [P(x + .013, v, d) for v in rows])
    return curve


def joints(m, car, deck, curve, s):
    """End plates closing the step between the curved deck side and the lower end roof."""
    body = car["body"]
    outline = [(2.60, 1.467), (body["wall"][1], 1.467)] + [tuple(p) for p in body["eave"]]
    crown = body["crown"]

    def roof(y):
        for (a, b), (c, e) in zip(outline, outline[1:]):
            if a <= y <= c:
                return b + (e - b) * (y - a) / (c - a)
        return crown["half"] * max(0, (crown["y"] - y) / crown["drop"]) ** .5
    if not deck["side"].get("jointFrom"):
        return  # one section from end to end
    low, top = deck["side"]["jointFrom"], curve.p[-1][0]  # clear of the door pockets
    rows = []
    for i in range(33):
        y = low + (top - low) * i / 32
        a, b = curve.at(curve.arc(y))[1], roof(y)
        rows.append((y, min(a, b) - .08, max(a, b) - .001))
    for x, d in ((deck["from"], 1), (deck["to"], -1)):
        for u in (x + d * .001, x + d * .022):  # the wall lining reaches 20 mm past the joint
            m.strip("dull", *[[(u, r[0], s * r[k]) for r in rows] for k in (1, 2)])


def interior(deck, curve):
    """Upper saloon section from the lining up to the centre line, as (y, z)."""
    n = 14
    side = [curve.at(curve.length * i / n, deck["side"]["depth"]) for i in range(n + 1)]
    return side, [side[-1]] + [tuple(p) for p in deck["ceiling"]["upper"]]


def limit(section, y):
    """Half width available at height y."""
    if y <= section[0][0]:
        return WALL
    for (a, b), (c, d) in zip(section, section[1:]):
        if c >= y > a:
            return b + (d - b) * (y - a) / (c - a)
    return 0


def cover(m, deck):
    """Ribbed cowling over the upper deck, carried on between the two roof units."""
    spec = deck["cover"]
    curve = Curve(spec["curve"], 10)
    n, half = spec["ribs"], []
    for i in range(n):
        for t, d in ((.12, 0), (.28, -.011), (.72, -.011), (.88, 0)):
            half.append(curve.at(curve.length * (i + t) / n, d))
    pts = [curve.at(0)] + half + [(y, -z) for y, z in half[::-1]] + [(curve.at(0)[0], -curve.at(0)[1])]
    m.strip("roof", *[[(x, y, z) for y, z in pts] for x in (spec["from"], spec["to"])])
    for x in (spec["from"], spec["to"]):
        m.face("roof", [(x, y, z) for y, z in pts] + [(x, 3.42, -1.1), (x, 3.42, 1.1)])
    y, z = curve.at(0)
    top = Curve(deck["side"]["curve"]).p[-1]
    for s in BOTH:
        a, b = deck["from"], deck["to"]
        m.strip("seam", *[[(x, top[0], s * top[1]), (x, top[0] + .008, s * (top[1] - .012)), (x, y, s * z)] for x in (a, b)])
        for x0, x1 in deck["cover"]["ducts"] if spec.get("duct") != "full" else []:
            m.box("hvac", (x0 + x1) / 2, 3.66, s * .40, x1 - x0, .30, .62, .03, 3)
            m.box("seam", (x0 + x1) / 2, 3.60, s * .715, x1 - x0 - .08, .012, .01, .002)


    if spec.get("duct") == "full":
        # Smooth hood of the same section between cowling and roof unit, two slots low on each side.
        hood = [curve.at(curve.length * i / 24, .010) for i in range(25)]
        ring = hood + [(y, -z) for y, z in hood[-2::-1]]
        for x0, x1 in spec["ducts"]:
            m.solid("hvac", *[[(x, y, z) for y, z in ring] for x in (x0, x1)])
            a = curve.length * .10
            (y0, z0), (y1, z1) = curve.at(a - .02, .0085), curve.at(a + .02, .0085)
            for s in BOTH:
                for u in (x0 + (x1 - x0) * .27, x0 + (x1 - x0) * .73):
                    m.face("rubber", [(u - .07, y0, s * z0), (u + .07, y0, s * z0), (u + .07, y1, s * z1), (u - .07, y1, s * z1)])


def winged_well(m, deck):
    """Low floor tub in painted side sheets that run on past its end plates as wheel-arch wings."""
    k = deck["skirt"]
    low, top, foot, mat = k["low"], k["top"], k["foot"], finish(deck, "skirt")
    edge = spline([(x, y, 0) for x, y in k["end"]], 4)
    reach = k["end"][-1][0]

    def side(y):
        return foot + (k["head"] - foot) * (y - low) / (top - low)
    for s in BOTH:
        for d, z in ((0, 0), (1, .022)):
            for a, b in zip(edge, edge[1:]):
                m.face(mat if not d else "graphite", [(-a[0], a[1], s * (side(a[1]) - z)), (a[0], a[1], s * (side(a[1]) - z)),
                                                      (b[0], b[1], s * (side(b[1]) - z)), (-b[0], b[1], s * (side(b[1]) - z))])
        for e in BOTH:
            m.strip(mat, *[[(e * a[0], a[1], s * (side(a[1]) - z)) for a in edge] for z in (0, .022)])
        m.box("seam", 0, top + .004, s * (k["head"] - .010), 2 * k["end"][0][0], .012, .05)
        m.box("ivory", 0, (deck["floor"]["lower"] + 1.10) / 2, s * 1.385, 2 * reach - .10, 1.14 - deck["floor"]["lower"], .04)
        m.rod(mat, (-reach, low + .012, s * (foot - .014)), (reach, low + .012, s * (foot - .014)), .014, 12)
    for e in BOTH:
        m.face("skirt", [(e * reach, y, z) for y, z in ((low, -foot), (low, foot), (top, k["head"]), (top, -k["head"]))])
        for s in BOTH:
            m.box("seam", e * (reach + .002), .60, s * .95, .004, .34, .26, .001)
            m.box("skirt", e * (reach + .004), .60, s * .95, .004, .325, .245, .001)
    m.face("skirt", [(-reach, low, -foot), (reach, low, -foot), (reach, low, foot), (-reach, low, foot)])


def well(m, deck):
    """Low floor tub between the bogies: stainless sides leaning inwards, rounded ends."""
    k = deck["skirt"]
    if k.get("end"):
        return winged_well(m, deck)
    a, b, low, top = k["from"], k["to"], k["low"], k["top"]
    foot, r = k["foot"], k["r"]

    def side(y):
        """Stainless sheet leaning in towards the rail."""
        return foot + (1.4675 - foot) * min(1, (y - low) / (top - .03 - low))
    # Lower corners of the side elevation are rounded off; the end plates follow the same arc.
    arc = [(r - r * cos(i * pi / 24), low + r - r * sin(i * pi / 24)) for i in range(13)]
    edge = [(0, top), (0, (top + low + r) / 2)] + arc
    shape, sheet_k, turn = k.get("shape"), k.get("material", "dull"), low + r
    if shape:
        # Freely drawn end of the side elevation, [inset, y] from the straight part down to the rail side.
        arc = [(q.x, q.y) for q in rounded([(u, y, 0) for u, y in shape], k.get("shapeR", .08), 6)]
        edge, r, turn = [(shape[0][0], top)] + arc, arc[-1][0], arc[0][1]
    left, right = [(a + u, y) for u, y in edge], [(b - u, y) for u, y in edge]
    for s in BOTH:
        start = len(m.faces)
        inset = edge[0][0]
        for y0, y1 in ((top, top - .03), (top - .03, turn)):
            m.strip(sheet_k, *[[(x, y, s * side(y)) for y in (y0, y1)] for x in (a + inset, b - inset)])
        for (u0, y0), (u1, y1) in zip(arc, arc[1:]):
            m.face(sheet_k, [(a + u0, y0, s * side(y0)), (b - u0, y0, s * side(y0)), (b - u1, y1, s * side(y1)), (a + u1, y1, s * side(y1))])
        m.face_out(start, s)
        m.box("seam", (a + b) / 2, top - .031, s * 1.4676, b - a, .004, .002)
        for i in range(1, 5):
            x = a + (b - a) * i / 5
            m.tube("seam", [(x, top - .03, s * 1.4675), (x, low + .01, s * side(low + .01))], .0014, 5)
        m.rod("cast", (a + r, low, s * foot), (b - r, low, s * foot), .008, 10)
    for pts in (left, right):
        m.strip("skirt", *[[(x, y, s * side(y)) for x, y in pts] for s in BOTH])
    m.face("skirt", [(a + r, low, -foot), (b - r, low, -foot), (b - r, low, foot), (a + r, low, foot)])
    # Recessed step panel on each upright end plate.
    for x, d in () if shape else ((a, -1), (b, 1)):
        for s in BOTH:
            m.box("seam", x + d * .002, .64, s * 1.16, .004, .30, .20, .001)
            m.box("skirt", x + d * .004, .64, s * 1.16, .004, .285, .185, .001)
    for s in BOTH:
        # Lower saloon side below the ordinary lining.
        y0 = deck["floor"]["lower"] - .02
        m.box("ivory", (a + b) / 2, (y0 + 1.12) / 2, s * 1.385, b - a - (2 * r if shape else .12), 1.12 - y0, .04)


def flat(m, k, x0, x1, z0, z1, y):
    m.face(k, [(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], [(x0, z1), (x1, z1), (x1, z0), (x0, z0)] and
           [(x * kit.OPTIONS.get(k, {}).get("uvScale", 1), z * kit.OPTIONS.get(k, {}).get("uvScale", 1))
            for x, z in ((x0, z1), (x1, z1), (x1, z0), (x0, z0))])


def sheet(m, k, x, t, pts):
    """Wall panel of thickness t across the car from a (y, z) polygon."""
    if k in kit.TEX:
        q = kit.OPTIONS.get(k, {}).get("uvScale", 1)
        for u in (x - t / 2, x + t / 2):
            m.face(k, [(u, y, z) for y, z in pts], [(z * q, y * q) for y, z in pts])
        m.join(k, *[[(u, y, z) for y, z in pts] for u in (x - t / 2, x + t / 2)])
    else:
        m.solid(k, *[[(u, y, z) for y, z in pts] for u in (x - t / 2, x + t / 2)])


def upholster(m, k, profile, z0, z1, x, y, uv=2.0, n=7, dish=.012, taper=0.0, wing=0.0, shoulder=0.0):
    """Cushion swept across one seat place. profile is (dx, dy, dish weight). shoulder rounds the upper corners."""
    crown = max(p[1] for p in profile) + .001
    rows, length = [], [0]
    for a, b in zip(profile, profile[1:]):
        length.append(length[-1] + ((b[0] - a[0]) ** 2 + (b[1] - a[1]) ** 2) ** .5)
    for i in range(n + 1):
        t = 2 * i / n - 1
        dip, edge = 1 - t ** 4, abs(t) ** 12
        row = []
        for u, v, w in profile:
            up = max(0, min(1, (v - .75) / .40))
            half = (z1 - z0) / 2 - taper * up
            if shoulder and v > crown - shoulder:
                half -= shoulder - (shoulder ** 2 - (v - crown + shoulder) ** 2) ** .5
            fwd = wing * abs(t) ** 8 * (w > 0) * max(0, 1 - abs(v - 1.0) / .17)
            row.append((x + u - (dish * dip + .012 * edge) * w * (v > .45) + fwd,
                        y + v - (dish * dip + .012 * edge) * w * (v <= .45), (z0 + z1) / 2 + half * t))
        rows.append(row)
    for i in range(n):
        for j in range(len(profile) - 1):
            quad = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            m.face(k, [rows[a][b] for a, b in quad], [(rows[a][b][2] * uv, length[b] * uv) for a, b in quad])
    for row in (rows[0], rows[-1]):
        m.face(k, row, [(p[0] * uv, p[1] * uv) for p in row])


CUSHION = [(-.20, .30, 0), (.20, .30, 0), (.262, .33, 0), (.282, .375, 0), (.268, .418, .3), (.20, .438, 1), (.06, .432, 1), (-.10, .412, 1), (-.21, .402, .4)]
LOWER = [(-.262, .40, 0), (-.150, .405, 0), (-.142, .50, 1), (-.160, .60, 1), (-.176, .675, 1), (-.292, .675, 0)]
UPPER = [(-.292, .675, 0), (-.176, .675, 1), (-.196, .80, 1), (-.216, .92, 1), (-.226, 1.03, 1), (-.246, 1.10, .6), (-.282, 1.148, 0),
         (-.322, 1.152, 0), (-.352, 1.12, 0), (-.356, 1.04, 0), (-.338, .90, 0), (-.304, .675, 0), (-.266, .41, 0)]
# Back with a headrest roll and two sewn seams.
ROLL = [(-.292, .675, 0), (-.170, .675, 1), (-.173, .71, 1), (-.189, .792, 1), (-.203, .802, 1), (-.193, .813, 1), (-.206, .912, 1), (-.221, .923, 1),
        (-.205, .936, 1), (-.199, .985, 1), (-.206, 1.035, 1), (-.222, 1.078, .8), (-.242, 1.110, .5), (-.264, 1.133, .2), (-.288, 1.147, 0),
        (-.316, 1.151, 0), (-.338, 1.140, 0), (-.352, 1.115, 0), (-.356, 1.07, 0), (-.354, 1.02, 0), (-.338, .90, 0), (-.304, .675, 0), (-.266, .41, 0)]
CLOTH = [(-.2135, .935), (-.2235, 1.03), (-.243, 1.104), (-.281, 1.1535), (-.323, 1.158), (-.3565, 1.124), (-.3605, 1.085)]


def seat_pair(m, x, y, s, spec):
    """Reclining pair facing +X: two places, three armrests, table and net behind."""
    inner, w = spec["inner"], spec["width"]
    for j in range(2):
        a = inner + j * (w + .012)
        z0, z1 = sorted((s * a, s * (a + w)))
        c = (z0 + z1) / 2
        upholster(m, "green_fabric", CUSHION, z0 + .004, z1 - .004, x, y, 1.6)
        upholster(m, "green_fabric", LOWER, z0 + .006, z1 - .006, x, y, 1.6)
        if spec.get("shoulder"):
            upholster(m, "grey_fabric", ROLL, z0 + .006, z1 - .006, x, y, 3, 11, taper=.012, wing=.030, shoulder=spec["shoulder"])
        else:
            upholster(m, "grey_fabric", UPPER, z0 + .006, z1 - .006, x, y, 6, taper=.018, wing=.035)
        if spec.get("cloth", True):
            m.strip("cloth", *[[(x + u - .010 * (v < 1.05 and u > -.23), y + v, c + e * .126) for u, v in CLOTH] for e in BOTH])
            for u, v in ((-.2243, .952), (-.2252, .961)):
                m.box("stripe_blue", x + u, y + v, c, .0012, .0045, .25)
        # Table folded on the seat back, latch, notice plates, magazine net.
        back = [(-.306, .66), (-.352, .975), (-.374, .975), (-.334, .66)]
        m.solid("shell", *[[(x + u, y + v, z) for u, v in back] for z in (c - .19, c + .19)])
        up = V((-.040, .315, 0)).normalized()
        right = (0, 0, 1)
        m.plate((x - .3475, y + .745, c - .055), right, .17, .085, label(spec, "seatBack"), up=up)
        m.plate((x - .3535, y + .79, c + .125), right, .055, .14, label(spec, "seatSide"), up=up)
        m.rod("shell", (x - .350, y + .985, c), (x - .366, y + .985, c), .034, 20)
        m.box("alloy", x - .372, y + .985, c, .012, .045, .014, .004)
        m.box("graphite", x - .288, y + .50, c + .02, .016, .13, .27, .005)
        for i in range(9):
            m.box("rubber", x - .298, y + .50, c - .10 + i * .03, .004, .12, .004)
        for i in range(4):
            m.box("rubber", x - .299, y + .455 + i * .03, c + .02, .004, .004, .26)
        for e in BOTH:
            m.rod("shell", (x - .262, y + .34, c + e * .197), (x - .335, y + .70, c + e * .197), .009, 8)
    edge, far = s * (inner - .022), s * (inner + 2 * w + .034)
    # Curved grab horn on the aisle shoulder.
    horn = spline([(1.125, .046, .027), (1.152, .046, .024), (1.176, .049, .021), (1.194, .057, .017), (1.203, .069, .012), (1.205, .080, .005)], 3)
    prev = None
    for i, (v, z, r) in enumerate(horn):
        (v0, z0, _), (v1, z1, _) = horn[max(0, i - 1)], horn[min(len(horn) - 1, i + 1)]
        n = ((v1 - v0) ** 2 + (z1 - z0) ** 2) ** .5
        ring = [(x - .296 + 1.35 * r * cos(j * pi / 8), y + v - (z1 - z0) / n * r * sin(j * pi / 8),
                 s * (inner + z + (v1 - v0) / n * r * sin(j * pi / 8))) for j in range(16)]
        if prev:
            m.join("graphite", prev, ring)
        prev = ring
    m.face("graphite", prev)
    for z, k in ((edge, .052), (s * (inner + w + .006), .040), (far, .046)):
        m.box("rubber", x + .045, y + .615, z, .34, .042, k, .016, 3, .04)
        m.box("graphite", x - .115, y + .50, z, .06, .22, .024, .008)
    m.rod("rubber", (x + .15, y + .345, edge), (x + .15, y + .345, edge - s * .028), .008, 10)
    m.rod("rubber", (x + .15, y + .345, edge - s * .020), (x + .15, y + .345, edge - s * .034), .014, 14)
    side = [(-.26, .27), (.10, .27), (.21, .33), (.205, .40), (.03, .43), (-.06, .56), (-.10, .60), (-.19, .60), (-.24, .45)]
    for z in (edge, far):
        m.solid("shell", *[[(x + u, y + v, z + e * .011) for u, v in side] for e in BOTH])
    mid = s * (inner + w + .006)
    m.box("graphite", x - .02, y + .275, mid, .36, .05, 2 * w - .02, .012)
    m.rod("graphite", (x - .02, y, mid), (x - .02, y + .26, mid), .13, 28, .10)
    m.box("graphite", x - .02, y + .012, mid, .46, .024, .40, .008)
    m.box("rubber", x + .22, y + .12, mid, .05, .03, .30, .010, 3)


def number(m, spec, item, s, a, b):
    """Row number and seat-status panel on a sloped ceiling segment a -> b, both (y, z)."""
    dy, dz = b[0] - a[0], b[1] - a[1]
    n = (dy * dy + dz * dz) ** .5
    up = (0, dy / n, s * dz / n)
    y, z = (a[0] + b[0]) / 2, (a[1] + b[1]) / 2
    q = 2 * (item["number"] - 1) + (s > 0)
    m.plate((item["x"] - .12, y + dz / n * .004, s * (z - dy / n * .004)), (-s, 0, 0), .20, .062,
            [256 * (q % 8), 1536 + 85 * (q // 8), 256, 80], up=up, k="decals")


def slab(m, k, center, up, n, w, h, t):
    """Flat block on a surface leaning along X: up runs along the slope, n away from it."""
    c, up, n = V(center), V(up), V(n)
    m.solid(k, *[[c + V((u * w / 2, 0, 0)) + up * (v * h / 2) + n * q for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))] for q in (0, t)])


def cornice(m, spec, s, a, b):
    """Leaning band over the upper windows with louvred outlets and coat hooks. Returns its face, both (y, z)."""
    p, q, t = V((0, *spec["from"])), V((0, *spec["to"])), spec["lift"]
    d = (q - p).normalized()
    n = V((0, d.z, -d.y)) if d.z < 0 else V((0, -d.z, d.y))
    side = lambda v: V((v.x, v.y, s * v.z))
    face = [p + n * t, q + n * t]
    section = [p, p + n * (t - .008) + d * .001, p + n * t + d * .010, q + n * t - d * .010, q + n * (t - .008), q]
    m.join("ivory", *[[side(v) + V((x, 0, 0)) for v in section] for x in (a, b)])
    mid = (face[0] + face[1]) / 2
    for x in spec["vents"]:
        slab(m, "ivory", side(mid) + V((x, 0, 0)), side(d), side(n), .165, (q - p).length + .012, .018)
        slab(m, "graphite", side(mid + n * .018) + V((x, 0, 0)), side(d), side(n), .118, .118, .001)
        for j in range(6):
            slab(m, "alloy", side(mid + n * .019 + d * (-.050 + j * .020)) + V((x, 0, 0)), side(d), side(n), .114, .009, .004)
    for x in spec["hooks"]:
        c = side(mid - d * .010) + V((x, 0, 0))
        slab(m, "white", c, side(d), side(n), .026, .046, .006)
        out = lambda u, v: c + side(d) * u + side(n) * v
        m.tube("white", rounded([out(-.012, .004), out(-.030, .030), out(.006, .046)], .010, 4), .006, 10)
    return [(v.y, v.z) for v in face]


def units(m, x, s, y, z0, slope):
    """Seat status readers and lamps lying in the sloped metal panel."""
    d = V((0, slope, -s)).normalized()
    n = V((0, -1, -s * slope)).normalized()
    for j in range(2):
        c = V((x, y - slope * j * .115, s * (z0 + j * .115)))
        slab(m, "alloy", c + V((.02, 0, 0)), d, n, .175, .096, .003)
        slab(m, "frit", c + V((-.02, 0, 0)) + n * .003, d, n, .070, .080, .002)
        slab(m, "green", c + V((-.02, 0, 0)) + n * .005, d, n, .050, .040, .001)
        slab(m, "red" if (j + round(x * 3)) % 3 else "cyan", c + V((.06, 0, 0)) + n * .003, d, n, .012, .014, .002)
        m.rod("alloy", c + V((.15, 0, 0)), c + V((.15, 0, 0)) + n * .016, .028, 20, .023)
        m.rod("rubber", c + V((.15, 0, 0)) + n * .016, c + V((.15, 0, 0)) + n * .017, .015, 14)


def status(m, x, s, y, z0, slope=0.0):
    """Card reader square, lamp and air nozzle above each place."""
    for j in range(2):
        z = z0 + j * .115
        yy = y - slope * j * .115
        m.box("frit", x - .02, yy - .003, s * z, .075, .006, .085, .002)
        m.box("green", x - .02, yy - .0065, s * z, .055, .002, .06, .0008)
        m.box("alloy", x + .06, yy - .004, s * z, .03, .010, .08, .004)
        m.box("red" if (j + round(x * 3)) % 3 else "cyan", x + .06, yy - .010, s * (z - .025), .012, .003, .014, .001)
        m.rod("alloy", (x + .15, yy, s * z), (x + .15, yy - .018, s * z), .030, 20, .024)
        m.rod("rubber", (x + .15, yy - .018, s * z), (x + .15, yy - .019, s * z), .015, 14)


def rail(m, path, r):
    """Round handrail with closed ends."""
    m.tube("handrail", path, r, 14)
    for a, b in ((path[1], path[0]), (path[-2], path[-1])):
        a, b = V(a), V(b)
        m.rod("handrail", b, b + (b - a).normalized() * .004, r, 14, r * .8)


def stairs(m, deck, d, end, section):
    """Winding pair of stairs round the equipment panel: up on one side, down on the other."""
    px, wx = end["pivot"], end["wall"]
    core, up = end["core"], d
    lower, upper = deck["floor"]["lower"], deck["floor"]["upper"]
    a, b = px - wx, WALL - core

    def outer(t, grow=0.0):
        return d * (px - (a - grow) * sin(t)), core + (b - grow) * cos(t)
    for s, goal, n in ((up, upper, 6), (-up, lower, 5)):
        rise = (goal - FLOOR) / n
        step = pi / 2 / (n - 1)

        def height(t):
            return FLOOR + rise * (min(n - 1, int(t / step)) + 1)
        for i in range(n - 1):
            y = FLOOR + rise * (i + 1)
            fan = [(d * px, core)] + [outer(step * (i + j / 4)) for j in range(5)]
            m.solid("stair_floor", *[[(u, v, s * z) for u, z in fan] for v in (y - .22, y)])
            # Yellow nosing on the leading edge when climbing, on the trailing edge when going down.
            t = step * (i + (0 if goal > FLOOR else 1))
            t2 = t + (.055 if goal > FLOOR else -.055)
            q0, q1, c = outer(t), outer(t2), (d * px, core)
            k0 = ((c[0] * .93 + q1[0] * .07), (c[1] * .93 + q1[1] * .07))
            for yy in (y + .0015,):
                m.face("handrail", [(c[0], yy, s * c[1]), (q0[0], yy, s * q0[1]), (q1[0], yy, s * q1[1]), (k0[0], yy, s * k0[1])])
            r = (c, q0)
            m.face("handrail", [(p[0], v, s * p[1]) for p, v in ((r[0], y - .002), (r[1], y - .002), (r[1], y - .035), (r[0], y - .035))])
        if goal < FLOOR:
            m.box("handrail", d * (px + .02), FLOOR + .0015, s * (core + WALL) / 2, .045, .003, WALL - core - .02)
        # Wood panel sweeping round the outside, held under the curved side and ceiling.
        ts = [pi / 2 * i / 16 for i in range(17)]
        base = lower if goal < FLOOR else FLOOR
        ys = [base + (2.6 - base) * i / 3 for i in range(4)] + [2.6 + (section[-1][0] - 2.6) * i / 14 for i in range(1, 15)]

        def wall(y):
            top = max(0, limit(section, y) - .004)
            return [(outer(t, .006)[0], y, s * min(outer(t, .006)[1], max(top, .02))) for t in ts]
        q = kit.OPTIONS.get("wood", {}).get("uvScale", 1)
        arc = [t * (a + b) / 2 for t in ts]
        for y0, y1 in zip(ys, ys[1:]):
            r0, r1 = wall(y0), wall(y1)
            for i in range(16):
                m.face("wood", [r0[i], r0[i + 1], r1[i + 1], r1[i]], [(arc[i] * q, y0 * q), (arc[i + 1] * q, y0 * q), (arc[i + 1] * q, y1 * q), (arc[i] * q, y1 * q)])
        # Handrail follows the flight .85 m above the treads.
        path = []
        for i in range(13):
            t = pi / 2 * i / 12
            u, z = outer(t, .075)
            path.append((u, FLOOR + (goal - FLOOR) * (t / (pi / 2)) * (n - 1) / n + rise * .5 + .85, s * z))
        first = path[0]
        path = [(first[0] + d * .16, first[1] - .01, s * (WALL - .01)), (first[0] + d * .16, first[1] - .01, first[2]), (first[0] + d * .05, first[1] - .005, first[2])] + path
        rail(m, rounded(path[:3], .05, 5) + path[3:], .019)
        for i in (4, 8, 13):
            u, y, z = path[i]
            t = pi / 2 * (i - 3) / 12
            w = outer(t, .008)
            m.rod("handrail", (u, y, z), (w[0], y - .02, s * w[1]), .010, 10)
        # Post at the inner corner.
        rail(m, rounded([(d * (px + .02), 1.98, s * (core - .16)), (d * (px + .14), 1.98, s * (core - .16)), (d * (px + .14), 1.98, s * (core + .035)),
                                    (d * (px - .02), 2.05 if goal > FLOOR else 1.86, s * (core + .035)),
                                    (d * (px - .02), 3.0 if goal > FLOOR else 1.25, s * (core + .035))], .05, 5), .019)
    for s in BOTH:
        m.box("lamp", d * (wx + px) / 2, deck["ceiling"]["lampUpper"], s * .30, .5, .012, .08, .004)
        m.box("lamp", d * (wx + px) / 2, upper - .094, s * .25, .4, .010, .06, .003)
    # Landings and the walls that part the two flights.
    for y, k in ((lower, 0), (upper, .09)):
        flat(m, "stair_floor", min(d * wx, d * px), max(d * wx, d * px), -core, core, y + .001)
    m.box("ivory", d * (wx + px) / 2, upper - .046, 0, px - wx, .09, 2 * core)
    m.box("wood", d * (wx + px) / 2, (lower + upper) / 2 - .02, up * (core - .012), px - wx, upper - lower - .06, .022)
    top = 3.9
    m.box("wood", d * (wx + px) / 2, (upper - .09 + top) / 2, -up * (core - .012), px - wx, top - upper + .09, .022)
    m.box("handrail", d * (wx + .02), upper + .0025, 0, .045, .003, 2 * .36)
    m.box("handrail", d * (wx + .02), lower + .0025, 0, .045, .003, 2 * .36)
    # Equipment panel: beige towards the doors, wood towards the landings.
    m.box("wood", d * (px + .012), (lower + 3.9) / 2, 0, .024, 3.9 - lower, 2 * core)
    x = d * (px + .05)
    m.box("panel_beige", x, (FLOOR + 3.24) / 2, 0, .05, 3.24 - FLOOR, 2 * core, .004)
    f = d * (px + .076)
    for z, y, w, h in ((-.22, 2.28, .13, .17), (.22, 2.28, .13, .17), (.20, 2.92, .17, .24), (-.27, 2.95, .10, .12), (0, 1.52, .56, .74)):
        m.box("seam", f, y, z, .004, h + .012, w + .012, .001)
        m.box("panel_beige", f + d * .003, y, z, .005, h, w, .002)
        m.rod("alloy", (f, y - .0, z + w * .36), (f + d * .009, y, z + w * .36), .010, 12)
    m.box("inox", f + d * .006, 1.72, 0, .008, .17, .36, .004)
    m.box("rubber", f + d * .011, 1.72, 0, .004, .11, .28, .002)
    m.plate((f + d * .004, 2.60, .20), (0, 0, -d), .15, .0375, label(deck, "alarm"))
    m.plate((f + d * .002, 2.92, 0), (0, 0, -d), .13, .10, label(deck, "panel"))
    for y in (2.2, 3.0):
        m.box("seam", f, y, 0, .002, .003, 2 * core - .01)
    # Header between the low vestibule ceiling and the tall stair well.
    prof = [(y, z) for y, z in section if y > 3.22]
    prof = [(3.22, limit(section, 3.22))] + prof
    sheet(m, "ivory", d * (px + .06), .03, prof + [(y, -z) for y, z in prof[::-1]])


def display(m, screens, deck, f, y, z, d, sign):
    """Saloon information screen on a wall whose face f looks towards -d; car and service marks go with it."""
    spec = deck.get("screen")
    if not spec:
        m.box("frit", f - d * .012, y, z, .026, .30, .50, .008, 3)
        screens.panel("lcd", (f - d * .0262, y, z), (0, 0, d), UP, .46, .259)
        m.plate((f - d * .002, y + .235, z), (0, 0, d), .40, .10, sign)
        return
    # Screen and marks share one large black housing.
    w, h = spec["frame"]
    m.box("frit", f - d * .020, y, z, .040, h, w, .012, 4)
    g = f - d * .0402
    screens.panel(spec["material"], (g, y + spec["dy"], z), (0, 0, d), UP, spec["w"], spec["h"])
    m.plate((g, y + spec["sign"][0], z), (0, 0, d), spec["sign"][1], spec["sign"][2], sign)


def deck_walls(m, screens, deck, d, end, section):
    """Dark wood bulkheads at the ends of both saloons, with a doorway each."""
    x, half = d * end["wall"], end["door"]
    upper, lower = deck["floor"]["upper"], deck["floor"]["lower"]
    low_ceiling = [tuple(p) for p in deck["ceiling"]["lower"]]
    low_ceiling.append((low_ceiling[-1][0], 0))
    for y0, sec, head in ((upper, [(2.61, WALL)] + section[1:], 3.84), (lower, [(low_ceiling[0][0], WALL)] + low_ceiling, 2.02)):
        for s in BOTH:
            edge = [(y, z) for y, z in sec if z > half]
            last = [q for q in sec if q[1] <= half][0]
            prev = edge[-1]
            t = (prev[1] - half) / (prev[1] - last[1])
            cut = prev[0] + (last[0] - prev[0]) * t
            sheet(m, "wood", x, .04, [(y, s * z) for y, z in [(y0, half), (y0, WALL)] + edge + [(cut, half)]])
        inner = [(cut, half)] + [q for q in sec if q[1] < half]
        sheet(m, "wood", x, .04, [(head, half)] + inner + [(y, -z) for y, z in inner[::-1] if z > 0] + [(head, -half)])
        frame = rounded([(x, y0, -half), (x, head, -half), (x, head, half), (x, y0, half)], .09, 6)
        rows = [[(x + e, p[1] - (o if p[1] > head - .1 else 0), p[2] * (1 - o / half)) for p in frame] for e, o in ((-.03, 0), (-.03, .018), (.03, .018), (.03, 0))]
        for a, b in zip(rows, rows[1:]):
            m.strip("shell", a, b)
        # Saloon side: line of information, car and service marks, notices.
        f = x - d * .022
        z = -d * .74
        y = y0 + (1.02 if y0 == upper else 1.20)
        display(m, screens, deck, f, y, z, d, end["sign"])
        m.plate((f - d * .002, y - .10, -z), (0, 0, d), .17, .10, label(deck, "wall"))
        m.plate((f - d * .002, y + .08, -z), (0, 0, d), .13, .13, label(deck, "mark"))
        m.box("ivory", f - d * .003, y - .32, -z, .010, .13, .09, .004)


def hook(m, x, y, s, z):
    m.box("white", x, y, s * (z - .006), .028, .044, .014, .006, 3)
    m.tube("white", rounded([(x, y - .008, s * (z - .010)), (x, y - .020, s * (z - .040)), (x, y + .012, s * (z - .052))], .010, 4), .006, 10)


def lined(m, pts, metal, s, x0, x1):
    """Ceiling half along X. Segments whose heights lie within metal get the polished sheet."""
    for a, b in zip(pts, pts[1:]):
        k = "ceiling_metal" if metal[0] - 1e-6 <= min(a[0], b[0]) and max(a[0], b[0]) <= metal[1] + 1e-6 else "ivory"
        m.strip(k, *[[(x, y, s * z) for y, z in (a, b)] for x in (x0, x1)])


def saloons(car, section, curve_side):
    deck = car["deck"]
    floor, seats, trim_ = Batch(), Batch(), Batch()
    screens = Batch()
    ceiling = Batch()
    f, r = deck["ends"]["front"], deck["ends"]["rear"]
    a, b = -r["wall"], f["wall"]
    lower, upper, platform = (deck["floor"][k] for k in ("lower", "upper", "platform"))
    aisle = deck["aisle"]
    # Lower saloon: sunken aisle between two seat platforms with yellow edges.
    flat(floor, finish(deck, "lower"), a, b, -aisle, aisle, lower + .001)
    flat(floor, finish(deck, "upper"), a, b, -aisle, aisle, upper + .001)
    for s in BOTH:
        z0, z1 = sorted((s * aisle, s * WALL))
        flat(floor, "deck_floor", a, b, z0, z1, platform)
        flat(floor, "deck_floor", a, b, z0, z1, upper + .001)
        floor.box("shell", (a + b) / 2, (lower + platform) / 2, s * (aisle + .006), b - a, platform - lower, .012)
        floor.box("handrail", (a + b) / 2, platform + .001, s * (aisle + .022), b - a, .004, .044, .001)
        floor.box("alloy", (a + b) / 2, upper + .002, s * (aisle + .008), b - a, .004, .016, .001)
        # Wood dado, window shelf, heater strip at the foot of the wall.
        for y0, y1 in ((platform, .955), (upper, 2.655)):
            q = kit.OPTIONS.get("wood", {}).get("uvScale", 1)
            trim_.face(finish(deck, "dado"), [(x, y, s * 1.352) for x, y in ((a, y0), (b, y0), (b, y1), (a, y1))], [(x * q, y * q) for x, y in ((a, y0), (b, y0), (b, y1), (a, y1))])
            trim_.box("ivory", (a + b) / 2, y1 + .008, s * 1.347, b - a, .022, .03, .006, 3)
            trim_.box("alloy", (a + b) / 2, y0 + .05, s * 1.34, b - a, .07, .02, .004)
    m = ceiling
    # Upper ceiling runs on over both stair wells.
    x0, x1 = -r["pivot"] - .05, f["pivot"] + .05
    top = [section[len(curve_side) - 1]] + [tuple(p) for p in deck["ceiling"]["upper"]]
    lamp = deck["ceiling"]["lamp"]
    for s in BOTH:
        lined(m, top, deck["ceiling"]["metal"]["upper"], s, x0, x1)
        y = deck["ceiling"]["lampUpper"]
        for i in range(8):
            w = (b - a) / 8
            m.box("lamp", a + w * (i + .5), y, s * lamp, w - .05, .014, .095, .005, 3)
        m.box("alloy", (a + b) / 2, y + .008, s * lamp, b - a, .012, .13, .004)
        low = [tuple(p) for p in deck["ceiling"]["lower"]]
        lined(m, [(low[0][0], WALL)] + low + [(low[-1][0], 0)], deck["ceiling"]["metal"]["lower"], s, a, b)
        # Air slots in pairs along the outer edge of the metal panel.
        slot = deck["ceiling"]["slots"]
        for i in range(int((b - a) / .30)):
            for j in (-.028, .028):
                m.box("rubber", a + .15 + i * .30 + j, slot[0], s * slot[1], .038, .006, .05, .002)
        # Curtain rail posts stand at the window mullions of both decks.
        for p in deck["side"]["panes"]:
            if p.get("mullion"):
                m.rod("white", (p["x"], .97, s * 1.315), (p["x"], low[0][0] + .004, s * 1.315), .013, 14)
        posts = deck.get("posts")
        for x in posts["x"] if posts else []:
            # Moulded cover between two lower windows, a coat hook at each edge.
            y0, y1 = posts["y"]
            trim_.box(posts["material"], x, (y0 + y1) / 2, s * 1.345, posts["w"], y1 - y0, .05, .014, 4)
            trim_.box("seam", x, (y0 + y1) / 2, s * 1.3195, .004, y1 - y0 - .02, .002)
            for e in BOTH:
                hook(trim_, x + e * posts["w"] * .27, y1 - .17, s, 1.32)
        band = cornice(trim_, deck["cornice"], s, a, b) if deck.get("cornice") else top[:2]
        y = low[-1][0] - .008
        for i in range(8):
            w = (b - a) / 8
            m.box("lamp", a + w * (i + .5), y, s * lamp, w - .05, .014, .095, .005, 3)
        m.box("alloy", (a + b) / 2, y + .006, s * lamp, b - a, .012, .13, .004)
        for z in (.30,):
            m.box("seam", (a + b) / 2, low[-1][0] - .001, s * z, b - a, .003, .004)
    for i in range(1, 8):
        u = a + (b - a) * i / 8
        for s in BOTH:
            m.tube("seam", [(u, y - .001, s * z) for y, z in top], deck["ceiling"].get("ring", .0022), 4)
    spec = {**deck["seat"], "labels": deck.get("labels", {})}
    for item in deck["rows"]:
        for s, side in SIDES:
            if side in item.get("sides", "LR"):
                seat_pair(seats, item["x"], item["y"], s, spec)
                if item["deck"] == "upper":
                    number(m, spec, item, s, *band)
                    (units if deck.get("cornice") else status)(m, item["x"], s, *deck["ceiling"]["statusUpper"])
                elif item["deck"] == "lower":
                    number(m, spec, item, s, low[0], low[1])
                    status(m, item["x"], s, *deck["ceiling"]["statusLower"])
                else:
                    number(m, spec, item, s, (2.83, 1.345), (2.90, 1.345))
                    status(m, item["x"], s, 2.735, 1.06)
    for item in deck.get("cabinets", []):
        s = -1 if item["side"] == "L" else 1
        trim_.box("wood", item["x"], (platform + item["top"]) / 2, s * (item["inner"] + 1.35) / 2, item["w"], item["top"] - platform, 1.35 - item["inner"], .01)
        trim_.box("seam", item["x"], (platform + item["top"]) / 2, s * (item["inner"] - .001), .004, item["top"] - platform - .1, .003)
        trim_.rod("alloy", (item["x"] + .05, 1.25, s * item["inner"]), (item["x"] + .05, 1.25, s * (item["inner"] - .012)), .016, 16)
    for d, end in ((1, f), (-1, r)):
        stairs(trim_, deck, d, end, section)
        deck_walls(trim_, screens, deck, d, end, section)
        flat_end(car, d, end, floor, trim_, ceiling, screens)
    for name, batch in (("saloon_floor", floor), ("saloon_benches", seats), ("saloon_fittings", trim_), ("saloon_ceiling", ceiling), ("saloon_lcd_walls", screens)):
        with kit.upright() if batch is seats else nullcontext():
            batch.emit(name)


def flat_end(car, d, end, floor, m, ceiling, screens):
    """Vestibule and single-deck saloon over one bogie."""
    p, q, half = end["partition"], end["saloonEnd"], end["door"]
    aisle = car["deck"]["aisle"]
    px, top = end["pivot"], 3.24
    x0, x1 = sorted((d * px, d * p))
    deck = car["deck"]
    flat(floor, "stair_floor", x0, x1, -1.37, 1.37, FLOOR + .0012)
    a, b = sorted((d * p, d * q))
    if q > p:
        flat(floor, finish(deck, "end"), a, b, -aisle, aisle, FLOOR + .002)
    for s in BOTH if q > p else ():
        flat(floor, "deck_floor", a, b, *sorted((s * aisle, s * 1.37)), FLOOR + .0015)
        floor.box("alloy", (a + b) / 2, FLOOR + .002, s * (aisle + .008), b - a, .004, .016, .001)
        u = kit.OPTIONS.get("wood", {}).get("uvScale", 1)
        quad = ((a, FLOOR), (b, FLOOR), (b, 1.86), (a, 1.86))
        m.face(finish(deck, "dado"), [(x, y, s * 1.352) for x, y in quad], [(x * u, y * u) for x, y in quad])
        m.box("ivory", (a + b) / 2, 1.868, s * 1.347, b - a, .022, .03, .006, 3)
        # Rack with a lit edge, cornice above it.
        m.box("ivory", (a + b) / 2, 2.752, s * 1.17, b - a, .03, .39, .008, 3)
        m.box("alloy", (a + b) / 2, 2.752, s * .972, b - a, .04, .022, .008, 3)
        m.box("lamp", (a + b) / 2, 2.7345, s * 1.30, b - a - .1, .006, .03, .002)
        ceiling.prism("ivory", [(y, s * z) for y, z in ((3.02, 1.366), (3.12, 1.20), (3.232, 1.12), (3.30, 1.12), (3.30, 1.366))], a, b)
        ceiling.box("lamp", (a + b) / 2, 3.226, s * .47, b - a - .08, .014, .095, .005, 3)
    e = d * abs(car["body"]["front" if d > 0 else "rear"])
    c0, c1 = sorted((d * px, e - d * .09))
    ceiling.box("ivory", (c0 + c1) / 2, 3.25, 0, c1 - c0, .03, 2.70)
    for s in BOTH:
        # Vestibule, and the passage beyond the seats.
        for x0, x1 in ((px + .12, p - .10), (q + .08, abs(e) - .16)):
            if x1 - x0 > .3:
                ceiling.box("lamp", d * (x0 + x1) / 2, 3.228, s * .30, x1 - x0, .012, .08, .004)
    v = d * (px + p) / 2
    for z in (-.85, .85):
        ceiling.rod("alloy", (v, 3.236, z), (v, 3.226, z), .095, 32)
        ceiling.rod("lamp", (v, 3.226, z), (v, 3.222, z), .075, 32)
    walls = [(p, end["sign"], True)] + ([(q, end["sign"], False)] if end.get("room") else [])
    if end.get("pocket"):
        saloon_door(m, screens, deck, d, end)
        walls = walls[1:]
    if q <= p:
        walls = []
        passage(m, d, p, half)
    for x, sign, face in walls:
        x = d * x
        for s in BOTH:
            sheet(m, "wood", x, .04, [(y, s * z) for y, z in ((FLOOR, half), (FLOOR, WALL), (top, WALL), (top, half))])
        sheet(m, "wood", x, .04, [(2.98, half), (top, half), (top, -half), (2.98, -half)])
        for s in BOTH:
            m.box("shell", x, (FLOOR + 2.98) / 2, s * (half - .009), .06, 2.98 - FLOOR, .018, .004)
        m.box("shell", x, 2.971, 0, .06, .018, 2 * half, .004)
        k = d if face else -d  # towards the seats
        f = x + k * .022
        z = k * .80
        m.box("frit", f + k * .012, 2.50, z, .026, .30, .50, .008, 3)
        screens.panel("lcd", (f + k * .0262, 2.50, z), (0, 0, -k), UP, .46, .259)
        m.plate((f + k * .002, 2.70, -z), (0, 0, -k), .40, .10, sign)
        m.box("alloy", f + k * .003, 2.35, -z, .008, .34, .48, .003)
        m.box("wood", f + k * .006, 2.35, -z, .006, .31, .45, .001)
        g = x - k * .022
        m.plate((g - k * .002, 2.50, k * .62), (0, 0, k), .34, .20, label(deck, "door"))
    {"service": service_rooms, "washroom": washroom, "shared": shared_rooms, None: lambda *_: None}[end.get("room")](car, m, screens, d, end)


def steel_foot(m, x, d, z0, z1):
    """Kick plate and yellow grab rail on the vestibule side of a wall."""
    for s in BOTH:
        m.box("inox", x - d * .002, FLOOR + .10, s * (z0 + z1) / 2, .004, .20, z1 - z0, .001)
        rail(m, rounded([(x, 2.06, s * (z0 + .05)), (x - d * .055, 2.06, s * (z0 + .05)), (x - d * .055, 2.06, s * (z1 - .10)), (x, 2.06, s * (z1 - .10))], .03, 5), .016)


def passage(m, d, p, half):
    """Open wall between the vestibule and a passage with rooms on both sides."""
    x = d * p
    for s in BOTH:
        m.box("panel_beige", x, (FLOOR + 3.24) / 2, s * (half + WALL) / 2, .04, 3.24 - FLOOR, WALL - half)
        m.box("shell", x, (FLOOR + 2.98) / 2, s * (half - .009), .06, 2.98 - FLOOR, .018, .004)
    m.box("panel_beige", x, 3.11, 0, .04, .26, 2 * half)
    m.box("shell", x, 2.971, 0, .06, .018, 2 * half, .004)
    steel_foot(m, x - d * .0205, d, half + .01, WALL - .005)


def saloon_door(m, screens, deck, d, end):
    """Pocket wall with a louvred sliding door: beige towards the doors, wood towards the seats. Parked open."""
    p, half, top = end["partition"], end["door"], 3.24
    near, far = d * p, d * (p + .080)
    for s in BOTH:
        m.box("panel_beige", near, (FLOOR + top) / 2, s * (half + WALL) / 2, .020, top - FLOOR, WALL - half)
        sheet(m, "wood", far, .020, [(y, s * z) for y, z in ((FLOOR, half), (FLOOR, WALL), (top, WALL), (top, half))])
        for x in (near, far):
            m.box("shell", x, (FLOOR + 2.98) / 2, s * (half - .006), .036, 2.98 - FLOOR, .014, .004)
    m.box("panel_beige", near, 3.11, 0, .020, .26, 2 * half)
    sheet(m, "wood", far, .020, [(2.98, half), (top, half), (top, -half), (2.98, -half)])
    m.box("shell", (near + far) / 2, 2.976, 0, .116, .016, 2 * half, .004)
    m.box("inox", (near + far) / 2, FLOOR + .005, 0, .09, .010, 2 * half, .003)
    steel_foot(m, near - d * .0105, d, half + .01, WALL - .005)
    m.plate((near - d * .0125, 2.52, d * .60), (0, 0, d), .13, .13, label(deck, "door"))
    f, z = far + d * .010, d * .80
    display(m, screens, deck, f, 2.52, z, -d, end["sign"])
    m.box("alloy", f + d * .003, 2.35, -z, .008, .34, .48, .003)
    m.box("wood", f + d * .006, 2.35, -z, .006, .31, .45, .001)
    leaf, w = Batch(), 2 * half - .02
    x, c = (near + far) / 2, d * (half + half - .01 + .008)
    leaf.box("door_dark", x, 2.05, c - .5 * (w / 2 + .09), .030, 1.83, w / 2 - .09, .004)
    leaf.box("door_dark", x, 2.05, c + .5 * (w / 2 + .09), .030, 1.83, w / 2 - .09, .004)
    leaf.box("door_dark", x, 1.41, c, .030, .55, .18)
    leaf.box("door_dark", x, 2.925, c, .030, .08, .18)
    leaf.panel("glass_door", (x, 2.285, c), (0, 0, 1), UP, .18, 1.20)
    for e in BOTH:
        leaf.box("inox", x + e * .0155, 1.215, c, .002, .15, w - .01, .0008)
        for v in BOTH:
            z = c + v * (w / 2 + .09) / 2
            for i in range(26):
                leaf.box("rubber", x + e * .0152, 1.46 + i * .052, z, .002, .026, .115, .0008)
                leaf.box("graphite", x + e * .0165, 1.474 + i * .052, z, .004, .006, .125, .001)
    leaf.emit("gangway_door_saloon_" + ("front" if d > 0 else "rear"), (x, 1.14, c), slideZ=-c)


def room_wall(m, k, x0, x1, z, s):
    a, b = sorted((x0, x1))
    m.box(k, (a + b) / 2, (FLOOR + 3.24) / 2, s * z, b - a, 3.24 - FLOOR, .03)


def service_rooms(car, m, screens, d, end):
    """Two closed rooms beside the end passage: attendant's desk and cold cabinet."""
    a, b, z = d * (end["saloonEnd"] + .02), d * 9.90, .44
    c = (a + b) / 2
    for s in BOTH:
        room_wall(m, "wood", a, b, z, s)
        m.box("seam", c, 2.05, s * (z - .017), .66, 1.84, .004, .001)
        m.box("wood", c, 2.05, s * (z - .02), .64, 1.82, .008, .002)
        m.box("inox", c + d * .24, 2.02, s * (z - .03), .035, .13, .016, .005, 3)
        m.box("ivory", c, (FLOOR + 3.24) / 2, s * (z + .022), abs(b - a), 3.24 - FLOOR, .012)
    s = 1
    m.box("cabwall", c, 1.84, s * 1.18, 1.1, .03, .36, .008, 3)
    m.box("cabwall", c, 1.48, s * 1.33, 1.1, .70, .05)
    m.box("frit", a + d * .03, 2.42, s * .98, .04, .27, .44, .008, 3)
    screens.panel("monitor_aux", (a + d * .0515, 2.42, s * .98), (0, 0, -d), UP, .38, .22)
    m.box("rubber", a + d * .05, 2.08, s * 1.10, .05, .20, .055, .014, 4)
    m.box("ivory", a + d * .035, 2.10, s * .80, .03, .16, .11, .006)
    s = -1
    m.box("white", b - d * .30, 1.62, s * 1.05, .56, .96, .52, .012, 3)
    for i in range(3):
        m.box("alloy", b - d * .585, 1.40 + i * .22, s * 1.05, .006, .008, .46)
    m.box("glass_door", b - d * .59, 1.64, s * 1.05, .006, .76, .46)


def shared_rooms(car, m, screens, d, end):
    """Attendant's room along one side; wash basin and toilet pod along the other."""
    pod = car["saloon"]["toilet"]
    s = -1 if pod["side"] == "R" else 1
    a, b, z = d * (end["saloonEnd"] + .02), d * 9.90, .44
    c, door = (a + b) / 2, d * end["roomDoor"]
    room_wall(m, "wood", a, b, z, s)
    m.box("ivory", c, (FLOOR + 3.24) / 2, s * (z + .022), abs(b - a), 3.24 - FLOOR, .012)
    m.box("seam", door, 2.05, s * (z - .017), .66, 1.84, .004, .001)
    m.box("wood", door, 2.05, s * (z - .02), .64, 1.82, .008, .002)
    m.box("inox", door + d * .24, 2.02, s * (z - .03), .035, .13, .016, .005, 3)
    # Desk under the window, half-drawn curtain, radio, cupboard.
    u = end["roomWindow"]
    m.box("cabwall", u, 1.84, s * 1.16, 1.2, .03, .38, .008, 3)
    m.box("cabwall", u, 1.48, s * 1.33, 1.2, .70, .05)
    m.rod("alloy", (u - .30, 2.93, s * 1.31), (u + .30, 2.93, s * 1.31), .009, 10)
    fold = [(u - .27 + i * .54 / 36, s * (1.315 + .012 * (1 if i % 2 else -1))) for i in range(37)]
    m.strip("cloth", *[[(x, y, w) for x, w in fold] for y in (2.915, 2.42)])
    m.box("rubber", u + .42, 1.95, s * 1.27, .055, .20, .05, .014, 4)
    m.box("white", b - d * .30, 1.62, s * 1.05, .56, .96, .52, .012, 3)
    washstand(m, d, a, d * end["basinEnd"], -s, label(car["deck"], "washroom"))


def washroom(car, m, screens, d, end):
    """Open wash basin opposite the toilet, which is the moulded pod in a square plan."""
    a, b = d * (end["saloonEnd"] + .02), d * 9.90
    washstand(m, d, a, b, -1 if car["saloon"]["toilet"]["side"] == "R" else 1, label(car["deck"], "washroom"))


def washstand(m, d, a, b, s, sign):
    z = .46
    c = (a + b) / 2
    room_wall(m, "wood", a, a + d * .22, z, s)
    room_wall(m, "wood", b - d * .22, b, z, s)
    m.box("wood", c, 3.11, s * z, abs(b - a), .26, .03)
    m.box("shell", c, 1.95, s * 1.12, abs(b - a) - .04, .06, .46, .02, 4)
    m.box("shell", c, 1.53, s * 1.20, abs(b - a) - .06, .80, .30, .02, 3)
    m.lathe("white", (c, 1.984, s * 1.10), (0, 1, 0), [(0, .19), (.006, .185), (.002, .165)], 40)
    m.lathe("cast", (c, 1.983, s * 1.10), (0, 1, 0), [(0, .155), (.004, .155)], 40)
    m.tube("inox", rounded([(c, 1.98, s * 1.31), (c, 2.14, s * 1.31), (c, 2.14, s * 1.17), (c, 2.10, s * 1.17)], .035, 6), .013, 12)
    m.box("inox", c, 2.58, s * 1.35, .78, .72, .012, .004)
    m.box("lamp", c, 2.99, s * 1.335, .74, .05, .03, .008, 3)
    m.box("inox", c + d * .36, 2.22, s * 1.33, .16, .20, .07, .012, 3)
    m.plate((a - d * .023, 2.90, s * .80), (0, 0, d), .36, .09, sign)


def build(car, parts=None):
    deck = car["deck"]
    with kit.inset(deck["inset"]):
        shell, glass = Batch(), Batch()
        for s, side in SIDES:
            curve = curved_side(shell, glass, deck, s, side)
            joints(shell, car, deck, curve, s)
        cover(shell, deck)
        well(shell, deck)
        shell.emit("deck_shell")
        glass.emit("deck_glazing")
        body.shell(car, parts)
        doors.doors(car)
        side, ceiling = interior(deck, curve)
        saloons(car, side + ceiling[1:], side)
        saloon_moulded.end_walls(car)
        saloon_moulded.toilet(car)
