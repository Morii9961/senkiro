"""Exterior fittings. Decal rectangles refer to the 2048 px labels atlas of the series art.ps1."""
from kit import BOTH, UP, Batch, cos, outline, pi, rounded, sin


def bay_trim(m, a, b, s, spec, body):
    # Beaded weld, waist break and rolled lower flange stop at each doorway.
    u = (a + b) / 2
    for k, y, z, h, d in body["beads"][spec.get("beads", "main")]:
        m.box(k, u, y, s * z, b - a, h, d, min(h, d) * .44, 4)
    seams = body.get("panelSeams")
    if seams:
        for p in spec["panes"]:
            for t in BOTH:
                m.box("seam", p["x"] + t * (p["w"] / 2 + .004), seams["y"], s * 1.47, .003, seams["h"], .002, .0008)
    for x, y, h, screws, *mat in spec.get("mullions", []):
        m.box(mat[0] if mat else "inox", x, y, s * 1.47, .024, h, .01, .003, 4)
        for d in BOTH:
            m.box("rubber", x + d * .015, y, s * 1.47, .005, h - .01, .006, .002)
        for t in BOTH if screws else ():
            m.rod("cast", (x, y + t * .46, s * 1.472), (x, y + t * .46, s * 1.475), .005, 10)


def side_sign(m, led, sign, x, s):
    if sign.get("r"):
        # Matrix seen through a rounded cut-out with a dark rim.
        w, h, z = sign["w"], sign["h"], sign["z"]
        for k, g, d in (("frit", .009, -.0006), (sign.get("material", "side_led"), 0, 0)):
            pts = outline(w + 2 * g, h + 2 * g, sign["r"] + g, 7)
            led.face(k, [(x + s * a, sign["y"] + b, s * (z + d)) for a, b in pts], [(a / (w + 2 * g) + .5, b / (h + 2 * g) + .5) for a, b in pts])
        return
    if sign.get("case"):
        w, h, z = sign["case"]
        r = sign.get("caseR")
        if r:
            rings = [[(x + s * a, sign["y"] + b, s * (z + d)) for a, b in outline(w - 2 * g, h - 2 * g, r - g, 10)]
                     for d, g in ((-.002, 0), (.0008, 0), (.002, .0012))]
            for a, b in zip(rings, rings[1:]):
                led.join("frit", a, b)
            led.face("frit", rings[-1])
        else:
            led.box("frit", x, sign["y"], s * z, w, h, .004, .0018, 3)
    led.panel(sign.get("material", "side_led"), (x, sign["y"], s * sign["z"]), (s, 0, 0), UP, sign["w"], sign["h"])


def window_bars(m, x, s, pane):
    """Centre pillar and slim guides behind a wide pane: [dx, width, depth from the skin, material]."""
    for dx, w, d, k in pane.get("bars", []):
        m.box(k, x + dx, pane["y"], s * (1.4695 - d), w, pane["h"] - .02, .012, .003)
    for dx, w, drop in pane.get("blinds", []):
        # Roller blind let down by drop from the top of the opening, with a metal foot bar.
        top = pane["y"] + pane["h"] / 2
        z = s * pane.get("blindZ", 1.40)
        m.box("blind", x + dx, top - drop / 2, z, w, drop, .003)
        m.box("alloy", x + dx, top - drop, z, w, .022, .012, .004, 3)


def decals(m, items, s, side):
    for d in items:
        if side in d.get("sides", "LR"):
            m.plate((d["x"], d["y"], s * d["z"]), (s, 0, 0), d["w"], d["h"], d["rect"], k=d.get("material", "labels"))


def door_lamp(m, x, s, y=3.104):
    # Recessed double lens, retaining ring, ribs and fixing screws.
    m.box("frit", x, y, s * 1.471, .209, .085, .004, .0018)
    m.box("inox", x, y, s * 1.473, .196, .078, .003, .001)
    for j, k in enumerate(("red", "amber")):
        v = x + (j - .5) * .079
        m.box("rubber", v, y, s * 1.475, .078, .064, .003, .001)
        m.box(k, v, y, s * 1.479, .069, .053, .011, .005, 5)
        for t in range(7):
            m.box(k, v - .024 + .008 * t, y, s * 1.485, .002, .043, .002, .0008)
    for d in BOTH:
        m.rod("cast", (x + d * .089, y, s * 1.474), (x + d * .089, y, s * 1.476), .004, 10)


def cock(m, x, s, rect):
    m.box("seam", x, 1.44, s * 1.471, .218, .178, .003, .001)
    m.box("alloy", x, 1.44, s * 1.473, .207, .168, .003, .001)
    m.box("rubber", x, 1.402, s * 1.475, .079, .029, .002)
    m.box("red", x, 1.402, s * 1.477, .055, .013, .005, .002)
    m.plate((x, 1.475, s * 1.476), (s, 0, 0), .191, .048, rect)


def jack_cover(m, x, s, y=1.29, w=.17, h=.235, flush=False, mark=False):
    """Access cover with a keyhole and four screws. flush: only its joint shows in the side sheet; mark: small jacking triangle."""
    if flush:
        z, t = s * 1.4699, .003
        for a, b, c, d in ((0, h / 2, w, t), (0, -h / 2, w, t), (w / 2, 0, t, h), (-w / 2, 0, t, h)):
            m.box("seam", x + a, y + b, z, c, d, .0012, .0004)
        for a in BOTH:
            for b in BOTH:
                m.rod("cast", (x + a * (w / 2 - .018), y + b * (h / 2 - .018), s * 1.4694), (x + a * (w / 2 - .018), y + b * (h / 2 - .018), s * 1.4702), .004, 8)
        if mark:
            v = y - h * .16
            m.face("frit", [(x + a, v + b, s * 1.4703) for a, b in ((-.018, .015), (.018, .015), (0, -.017))])
        return
    m.box("seam", x, y, s * 1.4705, w + .012, h + .012, .002, .0009)
    m.box("dull", x, y, s * 1.4715, w, h, .003, .0012)
    m.box("rubber", x, y - h * .22, s * 1.4732, .012, .042, .0012)
    m.rod("rubber", (x, y - h * .1, s * 1.473), (x, y - h * .1, s * 1.4738), .013, 16)
    for a in BOTH:
        for b in BOTH:
            m.rod("cast", (x + a * (w / 2 - .015), y + b * (h / 2 - .015), s * 1.473),
                  (x + a * (w / 2 - .015), y + b * (h / 2 - .015), s * 1.4742), .005, 8)


def speaker(m, x, s, y=3.12, w=.24, h=.16):
    """Outside loudspeaker with rounded cover and perforations."""
    m.box("seam", x, y, s * 1.4705, w + .008, h + .008, .002, .0009)
    m.box("dull", x, y, s * 1.4722, w, h, .004, .0018, 3)
    for i in range(7):
        for j in range(4):
            m.rod("rubber", (x + (i - 3) * .02, y + (j - 1.5) * .02, s * 1.4741),
                  (x + (i - 3) * .02, y + (j - 1.5) * .02, s * 1.4744), .0055, 8)


def pilot(m, x, s, y=3.05, k="amber"):
    """Small dome lamp on a chrome bezel."""
    m.rod("inox", (x, y, s * 1.469), (x, y, s * 1.4735), .021, 20)
    m.rod(k, (x, y, s * 1.4735), (x, y, s * 1.4746), .015, 20, .011)


def door_button(m, x, s, y=2.05, ring=None, plate=None):
    """Half-automatic door push button: steel plate, orange ring, dark cap.

    ring: outer radius of a separate round button with a steel cap and arrows; plate {dy, w, h, rect, material}: notice above it.
    """
    if ring:
        z = 1.4695
        m.lathe("amber", (x, y, s * z), (0, 0, s), [(0, ring), (.010, ring), (.015, ring - .005), (.015, ring * .60), (.009, ring * .54)], 40)
        m.rod("seam", (x, y, s * (z + .008)), (x, y, s * (z + .0095)), ring * .56, 32)
        m.rod("alloy", (x, y, s * (z + .009)), (x, y, s * (z + .012)), ring * .48, 32, ring * .44)
        for d in BOTH:
            m.tube("frit", [(x + d * ring * .10, y + ring * .16, s * (z + .0122)), (x + d * ring * .26, y, s * (z + .0122)), (x + d * ring * .10, y - ring * .16, s * (z + .0122))], .0016, 6)
        if plate:
            w, h, v = plate["w"], plate["h"], y + plate["dy"]
            m.box(plate.get("base", "white"), x, v, s * (z + .001), w, h, .003, .001)
            if plate.get("rect"):
                m.plate((x, v, s * (z + .0030)), (s, 0, 0), w - .004, h - .004, plate["rect"], k=plate.get("material", "decals"))
            for a in BOTH:
                for b in BOTH:
                    m.rod("cast", (x + a * (w / 2 - .006), v + b * (h / 2 - .006), s * (z + .002)), (x + a * (w / 2 - .006), v + b * (h / 2 - .006), s * (z + .0036)), .0025, 8)
        return
    m.box("seam", x, y + .055, s * 1.4703, .096, .258, .002, .0009)
    m.box("inox", x, y + .055, s * 1.4715, .088, .25, .003, .0014, 3)
    m.rod("amber", (x, y, s * 1.473), (x, y, s * 1.4745), .035, 28)
    m.rod("rubber", (x, y, s * 1.4743), (x, y, s * 1.4749), .023, 24)
    m.box("amber", x, y + .115, s * 1.4733, .05, .062, .001)


def patch(m, x, s, y, w, h, k="brushed"):
    """Bare field in a painted band, around a sign or a loudspeaker."""
    start = len(m.faces)
    m.face(k, [(x + u * w / 2, y + v * h / 2, s * 1.4699) for u, v in ((-1, -1), (1, -1), (1, 1), (-1, 1))])
    m.face_out(start, s)


FITTINGS = {"doorLamp": door_lamp, "cock": cock, "jackCover": jack_cover, "speaker": speaker,
            "pilot": pilot, "doorButton": door_button, "patch": patch}


def sides(m, car, s, side):
    decals(m, car.get("decals", []), s, side)
    for f in car.get("fittings", []):
        if side in f.get("sides", "LR"):
            opts = {k: v for k, v in f.items() if k not in ("type", "x", "sides")}
            for x in f["x"]:
                FITTINGS[f["type"]](m, x, s, **opts)
    from doors import door_at
    frame = car["doors"].get("frame", "posts")
    for i, x in enumerate(car["doors"]["x"]):
        {"posts": frame_posts, "rounded": frame_rounded, "painted": frame_painted}[frame](m, door_at(car["doors"], i), x, s)


def frame_posts(m, spec, x, s):
    for d in BOTH:
        m.box("brushed", x + d * .679, 2.053, s * 1.471, .027, 1.846, .007, .0025, 4)
        m.box("inox", x + d * .663, 2.051, s * 1.472, .006, 1.841, .005, .002, 4)
    m.box("inox", x, 2.985, s * 1.473, 1.302, .011, .004, .0018)
    for j in range(3):
        m.box("inox", x, 1.133, s * (1.409 + .024 * j), 1.302, .004, .011, .001)


def crew(m, spec, s):
    """Crew door handrails, lock, step and louvres. cx is the door centre, wx the cab window."""
    cx, wx, wy, wh = spec["x"], spec["windowX"], spec["windowY"], spec["windowH"]
    half = spec.get("half", .305)
    ww = spec.get("windowW", .76)
    lo, hi = spec.get("rails", (1.295, 2.269))
    z = spec.get("railZ", 1.522)
    for d in BOTH:
        x = cx + d * half
        m.box("rubber", x, 2.12, s * 1.471, .012, 1.963, .004)
        u = x + (.041 if d > 0 else -.021)
        m.tube("inox", [(u, y, s * t) for y, t in
                        ((lo, 1.468), (lo, z - .023), (lo + .006, z - .006), (lo + .027, z), (hi - .027, z),
                         (hi - .006, z - .006), (hi, z - .023), (hi, 1.468))], .012, 20)
        for y in (lo, hi):
            m.rod("inox", (u, y, s * 1.468), (u, y, s * 1.481), .028, 24)
    m.box("frit", cx + .001, 3.099, s * 1.471, .617, .012, .004)
    lock = cx + spec.get("lock", -.18)
    m.box("inox", lock, 1.771, s * 1.473, .109, .164, .008, .003)
    m.box("graphite", lock, 1.817, s * 1.479, .084, .026, .008, .003)
    m.rod("inox", (lock, 1.743, s * 1.477), (lock, 1.743, s * 1.484), .021, 24)
    m.box("rubber", lock, 1.743, s * 1.485, .004, .022, .004)
    step = cx - .001
    m.box("cast", step, 1.002, s * 1.394, .575, .189, .03, .009)
    for y in (.916, 1.094):
        m.box("inox", step, y, s * 1.429, .575, .022, .09, .005)
    for i in range(22):
        m.box("graphite", step - .257 + i * .0245, .93, s * 1.431, .01, .007, .077, .002)
    for d in BOTH:
        m.box("inox", wx, wy + d * wh * .4143, s * 1.47, ww * .9, .019, .008, .004)
    mu = wx + spec.get("mullion", -.054)
    m.box("rubber", mu, wy, s * 1.47, .049, wh * .8296, .007, .003)
    m.box("inox", mu, wy, s * 1.475, .029, wh * .8265, .006, .002)
    if spec.get("louvre", True):
        x = wx - .006
        m.box("graphite", x, 1.581, s * 1.472, .51, .239, .006, .002)
        for i in range(8):
            m.box("alloy", x, 1.485 + i * .027, s * 1.479, .491, .012, .023, .004, 4)


def crew_painted(m, spec, s):
    """Flush painted crew door: dark joint, framed drop window, handle, pull rails on the posts, bright sill."""
    x, w, y0, y1 = spec["x"], spec["w"], spec["y0"], spec["y1"]
    z = 1.4695
    for d in BOTH:
        m.box("rubber", x + d * w / 2, (y0 + y1) / 2, s * (z - .001), .010, y1 - y0, .004, .001)
        u = x + d * (w / 2 + spec.get("railX", .055))
        lo, hi = spec["rails"]
        m.tube(spec.get("rail", "inox"), rounded([(u, lo, s * (z - .01)), (u, lo, s * (z + spec.get("railOut", .04))), (u, hi, s * (z + spec.get("railOut", .04))), (u, hi, s * (z - .01))], .03, 6), .0115, 16)
        for y in (lo, hi):
            m.rod("inox", (u, y, s * (z - .001)), (u, y, s * (z + .007)), .021, 22)
    m.box("rubber", x, y1, s * (z - .001), w, .010, .004, .001)
    hx, hy = x + spec["handle"][0], spec["handle"][1]
    m.box("inox", hx, hy, s * (z + .002), .055, .150, .008, .003, 3)
    m.tube("inox", rounded([(hx, hy + .035, s * z), (hx, hy + .035, s * (z + .034)), (hx - spec["handle"][0] / abs(spec["handle"][0]) * .115, hy + .035, s * (z + .034)),
                            (hx - spec["handle"][0] / abs(spec["handle"][0]) * .115, hy + .030, s * (z + .022))], .018, 5), .0095, 14)
    m.rod("cast", (hx, hy - .035, s * (z + .004)), (hx, hy - .035, s * (z + .011)), .014, 20)
    m.box(spec.get("sill", "sash"), x, y0 - .010, s * (z + .001), w + .02, .028, .012, .004, 3)
    for y in spec.get("steps", []):
        m.box("cast", x, y, s * (z - .10), w - .08, .022, .12, .005)
        for d in BOTH:
            m.box("cast", x + d * (w / 2 - .055), (y + .90) / 2, s * (z - .13), .022, .90 - y, .035, .005)


def crew_recessed(m, spec, s):
    """Crew door set back in a stainless pocket with grab rails inside the recess."""
    x, w, y0, y1, depth = spec["x"], spec["w"], spec["y0"], spec["y1"], spec["depth"]
    zo, zi = 1.4695, 1.4695 - depth
    for a, b in ((x - w / 2, 1), (x + w / 2, -1)):
        m.box("inox", a + b * .006, (y0 + y1) / 2, s * (zo + zi) / 2, .012, y1 - y0, depth + .006, .003)
        m.box("inox", a - b * .018, (y0 + y1) / 2, s * 1.4708, .04, y1 - y0 + .07, .004, .0018, 3)
        for i in range(12):
            y = y0 + .08 + i * (y1 - y0 - .16) / 11
            m.rod("seam", (a - b * .02, y, s * 1.472), (a - b * .02, y, s * 1.4742), .006, 10)
        r = a + b * .036
        m.tube("inox", rounded([(r, spec["rails"][0], s * zi), (r, spec["rails"][0], s * (zo - .012)), (r, spec["rails"][1], s * (zo - .012)), (r, spec["rails"][1], s * zi)], .04, 6), .012, 16)
    m.box("frit", x, y1 - .015, s * (zo + zi) / 2, w - .02, .03, depth, .004)
    m.box("inox", x, y1 + .018, s * 1.4708, w + .07, .04, .004, .0018, 3)
    m.box("cast", x, y0 - .012, s * (zo + zi) / 2, w, .024, depth + .03, .006)
    # Leaf: frame around the window, handle, lock, pictogram, ventilation grille.
    lw, low, top = w - .10, y0 + .004, y1 - .034
    g = spec["window"]
    gx0, gx1, gy0, gy1 = x - g["w"] / 2, x + g["w"] / 2, g["y"] - g["h"] / 2, g["y"] + g["h"] / 2
    z = s * (zi + .012)
    for a, b, c, d in ((x - lw / 2, x + lw / 2, low, gy0), (x - lw / 2, x + lw / 2, gy1, top), (x - lw / 2, gx0, gy0, gy1), (gx1, x + lw / 2, gy0, gy1)):
        m.box("dull", (a + b) / 2, (c + d) / 2, z, b - a, d - c, .032, .002)
    for d in BOTH:
        # Seal between leaf and jamb.
        m.box("rubber", x + d * (w / 2 - .031), (low + top) / 2, s * (zi + .006), .042, top - low, .022, .003)
    from body import side_window
    side_window(m, x, s, g["w"], zi + .031, g["h"], g["y"], g["r"], zi - .006, "dull", "cab_glass")
    zf = zi + .030
    for k, v0, v1 in spec.get("bands", []):
        for c, d in ((max(v0, low), min(v1, gy0)), (max(v0, gy1), min(v1, top))):
            if d > c:
                m.box(k, x, (c + d) / 2, s * (zi + .0285), lw - .012, d - c, .0012)
    hx = x + spec.get("handle", -.19)
    m.box("inox", hx, 1.80, s * zf, .062, .13, .008, .003, 3)
    m.tube("inox", rounded([(hx, 1.83, s * zf), (hx, 1.83, s * (zf + .042)), (hx + .13, 1.83, s * (zf + .042)), (hx + .13, 1.822, s * (zf + .03))], .02, 5), .011, 14)
    m.rod("cast", (hx, 1.77, s * zf), (hx, 1.77, s * (zf + .008)), .016, 20)
    v = spec["vent"]
    m.box("graphite", x, v, s * zf, .24, .15, .005, .002)
    for i in range(6):
        m.box("dull", x, v - .055 + i * .022, s * (zf + .005), .226, .009, .014, .003)
    # Lining around the pocket on the cab side.
    m.box("cabwall", x, (low + top) / 2, s * (zi - .012), lw + .05, .02, .02)
    # Step under the sill.
    m.box("cast", x, 1.0, s * 1.394, w - .04, .06, .05, .009)
    for y in (.60, .32):
        m.box("inox", x, y, s * 1.30, w - .12, .022, .12, .005)
        for i in range(12):
            m.box("graphite", x - (w - .2) / 2 + i * (w - .2) / 11, y + .012, s * 1.30, .012, .004, .11, .001)
    for d in BOTH:
        m.box("cast", x + d * (w / 2 - .075), .62, s * 1.27, .03, .66, .05, .006)


def frame_painted(m, spec, x, s):
    """Plain doorway in a painted side: body-coloured returns, bright sill strip."""
    half, top, low, depth = spec["opening"]
    k = spec.get("jambMaterial", "maroon")
    z = 1.4668 - depth / 2
    for d in BOTH:
        m.box(k, x + d * (half + .004), (top + low) / 2, s * z, .008, top - low, depth)
    m.box(k, x, top + .004, s * z, 2 * half + .016, .008, depth)
    r = spec.get("openingR", 0)
    if r:
        # Rounded upper corners, flush with the side sheet.
        for d in BOTH:
            arc = [(x + d * (half - r + r * sin(t)), top - r + r * cos(t)) for t in (i * pi / 20 for i in range(11))]
            pts = [(x + d * (half + .002), top + .002)] + arc[::-1]
            m.solid(k, *[[(a, b, s * e) for a, b in pts] for e in (1.4669 - depth, 1.4692)])
    sill = spec["sill"]
    m.box(sill["material"], x, sill["y"], s * (1.4695 + sill["t"] / 2 - .002), sill["w"], sill["h"], sill["t"], .004, 3)


def frame_closed(m, spec, x, s):
    """Pressed surround that runs right round the doorway, all four corners rounded, over a plain sill plate."""
    half, top, _, r = spec["surround"]
    w, foot = spec.get("surroundW", .05), spec["surroundLow"]
    base, rise, low_r = foot["y"], foot["w"], foot["r"]

    def loop(g, z):
        a, t, b = half - g, top - g, base + g * rise / w
        ru, rl = max(.008, r - g), max(.008, low_r - g)
        out = []
        for i, (p, q, rad) in enumerate(((a, t, ru), (-a, t, ru), (-a, b, rl), (a, b, rl))):
            cx, cy = p - rad * (1 if p > 0 else -1), q - rad * (1 if i < 2 else -1)
            out += [(x + s * (cx + rad * cos(v)), cy + rad * sin(v), s * z) for v in ((i + j / 10) * pi / 2 for j in range(11))]
        return out
    rows = [loop(g, z) for g, z in ((0, 1.4698), (.003, 1.4745), (w - .012, 1.4745), (w, 1.4685), (w, 1.4585))]
    k = spec.get("surroundMaterial", "inox")
    for a, b in zip(rows, rows[1:]):
        m.join(k, a, b)
    # Side sheet left in the corners of the square body opening, outside the arcs.
    cut, high = foot["cut"]
    cx, cy = half - r, top - r
    arc = [(cx + r * cos(v), cy + r * sin(v)) for v in (i * pi / 48 for i in range(25))]
    arc = [p for p in arc if p[0] <= cut and p[1] <= high]
    if arc and (cut - cx) ** 2 + (high - cy) ** 2 > r * r:
        for d in BOTH:
            start = len(m.faces)
            m.face(foot.get("skin", "dull"), [(x + d * a, b, s * 1.4695) for a, b in [(cut, high), *arc[::-1]]])
            m.face_out(start, s)
    for j in range(3):
        m.box("cast", x, base + rise + .002, s * (1.409 + .02 * j), 2 * (half - w) - .1, .004, .009, .001)
    plate = foot.get("plate")
    if plate:
        m.box(k, x, base - plate[1] / 2 - .002, s * 1.4705, plate[0], plate[1], .006, .002)


def frame_rounded(m, spec, x, s):
    """Pressed stainless surround with radiused upper corners, one sweep per door."""
    if spec.get("surroundLow"):
        return frame_closed(m, spec, x, s)
    half, top, low, r = spec["surround"]
    w = spec.get("surroundW", .05)

    def arch(a, b, rad, z):
        pts = [(x + s * a, low, s * z), (x + s * a, b - rad, s * z)]
        pts += [(x + s * (a - rad + rad * cos(t)), b - rad + rad * sin(t), s * z)
                for t in (i * pi / 16 for i in range(1, 8))]
        pts += [(x + s * (a - rad), b, s * z), (x - s * (a - rad), b, s * z)]
        pts += [(x - s * (a - rad + rad * cos(t)), b - rad + rad * sin(t), s * z)
                for t in (i * pi / 16 for i in range(7, 0, -1))]
        return pts + [(x - s * a, b - rad, s * z), (x - s * a, low, s * z)]
    rows = [arch(half, top, r, 1.4698), arch(half - .003, top - .003, r - .003, 1.4745),
            arch(half - w + .012, top - w + .012, r - w + .012, 1.4745),
            arch(half - w, top - w, r - w, 1.4685), arch(half - w, top - w, r - w, 1.458)]
    for a, b in zip(rows, rows[1:]):
        m.strip("inox", b, a)
    m.box("inox", x, low - .012, s * 1.462, 2 * half, .03, .025, .004, 3)
    for j in range(3):
        m.box("cast", x, low + .0045, s * (1.409 + .02 * j), 2 * half - .1, .004, .009, .001)


__all__ = ["Batch", "bay_trim", "crew", "decals", "side_sign", "sides"]
