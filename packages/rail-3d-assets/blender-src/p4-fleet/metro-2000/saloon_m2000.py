"""Tokyo Metro 2000 series saloon builder (matched to inside_2118.jpg & lcd_inside.jpg):
- Soft sakura-pink speckled floor & side panels
- High arched white vaulted ceiling with twin continuous LED light strips
- Dark-charcoal base long benches with red-to-charcoal gradient cushions (orange priority ends)
- Sculpted dark-base + translucent curved glass sleeve partitions with sweeping chrome stanchions
- Iconic circular black handstraps (tsurikawa) hanging from overhead chrome rails
- Triple 16:9 over-door LCD displays (left passenger info, center JP route, right EN route)
- Gangway sliding glass doors resting open per common/README.md.
"""
from math import cos, pi, sin

import kit
from kit import BOTH, Batch, V, rounded

FLOOR_Y = 1.065
WALL_Z = 1.280


def _sleeve_partition(seats, x, s):
    """Curved translucent glass sleeve partition on sculpted dark base (inside_2118.jpg)."""
    # Sculpted dark lower bolster base
    seats.box("seat_base", x, FLOOR_Y + 0.44, s * (WALL_Z - 0.26), 0.048, 0.48, 0.46, 0.020, 3)
    # Translucent upper glass panel
    seats.box("part_glass", x, FLOOR_Y + 0.90, s * (WALL_Z - 0.26), 0.012, 0.46, 0.40, 0.004)
    # Sweeping vertical chrome grab pole framing the aisle edge of the partition
    pole = [
        (x, FLOOR_Y + 0.26, s * (WALL_Z - 0.48)),
        (x, FLOOR_Y + 0.62, s * (WALL_Z - 0.50)),
        (x, FLOOR_Y + 1.15, s * (WALL_Z - 0.46)),
        (x, FLOOR_Y + 1.72, s * (WALL_Z - 0.40)),
        (x, FLOOR_Y + 2.02, s * (WALL_Z - 0.36)),
    ]
    seats.tube("chrome", rounded(pole, 0.06, 4), 0.015, 12)


def _long_bench(seats, racks, straps, x, count, s, priority=False):
    """Cantilevered long bench with red-to-charcoal gradient (or orange priority) cushions."""
    pitch = 0.455
    w = count * pitch
    mat_m = "moquette_orange" if priority else "moquette_red"

    # Dark charcoal seat pedestal box (recessed under cushion)
    seats.box("seat_base", x, FLOOR_Y + 0.20, s * (WALL_Z - 0.22), w - 0.04, 0.28, 0.38, 0.02, 2)

    for j in range(count):
        xc = x - w / 2 + (j + 0.5) * pitch
        # Seat cushion (dark charcoal front + slightly contoured top)
        seats.box("seat_base", xc, FLOOR_Y + 0.37, s * (WALL_Z - 0.28), pitch - 0.008, 0.10, 0.48, 0.036, 3)
        # Tall contoured backrest with red-to-charcoal gradient UV (v=1 top red, v=0 bottom charcoal)
        seats.box(mat_m, xc, FLOOR_Y + 0.70, s * (WALL_Z - 0.09), pitch - 0.010, 0.54, 0.11, 0.038, 3)
        zb = s * (WALL_Z - 0.148)
        pts = [
            (xc - pitch * 0.47, FLOOR_Y + 0.44, zb),
            (xc + pitch * 0.47, FLOOR_Y + 0.44, zb),
            (xc + pitch * 0.47, FLOOR_Y + 0.96, zb),
            (xc - pitch * 0.47, FLOOR_Y + 0.96, zb),
        ]
        seats.face(mat_m, pts[::-1] if s > 0 else pts, [(0.1, 0.0), (0.9, 0.0), (0.9, 1.0), (0.1, 1.0)])

    for d in BOTH:
        _sleeve_partition(seats, x + d * (w / 2 + 0.03), s)

    # Middle curved vertical pole for 7-8 seat bays
    if count >= 7:
        for idx in (2, count - 2):
            u = x - w / 2 + idx * pitch
            pole_m = [
                (u, FLOOR_Y + 0.40, s * (WALL_Z - 0.48)),
                (u, FLOOR_Y + 0.95, s * (WALL_Z - 0.50)),
                (u, FLOOR_Y + 1.75, s * (WALL_Z - 0.46)),
            ]
            seats.tube("chrome", rounded(pole_m, 0.05, 4), 0.014, 10)

    # Overhead chrome wire luggage rack
    rack_y = FLOOR_Y + 1.74
    for j in range(4):
        z_r = s * (WALL_Z - 0.12 - j * 0.088)
        racks.rod("chrome", (x - w / 2, rack_y, z_r), (x + w / 2, rack_y, z_r), 0.009, 8)
    for u in (x - w / 2, x, x + w / 2):
        racks.tube(
            "chrome",
            [
                (u, rack_y + 0.14, s * (WALL_Z - 0.02)),
                (u, rack_y - 0.01, s * (WALL_Z - 0.08)),
                (u, rack_y - 0.01, s * (WALL_Z - 0.42)),
            ],
            0.014,
            8,
        )

    # Handstrap rail & iconic CIRCULAR black handstraps (matches inside_2118.jpg!)
    rail_z = s * (WALL_Z - 0.50)
    rail_y = FLOOR_Y + 1.78
    racks.rod("chrome", (x - w / 2, rail_y, rail_z), (x + w / 2, rail_y, rail_z), 0.014, 10)
    n_straps = count + 1
    for j in range(n_straps):
        u = x - w / 2 + (j + 0.5) * (w / n_straps)
        ring_top = FLOOR_Y + 1.54
        ring_r = 0.056
        straps.box("strap_black", u, (rail_y + ring_top) / 2, rail_z, 0.022, rail_y - ring_top, 0.008, 0.002)
        cy = ring_top - ring_r
        circle = [
            (u + ring_r * sin(2 * pi * k / 14), cy + ring_r * cos(2 * pi * k / 14), rail_z)
            for k in range(15)
        ]
        straps.tube("strap_black", circle, 0.010, 8)


def _ceiling_and_lights(ceiling, x0, x1):
    """High arched white vaulted ceiling with twin continuous LED light strips."""
    length = x1 - x0
    xc = (x0 + x1) / 2
    ceiling.box("ceil_white", xc, 3.22, 0.0, length, 0.04, 1.96)
    for s in BOTH:
        ceiling.box("wall_pink", xc, 3.09, s * 1.12, length, 0.16, 0.28)
        ceiling.box("lamp", xc, 3.195, s * 0.46, length - 0.25, 0.020, 0.095, 0.008)
        ceiling.box("sash_silver", xc, 3.195, s * 0.18, length - 0.30, 0.012, 0.036)


def _door_lcds_and_mats(floor, lcd_l, lcd_c, lcd_r, header_fit, car):
    """Triple 16:9 over-door LCD displays (left, center, right) matching lcd_inside.jpg."""
    for s in BOTH:
        for dx in car["doors"]["x"]:
            # Doorway vertical grab stanchions
            for d in BOTH:
                header_fit.rod(
                    "chrome",
                    (dx + d * 0.72, FLOOR_Y + 0.02, s * 1.22),
                    (dx + d * 0.72, 2.86, s * 1.22),
                    0.014,
                    10,
                )
            # Clean fascia above doorway holding triple LCD bezel
            header_fit.box("wall_pink", dx, 3.01, s * 1.20, 1.48, 0.28, 0.05, 0.008, 2)
            tilt = 0.14
            n = V((0, -sin(tilt), -s * cos(tilt)))
            up = V((0, cos(tilt), -s * sin(tilt)))
            hc = V((dx, 3.005, s * 1.158))
            w_lcd, h_lcd = 0.38, 0.214
            pitch_lcd = 0.415
            header_fit.box("seat_base", dx, 3.005, s * 1.168, 1.28, 0.236, 0.010, 0.004, 2)
            for batch, mat, offset in (
                (lcd_l, "lcd_left", +s * pitch_lcd),
                (lcd_c, "lcd_center", 0.0),
                (lcd_r, "lcd_right", -s * pitch_lcd),
            ):
                c = hc + V((offset, 0, 0)) + n * 0.008
                batch.panel(mat, c, (-s, 0, 0), up, w_lcd, h_lcd)


def _gangway_doors(car):
    ends = [-1] if car.get("nose") else BOTH
    for d in ends:
        x_end = car["body"]["rear"] if d < 0 else car["body"]["front"]
        gd = Batch()
        gd.box("chrome", x_end - d * 0.08, 2.04, 0.42, 0.036, 1.92, 0.86, 0.008)
        gd.box("part_glass", x_end - d * 0.08, 2.06, 0.42, 0.016, 1.74, 0.70, 0.004)
        gd.emit(
            "gangway_door_" + ("rear" if d < 0 else "front"),
            (x_end - d * 0.08, FLOOR_Y, 0.42),
            slideZ=-0.82,
        )


def build(car):
    cfg = car["m2000"]
    rear, front = car["body"]["rear"], car["body"]["front"]
    x0 = rear + 0.08
    x1 = front - (1.02 if car.get("nose") else 0.08)

    with kit.plain():
        floor = Batch()
        ceiling = Batch()
        seats = Batch()
        racks = Batch()
        straps = Batch()
        fit = Batch()
        lcd_l, lcd_c, lcd_r = Batch(), Batch(), Batch()

        floor.face(
            "floor_pink",
            [(x0, FLOOR_Y + 0.001, -WALL_Z), (x1, FLOOR_Y + 0.001, -WALL_Z),
             (x1, FLOOR_Y + 0.001, WALL_Z), (x0, FLOOR_Y + 0.001, WALL_Z)],
            [(0, 0), ((x1 - x0) * 0.5, 0), ((x1 - x0) * 0.5, 1.3), (0, 1.3)],
        )

        _ceiling_and_lights(ceiling, x0, x1)
        _door_lcds_and_mats(floor, lcd_l, lcd_c, lcd_r, fit, car)

        for bay in cfg["bays"]:
            for s in BOTH:
                _long_bench(seats, racks, straps, bay["x"], bay["count"], s, priority=False)

        for end in cfg.get("ends", []):
            free_side = end.get("freeSpaceSide")
            for s, side_name in ((-1, "L"), (1, "R")):
                if side_name == free_side:
                    # Free space handrail along wall under circular end window
                    fit.rod(
                        "chrome",
                        (end["x"] - 0.55, FLOOR_Y + 0.90, s * (WALL_Z - 0.08)),
                        (end["x"] + 0.55, FLOOR_Y + 0.90, s * (WALL_Z - 0.08)),
                        0.016,
                        10,
                    )
                else:
                    _long_bench(seats, racks, straps, end["x"], end["count"], s, priority=True)

        floor.emit("saloon_floor")
        ceiling.emit("saloon_ceiling")
        seats.emit("saloon_benches")
        racks.emit("luggage_racks")
        straps.emit("tsurikawa")
        fit.emit("saloon_fittings")
        lcd_l.emit("saloon_lcd_left")
        lcd_c.emit("saloon_lcd_center")
        lcd_r.emit("saloon_lcd_right")
        _gangway_doors(car)
