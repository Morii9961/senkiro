"""Keihan 8000 series Car 6 (8551, Premium Car) custom door, stripes, interior and decals.

Measured on RailFile 8001F Slice 5 (60.04 px/m) and premium_8551.jpg / premium_inside.jpg /
premium_seat.jpg / lcd_premium_2.jpg:
- All-over Elegant Red body (no yellow lower band) with twin thin horizontal gold stripes
  (upper frieze line at y = 3.14 m, lower belt at y = 1.77 m, and hem stripe at y = 1.06 m).
- One single-leaf 1.10 m sliding door per side at x = +5.00 m (Demachiyanagi end), rebuilt
  with the signature gold diamond-lattice metallic panel (gold_lattice texture) and vertical
  oval/stadium tinted window. Zero PREMIUM CAR commercial wordmark or pigeon emblem!
- Decorative gold diamond-lattice jamb surround strips flanking the door (x = 4.18..4.45 & 5.55..5.82).
- 2+1 high-back black dotted velvet seats (velour_prem) with crimson-red headrest trim (head_red)
  and polished gold ball grab handles (gold), concentric beige carpet + grey aisle runner,
  dark walnut/charcoal bulkheads, warm indirect ceiling lighting, and gloss-black over-door LCD
  housing (lcd_premium, NO operator logo).
- Side LED sign uses unique material side_led (160x40 square dots, 0.64x0.16 m).
"""

import bpy
from kit import BOTH, SIDES, UP, Batch, cos, outline, pi, plain, sin

INSET = 0.0795
Z_SKIN = 1.4695 - INSET  # 1.3900 exact
Z_OUT = 1.453 - 0.025 - INSET  # 1.3485
Z_IN = 1.4165 - 0.025 - INSET  # 1.3120
Z_CORE = 1.435 - 0.025 - INSET  # 1.3305
FLOOR = 1.150
WALL = 1.268


def _drop_objects(names):
    for name in names:
        obj = bpy.data.objects.get(name)
        if obj is not None:
            mesh = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)
            if mesh.users == 0:
                bpy.data.meshes.remove(mesh)


def _oval(cx, cy, rw, rh, n=28):
    """Vertical stadium/oval window loop in (x, y)."""
    pts = []
    # Top semicircle
    straight = max(0.02, rh - rw)
    for i in range(n // 2 + 1):
        t = pi * i / (n // 2)
        pts.append((cx + rw * cos(t), cy + straight + rw * sin(t)))
    # Bottom semicircle
    for i in range(n // 2 + 1):
        t = pi + pi * i / (n // 2)
        pts.append((cx + rw * cos(t), cy - straight + rw * sin(t)))
    return pts


def rebuild_gold_door(car):
    d_spec = car["doors"]
    w = d_spec["leaf"]  # 1.10 m
    h = d_spec["height"]  # 1.85 m
    cy = d_spec["centerY"]  # 2.0625 m
    y0, y1 = cy - h / 2, cy + h / 2
    x_door = d_spec["x"][0]  # +5.00 m
    stroke = d_spec["slide"][0] * w
    # Vertical oval window inside the gold lattice single leaf
    win_cy, win_rw, win_rh = 2.34, 0.25, 0.44
    ov = _oval(x_door, win_cy, win_rw, win_rh, 28)

    for s, side in SIDES:
        name = f"door_{side}1_a"
        _drop_objects((name,))
        m = Batch()
        # Outer leaf panel with hole approximated cleanly via four bands + bevelled oval gold bezel
        x_lo, x_hi = x_door - w / 2 + 0.013, x_door + w / 2 - 0.013
        ya, yb = win_cy - win_rh, win_cy + win_rh
        xl, xr = x_door - win_rw, x_door + win_rw
        for xa, xb, y_b, y_t in (
            (x_lo, x_hi, y0, ya),
            (x_lo, x_hi, yb, y1),
            (x_lo, xl, ya, yb),
            (xr, x_hi, ya, yb),
        ):
            m.box("alloy", (xa + xb) / 2, (y_b + y_t) / 2, s * Z_CORE, xb - xa, y_t - y_b, 0.032, 0.002)
            # Outer gold diamond-lattice face with clean 1:1 metre UV tiling
            q_out = [(xa, y_b, s * Z_OUT), (xb, y_b, s * Z_OUT), (xb, y_t, s * Z_OUT), (xa, y_t, s * Z_OUT)]
            uv_out = [((u - x_lo) * 0.9, (v - y0) * 0.9) for u, v, _ in q_out]
            m.face("gold_lattice", q_out if s > 0 else q_out[::-1], uv_out if s > 0 else uv_out[::-1])
            q_in = [(xa, y_b, s * Z_IN), (xb, y_b, s * Z_IN), (xb, y_t, s * Z_IN), (xa, y_t, s * Z_IN)]
            m.face("wood_dark", q_in[::-1] if s > 0 else q_in)
        # Fill the 4 corners between oval & rectangular hole on both faces
        for i in range(len(ov)):
            p0 = ov[i - 1]
            p1 = ov[i]
            cx_q = xr if (p0[0] + p1[0]) / 2 >= x_door else xl
            cy_q = yb if (p0[1] + p1[1]) / 2 >= win_cy else ya
            tri_o = [(p0[0], p0[1], s * Z_OUT), (p1[0], p1[1], s * Z_OUT), (cx_q, cy_q, s * Z_OUT)]
            uv_t = [((u - x_lo) * 0.9, (v - y0) * 0.9) for u, v, _ in tri_o]
            m.face("gold_lattice", tri_o if s > 0 else tri_o[::-1], uv_t if s > 0 else uv_t[::-1])
            tri_i = [(p0[0], p0[1], s * Z_IN), (p1[0], p1[1], s * Z_IN), (cx_q, cy_q, s * Z_IN)]
            m.face("wood_dark", tri_i[::-1] if s > 0 else tri_i)
        # Raised gold metallic oval frame & recessed tinted glazing
        r_out = [(u, v, s * (Z_OUT + 0.004)) for u, v in ov]
        r_mid = [(x_door + (u - x_door) * 0.92, win_cy + (v - win_cy) * 0.94, s * (Z_OUT + 0.002)) for u, v in ov]
        r_gl = [(x_door + (u - x_door) * 0.90, win_cy + (v - win_cy) * 0.92, s * Z_CORE) for u, v in ov]
        r_in = [(u, v, s * (Z_IN - 0.002)) for u, v in ov]
        m.join("gold", r_out, r_mid)
        m.join("rubber", r_mid, r_gl)
        m.join("alloy", r_gl, r_in)
        m.face("train_glass", r_gl if s > 0 else r_gl[::-1])
        # Door vertical edge rubber seals
        for xe in (x_door - w / 2 + 0.0065, x_door + w / 2 - 0.0065):
            m.box("rubber", xe, cy, s * Z_CORE, 0.013, h, 0.036, 0.002)
        m.emit(name, (x_door, 1.13, s * (1.435 - INSET)), strokeX=stroke, castShadow=True)


def gold_stripes_and_decals(car):
    """Twin thin horizontal gold lines on all-red body + decorative gold jamb strips + decals node."""
    m = Batch()
    spec = car["premiumSpec"]
    for s, _ in SIDES:
        # Gold lattice jamb strips flanking the door opening (x = 4.18..4.45 and 5.55..5.82)
        for xa, xb in ((4.18, 4.44), (5.56, 5.82)):
            pts = [(xa, 1.00, s * (Z_SKIN + 0.0014)), (xb, 1.00, s * (Z_SKIN + 0.0014)), (xb, 3.04, s * (Z_SKIN + 0.0014)), (xa, 3.04, s * (Z_SKIN + 0.0014))]
            uv = [((u - xa) * 1.1, (v - 1.0) * 0.9) for u, v, _ in pts]
            m.face("gold_lattice", pts if s > 0 else pts[::-1], uv if s > 0 else uv[::-1])
        # Horizontal gold header bar over door (no commercial text!)
        m.box("gold", 5.00, 3.07, s * (Z_SKIN + 0.0018), 1.66, 0.055, 0.002)
        # Upper frieze gold line (above panoramic windows)
        m.box("gold", 0.0, 3.13, s * (Z_SKIN + 0.0014), 18.22, 0.022, 0.0018)
        # Mid gold belt directly beneath panoramic windows (breaks cleanly at door x=4.44..5.56)
        for xa, xb in ((-9.11, 4.18), (5.82, 9.11)):
            m.box("gold", (xa + xb) / 2, 1.77, s * (Z_SKIN + 0.0014), xb - xa, 0.036, 0.0018)
            m.box("gold", (xa + xb) / 2, 1.07, s * (Z_SKIN + 0.0014), xb - xa, 0.026, 0.0018)
        # Gold car number 8551 + gold '6' marker centered on red pier [3.83, 4.18]
        m.plate((-s * 0.40, 1.48, s * (Z_SKIN + 0.0020)), (s, 0, 0), 0.46, 0.16, spec["numRect"], k="decals")
        m.plate((4.005, 2.38, s * (Z_SKIN + 0.0020)), (s, 0, 0), 0.19, 0.27, spec["carNoRect"], k="decals")
    m.emit("body_decals")


def _premium_seat(m, x, z_center, d, s, count):
    sw = 0.48
    gap = 0.04
    total = count * sw + (count - 1) * gap
    h = FLOOR + 0.44
    top = FLOOR + 1.24
    m.lathe("graphite", (x, FLOOR, z_center), (0, 1, 0), [(0, 0.14), (0.02, 0.13), (0.04, 0.08), (0.28, 0.08)], 18)
    m.box("graphite", x, FLOOR + 0.30, z_center, 0.38, 0.04, total * 0.72, 0.01, 2)
    for i in range(count):
        zc = z_center + (i - (count - 1) / 2) * (sw + gap)
        m.box("velour_prem", x + d * 0.02, h - 0.05, zc, 0.50, 0.13, sw - 0.01, 0.045, 4)
        # Recline backward: tilt = +d * 0.16 (for d=-1 facing -X, top leans toward +X!)
        tilt_p = d * 0.16
        m.box("velour_prem", x - d * 0.18, (h + top - 0.08) / 2, zc, 0.12, top - h - 0.06, sw - 0.02, 0.045, 4, tilt_p)
        # Signature flared winged headrest with forward side bolsters & curved red trim band (NO logo/text)
        m.box("velour_prem", x - d * 0.24, top - 0.12, zc, 0.12, 0.26, sw + 0.06, 0.04, 4, tilt_p)
        # Winged side bolsters wrapping forward around both sides of the headrest (after premium_seat.jpg)
        for ws in BOTH:
            wz = zc + ws * (sw / 2 + 0.015)
            m.box("velour_prem", x - d * 0.165, top - 0.12, wz, 0.16, 0.23, 0.068, 0.026, 3, tilt_p)
            # Subtle cream/ivory outer cheek shell tucked along wing flank
            m.box("ivory", x - d * 0.215, top - 0.12, wz + ws * 0.036, 0.048, 0.175, 0.008, 0.004, 2, tilt_p)
        # Smooth matte dark headrest cushion pad (NO crown/bird/text)
        m.box("desk_dark", x - d * 0.174, top - 0.10, zc, 0.024, 0.165, sw * 0.56, 0.010, 3, tilt_p)
        # Curved crimson-red crescent trim clearly proud of the front of the headrest pad (NO text)
        n_arc = 16
        hw_r = sw * 0.27
        arc_front = []
        for k in range(n_arc + 1):
            u = -1.0 + 2.0 * k / n_arc
            droop = 0.034 * cos(u * pi / 2)
            arc_front.append((u * hw_r, -0.075 - droop))
        for k in range(n_arc, -1, -1):
            u = -1.0 + 2.0 * k / n_arc
            droop = 0.022 * cos(u * pi / 2)
            arc_front.append((u * hw_r, -0.046 - droop))
        cx_r, cy_r = x - d * 0.156, top - 0.10
        def _pt_r(lx, ly, lz):
            return (cx_r + lx * cos(tilt_p) - ly * sin(tilt_p), cy_r + lx * sin(tilt_p) + ly * cos(tilt_p), zc + lz)
        arc_front = arc_front[::-1]
        m.solid("head_red", [_pt_r(-0.012, ly, zl) for zl, ly in arc_front], [_pt_r(0.012, ly, zl) for zl, ly in arc_front])
        # Rear hard shell
        m.box("desk_dark", x - d * 0.275, (h + top - 0.12) / 2, zc, 0.032, top - h - 0.10, sw, 0.012, 3, tilt_p)
    # Polished gold ball grab handle on outer aisle shoulder corner
    z_aisle = z_center - s * (total / 2 + 0.01)
    m.rod("gold", (x - d * 0.25, top - 0.02, z_aisle), (x - d * 0.25, top + 0.04, z_aisle), 0.012, 12)
    m.lathe(
        "gold",
        (x - d * 0.25, top + 0.035, z_aisle),
        (0, 1, 0),
        [(0.032 * (1 - cos(t)), max(0.002, 0.032 * sin(t))) for t in (k * pi / 10 for k in range(11))],
        16,
    )
    arm_zs = [z_center - total / 2 - 0.02, z_center + total / 2 + 0.02]
    if count == 2:
        arm_zs.append(z_center)
    for az in arm_zs:
        m.box("desk_dark", x + d * 0.02, h + 0.19, az, 0.36, 0.040, 0.056, 0.012, 3)
        if az != z_center:
            ws = 1 if az > z_center else -1
            m.box("ivory", x - d * 0.04, h + 0.06, az + ws * 0.026, 0.16, 0.18, 0.012, 0.005, 2)


def saloon_premium():
    _drop_objects(("saloon_floor", "saloon_ceiling", "saloon_fittings", "saloon_seats", "saloon_benches", "luggage_racks", "tsurikawa", "saloon_end_front", "saloon_end_rear", "gangway_door_front", "gangway_door_rear"))
    m_seats, m_floor, m_ceil, m_fit, m_lcd = Batch(), Batch(), Batch(), Batch(), Batch()
    # Concentric beige carpet + grey runner
    m_floor.face("carpet_prem", [(-9.05, FLOOR + 0.001, 1.30), (9.05, FLOOR + 0.001, 1.30), (9.05, FLOOR + 0.001, -1.30), (-9.05, FLOOR + 0.001, -1.30)], [(-9, 1.3), (9, 1.3), (9, -1.3), (-9, -1.3)])
    m_floor.face("aisle_prem", [(-9.05, FLOOR + 0.0025, 0.40), (9.05, FLOOR + 0.0025, 0.40), (9.05, FLOOR + 0.0025, -0.40), (-9.05, FLOOR + 0.0025, -0.40)], [(-9, 0.0), (9, 0.0), (9, 1.0), (-9, 1.0)])
    # Dark wood/charcoal ceiling with twin warm linear indirect light strips & central slatted duct
    for s in BOTH:
        m_ceil.box("ceiling", 0.0, 3.39, s * 0.68, 18.0, 0.025, 0.88)
        m_ceil.box("cove_light", 0.0, 3.368, s * 0.50, 17.6, 0.014, 0.075, 0.004)
        m_fit.box("wood_dark", 0.0, 2.98, s * 1.12, 17.8, 0.028, 0.30, 0.006)
        m_fit.box("gold", 0.0, 2.985, s * 0.97, 17.8, 0.032, 0.022, 0.006)
        for xc in (-8.2, -6.2, -4.2, -2.2, -0.2, 1.8, 3.8, 6.4, 8.2):
            m_fit.box("curtain", xc, 2.45, s * 1.29, 0.16, 0.88, 0.018)
    m_ceil.box("frit", 0.0, 3.42, 0.0, 18.0, 0.012, 0.54)
    for i in range(7):
        m_ceil.box("vane", 0.0, 3.395, -0.21 + i * 0.07, 18.0, 0.020, 0.008)

    # 13 rows of 2+1 seating (x in [-8.3..+3.7] -> 39 + 1 accessible = 40 capacity visual)
    rows_x = [-8.2 + i * 0.98 for i in range(13)]
    for i, rx in enumerate(rows_x):
        _premium_seat(m_seats, rx, -0.78, -1, -1, 2)
        if i < 12:
            _premium_seat(m_seats, rx, 0.98, -1, 1, 1)

    # Vestibule partition wall beside the door (x = 4.10 m) + gloss-black LCD surround (NO logo!)
    for s in BOTH:
        m_fit.box("wood_dark", 4.10, FLOOR + 1.10, s * 0.86, 0.05, 2.20, 0.82)
        m_fit.box("gold", 4.10, FLOOR + 1.10, s * 0.45, 0.055, 2.20, 0.022)
    m_fit.box("wood_dark", 4.10, 3.16, 0.0, 0.05, 0.48, 2.52)
    # Gloss-black wide housing holding lcd_premium facing saloon (-X)
    m_fit.box("bezel", 4.04, 3.09, 0.0, 0.06, 0.38, 1.06, 0.012, 3)
    m_lcd.panel("lcd_premium", (4.006, 3.09, 0.0), (0, 0, 1), UP, 0.62, 0.349)

    # End bulkheads
    for d in BOTH:
        ex = d * 9.02
        for s in BOTH:
            m_fit.box("wood_dark", ex, 2.28, s * 0.85, 0.04, 2.26, 0.90)
        m_fit.box("wood_dark", ex, 3.24, 0.0, 0.04, 0.36, 0.80)
        m_fit.box("wood_dark", ex + d * 0.02, 2.10, 0.0, 0.025, 1.90, 0.78)

    m_seats.emit("saloon_seats")
    m_floor.emit("saloon_floor")
    m_ceil.emit("saloon_ceiling")
    m_fit.emit("saloon_fittings")
    m_lcd.emit("saloon_lcd_door")


def build(car):
    with plain():
        rebuild_gold_door(car)
        gold_stripes_and_decals(car)
        saloon_premium()
