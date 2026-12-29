"""Osaka Metro 400 series saloon builder (silhouette-matched to inside_cross_408-07.jpg & inside_long_402-07.jpg):
- Crystal-clear glass sleeve partitions in sleek curved chrome stanchion frames (NO frosted bathroom walls!)
- Plush ergonomic wrap-around fabric 1+1 cross-seats for car 4 (408-01), continuous C-shaped curved dark
  boomerang armrests, rounded top-aisle grab loop, fine perforated dash-grid pedestals (`pedestal_vent.png`),
  angled white side cushion support cheeks, opposing orientation (-X on L, +X on R per al_20_02.pdf p.25)
- Cantilevered long-seat benches (open underneath, white cast wall brackets, plush high-back cushions)
- Slim doorway threshold mats tucked near door jamb (full green wheelchair mat at -7.78 corner only)
- Flush slanted dark-grey header fascia carrying paired 16:9 over-door LCDs.
"""
import kit
from kit import BOTH, Batch, V, rounded, sin, cos

FLOOR_Y = 1.15
WALL_Z = 1.30


def _glass_partition(seats, x, s):
    """Crystal-clear glass sleeve partition framed purely by a sleek sweeping chrome pole & slim channel."""
    seats.box("part_glass", x, FLOOR_Y + 0.72, s * (WALL_Z - 0.25), 0.008, 0.76, 0.36, 0.002)
    pole = [
        (x, FLOOR_Y + 0.28, s * (WALL_Z - 0.44)),
        (x, FLOOR_Y + 0.56, s * (WALL_Z - 0.48)),
        (x, FLOOR_Y + 1.06, s * (WALL_Z - 0.46)),
        (x, FLOOR_Y + 1.56, s * (WALL_Z - 0.42)),
        (x, FLOOR_Y + 1.82, s * (WALL_Z - 0.38)),
    ]
    seats.tube("chrome", rounded(pole, 0.06, 4), 0.015, 12)
    # Slim diagonal chrome lower edge rail supporting glass (inside_cross_408-07.jpg)
    seats.tube("chrome", [(x, FLOOR_Y + 0.34, s * (WALL_Z - 0.44)),
                          (x, FLOOR_Y + 0.34, s * (WALL_Z - 0.04))], 0.010, 8)
    seats.tube("chrome", [(x, FLOOR_Y + 1.10, s * (WALL_Z - 0.45)),
                          (x, FLOOR_Y + 0.90, s * (WALL_Z - 0.04))], 0.010, 8)


def _long_bench(seats, racks, straps, x, count, s, kind="green"):
    """Cantilevered 5-seat green or 3-seat blue bench (open underneath, plush rounded cushions!)."""
    pitch = 0.47
    w = count * pitch
    mat_m = "moquette_green" if kind == "green" else "moquette_blue"
    strap_mat = "strap_white" if kind == "green" else "strap_orange"

    # Thin cantilevered steel wall support gussets (open daylight underneath, NO chunky floor legs!)
    for d in (-1, 0, 1):
        seats.box("seat_pedestal", x + d * (w / 2 - 0.22), FLOOR_Y + 0.22, s * (WALL_Z - 0.14),
                  0.05, 0.14, 0.24, 0.01)
    seats.box("seat_pedestal", x, FLOOR_Y + 0.28, s * (WALL_Z - 0.22), w, 0.055, 0.38, 0.018, 2)

    for j in range(count):
        u0, u1 = j / count, (j + 1) / count
        xc = x - w / 2 + (j + 0.5) * pitch
        # Plush thick rounded cushion pan
        seats.box("seat_pedestal", xc, FLOOR_Y + 0.33, s * (WALL_Z - 0.29), pitch - 0.008, 0.06, 0.48, 0.025, 3)
        z_in, z_out = s * (WALL_Z - 0.53), s * (WALL_Z - 0.08)
        y_top = FLOOR_Y + 0.435
        pts = [(xc - pitch * 0.48, y_top, z_in), (xc + pitch * 0.48, y_top, z_in),
               (xc + pitch * 0.48, y_top, z_out), (xc - pitch * 0.48, y_top, z_out)]
        seats.face(mat_m, pts if s > 0 else pts[::-1], [(u0, 0.2), (u1, 0.2), (u1, 0.8), (u0, 0.8)])
        pts_f = [(xc - pitch * 0.48, FLOOR_Y + 0.34, z_in), (xc + pitch * 0.48, FLOOR_Y + 0.34, z_in),
                 (xc + pitch * 0.48, y_top, z_in), (xc - pitch * 0.48, y_top, z_in)]
        seats.face(mat_m, pts_f if s > 0 else pts_f[::-1], [(u0, 0.05), (u1, 0.05), (u1, 0.25), (u0, 0.25)])

        # Plush thick rounded contoured high backrest
        seats.box(mat_m, xc, FLOOR_Y + 0.69, s * (WALL_Z - 0.095), pitch - 0.014, 0.54, 0.11, 0.04, 3)
        zb = s * (WALL_Z - 0.152)
        pts_b = [(xc - pitch * 0.48, FLOOR_Y + 0.42, zb), (xc + pitch * 0.48, FLOOR_Y + 0.42, zb),
                 (xc + pitch * 0.48, FLOOR_Y + 0.96, zb), (xc - pitch * 0.48, FLOOR_Y + 0.96, zb)]
        seats.face(mat_m, pts_b[::-1] if s > 0 else pts_b, [(u0, 0.1), (u1, 0.1), (u1, 0.9), (u0, 0.9)])

    for d in BOTH:
        _glass_partition(seats, x + d * (w / 2 + 0.03), s)

    if count >= 5:
        u = x - w / 2 + 2 * pitch
        pole_m = [(u, FLOOR_Y + 0.36, s * (WALL_Z - 0.50)), (u, FLOOR_Y + 0.66, s * (WALL_Z - 0.54)),
                  (u, FLOOR_Y + 1.60, s * (WALL_Z - 0.50)), (u, FLOOR_Y + 1.82, s * (WALL_Z - 0.42))]
        seats.tube("chrome", rounded(pole_m, 0.06, 4), 0.015, 12)

    rack_y = FLOOR_Y + 1.80
    for j in range(4):
        z_r = s * (WALL_Z - 0.14 - j * 0.095)
        racks.rod("chrome", (x - w / 2, rack_y, z_r), (x + w / 2, rack_y, z_r), 0.010, 10)
    for u in (x - w / 2, x, x + w / 2):
        # Sculpted white cast-metal luggage rack brackets (matches inside_long_402-07.jpg)
        racks.tube("wall_white", [(u, rack_y + 0.14, s * (WALL_Z - 0.02)),
                                  (u, rack_y - 0.01, s * (WALL_Z - 0.08)),
                                  (u, rack_y - 0.01, s * (WALL_Z - 0.44))], 0.016, 10)

    rail_z = s * (WALL_Z - 0.54)
    racks.rod("chrome", (x - w / 2, FLOOR_Y + 1.84, rail_z), (x + w / 2, FLOOR_Y + 1.84, rail_z), 0.015, 10)
    n_straps = count + 1
    for j in range(n_straps):
        u = x - w / 2 + (j + 0.5) * (w / n_straps)
        y_ring = FLOOR_Y + 1.56
        straps.box("arm_dark" if strap_mat == "strap_white" else strap_mat,
                   u, (FLOOR_Y + 1.84 + y_ring) / 2, rail_z, 0.024, FLOOR_Y + 1.84 - y_ring, 0.008, 0.002)
        path = [(u + du, y_ring + dy, rail_z) for du, dy in
                [(0, 0), (-0.048, -0.105), (-0.042, -0.118), (0.042, -0.118), (0.048, -0.105), (0, 0)]]
        straps.tube(strap_mat, path, 0.011, 8)


def _single_cross_seat(seats, x, s, face_dir):
    """Ergonomic wrap-around fabric 1+1 fixed cross seat matching inside_cross_408-07.jpg!
    face_dir: +1 faces +X (Nagata), -1 faces -X (Cosmosquare)."""
    zc = s * (WALL_Z - 0.34)
    # Fine perforated dash-grid metal pedestal (`pedestal_vent.png` on front, back & aisle!)
    pw, ph, pd = 0.42, 0.30, 0.46
    seats.box("seat_pedestal", x, FLOOR_Y + ph / 2, zc, pw, ph, pd, 0.012, 2)
    # Front & rear vent plates
    for e in BOTH:
        seats.panel("pedestal_vent", (x + e * (pw / 2 + 0.002), FLOOR_Y + ph / 2, zc),
                    (0, 0, -e), (0, 1, 0), pd - 0.04, ph - 0.04)
    # Aisle vent plate (normal points into aisle: -s along Z)
    seats.panel("pedestal_vent", (x, FLOOR_Y + ph / 2, zc - s * (pd / 2 + 0.002)),
                (-s, 0, 0), (0, 1, 0), pw - 0.04, ph - 0.04)
    # Angled white side cheek bracket supporting armrest pivot
    seats.box("wall_white", x + face_dir * 0.02, FLOOR_Y + 0.34, zc - s * (pd / 2 + 0.015),
              0.44, 0.10, 0.032, 0.014, 2)

    # Thick plush overhanging ergonomic fabric cushion (ZERO stark white rear slab!)
    seats.box("moquette_cross", x + face_dir * 0.05, FLOOR_Y + 0.38, zc, 0.56, 0.16, 0.54, 0.072, 4)
    # Thick softly rounded wrap-around high backrest (dome top, rounded side bolsters)
    bx = x - face_dir * 0.19
    seats.box("moquette_cross", bx, FLOOR_Y + 0.72, zc, 0.16, 0.72, 0.54, 0.074, 4)

    # Continuous curved C-shaped / boomerang dark-grey armrest sweeping down to pedestal pivot!
    za = s * (WALL_Z - 0.62)
    arm_pts = [
        (bx + face_dir * 0.06, FLOOR_Y + 0.70, za),
        (x + face_dir * 0.16, FLOOR_Y + 0.58, za),
        (x + face_dir * 0.19, FLOOR_Y + 0.44, za),
        (x + face_dir * 0.12, FLOOR_Y + 0.33, za),
    ]
    seats.tube("arm_dark", rounded(arm_pts, 0.06, 5), 0.024, 12)
    seats.rod("sash", (x + face_dir * 0.12, FLOOR_Y + 0.33, za - s * 0.028),
              (x + face_dir * 0.12, FLOOR_Y + 0.33, za + s * 0.028), 0.014, 8)

    # Clean rounded tubular grab loop arching from aisle side up over the top-aisle backrest shoulder
    handle = [
        (bx + face_dir * 0.01, FLOOR_Y + 0.80, s * (WALL_Z - 0.61)),
        (bx - face_dir * 0.01, FLOOR_Y + 1.07, s * (WALL_Z - 0.60)),
        (bx + face_dir * 0.02, FLOOR_Y + 1.11, s * (WALL_Z - 0.44)),
        (bx + face_dir * 0.02, FLOOR_Y + 1.05, s * (WALL_Z - 0.32)),
    ]
    seats.tube("arm_dark", rounded(handle, 0.04, 5), 0.014, 10)


def _usb_counter(fit, x_end):
    zc = -(WALL_Z - 0.24)
    fit.box("wall_white", x_end, FLOOR_Y + 0.46, zc, 1.15, 0.92, 0.42, 0.018, 2)
    fit.box("chrome", x_end, FLOOR_Y + 0.925, zc, 1.16, 0.02, 0.43, 0.006)
    fit.box("wall_white", x_end, FLOOR_Y + 1.02, -(WALL_Z - 0.08), 0.26, 0.14, 0.08, 0.01)
    fit.tube("chrome", [(x_end - 0.56, FLOOR_Y + 0.96, -(WALL_Z - 0.44)),
                        (x_end + 0.56, FLOOR_Y + 0.96, -(WALL_Z - 0.44))], 0.014, 10)
    fit.box("wall_white", x_end, FLOOR_Y + 1.04, WALL_Z - 0.18, 1.05, 2.08, 0.34, 0.015, 2)
    fit.box("chrome", x_end, FLOOR_Y + 1.05, WALL_Z - 0.355, 0.98, 0.02, 0.02, 0.005)


def _ceiling_and_lights(ceiling, x0, x1):
    length = x1 - x0
    xc = (x0 + x1) / 2
    ceiling.box("ceil_dark", xc, 3.36, 0.0, length, 0.05, 2.28)
    for i in range(9):
        z = -0.24 + i * 0.06
        ceiling.box("header_grey", xc, 3.325, z, length - 0.2, 0.018, 0.018)
    for s in BOTH:
        ceiling.box("lamp", xc, 3.328, s * 0.48, length - 0.3, 0.022, 0.10, 0.008)
        ceiling.box("header_grey", xc, 3.24, s * 1.18, length, 0.16, 0.26)


def _door_mats_and_lcds(floor, lcd_l, lcd_r, header_fit, car):
    for s in BOTH:
        for dx in car["doors"]["x"]:
            # Compact threshold mats tucked cleanly inside the doorway zone (NOT protruding into center aisle!)
            floor.box("mat_yellow", dx, FLOOR_Y + 0.0025, s * 1.24, 1.30, 0.004, 0.08)
            floor.box("mat_green", dx, FLOOR_Y + 0.0025, s * 1.08, 1.30, 0.004, 0.24)
            for d in BOTH:
                header_fit.rod("chrome", (dx + d * 0.72, FLOOR_Y + 0.02, s * 1.24),
                               (dx + d * 0.72, 2.98, s * 1.24), 0.015, 10)
            # Sleek flush slanted dark-grey header fascia (matches inside_cross_408-07.jpg!)
            header_fit.box("header_grey", dx, 3.13, s * 1.22, 1.46, 0.29, 0.06, 0.010, 2)
            tilt = 0.16
            n = V((0, -sin(tilt), -s * cos(tilt)))
            up = V((0, cos(tilt), -s * sin(tilt)))
            hc = V((dx, 3.118, s * 1.172))
            w_lcd, h_lcd = 0.46, 0.258
            c_left = hc + V((s * 0.245, 0, 0)) + n * 0.010
            c_right = hc + V((-s * 0.245, 0, 0)) + n * 0.010
            header_fit.box("cab_console", dx, 3.118, s * 1.182, 1.00, 0.275, 0.012, 0.005, 2)
            lcd_l.panel("lcd_left", c_left, (-s, 0, 0), up, w_lcd, h_lcd)
            lcd_r.panel("lcd_right", c_right, (-s, 0, 0), up, w_lcd, h_lcd)

    # Full-width wheelchair/stroller green floor mat in designated corner (-7.78, R/+Z side)
    floor.plate((-7.78, FLOOR_Y + 0.008, 0.90), (1, 0, 0), 1.18, 0.58, [0, 480, 512, 256],
                up=(0, 0, -1), k="decals")


def _gangway_doors(car):
    ends = [-1] if car.get("nose") else BOTH
    for d in ends:
        x_end = car["body"]["rear"] if d < 0 else car["body"]["front"]
        gd = Batch()
        gd.box("chrome", x_end - d * 0.08, 2.18, 0.42, 0.036, 2.02, 0.88, 0.008)
        gd.box("part_glass", x_end - d * 0.08, 2.20, 0.42, 0.016, 1.84, 0.72, 0.004)
        gd.emit("gangway_door_" + ("rear" if d < 0 else "front"),
                (x_end - d * 0.08, 1.15, 0.42), slideZ=-0.84)


def build(car):
    cfg = car["om400"]
    rear, front = car["body"]["rear"], car["body"]["front"]
    x0 = rear + 0.08
    x1 = front - (1.03 if car.get("nose") else 0.08)

    with kit.plain():
        floor = Batch()
        ceiling = Batch()
        seats = Batch()
        racks = Batch()
        straps = Batch()
        fit = Batch()
        lcd_l = Batch()
        lcd_r = Batch()

        floor.face("floor_om400", [(x0, FLOOR_Y + 0.001, -WALL_Z), (x1, FLOOR_Y + 0.001, -WALL_Z),
                                   (x1, FLOOR_Y + 0.001, WALL_Z), (x0, FLOOR_Y + 0.001, WALL_Z)],
                   [(0, 0), ((x1 - x0) * 0.5, 0), ((x1 - x0) * 0.5, 1.3), (0, 1.3)])

        _ceiling_and_lights(ceiling, x0, x1)
        _door_mats_and_lcds(floor, lcd_l, lcd_r, fit, car)

        if cfg.get("cross"):
            for bx in cfg["crossBays"]:
                for k in (-0.96, 0.0, 0.96):
                    _single_cross_seat(seats, bx + k, -1, -1)
                    _single_cross_seat(seats, bx + k, 1, 1)
                for s in BOTH:
                    _glass_partition(seats, bx - 1.38, s)
                    _glass_partition(seats, bx + 1.38, s)
                    rack_y = FLOOR_Y + 1.80
                    for j in range(4):
                        z_r = s * (WALL_Z - 0.14 - j * 0.095)
                        racks.rod("chrome", (bx - 1.3, rack_y, z_r), (bx + 1.3, rack_y, z_r), 0.010, 10)
                    racks.rod("chrome", (bx - 1.3, FLOOR_Y + 1.84, s * (WALL_Z - 0.54)),
                              (bx + 1.3, FLOOR_Y + 1.84, s * (WALL_Z - 0.54)), 0.015, 10)
                    for j in range(4):
                        u = bx - 0.9 + j * 0.6
                        straps.box("arm_dark", u, FLOOR_Y + 1.70, s * (WALL_Z - 0.54), 0.024, 0.28, 0.008)
        else:
            for bay in cfg["bays"]:
                for s in BOTH:
                    _long_bench(seats, racks, straps, bay["x"], bay["count"], s, bay["kind"])

        for end in cfg.get("ends", []):
            for ch in end["sides"]:
                s = -1 if ch == "L" else 1
                _long_bench(seats, racks, straps, end["x"], end["count"], s, end["kind"])

        if cfg.get("usbCounter"):
            _usb_counter(fit, -8.08)

        floor.emit("saloon_floor")
        ceiling.emit("saloon_ceiling")
        seats.emit("saloon_seats")
        racks.emit("luggage_racks")
        straps.emit("tsurikawa")
        fit.emit("saloon_fittings")
        lcd_l.emit("saloon_lcd_door_L")
        lcd_r.emit("saloon_lcd_door_R")
        _gangway_doors(car)
