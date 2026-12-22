"""Exterior fittings. Decal rectangles refer to the 2048 px labels atlas of the series art.ps1."""
from kit import BOTH, UP, Batch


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
    for x, y, h, screws in spec.get("mullions", []):
        m.box("inox", x, y, s * 1.47, .024, h, .01, .003, 4)
        for d in BOTH:
            m.box("rubber", x + d * .015, y, s * 1.47, .005, h - .01, .006, .002)
        for t in BOTH if screws else ():
            m.rod("cast", (x, y + t * .46, s * 1.472), (x, y + t * .46, s * 1.475), .005, 10)


def side_sign(m, led, sign, x, s):
    if sign.get("case"):
        w, h, z = sign["case"]
        led.box("frit", x, sign["y"], s * z, w, h, .004, .0018, 3)
    led.panel("side_led", (x, sign["y"], s * sign["z"]), (s, 0, 0), UP, sign["w"], sign["h"])


def decals(m, items, s, side):
    for d in items:
        if side in d.get("sides", "LR"):
            m.plate((d["x"], d["y"], s * d["z"]), (s, 0, 0), d["w"], d["h"], d["rect"])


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


def jack_cover(m, x, s, y=1.29, w=.17, h=.235):
    """Flush access cover with a keyhole and four screws."""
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


def door_button(m, x, s, y=2.05):
    """Half-automatic door push button: steel plate, orange ring, dark cap."""
    m.box("seam", x, y + .055, s * 1.4703, .096, .258, .002, .0009)
    m.box("inox", x, y + .055, s * 1.4715, .088, .25, .003, .0014, 3)
    m.rod("amber", (x, y, s * 1.473), (x, y, s * 1.4745), .035, 28)
    m.rod("rubber", (x, y, s * 1.4743), (x, y, s * 1.4749), .023, 24)
    m.box("amber", x, y + .115, s * 1.4733, .05, .062, .001)


FITTINGS = {"doorLamp": door_lamp, "cock": cock, "jackCover": jack_cover, "speaker": speaker,
            "pilot": pilot, "doorButton": door_button}


def sides(m, car, s, side):
    decals(m, car.get("decals", []), s, side)
    for f in car.get("fittings", []):
        if side in f.get("sides", "LR"):
            opts = {k: v for k, v in f.items() if k not in ("type", "x", "sides")}
            for x in f["x"]:
                FITTINGS[f["type"]](m, x, s, **opts)
    frame = car["doors"].get("frame", "posts")
    for x in car["doors"]["x"]:
        {"posts": frame_posts, "rounded": frame_rounded}[frame](m, car["doors"], x, s)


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


def frame_rounded(m, spec, x, s):
    """Pressed stainless surround with radiused upper corners, one sweep per door."""
    from kit import cos, pi, sin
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
