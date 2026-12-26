"""JR West 225-100 front: champagne face with a charcoal mask, leaf-shaped lamp units, waist bands and a split skirt.

Heights and widths come from car["nose"], read on straight front photographs scaled by the 2.95 m body; depths were
solved from an oblique photograph with known side dimensions. See docs/dispatch/reports/p4-fleet-batch-2.md.
"""
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline, taper_at
from surface import Plan, box, fill, frame, inside, loop, mirrored, offset, reveal, ring

UP_V = V(UP)


def line(points):
    """Piecewise smooth function through (u, y) points."""
    p = [(q.x, q.y) for q in spline([(a, b, 0) for a, b in points], 10)]

    def at(u):
        u = abs(u)
        for (a, y0), (b, y1) in zip(p, p[1:]):
            if u <= b:
                return y0 + (y1 - y0) * (u - a) / max(1e-9, b - a)
        return p[-1][1]
    return at


class Face(Plan):
    """Plan curve whose rear parts follow the tumblehome of the body sides."""

    def __init__(self, points, lean):
        super().__init__(points)
        self.lean = lean

    def place(self, u, y, lift=0.0):
        x, z, nx, nz = self.at(u)
        t = min(1, max(0, (abs(z) - .62) / .80))
        t = t * t * (3 - 2 * t)
        shift = taper_at(self.lean, y) * t
        return x + nx * lift - shift * .55 * max(0, nx) * t, y, z + nz * lift - (shift if z > 0 else -shift)

    def behind(self, x):
        """Curve length at which the flank has swept back to x."""
        for i in range(1, len(self.half)):
            a, b = self.half[i - 1][1], self.half[i][1]
            if b <= x < a:
                return self.run[i - 1] + (self.run[i] - self.run[i - 1]) * (a - x) / (a - b)
        return self.length


class Front:
    def __init__(self, car):
        self.car, self.n = car, car["nose"]
        n = self.n
        self.plan = Face(n["plan"], n.get("lean", car["body"]["taper"]))
        self.m, self.glass, self.fit, self.lights = Batch(), Batch(), Batch(), {}
        self.lines = {k: line([(self.u(p), p[1]) for p in v]) for k, v in n["lines"].items()}

    def u(self, p):
        """Curve length of a corner given as [z, y] or, on the flank, [null, y, x]."""
        return self.plan.u(p[0]) if p[0] is not None else self.plan.behind(p[2])

    def corners(self, points):
        """Outline from [z, y, radius] or [null, y, x, radius] corners."""
        return loop([(self.u(p), p[1], p[-1]) for p in points])


def between(low, high, a, b, step=.03):
    """Closed outline between two height functions over a..b."""
    n = max(2, round((b - a) / step))
    us = [a + (b - a) * i / n for i in range(n + 1)]
    return [(u, low(u)) for u in us] + [(u, high(u)) for u in us[::-1]]


BANDS = ("white", "brown", "blue", "khaki")


def bands(f, a, b, lift, holes, on=lambda p: p):
    """Four waist bands, drawn as parts of the sheet itself."""
    g = f.lines
    for k, high, low in zip(BANDS, ("white", "brown", "blue", "khaki"), ("brown", "blue", "khaki", "foot")):
        fill(f.m, "band_" + k, f.plan, on(between(g[low], g[high], a, b)), holes, .05, lift)


def face(f):
    n, m, plan, g = f.n, f.m, f.plan, f.lines
    post, low, end = n["post"], n["foot"], plan.length
    lift = n["centre"]["lift"]
    window = f.corners(n["window"]["outline"])
    lamp = f.corners(n["lamp"]["outline"])
    rear = [(f.u(p), p[1]) for p in n["maskRear"]]     # rear edge of the mask, upwards
    a = plan.u(post)
    for s in BOTH:
        def on(points):
            return points if s > 0 else mirrored(points)
        # Charcoal mask with the side window, silver from there back and down.
        us = [a + (rear[0][0] - a) * i / 30 for i in range(31)]
        brow = [(rear[-1][0] + (a - rear[-1][0]) * i / 24) for i in range(25)]
        mask = [(u, g["mask"](u)) for u in us[:-1]] + rear[:-1] + [(u, g["brow"](u)) for u in brow]
        fill(m, "charcoal", plan, on(mask), [on(window)], .05)
        back = [rear[-1][0] + (end - rear[-1][0]) * i / 10 for i in range(11)]
        waist = [a + (end - a) * i / 44 for i in range(45)]
        silver = [(u, g["white"](u)) for u in waist] + [(u, g["brow"](u)) for u in back[::-1]][:-1] + rear[::-1] + \
                 [(u, g["mask"](u)) for u in us[:-1][::-1]]
        fill(m, "silver", plan, on(silver), [on(lamp)], .05)
        bands(f, a, end, 0, [], on)
        fill(m, "silver", plan, on(between(lambda u: low, g["foot"], a, end)), [], .06)
        side_window(f, on, window)
        cluster(f, on, lamp, s)
    centre(f, lift)


def side_window(f, on, window):
    """Curved cab pane in a black seal, printed black along its lower edge."""
    m, plan = f.m, f.plan
    w = f.n["window"]
    seal = offset(window, -w["seal"])
    m.join("rubber", ring(plan, on(window), 0), ring(plan, on(offset(window, -.004)), .0025))
    m.join("rubber", ring(plan, on(offset(window, -.004)), .0025), ring(plan, on(seal), .0005))
    m.join("rubber", ring(plan, on(seal), .0005), ring(plan, on(offset(seal, -.002)), -.004))
    zone = offset(seal, -.002)
    print_ = offset(zone, -w["frit"])
    fill(m, "frit", plan, on(zone), [on(print_)], .07, -.0042)
    fill(f.glass, "cab_glass", plan, on(print_), step=.06, lift=-.004)
    m.join("frit", ring(plan, on(zone), -.05), ring(plan, on(zone), -.004))


def centre(f, lift):
    """Raised middle panel: sign window above, gangway door below, the bands running across."""
    n, m, plan, g = f.n, f.m, f.plan, f.lines
    a, c, d = plan.u(n["post"]), n["centre"], n["door"]
    low = line([(plan.u(z), y) for z, y in c["foot"]])
    opening = loop([(-d["half"], d["y0"], .04), (d["half"], d["y0"], .04), (d["half"], d["y1"], .07), (-d["half"], d["y1"], .07)])
    q = c["sign"]
    sign = loop([(-q["half"], q["y0"], .012), (q["half"], q["y0"], .012), (q["half"], q["y1"], .012), (-q["half"], q["y1"], .012)])
    fill(m, "charcoal", plan, between(g["mask"], g["brow"], -a, a), [opening, sign], .06, lift)
    fill(m, "silver", plan, between(g["white"], g["mask"], -a, a), [opening], .06, lift)
    bands(f, -a, a, lift, [opening])
    fill(m, "silver", plan, between(low, g["foot"], -a, a), [opening], .05, lift)
    # Returns of the raised panel; paint follows the bands.
    steps = [("silver", low, g["foot"])] + [("band_" + k, g[b], g[t]) for k, t, b in
                                           zip(BANDS[::-1], ("khaki", "blue", "brown", "white"), ("foot", "khaki", "blue", "brown"))] + \
            [("silver", g["white"], g["mask"]), ("charcoal", g["mask"], g["brow"])]
    for s in BOTH:
        u = s * a
        for k, y0, y1 in steps:
            y0, y1 = y0(u), y1(u)
            quad = [plan.place(u, y0, -.004), plan.place(u, y1, -.004), plan.place(u, y1, lift), plan.place(u, y0, lift)]
            m.face(k, quad if s > 0 else quad[::-1])
        # Dark joint beside the panel.
        m.strip("rubber", *[[plan.place(u + s * e, y, .0006) for y in (n["foot"], 1.6, 2.4, g["brow"](a) - .01)] for e in ((0, .006) if s < 0 else (.006, 0))])
    # Sign window.
    m.join("rubber", ring(plan, sign, lift), ring(plan, offset(sign, -.006), lift - .006))
    zone = offset(sign, -.006)
    m.join("frit", ring(plan, zone, -.08), ring(plan, zone, lift - .006))
    fill(f.glass, "cab_glass", plan, zone, step=.09, lift=lift - .006)
    door(f, opening, lift)


def door(f, opening, lift):
    """Emergency door set back in its frame, hinged on the reader's right."""
    n, m, fit, plan, g = f.n, f.m, f.fit, f.plan, f.lines
    d = n["door"]
    back = lift - d["depth"]
    m.join("charcoal", ring(plan, opening, back - .012), ring(plan, opening, lift))
    leaf = offset(opening, -d["gap"])
    fill(m, "rubber", plan, opening, [offset(leaf, -.03)], .1, back - .010)
    w = d["window"]
    win = loop([(w["u"] + a * w["w"] / 2, w["y"] + b * w["h"] / 2, w["r"]) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    y0, y1 = d["y0"] + d["gap"], d["y1"] - d["gap"]
    half = d["half"] - d["gap"]

    def cut(low, high):
        """Part of the leaf between two height functions, its rounded corners kept."""
        ys = [p for p in between(lambda u: max(y0, low(u)), lambda u: min(y1, high(u)), -half, half)]
        return ys
    fill(m, "charcoal", plan, clip(leaf, g["mask"], True), [win], .06, back)
    fill(m, "silver", plan, cut(g["white"], g["mask"]), [], .06, back)
    for k, t, b in zip(BANDS, ("white", "brown", "blue", "khaki"), ("brown", "blue", "khaki", "foot")):
        fill(m, "band_" + k, plan, cut(g[b], g[t]), [], .06, back)
    fill(m, "silver", plan, cut(lambda u: y0, g["foot"]), [], .06, back)
    m.join("charcoal", ring(plan, leaf, back - .02), ring(plan, leaf, back))
    # Window with a black seal, a lining ring behind the glass.
    m.join("rubber", ring(plan, win, back), ring(plan, offset(win, -.004), back + .003))
    m.join("rubber", ring(plan, offset(win, -.004), back + .003), ring(plan, offset(win, -.016), back - .003))
    fill(f.glass, "cab_glass", plan, offset(win, -.016), step=.08, lift=back - .003)
    m.join("cabwall", ring(plan, offset(win, -.018), back - .05), ring(plan, offset(win, -.016), back - .004))
    # Lever handle on the left, small cover plates, set number in the lower corner of the glass.
    z, y = d["handle"]
    fit.rod("graphite", plan.place(z, y, back - .002), plan.place(z, y, back + .022), .017, 20)
    fit.box("graphite", *plan.place(z + .062, y, back + .022), .012, .020, .150, .005, 3)
    q = n["setNumber"]
    rx, ry, rw, rh = q["rect"]
    fit.plate(plan.place(q["z"], q["y"], back + .0020), (0, 0, -1), q["w"], q["h"], [rx, ry, rw, rh], inset=0, k="decals")


def clip(points, height, above):
    """Part of a closed outline above or below a height function."""
    out = []
    for p, q in zip(points, points[1:] + points[:1]):
        n = max(1, int(abs(q[0] - p[0]) / .03))
        run = [(p[0] + (q[0] - p[0]) * i / n, p[1] + (q[1] - p[1]) * i / n) for i in range(n + 1)]
        for a, b in zip(run, run[1:]):
            da, db = a[1] - height(a[0]), b[1] - height(b[0])
            if (da >= 0) == above:
                out.append(a)
            if (da >= 0) != (db >= 0):
                t = da / (da - db)
                out.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t))
    # Follow the cut line back.
    lows = [i for i, p in enumerate(out) if abs(p[1] - height(p[0])) < 1e-3]
    if len(lows) == 2:
        i, j = lows
        a, b = (out[i], out[j]) if j == i + 1 else (out[j], out[i])
        n = max(2, int(abs(b[0] - a[0]) / .03))
        mid = [(a[0] + (b[0] - a[0]) * k / n, height(a[0] + (b[0] - a[0]) * k / n)) for k in range(1, n)]
        out = out[:i + 1] + mid + out[i + 1:] if j == i + 1 else out + mid
    return out


def cluster(f, on, lamp, s):
    """Leaf-shaped unit: amber fog lamp inside, white head lamp, red block outside, under one smoked cover."""
    n, m, plan = f.n["lamp"], f.m, f.plan
    deep = -n["deep"]
    m.join("rubber", ring(plan, on(lamp), 0), ring(plan, on(offset(lamp, -.004)), .002))
    m.join("rubber", ring(plan, on(offset(lamp, -.004)), .002), ring(plan, on(offset(lamp, -n["rim"])), -.004))
    inner = offset(lamp, -n["rim"])
    floor = offset(inner, -.010)
    m.join("lamp_case", ring(plan, on(floor), deep), ring(plan, on(inner), -.005))
    fill(m, "lamp_case", plan, on(floor), step=.05, lift=deep)
    fill(f.glass, "lamp_cover", plan, on(inner), step=.045, lift=-.003)
    head, tail = Batch(), Batch()
    for key, side in (("fog", .25), ("head", .75)):
        q = n[key]
        u = s * plan.u(q["z"])
        x, z, nx, nz = plan.at(u)
        c, axis = V(plan.place(u, q["y"], deep)), V((nx, 0, nz))
        axis = (axis + V((1, 0, 0)) * 1.2).normalized()   # the lamps look ahead, not square to the flank
        r = q["r"]
        m.lathe("lamp_ring", c, axis, [(-.004, r + .006), (.026, r + .006), (.029, r + .002), (.020, r - .003), (.008, r - .010)], 36)
        right = axis.cross(UP_V).normalized()
        up = right.cross(axis)

        def disc(centre, rad, k=20):
            """Lens dome; u of the texture picks the colour of this lamp."""
            pts = [[centre + right * (rad * a * cos(t)) + up * (rad * a * sin(t)) + axis * h for t in (i * 2 * pi / k for i in range(k))] for a, h in ((1, 0), (.8, .0035), (.42, .0058))]
            for a, b in zip(pts, pts[1:]):
                for i in range(k):
                    head.face("head", [a[i - 1], a[i], b[i], b[i - 1]], [(side, .5)] * 4)
            head.face("head", pts[-1], [(side, .5)] * k)
        base = c + axis * .009
        # LED chips in rings on a bright reflector plate.
        m.lathe("lamp_reflector", c, axis, [(.004, r - .008), (.009, r - .008)], 36)
        for count, rad, size in q["chips"]:
            for i in range(count):
                t = 2 * pi * i / count + q.get("turn", 0)
                disc(base + right * (rad * cos(t)) + up * (rad * sin(t)), size, 14)
    # Tail lamp: red block filling the outer end, inner edge hollowed round the head lamp.
    q = n["tail"]
    zone = [p for p in offset(inner, -q["inset"])]
    cu, cy = plan.u(n["head"]["z"]), n["head"]["y"]
    cut = q["from"]
    out = []
    for p, r in zip(zone, zone[1:] + zone[:1]):
        da, db = [((v[0] - cu) ** 2 + (v[1] - cy) ** 2) ** .5 - cut if v[0] > cu else -1 for v in (p, r)]
        if da >= 0:
            out.append(p)
        if (da >= 0) != (db >= 0):
            t = da / (da - db)
            out.append((p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t))
    ends = [i for i, p in enumerate(out) if abs(((p[0] - cu) ** 2 + (p[1] - cy) ** 2) ** .5 - cut) < .004]
    if len(ends) >= 2:
        # The hollow side is an arc round the head lamp.
        from math import atan2
        i = next(i for i in range(len(out)) if i in ends and (i + 1) % len(out) in ends)
        a, b = out[i], out[(i + 1) % len(out)]
        t0, t1 = atan2(a[1] - cy, a[0] - cu), atan2(b[1] - cy, b[0] - cu)
        arc = [(cu + cut * cos(t0 + (t1 - t0) * k / 10), cy + cut * sin(t0 + (t1 - t0) * k / 10)) for k in range(1, 10)]
        out = out[:i + 1] + arc + out[i + 1:]
    lift = deep + .016
    tail.join("tail", ring(plan, on(out), deep), ring(plan, on(out), lift))
    fill(tail, "tail", plan, on(out), step=.05, lift=lift)
    f.lights[s] = head, tail


def hood(f):
    """Painted roof end: the brow line runs back and up into the cab roof, which stands a little above the steel roof."""
    n, m, plan, g = f.n, f.m, f.plan, f.lines
    h, rear = n["hood"], n["roofEnd"]
    n1 = 44
    us = [plan.length * (i / n1) for i in range(n1 + 1)]
    back = [(q.x, q.y) for q in spline([(z, y, 0) for z, y in h["rear"]], 8)]
    run = [0]
    for a, b in zip(back, back[1:]):
        run.append(run[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5)

    def rear_at(t):
        d = run[-1] * t
        j = next((k for k in range(1, len(run)) if run[k] >= d - 1e-9), len(run) - 1)
        q = (d - run[j - 1]) / max(1e-9, run[j] - run[j - 1])
        return back[j - 1][0] + (back[j][0] - back[j - 1][0]) * q, back[j - 1][1] + (back[j][1] - back[j - 1][1]) * q
    taus = [0, .004, .012, .025, .045, .07, .10, .14, .19, .25, .32, .40, .50, .62, .76, .88, 1]
    rows = []
    post = plan.u(n["post"])
    for tau in taus:
        row = []
        for u in us:
            t = u / plan.length
            x0, _, z0 = plan.place(u, g["brow"](u), n["centre"]["lift"] * max(0, 1 - max(0, u - post) / .12))
            y0 = g["brow"](u)
            # Same distance from the edge for every row, so the rolled lip keeps an even radius.
            x = x0 - (x0 - rear) * tau
            z1, y1 = rear_at(t)
            d = x0 - x
            q = min(1, d / (h["run"] * (.45 + .55 * (1 - t))))
            a = 1 - (1 - q) ** 2.3
            row.append((x, y0 + (y1 - y0) * a, z0 + (z1 - z0) * (1 - (1 - tau) ** 1.6)))
        rows.append(row)
    for s in BOTH:
        for a, b in zip(rows, rows[1:]):
            p, q = [[(x, y, s * z) for x, y, z in r] for r in (a, b)]
            m.strip("silver", *((q, p) if s > 0 else (p, q)))
        # Edge folded behind the mask, and the step down to the steel roof.
        a = [(x, y, s * z) for x, y, z in rows[0]]
        b = [(x - .02, y - .004, s * z) for x, y, z in rows[0]]
        m.strip("silver", *((a, b) if s > 0 else (b, a)))
        e = [(x, y, s * z) for x, y, z in rows[-1]]
        low = [(x - .001, y - h["step"], z * .995) for x, y, z in e]
        m.strip("silver", *((e, low) if s > 0 else (low, e)))
    q = h.get("cover")
    if q:
        # Small cover plate above the sign.
        x = q["x"]
        y = min(((abs(p[0] - x), p[1]) for p in [r[0] for r in rows]))[1]
        m.box("graphite", x, y + .010, 0, .16, .035, q["w"], .010, 3)


def signs(f):
    for item in f.n["signs"]:
        b = Batch()
        u = f.plan.u(item["z"])
        c = V(f.plan.place(u, item["y"], -item["depth"]))
        x, z, nx, nz = f.plan.at(u)
        right = V((0, 0, -1))
        a, h = item["w"], item["h"]
        if item.get("follow"):
            # Flat panel on the chord of the curved windscreen, so that neither end touches the glass.
            ends = [V(f.plan.place(f.plan.u(item["z"] + e * (a / 2 + item["rim"])), item["y"], -item["depth"])) for e in (1, -1)]
            right, c = (ends[1] - ends[0]).normalized(), (ends[0] + ends[1]) / 2
        out = [c + right * p + UP_V * q for p, q in outline(a + 2 * item["rim"], h + 2 * item["rim"], .006, 3)]
        f.m.face("frit", [p - V((.0012, 0, 0)) for p in out])
        # The housing stays behind the outer end of a sign that follows the curve of the windscreen.
        f.m.box("graphite", c.x - .035 - abs(right.x) * a / 2, c.y, c.z, .06, h + .02, (a + .02) * abs(right.z), .006)
        b.panel(item["material"], c, right, UP_V, a, h)
        b.emit(item["node"])


def wiper(f, item):
    """Arm on a boss below the glass, blade hung upright from its tip."""
    m, plan = Batch(), f.plan
    pz, py = item["pivot"]
    tz, ty = item["tip"]
    out = item.get("out", .045)
    lift = item.get("lift", 0)

    def p(z, y, d):
        return V(plan.place(plan.u(z), y, d + lift))
    base = p(pz, py, 0)
    m.rod("rubber", base, p(pz, py, out - .006), .024, 22)
    m.rod("cast", p(pz, py, out - .006), p(pz, py, out + .008), .016, 6)
    dz, dy = tz - pz, ty - py
    size = (dz * dz + dy * dy) ** .5
    nz, ny = -dy / size * item.get("gap", .016), dz / size * item.get("gap", .016)
    for k, r in ((1, .0075), (-1, .0052)) if item.get("twin", True) else ((0, .0075),):
        m.rod("frit", p(pz + nz * k, py + ny * k, out), p(tz + nz * k * .5, ty + ny * k * .5, out - .006), r, 10)
    m.box("frit", *p(pz + dz * .12, py + dy * .12, out), .016, .10, .034, .006, 3)
    m.box("frit", *p(tz, ty, out - .010), .014, .050, .024, .004, 3)
    (az, ay), (bz, by) = item["blade"]
    m.rod("rubber", p(az, ay, out - .034), p(bz, by, out - .034), .0062, 10)
    m.rod("frit", p(az + (bz - az) * .05, ay + (by - ay) * .05, out - .022), p(az + (bz - az) * .95, ay + (by - ay) * .95, out - .022), .0048, 8)
    for t in (.12, .5, .88):
        m.rod("frit", p(az + (bz - az) * t, ay + (by - ay) * t, out - .034), p(az + (bz - az) * t, ay + (by - ay) * t, out - .014), .006, 8)
    m.emit("cab_wiper_" + item["name"], tuple(base))


def fittings(f):
    n, fit, plan = f.n, f.fit, f.plan
    for g in n["grabs"]:
        u0, u1 = plan.u(g["z"][0]), plan.u(g["z"][1])
        pts = [plan.place(u0 + (u1 - u0) * i / 8, g["y"], g["out"]) for i in range(9)]
        fit.tube("charcoal", [plan.place(u0, g["y"], -.002), *pts, plan.place(u1, g["y"], -.002)], .0085, 12)
        for u in (u0, u1):
            fit.box("charcoal", *plan.place(u, g["y"], .002), .006, .026, .040, .002)
    # Fixed step plate at the foot of the gangway door, on three hinges.
    t = n["tread"]
    x0 = plan.at(0)[0] + n["centre"]["lift"]
    w, y0, y1 = t["w"], t["y"][0], t["y"][1]
    prof = loop([(-w / 2, y0, .01), (w / 2, y0, .01), (w / 2, y0 + (y1 - y0) * .62, .03), (w * .36, y1, .05), (-w * .36, y1, .05), (-w / 2, y0 + (y1 - y0) * .62, .03)])
    a, b = [[(x0 + d, y, z) for z, y in prof] for d in (.012, .034)]
    fit.join("tread", a, b)
    fit.face("tread", a)
    fit.face("tread", b[::-1])
    fit.box("tread", x0 + .020, y0 - .012, 0, .05, .022, w + .06, .005, 3)
    for z in (-w * .37, 0, w * .37):
        fit.box("tread", x0 + .040, y0 + .022, z, .030, .055, .014, .003)
        fit.box("tread", x0 + .040, y0 + .022, z + (.030 if z <= 0 else -.030), .030, .055, .014, .003)
        fit.rod("cast", (x0 + .045, y0 + .020, z - .04), (x0 + .045, y0 + .020, z + .04), .007, 12)
    for z in (-w * .37, w * .37):
        fit.rod("rubber", (x0 + .0335, y1 - .07, z), (x0 + .0350, y1 - .07, z), .012, 18)
    q = n["carNumber"]
    c = plan.place(plan.u(q["z"]), q["y"], .0022)
    x, z, nx, nz = plan.at(plan.u(q["z"]))
    fit.plate(c, (nz, 0, -nx), q["w"], q["h"], q["rect"], inset=0, k="decals")
    fenders(f)
    for item in n["wipers"]:
        wiper(f, item)


def fenders(f):
    """Fall-protection wings, folded alongside the front corner: silver shell, black rubber lip, dark hinge box."""
    n, plan = f.n["fender"], f.plan
    for s, side in SIDES:
        m = Batch()
        bx, by, bw, bh = n["box"]
        u = plan.u(bx)
        e = loop([(s * (u + a * bw / 2), by + b * bh / 2, .018) for a, b in (((-1, -1), (1, -1), (1, 1), (-1, 1)) if s > 0 else ((1, -1), (-1, -1), (-1, 1), (1, 1)))], 4)
        rows = [ring(plan, e, d) for d in (-.002, n["boxOut"] - .015)] + [ring(plan, offset(e, -.015), n["boxOut"])]
        for a, b in zip(rows, rows[1:]):
            m.join("charcoal", b, a)
        m.face("charcoal", rows[-1][::-1])
        # Wing: (height, x of the rear edge, x of the front edge, distance from the centre line).
        sec = n["wing"]
        t = n["t"]

        def point(row, q, d):
            y, xr, xf, z, toe = row
            x = xr + (xf - xr) * q
            return x, y, s * (z - toe * q + d)
        cuts = (0, .10, .28, .46, .62, .80, .94, 1)
        grid = [[point(r, q, t * (1 if .08 < q < .95 else .55)) for q in cuts] for r in sec]
        inner = [[point(r, q, 0) for q in cuts] for r in sec]
        split = n.get("split", 4)      # the lip in front of this column is rubber
        for a, b, c, d in zip(grid, grid[1:], inner, inner[1:]):
            for i in range(len(cuts) - 1):
                k = "fender" if i < split else "rubber"
                quad = [a[i], a[i + 1], b[i + 1], b[i]]
                m.face(k, quad if s > 0 else quad[::-1])
                quad = [c[i], d[i], d[i + 1], c[i + 1]]
                m.face("charcoal" if i < split else "rubber", quad if s > 0 else quad[::-1])
            for i in (0, -1):
                quad = [a[i], b[i], d[i], c[i]]
                m.face("fender" if i == 0 else "rubber", quad if (s > 0) == (i == 0) else quad[::-1])
        for g, c, up in ((grid[0], inner[0], False), (grid[-1], inner[-1], True)):
            for i in range(len(cuts) - 1):
                quad = [g[i], g[i + 1], c[i + 1], c[i]]
                m.face("fender" if i < split else "rubber", quad if (s > 0) != up else quad[::-1])
        # Two arms between the hinge box and the wing.
        for y in n["arms"]:
            a = plan.place(s * (u + bw * .30), y, n["boxOut"] * .6)
            row = min(sec, key=lambda r: abs(r[0] - y))
            m.rod("graphite", a, point(row, .35, .002), .016, 14)
        m.emit("cab_fender_" + side)


def bumper(f):
    """Projecting lower lip of the painted front, open in the middle for the coupler."""
    n, m, plan = f.n["bumper"], f.m, f.plan
    y0, y1, out = n["y"][0], n["y"][1], n["out"]
    a, b = plan.u(n["inner"]), plan.behind(n["rear"])
    N = 40

    def lift(u):
        return out * min(1, (b - u) / n["fade"]) ** .8 if u < b else 0
    for s in BOTH:
        us = [a + (b - a) * i / N for i in range(N + 1)]
        rows = []
        for y, d in ((y1, -.004), (y1, .75), (y1 - .012, 1), (y0 + .012, 1), (y0, .8), (y0, -1)):
            row = []
            for i, u in enumerate(us):
                w = u - (n["skew"] * (y1 - y) / (y1 - y0) if i == 0 else 0)   # inner end leans in towards the bottom
                row.append(plan.place(s * w, y, lift(u) * d if d > 0 else (-.004 if d > -.5 else -.05)))
            rows.append(row)
        for p, q in zip(rows, rows[1:]):
            m.strip("silver", *((q, p) if s > 0 else (p, q)))
        end = [r[0] for r in rows]
        m.face("silver", end if s > 0 else end[::-1])


def skirt(f):
    """Two painted skirt plates wrapped round the corners, joined by a bar across the track."""
    k, m, plan = f.n["skirt"], f.m, f.plan
    out, inner = k["lift"], plan.u(k["inner"])
    edge = [(f.u(p), p[1]) for p in k["edge"]]          # outer edge, downwards
    top, bar, low = k["top"], k["bar"], k["bottom"]
    foot = edge[-1][0]
    outer = [(-foot, low), (foot, low)] + [(u, y) for u, y in edge[::-1][1:]] + [(inner, top)] + \
            [(inner, bar), (-inner, bar)] + [(-inner, top)] + [(-u, y) for u, y in edge[:-1]]
    fill(m, "silver", plan, outer, [], .06, out)
    back = ring(plan, outer, out - .012)
    m.join("silver", back, ring(plan, outer, out))
    # Rear face: the same sheet seen from behind.
    g = Batch()
    fill(g, "graphite", plan, outer, [], .10, out - .012)
    for quad in g.faces:
        pts = [g.verts[i] for i in quad]
        m.face("graphite", [(x, z, -y) for x, y, z in pts[::-1]])
    for s in BOTH:
        # Access lid with two screws.
        l0, l1, y0, y1 = plan.u(k["lid"][0]), plan.u(k["lid"][1]), k["lid"][2], k["lid"][3]
        lid = loop([(s * l0, y0, .03), (s * l1, y0, .004), (s * l1, y1, .004), (s * l0, y1, .004)][::1 if s > 0 else -1], 5)
        a, b = ring(plan, lid, out + .0008), ring(plan, offset(lid, -.005), out + .0008)
        m.join("rubber", b, a)
        for y in k["screws"]:
            c = V(plan.place(s * (l0 + .035), y, out))
            m.lathe("cast", c, (1, 0, 0), [(0, .011), (.006, .011), (.009, .006)], 18)
        # Brackets up to the body.
        q = k.get("number")
        if q:
            # Car number on the flank of the plate.
            u = s * plan.behind(q["x"])
            x, z, nx, nz = plan.at(u)
            m.plate(plan.place(u, q["y"], out + .0015), (nz, 0, -nx), q["w"], q["h"], q["rect"], inset=0, k="decals")
        for z in (k["inner"] + .05, k["inner"] + .13, 1.10, 1.20):
            c = plan.place(s * plan.u(z), (top + .90) / 2, -.03)
            m.box("silver", c[0], c[1], c[2], .05, .92 - top + .04, .012, .002)
    m.box("graphite", plan.at(0)[0] - .55, .87, 0, .80, .05, 2.0, .01)


def coupler(f):
    """Tight-lock coupler with the electric head hung below, its cross beam and two hose cabinets."""
    c, m = f.n["coupler"], f.m
    x, y, k = c["face"], c["y"], "coupler"
    m.rod(k, (x - .85, y, 0), (x - .22, y, 0), .070, 28)
    m.box(k, x - .22, y, 0, .22, .22, .24, .03, 4)
    # Upper and lower eye plates of the coupler face.
    for e, h in ((1, .080), (-1, .085)):
        yy = y + e * .130
        prof = loop([(-.150, yy - h / 2, .02), (.150, yy - h / 2, .02), (.165, yy + h / 2, .03), (-.120, yy + h / 2, .03)], 4)
        a, b = [[(u, v, -z) for z, v in prof] for u in (x - .11, x - .015)]
        m.join("rust", b, a)
        m.face("rust", b)
        m.face("rust", a[::-1])
        for z, r in ((0, .036), (-.085, .024), (.085, .024)):
            m.lathe("rust", (x - .017, yy, z), (1, 0, 0), [(0, r), (.007, r), (.009, r * .75), (.002, r * .6)], 26)
            m.lathe("rubber", (x - .016, yy, z), (1, 0, 0), [(0, r * .6), (.002, r * .6)], 22)
    m.box(k, x - .055, y, .165, .09, .30, .035, .008, 3)
    m.box(k, x - .055, y, -.165, .09, .26, .035, .008, 3)
    base = [(x - .06, y + b, .065 + a) for a, b in ((-.070, -.085), (.075, -.085), (.075, .085), (-.070, .085))]
    tip = [(x + .075, y + b * .32, .050 + a * .32) for a, b in ((-.070, -.085), (.075, -.085), (.075, .085), (-.070, .085))]
    m.join("cone", base[::-1], tip[::-1])
    m.face("cone", tip[::-1])
    m.box("rubber", x - .062, y, -.075, .004, .165, .115, .001)
    # Electric head: lid drum with the car number.
    e = c["electric"]
    ye, w = e["y"], e["w"]
    m.box("tread", x + e["dx"] - .06, ye, 0, .13, e["h"], w, .035, 6)
    m.box(k, x + e["dx"] - .08, ye - e["h"] / 2 - .06, 0, .10, .04, w + .08, .006)
    for s in BOTH:
        m.box(k, x + e["dx"] - .06, ye + .02, s * (w / 2 + .028), .10, e["h"] + .13, .020, .005, 3)
        m.rod(k, (x + e["dx"] - .03, ye + .01, s * (w / 2 + .03)), (x + e["dx"] - .03, ye + .01, s * (w / 2 + .062)), .024, 18)
        # Beam arms cranked down beside the coupler.
        m.tube(k, rounded([(x - .28, .74, s * .16), (x - .30, .66, s * .28), (x - .32, .585, s * .36), (x - .32, .585, s * .56)], .05, 5), .034, 14)
        # Hose cabinet with a slotted window.
        m.box(k, x - .30, .74, s * .515, .11, .20, .125, .010, 3)
        m.box("rubber", x - .243, .745, s * .515, .004, .085, .062, .010)
        for i in range(3):
            m.box(k, x - .240, .725 + i * .022, s * .515, .004, .008, .05, .001)
        m.tube("rubber", spline([(x - .34, .72, s * .42), (x - .26, .55, s * .45), (x - .34, .40, s * .40), (x - .5, .42, s * .30)], 6), .018, 12)
    m.box("graphite", x - .62, .60, 0, .30, .50, 1.15, .02)
    m.box("graphite", x - .52, .94, 0, .40, .08, 1.9, .01)
    q = e["number"]
    m.plate((x + e["dx"] + .0062, ye + .004, 0), (0, 0, -1), q["w"], q["h"], q["rect"], inset=0, k="decals")


def inner_wall(f):
    """Lining of the nose under the windows, so that the outside paint does not show in the cab."""
    m, plan = f.m, f.plan
    n = 28
    us = [plan.length * i / n * .985 for i in range(-n, n + 1)]
    for a, b in zip(us, us[1:]):
        top = 1.785 if min(abs(plan.at(a)[1]), abs(plan.at(b)[1])) < .33 else 2.235
        ys = [1.125, 1.45, 1.785] if top < 2 else [1.125, 1.45, 1.785, top]
        for y0, y1 in zip(ys, ys[1:]):
            m.face("cabwall", [plan.place(b, y0, -.050), plan.place(a, y0, -.050), plan.place(a, y1, -.050), plan.place(b, y1, -.050)])


def front(car):
    f = Front(car)
    n, plan = f.n, f.plan
    face(f)
    inner_wall(f)
    hood(f)
    bumper(f)
    skirt(f)
    coupler(f)
    us = [plan.length * i / 40 for i in range(-40, 41)]
    f.m.strip("silver", ring(plan, [(u, n["foot"]) for u in us]), ring(plan, [(u, n["foot"]) for u in us], -.05))
    f.m.box("graphite", plan.at(0)[0] - .42, 1.055, 0, .60, .10, 2.30, .02)
    signs(f)
    f.m.emit("cab_front_assembly")
    f.glass.emit("cab_windscreen")
    fittings(f)
    f.fit.emit("cab_front_fittings")
    for s, side in SIDES:
        head, tail = f.lights[s]
        head.emit("light_head_" + side)
        tail.emit("light_tail_" + side)


__all__ = ["front", "inside", "reveal", "frame", "box"]
