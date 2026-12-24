"""Saloon with pairs of transverse seats: flip-over or fixed, wood or plain linings, moulded cornice, indirect light.

Everything here is written in true coordinates (metres above rail, distance from the centre line), whatever the
body inset or tumblehome is. car["saloon"] keys: floorY, wallZ, seat, rows, boards, benches, floor, cornice, ceiling,
racks, straps, posters, trims, poles, ends. See README.md, section "Transverse saloon".
"""
import kit
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline
from surface import offset


def pillow(m, loop, stations, z0, uv, edge=.05, groove=.012, cap=True):
    """Upholstered body: a closed (x, y) side profile swept across the car.

    stations: [(width, material), ...] from z0 outwards (negative widths run the other way). Both ends round
    off over edge; every change of material sinks by groove, like a sewn seam.
    """
    total = sum(w for w, _ in stations)
    sign = 1 if total > 0 else -1
    total = abs(total)
    marks, at = [], 0
    for w, _ in stations[:-1]:
        at += abs(w)
        marks.append(at)
    cuts = {0, total}
    cuts |= {edge * (1 - cos(i * pi / 12)) for i in range(7)} | {total - edge * (1 - cos(i * pi / 12)) for i in range(7)}
    for q in marks:
        cuts |= {q - .022, q - .010, q, q + .010, q + .022}
    n = max(2, round(total / .06))
    cuts |= {total * i / n for i in range(n + 1) if all(abs(total * i / n - c) > .02 for c in cuts)}
    zs = sorted(cuts)
    zs = [a for i, a in enumerate(zs) if i == 0 or a - zs[i - 1] > 1e-5]
    length = [0]
    for i in range(len(loop)):
        a, b = loop[i], loop[(i + 1) % len(loop)]
        length.append(length[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5)
    rows = []
    for a in zs:
        d = min(a, total - a)
        sink = edge - (max(0, edge ** 2 - (edge - d) ** 2)) ** .5 if d < edge else 0
        sink = min(sink, edge * .82)
        for q in marks:
            g = abs(a - q)
            if g < .022:
                sink = max(sink, groove * (1 - (g / .022) ** 1.5))
        rows.append([(x, y, z0 + sign * a) for x, y in (offset(loop, -sink) if sink > 1e-6 else loop)])
    for i in range(len(rows) - 1):
        mid = (zs[i] + zs[i + 1]) / 2
        k = stations[sum(mid > q for q in marks)][1]
        for j in range(len(loop)):
            quad = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
            pts = [rows[r][c % len(loop)] for r, c in quad]
            m.face(k, pts if sign > 0 else pts[::-1], (lambda t: t if sign > 0 else t[::-1])([(zs[r] * uv, length[c] * uv) for r, c in quad]))
    if cap:
        for r, k in ((rows[0], stations[0][1]), (rows[-1], stations[-1][1])):
            pts = r[::-1] if (r is rows[0]) == (sign > 0) else r
            m.face(k, pts, [(p[0] * uv, p[1] * uv) for p in pts])


def turned(points, x, d):
    """Seat profile drawn for a passenger looking towards +X, placed at x and turned to face d; stays counter-clockwise."""
    out = [(x + d * a, b) for a, b in points]
    return out if d > 0 else out[::-1]


def closed(points, r, n=5):
    p = [(a, b, 0) for a, b in points]
    return [(q.x, q.y) for q in rounded([((p[0][0] + p[-1][0]) / 2, (p[0][1] + p[-1][1]) / 2, 0), *p, ((p[0][0] + p[-1][0]) / 2, (p[0][1] + p[-1][1]) / 2, 0)], r, n)][:-1]


def seat_pair(m, spec, floor, wall, x, d, s, fixed=False):
    """Two seats on one pedestal. x is the middle of the cushion, d the way the passengers look."""
    w, gap = spec["width"], spec["wallGap"]
    z0 = s * (wall - gap)          # window edge
    uv = spec.get("uv", 4)
    k, p = spec["plain"], spec["pattern"]
    edge, mid = spec["edge"], spec["middle"]
    centre = (w - 2 * edge - mid) / 2
    zones = [(-s * a, b) for a, b in ((edge, k), (centre, p), (mid, k), (centre, p), (edge, k))]
    h = floor + spec["height"]
    c = spec["depth"] / 2
    # Cushion: flat crown, rounded nose at both edges, as a flip-over seat needs it.
    cushion = closed([(-c, h - .125), (c - .02, h - .125), (c + .02, h - .055), (c - .01, h + .004), (c * .3, h + .012), (-c * .4, h - .004), (-c + .01, h - .010), (-c - .012, h - .06)], .035)
    pillow(m, turned(cushion, x, d), zones, z0, uv, .055, .010)
    # Back rest: leans by spec["lean"], thinner towards the top.
    top, t, lean = floor + spec["backTop"], spec["backT"], spec["lean"]
    foot = h - .02
    bx = -c + .03
    front = [(bx - lean * u + bulge, foot + (top - foot) * u) for u, bulge in ((0, .0), (.18, .018), (.36, .022), (.6, .006), (.85, .0), (1, -.012))]
    back = [(a - t * q, b) for (a, b), q in zip(front, (.9, 1.05, 1.1, 1.0, .9, .72))]
    pillow(m, turned(closed(front + back[::-1], .022, 4), x, d), zones, z0, uv, .06, .011)
    # Sewn seam across the back.
    for z in (edge + centre / 2, edge + centre + mid + centre / 2):
        a, b = front[2], front[3]
        q = .35
        px, py = a[0] + (b[0] - a[0]) * q + .001, a[1] + (b[1] - a[1]) * q
        m.box("seam_dark", x + d * px, py, z0 - s * z, .004, .004, centre - .05, .001)
    # Head rests, each under a light cover that wraps from front to back.
    rest = spec.get("rest")
    if rest:
        y0, y1 = top - .015, floor + rest["top"]
        q = -c + .03 - lean * 1.0
        slope = lean / (top - foot)
        prof = closed([(q - slope * (y0 - top) - .004, y0), (q - slope * (y1 - top) - .012, y1), (q - slope * (y1 - top) - rest["t"] + .012, y1), (q - slope * (y0 - top) - rest["t"] - .004, y0)], .038, 6)
        for z in (edge + centre / 2, edge + centre + mid + centre / 2):
            a = z0 - s * (z - rest["w"] / 2)
            pillow(m, turned(prof, x, d), [(-s * rest["w"], k)], a, uv, .035)
            cover = offset(prof, .004)
            low = y0 + rest.get("hem", .035)
            # Points at the hem itself, so that both faces are covered down to it.
            cut = []
            for a, b in zip(cover, cover[1:] + cover[:1]):
                cut.append(a)
                if (a[1] > low) != (b[1] > low):
                    cut.append((a[0] + (b[0] - a[0]) * (low + .0001 - a[1]) / (b[1] - a[1]), low + .0001))
            cover = cut
            path = [i for i, (_, y) in enumerate(cover) if y > low]
            # The part of the outline above low, in order, without the bottom run.
            start = next(i for i in path if (i - 1) % len(cover) not in path)
            run = []
            i = start
            while cover[i % len(cover)][1] > low and len(run) < len(cover):
                run.append(cover[i % len(cover)])
                i += 1
            half = rest["cover"] / 2
            zc = z0 - s * z
            rows = [[(x + d * a, b, zc + e * half) for a, b in run] for e in (-1, 1)]
            m.strip(rest["material"], *(rows if d > 0 else rows[::-1]))
            for e in BOTH:
                inner = [(x + d * a, b, zc + e * half) for a, b in run]
                deep = [(x + d * (a + (sum(v[0] for v in run) / len(run) - a) * .06), b - .003, zc + e * half) for a, b in run]
                m.strip(rest["material"], inner, deep)
    # Aisle side: panel in the pattern cloth, bright band round its ends, wooden arm rest.
    arm = spec["arm"]
    za = z0 - s * (w + .010)
    shape = closed([(a, floor + b) for a, b in arm["panel"]], .05, 6)
    pillow(m, turned(shape, x, d), [(-s * arm["t"], p)], za, uv, .012, cap=True)
    band = offset(turned(shape, x, d), .003)
    outer = offset(band, .006)
    ymax = floor + max(b for _, b in arm["panel"]) - .06
    zi, zo = za + s * .006, za - s * (arm["t"] + .006)
    for i in range(len(band)):
        j = (i + 1) % len(band)
        a, b, a1, b1 = band[i], band[j], outer[i], outer[j]
        if max(a[1], b[1]) > ymax + .05 or min(a[1], b[1]) < floor + arm["panel"][-1][1] + .02 and arm.get("openFoot", True):
            continue
        m.solid(arm["band"], [(*a, zi), (*b, zi), (*b, zo), (*a, zo)], [(*a1, zi), (*b1, zi), (*b1, zo), (*a1, zo)])
    yb = floor + max(b for _, b in arm["panel"])
    m.box(arm["cap"], x + d * arm.get("capX", 0), yb + .010, za - s * arm["t"] / 2, arm["capL"], .034, arm["t"] + .022, .012, 4, d * arm.get("tilt", 0))
    # Handle on the aisle corner of the back.
    rail = spec.get("handle")
    if rail:
        zz = z0 - s * (w - .03)
        pts = [(x + d * (bx - lean * u - t * .5 + e), foot + (top - foot) * u + v, zz - s * q) for u, e, v, q in ((.55, -.02, 0, .035), (.62, -.045, .03, .05), (.98, -.06, .02, .05), (1.0, -.04, .10, .035), (1.0, -.03, .12, -.05), (1.0, -.02, .02, -.11))]
        m.tube(rail["material"], spline(pts, 6), rail["r"], 12)
    if spec.get("board") and fixed:
        backboard(m, spec["board"], floor, wall, x + d * (bx - lean - t * 1.25), -d, s, w)
    # Pedestal and wall bracket.
    foot = spec["pedestal"]
    zp = z0 - s * w * foot.get("at", .45)
    m.lathe(foot["material"], (x, floor, zp), (0, 1, 0), [(0, foot["r"] * 1.28), (.012, foot["r"] * 1.26), (.022, foot["r"] * 1.04), (.05, foot["r"]), (h - floor - .14, foot["r"])], 36)
    m.box("graphite", x, h - .137, (z0 + za) / 2, spec["depth"] - .10, .030, w - .06, .008, 3)
    m.box(foot["material"], x, floor + .13, z0 - s * .10, .09, .26, .05, .010, 3)


def backboard(m, spec, floor, wall, x, d, s, w):
    """Wooden screen behind the end seat, with a padded bar and a rail towards the doorway. d points to the door."""
    k = spec["material"]
    lo, hi, r = floor + spec["bottom"], floor + spec["top"], spec.get("r", .10)
    z0, z1 = wall - .012, wall - spec["w"]
    shape = [(q.x, q.y) for q in rounded([(z0, hi, 0), (z0, lo, 0), (z1, lo + .015, 0), (z1, hi, 0)], r, 8)]
    t = spec["t"]
    rows = [[(x + d * a, y, s * z) for z, y in (offset(shape, 0) if g == 0 else [(max(z1 + g, min(z0 - g, z)), max(lo + g, min(hi - g, y))) for z, y in shape])]
            for a, g in ((0, 0), (t - .006, 0), (t, .006))]
    for a, b in zip(rows, rows[1:]):
        m.join(k, a, b)
    m.face(k, rows[0][::-1])
    m.face(k, rows[-1])
    # Return along the aisle side that hugs the seat back.
    m.box(k, x - d * spec["wing"] / 2, (hi + lo + .12) / 2, s * (z1 + .013), spec["wing"], hi - lo - .12, .026, .010, 3)
    pad = spec.get("pad")
    if pad:
        y = floor + pad["y"]
        h = pad["h"]
        prof = closed([(0, y - h / 2), (pad["t"], y - h / 2 + .012), (pad["t"], y + h / 2 - .012), (0, y + h / 2)], h * .30, 5)
        pillow(m, turned(prof, x + d * t, d), [(-s * (pad["to"] - pad["from"]), pad["material"])], s * (wall - pad["from"]), pad.get("uv", 4), .03)
    rail = spec.get("rail")
    if rail:
        y = floor + rail["y"]
        u = x + d * t * .5
        za, zb = s * (wall + .01), s * (z1 + rail.get("in", .035))
        m.tube(rail["material"], rounded([(u, y, za), (u, y, zb), (u, hi - .02, zb)], rail.get("bend", .07), 8), rail["r"], 16)
        m.rod(rail["material"], (u, y, s * (wall - .012)), (u, y, s * (wall + .004)), rail["r"] * 1.8, 22)
        m.rod(rail["material"], (u, hi - .004, zb), (u, hi + .008, zb), rail["r"] * 1.6, 22)


def benches(m, car, spec, floor, wall):
    """Longitudinal bench in plain cloth: seats of one pitch, bright arm frames, chrome bow at each open end."""
    b = spec["bench"]
    for item in spec["benches"]:
        s = -1 if item["side"] == "L" else 1
        n, x0, k = item["seats"], item["from"], item.get("material", b["material"])
        w = n * b["pitch"]
        h = floor + b["height"]
        z0 = wall - .004
        uv = b.get("uv", 4)

        def across(points):
            """(distance from wall, y) profile as a loop swept along X."""
            return [(q[0], q[1]) for q in points]
        for j in range(n):
            a = x0 + j * b["pitch"] + .002
            for prof, r in (([(.03, h - .12), (b["depth"] - .02, h - .135), (b["depth"] + .012, h - .06), (b["depth"] - .012, h), (b["depth"] * .55, h + .004), (.10, h - .018), (.03, h - .03)], .03),
                            ([(.0, h - .02), (.115, h - .025), (.095, h + .16), (.062, h + .36), (.045, floor + b["backTop"] - .01), (.0, floor + b["backTop"])], .022)):
                loop = closed(across(prof), r, 5)
                along(m, loop, a, b["pitch"] - .004, z0, s, k, uv, b.get("edge", .02))
        # Skirt box and frame below the cushions.
        m.box(b.get("under", "graphite"), x0 + w / 2, h - .15, s * (wall - b["depth"] * .52), w - .02, .05, b["depth"] * .86, .010)
        if b.get("casing"):
            q = b["casing"]
            m.box(q["material"], x0 + w / 2, floor + q["h"] / 2, s * (wall - q["d"] / 2), w - .01, q["h"], q["d"], .012, 3)
            m.box("inox", x0 + w / 2, floor + .03, s * (wall - q["d"] - .002), w - .012, .055, .004, .001)
        for d in BOTH:
            if item.get("arms", "both") not in ("both", "front" if d > 0 else "rear"):
                continue
            bench_end(m, b, x0 + (w if d > 0 else 0), d, s, floor, wall, k, uv)
        for j in item.get("dividers", []):
            u = x0 + j * b["pitch"]
            m.tube("chrome", spline([(u, h + .24, s * (wall - .07)), (u, h + .235, s * (wall - .22)), (u, h + .19, s * (wall - .36)), (u, h + .06, s * (wall - .43)), (u, h - .03, s * (wall - .43))], 6), .013, 14)


def along(m, loop, x0, w, wall, s, k, uv, edge):
    """Cushion swept along X; loop holds (distance from the wall, height)."""
    sinks = [(0, edge * .8), (edge * .13, edge * .5), (edge * .5, edge * .13), (edge, 0)]
    cuts = sinks + [(w * i / 6, 0) for i in range(1, 6)] + [(w - a, b) for a, b in sinks[::-1]]
    rows = [[(x0 + a, y, s * (wall - q)) for q, y in (offset(loop, -g) if g else loop)] for a, g in cuts]
    length = [0]
    for a, b in zip(loop, loop[1:] + loop[:1]):
        length.append(length[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5)
    for i in range(len(rows) - 1):
        for j in range(len(loop)):
            quad = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            pts = [rows[r][c % len(loop)] for r, c in quad]
            tex = [((x0 + cuts[r][0]) * uv, length[c] * uv) for r, c in quad]
            m.face(k, pts if s > 0 else pts[::-1], tex if s > 0 else tex[::-1])
    for r, flip in ((rows[0], s > 0), (rows[-1], s < 0)):
        pts = r[::-1] if flip else r
        m.face(k, pts, [(p[2] * uv, p[1] * uv) for p in pts])


def bench_end(m, b, x, d, s, floor, wall, k, uv):
    """End of a bench: cloth-covered side board in a bright frame, chrome bow above it."""
    e = b["end"]
    lo, hi, deep = floor + e["bottom"], floor + e["top"], e["depth"]
    shape = closed([(.0, lo), (deep - .05, lo), (deep, lo + .06), (deep - .01, hi), (.0, hi)], .025, 5)
    t = e["t"]
    u0, u1 = (x + .004, x + t) if d > 0 else (x - t, x - .004)
    rows = [[(u, y, s * (wall - q)) for q, y in shape] for u in (u0, u1)]
    m.join(e["frame"], rows[0], rows[1])
    inner = [[(u, y, s * (wall - q)) for q, y in offset(shape, -.022)] for u in (u0, u1)]
    for a, c in zip(rows, inner):
        m.join(e["frame"], a, c)
    for c, v in zip(inner, (-1, 1)):
        pts = c if (v > 0) == (s > 0) else c[::-1]
        m.face(k, pts, [(p[2] * uv, p[1] * uv) for p in pts])
    m.box(e["frame"], (u0 + u1) / 2, hi + .004, s * (wall - deep / 2), t + .012, .014, deep - .01, .005, 3)
    c = (u0 + u1) / 2
    bow = e.get("bow")
    if bow:
        m.tube("chrome", spline([(c, floor + bow["y"], s * (wall + .005)), (c, floor + bow["y"] - .004, s * (wall - .10)), (c, floor + bow["y"] - .05, s * (wall - .26)), (c, floor + bow["y"] - .16, s * (wall - deep + .06)), (c, hi + .06, s * (wall - deep + .03)), (c, hi - .01, s * (wall - deep + .03))], 7), bow["r"], 16)
        m.rod("chrome", (c, floor + bow["y"], s * (wall - .012)), (c, floor + bow["y"], s * (wall + .004)), bow["r"] * 1.7, 22)
        m.rod("chrome", (c, hi + .004, s * (wall - deep + .03)), (c, hi + .018, s * (wall - deep + .03)), bow["r"] * 1.5, 22)


def floor_sheet(m, car, spec, floor, wall):
    f = spec["floor"]
    a, b = f["from"], f["to"]
    out = wall + f.get("under", .028)  # ends short of the path of the door leaves
    m.face("floor", [(a, floor + .001, out), (b, floor + .001, out), (b, floor + .001, -out), (a, floor + .001, -out)],
           [(x * f["uv"], z * f["uv"]) for x, z in ((a, out), (b, out), (b, -out), (a, -out))])
    for p in f.get("patches", []):
        x0, z0, x1, z1 = p["rect"]
        q = p.get("uv", 1)
        # Texture runs from the middle of the patch, so the tile rows stay symmetrical about the centre line.
        m.face(p["material"], [(x0, floor + .0022, z1), (x1, floor + .0022, z1), (x1, floor + .0022, z0), (x0, floor + .0022, z0)],
               [(x * q, (z - z0) * q) for x, z in ((x0, z1), (x1, z1), (x1, z0), (x0, z0))])
    skirt = f.get("skirting")
    for s in BOTH:
        for x0, x1 in f.get("skirtSpans", []):
            m.box(skirt["material"], (x0 + x1) / 2, floor + skirt["h"] / 2, s * (wall - .004), x1 - x0, skirt["h"], .012, .002)
            if skirt.get("cove"):
                m.box(skirt["material"], (x0 + x1) / 2, floor + .012, s * (wall - .028), x1 - x0, .022, .040, .008, 3)


def overhead(m, car, spec, floor, wall):
    """Cornice beams over both walls, cove with lamp lenses, slotted ceiling and the air duct on the centre line."""
    c, a, b = spec["cornice"], spec["ceiling"]["from"], spec["ceiling"]["to"]
    top = spec["ceiling"]
    n = top["panels"]
    step = (b - a) / n
    for s in BOTH:
        beam = [(q.x, q.y) for q in spline([(y, z, 0) for y, z in c["section"]], c.get("steps", 4))]
        m.strip(c["material"], *[[(x, y, s * z) for y, z in beam] for x in ((a, b) if s > 0 else (b, a))])
        # Removable panels over the doorways: a hairline round each, [x0, x1, y of the upper edge].
        for x0, x1, yt in c.get("panels", []):
            line = [(y, z - .0008) for y, z in beam if y <= yt]
            for x in (x0, x1):
                ends = [[(x + q, y, s * z) for y, z in line] for q in ((-.0016, .0016) if s > 0 else (.0016, -.0016))]
                m.strip("seam_dark", *ends)
            m.box("seam_dark", (x0 + x1) / 2, line[-1][0], s * line[-1][1], x1 - x0, .0032, .0016, 0)
        for x, f in ((a, 1), (b, -1)):
            m.face(c["material"], [(x, y, s * z) for y, z in beam] + [(x, beam[-1][0], s * (wall + .05)), (x, beam[0][0], s * (wall + .05))])
        # Cove behind the beam and the outer ceiling field, lit by the hidden tubes.
        cove = [(q.x, q.y) for q in spline([(y, z, 0) for y, z in top["cove"]], 4)]
        m.strip(top.get("coveMaterial", "ceiling"), *[[(x, y, s * z) for y, z in cove] for x in ((a, b) if s > 0 else (b, a))])
        glow = top["glow"]
        m.box("cove_light", (a + b) / 2, glow["y"], s * glow["z"], b - a - .04, glow["h"], glow["w"], .008, 3)
        lens = top["lens"]
        for x in lens["x"]:
            # Half-oval lens leaning on the beam, straight edge outwards.
            rim = [(x + lens["w"] / 2 * cos(t), sin(t)) for t in (i * pi / 24 for i in range(25))]
            for k, up, g in (("lamp", 0, .012), ("lens", -.004, 0)):
                rows = [[(x + (u - x) * (1 - g * 3), lens["y"] + lens["rise"] * v + up + lens["sag"] * v * (1 - v) * -4 * 0, s * (lens["z"] - (lens["d"] - g) * v)) for u, v in rim], ]
                m.face(k, rows[0] if s > 0 else rows[0][::-1])
            rows = [[(u, lens["y"] + lens["rise"] * v + e, s * (lens["z"] - lens["d"] * v)) for u, v in rim] for e in (-.004, .012)]
            m.strip("lens_rim", rows[0], rows[1])
        # Flat field with a dark slot, then the duct edge.
        for z0, z1 in ((top["edge"], top["slot"] + .014), (top["slot"] - .014, top["duct"])):
            m.box("ceiling", (a + b) / 2, top["y"] + .010, s * (z0 + z1) / 2, b - a, .020, abs(z0 - z1), .002)
        m.box("frit", (a + b) / 2, top["y"] + .016, s * top["slot"], b - a, .012, .034)
        for j in range(1, n):
            m.box("seam_light", a + step * j, top["y"] - .0004, s * (top["edge"] + top["duct"]) / 2, .003, .002, top["edge"] - top["duct"] - .01)
        m.box("alloy", (a + b) / 2, top["y"] - .001, s * (top["duct"] - .006), b - a, .010, .012, .002)
    # Air duct: dark mouth, long bright vanes, cross plates.
    m.box("frit", (a + b) / 2, top["y"] + .045, 0, b - a, .010, 2 * top["duct"])
    for i in range(top["vanes"]):
        z = -top["duct"] + .028 + (2 * top["duct"] - .056) * i / (top["vanes"] - 1)
        m.box("vane", (a + b) / 2, top["y"] + .012, z, b - a, .026, .005, .0015)
    for j in range(n * 4):
        m.box("frit", a + step * (j + .5) / 4, top["y"] + .012, 0, .012, .020, 2 * top["duct"] - .02, .002)
    for j in range(n):
        for z in (-top["duct"] * .5, top["duct"] * .5):
            m.box("vane", a + step * (j + .5), top["y"] + .006, z, .10, .012, .05, .004)


def racks(m, car, spec, floor, wall):
    """Closed luggage shelf hung from the cornice between the doors, bright nose, ventilation rounds below."""
    r = spec["rack"]
    y, front = floor + r["y"], r["front"]
    for x0, x1, side in spec["racks"]:
        for s, name in SIDES:
            if name not in side:
                continue
            w, c = x1 - x0, (x0 + x1) / 2
            m.box(r["material"], c, y, s * (front + wall) / 2, w, r["t"], wall - front, .006, 3)
            m.box("alloy", c, y + .004, s * (front - .006), w, r["t"] + .014, .024, .009, 4)
            for d in BOTH:
                # Moulded end cheek up to the beam.
                u = c + d * (w / 2 - .010)
                sec = rounded([(y - .016, wall, 0), (y - .016, front + .02, 0), (y + .06, front + .06, 0), (y + r["cheek"], front + .13, 0), (y + r["cheek"], wall, 0)], .03, 4)
                m.solid(r["material"], *[[(u + e * .010, p[0], s * p[1]) for p in sec] for e in BOTH])
            for i in range(max(1, round(w / .82))):
                u = x0 + w * (i + .5) / max(1, round(w / .82))
                m.lathe("speckle", (u, y - r["t"] / 2 + .0005, s * (front + .19)), (0, -1, 0), [(0, .105), (.003, .100), (.004, .02)], 32)


def straps(m, car, spec, floor):
    r = spec["straps"]
    y, z = floor + r["y"], r["z"]
    for s in BOTH:
        for a, b in r["spans"]:
            m.rod("inox", (a, y, s * z), (b, y, s * z), r.get("r", .015), 16)
            k = max(2, round((b - a) / 1.45))
            for i in range(k + 1):
                u = a + .04 + (b - a - .08) * i / k
                # Flat hanger blade up to the ceiling.
                m.solid("alloy", *[[(u + e * .004, floor + r["y"] + dy, s * (z + dz)) for dy, dz in ((-.012, -.016), (-.012, .016), (.10, .022), (r["hang"], .05), (r["hang"], .005), (.10, -.018))] for e in BOTH])
            n = round((b - a) / r["pitch"])
            for i in range(n):
                u = a + (b - a) * (i + .5) / n
                if any(abs(u - q) < .045 for q in (a + .04 + (b - a - .08) * j / k for j in range(k + 1))):
                    u += .06
                h = y - r["drop"]
                m.box("belt", u, y - .012, s * z, .030, .055, .040, .013, 3)
                m.box("belt", u, (y + h) / 2 - .02, s * z, .024, r["drop"] - .02, .005, .0015)
                m.box("strap", u, h - .055, s * z, .038, .150, .030, .012, 4)
                m.box("belt", u, h - .140, s * z, .020, .030, .012, .004, 3)
                ring = [(u, h - .148 - r["ring"] + r["ring"] * cos(t), s * z + r["ring"] * sin(t)) for t in (i * pi / 14 for i in range(29))]
                m.tube("strap", ring, .0095, 10)


def posters(m, car, spec, floor, wall):
    for p in spec.get("hangers", []):
        # Two sheets side by side on a bar across the aisle, printed on both faces.
        y = floor + p["y"]
        m.box("alloy", p["x"], y, 0, .016, .020, 2 * p["w"] + .06, .004, 3)
        for s in BOTH:
            m.box("alloy", p["x"], y + .055, s * (p["w"] + .02), .012, .11, .014, .003)
            for d in BOTH:
                m.panel(p["materials"][0 if s * d < 0 else 1], (p["x"] + d * .0012, y - .012 - p["h"] / 2, s * p["w"] / 2), (0, 0, -d), UP, p["w"] - .004, p["h"])
    for p in spec.get("frames", []):
        s = -1 if p["side"] == "L" else 1
        x, y = p["x"], floor + p["y"]
        m.box("alloy", x, y, s * (wall - .004), p["w"] + .034, p["h"] + .034, .012, .004, 3)
        m.panel(p["material"], (x, y, s * (wall - .0108)), (-s, 0, 0), UP, p["w"], p["h"])


def trims(m, car, spec, floor, wall):
    """Bright strips round the windows on the saloon side and at the joints of the lining."""
    t = spec["trim"]
    for s, side in SIDES:
        for bay in car["sides"][side]:
            for p in bay["panes"]:
                if p.get("trim") is False:
                    continue
                w, h, x, y = p["w"], p["h"], p["x"], p["y"]
                for d in BOTH:
                    m.box("alloy", x + d * (w / 2 + t["w"] / 2 - .012), (y + h / 2 + floor + t["low"]) / 2, s * (wall - .006), t["w"], y + h / 2 - floor - t["low"] + .02, .022, .005, 3)
                m.box("alloy", x, y - h / 2 - .010, s * (wall - .012), w + 2 * t["w"] - .02, .052, .036, .010, 4)
                m.box("alloy", x, y + h / 2 + .012, s * (wall - .004), w + 2 * t["w"] - .02, .03, .018, .004, 3)
        for x in t.get("joints", []):
            m.box("alloy", x, floor + 1.0, s * (wall - .002), .010, 1.7, .006, .0015)


def poles(m, spec, floor, wall):
    for p in spec.get("poles", []):
        for s, side in SIDES:
            if side not in p.get("sides", "LR"):
                continue
            x, z, y0, y1 = p["x"], s * (wall - p["out"]), floor + p["y0"], floor + p["y1"]
            m.tube("chrome", rounded([(x, y0, s * (wall + .005)), (x, y0, z), (x, y1, z), (x, y1, s * (wall + .005))], .05, 7), p.get("r", .0145), 14)
            for y in (y0, y1):
                m.rod("chrome", (x, y, s * (wall - .012)), (x, y, s * (wall + .004)), .027, 20)


def framed_hole(m, k, x, d, z, y, w, h, r, t, tint=None):
    """Rounded bright frame on a cross wall at x, seen from the side d, with an optional pane behind."""
    rows = [[(x + d * q, y + v, z + u) for u, v in outline(w - 2 * g, h - 2 * g, max(.004, r - g), 8)] for g, q in ((-t, 0), (-t + .004, .010), (-.004, .012), (0, .008), (0, -.010))]
    for a, b in zip(rows, rows[1:]):
        m.join(k, a, b)
    if tint:
        m.face(tint, rows[-1])


def end_walls(car, spec, floor, wall):
    """End wall: wood panels, framed windows, narrow sliding door with a tall window. slideZ on the door closes it."""
    for item in spec.get("ends", []):
        d = item["end"]
        e = abs(car["body"]["rear"] if d < 0 else car["body"]["front"])
        x = d * (e - item["depth"])
        k, half, top = item["material"], item["half"], floor + item["top"]
        m = Batch()
        y1 = floor + item["doorTop"]
        g = item["window"]
        for s in BOTH:
            z0, z1 = half, wall + .02
            c, a, b = g["z"], g["z"] - g["w"] / 2, g["z"] + g["w"] / 2
            y0, yb = floor + g["y"] - g["h"] / 2, floor + g["y"] + g["h"] / 2
            # shoulder: [[z, y], ...] of the headlining, so that the upper corners stay under a low roof edge.
            low_top = item["shoulder"][0][1] if item.get("shoulder") else top
            if item.get("shoulder"):
                m.solid(k, *[[(x + q, y, s * z) for z, y in [(z0, low_top - .01), (item["shoulder"][0][0], low_top - .01), *item["shoulder"], (z0, item["shoulder"][-1][1])]] for q in (-.010, .010)])
            for za, zb, ya, yc in ((z0, z1, floor, y0), (z0, z1, yb, low_top), (z0, a, y0, yb), (b, z1, y0, yb)):
                m.box(k, x, (ya + yc) / 2, s * (za + zb) / 2, .020, yc - ya, zb - za, .001)
            framed_hole(m, "alloy", x - d * .010, -d, s * c, floor + g["y"], g["w"] - .004, g["h"] - .004, .07, .024, "cab_glass")
            ring = [(x - d * .0102, floor + g["y"] + v, s * c + u) for u, v in outline(g["w"], g["h"], .07, 8)]
            for i, (_, q, z) in enumerate(ring):
                if i % 9:
                    m.face(k, [ring[i - 1], ring[i], (ring[i][0], floor + g["y"] + (g["h"] / 2 if q > floor + g["y"] else -g["h"] / 2), s * c + (g["w"] / 2 if z > s * c else -g["w"] / 2))])
            m.box("alloy", x - d * .012, (floor + y1) / 2, s * (half + .010), .014, y1 - floor, .034, .004, 3)
            m.box("alloy", x - d * .012, floor + .045, s * (z0 + z1) / 2, .010, .085, z1 - z0, .002)
        m.box(k, x, (y1 + top) / 2, 0, .020, top - y1, 2 * half + .002, .001)
        m.box("alloy", x - d * .012, y1 + .010, 0, .014, .030, 2 * half + .05, .004, 3)
        m.box("inox", x + d * .02, floor + .006, 0, .10, .012, 2 * half, .003)
        for p in item.get("boxes", []):
            m.box(p["material"], x - d * (.010 + p["t"] / 2), floor + p["y"], p["z"], p["t"], p["h"], p["w"], p.get("r", .006), 3)
        for p in item.get("plates", []):
            m.plate((x - d * .0125, floor + p["y"], p["z"]), (0, 0, d), p["w"], p["h"], p["rect"], k=p.get("material", "labels"))
        name = "front" if d > 0 else "rear"
        m.emit("saloon_end_" + name)
        door = Batch()
        w = 2 * half + .02
        c = d * (half + w / 2 + .012)
        xd = d * (e - item["depth"] + .034)
        a, b, r = item["leaf"]["w"], item["leaf"]["h"], item["leaf"].get("r", .07)
        yc = floor + item["leaf"]["y"]
        lo, hi = floor + .012, y1 - .004
        for z0, z1, ya, yb in ((-w / 2, w / 2, lo, yc - b / 2), (-w / 2, w / 2, yc + b / 2, hi), (-w / 2, -a / 2, yc - b / 2, yc + b / 2), (a / 2, w / 2, yc - b / 2, yc + b / 2)):
            door.box(k, xd, (ya + yb) / 2, c + (z0 + z1) / 2, .030, yb - ya, z1 - z0, .001)
        for q in BOTH:
            framed_hole(door, "alloy", xd + q * .015, q, c, yc, a - .004, b - .004, r, .020, "glass_door" if q > 0 else None)
            ring = [(xd + q * .0152, yc + v, c + u) for u, v in outline(a, b, r, 8)]
            for i, (_, yy, z) in enumerate(ring):
                if i % 9:
                    door.face(k, [ring[i - 1], ring[i], (ring[i][0], yc + (b / 2 if yy > yc else -b / 2), c + (a / 2 if z > c else -a / 2))])
            hz = c - d * (w / 2 - .05)
            door.box("inox", xd + q * .020, floor + .95, hz, .010, .16, .05, .004, 3)
            door.tube("inox", rounded([(xd + q * .018, floor + 1.0, hz), (xd + q * .055, floor + 1.0, hz), (xd + q * .055, floor + .90, hz), (xd + q * .018, floor + .90, hz)], .015, 5), .008, 10)
        door.emit("gangway_door_" + name, (xd, floor, c), slideZ=-c)


def build(car):
    spec = car["saloon"]
    floor, wall = spec["floorY"], spec["wallZ"]
    with kit.plain():
        parts = {k: Batch() for k in ("saloon_seats", "saloon_benches", "luggage_racks", "tsurikawa", "saloon_ceiling", "saloon_floor", "saloon_fittings")}
        for row in spec["rows"]:
            for s, side in SIDES:
                if side in row.get("sides", "LR"):
                    seat_pair(parts["saloon_seats"], {**spec["seat"], **({} if row.get("board") else {"board": None})}, floor, wall, row["x"], row["dir"], s, row.get("board", False))
        if spec.get("benches"):
            benches(parts["saloon_benches"], car, spec, floor, wall)
        racks(parts["luggage_racks"], car, spec, floor, wall)
        straps(parts["tsurikawa"], car, spec, floor)
        overhead(parts["saloon_ceiling"], car, spec, floor, wall)
        floor_sheet(parts["saloon_floor"], car, spec, floor, wall)
        posters(parts["saloon_fittings"], car, spec, floor, wall)
        trims(parts["saloon_fittings"], car, spec, floor, wall)
        poles(parts["saloon_fittings"], spec, floor, wall)
        for p in spec.get("plates", []):
            s = -1 if p["side"] == "L" else 1
            parts["saloon_fittings"].plate((p["x"], floor + p["y"], s * (wall - p.get("lift", .0015))), (-s, 0, 0), p["w"], p["h"], p["rect"], k=p.get("material", "labels"))
        for name, m in parts.items():
            if m.faces:
                m.emit(name)
        end_walls(car, spec, floor, wall)
