"""Symmetric cubic surface in metres. u follows the control stations, v runs
from the crown down one side to the keel. Both parameters count knot spans.
A ridge is a closely spaced group of transverse controls in the section.
A trimming band is (start_u, end_u, limits(u), finish). Its boundary is shared
by the adjoining panels. Use None for a hole or (batch, material) for glazing.
"""
from functools import lru_cache

from kit import BOTH, V, xyz


def cubic(row, t):
    i = min(int(t), len(row) - 4)
    a, b, c, d = row[i:i + 4]
    f = t - i
    return (a * ((1 - f)**3) + b * (4 - 6*f*f + 3*f**3)
            + c * (1 + 3*f + 3*f*f - 3*f**3) + d * f**3) / 6


class Loft:
    def __init__(self, stations):
        """Pass (x, [(half_width, height), ...]) rows of equal size.
        Repeat the first profile for a straight tangent. For a round end
        put the last two stations at the tip X and close the last to a point.
        """
        self.u_max = len(stations) - 1
        self.v_max = len(stations[0][1]) - 1
        rows = [[V((x, y, z)) for z, y in section] for x, section in stations]
        self.columns = [[2*a[0] - a[1], *a, 2*a[-1] - a[-2]] for a in zip(*rows, strict=True)]
        self.normals = {}

    @lru_cache(maxsize=256)
    def section(self, u):
        row = [cubic(c, u) for c in self.columns]

        def mirror(p):
            return V((p.x, p.y, -p.z))

        return [mirror(row[1]), *row, mirror(row[-2])]

    def point(self, u, v, side=1):
        p = cubic(self.section(u), v)
        return V((p.x, p.y, side * p.z))

    def normal(self, u, v, side=1):
        if u == self.u_max:
            return V((1, 0, 0))
        du = self.point(min(self.u_max, u + .004), v) - self.point(max(0, u - .004), v)
        dv = self.point(u, min(self.v_max, v + .004)) - self.point(u, max(0, v - .004))
        normal = dv.cross(du).normalized()
        return V((normal.x, normal.y, 0 if v in (0, self.v_max) else side * normal.z)).normalized()

    def skin(self, base, bands, steps=12, across=6):
        """Split ribbons on every trim edge, including the two ends of each cut."""
        us = sorted({i / steps for i in range(self.u_max * steps + 1)}
                    | {x for a, b, _, _ in bands for x in (a, b)})
        contours = {}
        for u in us:
            vs = {0., float(self.v_max)}
            for a, b, limits, _ in bands:
                if a <= u <= b:
                    vs.update(limits(u))
            contours[u] = sorted(vs)

        for side in BOTH:
            @lru_cache(maxsize=512)
            def vertex(u, v):
                p = self.point(u, v, side)
                self.normals[xyz(p)] = xyz(self.normal(u, v, side))
                return p

            def path(u, lo, hi):
                interior = [v for v in contours[u] if lo < v < hi]
                edges = [lo, *interior, hi]
                values = [lo]
                for a, b in zip(edges, edges[1:]):
                    count = max(1, round((b - a) * across))
                    values.extend(a + (b - a) * k / count for k in range(1, count))
                    values.append(b)
                return [(v, vertex(u, v)) for v in values]

            def ribbon(finish, a, b):
                if not finish:
                    return
                batch, mat = finish
                i = j = 0
                while i + 1 < len(a) or j + 1 < len(b):
                    va = a[i+1][0] if i + 1 < len(a) else float('inf')
                    vb = b[j+1][0] if j + 1 < len(b) else float('inf')
                    pts = [a[i][1]]
                    if va <= vb:
                        i += 1
                        pts.append(a[i][1])
                    if vb <= va:
                        j += 1
                        pts.append(b[j][1])
                        if b[j][1] != b[j-1][1]:
                            pts.append(b[j-1][1])
                    else:
                        pts.append(b[j][1])
                    if len(pts) >= 3:
                        batch.face(mat, pts if side > 0 else pts[::-1])

            for u, w in zip(us, us[1:]):
                cuts = [(limits(u), limits(w), mat) for a, b, limits, mat in bands if a <= u and w <= b]
                last = end = 0.
                for (lo, hi), (p, q), mat in sorted(cuts, key=lambda cut: cut[0]):
                    assert last <= lo <= hi and end <= p <= q, (u, last, lo, p)
                    if lo > last or p > end:
                        ribbon(base, path(u, last, lo), path(w, end, p))
                    ribbon(mat, path(u, lo, hi), path(w, p, q))
                    last, end = hi, q
                if last < self.v_max:
                    ribbon(base, path(u, last, self.v_max), path(w, end, self.v_max))

    def emit(self, batch, name):
        """Use the surface derivatives even at material splits and irregular trim edges."""
        mesh = batch.emit(name).data
        mesh.normals_split_custom_set_from_vertices([self.normals[tuple(v.co)] for v in mesh.vertices])

    def seam(self, batch, mat, points, side, radius=.003):
        batch.tube(mat, [self.point(u, v, side) for u, v in points], radius, 8)
