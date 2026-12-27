"""E233-3000: the E233 front in Shonan colours with its own lamps, bumper, skirt, train number and coupler, the four-seat
bays and the toilet end of car 6. The Green car interior is in green.py.

The moulding is the one of the E233-0, so surface, hood and wipers come from ../e233-0/parts.py, which is read and never
changed from here. Sizes and photos: docs/dispatch/reports/p4-fleet-e233-3000.md.
"""
from math import atan2
import importlib.util
from pathlib import Path

import cab
import green  # noqa: F401  replaces parts of common/doubledeck.py for this series
import saloon_moulded as sm
from kit import BOTH, SIDES, Batch, V, cos, outline, pi, rounded, sin, spline
from saloon_transverse import closed, pillow, turned

_file = importlib.util.spec_from_file_location("e233_front", Path(__file__).resolve().parent.parent / "e233-0" / "parts.py")
base = importlib.util.module_from_spec(_file)
_file.loader.exec_module(base)


def front(car):
    mask, n = base.Mask(car), car["nose"]
    m, glass = Batch(), Batch()
    clear, brow = n["clear"], n["brow"]
    inner, frame, outer = 16, 2, 20
    low, split, high = n["band"]

    def column(y, dx=0.0):
        e = mask.edge(y)
        return [(x + dx, y, z) for x, z in mask.split(y, [0, e - .045, e], [inner, frame, outer])]

    def arched(t):
        rows, out = {}, []
        for i, (_, _, z) in enumerate(column(brow)):
            y = brow + (mask.top(z) - brow) * t
            key = round(y, 4)
            if key not in rows:
                rows[key] = column(key)
            out.append(rows[key][i])
        return out
    # Green over two rows, orange over the next two, then the black panel below the clear glass.
    ys = [low, (low + split) / 2, split, (split + high) / 2, high]
    ys += [high + (clear - high) * i / 4 for i in range(1, 5)]
    ys += [clear + (brow - clear) * i / 10 for i in range(1, 11)]
    rows = [column(y) for y in ys] + [arched(i / 6) for i in range(1, 7)]
    q = n["lamps"]
    cells, edge, ring = base.opening(mask, rows, 18, q["y"], q["z"], q["r"])
    for s in BOTH:
        def pick(i, j):
            if cells[0] <= i < cells[1] and cells[2] <= j < cells[3]:
                return None
            if i >= inner + frame:
                return "cap"  # white corner post, from the bumper to the roof hood
            if j < 4:
                return "stripe_green" if j < 2 else "stripe_orange"
            if i >= inner or j < 8 or j >= 18:
                return "mask"
            return glass
        base.sheet(m, rows, s, pick)
        base.between(m, "mask", edge, ring, q["y"], q["z"], s)
        line = [r[inner + frame] for r in rows]
        m.tube("rubber", [(x + .001, y, -s * z) for x, y, z in line], .0055, 8)
        m.tube("rubber", [(x + .001, y, -s * z) for x, y, z in rows[-1][:inner + frame + 1]], .0055, 8)
    base.hood(car, mask, m, rows[-1])
    bumper(mask, m, column)
    lamps(mask, m, glass, ring)
    signs(mask)
    glass.emit("cab_windscreen")
    base.wipers(mask, m)
    skirt(m, n["skirt"])
    under(m)
    coupler(m, n["coupler"])
    m.emit("cab_front_assembly")


def lamps(mask, m, glass, wells):
    """Round head lamps in wells behind the glass, red dot blocks in the ends of the sign window."""
    q = mask.spec["lamps"]
    y, r, p = q["y"], q["bead"], q["pitch"]
    # LED unit counted on set U222: three large cups in each outer column, a line of small beads between them.
    cups = [(u * q["cupZ"] * (1.08 if v == 0 else 1), v * q["cupY"], q["cup"]) for u in BOTH for v in (-1, 0, 1)]
    cups += [((-1) ** i * .0045, (i - 3) * p, r) for i in range(7)]
    for s, side in SIDES:
        head, tail = Batch(), Batch()
        ring = [(x, h, s * w) for x, h, w in wells]
        back = mask.x_at(y, q["z"]) - q["depth"]
        c = V((back, y, s * q["z"]))
        rear = [(back, h, w) for _, h, w in ring]
        for i in range(len(ring)):
            quad = [ring[i - 1], ring[i], rear[i], rear[i - 1]]
            m.face("rubber", quad if s < 0 else quad[::-1])
        m.face("lamp_plate", rear if s < 0 else rear[::-1])
        glass.face("cab_glass", ring if s < 0 else ring[::-1])
        m.lathe("lamp_ring", c, (1, 0, 0), [(0, q["core"] + .006), (.012, q["core"] + .006), (.014, q["core"] + .001), (.010, q["core"])], 40)
        m.lathe("head_dark", c, (1, 0, 0), [(.0095, q["core"]), (.0100, q["core"])], 40)
        for u, v, r in cups:
            at = c + V((.0100, v, u))
            # Bright cup rim around the lit lens.
            m.lathe("lamp_ring", at, (1, 0, 0), [(0, r), (.0045, r), (.0045, r * .90), (.0015, r * .80)], 18)
            head.lathe("head", at, (1, 0, 0), [(0, r * .84), (.0030, r * .84), (.0055, r * .60), (.0066, r * .25)], 16)
        head.emit("light_head_" + side)
        w, h = q["tail"]
        cols, lines = q["tailGrid"]
        for i in range(cols):
            for j in range(lines):
                v, u = y + (j - (lines - 1) / 2) * h / lines, q["tailZ"] + (i - (cols - 1) / 2) * w / cols
                tail.lathe("tail", (mask.x_at(v, u) + .003, v, s * u), (1, 0, 0), [(0, .43 * w / cols), (.0014, .40 * w / cols), (.0026, .22 * w / cols)], 8)
        tail.emit("light_tail_" + side)


def signs(mask):
    """Sign window with the destination field, and the train number behind the glass at the lower left."""
    n = mask.spec
    d, q = n["display"], n["lamps"]
    board = Batch()
    w, h = d["case"]
    base.curved(board, mask, "sign_case", d["caseY"], w / 2, h, .0010)
    step = d["caseTop"]
    base.curved(board, mask, "sign_case", d["caseY"] + h / 2 + step[1] / 2, step[0] / 2, step[1], .0010, rows=1)
    base.curved(board, mask, "sign_sill", d["caseY"] - h / 2 + d["sill"] / 2, w / 2 - .004, d["sill"], .0016, rows=1)
    a, b = q["tail"]
    for s in BOTH:
        for j in range(4):  # dark board under the tail lamps
            (y0, y1), (z0, z1) = [q["y"] + ((j + t) / 4 - .5) * (b + .004) for t in (0, 1)], [q["tailZ"] + t * (a / 2 + .002) for t in (-1, 1)]
            pts = [(mask.x_at(v, u) + .0022, v, s * u) for v, u in ((y0, z1), (y0, z0), (y1, z0), (y1, z1))]
            board.face("frit", pts if s > 0 else pts[::-1])
    base.curved(board, mask, "destination", d["y"], d["w"] / 2, d["h"], .0028, uv=True)
    board.emit("sign_dest_front")
    t = n["trainNumber"]
    plate = Batch()
    for g, k, e in ((.020, "frit", .0018), (0, "train_number", .0028)):
        a, b = t["w"] + 2 * g, t["h"] + 2 * g
        cells = 10
        for i in range(cells):
            z0, z1 = t["z"] + a * (.5 - i / cells), t["z"] + a * (.5 - (i + 1) / cells)
            pts = [(mask.x_at(v, u) + e, v, u) for v, u in ((t["y"] - b / 2, z0), (t["y"] - b / 2, z1), (t["y"] + b / 2, z1), (t["y"] + b / 2, z0))]
            plate.face(k, pts, [(i / cells, 0), ((i + 1) / cells, 0), ((i + 1) / cells, 1), (i / cells, 1)])
    t = n["setNumber"]
    plate.plate((mask.x_at(t["y"], t["z"]) + .0025, t["y"], t["z"]), (0, 0, -1), t["w"], t["h"], t["rect"], k="decals")
    plate.emit("sign_number_front")


def smoothstep(t):
    t = max(0, min(1, t))
    return t * t * (3 - 2 * t)


def bumper(mask, m, column):
    """Satin bumper: a step with a dark tread across the middle, a rolled lip, and one face down to the edge round both corners."""
    n = mask.spec
    low, lip, foot, notch = n["band"][0], n["lip"], n["foot"], n["notch"]
    step, reach = n["step"], n["stepReach"]

    def hollow(z):
        return step * smoothstep((reach - z) / .42)

    def row(y, dx=0.0, sink=0.0):
        return [(x + dx - sink * hollow(z), y, z) for x, _, z in column(y)]
    rows = [row(lip + .012, .008), row(lip + .016, 0), row(lip + .017, 0, 1), row(lip + .035, 0, .97), row(lip + .07, 0, .82),
            row(lip + .11, 0, .55), row(lip + .15, 0, .26), row(lip + .19, 0, .06), row(lip + .22), row(low)]
    # Lower edge with the notch for the coupler: rounded at the head, sloping at the sides.
    a, b, top = notch["foot"], notch["head"], notch["top"]
    cut = rounded([(0, top, 0), (b, top, 0), (a, foot, 0)], .035, 6)
    line = [(p[0], p[1]) for p in cut] + [(z, foot) for z in (.5, .62, .74, .86, .98, 1.08)]
    ts = (0, .06, .35, .7, .93, 1)
    for s in BOTH:
        base.sheet(m, rows, s, lambda i, j: "bumper")
        grid = [[None] * len(line) for _ in ts]
        for i, (z, y0) in enumerate(line):
            for j, t in enumerate(ts):
                y = y0 + (lip + .012 - y0) * t
                bulge = .008 * smoothstep(t) - (.006 if j == 0 else 0)
                grid[j][i] = (mask.x_at(y, z) + bulge, y, z)
        # The corner beyond 1.08 m follows the plan curve to the crew-door side.
        for j, t in enumerate(ts):
            y = foot + (lip + .012 - foot) * t
            grid[j] += [(x + .008 * smoothstep(t) - (.006 if j == 0 else 0), y, z) for x, z in mask.split(y, [1.08], [18])[1:]]
        base.sheet(m, grid, s, lambda i, j: "bumper")
        back = [(x - .035, y + .002, z - (.02 if z > 1.2 else 0)) for x, y, z in grid[0]]
        base.sheet(m, [back, grid[0]], s, lambda i, j: "bumper")
        base.sheet(m, [[(x - .010, y + .12, z) for x, y, z in back], back], s, lambda i, j: "graphite")
        # Dark tread on the step.
        zs = [i * .095 for i in range(11)]
        tread = [[(mask.x_at(lip + .017, z) - hollow(z) * f, lip + .0185, z) for z in zs] for f in (.86, .24)]
        base.sheet(m, tread[::-1], s, lambda i, j: "tread")
    m.box("frit", mask.x(lip - .055) + .004, lip - .052, 0, .010, .020, .17, .003)


def plan(k, u):
    """Horizontal section of the skirt: u runs along the plate from the centre line, round the corner, then backwards."""
    r, half, v = k["corner"], k["half"], k["sweep"]
    zc = half - r
    if u <= zc:
        return -v * u, u
    arc = r * pi / 2
    if u <= zc + arc:
        a = (u - zc) / r
        return -v * zc - r * (1 - cos(a)), zc + r * sin(a)
    return -v * zc - r - (u - zc - arc), half


def clip(poly, a, b, c):
    """Part of a polygon in (u, y) with a*u + b*y >= c."""
    out = []
    for p, q in zip(poly, poly[1:] + poly[:1]):
        d, e = a * p[0] + b * p[1] - c, a * q[0] + b * q[1] - c
        if d >= -1e-9:
            out.append(p)
        if (d > 1e-9 and e < -1e-9) or (d < -1e-9 and e > 1e-9):
            t = d / (d - e)
            out.append((p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t))
    return out


def skirt(m, k):
    """One plough-shaped plate in three pieces: light sides with cut corners, a dark centre with a crease."""
    y0, y1, fold, dark = k["foot"], k["top"], k["fold"], k["centreTop"]
    z0, z1 = k["joint"]            # where the joint meets the lower edge and the upper edge of the side plate
    yj = k["jointFoot"]            # the joint is upright below this height
    (c0, _), (c1, yc) = k["cut"]
    slope = (z1 - z0) / (y1 - yj)

    def at(u, y, s, inner=0.0):
        x, z = plan(k, u)
        lean = k["lean"] * max(0, (fold - y) / (fold - y0)) ** 1.6
        a, b = plan(k, u + 1e-3)
        nx, nz = (b - z) / 1e-3, -(a - x) / 1e-3
        return k["x"] + x - (lean + inner) * nx, y, s * (z - (lean + inner) * nz)

    def patch(name, poly, s):
        if len(poly) < 3:
            return
        area = sum(p[0] * q[1] - q[0] * p[1] for p, q in zip(poly, poly[1:] + poly[:1]))
        if abs(area) < 1e-7:
            return
        poly = poly if (area > 0) == (s < 0) else poly[::-1]
        m.face(name, [at(u, y, s) for u, y in poly])
        m.face("graphite", [at(u, y, s, k["t"]) for u, y in poly[::-1]])

    def edge(name, line, s):
        a, b = [at(u, y, s) for u, y in line], [at(u, y, s, k["t"]) for u, y in line]
        m.strip(name, a, b) if s > 0 else m.strip(name, b, a)
    end = k["half"] - k["corner"] + k["corner"] * pi / 2 + k["return"]
    slots = k["slots"]
    for s in BOTH:
        us = sorted({z0, z1, c0, c1, end, *[z0 + (k["half"] - k["corner"] - z0) * i / 7 for i in range(8)],
                     *[k["half"] - k["corner"] + k["corner"] * pi / 2 * i / 8 for i in range(9)]})
        ys = sorted({y0, y1, yj, fold, yc, *[y0 + (fold - y0) * i / 4 for i in range(5)], dark})
        near = []
        if s < 0:  # slots and hose recess only on the left-hand side of the track
            h0, h1 = slots["z"][0] - .03, slots["z"][1] + .03
            us = sorted({*[u for u in us if not h0 < u < h1], h0, h1, *k["recess"]["z"]})
            low, high = min(slots["y"]) - .028, max(slots["y"]) + .028
            mid = sum(slots["y"]) / 2
            ys = sorted({*[y for y in ys if not low < y < high], low, mid, high, k["recess"]["y"]})
            near = [(h0, h1, low, mid), (h0, h1, mid, high)]
        for a, b in zip(us, us[1:]):
            for c, d in zip(ys, ys[1:]):
                u, y = (a + b) / 2, (c + d) / 2
                if any(p < u < q and e < y < f for p, q, e, f in near):
                    continue
                if s < 0 and k["recess"]["z"][0] < u < k["recess"]["z"][1] and y > k["recess"]["y"]:
                    continue
                poly = clip([(a, c), (b, c), (b, d), (a, d)], 1, 0, z0)
                poly = clip(poly, 1, -slope, z0 - slope * yj)
                if u > c0:
                    poly = clip(poly, -(yc - y0) / (c1 - c0), 1, y0 - c0 * (yc - y0) / (c1 - c0)) if u < c1 else (poly if y > yc else [])
                patch("skirt_plate", poly, s)
        for p, q, e, f in near:
            yy = (e + f) / 2 + (.004 if (e + f) / 2 < mid else -.004)
            w, h, r = (slots["z"][1] - slots["z"][0]) / 2, slots["h"] / 2, slots["h"] / 2
            uc = sum(slots["z"]) / 2
            hole = [(uc + (w - r) * (1 if cos(t) >= 0 else -1) + r * cos(t), yy + r * sin(t)) for t in (2 * pi * (i + .5) / 32 for i in range(32))]
            # Outline of the cell taken in the same order of angle.
            cell = []
            for u, v in hole:
                du, dv = u - uc, v - yy
                g = min((((q - p) / 2) / abs(du)) if du else 9e9, ((f - yy if dv > 0 else yy - e) / abs(dv)) if dv else 9e9)
                cell.append((uc + du * g, yy + dv * g))
            turn = [atan2(v - yy, u - uc) % (2 * pi) for u, v in hole]
            corners = sorted((atan2(v - yy, u - uc) % (2 * pi), (u, v)) for u in (p, q) for v in (e, f))
            for i in range(32):
                t0, t1 = turn[i - 1], turn[i] if i else turn[0] + 2 * pi
                between = [c for g in (0, 2 * pi) for a, c in corners if t0 < a + g < t1]
                patch("skirt_plate", [hole[i - 1], cell[i - 1], *between, cell[i], hole[i]], s)
            edge("skirt_plate", (hole + hole[:1])[::-1], s)
        rim = [(u, y1) for u in us if u >= z1]
        if s < 0:
            r0, r1 = k["recess"]["z"]
            rim = [p for p in rim if p[0] <= r0] + [(r0, k["recess"]["y"]), (r1, k["recess"]["y"])] + [p for p in rim if p[0] >= r1]
        edge("skirt_plate", [(z0 + (y - yj) * slope, y) for y in (yj, dark, y1)] + rim[1:], s)
        edge("skirt_plate", [(u, max(y0, min(yc, y0 + (u - c0) * (yc - y0) / (c1 - c0)))) for u in us if u >= z0][::-1], s)
        edge("skirt_plate", [(end, y1), (end, yc)], s)
        # Centre plate up to the joint, with a ledge behind its upper edge.
        for c, d in zip(ys, ys[1:]):
            if d > dark + 1e-6:
                break
            e, f = (z0 + max(0, y - yj) * slope for y in (c, d))
            for i in range(4):
                patch("apron", [(e * i / 4, c), (e * (i + 1) / 4, c), (f * (i + 1) / 4, d), (f * i / 4, d)], s)
        w = z0 + (dark - yj) * slope
        top, back = [(w * i / 4, dark) for i in range(5)], [at(w * i / 4, dark, s, .055) for i in range(5)]
        front_ = [at(u, y, s) for u, y in top]
        m.strip("apron", front_, back) if s > 0 else m.strip("apron", back, front_)
        m.box("bracket", k["x"] - .30, .72, s * .80, .07, .36, .055, .008)
        m.box("bracket", k["x"] - .42, .74, s * 1.16, .08, .32, .07, .008)
        m.box("bracket", k["x"] - .30, .50, s * .92, .07, .06, .52, .008)


def under(m):
    """Behind the skirt: cranked beam below the coupler, cable boxes on it, hose couplings on the left-hand side of the track."""
    m.box("graphite", 9.36, .965, 0, .36, .10, 2.30, .01)
    m.box("rubber", 9.16, .72, 0, .02, .44, 2.20, .01)
    m.box("bracket", 9.62, .645, 0, .16, .070, .74, .010, 3)
    for s in BOTH:
        m.solid("bracket", *[[(x, y, s * z) for z, y in (((.34, .68), (.34, .56), (.40, .50), (.58, .50), (.58, .57), (.43, .57), (.41, .68)) if s > 0 else
                                                         ((.41, .68), (.43, .57), (.58, .57), (.58, .50), (.40, .50), (.34, .56), (.34, .68)))] for x in (9.58, 9.70)])
        m.box("bracket", 9.60, .70, s * .505, .15, .24, .125, .010, 3)
        m.box("rubber", 9.676, .735, s * .505, .004, .115, .048, .020, 5)
        for i in range(5):
            m.rod("graphite", (9.679, .695 + i * .020, s * .505 - .020), (9.679, .701 + i * .020, s * .505 + .020), .0055, 8)
        m.box("bracket", 9.50, .76, s * .78, .07, .30, .055, .008)
    # Cable plug beside the box, air hose coupling with its hoop above the recess.
    m.rod("cast", (9.60, .82, -.68), (9.70, .845, -.665), .021, 16)
    m.rod("inox", (9.70, .845, -.665), (9.735, .853, -.660), .026, 6)
    m.box("bracket", 9.58, .82, -.985, .16, .10, .12, .016, 3)
    m.box("cast", 9.63, .745, -.985, .13, .085, .150, .018, 3)
    m.box("draw_plate", 9.697, .748, -.985, .003, .014, .036, .001)
    m.rod("cast", (9.62, .735, -1.06), (9.62, .735, -1.09), .018, 12)
    m.tube("cast", rounded([(9.66, .72, -1.045), (9.68, .630, -1.045), (9.68, .630, -.925), (9.66, .72, -.925)], .035, 6), .0065, 10)
    m.tube("rubber", spline([(9.56, .84, -.99), (9.50, .74, -1.02), (9.50, .60, -1.05), (9.42, .52, -1.10)], 7), .022, 12)
    m.tube("graphite", rounded([(9.50, .56, -1.0), (9.42, .56, -1.12), (9.30, .56, -1.20), (9.10, .62, -1.20)], .05, 5), .020, 12)


def coupler(m, c):
    """Tight-lock coupler: two bolted cheek plates, a hollow cone with an eye on one half, the square pocket on the other."""
    x, y = c["face"], c["y"]
    m.box("bracket", x - .62, y, 0, .40, .22, .30, .03, 4)
    m.rod("cast", (x - .60, y, 0), (x - .20, y, 0), .090, 28)
    # Housing: tapered body behind the face.
    m.solid("draw_gear", *[[(u, y + a, b) for a, b in outline(h, w, .020, 4)] for u, h, w in ((x - .34, .21, .22), (x - .16, .29, .30))])
    for d in BOTH:
        # Cheek plate above and below, with cut corners, one bolt and two bores.
        top = [(-.165, .068), (-.165, .118), (-.105, .128), (-.085, .160), (.085, .160), (.105, .128), (.165, .118), (.165, .068)]
        pts = [(y + d * a, b) for b, a in top]
        pts = pts if d < 0 else pts[::-1]
        m.solid("draw_plate", *[[(u, a, b) for a, b in pts] for u in (x - .165, x)])
        m.lathe("cast", (x, y + d * .112, 0), (1, 0, 0), [(0, .028), (.004, .026), (.004, .018), (-.004, .016)], 24)
        m.rod("draw_gear", (x - .006, y + d * .112, 0), (x + .003, y + d * .112, 0), .012, 6)
        for z in BOTH:
            m.lathe("rubber", (x + .0006, y + d * .112, z * .082), (1, 0, 0), [(0, .019), (.0006, .019)], 20)
        m.box("draw_plate", x - .075, y, d * .150, .150, .150, .030, .004, 3)
    m.box("rubber", x - .150, y, 0, .010, .140, .280, .001)
    # Cone to the right of the track, seen on the left in a front view: flat sides, a sloping nose, the eye near its tip.
    side = [(x - .15, y + .064), (x + .055, y + .064), (x + .215, y + .022), (x + .215, y - .016), (x + .060, y - .066), (x - .15, y - .066)]
    m.solid("draw_gear", [(u, v, .020) for u, v in side], [(u, v, .118) for u, v in side])
    m.solid("draw_gear", [(u, v, .002) for u, v in side[:2] + [(x + .085, y - .058), (x - .15, y - .066)]], [(u, v, .020) for u, v in side[:2] + [(x + .085, y - .058), (x - .15, y - .066)]])
    a, b = V((x + .055, y + .064, .069)), V((x + .215, y + .022, .069))
    along = (b - a).normalized()
    up = V((-along.y, along.x, 0))
    eye = a + along * .098
    m.lathe("draw_gear", eye, up, [(0, .031), (.003, .029), (.003, .020)], 24)
    m.lathe("rubber", eye + up * .0008, up, [(0, .021), (.0006, .021)], 24)
    # Pocket walls and the release rod with its lever.
    m.box("draw_gear", x - .075, y, -.002, .150, .134, .012, .003)
    m.rod("cast", (x - .30, y + .150, -.02), (x - .16, y + .150, -.02), .020, 14)
    m.tube("cast", rounded([(x - .22, y + .04, -.150), (x - .22, y + .04, -.195), (x - .22, y - .14, -.195)], .03, 5), .012, 12)


def bay(m, item):
    """Two seats facing two seats at the window, back to the long benches: moulded shells, handles and arm rests."""
    s, x = -1 if item["side"] == "L" else 1, item["x"]
    half = item.get("half", .725)
    for d in (item["faces"],) if "faces" in item else (-1, 1):
        shell(m, x - d * half, s, d, item)


def shell(m, x, s, d, item):
    """One double seat. x is the outer face of its back shell, d the way the passengers look."""
    wall, aisle, floor = 1.350, item.get("aisle", .405), 1.13
    zi, zo = s * wall, s * aisle
    cloth, back, rest = item.get("pad", "pad"), item.get("back", "moquette"), item.get("rest", "seat_top")
    # Moulded shell: thin back, rounded aisle edge, foot swept forward under the cushion.
    side = closed([(.012, floor + .20), (.0, floor + .42), (.0, floor + 1.02), (.022, floor + 1.09), (.062, floor + 1.09), (.074, floor + 1.02),
                   (.112, floor + .50), (.120, floor + .30), (.50, floor + .305), (.545, floor + .275), (.46, floor + .215), (.20, floor + .165)], .022, 4)
    pillow(m, turned(side, x, d), [(-s * (wall - aisle), "seat_shell")], zi, 1.0, .020, 0)
    # Raised field on the outer face, cut off towards the window.
    zc = (wall + aisle) / 2
    face = [(floor + .58, wall - .11), (floor + .58, aisle + .30), (floor + .96, aisle + .30), (floor + .96, wall - .20), (floor + .86, wall - .11)]
    rows = [[(x - d * e, a + (.012 if a < floor + .7 else -.012) * g, s * (b + (-.012 if b > zc else .012) * g)) for a, b in face] for e, g in ((.0005, 0), (.0050, .6), (.0062, 1.4))]
    for a, b in zip(rows, rows[1:]):
        m.join("seat_shell", a, b)
    m.face("seat_shell", rows[-1])
    # Cushion, back rest and head part, each with a seam between the two places.
    w = wall - aisle
    zones = [(-s * (w / 2 - .012), cloth), (-s * (w / 2 - .012), cloth)]
    c = x + d * .335
    cushion = closed([(-.22, floor + .315), (.205, floor + .315), (.232, floor + .37), (.215, floor + .425), (.12, floor + .437), (-.08, floor + .420), (-.23, floor + .412)], .030)
    pillow(m, turned(cushion, c, d), zones, zi - s * .012, 2.2, .045, .010)
    lower = closed([(.112, floor + .40), (.185, floor + .43), (.172, floor + .56), (.150, floor + .70), (.128, floor + .745), (.078, floor + .74)], .022)
    pillow(m, turned(lower, x, d), [(a, back) for a, _ in zones], zi - s * .012, 2.2, .040, .008)
    upper = closed([(.076, floor + .745), (.127, floor + .748), (.122, floor + .90), (.108, floor + 1.04), (.086, floor + 1.105), (.050, floor + 1.108), (.046, floor + 1.03)], .020)
    pillow(m, turned(upper, x, d), [(a, rest) for a, _ in zones], zi - s * .012, 2.2, .030, .006)
    # Handle at the aisle corner of the back, arm rest on the aisle side.
    z = zo - s * .022
    grip = [(x + d * .018, floor + .80), (x + d * .018, floor + 1.03), (x - d * .065, floor + 1.03), (x - d * .072, floor + .80)]
    ring = rounded([(*grip[0], z), (*grip[1], z), (*grip[2], z), (*grip[3], z), (*grip[0], z)], .024, 5)
    m.tube("strap", ring, .0125, 12)
    for y in (floor + .85, floor + .98):
        m.box("strap", x + d * .030, y, zo - s * .010, .045, .050, .030, .008, 3)
    m.box("strap", x + d * .285, floor + .575, zo - s * .012, .290, .040, .048, .014, 4)
    m.box("strap", x + d * .150, floor + .520, zo - s * .006, .055, .110, .030, .010, 3)
    # Cantilever under the cushion.
    m.box("graphite", x + d * .26, floor + .20, s * (wall - .16), .30, .09, .30, .012)


def boxes(car):
    items = car["saloon"].get("boxes", [])
    if not items:
        return
    m = Batch()
    for item in items:
        bay(m, item)
    m.emit("saloon_boxes")


def aerials(car):
    """Radio aerials on square ground plates and the flare tube, all as dark as on sets U224 and E-56."""
    m, a = Batch(), car["aerials"]
    c = car["body"]["crown"]

    def roof(z):
        return c["y"] - c["drop"] * (z / c["half"]) ** 2
    for x, z, k in a["drums"]:
        y = roof(z)
        m.rod("graphite", (x, y - .02, z), (x, y + .062, z), .074, 28)
        m.box("graphite", x, y + .068, z, .40, .018, .40, .006, 2)
        m.lathe("cast", (x, y + .077, z), (0, 1, 0), [(0, .100), (.024, .100), (.026, .074)], 32)
        for i in range(8):
            u, v = x + .086 * cos(i * pi / 4 + .39), z + .086 * sin(i * pi / 4 + .39)
            m.rod("cast", (u, y + .10, v), (u, y + .116, v), .010, 6)
        m.lathe(k, (x, y + .077, z), (0, 1, 0), [(.022, .071), (.24, .060), (.258, .056), (.268, .042), (.272, .0)], 32)
    x, z = a["flare"]
    y = roof(z)
    m.rod("graphite", (x, y - .03, z), (x, y + .19, z), .039, 24)
    m.lathe("aerial", (x, y + .185, z), (0, 1, 0), [(0, .039), (0, .068), (.006, .071), (.044, .071), (.050, .066), (.050, .0)], 28)
    for i in range(6):
        u, v = x + .055 * cos(i * pi / 3), z + .055 * sin(i * pi / 3)
        m.rod("cast", (u, y + .23, v), (u, y + .268, v), .010, 8)
    m.lathe("graphite", (x, y + .235, z), (0, 1, 0), [(0, .034), (.050, .034), (.052, .040), (.072, .040), (.076, .030), (.080, .008), (.096, .006), (.096, 0)], 24)
    m.emit("roof_aerials")


class LeafBatch(Batch):
    """The gangway leaf is painted right to its edges; only the kick plate and the handle are steel."""

    def box(self, k, x, y, z, dx, dy, dz, *rest):
        if k == "inox" and dy in (1.85, .06) and dx == .028:
            k = "gangway_leaf"
        return super().box(k, x, y, z, dx, dy, dz, *rest)


def crossbars(m, car):
    """Bars at both edges of every door bay. Their rings hang edge-on to somebody looking along the car."""
    common_bars(m, car)
    for item in car["saloon"].get("crossbars", []):
        x, y = item["x"], item.get("y", 3.02)
        belt, grip = (item["belt"],) * 2 if item.get("belt") else ("rubber", "strap")
        for i in range(item.get("rings", 0)):
            u, h = .51 * (i - 1), y - .15
            m.box(belt, x, (y + h) / 2, u, .03, .15, .006, .002)
            m.box(belt, x, y, u, .044, .044, .034, .012, 3)
            m.box(grip, x, h - .004, u, .05, .03, .026, .009, 3)
            m.tube(grip, rounded([(x, h - .01, u), (x - .066, h - .128, u), (x + .066, h - .128, u), (x, h - .01, u)], .026, 5), .0105, 10)


common_bars, sm.crossbars, sm.Batch = sm.crossbars, crossbars, LeafBatch


def end_seat(car):
    """Priority seat for two against the end wall of car 6, two padded rails across the space in front of it."""
    k = car["endSeat"]
    s, x, aisle, wall, floor = -1 if k["side"] == "L" else 1, k["x"], k["aisle"], 1.345, 1.13
    m, w = Batch(), wall - k["aisle"]
    zones = [(-s * (w / 2 - .012), k["pad"])] * 2
    cushion = closed([(-.24, floor + .30), (.205, floor + .30), (.235, floor + .35), (.215, floor + .425), (.12, floor + .437), (-.08, floor + .42), (-.24, floor + .41)], .030)
    pillow(m, turned(cushion, x - .32, -1), zones, s * (wall - .012), 2.2, .045, .010)
    back = closed([(.012, floor + .43), (.130, floor + .43), (.108, floor + .60), (.082, floor + .80), (.060, floor + .86), (.012, floor + .86)], .024)
    pillow(m, turned(back, x, -1), [(a, k["back"]) for a, _ in zones], s * (wall - .012), 2.2, .035, .008)
    m.box("graphite", x - .27, floor + .285, s * (wall + aisle) / 2, .46, .03, w, .008)
    for z in (aisle + .02, wall - .03):
        m.box("graphite", x - .28, floor + .22, s * z, .42, .12, .035, .010)
        m.box("graphite", x - .10, floor + .11, s * z, .12, .22, .035, .008)
    r = k["rails"]
    m.rod("inox", (r["x"], floor, s * r["z"]), (r["x"], 3.24, s * r["z"]), .017, 20)
    m.lathe("inox", (r["x"], floor, s * r["z"]), (0, 1, 0), [(0, .046), (.010, .044), (.016, .022)], 24)
    for y in r["y"]:
        m.rod("inox", (r["x"], y, s * r["z"]), (r["x"], y, s * 1.352), .013, 16)
        m.tube(k["back"], [(r["x"], y, s * (r["z"] + .07)), (r["x"], y, s * 1.27)], .044, 20)
        m.rod("inox", (r["x"], y, s * (r["z"] - .024)), (r["x"], y, s * (r["z"] + .045)), .024, 16)
    h = k["heater"]
    m.box("white", h, floor + .33, s * 1.315, .52, .42, .075, .012, 3)
    for i in range(9):
        m.box("cast", h - .20 + .05 * i, floor + .33, s * 1.2765, .006, .34, .004)
    m.emit("saloon_end_seat")


def pod_face(car):
    """Toilet wall towards the doorway: steel skirting and corner post, notices, extinguisher cabinet with its red strip."""
    k = car["podFace"]
    s, x = -1 if k["side"] == "L" else 1, k["x"]
    (z0, z1), m = k["z"], Batch()
    c, w = s * (z0 + z1) / 2, z1 - z0
    m.box("inox", x - .004, 1.20, c, .010, .13, w, .002)
    m.box("inox", x + .016, 2.19, s * (z0 + .014), .045, 2.10, .040, .008, 3)
    m.box("alloy", x - .004, 2.42, s * .98, .010, .40, .55, .003)
    m.panel("ad3", (x - .0095, 2.42, s * .98), (0, 0, 1), (0, 1, 0), .515, .364)
    m.box("alloy", x - .002, 1.72, s * .615, .006, .90, .25, .002)
    m.box("pod_blue", x - .006, 1.72, s * .630, .006, .87, .19, .002)
    m.box("red", x - .006, 1.72, s * .515, .006, .87, .022, .002)
    m.plate((x - .0095, 2.02, s * .63), (0, 0, 1), .06, .12, (416, 1792, 128, 256))
    m.plate((x - .0020, 2.73, s * .98), (0, 0, 1), .10, .10, (160, 1792, 256, 256))
    m.emit("toilet_face")


def pod_poster(car):
    """Poster on the light half of the large toilet, towards the doorway."""
    t = car["saloon"]["toilet"]
    m, s = Batch(), -1 if t["side"] == "L" else 1
    m.box("alloy", t["to"] + .010, 2.45, s * 1.15, .008, .394, .37, .003)
    m.panel("ad7", (t["to"] + .0152, 2.45, s * 1.15), (0, 0, -1), (0, 1, 0), .34, .364)
    m.emit("toilet_poster")


def build(car):
    if car.get("endSeat"):
        end_seat(car)
    if car.get("nose") and car["saloon"].get("toilet"):
        pod_poster(car)
    if car.get("podFace"):
        pod_face(car)
    if car.get("aerials"):
        aerials(car)
    if not car.get("deck"):
        boxes(car)
    if car.get("nose"):
        front(car)
        cab.build(car)
