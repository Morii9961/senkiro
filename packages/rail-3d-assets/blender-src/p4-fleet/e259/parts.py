"""JR East E259 series hooks: nose with the raised cab, driving cab, end details between the cars."""
import cab_259
import front
from kit import BOTH, SIDES, Batch, rounded


def body_extra(car, m, windows):
    """Access lids in the lower side, lifting marks and car-end dampers."""
    ends = [-1] if car.get("nose") else BOTH
    for s, _ in SIDES:
        for x in car["doors"]["x"]:
            # Lid of the door gear beside each doorway, towards the middle of the car.
            u = x - (1 if x > 0 else -1) * .86
            for a, b, c, d in ((0, .085, .49, .003), (0, -.085, .49, .003), (.245, 0, .003, .17), (-.245, 0, .003, .17)):
                windows.box("seam", u + a, 1.30 + b, s * 1.4694, c, d, .0012, .0004)
        for d in ends:
            e = car["body"]["rear"] if d < 0 else car["body"]["front"]
            # Longitudinal damper between the cars and coupled hoses.
            windows.rod("cast", (e - d * .10, 1.02, s * 1.02), (e + d * .235, 1.02, s * 1.02), .042, 20)
            windows.rod("inox", (e + d * .10, 1.02, s * 1.02), (e + d * .24, 1.02, s * 1.02), .026, 16)
            windows.tube("rubber", rounded([(e + d * .02, .98, s * .42), (e + d * .10, .80, s * .44), (e + d * .24, .74, s * .44)], .06, 5), .020, 10)


def build(car):
    if car.get("nose"):
        front.front(car)
        cab_259.build(car)
