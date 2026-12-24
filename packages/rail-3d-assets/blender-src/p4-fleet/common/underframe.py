"""Bogies with separate wheelset nodes, underfloor cabinets, tanks and piping."""
from kit import BOTH, SIDES, Batch, cos, pi, sin


def bogie(car, sign, label):
    spec = car["bogies"]
    x = spec["centers"][0 if sign < 0 else 1]
    b = spec["wheelbase"] / 2
    m = Batch()
    m.box("cast", x, .522, 0, .542, .25, 2.11, .036)
    for s in BOTH:
        m.box("cast", x, .57, s * .864, 2 * b + .39, .212, .202, .047)
        m.box("graphite", x, .486, s * .974, 1.479, .128, .057, .022)
        for y, r in ((.683, .243), (.74, .251), (.799, .239), (.851, .253)):
            m.rod("rubber" if y != .851 else "cast", (x, y - .032, s * .88), (x, y + .032, s * .88), r, 32)
        for d in BOTH:
            u = x + b * d
            m.box("cast", u, .431, s * .838, .342, .287, .289, .045, 4)
            m.rod("graphite", (u, .43, s * .954), (u, .43, s * 1.027), .118, 32)
            for i in range(8):
                a = i * pi / 4
                m.rod("alloy", (u + .084 * cos(a), .43 + .084 * sin(a), s * 1.025),
                      (u + .084 * cos(a), .43 + .084 * sin(a), s * 1.046), .012, 6)
            for t in BOTH:
                m.tube("graphite", [(u + t * .232 + .064 * cos(i * pi / 8), .426 + .005 * i,
                                     s * .868 + .064 * sin(i * pi / 8)) for i in range(81)], .016, 8)
                m.rod("cast", (u + t * .232, .811, s * .868), (u + t * .232, .85, s * .868), .087, 20)
                m.rod("cast", (u + t * .232, .387, s * .868), (u + t * .232, .433, s * .868), .086, 20)
                m.box("cast", u + t * .191, .415, s * .869, .132, .056, .128, .012)
            m.box("cast", u, .852, s * .868, .625, .054, .147, .023)
            for v, y in ((u - .194 * d, .445), (u - .452 * d, .745)):
                m.rod("cast", (v, y, s * .846), (v, y, s * 1.05), .046, 16)
                m.rod("alloy", (v, y, s * 1.05), (v, y, s * 1.063), .024, 6)
                m.rod("cast", (v, .585, s * .902), (v, y, s * .902), .048)
            m.rod("cast", (u + .176 * d, .721, s * .865), (u - .176 * d, .721, s * .865), .067)
            m.rod("alloy", (u - .194 * d, .445, s * 1.01), (u - .452 * d, .745, s * 1.014), .028)
            m.rod("graphite", (u - .322 * d, .592, s * 1.01), (u - .458 * d, .757, s * 1.014), .047)
            m.box("cast", u - .364 * d, .448, s * .575, .145, .247, .198, .029)
    return x, b, m.emit("bogie_" + ("rear" if sign < 0 else "front"), (x, 0, 0))


def bogie_beam(car, sign, label):
    """Bolsterless bogie with axle-beam primary guidance and a visible yaw damper."""
    spec = car["bogies"]
    x = spec["centers"][0 if sign < 0 else 1]
    b, r = spec["wheelbase"] / 2, spec["wheel"] / 2
    m = Batch()
    for d in BOTH:
        m.rod("cast", (x + d * .30, .56, -.95), (x + d * .30, .56, .95), .083, 28)
    m.box("cast", x, .56, 0, .5, .16, .62, .03, 3)
    m.box("graphite", x, .70, 0, .36, .2, .34, .04, 3)
    for s in BOTH:
        z = s * .94
        # Pressed side frame: dropped centre, raised horns over both axle springs.
        top = [(-1.42, .80), (-.78, .80), (-.46, .655), (.46, .655), (.78, .80), (1.42, .80)]
        low = [(-1.42, .725), (-.86, .70), (-.52, .50), (.52, .50), (.86, .70), (1.42, .725)]
        pts = [(x + u * b / 1.05, y) for u, y in top + low[::-1]]
        from kit import rounded
        loop = rounded([(u, y, 0) for u, y in pts] + [(pts[0][0], pts[0][1], 0)], .07, 5)[:-1]
        rows = [[(p[0], p[1], z + s * t) for p in loop] for t in (-.085, .085)]
        inset = [[(x + (p[0] - x) * .992, .655 + (p[1] - .655) * .94, z + s * t) for p in loop] for t in (-.097, .097)]
        m.join("cast", rows[0], rows[1])
        for a, c in zip(rows, inset):
            m.join("cast", a, c)
            m.face("cast", c)
        # Air spring: bead ring, bellows, upper plate.
        m.lathe("rubber", (x, .655, z), (0, 1, 0), [(0, .19), (.012, .235), (.045, .262), (.095, .268),
                                                 (.14, .25), (.165, .215), (.175, .215)], 48)
        m.lathe("cast", (x, .83, z), (0, 1, 0), [(0, .27), (.016, .27), (.018, .23), (.05, .23)], 40)
        for d in BOTH:
            u = x + b * d
            # Coil spring pot, axle box, control arm pivoting inboard.
            m.rod("cast", (u, .59, z), (u, .80, z), .118, 28)
            m.tube("graphite", [(u + .092 * cos(i * pi / 8), .525 + .0021 * i, z + .092 * sin(i * pi / 8))
                                for i in range(49)], .017, 8)
            m.rod("cast", (u, .505, z), (u, .53, z), .13, 28)
            m.rod("graphite", (u, r, z - s * .12), (u, r, z + s * .115), .152, 36)
            m.rod("cast", (u, r, z + s * .115), (u, r, z + s * .15), .138, 36, .118)
            m.box("cast", u, .49, z, .25, .075, .21, .02, 3)
            for i in range(6):
                a = i * pi / 3
                m.rod("alloy", (u + .1 * cos(a), r + .1 * sin(a), z + s * .13),
                      (u + .1 * cos(a), r + .1 * sin(a), z + s * .158), .011, 6)
            arm = [(u - d * .1, r + .07), (u - d * .52, .575), (u - d * .56, .50), (u - d * .52, .44), (u - d * .1, r - .08)]
            m.solid("cast", *[[(a, y, z + s * t) for a, y in arm] for t in (-.05, .05)])
            m.rod("rubber", (u - d * .52, .508, z - s * .075), (u - d * .52, .508, z + s * .075), .062, 24)
            m.rod("alloy", (u - d * .52, .508, z + s * .075), (u - d * .52, .508, z + s * .09), .022, 6)
            # Vertical primary damper outside the horn.
            v = u + d * .245
            m.rod("cast", (v, .35, z + s * .1), (v, .52, z + s * .1), .028, 16)
            m.rod("inox", (v, .50, z + s * .1), (v, .66, z + s * .1), .017, 14)
            m.rod("graphite", (v, .62, z + s * .1), (v, .74, z + s * .1), .036, 16)
            for y in (.35, .74):
                m.rod("cast", (v, y, z + s * .06), (v, y, z + s * .135), .03, 14)
            m.box("cast", (u + v) / 2, .33, z + s * .05, .2, .05, .09, .012)
            # Tread brake unit and shoe.
            w = u - d * (r + .07)
            m.box("cast", w - d * .07, .47, s * .56, .17, .2, .22, .03, 3)
            m.solid("graphite", *[[(u - d * (r + g) * cos(t), .43 + (r + g) * sin(t), s * q)
                                   for g, t in [(.006, k * .09) for k in range(-3, 4)] + [(.045, k * .09) for k in range(3, -4, -1)]]
                                  for q in (.485, .575)])
            m.tube("rubber", [(u + d * .06, r + .06, z + s * .14), (u + d * .2, r + .16, z + s * .15),
                              (u + d * .31, .62, z + s * .12), (u + d * .32, .78, z + s * .02)], .011, 8)
        # Yaw damper between the frame bracket and the body bracket.
        q = s * 1.13
        a, c = x - .34, x + .43
        m.rod("cast", (a, .545, q), (a + .42, .55, q), .047, 22)
        m.rod("inox", (a + .4, .55, q), (c, .555, q), .025, 18)
        m.box("cast", c, .60, s * 1.08, .11, .17, .12, .02)
        for u, y in ((a, .545), (c, .555)):
            m.rod("rubber", (u, y, q - .045), (u, y, q + .045), .052, 20)
            m.rod("alloy", (u, y, q + s * .045), (u, y, q + s * .058), .02, 6)
        # Body bracket reaches down beside the frame.
        m.solid("cast", *[[(a - .13 + u, y, s * t) for u, y in ((0, .92), (.27, .92), (.17, .51), (.09, .51))]
                          for t in (1.045, 1.075)])
        m.box("cast", x + .1, .60, s * 1.055, .2, .16, .07, .03, 3)
        m.rod("cast", (x - .02, .60, s * 1.02), (x - .02, .60, s * 1.1), .06, 20)
    for d in BOTH if spec.get("motors", True) else ():
        u = x + d * (b - .36)
        m.rod("service", (u, .45, -.30), (u, .45, .24), .215, 36)
        for i in range(7):
            m.rod("graphite", (u, .45, -.24 + i * .07), (u, .45, -.215 + i * .07), .225, 36)
        m.rod("cast", (x + d * b, .43, .27), (x + d * b, .43, .40), .22, 32)
        m.rod("cast", (u, .45, .27), (u, .45, .40), .14, 28)
    return x, b, m.emit("bogie_" + ("rear" if sign < 0 else "front"), (x, 0, 0))


def wheelsets(car, x, b, label, pivot):
    r = car["bogies"].get("wheel", .86) / 2
    for d in BOTH:
        w = Batch()
        u = x + d * b
        w.rod("graphite", (u, r, -.904), (u, r, .904), .098, 32)
        for s in BOTH:
            for a, c, q, k in ((.461, .598, r, "inox"), (.598, .615, .381, "cast"),
                               (.615, .629, .325, "graphite"), (.629, .657, .301, "alloy"),
                               (.657, .689, .188, "cast"), (.266, .326, .278, "alloy")):
                w.rod(k, (u, r, s * a), (u, r, s * c), q, 64)
            for i in range(12):
                a = i * pi / 6
                w.rod("graphite", (u + .237 * cos(a), r + .237 * sin(a), s * .656),
                      (u + .237 * cos(a), r + .237 * sin(a), s * .662), .014, 10)
        w.emit("wheelset_" + label + str(d + 2), (u, r, 0), pivot)


def cabinet(m, s, x, w, h, z, n, vent, body="service"):
    y = .874 - h / 2
    m.box(body, x, y, s * (z - .341), w, h, .682, .029, 4)
    for d in BOTH:
        m.box("cast", x + d * (w / 2 - .093), .876, s * (z - .34), .077, .067, .808, .011)
    pitch = (w - .048) / n
    for i in range(n):
        u = x + (i - (n - 1) / 2) * pitch
        m.box("rubber", u, y, s * (z + .003), pitch - .014, h - .048, .014, .006)
        m.box(body, u, y, s * (z + .014), pitch - .031, h - .063, .019, .008)
        if vent != "sealed" and (i != 2 or vent == "vertical"):
            m.box("rubber", u, y, s * (z + .025), pitch - .19, h - .186, .009)
            if vent == "horizontal":
                for j in range(11):
                    m.box("cast", u, y + (j - 5) * (h - .204) / 10, s * (z + .04), pitch - .18, .016, .031, .005)
            else:
                for j in range(16):
                    m.box("graphite", u + (j - 7.5) * (pitch - .208) / 15, y, s * (z + .046), .018, h - .175, .05, .004)
        else:
            m.box("graphite", u, y + .057, s * (z + .03), .157, .037, .026, .006)
            m.box("alloy", u, y + .057, s * (z + .046), .126, .012, .008)
        for d in BOTH:
            m.box("cast", u + d * (pitch / 2 - .049), y, s * (z + .037), .023, .091, .029, .005)
        m.box("amber", u + .167 * min(1, pitch / .5), .81, s * (z + .026), .061, .031, .004)
    m.tube("rubber", [(x - w / 2, .701, s * (z - .226)), (x - w / 2 - .066, .421, s * (z - .212)),
                      (x - w / 2 + .19, .854 - h, s * (z - .124)), (x + .29, .854 - h, s * (z - .115)),
                      (x + .4, y, s * (z - .115))], .021)


def tank(m, x0, x1, y, z, r, pipe=True):
    m.rod("graphite", (x0, y, z), (x1, y, z), r, 40)
    for x in (x0 + .184, x1 - .183):
        m.rod("cast", (x, y, z), (x + .063, y, z), r + .013, 40)
        m.box("cast", x, y + .169, z, .064, .351, .15)
    if pipe:
        m.tube("copper", [(x1 - .006, y, z), (x1 + .094, y, z), (x1 + .13, y + .045, z), (x1 + .13, y + .308, z)], .021)


def underfloor(car):
    spec = car.get("underfloor")
    if not spec:
        return
    m = Batch()
    # Centre X, width, height, outer Z, cover bays, louvre orientation, optional paint.
    for s, side in SIDES:
        for item in spec["cabinets"][side]:
            cabinet(m, s, *item)
        for z in [spec.get("trunkZ", .234)] if spec.get("trunk", True) else []:
            m.rod("graphite", (-5, .806, s * z), (5, .806, s * z), .042)
    for item in spec.get("tanks", []):
        tank(m, *item)
    for f in spec.get("fittings", []):
        opts = {k: v for k, v in f.items() if k != "type"}
        FITTINGS[f["type"]](m, **opts)
    m.emit("underfloor_equipment")


def louvre_box(m, side, x, w, h, z, paint="service"):
    """Fan-cooled box: round mesh grille on one half, access lid on the other."""
    s = -1 if side == "L" else 1
    y = .874 - h / 2
    m.box(paint, x, y, s * (z - .3), w, h, .6, .03, 4)
    m.box("rubber", x, y, s * z, w - .05, h - .05, .012, .005)
    m.box(paint, x, y, s * (z + .008), w - .07, h - .07, .014, .006, 3)
    m.rod("cast", (x, y, s * (z + .014)), (x, y, s * (z + .022)), min(w, h) * .3, 32)
    m.rod("graphite", (x, y, s * (z + .022)), (x, y, s * (z + .024)), min(w, h) * .26, 32)
    for i in range(7):
        v = (i - 3) * min(w, h) * .07
        m.box("cast", x, y + v, s * (z + .027), min(w, h) * .48, .008, .006, .002)


def cable_tray(m, x0, x1, z, y=.86, count=4):
    for i in range(count):
        m.rod("rubber", (x0, y - .012 * (i % 2), z + .035 * i), (x1, y - .012 * (i % 2), z + .035 * i), .013, 8)
    n = int((x1 - x0) / .8)
    for i in range(n + 1):
        m.box("graphite", x0 + (x1 - x0) * i / n, y + .012, z + .035 * (count - 1) / 2, .04, .05, .04 * count, .006)


def grille_box(m, side, x, w, h, z, top=.80, tray=0, paint="service", rows=6, cols=11):
    """Resistor or reactor in an open cage, hung low, with an optional heat shield above it."""
    s = -1 if side == "L" else 1
    y = top - h / 2
    m.box("graphite", x, y, s * (z - .30), w - .03, h - .03, .56, .01)
    for v in (y - h / 2, y + h / 2):
        m.box(paint, x, v, s * (z - .28), w, .03, .62, .006)
    for d in BOTH:
        m.box(paint, x + d * w / 2, y, s * (z - .28), .03, h, .62, .006)
    for i in range(1, cols):
        m.box("cast", x - w / 2 + w * i / cols, y, s * z, .010, h - .03, .012, .002)
    for i in range(1, rows):
        m.box("cast", x, y - h / 2 + h * i / rows, s * (z + .004), w - .03, .008, .012, .002)
    for d in BOTH:
        m.box("cast", x + d * (w / 2 - .06), (top + .90) / 2, s * (z - .1), .05, .90 - top, .05, .006)
    if tray:
        m.solid(paint, *[[(u, v, s * q) for u, v in ((x - tray / 2, .872), (x + tray / 2, .872), (x + tray / 2 + .10, .79), (x + tray / 2 + .085, .782), (x + tray / 2 - .01, .850), (x - tray / 2 + .01, .850), (x - tray / 2 - .085, .782), (x - tray / 2 - .10, .79))]
                          for q in sorted((z - .50, z + .02))])


FITTINGS = {"fanBox": louvre_box, "cables": cable_tray, "grilleBox": grille_box}
BOGIES = {"coil": bogie, "beam": bogie_beam}


def build(car):
    for sign, label in SIDES:
        x, b, pivot = BOGIES[car["bogies"]["type"]](car, sign, label)
        wheelsets(car, x, b, label, pivot)
    underfloor(car)
