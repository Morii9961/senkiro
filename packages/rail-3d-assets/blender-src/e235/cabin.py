"""One detachable, mirror-symmetric middle bay, centred over the rail datum."""
from math import pi, cos, sin

from geometry import (
    Mesh, node, SIDES, WALL, FLOOR, SEAT, POLE, STRAP, INNER, LIGHT, SCREEN, rounded
)


def cabin_door(s, d):
    m = Mesh()
    x, y = d*.0125, s*1.393
    m.box(FLOOR, -d*.3125, y, .925, .025, .02, 1.85)
    m.box(WALL, x, y, .425, .625, .02, .85)
    m.box(WALL, x, y, 1.81, .625, .02, .08)
    for k in (-1, 1):
        m.box(WALL, x+k*.26375, y, 1.31, .0975, .02, .92)
    m.pane(x, s*1.383, 1.31, .43, .92, -s, INNER, FLOOR)
    m.box(POLE, x, s*1.378, .08, .625, .01, .15)
    return m


def lining(root, s, side):
    m, screens, pane = Mesh(), Mesh(), Mesh()
    # Window reveal. A dedicated single plane faces the aisle.
    y = 1.35*s
    m.box(WALL, 0, y, 1.53, 3.64, .046, .8)
    m.box(WALL, 0, y, 3.125, 3.64, .046, .43)
    for d in (-1, 1):
        m.box(WALL, d*1.425, y, 2.42, .79, .046, .98)
        m.box(WALL, d*3.36, y, 2.235, .48, .046, 2.21)
        m.box(WALL, d*2.47, y, 3.16, 1.30, .046, .36)
        for x in [1.812, 3.128]:
            m.box(POLE, x*d, s*1.338, 2.055, .018, .061, 1.85)
        m.box(FLOOR, d*2.47, 1.316*s, 3.146, 1.236, .052, .278, .018)
        for i in (-1, 1):
            screens.side(SCREEN, d*2.47+i*.296, 1.288*s, 3.146, .56, .228, -s, True)
        for k, suffix in [(1, "a"), (-1, "b")]:
            leaf = cabin_door(s, k).emit(f"cabin_door_{side}{2 if d > 0 else 3}_{suffix}",
                                         root, (d*2.47+k*.325, 0, 1.13))
            leaf["slideX"] = k*.65
    for w, h, r, depth, mat in [(2.06, .98, .085, 1.327, POLE), (2.01, .93, .061, 1.352, FLOOR)]:
        m.bridge(mat, *[[(s*u, s*(depth+i*.025), 2.42+v)
                         for u, v in rounded(w-i*.05, h-i*.05, r-i*.024, 7)] for i in (0, 1)])
    # Close off the four outer corners behind the radiused moulding.
    points = rounded(2.06, .98, .085, 7)
    for i, (u, v) in enumerate(points):
        if i%8:
            a, b = points[i-1]
            m.face(WALL, [(s*u, s*1.327, 2.42+v), (s*a, s*1.327, 2.42+b),
                          (s*(1.03 if u > 0 else -1.03), s*1.327, 2.91 if v > 0 else 1.93)])
    pane.face(INNER, [(s*u, s*1.377, 2.42+v) for u, v in rounded(1.96, .88, .037, 7)])
    m.box(POLE, .23, s*1.349, 2.42, .04, .056, .94)
    m.box(FLOOR, .23, s*1.319, 2.42, .012, .006, .91)
    m.box(WALL, 0, s*1.29, 1.929, 2.18, .093, .045, .02)
    for i in range(6):
        distance = .89+i*.075
        m.rod(POLE, (-1.68, s*distance, 3.034), (1.68, s*distance, 3.034), .011)
    for x in (-1.63, 0, 1.63):
        m.rod(POLE, (x, s*1.32, 3.19), (x, s*.89, 3.03), .019)
    m.rod(POLE, (-3.59, s*.726, 3.074), (3.59, s*.726, 3.074), .019, 16)
    m.emit("cabin_wall_"+side, root)
    pane.emit("cabin_glass_inner_"+side, root)
    screens.emit("cabin_sign_screen_"+side, root)


def seats(m, s):
    m.box(FLOOR, 0, s*1.16, 1.328, 3.21, .32, .39, .035)
    m.box(WALL, 0, s*1.08, 1.493, 3.22, .49, .089, .042)
    for i in range(-3, 4):
        x = i*.46
        # Upholstery with a rolled front edge, a shallow hollow and a tilted back.
        profile = [(.81, 1.52), (.791, 1.566), (.81, 1.604), (.9, 1.616),
                   (1.1, 1.586), (1.181, 1.607), (1.2, 1.69), (1.228, 1.87),
                   (1.261, 1.896), (1.318, 1.896), (1.318, 1.52)]
        for mat, contour in [(FLOOR, profile[:6]+[(1.18, 1.52)]),
                             (SEAT, profile[5:]+[(1.181, 1.52)])]:
            m.solid(mat, *[[(x+d*.228, s*y, z) for y, z in contour[::-s]] for d in (-1, 1)])
        for dx in (-.185, .185):
            m.rod(STRAP, (x+dx, s*.811, 1.605), (x+dx, s*.899, 1.617), .003, 6)
    for d in (-1, 1):
        m.box(WALL, d*1.65, s*1.05, 1.69, .063, .553, .854, .03)
        m.box(STRAP, d*1.65, s*.771, 1.75, .046, .009, .67)
        for x in (d*.69, d*1.65):
            bend = [(.896, 1.46), (.784, 1.531), (.736, 1.59),
                    (.715, 1.706), (.702, 2.75), (.726, 3.074), (.91, 3.034)]
            for (y0, z0), (y1, z1) in zip(bend, bend[1:]):
                m.rod(POLE, (x, s*y0, z0), (x, s*y1, z1), .018, 12)


def straps(root):
    m = Mesh()
    m.box(STRAP, 0, 0, -.093, .039, .013, .186)
    m.rod(FLOOR, (0, -.01, -.151), (0, .01, -.151), .007, 10)
    # Swept hand grip, shared mesh across both rails.
    def section(a):
        return [((.074+.012*cos(i*pi/4))*cos(a), .012*sin(i*pi/4),
                 -.246+(.074+.012*cos(i*pi/4))*sin(a)) for i in range(8)]
    for i in range(24):
        m.bridge(STRAP, section(i*pi/12), section((i+1)*pi/12))
    group = node("cabin_straps_instanced", root)
    shared = None
    for s, side in SIDES:
        for i in range(5):
            at = ((i-2)*.54, s*.726, 3.074)
            name = f"strap_{side}{i+1}"
            if not shared:
                shared = m.emit(name, group, at).data
            else:
                node(name, group, at, shared)


def cabin():
    root = node("e235_cabin_bay")
    bay = node("cabin_bay_root", root)
    fixtures, lights = Mesh(), Mesh()
    fixtures.box(FLOOR, 0, 0, 1.109, 7.2, 2.80, .038)
    fixtures.face(FLOOR, [(x, y, 1.13) for x, y in rounded(7.2, 2.8, 0)],
                  [(0, .13), (2, .13), (2, .88), (0, .88)])
    for x in (-2.47, 2.47):
        for y in (-1.268, 1.268):
            fixtures.face(FLOOR, [(x+u, y+v, 1.132) for u,v in rounded(1.30, .207, 0)],
                          [(.5, .95)]*4)
    lights.box(WALL, 0, 0, 3.354, 7.2, 2.8, .04)
    for s, side in SIDES:
        lining(bay, s, side)
        seats(fixtures, s)
        fixtures.box(FLOOR, s*3.58, 0, 2.23, .04, 2.74, 2.20)
        lights.box(POLE, 0, s*.58, 3.297, 7.2, .227, .084)
        lights.box(LIGHT, 0, s*.58, 3.25, 7.2, .183, .014)
        for i in range(6):
            lights.box(FLOOR, 0, s*(.84+i*.026), 3.331, 7.2, .013, .008)
        for x in (-2.47, -1.65, 1.65, 2.47):
            lights.rod(POLE, (x, s*.726, 3.074), (x, s*.726, 3.34), .019)
    fixtures.emit("cabin_seats_and_poles", bay)
    lights.emit("cabin_ceiling_lights", bay)
    straps(bay)
    return root
