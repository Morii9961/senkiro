"""Green cars of the E233-3000, after photographs of 2012: blue seats on the upper deck, plum seats below and at the ends,
white head cloths with a row of sailing boats, red rack edges and dot matrix displays. The body is common/doubledeck.py.
"""
import doors
import doubledeck as dd
import kit
from kit import BOTH, UP, V, spline

WHITE_ROWS = [1, 2, 3, 21, 22, 23]  # rows of the end saloons, lettered white on the red rack
CLOTH = [(-.1985, .90), (-.2045, .96), (-.2115, 1.03), (-.226, 1.09), (-.262, 1.1415), (-.290, 1.1545), (-.320, 1.1575), (-.3475, 1.137),
         (-.3625, 1.07), (-.3565, .98), (-.3460, .88), (-.3405, .835)]
_seat_number, _trim = dd.number, doors.leaf_trim


def seat_pair(m, x, y, s, spec):
    """Reclining pair facing +X. One cloth covers seat and back, the table sits low behind."""
    inner, w = spec["inner"], spec["width"]
    k = "blue_fabric" if y > 2 else "green_fabric"
    for j in range(2):
        a = inner + j * (w + .012)
        z0, z1 = sorted((s * a, s * (a + w)))
        c = (z0 + z1) / 2
        dd.upholster(m, k, dd.CUSHION, z0 + .004, z1 - .004, x, y, 1.6)
        dd.upholster(m, k, dd.LOWER, z0 + .006, z1 - .006, x, y, 1.6)
        dd.upholster(m, k, dd.ROLL, z0 + .006, z1 - .006, x, y, 1.6, 11, taper=.012, wing=.030, shoulder=spec["shoulder"])
        m.strip("cloth", *[[(x + u - .004 * (v < .9 and u > -.21), y + v, c + e * .135) for u, v in CLOTH] for e in BOTH])
        up = V((-.0055, .045, 0)).normalized()
        m.plate((x - .3440, y + .862, c), (0, 0, 1), .262, .0205, (680, 1312, 512, 40), up=up, k="decals")
        # Folding table with latch, notices and net below the cloth.
        back = [(-.270, .40), (-.322, .715), (-.342, .715), (-.300, .40)]
        m.solid("shell", *[[(x + u, y + v, z) for u, v in back] for z in (c - .19, c + .19)])
        up = V((-.042, .315, 0)).normalized()
        m.plate((x - .3155, y + .50, c - .055), (0, 0, 1), .17, .085, dd.label(spec, "seatBack"), up=up)
        m.plate((x - .3215, y + .545, c + .125), (0, 0, 1), .055, .14, dd.label(spec, "seatSide"), up=up)
        m.box("alloy", x - .338, y + .728, c, .016, .040, .016, .004)
    edge, far = s * (inner - .022), s * (inner + 2 * w + .034)
    horn = spline([(1.125, .046, .027), (1.152, .046, .024), (1.176, .049, .021), (1.194, .057, .017), (1.203, .069, .012), (1.205, .080, .005)], 3)
    prev = None
    for i, (v, z, r) in enumerate(horn):
        (v0, z0, _), (v1, z1, _) = horn[max(0, i - 1)], horn[min(len(horn) - 1, i + 1)]
        n = ((v1 - v0) ** 2 + (z1 - z0) ** 2) ** .5
        ring = [(x - .296 + 1.35 * r * kit.cos(j * kit.pi / 8), y + v - (z1 - z0) / n * r * kit.sin(j * kit.pi / 8),
                 s * (inner + z + (v1 - v0) / n * r * kit.sin(j * kit.pi / 8))) for j in range(16)]
        if prev:
            m.join("graphite", prev, ring)
        prev = ring
    m.face("graphite", prev)
    mid = s * (inner + w + .006)
    for z, b in ((edge, .052), (mid, .040), (far, .046)):
        m.box("graphite", x + .045, y + .615, z, .34, .042, b, .016, 3, .04)
        m.box("graphite", x - .115, y + .50, z, .06, .22, .024, .008)
    m.rod("rubber", (x + .15, y + .345, edge), (x + .15, y + .345, edge - s * .034), .012, 14)
    side = [(-.26, .27), (.10, .27), (.21, .33), (.205, .40), (.03, .43), (-.06, .56), (-.10, .60), (-.19, .60), (-.24, .45)]
    for z in (edge, far):
        m.solid("shell", *[[(x + u, y + v, z + e * .011) for u, v in side] for e in BOTH])
    m.box("graphite", x - .02, y + .275, mid, .36, .05, 2 * w - .02, .012)
    m.rod("graphite", (x - .02, y, mid), (x - .02, y + .26, mid), .13, 28, .10)
    m.box("graphite", x - .02, y + .012, mid, .46, .024, .40, .008)
    m.box("rubber", x + .22, y + .12, mid, .05, .03, .30, .010, 3)


def unit(m, screens, spec, f, y, z, d, sign, scale=1.0, gap=.100):
    """Matrix in a black window with the car number, service mark and smoking sign below. f is the face, looking towards -d."""
    b, h = (v * scale for v in spec["case"])
    m.box("frit", f - d * .003, y, z, .006, h, b, .002)
    screens.panel(spec["material"], (f - d * .0064, y, z), (0, 0, d), UP, spec["w"] * scale, spec["h"] * scale)
    m.plate((f - d * .0015, y - gap, z), (0, 0, d), *spec["sign"], sign)


def display(m, screens, deck, f, y, z, d, sign):
    """Housing under the ceiling beside the doorway of either deck."""
    spec = deck["screen"]
    h, w = spec["housing"][1], spec["housing"][0]
    y, z = y + (.345 if y > 2.7 else .20), z / abs(z) * .645
    m.box("unit_grey", f - d * .020, y, z, .040, h, w, .006, 3)
    unit(m, screens, spec, f - d * .040, y + .045, z, d, sign, 1.0, .135)


def header(m, screens, deck, f, d, sign):
    """Housing across the full width above a gangway door."""
    m.box("unit_grey", f - d * .022, 3.112, 0, .044, .246, .80, .008, 3)
    unit(m, screens, deck["screen"], f - d * .044, 3.158, 0, d, sign, .66, .094)


def number(m, spec, item, s, a, b):
    if item["deck"] != "end":
        return _seat_number(m, spec, item, s, a, b)
    i = 2 * WHITE_ROWS.index(item["number"]) + (s > 0)
    m.plate((item["x"] - .12, 2.752, s * .9535), (-s, 0, 0), .20, .044, (256 * (i % 8) + 28, 1376 + 80 * (i // 8) + 18, 200, 44), k="decals")


def flat_end(car, d, end, floor, m, ceiling, screens):
    """Vestibule and single-deck saloon over one bogie, with red rack edges and a coved ceiling."""
    p, q, half, deck = end["partition"], end["saloonEnd"], end["door"], car["deck"]
    aisle, px, top, y0 = deck["aisle"], end["pivot"], 3.24, dd.FLOOR
    a, b = sorted((d * p, d * q))
    c, n = (a + b) / 2, b - a
    dd.flat(floor, "stair_floor", *sorted((d * px, d * p)), -1.37, 1.37, y0 + .0012)
    dd.flat(floor, dd.finish(deck, "end"), a, b, -aisle, aisle, y0 + .002)
    cove = spline([(2.775, 1.352, 0), (2.90, 1.340, 0), (3.02, 1.290, 0), (3.12, 1.190, 0), (3.185, 1.040, 0), (3.215, .880, 0), (3.232, .640, 0)], 4)
    for s in BOTH:
        dd.flat(floor, "deck_floor", a, b, *sorted((s * aisle, s * 1.37)), y0 + .0015)
        floor.box("alloy", c, y0 + .002, s * (aisle + .008), n, .004, .016, .001)
        m.face(dd.finish(deck, "dado"), [(x, y, s * 1.352) for x, y in ((a, y0), (b, y0), (b, 1.86), (a, 1.86))])
        m.box("ivory", c, 1.868, s * 1.347, n, .022, .03, .006, 3)
        m.box("shell_beige", c, 2.752, s * 1.17, n, .03, .39, .008, 3)
        m.box("rack_red", c, 2.752, s * .974, n, .054, .040, .012, 4)
        m.box("alloy", c, 2.783, s * .976, n, .010, .030, .003)
        for x in (r["x"] + .33 for r in deck["rows"] if r["deck"] == "end" and a < r["x"] < b):
            m.box("white", x, 2.752, s * .972, .012, .064, .048, .006, 3)
        rows = [[(x, y, s * z) for y, z, _ in cove] for x in (a, b)]
        ceiling.strip("ivory", *(rows if s > 0 else rows[::-1]))
        ceiling.box("lamp", c, 3.221, s * .47, n - .10, .018, .150, .006, 3)
    e = d * abs(car["body"]["front" if d > 0 else "rear"])
    c0, c1 = sorted((d * px, e - d * .09))
    ceiling.box("ivory", (c0 + c1) / 2, 3.25, 0, c1 - c0, .03, 2.70)
    for s in BOTH:
        for x0, x1 in ((px + .12, p - .10), (q + .08, abs(e) - .16)):
            if x1 - x0 > .3:
                ceiling.box("lamp", d * (x0 + x1) / 2, 3.228, s * .30, x1 - x0, .012, .08, .004)
    v = d * (px + p) / 2
    for z in (-.85, .85):
        ceiling.rod("alloy", (v, 3.236, z), (v, 3.226, z), .095, 32)
        ceiling.rod("lamp", (v, 3.226, z), (v, 3.222, z), .075, 32)
    saloon_door(m, screens, deck, d, end)
    if end.get("room"):
        x = d * q
        dd.flat(floor, "cork", *sorted((x, e - d * .09)), -.45, .45, y0 + .002)
        for s in BOTH:
            dd.sheet(m, "wood", x, .04, [(y, s * z) for y, z in ((y0, half), (y0, dd.WALL), (top, dd.WALL), (top, half))])
            m.box("shell", x, (y0 + 2.98) / 2, s * (half - .009), .06, 2.98 - y0, .018, .004)
        dd.sheet(m, "wood", x, .04, [(2.98, half), (top, half), (top, -half), (2.98, -half)])
        m.box("shell", x, 2.971, 0, .06, .018, 2 * half, .004)
        header(m, screens, deck, x - d * .021, d, end["sign"])
        {"service": dd.service_rooms, "washroom": dd.washroom}[end["room"]](car, m, screens, d, end)
    else:
        header(m, screens, deck, e - d * .177, d, end["sign"])


def saloon_door(m, screens, deck, d, end):
    """The pocket door of the common kit without its screen; the display hangs at the other end of the saloon."""
    keep, dd.display = dd.display, lambda *a: None
    dd_door(m, screens, deck, d, end)
    dd.display = keep


def leaf_trim(m, spec, c, d, s):
    """Deck notice on the glass of the entrance door, read from inside; service mark and white notice on the outside."""
    _trim(m, spec, c, d, s)
    if spec["kind"] == "single":
        m.plate((c, 2.655, s * 1.4435), (-s, 0, 0), .31, .11, (1088, 1840, 384, 104))
        m.plate((c, 2.655, s * 1.4465), (s, 0, 0), .31, .11, (1488, 1864, 124, 64))
        m.plate((c, 2.13, s * 1.4465), (s, 0, 0), .24, .085, (1088, 1840, 384, 104))
        return
    # Ringed door number at the top of the leaf: counted from the end towards car 1, A on the right seen from inside.
    x = min(spec["x"], key=lambda q: abs(q - c))
    i = 2 * sorted(spec["x"], reverse=True).index(x) + (0 if (c - x) * -s > 0 else 1)
    m.plate((c - d * .205, 2.905, s * 1.4159), (-s, 0, 0), .044, .044, (600 + 72 * (i % 4), 1148 + 72 * (i // 4), 64, 64), k="decals")


dd_door = dd.saloon_door
dd.seat_pair, dd.display, dd.number, dd.flat_end, doors.leaf_trim = seat_pair, display, number, flat_end, leaf_trim
