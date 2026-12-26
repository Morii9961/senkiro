"""JR West 225-100 saloon extras:
- Folded door-side auxiliary seats (補助シート) on the backs of fixed door-end seats
- Ceiling-hung dual WEST Vision LCD housings (saloon_lcd_left, saloon_lcd_right)
- Accessible cylindrical toilet module + opposing wheelchair space & attendant seat (lead-rear)
- Wheelchair free space, priority seat stickers and car-end number plates on every car.
"""
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, plain, rounded, sin

FLOOR = 1.12
WALL = 1.365

CAR_PLATE_INDEX = {
    "lead": 0,
    "lead-rear": 1,
    "mid": 2,
    "mid-panto-1": 3,
    "mid-panto-2": 4,
}


def aux_seats(car):
    """Folded jump seats (補助シート) mounted on the door-facing back of fixed door-side seats.

    Backboard face sits ~0.46 m behind seat row x in direction -dir, facing the doorway.
    """
    m = Batch()
    rows = car["saloon"]["rows"]
    for row in rows:
        if not row.get("board"):
            continue
        x0 = row["x"]
        d = -row["dir"]  # points towards the doorway
        # Backboard outer face is at x_face (~0.49 m from row center along d).
        bx = x0 + d * .492
        for s, side in SIDES:
            if side not in row.get("sides", "LR"):
                continue
            z0 = s * (WALL - .04)
            z1 = s * (WALL - .84)
            zc = (z0 + z1) / 2
            w = abs(z0 - z1)
            # Folded cushion hinged vertically against the backboard (stowed position).
            m.box("seat_arm", bx + d * .022, FLOOR + .44, zc, .042, .42, w + .04, .010, 3)
            m.box("moquette_pattern", bx + d * .058, FLOOR + .44, zc, .052, .38, w - .04, .018, 4)
            m.box("moquette_plain", bx + d * .048, FLOOR + .74, zc, .036, .16, w - .04, .014, 4)
            # Pivot hinge blocks on both ends.
            for ze in (z0 - s * .03, z1 + s * .03):
                m.rod("cast", (bx + d * .030, FLOOR + .30, ze - s * .02), (bx + d * .030, FLOOR + .30, ze + s * .02), .016, 14)
            # Prominent yellow vertical grab rail beside doorway (per Moha224-156_Inside.jpg).
            za = s * (WALL - .92)
            m.tube(
                "handrail",
                rounded([(bx + d * .04, FLOOR + .26, za), (bx + d * .08, FLOOR + .26, za), (bx + d * .08, FLOOR + 1.18, za), (bx + d * .02, FLOOR + 1.18, za)], .035, 6),
                .016,
                14,
            )
            # Auxiliary seat notice plate on upper backboard face.
            m.plate((bx + d * .018, FLOOR + .86, zc), (0, 0, -d), .24, .11, [0, 1024, 512, 256], UP, 2, "labels")
    if m.faces:
        m.emit("saloon_aux_seats")


def ceiling_lcds(car):
    """Ceiling-hung dual WEST Vision LCDs centered above the aisle (bottom at Y=2.975, clearing audit Y=2.95)."""
    mounts = Batch()
    left_scr = Batch()
    right_scr = Batch()
    # Mounted in pairs at the midpoints between doors (x = -3.125 and +3.125), double-sided facing both +X and -X.
    # Screen height 0.195 m x width 0.346 m (16:9), bottom Y = 2.975 m (1.855 m headroom above floor).
    sw, sh = .346, .195
    cy = 3.095  # screen center Y -> bottom bezel ~2.972, top bezel ~3.218
    ceil_y = 3.31
    for x in (-3.125, 3.125):
        # Twin housing body & ceiling suspension struts.
        mounts.box("ivory", x, cy, 0, .076, sh + .046, sw * 2 + .072, .012, 4)
        mounts.box("bezel", x, cy, 0, .080, sh + .030, sw * 2 + .052, .008, 3)
        for z in (-.26, .26):
            mounts.rod("alloy", (x, cy + sh / 2 + .02, z), (x, ceil_y + .01, z), .016, 16)
        # Double-sided screens facing +X (passengers looking towards -X) and -X (looking towards +X).
        for face_dir in BOTH:
            right_vec = V((0, 0, -face_dir))
            # Left screen from viewer's perspective = ad (lcd_ad); right screen = info (lcd_info).
            for side_sign, batch, mat in ((-1, left_scr, "lcd_ad"), (1, right_scr, "lcd_info")):
                c = V((x + face_dir * .042, cy, 0)) + right_vec * (side_sign * (sw / 2 + .012))
                batch.panel(mat, c, right_vec, UP, sw, sh)
    mounts.emit("saloon_lcd_mounts")
    left_scr.emit("saloon_lcd_left")
    right_scr.emit("saloon_lcd_right")


def toilet_and_wheelchair(car):
    """Accessible cylindrical toilet module on lead-rear L side, plus opposing wheelchair space & attendant seat."""
    mod = Batch()
    door = Batch()
    inside = Batch()
    # Placed at rear L end: x in [-9.62, -7.12], z in [-1.36, -0.32] (clears audit aisle z = -0.28..+0.34).
    x0, x1 = -9.62, -7.12
    z_wall = -1.36
    z_aisle = -.32
    y0, y1 = FLOOR, 3.24
    # Rear wall & curved front/aisle quadrant forming the cylindrical toilet enclosure.
    # Straight back along x0, straight inner wall along z_aisle from x0 to -8.15, then quarter-circle curve to (x1, -1.36).
    cx, cz = -8.15, -1.36
    rad = 1.03  # meets z_aisle = -0.33 and x1 = -7.12
    arc = [(cx + rad * sin(t), cz + rad * cos(t)) for t in (i * pi / 2 / 24 for i in range(25))]
    outer = [(x0, z_wall), (x0, z_aisle), *arc, (x1, z_wall)]
    inner = [(x0 + .05, z_wall + .05), (x0 + .05, z_aisle - .05)] + [
        (cx + (rad - .05) * sin(t), cz + (rad - .05) * cos(t)) for t in (i * pi / 2 / 24 for i in range(25))
    ] + [(x1 - .05, z_wall + .05)]

    # Split outer/inner around doorway (arc indices 6..18 -> ~0.95 m wide curved doorway facing aisle/door).
    # Solid lower/upper wall strips and wall segments flanking the doorway.
    def wall_ring(pts, ya, yb, mat):
        r0 = [(x, ya, z) for x, z in pts]
        r1 = [(x, yb, z) for x, z in pts]
        mod.strip(mat, r0, r1)

    # Full height wall from x0 to doorway start (indices 0..8) and doorway end to x1 (indices 19..end).
    wall_ring(outer[:9], y0, y1, "toilet_wall")
    wall_ring(inner[:9][::-1], y0, y1, "ivory")
    wall_ring(outer[19:], y0, y1, "toilet_wall")
    wall_ring(inner[19:][::-1], y0, y1, "ivory")
    # Header above doorway (indices 8..20, y = 2.98..y1).
    wall_ring(outer[8:20], 2.98, y1, "toilet_wall")
    wall_ring(inner[8:20][::-1], 2.98, y1, "ivory")
    # Roof cap & floor slab of toilet.
    mod.face("toilet_wall", [(x, y1, z) for x, z in outer])
    inside.face("cabfloor", [(x, y0 + .004, z) for x, z in inner])
    # Dark skirting around base.
    wall_ring(outer[:9], y0, y0 + .09, "skirting")
    wall_ring(outer[19:], y0, y0 + .09, "skirting")

    # Doorway frame posts & yellow exterior push button box + toilet sign.
    for idx in (8, 19):
        px, pz = outer[idx]
        mod.rod("inox", (px, y0, pz), (px, 2.98, pz), .022, 16)
    # Exterior push-button panel beside doorway (index 7).
    bx, bz = outer[7]
    mod.box("handrail", bx, FLOOR + 1.02, bz + .025, .10, .24, .035, .006, 3)
    mod.rod("white", (bx, FLOOR + 1.06, bz + .042), (bx, FLOOR + 1.06, bz + .052), .024, 18)
    mod.rod("red", (bx, FLOOR + .96, bz + .042), (bx, FLOOR + .96, bz + .052), .020, 18)
    # Toilet pictogram plate on the straight aisle wall.
    mod.plate((-8.85, FLOOR + 1.48, z_aisle + .008), (1, 0, 0), .38, .19, [0, 512, 1024, 512], UP, 2, "labels")
    mod.emit("toilet_module")

    # Curved sliding toilet door (indices 8..19, y0+0.01..2.97).
    d_arc_out = [(cx + (rad - .022) * sin(t), cz + (rad - .022) * cos(t)) for t in (i * pi / 2 / 24 for i in range(6, 19))]
    d_arc_in = [(cx + (rad - .046) * sin(t), cz + (rad - .046) * cos(t)) for t in (i * pi / 2 / 24 for i in range(6, 19))]
    door.strip("alloy", [(x, y0 + .01, z) for x, z in d_arc_out], [(x, 2.97, z) for x, z in d_arc_out])
    door.strip("ivory", [(x, y0 + .01, z) for x, z in d_arc_in[::-1]], [(x, 2.97, z) for x, z in d_arc_in[::-1]])
    door.strip("alloy", [(x, 2.97, z) for x, z in d_arc_out], [(x, 2.97, z) for x, z in d_arc_in])
    door.emit("toilet_door", (d_arc_out[0][0], y0, d_arc_out[0][1]), slideX=-.72)

    # Interior toilet fittings: stainless steel bowl, cistern wall, grab bars, washbasin & mirror.
    inside.lathe("inox", (-9.05, y0, -.92), (0, 1, 0), [(0, .15), (.18, .16), (.38, .21), (.42, .22)], 28)
    inside.box("white", -9.05, y0 + .43, -.92, .44, .035, .36, .016, 4)
    inside.box("ivory", -9.45, y0 + .68, -.92, .16, .66, .44, .012, 3)
    inside.tube("handrail", rounded([(-9.36, y0 + .72, -.68), (-8.80, y0 + .72, -.68), (-8.80, y0 + .58, -.68)], .04, 6), .016, 12)
    inside.box("ivory", -8.90, y0 + .78, -1.24, .54, .18, .26, .02, 4)
    inside.box("inox", -8.90, y0 + 1.38, -1.30, .44, .68, .014, .004)
    inside.emit("toilet_interior")

    # Opposing R-side wheelchair space + single folding attendant seat (x = -9.45..-7.25, z > 0).
    ws = Batch()
    zr = WALL - .02
    # Dual horizontal yellow handrails along the R wall.
    for dy in (.78, 1.02):
        ws.tube("handrail", rounded([(-9.35, FLOOR + dy, zr), (-9.35, FLOOR + dy, zr - .07), (-7.45, FLOOR + dy, zr - .07), (-7.45, FLOOR + dy, zr)], .04, 5), .015, 14)
    # Padded backrest leaning strip on R wall.
    ws.box("moquette_priority", -8.55, FLOOR + .90, zr - .03, 1.25, .24, .048, .014, 4)
    # Floor wheelchair pictogram decal.
    ws.plate((-8.40, FLOOR + .004, .82), (1, 0, 0), .52, .52, [1024, 672, 512, 512], (0, 0, 1), 4, "decals")
    # Single folding attendant seat at x = -7.45, z = +1.06.
    ws.box("seat_arm", -7.45, FLOOR + .44, 1.06, .34, .05, .38, .014, 3)
    ws.box("moquette_priority", -7.45, FLOOR + .48, 1.06, .32, .06, .36, .018, 4)
    ws.box("moquette_priority", -7.30, FLOOR + .74, 1.06, .06, .42, .36, .018, 4)
    ws.emit("saloon_wheelchair_space")


def free_space_and_plates(car):
    """Wheelchair space at rear L end (for non-toilet cars), priority stickers and car-end plates."""
    m = Batch()
    if not car.get("toilet"):
        zl = -(WALL - .02)
        for dy in (.78, 1.02):
            m.tube("handrail", rounded([(-9.35, FLOOR + dy, zl), (-9.35, FLOOR + dy, zl + .07), (-7.45, FLOOR + dy, zl + .07), (-7.45, FLOOR + dy, zl)], .04, 5), .015, 14)
        m.box("moquette_priority", -8.55, FLOOR + .90, zl + .03, 1.25, .24, .048, .014, 4)
        m.plate((-8.40, FLOOR + .004, -.82), (1, 0, 0), .52, .52, [1024, 672, 512, 512], (0, 0, -1), 4, "decals")
    # Priority seat interior sticker above rear priority window (R side on all cars, plus L side on front end of mid).
    m.plate((-8.42, 2.94, WALL - .004), (-1, 0, 0), .44, .11, [0, 0, 1024, 256], UP, 2, "labels")
    # Car-end interior number plates (from labels atlas [1024, 192*idx, 1024, 192]).
    idx = CAR_PLATE_INDEX.get(car["key"], 0)
    rect = [1024, 192 * idx, 1024, 192]
    m.plate((-9.635, 3.16, 0), (0, 0, -1), .52, .098, rect, UP, 2, "labels")
    if not car.get("nose"):
        m.plate((9.635, 3.16, 0), (0, 0, 1), .52, .098, rect, UP, 2, "labels")
    else:
        m.plate((7.515, 3.14, 0), (0, 0, 1), .52, .098, rect, UP, 2, "labels")
    m.emit("saloon_extras")


def build(car):
    with plain():
        aux_seats(car)
        ceiling_lcds(car)
        if car.get("toilet"):
            toilet_and_wheelchair(car)
        free_space_and_plates(car)
