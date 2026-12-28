"""PRiVACE reserved-seat car (T2350 form: 2350 in set 2300F, 2359 in set 9304F).

Features built here without modifying common/:
- Central double-leaf sliding door rebuilt with elongated split diamond (rhombus) glass + gold pinstripe frame
  and matching lower gold stripe across door leaves (exact pivot and strokeX so audit.py sweeps match).
- Vertical side LCD inside the rounded window immediately left of the door on each side
  (L at +1.85 m, R at -1.85 m) with slim matte-silver aluminum bezel.
- Staggered 2+1 sculpted olive-green velour high-back seats with wrap-around winged ear bolsters,
  warm medium-walnut matte outer privacy shells, smoothly draped warm ivory headrest cloths (no logo),
  pale ash-wood armrest caps and wide brushed-silver U-shaped aisle grab handles (40 seats, 7+7 rows).
- Bright pale ash-wood and off-white interior walls/partitions/ceiling, translucent frosted glass
  luggage shelves, light silver slatted AC grille, full-width warm khaki-olive ribbed carpet,
  closed cream/taupe gangway doors and wheelchair bay / luggage rack.
- Gold car number decals (2350) + continuous gold lower pinstripe on body_decals (no commercial logo).
"""

import bpy
from kit import BOTH, SIDES, UP, Batch, plain, rounded

FLOOR = 1.150
WALL = 1.268
INSET = 0.0795  # body.inset for Hankyu 2.78 m width; parts.build runs in true coordinates
Z_OUT = 1.453 - 0.032 - INSET
Z_IN = 1.4165 - 0.032 - INSET
Z_CORE = 1.435 - 0.032 - INSET


def rebuild_diamond_door(car):
    d_spec = car["doors"]
    w = d_spec["leaf"]
    h = d_spec["height"]
    cy = d_spec["centerY"]
    y0, y1 = cy - h / 2, cy + h / 2
    x_door = d_spec["x"][0]
    yc = 2.26
    dy = 0.56
    xi = 0.022
    xo = 0.405
    g_in = 0.032
    for s, side in SIDES:
        for d, letter in ((1, "a"), (-1, "b")):
            name = f"door_{side}1_{letter}"
            old = bpy.data.objects.get(name)
            if old is not None:
                mesh = old.data
                bpy.data.objects.remove(old, do_unlink=True)
                if mesh.users == 0:
                    bpy.data.meshes.remove(mesh)
            m = Batch()
            c = x_door + d * w / 2
            yb, yt = yc - dy, yc + dy

            def pt(u, y, z):
                return (x_door + d * u, y, s * z)

            def skin_quad(pts, mat, z, face_side):
                start = len(m.faces)
                m.face(mat, [pt(u, y, z) for u, y in pts])
                m.face_out(start, face_side)

            a0, a1 = 0.013, w - 0.013
            for z_mat, z_a, side_dir in (("maroon", Z_OUT, s), ("privace_shell", Z_IN, -s)):
                skin_quad([(a0, y0), (a1, y0), (a1, yb), (a0, yb)], z_mat, z_a, side_dir)
                skin_quad([(a0, yt), (a1, yt), (a1, y1), (a0, y1)], z_mat, z_a, side_dir)
                skin_quad([(a0, yb), (xi, yb), (xi, yt), (a0, yt)], z_mat, z_a, side_dir)
                skin_quad([(xo, yb), (a1, yb), (a1, yt), (xo, yt)], z_mat, z_a, side_dir)
                skin_quad([(xi, yb), (xo, yb), (xo, yc)], z_mat, z_a, side_dir)
                skin_quad([(xo, yc), (xo, yt), (xi, yt)], z_mat, z_a, side_dir)
            for u0, u1, ya, yb_ in ((a0, a1, y0, yb), (a0, a1, yt, y1), (a0, xi, yb, yt), (xo, a1, yb, yt)):
                m.box("alloy", x_door + d * (u0 + u1) / 2, (ya + yb_) / 2, s * Z_CORE, abs(u1 - u0), yb_ - ya, 0.032, 0.002)
            for tri in ([(xi, yb), (xo, yb), (xo, yc)], [(xo, yc), (xo, yt), (xi, yt)]):
                m.solid("alloy", [pt(u, y, Z_IN + 0.002) for u, y in tri], [pt(u, y, Z_OUT - 0.002) for u, y in tri])
            for u in (0.0065, w - 0.0065):
                m.box("rubber", x_door + d * u, cy, s * Z_CORE, 0.013, h, 0.036, 0.002)
            m.box("gold", x_door + d * (w - 0.030), cy, s * (Z_OUT + 0.0012), 0.018, h - 0.02, 0.0015)
            m.box("gold", x_door + d * 0.024, cy, s * (Z_OUT + 0.0012), 0.012, h - 0.02, 0.0015)
            # Carry lower horizontal gold pinstripe cleanly across each closed door leaf.
            m.box("gold", c, 1.417, s * (Z_OUT + 0.0013), w - 0.026, 0.022, 0.0015)
            m.face("inox", [pt(a0, y0 + 0.004, Z_IN - 0.0008), pt(a0, 1.27, Z_IN - 0.0008), pt(a1, 1.27, Z_IN - 0.0008), pt(a1, y0 + 0.004, Z_IN - 0.0008)])
            outer = [(xi, yb), (xo, yc), (xi, yt)]
            inner = [(xi + g_in * 0.55, yb + g_in * 1.4), (xo - g_in * 1.25, yc), (xi + g_in * 0.55, yt - g_in * 1.4)]
            for z0, z1, mat in (
                (Z_OUT + 0.0052, Z_OUT + 0.001, "gold"),
                (Z_OUT + 0.001, Z_CORE, "rubber"),
                (Z_IN - 0.001, Z_IN - 0.002, "alloy"),
            ):
                m.join(mat, [pt(u, y, z0) for u, y in outer], [pt(u, y, z1) for u, y in inner])
            m.join("gold", [pt(u, y, Z_OUT + 0.0052) for u, y in outer], [pt(u, y, Z_OUT + 0.0052) for u, y in inner])
            for t in (0.42, 0.70):
                p_bot = (xi + (xo - xi) * t, yb + (yc - yb) * t)
                p_top = (xi + (xo - xi) * t, yt - (yc - yb) * t)
                m.rod("gold", pt(p_bot[0], p_bot[1], Z_OUT + 0.0015), pt(p_top[0], p_top[1], Z_OUT + 0.0015), 0.0048, 8)
            for sgn in (-1, 1):
                m.rod("gold", pt(xi + 0.01, yc, Z_OUT + 0.0015), pt(xi + (xo - xi) * 0.70, yc + sgn * dy * 0.30, Z_OUT + 0.0015), 0.0048, 8)
            m.face("train_glass", [pt(u, y, Z_CORE) for u, y in inner])
            m.emit(name, (c, 1.13, s * (1.435 - INSET)), strokeX=d * w, castShadow=True)


def side_lcd(car):
    mat = car["privace"].get("lcdMaterial", "side_led")
    for s, side in SIDES:
        x = -s * 1.85
        w, h = 0.556, 0.334
        y = 2.665
        z = s * (1.448 - INSET)
        b_frame = Batch()
        # Slim matte-silver rounded bezel matching real window-mounted display housing
        b_frame.box("sash", x, y, z - s * 0.010, w + 0.024, h + 0.024, 0.018, 0.005, 3)
        b_frame.box("frit", x, y, z - s * 0.006, w + 0.008, h + 0.008, 0.012, 0.002, 2)
        b_frame.emit(f"privace_lcd_frame_{side}")
        pane = Batch()
        pane.panel(mat, (x, y, z + s * 0.003), (s, 0, 0), UP, w, h)
        pane.emit(f"sign_dest_side_{side}")


def privace_seat(m, x, z_center, d, s, count):
    """Sculpted high-back olive-green velour seat inside a continuous wrap-around walnut shell."""
    sw = 0.43 if count == 2 else 0.46
    gap = 0.03
    total_w = count * sw + (count - 1) * gap
    h = FLOOR + 0.44
    top = FLOOR + 1.18
    y_p = h + 0.37
    tilt = d * 0.14  # kit.box: +tilt leans top rearward (-X) when facing +X

    def rx(y):
        return x - d * (0.296 + (y - y_p) * 0.14)

    # Pedestal & base frame
    m.lathe("graphite", (x, FLOOR, z_center), (0, 1, 0), [(0, 0.14), (0.02, 0.13), (0.04, 0.085), (0.29, 0.085)], 20)
    m.box("graphite", x, FLOOR + 0.30, z_center, 0.36, 0.04, total_w - 0.08, 0.01, 2)
    # Single continuous matte deep-walnut rear shell wrapping full unit width from below seat pan to top rim
    m.box("privace_shell", x - d * (0.278 - 0.04 * 0.14), y_p - 0.04, z_center, 0.036, 0.86, total_w + 0.068, 0.016, 4, tilt)
    for i in range(count):
        zc = z_center + (i - (count - 1) / 2) * (sw + gap)
        # Plush seat cushion & contoured front bullnose
        m.box("privace_velour", x + d * 0.02, h - 0.06, zc, 0.48, 0.135, sw - 0.01, 0.045, 5, d * 0.03)
        # Tall continuous plush olive-green backrest + lumbar bolster (flush inside rear shell)
        m.box("privace_velour", x - d * (0.195 - 0.02 * 0.14), y_p - 0.02, zc, 0.13, 0.64, sw - 0.015, 0.046, 5, tilt)
        m.box("privace_velour", x - d * (0.125 + (h + 0.16 - y_p) * 0.14), h + 0.16, zc, 0.055, 0.15, sw - 0.04, 0.025, 4, tilt)
        # Upper headrest pillow strictly forward of outer walnut back face
        y_hr = top - 0.12
        dy_hr = y_hr - y_p
        m.box("privace_velour", x - d * (0.192 + dy_hr * 0.14), y_hr, zc, 0.125, 0.21, sw - 0.04, 0.042, 5, tilt)
        # Soft draped warm ivory headrest cloth hugging front & rounded top lip (never pokes through back)
        y_hf = top - 0.115
        m.box("headcloth", x - d * (0.126 + (y_hf - y_p) * 0.14), y_hf, zc, 0.022, 0.23, sw - 0.10, 0.011, 4, tilt)
        y_ht = top + 0.002
        m.box("headcloth", x - d * (0.184 + (y_ht - y_p) * 0.14), y_ht, zc, 0.108, 0.024, sw - 0.10, 0.012, 4, tilt)
        # Inner divider / window-side winged ear bolsters
        for ws in BOTH:
            zw = zc + ws * (sw / 2 + 0.008)
            is_aisle_outer = (ws == -s) and ((count == 1) or (i == 0 and s > 0) or (i == count - 1 and s < 0))
            if is_aisle_outer:
                continue
            y_w = top - 0.17
            dy_w = y_w - y_p
            m.box("privace_shell", x - d * (0.16 + dy_w * 0.14), y_w, zw, 0.24, 0.34, 0.024, 0.012, 3, tilt)
            m.box("privace_velour", x - d * (0.145 + dy_w * 0.14), y_w, zw - ws * 0.014, 0.20, 0.30, 0.022, 0.010, 3, tilt)
            y_c = top + 0.006
            m.box("privace_velour", x - d * (0.155 + (y_c - y_p) * 0.14), y_c, zw - ws * 0.006, 0.21, 0.022, 0.028, 0.010, 3, tilt)
    # Single continuous waisted walnut aisle privacy wing (extruded CCW profile, >= 44 mm clear of |z|=0.29)
    z_aisle = z_center - s * (total_w / 2 + 0.024)
    prof_2d = [
        (rx(h + 0.02), h + 0.02),
        (x - d * 0.02, h + 0.02),
        (x + d * 0.075, h + 0.19),
        (x + d * 0.035, h + 0.30),
        (x + d * 0.015, h + 0.42),
        (x + d * 0.035, top - 0.26),
        (x + d * 0.015, top - 0.03),
        (x - d * 0.05, top + 0.02),
        (rx(top + 0.02), top + 0.02),
    ]
    pts_w = rounded([(px, py, 0) for px, py in prof_2d], 0.030, 4)
    m.solid(
        "privace_shell",
        [(p.x, p.y, z_aisle - 0.016) for p in pts_w],
        [(p.x, p.y, z_aisle + 0.016) for p in pts_w],
    )
    # Plush olive-green velour inner ear pad + rounded top rim inside aisle wing
    y_e = top - 0.165
    dy_e = y_e - y_p
    m.box("privace_velour", x - d * (0.105 + dy_e * 0.14), y_e, z_aisle + s * 0.020, 0.24, 0.30, 0.024, 0.010, 3, tilt)
    y_c = top + 0.012
    m.box("privace_velour", x - d * (0.13 + (y_c - y_p) * 0.14), y_c, z_aisle + s * 0.008, 0.26, 0.024, 0.030, 0.010, 3, tilt)
    # Wide horizontal U-shaped brushed-silver grab handle on rear outer face (matches privace_inside_wide.jpg)
    y_h = top - 0.15
    x_rear = rx(y_h)
    hx_in = x_rear + d * 0.012
    hx_out = x_rear - d * 0.056
    z_h0 = z_aisle + s * 0.045
    z_h1 = z_aisle + s * 0.255
    m.tube("chrome", rounded([
        (hx_in, y_h, z_h0),
        (hx_out, y_h, z_h0),
        (hx_out, y_h, z_h1),
        (hx_in, y_h, z_h1),
    ], 0.024, 4), 0.011, 12)
    # Armrests tucked cleanly inside the privacy shell planes (zero outer clipping).
    arm_specs = [
        (z_aisle + s * 0.036, x + d * 0.11, 0.26, 0.042),          # aisle side, recessed inside shell
        (z_center + s * (total_w / 2 + 0.008), x + d * 0.06, 0.30, 0.046),  # window side
    ]
    if count == 2:
        arm_specs.append((z_center, x + d * 0.06, 0.30, 0.042))
    for az, ax, aw, adz in arm_specs:
        m.box("privace_wood", ax, h + 0.19, az, aw, 0.032, adz, 0.012, 3)
        m.box("privace_shell", ax - d * 0.04, h + 0.08, az, 0.15, 0.20, max(0.030, adz - 0.008), 0.008, 2)


def saloon_privace(car):
    for old_name in ("saloon_ceiling", "saloon_fittings", "saloon_floor"):
        old_obj = bpy.data.objects.get(old_name)
        if old_obj is not None:
            mesh = old_obj.data
            bpy.data.objects.remove(old_obj, do_unlink=True)
            if mesh.users == 0:
                bpy.data.meshes.remove(mesh)
    m_seats, m_shell, m_floor, m_ceil, m_fit = Batch(), Batch(), Batch(), Batch(), Batch()
    # 1. Floor: warm khaki-olive ribbed carpet across full width of both cabins + light stone tile vestibule
    m_floor.face("floor_privace", [(-9.05, FLOOR + 0.001, 1.29), (9.05, FLOOR + 0.001, 1.29), (9.05, FLOOR + 0.001, -1.29), (-9.05, FLOOR + 0.001, -1.29)], [(-9, 1.3), (9, 1.3), (9, -1.3), (-9, -1.3)])
    for x0, x1 in ((-9.00, -1.15), (1.15, 9.00)):
        # Swap U/V so carpet ribs run transversely across the aisle (matches real PRiVACE).
        m_floor.face("carpet", [(x0, FLOOR + 0.0025, 1.26), (x1, FLOOR + 0.0025, 1.26), (x1, FLOOR + 0.0025, -1.26), (x0, FLOOR + 0.0025, -1.26)], [(0, x0 * 1.4), (0, x1 * 1.4), (2.8, x1 * 1.4), (2.8, x0 * 1.4)])
    m_floor.face("aisle", [(-1.15, FLOOR + 0.0028, 1.26), (1.15, FLOOR + 0.0028, 1.26), (1.15, FLOOR + 0.0028, -1.26), (-1.15, FLOOR + 0.0028, -1.26)], [(0, 0), (2, 0), (2, 2), (0, 2)])
    for s in BOTH:
        m_floor.box("inox", 0, FLOOR + 0.004, s * 1.24, 1.29, 0.010, 0.08, 0.002)
        for t in range(5):
            m_floor.box("graphite", 0, FLOOR + 0.009, s * (1.215 + 0.014 * t), 1.26, 0.0015, 0.004)
        m_floor.box("skirting", 0, FLOOR + 0.055, s * (WALL - 0.006), 18.0, 0.11, 0.012, 0.002)
    # 2. Central vestibule partitions at x = ±1.15 m (pale ash-wood + clear glass + off-white header)
    for d in BOTH:
        px = d * 1.15
        for s in BOTH:
            m_shell.box("privace_wood", px, FLOOR + 0.56, s * 0.84, 0.05, 1.12, 0.84, 0.008, 2)
            m_shell.box("privace_wood", px, FLOOR + 1.68, s * 1.18, 0.05, 1.12, 0.16, 0.006, 2)
            m_shell.box("alloy", px, FLOOR + 1.13, s * 0.84, 0.06, 0.025, 0.84, 0.004)
            m_shell.box("alloy", px, FLOOR + 1.66, s * 0.44, 0.055, 1.10, 0.030, 0.006)
            m_shell.face("glass_door", [(px, FLOOR + 1.14, s * 0.455), (px, FLOOR + 1.14, s * 1.10), (px, FLOOR + 2.18, s * 1.10), (px, FLOOR + 2.18, s * 0.455)])
        m_shell.box("privace_white", px, FLOOR + 2.16, 0, 0.055, 0.24, 2.52, 0.006)
        m_shell.box("alloy", px, FLOOR + 2.04, 0, 0.06, 0.024, 0.90, 0.004)
    # 3. Staggered 2+1 high-back winged ear seats (40 seats across 7+7 rows)
    rows_x = [1.85, 2.90, 3.95, 5.00, 6.05, 7.10, 8.15]
    for i, rx in enumerate(rows_x):
        privace_seat(m_seats, rx, 0.82, 1, 1, 2)
        if i > 0:
            privace_seat(m_seats, rx, -1.02, 1, -1, 1)
    for i, rx in enumerate([-v for v in rows_x]):
        privace_seat(m_seats, rx, -0.82, 1, -1, 2)
        if i > 0:
            privace_seat(m_seats, rx, 1.02, 1, 1, 1)
    # Luggage rack in -X cabin at x = -1.85, R side (+Z): pale ash-wood shelves + white back + chrome rail
    for y_s in (FLOOR + 0.08, FLOOR + 0.86, FLOOR + 1.54):
        m_fit.box("privace_wood", -1.85, y_s, 0.96, 0.72, 0.032, 0.56, 0.008, 2)
    for dx in (-0.34, 0.34):
        m_fit.box("privace_wood", -1.85 + dx, FLOOR + 0.85, 0.96, 0.032, 1.56, 0.56, 0.008, 2)
    m_fit.box("privace_white", -1.85, FLOOR + 0.85, 1.24, 0.68, 1.52, 0.018, 0.004)
    m_fit.rod("chrome", (-2.18, FLOOR + 0.95, 0.70), (-1.52, FLOOR + 0.95, 0.70), 0.012, 12)
    # Wheelchair bay grab rails in +X cabin at x = +1.85, L side (-Z)
    m_fit.tube("chrome", rounded([(1.50, FLOOR + 0.78, -WALL + 0.01), (1.50, FLOOR + 0.78, -WALL + 0.09), (2.20, FLOOR + 0.78, -WALL + 0.09), (2.20, FLOOR + 0.78, -WALL + 0.01)], 0.04, 5), 0.014, 12)
    m_fit.box("maroon", 1.85, FLOOR + 0.78, -WALL + 0.09, 0.56, 0.055, 0.06, 0.02, 4)
    # Subtle vertical wall pier seams and compact dark coat hooks between windows
    for s in BOTH:
        for wx in (-7.625, -6.575, -5.525, -4.475, -3.425, -2.375, 2.375, 3.425, 4.475, 5.525, 6.575, 7.625):
            m_fit.box("privace_shell", wx, 2.28, s * (WALL - 0.003), 0.012, 1.20, 0.008)
            m_fit.box("graphite", wx, 2.08, s * (WALL - 0.016), 0.030, 0.085, 0.024, 0.004, 2)
    # 4. Bright ceiling: pale ash-wood cornice, off-white ceiling, cove lighting, translucent frosted glass racks, silver AC grille
    for s in BOTH:
        beam = [(2.96, 1.26), (2.99, 1.18), (3.18, 1.15), (3.30, 1.17), (3.34, 1.26)]
        pts_a = [(-9.05, y, s * z) for y, z in beam]
        pts_b = [(9.05, y, s * z) for y, z in beam]
        m_ceil.strip("privace_wood", *((pts_a, pts_b) if s > 0 else (pts_b, pts_a)))
        m_ceil.box("cove_light", 0, 3.315, s * 1.11, 18.0, 0.024, 0.045, 0.008, 3)
        for x0, x1 in ((-8.90, -1.25), (1.25, 8.90)):
            m_fit.box("privace_rack", (x0 + x1) / 2, 2.98, s * 1.07, x1 - x0, 0.018, 0.36, 0.004, 2)
            m_fit.box("alloy", (x0 + x1) / 2, 2.985, s * 0.89, x1 - x0, 0.032, 0.026, 0.008, 3)
        m_ceil.box("privace_white", 0, 3.43, s * 0.72, 18.1, 0.022, 0.82, 0.002)
        m_ceil.box("lamp", 0, 3.412, s * 0.56, 17.8, 0.012, 0.06, 0.004, 2)
    # Light brushed-silver slatted AC grille with transverse cross-bars
    m_ceil.box("alloy", 0, 3.46, 0, 18.1, 0.012, 0.62)
    for i in range(9):
        m_ceil.box("sash", 0, 3.428, -0.26 + i * 0.065, 18.1, 0.024, 0.008, 0.002)
    for gx in (-7.2, -5.4, -3.6, -1.8, 0.0, 1.8, 3.6, 5.4, 7.2):
        m_ceil.box("sash", gx, 3.426, 0, 0.024, 0.026, 0.58, 0.002)
    # 5. End bulkheads & closed gangway doors (zero overlap header + neutral info bar)
    for d in BOTH:
        ex = d * 9.02
        for s in BOTH:
            m_shell.box("privace_wood", ex, (FLOOR + 3.43) / 2, s * 0.82, 0.04, 3.43 - FLOOR, 0.92, 0.002)
        # Width 0.72 fits strictly inside |z|<=0.36 between side bulkheads (kills Z-fighting seam).
        m_shell.box("privace_white", ex, 3.24, 0, 0.04, 0.38, 0.72, 0.002)
        # Neutral unbranded vestibule info display frame above end door
        m_shell.box("frit", ex - d * 0.025, 3.22, 0, 0.016, 0.20, 0.58, 0.006, 2)
        m_shell.box("cove_light", ex - d * 0.034, 3.22, 0, 0.006, 0.14, 0.52, 0.002)
        m_shell.box("inox", ex + d * 0.02, FLOOR + 0.006, 0, 0.10, 0.012, 0.74, 0.003)
        door = Batch()
        w_d, h_d = 0.74, 1.90
        xd = ex + d * 0.04
        # Rest closed at z=0 so interior views never show open sky through gangway end.
        door.box("privace_shell", xd, FLOOR + 0.36, 0, 0.030, 0.72, w_d, 0.004)
        door.box("privace_white", xd, FLOOR + 1.31, 0, 0.030, 1.18, w_d, 0.004)
        door.box("inox", xd - d * 0.016, FLOOR + 0.72, 0, 0.008, 0.030, w_d - 0.02, 0.003)
        door.box("frit", xd - d * 0.014, FLOOR + 1.24, 0, 0.010, 1.00, 0.32, 0.03, 4)
        door.box("glass_door", xd, FLOOR + 1.24, 0, 0.034, 0.96, 0.28, 0.03, 4)
        door.emit("gangway_door_" + ("front" if d > 0 else "rear"), (xd, FLOOR, 0), slideZ=0.74)
    # 6. Exterior gold car numbers + continuous gold lower pinstripe (kept outside saloon_ via body_decals)
    rect_num = car["privace"]["numberRect"]
    rect_end = car["privace"]["endNumberRect"]
    m_decals = Batch()
    for s, _ in SIDES:
        m_decals.plate((-s * 4.55, 1.56, s * (1.4712 - INSET)), (s, 0, 0), 0.62, 0.145, rect_num, k="decals")
        m_decals.plate((s * 8.38, 3.09, s * (1.4712 - INSET)), (s, 0, 0), 0.44, 0.103, rect_end, k="decals")
        for x0, x1 in ((-9.148, -0.655), (0.655, 9.148)):
            m_decals.box("gold", (x0 + x1) / 2, 1.417, s * (1.4704 - INSET), x1 - x0, 0.022, 0.0014)
    m_decals.emit("body_decals")
    m_seats.emit("saloon_seats")
    m_shell.emit("saloon_end_front")
    m_floor.emit("saloon_floor")
    m_ceil.emit("saloon_ceiling")
    m_fit.emit("saloon_fittings")


def build(car):
    with plain():
        rebuild_diamond_door(car)
        side_lcd(car)
        saloon_privace(car)
