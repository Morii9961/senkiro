"""Tokyo Metro 18000 series FS-781 single-link bolstered bogies (1,067 mm gauge).

Verified on resp_bogie_1640280.jpg (Response.jp orthogonal press photo):
- Light metallic grey side frame & central bolster (distinct from black bolsterless frames)
- Horizontal single-link traction rod & central swing-bolster beam
- Black axle-box end caps with bolted rim and bright yellow center dot
- Coil primary springs + vertical axle dampers + rubber air springs.
"""
import bpy
from kit import BOTH, SIDES, Batch, cos, pi, rounded, sin


def _remove_old():
    for name in list(bpy.data.objects.keys()):
        if name.startswith(("bogie_", "wheelset_")):
            obj = bpy.data.objects[name]
            mesh = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)
            if mesh and mesh.users == 0:
                bpy.data.meshes.remove(mesh)


def _bogie(car, sign, motored):
    spec = car["bogies"]
    x = spec["centers"][0 if sign < 0 else 1]
    b, r = spec["wheelbase"] / 2, spec["wheel"] / 2
    m = Batch()
    fk = "bogie_grey"
    # Central bolstered transom + bolster beam + horizontal traction link
    for d in BOTH:
        m.rod(fk, (x + d * .32, .56, -.92), (x + d * .32, .56, .92), .078, 22)
    m.box(fk, x, .60, 0, .54, .22, 1.88, .035, 3)
    m.box("graphite", x, .72, 0, .38, .18, .38, .04, 3)
    for s in BOTH:
        z = s * .92
        top = [(-1.36, .79), (-.74, .79), (-.44, .655), (.44, .655), (.74, .79), (1.36, .79)]
        low = [(-1.36, .715), (-.82, .69), (-.50, .49), (.50, .49), (.82, .69), (1.36, .715)]
        pts = [(x + u * b / 1.05, y) for u, y in top + low[::-1]]
        loop = rounded([(u, y, 0) for u, y in pts] + [(pts[0][0], pts[0][1], 0)], .065, 4)[:-1]
        rows = [[(p[0], p[1], z + s * t) for p in loop] for t in (-.078, .078)]
        inset = [[(x + (p[0] - x) * .992, .655 + (p[1] - .655) * .94, z + s * t) for p in loop] for t in (-.090, .090)]
        m.join(fk, rows[0], rows[1])
        for a, c in zip(rows, inset):
            m.join(fk, a, c)
            m.face(fk, c)
        # Bolster end housing & air spring
        m.box(fk, x, .62, z + s * .04, .44, .18, .14, .025, 3)
        m.lathe("rubber", (x, .685, z), (0, 1, 0), [
            (0, .19), (.012, .235), (.045, .264), (.095, .270),
            (.14, .25), (.165, .215), (.175, .215),
        ], 36)
        m.lathe(fk, (x, .855, z), (0, 1, 0), [(0, .27), (.016, .27), (.018, .23), (.045, .23)], 32)
        # Bolster anchor rod (single-link horizontal bar visible on resp_bogie_1640280.jpg)
        m.rod("graphite", (x - .42, .56, z + s * .10), (x + .14, .56, z + s * .10), .024, 14)
        m.rod("inox", (x - .42, .56, z + s * .07), (x - .42, .56, z + s * .13), .038, 14)
        m.rod("inox", (x + .14, .56, z + s * .07), (x + .14, .56, z + s * .13), .038, 14)
        # Secondary vertical damper beside air spring
        m.rod("graphite", (x + .30, .48, z + s * .09), (x + .30, .78, z + s * .09), .028, 12)
        for d in BOTH:
            u = x + b * d
            m.rod(fk, (u, .58, z), (u, .79, z), .116, 22)
            m.tube("graphite", [(u + .090 * cos(i * pi / 8), .52 + .0021 * i, z + .090 * sin(i * pi / 8))
                                for i in range(49)], .016, 7)
            m.rod(fk, (u, .50, z), (u, .528, z), .128, 22)
            # Axle box + black hub cap + signature yellow center dot (resp_bogie_1640280.jpg)
            m.rod(fk, (u, r, z - s * .115), (u, r, z + s * .115), .150, 28)
            m.rod("rubber", (u, r, z + s * .115), (u, r, z + s * .148), .132, 28, .114)
            m.rod("amber", (u, r, z + s * .146), (u, r, z + s * .154), .026, 16)
            m.box(fk, u, .49, z, .24, .075, .21, .02, 3)
            for i in range(6):
                a = i * pi / 3
                m.rod("alloy", (u + .098 * cos(a), r + .098 * sin(a), z + s * .128),
                      (u + .098 * cos(a), r + .098 * sin(a), z + s * .154), .010, 6)
            # Single-link axle trailing arm
            arm = [(u - d * .10, r + .065), (u - d * .50, .57), (u - d * .54, .50), (u - d * .50, .44), (u - d * .10, r - .075)]
            m.solid(fk, *[[(a, y, z + s * t) for a, y in arm] for t in (-.046, .046)])
            m.rod("rubber", (u - d * .50, .505, z - s * .070), (u - d * .50, .505, z + s * .070), .058, 18)
            # Primary vertical axle damper
            v = u + d * .24
            m.rod("graphite", (v, .36, z + s * .092), (v, .53, z + s * .092), .026, 12)
            m.rod("inox", (v, .50, z + s * .092), (v, .66, z + s * .092), .016, 10)
            m.rod(fk, (v, .62, z + s * .092), (v, .74, z + s * .092), .034, 12)
            # Tread brake unit & shoe
            w = u - d * (r + .07)
            m.box(fk, w - d * .07, .47, s * .56, .17, .20, .22, .03, 3)
            m.solid("graphite", *[[(u - d * (r + g) * cos(t), .43 + (r + g) * sin(t), s * q)
                                   for g, t in [(.006, k * .09) for k in range(-3, 4)] + [(.045, k * .09) for k in range(3, -4, -1)]]
                                  for q in (.485, .575)])
    if motored:
        for d in BOTH:
            u = x + d * (b - .36)
            m.rod("service", (u, .45, -.30), (u, .45, .24), .215, 28)
            for i in range(7):
                m.rod("graphite", (u, .45, -.24 + i * .07), (u, .45, -.215 + i * .07), .225, 28)
            m.rod("cast", (x + d * b, .43, .27), (x + d * b, .43, .40), .22, 24)
            m.rod("cast", (u, .45, .27), (u, .45, .40), .14, 20)
    return x, b, m.emit("bogie_" + ("rear" if sign < 0 else "front"), (x, 0, 0))


def _wheelsets(car, x, b, label, pivot):
    r = car["bogies"].get("wheel", .86) / 2
    for d in BOTH:
        w = Batch()
        u = x + d * b
        w.rod("graphite", (u, r, -.890), (u, r, .890), .098, 28)
        for s in BOTH:
            for a, c, q, k in ((.461, .598, r, "inox"), (.598, .615, .381, "cast"),
                               (.615, .629, .325, "graphite"), (.629, .657, .301, "alloy"),
                               (.657, .689, .188, "cast"), (.266, .326, .278, "alloy")):
                w.rod(k, (u, r, s * a), (u, r, s * c), q, 56)
            for i in range(12):
                a = i * pi / 6
                w.rod("graphite", (u + .237 * cos(a), r + .237 * sin(a), s * .656),
                      (u + .237 * cos(a), r + .237 * sin(a), s * .662), .014, 8)
        w.emit("wheelset_" + label + str(d + 2), (u, r, 0), pivot)


def replace(car):
    """Replace underframe.py bogies with FS-781 light-grey bolstered bogies."""
    _remove_old()
    motored = car["bogies"].get("motors", False)
    for sign, label in SIDES:
        x, b, pivot = _bogie(car, sign, motored=motored)
        _wheelsets(car, x, b, label, pivot)
