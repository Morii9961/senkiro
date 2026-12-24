"""Trackways of the station and running tunnels. Origin at rail top on the track centreline (double: between tracks)."""
from math import acos, cos, pi, sin

from ug import BOTH, Batch, node, runs, sec

HALF = sec.PITCH / 2


def every(step, first=None):
    n = round(sec.PITCH / step)
    return [-HALF + step * (i + .5) for i in range(n)]


def fixings(b, centre):
    """Direct fixation on the plinths: pad, cast plate, two clips and two bolts per seat, 0.6 m apart."""
    for x in every(.6):
        for s in BOTH:
            z = centre + s * sec.GAUGE
            b.box("rubber", x, -.194, z, .2, .012, .36, .002)
            b.box("cast", x, -.176, z, .17, .024, .33, .005)
            b.box("rubber", x, -.1585, z, .15, .011, .13)
            for t in BOTH:
                b.box("cast", x, -.153, z + t * .085, .11, .03, .03, .006)
                b.tube("cast", [(x - .035, -.125, z + t * .1), (x - .035, -.115, z + t * .07), (x - .03, -.128, z + t * .045), (x, -.131, z + t * .04),
                                (x + .03, -.128, z + t * .045), (x + .035, -.115, z + t * .07), (x + .035, -.125, z + t * .1)], .0075, 8)
                b.rod("zinc", (x + t * .05, -.166, z + t * .135), (x + t * .05, -.128, z + t * .135), .012, 12)
                b.rod("zinc", (x + t * .05, -.16, z + t * .135), (x + t * .05, -.143, z + t * .135), .021, 6)


def hangers(b, centre, top, step=4.0):
    """Insulated supports of the rigid conductor."""
    for x in every(step):
        for s in BOTH:
            b.rod("zinc", (x, 4.62, centre + s * .16), (x, top + .01, centre + s * .16), .012, 14)
            b.box("cast", x, top - .008, centre + s * .16, .12, .016, .1, .003)
        b.box("zinc", x, 4.63, centre, .06, .03, .42, .004)
        prof = [(0, .022)]
        for i in range(4):
            prof += [(.006 + i * .02, .024), (.012 + i * .02, .043), (.018 + i * .02, .024)]
        b.lathe("red", (x, 4.618, centre), (0, -1, 0), prof + [(.084, .02)], 28)
        b.box("alloy", x, 4.522, centre, .1, .024, .12, .004)


def arms(b, xs, wall, heights, side=-1, top=None):
    """Cantilever arms under the cable ladders, on a common upright."""
    low, high = min(heights) - .1, max(heights) + .12
    for x in xs:
        if top is None:
            b.box("zinc", x, (low + high) / 2, wall - side * .012, .042, high - low, .024, .002)
        for v in heights:
            w = wall if top is None else top(v)
            b.box("zinc", x, v - .012, w - side * .145, .04, .022, .29, .003)
            b.box("zinc", x, v + .02, w - side * .287, .04, .07, .008, .002)
            for t in BOTH:
                b.rod("cast", (x + t * .012, v - .05, w - side * .006), (x + t * .012, v - .05, w - side * .036), .007, 6)


def lamp(b, x, v, z, side, length=.66):
    """Vandal-proof tunnel batten on the wall. side is the wall side."""
    b.box("cast", x, v, z - side * .02, length, .1, .04, .006)
    b.box("lamp_tunnel", x, v, z - side * .056, length - .06, .07, .036, .014, 3)
    for t in BOTH:
        b.box("graphite", x + t * (length / 2 - .02), v, z - side * .05, .03, .1, .05, .006)
    for i in range(5):
        b.rod("zinc", (x - .24 + i * .12, v - .05, z - side * .078), (x - .24 + i * .12, v + .05, z - side * .078), .003, 6)
    b.tube("cable", [(x + length / 2, v, z - side * .02), (x + length / 2 + .1, v + .01, z - side * .02), (x + length / 2 + .13, v + .22, z - side * .02)], .008, 8)


def spans(_):
    return [(-HALF, HALF)]


def signals(b, v, z, side):
    """Junction box and a distance plate without lettering."""
    b.box("service", 2.2, v, z - side * .07, .3, .42, .14, .01)
    for t in (-.12, 0, .12):
        b.rod("service", (2.2 + t * .8, v - .21, z - side * .07), (2.2 + t * .8, v - .34, z - side * .07), .016, 12)
    for p in BOTH:
        for q in BOTH:
            b.rod("zinc", (2.2 + p * .125, v + q * .18, z - side * .14), (2.2 + p * .125, v + q * .18, z - side * .147), .008, 6)
    b.box("white", -2.6, v, z - side * .012, .3, .2, .008, .003)


def trackway_single():
    runs("trackway-single", spans)
    fix, hang, rack, light, box = (Batch() for _ in range(5))
    fixings(fix, 0)
    hangers(hang, 0, sec.TRACK_SOFFIT)
    arms(rack, every(1.2), -sec.WALL, sec.TRAYS)
    for x in every(4.0):
        lamp(light, x, 3.44, -sec.WALL, -1)
    signals(box, .45, -sec.WALL + .07, -1)
    fix.emit("rail_fixings")
    hang.emit("conductor_hangers")
    rack.emit("cable_brackets")
    light.emit("wall_lamps")
    box.emit("wall_boxes")
    node("socket_trackside_sign", (0, 1.95, -sec.WALL + .021))


def trackway_double():
    runs("trackway-double", spans)
    fix, hang, cols = Batch(), Batch(), Batch()
    for s in BOTH:
        fixings(fix, s * sec.TWIN)
        hangers(hang, s * sec.TWIN, sec.TRACK_SOFFIT)
    for x in every(3.0):
        cols.box("concrete", x, (sec.BED + sec.TRACK_SOFFIT) / 2, 0, .6, sec.TRACK_SOFFIT - sec.BED, .4, .03, 2)
        for y0 in (0, .3, .6):
            for s in BOTH:
                # Hazard band, a chevron of yellow and black faces.
                cols.face("yellow", [(x - s * .27, y0 + .9, s * .2015), (x + s * .27, y0 + 1.05, s * .2015), (x + s * .27, y0 + 1.2, s * .2015), (x - s * .27, y0 + 1.05, s * .2015)])
    fix.emit("rail_fixings")
    hang.emit("conductor_hangers")
    cols.emit("centre_columns")
    beam = Batch()
    beam.box("concrete", 0, sec.TRACK_SOFFIT - .16, 0, sec.PITCH, .32, .62)
    beam.emit("centre_beam")


def tunnel_circle():
    runs("tunnel-circle", spans)
    fix, hang, rack, light, posts = (Batch() for _ in range(5))
    fixings(fix, 0)
    hangers(hang, 0, 4.86, 4.0)
    wall = lambda v: -sec.wall_u(v + .06) + .01  # noqa: E731
    arms(rack, every(1.2), 0, (1.35, 1.63, 1.91), -1, wall)
    for x in every(6.0):
        lamp(light, x, 2.95, sec.wall_u(2.95) - .03, 1)
    for x in every(1.5):
        z = sec.wall_u(1.75)
        posts.rod("inox", (x, 1.75, z - .09), (x, 1.75, z + .01), .011, 12)
        posts.box("inox", x, 1.75, z - .008, .07, .07, .014, .003)
    fix.emit("rail_fixings")
    hang.emit("conductor_hangers")
    rack.emit("cable_brackets")
    light.emit("wall_lamps")
    posts.emit("handrail_brackets")


def tunnel_box():
    runs("tunnel-box", spans)
    fix, hang, rack, light, box = (Batch() for _ in range(5))
    for s in BOTH:
        fixings(fix, s * sec.TWIN)
        hangers(hang, s * sec.TWIN, sec.BOX_TOP, 4.0)
        arms(rack, every(1.2), s * sec.BOX_WALL, (2.7, 2.98, 3.26), s)
        for x in every(6.0):
            lamp(light, x, 2.2, s * sec.BOX_WALL, s)
        signals(box, 1.3, s * sec.BOX_WALL, s)
    fix.emit("rail_fixings")
    hang.emit("conductor_hangers")
    rack.emit("cable_brackets")
    light.emit("wall_lamps")
    box.emit("wall_boxes")


def portal_circle():
    """Headwall in the plane x = 0, seen from -x, with the round mouth of a single tunnel behind it."""
    b, lip = Batch(), Batch()
    r, cy = sec.TUNNEL_R - .04, sec.TUNNEL_Y
    left, right, low, top = -sec.WALL, 3.2, sec.BED, sec.TRACK_SOFFIT
    zs = [left] + [r * cos(pi - i * pi / 120) for i in range(121) if r * cos(pi - i * pi / 120) > left + .001] + [right]

    def band(z0, z1, a0, a1, c0, c1):
        if max(c0 - a0, c1 - a1) > 1e-4:
            b.face("concrete", [(0, a0, z0), (0, a1, z1), (0, c1, z1), (0, c0, z0)][::-1])
    for z0, z1 in zip(zs, zs[1:]):
        h = [(r * r - z * z) ** .5 if abs(z) < r else 0 for z in (z0, z1)]
        if abs((z0 + z1) / 2) >= r:
            band(z0, z1, low, low, top, top)
            continue
        band(z0, z1, cy + h[0], cy + h[1], top, top)
        band(z0, z1, low, low, max(low, cy - h[0]), max(low, cy - h[1]))
    b.emit("portal_wall")
    a = acos(left / r)
    start, end = -.92, a
    n = 96
    for i in range(n):
        t0, t1 = start + (end - start) * i / n, start + (end - start) * (i + 1) / n
        ring = lambda q, x: [(x, cy + q * sin(t), q * cos(t)) for t in (t0, t1)]  # noqa: E731, B023
        o0, o1 = ring(r + .16, -.07)
        i0, i1 = ring(r, -.07)
        w0, w1 = ring(r + .16, 0)
        d0, d1 = ring(r, .02)
        lip.face("concrete", [i0, i1, o1, o0])
        lip.face("concrete", [o0, o1, w1, w0])
        lip.face("concrete", [d0, d1, i1, i0])
    lip.emit("portal_ring")
    fit = Batch()
    fit.box("green", -.012, 3.1, 2.98, .016, .26, .26, .006)
    fit.emit("portal_fittings")
    node("socket_tunnel", (0, 0, 0))
