"""Hanshin 1000 series SS171M (motor) / SS171T (trailer) monolink bolsterless bogies.

Standard gauge 1.435 m, wheelbase 2.10 m, wheel diameter 0.86 m (Tetsudo Hobidas SS171M/SS171T).
Replaces common/underframe.py bogies cleanly in parts.build() and reuses wheelsets_wide().
"""
import bpy
from kit import BOTH, SIDES, Batch, cos, pi, rounded, sin
from underframe import wheelsets_wide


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
    zf = spec.get("frameZ", 1.02)
    m = Batch()
    # Cross beams and centre bolsterless traction pivot
    for d in BOTH:
        m.rod("cast", (x + d * .28, .56, -zf), (x + d * .28, .56, zf), .080, 24)
    m.box("cast", x, .56, 0, .46, .16, .66, .03, 3)
    m.box("graphite", x, .70, 0, .34, .20, .36, .04, 3)
    for s in BOTH:
        z = s * zf
        # Pressed side frame sitting cleanly outside 1.435 m wheelsets (wheel outer face ~0.805 m)
        top = [(-1.38, .80), (-.74, .80), (-.44, .655), (.44, .655), (.74, .80), (1.38, .80)]
        low = [(-1.38, .725), (-.84, .69), (-.50, .50), (.50, .50), (.84, .69), (1.38, .725)]
        pts = [(x + u * b / 1.05, y) for u, y in top + low[::-1]]
        loop = rounded([(u, y, 0) for u, y in pts] + [(pts[0][0], pts[0][1], 0)], .065, 4)[:-1]
        rows = [[(p[0], p[1], z + s * t) for p in loop] for t in (-.078, .078)]
        inset = [[(x + (p[0] - x) * .992, .655 + (p[1] - .655) * .94, z + s * t) for p in loop] for t in (-.090, .090)]
        m.join("cast", rows[0], rows[1])
        for a, c in zip(rows, inset):
            m.join("cast", a, c)
            m.face("cast", c)
        # Secondary air spring bellows + upper seat plate
        m.lathe("rubber", (x, .655, z), (0, 1, 0), [
            (0, .185), (.012, .232), (.045, .258), (.095, .264),
            (.14, .248), (.165, .212), (.175, .212),
        ], 40)
        m.lathe("cast", (x, .83, z), (0, 1, 0), [(0, .265), (.016, .265), (.018, .225), (.05, .225)], 36)
        # Compact lateral damper + height-control rod
        m.box("cast", x, .42, z, .52, .05, .11, .012, 3)
        m.rod("cast", (x - .04, .58, z + s * .115), (x - .04, .85, z + s * .115), .011, 10)
        for d in BOTH:
            u = x + b * d
            # Primary coil spring pot + axle box with circular bolted end cover
            m.rod("cast", (u, .59, z), (u, .80, z), .114, 24)
            m.tube("graphite", [(u + .090 * cos(i * pi / 8), .525 + .0021 * i, z + .090 * sin(i * pi / 8))
                                for i in range(49)], .016, 7)
            m.rod("cast", (u, .505, z), (u, .53, z), .128, 24)
            m.rod("graphite", (u, r, z - s * .115), (u, r, z + s * .110), .150, 32)
            m.rod("cast", (u, r, z + s * .110), (u, r, z + s * .146), .136, 32, .114)
            m.box("cast", u, .49, z, .24, .072, .20, .02, 3)
            for i in range(6):
                a = i * pi / 3
                m.rod("alloy", (u + .098 * cos(a), r + .098 * sin(a), z + s * .128),
                      (u + .098 * cos(a), r + .098 * sin(a), z + s * .154), .011, 6)
            # Monolink axle guidance arm pointing inboard towards bogie centre
            arm = [(u - d * .10, r + .06), (u - d * .49, .57), (u - d * .53, .50), (u - d * .49, .44), (u - d * .10, r - .07)]
            m.solid("cast", *[[(a, y, z + s * t) for a, y in arm] for t in (-.048, .048)])
            m.rod("rubber", (u - d * .49, .505, z - s * .072), (u - d * .49, .505, z + s * .072), .060, 20)
            m.rod("alloy", (u - d * .49, .505, z + s * .072), (u - d * .49, .505, z + s * .088), .022, 6)
            # Vertical primary damper outside the horn
            v = u + d * .235
            m.rod("cast", (v, .35, z + s * .095), (v, .52, z + s * .095), .026, 14)
            m.rod("inox", (v, .50, z + s * .095), (v, .66, z + s * .095), .016, 12)
            m.rod("graphite", (v, .62, z + s * .095), (v, .74, z + s * .095), .034, 14)
            for y in (.35, .74):
                m.rod("cast", (v, y, z + s * .055), (v, y, z + s * .130), .028, 12)
            m.box("cast", (u + v) / 2, .33, z + s * .048, .19, .048, .086, .012)
            # Tread brake unit, outboard mounting bracket & shoe clearly aligned to 1.435 m wheel treads
            w = u - d * (r + .065)
            m.box("alloy", w - d * .055, .48, s * .865, .18, .18, .16, .025, 3)
            m.box("cast", w - d * .055, .48, s * .765, .16, .20, .16, .025, 3)
            m.rod("cast", (w - d * .055, .56, s * .89), (w - d * .055, .74, s * .96), .026, 10)
            m.solid("graphite", *[[(u - d * (r + g) * cos(t), r + (r + g) * sin(t), s * q)
                                   for g, t in [(.004, k * .095) for k in range(-3, 4)] + [(.052, k * .095) for k in range(3, -4, -1)]]
                                  for q in (.692, .795)])
    if motored:
        for d in BOTH:
            u = x + d * (b - .37)
            m.rod("service", (u, .46, -.38), (u, .46, .34), .220, 32)
            for i in range(8):
                m.rod("graphite", (u, .46, -.32 + i * .078), (u, .46, -.295 + i * .078), .230, 32)
            m.rod("cast", (x + d * b, r, .37), (x + d * b, r, .52), .225, 28)
            m.rod("cast", (u, .46, .37), (u, .46, .52), .14, 24)
    return x, b, m.emit("bogie_" + ("rear" if sign < 0 else "front"), (x, 0, 0))


def replace(car):
    """Replace underframe.py bogies with standard-gauge SS171M/SS171T bolsterless monolink bogies."""
    _remove_old()
    r = car["bogies"].get("wheel", .86) / 2
    shift = (car["bogies"].get("gauge", 1.435) - 1.067) / 2
    motored = bool(car["bogies"].get("motors", False))
    for sign, label in SIDES:
        x, b, pivot = _bogie(car, sign, motored=motored)
        wheelsets_wide(car, x, b, label, pivot, r, shift)
