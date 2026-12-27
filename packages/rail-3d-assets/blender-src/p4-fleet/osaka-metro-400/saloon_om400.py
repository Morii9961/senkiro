"""Osaka Metro 400 series saloon builder (round 2 QA-hardened, true glTF metres):
- Paired dual 16:9 downward-tilted over-door LCDs placed cleanly IN FRONT of header housing!
- Translucent glass sleeve partitions framed by slim curved outer rail (no opaque white slabs!)
- Both long-seat cars (contoured multi-tone green 5-seat benches w/ perforated lower baffle,
  blue 3-seat priority benches w/ orange straps, USB counter on lead car)
  and car 4 (408) with 18 opposing 1+1 contoured fixed single transverse seats (-X on L, +X on R),
  top-corner curved grab handle, sculpted armrest, multi-dot louvered pedestal & wheelchair floor decal.
"""
import kit
from kit import BOTH, Batch, V, rounded, sin, cos

FLOOR_Y = 1.15
WALL_Z = 1.30


def _glass_partition(seats, x, s):
    """Transparent curved glass sleeve partition with slim outer frame & stainless stanchion pole."""
    seats.box("part_glass", x, FLOOR_Y + 0.68, s * (WALL_Z - 0.28), 0.012, 0.72, 0.40, 0.004)
    # Slim outer top/bottom edge trim (NO solid white slab covering the glass!)
    seats.box("seat_pedestal", x, FLOOR_Y + 0.30, s * (WALL_Z - 0.28), 0.032, 0.04, 0.44, 0.01)
    seats.box("seat_pedestal", x, FLOOR_Y + 1.04, s * (WALL_Z - 0.28), 0.028, 0.035, 0.42, 0.01)
    seats.box("seat_pedestal", x, FLOOR_Y + 0.67, s * (WALL_Z - 0.06), 0.030, 0.76, 0.035, 0.01)
    pole = [(x, FLOOR_Y + 0.30, s * (WALL_Z - 0.49)), (x, FLOOR_Y + 0.54, s * (WALL_Z - 0.53)),
            (x, FLOOR_Y + 1.08, s * (WALL_Z - 0.53)), (x, FLOOR_Y + 1.62, s * (WALL_Z - 0.48)),
            (x, FLOOR_Y + 1.82, s * (WALL_Z - 0.42))]
    seats.tube("chrome", rounded(pole, 0.05, 4), 0.016, 12)


def _long_bench(seats, racks, straps, x, count, s, kind="green"):
    """Contoured cantilevered 5-seat green or 3-seat blue bench with UV-mapped per-seat moquette shades."""
    pitch = 0.47
    w = count * pitch
    mat_m = "moquette_green" if kind == "green" else "moquette_blue"
    strap_mat = "strap_white" if kind == "green" else "strap_orange"

    # Under-seat light support feet + dark perforated lower kick baffle
    for d in BOTH:
        seats.box("wall_white", x + d * (w / 2 - 0.14), FLOOR_Y + 0.12, s * (WALL_Z - 0.12), 0.10, 0.24, 0.16, 0.015)
    seats.box("header_grey", x, FLOOR_Y + 0.15, s * (WALL_Z - 0.08), w - 0.16, 0.24, 0.04, 0.008)
    seats.box("seat_pedestal", x, FLOOR_Y + 0.27, s * (WALL_Z - 0.20), w, 0.07, 0.36, 0.02, 2)

    for j in range(count):
        u0, u1 = j / count, (j + 1) / count
        xc = x - w / 2 + (j + 0.5) * pitch
        seats.box("seat_pedestal", xc, FLOOR_Y + 0.34, s * (WALL_Z - 0.28), pitch - 0.010, 0.08, 0.47, 0.028, 3)
        z_in, z_out = s * (WALL_Z - 0.51), s * (WALL_Z - 0.08)
        y_top = FLOOR_Y + 0.425
        pts = [(xc - pitch * 0.48, y_top, z_in), (xc + pitch * 0.48, y_top, z_in),
               (xc + pitch * 0.48, y_top, z_out), (xc - pitch * 0.48, y_top, z_out)]
        seats.face(mat_m, pts if s > 0 else pts[::-1], [(u0, 0.2), (u1, 0.2), (u1, 0.8), (u0, 0.8)])
        pts_f = [(xc - pitch * 0.48, FLOOR_Y + 0.34, z_in), (xc + pitch * 0.48, FLOOR_Y + 0.34, z_in),
                 (xc + pitch * 0.48, y_top, z_in), (xc - pitch * 0.48, y_top, z_in)]
        seats.face(mat_m, pts_f if s > 0 else pts_f[::-1], [(u0, 0.05), (u1, 0.05), (u1, 0.25), (u0, 0.25)])

        seats.box("seat_pedestal", xc, FLOOR_Y + 0.68, s * (WALL_Z - 0.058), pitch - 0.010, 0.53, 0.095, 0.03, 3)
        zb = s * (WALL_Z - 0.112)
        pts_b = [(xc - pitch * 0.48, FLOOR_Y + 0.42, zb), (xc + pitch * 0.48, FLOOR_Y + 0.42, zb),
                 (xc + pitch * 0.48, FLOOR_Y + 0.94, zb), (xc - pitch * 0.48, FLOOR_Y + 0.94, zb)]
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
        racks.tube("header_grey", [(u, rack_y + 0.14, s * (WALL_Z - 0.02)),
                                   (u, rack_y - 0.01, s * (WALL_Z - 0.08)),
                                   (u, rack_y - 0.01, s * (WALL_Z - 0.44))], 0.014, 10)

    rail_z = s * (WALL_Z - 0.54)
    racks.rod("chrome", (x - w / 2, FLOOR_Y + 1.84, rail_z), (x + w / 2, FLOOR_Y + 1.84, rail_z), 0.015, 10)
    n_straps = count + 1
    for j in range(n_straps):
        u = x - w / 2 + (j + 0.5) * (w / n_straps)
        y_ring = FLOOR_Y + 1.56
        straps.box("arm_dark" if strap_mat == "strap_white" else strap_mat,
                   u, (FLOOR_Y + 1.84 + y_ring) / 2, rail_z, 0.026, FLOOR_Y + 1.84 - y_ring, 0.008, 0.002)
        path = [(u + du, y_ring + dy, rail_z) for du, dy in
                [(0, 0), (-0.048, -0.105), (-0.042, -0.118), (0.042, -0.118), (0.048, -0.105), (0, 0)]]
        straps.tube(strap_mat, path, 0.011, 8)


def _single_cross_seat(seats, x, s, face_dir):
    """Contoured high-back single transverse bucket seat for car 4 (408-01).
    face_dir: +1 faces +X (Nagata), -1 faces -X (Cosmosquare)."""
    zc = s * (WALL_Z - 0.34)
    # Enclosed light-grey pedestal with fine louver slots on front AND aisle faces
    seats.box("seat_pedestal", x, FLOOR_Y + 0.16, zc, 0.44, 0.32, 0.50, 0.024, 3)
    for k in range(5):
        seats.box("header_grey", x + face_dir * 0.222, FLOOR_Y + 0.065 + k * 0.045, zc, 0.006, 0.013, 0.34, 0.002)
        seats.box("header_grey", x, FLOOR_Y + 0.065 + k * 0.045, s * (WALL_Z - 0.592), 0.30, 0.013, 0.006, 0.002)
    # Beveled contoured bucket seat cushion
    seats.box("moquette_cross", x + face_dir * 0.03, FLOOR_Y + 0.37, zc, 0.52, 0.125, 0.52, 0.048, 4)
    # Sculpted curved high backrest
    bx = x - face_dir * 0.20
    seats.box("seat_pedestal", bx - face_dir * 0.045, FLOOR_Y + 0.70, zc, 0.065, 0.68, 0.50, 0.042, 4)
    seats.box("moquette_cross", bx + face_dir * 0.025, FLOOR_Y + 0.71, zc, 0.11, 0.67, 0.50, 0.045, 4)
    # Sweeping curved aisle-side dark armrest
    za = s * (WALL_Z - 0.61)
    seats.box("seat_pedestal", x - face_dir * 0.06, FLOOR_Y + 0.49, za, 0.24, 0.17, 0.036, 0.016, 3)
    seats.box("arm_dark", x + face_dir * 0.03, FLOOR_Y + 0.585, za, 0.36, 0.044, 0.062, 0.02, 3)
    # Curved grab handle looping cleanly over the TOP-AISLE backrest shoulder corner!
    handle = [(bx, FLOOR_Y + 0.94, s * (WALL_Z - 0.59)),
              (bx - face_dir * 0.02, FLOOR_Y + 1.07, s * (WALL_Z - 0.58)),
              (bx + face_dir * 0.03, FLOOR_Y + 1.08, s * (WALL_Z - 0.46))]
    seats.tube("arm_dark", rounded(handle, 0.03, 4), 0.014, 10)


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
            floor.box("mat_yellow", dx, FLOOR_Y + 0.003, s * 1.18, 1.32, 0.005, 0.10)
            floor.box("mat_green", dx, FLOOR_Y + 0.003, s * 0.90, 1.32, 0.005, 0.46)
            for d in BOTH:
                header_fit.rod("chrome", (dx + d * 0.72, FLOOR_Y + 0.02, s * 1.24),
                               (dx + d * 0.72, 2.98, s * 1.24), 0.015, 10)
            # Dark grey metallic header box (front face at z = 1.15), paired 16:9 LCDs IN FRONT at z = 1.125!
            header_fit.box("header_grey", dx, 3.13, s * 1.20, 1.48, 0.30, 0.10, 0.014, 2)
            tilt = 0.16
            n = V((0, -sin(tilt), -s * cos(tilt)))
            up = V((0, cos(tilt), -s * sin(tilt)))
            hc = V((dx, 3.115, s * 1.122))
            w_lcd, h_lcd = 0.46, 0.258
            c_left = hc + V((s * 0.245, 0, 0)) + n * 0.012
            c_right = hc + V((-s * 0.245, 0, 0)) + n * 0.012
            # Dark bezel backing directly behind the paired screens
            header_fit.box("cab_console", dx, 3.115, s * 1.132, 1.00, 0.28, 0.016, 0.006, 2)
            lcd_l.panel("lcd_left", c_left, (-s, 0, 0), up, w_lcd, h_lcd)
            lcd_r.panel("lcd_right", c_right, (-s, 0, 0), up, w_lcd, h_lcd)

    # Prominent wheelchair/stroller green floor mat with crisp white pictograms inside doorway vestibule
    floor.plate((-7.78, FLOOR_Y + 0.011, 0.88), (1, 0, 0), 1.18, 0.58, [0, 480, 512, 256],
                up=(0, 0, -1), k="decals")
    if car["om400"].get("cross"):
        # Also mirror the wheelchair/stroller icon on the cross-car side vestibule mat for clear visibility
        floor.plate((-6.615, FLOOR_Y + 0.011, 0.90), (1, 0, 0), 1.16, 0.44, [0, 480, 512, 256],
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
                    # Glass sleeve partitions flanking each doorway end of cross-seat bays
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
                        straps.box("arm_dark", u, FLOOR_Y + 1.70, s * (WALL_Z - 0.54), 0.026, 0.28, 0.008)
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
