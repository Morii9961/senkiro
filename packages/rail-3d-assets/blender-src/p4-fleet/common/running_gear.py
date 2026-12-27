"""Optional profiled axle-beam bogie and mixed-panel equipment enclosures."""
from kit import BOTH, Batch, cos, pi, rounded, sin


def casting(m, material, profile, z, depth, radius):
    """Extrude a closed, radiused XY outline with outward-facing caps on both sides."""
    points = [(u, v, 0) for u, v in profile]
    if sum(a[0] * b[1] - b[0] * a[1] for a, b in zip(points, points[1:] + points[:1])) < 0:
        points.reverse()
    loop = rounded(points[-1:] + points + points[:1], radius, 4)[1:-1]
    m.solid(material, *[[(u, v, t) for u, v, _ in loop] for t in (z - depth / 2, z + depth / 2)])


def running_gear(spec, sign, label):
    frame = spec["sideFrame"]
    x = spec["centers"][0 if sign < 0 else 1]
    b, r = spec["wheelbase"] / 2, spec["wheel"] / 2
    rail, offset = spec.get("gauge", 1.067) / 2, frame["z"]
    paint = frame["material"]
    box, spring, link = frame["axleBox"], frame["spring"], frame["traction"]
    m = Batch()
    for d in BOTH:
        u = x + d * .29
        m.rod(paint, (u, .55, -offset), (u, .55, offset), .086, 24)
        if spec.get("motors", True):
            a = x + d * (b - .36)
            m.rod("graphite", (a, r, -.32), (a, r, .28), .215, 32)
            for i in range(7):
                m.rod(paint, (a, r, -.27 + i * .08), (a, r, -.24 + i * .08), .225, 24)
            for v, radius in ((a, .16), (x + d * b, .22)):
                m.rod(paint, (v, r, .26), (v, r, .39), radius, 28)
    # Centre traction link between the car pivot and the crossmember.
    m.rod(paint, (x, .46, 0), (x, .91, 0), .137, 28)
    end = x + sign * link["reach"]
    m.box(paint, end, .55, 0, .15, .29, .25, .025)
    m.rod(paint, (x, .47, 0), (end, .47, 0), link["radius"], 20)
    for u in (x, end):
        m.rod("rubber", (u, .47, -.14), (u, .47, .14), .074, 20)
    for s in BOTH:
        z = s * offset
        # X in the outline is a fraction of half the wheelbase.
        casting(m, paint, [(x + b * u, y) for u, y in frame["outline"]], z, frame["depth"], .045)
        air = spring["airRadius"]
        seat = spring["seat"]
        m.lathe("rubber", (x, seat, z), (0, 1, 0),
                [(h, air * k) for h, k in ((0, .74), (.024, .94), (.06, 1), (.108, .97), (.15, .78))], 36)
        m.rod(paint, (x, seat + .145, z), (x, .906, z), air, 32)
        for d in BOTH:
            u = x + d * b
            # Short primary spring inside the horn and the cast radius arm below it.
            y0 = r + box["radius"] * .83
            m.rod(paint, (u, y0, z), (u, y0 + .032, z), spring["radius"] + .025, 24)
            m.tube("rubber", [(u + spring["radius"] * cos(i * pi / 8),
                               y0 + .03 + spring["height"] * i / 48,
                               z + spring["radius"] * sin(i * pi / 8)) for i in range(49)], .016, 8)
            arm = [(u - d * t, r + h) for t, h in ((.01, .105), (.41, .07), (.57, .015),
                                                     (.55, -.075), (.31, -.043), (.03, -.113))]
            casting(m, paint, arm, z + s * .052, .108, .025)
            face = z + s * box["depth"] / 2
            m.rod(paint, (u, r, z - s * box["depth"] / 2), (u, r, face), box["radius"], 32)
            radius = box["radius"] * .83
            m.lathe("graphite", (u, r, face), (0, 0, s),
                    [(0, radius), (.021, radius), (.036, radius * .84), (.036, .028), (.047, .026)], 32)
            for i in range(box["bolts"]):
                angle = i * 2 * pi / box["bolts"]
                a, h = u + .69 * radius * cos(angle), r + .69 * radius * sin(angle)
                m.rod("cast", (a, h, face + s * .033), (a, h, face + s * .048), .012, 6)
            p = u - d * .52
            m.rod("rubber", (p, r, z - s * .07), (p, r, z + s * .11), .069, 24)
            m.rod(paint, (p, r, z + s * .11), (p, r, z + s * .124), .032, 8)
            # Vertical damper with lower foot and brake shoe behind the arm.
            v = u + d * .243
            m.box(paint, u + d * .16, r - .066, z, .23, .058, .155, .012)
            m.rod(paint, (v, r - .07, z), (v, .74, z), .042, 20)
            m.rod("graphite", (v, .53, z), (v, .79, z), .061, 20)
            m.tube("rubber", [(u, r + .075, face), (v, r + .13, face), (v, .78, z)], .012, 8)
            w = u - d * (r + .082)
            m.box(paint, w, r + .035, s * rail, .14, .25, .2, .028)
            m.box(paint, w, .55, s * (rail + offset) / 2, .095, .12, offset - rail, .015)
        # Outboard yaw damper, mirrored towards the centre of the car.
        q = z + s * (frame["depth"] / 2 + .08)
        a, c = x - sign * link["bracket"], x + sign * .08
        y = link["y"]
        casting(m, "graphite", [(a - .125, .91), (a + .125, .91), (a + .038, y - .044),
                                (a - .038, y - .044)], q, .063, .018)
        m.box(paint, c, y + .09, q - s * .059, .146, .24, .148, .024)
        m.rod("cast", (a, y, q), (c, y, q), .033, 18)
        m.rod("graphite", (a, y, q), (a + .52 * (c - a), y, q), .048, 20)
        for u in (a, c):
            m.rod(paint, (u, y, q - .06), (u, y, q + .06), .05, 20)
            m.rod("cast", (u, y, q + s * .06), (u, y, q + s * .072), .02, 6)
    parent = m.emit("bogie_" + ("rear" if sign < 0 else "front"), (x, 0, 0))
    for d in BOTH:
        wheel = Batch()
        u = x + d * b
        wheel.rod(paint, (u, r, -offset), (u, r, offset), .087, 32)
        for s in BOTH:
            # Keep the running surface at Y=0. The recessed web avoids a shiny flat disc.
            wheel.lathe(frame["wheelMaterial"], (u, r, s * rail), (0, 0, s),
                        [(-.06, .09), (-.06, r - .008), (-.05, r), (.061, r), (.073, r - .01),
                         (.073, r - .054), (.059, r - .069), (.012, r - .09), (.008, .18),
                         (.057, .135), (.104, .13), (.104, .09)], 64)
        wheel.emit("wheelset_" + label + str(d + 2), (u, r, 0), parent)


def enclosure(m, s, x, w, h, z, panels, depth=.64, material="service", top=.874):
    """A housing with independently sized service panels, ordered along +X."""
    y = top - h / 2
    m.box(material, x, y, s * (z - depth / 2), w, h, depth, .021, 3)
    for d in BOTH:
        a = x + d * (w / 2 - .07)
        m.box("graphite", a, (top + .91) / 2, s * (z - depth / 2), .062, .93 - top, depth + .016, .008)
    total = sum(weight for weight, _ in panels)
    start = x - w / 2 + .014
    for weight, style in panels:
        pitch = (w - .028) * weight / total
        u = start + pitch / 2
        start += pitch
        m.box("rubber", u, y, s * (z + .003), pitch - .003, h - .021, .009)
        m.box(material, u, y, s * (z + .012), pitch - .015, h - .037, .016, .007)
        if style == "bolted":
            # Perimeter fasteners, pressed ribs, two lower inspection plugs.
            for width, height in ((pitch - .08, h - .099), (pitch - .15, h - .18)):
                for d in BOTH:
                    m.box(material, u, y + d * height / 2, s * (z + .024), width, .014, .012, .004)
                    m.box(material, u + d * width / 2, y, s * (z + .024), .014, height, .012, .004)
            nx, ny = max(1, round((pitch - .12) / .105)), max(1, round((h - .14) / .105))
            for i in range(nx + 1):
                for j in (range(ny + 1) if i in (0, nx) else (0, ny)):
                    a, v = u + (pitch - .12) * (i / nx - .5), y + (h - .14) * (j / ny - .5)
                    m.rod("cast", (a, v, s * (z + .019)), (a, v, s * (z + .037)), .014, 6)
        elif style == "fins":
            m.box("rubber", u, y, s * (z + .022), pitch - .11, h - .24, .008)
            for i in range(13):
                m.box("cast", u + (i - 6) * (pitch - .14) / 12, y, s * (z + .039), .018, h - .22, .036, .004)
        elif style == "band":
            m.box(material, u, y - .056, s * (z + .037), pitch + .018, .026, .06, .006)
        elif style != "flush":
            raise ValueError(style)
        if style in ("flush", "bolted"):
            for d in BOTH:
                v = top - h + (.143 if style == "bolted" else .077)
                a = u + d * (pitch * .29)
                m.rod("cast", (a, v, s * (z + .018)), (a, v, s * (z + .033)), .034, 16)
                m.rod("graphite", (a, v, s * (z + .033)), (a, v, s * (z + .039)), .014, 6)
        if style != "flush" or len(panels) == 1:
            m.box("seam", u, y + (h * .19 if style == "bolted" else -.012 if style == "band" else -.35 * h),
                  s * (z + .027), min(.24, pitch * .55), .047, .012, .003)
