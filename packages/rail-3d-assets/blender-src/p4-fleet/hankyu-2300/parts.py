"""Hankyu 2300 (2nd gen) front: smooth curved vertical face, continuous maroon brow,
top 2x4 twin LED headlight box, lower horizontal tapered marker/tail strips, cream dome.

Measured on Wikimedia Commons photos (2400, 2303, 2302, 2300F) and RailFile.jp 2300F side elevations.
No commercial PRiVACE headmark or Hankyu corporate emblem is reproduced.
"""

import desk
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline
from surface import Plan, box, fill, frame, loop, mirrored, offset, ring

UP_V = V(UP)


def curve(points, n):
    """n + 1 points at equal arc length along a spline through (z, y) points."""
    p = [(q.x, q.y) for q in spline([(a, b, 0) for a, b in points], 10)]
    run = [0]
    for a, b in zip(p, p[1:]):
        run.append(run[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5)
    out = []
    for i in range(n + 1):
        d = run[-1] * i / n
        j = next((k for k in range(1, len(run)) if run[k] >= d - 1e-9), len(run) - 1)
        t = (d - run[j - 1]) / max(1e-9, run[j] - run[j - 1])
        out.append((p[j - 1][0] + (p[j][0] - p[j - 1][0]) * t, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * t))
    return out


class Front:
    def __init__(self, car):
        self.n = car["nose"]
        self.plan = Plan(self.n["plan"])
        self.m, self.glass, self.fit = Batch(), Batch(), Batch()
        self.lights = {}

    def outline(self, points):
        return loop([(self.plan.u(z), y, r) for z, y, r in points])

    def brow(self):
        return [(self.plan.u(z), y) for z, y in curve(self.n["brow"], 28)]


def clip(points, y, above):
    out = []
    for p, q in zip(points, points[1:] + points[:1]):
        a, b = (p[1] >= y) == above, (q[1] >= y) == above
        if a:
            out.append(p)
        if a != b:
            t = (y - p[1]) / (q[1] - p[1])
            out.append((p[0] + (q[0] - p[0]) * t, y))
    return out


def face(car, f):
    """Continuous curved maroon front with wide rounded side windows, central door,
    top twin-pocket headlight bezel, and lower horizontal tapered lamp housings."""
    n, m, plan = f.n, f.m, f.plan
    foot = n["foot"]
    edge = plan.length
    brow = f.brow()
    d = n["door"]
    opening = loop([
        (-d["half"], d["y0"], 0.045),
        (d["half"], d["y0"], 0.045),
        (d["half"], d["y1"], 0.065),
        (-d["half"], d["y1"], 0.065),
    ])
    # Top headlight bezel plate (pale silver/grey rounded rect)
    hl = n["headlight"]
    hl_outer = loop([
        (-hl["w"] / 2, hl["y"] - hl["h"] / 2, hl["r"]),
        (hl["w"] / 2, hl["y"] - hl["h"] / 2, hl["r"]),
        (hl["w"] / 2, hl["y"] + hl["h"] / 2, hl["r"]),
        (-hl["w"] / 2, hl["y"] + hl["h"] / 2, hl["r"]),
    ])
    # Center strip (between u=0 and u=window inner edge) - continuous maroon across door & headlight!
    # Cut half-sheets cleanly on both sides of z=0 with door & headlight hole mirrored.
    u_door = plan.u(d["half"])
    window = f.outline(n["window"]["outline"])
    lamp = n["cluster"]
    # Lower horizontal tapered bezel: outer vertical edge taller slightly? Sleek horizontal trapezoid.
    uc = plan.u(lamp["z"])
    lw, lh, tap = lamp["recess"][0] / 2, lamp["recess"][1] / 2, lamp.get("taper", 0.012)
    dish = loop([
        (uc - lw, lamp["y"] - lh - 0.008, 0.018),
        (uc + lw, lamp["y"] - lh + tap, 0.018),
        (uc + lw, lamp["y"] + lh - tap * 0.2, 0.018),
        (uc - lw, lamp["y"] + lh - 0.006, 0.018),
    ])
    w, t = n["window"]["frame"]
    inner = offset(window, -w)
    clear = n["window"]["clear"]

    # Single continuous curved maroon sheet for seamless normals across the entire front face.
    full_poly = [(-edge, foot), (edge, foot)] + brow[::-1] + [(-u, y) for u, y in brow[1:]]
    holes = [opening, offset(hl_outer, -0.004)]
    for s in BOTH:
        def on(points):
            return points if s > 0 else mirrored(points)
        holes += [on(offset(window, -0.006)), on(dish)]
    fill(m, "maroon", plan, full_poly, holes, 0.045)

    for s in BOTH:
        def on(points):
            return points if s > 0 else mirrored(points)
        # Silver rounded frame around side windscreen
        frame(m, "sash", plan, on(window), w, t)
        zone = offset(inner, -0.004)
        upper = clip(zone, clear, True)
        lower = clip(zone, clear, False)
        fill(m, "mask", plan, on(upper), step=0.06, lift=-0.004)
        fill(f.glass, "cab_glass", plan, on(lower), step=0.06, lift=-0.004)
        m.join("rubber", ring(plan, on(zone), -0.0045), ring(plan, on(inner), 0))
        lower_lamp(f, on, dish, s)

    # Top central headlight bezel & 2x4 LED matrices
    headlight_box(f, hl, hl_outer)
    # Central maroon gangway door leaf
    door(f, opening, d)


def headlight_box(f, hl, hl_outer):
    """Silver rounded plate with 2 side-by-side recessed dark housings, each holding 2x4 round LED lenses.
    Bottom row (4 per side = 8 total) lit cool-warm white on front running; top row dark (high beam off)."""
    m, plan = f.m, f.plan
    lift = 0.008
    # Silver outer bezel plate
    p_z, p_w, p_h, p_r = hl["pocket"]
    holes = []
    for s in BOTH:
        holes.append(loop([
            (s * p_z - p_w / 2, hl["y"] - p_h / 2, p_r),
            (s * p_z + p_w / 2, hl["y"] - p_h / 2, p_r),
            (s * p_z + p_w / 2, hl["y"] + p_h / 2, p_r),
            (s * p_z - p_w / 2, hl["y"] + p_h / 2, p_r),
        ]))
    m.join("lamp_plate", ring(plan, hl_outer, -0.014), ring(plan, hl_outer, lift))
    fill(m, "lamp_plate", plan, hl_outer, holes, 0.035, lift)
    # Dark interior pockets & 2x4 round LED cells
    dx, dy, r_led = hl["pitchX"], hl["pitchY"], hl["ledR"]
    for s, hole in zip(BOTH, holes):
        m.join("frit", ring(plan, hole, lift), ring(plan, offset(hole, -0.005), -0.022))
        fill(m, "frit", plan, offset(hole, -0.005), step=0.035, lift=-0.022)
        lit_batch = f.lights.setdefault(s, {}).setdefault("top", Batch())
        for row in (0, 1):
            y_led = hl["y"] + (row - 0.5) * dy
            is_lit = row == 0  # Bottom row lit (low beam)
            for col in range(4):
                z_led = s * p_z + (col - 1.5) * dx
                c = V(plan.place(z_led, y_led, -0.021))
                # Chrome reflector ring
                m.lathe("inox", c, (1, 0, 0), [(0, r_led + 0.003), (0.010, r_led + 0.003), (0.012, r_led)], 16)
                b = lit_batch if is_lit else m
                b.lathe(
                    "head" if is_lit else "lens_dark",
                    c + V((0.003, 0, 0)),
                    (1, 0, 0),
                    [(0, r_led), (0.008, r_led - 0.001), (0.012, r_led * 0.45)],
                    14,
                )
    # Clear cover glass over bezel pockets
    for hole in holes:
        fill(f.glass, "lamp_glass", plan, offset(hole, -0.002), step=0.035, lift=lift - 0.001)


def lower_lamp(f, on, dish, s):
    """Sleek horizontal tapered lower bezel: upper cool-white marker strip + lower red tail strip."""
    n, m, plan = f.n["cluster"], f.m, f.plan
    deep = -0.026
    floor = offset(dish, -0.014)
    m.join("maroon", ring(plan, on(floor), deep), ring(plan, on(offset(dish, -0.003)), -0.003))
    m.join("maroon", ring(plan, on(offset(dish, -0.003)), -0.003), ring(plan, on(dish), 0))
    fill(m, "frit", plan, on(floor), step=0.04, lift=deep)
    # Bright chrome rim around tapered housing
    frame(m, "sash", plan, on(dish), 0.016, 0.012, -0.004)
    head, tail = Batch(), Batch()
    u = plan.u(n["z"])
    lw, lh = n["strip"]
    # Upper thin strip = white marker light; lower thin strip = red tail light
    box(head, "head", plan, s * u, n["y"] + lh * 0.56, lw, lh, deep + 0.004, deep + 0.016, 0.004)
    box(tail, "tail", plan, s * u, n["y"] - lh * 0.56, lw * 0.94, lh, deep + 0.004, deep + 0.016, 0.004)
    f.lights.setdefault(s, {}).update({"head": head, "tail": tail})
    # Flush clear cover glass
    fill(f.glass, "lamp_glass", plan, on(offset(dish, -0.012)), step=0.04, lift=0.001)


def door(f, opening, d):
    """Central maroon gangway door with silver-framed tall rounded window, gasket seam, handle & kick plate."""
    m, plan, fit = f.m, f.plan, f.fit
    back = -0.008
    leaf = offset(opening, -0.008)
    win = loop([
        (d["window"][3] - d["window"][0] / 2, d["window"][2] - d["window"][1] / 2, 0.08),
        (d["window"][3] + d["window"][0] / 2, d["window"][2] - d["window"][1] / 2, 0.08),
        (d["window"][3] + d["window"][0] / 2, d["window"][2] + d["window"][1] / 2, 0.08),
        (d["window"][3] - d["window"][0] / 2, d["window"][2] + d["window"][1] / 2, 0.08),
    ])
    fill(m, "rubber", plan, opening, [offset(win, -0.024)], 0.09, -0.019)
    fill(m, "maroon", plan, leaf, [offset(win, -0.005)], 0.06, back)
    m.join("maroon", ring(plan, leaf, back - 0.010), ring(plan, leaf, back))
    frame(m, "sash", plan, win, 0.028, 0.008 + back + 0.004, back)
    zone = offset(win, -0.029)
    m.join("rubber", ring(plan, zone, back - 0.006), ring(plan, offset(win, -0.024), back))
    fill(f.glass, "cab_glass", plan, zone, step=0.08, lift=back - 0.005)
    m.join("cabwall", ring(plan, offset(win, -0.029), back - 0.045), ring(plan, offset(win, -0.026), back - 0.008))
    # Hinges on door edge
    for z in (-d["half"] + 0.02, d["half"] - 0.02):
        for y in d["hinges"]:
            box(m, "sash", plan, z, y, 0.011, 0.11, back, back + 0.010, 0.003)
    # Stainless handle
    z, y = d["handle"]
    box(fit, "inox", plan, z, y, 0.022, 0.145, back, back + 0.010, 0.007)
    a, b = plan.place(z, y + 0.052, back + 0.008), plan.place(z, y - 0.052, back + 0.008)
    fit.tube("inox", rounded([a, (a[0] + 0.036, a[1], a[2]), (b[0] + 0.036, b[1], b[2]), b], 0.016, 6), 0.0085, 12)
    # Flush bottom door edge with dark rubber seam (no thick protruding kick bar)


def signs(car, f):
    """Two dot-matrix signs behind upper glass: destination on reader's left (+Z), type on right (-Z)."""
    for item in f.n["signs"]:
        b = Batch()
        c = V(f.plan.place(f.plan.u(item["z"]), item["y"], -0.0032))
        _, _, nx, nz = f.plan.at(f.plan.u(item["z"]))
        right = V((nz, 0, -nx))
        shape = outline(item["w"], item["h"], item["r"], 7)
        b.face(
            item["material"],
            [c + right * a + UP_V * v for a, v in shape],
            [(a / item["w"] + 0.5, v / item["h"] + 0.5) for a, v in shape],
        )
        b.emit(item["node"])


def fittings(car, f):
    """Stainless front step bars, car number, twin-arm wipers and crew-door ladders."""
    n, fit, plan = f.n, f.fit, f.plan
    for s in BOTH:
        q = n["step"]
        u0, u1 = plan.u(q["z"][0]), plan.u(q["z"][1])
        sec = [
            (0, q["y"][0]),
            (q["out"] - 0.008, q["y"][0]),
            (q["out"], q["y"][0] + 0.008),
            (q["out"], q["y"][1] - 0.008),
            (q["out"] - 0.008, q["y"][1]),
            (0, q["y"][1]),
        ]
        rows = [[plan.place(s * (u0 + (u1 - u0) * i / 8), y, e) for e, y in sec] for i in range(9)]
        for p, r in zip(rows, rows[1:]):
            fit.join("inox", *((p, r) if s > 0 else (r, p)))
        fit.face("inox", rows[0][::-1] if s > 0 else rows[0])
        fit.face("inox", rows[-1] if s > 0 else rows[-1][::-1])
        # Anti-slip dark tread pad on top face of projecting step bar
        t_rows = [[plan.place(s * (u0 + 0.01 + (u1 - u0 - 0.02) * i / 8), q["y"][1] + 0.001, e) for e in (0.008, q["out"] - 0.012)] for i in range(9)]
        for p, r in zip(t_rows, t_rows[1:]):
            fit.join("graphite", *((p, r) if s > 0 else (r, p)))
    for a in n.get("ladders", []):
        for s in BOTH:
            for d in BOTH:
                fit.box("ladder", a["x"] + d * a["w"] / 2, (a["y0"] + a["y1"]) / 2, s * a["z"], 0.040, a["y1"] - a["y0"], 0.012, 0.002)
            for i in range(a["rungs"]):
                y = a["y0"] + 0.012 + (a["y1"] - a["y0"] - 0.024) * i / a["rungs"]
                fit.box("ladder", a["x"], y, s * (a["z"] + 0.012), a["w"], 0.022, 0.050, 0.004)
            fit.box("ladder", a["x"] - a["w"] - 0.06, 0.60, s * (a["z"] - 0.06), 0.055, 0.62, 0.05, 0.006)
            fit.box("graphite", a["x"] - a["w"] - 0.06, 0.34, s * (a["z"] - 0.06), 0.12, 0.10, 0.09, 0.01)
    # 4-digit car number below reader's left (+Z) windscreen
    t = n["number"]
    wide = t["w"] / 4
    rx, ry, rw, rh = t["rect"]
    for i in range(4):
        u = plan.u(t["z"]) + (1.5 - i) * wide
        c = plan.place(u, t["y"], 0.0025)
        _, _, nx, nz = plan.at(u)
        fit.plate(c, (nz, 0, -nx), wide, t["h"], [rx + rw * i / 4, ry, rw / 4, rh], inset=0, k="decals")
    for item in n["wipers"]:
        wiper(plan, item)


def wiper(plan, item):
    m = Batch()
    pz, py = item["pivot"]
    tz, ty = item["tip"]
    out = item.get("out", 0.040)

    def p(z, y, d):
        return V(plan.place(plan.u(z), y, d))

    base = p(pz, py, 0)
    m.rod("rubber", base, p(pz, py, out), 0.020, 18)
    m.rod("cast", p(pz, py, out - 0.004), p(pz, py, out + 0.008), 0.014, 6)
    dz, dy = tz - pz, ty - py
    size = max(1e-6, (dz * dz + dy * dy) ** 0.5)
    nz, ny = -dy / size * 0.015, dz / size * 0.015
    for k, r in ((1, 0.006), (-1, 0.005)):
        m.rod("frit", p(pz + nz * k, py + ny * k, out), p(tz + nz * k, ty + ny * k, out - 0.004), r, 10)
    m.box("frit", *p(tz, ty, out - 0.006), 0.014, 0.056, 0.018, 0.004, 3)
    (az, ay), (bz, by) = item["blade"]
    m.rod("rubber", p(az, ay, out - 0.022), p(bz, by, out - 0.022), 0.006, 10)
    m.rod("frit", p(az + (bz - az) * 0.06, ay + (by - ay) * 0.06, out - 0.012), p(az + (bz - az) * 0.94, ay + (by - ay) * 0.94, out - 0.012), 0.0045, 8)
    m.emit("cab_wiper_" + item["name"], tuple(base))


def hood(car, f):
    """Ivory cream roof brow sweeping gracefully into the roof shoulders (no full side covers on 2300)."""
    n, m, plan = f.n, f.m, f.plan
    h = n["dome"]
    rear = n["roofEnd"]
    n1, n2 = 16, 20
    d0, d1 = curve(h["front"], n1), curve(h["rear"], n1)
    # Split brow at dome outer edge (z = 0.80) and reverse shoulder so z runs 0.80 -> 1.4681 (avoids twisting).
    b0_pts = [(h["front"][-1][0], h["front"][-1][1])] + [(z, y) for z, y in n["brow"] if z > h["front"][-1][0] + 1e-3]
    b1_pts = [(z, y) for y, z in h["shoulder"][::-1]]
    b0, b1 = curve(b0_pts, n2), curve(b1_pts, n2)

    def quick(d):
        return 1 - (1 - min(1, max(0, d / h["run"]))) ** 3.0

    def x0(z):
        return plan.at(plan.u(z))[0]

    taus = [0, 0.008, 0.025, 0.05, 0.09, 0.14, 0.20, 0.28, 0.37, 0.47, 0.58, 0.70, 0.84, 1]
    rows = []
    for tau in taus:
        row = []
        for i in range(n1 + 1):
            s = i / n1
            z, y = d0[i]
            start = x0(z)
            x = start - (start - rear) * tau
            d = start - x
            slow = 1 - (1 - tau) ** 1.8
            a = slow + (quick(d) - slow) * s ** 3
            dy = 0.022 * min(1, d / 0.03) ** 0.5 * (1 - a) * (1 - s ** 6)
            row.append((x, y + (d1[i][1] - y) * a + dy, z + (d1[i][0] - z) * a))
        for i in range(1, n2 + 1):
            z, y = b0[i]
            start = x0(z)
            x = start - (start - rear) * tau
            d = start - x
            a = quick(d)
            s = i / n2
            roll = 0.012 * min(1, d / 0.025) ** 0.5 * (1 - a) * (1 - s ** 3) * min(1, i / 3)
            row.append((x, y + (b1[i][1] - y) * a + roll, z + (b1[i][0] - z) * a))
        rows.append(row)

    for s in BOTH:
        for a, b in zip(rows, rows[1:]):
            for i in range(len(a) - 1):
                quad = [a[i], a[i + 1], b[i + 1], b[i]]
                pts = [(x, y, s * z) for x, y, z in quad]
                m.face("cream", pts[::-1] if s > 0 else pts)
        # Lip folding back behind maroon brow
        a = [(x, y, s * z) for x, y, z in rows[0]]
        b = [(x - 0.02, y - 0.002, s * z) for x, y, z in rows[0]]
        m.strip("cream", *((a, b) if s > 0 else (b, a)))
        # Close rear edge at roofEnd
        close = [(rear, y, s * z) for _, y, z in rows[-1][:n1 + 1]] + [(rear, 3.50, s * rows[-1][n1][2]), (rear, 3.50, 0)]
        m.face("cream", close if s > 0 else close[::-1])


def skirt(car, m):
    """Continuous one-piece U-shaped pale-grey obstacle deflector across front under coupler."""
    k = car["nose"]["skirt"]
    x0, x1, y0, y1, y2 = k["x"], k["lip"], k["top"], k["fold"], k["bottom"]
    zt, zb, zi = k["outerTop"], k["outerBottom"], k["inner"]
    yc = k.get("chinTop", 0.41)
    sweep = k["sweep"]
    th = 0.014

    def at(y, z, back=0.0):
        x = x0 if y >= y1 else x0 + (x1 - x0) * (y1 - y) / (y1 - y2)
        return x - sweep * max(0, abs(z) - zi) ** 2 - back, y, z

    def outer(y):
        return zt + (zb - zt) * (y0 - y) / (y0 - y2)

    # Side cheeks flanking the coupler opening (full height y0 -> y2)
    ys_full = (y0, (y0 + y1) / 2, y1, yc, (yc + y2) / 2, y2)
    for s in BOTH:
        rows = [[at(y, s * (zi + (outer(y) - zi) * i / 8)) for i in range(9)] for y in ys_full]
        for a, b in zip(rows, rows[1:]):
            m.strip("skirt", *((b, a) if s > 0 else (a, b)))
            back = [[(x - th, y, z) for x, y, z in r] for r in (a, b)]
            m.strip("graphite", *((back[0], back[1]) if s > 0 else (back[1], back[0])))
        front = [r[-1] for r in rows]
        rear = [(k["rear"][0] + (k["rear"][1] - k["rear"][0]) * (y0 - p[1]) / (y0 - y2), p[1], p[2]) for p in front]
        m.strip("skirt", *((front, rear) if s > 0 else (rear, front)))
        # Inner cutout return wall above chin bar
        inner_up = [r[0] for r in rows[:4]]
        m.strip("skirt", *([(x - 0.06, y, z) for x, y, z in inner_up], inner_up) if s > 0 else (inner_up, [(x - 0.06, y, z) for x, y, z in inner_up]))
        # Rounded corner gussets bridging coupler recess into continuous chin bar
        fil = [(zi, yc + 0.07), (zi - 0.08, yc)]
        f_front = [at(y, s * z) for z, y in fil] + [at(yc, s * zi)]
        f_back = [(x - th, y, z) for x, y, z in f_front]
        m.face("skirt", f_front[::-1] if s > 0 else f_front)
        m.face("graphite", f_back if s > 0 else f_back[::-1])
        m.box("graphite", x0 - 0.22, y0 + 0.01, s * 0.90, 0.42, 0.05, 0.50, 0.01)

    # Continuous unbroken lower chin bar spanning z in [-zi, +zi]
    ys_chin = (yc, (yc + y2) / 2, y2)
    chin_rows = [[at(y, -zi + 2 * zi * i / 12) for i in range(13)] for y in ys_chin]
    for a, b in zip(chin_rows, chin_rows[1:]):
        m.strip("skirt", a, b)
        back = [[(x - th, y, z) for x, y, z in r] for r in (a, b)]
        m.strip("graphite", back[1], back[0])
    # Top lip & bottom edge of chin bar
    top_f = chin_rows[0]
    top_b = [(x - 0.06, y, z) for x, y, z in top_f]
    m.strip("skirt", top_b, top_f)
    bot_f = chin_rows[-1]
    bot_b = [(x - 0.06, y, z) for x, y, z in bot_f]
    m.strip("graphite", bot_f, bot_b)
    # Recessed dark shadow cavity backing behind coupler/electric jumper
    m.box("rubber", x0 - 0.24, 0.67, 0, 0.04, 0.54, 1.85, 0.01)


def coupler(car, m):
    """Tight-lock coupler with cross beam and air hoses."""
    c = car["nose"]["coupler"]
    x, y, k = c["face"], c["y"], "coupler"
    m.rod(k, (x - 0.75, y, 0), (x - 0.16, y, 0), 0.070, 24)
    m.box(k, x - 0.17, y, 0, 0.20, 0.22, 0.22, 0.03, 4)
    plate = [
        (-0.15, 0.16), (-0.085, 0.16), (-0.06, 0.185), (0.06, 0.185),
        (0.085, 0.16), (0.15, 0.16), (0.15, 0.06), (0.18, 0.05),
        (0.18, -0.06), (0.15, -0.07), (0.15, -0.16), (-0.15, -0.16),
        (-0.15, -0.08), (-0.18, -0.07), (-0.18, 0.04), (-0.15, 0.05),
    ]
    m.solid(k, *[[(u, y + b, a) for a, b in plate] for u in (x - 0.070, x - 0.012)])
    base = [(x - 0.012, y + b, 0.055 + a) for a, b in ((-0.055, -0.07), (0.055, -0.07), (0.055, 0.07), (-0.055, 0.07))]
    tip = [(x + 0.070, y + b * 0.35, 0.055 + a * 0.35) for a, b in ((-0.055, -0.07), (0.055, -0.07), (0.055, 0.07), (-0.055, 0.07))]
    m.join(k, base[::-1], tip[::-1])
    m.face(k, tip[::-1])
    m.box("rubber", x - 0.011, y, -0.065, 0.002, 0.15, 0.095, 0.001)
    # Cross beam + hanging links
    yb = c["beam"]
    m.box(k, x - 0.33, yb, 0, 0.055, 0.050, 1.15, 0.010, 3)
    for s in BOTH:
        m.box(k, x - 0.33, (yb + 0.92) / 2 + 0.08, s * 0.52, 0.10, 0.92 - yb - 0.10, 0.10, 0.010, 3)
    m.box("graphite", x - 0.62, 0.93, 0, 0.34, 0.10, 1.9, 0.01)
    # Electric jumper head under Osaka-umeda / lead coupler
    if c.get("electric"):
        e = c["electric"]
        ye = e["y"]
        m.box("graphite", x + e["dx"] - 0.06, ye, 0, 0.16, 0.14, 0.34, 0.02, 3)
    for z in (-0.34, 0.34):
        m.tube("rubber", spline([(x - 0.55, 0.84, z), (x - 0.40, 0.76, z), (x - 0.36, 0.64, z * 1.02), (x - 0.46, 0.56, z * 1.05)], 6), 0.016, 12)
        m.box("cast", x - 0.55, 0.86, z, 0.07, 0.07, 0.06, 0.008)


def front(car):
    f = Front(car)
    face(car, f)
    hood(car, f)
    skirt(car, f.m)
    coupler(car, f.m)
    n, plan = f.n, f.plan
    us = [plan.length * i / 40 for i in range(-40, 41)]
    f.m.strip("maroon", ring(plan, [(u, n["foot"]) for u in us]), ring(plan, [(u, n["foot"]) for u in us], -0.05))
    f.m.box("graphite", 8.80, 1.03, 0, 0.34, 0.18, 2.30, 0.02)
    signs(car, f)
    f.m.emit("cab_front_assembly")
    f.glass.emit("cab_windscreen")
    fittings(car, f)
    f.fit.emit("cab_front_fittings")
    for s, side in SIDES:
        q = f.lights[s]
        head = q["head"]
        extra = q["top"]
        # Assign left texture half (0.25 warm-cool white) to top headlight LEDs, right half (0.75 cool white) to lower marker strip
        for b, mid in ((head, 0.75), (extra, 0.25)):
            b.attrs = [
                (i, [(mid + 0.18 * (p[1] - b.verts[0][1]), 0.5 + p[2] - b.verts[0][2]) for p in (b.verts[v] for v in fc)])
                for (i, _), fc in zip(b.attrs, b.faces)
            ]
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


def wheelchair_area(car):
    """Wheelchair grab rails (two maroon-padded horizontal bars on chrome rail) behind driver end in lead car."""
    if not car.get("wheelchair"):
        return
    m = Batch()
    w = car["wheelchair"]
    x0, x1, s = w["x0"], w["x1"], -1 if w["side"] == "L" else 1
    y = 1.15 + 0.78
    z_wall = s * 1.268
    z_out = s * (1.268 - 0.085)
    m.tube("chrome", rounded([(x0, y, z_wall), (x0, y, z_out), (x1, y, z_out), (x1, y, z_wall)], 0.04, 5), 0.015, 12)
    for xm in (x0 + (x1 - x0) * 0.28, x0 + (x1 - x0) * 0.72):
        m.box("maroon", xm, y, z_out, (x1 - x0) * 0.34, 0.055, 0.056, 0.022, 4)
    m.emit("saloon_wheelchair_rails")


def build(car):
    if car.get("nose"):
        front(car)
        desk.build(car)
    wheelchair_area(car)
    if car.get("privace"):
        import privace
        privace.build(car)
