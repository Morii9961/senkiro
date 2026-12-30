"""JR Hokkaido 733-3000 series bespoke geometry:
- High-cab painted metallic-silver front cap with protruding central gangway surround
- Glossy black wraparound windscreen visor + opaque dark no-cab backing bulkhead (no cab interior)
- Stepped JR Hokkaido light-green (#6ec038) front band sitting higher than the side waist band
- Upper forehead dual-optic housings (inner white headlight + outer red LED taillight) flanking the front LED
- Lower waist dual-projector headlight housings
- Protruding silver bumper, tightlock coupler + winter cover, and heavy cold-climate V-snowplow skirt
- Upper fascia 5-slot ventilation grilles above passenger windows
"""
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline

HALF_W = 1.4455  # true side skin half-width after body.inset (2.892 / 2 - 0.0005)
CAP_X0 = 10.150  # front seam of stainless body side wall


def plan_xy(z, brow_recede=0.0):
    """Smooth front plan contour (x, nx, nz) at lateral coordinate z (|z| <= HALF_W).
    Flat-ish gently crowned front face curving into the side cheeks at x = CAP_X0.
    """
    az = abs(z)
    corner_z = 1.18
    face_x = 10.675 - brow_recede
    crown = 0.032 * (1.0 - min(1.0, az / corner_z) ** 2)
    if az <= corner_z:
        x = face_x + crown
        dx_dz = -0.064 * z / (corner_z * corner_z)
        ln = (1.0 + dx_dz * dx_dz) ** 0.5
        return x, 1.0 / ln, -dx_dz / ln
    # Smooth quarter-ellipse corner from (face_x, corner_z) back to (CAP_X0 + 0.20, HALF_W)
    rz = HALF_W - corner_z
    rx = max(0.08, face_x - (CAP_X0 + 0.16))
    t = min(1.0, (az - corner_z) / rz)
    ang = t * (pi * 0.5)
    x = (CAP_X0 + 0.16) + rx * cos(ang)
    nx = max(0.05, cos(ang) / rx)
    nz = (1.0 if z >= 0 else -1.0) * sin(ang) / rz
    ln = (nx * nx + nz * nz) ** 0.5
    return x, nx / ln, nz / ln


def brow_recession(y):
    """Upper forehead brow slopes smoothly back above y = 2.94 m into the roof arch."""
    if y <= 2.94:
        return 0.0
    t = min(1.0, (y - 2.94) / (3.605 - 2.94))
    return 0.30 * (t ** 1.45)


def front_pt(z, y, lift=0.0):
    x, nx, nz = plan_xy(z, brow_recession(y))
    return (x + nx * lift, y, z + nz * lift)


def build_front_cap(m, glass, nose):
    """Continuous curved steel front shell from x = CAP_X0 to nose face, painted metallic silver
    with glossy black windscreen visor, stepped light-green front stripe, and sloped upper brow."""
    # Sample lateral stations from -HALF_W to +HALF_W with extra density around corners & gangway
    zs_half = [
        0.0, 0.20, 0.38, 0.44, 0.52, 0.72, 0.94, 1.12, 1.18,
        1.24, 1.30, 1.36, 1.41, 1.438, HALF_W
    ]
    zs = [-z for z in zs_half[:0:-1]] + zs_half

    # Side cheek extension from CAP_X0 to curve start (x = CAP_X0 + 0.16) for each vertical band
    def add_band(mat, y0, y1, z_range=None, lift=0.0, steps=4):
        ys = [y0 + (y1 - y0) * i / steps for i in range(steps + 1)]
        if z_range is None:
            seg = zs
        else:
            a, b = z_range
            seg = [a] + [z for z in zs if a < z < b] + [b]
        rows = [[front_pt(z, y, lift) for z in seg] for y in ys]
        for r0, r1 in zip(rows, rows[1:]):
            m.strip(mat, r1, r0)

    def add_cheek(mat, y0, y1, lift=0.0):
        x_end, _, _ = plan_xy(HALF_W, brow_recession((y0 + y1) * 0.5))
        for s in BOTH:
            z = s * (HALF_W + lift)
            pts = [(CAP_X0, y0, z), (x_end, y0, z), (x_end, y1, z), (CAP_X0, y1, z)]
            m.face(mat, pts if s > 0 else pts[::-1])

    # 1. Lower metallic silver apron below bumper (y = 0.90 .. 1.06)
    add_band("front_silver", 0.90, 1.06, steps=2)
    add_cheek("front_silver", 0.90, 1.06)

    # 2. Main lower silver front face (y = 1.06 .. 2.09) with subtle horizontal crease at y = 1.88
    add_band("front_silver", 1.06, 1.88, steps=4)
    add_band("front_silver", 1.88, 2.09, steps=2)
    add_cheek("front_silver", 1.06, 2.09)
    # Subtle bevel shadow seam across the silver front face (flanking gangway)
    for s in BOTH:
        add_band("seam", 1.872, 1.886, (0.44, 1.38) if s > 0 else (-1.38, -0.44), lift=0.002, steps=1)

    # 3. Stepped JR Hokkaido light-green front band (y = 2.09 .. 2.255) — HIGHER than side waist band!
    # Runs across left & right of gangway and wraps around the vertical corner to CAP_X0
    for s in BOTH:
        zr = (0.43, HALF_W) if s > 0 else (-HALF_W, -0.43)
        add_band("front_green", 2.09, 2.255, zr, lift=0.0015, steps=2)
    add_cheek("front_green", 2.09, 2.255, lift=0.0015)
    # Behind gangway region in green band height: dark mask backing
    add_band("front_black", 2.09, 2.255, (-0.43, 0.43), steps=1)

    # 4. Glossy black lower windscreen visor + windscreen zone (y = 2.255 .. 2.98)
    add_band("front_black", 2.255, 2.98, steps=5)
    add_cheek("front_black", 2.255, 2.98)

    # 5. Sloped upper forehead metallic silver brow (y = 2.98 .. 3.31)
    # Center strip behind front LED & upper lamp housings is glossy black mask
    add_band("front_silver", 2.98, 3.31, (-HALF_W, -1.04), steps=4)
    add_band("front_black", 2.98, 3.31, (-1.04, 1.04), steps=4)
    add_band("front_silver", 2.98, 3.31, (1.04, HALF_W), steps=4)
    add_cheek("front_silver", 2.98, 3.31)

    # 6. Roof-brow dome lofting from y = 3.31 up to roof crown (y = 3.605) seamlessly meeting body_shell at CAP_X0
    # Match body.eave + body.crown arch exactly at x = CAP_X0 (after inset = 0.0245)
    eave_pts = [
        (3.31, 1.4460),
        (3.37, 1.4315),
        (3.43, 1.3835),
        (3.47, 1.3055),
        (3.495, 1.2155),
    ]
    crown_pts = [(3.605 - 0.110 * (i / 10) ** 2, i * 1.2155 / 10) for i in range(9, -11, -1)]
    arch = eave_pts + crown_pts + [(y, -z) for y, z in eave_pts[::-1]]

    # Loft 5 cross-sections from x = CAP_X0 forward to the top of the front brow
    brow_rows = []
    for k in range(6):
        t = k / 5.0
        row = []
        for y_a, z_a in arch:
            # At t=0: exact body_shell roof edge at x = CAP_X0
            # At t=1: front brow top edge at y = 3.31 (plan_xy at brow_recession(3.31))
            y_cur = y_a * (1.0 - t * 0.08 * (1.0 - abs(z_a) / 1.45)) if k < 5 else 3.31 + (y_a - 3.31) * 0.55
            x_front, _, _ = plan_xy(min(HALF_W, max(-HALF_W, z_a)), brow_recession(y_cur))
            x_cur = CAP_X0 + (x_front - CAP_X0) * (1.0 - (1.0 - t) ** 1.7)
            if k == 0:
                row.append((CAP_X0, y_a, z_a))
            else:
                row.append((x_cur, y_cur, z_a))
        brow_rows.append(row)
    for r0, r1 in zip(brow_rows, brow_rows[1:]):
        m.strip("front_silver", r1, r0)
    # Close front brow top strip down to y = 3.31 across full width
    top_edge = brow_rows[-1]
    bot_edge = [front_pt(min(HALF_W, max(-HALF_W, z)), 3.31) for _, _, z in top_edge]
    m.strip("front_silver", bot_edge, top_edge)

    # 7. Left & right wraparound tinted cab windscreens (y = 2.38 .. 2.94, |z| = 0.50 .. 1.38)
    # Opaque dark backing is already directly behind them (the front_black shell!), so NO cab interior is visible.
    for s in BOTH:
        z_in, z_out = (0.50, 1.37) if s > 0 else (-1.37, -0.50)
        seg = [z_in + (z_out - z_in) * i / 12 for i in range(13)]
        # Rubber perimeter gasket frame proud by 4 mm
        r_out_y0, r_out_y1 = 2.365, 2.945
        for y0, y1 in ((r_out_y0, r_out_y0 + 0.016), (r_out_y1 - 0.016, r_out_y1)):
            m.strip("rubber", [front_pt(z, y1, 0.004) for z in seg], [front_pt(z, y0, 0.004) for z in seg])
        # Glossy cab_glass pane over dark backing (3 mm proud of front_black backing)
        ys_g = [2.382 + (2.928 - 2.382) * i / 4 for i in range(5)]
        rows_g = [[front_pt(z, y, 0.003) for z in seg] for y in ys_g]
        for r0, r1 in zip(rows_g, rows_g[1:]):
            glass.strip("cab_glass", r1, r0)
        # Windshield wiper blade + arm mounted at bottom-inner corner of each windscreen
        wx, wy, wz = front_pt(s * 0.64, 2.38, 0.012)
        tx, ty, tz = front_pt(s * 0.94, 2.74, 0.012)
        m.rod("graphite", (wx, wy, wz), (tx, ty, tz), 0.009, 10)
        bx0, by0, bz0 = front_pt(s * 0.88, 2.46, 0.014)
        bx1, by1, bz1 = front_pt(s * 0.99, 2.86, 0.014)
        m.rod("rubber", (bx0, by0, bz0), (bx1, by1, bz1), 0.007, 8)
        m.rod("cast", (wx - 0.015, wy, wz), (wx + 0.008, wy, wz), 0.016, 12)

    # Set number decal ("B-3110" / "B-3210", white) on upper viewer's-left (+Z) cab windscreen — zero JR logos!
    sx, sy, sz = front_pt(0.76, 2.885, 0.0065)
    rect = [640, 64, 512, 160] if nose.get("setNumber") == "B-3210" else [64, 64, 512, 160]
    m.plate((sx, sy, sz), (0, 0, -1), 0.28, 0.086, rect, up=UP, inset=0, k="decals")


def build_gangway(m, glass, tip_x):
    """Protruding metallic-silver central gangway surround reaching x = tip_x (10.800 m)
    with thin black mating rubber gasket and recessed silver gangway door."""
    x_face = 10.705
    x_tip = tip_x  # exact 10.800 m -> audit length = 10.800 - (-10.400) = 21.200 m!
    # Outer metallic-silver gangway frame (y = 1.18 .. 3.04, |z| = 0.43 outer, 0.35 inner)
    y0, y1 = 1.18, 3.04
    w_out, h_out, r_out = 0.86, y1 - y0, 0.065
    w_in, h_in, r_in = 0.70, h_out - 0.14, 0.045
    yc = (y0 + y1) * 0.5
    x_gasket = x_tip - 0.015
    ring_out_b = [(x_face - 0.02, yc + v, u) for u, v in outline(w_out, h_out, r_out, 8)]
    ring_out_g = [(x_gasket, yc + v, u) for u, v in outline(w_out - 0.010, h_out - 0.010, r_out - 0.005, 8)]
    ring_out_f = [(x_tip, yc + v, u) for u, v in outline(w_out - 0.016, h_out - 0.016, r_out - 0.008, 8)]
    ring_in_f = [(x_tip, yc + v, u) for u, v in outline(w_in, h_in, r_in, 8)]
    ring_in_g = [(x_gasket, yc + v, u) for u, v in outline(w_in, h_in, r_in, 8)]
    ring_in_b = [(x_face + 0.01, yc + v, u) for u, v in outline(w_in, h_in, r_in, 8)]
    # Metallic-silver main body of the gangway hood
    m.join("front_silver", ring_out_g, ring_out_b)
    m.join("front_silver", ring_in_b, ring_in_g)
    # Narrow black rubber mating gasket along the very front face
    m.join("rubber", ring_out_f, ring_out_g)
    m.join("rubber", ring_in_f, ring_out_f)
    m.join("rubber", ring_in_g, ring_in_f)

    # Recessed gangway door leaf at x = x_face + 0.015 (silver lower + dark upper frame + vertical rounded window)
    xd = x_face + 0.015
    m.box("front_silver", xd - 0.012, 1.62, 0.0, 0.024, 0.84, 0.68, 0.004)
    m.box("front_black", xd - 0.012, 2.48, 0.0, 0.024, 0.90, 0.68, 0.004)
    # Recessed dark horizontal bar below gangway window
    m.box("graphite", xd + 0.004, 2.02, 0.0, 0.014, 0.050, 0.66, 0.004)
    # Gangway door window (w = 0.46, h = 0.72, y = 2.48) with rubber gasket and opaque dark backing
    gw, gh, gy, gr = 0.46, 0.72, 2.48, 0.055
    r0 = [(xd + 0.003, gy + v, u) for u, v in outline(gw + 0.03, gh + 0.03, gr + 0.01, 8)]
    r1 = [(xd + 0.006, gy + v, u) for u, v in outline(gw, gh, gr, 8)]
    m.join("rubber", r0, r1)
    glass.face("cab_glass", [(xd + 0.005, gy + v, u) for u, v in outline(gw - 0.004, gh - 0.004, gr - 0.002, 8)])
    # Door handle on viewer's left (+Z) + kick step recess at bottom
    m.rod("inox", (xd, 1.78, 0.24), (xd + 0.028, 1.78, 0.24), 0.012, 12)
    m.box("inox", xd + 0.028, 1.78, 0.19, 0.012, 0.022, 0.11, 0.004)
    m.box("graphite", xd + 0.008, 1.24, 0.0, 0.024, 0.16, 0.48, 0.006)
    # Handrails flanking gangway frame
    for s in BOTH:
        m.tube("inox", rounded([
            (x_face - 0.01, 1.40, s * 0.455),
            (x_face + 0.045, 1.40, s * 0.455),
            (x_face + 0.045, 2.06, s * 0.455),
            (x_face - 0.01, 2.06, s * 0.455),
        ], 0.02, 5), 0.011, 12)


def build_front_led(m):
    """Front type-only LED box above the gangway door (快速エアポート / Rapid Airport)."""
    yc = 3.16
    x_c, nx, _ = plan_xy(0.0, brow_recession(yc))
    # Sloped normal matching brow slope (~24 deg back)
    tilt = 0.36  # radians tilted backward
    n_vec = V((cos(tilt), sin(tilt), 0.0)).normalized()
    up_vec = V((-sin(tilt), cos(tilt), 0.0)).normalized()
    c = V((x_c + 0.012, yc, 0.0))

    # Recessed dark bezel housing (0.68 x 0.24 m)
    bw, bh = 0.68, 0.24
    rings = [
        [c + n_vec * d + V((0, 0, u)) + up_vec * v for u, v in outline(bw - 2 * g, bh - 2 * g, 0.018 - g * 0.5, 6)]
        for d, g in ((-0.03, 0.0), (0.012, 0.0), (0.015, 0.016), (-0.006, 0.022))
    ]
    for a, b in zip(rings, rings[1:]):
        m.join("frit", a, b)
    m.face("frit", rings[-1])

    # Active LED screen node: sign_dest_front (0.62 x 0.20 m = 3.10:1 matching 96x32 + 2-dot margin!)
    led = Batch()
    led.panel("front_type", c - n_vec * 0.003, (0, 0, -1), up_vec, 0.62, 0.20)
    led.emit("sign_dest_front")


def build_lamps(m, glass):
    """4 lamp housings:
    - Upper forehead pair (left/right of front LED): inner white headlight + outer red LED taillight
    - Lower waist pair (left/right of gangway below green stripe): dual white HID/LED projector headlights
    """
    head_upper = Batch()
    tail_upper = Batch()
    head_lower = Batch()

    # 1. Upper forehead housings (y = 3.16, z = ±0.76, width = 0.42, height = 0.14)
    tilt = 0.36
    n_up = V((cos(tilt), sin(tilt), 0.0)).normalized()
    up_v = V((-sin(tilt), cos(tilt), 0.0)).normalized()

    for s in BOTH:
        zc = s * 0.76
        x_c, nx, nz = plan_xy(zc, brow_recession(3.16))
        c = V((x_c + 0.010, 3.16, zc))
        right = V((0, 0, -1))
        # Smoked bezel housing
        bw, bh = 0.40, 0.135
        rings = [
            [c + n_up * d + right * u + up_v * v for u, v in outline(bw - 2 * g, bh - 2 * g, 0.032 - g * 0.4, 6)]
            for d, g in ((-0.035, 0.0), (0.010, 0.0), (0.014, 0.012), (-0.018, 0.018))
        ]
        for a, b in zip(rings, rings[1:]):
            m.join("lamp_case", a, b)
        m.face("lamp_case", rings[-1])
        glass.face("lamp_cover", [c + n_up * 0.011 + right * u + up_v * v for u, v in outline(bw - 0.024, bh - 0.024, 0.024, 6)])

        # Inner optic: upper white headlight (|z| = 0.66)
        c_h = c - n_up * 0.010 + V((0, 0, -s * 0.095))
        m.lathe("lamp_ring", c_h, n_up, [(0.0, 0.044), (0.016, 0.044), (0.018, 0.038), (0.008, 0.034)], 28)
        m.lathe("lamp_reflector", c_h, n_up, [(0.004, 0.036), (0.008, 0.036)], 24)
        # Bright emitting lens disc (u=0.75 cool white LED half of head.png)
        pts_h = [c_h + n_up * 0.012 + right * (0.035 * cos(i * 2 * pi / 20)) + up_v * (0.035 * sin(i * 2 * pi / 20)) for i in range(20)]
        head_upper.face("head", pts_h, [(0.75, 0.5)] * 20)

        # Outer optic: red LED taillight array (|z| = 0.86)
        c_t = c - n_up * 0.006 + V((0, 0, s * 0.095))
        tw, th = 0.145, 0.076
        pts_t = [c_t + n_up * 0.008 + right * u + up_v * v for u, v in outline(tw, th, 0.016, 5)]
        tail_upper.face("tail", pts_t)
        # Subtle chrome divider rib between inner headlight and outer taillight
        m.box("lamp_ring", c.x, c.y, c.z, 0.026, 0.088, 0.012, 0.003)

    # 2. Lower waist dual-projector headlight housings (y = 1.62, z = ±0.90, width = 0.39, height = 0.15)
    for s in BOTH:
        zc = s * 0.90
        x_c, nx, nz = plan_xy(zc, 0.0)
        axis = V((1.0, 0.0, nz * 0.18)).normalized()
        right = axis.cross(V(UP)).normalized()
        up_l = right.cross(axis)
        c = V((x_c + 0.004, 1.62, zc))
        bw, bh = 0.39, 0.150
        # Dark recessed bezel frame + recessed black housing
        r_trim = [
            [c + axis * d + right * u + up_l * v for u, v in outline(bw - 2 * g, bh - 2 * g, 0.020 - g * 0.4, 6)]
            for d, g in ((-0.025, 0.0), (0.012, 0.0), (0.015, 0.014))
        ]
        for a, b in zip(r_trim, r_trim[1:]):
            m.join("lamp_case", a, b)
        r_in = [c + axis * (-0.032) + right * u + up_l * v for u, v in outline(bw - 0.036, bh - 0.036, 0.014, 6)]
        m.join("lamp_case", r_trim[-1], r_in)
        m.face("lamp_case", r_in)
        glass.face("lamp_cover", [c + axis * 0.012 + right * u + up_l * v for u, v in outline(bw - 0.028, bh - 0.028, 0.016, 6)])

        # Twin circular HID/LED projector headlights side-by-side inside each lower housing
        for du, uv_u in ((-0.086, 0.25), (0.086, 0.75)):
            pc = c - axis * 0.022 + right * du
            r = 0.048
            m.lathe("lamp_ring", pc, axis, [(0.0, r + 0.008), (0.022, r + 0.008), (0.026, r + 0.002), (0.016, r - 0.004)], 28)
            m.lathe("lamp_reflector", pc, axis, [(0.006, r - 0.004), (0.012, r - 0.004)], 24)
            pts_l = [pc + axis * 0.018 + right * ((r - 0.004) * cos(i * 2 * pi / 24)) + up_l * ((r - 0.004) * sin(i * 2 * pi / 24)) for i in range(24)]
            head_lower.face("head", pts_l, [(uv_u, 0.5)] * 24)

    head_upper.emit("light_head_upper")
    head_lower.emit("light_head_lower")
    tail_upper.emit("light_tail")


def build_bumper_and_skirt(m, nose):
    """Protruding metallic silver bumper bar + cold-climate V-snowplow skirt + tightlock coupler."""
    # 1. Protruding metallic silver bumper (y = 1.03 .. 1.20) wrapping around corners
    zs_half = [0.0, 0.36, 0.44, 0.80, 1.12, 1.22, 1.32, 1.40, HALF_W]
    zs = [-z for z in zs_half[:0:-1]] + zs_half
    # Bumper stands ~0.078 m proud of the front face (x <= 10.785, strictly inside gangway tip 10.800!)
    b_top_b = [front_pt(z, 1.205, 0.0) for z in zs]
    b_top_f = [front_pt(z, 1.195, 0.076) for z in zs]
    b_bot_f = [front_pt(z, 1.045, 0.076) for z in zs]
    b_bot_b = [front_pt(z, 1.035, 0.0) for z in zs]
    m.strip("front_silver", b_top_b, b_top_f)
    m.strip("front_silver", b_top_f, b_bot_f)
    m.strip("front_silver", b_bot_f, b_bot_b)
    # Anti-climber horizontal ribs on the front bumper face (left & right of gangway)
    for s in BOTH:
        for yr in (1.08, 1.12, 1.16):
            p0 = front_pt(s * 0.48, yr, 0.079)
            p1 = front_pt(s * 1.12, yr, 0.079)
            m.rod("seam", p0, p1, 0.006, 8)
    # Recessed dark coupler pocket behind bumper
    m.box("graphite", 10.35, 0.78, 0.0, 0.48, 0.46, 0.76, 0.015)

    # 2. Cold-climate heavy V-snowplow skirt (y = 0.24 .. 0.96, |z| = 0.24 .. 1.28)
    for s in BOTH:
        # Angled V-plow wing sweeping back from center notch (|z|=0.26, x=10.56) to flank (|z|=1.26, x=10.08)
        top_out = [
            (10.58, 0.96, s * 0.28),
            (10.52, 0.96, s * 0.62),
            (10.38, 0.96, s * 0.98),
            (10.14, 0.96, s * 1.26),
            (9.86, 0.96, s * 1.28),
        ]
        bot_out = [
            (10.52, 0.24, s * 0.25),
            (10.45, 0.25, s * 0.60),
            (10.30, 0.27, s * 0.95),
            (10.06, 0.30, s * 1.22),
            (9.82, 0.34, s * 1.24),
        ]
        top_in = [(x - 0.045, y, z - s * 0.03) for x, y, z in top_out]
        bot_in = [(x - 0.045, y, z - s * 0.03) for x, y, z in bot_out]
        if s > 0:
            m.strip("front_skirt", bot_out, top_out)
            m.strip("front_skirt", top_in, bot_in)
            m.strip("front_skirt", bot_in, bot_out)
            m.strip("front_skirt", top_out, top_in)
        else:
            m.strip("front_skirt", top_out, bot_out)
            m.strip("front_skirt", bot_in, top_in)
            m.strip("front_skirt", bot_out, bot_in)
            m.strip("front_skirt", top_in, top_out)
        # Close inner & rear edges of each plow wing
        m.face("front_skirt", [bot_out[0], top_out[0], top_in[0], bot_in[0]] if s > 0 else [bot_in[0], top_in[0], top_out[0], bot_out[0]])
        m.face("front_skirt", [bot_in[-1], top_in[-1], top_out[-1], bot_out[-1]] if s > 0 else [bot_out[-1], top_out[-1], top_in[-1], bot_in[-1]])
        # Lower plow snow-cutting lip plate
        m.box("graphite", 10.34, 0.27, s * 0.72, 0.04, 0.06, 0.56, 0.008)
        # Heavy support struts behind skirt to underframe
        m.rod("cast", (10.05, 0.92, s * 0.76), (10.32, 0.36, s * 0.72), 0.032, 10)
        m.rod("cast", (9.85, 0.92, s * 1.12), (10.05, 0.38, s * 1.10), 0.028, 10)

    # Center lower snow-guard beam beneath coupler
    m.box("front_skirt", 10.42, 0.44, 0.0, 0.14, 0.22, 0.54, 0.015)

    # 3. Shibata tightlock coupler + winter cover & electric jumper box (tip = 11.020 m -> 21.67 m coupling length)
    cx_tip = nose["couplerTip"]
    m.box("cast", cx_tip - 0.36, 0.80, 0.0, 0.58, 0.16, 0.18, 0.02)
    m.box("graphite", cx_tip - 0.11, 0.80, 0.0, 0.22, 0.23, 0.28, 0.025)
    # Winter snow-protection hood/cover on tightlock head
    m.box("alloy", cx_tip - 0.08, 0.81, 0.0, 0.16, 0.24, 0.30, 0.022)
    # Electric coupler box directly underneath
    m.box("cast", cx_tip - 0.16, 0.62, 0.0, 0.20, 0.14, 0.34, 0.018)
    # Air brake hoses flanking coupler
    for s in BOTH:
        m.tube("rubber", spline([
            (10.48, 0.78, s * 0.28),
            (10.56, 0.62, s * 0.30),
            (10.60, 0.48, s * 0.22),
            (10.55, 0.56, s * 0.16),
        ], 5), 0.016, 8)


def build_no_cab_bulkhead(m):
    """Honest no-cab opaque dark backing bulkhead behind cab windscreens and cab side windows
    (no driving cab photos available per fleet-d-gaps.md; prevents any see-through gaps)."""
    # Rear cab partition wall separating passenger saloon (x <= 8.55) from sealed cab zone
    m.box("ivory", 8.56, 2.18, 0.0, 0.05, 2.26, 2.68, 0.008)
    # Opaque dark inner shroud directly inside cab side windows (x = 8.65 .. 10.50)
    m.box("frit", 9.58, 2.38, 0.0, 1.80, 1.55, 2.52, 0.02)
    # Solid dark cab floor & ceiling closure
    m.box("graphite", 9.45, 1.06, 0.0, 1.95, 0.08, 2.62, 0.01)


def build_side_louvres(car):
    """Subtle horizontal 5-slot upper-fascia ventilation grilles seen on 733 sides above door pockets."""
    m = Batch()
    z = HALF_W + 0.0015
    xs = [-8.28, -1.22]
    for s in BOTH:
        for x in xs:
            m.box("graphite", x, 3.01, s * z, 0.52, 0.14, 0.004, 0.001)
            for j in range(5):
                m.box("inox", x, 2.96 + j * 0.025, s * (z + 0.0025), 0.48, 0.010, 0.005, 0.001)
    m.emit("side_louvres")


def build(car):
    build_side_louvres(car)
    nose = car.get("nose")
    if not nose:
        return
    m = Batch()
    glass = Batch()
    build_front_cap(m, glass, nose)
    build_gangway(m, glass, nose["tip"])
    build_front_led(m)
    build_lamps(m, glass)
    build_bumper_and_skirt(m, nose)
    build_no_cab_bulkhead(m)
    m.emit("cab_front_assembly")
    glass.emit("cab_front_glazing")
