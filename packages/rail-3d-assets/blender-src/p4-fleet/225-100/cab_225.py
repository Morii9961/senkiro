"""JR West 225-100 driving cab: left-hand offset desk, twin horizontal-axis handles,
0-160 km/h speedometer & brake pressure gauge, 2-row unit operation lamps (100-series),
angled right-hand color monitor (cab_mfd_right), panoramic rear partition and gangway passage.

Based on 225-0_cab.jpg with the 2-row unit operation lamps documented in Wikipedia (ja)
for the 100-series (upper row 1-3, lower row 4-5). All coordinates are glTF metres in
true space (+X forward, +Y up, +Z right, driver sits on -Z).
"""
from kit import BOTH, UP, Batch, V, cos, outline, pi, plain, rounded, sin

FLOOR = 1.12
WALL = 1.365
PX = 7.95  # cab rear partition X


def dial(m, center, right, up, normal, r, atlas_rect, needle_angle=None, needle_k="red"):
    """Circular analog instrument dial mapped from the decals 2048px atlas."""
    c = V(center)
    u, v, n = V(right).normalized(), V(up).normalized(), V(normal).normalized()
    m.lathe("bezel", c - n * .004, n, [(0, r + .009), (.010, r + .009), (.012, r + .002), (.005, r)], 36)
    ring = [(cos(i * pi / 24), sin(i * pi / 24)) for i in range(48)]
    x0, y0, w, h = atlas_rect
    m.face(
        "decals",
        [c + u * (r * a) + v * (r * b) + n * .0055 for a, b in ring],
        [((x0 + w / 2 + a * w * .49) / 2048, 1 - (y0 + h / 2 - b * h * .49) / 2048) for a, b in ring],
    )
    if needle_angle is not None:
        d = u * cos(needle_angle) + v * sin(needle_angle)
        m.rod(needle_k, c + n * .008 - d * (r * .22), c + n * .008 + d * (r * .78), .0016, 8, .0008)
        m.rod("bezel", c + n * .0055, c + n * .010, .007, 16)


def desk_and_controls(car):
    """Left-hand driving desk (-1.33..-0.36 in Z) with twin handles, meters, 2-row lamps and angled monitor."""
    m = Batch()
    top = 1.88
    # Main brown-grey desk body on driver's side (-Z), leaving +Z/-0.36..+0.40 clear for front gangway access.
    plan = [
        (9.38, -1.32), (9.46, -1.16), (9.50, -.52), (9.38, -.36),
        (8.88, -.36), (8.80, -.54), (8.80, -1.18), (8.88, -1.32),
    ]
    m.solid("desk", *[[(x, y, z) for x, z in plan] for y in (top - .14, top)])
    # Lower leg pedestals (left wall cabinet + right side cheek) leaving knee well open.
    m.box("desk", 9.14, (FLOOR + top - .14) / 2, -1.24, .54, top - .14 - FLOOR, .18, .012, 3)
    m.box("desk", 9.14, (FLOOR + top - .14) / 2, -.42, .54, top - .14 - FLOOR, .14, .012, 3)
    m.box("desk", 9.42, (FLOOR + top - .14) / 2, -.84, .12, top - .14 - FLOOR, .72, .012, 3)
    # Stainless steel kickplate & foot pedals inside knee well.
    m.box("inox", 9.34, FLOOR + .26, -.84, .014, .48, .70, .004)
    m.box("inox", 9.18, FLOOR + .03, -.84, .34, .04, .70, .006)
    for z in (-.96, -.74):
        m.box("rubber", 9.16, FLOOR + .065, z, .14, .022, .075, .005, 3, .28)
    # Worktop inset panel.
    m.box("desk_top", 9.02, top + .003, -.84, .38, .008, .82, .004)

    # Sloped instrument binnacle (leans back at ~32 deg).
    lean = .54
    bx, by = 9.18, top
    up_f = V((sin(lean), cos(lean), 0))
    n_f = V((-cos(lean), sin(lean), 0))
    r_f = V((0, 0, 1))
    b_sec = [(bx, by), (bx + .32 * sin(lean), by + .32 * cos(lean)), (bx + .36, by + .32 * cos(lean) + .015), (bx + .38, by)]
    m.solid("desk", *[[(x, y, z) for x, y in b_sec] for z in (-1.28, -.40)])
    # Padded visor lip along the top of the binnacle.
    m.box("bezel", bx + .32 * sin(lean) - .01, by + .32 * cos(lean) + .012, -.84, .07, .026, .90, .010, 4)

    def on_face(z, v, d=0.0):
        return V((bx, by, z)) + up_f * v + n_f * d

    # Dark fascia plate across the central binnacle.
    fc = on_face(-.90, .155, .002)
    m.box("desk_top", fc.x, fc.y, fc.z, .010, .27, .64, .004, 2, -lean)

    # Two vertical bar meters on the left of the instrument cluster (line voltage / current).
    for z, fill_h, k in ((-1.14, .095, "amber"), (-1.08, .075, "cyan")):
        p = on_face(z, .195, .006)
        m.box("bezel", p.x, p.y, p.z, .012, .125, .036, .003, 2, -lean)
        m.box("frit", p.x - .004, p.y + .002, p.z, .004, .108, .024, .001, 2, -lean)
        q = on_face(z, .145 + fill_h / 2, .009)
        m.box(k, q.x, q.y, q.z, .003, fill_h, .014, .001, 2, -lean)

    # Two circular analog dials: 0-160 km/h speedometer (left) + brake pressure gauge (right).
    dial(m, on_face(-.93, .195, .006), r_f, up_f, n_f, .062, (0, 1024, 400, 400), needle_angle=2.25, needle_k="red")
    dial(m, on_face(-.77, .195, .006), r_f, up_f, n_f, .056, (420, 1024, 400, 400), needle_angle=.95, needle_k="frit")

    # 225-100 specific 2-row unit operation lamps (upper row 1-3, lower row 4-5) + status indicator strip.
    lamp_bar = on_face(-.93, .062, .007)
    m.box("bezel", lamp_bar.x, lamp_bar.y, lamp_bar.z, .012, .076, .46, .004, 2, -lean)
    # Upper row: 3 unit lamps (1, 2, 3) + ATC/ATS pilot lamps.
    for i, k in enumerate(("cyan", "cyan", "cyan", "amber", "frit", "frit")):
        p = on_face(-1.11 + i * .058, .080, .013)
        m.box(k, p.x, p.y, p.z, .006, .020, .042, .002, 2, -lean)
    # Lower row: 2 unit lamps (4, 5) + door-closed pilot lamp (amber) + brake pilot.
    for i, k in enumerate(("cyan", "cyan", "amber", "frit", "frit", "frit")):
        p = on_face(-1.11 + i * .058, .046, .013)
        m.box(k, p.x, p.y, p.z, .006, .020, .042, .002, 2, -lean)

    # Angled right-hand color monitor (cab_mfd_right) angled slightly toward driver (-Z).
    # Centered at (9.16, 2.04, -0.50), facing toward driver's eye at (8.25, 2.48, -0.84).
    yaw = .26  # turns panel towards driver (-Z)
    m_right = V((-sin(yaw), 0, cos(yaw)))
    m_fwd = V((cos(yaw), 0, sin(yaw)))
    m_up = (m_fwd * sin(.40) + V(UP) * cos(.40)).normalized()
    m_norm = (-m_fwd * cos(.40) + V(UP) * sin(.40)).normalized()
    mc = V((9.17, 2.06, -.50))
    mw, mh = .24, .18
    # Monitor casing behind panel.
    b_ring = [mc + m_right * a + m_up * b for a, b in outline(mw + .040, mh + .040, .012, 4)]
    f_ring = [p + m_norm * .004 for p in b_ring]
    rear_ring = [p - m_norm * .055 for p in b_ring]
    m.join("bezel", rear_ring, f_ring)
    m.face("bezel", rear_ring[::-1])
    m.face("bezel", f_ring)
    # Monitor pedestal stand to desk top.
    m.box("bezel", mc.x + .03, 1.93, mc.z, .07, .12, .10, .008, 3)

    scr = Batch()
    scr.panel("monitor", mc + m_norm * .0065, m_right, m_up, mw, mh)
    scr.emit("cab_mfd_right")

    # Twin horizontal-axis handles on desk top (JR West standard two-handle layout: left power, right brake).
    # Left handle well & notch plates.
    m.box("frit", 8.96, top + .008, -1.10, .24, .010, .14, .004)
    m.box("frit", 8.96, top + .008, -.64, .24, .010, .14, .004)
    # Emergency push button & switches on desk top.
    m.rod("inox", (8.94, top + .006, -.86), (8.94, top + .016, -.86), .024, 24)
    m.rod("red", (8.94, top + .016, -.86), (8.94, top + .028, -.86), .019, 24)
    for dz in (-.95, -.91, -.79, -.75):
        m.box("bezel", 9.02, top + .012, dz, .036, .014, .024, .003)
        m.box("switch", 9.02, top + .022, dz, .012, .016, .012, .002)

    # Assistant / right-hand side shallow shelf (leaving center gangway -0.35..+0.42 completely open!).
    m.box("desk", 9.22, 1.54, 1.00, .42, .80, .66, .014, 3)
    m.box("desk_top", 9.20, 1.95, 1.00, .44, .025, .68, .008, 3)
    m.box("red", 9.06, FLOOR + .26, 1.18, .12, .44, .12, .045, 6)  # fire extinguisher

    m.emit("cab_partition_desk_seat")

    # Left handle: master controller (separate node for runtime).
    mc_p = (8.96, top + .010, -1.10)
    ctrl = Batch()
    ctrl.box("inox", mc_p[0], mc_p[1] + .055, mc_p[2], .032, .11, .026, .006, 3, .18)
    ctrl.rod("rubber", (mc_p[0] - .018, mc_p[1] + .115, mc_p[2] - .070), (mc_p[0] - .018, mc_p[1] + .115, mc_p[2] + .070), .020, 22)
    for s in BOTH:
        ctrl.rod("inox", (mc_p[0] - .018, mc_p[1] + .115, mc_p[2] + s * .070), (mc_p[0] - .018, mc_p[1] + .115, mc_p[2] + s * .082), .019, 18)
    ctrl.emit("cab_master_controller", mc_p, axis="Z")

    # Right handle: brake controller + reverser key.
    bk_p = (8.96, top + .010, -.64)
    brk = Batch()
    brk.box("inox", bk_p[0], bk_p[1] + .055, bk_p[2], .032, .11, .026, .006, 3, -.14)
    brk.rod("rubber", (bk_p[0] + .014, bk_p[1] + .115, bk_p[2] - .065), (bk_p[0] + .014, bk_p[1] + .115, bk_p[2] + .065), .020, 22)
    brk.rod("inox", (bk_p[0] + .12, bk_p[1], bk_p[2] - .04), (bk_p[0] + .12, bk_p[1] + .065, bk_p[2] - .04), .008, 14)
    brk.lathe("rubber", (bk_p[0] + .12, bk_p[1] + .060, bk_p[2] - .04), (0, 1, 0), [(0, .008), (.012, .018), (.028, .020), (.038, .012)], 20)
    brk.emit("cab_reverser", bk_p, axis="Z")


def driver_seat():
    """Driver's seat positioned behind the left-hand offset desk."""
    x, z = 8.44, -.84
    m = Batch()
    m.box("cast", x, FLOOR + .016, z, .40, .032, .38, .010, 3)
    m.rod("graphite", (x, FLOOR + .03, z), (x, FLOOR + .38, z), .058, 28)
    m.box("graphite", x, FLOOR + .39, z, .40, .042, .40, .012, 3)
    m.box("moquette_plain", x + .02, FLOOR + .465, z, .47, .12, .46, .048, 6, .04)
    m.box("moquette_plain", x - .225, FLOOR + .78, z, .11, .56, .45, .046, 6, .15)
    m.box("seat_back", x - .285, FLOOR + .77, z, .024, .52, .42, .010, 3, .15)
    for s in BOTH:
        m.box("seat_arm", x - .02, FLOOR + .62, z + s * .25, .36, .045, .045, .012, 4)
    m.emit("cab_seat")


def partition():
    """Panoramic rear bulkhead at PX: large viewing windows on both sides, sliding gangway door in middle."""
    m = Batch()
    half = .38  # central door half-width
    top = 3.00
    ceil_y = 3.31
    (wz0, wz1), (wy0, wy1) = (.46, 1.24), (2.02, 2.94)
    for s in BOTH:
        for a, b, c, d in (
            (half, wz0, FLOOR, ceil_y),
            (wz1, WALL, FLOOR, ceil_y),
            (wz0, wz1, FLOOR, wy0),
            (wz0, wz1, wy1, ceil_y),
        ):
            for x, mat in ((PX - .022, "ivory"), (PX + .022, "cabwall")):
                m.box(mat, x, (c + d) / 2, s * (a + b) / 2, .040, d - c, b - a, .002)
        # Window rubber frame & glazing.
        zc, yc, w, h = s * (wz0 + wz1) / 2, (wy0 + wy1) / 2, wz1 - wz0, wy1 - wy0
        for y in (wy0, wy1):
            m.box("rubber", PX, y, zc, .090, .024, w + .02, .006)
        for z in (wz0, wz1):
            m.box("rubber", PX, yc, s * z, .090, h, .024, .006)
        m.panel("cab_glass", (PX, yc, zc), (0, 0, 1), UP, w, h)
        # Yellow passenger grab bar below window on saloon side.
        m.rod("handrail", (PX - .072, wy0 - .06, s * (wz0 + .02)), (PX - .072, wy0 - .06, s * (wz1 - .02)), .014, 14)
        for z in (wz0 + .05, wz1 - .05):
            m.rod("handrail", (PX - .072, wy0 - .06, s * z), (PX - .038, wy0 - .06, s * z), .010, 10)
        # Door jamb posts & kicking strip.
        m.box("inox", PX, (FLOOR + top) / 2, s * (half + .012), .092, top - FLOOR, .024, .005)
        m.box("skirting", PX - .044, FLOOR + .045, s * (half + WALL) / 2, .006, .09, WALL - half - .02, .002)
    # Transom above central door.
    for x, mat in ((PX - .022, "ivory"), (PX + .022, "cabwall")):
        m.box(mat, x, (top + ceil_y) / 2, 0, .040, ceil_y - top, half * 2, .002)
    m.box("inox", PX, top + .012, 0, .092, .024, half * 2 + .05, .005)
    m.emit("cab_partition")

    # Central sliding partition door (rests closed at z=0, slides towards +Z into pocket).
    door = Batch()
    dw = half * 2 - .016
    for y0, y1, z0, z1 in (
        (FLOOR + .012, 2.02, -dw / 2, dw / 2),
        (2.86, top - .006, -dw / 2, dw / 2),
        (2.02, 2.86, -dw / 2, -dw / 2 + .10),
        (2.02, 2.86, dw / 2 - .10, dw / 2),
    ):
        door.box("ivory", PX, (y0 + y1) / 2, (z0 + z1) / 2, .034, y1 - y0, z1 - z0, .004)
    for y in (2.02, 2.86):
        door.box("rubber", PX, y, 0, .040, .020, dw - .18, .004)
    door.panel("cab_glass", (PX, 2.44, 0), (0, 0, 1), UP, dw - .18, .84)
    for d in BOTH:
        door.box("inox", PX + d * .022, 1.94, dw / 2 - .06, .012, .16, .045, .004, 3)
    door.emit("cab_sliding_door", (PX, FLOOR, 0), slideZ=dw)


def linings(car):
    """Cab floor, ceiling, sun visors, left-wall telephone handset, crew door frames & switches."""
    m = Batch()
    m.box("cabfloor", (PX + 9.64) / 2, FLOOR + .005, 0, 9.64 - PX, .010, 2.70, .002)
    m.box("ceiling", (PX + 9.40) / 2, 3.29, 0, 9.40 - PX, .028, 2.66, .006)
    m.box("lamp", 8.55, 3.268, 0, .60, .016, .15, .005, 3)
    # Windscreen header & dark sun visor blinds.
    m.box("cabwall", 9.44, 3.22, 0, .20, .12, 2.46, .018, 4)
    for s in BOTH:
        if s > 0:
            # Rolled sun blind; the other side holds the destination sign.
            m.box("bezel", 9.52, 3.12, s * .90, .012, .14, .68, .004)
        # Crew door interior frame & door control switch panel.
        cd = car["crewDoor"]
        a, b = cd["x"] - cd["w"] / 2 - .03, cd["x"] + cd["w"] / 2 + .03
        for x in (a, b):
            m.box("inox", x, 2.06, s * 1.35, .045, 1.88, .045, .006)
        post = b + .10
        z = s * 1.32
        m.box("cabwall", post, 2.20, z, .14, 1.45, .07, .010, 3)
        for y, k in ((2.58, "cyan"), (2.46, "white"), (2.34, "red")):
            m.rod("inox", (post, y, z - s * .036), (post, y, z - s * .042), .019, 20)
            m.rod(k, (post, y, z - s * .042), (post, y, z - s * .054), .015, 20)
    # Left wall white telephone handset with coiled cord & wiper rotary knob (per 225-0_cab.jpg).
    z_l = -1.32
    m.box("bezel", 8.84, 2.34, z_l + .02, .12, .24, .04, .006, 3)
    m.box("white", 8.84, 2.36, z_l + .055, .055, .19, .042, .014, 5)
    m.tube(
        "white",
        [(8.84 + .008 * cos(t * .85), 2.26 - .12 * sin(t / 90 * pi), z_l + .065 + .04 * sin(t / 90 * pi) + .008 * sin(t * .85)) for t in range(91)],
        .0034,
        6,
    )
    m.box("bezel", 8.96, 2.16, z_l + .018, .09, .10, .035, .005, 3)
    m.rod("rubber", (8.96, 2.16, z_l + .036), (8.96, 2.16, z_l + .056), .014, 18)
    # Rear wall electrical cabinet behind driver (-Z corner).
    m.box("cabwall", PX + .10, 2.18, -1.23, .13, 2.08, .24, .012, 3)
    m.box("bezel", PX + .168, 2.55, -1.23, .010, .44, .19, .004)
    for i in range(4):
        for j in range(3):
            m.box("switch", PX + .176, 2.42 + i * .085, -1.28 + j * .05, .012, .036, .024, .004, 3)
    m.emit("cab_interior")


def build(car):
    with plain():
        desk_and_controls(car)
        driver_seat()
        partition()
        linings(car)
