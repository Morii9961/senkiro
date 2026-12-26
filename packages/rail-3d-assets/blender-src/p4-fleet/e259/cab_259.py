"""Raised E259 driving cab. No photograph of it was found: the layout is inferred from the published description.

Two flat displays stand in a wrap-round desk, a single master controller is worked with the left hand, the driver sits
left of the centre line above the through passage. Coordinates are glTF metres, the driver looks towards +X.
"""
from kit import BOTH, Batch, V, cos, outline, pi, plain, rounded, sin

FLOOR = 2.62
SEAT = (9.12, -.30)
DESK = 3.18


def desk(car):
    m = Batch()
    # Work top in three facets round the driver, closed towards the nose.
    front = [(9.72, -.98), (9.72, -.62), (9.80, -.50), (9.80, .02), (9.72, .14), (9.72, .92)]
    back = [(10.05, -.98), (10.22, -.62), (10.30, -.50), (10.30, .02), (10.22, .30), (10.05, .92)]
    plan = front + back[::-1]
    m.solid("desk_top", *[[(x, y, z) for x, z in plan[::-1]] for y in (DESK + .020, DESK - .020)][::1])
    m.solid("desk", *[[(x + .03, y, z * .97) for x, z in plan[::-1]] for y in (DESK - .020, DESK - .16)][::1])
    for z in (-.88, .10, .80):
        m.box("desk", 9.98, (FLOOR + DESK - .16) / 2, z, .40, DESK - .16 - FLOOR, .10, .012, 3)
    m.box("graphite", 10.08, FLOOR + .10, -.30, .30, .030, .62, .006, 3, .30)
    m.box("rubber", 10.04, FLOOR + .105, -.44, .15, .020, .09, .004, 2, .45)
    # Instrument hood with both displays, tilted 30 degrees.
    tilt = pi / 6
    up, n, right = V((sin(tilt), cos(tilt), 0)), V((-cos(tilt), sin(tilt), 0)), V((0, 0, 1))
    view = {v["node"]: v for v in car["audit"]["screens"]}
    mid = V((view["cab_mfd_left"]["center"][0], view["cab_mfd_left"]["center"][1], -.30))
    face = [mid - n * .012 + right * a + up * b for a, b in outline(.78, .235, .020, 5)]
    rear = [p - n * .10 for p in face]
    m.join("bezel", rear, face)
    m.face("bezel", face)
    m.face("bezel", rear[::-1])
    lip = [mid + up * .128 + n * q + right * a for q, a in ((-.10, -.41), (-.10, .41), (.035, .40), (.035, -.40))]
    m.solid("bezel", [p + up * .012 for p in lip][::-1], [p for p in lip][::-1])
    for v in view.values():
        c = V(v["center"])
        rows = [[c - n * d + right * a + up * b for a, b in outline(v["w"] + g, v["h"] + g, r, 4)] for d, g, r in ((.012, .034, .010), (.0015, .030, .008), (.0015, .010, .001), (.004, .008, .001))]
        for a, b in zip(rows, rows[1:]):
            m.join("bezel", a, b)
        scr = Batch()
        scr.panel("speed" if v["node"].endswith("left") else "monitor", c - n * .002, right, up, v["w"] + .004, v["h"] + .004)
        scr.emit(v["node"])
    # Lamp row under the displays, push buttons, radio handset, time table light.
    for i in range(9):
        c = mid - up * .098 + right * (-.32 + i * .08) - n * .010
        k = ("cyan", "seam", "amber", "seam", "red", "seam", "cyan", "seam", "seam")[i]
        a = [c + right * u + up * v for u, v in outline(.050, .018, .003, 2)]
        m.join(k, a, [p + n * .005 for p in a])
        m.face(k, [p + n * .005 for p in a])
    for i, k in enumerate(("red", "seam", "seam", "amber")):
        m.rod("bezel", (9.86, DESK + .02, .12 + i * .06), (9.86, DESK + .032, .12 + i * .06), .020, 18)
        m.rod(k, (9.86, DESK + .032, .12 + i * .06), (9.86, DESK + .044, .12 + i * .06), .014, 18)
    m.box("bezel", 9.98, DESK + .050, .46, .20, .06, .16, .010, 3)
    m.box("bezel", 9.97, DESK + .095, .46, .19, .034, .050, .012, 4)
    m.box("white", 9.90, DESK + .055, -.80, .012, .17, .24, .003, 2, -.35)
    m.box("bezel", 9.83, DESK + .024, -.62, .22, .012, .16, .006, 3)
    m.emit("cab_partition_desk_seat")
    # Single T-shaped master controller for the left hand.
    at = (9.83, DESK + .030, -.62)
    c = Batch()
    c.box("bezel", at[0], at[1] + .010, at[2], .10, .030, .07, .012, 4)
    c.box("inox", at[0] - .012, at[1] + .080, at[2], .026, .13, .030, .006, 3, .16)
    c.rod("rubber", (at[0] - .024, at[1] + .150, at[2] - .070), (at[0] - .024, at[1] + .150, at[2] + .070), .019, 22)
    c.emit("cab_master_controller", at, axis="Z")
    r = Batch()
    at = (9.87, DESK + .020, .04)
    r.lathe("bezel", at, (0, 1, 0), [(0, .028), (.014, .028), (.018, .022)], 24)
    r.box("inox", at[0] - .012, at[1] + .038, at[2], .016, .045, .014, .004, 3)
    r.emit("cab_reverser", at, axis="Y")


def seat():
    x, z = SEAT
    m = Batch()
    m.box("cast", x, FLOOR + .02, z, .40, .04, .38, .010, 3)
    m.rod("graphite", (x, FLOOR + .03, z), (x, FLOOR + .28, z), .055, 28)
    m.box("graphite", x, FLOOR + .30, z, .38, .04, .38, .010, 3)
    m.box("cabseat", x + .02, FLOOR + .375, z, .47, .11, .46, .045, 6, .04)
    m.box("cabseat", x - .235, FLOOR + .66, z, .10, .50, .45, .045, 6, .16)
    m.box("bezel", x - .292, FLOOR + .65, z, .024, .46, .42, .010, 3, .16)
    m.box("cabseat", x - .295, FLOOR + .97, z, .08, .15, .27, .035, 6, .16)
    for s in BOTH:
        m.box("bezel", x - .02, FLOOR + .52, z + s * .25, .32, .040, .045, .012, 4)
    m.emit("cab_seat")


def room(car):
    """Floor, side walls up to the window sills, rear wall with a door, crew room below, ladder."""
    m = Batch()
    m.box("cabfloor", 9.10, FLOOR - .02, 0, 1.70, .040, 2.52, .004)
    m.box("cabwall", 8.27, 3.10, 0, .030, .96, 2.30, .004)
    m.solid("cabwall", *[[(x, y, z) for y, z in ((3.56, -1.00), (3.56, 1.00), (3.90, .78), (3.93, .40), (3.93, -.40), (3.90, -.78))] for x in (8.255, 8.285)])
    m.box("deck_wall", 8.29, 3.18, .42, .020, 1.06, .56, .006, 3)
    m.rod("inox", (8.31, 3.12, .22), (8.34, 3.12, .22), .016, 16)
    for s in BOTH:
        # Shoulder-high side lining, with a shelf that follows the sill.
        m.box("cabwall", 9.00, 2.88, s * 1.235, 1.45, .52, .030, .004)
        m.box("bezel", 9.00, 3.145, s * 1.16, 1.45, .020, .18, .006, 3)
    m.box("lamp", 8.62, 3.935, 0, .30, .012, .12, .004, 3)
    # Lower deck: wall between passengers and crew room, end wall of the crew room, its ceiling.
    for x in (7.735, 8.93):
        for a, b, c, d in ((-1.335, -.35, 1.14, 3.20), (.35, 1.335, 1.14, 3.20), (-.35, .35, 3.02, 3.20)) if x < 8 else ((-1.33, 1.33, 1.14, 2.60),):
            m.box("deck_wall", x, (c + d) / 2, (a + b) / 2, .030, d - c, b - a, .003)
    m.box("deck_floor", 8.34, 1.136, 0, 1.18, .010, 2.60, 0)
    m.box("deck_ceiling", 8.02, 3.205, 0, .56, .020, 2.50, .004)
    m.box("lamp", 8.02, 3.192, 0, .30, .010, .10, .003)
    for z in (.62, 1.00):
        m.box("alloy", 8.86, 1.95, z, .050, 1.60, .030, .006, 3)
    for i in range(6):
        m.rod("inox", (8.84, 1.35 + i * .24, .62), (8.84, 1.35 + i * .24, 1.00), .014, 14)
    m.emit("cab_interior")
    door = Batch()
    door.box("deck_wall", 7.735, 2.08, 0, .026, 1.87, .685, .004)
    door.box("cab_glass", 7.735, 2.52, 0, .030, .58, .36, .020, 4)
    door.box("inox", 7.716, 2.02, -.27, .014, .15, .040, .005, 3)
    door.emit("cab_sliding_door", (7.735, 1.14, 0), slideZ=.70)


def build(car):
    with plain():
        desk(car)
        seat()
        room(car)
