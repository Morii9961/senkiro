"""Platform bays, end bay, columns and hangers. Origin on the walking surface at the platform centreline."""
from math import cos, pi, sin

from ug import BOTH, Batch, node, runs, sec, studs

HALF = sec.PITCH / 2
ISLAND, SIDE = sec.ISLAND_WIDTH / 2, sec.SIDE_WIDTH / 2
CEIL = sec.CEILING
LAMP_Z = sum(sec.LAMP) / 2


def vault_y(z):
    pts = [p for p in sec.vault()[2:-2]]
    for (a, p), (b, q) in zip(pts, pts[1:]):
        if b <= z <= a:
            return p + (q - p) * (a - z) / (a - b)
    return CEIL


def edge_details(b, x0, x1, side, half):
    """Cross ties of the drain, and the comb of flexible fins that narrows the gap to the train."""
    z = lambda d: side * (half - d)  # noqa: E731
    n = round((x1 - x0) / .15)
    for i in range(n):
        b.box("zinc", x0 + .075 + i * .15, -.034, z(.41), .008, .02, .066, .001)
    m = round((x1 - x0) / .06)
    for i in range(m):
        b.box("rubber", x0 + .03 + i * .06, -.022, z(-.012), .046, .03, .025, .003)
    for i in range(round((x1 - x0) / 1.5)):
        x = x0 + .75 + i * 1.5
        b.box("cast", x, -.67, z(.385), .05, .3, .03, .004)
        b.rod("zinc", (x, -.56, z(.4)), (x, -.56, z(.345)), .008, 8)


def lamp_line(b, x0, x1, sides=BOTH, at=LAMP_Z):
    """Continuous recessed light: aluminium trims and 2.4 m opal lenses with a hairline joint."""
    n = max(1, round((x1 - x0) / 2.4))
    step = (x1 - x0) / n
    for s in sides:
        z = s * at
        for t in BOTH:
            b.box("alloy", (x0 + x1) / 2, CEIL + .012, z + t * .076, x1 - x0, .03, .008, .001)
        b.box("white", (x0 + x1) / 2, CEIL + .075, z, x1 - x0, .05, .16)
        for i in range(n):
            section = [(p, CEIL + .012 - .012 * cos(pi / 2 * p / .072)) for p in [.072 - .144 * j / 12 for j in range(13)]]
            a, c = x0 + i * step + .002, x0 + (i + 1) * step - .002
            for (p, y), (q, w) in zip(section, section[1:]):
                b.face("lamp_line", [(a, y, z + p), (a, w, z + q), (c, w, z + q), (c, y, z + p)])
            for x, turn in ((a, -1), (c, 1)):
                cap = [(x, y, z + p) for p, y in section]
                b.face("white", cap if turn > 0 else cap[::-1])


def cove(b, x0, x1, sides=BOTH):
    """Hidden strip on the ledge of the vault. It lights the vault, not the platform."""
    for s in sides:
        b.box("alloy", (x0 + x1) / 2, CEIL + .172, s * (sec.VAULT_HALF + .1), x1 - x0, .024, .07, .003)
        b.box("lamp_cove", (x0 + x1) / 2, CEIL + .19, s * (sec.VAULT_HALF + .1), x1 - x0, .014, .05, .004)


def speaker(b, x, z, y=CEIL):
    b.lathe("white", (x, y + .004, z), (0, -1, 0), [(0, .1), (.012, .098), (.016, .09)], 40)
    for i in range(5):
        r = .016 + i * .016
        b.lathe("graphite", (x, y - .0115, z), (0, -1, 0), [(0, r), (.0008, r), (.0008, max(.001, r - .005)), (0, max(.001, r - .005))], 32)


def detector(b, x, z, y=CEIL):
    b.lathe("ivory", (x, y + .004, z), (0, -1, 0), [(0, .052), (.02, .05), (.032, .038), (.04, .034), (.052, .02), (.054, .001)], 32)
    b.box("red", x + .036, y - .02, z, .006, .004, .006, .001)


def sprinkler(b, x, z, y=CEIL):
    b.lathe("inox", (x, y + .004, z), (0, -1, 0), [(0, .036), (.007, .034), (.009, .014), (.03, .012), (.034, .006)], 24)
    b.rod("red", (x, y - .03, z), (x, y - .044, z), .0035, 8)
    b.lathe("inox", (x, y - .044, z), (0, -1, 0), [(0, .018), (.002, .018)], 16)


def diffuser(b, x, z, w=1.2):
    """Linear slot diffuser flush in the metal ceiling."""
    b.box("alloy", x, CEIL - .002, z, w, .012, .2, .003)
    for i in range(4):
        b.box("drain", x, CEIL - .0085, z - .06 + i * .04, w - .05, .002, .02)
        b.box("white", x, CEIL - .01, z - .052 + i * .04, w - .05, .006, .006, .001)


def camera(b, x, z, turn=1):
    b.box("white", x, CEIL - .02, z, .1, .04, .1, .008)
    b.rod("white", (x, CEIL - .03, z), (x, CEIL - .13, z), .013, 16)
    b.box("white", x + turn * .02, CEIL - .17, z, .2, .075, .085, .014, tilt=-.22 * turn)
    b.rod("mask", (x + turn * .105, CEIL - .188, z), (x + turn * .128, CEIL - .193, z), .028, 24)


def fittings(b, x0, x1, at=2.32):
    """Ceiling equipment, on the flat strips each side of the vault."""
    for s in BOTH:
        for x in (-4.5, 1.5):
            if x0 < x < x1:
                diffuser(b, x, s * at)
        for x in (-1.5, 4.5):
            if x0 < x < x1:
                speaker(b, x, s * at)
        for x in (-2.4, 3.3):
            if x0 < x < x1:
                sprinkler(b, x, s * 2.55)
        if x0 < 5.4 < x1:
            detector(b, 5.4, s * 2.2)
        if x0 < -.3 < x1:
            b.box("alloy", -.3, CEIL - .001, s * 2.2, .456, .008, .456, .002)
            b.box("ceiling", -.3, CEIL - .004, s * 2.2, .44, .008, .44, .002)
            b.rod("inox", (-.1, CEIL - .006, s * 2.2), (-.1, CEIL - .01, s * 2.2), .012, 16)
        if x0 < s * 5.0 < x1:
            camera(b, s * 5.0, s * 2.05, -s)


def floor_covers(b, items):
    """Stone-filled access covers: a stainless double frame and two key holes."""
    for x, z, w, d in items:
        for sx in BOTH:
            for q in (0, .008):
                b.box("inox", x + sx * (w / 2 - q), .0002, z, .003, .0016, d - 2 * q)
        for sz in BOTH:
            for q in (0, .008):
                b.box("inox", x, .0002, z + sz * (d / 2 - q), w - 2 * q, .0016, .003)
            b.lathe("inox", (x, .0002, z + sz * (d / 2 - .06)), (0, 1, 0), [(0, .014), (.001, .013)], 20)
            b.box("drain", x, .0012, z + sz * (d / 2 - .06), .014, .0008, .004)


def tactile(x0, x1, half, sides=BOTH):
    b, e = Batch(), Batch()
    for s in sides:
        studs(b, x0, x1, s, half)
        edge_details(e, x0, x1, s, half)
    b.emit("tactile_studs")
    e.emit("edge_details")


def hangers():
    """Rails and rods for the departure board, clock, timing display, station sign and repeater."""
    b = Batch()
    for z, span in ((.864, (-4.6, 4.6)), (-.842, (-1.9, 1.9))):
        a, c = span
        b.box("white", (a + c) / 2, 3.632, z, c - a, .085, .085, .006)
        top = vault_y(abs(z))
        for i in range(4 if c > 3 else 2):
            x = a + .3 + i * (c - a - .6) / ((4 if c > 3 else 2) - 1)
            b.rod("white", (x, 3.67, z), (x, top + .01, z), .016, 20)
            b.lathe("white", (x, top + .006, z), (0, -1, 0), [(0, .05), (.012, .046), (.022, .02)], 24)
    b.emit("hanger_rails")


BAY_SOCKETS = {
    "atos": (0, 3.5895, .864), "clock": (1.902, 3.5895, .864), "timing": (4.028, 3.5895, .864),
    "repeater": (-4.061, 3.5895, .864), "station_sign": (0, 3.5895, -.842),
    "column_sign": (-3, 2.18, .3), "telespi": (3, 1.569, .3), "stop_button": (-3, 1.218, .3),
    "vending": (-4.587, 0, 0), "bench": (0, 0, 0), "bins": (4.806, 0, 0),
    "column_centre_1": (-3, 0, 0), "column_centre_2": (3, 0, 0),
    "column_left_1": (-3, 0, -1.95), "column_left_2": (3, 0, -1.95),
    "column_right_1": (-3, 0, 1.95), "column_right_2": (3, 0, 1.95),
    "guide_exit": (5.4, 3.0, 0), "guide_transfer": (-5.4, 3.0, 0),
}


def sockets(table):
    for k, p in table.items():
        node("socket_" + k, p)


def island_bay():
    runs("island-bay", lambda s: [(-HALF, HALF)])
    tactile(-HALF, HALF, ISLAND)
    lamps, coves, fit, floor = Batch(), Batch(), Batch(), Batch()
    lamp_line(lamps, -HALF, HALF)
    cove(coves, -HALF, HALF)
    fittings(fit, -HALF, HALF)
    floor_covers(floor, [(.9, -.9, .6, .6), (-1.5, 1.2, .9, .6)])
    lamps.emit("lamp_slots")
    coves.emit("lamp_coves")
    fit.emit("ceiling_fittings")
    floor.emit("floor_covers")
    hangers()
    sockets(BAY_SOCKETS)


def side_bay():
    """One platform edge at +z, the wall at -z. No columns and no vault: a flat ceiling, as at Abeno and Karasuma Oike."""
    runs("side-bay", lambda s: [(-HALF, HALF)], sides=(1,), half=SIDE)
    tactile(-HALF, HALF, SIDE, (1,))
    shift = SIDE - ISLAND
    lamps, fit, wall, floor = Batch(), Batch(), Batch(), Batch()
    lamp_line(lamps, -HALF, HALF, (1,), LAMP_Z + shift)
    lamp_line(lamps, -HALF, HALF, (-1,), SIDE - sec.SIDE_LAMP)
    lamps.emit("lamp_slots")
    for x in (-4.5, 1.5):
        diffuser(fit, x, .2)
    for x in (-1.5, 4.5):
        speaker(fit, x, .2)
    for x in (-2.4, 3.3):
        sprinkler(fit, x, .75)
        sprinkler(fit, x, -.75)
    detector(fit, 5.4, 0)
    fit.emit("ceiling_fittings")
    back = -SIDE + .1
    for i in range(10):
        # Vertical cover strips over the panel joints.
        x = -5.4 + i * 1.2
        wall.box("inox", x, 1.52, back + .002, .012, 2.39, .008, .002)
    for x in (-4.8, 4.8):
        wall.box("inox", x, 1.05, back + .012, .5, .72, .03, .006)
        wall.box("red", x - .1, 1.05, back + .03, .22, .62, .012, .004)
        wall.box("white", x + .13, 1.22, back + .03, .16, .2, .012, .004)
        wall.rod("lamp_call", (x - .1, 1.47, back + .02), (x - .1, 1.47, back + .055), .028, 24)
    wall.emit("wall_fittings")
    floor_covers(floor, [(1.5, -.9, .6, .6)])
    floor.emit("floor_covers")
    y, z = CEIL, LAMP_Z + shift - .55
    sockets({"atos": (0, y, z), "clock": (1.902, y, z), "timing": (4.028, y, z), "repeater": (-4.061, y, z),
             "station_sign": (0, 1.95, back + .01), "vending": (-3.0, 0, -SIDE + .55), "bench": (2.4, 0, -SIDE + .6),
             "bins": (-1.2, 0, -SIDE + .45), "guide_exit": (5.4, 3.0, -.3), "guide_transfer": (-5.4, 3.0, -.3)})


END = 4.5


def island_end():
    """The platform stops at x = 4.5; the headwall of the tunnels stands at x = 6."""
    def spans(s):
        if s["node"] in ("ceiling_panels", "ceiling_vault"):
            return [(-HALF, HALF)]
        return [(-HALF, END)]
    runs("island-end", spans)
    tactile(-HALF, END, ISLAND)
    lamps, coves, fit, wall, fence, gate, steps = (Batch() for _ in range(7))
    lamp_line(lamps, -HALF, HALF)
    cove(coves, -HALF, HALF)
    lamps.emit("lamp_slots")
    coves.emit("lamp_coves")
    fittings(fit, -HALF, 4)
    fit.emit("ceiling_fittings")
    base, reach = sec.BED - sec.SURFACE, ISLAND - .42
    # End face of the platform.
    wall.face("concrete", [(END, base, reach), (END, base, -reach), (END, -.04, -reach), (END, -.04, reach)])
    for s in BOTH:
        a, b = sorted((s * reach, s * ISLAND))
        wall.face("concrete", [(END, -.4, b), (END, -.4, a), (END, -.04, a), (END, -.04, b)])
    wall.box("edge_stone", END - .02, -.022, 0, .06, .044, 2 * ISLAND - .02, .006)
    wall.face("concrete", [(END, base, -reach), (END, base, reach), (HALF, base, reach), (HALF, base, -reach)])
    # Headwall between the two tunnel portals.
    reach2 = 2.0
    top = sec.SOFFIT
    door = (-.45, base + .3, .45, base + 2.4)
    plate = Batch()
    plate.cut("concrete", -reach2, reach2, base, top, 0, .1, [door])
    wall.turn(plate, lambda x, y, z: (HALF - .05 + z, y, x))
    # Maintenance door, a step in front of it, hinges, lever and closer.
    x = HALF - .05
    y0 = door[1]
    wall.box("concrete", HALF - .42, base + .15, 0, .64, .3, 1.3, .01)
    for s in BOTH:
        wall.box("graphite", x - .03, y0 + 1.05, s * .47, .1, 2.14, .05, .005)
    wall.box("graphite", x - .03, y0 + 2.12, 0, .1, .05, .99, .005)
    wall.box("door_paint", x - .01, y0 + 1.045, 0, .05, 2.08, .886, .004)
    for y in (.25, 1.05, 1.85):
        wall.rod("zinc", (x - .045, y0 + y - .05, .437), (x - .045, y0 + y + .05, .437), .011, 12)
    wall.box("inox", x - .04, y0 + 1.0, -.37, .012, .2, .045, .004)
    wall.rod("inox", (x - .045, y0 + 1.03, -.37), (x - .09, y0 + 1.03, -.37), .009, 12)
    wall.rod("inox", (x - .09, y0 + 1.03, -.375), (x - .09, y0 + 1.03, -.26), .009, 12)
    wall.box("inox", x - .055, y0 + 1.98, .2, .045, .06, .26, .006)
    wall.box("graphite", x - .02, 1.95, 0, .05, .1, .7, .01)
    wall.box("lamp_tunnel", x - .05, 1.95, 0, .02, .06, .64, .008)
    wall.emit("end_wall")
    # Service steps down to the track floor, with a pipe rail.
    n, z0 = 7, -1.35
    rise = -base / n
    for i in range(n - 1):
        steps.box("concrete", END + .11 + i * .2, base + (-(i + 1) * rise - base) / 2, z0, .2, -(i + 1) * rise - base, .8, .006)
        steps.box("yellow", END + .195 + i * .2, -(i + 1) * rise + .001, z0, .02, .003, .78)
    for s in BOTH:
        z = z0 + s * .42
        steps.tube("inox", [(END - .1, 0, z), (END - .1, .9, z), (END, .95, z), (END + 1.2, .95 - rise * 6, z), (END + 1.25, base, z)], .019, 16)
        steps.rod("inox", (END + .6, -rise * 3 - .1, z), (END + .6, .95 - rise * 3, z), .014, 14)
    steps.emit("service_steps")
    # White bar fence across the platform, as at Nagoyajo, with a gate over the steps.
    fx = END - .9
    ga, gb = z0 - .46, z0 + .46

    def bars(b, a, c, posts):
        for y in (.12, 1.15):
            b.box("fence", fx, y, (a + c) / 2, .03, .045, c - a, .006)
        m = round((c - a) / .11)
        for i in range(1, m):
            b.rod("fence", (fx, .12, a + (c - a) * i / m), (fx, 1.15, a + (c - a) * i / m), .008, 12)
        for z in posts:
            b.box("fence", fx, .6, z, .06, 1.2, .06, .008)
            b.box("inox", fx, .006, z, .14, .012, .14, .003)
            for p in BOTH:
                for q in BOTH:
                    b.rod("zinc", (fx + p * .05, .01, z + q * .05), (fx + p * .05, .022, z + q * .05), .007, 6)
    end = ISLAND - .1
    bars(fence, -end, ga - .03, [-end, (ga - end) / 2, ga - .03])
    bars(fence, gb + .03, end, [gb + .03, (gb + end) / 2, end])
    fence.emit("end_fence")
    bars(gate, ga + .03, gb - .03, [])
    for z in (ga + .03, gb - .03):
        gate.box("fence", fx, .635, z, .03, 1.075, .03, .005)
    gate.box("graphite", fx - .025, .95, gb - .06, .03, .12, .06, .006)
    gate.rod("inox", (fx - .04, .95, gb - .06), (fx - .085, .95, gb - .06), .008, 12)
    gate.rod("inox", (fx - .085, .95, gb - .055), (fx - .085, .95, gb - .16), .008, 12)
    for y in (.3, 1.0):
        gate.rod("zinc", (fx, y - .04, ga + .022), (fx, y + .04, ga + .022), .0125, 12)
    gate.emit("end_gate", (fx, 0, ga + .022), swingYDeg=-95.0)
    sockets({k: v for k, v in BAY_SOCKETS.items() if k in ("bench", "station_sign", "column_centre_1", "column_left_1", "column_right_1")})
    node("socket_fence_notice", (fx - .04, .8, .8))


def column(finish):
    """0.6 m round column. Its neck runs above the flat ceiling so it also reaches the vault at the centre."""
    k = {"steel": "steel", "tile": "porcelain", "stone": "stone"}[finish]
    r, top = .3, 3.98
    b, c, p = Batch(), Batch(), Batch()
    if finish == "stone":
        b.drum("stone_dark", 0, 0, r + .012, 0, .18, 96)
        b.disc("stone_dark", 0, .18, 0, r, r + .012)
        b.drum(k, 0, 0, r, .18, top, 96)
    else:
        b.drum("inox", 0, 0, r + .008, 0, .15, 96)
        b.disc("inox", 0, .15, 0, r - .004, r + .008)
        # Panels with open joints: three around, courses of 1.2 or 0.6 m.
        course = 2.45 if finish == "steel" else .6
        ys = [.153]
        while ys[-1] < top - .01:
            ys.append(min(top, ys[-1] + course))
        around = 2 if finish == "steel" else 4
        b.drum("drain", 0, 0, r - .009, .15, top, 96)
        for y0, y1 in zip(ys, ys[1:]):
            for q in range(around):
                a0, a1 = 2 * pi * q / around + .006, 2 * pi * (q + 1) / around - .006
                n = 96 // around
                tu, tv = sec.TILE[k]
                ring = [[(rr * cos(a0 + (a1 - a0) * i / n), -rr * sin(a0 + (a1 - a0) * i / n)) for i in range(n + 1)]
                        for rr in (r - .009, r - .0025, r)]
                e = .0025
                for (ia, ya), (ib, yb) in (((0, y0 + .002), (1, y0 + .002)), ((1, y0 + .002), (2, y0 + .002 + e)),
                                           ((2, y0 + .002 + e), (2, y1 - .002 - e)), ((2, y1 - .002 - e), (1, y1 - .002)),
                                           ((1, y1 - .002), (0, y1 - .002))):
                    for i in range(n):
                        (xa, za), (xb, zb), (xc, zc), (xd, zd) = ring[ia][i], ring[ia][i + 1], ring[ib][i + 1], ring[ib][i]
                        s0, s1 = (q * n + i) / 96 * 2, (q * n + i + 1) / 96 * 2
                        b.face(k, [(xa, ya, za), (xb, ya, zb), (xc, yb, zc), (xd, yb, zd)],
                               [(s0, ya / tv), (s1, ya / tv), (s1, yb / tv), (s0, yb / tv)])
                for side, t in ((0, a0), (1, a1)):
                    q0, q1 = [(rr * cos(t), -rr * sin(t)) for rr in (r - .009, r - .0005)]
                    f = [(q0[0], y0 + .003, q0[1]), (q1[0], y0 + .003, q1[1]), (q1[0], y1 - .003, q1[1]), (q0[0], y1 - .003, q0[1])]
                    b.face(k, f[::-1] if side else f, [(0, 0), (.01, 0), (.01, 1), (0, 1)])
    b.emit("column_shaft")
    c.drum("alloy", 0, 0, r + .045, CEIL - .02, CEIL + .004, 96)
    c.disc("alloy", 0, CEIL - .02, 0, r, r + .045, -1, 96)
    c.emit("column_collar")
    # Call point plate towards +z. The shared call box and stop button hang on it.
    p.box("inox", 0, 1.395, r - .012, .3, .62, .05, .006)
    for sx in BOTH:
        for y in (1.115, 1.675):
            p.rod("zinc", (sx * .125, y, r + .012), (sx * .125, y, r + .0155), .008, 6)
    p.emit("column_plate")
    sockets({"column_sign": (0, 2.18, r + .006), "telespi": (0, 1.42, r + .015), "stop_button": (0, 1.218, r + .015)})


def sign_hanger():
    """Rods and an open channel frame for a 3.6 x 0.4 m guide sign. The face comes from the runtime."""
    b = Batch()
    w, h, d = 3.6, .4, .1
    for s in BOTH:
        # Rods stand under the flat ceiling, outside the vault.
        z = s * 1.62
        b.rod("white", (0, 0, z), (0, CEIL - 3.0 + .004, z), .013, 20)
        b.lathe("white", (0, CEIL - 3.0 + .002, z), (0, -1, 0), [(0, .04), (.01, .036), (.016, .016)], 24)
        b.box("graphite", 0, -h / 2, s * (w / 2 - .009), d, h, .018, .003)
        b.box("graphite", 0, -.009 if s > 0 else -h + .009, 0, d, .018, w - .036, .003)
    b.box("graphite", 0, -h / 2, 0, .02, h - .036, w - .036)
    b.emit("sign_frame")
    node("socket_face_front", (d / 2, -h / 2, 0), widthM=w - .036, heightM=h - .036)
    node("socket_face_back", (-d / 2, -h / 2, 0), widthM=w - .036, heightM=h - .036)


def tactile_studs():
    """Raised dots and bars of two blocks, 0.6 m, for tactile lines that are swept along a curve. Origin at the platform edge, track towards +z."""
    b = Batch()
    studs(b, -.3, .3, 1, 0)
    b.emit("tactile_studs")


def boarding_mark():
    """Decal on the floor inside the tactile line. Origin at the platform edge, track towards +z."""
    b = Batch()
    y = .0012
    for x in (-.68, .68):
        b.face("mark", [(x + .3, y, -2.47), (x - .3, y, -2.47), (x - .3, y, -1.27), (x + .3, y, -1.27)],
               [(0, 0), (1, 0), (1, 1), (0, 1)])
    b.emit("boarding_marks")
