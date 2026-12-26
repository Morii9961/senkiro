"""Limited-express saloon with turning, reclining seat pairs, closed overhead racks and separate decks.

Written for bodies with a window band: every pane marked "moulded" gets a white moulding with a rounded opening. The seat
pair is modelled once in its own axes and stamped into every row, so a car may carry detailed seats.
car["saloon"] keys: zone, seat, rows, windowPitch, wood, carpet, partitions, decks, storage, blocks, twins, endDoors.
They are explained in docs/dispatch/reports/p4-fleet-batch-2.md.
"""
import kit
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline
from saloon_convertible import twins
from saloon_transverse import closed, pillow
from surface import fill, loop, offset, ring


def stamp(m, t, x, z, d):
    """Copy the template t, drawn round the origin for a passenger who looks towards +X, to (x, z), turned to face d."""
    start = len(m.verts)
    m.verts.extend((x + d * a, -z + d * b, c) for a, b, c in t.verts)
    m.faces.extend(range(f.start + start, f.stop + start) for f in t.faces)
    for index, uv in t.attrs:
        k = t.slots[index]
        if k not in m.slots:
            m.slots.append(k)
        m.attrs.append((m.slots.index(k), uv))


class Back:
    """Shape of one back rest: height above the floor -> front line, half width, side bolster, thickness."""
    rows = [(.34, -.185, .200, .010, .100), (.40, -.180, .214, .018, .120), (.52, -.176, .220, .028, .125), (.66, -.200, .222, .034, .120), (.80, -.244, .224, .046, .112),
            (.92, -.284, .225, .066, .100), (1.02, -.314, .222, .074, .088), (1.09, -.336, .212, .064, .074), (1.135, -.352, .190, .040, .054)]

    def __init__(self, grow=0):
        self.grow = grow

    def at(self, h):
        r = self.rows
        i = next((j for j in range(1, len(r)) if r[j][0] >= h), len(r) - 1)
        t = min(1, max(0, (h - r[i - 1][0]) / (r[i][0] - r[i - 1][0])))
        a, w, b, e = (p + (q - p) * t for p, q in zip(r[i - 1][1:], r[i][1:]))
        return a, w + self.grow, b, e

    def front(self, h, c):
        a, w, b, _ = self.at(h)
        return a + b * min(1, abs(c) / w) ** 3.2

    def place(self, u, y, lift=0.0):
        """Point on the front of the rest, for sheets laid on it: u across, y above the floor."""
        return self.front(y, u) + lift, y, u


def back_rest(m, s, floor, c0, outer):
    """One back rest at c0. outer: side of the pair that carries the coloured wing."""
    b = Back((s["w"] - .45) / 2)
    n, uv = 14, s["uv"]
    heights = [.34 + .05 * i for i in range(16)] + [1.115, 1.135]

    def columns(h):
        """Cross positions of the front columns; the second from each side follows the slanted edge of the wing."""
        e = min(.95, max(.58, .58 + (1.09 - h) * 1.28))
        return [-1, -(1 + e) / 2] + [-e + 2 * e * i / (n - 4) for i in range(n - 3)] + [(1 + e) / 2, 1]

    def section(h, shrink=0.0):
        a, w, side, t = b.at(h)
        w -= shrink
        pts = []
        for i in range(n + 1):
            c = w * columns(h)[i]
            pts.append((b.front(h, c) - .012 * (abs(c) / w) ** 8, c))
        # Rounded flank and flat rear.
        rear = a - t
        for q in (.35, .75):
            pts.append((pts[n][0] - q * (pts[n][0] - rear), w + .004 * (1 - q)))
        pts += [(rear, w - .022), (rear - .006, 0), (rear, -w + .022)]
        for q in (.75, .35):
            pts.append((pts[0][0] - q * (pts[0][0] - rear), -w - .004 * (1 - q)))
        return pts
    rings = [section(h) for h in heights]
    k = len(rings[0])

    def cloth(h, j):
        if n + 2 <= j <= n + 5:
            return "seat_shell"
        flank = 1 if n - 2 <= j <= n + 1 else -1 if j < 2 or j > n + 5 else 0
        if flank and s["wing"] and h > .80 and flank == outer:
            return s["wing"]
        return s["plain"] if flank or h < .50 else s["cloth"]
    for i in range(len(rings) - 1):
        h = (heights[i] + heights[i + 1]) / 2
        for j in range(k):
            q = [(i, j), (i, (j + 1) % k), (i + 1, (j + 1) % k), (i + 1, j)]
            pts = [(rings[r][e][0], floor + heights[r], c0 + rings[r][e][1]) for r, e in q]
            m.face(cloth(h, j if j < n else j), pts[::-1], [(p[2] * uv, p[1] * uv) for p in pts[::-1]])
    top = [(a, floor + heights[-1] + .004, c0 + c) for a, c in rings[-1]]
    m.face(s["cloth"], top[::-1], [(p[2] * uv, p[0] * uv) for p in top[::-1]])
    m.face("seat_shell", [(a, floor + heights[0], c0 + c) for a, c in rings[0]])

    class At:
        """Sheets on this back rest in car height."""
        @staticmethod
        def place(u, y, lift=0.0):
            x, h, c = b.place(u, y - floor, lift)
            return x, h + floor, c0 + c
    # Plain lumbar field with an arched upper edge.
    if s["leather"] if "leather" in s else False:
        for u in (-.135, .135):
            pts = [At.place(u, floor + .44 + .045 * i, .001) for i in range(12)]
            m.tube("seam_dark", pts, .0022, 5)
        m.tube("seam_dark", [At.place(-.135 + .27 * i / 8, floor + .64, .001) for i in range(9)], .0022, 5)
    else:
        w = b.at(.5)[1] - .030
        arch = [(-w, floor + .39), (w, floor + .39), (w, floor + .545)] + [(w * cos(t), floor + .545 + .095 * sin(t)) for t in (i * pi / 12 for i in range(1, 12))] + [(-w, floor + .545)]
        fill(m, s["plain"], At, arch, step=.05, lift=.005)
        m.join(s["plain"], ring(At, arch, -.004), ring(At, arch, .005))
        m.tube("seam_dark", [At.place(u, y, .005) for u, y in arch[2:]], .0020, 5)
    # Head rest: pad behind the cover, cover hanging over it.
    w = .135 if s.get("leather") else .128
    pad = loop([(-w - .016, floor + .905, .03), (w + .016, floor + .905, .03), (w + .016, floor + 1.118, .03), (-w - .016, floor + 1.118, .03)], 5)
    rows = [ring(At, offset(pad, g), q) for g, q in ((0, -.008), (0, .010), (-.006, .018), (-.016, .022))]
    for p, q in zip(rows, rows[1:]):
        m.join(s["cloth"], p, q)
    fill(m, s["cloth"], At, offset(pad, -.016), step=.06, lift=.022, uv=lambda u, y: (u * uv, y * uv))
    sheet = loop([(-w, floor + .885, .006), (w, floor + .885, .006), (w, floor + 1.085, .006), (-w, floor + 1.085, .006)], 3)
    fill(m, s["cover"], At, sheet, step=.03, lift=.034)
    m.join(s["cover"], ring(At, sheet, .020), ring(At, sheet, .034))


def seat_pair(s, floor, single=False):
    """Template of a pair on one pedestal: passengers look towards +X, the pair is centred on z = 0."""
    m = Batch()
    w, gap, arm = s["w"], s["gap"], s["arm"]
    uv = s["uv"]
    centres = [0] if single else [-(w + gap) / 2, (w + gap) / 2]
    half = w / 2 if single else w + gap / 2
    h = floor + .43
    for c in centres:
        outer = 1 if c > 0 else -1
        back_rest(m, s, floor, c, outer)
        prof = closed([(-.215, h - .125), (.225, h - .130), (.272, h - .070), (.255, h - .004), (.19, h + .012), (.03, h + .004), (-.12, h - .010), (-.215, h - .012)], .034)
        pillow(m, prof, [(w * .17, s["plain"]), (w * .66, s["plain"] if not s.get("leather") else s["cloth"]), (w * .17, s["plain"])], c - w / 2, uv, .040, .006)
        if s.get("leather"):
            for u in (-.135, .135):
                m.tube("seam_dark", [(a, b, c + u) for a, b in ((-.12, h - .009), (.03, h + .006), (.19, h + .014), (.250, h - .002))], .0024, 5)
        # Table, pocket and grab edge on the rear shell.
        a = Back().at(.70)
        x = a[0] - a[3]
        lean = .30
        m.box("seat_shell", x - .020, floor + .72, c, .020, .27, w - .09, .008, 3, lean)
        m.box("alloy", x - .034, floor + .845, c, .010, .016, .070, .004, 2, lean)
        m.box("seam_dark", x + .035, floor + .47, c, .016, .20, w - .11, .006, 2, .02)
        m.box("alloy", x + .026, floor + .575, c, .006, .010, w - .11, .002, 2)
    # Arm rests: moulded blades that slope to the front, the outer ones on an open bracket.
    blade = [(-.165, .640), (-.02, .632), (.165, .585), (.205, .560), (.205, .520), (.170, .505), (.02, .535), (-.165, .575)]
    bracket = [(-.150, .575), (-.085, .560), (.020, .300), (.030, .235), (-.150, .235)]
    spots = [(e * (half + arm / 2 + .002), True, e) for e in BOTH] + ([] if single else [(0, False, 1)])
    for c, out, e in spots:
        t = arm if out else gap - .012
        sec = closed([(a, floor + b) for a, b in blade], .018, 4)
        zs = [(-t / 2, -.007), (-t / 2 + .007, 0), (t / 2 - .007, 0), (t / 2, -.007)]
        rows = [[(a, b, c + q) for a, b in (offset(sec, g) if g else sec)] for q, g in zs]
        for p, q in zip(rows, rows[1:]):
            m.join("arm", p, q)
        m.face("arm", rows[0][::-1])
        m.face("arm", rows[-1])
        if out:
            sec = closed([(a, floor + b) for a, b in bracket], .03, 4)
            m.solid("arm", *[[(a, b, c + q) for a, b in sec] for q in (-t * .28, t * .28)])
            hole = closed([(a, floor + b) for a, b in ((-.118, .520), (-.095, .515), (-.030, .345), (-.118, .345))], .012, 3)
            for q in BOTH:
                face = [(a, b, c + q * (t * .28 + .0008)) for a, b in hole]
                m.face("alloy", face if q > 0 else face[::-1])
    if s.get("handle"):
        for c in centres:
            e = 1 if c > 0 else -1
            u = c + e * (w / 2 - .035)
            m.tube(s["handle"], [(-.345 - .035 * sin(t), floor + 1.085 + .055 * sin(t), u + .040 * cos(t)) for t in (i * pi / 12 for i in range(13))], .013, 12)
    # Frame, turning pedestal, foot rest for the row behind.
    m.box("graphite", -.01, floor + .275, 0, .40, .060, 2 * half - .02, .012, 3)
    m.box("inox", 0, floor + .130, 0, .19, .235, .30 if not single else .20, .030, 5)
    m.box("inox", 0, floor + .010, 0, .27, .018, .40 if not single else .28, .008, 3)
    m.box("graphite", -.12, floor + .215, half * .72, .07, .030, .10, .008, 3)
    for e in [0] if single else BOTH:
        c = e * half / 2
        m.box("arm", -.335, floor + .130, c, .085, .022, .30, .008, 3, -.35)
        m.box("arm", -.270, floor + .185, c, .12, .018, .045, .005, 2, -.55)
    return m


class Side:
    """Vertical sheet on the saloon side of a wall, seen from the aisle."""

    def __init__(self, s, z):
        self.s, self.z = s, z

    def place(self, u, y, lift=0.0):
        return self.s * u, y, self.s * (self.z - lift)


def windows(m, car, spec, floor, wall):
    """White moulding round each pair of windows, wooden dado, heater grille and blind box. Emitted with the body lean."""
    a, b = spec["zone"]
    p = Side
    for s, side in SIDES:
        sheet = p(s, wall)
        panes = [q for bay in car["sides"][side] for q in bay["panes"] if q.get("moulded")]
        n = round(spec["windowPitch"] / panes[0]["w"]) if panes else 1
        low, high = floor + .60, floor + 1.665
        for q in panes[::max(1, n)]:
            c, w = s * q["x"], q["w"] + .010
            hole = loop([(c - w / 2 + .115, floor + .705, .07), (c + w / 2 - .115, floor + .705, .07), (c + w / 2 - .115, floor + 1.560, .05), (c - w / 2 + .115, floor + 1.560, .05)], 8)
            outer = [(c - w / 2, low), (c + w / 2, low), (c + w / 2, high), (c - w / 2, high)]
            fill(m, "panel", sheet, outer, [hole], .25, .002)
            for g, h in (((0, .002), (0, .010)), ((0, .010), (-.012, .008)), ((-.012, .008), (-.020, -.075))):
                m.join("panel", ring(sheet, offset(hole, g[0]), g[1]), ring(sheet, offset(hole, h[0]), h[1]))
            # Black print behind the glass hides the pillars from outside.
            y0, y1, e = floor + .702, floor + 1.545, .122
            for u0, u1, v0, v1 in ((c - w / 2, c - w / 2 + e, y0, y1), (c + w / 2 - e, c + w / 2, y0, y1), (c - w / 2, c + w / 2, y0, y0 + .012), (c - w / 2, c + w / 2, y1 - .012, y1)):
                m.box("slot", s * (u0 + u1) / 2, (v0 + v1) / 2, s * (wall + .072), u1 - u0, v1 - v0, .004, 0)
            for u in (-1, 1):
                m.box("seam_light", s * (c + u * w / 2), (low + high) / 2, s * (wall - .0025), .003, high - low, .002, 0)
            for u, v in ((-.36, .655), (.36, .655), (-.47, .655), (.47, .655)):
                m.rod("cast", (s * (c + u * w), floor + v, s * (wall - .0015)), (s * (c + u * w), floor + v, s * (wall - .0045)), .008, 12)
            if w > 1.5:
                m.box("alloy", q["x"], floor + 1.13, s * (wall + .020), .034, .86, .030, .008, 3)
            # Blind box and pulled-up blinds.
            m.box("alloy", q["x"], floor + 1.535, s * (wall + .004), w - .25, .040, .044, .010, 3)
            m.box("shell_white", q["x"], floor + 1.505, s * (wall + .024), w - .27, .035, .006, .001)
        # Dado, heater duct and grille along the whole saloon.
        x, w = (a + b) / 2, b - a
        m.box(spec["wood"], x, floor + .435, s * (wall - .002), w, .335, .010, .001)
        m.box("inox", x, floor + .262, s * (wall - .010), w, .016, .030, .004, 3)
        m.box("alloy", x, floor + .195, s * (wall - .022), w, .110, .050, .012, 3)
        m.box("inox", x, floor + .075, s * (wall - .022), w, .130, .050, .006)
        m.box("slot", x, floor + .075, s * (wall - .0478), w - .10, .085, .002, 0)
        for i in range(1, 5):
            m.box("alloy", x, floor + .032 + i * .0170, s * (wall - .0490), w - .10, .0052, .002, 0)
        k = round((w - .1) / .045)
        for i in range(k + 1):
            m.box("alloy", a + .05 + (w - .1) * i / k, floor + .075, s * (wall - .0490), .012 if i % 2 else .006, .085, .002, 0)
        # Plain wall above and beyond the window group.
        inner = sorted(q["x"] + e * (q["w"] + .01) / 2 for q in panes for e in BOTH)
        for u, v in ((a, inner[0]), (inner[-1], b)):
            if v - u > .01:
                m.box("panel", (u + v) / 2, (low + high) / 2, s * wall, v - u, high - low, .004, 0)
        m.box("panel", x, floor + 1.74, s * (wall + .001), w, .16, .004, 0)


RACK = [(1.655, 1.345), (1.664, 1.240), (1.690, 1.120), (1.735, 1.010), (1.785, .945), (1.812, .925)]
SHELF = [(1.905, .925), (1.912, .934), (1.880, .960), (1.868, 1.10), (1.862, 1.335)]
COVE = [(1.862, 1.330), (2.00, 1.318), (2.10, 1.268), (2.185, 1.155), (2.238, .98), (2.272, .76), (2.290, .505)]


def overhead(m, tags, spec, floor):
    """Closed rack with a glossy underside, air slot and seat numbers on its nose, cove, light lines, glowing centre."""
    a, b = spec["zone"]
    curve = lambda pts, k: [(q.x + floor, q.y) for q in spline([(y, z, 0) for y, z in pts], k)]
    under, shelf, cove = curve(RACK, 5), curve(SHELF, 4), curve(COVE, 5)
    n = max(1, round((b - a) / 2.04))
    y0, nose = floor + 1.812, .925

    def sheet(k, pts, s, x0=a, x1=b):
        m.strip(k, *[[(x, y, s * z) for y, z in pts] for x in ((x0, x1) if s > 0 else (x1, x0))])
    for s in BOTH:
        sheet("rack", under, s)
        # Nose: slot between two lips, number strip above.
        for k, lo, hi, z in (("rack", 0, .012, nose), ("slot", .012, .046, nose + .014), ("panel", .046, .093, nose)):
            sheet(k, [(y0 + lo, z), (y0 + hi, z)], s)
        sheet("slot", [(y0 + .012, nose), (y0 + .012, nose + .014)], s)
        sheet("panel", [(y0 + .046, nose + .014), (y0 + .046, nose)], s)
        k = round((b - a) / .085)
        for i in range(k):
            m.box("alloy", a + (b - a) * (i + .5) / k, y0 + .029, s * (nose + .008), .006, .034, .010, .001)
        sheet("rack", shelf, s)
        sheet(spec["trimColour"], cove, s)
        for i in range(n + 1):
            x = a + (b - a) * i / n
            if 0 < i < n:
                for pts in (under, cove):
                    m.strip("seam_light", *[[(x + q, y - .0006, s * (z - .0006)) for y, z in pts] for q in ((-.0014, .0014) if s > 0 else (.0014, -.0014))])
        # Square air outlets under the rack, two per seat row pair.
        k = round((b - a) / 1.02)
        for i in range(k):
            x = a + (b - a) * (i + .5) / k
            (ya, za), (yb, zb) = under[4], under[9]
            up = V((0, yb - ya, s * (zb - za)))
            size = up.length
            up.normalize()
            c = V((x, (ya + yb) / 2, s * (za + zb) / 2))
            nrm = V((0, -abs(zb - za), -s * (yb - ya))).normalized()
            for g, e in ((.058, "slot"),):
                pts = [c + nrm * .010 + V((s * u, 0, 0)) + up * v for u, v in outline(.36, g, .008, 3)]
                m.face(e, pts if s * nrm.y * 1 > 9 else pts[::-1])
                m.face(e, pts)
            for j in range(11):
                m.solid("vane", *[[c + nrm * (.0105 + q * .006) + V((-.165 + .033 * j + u, 0, 0)) + up * v for u, v in ((-.002, -.026), (.002, -.026), (.002, .026), (-.002, .026))] for q in (0, 1)])
        # Light line of short tubes in a dark rebate, then the perforated air strip.
        y = floor + 2.292
        m.box("vane", (a + b) / 2, y + .010, s * .485, b - a, .020, .055, .003)
        k = round((b - a) / .34)
        for i in range(k):
            m.box("lamp", a + (b - a) * (i + .5) / k, y - .002, s * .485, .285, .010, .020, .004, 3)
        m.box("vane", (a + b) / 2, floor + 2.306, s * .405, b - a, .014, .105, .002)
        for i in range(5):
            m.box("slot", (a + b) / 2, floor + 2.2985, s * (.365 + .020 * i), b - a, .002, .005, 0)
        # Seat numbers.
        for r in spec["rows"]:
            for u, w in ((-.10, .085), (.10, .085)):
                x = r["x"] + u
                m.box("slot", x, y0 + .070, s * (nose - .0008), w, .017, .0010, 0)
        for x, f in ((a, 1), (b, -1)):
            pass
    m.box("ceiling_glow", (a + b) / 2, floor + 2.309, 0, b - a, .010, .705, .002)
    for i in range(n):
        x = a + (b - a) * (i + .5) / n
        for z in (-.19, .19):
            m.box("vane", x, floor + 2.303, z, 1.15, .012, .075, .003)
            for j in range(4):
                m.box("slot", x, floor + 2.2966, z + (j - 1.5) * .017, 1.12, .001, .006, 0)
    for i in range(n + 1):
        m.box("alloy", a + .01 + (b - a - .02) * i / n, floor + 2.303, 0, .014, .010, .70, .002)


def floors(m, spec, floor, wall):
    a, b = spec["zone"]
    z, q = 1.30, spec["carpetUv"]
    m.face(spec["carpet"], [(a, floor + .001, z), (b, floor + .001, z), (b, floor + .001, -z), (a, floor + .001, -z)], [(u * q, v * q) for u, v in ((a, z), (b, z), (b, -z), (a, -z))])
    for d in spec["decks"]:
        x0, x1 = d["from"], d["to"]
        m.box("deck_floor", (x0 + x1) / 2, floor - .004, 0, x1 - x0, .010, 2.62, 0)
        n = int((x1 - x0) / .20)
        for i in range(n):
            m.box("deck_stripe", x0 + (x1 - x0) * (i + .5) / n, floor + .0012, 0, (x1 - x0) / n / 2, .0012, 2.36, 0)


def partitions(spec, floor, wall):
    """Wall between saloon and deck with a two-leaf door. slideZ closes each leaf."""
    for i, p in enumerate(spec["partitions"]):
        x, half, y1, f = p["x"], p["half"], floor + p["top"], p["face"]
        m = Batch()
        wood = "wood_warm" if p["wood"] else "panel"
        arch = [(floor + y, z) for y, z in COVE[::-1]]
        for s in BOTH:
            for q, k in ((f * .012, wood), (-f * .012, "deck_wall")):
                m.box(k, x + q, (floor + 1.90 + floor) / 2 - .02, s * (half + 1.345) / 2, .024, 1.86, 1.345 - half, .002)
                sec = [(floor + 1.86, half - .001), (floor + 1.86, 1.340)] + [(y, z) for y, z in arch[::-1] if z > half] + [(floor + 2.29, half - .001)]
                m.solid(k, *[[(u, y, s * z) for y, z in sec] for u in (x + q - .012, x + q + .012)])
            m.box("alloy", x, (floor + y1) / 2, s * (half + .010), .070, y1 - floor, .022, .004, 3)
            if not p["wood"]:
                # Pane beside the opening, as wide as the back of a seat.
                m.box("glass_door", x + f * .026, floor + 1.18, s * (half + .20), .004, 1.15, .22, .001)
        for q, k in ((f * .012, wood), (-f * .012, "deck_wall")):
            m.box(k, x + q, (y1 + floor + 2.30) / 2, 0, .024, floor + 2.30 - y1, 2 * half, .001)
        m.box("alloy", x, y1 + .010, 0, .070, .022, 2 * half + .04, .004, 3)
        m.box("inox", x, floor + .004, 0, .07, .006, 2 * half, .001)
        m.plate((x + f * .0252, y1 + .085, 0), (0, 0, -f), .52, .0975, p["plate"])
        # Emergency exit pictogram box and sensor.
        m.box("white", x + f * .034, y1 + .19, .42, .020, .09, .13, .004, 3)
        m.box("green", x + f * .0445, y1 + .19, .42, .002, .07, .11, .0005)
        m.box("bezel", x + f * .034, y1 + .032, 0, .022, .030, .16, .006, 3)
        m.emit(f"saloon_partition_{i + 1}")
        for s, name in SIDES:
            leaf = Batch()
            w = half + .010
            c = s * (half + w / 2 + .010)
            xd = x - f * .040
            lo, hi = floor + .012, y1 - .006
            if p["wood"]:
                leaf.box("wood_warm", xd, (lo + hi) / 2, c, .024, hi - lo, w, .003)
                leaf.box("alloy", xd, (lo + hi) / 2, c - s * (w / 2 - .006), .028, hi - lo, .012, .002)
            else:
                leaf.box("glass_door", xd, (lo + hi) / 2, c, .012, hi - lo - .08, w - .05, .001)
                for z in BOTH:
                    leaf.box("alloy", xd, (lo + hi) / 2, c + z * (w / 2 - .016), .026, hi - lo, .032, .004, 3)
                for y in (lo + .055, hi - .025):
                    leaf.box("alloy", xd, y, c, .026, .11 if y < hi - 1 else .05, w - .02, .004, 3)
            for q in BOTH:
                leaf.box("inox", xd + q * .018, floor + 1.02, c - s * (w / 2 - .060), .010, .30, .030, .004, 3)
            leaf.emit(f"saloon_door_{i + 1}_{name}", (xd, floor, c), slideZ=-s * (w + .012))


def coil(m, x, y, z, drop, out):
    """Spiral cord of a luggage lock."""
    n = 26 * 10
    m.tube("bumper", [(x + .018 * cos(i * pi / 5) + out * sin(pi * i / n) * .04, y - drop * sin(pi * i / n) ** .8, z + .018 * sin(i * pi / 5) + .13 * (i / n - .5)) for i in range(n + 1)], .0032, 5)


def storage(m, spec, floor):
    """Three-level luggage bay: wood walls with studded bumpers, steel shelves, warning strip, number locks with cords."""
    for r in spec["storage"]:
        s = -1 if r["side"] == "L" else 1
        x0, x1 = r["from"], r["to"]
        z0, z1, top = .47, 1.325, 2.02
        c, w = (x0 + x1) / 2, x1 - x0
        for e, x in ((-1, x0), (1, x1)):
            m.box("wood", x - e * .012, floor + top / 2, s * (z0 + z1) / 2, .024, top, z1 - z0, .002)
            m.box("alloy", x - e * .012, floor + top / 2, s * (z0 + .004), .030, top, .012, .003)
        m.box("wood", c, floor + top / 2, s * (z1 + .004), w, top, .010, .001)
        m.box("deck_wall", c, floor + top + .115, s * (z0 + z1) / 2, w, .23, z1 - z0, .004)
        m.box("inox", c, floor + .055, s * (z0 + z1) / 2, w - .05, .012, z1 - z0 - .02, .002)
        for y in (.13, .26):
            m.rod("inox", (x0 + .02, floor + y, s * (z0 + .03)), (x1 - .02, floor + y, s * (z0 + .03)), .012, 14)
        for y in (.76, 1.42):
            m.box("inox", c, floor + y, s * (z0 + z1) / 2, w - .05, .016, z1 - z0 - .02, .003)
            m.box("inox", c, floor + y - .004, s * (z0 + .012), w - .05, .036, .012, .003, 3)
            m.box("yellow", c, floor + y - .004, s * (z0 + .0055), w * .62, .022, .001, 0)
            for u in (-.27, .27) if w > .9 else (0,):
                x = c + u
                m.box("inox", x, floor + y - .066, s * (z0 + .040), .22, .078, .050, .005, 3)
                m.box("bezel", x + .012, floor + y - .066, s * (z0 + .0140), .165, .058, .004, .006, 3)
                m.rod("cast", (x - .040, floor + y - .066, s * (z0 + .013)), (x - .040, floor + y - .066, s * (z0 - .004)), .014, 18)
                for j in range(4):
                    m.box("panel", x + .012 + j * .020, floor + y - .066, s * (z0 + .0115), .009, .014, .002, .001)
                coil(m, x, floor + y - .105, s * (z0 + .13), .36, 1)
        for lo in (.30, .92, 1.56):
            for e, x in ((-1, x0), (1, x1)):
                m.box("bumper", x - e * .030, floor + lo + .14, s * .92, .012, .20, .62, .012, 3)
            m.box("bumper", c, floor + lo + .14, s * (z1 - .008), w - .22, .20, .012, .012, 3)
            for i in range(round((w - .3) / .055)):
                for j in range(4):
                    m.lathe("bumper", (x0 + .17 + i * .055, floor + lo + .073 + j * .045, s * (z1 - .013)), (0, 0, -s), [(0, .012), (.004, .009), (.005, .003)], 8)


def blocks(m, spec, floor):
    """Closed rooms and equipment cabinets beside the corridor, faced with grey panels."""
    for r in spec["blocks"]:
        s = -1 if r["side"] == "L" else 1
        x0, x1, kind = r["from"], r["to"], r["kind"]
        z0, z1, top = .48, 1.340, 2.12
        c, w, h = (x0 + x1) / 2, x1 - x0, 2.12
        m.box("deck_wall", c, floor + top / 2, s * (z0 + z1) / 2, w, top, z1 - z0, .010, 3)
        face = s * (z0 - .0008)
        m.box("seam", c, floor + .92, face, w - .02, .004, .002, 0)
        m.box("inox", c, floor + .05, face, w - .01, .09, .003, .001)
        if kind in ("toilet", "accessible", "room", "urinal", "basin"):
            dw = min(w - .16, {"toilet": .62, "accessible": .86, "room": .80, "urinal": .60, "basin": .46}[kind])
            u = c if kind != "toilet" else c + .30
            for e in BOTH:
                m.box("alloy", u + e * (dw / 2 + .012), floor + .96, face, .024, 1.92, .010, .002)
            m.box("alloy", u, floor + 1.92, face, dw + .048, .024, .010, .002)
            if kind == "basin":
                m.box("ceramic", u, floor + .80, s * (z0 + .13), dw, .10, .30, .030, 5)
                m.box("alloy", u, floor + 1.40, face, dw - .04, .70, .006, .002)
            else:
                m.box("wood", u, floor + .955, face, dw, 1.90, .006, .001)
                m.box("inox", u - dw * .38, floor + 1.02, s * (z0 - .012), .024, .22, .020, .006, 3)
                m.box("bezel", u + dw * .1, floor + 1.70, face - s * .003, .16, .14, .003, .002)
                if kind in ("toilet", "accessible"):
                    m.plate((u, floor + 1.45, s * (z0 - .0050)), (-s, 0, 0), .24, .12, [0, 0, 1024, 512])
        elif kind == "aed":
            m.box("bezel", c, floor + 1.37, face, min(.44, w - .06), .46, .004, .008, 3)
            m.box("white", c, floor + 1.37, s * (z0 - .010), min(.40, w - .09), .42, .022, .010, 3)
            m.box("aed", c, floor + 1.37, s * (z0 - .0225), min(.25, w - .16), .24, .003, .05, 5)
        if kind in ("aed", "cabinet"):
            m.box("seam", c, floor + .47, face, w - .10, .62, .002, .001)
            m.box("deck_wall", c, floor + .47, s * (z0 - .002), w - .11, .61, .003, .001)
            m.box("slot", c, floor + .735, s * (z0 - .0036), w - .18, .020, .002, .001)
            m.rod("inox", (c + w * .3, floor + 1.72, face), (c + w * .3, floor + 1.72, s * (z0 - .006)), .016, 20)
            if kind == "cabinet":
                for i in range(9):
                    m.box("slot", c, floor + 1.95 + i * .014, face, w - .30, .005, .003, 0)


def decks(m, spec, floor, wall):
    """Low metal ceiling with round lamps over each deck, and wall panels beside the doors."""
    for d in spec["decks"]:
        x0, x1 = d["from"], d["to"]
        n = max(1, round((x1 - x0) / .62))
        y = floor + 2.10
        for i in range(n):
            a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
            for z in (-.86, 0, .86):
                m.box("deck_ceiling", (a + b) / 2, y + .012, z * 1.0, b - a - .005, .020, .855 if z else .855, .002)
            m.lathe("alloy", ((a + b) / 2, y + .003, 0), (0, -1, 0), [(0, .068), (.004, .066), (.005, .056)], 28)
            m.rod("lamp", ((a + b) / 2, y + .001, 0), ((a + b) / 2, y - .003, 0), .054, 28)


def gang_doors(spec, car, floor):
    """End wall towards the next car: two white leaves with one tall slit window between them; slideZ closes each leaf."""
    for d in spec["endDoors"]:
        e = abs(car["body"]["rear"] if d < 0 else car["body"]["front"])
        x, half, y1 = d * (e - .10), .40, floor + 1.90
        name = "front" if d > 0 else "rear"
        m = Batch()
        for s in BOTH:
            m.box("deck_wall", x, floor + 1.06, s * (half + 1.20) / 2, .020, 2.12, 1.20 - half, .002)
            m.box("alloy", x, floor + .95, s * (half + .010), .040, 1.90, .022, .004, 3)
        m.box("deck_wall", x, floor + 2.01, 0, .020, .22, 2 * half, .001)
        m.box("alloy", x, y1 + .010, 0, .040, .022, 2 * half + .04, .004, 3)
        m.box("inox", x, floor + .005, 0, .09, .008, 2 * half, .002)
        m.emit("saloon_end_" + name)
        leaf = Batch()
        w = 2 * half + .02
        c, xd = d * (half + w / 2 + .012), x + d * .034
        slit, gap = .075, .06
        for z0, z1 in ((-w / 2, -gap), (gap, w / 2)):
            leaf.box("panel", xd, floor + .955, c + (z0 + z1) / 2, .028, 1.88, z1 - z0, .003)
        for y0, y2 in ((.015, .20), (1.84, 1.895)):
            leaf.box("panel", xd, floor + (y0 + y2) / 2, c, .028, y2 - y0, 2 * gap, .001)
        leaf.box("glass_door", xd, floor + 1.02, c, .008, 1.64, 2 * gap, .001)
        for q in BOTH:
            leaf.box("frit", xd + q * .013, floor + 1.02, c + slit * .74, .004, 1.64, .012, .001)
            leaf.box("frit", xd + q * .013, floor + 1.02, c - slit * .74, .004, 1.64, .012, .001)
            leaf.box("inox", xd + q * .0155, floor + .075, c, .003, .12, w - .01, .001)
            leaf.box("bezel", xd + q * .0155, floor + 1.0, c - d * (w / 2 - .060), .004, .15, .035, .010, 3)
        leaf.emit("gangway_door_" + name, (xd, floor, c), slideZ=-c)


def build(car):
    spec = car["saloon"]
    floor, wall = spec["floorY"], spec["wallZ"]
    seat = spec["seat"]
    with kit.plain():
        parts = {k: Batch() for k in ("saloon_seats", "luggage_racks", "saloon_ceiling", "saloon_floor", "saloon_deck", "luggage_storage")}
        pair, single = seat_pair(seat, floor), None
        width = 2 * seat["w"] + seat["gap"] + 2 * seat["arm"]
        inner = 1.315 - seat["wallGap"]
        for r in spec["rows"]:
            for s, side in SIDES:
                if side not in r.get("sides", "LR"):
                    continue
                if r.get("single"):
                    single = single or seat_pair(seat, floor, True)
                    stamp(parts["saloon_seats"], single, r["x"], s * (inner - (seat["w"] + 2 * seat["arm"]) / 2), r["dir"])
                else:
                    stamp(parts["saloon_seats"], pair, r["x"], s * (inner - width / 2), r["dir"])
        overhead(parts["luggage_racks"], None, spec, floor)
        floors(parts["saloon_floor"], spec, floor, wall)
        storage(parts["luggage_storage"], spec, floor)
        blocks(parts["saloon_deck"], spec, floor)
        decks(parts["saloon_ceiling"], spec, floor, wall)
        for name, m in parts.items():
            if m.faces:
                m.emit(name)
        partitions(spec, floor, wall)
        gang_doors(spec, car, floor)
        twins(spec, car)
    m = Batch()
    windows(m, car, spec, floor, wall)
    m.emit("saloon_fittings")
