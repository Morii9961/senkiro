"""Stair and escalator bay, lift bay and the coloured portal. Origin on the walking surface; the stairs climb towards +x."""
from math import cos, pi, sin

import sections as sec
import station as st
from ug import BOTH, Batch, node, runs

HALF, ISLAND, CEIL = st.HALF, st.ISLAND, st.CEIL
RISER, TREAD, STEPS = .16, .30, 28
RISE = RISER * STEPS
FOOT, HEAD = -3.0, -3.0 + TREAD * STEPS
SHAFT = sec.STAIR_HALF + .12
MOUTH = sec.OPENINGS["island-stair"]["ceiling"]["fromX"]
END = 9.4                      # the landing continues above the next bay
TOP = RISE + 2.62
SLOPE = RISER / TREAD
ESC_Z, ESC_FOOT = .87, -2.3
ESC_TAN = .57735
ESC_HEAD = ESC_FOOT + RISE / ESC_TAN


def slope(x):
    """Pitch line of the stairs, through the nosings."""
    return min(RISE, max(0, (x - FOOT) * SLOPE + RISER))


def soffit(x):
    return min(TOP, max(3.3, (x - FOOT) * SLOPE + 2.78))


def blend(x, corner, w=.45):
    """0 before the corner, x - corner after it, with a parabola between."""
    d = x - corner
    return 0 if d < -w else d if d > w else (d + w) ** 2 / (4 * w)


def esc(x):
    return ESC_TAN * (blend(x, ESC_FOOT) - blend(x, ESC_HEAD))


def pads(b, x0, x1, z0, z1, y=0):
    """Raised warning blocks laid on the finished floor. Sides are multiples of 0.3 m."""
    nx, nz = round((x1 - x0) / .3), round((z1 - z0) / .3)
    b.box("yellow", (x0 + x1) / 2, y + .0005, (z0 + z1) / 2, x1 - x0, .003, z1 - z0, .001)
    for i in range(nx * 5):
        for j in range(nz * 5):
            u, z = x0 + .03 + i * .06, z0 + .03 + j * .06
            rings = [[(u + r * cos(2 * pi * t / 14), y + h, z - r * sin(2 * pi * t / 14)) for t in range(14)]
                     for r, h in ((.011, .002), (.0095, .005), (.006, .0068))]
            for lo, hi in zip(rings, rings[1:]):
                b.join("yellow", lo, hi)
            b.face("yellow", rings[-1])


def slanted(b, k, xs, lo, hi, z, side):
    """Plate in the X-Y plane between two height functions, facing side."""
    for x0, x1 in zip(xs, xs[1:]):
        f = [(x0, lo(x0), z), (x1, lo(x1), z), (x1, hi(x1), z), (x0, hi(x0), z)]
        if max(hi(x0) - lo(x0), hi(x1) - lo(x1)) < 1e-4:
            continue
        b.face(k, f if side > 0 else f[::-1])


def grid(a, c, step=.3):
    n = max(1, round((c - a) / step))
    return [a + (c - a) * i / n for i in range(n + 1)]


def stairs(steps, rails):
    z0, z1 = -1.62, -.02
    mid, wide = (z0 + z1) / 2, z1 - z0
    for j in range(STEPS):
        x, y = FOOT + (j + .5) * TREAD, (j + 1) * RISER
        steps.box("paving", x + .01, y - .02, mid, TREAD + .02, .04, wide, .004)
        steps.box("edge_stone", x - TREAD / 2 + .012, y - RISER / 2 - .02, mid, .016, RISER - .04, wide)
        steps.box("rubber", x - TREAD / 2 + .03, y + .0005, mid, .042, .005, wide - .02, .001)
        steps.box("yellow", x - TREAD / 2 + .03, y + .0025, mid, .014, .003, wide - .02, .001)
        for i in range(2):
            steps.box("drain", x - TREAD / 2 + .015 + i * .03, y + .003, mid, .004, .002, wide - .02)
    # Closed string beside the escalator.
    xs = grid(FOOT - .02, HEAD)
    line = lambda x: (x - FOOT) * SLOPE + RISER  # noqa: E731
    under, over = lambda x: max(0, line(x) - .75), lambda x: min(RISE + .02, line(x) + .04)
    slanted(steps, "fence", xs, under, over, z1 + .02, 1)
    slanted(steps, "fence", xs, under, over, z1 + .001, -1)
    for a, c in zip(xs, xs[1:]):
        steps.face("fence", [(a, over(a), z1), (a, over(a), z1 + .02), (c, over(c), z1 + .02), (c, over(c), z1)])
    steps.face("fence", [(xs[0], 0, z1), (xs[0], 0, z1 + .02), (xs[0], over(xs[0]), z1 + .02), (xs[0], over(xs[0]), z1)])
    # Two-height handrails on brackets, returned at both ends.
    for z, s in ((z0 + .07, 1), (z1 - .07, -1)):
        for h in (.65, .85):
            a, c = (FOOT - .1, RISER + h - .02), (HEAD - .05, RISE + h)
            path = [(a[0] - .3, a[1], z), (a[0] - .02, a[1], z), (a[0] + .12, a[1] + .065, z), (c[0] - .12, c[1] - .065, z), (c[0] + .02, c[1], z), (c[0] + .33, c[1], z)]
            rails.tube("inox", path, .0175, 20)
            for p in (path[0], path[-1]):
                rails.lathe("inox", p, (1 if p is path[-1] else -1, 0, 0), [(0, .0175), (.006, .016), (.0105, .008), (.011, .001)], 20)
        for i in range(8):
            x = FOOT + .15 + i * 1.17
            y = slope(x)
            rails.rod("inox", (x, y - RISER, z), (x, y + .83, z), .017, 18)
            rails.lathe("inox", (x, y - RISER * .9, z), (0, 1, 0), [(0, .042), (.012, .04), (.02, .02)], 24)


def escalator(e, glass):
    z, w = ESC_Z, 1.0
    a, c = -3.35, HEAD + 1.0
    n = round((c - a) / .4)
    for i in range(n):
        x = a + .4 * (i + .5)
        y, below = esc(x), esc(x - .4)
        e.box("graphite", x, y - .03, z, .398, .05, w - .01, .003)
        for j in range(42):
            e.box("alloy", x, y, z - .492 + j * .024, .392, .012, .0095)
        for s in BOTH:
            e.box("yellow", x, y + .0065, z + s * .488, .392, .002, .022)
        e.box("yellow", x - .19, y + .0065, z, .02, .002, w - .02)
        if y - below > .004:
            for j in range(42):
                e.box("cast", x - .2, (y + below) / 2 - .005, z - .492 + j * .024, .008, y - below, .012)
            e.box("drain", x - .194, (y + below) / 2, z, .006, y - below, w - .01)
    # Comb plates and floor plates at both ends.
    for x, d, h in ((a - .36, 1, 0), (c + .36, -1, RISE)):
        e.box("alloy", x, h - .012, z, .74, .036, 1.5, .003)
        for j in range(30):
            e.box("graphite", x - d * .05, h + .0065, z - .56 + j * .0386, .56, .002, .008)
        e.box("yellow", x + d * .335, h + .007, z, .07, .003, w - .02, .001)
        for j in range(42):
            e.box("yellow", x + d * .385, h + .006, z - .492 + (j + .5) * .024 - .012, .05, .009, .01, .002)
    xs = grid(a - .1, c + .1, .15)
    for s in BOTH:
        inner, outer, rail = z + s * .515, z + s * .73, z + s * .6
        # Skirt, inner deck, glass, guide, handrail and outer deck follow the step line.
        slanted(e, "inox", xs, lambda x: esc(x) - .35, lambda x: esc(x) + .12, inner, -s)
        for (x0, x1) in zip(xs, xs[1:]):
            y0, y1 = esc(x0), esc(x1)
            for (za, ha), (zb, hb) in (((inner, .12), (rail - s * .02, .2)), ((rail + s * .02, .2), (outer, .2)), ((rail - s * .02, .2), (rail + s * .02, .2))):
                f = [(x0, y0 + ha, za), (x0, y0 + hb, zb), (x1, y1 + hb, zb), (x1, y1 + ha, za)]
                e.face("inox", f if s > 0 else f[::-1])
            f = [(x0, y0 + .06, inner - s * .012), (x1, y1 + .06, inner - s * .012), (x1, y1 + .075, inner - s * .012), (x0, y0 + .075, inner - s * .012)]
            e.face("rubber", f if s < 0 else f[::-1])
        for (x0, x1) in zip(xs, xs[1:]):
            f = [(x0, esc(x0) + .2, outer), (x1, esc(x1) + .2, outer), (x1, esc(x1) - .3, outer), (x0, esc(x0) - .3, outer)]
            e.face("inox", f[::-1] if s > 0 else f)
        # Cover between the escalator and the string or the enclosure.
        edge = 0 if s < 0 else sec.STAIR_HALF - .045
        for x0, x1 in zip(xs, xs[1:]):
            f = [(x0, esc(x0) + .2, outer), (x0, esc(x0) + .2, edge), (x1, esc(x1) + .2, edge), (x1, esc(x1) + .2, outer)]
            e.face("inox", f if s > 0 else f[::-1])
        for x, y, d in ((xs[0], 0, -1), (xs[-1], RISE, 1)):
            f = [(x, y, outer), (x, y, edge), (x, y + .2, edge), (x, y + .2, outer)]
            e.face("inox", f if s * d < 0 else f[::-1])
        slanted(glass, "glass", xs, lambda x: esc(x) + .19, lambda x: esc(x) + .93, rail - .005, -1)
        slanted(glass, "glass", xs, lambda x: esc(x) + .19, lambda x: esc(x) + .93, rail + .005, 1)
        r, cx = .41, xs[0]
        line = [(x, esc(x) + .97, rail) for x in xs]

        def turn(x, y, d, rad=r):
            return [(x + d * rad * sin(t), y - rad + rad * cos(t), rail) for t in (i * pi / 24 for i in range(25))]
        first, last = turn(cx, .97, -1), turn(xs[-1], RISE + .97, 1)
        e.tube("rubber", first[::-1] + line[1:-1] + last, .036, 16)
        for pts, y in ((turn(cx, .93, -1, .37), 0), (turn(xs[-1], RISE + .93, 1, .37), RISE)):
            x = cx if y == 0 else xs[-1]
            for q in (.005, -.005):
                poly = [(px, py, rail + q) for px, py, _ in pts] + [(x, y + .19, rail + q)]
                m = [(x, y + .5, rail + q)]
                for i in range(len(poly)):
                    f = [m[0], poly[i], poly[(i + 1) % len(poly)]]
                    glass.face("glass", f if (q > 0) == (y == 0) else f[::-1])
            d = -1 if y == 0 else 1
            e.box("inox", x + d * .1, y + .1, rail, .42, .2, .27, .03, 4)
            e.box("graphite", x + d * .31, y + .14, rail, .02, .09, .1, .01, 3)
            e.box("red", x + d * .26, y + .2, rail + .07, .03, .012, .03, .004)
        e.tube("inox", [(x, y - .034, q) for x, y, q in line], .012, 10)
    for zz in (z - .73, z + .73):
        # Gate posts with a direction light.
        e.box("inox", a - .85, .5, zz, .1, 1.0, .16, .012, 3)
        e.box("mask", a - .902, .82, zz, .008, .12, .1, .002)
        e.rod("lamp_call", (a - .905, .82, zz), (a - .909, .82, zz), .032, 24)


def truss(t, glass, shell):
    """Inclined steel truss with glass panes on both outer sides, over a panelled base."""
    reach = sec.STAIR_HALF
    a, c = FOOT - .3, HEAD
    line = lambda x: (x - FOOT) * SLOPE + RISER  # noqa: E731
    lo = lambda x: max(.12, line(x) + .06)       # noqa: E731
    hi = lambda x: max(1.18, line(x) + 1.12)     # noqa: E731
    for s in BOTH:
        z = s * reach
        base = [a, *[x for x in grid(FOOT, HALF, .3) if x > a]]
        slanted(shell, "wall_panel", base, lambda x: 0, lambda x: min(CEIL, max(.12, lo(x))), z + s * .045, s)
        slanted(shell, "wall_panel", [x for x in base if x < HEAD + .01], lambda x: -.02, lambda x: max(.12, lo(x)), z - s * .045, -s)
        # Strip between the panelling and the ceiling where the enclosure passes through it.
        shell.box("alloy", (2.2 + HALF) / 2, CEIL - .004, s * (SHAFT + reach + .03) / 2, HALF - 2.2, .012, SHAFT - reach - .03 + .012, .002)
        shell.box("stone_dark", (a + HALF) / 2, .06, z + s * .05, HALF - a, .12, .016, .003)
        xs = [a, *[FOOT + .15 + i * 1.17 for i in range(8)], c]
        path = [a, *[x for x in grid(FOOT, c, .3)]]
        for f, r in ((lo, .05), (hi, .045)):
            for x0, x1 in zip(path, path[1:]):
                p, q = (x0, f(x0)), (x1, f(x1))
                sect = [(-r, .03), (r, .03), (r, -.03), (-r, -.03)]
                t.join("fence", *[[(x, y + v, z + u) for u, v in sect] for x, y in (p, q)])
        t.box("fence", a, (.02 + hi(a)) / 2, z, .08, hi(a) - .02, .09, .008)
        for x in xs[1:]:
            t.box("fence", x, (lo(x) + hi(x)) / 2, z, .05, hi(x) - lo(x), .07, .006)
        for x0, x1 in zip(xs, xs[1:]):
            if x1 - x0 > .6:
                t.rod("fence", (x0, lo(x0) + .02, z), (x1, hi(x1) - .02, z), .02, 14)
            for q in BOTH:
                g = [x0 + .03, *[x for x in path if x0 + .03 < x < x1 - .03], x1 - .03]
                slanted(glass, "glass", g, lambda x: lo(x) + .035, lambda x: hi(x) - .035, z + s * .034 + q * .005, q)
            for x in (x0 + .08, x1 - .08):
                for f, d in ((lo, .07), (hi, -.07)):
                    t.rod("inox", (x, f(x) + d, z + s * .026), (x, f(x) + d, z + s * .046), .022, 20)
        t.rod("inox", (a - .02, hi(a) + .03, z), (FOOT + 1.9, hi(FOOT + 1.9) + .03, z), .001, 6)
    # Closing wall under the landing, seen from the next bay.
    shell.face("wall_panel", [(HALF, 0, reach + .045), (HALF, 0, -reach - .045), (HALF, sec.SOFFIT, -reach - .045), (HALF, sec.SOFFIT, reach + .045)])
    for s in BOTH:
        z0, z1 = sorted((s * (reach + .045), s * SHAFT))
        shell.face("ceiling", [(HALF, CEIL, z1), (HALF, CEIL, z0), (HALF, sec.SOFFIT, z0), (HALF, sec.SOFFIT, z1)])
        shell.box("inox", HALF - .01, CEIL / 2, s * (reach + .05), .03, CEIL, .02, .003)
    shell.box("stone_dark", HALF + .003, .06, 0, .012, .12, 2 * reach + .09, .002)
    shell.box("graphite", HALF + .002, 1.05, .9, .012, 2.1, .86, .003)
    shell.box("door_paint", HALF + .006, 1.04, .9, .014, 2.06, .82, .003)
    shell.rod("inox", (HALF + .01, 1.0, 1.22), (HALF + .06, 1.0, 1.22), .009, 12)
    shell.rod("inox", (HALF + .06, 1.0, 1.225), (HALF + .06, 1.0, 1.1), .009, 12)


def shaft(b, lamps):
    """Walls, sloping soffit and the lit landing above the ceiling."""
    xs = grid(MOUTH, END, .3)
    low = lambda x: CEIL if x < HEAD else RISE  # noqa: E731
    for s in BOTH:
        slanted(b, "wall_panel", xs, low, soffit, s * SHAFT, -s)
        b.box("inox", (HALF + MOUTH) / 2, CEIL + .012, s * SHAFT, HALF - MOUTH, .03, .03, .004)
    for x0, x1 in zip(xs, xs[1:]):
        b.face("vault", [(x0, soffit(x0), SHAFT), (x0, soffit(x0), -SHAFT), (x1, soffit(x1), -SHAFT), (x1, soffit(x1), SHAFT)])
    # Mouth: a lintel closes the vault towards the platform and the void towards the stairs.
    b.face("ceiling", [(MOUTH, CEIL, -SHAFT), (MOUTH, CEIL, SHAFT), (MOUTH, sec.SOFFIT, SHAFT), (MOUTH, sec.SOFFIT, -SHAFT)])
    b.face("wall_panel", [(MOUTH + .1, CEIL, SHAFT), (MOUTH + .1, CEIL, -SHAFT), (MOUTH + .1, 3.32, -SHAFT), (MOUTH + .1, 3.32, SHAFT)])
    b.box("alloy", MOUTH + .05, CEIL + .005, 0, .1, .01, 2 * SHAFT)
    # Landing.
    b.face("paving", [(HEAD, RISE, -SHAFT), (HEAD, RISE, SHAFT), (END, RISE, SHAFT), (END, RISE, -SHAFT)])
    b.face("wall_panel", [(END, RISE, -SHAFT), (END, RISE, SHAFT), (END, TOP, SHAFT), (END, TOP, -SHAFT)])
    b.box("stone_dark", END - .01, RISE + .08, 0, .02, .16, 2 * SHAFT)
    for s in BOTH:
        b.box("stone_dark", (HEAD + END) / 2, RISE + .08, s * (SHAFT - .01), END - HEAD, .16, .02)
    for z in (-1.0, 1.0):
        pts = grid(MOUTH + .5, END - .3, .3)
        for x0, x1 in zip(pts, pts[1:]):
            y0, y1 = soffit(x0) - .012, soffit(x1) - .012
            lamps.face("lamp_line", [(x0, y0, z + .06), (x0, y0, z - .06), (x1, y1, z - .06), (x1, y1, z + .06)])
            for s in BOTH:
                lamps.face("alloy", [(x0, y0, z + s * .06), (x1, y1, z + s * .06), (x1, y1 + .02, z + s * .06), (x0, y0 + .02, z + s * .06)][::s])
                lamps.face("alloy", [(x0, y0 - .001, z + s * .072), (x0, y0 - .001, z + s * .06), (x1, y1 - .001, z + s * .06), (x1, y1 - .001, z + s * .072)][::s])


def ceiling_spans(s):
    if s["id"] in ("ceiling-inner", "ceiling-vault"):
        return [(-HALF, MOUTH)]
    if s["id"] == "ceiling-stair":
        return [(MOUTH, HALF)]
    return [(-HALF, HALF)]


def island_stair():
    runs("island-stair", ceiling_spans)
    st.tactile(-HALF, HALF, ISLAND)
    lamps, coves, fit, treads, rails, esc_b, glass, t, shell, up, lights, pad = (Batch() for _ in range(12))
    st.lamp_line(lamps, -HALF, HALF)
    st.cove(coves, -HALF, MOUTH)
    st.fittings(fit, -HALF, HALF, 2.32)
    stairs(treads, rails)
    escalator(esc_b, glass)
    truss(t, glass, shell)
    shaft(up, lights)
    pads(pad, FOOT - .9, FOOT - .3, -1.52, -.02)
    pads(pad, HEAD + .3, HEAD + .9, -1.52, -.02, RISE)
    pads(pad, -4.95, -4.65, .27, 1.47)
    lamps.emit("lamp_slots")
    coves.emit("lamp_coves")
    fit.emit("ceiling_fittings")
    treads.emit("stair_treads")
    rails.emit("guardrails")
    esc_b.emit("escalator")
    glass.emit("stair_glass")
    t.emit("glass_truss")
    shell.emit("stair_base")
    up.emit("stair_shaft")
    lights.emit("shaft_lamps")
    pad.emit("tactile_pads")
    node("socket_station_explorer", (END - .8, RISE, 0))
    node("socket_niche", (MOUTH, 0, 0))
    node("socket_guide_exit", (-5.2, 3.0, 0))
    node("socket_upper_sign", (END - .02, RISE + 2.1, 0))


def niche():
    """Portal around the mouth of the stairs, after the pink portal of Tokushige and the tiled one of Higashiyama."""
    b, trim, light = Batch(), Batch(), Batch()
    outer, inner, head, top, x0, x1 = 1.95, 1.84, 2.62, CEIL - .006, -.62, -.004
    r = .22

    def frame(z, y, rad):
        """Opening line from the left foot over the head to the right foot."""
        pts = [(-z, 0)] + [(-z + rad - rad * cos(a), y - rad + rad * sin(a)) for a in (i * pi / 2 / 12 for i in range(13))]
        return pts + [(-p, q) for p, q in reversed(pts)]
    hole, rim = frame(inner, head, r), []
    for z, y in hole:
        # The matching point on the outer edge of the portal.
        rim.append((-outer, y) if z == -inner else (outer, y) if z == inner else (z * outer / inner, top))
    rim[0], rim[-1] = (-outer, 0), (outer, 0)
    tile = sec.TILE["accent"]
    for (p, q), (a, c) in zip(zip(hole, hole[1:]), zip(rim, rim[1:])):
        for x, turn in ((x0, 1), (x1, -1)):
            f = [(x, p[1], p[0]), (x, a[1], a[0]), (x, c[1], c[0]), (x, q[1], q[0])]
            b.face("accent", f[::-turn], [(k[1] / tile[0], k[2] / tile[1]) for k in f][::-turn])
    length = 0
    for p, q in zip(hole, hole[1:]):
        d = ((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2) ** .5
        f = [(x1, p[1], p[0]), (x1, q[1], q[0]), (x0, q[1], q[0]), (x0, p[1], p[0])]
        uv = [(length / tile[0], x1 / tile[1]), ((length + d) / tile[0], x1 / tile[1]), ((length + d) / tile[0], x0 / tile[1]), (length / tile[0], x0 / tile[1])]
        b.face("accent", f, uv)
        length += d
    for s in BOTH:
        b.face("accent", [(x0, 0, s * outer), (x1, 0, s * outer), (x1, top, s * outer), (x0, top, s * outer)][::s])
    b.face("accent", [(x0, top, -outer), (x0, top, outer), (x1, top, outer), (x1, top, -outer)])
    path = [(x0 - .004, y, z) for z, y in hole]
    trim.tube("inox", path, .009, 10)
    for s in BOTH:
        trim.box("inox", (x0 + x1) / 2, .06, s * (outer + inner) / 2, x1 - x0 + .016, .12, outer - inner + .016, .004)
        trim.box("inox", x0, 1.4, s * outer, .018, 2.8, .018, .003)
    trim.box("alloy", (x0 + x1) / 2, head - .004, 0, .1, .016, 2.8, .003)
    light.box("lamp_cove", (x0 + x1) / 2, head - .012, 0, .07, .008, 2.76, .002)
    b.emit("niche_shell")
    trim.emit("niche_trim")
    light.emit("niche_lamp")
    node("socket_niche_sign", (x0 - .01, (head + top) / 2, 0))


def island_lift():
    runs("island-lift", lambda s: [(-HALF, HALF)])
    st.tactile(-HALF, HALF, ISLAND)
    lamps, coves, fit, shell, cab, trim, pad = (Batch() for _ in range(7))
    st.lamp_line(lamps, -HALF, HALF)
    st.cove(coves, -HALF, HALF)
    st.fittings(fit, -HALF, HALF)
    x0, x1, w, top = -1.2, 1.6, 1.35, 3.99
    door, high = .5, 2.1
    # Front wall with the door opening, in the plane x = x0.
    zs, ys = [-w, -door, door, w], [0, high, top]
    for i, (a, c) in enumerate(zip(zs, zs[1:])):
        for j, (p, q) in enumerate(zip(ys, ys[1:])):
            if i == 1 and j == 0:
                continue
            shell.face("wall_panel", [(x0, p, a), (x0, p, c), (x0, q, c), (x0, q, a)])
            shell.face("graphite", [(x0 + .08, p, c), (x0 + .08, p, a), (x0 + .08, q, a), (x0 + .08, q, c)])
    for s in BOTH:
        shell.face("wall_panel", [(x0, 0, s * w), (x1, 0, s * w), (x1, top, s * w), (x0, top, s * w)][::s])
        shell.box("inox", x0 + .006, top / 2, s * (w - .006), .03, top, .03, .004)
        shell.box("inox", x1 - .006, top / 2, s * (w - .006), .03, top, .03, .004)
        shell.box("stone_dark", (x0 + x1) / 2, .075, s * (w + .004), x1 - x0 + .02, .15, .014, .003)
        shell.box("stone_dark", x0 - .004, .075, s * (w + door) / 2, .014, .15, w - door - .1, .003)
        shell.box("accent", x0 - .002, 2.52, 0, .012, .24, 2 * w - .06, .002) if s > 0 else None
        trim.rod("inox", (x0 + .3, .85, s * (w + .07)), (x1 - .3, .85, s * (w + .07)), .0175, 20)
        for i in range(3):
            x = x0 + .5 + i * .9
            trim.tube("inox", [(x, .79, s * w), (x, .785, s * (w + .05)), (x, .835, s * (w + .07))], .008, 12)
            trim.lathe("inox", (x, .79, s * w), (0, 0, s), [(0, .032), (.006, .03)], 24)
    shell.face("wall_panel", [(x1, 0, -w), (x1, 0, w), (x1, top, w), (x1, top, -w)][::-1])
    shell.box("stone_dark", x1 + .004, .075, 0, .014, .15, 2 * w, .003)
    # Architrave, sill and header indicator.
    for s in BOTH:
        trim.box("inox", x0 + .035, high / 2, s * (door + .03), .11, high, .06, .004)
    trim.box("inox", x0 + .035, high + .06, 0, .11, .12, 2 * door + .12, .004)
    trim.box("alloy", x0 + .06, -.004, 0, .16, .016, 2 * door + .1, .002)
    for i in range(3):
        trim.box("drain", x0 + .03 + i * .03, .0045, 0, .008, .002, 2 * door)
    trim.box("mask", x0 - .024, high + .06, 0, .006, .07, .3, .002)
    trim.box("inox", x0 - .008, 1.02, .86, .016, .42, .2, .004)
    for y in (1.09, .97):
        trim.lathe("inox", (x0 - .016, y, .86), (-1, 0, 0), [(0, .026), (.006, .025), (.008, .02)], 32)
        trim.lathe("lamp_call", (x0 - .0225, y, .86), (-1, 0, 0), [(0, .0195), (.0012, .0185)], 32)
    trim.box("inox", x1 + .012, 1.55, 0, .024, 1.26, 1.86, .006)
    trim.box("white", x1 + .024, 1.55, 0, .006, 1.18, 1.78, .002)
    # Cab with a lit ceiling, mirror, handrails and a panel.
    a, c, d, h = x0 + .16, x1 - .14, .78, 2.3
    cab.face("paving", [(a, .002, -d), (a, .002, d), (c, .002, d), (c, .002, -d)])
    for s in BOTH:
        cab.face("steel", [(a, 0, s * d), (c, 0, s * d), (c, h, s * d), (a, h, s * d)][::-s])
        cab.rod("inox", (a + .1, .8, s * (d - .05)), (c - .1, .8, s * (d - .05)), .016, 18)
        for x in (a + .25, (a + c) / 2, c - .25):
            cab.rod("inox", (x, .8, s * (d - .05)), (x, .8, s * d), .009, 12)
        z0, z1 = sorted((s * door, s * d))
        cab.face("steel", [(a, 0, z1), (a, 0, z0), (a, h, z0), (a, h, z1)][::1])
    cab.face("steel", [(c, 0, -d), (c, 0, d), (c, h, d), (c, h, -d)][::1])
    cab.face("steel", [(a, high, door), (a, high, -door), (a, h, -door), (a, h, door)])
    cab.face("white", [(a, h, d), (a, h, -d), (c, h, -d), (c, h, d)])
    cab.box("lamp_line", (a + c) / 2, h - .02, 0, c - a - .5, .02, .5, .004)
    cab.box("inox", c - .012, 1.5, 0, .012, 1.0, .9, .004)
    cab.box("inox", (a + c) / 2 + .2, 1.0, d - .03, .5, .2, .05, .008)
    for i in range(6):
        cab.rod("lamp_call", ((a + c) / 2 + .02 + i * .07, 1.0, d - .054), ((a + c) / 2 + .02 + i * .07, 1.0, d - .06), .016, 18)
    for s, name in ((-1, "L"), (1, "R")):
        leaf = Batch()
        lo, hi = .003, door + .03
        # Leaf in the plane x = x0 + .115 with one slim window.
        win = (.17, .72, .29, 1.82)
        plate = Batch()
        plate.cut("steel", lo, hi, .012, high + .03, 0, .036, [win])
        plate.box("mask", (win[0] + win[2]) / 2, (win[1] + win[3]) / 2, 0, win[2] - win[0], win[3] - win[1], .004)
        plate.cut("inox", win[0] - .012, win[2] + .012, win[1] - .012, win[3] + .012, .0195, .004, [win])
        plate.cut("inox", win[0] - .012, win[2] + .012, win[1] - .012, win[3] + .012, -.0195, .004, [win])
        leaf.turn(plate, lambda x, y, z, s=s: (x0 + .115 + z * s, y, x * s))
        leaf.emit("lift_door_" + name, (x0 + .115, 0, s * hi / 2), strokeZ=round(s * (door - .015), 4))
    pads(pad, x0 - .9, x0 - .3, -.6, .6)
    lamps.emit("lamp_slots")
    coves.emit("lamp_coves")
    fit.emit("ceiling_fittings")
    shell.emit("lift_shaft")
    cab.emit("lift_cab")
    trim.emit("lift_trim")
    pad.emit("tactile_pads")
    for k, p in {"guide_transfer": (-5.4, 3.0, 0), "guide_exit": (5.4, 3.0, 0), "column_left_1": (-3.6, 0, -1.95), "column_right_1": (-3.6, 0, 1.95),
                 "column_left_2": (3.6, 0, -1.95), "column_right_2": (3.6, 0, 1.95), "bins": (4.806, 0, 0)}.items():
        node("socket_" + k, p)
    node("socket_map", (x1 + .03, 1.55, 0), widthM=1.78, heightM=1.18)
    node("socket_lift_indicator", (x0 - .028, high + .06, 0), widthM=.3, heightM=.07)


MODULES = {"island-stair": island_stair, "island-lift": island_lift, "niche": niche}
