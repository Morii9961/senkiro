"""Hakodate City Tram type 9600 ultra-low-floor saloon interior.

Loaded by common/build.py via car["saloon"]["kit"] = "hakodate".
Modelled after 9600_inside.jpg, 9601b_inside.jpg and 9600_pair_seat.jpg:
- Ultra-low anti-slip grey floor at Y=0.38 m with subtle raised wheel-arch plinths over SS05 bogie
- Ocean-blue patterned longitudinal bench seats along side windows
- Forward-facing 2-seat transverse bench behind the right side of the cab bulkhead
- Vertical grab stanchions, overhead rails, white triangular hanging straps, warm ceiling lights
- Overhead saloon LCD fare & next-stop display (saloon_lcd_1) behind the cab bulkhead
Aisle |Z| <= 0.26 m, Y in [0.40, 2.20] stays 100% clear for walkway audit checks.
"""
import kit
from kit import BOTH, UP, Batch, rounded


def _long_bench(m, x0, x1, s, fy=0.38, plinth_h=0.0):
    """Ocean-blue longitudinal tram bench tucked against the side wall (|Z| = 0.56..1.05 m)."""
    length = x1 - x0
    cx = (x0 + x1) / 2.0
    base_y = fy + plinth_h
    # Under-seat heater/equipment box plinth
    m.box("wall_in", cx, base_y + 0.16, s * 0.84, length - 0.02, 0.32, 0.42, 0.010, 2)
    # Recessed dark kick-vent grille on aisle face
    m.box("cast", cx, base_y + 0.14, s * 0.625, length * 0.72, 0.16, 0.012, 0.002)
    # Ocean-blue seat cushion & gently angled backrest
    m.box("moquette", cx, base_y + 0.38, s * 0.80, length - 0.01, 0.12, 0.46, 0.032, 3)
    m.box("moquette", cx, base_y + 0.66, s * 0.99, length - 0.01, 0.46, 0.12, 0.032, 3)
    # Curved stainless end armrests
    for d in BOTH:
        ex = cx + d * (length / 2.0 - 0.02)
        m.tube("inox", rounded([
            (ex, base_y + 0.38, s * 0.58),
            (ex, base_y + 0.60, s * 0.58),
            (ex, base_y + 0.72, s * 0.98),
        ], 0.06, 5), 0.015, 10)


def _forward_pair_seat(m, x, fy=0.38):
    """Signature forward-facing 2-seat bench on the right (+Z) behind the cab (after 9600_pair_seat.jpg)."""
    # Raised wheel-box pedestal on R side (+Z = 0.34..1.05 m -> clears aisle |Z|<=0.26 m)
    z_mid = 0.69
    w_pair = 0.70
    m.box("wall_in", x, fy + 0.19, z_mid, 0.46, 0.38, w_pair, 0.012, 2)
    m.box("moquette", x + 0.05, fy + 0.44, z_mid, 0.44, 0.12, w_pair, 0.035, 3)
    m.box("moquette", x - 0.14, fy + 0.76, z_mid, 0.12, 0.54, w_pair, 0.035, 3, tilt=0.14)
    # Curved chrome handrail on aisle edge (Z=0.35 m)
    m.tube("inox", rounded([
        (x + 0.24, fy + 0.42, 0.35),
        (x + 0.24, fy + 0.62, 0.35),
        (x - 0.12, fy + 0.98, 0.35),
        (x - 0.12, fy + 1.02, 1.00),
    ], 0.08, 5), 0.016, 12)


def build(car):
    """Build ultra-low-floor saloon for car-a and car-b."""
    x0, x1 = car["body"]["rear"] + 0.04, car["body"]["front"] - 0.02  # -3.035 to +2.18
    fy = 0.38
    with kit.plain():
        # 1. Floor (Y=0.38 m)
        fl = Batch()
        fl.face("floor", [
            (x0, fy + 0.002, 1.06), (x1, fy + 0.002, 1.06),
            (x1, fy + 0.002, -1.06), (x0, fy + 0.002, -1.06),
        ], [(x * 0.7, z * 0.7) for x, z in ((x0, 1.06), (x1, 1.06), (x1, -1.06), (x0, -1.06))])
        fl.emit("saloon_floor")

        # 2. Seats (respecting L front folding door & R rear sliding door!)
        seats = Batch()
        # Left (-Z) side: continuous ocean-blue bench from rear (-2.88) to before L front door (+1.02)
        _long_bench(seats, -2.88, -0.45, -1, fy=fy, plinth_h=0.0)
        _long_bench(seats, -0.35, 1.02, -1, fy=fy, plinth_h=0.04)  # wheel-arch slight step
        # Right (+Z) side: bench from after R rear door (-1.62) to +1.08 + forward-facing 2-seat pair at +1.62
        _long_bench(seats, -1.62, 0.96, 1, fy=fy, plinth_h=0.04)
        _forward_pair_seat(seats, 1.62, fy=fy)
        seats.emit("saloon_seats")

        # 3. Ceiling, warm fluorescent lamps, grab stanchions & white triangular hanging straps
        ceil = Batch()
        # Flat + coved interior ceiling (Y=2.48..2.60 m)
        for s in BOTH:
            pts = [(2.60, 0.0), (2.59, 0.56), (2.52, 0.86), (2.34, 1.06)]
            r0 = [(x0, y, s * z) for y, z in pts]
            r1 = [(x1, y, s * z) for y, z in pts]
            ceil.strip("ceiling_in", r0 if s > 0 else r1, r1 if s > 0 else r0)
            # Continuous recessed warm-white ceiling light strip
            ceil.box("lamp", (x0 + x1) / 2.0, 2.58, s * 0.42, x1 - x0 - 0.30, 0.018, 0.095, 0.004, 2)
            # Overhead stainless strap rail + triangular hanging straps (clearing aisle |Z|<=0.26!)
            rail_z = s * 0.56
            ceil.rod("inox", (x0 + 0.25, 2.26, rail_z), (x1 - 0.30, 2.26, rail_z), 0.013, 12)
            for sx in (-2.50, -1.30, -0.10, 1.10):
                ceil.rod("inox", (sx, 2.26, rail_z), (sx, 2.54, rail_z), 0.011, 10)
            # White triangular hanging straps (Y=1.96..2.26 m)
            tx = -2.45
            while tx < 1.35:
                ceil.box("strap_white", tx, 2.18, rail_z, 0.018, 0.14, 0.008)
                ceil.box("strap_white", tx, 2.05, rail_z, 0.095, 0.014, 0.014, 0.003)
                for d in BOTH:
                    ceil.rod("strap_white", (tx, 2.12, rail_z), (tx + d * 0.046, 2.05, rail_z), 0.006, 8)
                tx += 0.42
        # Vertical charcoal-steel grab stanchions near doorways (|Z| = 0.50 m, well outside aisle |Z|<=0.26!)
        for px, pz in ((-1.68, 0.50), (1.08, -0.50), (-0.40, -0.56)):
            ceil.rod("panto_arm", (px, fy, pz), (px, 2.48, pz), 0.018, 12)
        # Compact fare-box plinth beside front exit door (L side near cab bulkhead, Z=-0.46 m)
        ceil.box("cast", 2.04, fy + 0.46, -0.52, 0.26, 0.92, 0.30, 0.015, 2)
        ceil.box("alloy", 2.04, fy + 0.94, -0.52, 0.24, 0.06, 0.26, 0.008, 2)
        ceil.emit("saloon_ceiling_and_fittings")

        # 4. Overhead saloon LCD fare & next-stop display facing passengers (-X) behind cab bulkhead
        lcd = Batch()
        lcd.box("mask", 2.16, 2.18, 0.0, 0.05, 0.34, 0.58, 0.008, 2)
        lcd.panel("lcd", (2.132, 2.18, 0.0), (0, 0, 1), UP, 0.54, 0.304)
        lcd.emit("saloon_lcd_1")
