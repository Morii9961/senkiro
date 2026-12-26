"""Suburban saloon with flip-over seats and wide doorways.

Builds on saloon_transverse for the seats themselves and adds what such trains have instead of wood and hidden light:
cloth-covered screens behind the door-side seats with a folding seat let into them, moulded arm panels, tubular racks,
bare LED tubes on brackets, a slatted duct, twin screens hung across the aisle and steel end doors.

Written in true coordinates. car["saloon"] keys on top of saloon_transverse: screen, armPanel, backRail, rack, racks,
straps, lights, ceiling, twins, wallGrabs, endDoors. Keys: docs/dispatch/reports/p4-fleet-batch-2.md.
"""
import kit
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline
from saloon_transverse import closed, floor_sheet, framed_hole, pillow, posters, seat_pair, trims, turned
from surface import offset


def arm_panel(m, a, floor, x, d, z, s):
    """Moulded aisle panel: arm rest that curls over at the front, ribbed foot. z is its inner face."""
    prof = [(p.x, p.y) for p in spline([(u, floor + v, 0) for u, v in a["profile"]], 6)]
    shape = turned(closed(prof, .006, 2), x, d)
    t, k, e = a["t"], a["material"], .010
    zs = [(0, -e), (e, 0), (t - e, 0), (t, -e)]
    rows = [[(p, q, z - s * w) for p, q in (offset(shape, g) if g else shape)] for w, g in zs]
    for p, q in zip(rows, rows[1:]):
        m.join(k, *((q, p) if s > 0 else (p, q)))
    m.face(k, rows[0] if s > 0 else rows[0][::-1])
    m.face(k, rows[-1][::-1] if s > 0 else rows[-1])
    # Ribs across the foot of the panel.
    u0, u1 = a["ribs"][0], a["ribs"][1]
    for i in range(a["ribs"][3]):
        y = floor + a["ribs"][2] + i * .017
        m.box(k, x + d * (u0 + u1) / 2, y, z - s * (t + .001), u1 - u0, .008, .006, .002)


def back_rail(m, r, floor, x, d, z0, s, w):
    """Grab loop on the aisle corner of a seat back."""
    pts = [(x + d * u, floor + y, z0 - s * (w + q)) for u, y, q in r["path"]]
    m.tube(r["material"], spline(pts, 6), r["r"], 12)


def screen(m, c, floor, wall, x, d, s):
    """Cloth screen between a door-side seat and the doorway. x is its seat-side face, d points to the door."""
    t, w = c["t"], c["w"]
    lo, hi, kick = floor + c["bottom"], floor + c["top"], floor + c["kick"]
    z0, z1 = wall - .010, wall - w
    uv = c.get("uv", 4)
    # Steel box below, frame round the cloth, padded cloth faces.
    m.box(c["steel"], x + d * t / 2, (floor + .004 + kick) / 2, s * (z0 + z1 + .03) / 2, t + .02, kick - floor - .004, z0 - z1 - .03, .006, 3)
    m.box("seam_dark", x + d * (t + .0105), floor + .15, s * (z0 + z1) / 2, .001, .004, w * .80, 0)
    m.box(c["frame"], x + d * t / 2, (lo + hi) / 2, s * (z0 + z1) / 2, t, hi - lo, z0 - z1, .012, 4)
    prof = [(t - .004, lo + .016), (t + .010, lo + .022), (t + .010, hi - .022), (t - .004, hi - .016)]
    loop = turned(closed(prof, .006, 3), x, d)
    pillow(m, loop, [(-s * (z0 - z1 - .032), c["cloth"])], s * (z0 - .016), uv, .012)
    # Folding seat: dark joint, back pad, rolled cushion in front of it.
    f = c.get("fold")
    if f:
        zc, y0, y1 = s * (z0 + z1) / 2, floor + f["y0"], floor + f["y1"]
        fw = f["w"]
        face = x + d * (t + .0102)

        def ring(g, q):
            return [(face + d * q, (y0 + y1) / 2 + b, zc + a) for a, b in outline(fw - 2 * g, y1 - y0 - 2 * g, .045 - g, 6)]
        rows = [ring(0, 0), ring(.001, .003), ring(.007, .003), ring(.008, .0005)]
        for a, b in zip(rows, rows[1:]):
            m.join("seam_dark", a, b)
        roll = closed([(t + .008, y1 - .15), (t + .046, y1 - .155), (t + .062, y1 - .10), (t + .050, y1 - .045), (t + .008, y1 - .038)], .022, 5)
        pillow(m, turned(roll, x, d), [(-s * (fw - .05), c["cloth"])], zc + s * (fw - .05) / 2, uv, .025)
        for e in BOTH:
            m.rod("cast", (x + d * (t + .012), y0 + .05, zc + e * (fw / 2 - .02)), (x + d * (t + .020), y0 + .05, zc + e * (fw / 2 - .02)), .010, 14)
    p = c.get("plate")
    if p:
        m.box("alloy", x + d * (t + .0125), floor + p["y"], s * (z1 + p["z"]), .003, p["h"], p["w"], .001)
        m.plate((x + d * (t + .0145), floor + p["y"], s * (z1 + p["z"])), (0, 0, -d), p["w"] - .004, p["h"] - .004, p["rect"], k=p.get("material", "labels"))
    r = c["rail"]
    y, u = floor + r["y"], x + d * t / 2
    za, zb = s * (z0 - .05), s * (z1 + .035)
    m.tube(r["material"], rounded([(u, hi - .01, za), (u, y, za), (u, y, zb), (u, hi - .01, zb)], r["bend"], 8), r["r"], 16)
    for z in (za, zb):
        m.rod(r["material"], (u, hi - .002, z), (u, hi + .008, z), r["r"] * 1.45, 20)


def racks(m, car, spec, floor, wall):
    """Open rack of round tubes between moulded end cheeks that sweep up to the cornice."""
    r = spec["rack"]
    y, front = floor + r["y"], r["front"]
    for x0, x1, side in spec["racks"]:
        for s, name in SIDES:
            if name not in side:
                continue
            n = r["tubes"]
            for i in range(n):
                z = front + (wall - .05 - front) * i / (n - 1)
                rise = .012 * (i / (n - 1))
                m.rod(r["material"], (x0 + .02, y + rise, s * z), (x1 - .02, y + rise, s * z), r["r"] if i else r["r"] * 1.35, 14)
            joints = max(1, round((x1 - x0) / 1.3))
            for i in range(joints + 1):
                x = x0 + (x1 - x0) * i / joints
                end = i in (0, joints)
                k, t = (r["cheek"], .030) if end else (r["material"], .012)
                sec = [(y - .016, wall + .01), (y - .022, front + .02), (y - .006, front - .022), (y + .018, front - .014), (y + .026, front + .05)]
                sec += [(y + .05, wall - .12), (y + .19, wall - .055), (y + .30, wall - .045), (y + .30, wall + .01)] if end else [(y + .03, wall + .01)]
                m.solid(k, *[[(x + e * t / 2, a, s * b) for a, b in sec] for e in BOTH])


def straps(m, spec, floor):
    """Close row of hand straps on a steel bar: cream loop over the bar, coloured sleeve and ring."""
    r = spec["straps"]
    y, z = floor + r["y"], r["z"]
    for s in BOTH:
        for a, b in r["spans"]:
            m.rod("inox", (a, y, s * z), (b, y, s * z), r["r"], 16)
            n = round((b - a) / r["pitch"])
            for i in range(n):
                u = a + (b - a) * (i + .5) / n
                h = y - r["drop"]
                for e in BOTH:
                    m.solid("belt", *[[(u + q, v, s * z + e * w) for v, w in ((y + .010, .020), (y - .02, .021), (h, .006), (h, .002), (y - .02, .0165), (y + .010, .0165))] for q in (-.013, .013)])
                m.box("belt", u, y + .014, s * z, .027, .008, .040, .003, 3)
                m.box("strap", u, h - .045, s * z, .034, .110, .026, .010, 4)
                for e in BOTH:
                    m.solid("belt", *[[(u + q, v, s * z + e * w) for v, w in ((h - .095, .003), (h - .135, .012), (h - .135, .007), (h - .095, 0))] for q in (-.010, .010)])
                rad = r["ring"]
                ring = [(u, h - .125 - rad + rad * cos(t), s * z + rad * sin(t)) for t in (j * pi / 14 for j in range(29))]
                m.tube("strap", ring, .0105, 10)


def overhead(m, spec, wall):
    """Wall cornice and vaulted white panels, LED tubes on brackets, flat duct with slatted fields."""
    c = spec["ceiling"]
    a, b = c["from"], c["to"]
    vault = [(q.x, q.y) for q in spline([(y, z, 0) for y, z in c["vault"]], 6)]
    n = c["panels"]
    step = (b - a) / n
    for s in BOTH:
        m.strip("ceiling", *[[(x, y, s * z) for y, z in vault] for x in ((a, b) if s > 0 else (b, a))])
        for j in range(1, n):
            x = a + step * j
            m.strip("seam_light", *[[(x + q, y - .0006, s * (z - .0006)) for y, z in vault] for q in ((-.0015, .0015) if s > 0 else (.0015, -.0015))])
        # Longitudinal joint between cornice and vault.
        y, z = c["joint"]
        m.box("seam_light", (a + b) / 2, y, s * z, b - a, .006, .004, 0)
        for x, f in ((a, 1), (b, -1)):
            m.face("ceiling", [(x, y, s * z) for y, z in vault] + [(x, c["y"] + .10, s * vault[-1][1]), (x, c["y"] + .10, s * (wall + .04)), (x, vault[0][0], s * (wall + .04))])
        # Duct edge.
        m.box(c["edge"], (a + b) / 2, c["y"] + .012, s * (c["half"] + .010), b - a, .040, .024, .005, 3)
        q = c["tubes"]
        k = max(1, round((b - a - .2) / q["pitch"]))
        w = (b - a - .2) / k
        for i in range(k):
            x0, x1 = a + .1 + w * i + .045, a + .1 + w * (i + 1) - .045
            m.rod("lamp", (x0, q["y"], s * q["z"]), (x1, q["y"], s * q["z"]), q["r"], 18)
            m.box("white", (x0 + x1) / 2, q["y"] + q["r"] + .010, s * q["z"], x1 - x0 + .05, .022, .036, .004, 3)
        # Brackets that hold tube ends and strap bar.
        bar_y, bar_z = spec["floorY"] + spec["straps"]["y"], spec["straps"]["z"]
        for i in range(k + 1):
            x = a + .1 + w * i
            sec = [(q["y"] + .055, q["z"] + .045), (q["y"] - .030, q["z"] + .030), (bar_y - .018, bar_z + .012), (bar_y - .018, bar_z - .016), (bar_y + .020, bar_z - .020), (q["y"] + .055, q["z"] - .11)]
            m.solid("white", *[[(x + e * .007, v, s * z) for v, z in sec] for e in BOTH])
            m.rod("white", (x - .032, q["y"], s * q["z"]), (x + .032, q["y"], s * q["z"]), q["r"] + .006, 20)
    # Duct: plain grey plates alternate with slatted fields.
    y, h = c["y"], c["half"]
    for j in range(n):
        x0, x1 = a + step * j, a + step * (j + 1)
        if j % 2 == c.get("phase", 0):
            m.box(c["plate"], (x0 + x1) / 2, y + .010, 0, x1 - x0 - .004, .018, 2 * h, .002)
            for x in (x0 + .06, x1 - .06):
                for z in (-h + .05, h - .05):
                    m.rod("cast", (x, y - .001, z), (x, y + .002, z), .006, 10)
            continue
        m.box("frit", (x0 + x1) / 2, y + .050, 0, x1 - x0, .008, 2 * h)
        for i in range(c["slats"]):
            z = -h + .02 + (2 * h - .04) * i / (c["slats"] - 1)
            m.box(c["slat"], (x0 + x1) / 2, y + .012, z, x1 - x0 - .01, .024, .010, .002)
        for x in (x0 + .012, (x0 + x1) / 2, x1 - .012):
            m.box(c["slat"], x, y + .014, 0, .022, .020, 2 * h - .01, .002)


def twins(spec, car):
    """Two wide screens in one white housing across the aisle, faces leaning down towards the passengers."""
    t = spec["twins"]
    nodes = {k: Batch() for k in ("left", "right")}
    body = Batch()
    w, h, top, lean = t["w"], t["h"], t["top"], t["lean"]
    for x in t["x"]:
        # Trapezium in side view, rounded lower edge, wedge-shaped ends.
        half0, half1, low = t["depth"] / 2, t["depth"] / 2 - h * sin(lean) / cos(lean) * .9, top - h
        sec = [(q.x, q.y) for q in rounded([(0, top, 0), (half0, top, 0), (half1, low, 0), (-half1, low, 0), (-half0, top, 0), (0, top, 0)], .022, 5)][1:-1]
        rows = [[(x + u, y, z) for u, y in sec] for z in (-w / 2, w / 2)]
        body.solid(t["material"], *rows)
        for d in BOTH:
            n = V((d * cos(lean), -sin(lean), 0))
            up = V((d * sin(lean), cos(lean), 0))
            right = V((0, 0, -d))
            c = V((x + d * (half0 + half1) / 2, (top + low) / 2, 0)) + n * .002
            glass = [c + right * a + up * b for a, b in outline(w - .13, t["screen"][1] + .050, .010, 4)]
            body.join("bezel", [p - n * .006 for p in glass], glass)
            body.face("bezel", glass)
            for name, k, e in (("left", t["materials"][0], -1), ("right", t["materials"][1], 1)):
                nodes[name].panel(k, c + n * .0012 + right * (e * (t["screen"][0] / 2 + t["gap"])), right, UP if lean == 0 else up, *t["screen"])
    body.emit("saloon_screen_mounts")
    nodes["left"].emit("saloon_lcd_left")
    nodes["right"].emit("saloon_lcd_right")


def wall_grabs(m, spec, wall):
    """Bowed handles on the wall beside the doorways."""
    g = spec["wallGrabs"]
    f = spec["floorY"]
    for s in BOTH:
        for x, d in g["x"]:
            y0, y1 = f + g["y"][0], f + g["y"][1]
            m.tube(g["material"], spline([(x, y0, s * (wall + .004)), (x + d * .004, y0 + .012, s * (wall - .035)), (x + d * .020, y0 + .06, s * (wall - .060)), (x + d * .020, y1 - .06, s * (wall - .060)), (x + d * .004, y1 - .012, s * (wall - .035)), (x, y1, s * (wall + .004))], 7), g["r"], 14)
            for y in (y0, y1):
                m.rod(g["material"], (x, y, s * (wall - .010)), (x, y, s * (wall + .004)), g["r"] * 1.6, 18)


def end_walls(car, spec, floor, wall):
    """Plain moulded end wall with a narrow steel door. slideZ on the door closes it."""
    for item in spec["endDoors"]:
        d = item["end"]
        e = abs(car["body"]["rear"] if d < 0 else car["body"]["front"])
        x = d * (e - item["depth"])
        k, half, y1, top = item["material"], item["half"], floor + item["doorTop"], floor + item["top"]
        m = Batch()
        for s in BOTH:
            m.box(k, x, (floor + top) / 2, s * (half + wall + .02) / 2, .020, top - floor, wall + .02 - half, .001)
            m.box(item["steel"], x - d * .006, (floor + y1) / 2, s * (half + .020), .034, y1 - floor, .052, .008, 4)
            m.box("skirting", x - d * .012, floor + .05, s * (half + wall) / 2, .010, .10, wall - half - .05, .002)
        m.box(k, x, (y1 + top) / 2, 0, .020, top - y1, 2 * half + .002, .001)
        m.box(item["steel"], x - d * .006, y1 + .022, 0, .034, .052, 2 * half + .09, .008, 4)
        m.box("inox", x + d * .02, floor + .006, 0, .10, .012, 2 * half, .003)
        for p in item.get("frames", []):
            m.box("alloy", x - d * .013, floor + p["y"], p["z"], .008, p["h"] + .03, p["w"] + .03, .003, 3)
            m.panel(p["material"], (x - d * .0175, floor + p["y"], p["z"]), (0, 0, d), UP, p["w"], p["h"])
        for p in item.get("plates", []):
            m.plate((x - d * .0125, floor + p["y"], p["z"]), (0, 0, d), p["w"], p["h"], p["rect"], k=p.get("material", "labels"))
        name = "front" if d > 0 else "rear"
        m.emit("saloon_end_" + name)
        leaf = Batch()
        w, g = 2 * half + .02, item["window"]
        c, xd = d * (half + w / 2 + .012), d * (e - item["depth"] + .034)
        lo, hi, yc = floor + .012, y1 - .004, floor + g["y"]
        for z0, z1, ya, yb in ((-w / 2, w / 2, lo, yc - g["h"] / 2), (-w / 2, w / 2, yc + g["h"] / 2, hi), (-w / 2, -g["w"] / 2, yc - g["h"] / 2, yc + g["h"] / 2), (g["w"] / 2, w / 2, yc - g["h"] / 2, yc + g["h"] / 2)):
            leaf.box(item["steel"], xd, (ya + yb) / 2, c + (z0 + z1) / 2, .030, yb - ya, z1 - z0, .001)
        for q in BOTH:
            framed_hole(leaf, "rubber", xd + q * .015, q, c, yc, g["w"] - .004, g["h"] - .004, g["r"], .014, "glass_door" if q > 0 else None)
            ring = [(xd + q * .0152, yc + v, c + u) for u, v in outline(g["w"], g["h"], g["r"], 8)]
            for i, (_, yy, z) in enumerate(ring):
                if i % 9:
                    leaf.face(item["steel"], [ring[i - 1], ring[i], (ring[i][0], yc + (g["h"] / 2 if yy > yc else -g["h"] / 2), c + (g["w"] / 2 if z > c else -g["w"] / 2))])
            hz = c - d * (w / 2 - .055)
            leaf.box("inox", xd + q * .018, floor + 1.0, hz, .008, .34, .045, .003, 3)
            leaf.tube("inox", rounded([(xd + q * .018, floor + 1.14, hz), (xd + q * .050, floor + 1.14, hz), (xd + q * .050, floor + .86, hz), (xd + q * .018, floor + .86, hz)], .015, 5), .009, 12)
        leaf.emit("gangway_door_" + name, (xd, floor, c), slideZ=-c)


def build(car):
    spec = car["saloon"]
    floor, wall = spec["floorY"], spec["wallZ"]
    seat = spec["seat"]
    with kit.plain():
        parts = {k: Batch() for k in ("saloon_seats", "luggage_racks", "tsurikawa", "saloon_ceiling", "saloon_floor", "saloon_fittings")}
        m = parts["saloon_seats"]
        for row in spec["rows"]:
            for s, side in SIDES:
                if side not in row.get("sides", "LR"):
                    continue
                cloth = {"plain": spec["priorityCloth"], "pattern": spec["priorityCloth"]} if side in row.get("priority", "") else {}
                seat_pair(m, {**seat, **cloth, "board": None, "handle": None}, floor, wall, row["x"], row["dir"], s, False)
                z0 = s * (wall - seat["wallGap"])
                arm_panel(m, spec["armPanel"], floor, row["x"], row["dir"], z0 - s * (seat["width"] + .004), s)
                if row.get("board"):
                    screen(m, spec["screen"], floor, wall, row["x"] - row["dir"] * spec["screen"]["at"], -row["dir"], s)
                else:
                    back_rail(m, spec["backRail"], floor, row["x"], row["dir"], z0, s, seat["width"])
        racks(parts["luggage_racks"], car, spec, floor, wall)
        straps(parts["tsurikawa"], spec, floor)
        overhead(parts["saloon_ceiling"], spec, wall)
        floor_sheet(parts["saloon_floor"], car, spec, floor, wall)
        posters(parts["saloon_fittings"], car, spec, floor, wall)
        trims(parts["saloon_fittings"], car, spec, floor, wall)
        wall_grabs(parts["saloon_fittings"], spec, wall)
        for p in spec.get("plates", []):
            s = -1 if p["side"] == "L" else 1
            parts["saloon_fittings"].plate((p["x"], floor + p["y"], s * (wall - p.get("lift", .0015))), (-s, 0, 0), p["w"], p["h"], p["rect"], k=p.get("material", "labels"))
        # Seat boxes, floor and skirting follow the inward lean of the lower side.
        lower = {k: parts.pop(k) for k in ("saloon_seats", "saloon_floor")}
        for name, b in parts.items():
            if b.faces:
                b.emit(name)
        with kit.taper(car["body"].get("taper")):
            for name, b in lower.items():
                b.emit(name)
        twins(spec, car)
        end_walls(car, spec, floor, wall)
