"""Roof: walkways, gutter, antennas, air conditioners, pantographs."""
from kit import BOTH, Batch, cos, outline, pi, rounded, sin, spline


def camber(car, z):
    c = car["body"]["crown"]
    return c["y"] - c["drop"] * (z / c["half"]) ** 2


def walkways(m, car):
    spec = car["roof"]
    for s in BOTH:
        for x in spec.get("hvacBrackets", []):
            m.box("seam", x, 3.566, s * .999, .182, .056, .146, .008, 4)
            m.box("inox", x, 3.589, s * 1.042, .143, .012, .13, .004)
            for d in BOTH:
                m.rod("cast", (x + d * .048, 3.595, s * 1.08), (x + d * .048, 3.612, s * 1.08), .015, 6)
        # Walking strips sit on the roof camber, away from the pantograph feet.
        for x in spec.get("walkways", []):
            def rib(k, u, w, z, h):
                m.solid(k, *[[(a, 3.62 - .09 * b * b + t, s * b) for b, t in
                              ((z - .112, 0), (z + .112, 0), (z + .112, h), (z - .112, h))]
                             for a in (u - w / 2, u + w / 2)])
            rib("seam", x, 1.28, .932, .013)
            for i in range(31):
                rib("roof", x - .60 + i * .04, .019, .932, .018)


def gutter(m, car):
    g = car["roof"].get("gutter")
    if not g:
        return
    for s in BOTH:
        m.box("seam", g["x"], 3.394, s * 1.41, g["length"], .018, .059, .006)
        m.box("inox", g["x"], 3.407, s * 1.433, g["length"], .034, .012, .004)
        for i in range(g["clips"]):
            u = g["first"] + i * .71
            m.box("alloy", u, 3.383, s * 1.423, .048, .039, .032, .005)
            m.rod("cast", (u, 3.38, s * 1.435), (u, 3.38, s * 1.443), .008, 6)


def antenna_fin(m, car, x):
    m.box("graphite", x, 3.622, 0, .531, .042, .354, .018, 4)
    m.box("alloy", x, 3.661, 0, .482, .057, .307, .017, 4)
    for s in BOTH:
        for d in BOTH:
            m.rod("cast", (x + s * .19, 3.686, d * .11), (x + s * .19, 3.702, d * .11), .014, 6)
    m.rod("ivory", (x, 3.68, 0), (x, 3.802, 0), .108, 32, .059)
    m.box("ivory", x, 3.893, 0, .105, .268, .082, .026, 6)
    m.box("ivory", x - .147, 4.029, 0, .399, .081, .084, .031, 8)
    m.box("seam", x - .171, 3.985, 0, .263, .009, .066, .003)
    m.tube("graphite", [(x + .09, 3.688, 0), (x + .27, 3.679, 0), (x + .32, 3.626, 0)], .013)


def antenna_pod(m, car, x):
    m.box("graphite", x, 3.62, 0, .903, .049, .577, .021)
    m.box("ivory", x, 3.683, 0, .872, .132, .548, .061, 8)
    m.box("ivory", x, 3.738, 0, .737, .078, .442, .038, 8)


def conduit(m, car, x, to, clips):
    for s in BOTH:
        m.rod("alloy", (x, 3.602, s * .475), (to, 3.602, s * .475), .016, 16)
        for u in clips:
            m.box("inox", u, 3.606, s * .475, .03, .041, .086, .009)


def antenna_drum(m, car, x, z=0, r=.105, h=.27, k="ivory"):
    """Train radio antenna: mounting plate, flange, tapered radome."""
    y = camber(car, z)
    m.box("graphite", x, y + .008, z, r * 3.1, .03, r * 3.1, .012, 3)
    m.lathe(k, (x, y + .02, z), (0, 1, 0),
            [(0, r * 1.2), (.02, r * 1.2), (.026, r), (h * .82, r * .94), (h * .94, r * .8), (h, r * .42)], 36)
    for i in range(6):
        a = i * pi / 3
        m.rod("cast", (x + r * 1.1 * cos(a), y + .038, z + r * 1.1 * sin(a)),
              (x + r * 1.1 * cos(a), y + .05, z + r * 1.1 * sin(a)), .009, 6)


def antenna_disc(m, car, x, z=0, r=.19, h=.07):
    """Flat satellite or WiMAX puck."""
    y = camber(car, z)
    m.box("graphite", x, y + .006, z, r * 2.3, .026, r * 2.3, .012, 3)
    m.lathe("ivory", (x, y + .018, z), (0, 1, 0), [(0, r), (h * .5, r), (h * .8, r * .93), (h, r * .74)], 40)


def flare(m, car, x, z=0):
    """Emergency signal flare tube with its lid."""
    y = camber(car, z)
    m.rod("graphite", (x, y - .01, z), (x, y + .03, z), .12, 32)
    m.rod("alloy", (x, y + .03, z), (x, y + .17, z), .075, 32)
    m.rod("alloy", (x, y + .17, z), (x, y + .188, z), .08, 32, .066)


def signal_tube(m, car, x, z=0, h=.19):
    """Emergency flare on a slim post: notched crown, dark cap."""
    y = camber(car, z)
    m.lathe("graphite", (x, y - .01, z), (0, 1, 0), [(0, .062), (.018, .062), (.022, .038), (h, .038)], 24)
    m.rod("alloy", (x, y + h - .01, z), (x, y + h + .024, z), .068, 28)
    for i in range(8):
        a = i * pi / 4
        m.rod("alloy", (x + .050 * cos(a), y + h + .02, z + .050 * sin(a)), (x + .050 * cos(a), y + h + .060, z + .050 * sin(a)), .013, 10)
    m.rod("graphite", (x, y + h + .02, z), (x, y + h + .085, z), .032, 20, .026)


def vent(m, car, x, z=0, r=.07):
    y = camber(car, z)
    m.lathe("alloy", (x, y - .01, z), (0, 1, 0), [(0, r), (.05, r), (.055, r * 1.5), (.075, r * 1.5), (.095, r * .8)], 28)


def cable(m, car, x, path, r=.016, k="rubber"):
    """High-voltage cable on cleats. path holds (dx, y, z) points."""
    pts = [(x + a, b, c) for a, b, c in path]
    m.tube(k, rounded(pts, .07, 6), r, 14)
    for a, b in zip(pts, pts[1:]):
        n = max(1, round(abs(b[0] - a[0]) / .45))
        for i in range(n):
            u = a[0] + (b[0] - a[0]) * (i + .5) / n
            if abs(b[0] - a[0]) > .3:
                m.box("alloy", u, a[1] - .012, a[2], .035, .045, .07, .006)


def tank(m, car, x, to, z, r=.13):
    """Air reservoir lying on the roof between two saddles."""
    y = camber(car, z) + r + .03
    m.lathe("alloy", (x, y, z), (1, 0, 0), [(0, r * .45), (.03, r * .82), (.07, r), (to - x - .07, r), (to - x - .03, r * .82), (to - x, r * .45)], 36)
    for u in (x + .25, to - .25):
        m.box("cast", u, y - r * .8, z, .06, r * .9, r * 1.9, .01)
        m.rod("cast", (u - .02, y, z), (u + .02, y, z), r + .006, 36)


def ribs(m, car, spec):
    """Longitudinal corrugation pressed into the roof sheet."""
    for i in range(spec["count"]):
        z = -spec["half"] + 2 * spec["half"] * i / (spec["count"] - 1)
        w, h = spec["w"], spec["h"]
        pts = [(z - w / 2, 0), (z - w * .3, h), (z + w * .3, h), (z + w / 2, 0)]
        rows = [[(x, camber(car, b) + t - .001, b) for b, t in pts] for x in (spec["from"], spec["to"])]
        for j in range(3):
            m.face("roof", [rows[0][j], rows[1][j], rows[1][j + 1], rows[0][j + 1]])


def strips(m, car, spec):
    """Non-slip walking strip along each roof shoulder, following the camber."""
    a, b = spec["z"] - spec["w"] / 2, spec["z"] + spec["w"] / 2
    across = [a + (b - a) * i / 4 for i in range(5)]
    for s in BOTH:
        rows = [[(x, camber(car, z) + .0025, s * z) for z in across] for x in (spec["from"], spec["to"])]
        m.strip(spec["material"], rows[0], rows[1])


def arrester(m, car, x, z=0, r=.16, h=.34):
    """Lightning arrester: painted drum on a bracket, terminal insulator on top."""
    y = camber(car, z)
    m.box("cast", x, y + .03, z, r * 2.7, .06, r * 2.2, .012, 3)
    m.lathe("insulator", (x, y + .06, z), (0, 1, 0), [(0, r * .92), (.012, r), (h - .02, r), (h, r * .92)], 40)
    m.lathe("insulator", (x, y + .06 + h, z), (0, 1, 0), [(0, r * .4), (.02, r * .6), (.04, r * .4), (.06, r * .6), (.08, r * .4), (.10, r * .3)], 28)
    m.rod("cast", (x, y + .16 + h, z), (x, y + .20 + h, z), .02, 14)


def vent_box(m, car, x, z=0, w=.40, d=.52, h=.17):
    """Forced ventilator: chamfered lid over a finned tray on four rubber feet."""
    y = camber(car, 0)
    for a in BOTH:
        for b in BOTH:
            m.rod("rubber", (x + a * w * .34, y - .02, z + b * d * .34), (x + a * w * .34, y + .06, z + b * d * .34), .028, 14)
    m.box("cast", x, y + .065, z, w * .92, .02, d * .92, .005)
    for i in range(3):
        m.box("seam", x, y + .082 + i * .014, z, w * .80, .007, d * .84, .002)
    lid = [((x + a, y + .125 + v, z + b), k) for k, (g, v) in enumerate(((1, 0), (1, h * .22), (.80, h * .55), (.72, h * .60)))
           for a, b in outline(w * g, d * g, .03, 4)]
    n = len(lid) // 4
    rows = [[p for p, k in lid if k == i] for i in range(4)]
    assert all(len(r) == n for r in rows)
    m.face("hvac", rows[0][::-1])
    for a, b in zip(rows, rows[1:]):
        m.join("hvac", a, b)
    m.face("hvac", rows[-1])
    m.tube("rubber", spline([(x + w * .4, y + .10, z), (x + w * .75, y + .09, z + .05), (x + w * .95, y + .02, z + .12)], 6), .016, 10)


def grab(m, car, x, z=1.12, along="x", w=.24):
    """Low handrail at the roof edge."""
    for s in BOTH:
        y = camber(car, z)
        a, b = ((x - w / 2, s * z), (x + w / 2, s * z)) if along == "x" else ((x, s * (z - w / 2)), (x, s * (z + w / 2)))
        m.tube("alloy", rounded([(a[0], y - .005, a[1]), (a[0], y + .06, a[1]), (b[0], y + .06, b[1]), (b[0], y - .005, b[1])], .025, 5), .009, 10)


def pad(m, car, x, w, d, z=0, h=.03, k="roof"):
    """Raised plate that carries roof equipment."""
    rows = [z - d / 2 + d * i / 8 for i in range(9)]
    top = [(camber(car, v) + h, v) for v in rows]
    m.prism(k, [(camber(car, v) - .005, v) for v in rows[::-1]] + top, x - w / 2, x + w / 2)


FITTINGS = {"cable": cable, "tank": tank, "antennaFin": antenna_fin, "antennaPod": antenna_pod, "conduit": conduit, "antennaDrum": antenna_drum,
            "antennaDisc": antenna_disc, "flare": flare, "signalTube": signal_tube, "vent": vent, "arrester": arrester, "ventBox": vent_box, "grab": grab, "pad": pad}


def fittings(m, car):
    if car["roof"].get("ribs"):
        spec = car["roof"]["ribs"]
        for item in spec if isinstance(spec, list) else [spec]:
            ribs(m, car, item)
    for item in car["roof"].get("strips", []):
        strips(m, car, item)
    for f in car["roof"].get("fittings", []):
        opts = {k: v for k, v in f.items() if k not in ("type", "x")}
        for x in f["x"]:
            FITTINGS[f["type"]](m, car, x, **opts)


def hvac_arched(car, spec):
    """Twin-fan unit whose underside follows the roof camber."""
    m = Batch()
    half, cx = spec["length"] / 2, spec["x"]
    profile = [(3.53, 1), (3.79, 1), (3.837, .97), (3.864, .924), (3.87, .86),
               (3.87, -.86), (3.864, -.924), (3.837, -.97), (3.79, -1), (3.53, -1)]
    profile.extend((3.619 - .089 * (i / 16) ** 2, i / 16) for i in range(-15, 16))
    m.solid("alloy", *[[(x, y, z) for y, z in profile] for x in (cx - half, cx + half)])
    for s in BOTH:
        for x in spec["grilles"]:
            m.box("graphite", x, 3.691, s * 1.001, 1.265, .153, .006)
            for i in range(31):
                m.box("roof", x - .6 + i * .04, 3.691, s * 1.007, .014, .155, .012, .003)
        m.box("roof", cx, 3.873, s * .42, 1.472, .007, .815, .003)
        for z in (-.422, .422):
            fan(m, "roof", cx + s * 1.449, 3.869, z, .377)
    m.emit(spec["node"])


def fan(m, k, x, y, z, r, n=23):
    m.rod("graphite", (x, y, z), (x, y + .004, z), r, 64)
    pitch = 2 * r / (n + .5)
    if n == 23 and abs(r - .377) < 1e-9:
        pitch = .032
    for i in range(n):
        dz = (i - n // 2) * pitch
        h = (r ** 2 - dz * dz) ** .5
        m.rod(k, (x - h, y + .01, z + dz), (x + h, y + .01, z + dz), .006)
    m.rod("alloy", (x, y + .004, z), (x, y + .02, z), .082 * r / .377, 32)


def panto_twin(car, spec):
    m = Batch()
    for s in BOTH:
        for x in (5.8, 7.6):
            for i in range(6):
                m.rod("ivory", (x, 3.58 + i * .038, s * .511), (x, 3.607 + i * .038, s * .511),
                      .09 if i % 2 else .062)
        m.rod("cast", (5.655, 3.822, s * .511), (7.74, 3.822, s * .511), .049)
        m.rod("cast", (7.452, 3.821, s * .49), (6.18, 4.452, s * .065), .049)
        m.rod("cast", (6.18, 4.452, s * .065), (7.34, 5.047, s * .17), .031)
        m.rod("cast", (6.78, 4.155, s * .265), (6.78, 4.155, s * .459), .045, 24)
        m.rod("inox", (5.88, 3.831, s * .511), (6.78, 4.155, s * .423), .024, 20)
        m.rod("graphite", (7.19, 5.145, s * .704), (7.49, 5.145, s * .704), .021)
        m.box("graphite", 7.34 + s * .15, 5.155, 0, .065, .05, 1.493, .011)
        for x in (7.19, 7.49):
            m.tube("copper", [(x, 5.151, s * .7), (x, 5.131, s * .844), (x, 5.062, s * .959), (x, 4.982, s * 1.012)], .016)
    for x, y, z in ((7.45, 3.824, .564), (6.18, 4.452, .149), (7.34, 5.052, .483)):
        m.rod("cast", (x, y, -z), (x, y, z), .061, 24)
    for x in (7.19, 7.49):
        m.rod("alloy", (7.34, 5.05, 0), (x, 5.142, 0), .024)
    m.emit("pantograph_main", (6.7, 3.58, 0))


def hvac_split(car, spec):
    """Roof unit with side louvres on its condenser half and a smooth cover on the other."""
    m = Batch()
    x0, x1, xs, w, y0, y1 = (spec[k] for k in ("from", "to", "split", "half", "bottom", "top"))
    band = y0 + .125

    def cap(a, b, grow, top):
        pts = [(band, w + grow), (top - .10, w + grow), (top - .035, w - .03 + grow), (top - .008, w - .10 + grow), (top, w - .22 + grow)]
        return [[(x, y, z) for y, z in pts + [(y, -z) for y, z in pts[::-1]]] for x in (a, b)]
    m.solid("hvac", *cap(x0, xs - .004, 0, y1))
    m.solid("hvac", *cap(xs + .004, x1, 0, y1))
    m.solid("seam", *cap(xs - .004, xs + .004, -.012, y1 - .012))
    # Lower casing follows the roof camber.
    under = [(camber(car, z) - .02, z) for z in [w * i / 12 for i in range(-12, 13)]]
    m.solid("hvac", *[[(x, y, z) for y, z in [(band, w - .012), (band, -w + .012)] + under] for x in (x0 + .012, x1 - .012)])
    n = spec.get("louvres", 6)
    step = (xs - x0 - .12) / n
    for s in BOTH:
        for i in range(n):
            u = x0 + .08 + step * (i + .5)
            m.box("graphite", u, y1 - .10, s * (w + .001), step - .05, .105, .004, .001)
            for j in range(7):
                m.box("hvac", u, y1 - .145 + j * .015, s * (w + .006), step - .056, .006, .010, .002)
        for a, b in spec["slots"]:
            for i in range(round((b - a) / .085)):
                for j in range(2):
                    m.box("rubber", a + .04 + i * .085, band - .035 - j * .032, s * (w - .011), .055, .014, .003, .001)
        for i in range(9):
            u = x0 + .1 + (x1 - x0 - .2) * i / 8
            m.box("alloy", u, y0 + .03, s * (w + .004), .07, .05, .03, .005)
            m.rod("cast", (u, y0 + .03, s * (w + .02)), (u, y0 + .03, s * (w + .03)), .013, 6)
    # Two mesh grilles above the condenser fans, blades visible below.
    half = (xs - x0) / 4
    for i in (0, 1):
        u = x0 + half * (2 * i + 1)
        r = min(half - .07, w - .30)
        fan(m, "roof", u, y1 - .001, 0, r, 27)
        for k in range(8):
            a = k * pi / 4
            m.rod("cast", (u + (r + .03) * cos(a), y1 - .002, (r + .03) * sin(a)), (u + (r + .03) * cos(a), y1 + .006, (r + .03) * sin(a)), .011, 8)
    for z in (-.45, .45):
        m.box("seam", (xs + x1) / 2, y1 + .001, z, x1 - xs - .14, .004, .006, .001)
    if spec.get("mirror"):
        # Same unit turned round: louvred half towards +X.
        m.verts = [(x0 + x1 - x, -y, z) for x, y, z in m.verts]
    m.emit(spec["node"])


def hvac_domed(car, spec):
    """Vaulted roof unit: plain half, and a condenser half with two mesh fans and louvre grids on its slopes."""
    m = Batch()
    x0, x1, xs, w, y0, y1 = (spec[k] for k in ("from", "to", "split", "half", "bottom", "top"))
    band = spec["band"]  # height where the slotted apron meets the vault
    inner = w - .02
    rise = y1 - band - .012
    radius = (inner ** 2 + rise ** 2) / (2 * rise)

    def arc(z, d=0.0):
        return y1 - radius + (radius ** 2 - z ** 2) ** .5 + d

    def vault(a, b, k, d=0.0, g=0.0):
        pts = [(band, -inner + g)] + [(arc(-(inner - g) + 2 * (inner - g) * i / 32, d), -(inner - g) + 2 * (inner - g) * i / 32) for i in range(33)] + [(band, inner - g)]
        m.solid(k, *[[(x, y, z) for y, z in pts] for x in (a, b)])
    vault(x0 + .012, xs - .004, "hvac")
    vault(xs + .004, x1 - .012, "hvac")
    vault(xs - .004, xs + .004, "seam", -.010, .010)
    under = [(camber(car, z) - .02, z) for z in [w * i / 12 for i in range(-12, 13)]]
    apron = spec.get("apron", "hvac")
    m.solid(apron, *[[(x, y, z) for y, z in [(band, w), (band, -w)] + under] for x in (x0, x1)])
    for s in BOTH:
        m.box("seam", (x0 + x1) / 2, band + .004, s * (w - .012), x1 - x0 - .01, .008, .012, .002)
        # Two staggered rows of slots in groups along the apron.
        for a, b in spec["slots"]:
            n = max(1, round((b - a) / .075))
            for i in range(n):
                for j in range(spec.get("slotRows", 2)):
                    u = a + (b - a) * (i + .5) / n + (.018 if j % 2 else -.018)
                    m.box("rubber", u, band - .055 - j * .030, s * (w + .0005), .050, .014, .003, .001)
        for u in spec.get("bolts", []):
            m.box("alloy", u, y0 + .035, s * (w + .004), .05, .05, .02, .004)
            m.rod("cast", (u, y0 + .035, s * (w + .014)), (u, y0 + .035, s * (w + .024)), .012, 6)
        # Louvre grid on the slope: dark opening behind crossing bars.
        g = spec["grid"]
        lo, hi = g["z"]
        n = 8
        across = [lo + (hi - lo) * i / n for i in range(n + 1)]
        m.strip("graphite", *[[(x, arc(z, .002), s * z) for z in across] for x in (g["from"], g["to"])])
        for i in range(g["cols"] + 1):
            u = g["from"] + (g["to"] - g["from"]) * i / g["cols"]
            t = g.get("bar", .014)
            m.strip("hvac", *[[(x, arc(z, .008), s * z) for z in across] for x in (u - t, u + t)])
        for j in range(g["rows"] + 1):
            z = lo + (hi - lo) * j / g["rows"]
            m.box("hvac", (g["from"] + g["to"]) / 2, arc(z, .006), s * z, g["to"] - g["from"] + .03, .007, .020, .002)
    # Mesh discs bent over the crown, blades hinted below.
    r = spec["fan"]["r"]
    for u in spec["fan"]["x"]:
        rim = [(cos(i * pi / 24), sin(i * pi / 24)) for i in range(48)]
        for a, b, k, d0, d1 in ((r + .035, r, "hvac", .002, .014), (r, r - .012, "hvac", .014, .004)):
            m.join(k, *[[(u + q * c, arc(q * t, d), q * t) for c, t in rim] for q, d in ((a, d0), (b, d1))])
        for q0, q1 in ((0, .3), (.3, .6), (.6, 1)):
            m.join("graphite", *[[(u + q * r * c, arc(q * r * t, .003), q * r * t) for c, t in rim] for q in (q0 or .001, q1)])
        m.join("cast", *[[(u + q * c, arc(q * t, .006), q * t) for c, t in rim] for q in (.10, .001)])
        n = spec["fan"].get("wires", 25)
        for i in range(n):
            v = -r + 2 * r * (i + .5) / n
            half = (r * r - v * v) ** .5
            m.tube("cast", [(u - half + 2 * half * j / 2, arc(v, .010), v) for j in range(3)], .0035, 5)
            m.tube("cast", [(u + v, arc(-half + 2 * half * j / 8, .010), -half + 2 * half * j / 8) for j in range(9)], .0035, 5)
    if spec.get("mirror"):
        # Same unit turned round about its own centre.
        m.verts = [(x0 + x1 - x, -y, z) for x, y, z in m.verts]
    m.emit(spec["node"])


def panto_single(car, spec):
    """Single-arm pantograph: insulated base frame, lower arm, thrust rod, tubular upper frame, twin strips."""
    m = Batch()
    x, top = spec["head"], spec["contact"]
    px, kx, ky = spec["pivot"], spec["knee"][0], spec["knee"][1]
    b0, b1 = spec["base"]
    y = spec.get("frame", 3.79)
    for u in (b0 + .12, b1 - .12):
        for s in BOTH:
            m.lathe("insulator", (u, camber(car, .52) - .01, s * .52), (0, 1, 0),
                    [(0, .055)] + [(.02 + .026 * i + t, r) for i in range(6) for t, r in ((0, .052), (.006, .082), (.012, .084), (.02, .054))] + [(.18, .05)], 28)
            m.box("cast", u, camber(car, .52) + .004, s * .52, .2, .02, .17, .006)
    for s in BOTH:
        m.rod("cast", (b0, y, s * .52), (b1, y, s * .52), .036, 20)
    for u in (b0 + .12, px, b1 - .12):
        m.rod("cast", (u, y, -.52), (u, y, .52), .036, 20)
    m.rod("cast", (px, y + .04, -.30), (px, y + .04, .30), .062, 28)
    # Lower arm tapers to the knee, with cylinder and thrust rod alongside.
    m.rod("cast", (px, y + .04, 0), (kx, ky, 0), .058, 24, .045)
    m.rod("inox", (px - .32, y + .01, .13), (kx + .09, ky - .10, .07), .018, 14)
    m.rod("cast", (px - .32, y + .01, .05), (px - .32, y + .01, .2), .035, 16)
    m.rod("graphite", (px + .12, y + .03, -.16), (px + .62, y + .06, -.10), .062, 24)
    m.rod("inox", (px + .62, y + .06, -.10), (px + .84, y + .16, -.05), .022, 16)
    m.box("graphite", b1 - .22, y + .10, 0, .26, .2, .34, .03, 3)
    m.rod("cast", (kx, ky, -.17), (kx, ky, .17), .05, 24)
    m.tube("cast", [(kx, ky, 0), (kx + .09, ky - .05, .035), (kx + .09, ky - .10, .07)], .022, 10)
    hy = top - .10
    for s in BOTH:
        m.rod("cast", (kx, ky, s * .15), (x + .04, hy, s * .27), .026, 18, .021)
    for t in (.33, .66):
        u = kx + (x + .04 - kx) * t
        v = ky + (hy - ky) * t
        m.rod("cast", (u, v, -.15 - .12 * t), (u, v, .15 + .12 * t), .015, 12)
    m.tube("inox", [(kx + .03, ky + .05, .02), (x + .10, hy + .02, .02)], .011, 10)
    m.rod("cast", (x + .04, hy, -.50), (x + .04, hy, .50), .024, 18)
    # Head: two contact strips on springs with down-curved horns.
    for s in BOTH:
        m.box("cast", x + .02, hy + .025, s * .46, .36, .03, .05, .008)
        for u in (x - .14, x + .16):
            m.rod("cast", (u, hy + .03, s * .46), (u, top - .035, s * .46), .02, 14)
    for u in (x - .14, x + .16):
        m.box("graphite", u, top - .012, 0, .042, .024, 1.10, .006, 3)
        m.box("alloy", u, top - .033, 0, .05, .02, 1.16, .006, 3)
        for s in BOTH:
            m.tube("cast", spline([(u, top - .03, s * .56), (u, top - .034, s * .66), (u, top - .075, s * .78), (u, top - .15, s * .87), (u, top - .23, s * .905)], 5), .014, 12)
    if spec.get("turn"):
        # Written as if it stood at the front end; turned round about the middle of the car.
        m.verts = [(-a, -b, c) for a, b, c in m.verts]
        x = -x
    m.emit(spec.get("node", "pantograph_main"), (x, 3.58, 0))


HVAC = {"arched": hvac_arched, "split": hvac_split, "domed": hvac_domed}
PANTO = {"twin": panto_twin, "single": panto_single}


def equipment(car):
    for spec in car["hvac"]:
        HVAC[spec["type"]](car, spec)
    if car.get("pantograph"):
        PANTO[car["pantograph"]["type"]](car, car["pantograph"])
    # Further pantographs of the same car, for example a folded spare. Each names its own node.
    for spec in car.get("pantographs", []):
        PANTO[spec["type"]](car, spec)


__all__ = ["camber", "equipment", "fittings", "gutter", "walkways"]
