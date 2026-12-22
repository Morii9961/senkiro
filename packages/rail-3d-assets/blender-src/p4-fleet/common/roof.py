"""Roof: walkways, gutter, antennas, air conditioners, pantographs."""
from kit import BOTH, Batch, V, cos, pi, sin


def camber(car, z):
    c = car["body"]["crown"]
    return c["y"] - c["drop"] * (z / c["half"]) ** 2


def walkways(m, car):
    spec = car["roof"]
    for s in BOTH:
        for x in spec.get("hvacBrackets", []):
            m.box("seam", x, 3.566, s * .999, .182, .056, .146, .008, 4)
            m.box("inox", x, 3.589, s * 1.042, .143, .012, .13, .004)
            for d in BOTH:
                m.rod("cast", (x + d * .048, 3.595, s * 1.08), (x + d * .048, 3.612, s * 1.08), .015, 6)
        # Walking strips sit on the roof camber, away from the pantograph feet.
        for x in spec.get("walkways", []):
            def rib(k, u, w, z, h):
                m.solid(k, *[[(a, 3.62 - .09 * b * b + t, s * b) for b, t in
                              ((z - .112, 0), (z + .112, 0), (z + .112, h), (z - .112, h))]
                             for a in (u - w / 2, u + w / 2)])
            rib("seam", x, 1.28, .932, .013)
            for i in range(31):
                rib("roof", x - .60 + i * .04, .019, .932, .018)


def gutter(m, car):
    g = car["roof"].get("gutter")
    if not g:
        return
    for s in BOTH:
        m.box("seam", g["x"], 3.394, s * 1.41, g["length"], .018, .059, .006)
        m.box("inox", g["x"], 3.407, s * 1.433, g["length"], .034, .012, .004)
        for i in range(g["clips"]):
            u = g["first"] + i * .71
            m.box("alloy", u, 3.383, s * 1.423, .048, .039, .032, .005)
            m.rod("cast", (u, 3.38, s * 1.435), (u, 3.38, s * 1.443), .008, 6)


def antenna_fin(m, car, x):
    m.box("graphite", x, 3.622, 0, .531, .042, .354, .018, 4)
    m.box("alloy", x, 3.661, 0, .482, .057, .307, .017, 4)
    for s in BOTH:
        for d in BOTH:
            m.rod("cast", (x + s * .19, 3.686, d * .11), (x + s * .19, 3.702, d * .11), .014, 6)
    m.rod("ivory", (x, 3.68, 0), (x, 3.802, 0), .108, 32, .059)
    m.box("ivory", x, 3.893, 0, .105, .268, .082, .026, 6)
    m.box("ivory", x - .147, 4.029, 0, .399, .081, .084, .031, 8)
    m.box("seam", x - .171, 3.985, 0, .263, .009, .066, .003)
    m.tube("graphite", [(x + .09, 3.688, 0), (x + .27, 3.679, 0), (x + .32, 3.626, 0)], .013)


def antenna_pod(m, car, x):
    m.box("graphite", x, 3.62, 0, .903, .049, .577, .021)
    m.box("ivory", x, 3.683, 0, .872, .132, .548, .061, 8)
    m.box("ivory", x, 3.738, 0, .737, .078, .442, .038, 8)


def conduit(m, car, x, to, clips):
    for s in BOTH:
        m.rod("alloy", (x, 3.602, s * .475), (to, 3.602, s * .475), .016, 16)
        for u in clips:
            m.box("inox", u, 3.606, s * .475, .03, .041, .086, .009)


def antenna_drum(m, car, x, z=0, r=.105, h=.27):
    """Train radio antenna: mounting plate, flange, tapered radome."""
    y = camber(car, z)
    m.box("graphite", x, y + .008, z, r * 3.1, .03, r * 3.1, .012, 3)
    m.lathe("ivory", (x, y + .02, z), (0, 1, 0),
            [(0, r * 1.2), (.02, r * 1.2), (.026, r), (h * .82, r * .94), (h * .94, r * .8), (h, r * .42)], 36)
    for i in range(6):
        a = i * pi / 3
        m.rod("cast", (x + r * 1.1 * cos(a), y + .038, z + r * 1.1 * sin(a)),
              (x + r * 1.1 * cos(a), y + .05, z + r * 1.1 * sin(a)), .009, 6)


def antenna_disc(m, car, x, z=0, r=.19, h=.07):
    """Flat satellite or WiMAX puck."""
    y = camber(car, z)
    m.box("graphite", x, y + .006, z, r * 2.3, .026, r * 2.3, .012, 3)
    m.lathe("ivory", (x, y + .018, z), (0, 1, 0), [(0, r), (h * .5, r), (h * .8, r * .93), (h, r * .74)], 40)


def flare(m, car, x, z=0):
    """Emergency signal flare tube with its lid."""
    y = camber(car, z)
    m.rod("graphite", (x, y - .01, z), (x, y + .03, z), .12, 32)
    m.rod("alloy", (x, y + .03, z), (x, y + .17, z), .075, 32)
    m.rod("red", (x, y + .17, z), (x, y + .188, z), .08, 32, .066)


def vent(m, car, x, z=0, r=.07):
    y = camber(car, z)
    m.lathe("alloy", (x, y - .01, z), (0, 1, 0), [(0, r), (.05, r), (.055, r * 1.5), (.075, r * 1.5), (.095, r * .8)], 28)


FITTINGS = {"antennaFin": antenna_fin, "antennaPod": antenna_pod, "conduit": conduit, "antennaDrum": antenna_drum,
            "antennaDisc": antenna_disc, "flare": flare, "vent": vent}


def ribs(m, car, spec):
    """Longitudinal corrugation pressed into the roof sheet."""
    for i in range(spec["count"]):
        z = -spec["half"] + 2 * spec["half"] * i / (spec["count"] - 1)
        w, h = spec["w"], spec["h"]
        pts = [(z - w / 2, 0), (z - w * .3, h), (z + w * .3, h), (z + w / 2, 0)]
        rows = [[(x, camber(car, b) + t - .001, b) for b, t in pts] for x in (spec["from"], spec["to"])]
        for j in range(3):
            m.face("roof", [rows[0][j], rows[1][j], rows[1][j + 1], rows[0][j + 1]])


def fittings(m, car):
    if car["roof"].get("ribs"):
        ribs(m, car, car["roof"]["ribs"])
    for f in car["roof"].get("fittings", []):
        opts = {k: v for k, v in f.items() if k not in ("type", "x")}
        for x in f["x"]:
            FITTINGS[f["type"]](m, car, x, **opts)


def hvac_arched(car, spec):
    """Twin-fan unit whose underside follows the roof camber."""
    m = Batch()
    half, cx = spec["length"] / 2, spec["x"]
    profile = [(3.53, 1), (3.79, 1), (3.837, .97), (3.864, .924), (3.87, .86),
               (3.87, -.86), (3.864, -.924), (3.837, -.97), (3.79, -1), (3.53, -1)]
    profile.extend((3.619 - .089 * (i / 16) ** 2, i / 16) for i in range(-15, 16))
    m.solid("alloy", *[[(x, y, z) for y, z in profile] for x in (cx - half, cx + half)])
    for s in BOTH:
        for x in spec["grilles"]:
            m.box("graphite", x, 3.691, s * 1.001, 1.265, .153, .006)
            for i in range(31):
                m.box("roof", x - .6 + i * .04, 3.691, s * 1.007, .014, .155, .012, .003)
        m.box("roof", cx, 3.873, s * .42, 1.472, .007, .815, .003)
        for z in (-.422, .422):
            fan(m, "roof", cx + s * 1.449, 3.869, z, .377)
    m.emit(spec["node"])


def fan(m, k, x, y, z, r, n=23):
    m.rod("graphite", (x, y, z), (x, y + .004, z), r, 64)
    pitch = 2 * r / (n + .5)
    if n == 23 and abs(r - .377) < 1e-9:
        pitch = .032
    for i in range(n):
        dz = (i - n // 2) * pitch
        h = (r ** 2 - dz * dz) ** .5
        m.rod(k, (x - h, y + .01, z + dz), (x + h, y + .01, z + dz), .006)
    m.rod("alloy", (x, y + .004, z), (x, y + .02, z), .082 * r / .377, 32)


def panto_twin(car, spec):
    m = Batch()
    for s in BOTH:
        for x in (5.8, 7.6):
            for i in range(6):
                m.rod("ivory", (x, 3.58 + i * .038, s * .511), (x, 3.607 + i * .038, s * .511),
                      .09 if i % 2 else .062)
        m.rod("cast", (5.655, 3.822, s * .511), (7.74, 3.822, s * .511), .049)
        m.rod("cast", (7.452, 3.821, s * .49), (6.18, 4.452, s * .065), .049)
        m.rod("cast", (6.18, 4.452, s * .065), (7.34, 5.047, s * .17), .031)
        m.rod("cast", (6.78, 4.155, s * .265), (6.78, 4.155, s * .459), .045, 24)
        m.rod("inox", (5.88, 3.831, s * .511), (6.78, 4.155, s * .423), .024, 20)
        m.rod("graphite", (7.19, 5.145, s * .704), (7.49, 5.145, s * .704), .021)
        m.box("graphite", 7.34 + s * .15, 5.155, 0, .065, .05, 1.493, .011)
        for x in (7.19, 7.49):
            m.tube("copper", [(x, 5.151, s * .7), (x, 5.131, s * .844), (x, 5.062, s * .959), (x, 4.982, s * 1.012)], .016)
    for x, y, z in ((7.45, 3.824, .564), (6.18, 4.452, .149), (7.34, 5.052, .483)):
        m.rod("cast", (x, y, -z), (x, y, z), .061, 24)
    for x in (7.19, 7.49):
        m.rod("alloy", (7.34, 5.05, 0), (x, 5.142, 0), .024)
    m.emit("pantograph_main", (6.7, 3.58, 0))


HVAC = {"arched": hvac_arched}
PANTO = {"twin": panto_twin}


def equipment(car):
    for spec in car["hvac"]:
        HVAC[spec["type"]](car, spec)
    if car.get("pantograph"):
        PANTO[car["pantograph"]["type"]](car, car["pantograph"])


__all__ = ["V", "camber", "equipment", "fittings", "gutter", "walkways"]
