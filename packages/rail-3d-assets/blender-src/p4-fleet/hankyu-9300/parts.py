"""Hankyu 9300 front: vertical face swept back in plan, metal gangway surround, cream dome over the roof end.

Heights and widths come from car["nose"], read on front photographs scaled by the 2.78 m body and on the side
elevation. See docs/dispatch/reports/p4-fleet-batch-1.md. The driving cab is in desk.py.
"""
import desk
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline
from surface import Plan, box, fill, frame, loop, mirrored, offset, reveal, ring


def curve(points, n):
    """n + 1 points at equal arc length along a spline through (z, y) points."""
    p = [(q.x, q.y) for q in spline([(a, b, 0) for a, b in points], 10)]
    run = [0]
    for a, b in zip(p, p[1:]):
        run.append(run[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5)
    out = []
    for i in range(n + 1):
        d = run[-1] * i / n
        j = next((k for k in range(1, len(run)) if run[k] >= d - 1e-9), len(run) - 1)
        t = (d - run[j - 1]) / max(1e-9, run[j] - run[j - 1])
        out.append((p[j - 1][0] + (p[j][0] - p[j - 1][0]) * t, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * t))
    return out


class Front:
    def __init__(self, car):
        self.n = n = car["nose"]
        self.plan = Plan(n["plan"])
        self.m, self.glass, self.fit = Batch(), Batch(), Batch()

    def outline(self, points):
        """Loop from [z, y, radius] corners given in front elevation."""
        return loop([(self.plan.u(z), y, r) for z, y, r in points])

    def brow(self):
        """Lower edge of the cream paint as (u, y), from the surround to the body side."""
        return [(self.plan.u(z), y) for z, y in curve(self.n["brow"], 26)]


def face(car, f):
    n, m, plan = f.n, f.m, f.plan
    half, foot = n["surround"]["half"], n["foot"]
    edge = plan.length
    brow = f.brow()
    window = f.outline(n["window"]["outline"])
    lamp = n["cluster"]
    dish = loop([(plan.u(lamp["z"]) + a * lamp["recess"][0] / 2, lamp["y"] + b * lamp["recess"][1] / 2, .045) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    u0 = plan.u(half)
    side = [(u0, foot), (edge, foot)] + brow[::-1]
    clear = n["window"]["clear"]
    w, t = n["window"]["frame"]
    inner = offset(window, -w)
    for s in BOTH:
        def on(points):
            return points if s > 0 else mirrored(points)
        fill(m, "maroon", plan, on(side), [on(offset(window, -.006)), on(dish)], .055)
        frame(m, "sash", plan, on(window), w, t)
        # Upper field is black behind the glass and carries the sign, the lower one is clear.
        zone = offset(inner, -.004)
        upper = clip(zone, clear, True)
        lower = clip(zone, clear, False)
        fill(m, "mask", plan, on(upper), step=.06, lift=-.004)
        fill(f.glass, "cab_glass", plan, on(lower), step=.06, lift=-.004)
        m.join("rubber", ring(plan, on(zone), -.0045), ring(plan, on(inner), 0))
        cluster(f, on, dish, s)
    surround(car, f)


def clip(points, y, above):
    """Part of a closed outline on one side of a horizontal line."""
    out = []
    for p, q in zip(points, points[1:] + points[:1]):
        a, b = (p[1] >= y) == above, (q[1] >= y) == above
        if a:
            out.append(p)
        if a != b:
            t = (y - p[1]) / (q[1] - p[1])
            out.append((p[0] + (q[0] - p[0]) * t, y))
    return out


def cluster(f, on, dish, s):
    """Lower lamp unit in its dished recess: white lamp towards the centre, red lamp outside."""
    n, m, plan = f.n["cluster"], f.m, f.plan
    deep = -.030
    floor = offset(dish, -.022)
    m.join("maroon", ring(plan, on(floor), deep), ring(plan, on(offset(dish, -.004)), -.004))
    m.join("maroon", ring(plan, on(offset(dish, -.004)), -.004), ring(plan, on(dish), 0))
    fill(m, "maroon", plan, on(floor), step=.06, lift=deep)
    w, h = n["frame"]
    c = plan.u(n["z"] + n.get("shift", 0))
    rim = loop([(c + a * w / 2, n["y"] + b * h / 2, .034) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    frame(m, "sash", plan, on(rim), .019, .036, deep)
    # frame() stands on the face; the unit's rim ends flush with the paint.
    fill(m, "frit", plan, on(offset(rim, -.016)), step=.06, lift=-.004)
    head, tail = Batch(), Batch()
    lw, lh, gap = n["lens"]
    for b, k, d in ((head, "head", -1), (tail, "tail", 1)):
        u = c + d * (lw / 2 + gap)
        box(b, k, plan, s * u, n["y"], lw, lh, -.004, .0005, .008)
    f.lights.setdefault(s, {}).update({"head": head, "tail": tail})
    # Lamp glass over both halves.
    fill(f.glass, "lamp_glass", plan, on(offset(rim, -.017)), step=.06, lift=.002)


def surround(car, f):
    """Metal frame round the gangway door, with the one-piece head lamp panel in its arch."""
    n, m, plan = f.n, f.m, f.plan
    g, d, h = n["surround"], n["door"], n["lampPanel"]
    lift = g["lift"]
    half = g["half"]
    arch = curve(g["arch"], 22)
    outer = [(-half, g["foot"]), (half, g["foot"])] + [(z, y) for z, y in arch[::-1]] + [(-z, y) for z, y in arch[1:]]
    opening = loop([(-d["half"], d["y0"], .055), (d["half"], d["y0"], .055), (d["half"], d["y1"], .075), (-d["half"], d["y1"], .075)])
    # Lamp panel outline with a bowed top edge.
    low, high, side = h["y"] - h["h"] / 2, h["y"] + h["h"] / 2, h["w"] / 2
    crown = [(side * (1 - i / 6), high - h["bow"] * (1 - i / 6) ** 2, 0) for i in range(1, 12)]
    panel = loop([(-side, low, h["r"]), (side, low, h["r"]), (side, high - h["bow"], h["r"]), *crown, (-side, high - h["bow"], h["r"])])
    fill(m, "champagne", plan, outer, [opening, offset(panel, -.006)], .07, lift)
    m.join("champagne", ring(plan, outer, -.02), ring(plan, outer, lift))
    m.join("champagne", ring(plan, opening, lift), ring(plan, opening, -.022))
    # Lamp panel: bright frame, pale plate, two dishes with two lenses each.
    frame(m, "sash", plan, panel, h["frame"], .006 + lift, lift)
    # The dishes sit a little below the middle of the panel.
    mid = h["y"] - h["drop"]
    holes = []
    for s in BOTH:
        holes.append(loop([(s * h["dish"][0] + a * h["dish"][1] / 2, mid + b * h["dish"][2] / 2, .030) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))]))
    fill(m, "frit", plan, offset(panel, -h["frame"] + .002), holes, .05, lift - .012)
    zone = offset(panel, -h["frame"] - h["gap"])
    m.join("lamp_plate", ring(plan, zone, lift - .012), ring(plan, zone, lift - .005))
    fill(m, "lamp_plate", plan, zone, holes, .05, lift - .005)
    for s, hole in zip(BOTH, holes):
        m.join("lamp_plate", ring(plan, hole, lift - .005), ring(plan, offset(hole, -.010), -.030))
        fill(m, "lamp_dish", plan, offset(hole, -.010), step=.05, lift=-.030)
        r = h["lens"][2]
        for z, lit in ((h["lens"][0], True), (h["lens"][1], False)):
            c = V(plan.place(s * z, mid, -.030))
            m.lathe("inox", c, (1, 0, 0), [(0, r), (.016, r), (.017, r - .0015), (.010, r - .0025)], 32)
            b = f.lights.setdefault(s, {}).setdefault("top", Batch()) if lit else m
            b.lathe("head" if lit else "lens_dark", c + V((.004, 0, 0)), (1, 0, 0), [(0, r - .0025), (.006, r - .0025), (.011, r - .010), (.0135, .010)], 28)
    # Arched rain gutter over the door.
    gut = n["gutter"]
    path = [(z, gut["y"] - gut["drop"] * (abs(z) / gut["half"]) ** 2.4) for z in (gut["half"] * i / 12 for i in range(-12, 13))]
    for (o, a), (p, b) in (((-.010, lift), (-.010, lift + .012)), ((-.010, lift + .012), (.006, lift + .012)), ((.006, lift + .012), (.010, lift))):
        m.strip("champagne", ring(plan, [(z, y + p) for z, y in path], b), ring(plan, [(z, y + o) for z, y in path], a))
    door(f, opening, d)


def door(f, opening, d):
    """Emergency door: painted leaf with a framed window, hinges, handle and a ribbed kick plate."""
    m, plan, fit = f.m, f.plan, f.fit
    back = -.010
    leaf = offset(opening, -.009)
    win = loop([(a * d["window"][0] / 2 + d["window"][3], d["window"][2] + b * d["window"][1] / 2, .085) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    fill(m, "rubber", plan, opening, [offset(win, -.026)], .1, -.021)
    fill(m, "maroon", plan, leaf, [offset(win, -.006)], .07, back)
    m.join("maroon", ring(plan, leaf, back - .010), ring(plan, leaf, back))
    frame(m, "sash", plan, win, .027, .006 + back + .004, back)
    zone = offset(win, -.030)
    m.join("rubber", ring(plan, zone, back - .006), ring(plan, offset(win, -.026), back))
    fill(f.glass, "cab_glass", plan, zone, step=.08, lift=back - .005)
    # Inner lining ring of the opening behind the glass.
    m.join("cabwall", ring(plan, offset(win, -.030), back - .045), ring(plan, offset(win, -.027), back - .008))
    for z, ys in ((-d["half"] + .021, d["hinges"]), (d["half"] - .021, d["hinges"])):
        for y in ys:
            box(m, "sash", plan, z, y, .011, .115, back, back + .010, .003)
    z, y = d["handle"]
    box(fit, "inox", plan, z, y, .024, .150, back, back + .010, .008)
    a, b = plan.place(z, y + .055, back + .008), plan.place(z, y - .055, back + .008)
    fit.tube("inox", rounded([a, (a[0] + .040, a[1], a[2]), (b[0] + .040, b[1], b[2]), b], .018, 6), .009, 12)
    c = V(plan.place(z, y - .15, back))
    fit.lathe("inox", c, (1, 0, 0), [(0, .020), (.006, .020), (.009, .015)], 24)
    fit.box("rubber", c.x + .0095, c.y, c.z, .002, .018, .004)
    # Cover of the wiper motor below the glass.
    bz, by, bw, bh = d["cover"]
    box(m, "maroon", plan, bz, by, bw, bh, back, back + .018, .006)
    # Folded tread plate at the foot, its front edge bowed outwards.
    y0, y1 = d["kick"]
    hw, face = d["half"] - .026, plan.at(0)[0] + back
    n, k = 16, 7

    def tread(j, i, lift=0.0):
        z = hw * (2 * i / n - 1)
        out = d["tread"][0] + (d["tread"][1] - d["tread"][0]) * (1 - (z / hw) ** 2)
        t = j / k
        return face + .004 + out * t + lift * .5, y1 - (y1 - y0) * t ** .8 + lift, z
    rows = [[tread(j, i) for i in range(n + 1)] for j in range(k + 1)]
    under = [[(x - .004, y - .007, z) for x, y, z in r] for r in rows]
    for a, b in zip(rows, rows[1:]):
        fit.strip("kick", b, a)
    for a, b in zip(under, under[1:]):
        fit.strip("kick", a, b)
    fit.strip("kick", under[-1], rows[-1])
    for i in (0, n):
        e = [r[i] for r in rows] + [r[i] for r in under[::-1]]
        fit.face("kick", e if i else e[::-1])
    for j in range(1, k):
        for i in range(1, 2 * n):
            x, y, z = tread(j, i / 2)
            fit.box("kick", x, y + .001, z, .016, .0045, .007, .001)


def signs(car, f):
    """Two dot-matrix signs behind the upper glass: destination on the left as seen, type on the right."""
    for item in f.n["signs"]:
        b = Batch()
        c = V(f.plan.place(f.plan.u(item["z"]), item["y"], -.0032))
        x, z, nx, nz = f.plan.at(f.plan.u(item["z"]))
        right = V((nz, 0, -nx))  # reader's right
        shape = outline(item["w"], item["h"], item["r"], 7)
        b.face(item["material"], [c + right * a + UP_V * v for a, v in shape], [(a / item["w"] + .5, v / item["h"] + .5) for a, v in shape])
        b.emit(item["node"])


UP_V = V(UP)


def fittings(car, f):
    """Grab bars, step bars, number, wipers."""
    n, fit, plan = f.n, f.fit, f.plan
    for s in BOTH:
        g = n["grab"]
        u0, u1 = plan.u(g["z"][0]), plan.u(g["z"][1])
        pts = [plan.place(s * (u0 + (u1 - u0) * i / 10), g["y"], g["out"]) for i in range(11)]
        fit.tube("inox", pts, .0085, 12)
        for u in (u0 + .010, u1 - .010):
            fit.rod("inox", plan.place(s * u, g["y"], -.002), plan.place(s * u, g["y"], g["out"]), .0095, 14)
            fit.rod("inox", plan.place(s * u, g["y"], -.002), plan.place(s * u, g["y"], .006), .019, 20)
        q = n["step"]
        u0, u1 = plan.u(q["z"][0]), plan.u(q["z"][1])
        for a, b, y0, y1 in ((0, q["out"], q["y"][0], q["y"][1]),):
            sec = [(a, y0), (b - .008, y0), (b, y0 + .008), (b, y1 - .008), (b - .008, y1), (a, y1)]
            rows = [[plan.place(s * (u0 + (u1 - u0) * i / 8), y, e) for e, y in sec] for i in range(9)]
            for p, r in zip(rows, rows[1:]):
                fit.join("inox", *((p, r) if s > 0 else (r, p)))
            fit.face("inox", rows[0][::-1] if s > 0 else rows[0])
            fit.face("inox", rows[-1] if s > 0 else rows[-1][::-1])
        for i in range(14):
            u = u0 + .03 + (u1 - u0 - .06) * i / 13
            p = plan.place(s * u, q["y"][1] + .0006, q["out"] * .5)
            fit.box("graphite", p[0], p[1], p[2], .020, .0012, .006)
    for a in n.get("ladders", []):
        # Step ladder below the crew door.
        for s in BOTH:
            for d in BOTH:
                fit.box("ladder", a["x"] + d * a["w"] / 2, (a["y0"] + a["y1"]) / 2, s * a["z"], .040, a["y1"] - a["y0"], .012, .002)
            for i in range(a["rungs"]):
                y = a["y0"] + .012 + (a["y1"] - a["y0"] - .024) * i / a["rungs"]
                fit.box("ladder", a["x"], y, s * (a["z"] + .012), a["w"], .022, .050, .004)
            fit.box("ladder", a["x"] - a["w"] - .06, .60, s * (a["z"] - .06), .055, .62, .05, .006)
            fit.box("graphite", a["x"] - a["w"] - .06, .34, s * (a["z"] - .06), .12, .10, .09, .01)
    t = n["number"]
    c = f.plan.place(plan.u(t["z"]), t["y"], .0022)
    x, z, nx, nz = plan.at(plan.u(t["z"]))
    # Four figures follow the swept-back sheet.
    wide = t["w"] / 4
    for i in range(4):
        u = plan.u(t["z"]) + (1.5 - i) * wide
        c = plan.place(u, t["y"], .0022)
        _, _, nx, nz = plan.at(u)
        rx, ry, rw, rh = t["rect"]
        fit.plate(c, (nz, 0, -nx), wide, t["h"], [rx + rw * i / 4, ry, rw / 4, rh], inset=0, k="decals")
    for item in n["wipers"]:
        wiper(plan, item)


def wiper(plan, item):
    """Twin-arm wiper: pivot on the paint, blade carried level by two parallel arms."""
    m = Batch()
    pz, py = item["pivot"]
    tz, ty = item["tip"]
    out = item.get("out", .040)

    def p(z, y, d):
        return V(plan.place(plan.u(z), y, d))
    base = p(pz, py, 0)
    m.rod("rubber", base, p(pz, py, out), .021, 22)
    m.rod("cast", p(pz, py, out - .004), p(pz, py, out + .008), .015, 6)
    dz, dy = tz - pz, ty - py
    size = (dz * dz + dy * dy) ** .5
    nz, ny = -dy / size * .017, dz / size * .017
    for k, r in ((1, .0065), (-1, .0055)):
        m.rod("frit", p(pz + nz * k, py + ny * k, out), p(tz + nz * k, ty + ny * k, out - .004), r, 10)
        m.rod("frit", p(pz + nz * k, py + ny * k, out - .004), p(pz + nz * k, py + ny * k, out + .006), .011, 12)
    m.box("frit", *p(tz, ty, out - .006), .014, .062, .020, .004, 3)
    (az, ay), (bz, by) = item["blade"]
    m.rod("rubber", p(az, ay, out - .024), p(bz, by, out - .024), .0065, 10)
    m.rod("frit", p(az + (bz - az) * .06, ay + (by - ay) * .06, out - .014), p(az + (bz - az) * .94, ay + (by - ay) * .94, out - .014), .0045, 8)
    for t in (.12, .5, .88):
        m.rod("frit", p(az + (bz - az) * t, ay + (by - ay) * t, out - .024), p(az + (bz - az) * t, ay + (by - ay) * t, out - .008), .007, 8)
    m.emit("cab_wiper_" + item["name"], tuple(base))


def hood(car, f):
    """Cream roof end: brows over the side windows run into the roof shoulder, a dome rises between them."""
    n, m, plan = f.n, f.m, f.plan
    h = n["dome"]
    rear = n["roofEnd"]
    n1, n2 = 16, 26
    d0, d1 = curve(h["front"], n1), curve(h["rear"], n1)
    b0, b1 = curve(n["brow"], n2), curve([(z, y) for y, z in h["shoulder"]], n2)

    def quick(d):
        return 1 - (1 - min(1, max(0, d / h["run"]))) ** 2.2

    def x0(z):
        return plan.at(plan.u(z))[0]
    lift = n["surround"]["lift"]
    taus = [0, .006, .02, .045, .08, .12, .17, .23, .30, .38, .47, .57, .68, .79, .90, 1]
    rows = []
    for tau in taus:
        row = []
        for i in range(n1 + 1):
            s = i / n1
            z, y = d0[i]
            start = x0(z) + lift * (1 - s ** 4)
            x = start - (start - rear) * tau
            d = start - x
            slow = 1 - (1 - tau) ** 1.12
            a = slow + (quick(d) - slow) * s ** 3
            dy = .016 * min(1, d / .03) ** .5 * (1 - a) * (1 - s ** 6)
            row.append((x, y + (d1[i][1] - y) * a + dy, z + (d1[i][0] - z) * a))
        for i in range(1, n2 + 1):
            z, y = b0[i]
            start = x0(z)
            x = start - (start - rear) * tau
            d = start - x
            a = quick(d)
            s = i / n2
            # A soft rolled lip that dies out towards the body side.
            roll = .014 * min(1, d / .025) ** .5 * (1 - a) * (1 - s ** 3) * min(1, i / 3)
            row.append((x, y + (b1[i][1] - y) * a + roll, z + (b1[i][0] - z) * a))
        rows.append(row)
    cx, r = h["well"]["x"], h["well"]["r"]

    def top(x, z):
        """Height of the dome near the centre line."""
        z = abs(z)

        def at(c):
            for (a, p), (b, q) in zip(c, c[1:]):
                if z <= b:
                    return p + (q - p) * (z - a) / max(1e-9, b - a)
            return c[-1][1]
        start = plan.at(0)[0] + lift
        slow = 1 - (1 - (start - x) / (start - rear)) ** 1.12
        return at(d0) + (at(d1) - at(d0)) * slow + .016 * (1 - slow)
    for s in BOTH:
        for a, b in zip(rows, rows[1:]):
            for i in range(len(a) - 1):
                quad = [a[i], a[i + 1], b[i + 1], b[i]]
                c = [sum(p[k] for p in quad) / 4 for k in (0, 2)]
                if (c[0] - cx) ** 2 + c[1] ** 2 < (r + .02) ** 2:
                    continue
                pts = [(x, y, s * z) for x, y, z in quad]
                m.face("cream", pts[::-1] if s > 0 else pts)
    # Lip: the paint edge folds back behind the maroon sheet.
    for s in BOTH:
        a = [(x, y, s * z) for x, y, z in rows[0]]
        b = [(x - .02, y - .002, s * z) for x, y, z in rows[0]]
        m.strip("cream", *((a, b) if s > 0 else (b, a)))
        close = [(rear, y, s * z) for _, y, z in rows[-1][:n1 + 1]] + [(rear, 3.50, s * rows[-1][n1][2]), (rear, 3.50, 0)]
        m.face("cream", close if s > 0 else close[::-1])
    # The side covers start with a swept nose that grows out of the shoulder behind the dome.
    q = h["cover"]
    sec = curve([(z, y) for y, z in q["section"]], 16)

    def low_at(z):
        for (a, p), (b, r) in zip(b1, b1[1:]):
            if z <= b:
                return p + (r - p) * (z - a) / max(1e-9, b - a)
        return b1[-1][1]
    loft = []
    for i in range(15):
        t = i / 14
        g = sin(t * pi / 2) ** 1.3
        loft.append([(q["x0"] + (q["x1"] - q["x0"]) * t, low_at(z) + .0015 + (y - low_at(z)) * g, z) for z, y in sec])
    for s in BOTH:
        for a, b in zip(loft, loft[1:]):
            m.strip("cream", *[[(x, y, s * z) for x, y, z in r] for r in ((b, a) if s > 0 else (a, b))])
        edge = [r[-1] if sec[-1][0] < sec[0][0] else r[0] for r in loft]
        foot = [(x, low_at(z) - .01, z) for x, y, z in edge]
        for x in q.get("dots", []):
            m.rod("graphite", (x, low_at(1.0) - .004, s * .998), (x, low_at(1.0) + .003, s * 1.0015), .016, 10)
        m.strip("cream", *[[(x, y, s * z) for x, y, z in r] for r in ((edge, foot) if s > 0 else (foot, edge))])
    # Round well for the antenna, its rim laid on the dome.
    t = [i * pi / 32 for i in range(64)]

    def circle(q, d):
        return [(cx + q * cos(a), top(cx + q * cos(a), q * sin(a)) + d, q * sin(a)) for a in t]
    rims = [circle(r + .075, -.002), circle(r + .068, .0012), circle(r + .006, .0014), circle(r, -.004)]
    for a, b in zip(rims, rims[1:]):
        m.join("cream", b, a)
    low = top(cx, 0) - h["well"]["deep"]
    base = [(cx + (r - .012) * cos(a), low, (r - .012) * sin(a)) for a in t]
    m.join("cream", base, rims[-1])
    m.face("roof", base[::-1])
    fin = h["fin"]
    prof = rounded([(fin["x0"], low, 0), (fin["x1"], low, 0), (fin["x1"] - .06, fin["top"], 0), (fin["x0"] + .015, fin["top"], 0), (fin["x0"], low, 0)], .02, 5)
    m.solid(fin.get("material", "graphite"), *[[(p[0], p[1], z) for p in prof[:-1]] for z in (-fin["t"] / 2, fin["t"] / 2)])


def skirt(car, m):
    """Obstacle deflector: two upright plates, lower edge kicked forward and joined across the track."""
    k = car["nose"]["skirt"]
    x0, x1, y0, y1, y2 = k["x"], k["lip"], k["top"], k["fold"], k["bottom"]
    zt, zb, zi = k["outerTop"], k["outerBottom"], k["inner"]
    sweep = k["sweep"]
    th = .010

    def at(y, z, back=0.0):
        x = x0 if y >= y1 else x0 + (x1 - x0) * (y1 - y) / (y1 - y2)
        return x - sweep * max(0, abs(z) - zi) ** 2 - back, y, z

    def outer(y):
        return zt + (zb - zt) * (y0 - y) / (y0 - y2)
    for s in BOTH:
        rows = [[at(y, s * (zi + (outer(y) - zi) * i / 8)) for i in range(9)] for y in (y0, (y0 + y1) / 2, y1, (y1 + y2) / 2, y2)]
        for a, b in zip(rows, rows[1:]):
            m.strip("skirt", *((b, a) if s > 0 else (a, b)))
            back = [[(x - th, y, z) for x, y, z in r] for r in (a, b)]
            m.strip("graphite", *((back[0], back[1]) if s > 0 else (back[1], back[0])))
        # Side return with the raked rear edge.
        front = [r[-1] for r in rows]
        rear = [(k["rear"][0] + (k["rear"][1] - k["rear"][0]) * (y0 - p[1]) / (y0 - y2), p[1], p[2]) for p in front]
        m.strip("skirt", *((front, rear) if s > 0 else (rear, front)))
        m.strip("graphite", *[[(x, y, z - s * th) for x, y, z in r] for r in ((rear, front) if s > 0 else (front, rear))])
        inner = [r[0] for r in rows]
        m.strip("skirt", *([(x - .05, y, z) for x, y, z in inner], inner) if s > 0 else (inner, [(x - .05, y, z) for x, y, z in inner]))
        for z, y in ((zi + .09, y0 - .07), (zt - .10, y0 - .07), (zi + .09, y1 + .06), (outer(y1) - .10, y1 + .06)):
            p = at(y, s * z)
            m.rod("cast", p, (p[0] + .006, p[1], p[2]), .012, 6)
        m.box("graphite", x0 - .22, y0 + .01, s * .92, .42, .05, .50, .01)
    lip = [[at(y, zi * i / 6) for i in range(-6, 7)] for y in (k["bar"], y2)]
    m.strip("skirt", lip[1], lip[0])
    m.strip("graphite", *[[(x - th, y, z) for x, y, z in r] for r in lip])
    top = [[at(k["bar"], zi * i / 6, d) for i in range(-6, 7)] for d in (0, .06)]
    m.strip("skirt", top[0], top[1])
    m.box("rubber", x0 - .22, .70, 0, .02, .42, 2.0, .01)


def coupler(car, m):
    """Tight-lock coupler with its cross beam and links; the Umeda end carries an electric head below."""
    c = car["nose"]["coupler"]
    x, y, k = c["face"], c["y"], "coupler"
    m.rod(k, (x - .75, y, 0), (x - .16, y, 0), .070, 28)
    m.box(k, x - .17, y, 0, .20, .23, .22, .03, 4)
    plate = [(-.150, .165), (-.085, .165), (-.060, .190), (.060, .190), (.085, .165), (.150, .165), (.150, .060), (.185, .050), (.185, -.060), (.150, -.070), (.150, -.165), (-.150, -.165), (-.150, -.080), (-.185, -.070), (-.185, .040), (-.150, .050)]
    m.solid(k, *[[(u, y + b, a) for a, b in plate] for u in (x - .070, x - .012)])
    # Pyramid cone on the reader's left, dark pocket beside it, three guide holes.
    base = [(x - .012, y + b, .055 + a) for a, b in ((-.055, -.07), (.055, -.07), (.055, .07), (-.055, .07))]
    tip = [(x + .070, y + b * .35, .055 + a * .35) for a, b in ((-.055, -.07), (.055, -.07), (.055, .07), (-.055, .07))]
    m.join(k, base[::-1], tip[::-1])
    m.face(k, tip[::-1])
    m.box("rubber", x - .0112, y, -.065, .002, .150, .095, .0005)
    for a, b in ((0, .150), (-.105, -.125), (.105, -.125)):
        m.lathe(k, (x - .014, y + b, a), (1, 0, 0), [(0, .034), (.008, .034), (.010, .026), (.003, .023)], 28)
        m.lathe("rubber", (x - .013, y + b, a), (1, 0, 0), [(0, .023), (.002, .023)], 24)
    # Cross beam and hanging links towards the body.
    yb = c["beam"]
    m.box(k, x - .33, yb, 0, .055, .050, 1.18, .010, 3)
    for s in BOTH:
        z = s * .53
        m.box(k, x - .33, (yb + .92) / 2 + .08, z, .10, .92 - yb - .10, .105, .010, 3)
        m.solid(k, *[[(x - .275 + e, b, z + a) for a, b in outline_at(yb + .10, .050, .23, .024)] for e in (0, .020)])
        m.rod("rubber", (x - .254, yb + .14, z), (x - .250, yb + .14, z), .016, 20)
        m.rod(k, (x - .256, yb + .02, z), (x - .246, yb + .02, z), .020, 20)
    m.box("graphite", x - .62, .93, 0, .34, .10, 1.9, .01)
    if c.get("electric"):
        e = c["electric"]
        ye = e["y"]
        m.lathe("inox", (x + e["dx"], ye, -.165), (0, 0, 1), [(0, .060), (.006, .075), (.020, .082), (.310, .082), (.324, .075), (.330, .060)], 40)
        for s in BOTH:
            m.box(k, x + e["dx"] - .06, ye + .06, s * .185, .15, .20, .022, .006, 3)
            m.rod(k, (x + e["dx"], ye, s * .165), (x + e["dx"], ye, s * .205), .030, 20)
        m.box("graphite", x + e["dx"] - .14, ye + .02, 0, .14, .13, .32, .02, 3)
        m.tube("rubber", spline([(x - .22, ye + .06, .12), (x - .36, ye - .02, .16), (x - .52, ye + .08, .20)], 6), .020, 12)
    # Air hoses beside the coupler.
    for z in (-.34, .34):
        m.tube("rubber", spline([(x - .55, .84, z), (x - .40, .76, z), (x - .36, .64, z * 1.02), (x - .46, .56, z * 1.05)], 6), .016, 12)
        m.box("cast", x - .55, .86, z, .07, .07, .06, .008)


def outline_at(y, w, h, r):
    return [(u, y + v) for u, v in outline(w, h, r, 5)]


def front(car):
    f = Front(car)
    f.lights = {}
    face(car, f)
    hood(car, f)
    skirt(car, f.m)
    coupler(car, f.m)
    # Under-edge of the front sheet.
    n, plan = f.n, f.plan
    us = [plan.length * i / 40 for i in range(-40, 41)]
    f.m.strip("maroon", ring(plan, [(u, n["foot"]) for u in us]), ring(plan, [(u, n["foot"]) for u in us], -.05))
    f.m.box("graphite", 8.80, 1.03, 0, .34, .18, 2.30, .02)
    signs(car, f)
    f.m.emit("cab_front_assembly")
    f.glass.emit("cab_windscreen")
    fittings(car, f)
    f.fit.emit("cab_front_fittings")
    for s, side in SIDES:
        q = f.lights[s]
        head = q["head"]
        extra = q["top"]
        # One material for all lit lenses, as the runtime switches it; the texture halves carry the two whites.
        for b, mid in ((head, .75), (extra, .25)):
            b.attrs = [(i, [(mid + .2 * (p[1] - b.verts[0][1]), .5 + p[2] - b.verts[0][2]) for p in (b.verts[v] for v in face)]) for (i, _), face in zip(b.attrs, b.faces)]
        start = len(head.verts)
        head.verts += extra.verts
        head.faces += [range(a.start + start, a.stop + start) for a in extra.faces]
        for index, uv in extra.attrs:
            k = extra.slots[index]
            if k not in head.slots:
                head.slots.append(k)
            head.attrs.append((head.slots.index(k), uv))
        head.emit("light_head_" + side)
        q["tail"].emit("light_tail_" + side)


def build(car):
    if car.get("nose"):
        front(car)
        desk.build(car)
    if car.get("privace"):
        import privace
        privace.build(car)
