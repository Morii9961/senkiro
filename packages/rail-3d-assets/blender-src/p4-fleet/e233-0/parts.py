"""E233-0 front: moulded mask with a wrap-round windscreen, two-piece skirt, tight-lock coupler.

All numbers of the surface come from car["nose"]: a centre-line profile, the half width at each height
and the edge of the glass. See docs/dispatch/reports/p4-fleet-batch-1.md for how they were scaled.
"""
from math import atan2

import body
import cab
from kit import BOTH, SIDES, Batch, V, cos, pi, rounded, sin, spline, taper_at


def smooth(points):
    """Cubic through (y, value) points, monotone in y."""
    p = [(q.x, q.y) for q in spline([(y, v, 0) for y, v in sorted(points)], 10)]

    def at(y):
        if y <= p[0][0]:
            return p[0][1]
        for (a, u), (b, v) in zip(p, p[1:]):
            if y <= b:
                return u + (v - u) * (y - a) / max(1e-9, b - a)
        return p[-1][1]
    return at


class Mask:
    """Front surface. Rows run in height, columns from the centre line round the corner to the body side."""

    def __init__(self, car):
        n = self.spec = car["nose"]
        self.x, self.w = smooth(n["profile"]), smooth(n["halfWidth"])
        self.rear, self.turn = n["rear"], n["turn"]
        self.lean = car["body"].get("taper")
        self.skin = car["body"]["skin"]["z"] + .0035
        self.cache = {}

    def edge(self, y):
        """Half width of the glass and of the white panel below it."""
        return taper_at(self.spec["glassEdge"], y)

    def top(self, z):
        """Upper edge of the mask: the arch below the roof hood."""
        a = self.spec["arch"]
        z = abs(z)
        if z < a["half"]:
            return a["crown"] - (a["crown"] - a["corner"]) * (z / a["half"]) ** 2
        return a["corner"] + (a["side"] - a["corner"]) * min(1, (z - a["half"]) / (1.47 - a["half"]))

    def plan(self, y):
        """Horizontal section at height y as (x, z), centre to rear edge."""
        key = round(y, 5)
        if key not in self.cache:
            n = self.spec
            xf, w = self.x(y), self.w(y)
            side = self.skin - (taper_at(self.lean, y) if self.lean else 0)
            w = min(w, side)
            zc, q = n["cornerFrom"], n["cornerPower"]
            pts = [(xf - n["bow"] * (i / 14) ** 2, zc * i / 14) for i in range(15)]
            x1 = pts[-1][0]
            for i in range(1, 33):
                a = i * pi / 64
                pts.append((x1 - (x1 - self.turn) * (1 - cos(a) ** (2 / q)), zc + (w - zc) * sin(a) ** (2 / q)))
            pts.append((self.rear, side))
            self.cache[key] = pts
        return self.cache[key]

    def split(self, y, breaks, counts):
        """Points on the section at y: counts[i] equal steps between consecutive z breaks, then on to the rear edge."""
        pts = self.plan(y)
        run = [0]
        for a, b in zip(pts, pts[1:]):
            run.append(run[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5)

        def length(z):
            for i in range(1, len(pts)):
                if pts[i][1] >= z:
                    return run[i - 1] + (run[i] - run[i - 1]) * (z - pts[i - 1][1]) / max(1e-9, pts[i][1] - pts[i - 1][1])
            return run[-1]

        def at(d):
            for i in range(1, len(pts)):
                if run[i] >= d - 1e-9:
                    t = (d - run[i - 1]) / max(1e-9, run[i] - run[i - 1])
                    return tuple(u + (v - u) * t for u, v in zip(pts[i - 1], pts[i]))
            return pts[-1]
        marks = [length(z) for z in breaks] + [run[-1]]
        out = [at(marks[0])]
        for a, b, n in zip(marks, marks[1:], counts):
            out += [at(a + (b - a) * i / n) for i in range(1, n + 1)]
        return out

    def x_at(self, y, z):
        return self.split(y, [abs(z)], [1])[0][0]


def sheet(m, rows, s, pick):
    """Quads between consecutive rows of points, wound to face outwards on side s."""
    for j, (a, b) in enumerate(zip(rows, rows[1:])):
        for i in range(len(a) - 1):
            k = pick(i, j)
            if k:
                quad = [a[i], a[i + 1], b[i + 1], b[i]]
                pts = [(x, y, -s * z) for x, y, z in quad]
                (k if isinstance(k, Batch) else m).face("cab_glass" if isinstance(k, Batch) else k, pts if s > 0 else pts[::-1])


def front(car):
    mask, n = Mask(car), car["nose"]
    m, glass = Batch(), Batch()
    clear, brow = n["clear"], n["brow"]
    inner, frame, outer = 16, 2, 20
    border = .045

    def column(y, dx=0.0):
        e = mask.edge(y)
        return [(x + dx, y, z) for x, z in mask.split(y, [0, e - border, e], [inner, frame, outer])]

    def arched(t):
        """Row t of the zone between the brow line and the arch; every column has its own height."""
        base = column(brow)
        rows = {}
        out = []
        for i, (_, _, z) in enumerate(base):
            y = brow + (mask.top(z) - brow) * t
            key = round(y, 4)
            if key not in rows:
                rows[key] = column(key)
            out.append(rows[key][i])
        return out
    low, high = n["band"]
    ys = [low + (high - low) * i / 4 for i in range(5)]
    ys += [high + (clear - high) * i / 4 for i in range(1, 5)]
    ys += [clear + (brow - clear) * i / 10 for i in range(1, 11)]
    rows = [column(y) for y in ys] + [arched(i / 6) for i in range(1, 7)]
    q = n["lamps"]
    cells, edge, ring = opening(mask, rows, 18, q["y"], q["z"], q["r"])
    for s in BOTH:
        def pick(i, j):
            if cells[0] <= i < cells[1] and cells[2] <= j < cells[3]:
                return None
            if j < 4:
                return "cap" if i < inner + frame else "stripe"
            if i >= inner + frame:
                return "cap"
            if i >= inner or j < 8 or j >= 18:
                return "mask"
            return glass
        sheet(m, rows, s, pick)
        between(m, "mask", edge, ring, q["y"], q["z"], s)
        # Gap line between the glass and the moulding.
        line = [r[inner + frame] for r in rows[4:]]
        m.tube("rubber", [(x + .001, y, -s * z) for x, y, z in line], .0055, 8)
        arch = [p for p in rows[-1][:inner + frame + 1]]
        m.tube("rubber", [(x + .001, y, -s * z) for x, y, z in arch], .0055, 8)
    hood(car, mask, m, rows[-1])
    bumper(car, mask, m, column)
    lamps(car, mask, m, glass, ring)
    glass.emit("cab_windscreen")
    wipers(mask, m)
    skirt(car, m)
    under(car, m)
    coupler(m, n["coupler"])
    m.emit("cab_front_assembly")


def hood(car, mask, m, edge):
    """Dark roof hood: from the plain roof section down to the arch over the windscreen."""
    ring = [p for p in body.section(car["body"]) if p[1] >= 0][:len(car["body"]["eave"]) + 16]
    half = max(z for _, z in ring)

    def height(z):
        for (y0, z0), (y1, z1) in zip(ring, ring[1:]):
            if z1 <= z <= z0:
                return y0 + (y1 - y0) * (z0 - z) / max(1e-9, z0 - z1)
        return ring[0][0] if z > half else ring[-1][0]
    rear = mask.rear
    side = edge[-1][2]
    rows = [[] for _ in range(5)]
    for x, y, z in edge:
        zr = z * half / side
        yr = height(zr)
        drop = max(.004, yr - y)
        k = min(1, drop / .14)
        lip = (x - .075 * k - .004, yr - .014 * k, zr + (z - zr) * .5)
        rows[0].append((rear, yr, zr))
        rows[1].append((lip[0] - .05 * k, yr - .002 * k, zr + (z - zr) * .3))
        rows[2].append(lip)
        rows[3].append(((lip[0] + x) / 2 + .010 * k, (lip[1] + y) / 2, (lip[2] + z) / 2))
        rows[4].append((x, y, z))
    for s in BOTH:
        sheet(m, rows[::-1], s, lambda i, j: "hood")


def bumper(car, mask, m, column):
    """Satin bumper with a raised lip; below it the recessed apron with step boxes and coupler notch."""
    n = car["nose"]
    low = n["band"][0]
    lip = n["lip"]
    rows = [column(y, dx) for y, dx in ((n["foot"], -.004), (lip - .016, -.004), (lip - .012, .012), (lip, .014), (lip + .012, .001),
                                        (lip + .09, 0), (lip + .17, 0), (low, 0))]
    b0, b1 = n["stepBox"]
    notch = n["notch"]

    def floor_line(z):
        a, b, top = notch["foot"], notch["head"], notch["top"]
        if z >= a:
            return n["foot"]
        return top if z <= b else n["foot"] + (top - n["foot"]) * (a - z) / (a - b)
    for s in BOTH:
        sheet(m, rows[2:], s, lambda i, j: "bumper")
        # Apron: columns follow the notch in the middle and leave the step box open at the corner.
        zs = [i * .04 for i in range(int(b0 / .04) + 1)]
        zs = sorted({*zs, notch["foot"], notch["head"], b0})
        top_y = lip - .013
        lower = [(mask.x_at(floor_line(z), z) - .022, floor_line(z), z) for z in zs]
        upper = [(mask.x_at(top_y, z) - .016, top_y, z) for z in zs]
        ledge = [(mask.x_at(top_y, z) + .012, top_y, z) for z in zs]
        middle = [tuple((u + v) / 2 for u, v in zip(a, b)) for a, b in zip(lower, upper)]
        sheet(m, [lower, middle, upper], s, lambda i, j: "bumper")
        sheet(m, [upper, ledge], s, lambda i, j: "bumper")
        back = [(x - .05, y + .004, z) for x, y, z in lower]
        sheet(m, [back, lower], s, lambda i, j: "graphite")
        # Corner beyond the step box, down to the sill.
        corner = [[(x + dx, y, z) for x, z in mask.split(y, [b1], [14])] for y, dx in ((n["foot"], -.004), ((n["foot"] + top_y) / 2, -.004), (top_y, -.004), (top_y, .012))]
        sheet(m, corner, s, lambda i, j: "bumper")
        shelf = [[(x + dx, y, z) for x, z in mask.split(y, [b0, b1], [4, 1])[:5]] for y, dx in ((top_y, -.12), (top_y, .012))]
        sheet(m, shelf, s, lambda i, j: "bumper")
        # Step box: light frame, dark cavity, two treads.
        xm = mask.x_at(1.02, (b0 + b1) / 2)
        c, w = (b0 + b1) / 2, b1 - b0
        y0, y1 = n["foot"], top_y
        m.box("graphite", xm - .17, (y0 + y1) / 2, -s * c, .02, y1 - y0, w, .002)
        for z in (b0, b1):
            x = mask.x_at(1.02, z)
            m.box("bumper", x - .09, (y0 + y1) / 2, -s * z, .17, y1 - y0, .012, .003)
        for y in (y0 + .008, (y0 + y1) / 2):
            m.box("inox", xm - .09, y, -s * c, .15, .014, w - .012, .003)
        m.box("ivory", xm - .12, (y0 + y1) / 2 + .05, -s * (c + .03), .02, .07, .03, .003)
    m.box("frit", mask.x(lip - .06) - .010, lip - .058, 0, .012, .020, .17, .003)


def opening(mask, rows, first, y, z, r):
    """Round hole in the sheet: the block of cells it touches, and that block's outline with the edge of the hole.

    Both loops run anticlockwise as seen from the front on the side of positive z.
    """
    hit = [(i, j) for j in range(first, len(rows) - 1) for i in range(len(rows[0]) - 1)
           if min(p[2] for p in (rows[j][i], rows[j + 1][i])) < z + r + .003 and max(p[2] for p in (rows[j][i + 1], rows[j + 1][i + 1])) > z - r - .003
           and min(p[1] for p in rows[j][i:i + 2]) < y + r + .003 and max(p[1] for p in rows[j + 1][i:i + 2]) > y - r - .003]
    i0, i1, j0, j1 = min(i for i, _ in hit), max(i for i, _ in hit) + 1, min(j for _, j in hit), max(j for _, j in hit) + 1
    edge = rows[j0][i0:i1] + [rows[j][i1] for j in range(j0, j1)] + rows[j1][i1:i0:-1] + [rows[j][i0] for j in range(j1, j0, -1)]
    ring = [(mask.x_at(y + r * sin(t), z + r * cos(t)), y + r * sin(t), z + r * cos(t)) for t in (2 * pi * k / 48 for k in range(48))]
    return (i0, i1, j0, j1), edge, ring


def between(m, k, edge, ring, y, z, s):
    """Triangles from the outline of a block of cells to the hole inside it, taken in order of angle."""
    def turned(loop):
        angle = [atan2(p[1] - y, p[2] - z) % (2 * pi) for p in loop]
        n = angle.index(min(angle))
        return loop[n:] + loop[:n + 1], angle[n:] + angle[:n] + [angle[n] + 2 * pi]
    (a, u), (b, v) = turned(edge), turned(ring)
    i = j = 0
    while i < len(a) - 1 or j < len(b) - 1:
        if j == len(b) - 1 or (i < len(a) - 1 and u[i + 1] <= v[j + 1]):
            pts, i = [a[i], a[i + 1], b[j]], i + 1
        else:
            pts, j = [a[i], b[j + 1], b[j]], j + 1
        pts = [(x, h, -s * w) for x, h, w in pts]
        m.face(k, pts if s > 0 else pts[::-1])


def curved(m, mask, k, y, half, h, d, uv=False, n=24, rows=4):
    """Sheet of height h that follows the glass at a distance d in front of it."""
    grid = [[(mask.x_at(v, abs(z)) + d, v, z) for z in (half - 2 * half * i / n for i in range(n + 1))] for v in (y - h / 2 + h * j / rows for j in range(rows + 1))]
    for j, (a, b) in enumerate(zip(grid, grid[1:])):
        m.strip(k, a, b, uv and (lambda i, t, j=j: (i / n, (j + t) / rows)))


def lamps(car, mask, m, glass, wells):
    """Head lamps in round wells behind the glass; tail lamps and the destination sign on its upper zone."""
    n = car["nose"]
    q = n["lamps"]
    y = q["y"]
    pitch, r = q["pitch"], q["bead"]
    # Round unit: one bead, a ring of six, a ring of twelve. The upright oval in the middle is lit, three beads each side stay dark.
    beads = [(0, 0)] + [(pitch * cos(t), pitch * sin(t)) for t in (pi / 6 + i * pi / 3 for i in range(6))]
    beads += [(2 * pitch * cos(t), 2 * pitch * sin(t)) for t in (i * pi / 6 for i in range(12))]
    for s, side in SIDES:
        head, tail = Batch(), Batch()
        ring = [(x, h, s * w) for x, h, w in wells]
        front = mask.x_at(y, q["z"])
        back = front - q["depth"]
        c = V((back, y, s * q["z"]))
        rear = [(back, h, w) for _, h, w in ring]
        for i in range(len(ring)):
            quad = [ring[i - 1], ring[i], rear[i], rear[i - 1]]
            m.face("rubber", quad if s < 0 else quad[::-1])
        m.face("lamp_plate", rear if s < 0 else rear[::-1])
        m.lathe("rubber", c - V((.003, 0, 0)), (1, 0, 0), [(0, q["r"] + .004), (.002, q["r"] + .004)], 32)
        glass.face("cab_glass", ring if s < 0 else ring[::-1])
        m.lathe("head_dark", c, (1, 0, 0), [(0, 2 * pitch + r * .72), (.012, 2 * pitch + r * .72)], 36)
        for u, v in beads:
            lit = abs(u) < 1.2 * pitch
            (head if lit else m).lathe("head" if lit else "head_dark", c + V((.0115, v, u)), (1, 0, 0), [(0, r), (.0035, r), (.0062, r * .78), (.0078, r * .4)], 14)
        head.emit("light_head_" + side)
        w, h = q["tail"]
        cols, lines = q["tailGrid"]
        for i in range(cols):
            for j in range(lines):
                v, u = y + (j - (lines - 1) / 2) * h / lines, q["tailZ"] + (i - (cols - 1) / 2) * w / cols
                tail.lathe("tail", (mask.x_at(v, u) + .003, v, s * u), (1, 0, 0), [(0, .43 * w / cols), (.0014, .40 * w / cols), (.0026, .22 * w / cols)], 8)
        tail.emit("light_tail_" + side)
    d = n["display"]
    board = Batch()
    w, h = d["case"]
    curved(board, mask, "sign_case", d["caseY"], w / 2, h, .0010)
    brow = d["caseTop"]
    curved(board, mask, "sign_case", d["caseY"] + h / 2 + brow[1] / 2, brow[0] / 2, brow[1], .0010, rows=1)
    curved(board, mask, "sign_sill", d["caseY"] - h / 2 + d["sill"] / 2, w / 2 - .004, d["sill"], .0016, rows=1)
    for s in BOTH:
        for j in range(4):  # dark board under the tail lamps
            (y0, y1), (z0, z1) = (y + (j / 4 - .5) * (q["tail"][1] + .004), y + ((j + 1) / 4 - .5) * (q["tail"][1] + .004)), (q["tailZ"] - q["tail"][0] / 2 - .002, q["tailZ"] + q["tail"][0] / 2 + .002)
            pts = [(mask.x_at(v, u) + .0022, v, s * u) for v, u in ((y0, z1), (y0, z0), (y1, z0), (y1, z1))]
            board.face("frit", pts if s > 0 else pts[::-1])
    curved(board, mask, "destination", d["y"], d["w"] / 2, d["h"], .0028, uv=True)
    t = n["setNumber"]
    board.plate((mask.x_at(t["y"], t["z"]) + .0025, t["y"], t["z"]), (0, 0, -1), t["w"], t["h"], t["rect"], k="decals")
    board.emit("sign_dest_front")


def wipers(mask, m):
    """Three arms parked as on the photographs, and the gutter below them."""
    n = mask.spec
    y0 = n["wiperY"]
    trough = [z * .05 for z in range(-22, 25)]

    def rail(dx, dy):
        return [(mask.x_at(y0 - .07, z) + dx, y0 - .07 + dy, z) for z in trough]
    for a, b in ((rail(0, -.014), rail(.045, -.014)), (rail(.045, -.014), rail(.052, .012)), (rail(.052, .012), rail(.046, .012)), (rail(.046, .012), rail(.040, -.006)), (rail(.040, -.006), rail(0, -.006))):
        m.strip("frit", a, b)
    for z in (trough[0], trough[-1]):
        x = mask.x_at(y0 - .07, z)
        m.box("frit", x + .025, y0 - .070, z, .052, .030, .012, .004)
    m.rod("cast", (mask.x_at(y0, -.50), y0, -.50), (mask.x_at(y0, -.50) + .045, y0, -.50), .015, 18)
    for item in n["wipers"]:
        w = Batch()
        z = item["z"]
        x = mask.x_at(y0, z)
        w.rod("cast", (x - .005, y0, z), (x + .060, y0, z), .021, 24)
        w.rod("rubber", (x + .035, y0, z), (x + .074, y0, z), .029, 24)
        ty, tz = item["tip"]
        tip = V((mask.x_at(ty, tz) + .030, ty, tz))
        base = V((x + .060, y0, z))
        knee = base + (tip - base) * .52
        # Flat tapered arm, then the thin spring rod.
        d = (knee - base).normalized()
        q = d.cross(V((1, 0, 0))).normalized()
        w.solid("frit", *[[p + q * a * r + V((b, 0, 0)) for a, b in ((-1, -.008), (1, -.008), (1, .004), (.6, .010), (-.6, .010), (-1, .004))]
                          for p, r in ((base - d * .02, .024), (knee, .012))])
        w.rod("rubber", knee - d * .02, tip, .006, 12)
        by, bz = item["blade"]
        a, b = tip - V((0, by, bz)) / 2, tip + V((0, by, bz)) / 2
        a.x, b.x = mask.x_at(a.y, a.z) + .012, mask.x_at(b.y, b.z) + .012
        w.rod("rubber", a, b, .009, 12)
        for t in (.08, .36, .64, .92):
            c = a + (b - a) * t
            w.box("cast", c.x + .010, c.y, c.z, .018, .024, .024, .004)
        u, v = a + (b - a) * .3, a + (b - a) * .7
        w.rod("frit", u + V((.020, 0, 0)), v + V((.020, 0, 0)), .007, 10)
        w.emit("cab_wiper_" + item["name"], (x, y0, z))


def skirt(car, m):
    """Two light plates with cut corners, joined by a dark centre plate."""
    k = car["nose"]["skirt"]
    x = smooth(k["profile"])
    t = .018
    for s in BOTH:
        def at(y, z, dx=0.0, dz=0.0):
            return x(y) + dx - k["sweep"] * max(0, z - .7) ** 2, y, s * (z + dz)
        # Horizontal bend: extra rows keep the folded section.
        ys = sorted({p[1] for p in k["plate"]} | {k["bend"]})
        for y0, y1 in zip(ys, ys[1:]):
            for i in range(4):
                a, b = y0 + (y1 - y0) * i / 4, y0 + (y1 - y0) * (i + 1) / 4
                (l0, r0), (l1, r1) = span(k["plate"], a + 1e-6), span(k["plate"], b - 1e-6)
                quad = [at(a, l0), at(a, r0), at(b, r1), at(b, l1)]
                m.face("skirt_plate", quad if s < 0 else quad[::-1])
                m.face("graphite", [(p[0] - t, p[1], p[2]) for p in (quad[::-1] if s < 0 else quad)])
        edge = [at(p[1], p[0]) for p in k["plate"]]
        m.join("skirt_plate", [(a - t, b, c) for a, b, c in edge], edge)
        # Return along the side and the cut lower corner.
        z1 = max(p[0] for p in k["plate"])
        top, cut = max(p[1] for p in k["plate"] if p[0] == z1), min(p[1] for p in k["plate"] if p[0] == z1)
        zb = max(p[0] for p in k["plate"] if p[1] < cut)
        yb = min(p[1] for p in k["plate"])
        (rx, ry), (sx, sy), (ux, uy) = k["return"]
        side = [at(top, z1), (rx, ry, s * z1), (sx, sy, s * z1), at(cut, z1)]
        low = [at(cut, z1), (sx, sy, s * z1), (ux, uy, s * zb), at(yb, zb)]
        for loop in (side, low):
            m.face("skirt_plate", loop if s > 0 else loop[::-1])
            m.face("graphite", [(a, b + .004, c - s * t) for a, b, c in (loop[::-1] if s > 0 else loop)])
        for z, y in ((.80, .55), (1.22, .55), (.45, .17), (1.0, .17)):
            p = at(y, z)
            m.rod("cast", p, (p[0] + .005, p[1], p[2]), .010, 6)
        # Hangers behind the plate.
        for z in (.86, 1.20):
            m.box("bracket", 9.52, .80, s * z, .10, .42, .055, .008)
        m.box("bracket", 9.40, .62, s * .95, .40, .06, .60, .01)
    for y in k["slots"]["y"]:
        z0, z1 = k["slots"]["z"]
        c = (z0 + z1) / 2
        m.box("rubber", x(y) - k["sweep"] * max(0, abs(c) - .7) ** 2 + .0005, y, c, .012, .026, abs(z1 - z0), .012, 4)
    y0, y1 = k["centre"]["y"]
    half = k["centre"]["half"]
    for a, b in ((y0, k["bend"]), (k["bend"], y1)):
        rows = [[(x(y) - .012, y, z) for z in (-half, 0, half)] for y in (a, b)]
        m.strip("apron", rows[0], rows[1])
    m.box("apron", x(y1) - .07, y1 - .006, 0, .12, .012, 2 * half, .003)
    m.box("apron", x(y0) - .07, y0 + .006, 0, .12, .012, 2 * half, .003)


def span(poly, y):
    """Smallest and largest z of the plate outline at height y."""
    hit = []
    for (z0, y0), (z1, y1) in zip(poly, poly[1:] + poly[:1]):
        if min(y0, y1) <= y <= max(y0, y1) and y0 != y1:
            hit.append(z0 + (z1 - z0) * (y - y0) / (y1 - y0))
    return min(hit), max(hit)


def under(car, m):
    """What shows between bumper and skirt: draw-gear pocket, brackets, hose couplings."""
    m.box("graphite", 9.42, .97, 0, .30, .10, 2.36, .01)
    m.box("rubber", 9.34, .74, 0, .02, .42, 2.30, .01)
    for s in BOTH:
        m.solid("bracket", *[[(x, y, s * z) for z, y in ((.46, .60), (.62, .60), (.62, .70), (.55, .74), (.55, .88), (.40, .88), (.40, .78), (.46, .74))] for x in (9.50, 9.62)])
        m.box("bracket", 9.60, .83, s * .60, .05, .16, .11, .012, 3)
        for i in range(4):
            m.box("rubber", 9.628, .79 + i * .026, s * .60, .006, .012, .055, .003)
    # Air hose couplings on the right-hand side of the track.
    for z, r in ((-.72, .030), (-1.04, .026)):
        m.box("bracket", 9.58, .86, z, .09, .08, .09, .01)
        m.rod("rubber", (9.60, .84, z), (9.70, .80, z), r, 18)
        m.rod("rusty", (9.70, .80, z), (9.74, .785, z), r * 1.25, 18)
    m.tube("cast", rounded([(9.62, .80, -1.10), (9.62, .66, -1.10), (9.62, .66, -.98), (9.62, .80, -.98)], .03, 5), .010, 10)
    m.tube("rubber", spline([(9.55, .90, -.60), (9.66, .78, -.56), (9.66, .66, -.62), (9.52, .60, -.70)], 7), .018, 12)
    for s in BOTH:
        m.rod("cast", (9.30, .72, s * 1.02), (9.30, .72, s * 1.24), .075, 24)


def coupler(m, c):
    """Tight-lock coupler: flanged face with cone and pocket, shank and draft gear."""
    x, y = c["face"], c["y"]
    m.box("bracket", x - .60, y, 0, .40, .24, .34, .03, 4)
    m.rod("cast", (x - .56, y, 0), (x - .16, y, 0), .085, 28)
    m.box("bracket", x - .34, y - .16, 0, .30, .05, .62, .012)
    for s in BOTH:
        m.box("bracket", x - .34, y - .21, s * .28, .10, .12, .05, .01)
    m.box("rusty", x - .12, y, 0, .20, .30, .25, .035, 5)
    face = [(-.145, .165), (-.115, .195), (.115, .195), (.145, .165), (.145, .115), (.120, .085), (.120, -.085), (.145, -.115), (.145, -.175),
            (-.145, -.175), (-.145, -.115), (-.120, -.085), (-.120, .085), (-.145, .115)]
    m.solid("rusty", *[[(u, y + b, a) for a, b in face] for u in (x - .036, x - .008)])
    # Open cone on one half, pocket on the other.
    m.lathe("cast", (x - .015, y, .055), (1, 0, 0), [(0, .078), (.012, .074), (.028, .058), (.036, .040), (.030, .030), (.004, .026)], 40)
    m.lathe("rubber", (x - .0072, y, -.070), (1, 0, 0), [(0, .052), (.001, .052)], 32)
    for a in range(3):
        t = a * 2 * pi / 3 + .4
        m.rod("rubber", (x + .004, y + .044 * sin(t), .055 + .044 * cos(t)), (x + .010, y + .044 * sin(t), .055 + .044 * cos(t)), .011, 12)
    for d in BOTH:
        m.lathe("cast", (x - .008, y + d * .145, 0), (1, 0, 0), [(0, .034), (.006, .034), (.010, .029), (.010, .020), (.004, .018)], 32)
        m.lathe("rubber", (x - .007, y + d * .145, 0), (1, 0, 0), [(0, .018), (.002, .018)], 24)
        for z in (-.115, .115):
            m.rod("cast", (x - .008, y + d * .15, z), (x, y + d * .15, z), .012, 6)
    m.rod("cast", (x - .10, y + .15, -.16), (x - .10, y - .02, -.20), .014, 12)


def build(car):
    if car.get("nose"):
        front(car)
        cab.build(car)
