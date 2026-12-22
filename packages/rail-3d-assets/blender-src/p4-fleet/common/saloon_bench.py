"""Longitudinal seating as accepted for E235-000 R2: flat end screens, wire racks, triangle straps."""
from kit import BOTH, UP, Batch


def build(car):
    spec = car["saloon"]
    seat, rack, strap, ceiling = Batch(), Batch(), Batch(), Batch()
    for s in BOTH:
        for x, count in spec["bays"]:
            w = count * .46
            seat.box("alloy", x, 1.362, s * 1.169, w, .279, .37, .048)
            seat.box("graphite", x, 1.27, s * 1.244, w - .09, .19, .202, .032)
            for j in range(count):
                u = x - w / 2 + .23 + .46 * j
                seat.box("pad", u, 1.515, s * 1.071, .457, .118, .521, .053, 5)
                seat.box("moquette", u, 1.754, s * 1.294, .457, .394, .118, .052, 5)
                seat.box("strap", u, 1.575, s * .919, .013, .002, .11)
            for d in BOTH:
                u = x + d * (w / 2 + .022)
                seat.box("ivory", u, 1.636, s * 1.085, .042, .851, .521, .02, 4)
                seat.box("strap", u, 2.056, s * 1.085, .045, .031, .491, .013)
                seat.tube("inox", [(u, y, s * z) for y, z in
                                   [(1.61, .841), (1.98, .823), (2.08, .804), (2.18, .739), (2.24, .721),
                                    (2.71, .721), (2.77, .739), (2.83, .804), (3.23, .804)]], .017)
            for j in range(2, count, 3):
                u = x - w / 2 + .46 * j
                seat.tube("inox", [(u, y, s * z) for y, z in
                                   [(1.56, .864), (1.749, .802), (1.82, .779), (2.64, .779), (2.74, .823),
                                    (2.81, .90), (2.901, .91)]], .016)
            for j in range(9):
                z = s * (.848 + .058 * j)
                rack.rod("inox", (x - w / 2, 2.942, z), (x + w / 2, 2.942, z), .009)
            for u in (x - w / 2, x, x + w / 2):
                rack.tube("alloy", [(u, 3.1, s * 1.363), (u, 2.935, s * 1.313), (u, 2.925, s * .831), (u, 3.31, s * .831)], .017)
                rack.rod("inox", (u, 2.935, s * .847), (u, 2.96, s * .693), .015)
            rack.rod("inox", (x - w / 2, 2.96, s * .693), (x + w / 2, 2.96, s * .693), .017)
            for j in range(count + 3):
                u = x - w / 2 + w * (j + .5) / (count + 3)
                y = 2.731 if j % 3 else 2.68
                strap.box("strap", u, (2.96 + y) / 2, s * .693, .035, 2.96 - y, .009, .003)
                strap.rod("graphite", (u - .023, 2.96, s * .693), (u + .023, 2.96, s * .693), .023)
                path = [(u + du, y + dy, s * .693) for du, dy in
                        [(0, 0), (-.013, -.009), (-.061, -.121), (-.057, -.134), (-.047, -.137),
                         (.047, -.137), (.057, -.134), (.061, -.121), (.013, -.009), (0, 0)]]
                strap.tube("strap", path, .011, 8)
                strap.box("alloy", u, y + .019, s * .693, .04, .019, .014, .004)
        c = spec["ceiling"]
        for j in range(c["count"]):
            x = c["first"] + j * c["pitch"]
            ceiling.box("alloy", x, 3.267, s * .56, c["pitch"] - .016, .093, .212, .014)
            ceiling.box("lamp", x, 3.209, s * .56, c["pitch"] - .06, .024, .146, .011)
            ceiling.box("ivory", x, 3.257, s * .956, c["pitch"] - .01, .11, .426, .015)
            for i in range(5):
                ceiling.box("cast", x, 3.201, s * (.868 + i * .041), 1.832, .005, .013)
    for x in spec["banners"]:
        ceiling.box("inox", x, 3.144, 0, .027, .342, .75, .009)
        for d in BOTH:
            ceiling.panel("print", (x + d * .014, 3.118, 0), (0, 0, -d), UP, .728, .27)
    seat.emit("saloon_benches")
    rack.emit("luggage_racks")
    strap.emit("tsurikawa")
    ceiling.emit("saloon_ceiling")
