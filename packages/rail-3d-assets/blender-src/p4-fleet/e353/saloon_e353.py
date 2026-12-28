"""JR East E353 limited-express 2+2 reclining saloon (ordinary blue & Green Car burgundy).

Loaded by common/build.py via car["saloon"]["kit"] = "e353". Built in true coordinates
inside kit.plain(); aisle stays clear of |z| <= 0.22 m for audit.py walkway checks.
"""
import kit
from kit import BOTH, UP, Batch


def _seat_pair_express(m, x, s, pitch_dir, is_green):
    fy = 1.13
    moq = "moquette_green" if is_green else "moquette_std"
    head = "head_green" if is_green else "head_std"
    w_pair = 1.00 if is_green else 0.96
    z_out = s * 1.335
    z_mid = s * (1.335 - w_pair / 2.0)
    d = pitch_dir
    m.box("alloy", x, fy + 0.02, z_mid, 0.22, 0.04, 0.32, 0.01)
    m.box("cast", x, fy + 0.18, z_mid, 0.16, 0.30, 0.18, 0.015)
    m.box("seat_shell", x, fy + 0.34, z_mid, 0.44, 0.06, w_pair - 0.04, 0.015)
    for sub in (-0.25, 0.25):
        zc = z_mid + s * sub * (w_pair - 0.04)
        sw = w_pair * 0.46
        m.box(moq, x + d * 0.06, fy + 0.43, zc, 0.48, 0.12, sw, 0.04, 4)
        m.box(moq, x - d * 0.18, fy + 0.80, zc, 0.14, 0.64, sw, 0.04, 4, tilt=d * 0.20)
        m.box("seat_shell", x - d * 0.25, fy + 0.56, zc, 0.03, 0.22, sw - 0.04, 0.015, 2, tilt=d * 0.20)
        m.box("seat_shell", x - d * 0.24, fy + 0.76, zc, 0.016, 0.16, sw - 0.10, 0.006, 2, tilt=d * 0.20)
        m.box(head, x - d * 0.20, fy + 1.03, zc, 0.11, 0.25, sw * 0.76, 0.03, 4, tilt=d * 0.20)
    for za in (z_out - s * 0.03, z_mid, z_out - s * (w_pair - 0.02)):
        m.box("seat_shell", x + d * 0.02, fy + 0.62, za, 0.38, 0.07, 0.055, 0.015)
        m.box("seat_shell", x - d * 0.14, fy + 0.50, za, 0.10, 0.24, 0.05, 0.01)


def build(car):
    spec = car["e353Saloon"]
    fy = 1.13
    x0, x1 = spec["from"], spec["to"]
    is_green = spec.get("green", False)
    pitch = spec["pitch"]
    with kit.plain():
        fl = Batch()
        fl.face("floor_std", [(x0, fy + 0.002, 1.33), (x1, fy + 0.002, 1.33), (x1, fy + 0.002, -1.33), (x0, fy + 0.002, -1.33)],
                [(x * 0.5, z * 0.5) for x, z in ((x0, 1.33), (x1, 1.33), (x1, -1.33), (x0, -1.33))])
        aisle_mat = "carpet_red" if is_green else "aisle_light"
        aw = 0.28 if is_green else 0.37
        fl.face(aisle_mat, [(x0, fy + 0.004, aw), (x1, fy + 0.004, aw), (x1, fy + 0.004, -aw), (x0, fy + 0.004, -aw)],
                [(x * 0.8, z * 0.8) for x, z in ((x0, aw), (x1, aw), (x1, -aw), (x0, -aw))])
        if not is_green:
            # Full-width bold alternating black/white terrazzo aisle bands + crisp dark longitudinal runners (inside_std.jpg)
            for s in BOTH:
                fl.box("aisle_dark", (x0 + x1) / 2, fy + 0.0052, s * (aw - 0.03), x1 - x0 - 0.08, 0.002, 0.06)
            tx = x0 + 0.22
            while tx < x1 - 0.22:
                fl.box("aisle_dark", tx, fy + 0.0055, 0.0, 0.32, 0.002, (aw - 0.05) * 2.0)
                tx += 0.64
        fl.emit("saloon_floor")

        seats = Batch()
        rx = x0 + spec.get("firstOffset", 0.55)
        while rx < x1 - 0.55:
            for s in BOTH:
                _seat_pair_express(seats, rx, s, 1, is_green)
            rx += pitch
        seats.emit("saloon_seats")

        ceil = Batch()
        rack = Batch()
        for s in BOTH:
            c_pts = [(3.40, 0.0), (3.37, 0.42), (3.29, 0.78), (3.12, 1.12), (2.94, 1.33)]
            row_a = [(x0, y, s * z) for y, z in c_pts]
            row_b = [(x1, y, s * z) for y, z in c_pts]
            ceil.strip("ceiling_white", row_a if s > 0 else row_b, row_b if s > 0 else row_a)
            ceil.box("cove_light", (x0 + x1) / 2, 3.24, s * 0.86, x1 - x0 - 0.16, 0.03, 0.08, 0.008)
            rack.box("ceiling_white", (x0 + x1) / 2, 2.74, s * 1.10, x1 - x0 - 0.24, 0.045, 0.46, 0.015, 3)
            rack.box("alloy", (x0 + x1) / 2, 2.745, s * 0.865, x1 - x0 - 0.24, 0.05, 0.025, 0.008)
            lx = x0 + spec.get("firstOffset", 0.55)
            idx = 0
            while lx < x1 - 0.55:
                lamp_mat = ("lamp_green", "amber", "lamp_red")[idx % 3]
                rack.box("frit", lx, 2.716, s * 1.04, 0.09, 0.006, 0.032, 0.002)
                rack.box(lamp_mat, lx, 2.713, s * 1.04, 0.045, 0.004, 0.016, 0.001)
                lx += pitch
                idx += 1
        if is_green:
            ceil.box("carpet_red", (x0 + x1) / 2, 3.395, 0.0, x1 - x0 - 0.10, 0.02, 0.54)
        else:
            # Wide bright metallic ceiling panel with dual parallel perforated air-vent grille rows (inside_std.jpg)
            ceil.box("ceiling_white", (x0 + x1) / 2, 3.395, 0.0, x1 - x0 - 0.10, 0.02, 0.58)
            for s in BOTH:
                ceil.box("frit", (x0 + x1) / 2, 3.384, s * 0.29, x1 - x0 - 0.12, 0.003, 0.012)
            gx = x0 + 0.35
            while gx < x1 - 0.35:
                for s in BOTH:
                    for k in range(6):
                        ceil.box("frit", gx - 0.11 + k * 0.044, 3.383, s * 0.135, 0.018, 0.002, 0.16)
                gx += 0.42
        ceil.emit("saloon_ceiling")
        rack.emit("luggage_racks")

        for end_spec in spec["ends"]:
            d = end_spec["end"]
            ex = end_spec["x"]
            wall_mat = "wall_cream"
            door_mat = "carpet_red" if is_green else "wall_cream"
            em = Batch()
            for s in BOTH:
                em.box(wall_mat, ex, 2.28, s * 0.89, 0.06, 2.30, 0.94)
            em.box(wall_mat, ex, 3.19, 0.0, 0.08, 0.44, 0.92)
            if d < 0:
                em.box("alloy", ex + 0.036, 2.15, 0.88, 0.016, 0.44, 0.62, 0.005)
                em.panel("poster1", (ex + 0.046, 2.15, 0.88), (0, 0, -1), UP, 0.58, 0.40)
            for s in BOTH:
                em.box("carpet_red" if is_green else "alloy", ex, 2.04, s * 0.42, 0.095, 1.90, 0.045)
            em.box("carpet_red" if is_green else "alloy", ex, 2.98, 0.0, 0.095, 0.045, 0.88)
            name = "front" if d > 0 else "rear"
            em.emit("saloon_end_" + name)

            ed = Batch()
            dz_rest = d * 0.68
            ed.box(door_mat, ex + d * 0.045, 2.05, dz_rest, 0.03, 1.82, 0.50, 0.005)
            ed.box("inox", ex + d * 0.062, 2.00, dz_rest - d * 0.19, 0.012, 0.22, 0.035, 0.004)
            ed.emit("gangway_door_" + name, (ex + d * 0.045, fy, dz_rest), slideZ=-dz_rest)

            led_n = Batch()
            led_mat = "saloon_led_f" if d > 0 else "saloon_led_r"
            u_vec = (0, 0, 1) if d < 0 else (0, 0, -1)
            led_n.box("frit", ex - d * 0.042, 3.12, 0.0, 0.018, 0.19, 0.72, 0.006)
            led_n.panel(led_mat, (ex - d * 0.054, 3.12, 0.0), u_vec, UP, 0.66, 0.155)
            led_n.emit("saloon_lcd_end_" + name)

        if spec.get("toiletRear"):
            tb = Batch()
            tx0, tx1 = spec["toiletRear"]
            for s in BOTH:
                tb.box("wall_cream", (tx0 + tx1) / 2, 2.25, s * 0.89, tx1 - tx0, 2.24, 0.86)
            tb.emit("saloon_fittings")
