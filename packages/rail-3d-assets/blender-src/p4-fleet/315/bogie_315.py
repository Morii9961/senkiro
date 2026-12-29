"""JR Central 315 series bolsterless trailing-arm bogies (C-DT69 motor / C-TR257 trailer).

Measured from official MLIT drawing & side_moha315_508.jpg / quarter_kuha314.jpg:
13,800 mm bogie centres, 2,100 mm wheelbase, 860 mm wheel diameter, 1,067 mm gauge,
no yaw dampers installed. Replaces underframe.py bogies cleanly in parts.build().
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


def _bogie(car, sign, label, motored):
    spec = car["bogies"]
    x = spec["centers"][0 if sign < 0 else 1]
    b, r = spec["wheelbase"] / 2, spec["wheel"] / 2
    m = Batch()
    for d in BOTH:
        m.rod("cast", (x + d * .30, .56, -.95), (x + d * .30, .56, .95), .078, 24)
    m.box("cast", x, .56, 0, .46, .16, .62, .03, 3)
    m.box("graphite", x, .70, 0, .36, .20, .34, .04, 3)
    for s in BOTH:
        z = s * .94
        top = [(-1.40, .79), (-.76, .79), (-.46, .650), (.46, .650), (.76, .79), (1.40, .79)]
        low = [(-1.40, .72), (-.84, .69), (-.52, .495), (.52, .495), (.84, .69), (1.40, .72)]
        pts = [(x + u * b / 1.05, y) for u, y in top + low[::-1]]
        loop = rounded([(u, y, 0) for u, y in pts] + [(pts[0][0], pts[0][1], 0)], .065, 4)[:-1]
        rows = [[(p[0], p[1], z + s * t) for p in loop] for t in (-.080, .080)]
        inset = [[(x + (p[0] - x) * .992, .65 + (p[1] - .65) * .94, z + s * t) for p in loop] for t in (-.092, .092)]
        m.join("cast", rows[0], rows[1])
        for a, c in zip(rows, inset):
            m.join("cast", a, c)
            m.face("cast", c)
        # Bolsterless air spring
        m.lathe("rubber", (x, .650, z), (0, 1, 0), [
            (0, .19), (.012, .235), (.045, .260), (.095, .266),
            (.14, .248), (.165, .212), (.175, .212),
        ], 40)
        m.lathe("cast", (x, .825, z), (0, 1, 0), [(0, .268), (.016, .268), (.018, .228), (.05, .228)], 36)
        # Preparation boss only (no yaw damper cylinder)
        m.box("cast", x, .60, s * 1.03, .13, .10, .036, .010, 2)
        for d in BOTH:
            u = x + b * d
            m.rod("cast", (u, .585, z), (u, .79, z), .115, 24)
            m.tube("graphite", [(u + .090 * cos(i * pi / 8), .52 + .0021 * i, z + .090 * sin(i * pi / 8))
                                for i in range(49)], .016, 7)
            m.rod("cast", (u, .50, z), (u, .525, z), .128, 24)
            m.rod("graphite", (u, r, z - s * .12), (u, r, z + s * .115), .150, 32)
            m.rod("cast", (u, r, z + s * .115), (u, r, z + s * .148), .136, 32, .116)
            m.box("cast", u, .485, z, .24, .072, .20, .02, 3)
            for i in range(6):
                a = i * pi / 3
                m.rod("alloy", (u + .098 * cos(a), r + .098 * sin(a), z + s * .128),
                      (u + .098 * cos(a), r + .098 * sin(a), z + s * .156), .011, 6)
            # Trailing axle-box arm
            arm = [(u - d * .10, r + .068), (u - d * .50, .57), (u - d * .54, .495), (u - d * .50, .435), (u - d * .10, r - .078)]
            m.solid("cast", *[[(a, y, z + s * t) for a, y in arm] for t in (-.048, .048)])
            m.rod("rubber", (u - d * .50, .502, z - s * .072), (u - d * .50, .502, z + s * .072), .060, 20)
            m.rod("alloy", (u - d * .50, .502, z + s * .072), (u - d * .50, .502, z + s * .088), .020, 6)
            # Primary vertical damper
            v = u + d * .24
            m.rod("cast", (v, .35, z + s * .10), (v, .52, z + s * .10), .026, 14)
            m.rod("inox", (v, .50, z + s * .10), (v, .66, z + s * .10), .016, 12)
            m.rod("graphite", (v, .62, z + s * .10), (v, .735, z + s * .10), .034, 14)
            for y in (.35, .735):
                m.rod("cast", (v, y, z + s * .06), (v, y, z + s * .132), .028, 12)
            m.box("cast", (u + v) / 2, .33, z + s * .05, .19, .048, .085, .010)
            # Tread brake unit & shoe
            w = u - d * (r + .07)
            m.box("cast", w - d * .07, .47, s * .56, .165, .195, .21, .028, 3)
            m.solid("graphite", *[[(u - d * (r + g) * cos(t), .43 + (r + g) * sin(t), s * q)
                                   for g, t in [(.006, k * .09) for k in range(-3, 4)] + [(.044, k * .09) for k in range(3, -4, -1)]]
                                  for q in (.485, .575)])
    if motored:
        for d in BOTH:
            u = x + d * (b - .36)
            m.rod("service", (u, .45, -.30), (u, .45, .24), .212, 32)
            for i in range(7):
                m.rod("graphite", (u, .45, -.24 + i * .07), (u, .45, -.215 + i * .07), .222, 32)
            m.rod("cast", (x + d * b, .43, .27), (x + d * b, .43, .40), .218, 28)
            m.rod("cast", (u, .45, .27), (u, .45, .40), .138, 24)
    return x, b, m.emit("bogie_" + ("rear" if sign < 0 else "front"), (x, 0, 0))


def _wheelsets(car, x, b, label, pivot):
    r = car["bogies"].get("wheel", .86) / 2
    for d in BOTH:
        w = Batch()
        u = x + d * b
        w.rod("graphite", (u, r, -.904), (u, r, .904), .098, 28)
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
    """Replace underframe.py bogies with yaw-damper-free JR Central C-DT69 / C-TR257 bogies."""
    _remove_old()
    motored = car["bogies"].get("motors", False)
    for sign, label in SIDES:
        x, b, pivot = _bogie(car, sign, label, motored=motored)
        _wheelsets(car, x, b, label, pivot)
