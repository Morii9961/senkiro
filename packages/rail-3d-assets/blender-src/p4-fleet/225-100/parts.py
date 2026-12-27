"""JR West 225-100 series hooks: front face, cab, crew doors, outer door frames, roof units and saloon extras."""
import cab_225
import doors
import front
import interior
import trim
from kit import BOTH, SIDES, Batch, cos, outline, pi, rounded, sin

SKIN = 1.4695


def crew(m, spec, s):
    """Painted crew door set back in the champagne field, long handrails on both jambs, two short grips behind."""
    x, w, y0, y1, depth = spec["x"], spec["w"], spec["y0"], spec["y1"], spec["depth"]
    zi = SKIN - depth
    for d in BOTH:
        a = x + d * w / 2
        m.box("silver", a - d * .004, (y0 + y1) / 2, s * (SKIN + zi - .02) / 2, .008, y1 - y0, depth + .018, .001)
        m.box("rubber", x + d * (w / 2 - .014), (y0 + y1) / 2, s * (zi + .001), .012, y1 - y0 - .02, .012, .002)
    m.box("silver", x, y1 - .004, s * (SKIN + zi - .02) / 2, w, .008, depth + .018, .001)
    m.box("inox", x, y0 - .010, s * (SKIN - .020), w, .026, .080, .004, 3)
    # Leaf round its window; the bands run on across it.
    g = spec["window"]
    lw, low, top = w - .040, y0 + .006, y1 - .012
    gy0, gy1 = g["y"] - g["h"] / 2, g["y"] + g["h"] / 2
    fields = [("silver", low, 1.44), ("band_khaki", 1.44, 1.645), ("band_blue", 1.645, 1.68), ("band_brown", 1.68, 1.715), ("band_white", 1.715, 1.785), ("silver", 1.785, gy0), ("silver", gy1, top)]
    for k, a, b in fields:
        m.box(k, x, (a + b) / 2, s * (zi - .010), lw, b - a, .030, 0)
    side = (lw - g["w"]) / 2
    for d in BOTH:
        m.box("silver", x + d * (g["w"] + side) / 2, g["y"], s * (zi - .010), side, g["h"], .030, 0)

    # Inner lining of the leaf.
    m.box("cabwall", x, (low + gy0) / 2, s * (zi - .032), lw, gy0 - low - .004, .010, .002)
    for d in BOTH:
        m.box("cabwall", x + d * (g["w"] + side) / 2, g["y"], s * (zi - .032), side - .004, g["h"], .010, .002)
    m.box("cabwall", x, (gy1 + top) / 2, s * (zi - .032), lw, top - gy1 - .004, .010, .002)

    def ring(q, z):
        return [(x + s * a, g["y"] + b, s * z) for a, b in outline(g["w"] - 2 * q, g["h"] - 2 * q, max(.006, g["r"] - q))]
    face = zi + .005
    edge = ring(0, face + .0004)
    for i, (a, b, c) in enumerate(edge):
        if i % 9:
            tri = [edge[i - 1], edge[i], (x + (g["w"] / 2 if a > x else -g["w"] / 2), g["y"] + (g["h"] / 2 if b > g["y"] else -g["h"] / 2), c)]
            m.face("silver", tri)
    rows = [ring(-.004, face + .0008), ring(0, face + .004), ring(.014, face + .003), ring(.018, face - .004)]
    for a, b in zip(rows, rows[1:]):
        m.join("rubber", a, b)
    m.face("cab_glass", rows[-1])
    # Drop window bar, handle and lock near the front edge.
    m.box("rubber", x, g["y"] + .02, s * (face - .001), g["w"] - .03, .016, .006, .002)
    h = x - .165
    m.box("inox", h, 1.90 - .06, s * (face + .003), .050, .120, .006, .002, 3)
    m.tube("inox", rounded([(h, 1.865, s * face), (h, 1.865, s * (face + .032)), (h + .10, 1.865, s * (face + .032)), (h + .10, 1.858, s * (face + .020))], .014, 5), .0085, 14)
    m.rod("cast", (h, 1.81, s * (face + .004)), (h, 1.81, s * (face + .010)), .012, 18)
    # Handrails stand on the jambs, clear of the side.
    for d in BOTH:
        u, z = x + d * (w / 2 + .038), SKIN + .032
        m.tube("inox", rounded([(u, 1.20, s * (SKIN - .01)), (u, 1.20, s * z), (u, 2.42, s * z), (u, 2.42, s * (SKIN - .01))], .025, 6), .0115, 16)
        for y in (1.20, 2.42):
            m.rod("inox", (u, y, s * (SKIN - .001)), (u, y, s * (SKIN + .005)), .019, 20)
    for y in (1.53, 1.83):
        a, b = x - w / 2 - .24, x - w / 2 - .09
        m.tube("inox", rounded([(a, y, s * (SKIN - .01)), (a, y, s * (SKIN + .030)), (b, y, s * (SKIN + .030)), (b, y, s * (SKIN - .01))], .018, 5), .0085, 12)
    # Step irons below the sill.
    for y in (.72, .42):
        m.box("cast", x, y, s * 1.36, w - .14, .022, .10, .005)
        for i in range(10):
            m.box("graphite", x - (w - .22) / 2 + i * (w - .22) / 9, y + .012, s * 1.36, .010, .004, .09, .001)
    for d in BOTH:
        m.box("cast", x + d * (w / 2 - .075), .66, s * 1.33, .022, .54, .035, .005)


def one_sided(base):
    """The recessed grip sits only on the leaf to the right of somebody standing outside."""
    def leaf_trim(m, spec, c, d, s):
        base(m, spec, c, d, s)
        if d == s:
            u, y, z = c - d * .245, 1.30, 1.4530
            rows = [[(u + s * a, y + b, s * (z + h)) for a, b in outline(.050 - 2 * g, .115 - 2 * g, .022 - g, 6)] for g, h in ((0, .0004), (.004, .0016), (.007, .0004), (.011, -.004))]
            for a, b in zip(rows, rows[1:]):
                m.join("inox", a, b)
            m.face("seam", rows[-1])
    return leaf_trim


trim.crew_painted = crew
doors.leaf_trim = one_sided(doors.leaf_trim)


def body_extra(car, m, windows):
    """Square outer door frames with yellow sill lines, door buttons, small vents along the gutter, end posts."""
    half, top, low, w = .740, 3.050, 1.120, .044
    for s, _ in SIDES:
        for x in car["doors"]["x"]:
            for d in BOTH:
                windows.box("inox", x + d * (half - w / 2), (top + low) / 2, s * 1.4712, w, top - low, .0030, .0012)
            windows.box("inox", x, top - .014, s * 1.4712, 2 * half - .01, .028, .0030, .0012)
            windows.box("yellow", x, 1.098, s * 1.4708, 2 * half - .06, .034, .0030, .001)
            # Oval button plate on the right of the doorway.
            u, y = x + s * .800, 2.31
            pts = outline(.150, .085, .0424, 10)
            rows = [[(u + s * a * k, y + b * k, s * z) for a, b in pts] for k, z in ((1, 1.4694), (1, 1.4716), (.96, 1.4724))]
            for a, b in zip(rows, rows[1:]):
                windows.join("white", a, b)
            windows.face("white", rows[-1])
            windows.plate((u, y, s * 1.4728), (s, 0, 0), .138, .075, [1312, 1408, 236, 128], k="decals")
            v = u - s * .033
            windows.lathe("inox", (v, y, s * 1.4722), (0, 0, s), [(0, .026), (.005, .026), (.007, .022), (.004, .019)], 32)
            windows.rod("green", (v, y, s * 1.475), (v, y, s * 1.4775), .017, 28, .015)
        # Slotted exhaust fields above the gutter line.
        for x in (-3.53, 3.53):
            for j in range(3):
                for i in range(6):
                    windows.box("rubber", x + (i - 2.5) * .048 + (j % 2) * .020, 3.274 + j * .010, s * 1.4702, .034, .0045, .0016, .0007)
        # Riveted steel corner posts and rungs at the coupled ends.
        for d in [-1] if car.get("nose") else BOTH:
            e = car["body"]["rear"] if d < 0 else car["body"]["front"]
            for i in range(24):
                windows.rod("seam", (e - d * .030, 1.05 + i * .094, s * 1.4694), (e - d * .030, 1.05 + i * .094, s * 1.4708), .0045, 8)
            for y in (.70, .40):
                windows.tube("cast", rounded([(e - d * .30, .93, s * 1.36), (e - d * .30, y, s * 1.40), (e - d * .06, y, s * 1.40), (e - d * .06, .93, s * 1.36)], .03, 5), .010, 10)


def unit(node, front):
    """WAU708 roof unit: bulbous nose towards +X, then slotted steel sides under a flat seamed lid."""
    m = Batch()
    base, half, high = 3.545, .95, 3.912
    n = 20

    def section(w, top, k=2.6):
        """Superellipse arch from the left foot over the crown to the right foot."""
        out = []
        for i in range(n + 1):
            t = pi * i / n
            c, q = cos(t), sin(t)
            out.append((base + (top - base) * abs(q) ** (2 / k), -w * (abs(c) ** (2 / k)) * (1 if c > 0 else -1)))
        return [(base - .035, -w), *out, (base - .035, w)]
    rows = []
    for i in range(17):
        t = i / 16
        q = (1 - (1 - t) ** 2.4) ** (1 / 1.7)
        rows.append([(front - 1.42 * t, y, z) for y, z in section(half * (.60 + .40 * q), base + (high - base) * (.16 + .84 * q), 2.4 + 1.4 * t)])
    for a, b in zip(rows, rows[1:]):
        m.strip("hvac", a, b)
    m.face("hvac", rows[0][::-1])
    # Seams across the nose.
    for i in (6, 11):
        a = [(x - .003, y + .0012, z * 1.0012) for x, y, z in rows[i]]
        m.strip("seam_light", [(x + .006, y, z) for x, y, z in a], a)
    x0, x1 = front - 1.42, front - 4.10
    last = [(y, z) for _, y, z in rows[-1]]
    m.strip("hvac", rows[-1], [(x1 + .10, y, z) for y, z in last])
    tail = [(x1, base + (y - base) * .90 if y > base else y, z * .97) for y, z in last]
    m.strip("hvac", [(x1 + .10, y, z) for y, z in last], tail)
    m.face("hvac", tail)
    # Steel side sheets with four fields of slots.
    for s in BOTH:
        m.box("inox", (x0 + x1 + .10) / 2, (base + 3.80) / 2 - .012, s * (half + .003), x0 - x1 - .14, 3.80 - base - .02, .008, .002)
        for j in range(4):
            u = x0 - .36 - j * .62
            m.box("seam", u + .31, (base + 3.80) / 2 - .012, s * (half + .0075), .005, 3.80 - base - .03, .002, 0)
            for a in range(10):
                for b in range(5):
                    m.box("rubber", u + (a - 4.5) * .052, 3.590 + b * .040, s * (half + .0076), .036, .013, .0016, .0007)
        m.box("graphite", (front - .25 + x1) / 2, base - .022, s * (half - .10), front - .35 - x1, .045, .06, .006)
        for i in range(5):
            u = front - .6 - i * .80
            m.box("cast", u, base - .012, s * (half + .035), .10, .030, .075, .006)
            m.rod("cast", (u, base, s * (half + .050)), (u, base + .016, s * (half + .050)), .011, 6)
    # Lid seams and fixing screws.
    for i in range(5):
        u = x0 - .02 - i * .635
        if u < x1 + .10:
            u = x1 + .11
        top = [(u, y + .0014, z) for y, z in last if y > 3.82]
        m.strip("seam_light", [(x + .006, y, z) for x, y, z in top], top)
        for z in (-.60, -.20, .20, .60):
            y = max(b for b, c in last if abs(c - z) < .16)
            m.rod("cast", (u - .035, y - .004, z), (u - .035, y + .004, z), .007, 8)
    m.emit(node, (front - 2.05, base, 0))


def build(car):
    for item in car["roofUnits"]:
        unit(item["node"], item["front"])
    if car.get("nose"):
        front.front(car)
        cab_225.build(car)
    interior.build(car)
