"""Commuter saloon with one-piece moulded end screens, scalloped long seats and slotted racks.

car["saloon"] keys: seats, freeSpaces, floor, racks (implied by seats), straps, ceiling, lcds,
posters, toilet, ends. All heights are above rail top.
"""
from kit import BOTH, UP, Batch, V, cos, outline, pi, rounded, sin, spline

FLOOR = 1.13


def swept(m, k, x0, x1, profile, scallop, uv, n=8, caps=True):
    """Upholstery: a (y, z, bulge) profile swept along X, hollowed by scallop at each place."""
    rows = []
    for i in range(n + 1):
        t = i / n
        dip = 1 - (2 * t - 1) ** 4
        edge = .5 * (abs(2 * t - 1) ** 14)
        rows.append([(x0 + (x1 - x0) * t, y - scallop * dip * by - .012 * edge * (by > 0),
                      z + bz * (scallop * dip + .012 * edge * (bz != 0))) for y, z, by, bz in profile])
    length = [0]
    for a, b in zip(rows[0], rows[0][1:]):
        length.append(length[-1] + (V(b) - V(a)).length)
    for i in range(n):
        for j in range(len(profile) - 1):
            quad = [(i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)]
            m.face(k, [rows[a][b] for a, b in quad],
                   [((x0 + (x1 - x0) * a / n) * uv, length[b] * uv) for a, b in quad])
    if caps:
        m.face(k, rows[0][::-1], [(p[2], p[1]) for p in rows[0][::-1]])
        m.face(k, rows[-1], [(p[2], p[1]) for p in rows[-1]])


def screen(m, k, x, s, d, shape):
    """Moulded end screen: rounded rim, shallow dished centre on both faces."""
    loop = [(p[1], p[0]) for p in spline([(z, y, 0) for y, z in shape["curve"]], 5)]
    loop += [tuple(p) for p in shape["back"]]
    cy = sum(p[0] for p in loop) / len(loop)
    cz = sum(p[1] for p in loop) / len(loop)
    t = shape["t"] / 2

    def ring(shrink, u):
        out = []
        for y, z in loop:
            r = ((y - cy) ** 2 + (z - cz) ** 2) ** .5
            q = 1 - shrink / r if z < 1.33 else 1 - .3 * shrink / r
            out.append((x + u, cy + (y - cy) * q, s * min(1.364, cz + (z - cz) * q)))
        return out
    steps = [(0, .45), (.004, .8), (.014, 1), (.055, 1), (.075, .72), (.1, .62)]
    left = [ring(a, -t * b) for a, b in steps]
    right = [ring(a, t * b) for a, b in steps]
    m.join(k, left[0], right[0])
    for rows in (left, right):
        for a, b in zip(rows, rows[1:]):
            m.join(k, a, b)
        m.face(k, rows[-1])
    if shape.get("edge"):
        rim = spline([(z, y, 0) for y, z in shape["curve"]], 5)
        m.tube(shape["edge"], [(x, p[1], s * min(1.362, p[0])) for p in rim], shape.get("edgeR", .0045), 8)
    pad = shape.get("pad")
    if pad:
        # Raised wedge with dimples on the face towards the door.
        (y0, y1), (z0, z1) = pad["y"], pad["z"]
        u, h = x + d * t, pad.get("h", .018)
        base = [(u, y0, s * z0), (u, y0, s * z1), (u, y1, s * z1), (u, y1, s * (z0 + pad.get("lean", .06)))]
        top = [(u + d * h, y0 + .035, s * (z0 + .03)), (u + d * h, y0 + .035, s * z1), (u + d * h, y1 - .012, s * z1), (u + d * h, y1 - .012, s * (z0 + pad.get("lean", .06) + .015))]
        m.join(k, base, top)
        m.face(k, top)
        nz, ny = pad["dots"]
        for i in range(nz):
            for j in range(ny):
                c = (u + d * h, y0 + .075 + (y1 - y0 - .13) * j / max(1, ny - 1), s * (z0 + .12 + (z1 - z0 - .19) * i / (nz - 1)))
                m.lathe(k, c, (d, 0, 0), [(0, .011), (.003, .010), (.0045, .005)], 14)


def benches(m, car, seats):
    spec = car["saloon"]
    pitch = spec.get("seatPitch", .46)
    for item in seats:
        s = -1 if item["side"] == "L" else 1
        n, x = item["seats"], item["x"]
        w = n * pitch
        back = item.get("back", "moquette")
        pad = item.get("pad", "pad")
        pole = item.get("pole", "inox")
        for j in range(n):
            a = x - w / 2 + pitch * j
            kind = item.get("backs", {}).get(str(j), back)
            swept(m, pad, a + .002, a + pitch - .002,
                  [(1.468, s * .875, 0, 0), (1.482, s * .822, 0, 0), (1.512, s * .796, 0, 0), (1.545, s * .79, 0, 0),
                   (1.570, s * .803, .2, 0), (1.583, s * .84, .6, 0), (1.580, s * .92, 1, 0), (1.566, s * 1.04, 1, 0),
                   (1.553, s * 1.16, 1, 0), (1.550, s * 1.262, .4, 0), (1.47, s * 1.262, 0, 0)], .016, 2.2)
            swept(m, kind, a + .002, a + pitch - .002,
                  [(1.556, s * 1.235, 0, 0), (1.580, s * 1.216, 0, s * .4), (1.64, s * 1.219, 0, s), (1.75, s * 1.238, 0, s),
                   (1.86, s * 1.262, 0, s), (1.94, s * 1.281, 0, s * .7), (1.982, s * 1.297, 0, s * .3), (1.998, s * 1.318, 0, 0),
                   (1.996, s * 1.342, 0, 0), (1.975, s * 1.36, 0, 0), (1.556, s * 1.36, 0, 0)], .014, 2.2)
            mark = spec.get("backLabels", {}).get(kind)
            if mark:
                up = V((0, .11, s * .024)).normalized()
                m.plate((a + pitch / 2, 1.85, s * 1.2695), (-s, 0, 0), mark["w"], mark["h"], mark["rect"], up=up, k="decals")
        # Cantilever beam, heater casing with perforated face, kick panel.
        m.box("graphite", x, 1.445, s * 1.07, w - .02, .05, .42, .014)
        m.box(spec.get("heater", "ivory"), x, 1.30, s * 1.262, w - .04, .30, .19, .024, 3)
        for i in range(int(w / .06)):
            m.box("rubber", x - w / 2 + .06 + i * .06, 1.285, s * 1.1665, .034, .012, .002)
            m.box("rubber", x - w / 2 + .06 + i * .06, 1.325, s * 1.1665, .034, .012, .002)
        for j in range(0, n + 1, 2):
            u = min(max(x - w / 2 + pitch * j, x - w / 2 + .05), x + w / 2 - .05)
            m.prism("graphite", [(1.42, s * .9), (1.36, s * 1.17), (1.42, s * 1.17)], u - .012, u + .012)
        for d in BOTH:
            if item.get("screens", "both") not in ("both", "front" if d > 0 else "rear"):
                continue
            u = x + d * (w / 2 + .034)
            screen(m, item.get("screenMaterial", "screen"), u, s, d, spec["screen"])
            path = [(u, y, s * z) for y, z in spec["pole"]]
            m.tube(pole, spline(path, 7), .0155, 12)
            for y, z in (spec["pole"][0], spec["pole"][-1]):
                m.rod("inox", (u, y - .012, s * z), (u, y + .012, s * z), .024, 16)
        for j in item.get("stanchions", []):
            u = x - w / 2 + pitch * j
            if spec.get("stanchion"):
                path = spline([(u, y, s * z) for y, z in spec["stanchion"]], 7)
                m.tube(pole, path, .0155, 12)
                m.rod("inox", (u, spec["stanchion"][0][0] - .012, s * spec["stanchion"][0][1]), (u, spec["stanchion"][0][0] + .012, s * spec["stanchion"][0][1]), .026, 16)
                continue
            m.tube(pole, rounded([(u, 1.545, s * .80), (u, 1.80, s * .775), (u, 2.60, s * .775), (u, 2.735, s * .868)], .12, 7), .0155, 12)
            m.rod("inox", (u, 1.535, s * .80), (u, 1.56, s * .80), .026, 16)


def racks(m, car, seats):
    y = car["saloon"].get("rackY", 2.758)
    for item in seats:
        s = -1 if item["side"] == "L" else 1
        w = item["seats"] * car["saloon"].get("seatPitch", .46) + .068
        x0, x1 = item["x"] - w / 2, item["x"] + w / 2
        k = item.get("rack", "alloy")
        # Shelf strips leave real slots between them.
        n = max(1, round(w / .30))
        step = w / n
        for z0, z1 in ((.90, .955), (.985, 1.03), (1.06, 1.105), (1.135, 1.36)):
            m.box(k, (x0 + x1) / 2, y, s * (z0 + z1) / 2, w, .016, z1 - z0, .005)
        for i in range(n + 1):
            u = x0 + step * i
            for z in (.97, 1.045, 1.12):
                m.box(k, min(max(u, x0 + .03), x1 - .03), y, s * z, .06, .0155, .032)
        m.box(k, (x0 + x1) / 2, y + .038, s * 1.346, w, .07, .022, .008)
        m.rod("inox", (x0, y - .006, s * .872), (x1, y - .006, s * .872), .0165, 18)
        ends = car["saloon"].get("rackEnds")
        for i in range(max(2, round(w / 1.1)) + 1):
            u = x0 + .012 + (w - .024) * i / max(2, round(w / 1.1))
            if ends and i in (0, max(2, round(w / 1.1))):
                # Moulded side plate in place of the outermost bracket.
                body = rounded([(yy, z, 0) for yy, z in ends["section"] + ends["section"][:1]], ends.get("r", .02), 5)[:-1]
                m.solid(ends["material"], *[[(u + e * ends["t"] / 2, p[0], s * min(1.362, p[1])) for p in body] for e in BOTH])
                m.rod("inox", (u - .022, y - .006, s * .872), (u + .022, y - .006, s * .872), .024, 18)
                continue
            m.prism(k, [(yy, s * z) for yy, z in
                        ((y - .028, .868), (y + .014, .858), (y + .03, .90), (y + .028, 1.18), (y + .05, 1.27), (y + .24, 1.335),
                         (y + .24, 1.36), (y - .035, 1.36), (y - .035, 1.2), (y - .026, .95))], u - .0045, u + .0045)
            m.rod("inox", (u - .016, y - .006, s * .872), (u + .016, y - .006, s * .872), .022, 18)


def straps(m, car):
    for item in car["saloon"]["straps"]:
        z, y = item["z"], item.get("y", 2.965)
        k, grip = item.get("belt", "rubber"), item.get("grip", "strap")
        a, b, n = item["from"], item["to"], item["count"]
        for s in ((-1, 1) if item.get("side") is None else ((-1,) if item["side"] == "L" else (1,))):
            m.rod("inox", (a, y, s * z), (b, y, s * z), .0155, 16)
            for i in range(max(2, round((b - a) / 1.2)) + 1):
                u = a + .03 + (b - a - .06) * i / max(2, round((b - a) / 1.2))
                m.tube("inox", rounded([(u, y, s * z), (u, y + .16, s * z), (u, 3.31, s * (z + .05))], .05, 4), .011, 10)
                m.rod("inox", (u - .018, y, s * z), (u + .018, y, s * z), .021, 16)
            for i in range(n):
                u = a + (b - a) * (i + .5) / n
                drop = item.get("drops", [.235])[i % len(item.get("drops", [.235]))]
                h = y - drop
                m.box(k, u, (y + h) / 2, s * z, .03, drop, .006, .002)
                m.box(k, u, y, s * z, .034, .044, .044, .012, 3)
                m.box(grip, u, h - .004, s * z, .05, .03, .026, .009, 3)
                tri = rounded([(u, h - .01, s * z), (u - .066, h - .128, s * z), (u + .066, h - .128, s * z), (u, h - .01, s * z)], .026, 5)
                m.tube(grip, tri, .0105, 10)


def crossbars(m, car):
    """Bars across the aisle: strap rows at the doors, poster clips between them."""
    for item in car["saloon"].get("crossbars", []):
        x, y, z = item["x"], item.get("y", 3.02), item.get("half", .70)
        m.rod("inox", (x, y, -z), (x, y, z), .0125, 14)
        for s in BOTH:
            m.tube("inox", rounded([(x, y, s * z), (x, y + .12, s * z), (x, 3.27, s * (z - .04))], .04, 4), .011, 10)
            m.rod("inox", (x, y, s * z - .016), (x, y, s * z + .016), .018, 14)
        n = item.get("straps", 0)
        for i in range(n):
            u = -z + 2 * z * (i + .5) / n
            m.box("rubber", x, y - .08, u, .006, .16, .03, .002)
            m.box("rubber", x, y, u, .04, .04, .034, .012, 3)
            m.box("strap", x, y - .164, u, .026, .03, .05, .009, 3)
            m.tube("strap", rounded([(x, y - .17, u), (x, y - .288, u - .066), (x, y - .288, u + .066), (x, y - .17, u)], .026, 5), .0105, 10)
        sheet = item.get("poster")
        if sheet:
            # Paper hung from the clips, printed on both faces.
            for d in BOTH:
                m.panel(sheet["material"], (x + d * .0012, y - .078 - sheet["h"] / 2, 0), (0, 0, -d), UP, sheet["w"], sheet["h"])
        for u in item.get("clips", []):
            m.box("rubber", x, y - .012, u, .034, .05, .05, .010, 3)
            m.box("graphite", x, y - .055, u, .008, .045, .036, .003)


def coved(m, car):
    """Side walls that bend into a flat ceiling, bare lamp rows, louvred duct between dark slots, posters on the cove."""
    c = car["saloon"]["ceiling"]
    a, b, n = c["from"], c["to"], c["panels"]
    step = (b - a) / n
    k = c.get("material", "ivory")
    curve = [(p[1], p[0]) for p in spline([(z, y, 0) for y, z in c["curve"]], 6)]
    length = [0]
    for p, q in zip(curve, curve[1:]):
        length.append(length[-1] + ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) ** .5)
    flat, lamp, duct = curve[-1][0], c["lamp"], c["duct"]

    def at(t):
        i = next((j for j in range(1, len(length)) if length[j] >= t), len(length) - 1)
        q = (t - length[i - 1]) / (length[i] - length[i - 1])
        return [u + (v - u) * q for u, v in zip(curve[i - 1], curve[i])]
    for s in BOTH:
        m.strip(k, *[[(x, y, s * z) for y, z in curve] for x in (a, b)])
        for x in (a, b):
            m.face(k, [(x, y, s * z) for y, z in curve] + [(x, 3.32, s * curve[-1][1]), (x, 3.32, s * curve[0][1])])
        m.box(k, (a + b) / 2, flat + .012, s * (curve[-1][1] + lamp["z"] + lamp["w"] / 2) / 2, b - a, .024, curve[-1][1] - lamp["z"] - lamp["w"] / 2 + .01)
        m.box(k, (a + b) / 2, flat + .012, s * (duct + lamp["z"] - lamp["w"] / 2) / 2, b - a, .024, lamp["z"] - lamp["w"] / 2 - duct + .01)
        # Reflector trough with the tubes hanging just below it.
        m.box("white", (a + b) / 2, flat + .018, s * lamp["z"], b - a, .012, lamp["w"] + .02)
        for j in range(n):
            x = a + step * (j + .5)
            m.box("lamp", x, flat - .004, s * lamp["z"], step - .05, .034, lamp["w"] * .55, .014, 4)
            m.box("white", x + step / 2 - .012, flat - .002, s * lamp["z"], .05, .036, lamp["w"] * .62, .008, 3)
            m.box("seam", x + step / 2, flat - .0008, s * (curve[-1][1] + lamp["z"]) / 2, .004, .002, .20)
        # Slot rows beside the duct.
        for i in range(int((b - a - .3) / .16)):
            m.box("frit", a + .22 + i * .16, flat - .0008, s * (duct + .035), .115, .003, .024, .001)
        for spec in c.get("posters", []):
            if ("L" if s < 0 else "R") not in spec.get("sides", "LR"):
                continue
            t0 = spec.get("from", c.get("posterFrom", .16))
            h, w = spec["h"], spec["w"]
            for x, mat in zip(spec["x"], spec["materials"] if s < 0 else spec["materials"][::-1]):
                ts = [t0 + h * i / 8 for i in range(9)]
                pts = [at(t) for t in ts]
                m.strip(mat, *[[(x + e * w / 2, y - .0035, s * (z - .0035)) for y, z in pts] for e in (s, -s)],
                        uv=lambda i, j: (j, i / 8))
                for t in (t0 - .006, t0 + h + .006):
                    y, z = at(t)
                    m.box("alloy", x, y - .004, s * (z - .004), w, .012, .006, .002)
                for e in (-.36, .36):
                    y, z = at(t0 - .03)
                    m.box("cast", x + e * w, y - .004, s * (z - .006), .045, .022, .008, .003)
    # Louvred duct along the centre line.
    m.box("graphite", (a + b) / 2, flat + .030, 0, b - a, .010, 2 * duct + .02)
    for i in range(c.get("louvres", 13)):
        z = -duct + .02 + (2 * duct - .04) * i / (c.get("louvres", 13) - 1)
        wide = abs(z) > duct * .55
        m.box(k if wide else "alloy", (a + b) / 2, flat + .012, z, b - a, .020, .030 if wide else .010, .003)
    for j in range(1, n):
        m.box(k, a + step * j, flat + .004, 0, .05, .012, 2 * duct, .003)


def ceiling(m, car):
    c = car["saloon"]["ceiling"]
    if c.get("type") == "coved":
        return coved(m, car)
    a, b = c["from"], c["to"]
    n = c["panels"]
    step = (b - a) / n
    for j in range(n):
        x = a + step * (j + .5)
        w = step - .006
        for s in BOTH:
            # Sloped cornice carrying the displays, louvred duct, light line.
            m.prism("ivory", [(y, s * z) for y, z in ((2.968, 1.372), (3.215, 1.145), (3.24, 1.145), (3.31, 1.2), (3.31, 1.372))], x - w / 2, x + w / 2)
            m.box("ivory", x, 3.272, s * .915, w, .075, .45, .008)
            m.box("alloy", x, 3.262, s * .595, w, .085, .16, .01, 3)
            m.box("lamp", x, 3.214, s * .595, w - .02, .018, .092, .008, 3)
            for i in range(6):
                m.box("cast", x, 3.2335, s * (.80 + i * .045), w - .10, .004, .016)
            for i in range(5):
                m.box("ivory", x, 3.236, s * (.8225 + i * .045), w - .1, .008, .02, .003)
        m.box("ivory", x, 3.29, 0, w, .034, .98, .006)
        m.box("cast", x, 3.268, 0, w - .24, .012, .26, .004)
        for i in range(9):
            m.box("alloy", x, 3.259, (i - 4) * .029, w - .28, .008, .007)
    m.box("ivory", (a + b) / 2, 3.248, 0, b - a, .012, .07, .005)


def displays(car):
    """Triple panels above the seats on the sloped cornice, one node per wall."""
    spec = car["saloon"].get("lcds")
    if not spec:
        return
    for s, name in ((-1, "left"), (1, "right")):
        m = Batch()
        for x in spec["x"]["L" if s < 0 else "R"]:
            tilt = V((0, .247, s * -.227)).normalized()
            normal = V((0, -.227, -s * .247)).normalized()
            c = V((x, 3.092, s * 1.258))
            w = spec["w"]
            right = V((-s, 0, 0))
            for i in range(3):
                q = c + right * ((i - 1) * (w + .035))
                frame = [q + right * a + tilt * b for a, b in outline(w + .024, spec["h"] + .024, .008, 3)]
                m.solid("frit", [p + normal * .001 for p in frame], [p + normal * .008 for p in frame])
                m.panel(spec["materials"][i], q + normal * .0088, right, tilt, w, spec["h"])
        if m.faces:
            m.emit("saloon_lcd_wall_" + name)


def floor(m, car):
    spec = car["saloon"]["floor"]
    a, b = spec["from"], spec["to"]
    m.face("floor", [(a, FLOOR + .0012, 1.37), (b, FLOOR + .0012, 1.37), (b, FLOOR + .0012, -1.37), (a, FLOOR + .0012, -1.37)])
    for z in spec.get("lines", []):
        m.face("floor_line", [(a, FLOOR + .0024, z + .004), (b, FLOOR + .0024, z + .004), (b, FLOOR + .0024, z - .004), (a, FLOOR + .0024, z - .004)])
    for p in spec.get("patches", []):
        x0, z0, x1, z1 = p["rect"]
        y = FLOOR + p.get("lift", .0036)
        uv = [(x * p["uv"], z * p["uv"]) for x, z in ((x0, z1), (x1, z1), (x1, z0), (x0, z0))] if p.get("uv") else None
        m.face(p["material"], [(x0, y, z1), (x1, y, z1), (x1, y, z0), (x0, y, z0)], uv)
    for p in spec.get("decals", []):
        t = p.get("turn", 0) * pi / 180
        m.plate((p["x"], FLOOR + .006, p["z"]), (cos(t), 0, sin(t)), p["w"], p["h"], p["rect"], up=(sin(t), 0, -cos(t)), k="decals")
    # Skirting along both walls, broken at the doors.
    for s in BOTH:
        for x0, x1 in spec.get("skirting", []):
            m.box("inox", (x0 + x1) / 2, FLOOR + .045, s * 1.362, x1 - x0, .09, .006, .002)


def free_space(m, car):
    """Wheelchair and pushchair bay: two-tier rail, heater, call point, icons."""
    for item in car["saloon"].get("freeSpaces", []):
        s = -1 if item["side"] == "L" else 1
        a, b = item["from"], item["to"]
        for y, z in ((1.93, 1.27), (1.60, 1.27)):
            m.tube("inox", rounded([(a + .06, y, s * 1.362), (a + .06, y, s * z), (b - .06, y, s * z), (b - .06, y, s * 1.362)], .05, 6), .016, 14)
            for u in (a + .06, b - .06, (a + b) / 2):
                m.rod("inox", (u, y, s * 1.350), (u, y, s * 1.366), .031, 18)
            m.rod("inox", ((a + b) / 2, y, s * z), ((a + b) / 2, y, s * 1.36), .011, 12)
        m.box("inox", (a + b) / 2, 1.27, s * 1.31, b - a - .1, .2, .11, .014, 3)
        for i in range(int((b - a - .3) / .05)):
            m.box("rubber", a + .15 + i * .05, 1.27, s * 1.2545, .012, .12, .002)
        u = item.get("callX", b - .2)
        m.box("alloy", u, 2.12, s * 1.355, .15, .22, .024, .008, 3)
        m.box("red", u, 2.16, s * 1.341, .05, .05, .008, .004)
        for i in range(5):
            m.box("rubber", u, 2.05 + i * .012, s * 1.342, .07, .004, .002)


def posters(m, car):
    for p in car["saloon"].get("posters", []):
        s = -1 if p["side"] == "L" else 1
        z = s * p.get("z", 1.363)
        m.box("alloy", p["x"], p["y"], z, p["w"] + .03, p["h"] + .03, .008, .003)
        m.panel(p["material"], (p["x"], p["y"], z - s * .0052), (-s, 0, 0), UP, p["w"], p["h"])


def wall_plates(m, car):
    for p in car["saloon"].get("plates", []):
        s = -1 if p["side"] == "L" else 1
        m.plate((p["x"], p["y"], s * p.get("z", 1.361)), (-s, 0, 0), p["w"], p["h"], p["rect"], k=p.get("material", "labels"))


def end_walls(car):
    """Inner end bulkhead with sliding glass door. The door is parked open; slideZ closes it."""
    for item in car["saloon"].get("ends", []):
        d = item["end"]
        e = abs(car["body"]["rear"] if d < 0 else car["body"]["front"]) - .08
        k = item.get("material", "ivory")
        m = Batch()
        half = item.get("half", .43)
        x = d * (e - .055)
        for s in BOTH:
            m.box(k, d * (e - .085), 2.18, s * (half + 1.372) / 2, .02, 2.10, 1.372 - half, .006)
            m.box("inox", x, 2.10, s * (half - .012), .09, 1.94, .024, .006)
        m.box(k, d * (e - .085), 3.155, 0, .02, .30, 2 * half, .004)
        m.box("inox", x, 3.01, 0, .09, .03, 2 * half, .006)
        m.box("inox", x, FLOOR + .006, 0, .12, .012, 2 * half, .004)
        if item.get("screen"):
            y = item.get("screenY", 3.15)
            fw, fh = item.get("screenFrame", (.38, .22))
            m.box("frit", d * (e - .1), y, 0, .012, fh, fw, .005, 3)
        for p in item.get("frames", []):
            m.box("alloy", d * (e - .099), p["y"], p["z"], .008, p["h"] + .03, p["w"] + .03, .003)
            m.panel(p["material"], (d * (e - .1045), p["y"], p["z"]), (0, 0, d), UP, p["w"], p["h"])
        for p in item.get("plates", []):
            m.plate((d * (e - .0965), p["y"], p["z"]), (0, 0, d), p["w"], p["h"], p["rect"])
        for p in item.get("panels", []):
            # Lids and skirtings set on the wall: material, centre, size, thickness.
            m.box(p["material"], d * (e - .0955 - p.get("t", .006) / 2), p["y"], p["z"], p.get("t", .006), p["h"], p["w"], .002)
        label = "front" if d > 0 else "rear"
        m.emit("saloon_end_" + label)
        if item.get("screen"):
            lcd = Batch()
            lcd.panel(item["screen"], (d * (e - .1066), item.get("screenY", 3.15) + item.get("screenDy", 0), 0), (0, 0, d), UP, *item.get("screenSize", (.35, .197)))
            lcd.emit("saloon_lcd_end_" + label)
        door = Batch()
        w = 2 * half - .03
        c = d * (half + w / 2 + .008)
        xd = d * (e - .045)
        for z, dz in ((c - w / 2 + .035, .07), (c + w / 2 - .035, .07)):
            door.box("inox", xd, 2.065, z, .028, 1.85, dz, .006)
        for y, dy in ((1.24, .2), (2.96, .06)):
            door.box("inox", xd, y, c, .028, dy, w, .006)
        pane = item.get("leafWindow")
        if pane:
            # Solid leaf with one tall window in a dark rounded frame.
            a, b, v = pane["w"], pane["h"], pane["y"]
            y0, y1, half_w = 1.25, 2.99, w / 2 - .006
            for z0, z1, v0, v1 in ((-half_w, half_w, y0, v - b / 2), (-half_w, half_w, v + b / 2, y1), (-half_w, -a / 2, v - b / 2, v + b / 2), (a / 2, half_w, v - b / 2, v + b / 2)):
                door.box(pane["material"], xd, (v0 + v1) / 2, c + (z0 + z1) / 2, .034, v1 - v0, z1 - z0, .002)
            for side in BOTH:
                rings = [[(xd + side * q, v + t, c + u) for u, t in outline(a + g, b + g, .07 + g / 2, 6)] for q, g in ((.0176, .012), (.0190, .010), (.0190, -.04), (.004, -.05))]
                for p, q in zip(rings, rings[1:]):
                    door.join("frit", p, q)
            door.panel(item.get("pane", "glass_door"), (xd, v, c), (0, 0, 1), UP, a - .03, b - .03)
        elif item.get("leaf"):
            door.box(item["leaf"], xd, 2.12, c, .034, 1.74, w - .012, .004)
        else:
            door.panel(item.get("pane", "glass_door"), (xd, 2.135, c), (0, 0, 1), UP, w - .14, 1.59)
        for side in BOTH:
            door.box("inox", xd + side * .02, 2.05, c - d * (w / 2 - .035), .014, .4, .022, .006, 3)
        door.emit("gangway_door_" + label, (xd, 1.14, c), slideZ=-c)


def toilet(car):
    """Accessible toilet module: round-cornered pod, curved sliding door, full fittings."""
    spec = car["saloon"].get("toilet")
    if not spec:
        return
    s = -1 if spec["side"] == "L" else 1
    a, b, zi = spec["from"], spec["to"], spec["inner"]
    r, top = spec.get("radius", .32), 3.24
    wall, t = spec.get("material", "ivory"), .03
    out = Batch()
    # Plan curve from the outer wall at a, round the aisle corner(s), to the outer wall at b.
    plan = rounded([(a, 0, 1.36), (a, 0, zi), (b, 0, zi), (b, 0, 1.36)], r, 10)
    inner = rounded([(a + t, 0, 1.36), (a + t, 0, zi + t), (b - t, 0, zi + t), (b - t, 0, 1.36)], r - t, 10)
    d0, d1 = spec["door"]

    def rows(path, y):
        return [(p[0], y, s * p[2]) for p in path]
    lo = 1.135
    for path, k in ((plan, wall), (inner, "white")):
        # Split at the doorway: panels left, right and above.
        left = [p for p in path if p[2] > 1.0 and p[0] < (a + b) / 2 or p[0] < d0]
        right = [p for p in path if p[2] > 1.0 and p[0] > (a + b) / 2 or p[0] > d1]
        z = path[len(path) // 2][2]
        left.append(V((d0, 0, z)))
        right.insert(0, V((d1, 0, z)))
        for part in (left, right):
            out.strip(k, rows(part, lo), rows(part, top))
        out.strip(k, rows([V((d0, 0, z)), V((d1, 0, z))], 3.0), rows([V((d0, 0, z)), V((d1, 0, z))], top))
    for x in (d0, d1):
        out.box("inox", x, 2.07, s * (zi + t / 2), .035, 1.88, t + .024, .006)
    out.box("inox", (d0 + d1) / 2, 3.0, s * (zi + t / 2), d1 - d0 + .035, .03, t + .024, .006)
    out.box("inox", (d0 + d1) / 2, 1.137, s * (zi + t / 2), d1 - d0, .012, t + .03, .004)
    face = spec.get("face")
    if face:
        # Flat end towards the doorway: second panel colour and steel corner trims, no curve.
        for z0, z1, k in face["panels"]:
            out.box(k, b + .004, (lo + .16 + top) / 2, s * (z0 + z1) / 2, .008, top - lo - .16, z1 - z0 - .006, .002)
        out.box("inox", b + .005, lo + .08, s * (zi + 1.36) / 2, .010, .16, 1.36 - zi, .002)
        for z in face.get("trims", []):
            out.box("inox", b + .006, (lo + top) / 2, s * z, .012, top - lo, .022, .003)
        out.box("inox", b - .012, (lo + top) / 2, s * (zi + .012), .040, top - lo, .040, .008, 3)
        for p in face.get("plates", []):
            out.plate((b + .0095, p["y"], s * p["z"]), (0, 0, -1), p["w"], p["h"], p["rect"])
    # Door control: yellow plate with open and close buttons.
    x = spec.get("buttonX", d1 + .10)
    out.box("amber", x, 2.02, s * (zi - .006), .085, .34, .012, .005, 3)
    for y, k in ((2.12, "rubber"), (2.02, "cyan"), (1.92, "red")):
        out.rod("inox", (x, y, s * (zi - .012)), (x, y, s * (zi - .017)), .025, 20)
        out.rod(k, (x, y, s * (zi - .017)), (x, y, s * (zi - .021)), .019, 20)
    out.emit("toilet_module")
    room = Batch()
    cx, cz = (a + b) / 2, 1.0
    room.face("rubber", [(a + t, 1.137, s * (zi + t)), (b - t, 1.137, s * (zi + t)), (b - t, 1.137, s * 1.35), (a + t, 1.137, s * 1.35)])
    room.box("white", cx, 3.21, s * (zi + 1.36) / 2, b - a - .07, .02, 1.36 - zi - .06)
    room.box("lamp", cx, 3.197, s * cz, .5, .01, .12, .004)
    bx = spec.get("bowlX", a + .5)
    # Bowl facing the door side, cistern cabinet behind.
    room.box("white", a + .13, 1.52, s * 1.02, .19, .76, .62, .035, 4)
    room.lathe("white", (bx, 1.14, s * 1.02), (0, 1, 0), [(0, .115), (.05, .11), (.16, .105), (.27, .15), (.36, .19), (.39, .195)], 36)
    room.box("white", bx - .17, 1.40, s * 1.02, .2, .26, .30, .05, 4)
    seat = [(bx + .205 * cos(i * pi / 18) + (.05 if cos(i * pi / 18) > 0 else 0), 1.545, s * 1.02 + .185 * sin(i * pi / 18)) for i in range(37)]
    room.tube("white", seat, .024, 12)
    room.solid("white", *[[(p[0], y, p[2]) for p in seat[:-1]] for y in (1.515, 1.532)])
    room.rod("graphite", (bx + .02, 1.533, s * 1.02), (bx + .02, 1.5345, s * 1.02), .13, 32)
    room.box("white", bx - .235, 1.76, s * 1.02, .035, .42, .36, .016, 4, .12)
    for z in (.70, 1.33):
        room.tube("inox", rounded([(a + .05, 1.85, s * z), (bx + .32, 1.85, s * z), (bx + .32, 1.62, s * z), (a + .05, 1.62, s * z)] if z < 1 else
                                  [(bx - .1, 1.80, s * z), (bx + .35, 1.80, s * z), (bx + .35, 2.45, s * z)], .06, 6), .017, 14)
    # Corner basin with tap, mirror, paper holder, bin.
    wx = b - .22
    room.lathe("white", (wx, 1.80, s * 1.16), (0, 1, 0), [(0, .09), (.05, .15), (.11, .175), (.125, .18)], 32)
    room.lathe("cast", (wx, 1.926, s * 1.16), (0, 1, 0), [(0, .15), (.001, .15)], 32)
    room.box("white", wx, 1.50, s * 1.23, .22, .62, .2, .03, 3)
    room.tube("inox", rounded([(wx, 1.92, s * 1.31), (wx, 2.06, s * 1.31), (wx, 2.06, s * 1.2)], .04, 6), .013, 12)
    room.box("inox", wx, 2.42, s * 1.348, .32, .52, .008, .003)
    room.box("inox", bx + .33, 1.92, s * 1.335, .14, .14, .05, .012, 3)
    room.box("red", bx + .1, 2.16, s * 1.35, .06, .06, .014, .005)
    room.box("alloy", bx + .1, 2.16, s * 1.354, .11, .17, .01, .004)
    room.emit("toilet_interior")
    door = Batch()
    w = d1 - d0
    c = (d0 + d1) / 2
    z = s * (zi - .012)
    door.box(spec.get("doorMaterial", wall), c, 2.066, z, w - .01, 1.845, .016, .006, 3)
    door.box("inox", c + (w / 2 - .09), 2.05, z - s * .02, .022, .42, .018, .007, 3)
    for y in (1.165, 2.965):
        door.box("inox", c, y, z - s * .009, w - .01, .03, .003, .001)
    door.plate((c - .12, 2.42, z - s * .0085), (-s, 0, 0), .34, .17, spec["labelRect"])
    door.emit("toilet_door", (c, 1.14, z), slideX=-(w - .06))


def build(car):
    spec = car["saloon"]
    seats = spec["seats"]
    batches = {k: Batch() for k in ("saloon_benches", "luggage_racks", "tsurikawa", "saloon_ceiling", "saloon_floor", "saloon_fittings")}
    benches(batches["saloon_benches"], car, seats)
    racks(batches["luggage_racks"], car, [i for i in seats if i.get("rack") is not False])
    straps(batches["tsurikawa"], car)
    crossbars(batches["tsurikawa"], car)
    ceiling(batches["saloon_ceiling"], car)
    floor(batches["saloon_floor"], car)
    free_space(batches["saloon_fittings"], car)
    posters(batches["saloon_fittings"], car)
    wall_plates(batches["saloon_fittings"], car)
    for name, m in batches.items():
        if m.faces:
            m.emit(name)
    displays(car)
    end_walls(car)
    toilet(car)
