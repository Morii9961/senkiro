"""E233-0 front: moulded mask with a wrap-round windscreen, two-piece skirt, tight-lock coupler.

All numbers of the surface come from car["nose"]: a centre-line profile, the half width at each height
and the edge of the glass. See docs/dispatch/reports/p4-fleet-batch-1.md for how they were scaled.
"""
from math import atan2

import body
import cab
import saloon_moulded as sm
from kit import BOTH, SIDES, Batch, V, cos, outline, pi, rounded, sin, spline, taper_at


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
                return "cap" if i < inner + frame else "stripe_orange"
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
    """Satin bumper with a raised lip; below it one apron with a rounded coupler notch and, at each corner, a lamp box."""
    n = car["nose"]
    low, lip, foot = n["band"][0], n["lip"], n["foot"]
    rows = [column(y, dx) for y, dx in ((lip - .012, .012), (lip, .014), (lip + .012, .001), (lip + .09, 0), (lip + .17, 0), (low, 0))]
    box, notch = n["cornerBox"], n["notch"]
    b0, top_y = box["z"], lip - .013

    def side_z(y):
        """z at which the plan curve has run back to the rear edge of the lamp box."""
        a, b = b0, mask.plan(y)[-2][1]
        for _ in range(24):
            c = (a + b) / 2
            a, b = (c, b) if mask.x_at(y, c) > box["x"] else (a, c)
        return a
    cut = rounded([(0, notch["top"], 0), (notch["head"], notch["top"], 0), (notch["foot"], foot, 0)], .035, 6)
    line = [(p[0], p[1]) for p in cut] + [(z, foot) for z in (.5, .62, .74, .86, .98, 1.08, b0)]
    ts = (0, .06, .5, .94, 1)
    hs = [foot + (top_y - foot) * i / 6 for i in range(7)]
    for s in BOTH:
        sheet(m, rows, s, lambda i, j: "bumper")
        grid = [[(mask.x_at(y0 + (top_y - y0) * t, z) - .016 + .006 * (0 < t < 1), y0 + (top_y - y0) * t, z) for z, y0 in line] for t in ts]
        sheet(m, grid, s, lambda i, j: "bumper")
        sheet(m, [grid[-1], [(mask.x_at(top_y, z) + .012, top_y, z) for z, _ in line]], s, lambda i, j: "bumper")
        back = [(x - .04, y + .003, z) for x, y, z in grid[0]]
        sheet(m, [back, grid[0]], s, lambda i, j: "bumper")
        sheet(m, [[(x - .010, y + .12, z) for x, y, z in back], back], s, lambda i, j: "graphite")
        # Lamp box: recessed grey walls round the corner, the light strip upright where they meet.
        outer = [[(x - .004, y, z) for x, z in mask.split(y, [b0, side_z(y)], [10])[:11]] for y in hs]
        inner = []
        for r in outer:
            row = []
            for i, (x, y, z) in enumerate(r):
                a, b = r[max(0, i - 1)], r[min(10, i + 1)]
                u, v = b[2] - a[2], a[0] - b[0]
                d = box["depth"] / (u * u + v * v) ** .5
                row.append((x - u * d, y, z - v * d))
            inner.append(row)
        at = box["strip"]
        sheet(m, [r[:at + 1] for r in inner], s, lambda i, j: "step_panel")
        sheet(m, [r[at:] for r in inner], s, lambda i, j: "step_panel")
        sheet(m, [inner[-1], outer[-1]], s, lambda i, j: "bumper")
        for i in (0, 10):
            quad = [[outer[j][i], inner[j][i]] for j in range(7)]
            sheet(m, quad if i else [r[::-1] for r in quad], s, lambda a, b: "bumper")
        lx, _, lz = inner[3][at]
        ly = (foot + top_y) / 2
        m.box("frit", lx + .004, ly, -s * lz, .030, top_y - foot - .012, .038, .004)
        m.box("light_strip", lx + .016, ly, -s * (lz + .004), .026, top_y - foot - .030, .026, .008, 3)
        for y in (foot + .012, top_y - .012):
            m.box("rusty", lx + .016, y, -s * (lz + .004), .028, .014, .028, .003)
        # Corner behind the box, then the rim on the top edge.
        rest = [[(x - .004 + dx, y, z) for x, z in mask.split(y, [side_z(y)], [14])] for y, dx in ((foot, 0), ((foot + top_y) / 2, 0), (top_y, 0), (top_y, .016))]
        sheet(m, rest, s, lambda i, j: "bumper")
        lid = [[(x + dx, top_y, z) for x, z in mask.split(top_y, [b0, side_z(top_y)], [10])[:11]] for dx in (-.004, .012)]
        sheet(m, lid, s, lambda i, j: "bumper")
        # Joint of the corner piece, and the dark gaps at both ends of the box.
        m.tube("seam", [(mask.x_at(y, b0 - .028) - .0135, y, -s * (b0 - .028)) for y in (foot + .002, (foot + top_y) / 2, top_y)], .0035, 6)
        for i in (0, 10):
            m.tube("frit", [(r[i][0] + .003, r[i][1], -s * r[i][2]) for r in inner], .0065, 6)
    m.box("frit", mask.x(lip - .06) - .008, lip - .058, 0, .012, .020, .17, .003)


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
    """Plough-shaped skirt: light plates with a slanting inner edge and a chamfer below, a tall dark centre plate with a crease.

    The air hose reaches down through a notch in the front and one in the side, on the side k["hose"].
    """
    k = car["nose"]["skirt"]
    nose, t = smooth(k["profile"]), k["t"]
    foot, top, bend, dark = k["foot"], k["top"], k["bend"], k["dark"]
    (j0, jy), (j1, _) = k["joint"]          # inner edge: upright up to jy, then slanting outwards to the top
    half, low, r = k["half"], k["lowHalf"], k["corner"]
    rear = k["rear"]

    def joint(y):
        return j0 + (j1 - j0) * max(0, y - jy) / (top - jy)

    def outer(y):
        return half if y >= bend else low + (half - low) * (y - foot) / (bend - foot)

    def front_x(y, z):
        return nose(y) - k["sweep"] * z

    def plan(y, xs):
        """Points from the joint round the corner to the rear edge."""
        zc, z0 = outer(y) - r, joint(y)
        full = half - r
        us = [z0 + (.74 - z0) * i / 3 for i in range(3)] + [.74 + (u - .74) * (zc - .74) / (full - .74) for u in (.74, .85, *k["notch"]["z"], 1.13, full)]
        out = [(front_x(y, z), y, z) for z in us]
        x0 = out[-1][0]
        a0 = atan2(1, k["sweep"])
        for i in range(1, 8):
            a = a0 * (1 - i / 7)
            out.append((x0 + r * (sin(a) - sin(a0)), y, zc + r * (cos(a) - cos(a0))))
        z1, x1, x2 = out[-1][2], out[-1][0], taper_at(rear, y)
        return out + [(x if x < x1 else x1 - .002, y, z1) for x in xs] + [(x2, y, z1)]
    side = k["sideNotch"]
    xs = [side["x"][1], side["x"][0], 9.23]
    ys = sorted({foot, foot + (bend - foot) / 3, foot + 2 * (bend - foot) / 3, bend - .012, bend, .42, side["y"], k["notch"]["y"], top})

    def shell(kind, grid, keep, s):
        """Sheet of thickness t from a grid of points, with rims along every free edge."""
        rows, cols = len(grid), len(grid[0])
        pts = [[(x, y, -s * z) for x, y, z in r] for r in grid]
        back = []
        for j in range(rows):
            line = []
            for i in range(cols):
                a, b = V(grid[j][max(0, i - 1)]), V(grid[j][min(cols - 1, i + 1)])
                u, v = b.z - a.z, a.x - b.x
                d = t / max(1e-9, (u * u + v * v) ** .5)
                x, y, z = grid[j][i]
                line.append((x - u * d, y, -s * (z - v * d)))
            back.append(line)

        def face(name, *quad):
            m.face(name, quad if s > 0 else quad[::-1])
        for j in range(rows - 1):
            for i in range(cols - 1):
                if not keep(i, j):
                    continue
                face(kind, pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i])
                face("graphite", back[j + 1][i], back[j + 1][i + 1], back[j][i + 1], back[j][i])
                for di, dj, a, b in ((-1, 0, (j + 1, i), (j, i)), (1, 0, (j, i + 1), (j + 1, i + 1)), (0, -1, (j, i), (j, i + 1)), (0, 1, (j + 1, i + 1), (j + 1, i))):
                    if 0 <= i + di < cols - 1 and 0 <= j + dj < rows - 1 and keep(i + di, j + dj):
                        continue
                    face(kind, pts[b[0]][b[1]], pts[a[0]][a[1]], back[a[0]][a[1]], back[b[0]][b[1]])
    for s in BOTH:
        hose = (s > 0) == (k["hose"] == "L")
        grid = [plan(y, xs) for y in ys]

        def keep(i, j):
            y = (ys[j] + ys[j + 1]) / 2
            if not hose:
                return True
            if y > k["notch"]["y"] and i == 5:
                return False
            return not (y > side["y"] and i == 16)
        shell("skirt_plate", grid, keep, s)
        rows = sorted({foot, jy, bend, dark})
        shell("apron", [[(front_x(y, z) - .004, y, z) for z in (joint(y) * i / 4 for i in range(5))] for y in rows], lambda i, j: True, s)
        m.box("bracket", 9.62, .80, s * .86, .10, .42, .055, .008)
        m.box("bracket", 9.46, .80, s * 1.20, .10, .42, .055, .008)
        m.box("bracket", 9.50, .62, s * 1.0, .30, .06, .50, .01)
    for y in k["slots"]["y"]:
        z0, z1 = k["slots"]["z"]
        h = k["slots"]["h"] / 2
        c = [((z0 + h) if cos(a) < 0 else (z1 - h), a) for a in (2 * pi * (i + .5) / 28 for i in range(28))]
        loop = [(front_x(y + h * sin(a), z + h * cos(a)) + .0015, y + h * sin(a), -(z + h * cos(a))) for z, a in c]
        m.face("rubber", loop)


def under(car, m):
    """Behind the skirt: cranked beam below the coupler, cable boxes with ribbed mouths, air hose at the notch."""
    h = 1 if car["nose"]["skirt"]["hose"] == "R" else -1
    m.box("graphite", 9.36, .965, 0, .36, .10, 2.30, .01)
    m.box("rubber", 9.16, .72, 0, .02, .44, 2.20, .01)
    m.box("bracket", 9.62, .645, 0, .16, .070, .74, .010, 3)
    for s in BOTH:
        leg = ((.34, .68), (.34, .56), (.40, .50), (.58, .50), (.58, .57), (.43, .57), (.41, .68))
        m.solid("bracket", *[[(x, y, s * z) for z, y in (leg if s > 0 else leg[::-1])] for x in (9.58, 9.70)])
        m.box("bracket", 9.60, .70, s * .505, .15, .24, .125, .010, 3)
        m.box("rubber", 9.676, .735, s * .505, .004, .115, .048, .020, 5)
        for i in range(5):
            m.rod("graphite", (9.679, .695 + i * .020, s * .505 - .020), (9.679, .701 + i * .020, s * .505 + .020), .0055, 8)
        m.box("bracket", 9.50, .76, s * .78, .07, .30, .055, .008)
    m.rod("cast", (9.60, .82, h * .68), (9.70, .845, h * .665), .021, 16)
    m.rod("inox", (9.70, .845, h * .665), (9.735, .853, h * .660), .026, 6)
    m.box("bracket", 9.56, .82, h * 1.01, .14, .10, .12, .016, 3)
    m.box("cast", 9.60, .745, h * 1.01, .12, .085, .140, .018, 3)
    m.rod("cast", (9.59, .735, h * 1.085), (9.59, .735, h * 1.115), .018, 12)
    m.tube("cast", rounded([(9.63, .72, h * 1.07), (9.65, .625, h * 1.07), (9.65, .625, h * .95), (9.63, .72, h * .95)], .035, 6), .0065, 10)
    m.tube("rubber", spline([(9.53, .84, h * 1.01), (9.47, .74, h * 1.04), (9.43, .62, h * 1.10), (9.38, .545, h * 1.18)], 7), .022, 12)
    m.tube("rusty", rounded([(9.44, .86, h * 1.14), (9.44, .58, h * 1.14), (9.33, .56, h * 1.14), (9.10, .60, h * 1.14)], .05, 5), .016, 12)


def coupler(m, c):
    """Tight-lock coupler: rust-brown cheek plates, a hollow cone with triangular eyes on one half, the square pocket on the other."""
    x, y = c["face"], c["y"]
    m.box("bracket", x - .62, y, 0, .40, .22, .30, .03, 4)
    m.rod("cast", (x - .60, y, 0), (x - .20, y, 0), .090, 28)
    m.solid("draw_gear", *[[(u, y + a, b) for a, b in outline(h, w, .020, 4)] for u, h, w in ((x - .34, .21, .22), (x - .16, .29, .30))])
    for d in BOTH:
        # Cheek plate with cut corners: one bolt with its ring and two bores above, the bolt alone below.
        rim = [(-.165, .068), (-.165, .118), (-.105, .128), (-.085, .160), (.085, .160), (.105, .128), (.165, .118), (.165, .068)]
        pts = [(y + d * a, b) for b, a in rim]
        pts = pts if d < 0 else pts[::-1]
        m.solid("draw_plate", *[[(u, a, b) for a, b in pts] for u in (x - .165, x)])
        m.lathe("draw_plate", (x, y + d * .112, 0), (1, 0, 0), [(0, .030), (.005, .028), (.005, .018), (-.004, .016)], 24)
        m.rod("draw_gear", (x - .006, y + d * .112, 0), (x + .003, y + d * .112, 0), .012, 6)
        for z in BOTH if d > 0 else ():
            m.lathe("rubber", (x + .0006, y + d * .108, z * .084), (1, 0, 0), [(0, .024), (.0006, .024)], 24)
        m.box("draw_plate", x - .075, y, d * .150, .150, .150, .030, .004, 3)
    m.box("rubber", x - .150, y, 0, .010, .140, .280, .001)
    # Cone on the right-hand side of the track.
    side = [(x - .15, y + .064), (x + .055, y + .064), (x + .215, y - .014), (x + .215, y - .046), (x + .060, y - .066), (x - .15, y - .066)]
    m.solid("draw_gear", [(u, v, .020) for u, v in side], [(u, v, .118) for u, v in side])
    thin = side[:2] + [(x + .085, y - .058), (x - .15, y - .066)]
    m.solid("draw_gear", [(u, v, .002) for u, v in thin], [(u, v, .020) for u, v in thin])
    a, b = V((x + .055, y + .064, .069)), V((x + .215, y - .014, .069))
    along = (b - a).normalized()
    up = V((-along.y, along.x, 0))
    across = V((0, 0, 1))
    for mid, size, turn in ((a + along * .056, .040, 1), (a + along * .128, .029, -1)):
        tri = [mid + along * (turn * size * cos(t)) + across * (1.05 * size * sin(t)) for t in (0, 2 * pi / 3, 4 * pi / 3)]
        loop = rounded([(*p,) for p in tri + tri[:1]], size * .35, 4)[:-1]
        loop = loop if turn < 0 else loop[::-1]
        for lift, scale, k in ((.0012, 1.18, "cast"), (.0022, 1, "rubber")):
            pts = [mid + (V(p) - mid) * scale + up * lift for p in loop]
            flat = (pts[1] - pts[0]).cross(pts[2] - pts[1]).dot(up) > 0
            m.face(k, pts if flat else pts[::-1])
    m.box("draw_gear", x - .075, y, -.002, .150, .134, .012, .003)
    m.rod("cast", (x - .30, y + .150, -.02), (x - .16, y + .150, -.02), .020, 14)
    m.tube("cast", rounded([(x - .22, y + .04, -.150), (x - .22, y + .04, -.195), (x - .22, y - .14, -.195)], .03, 5), .012, 12)


def aerials(car):
    """Grey tapered aerials with a bolted flange on dark ground plates, and the flare tube."""
    m, a, c = Batch(), car["aerials"], car["body"]["crown"]

    def roof(z):
        return c["y"] - c["drop"] * (z / c["half"]) ** 2
    for x, z, h in a["drums"]:
        y = roof(z)
        m.rod("graphite", (x, y - .02, z), (x, y + .062, z), .074, 28)
        m.box("graphite", x, y + .064, z, .40, .018, .40, .006, 2)
        m.lathe("aerial", (x, y + .073, z), (0, 1, 0), [(0, .098), (.020, .098), (.022, .074)], 32)
        for i in range(8):
            u, v = x + .085 * cos(i * pi / 4 + .39), z + .085 * sin(i * pi / 4 + .39)
            m.rod("aerial", (u, y + .092, v), (u, y + .106, v), .010, 6)
        m.lathe("aerial", (x, y + .073, z), (0, 1, 0), [(.018, .071), (h - .030, .058), (h - .012, .052), (h - .003, .036), (h, 0)], 32)
    x, z = a["flare"]
    y = roof(z)
    m.rod("aerial_dark", (x, y - .03, z), (x, y + .19, z), .037, 24)
    m.lathe("aerial", (x, y + .185, z), (0, 1, 0), [(0, .037), (0, .066), (.006, .070), (.040, .070), (.046, .064), (.046, 0)], 28)
    for i in range(6):
        u, v = x + .054 * cos(i * pi / 3), z + .054 * sin(i * pi / 3)
        m.rod("aerial_dark", (u, y + .225, v), (u, y + .262, v), .010, 8)
    m.lathe("aerial_dark", (x, y + .230, z), (0, 1, 0), [(0, .034), (.050, .034), (.052, .040), (.072, .040), (.076, .030), (.080, .008), (.092, .006), (.092, 0)], 24)
    m.emit("roof_aerials")


class LeafBatch(Batch):
    """The gangway leaf is painted right to its edges; only the kick plate and the handle are steel."""

    def box(self, k, x, y, z, dx, dy, dz, *rest):
        if k == "inox" and dy in (1.85, .06) and dx == .028:
            k = "gangway_leaf"
        return super().box(k, x, y, z, dx, dy, dz, *rest)

    def panel(self, k, at, normal, up, w, h, *rest, **more):
        if k == "glass_door" and h > 1.2:
            # Broad dark sill at the foot of the leaf window.
            super().box("frit", at[0], at[1] - h / 2 + .045, at[2], .036, .11, w + .02, .002)
        return super().panel(k, at, normal, up, w, h, *rest, **more)


sm.Batch = LeafBatch


def ring(m, at, along, item):
    """Hanging strap below the rail point at: cords, sleeve, triangular grip. along is the direction of its flat side."""
    k, grip = item.get("belt", "rubber"), item.get("grip", "strap")
    x, y, z = at
    drop, wide, tall = item["drop"], item["w"] / 2, item["h"]
    u = V((1, 0, 0)) if along == "x" else V((0, 0, 1))
    p, down = V(at), V((0, -1, 0))
    if item.get("cord"):
        for d in BOTH:
            m.tube(k, [p + u * (d * .020) - down * .012, p + u * (d * .021), p + u * (d * .008) + down * (drop - .060)], .0032, 6)
    else:
        m.box(k, x, y - (drop - .060) / 2 + .008, z, *((.030, drop - .040, .006) if along == "x" else (.006, drop - .040, .030)), .002)
    m.rod(k, (x, y - drop + .062, z), (x, y - drop, z), .0185, 14)
    q = p + down * (drop - .006)
    tri = rounded([q, q + u * wide + down * tall, q - u * wide + down * tall, q], .024, 4)
    m.tube(grip, tri, .0095, 8)


def straps(m, car):
    """Rails for the straps: raised at the doors, lower along the benches, a bar across at every change of height."""
    s = car["saloon"].get("rails")
    if not s:
        common_straps(m, car)
        return
    z = s["z"]
    for item in s["rows"]:
        y = item["y"]
        for d in {"L": (-1,), "R": (1,)}.get(item.get("side"), BOTH):
            m.rod("inox", (item["from"], y, d * z), (item["to"], y, d * z), .0155, 16)
            for x in item["at"]:
                ring(m, (x, y, d * z), "z", {**s[item["ring"]], **item})
            for x in item.get("posts", []):
                m.box("hanger", x, (y + 3.29) / 2 - .01, d * (z + .008), .055, 3.31 - y, .024, .008, 3)
                m.rod("hanger", (x - .034, y, d * z), (x + .034, y, d * z), .022, 16)
    for bar in s["bars"]:
        x, y, half = bar["x"], bar["y"], z + .012
        m.rod("inox", (x, y, -half), (x, y, half), .0135, 14)
        for d in BOTH:
            m.rod("hanger", (x, y, d * half), (x, y, d * (half - .062)), .020, 16)
            if bar.get("posts", True):
                m.box("hanger", x, (bar["foot"] + 3.29) / 2 - .01, d * (z + .008), .055, 3.31 - bar["foot"], .024, .008, 3)
        for i in range(3):
            ring(m, (x, y, s["spread"] * (i - 1)), "x", {**s["high"], **bar})


common_straps, sm.straps = sm.straps, straps


def body_extra(car, m, windows):
    """Outline of the window sheeted over beside the toilet."""
    b = car.get("blank")
    if b:
        s = -1 if b["side"] == "L" else 1
        loop = [(b["x"] + u, b["y"] + v, s * 1.4702) for u, v in outline(b["w"], b["h"], b["r"], 10)]
        m.tube("seam", loop + loop[:1], .0028, 6)


def build(car):
    if car.get("aerials"):
        aerials(car)
    if car.get("nose"):
        front(car)
        cab.build(car)
