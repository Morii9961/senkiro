"""Yokohama Minatomirai Railway Y500 series bolsterless axle-beam bogies
(TS-1019A motor / TS-1020A trailer).

Key real-world rule (verified on side_y504.jpg and literature):
- Gauge 1.067 m, wheelbase 2.10 m, wheel diameter 0.86 m
- Yaw dampers are NOT installed (preparation boss only)
- Motors installed on M cars (cars 2, 3, 6, 7); trailer bogies on cars 1, 4, 5, 8.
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
    # Cross beams and central bolster mount (no yaw damper cylinder or rod).
    for d in BOTH:
        m.rod("cast", (x + d * .30, .56, -.92), (x + d * .30, .56, .92), .080, 24)
    m.box("cast", x, .56, 0, .48, .16, .62, .03, 3)
    m.box("graphite", x, .70, 0, .36, .20, .34, .04, 3)
    for s in BOTH:
        z = s * .92
        top = [(-1.38, .80), (-.76, .80), (-.46, .655), (.46, .655), (.76, .80), (1.38, .80)]
        low = [(-1.38, .725), (-.84, .70), (-.52, .50), (.52, .50), (.84, .70), (1.38, .725)]
        pts = [(x + u * b / 1.05, y) for u, y in top + low[::-1]]
        loop = rounded([(u, y, 0) for u, y in pts] + [(pts[0][0], pts[0][1], 0)], .07, 4)[:-1]
        rows = [[(p[0], p[1], z + s * t) for p in loop] for t in (-.080, .080)]
        inset = [[(x + (p[0] - x) * .992, .655 + (p[1] - .655) * .94, z + s * t) for p in loop] for t in (-.092, .092)]
        m.join("cast", rows[0], rows[1])
        for a, c in zip(rows, inset):
            m.join("cast", a, c)
            m.face("cast", c)
        # Air spring
        m.lathe("rubber", (x, .655, z), (0, 1, 0), [
            (0, .19), (.012, .235), (.045, .262), (.095, .268),
            (.14, .25), (.165, .215), (.175, .215),
        ], 40)
        m.lathe("cast", (x, .83, z), (0, 1, 0), [(0, .27), (.016, .27), (.018, .23), (.05, .23)], 36)
        # Preparation boss only (no yaw damper)
        m.box("cast", x, .60, s * 1.015, .14, .11, .036, .012, 2)
        for d in BOTH:
            u = x + b * d
            m.rod("cast", (u, .59, z), (u, .80, z), .118, 24)
            m.tube("graphite", [(u + .092 * cos(i * pi / 8), .525 + .0021 * i, z + .092 * sin(i * pi / 8))
                                for i in range(49)], .017, 7)
            m.rod("cast", (u, .505, z), (u, .53, z), .13, 24)
            m.rod("graphite", (u, r, z - s * .115), (u, r, z + s * .115), .150, 32)
            m.rod("cast", (u, r, z + s * .115), (u, r, z + s * .148), .136, 32, .116)
            m.box("cast", u, .49, z, .24, .075, .21, .02, 3)
            for i in range(6):
                a = i * pi / 3
                m.rod("alloy", (u + .10 * cos(a), r + .10 * sin(a), z + s * .128),
                      (u + .10 * cos(a), r + .10 * sin(a), z + s * .156), .011, 6)
            arm = [(u - d * .10, r + .07), (u - d * .52, .575), (u - d * .56, .50), (u - d * .52, .44), (u - d * .10, r - .08)]
            m.solid("cast", *[[(a, y, z + s * t) for a, y in arm] for t in (-.048, .048)])
            m.rod("rubber", (u - d * .52, .508, z - s * .072), (u - d * .52, .508, z + s * .072), .060, 20)
            m.rod("alloy", (u - d * .52, .508, z + s * .072), (u - d * .52, .508, z + s * .088), .022, 6)
            # Primary vertical axle damper
            v = u + d * .245
            m.rod("cast", (v, .35, z + s * .095), (v, .52, z + s * .095), .028, 14)
            m.rod("inox", (v, .50, z + s * .095), (v, .66, z + s * .095), .017, 12)
            m.rod("graphite", (v, .62, z + s * .095), (v, .74, z + s * .095), .036, 14)
            for y in (.35, .74):
                m.rod("cast", (v, y, z + s * .06), (v, y, z + s * .130), .03, 12)
            m.box("cast", (u + v) / 2, .33, z + s * .048, .20, .05, .09, .012)
            # Tread brake unit and shoe
            w = u - d * (r + .07)
            m.box("cast", w - d * .07, .47, s * .56, .17, .20, .22, .03, 3)
            m.solid("graphite", *[[(u - d * (r + g) * cos(t), .43 + (r + g) * sin(t), s * q)
                                   for g, t in [(.006, k * .09) for k in range(-3, 4)] + [(.045, k * .09) for k in range(3, -4, -1)]]
                                  for q in (.485, .575)])
    if motored:
        for d in BOTH:
            u = x + d * (b - .36)
            m.rod("service", (u, .45, -.30), (u, .45, .24), .215, 32)
            for i in range(7):
                m.rod("graphite", (u, .45, -.24 + i * .07), (u, .45, -.215 + i * .07), .225, 32)
            m.rod("cast", (x + d * b, .43, .27), (x + d * b, .43, .40), .22, 28)
            m.rod("cast", (u, .45, .27), (u, .45, .40), .14, 24)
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
    """Replace underframe.py bogies with yaw-damper-free TS-1019A/TS-1020A bogies."""
    _remove_old()
    motored = car["bogies"].get("motors", False)
    for sign, label in SIDES:
        x, b, pivot = _bogie(car, sign, motored=motored)
        _wheelsets(car, x, b, label, pivot)
