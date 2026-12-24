"""Bent sheet panels with cut-outs, for fronts whose face is vertical and follows a curve in plan.

A Plan maps (u, y) to space: u is the length along the plan curve from the centre line, positive towards +Z.
Outlines are lists of (u, y) points, counter-clockwise as drawn with u to the right and y upwards.
"""
from kit import cos, pi, sin, spline
from mathutils.geometry import delaunay_2d_cdt


class Plan:
    def __init__(self, points, steps=8):
        """points: (z, x) from the centre line to the rear edge of the side."""
        half = [(q.x, q.y) for q in spline([(z, x, 0) for z, x in points], steps)]
        run = [0]
        for a, b in zip(half, half[1:]):
            run.append(run[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5)
        self.half, self.run, self.length = half, run, run[-1]

    def at(self, u):
        """(x, z, outward normal x, outward normal z) at u."""
        s, d = (1 if u >= 0 else -1), min(abs(u), self.length)
        i = next((j for j in range(1, len(self.run)) if self.run[j] >= d), len(self.run) - 1)
        (z0, x0), (z1, x1) = self.half[i - 1], self.half[i]
        t = (d - self.run[i - 1]) / max(1e-9, self.run[i] - self.run[i - 1])

        def direction(j):
            a, b = self.half[max(0, j - 1)], self.half[min(len(self.half) - 1, j + 1)]
            dz, dx = b[0] - a[0], b[1] - a[1]
            n = (dz * dz + dx * dx) ** .5
            return dz / n, -dx / n
        (a0, b0), (a1, b1) = direction(i - 1), direction(i)
        nx, nz = a0 + (a1 - a0) * t, b0 + (b1 - b0) * t
        n = (nx * nx + nz * nz) ** .5
        return x0 + (x1 - x0) * t, s * (z0 + (z1 - z0) * t), nx / n, s * nz / n

    def u(self, z):
        """Length along the curve where the half width reaches |z|."""
        s, z = (1 if z >= 0 else -1), abs(z)
        for i in range(1, len(self.half)):
            if self.half[i][0] >= z:
                a, b = self.half[i - 1][0], self.half[i][0]
                return s * (self.run[i - 1] + (self.run[i] - self.run[i - 1]) * (z - a) / max(1e-9, b - a))
        return s * self.length

    def place(self, u, y, lift=0.0):
        x, z, nx, nz = self.at(u)
        return x + nx * lift, y, z + nz * lift


def loop(corners, n=8):
    """Closed outline from (u, y, radius) corners."""
    out = []
    for i, (u, y, r) in enumerate(corners):
        a, b = corners[i - 1], corners[(i + 1) % len(corners)]
        p, q = (a[0] - u, a[1] - y), (b[0] - u, b[1] - y)
        lp, lq = (p[0] ** 2 + p[1] ** 2) ** .5, (q[0] ** 2 + q[1] ** 2) ** .5
        p, q = (p[0] / lp, p[1] / lp), (q[0] / lq, q[1] / lq)
        dot = max(-1, min(1, p[0] * q[0] + p[1] * q[1]))
        if r <= 0 or dot < -.9999:
            out.append((u, y))
            continue
        tan = ((1 - dot) / (1 + dot)) ** .5  # of half the turning angle, seen from the corner
        cut = min(r / tan if tan > 1e-6 else r, lp * .49, lq * .49)
        r = cut * tan
        bis = (p[0] + q[0], p[1] + q[1])
        lb = (bis[0] ** 2 + bis[1] ** 2) ** .5
        d = (cut * cut + r * r) ** .5
        c = (u + bis[0] / lb * d, y + bis[1] / lb * d)
        from math import atan2
        t0, t1 = atan2(y + p[1] * cut - c[1], u + p[0] * cut - c[0]), atan2(y + q[1] * cut - c[1], u + q[0] * cut - c[0])
        turn = (t1 - t0 + pi) % (2 * pi) - pi
        out += [(c[0] + r * cos(t0 + turn * j / n), c[1] + r * sin(t0 + turn * j / n)) for j in range(n + 1)]
    return out


def offset(points, d):
    """Outline moved outwards by d (inwards when negative)."""
    out = []
    n = len(points)
    for i in range(n):
        a, p, b = points[i - 1], points[i], points[(i + 1) % n]
        e, f = (p[0] - a[0], p[1] - a[1]), (b[0] - p[0], b[1] - p[1])
        le, lf = (e[0] ** 2 + e[1] ** 2) ** .5 or 1, (f[0] ** 2 + f[1] ** 2) ** .5 or 1
        u, v = (e[1] / le, -e[0] / le), (f[1] / lf, -f[0] / lf)
        s = (u[0] + v[0], u[1] + v[1])
        k = 2 / max(.5, s[0] ** 2 + s[1] ** 2)
        out.append((p[0] + s[0] * k * d, p[1] + s[1] * k * d))
    return out


def mirrored(points):
    """Same outline on the other half of the front."""
    return [(-u, y) for u, y in points[::-1]]


def inside(p, poly):
    hit = False
    for i in range(len(poly)):
        (x0, y0), (x1, y1) = poly[i - 1], poly[i]
        if (y0 > p[1]) != (y1 > p[1]) and p[0] < (x1 - x0) * (p[1] - y0) / (y1 - y0) + x0:
            hit = not hit
    return hit


def dense(points, step):
    out = []
    for i in range(len(points)):
        a, b = points[i], points[(i + 1) % len(points)]
        n = max(1, int(((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5 / step))
        out += [(a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n) for j in range(n)]
    return out


def fill(m, k, plan, outer, holes=(), step=.05, lift=0.0, uv=None):
    """Sheet inside outer with holes cut out, bent over the plan and facing outwards."""
    rings = [dense(outer, step), *[dense(h, step) for h in holes]]
    pts, edges = [], []
    for r in rings:
        start = len(pts)
        pts += r
        edges += [(start + i, start + (i + 1) % len(r)) for i in range(len(r))]
    us, ys = [p[0] for p in outer], [p[1] for p in outer]
    border = [p for r in rings for p in r]
    nu, ny = max(1, round((max(us) - min(us)) / step)), max(1, round((max(ys) - min(ys)) / (step * 2)))
    for i in range(1, nu):
        for j in range(1, ny):
            p = (min(us) + (max(us) - min(us)) * i / nu, min(ys) + (max(ys) - min(ys)) * j / ny)
            if inside(p, rings[0]) and not any(inside(p, h) for h in rings[1:]) and \
                    min((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 for q in border) > (step * .45) ** 2:
                pts.append(p)
    from mathutils import Vector
    verts, _, faces, *_ = delaunay_2d_cdt([Vector(p) for p in pts], edges, [], 0, 1e-6)
    for f in faces:
        q = [verts[i] for i in f]
        c = (sum(p.x for p in q) / len(q), sum(p.y for p in q) / len(q))
        if not inside(c, rings[0]) or any(inside(c, h) for h in rings[1:]):
            continue
        # Counter-clockwise in (u, y) looks backwards into the car, so the sheet takes the reverse.
        area = sum(a.x * b.y - b.x * a.y for a, b in zip(q, q[1:] + q[:1]))
        q = q[::-1] if area > 0 else q
        m.face(k, [plan.place(p.x, p.y, lift) for p in q], uv and [uv(p.x, p.y) for p in q])


def ring(plan, points, lift=0.0):
    return [plan.place(u, y, lift) for u, y in points]


def frame(m, k, plan, points, w, t, back=0.0):
    """Raised frame of width w and height t; points is its outer edge."""
    r = min(w * .3, .008)
    rows = [(0, back), (0, t * .55), (r * .35, t * .88), (r, t), (w - r, t), (w - r * .35, t * .88), (w, t * .55), (w, back)]
    rings = [ring(plan, offset(points, -a), b) for a, b in rows]
    for a, b in zip(rings, rings[1:]):
        m.join(k, b, a)


def reveal(m, k, plan, points, front, back):
    """Side wall of a cut-out between two depths."""
    m.join(k, ring(plan, points, back), ring(plan, points, front))


def box(m, k, plan, u, y, w, h, lo, hi, r=.004, n=3):
    """Rounded plate standing on the face from lift lo to lift hi."""
    e = loop([(u - w / 2, y - h / 2, r), (u + w / 2, y - h / 2, r), (u + w / 2, y + h / 2, r), (u - w / 2, y + h / 2, r)], n)
    c = min(r, (hi - lo) * .4)
    rows = [ring(plan, e, lo), ring(plan, e, hi - c), ring(plan, offset(e, -c), hi)]
    for a, b in zip(rows, rows[1:]):
        m.join(k, b, a)
    m.face(k, rows[-1][::-1])
