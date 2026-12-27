"""PRiVACE reserved-seat car (T2350 form: 2350 in set 2300F, 2359 in set 9304F).

Features built here without modifying common/:
- Central double-leaf sliding door rebuilt with split diamond (rhombus) glass + gold pinstripe frame
  (exact leaf width, height, recess, pivot and strokeX so audit.py sweeps match).
- Vertical side LCD inside the rounded window immediately left of the door on each side
  (L at +1.85 m, R at -1.85 m; upper ~44% LCD panel, lower clear glass).
- Staggered 2+1 green velour reclining seats with dark walnut privacy shells, white headrest covers
  (no commercial logo), chrome grab handles, armrests and pedestals (20 + 20 = 40 seats across 7+7 rows).
- Wheelchair bay & baggage rack where the two single seats are omitted beside the vestibule.
- Central vestibule glass-and-walnut partitions, dark walnut walls, striped carpet, indirect linear
  cove lighting, slatted central silver ceiling duct and low baggage shelves.
- Car number decals (no PRiVACE or Hankyu commercial logo/emblem).
"""

import bpy
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, plain, rounded, sin, spline

FLOOR = 1.150
WALL = 1.268
INSET = 0.0795  # body.inset for Hankyu 2.78 m width; parts.build runs in true coordinates
Z_OUT = 1.453 - 0.032 - INSET  # 1.3415
Z_IN = 1.4165 - 0.032 - INSET  # 1.3050
Z_CORE = 1.435 - 0.032 - INSET  # 1.3235


def rebuild_diamond_door(car):
    """Replace door_L1_a/b and door_R1_a/b with PRiVACE diamond-window leaves."""
    d_spec = car["doors"]
    w = d_spec["leaf"]  # 0.65
    h = d_spec["height"]  # 1.85
    cy = d_spec["centerY"]  # 2.0625
    y0, y1 = cy - h / 2, cy + h / 2
    x_door = d_spec["x"][0]  # 0.0
    # Diamond outer half-height = 0.49 m, outer half-width across closed doors = 0.44 m.
    # On each leaf (d = +1 -> x in [0, 0.65], d = -1 -> x in [-0.65, 0]), meeting edge is x_meet.
    # Straight chamfer cuts a triangle from inner edge x_in = 0.025 out to apex x_tip = 0.43 at y = 2.31.
    yc = 2.30
    dy = 0.48
    xi = 0.022
    xo = 0.425
    g_in = 0.032  # frame thickness inward toward glass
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
            x_edge_in = x_door + d * 0.013
            x_edge_out = x_door + d * (w - 0.013)
            # Outer rectangle minus half-diamond opening (clockwise/CCW quads clean for triangulation).
            # Split horizontally at y_bot = yc - dy, yc, y_top = yc + dy.
            yb, yt = yc - dy, yc + dy
            # Half-diamond points (inner edge -> outer apex -> inner edge):
            # Opening edge is at u = xi (near meeting edge) .. u = xo (at yc).
            def pt(u, y, z):
                return (x_door + d * u, y, s * z)

            def skin_quad(pts, mat, z, face_side):
                start = len(m.faces)
                m.face(mat, [pt(u, y, z) for u, y in pts])
                m.face_out(start, face_side)

            # Solid core + outer maroon + inner walnut panels around the triangular opening
            a0, a1 = 0.013, w - 0.013
            for z_mat, z_a, z_b, side_dir in (
                ("maroon", Z_OUT, None, s),
                ("wood_dark", Z_IN, None, -s),
            ):
                # Below diamond
                skin_quad([(a0, y0), (a1, y0), (a1, yb), (a0, yb)], z_mat, z_a, side_dir)
                # Above diamond
                skin_quad([(a0, yt), (a1, yt), (a1, y1), (a0, y1)], z_mat, z_a, side_dir)
                # Strip along meeting edge (a0..xi)
                skin_quad([(a0, yb), (xi, yb), (xi, yt), (a0, yt)], z_mat, z_a, side_dir)
                # Outer margin (xo..a1)
                skin_quad([(xo, yb), (a1, yb), (a1, yt), (xo, yt)], z_mat, z_a, side_dir)
                # Upper & lower triangular cheeks beside the slanted diamond edges
                skin_quad([(xi, yb), (xo, yb), (xo, yc)], z_mat, z_a, side_dir)
                skin_quad([(xo, yc), (xo, yt), (xi, yt)], z_mat, z_a, side_dir)
            # Core slab behind solid panels (approx perimeter + triangular cheeks)
            for u0, u1, ya, yb_ in (
                (a0, a1, y0, yb),
                (a0, a1, yt, y1),
                (a0, xi, yb, yt),
                (xo, a1, yb, yt),
            ):
                m.box("alloy", x_door + d * (u0 + u1) / 2, (ya + yb_) / 2, s * Z_CORE, abs(u1 - u0), yb_ - ya, 0.032, 0.002)
            for tri in ([(xi, yb), (xo, yb), (xo, yc)], [(xo, yc), (xo, yt), (xi, yt)]):
                m.solid(
                    "alloy",
                    [pt(u, y, Z_IN + 0.002) for u, y in tri],
                    [pt(u, y, Z_OUT - 0.002) for u, y in tri],
                )
            # Meeting & outer rubber seals
            for u in (0.0065, w - 0.0065):
                m.box("rubber", x_door + d * u, cy, s * Z_CORE, 0.013, h, 0.036, 0.002)
            # Vertical gold outer accent stripe (matching Hankyu doors)
            m.box("gold", x_door + d * (w - 0.030), cy, s * (Z_OUT + 0.0012), 0.018, h - 0.02, 0.0015)
            # Gold meeting edge line
            m.box("gold", x_door + d * 0.024, cy, s * (Z_OUT + 0.0012), 0.012, h - 0.02, 0.0015)
            # Stainless interior kick plate
            m.face("inox", [pt(a0, y0 + 0.004, Z_IN - 0.0008), pt(a0, 1.27, Z_IN - 0.0008), pt(a1, 1.27, Z_IN - 0.0008), pt(a1, y0 + 0.004, Z_IN - 0.0008)])
            # Half-diamond opening frame (gold outer rim, silver inner sash, dark gasket, glass pane)
            # Outer triangle of frame (slightly proud of skin)
            outer = [(xi, yb), (xo, yc), (xi, yt)]
            inner = [(xi + g_in * 0.55, yb + g_in * 1.4), (xo - g_in * 1.25, yc), (xi + g_in * 0.55, yt - g_in * 1.4)]
            # Connect outer rim -> inner glass edge on exterior
            for z0, z1, mat in (
                (Z_OUT + 0.0045, Z_OUT + 0.001, "gold"),
                (Z_OUT + 0.001, Z_CORE, "rubber"),
                (Z_IN - 0.001, Z_IN - 0.002, "alloy"),
            ):
                r_o = [pt(u, y, z0) for u, y in outer]
                r_i = [pt(u, y, z1) for u, y in inner]
                m.join(mat, r_o, r_i)
            # Front cap of the gold diamond frame
            r_f0 = [pt(u, y, Z_OUT + 0.0045) for u, y in outer]
            r_f1 = [pt(u, y, Z_OUT + 0.0045) for u, y in inner]
            m.join("gold", r_f0, r_f1)
            # Subtle decorative diagonal gold grille bars inside the diamond glass (PRiVACE motif, non-logo)
            for t in (0.42, 0.70):
                p_bot = (xi + (xo - xi) * t, yb + (yc - yb) * t)
                p_top = (xi + (xo - xi) * t, yt - (yc - yb) * t)
                m.rod("gold", pt(p_bot[0], p_bot[1], Z_OUT + 0.0015), pt(p_top[0], p_top[1], Z_OUT + 0.0015), 0.0045, 8)
            for sgn in (-1, 1):
                m.rod("gold", pt(xi + 0.01, yc, Z_OUT + 0.0015), pt(xi + (xo - xi) * 0.70, yc + sgn * dy * 0.30, Z_OUT + 0.0015), 0.0045, 8)
            # Clear train glass inside the half-diamond
            m.face("train_glass", [pt(u, y, Z_CORE) for u, y in inner])
            # Match exact pivot and strokeX expected by audit.py & runtime
            m.emit(name, (c, 1.13, s * (1.435 - INSET)), strokeX=d * w, castShadow=True)


def side_lcd(car):
    """Vertical side LCD mounted inside the upper half of the window left of the central door on each side."""
    # Point-symmetric: viewer facing L (-Z) sees +X to the left -> x = +1.85; facing R (+Z) sees -X to the left -> x = -1.85.
    mat = car["privace"].get("lcdMaterial", "side_led")
    for s, side in SIDES:
        x = -s * 1.85
        # Window is w=0.65, h=0.94, y=2.40 -> top=2.87, bot=1.93.
        # LCD occupies upper ~0.35 m height (aspect 1.66:1 -> 0.56 m x 0.336 m).
        w, h = 0.556, 0.334
        y = 2.665
        z = s * (1.448 - INSET)
        b_frame = Batch()
        b_frame.box("frit", x, y, z - s * 0.012, w + 0.044, h + 0.044, 0.024, 0.006, 3)
        b_frame.box("frit", x, y - h / 2 - 0.028, z - s * 0.008, w + 0.05, 0.018, 0.032, 0.004, 2)
        b_frame.emit(f"privace_lcd_frame_{side}")
        pane = Batch()
        pane.panel(mat, (x, y, z + s * 0.003), (s, 0, 0), UP, w, h)
        pane.emit(f"sign_dest_side_{side}")


def privace_seat(m, x, z_center, d, s, count, flip_shell=True):
    """Single or double PRiVACE reclining seat with walnut privacy shell, green velour and chrome handle.

    x: cushion centre X; z_center: seat group centre Z (signed); d: facing direction (+1 towards +X).
    s: side sign of window wall (-1 L, +1 R).
    """
    sw = 0.43 if count == 2 else 0.46  # width per seat
    gap = 0.03  # armrest/divider between double seats
    total_w = count * sw + (count - 1) * gap
    h = FLOOR + 0.44
    top = FLOOR + 1.15
    c = 0.24
    # Pedestal & base
    m.lathe("graphite", (x, FLOOR, z_center), (0, 1, 0), [(0, 0.14), (0.02, 0.13), (0.04, 0.085), (0.29, 0.085)], 20)
    m.box("graphite", x, FLOOR + 0.30, z_center, 0.36, 0.04, total_w - 0.08, 0.01, 2)
    # Individual seat cushions, backs & headrest covers
    for i in range(count):
        zc = z_center + (i - (count - 1) / 2) * (sw + gap)
        # Cushion
        m.box("privace_velour", x + d * 0.02, h - 0.06, zc, 0.48, 0.13, sw - 0.01, 0.045, 5, d * 0.03)
        # Backrest (tilted back by lean)
        m.box("privace_velour", x - d * 0.19, (h + top - 0.08) / 2, zc, 0.12, top - h - 0.05, sw - 0.02, 0.045, 5, -d * 0.17)
        # Headrest pillow + white cloth cover (no logo!)
        m.box("privace_velour", x - d * 0.245, top - 0.08, zc, 0.11, 0.24, sw - 0.08, 0.038, 4, -d * 0.14)
        m.box("headcloth", x - d * 0.215, top - 0.04, zc, 0.085, 0.23, sw - 0.14, 0.022, 4, -d * 0.14)
        # Back shell panel (walnut)
        m.box("walnut", x - d * 0.268, (h + top - 0.14) / 2, zc, 0.032, top - h - 0.10, sw + 0.01, 0.012, 3, -d * 0.16)
    # Curved wrap-around walnut privacy shell on the outer/aisle side & behind
    z_aisle = z_center - s * (total_w / 2 + 0.028)
    m.box("walnut", x - d * 0.10, (h + top - 0.08) / 2, z_aisle, 0.44, top - h - 0.12, 0.038, 0.016, 4)
    # Chrome grab handle on aisle upper corner of shell (curves rearward, staying >= 19 mm outside |z|=0.29 walkway)
    hx = x - d * 0.23
    m.tube("chrome", rounded([(hx, top - 0.16, z_aisle - s * 0.010), (hx - d * 0.045, top - 0.16, z_aisle - s * 0.012), (hx - d * 0.045, top - 0.36, z_aisle - s * 0.012), (hx, top - 0.36, z_aisle - s * 0.010)], 0.022, 4), 0.011, 10)
    # Armrests (outer, aisle, center divider)
    arm_zs = [z_center - total_w / 2 - 0.012, z_center + total_w / 2 + 0.012]
    if count == 2:
        arm_zs.append(z_center)
    for az in arm_zs:
        m.box("walnut", x + d * 0.02, h + 0.19, az, 0.34, 0.036, 0.056, 0.012, 3)
        m.box("graphite", x - d * 0.05, h + 0.08, az, 0.12, 0.20, 0.042, 0.008, 2)


def saloon_privace(car):
    # Remove empty placeholder nodes emitted by saloon_transverse before emitting PRiVACE interior
    for old_name in ("saloon_ceiling", "saloon_fittings", "saloon_floor"):
        old_obj = bpy.data.objects.get(old_name)
        if old_obj is not None:
            mesh = old_obj.data
            bpy.data.objects.remove(old_obj, do_unlink=True)
            if mesh.users == 0:
                bpy.data.meshes.remove(mesh)
    m_seats = Batch()
    m_shell = Batch()
    m_floor = Batch()
    m_ceil = Batch()
    m_fit = Batch()

    # 1. Floor: dark floor under seats + striped carpet aisle from end to end (split by central vestibule tile)
    m_floor.face("floor_privace", [(-9.05, FLOOR + 0.001, 1.29), (9.05, FLOOR + 0.001, 1.29), (9.05, FLOOR + 0.001, -1.29), (-9.05, FLOOR + 0.001, -1.29)], [(-9, 1.3), (9, 1.3), (9, -1.3), (-9, -1.3)])
    # Striped carpet along the two cabins (vestibule between -1.15 and +1.15 is stone tile)
    for x0, x1 in ((-9.00, -1.15), (1.15, 9.00)):
        m_floor.face("carpet", [(x0, FLOOR + 0.0025, 0.44), (x1, FLOOR + 0.0025, 0.44), (x1, FLOOR + 0.0025, -0.44), (x0, FLOOR + 0.0025, -0.44)], [(x0 * 0.8, 0), (x1 * 0.8, 0), (x1 * 0.8, 1.0), (x0 * 0.8, 1.0)])
    # Vestibule neutral stone floor tile
    m_floor.face("aisle", [(-1.15, FLOOR + 0.0028, 1.26), (1.15, FLOOR + 0.0028, 1.26), (1.15, FLOOR + 0.0028, -1.26), (-1.15, FLOOR + 0.0028, -1.26)], [(0, 0), (2, 0), (2, 2), (0, 2)])
    # Doorway thresholds (kept inside door pocket Z_IN=1.305 so leaves sweep clear)
    for s in BOTH:
        m_floor.box("inox", 0, FLOOR + 0.004, s * 1.24, 1.29, 0.010, 0.08, 0.002)
        for t in range(5):
            m_floor.box("graphite", 0, FLOOR + 0.009, s * (1.215 + 0.014 * t), 1.26, 0.0015, 0.004)
        # Baseboard skirting
        m_floor.box("skirting", 0, FLOOR + 0.055, s * (WALL - 0.006), 18.0, 0.11, 0.012, 0.002)

    # 2. Central vestibule partitions at x = ±1.15 m (separate single door vestibule from both cabins)
    for d in BOTH:
        px = d * 1.15
        for s in BOTH:
            # Side walnut pillar + glass upper screen beside central aisle (aisle half-width = 0.42 m)
            m_shell.box("walnut", px, FLOOR + 0.56, s * 0.84, 0.05, 1.12, 0.84, 0.008, 2)
            m_shell.box("walnut", px, FLOOR + 1.68, s * 1.18, 0.05, 1.12, 0.16, 0.006, 2)
            m_shell.box("alloy", px, FLOOR + 1.13, s * 0.84, 0.06, 0.025, 0.84, 0.004)
            m_shell.box("alloy", px, FLOOR + 1.66, s * 0.44, 0.055, 1.10, 0.030, 0.006)
            m_shell.face("glass_door", [(px, FLOOR + 1.14, s * 0.455), (px, FLOOR + 1.14, s * 1.10), (px, FLOOR + 2.18, s * 1.10), (px, FLOOR + 2.18, s * 0.455)])
        # Header beam above aisle opening
        m_shell.box("walnut", px, FLOOR + 2.16, 0, 0.055, 0.24, 2.52, 0.006)
        m_shell.box("alloy", px, FLOOR + 2.04, 0, 0.06, 0.024, 0.90, 0.004)

    # 3. 2+1 Seats (7 rows per cabin, staggered L/R between cabins; 1 single seat omitted per cabin = 40 seats)
    # Row X aligns directly with the 7 side windows on each end: ±1.85, ±2.90, ±3.95, ±5.00, ±6.05, ±7.10, ±8.15
    rows_x = [1.85, 2.90, 3.95, 5.00, 6.05, 7.10, 8.15]
    # +X cabin (facing +X = Osaka-umeda): 2-seater on R (+Z), 1-seater on L (-Z). Omit L row 0 (wheelchair bay).
    for i, rx in enumerate(rows_x):
        privace_seat(m_seats, rx, 0.82, 1, 1, 2)
        if i > 0:
            privace_seat(m_seats, rx, -1.02, 1, -1, 1)
    # -X cabin (facing +X = forward): 2-seater on L (-Z), 1-seater on R (+Z). Omit R row 0 (luggage rack).
    for i, rx in enumerate([-v for v in rows_x]):
        privace_seat(m_seats, rx, -0.82, 1, -1, 2)
        if i > 0:
            privace_seat(m_seats, rx, 1.02, 1, 1, 1)
    # Luggage rack shelf in -X cabin at x = -1.85, R side (+Z)
    for y_s in (FLOOR + 0.08, FLOOR + 0.86, FLOOR + 1.54):
        m_fit.box("walnut", -1.85, y_s, 0.96, 0.72, 0.032, 0.56, 0.008, 2)
    for dx in (-0.34, 0.34):
        m_fit.box("walnut", -1.85 + dx, FLOOR + 0.85, 0.96, 0.032, 1.56, 0.56, 0.008, 2)
    m_fit.rod("chrome", (-2.18, FLOOR + 0.95, 0.70), (-1.52, FLOOR + 0.95, 0.70), 0.012, 12)
    # Wheelchair grab bars in +X cabin at x = +1.85, L side (-Z)
    m_fit.tube("chrome", rounded([(1.50, FLOOR + 0.78, -WALL + 0.01), (1.50, FLOOR + 0.78, -WALL + 0.09), (2.20, FLOOR + 0.78, -WALL + 0.09), (2.20, FLOOR + 0.78, -WALL + 0.01)], 0.04, 5), 0.014, 12)
    m_fit.box("maroon", 1.85, FLOOR + 0.78, -WALL + 0.09, 0.56, 0.055, 0.06, 0.02, 4)

    # 4. Ceiling: warm ivory flat panels, indirect continuous linear cove lighting, slatted central silver duct
    for s in BOTH:
        # Cornice beam above the windows
        beam = [(2.96, 1.26), (2.99, 1.18), (3.18, 1.15), (3.30, 1.17), (3.34, 1.26)]
        pts_a = [(-9.05, y, s * z) for y, z in beam]
        pts_b = [(9.05, y, s * z) for y, z in beam]
        m_ceil.strip("walnut", *((pts_a, pts_b) if s > 0 else (pts_b, pts_a)))
        # Continuous linear warm-white cove light strip
        m_ceil.box("cove_light", 0, 3.315, s * 1.11, 18.0, 0.024, 0.045, 0.008, 3)
        # Side luggage shelf (low walnut tray with bright aluminum edge)
        for x0, x1 in ((-8.90, -1.25), (1.25, 8.90)):
            m_fit.box("walnut", (x0 + x1) / 2, 2.98, s * 1.07, x1 - x0, 0.026, 0.36, 0.006, 2)
            m_fit.box("alloy", (x0 + x1) / 2, 2.985, s * 0.89, x1 - x0, 0.036, 0.026, 0.008, 3)
        # Flat ceiling panels flanking the air duct
        m_ceil.box("ceiling", 0, 3.43, s * 0.72, 18.1, 0.022, 0.82, 0.002)
        m_ceil.box("lamp", 0, 3.412, s * 0.56, 17.8, 0.012, 0.06, 0.004, 2)
    # Central slatted silver air duct
    m_ceil.box("frit", 0, 3.46, 0, 18.1, 0.012, 0.62)
    for i in range(9):
        z = -0.26 + i * 0.065
        m_ceil.box("vane", 0, 3.428, z, 18.1, 0.024, 0.008, 0.002)

    # 5. Car-end walls (walnut lining + framed rounded end door window)
    for d in BOTH:
        ex = d * 9.02
        for s in BOTH:
            m_shell.box("walnut", ex, (FLOOR + 3.43) / 2, s * 0.82, 0.04, 3.43 - FLOOR, 0.92, 0.002)
        m_shell.box("walnut", ex, 3.24, 0, 0.04, 0.38, 0.76, 0.002)
        m_shell.box("inox", ex + d * 0.02, FLOOR + 0.006, 0, 0.10, 0.012, 0.74, 0.003)
        # Sliding gangway door (rests open/tucked to one side)
        door = Batch()
        w_d, h_d = 0.74, 1.90
        c_d = d * 0.74
        xd = ex + d * 0.04
        door.box("walnut", xd, FLOOR + h_d / 2, c_d, 0.030, h_d, w_d, 0.004)
        door.box("glass_door", xd, FLOOR + 1.24, c_d, 0.034, 0.96, 0.36, 0.04, 4)
        door.emit("gangway_door_" + ("front" if d > 0 else "rear"), (xd, FLOOR, c_d), slideZ=-c_d)

    # 6. Car number exterior plates (2350 or 2359) on maroon body — NO commercial PRiVACE/Hankyu logo!
    rect_num = car["privace"]["numberRect"]
    rect_end = car["privace"]["endNumberRect"]
    m_decals = Batch()
    for s, _ in SIDES:
        # 2359 is rotated 90 deg CW inside decals.png [1940, 1060, 104, 444]; swap right/up keeping outward normal (s,0,0)x(0,1,0)=(0,0,s).
        m_decals.plate((-s * 4.55, 1.56, s * (1.4712 - INSET)), (0, 1, 0), 0.145, 0.62, rect_num, up=(-s, 0, 0), k="decals")
        m_decals.plate((s * 8.38, 3.09, s * (1.4712 - INSET)), (0, 1, 0), 0.103, 0.44, rect_end, up=(-s, 0, 0), k="decals")
        # Continuous gold lower pinstripe proud of maroon skin (avoids z-fighting with 1.4695 wall face).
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
