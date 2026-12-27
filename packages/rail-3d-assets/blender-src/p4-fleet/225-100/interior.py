"""JR West 225-100 saloon extras: round toilet module and wheelchair space, priority covers, box signs, car number."""
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, plain, rounded, sin, taper

FLOOR = 1.12
WALL = 1.365


def head_covers(car):
    """Deep head covers of artificial leather, one per seat; those of the priority seats have a green top."""
    seat, m = car["saloon"]["seat"], Batch()
    mid = (seat["width"] - 2 * seat["edge"] - seat["middle"]) / 2
    # Down the front of the back rest, over the top and down the rear: (along the seat, height above the floor).
    path = [(-.266, .715), (-.292, .80), (-.317, .885), (-.323, .950), (-.338, .994), (-.364, 1.008), (-.396, .996), (-.414, .950), (-.414, .885), (-.394, .80), (-.380, .74)]
    for row in car["saloon"]["rows"]:
        for s, side in SIDES:
            if side not in row.get("sides", "LR"):
                continue
            for k in (0, 1):
                z = s * (WALL - seat["wallGap"] - seat["edge"] - mid / 2 - k * (mid + seat["middle"]))
                x, w, d = row["x"], seat["rest"]["cover"] / 2, row["dir"]
                for mat, part in (("headcloth", path),) if side not in row.get("priority", "") else (("headcloth", path[:3]), ("headgreen", path[2:-2]), ("headcloth", path[-3:])):
                    rows = [[(x + d * u, FLOOR + y, z + e * w) for u, y in part] for e in BOTH]
                    m.strip(mat, *(rows if d > 0 else rows[::-1]))
    m.emit("saloon_head_covers")


def toilet_and_wheelchair(car):
    """Accessible round toilet module at the rear L end and the wheelchair space facing it."""
    mod = Batch()
    door = Batch()
    inside = Batch()
    # Placed at rear L end: x in [-9.62, -7.80], z in [-1.36, -0.32] (clears audit aisle z = -0.28..+0.34).
    x0, x1 = -9.62, -7.80
    z_wall = -1.352
    z_aisle = -.32
    y0, y1 = FLOOR, 3.24
    # Rear wall & curved front/aisle quadrant forming the cylindrical toilet enclosure.
    # Straight back along x0, straight inner wall along z_aisle from x0 to cx, then quarter-circle curve to the wall.
    cx, cz = -8.83, -1.352
    rad = 1.03  # meets z_aisle = -0.33 and x1 = -7.80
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
    mod.plate((-9.22, FLOOR + 1.48, z_aisle + .008), (1, 0, 0), .38, .19, [0, 512, 1024, 512], UP, 2, "labels")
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
        ws.tube("handrail", rounded([(-9.35, FLOOR + dy, zr), (-9.35, FLOOR + dy, zr - .07), (-7.92, FLOOR + dy, zr - .07), (-7.92, FLOOR + dy, zr)], .04, 5), .015, 14)
    # Padded backrest leaning strip on R wall.
    ws.box("moquette_pattern", -8.68, FLOOR + .90, zr - .03, 1.10, .24, .048, .014, 4)
    # Floor wheelchair pictogram decal.
    ws.plate((-8.68, FLOOR + .004, .82), (1, 0, 0), .52, .52, [1024, 672, 512, 512], (0, 0, 1), 4, "decals")
    ws.emit("saloon_wheelchair_space")


def free_space_and_plates(car):
    """Wheelchair space at the rear L end of cars without a toilet, car number over the cab wall."""
    m = Batch()
    if not car.get("toilet"):
        zl = -(WALL - .02)
        for dy in (.78, 1.02):
            m.tube("handrail", rounded([(-9.35, FLOOR + dy, zl), (-9.35, FLOOR + dy, zl + .07), (-7.92, FLOOR + dy, zl + .07), (-7.92, FLOOR + dy, zl)], .04, 5), .015, 14)
        m.box("moquette_pattern", -8.68, FLOOR + .90, zl + .03, 1.10, .24, .048, .014, 4)
        m.plate((-8.68, FLOOR + .004, -.82), (1, 0, 0), .52, .52, [1024, 672, 512, 512], (0, 0, -1), 4, "decals")
    # Car number above the cab partition; the end walls carry theirs in car["saloon"]["endDoors"].
    if car.get("nose"):
        m.plate((7.905, 3.16, 0), (0, 0, 1), .52, .0975, [1024, 192 * car["plate"], 1024, 192], UP, 2, "labels")
    if m.faces:
        m.emit("saloon_extras")


def door_guards(car):
    """Fire extinguisher box signs on the seat boxes beside the first doorway."""
    m = Batch()
    x = 1.71 - car["saloon"]["screen"]["at"] - car["saloon"]["screen"]["t"] - .0115
    z = -(WALL - .45)
    for dz in (-.19, .19):
        m.box("alloy", x - .002, FLOOR + .205, z + dz, .006, .045, .10, .002)
        m.box("seam_dark", x - .006, FLOOR + .200, z + dz, .002, .014, .07, .001)
    m.box("frit", x - .001, FLOOR + .215, z, .003, .022, .085, .008)
    m.box("red", x - .001, FLOOR + .11, z, .003, .085, .085, .001)
    m.plate((x - .0030, FLOOR + .11, z), (0, 0, 1), .078, .078, [896, 1024, 256, 256], k="labels")
    m.emit("saloon_seat_box_signs")


def build(car):
    with plain():
        head_covers(car)
        door_guards(car)
        if car.get("toilet"):
            with taper(car["body"]["taper"]):
                toilet_and_wheelchair(car)
        free_space_and_plates(car)
