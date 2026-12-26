"""Platform screen doors. Origin at the platform edge and the centre of the doorway; the track lies towards +z."""
from math import cos

from ug import BOTH, Batch, node
from vertical import pads

OPEN, UNIT = 1.0, 2.1               # half of the clear opening, half of the unit
BACK, FRONT = -.12, -.32            # faces towards the track and the platform
MID = (BACK + FRONT) / 2


def sill(b, pad):
    """Chequer plate between the screen and the edge, hazard tape and warning blocks in front of the opening."""
    b.box("alloy", 0, .0015, -.2, 2 * OPEN, .005, .33, .001)
    for i in range(66):
        for j in range(10):
            x, z = -OPEN + .03 + i * .0297, -.345 + j * .032
            t = .7 if (i + j) % 2 else -.7
            dx, dz = .011 * cos(t), .011 * (.644 if t > 0 else -.644)
            nx, nz = -dz * .32, dx * .32
            low = [(x - dx, .0045, z - dz), (x + nx, .0045, z + nz), (x + dx, .0045, z + dz), (x - nx, .0045, z - nz)]
            high = [(x + (p[0] - x) * .6, .0062, z + (p[2] - z) * .6) for p in low]
            b.join("alloy", low, high)
            b.face("alloy", high)
    for z in (-.39, -.018):
        b.box("nosing", 0, .0012, z, 2 * OPEN, .0024, .036)
        n = 24
        for i in range(n):
            x = -OPEN + (i + .1) * 2 * OPEN / n
            w = OPEN / n
            b.face("yellow", [(x, .0027, z + .018), (x + w, .0027, z + .018), (x + w + .03, .0027, z - .018), (x + .03, .0027, z - .018)])
    pads(pad, -1.05, 1.05, -.8, -.5)


def cap_section(top, drop, x):
    """Sloped cover over the case, falling towards the track."""
    f, k = FRONT - .012, BACK + .012
    return [(x, top - .012, f), (x, top, f + .03), (x, top - drop + .006, k - .008), (x, top - drop, k), (x, top - .06, k), (x, top - .06, f)]


def half_case(b, x0, x1, jamb):
    """Hollow case: the leaf runs inside. jamb is the end with the slot, or None on fixed screens."""
    top = 1.3
    a, c = min(x0, x1), max(x0, x1)
    m, w = (a + c) / 2, c - a
    b.box("psd_white", m, .69, FRONT + .009, w, 1.10, .018, .004)
    b.box("psd_white", m, .69, BACK - .009, w, 1.10, .018, .004)
    for z in (FRONT + .02, BACK - .02):
        b.box("psd_grey", m, .07, z, w, .14, .02, .002)
    b.solid("psd_grey", cap_section(top, .035, a), cap_section(top, .035, c))
    b.box("psd_band", m, 1.19, FRONT - .0015, w, .05, .004, .001)

    for x in (a, c):
        d = 1 if x == a else -1
        slot = jamb is not None and x == x0
        for z in ((FRONT + .034, BACK - .034) if slot else (MID,)):
            b.box("psd_grey", x + d * .015, .65, z, .03, 1.18, .05 if slot else .164, .004)


def half():
    case, floor, pad, trim = Batch(), Batch(), Batch(), Batch()
    sill(floor, pad)
    for s in BOTH:
        half_case(case, s * OPEN, s * UNIT, True)
        # Service locks, joint, number plate and notice plates without lettering, status lamp on the cover.
        for x in (1.12, 1.98):
            for y in (1.09, .24):
                trim.lathe("inox", (s * x, y, FRONT), (0, 0, -1), [(0, .013), (.003, .013), (.004, .011)], 24)
                trim.box("drain", s * x, y, FRONT - .0042, .012, .003, .001)
        trim.box("drain", s * 1.06, .69, FRONT - .0005, .004, 1.08, .002)
        trim.box("white", s * 1.55, .96, FRONT - .002, .56, .2, .004, .0015)
        trim.box("white", s * 1.55, .62, FRONT - .002, .56, .36, .004, .0015)
        trim.box("mask", s * 1.55, 1.292, MID - .03, .18, .012, .07, .003)
        trim.box("lamp_door", s * 1.2, 1.3, MID - .03, .12, .03, .035, .012, 4)
        # Release handle towards the track, and the sensor strip on the jamb.
        trim.box("graphite", s * 1.5, .95, BACK + .002, .2, .12, .006, .002)
        trim.rod("inox", (s * 1.43, .95, BACK + .018), (s * 1.57, .95, BACK + .018), .008, 12)
        for y in (.3, .6, .9):
            trim.rod("mask", (s * (OPEN + .001), y, FRONT + .034), (s * (OPEN - .003), y, FRONT + .034), .011, 18)
    case.emit("psd_case")
    floor.emit("psd_sill")
    pad.emit("tactile_pads")
    trim.emit("psd_trim")
    for s, name in ((-1, "L"), (1, "R")):
        leaf, plate = Batch(), Batch()
        lo, hi, y0, y1 = .012, OPEN + .035, .075, 1.17
        win = (.12, .42, .84, 1.05)
        plate.cut("psd_white", lo, hi, y0, y1, 0, .042, [win])
        for z in (-.0115, .0115):
            plate.cut("rubber", win[0], win[2], win[1], win[3], z, .006, [(win[0] + .012, win[1] + .012, win[2] - .012, win[3] - .012)])
        for z, d in ((-.003, -1), (.003, 1)):
            f = [(win[0], win[1], z), (win[2], win[1], z), (win[2], win[3], z), (win[0], win[3], z)]
            plate.face("glass", f if d > 0 else f[::-1])
        plate.box("rubber", .006, (y0 + y1) / 2, 0, .013, y1 - y0, .034, .005, 3)
        plate.box("psd_grey", (lo + hi) / 2, y0 + .02, 0, hi - lo, .05, .046, .003)
        plate.box("psd_band", (lo + hi) / 2, 1.115, -.0215, hi - lo - .01, .03, .003)
        for x in (.2, .8):
            plate.box("cast", x, y0 - .02, 0, .1, .04, .03, .006)
        leaf.turn(plate, lambda x, y, z, s=s: (x * s, y, MID + z))
        leaf.emit("door_" + name, (s * hi / 2, 0, MID), strokeX=round(s * .97, 4))
    node("socket_door_number", (1.55, .96, FRONT - .005), widthM=.56, heightM=.2)
    node("socket_notice", (1.55, .62, FRONT - .005), widthM=.56, heightM=.36)


def half_filler():
    """Fixed screen between two units. Scale it along x: length = distance between doorways - clearX."""
    b = Batch()
    half_case(b, -.5, .5, None)
    b.emit("psd_filler", stretchX=1.0, clearX=2 * UNIT)


HEAD, TALL = 2.05, 2.6


def windows(b, a, c, cols, rows, z, y0=.3, y1=2.02):
    """White frame with glazed lights, as in the Tozai line screens at Karasuma Oike."""
    t = .05
    w, h = (c - a - t) / cols, (y1 - y0 - t) / rows
    holes = [(a + t + i * w, y0 + t + j * h, a + (i + 1) * w, y0 + (j + 1) * h) for i in range(cols) for j in range(rows)]
    b.cut("psd_white", a, c, y0, y1, z, .05, holes)
    for x0, p, x1, q in holes:
        for d in BOTH:
            f = [(x0, p, z + d * .004), (x1, p, z + d * .004), (x1, q, z + d * .004), (x0, q, z + d * .004)]
            b.face("glass", f if d > 0 else f[::-1])
            b.cut("rubber", x0, x1, p, q, z + d * .009, .008, [(x0 + .01, p + .01, x1 - .01, q - .01)])


def header(b, a, c):
    m, w = (a + c) / 2, c - a
    b.box("psd_white", m, (HEAD + TALL) / 2 + .01, MID - .005, w, TALL - HEAD - .02, .23, .008)
    b.box("graphite", m, HEAD + .012, MID - .005, w, .024, .235, .003)
    b.box("mask", m, 2.33, MID - .122, w - .06, .26, .006, .002)
    b.box("psd_band", m, 2.17, MID - .121, w, .035, .004, .001)
    b.box("psd_grey", m, TALL + .012, MID - .005, w, .024, .25, .004)


def full():
    """Screen 2.6 m high. The leaves run on the track side of the fixed lights."""
    fixed, floor, pad, trim = Batch(), Batch(), Batch(), Batch()
    sill(floor, pad)
    z = FRONT + .035
    header(fixed, -UNIT, UNIT)
    for s in BOTH:
        a, c = sorted((s * (OPEN + .06), s * (UNIT - .05)))
        windows(fixed, a, c, 2, 3, z)
        fixed.box("psd_white", (a + c) / 2, .16, z, c - a, .28, .05, .004)
        fixed.box("psd_grey", (a + c) / 2, .06, z - .003, c - a, .12, .056, .003)
        fixed.box("psd_white", s * (OPEN + .03), HEAD / 2, z + .01, .06, HEAD, .08, .006)
        fixed.box("psd_white", s * (UNIT - .025), HEAD / 2, MID - .005, .05, HEAD, .2, .006)
        for y in (.35, 1.0, 1.65):
            trim.rod("mask", (s * (OPEN + .001), y, z + .02), (s * (OPEN - .003), y, z + .02), .011, 18)
        trim.box("lamp_door", s * (OPEN + .03), 1.9, z - .033, .03, .16, .012, .004)
    trim.box("alloy", 0, .004, -.17, 2 * UNIT - .1, .012, .05, .002)
    fixed.emit("psd_case")
    floor.emit("psd_sill")
    pad.emit("tactile_pads")
    trim.emit("psd_trim")
    for s, name in ((-1, "L"), (1, "R")):
        leaf, plate = Batch(), Batch()
        lo, hi, y0, y1 = .012, OPEN + .035, .02, HEAD - .016
        lights = [(.12, .95, .88, 1.88), (.12, .3, .88, .83)]
        plate.cut("psd_band", lo, hi, y0, y1, 0, .04, lights)
        for x0, p, x1, q in lights:
            for d in BOTH:
                f = [(x0, p, d * .003), (x1, p, d * .003), (x1, q, d * .003), (x0, q, d * .003)]
                plate.face("glass", f if d > 0 else f[::-1])
                plate.cut("rubber", x0, x1, p, q, d * .012, .008, [(x0 + .012, p + .012, x1 - .012, q - .012)])
        plate.box("rubber", .006, (y0 + y1) / 2, 0, .013, y1 - y0, .032, .005, 3)
        plate.box("psd_grey", (lo + hi) / 2, .1, -.0205, hi - lo - .01, .14, .004)
        plate.lathe("white", (.06, 1.2, -.02), (0, 0, -1), [(0, .03), (.002, .03)], 32)
        leaf.turn(plate, lambda x, y, z, s=s: (x * s, y, -.17 + z))
        leaf.emit("door_" + name, (s * hi / 2, 0, -.17), strokeX=round(s * .97, 4))
    node("socket_header", (0, 2.33, MID - .127), widthM=2 * UNIT - .06, heightM=.26)
    node("socket_door_number", (1.55, 2.33, MID - .127), widthM=.3, heightM=.2)


def full_filler():
    b = Batch()
    z = FRONT + .035
    header(b, -.5, .5)
    windows(b, -.5, .5, 1, 3, z)
    b.box("psd_white", 0, .16, z, 1, .28, .05, .004)
    b.box("psd_grey", 0, .06, z - .003, 1, .12, .056, .003)
    b.emit("psd_filler", stretchX=1.0, clearX=2 * UNIT)


MODULES = {"psd-half": half, "psd-half-filler": half_filler, "psd-full": full, "psd-full-filler": full_filler}
