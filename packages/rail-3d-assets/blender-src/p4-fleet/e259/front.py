"""JR East E259 front: white nose with a grey gangway cover, five-sided lamp units and a glazed cab above the roof line.

The skin is one bent sheet (Nose) up to the shoulder crease; above it four strips run between measured guide curves:
shoulder, side windows, white arch and the dark dome that carries the windscreen. Curves and outlines come from
car["nose"]; they were solved from photographs, see docs/dispatch/reports/p4-fleet-batch-2.md.
"""
from kit import BOTH, SIDES, Batch, V, cos, pi, rounded, sin, spline, taper_at
from surface import Plan, box, fill, loop, mirrored, offset, ring


def smooth(t):
    t = min(1, max(0, t))
    return t * t * (3 - 2 * t)


class Nose(Plan):
    """Plan curve that leans back above the lamps, follows the body section on the flanks and has a rolled lip below."""

    def __init__(self, n, lean):
        super().__init__(n["plan"])
        self.n, self.lean = n, lean

    def behind(self, x):
        """Curve length at which the flank has swept back to x."""
        for i in range(1, len(self.half)):
            a, b = self.half[i - 1][1], self.half[i][1]
            if b <= x < a:
                return self.run[i - 1] + (self.run[i] - self.run[i - 1]) * (a - x) / (a - b)
        return self.length

    def meet(self, x, y):
        """Curve length at which the leaning flank reaches x at height y."""
        lo, hi = 0, self.length
        for _ in range(40):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if self.place(mid, y)[0] > x else (lo, mid)
        return lo

    def place(self, u, y, lift=0.0):
        x, z, nx, nz = self.at(u)
        q, a = self.n["leanBack"], abs(z)
        back = q["x"] * max(0, (y - q["from"]) / (q["to"] - q["from"])) ** q["power"]
        back *= q["centre"] + (1 - q["centre"]) * min(1, a / .7) ** 2
        back *= smooth((x - 8.9) / 1.3)
        t = smooth((a - .92) / .50)
        shift = taper_at(self.lean, y) * t
        lip = self.n["lip"]
        if y < lip["y"]:
            lift += lip["out"] * smooth((a - .80) / .28) * smooth((x - lip["rear"]) / 1.0) * smooth((lip["y"] - y) / .016)
        return x + nx * lift - back, y, z + nz * lift - (shift if z > 0 else -shift)


class Loft:
    """Strip between guide curves, given from rear to front. u runs from the front backwards, v upwards in metres."""

    def __init__(self, low, high, mid=None, height=.3, steps=10):
        self.c = [spline(c, steps) for c in ((low, high) if mid is None else (low, mid, high))]
        self.c = [c[::-1] for c in self.c]
        self.h = height
        self.run = [0]
        for a, b in zip(self.c[-1], self.c[-1][1:]):
            self.run.append(self.run[-1] + (a - b).length)
        self.length = self.run[-1]

    def raw(self, u, v):
        u, v = min(max(abs(u), 0), self.length), v / self.h
        i = next((j for j in range(1, len(self.run)) if self.run[j] >= u), len(self.run) - 1)
        t = (u - self.run[i - 1]) / max(1e-9, self.run[i] - self.run[i - 1])
        p = [c[i - 1] + (c[i] - c[i - 1]) * t for c in self.c]
        if len(p) == 2:
            return p[0] + (p[1] - p[0]) * v
        return p[0] * ((1 - v) * (1 - 2 * v)) + p[1] * (4 * v * (1 - v)) + p[2] * (v * (2 * v - 1))

    def place(self, u, v, lift=0.0):
        p = self.raw(u, v)
        if lift:
            e = .01
            a = self.raw(min(abs(u) + e, self.length), v) - self.raw(max(abs(u) - e, 0), v)
            b = self.raw(u, v + e) - self.raw(u, v - e)
            n = b.cross(a)
            if n.length > 1e-9:
                p = p + n.normalized() * lift
        return p.x, p.y, p.z if u >= 0 else -p.z

    def u_at(self, x, v=0.0):
        """Curve length where the strip reaches x at height v."""
        lo, hi = 0, self.length
        for _ in range(40):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if self.raw(mid, v).x > x else (lo, mid)
        return lo


class Dome:
    """Roof of the cab between the two arches. u is z in metres, v the length along the centre line from the front edge."""

    def __init__(self, edge, crown, steps=10):
        self.d, self.e = spline(edge, steps)[::-1], spline(crown, steps)[::-1]
        self.run = [0]
        for a, b in zip(self.e, self.e[1:]):
            self.run.append(self.run[-1] + (a - b).length)
        self.length = self.run[-1]

    def rows(self, v):
        v = min(max(v, 0), self.length)
        i = next((j for j in range(1, len(self.run)) if self.run[j] >= v), len(self.run) - 1)
        t = (v - self.run[i - 1]) / max(1e-9, self.run[i] - self.run[i - 1])
        return self.d[i - 1] + (self.d[i] - self.d[i - 1]) * t, self.e[i - 1] + (self.e[i] - self.e[i - 1]) * t

    def half(self, v):
        return self.rows(v)[0].z

    def raw(self, u, v):
        d, e = self.rows(v)
        k = (u / d.z) ** 2
        return V((e.x + (d.x - e.x) * k, e.y + (d.y - e.y) * k, u))

    def place(self, u, v, lift=0.0):
        p = self.raw(u, v)
        if lift:
            h = .01
            n = (self.raw(u, v + h) - self.raw(u, v - h)).cross(self.raw(u + h, v) - self.raw(u - h, v))
            p = p + n.normalized() * lift
        return tuple(p)

    def v_at(self, x, u=0.0):
        lo, hi = 0, self.length
        for _ in range(40):
            mid = (lo + hi) / 2
            lo, hi = (mid, hi) if self.raw(u, mid).x > x else (lo, mid)
        return lo


class Front:
    def __init__(self, car):
        self.car, n = car, car["nose"]
        self.n = n
        self.plan = Nose(n, n["lean"])
        self.m, self.glass, self.fit, self.lights = Batch(), Batch(), Batch(), {}
        p, g = self.plan, n["guides"]
        self.tip = V(p.place(p.u(n["tip"][0]), n["tip"][1]))
        self.corner = V(p.place(p.u(n["cover"]["top"][0]), n["cover"]["top"][1]))
        crease = [V(p.place(p.meet(x, y), y)) for x, y in g["crease"]] + [self.tip]
        mid, base, eave, arch, crown = ([V(q) for q in g[k]] for k in ("shoulder", "sill", "head", "arch", "crown"))
        self.shoulder = Loft(crease, base + [self.tip], mid + [self.tip], .4)
        # The crease lies exactly in the flank, so that both sheets share one edge.
        low = self.shoulder.c[0]
        self.crease = [(p.u(n["tip"][0]), n["tip"][1])] + [(p.meet(q.x, q.y), q.y) for q in low[1:]]
        low[1:] = [V(p.place(u, y)) for u, y in self.crease[1:]]
        self.windows = Loft(base + [self.tip], eave + [self.tip], None, .3)
        self.arch = Loft(eave + [self.tip], arch + [self.corner], None, .1)
        self.dome = Dome(arch + [self.corner], crown + [V(p.place(0, n["cover"]["top"][1] + .004))])

    def edge(self, y):
        """Curve length of the side edge of the gangway cover at height y."""
        (z0, y0), (z1, y1) = self.n["cover"]["foot"], self.n["cover"]["top"]
        return self.plan.u(z0 + (z1 - z0) * (y - y0) / (y1 - y0))


def side(s):
    return (lambda p: p) if s > 0 else mirrored


def strips(m, k, loft, u0, u1, v0, v1, s, across=6, step=.06, lift=0.0, flip=False):
    """Structured sheet over a part of a strip, facing outwards."""
    n = max(1, round((u1 - u0) / step))
    rows = [[loft.place(s * max(u0 + (u1 - u0) * i / n, 1e-7), v0 + (v1 - v0) * j / across, lift) for i in range(n + 1)] for j in range(across + 1)]
    for a, b in zip(rows, rows[1:]):
        m.strip(k, *((b, a) if (s > 0) != flip else (a, b)))


def flank(f):
    """White sheet from the gangway cover round the corner to the body side, with the lamp opening and the lip below."""
    n, m, p = f.n, f.m, f.plan
    end = p.behind(n["rear"])
    lamp = loop([(p.u(z), y, r) for z, y, r in n["lamp"]["outline"]])
    top = [q for q, c in zip(f.crease, f.shoulder.c[0]) if c.x >= n["rear"] - .001]      # from the tip backwards
    base = n["split"]
    ys = [base + (n["cover"]["top"][1] - base) * i / 24 for i in range(25)]
    us = [f.edge(base) + (end - f.edge(base)) * i / 40 for i in range(41)]
    crease_y = top[-1][1]
    outer = [(u, base) for u in us] + [(end, base + (crease_y - base) * i / 12) for i in range(1, 12)] + [(end, crease_y)] + \
        [q for q in top[::-1] if q[0] < end - .01] + [(f.edge(y), y) for y in ys[::-1][:-1]]
    rows = [n["foot"], n["foot"] + .012, 1.05, 1.16, 1.200, 1.206, 1.212, 1.218, 1.224, 1.25, 1.28, 1.32, 1.36, 1.41, 1.46, 1.52, base]
    for s in BOTH:
        on = side(s)
        fill(m, "white", p, on(outer), [on(lamp)], .045)
        grid = [[p.place(s * (f.edge(y) + (end - f.edge(y)) * i / 48), y) for i in range(49)] for y in rows]
        for a, b in zip(grid, grid[1:]):
            m.strip("white", *((b, a) if s > 0 else (a, b)))
        under = [p.place(s * (f.edge(rows[0]) + (end - f.edge(rows[0])) * i / 48), rows[0], -.06) for i in range(49)]
        m.strip("white", *((grid[0], under) if s > 0 else (under, grid[0])))
        # Sliver between the top of the body side and the rising crease.
        xs = [n["roofEnd"] + (n["rear"] - n["roofEnd"]) * i / 40 for i in range(41)]
        a = [p.place(s * p.behind(x), f.car["body"]["wall"][1]) for x in xs]
        c = [f.shoulder.place(s * f.shoulder.u_at(x), 0) for x in xs]
        m.strip("white", *((a, c) if s > 0 else (c, a)))
        cluster(f, on, lamp, s)


def cover(f):
    """Two-leaf gangway cover, flush in the nose behind a dark joint, notched above the coupler."""
    n, m, p = f.n, f.m, f.plan
    c = n["cover"]
    g, y0, y1 = c["gap"], c["foot"][1], c["top"][1]
    half, ny, r = c["notch"]
    ys = [y0 + (y1 - y0) * i / 30 for i in range(31)]
    for s in BOTH:
        on = side(s)
        q = c["seam"]
        out = [(p.u(half), y0)] + [(f.edge(y) - g, y) for y in ys] + [(q, y1), (q, ny)]
        arc = [(p.u(half) - r + r * cos(t), ny - r + r * sin(t)) for t in (i * pi / 16 for i in range(9))]
        out += arc[::-1][:-1]
        fill(m, "cover", p, on(out), [], .055, c["lift"])
        a, b = ring(p, on(out), -.03), ring(p, on(out), c["lift"])
        m.join("cover", *((a, b) if s > 0 else (a, b)))
        # Joint against the white sheet.
        rows = [[p.place(s * (f.edge(y) - e), y, d) for y in ys] for e, d in ((g, -.010), (0, -.010), (0, 0))]
        for a, b in zip(rows, rows[1:]):
            m.strip("rubber", *((a, b) if s > 0 else (b, a)))
    ys = [ny + (y1 - ny) * i / 24 for i in range(25)]
    m.strip("rubber", [p.place(-.012, y, -.008) for y in ys], [p.place(.012, y, -.008) for y in ys])
    # Pocket behind the notch.
    m.box("graphite", p.at(0)[0] - .34, 1.02, 0, .50, .20, 1.30, .02)
    if c.get("mark"):
        box(m, "frit", p, 0, ny + .020, c["mark"], .016, c["lift"], c["lift"] + .003, .002)


def greenhouse(f):
    """Shoulder, side windows, arch, dome and windscreen."""
    n, m = f.n, f.m
    sh, wi, ar, do = f.shoulder, f.windows, f.arch, f.dome
    red, tail = n["roofEnd"], n["tail"]
    for s in BOTH:
        on = side(s)
        # Red wedge between the end of the common roof and the slanted colour change, then the grey shoulder.
        k = 12
        edge = [sh.place(s * sh.length, sh.h * j / k) for j in range(k + 1)]
        flat = [(red, q[1], q[2]) for q in edge]
        m.strip("roof", *((flat, edge) if s > 0 else (edge, flat)))
        strips(m, "shoulder", sh, .0, sh.length, 0, sh.h, s, 10, .07)
        for loft, hh in ((wi, wi.h), (ar, ar.h)):
            edge = [loft.place(s * loft.length, hh * j / 3) for j in range(4)]
            flat = [(red, q[1], q[2]) for q in edge]
            m.strip("roof", *((flat, edge) if s > 0 else (edge, flat)))
        # Side windows: black surround, three fields.
        x = n["panes"]
        end = wi.u_at(tail, wi.h / 2)
        strips(m, "roof", wi, end, wi.length, 0, wi.h, s, 2, .12)
        h = wi.h
        spans = [(wi.u_at(a, h / 2), wi.u_at(b, h / 2), k) for a, b, k in x["fields"]]
        v0, v1 = h * x["margin"], h * (1 - x["margin"])
        holes = []
        for a, b, k in spans:
            holes.append((loop([(a, v0, .02), (b, v0, .02), (b, v1, .02), (a, v1, .02)], 5), k))
        zone = [(end * i / 60, 0) for i in range(61)] + [(end * i / 60, h) for i in range(60, -1, -1)]
        fill(m, "frit", wi, on(zone), [on(q) for q, _ in holes], .06, -.002)
        for q, k in holes:
            m.join("rubber", ring(wi, on(q), -.002), ring(wi, on(offset(q, -.008)), -.005))
            fill(f.glass if k == "cab_glass" else m, k, wi, on(offset(q, -.008)), [], .08, -.005)
        # Frame of the sliding pane.
        q = holes[1][0]
        rows = [ring(wi, on(offset(q, -e)), d) for e, d in ((.008, -.004), (.010, .003), (.028, .003), (.030, -.004))]
        for a, b in zip(rows, rows[1:]):
            m.join("graphite", b, a)
        # White arch, dark from the tail of the dome backwards.
        cut = ar.u_at(tail, ar.h / 2)
        strips(m, "white", ar, 0, cut, 0, ar.h, s, 3, .05)
        strips(m, "roof", ar, cut, ar.length, 0, ar.h, s, 2, .12)
    q = n["windscreen"]
    low, high = q["low"], do.v_at(q["topX"])
    back = do.v_at(n["domeRear"])

    def across(k, a, b, step=.07, lift=0.0, target=m, face=1):
        n1 = max(1, round((b - a) / step))
        rows = [[do.place(do.half(v) * j / 12, v, lift) for j in range(-12, 13)] for v in (a + (b - a) * i / n1 for i in range(n1 + 1))]
        for r0, r1 in zip(rows, rows[1:]):
            target.strip(k, *((r0, r1) if face > 0 else (r1, r0)))
    rear = [do.place(do.half(do.length) * j / 12, do.length) for j in range(-12, 13)]
    m.strip("roof", rear, [(red, q[1], q[2]) for q in rear])
    across("frit", 0, low)
    across("dome", high, back)
    across("roof", back, do.length, .15)
    # Windscreen: brown print with two arched clear fields that meet in a point.
    def limit(v, d):
        return do.half(v) - d
    vs = [low + (high - low) * i / 24 for i in range(25)]
    rim = [(limit(v, .004), v) for v in vs] + [(-limit(v, .004), v) for v in vs[::-1]]
    a, b, zc = low + q["clear"][0], high - q["clear"][1], q["clearHalf"]
    n1 = 20
    lower = [(-zc + 2 * zc * i / (2 * n1), a + .035 * abs(sin(pi * i / n1)) ** 1.5) for i in range(2 * n1 + 1)]
    upper = [(zc * (1 - 2 * i / (2 * n1)), b - q["cusp"] * (1 - abs(sin(pi * i / n1)) ** .8) * (1 if 6 < i < 34 else .6)) for i in range(2 * n1 + 1)]
    clear = lower + upper
    fill(m, "wind_frit", do, rim, [clear], .06, -.003)
    fill(f.glass, "cab_glass", do, clear, [], .08, -.003)
    m.join("rubber", ring(do, rim, -.006), ring(do, offset(rim, .003), .001))
    # Dark lining seen from inside.
    for s in BOTH:
        strips(m, "cabceiling", ar, 0, ar.u_at(tail, .05), 0, ar.h, s, 2, .10, -.030, True)
        strips(m, "cabwall", sh, .10, sh.u_at(8.3, .2), .02, sh.h - .02, s, 5, .12, -.045, True)
    across("cabceiling", high + .01, do.v_at(8.4), .12, -.030, m, -1)


def cluster(f, on, lamp, s):
    """Five-sided lamp unit: small lamp above, large lamp below, two red blocks at the foot, one clear cover."""
    n, m, p = f.n["lamp"], f.m, f.plan
    deep = -n["deep"]
    m.join("rubber", ring(p, on(lamp), 0), ring(p, on(offset(lamp, -.004)), .003))
    m.join("rubber", ring(p, on(offset(lamp, -.004)), .003), ring(p, on(offset(lamp, -n["rim"])), -.003))
    inner = offset(lamp, -n["rim"])
    floor = offset(inner, -.006)
    m.join("lamp_case", ring(p, on(floor), deep), ring(p, on(inner), -.004))
    fill(m, "lamp_case", p, on(floor), step=.05, lift=deep)
    fill(f.glass, "lamp_cover", p, on(inner), step=.045, lift=-.002)
    head, tail = Batch(), Batch()
    for key, half in (("low", .25), ("high", .75)):
        q = n[key]
        u, r = s * p.u(q["z"]), q["r"]
        x, z, nx, nz = p.at(u)
        axis = (V((nx, 0, nz)) * 1.1 + V((1, 0, 0))).normalized()
        c = V(p.place(u, q["y"], deep + q["out"]))
        right = axis.cross(V((0, 1, 0))).normalized()
        up = right.cross(axis)

        def hoop(rad, d, k=40):
            return [c + right * (rad * cos(t)) + up * (rad * sin(t)) + axis * d for t in (i * 2 * pi / k for i in range(k))]
        m.lathe("lamp_ring", c - axis * .03, axis, [(0, r + .003), (.034, r + .004), (.037, r), (.030, r - .005)], 40)
        rows = [hoop(r - .004, .002), hoop(r * .72, .010), hoop(r * .40, .014)]
        for a, b in zip(rows, rows[1:]):
            for i in range(40):
                head.face("head", [a[i - 1], a[i], b[i], b[i - 1]], [(half, .5)] * 4)
        head.face("head", rows[-1], [(half, .5)] * 40)
    for z, y, w, h in n["tail"]:
        u = p.u(z)
        e = loop([(u + a * w / 2, y + b * h / 2, .008) for a, b in ((-1, -1), (1, -1), (1, 1), (-1, 1))], 4)
        h = n["tailOut"]
        a, b, c = (ring(p, on(offset(e, -g)), deep + d) for g, d in ((0, 0), (0, h - .006), (.005, h)))
        tail.join("tail", a, b)
        tail.join("tail", b, c)
        fill(tail, "tail", p, on(offset(e, -.005)), step=.05, lift=deep + h)
        m.join("lamp_ring", ring(p, on(offset(e, .004)), deep), ring(p, on(offset(e, .004)), deep + h - .012))
    f.lights[s] = head, tail


class Skirt(Plan):
    """Plan of the obstacle guard; it leans forward towards the rail."""

    def place(self, u, y, lift=0.0):
        x, z, nx, nz = self.at(u)
        k = max(0, nx) ** 2
        return x + nx * lift + .06 * k * (.875 - y) / .54, y, z + nz * lift


def between(points, k=8):
    return [(q.x, q.y) for q in spline([(a, b, 0) for a, b in points], k)]


def skirt(f):
    """White guard plates left and right of the coupler, the dark lip that wraps round below them, pale under-pieces."""
    k, m = f.n["skirt"], f.m
    p = Skirt(k["plan"])
    low = between([(p.u(z), y) for z, y in k["plateLow"]])          # from the toe backwards to the rear point
    top = k["plateTop"]
    inner = between([(p.u(z), y) for z, y in k["plateInner"]])      # from the top down to the toe
    rear = low[-1]
    outer = low[:-1] + [rear] + [(rear[0] + (inner[0][0] - rear[0]) * i / 16, rear[1] + (top - rear[1]) * min(1, i / 2)) for i in range(1, 16)] + inner[:-1]
    lip_top = between([(p.u(z), y) for z, y in k["lipTop"]])
    lip_low = between([(p.u(z), y) for z, y in k["lipLow"]])

    def sheet(mat, points, lift, t=.014):
        fill(m, mat, p, points, [], .05, lift)
        m.join(mat, ring(p, points, lift - t), ring(p, points, lift))
        g = Batch()
        fill(g, "graphite", p, points, [], .10, lift - t)
        for face in g.faces:
            pts = [g.verts[i] for i in face]
            m.face("graphite", [(x, z, -y) for x, y, z in pts[::-1]])
    for s in BOTH:
        on = side(s)
        sheet("white", on(outer), .0)
        # Inspection lid joint on the plate.
        u = p.u(k["lidZ"])
        m.strip("rubber", *[[p.place(s * (u + e), y, .0008) for y in (.50, .60, .70, .80, .872)] for e in ((.002, -.002) if s > 0 else (-.002, .002))])
        # Pale fin that closes the lip towards the track.
        sheet("under", on(between([(p.u(z), y) for z, y in k["wedge"]], 1)), .024, .010)
    band = [(-u, y) for u, y in lip_top[::-1]] + lip_top[1:] + lip_low[::-1][1:] + [(-u, y) for u, y in lip_low]
    sheet("lip", band[::-1], .030, .034)
    # Carrier behind the guard.
    m.box("graphite", p.at(0)[0] - .62, .80, 0, .22, .10, 2.10, .02)
    for s in BOTH:
        m.box("graphite", p.at(0)[0] - .66, .52, s * .74, .12, .52, .06, .01)


def coupler(f):
    """Tight-lock coupler with eye plates above and below, electric head with its drum lid hung underneath."""
    c, m = f.n["coupler"], f.fit
    x, y, k = c["face"], c["y"], "coupler"
    m.rod(k, (x - 1.0, y, 0), (x - .22, y, 0), .070, 28)
    m.box(k, x - .22, y, 0, .22, .22, .24, .03, 4)
    for e, h in ((1, .080), (-1, .085)):
        yy = y + e * .130
        prof = loop([(-.165, yy - h / 2, .02), (.165, yy - h / 2, .02), (.175, yy + h / 2, .03), (-.130, yy + h / 2, .03)], 4)
        a, b = [[(u, v, -z) for z, v in prof] for u in (x - .11, x - .015)]
        m.join("rust", b, a)
        m.face("rust", b)
        m.face("rust", a[::-1])
        for z, r in ((0, .034), (-.090, .022), (.090, .022)):
            m.lathe("rust", (x - .017, yy, z), (1, 0, 0), [(0, r), (.007, r), (.009, r * .75), (.002, r * .6)], 26)
            m.lathe("rubber", (x - .016, yy, z), (1, 0, 0), [(0, r * .6), (.002, r * .6)], 22)
    m.box(k, x - .055, y, .165, .09, .30, .035, .008, 3)
    m.box(k, x - .055, y, -.165, .09, .26, .035, .008, 3)
    base = [(x - .06, y + b, .065 + a) for a, b in ((-.070, -.085), (.075, -.085), (.075, .085), (-.070, .085))]
    tip = [(x + .060, y + b * .32, .050 + a * .32) for a, b in ((-.070, -.085), (.075, -.085), (.075, .085), (-.070, .085))]
    m.join("cone", base[::-1], tip[::-1])
    m.face("cone", tip[::-1])
    m.box("rubber", x - .062, y, -.075, .004, .165, .115, .001)
    e = c["electric"]
    ye, w = e["y"], e["w"]
    m.box("drum", x - .05, ye, 0, .13, e["h"], w, .045, 7)
    m.box(k, x - .09, ye - .01, 0, .13, e["h"] + .09, w + .14, .012, 3)
    for s in BOTH:
        m.box(k, x - .06, ye + .02, s * (w / 2 + .075), .11, e["h"] + .10, .028, .008, 3)
        m.rod(k, (x - .03, ye + .03, s * (w / 2 + .085)), (x - .03, ye + .03, s * (w / 2 + .115)), .022, 18)
        m.tube(k, rounded([(x - .28, y - .06, s * .16), (x - .30, y - .16, s * .30), (x - .34, y - .22, s * .40), (x - .36, y - .22, s * .60)], .05, 5), .030, 14)
        m.tube("rubber", spline([(x - .34, y + .06, s * .42), (x - .22, y - .18, s * .46), (x - .34, y - .36, s * .40), (x - .5, y - .34, s * .30)], 6), .018, 12)
        m.box(k, x - .34, y - .02, s * .52, .12, .20, .13, .010, 3)
        m.rod("cast", (x - .30, .90, s * .80), (x - .16, .90, s * .80), .030, 18)
    m.box("graphite", x - .74, y - .20, 0, .24, .40, 1.20, .02)
    m.box("graphite", x - .85, y + .06, 0, .30, .10, 1.96, .01)


def wiper(f, item):
    """Pantograph arm on a boss in the black strip below the glass; the blade lies on the screen."""
    m, d = Batch(), f.dome

    def p(q, lift):
        return V(d.place(q[0], q[1], lift))
    a, t = item["pivot"], item["tip"]
    out = item.get("out", .040)
    base = p(a, 0)
    m.rod("rubber", base, p(a, out - .008), .024, 22)
    m.rod("cast", p(a, out - .008), p(a, out + .006), .016, 6)
    n = 8
    dz, dv = t[0] - a[0], t[1] - a[1]
    size = (dz * dz + dv * dv) ** .5
    nz, nv = -dv / size * .012, dz / size * .012
    for k, r in ((1, .0072), (-1, .0050)):
        m.tube("frit", [p((a[0] + dz * i / n + nz * k, a[1] + dv * i / n + nv * k), out) for i in range(n + 1)], r, 8)
    m.box("frit", *p(t, out - .006), .05, .016, .03, .004, 3)
    b0, b1 = item["blade"]
    at = [(b0[0] + (b1[0] - b0[0]) * i / 14, b0[1] + (b1[1] - b0[1]) * i / 14) for i in range(15)]
    m.tube("rubber", [p(q, .006) for q in at], .0060, 8)
    m.tube("frit", [p(q, .017) for q in at[1:-1]], .0048, 8)
    for i in (2, 7, 12):
        m.rod("frit", p(at[i], .006), p(at[i], out - .008), .006, 8)
    m.emit("cab_wiper_" + item["name"], tuple(base))


def fittings(f):
    n, fit, d = f.n, f.fit, f.dome
    g = n["bar"]
    pts = [d.place(g["z"][0] + (g["z"][1] - g["z"][0]) * i / 12, g["v"], .035) for i in range(13)]
    fit.tube("frit", [d.place(g["z"][0], g["v"], -.002), *pts, d.place(g["z"][1], g["v"], -.002)], .0095, 12)
    for item in n["wipers"]:
        wiper(f, item)


def front(car):
    f = Front(car)
    n, p = f.n, f.plan
    flank(f)
    cover(f)
    greenhouse(f)
    skirt(f)
    coupler(f)
    # Floor of the nose and a dark bulkhead that closes it towards the bogie.
    f.m.box("graphite", 9.75, 1.00, 0, 1.70, .08, 2.20, .02)
    f.m.emit("cab_front_assembly")
    f.glass.emit("cab_windscreen")
    fittings(f)
    f.fit.emit("cab_front_fittings")
    for s, name in SIDES:
        head, tail = f.lights[s]
        head.emit("light_head_" + name)
        tail.emit("light_tail_" + name)
    return f
