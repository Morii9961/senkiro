"""Nagoya Railroad (Meitetsu) 2000 series uSKY bespoke geometry:
- Gently raked curved streamlined front with glossy black polycarbonate wrap and midnight-navy curved forehead cap
- Central two-leaf satin metallic silver gangway door cover (zero commercial logos / zero Centrair text)
- Continuous porcelain-white horizontal bumper band and royal cobalt-blue split lower skirt with slatted horn grille
- Tri-lamp horizontal headlamp clusters (inner cool-white HID, middle warm halogen, outer amber passing lamp)
  plus horizontal slim red LED tail-lamp bar directly underneath each cluster
- Full-height royal-blue roof-shoulder continuation above each passenger door bay and framed crew-door window
- Driving cab interior with desk, gauges, master controller and glass walkthrough partition

All dimensions in glTF metres (+X nose, +Y up, +Z right, rail top Y=0, L is -Z).
"""
from math import atan2, sqrt

import kit
from kit import BOTH, SIDES, UP, Batch, V, cos, pi, rounded, sin, spline


def _lerp(a, b, t):
    return a + (b - a) * t


def _clamp(v, lo=0.0, hi=1.0):
    return lo if v < lo else (hi if v > hi else v)


def _smooth(t):
    t = _clamp(t)
    return t * t * (3.0 - 2.0 * t)


def _interp(pts, y):
    if y <= pts[0][0]:
        return pts[0][1]
    for (y0, v0), (y1, v1) in zip(pts, pts[1:]):
        if y <= y1:
            return _lerp(v0, v1, (y - y0) / max(1e-9, y1 - y0))
    return pts[-1][1]


# Body cross-section half-width matching spec.json (width=2.700 m, inset=0.1195, taper & eave).
EAVE_ACTUAL = [
    (3.220, 1.3500),
    (3.300, 1.3325),
    (3.380, 1.2955),
    (3.460, 1.2355),
    (3.530, 1.1555),
    (3.565, 1.1000),
]


def _side_w(y):
    """Exact body outer half-width at height y (metres)."""
    if y < 0.93:
        return 1.318 - (0.93 - y) * 0.09
    if y <= 1.25:
        taper = [(0.93, 0.032), (1.08, 0.012), (1.25, 0.0)]
        return 1.3500 - _interp(taper, y)
    if y <= 3.22:
        return 1.3500
    if y <= 3.565:
        return _interp(EAVE_ACTUAL, y)
    return 1.1000


def _roof_y_at_z(z_abs):
    """Exact main roof surface height at |z| (matching body.py eave + crown)."""
    if z_abs <= 1.1000:
        return 3.6385 - 0.0735 * (z_abs / 1.1000) ** 2
    pts = [(z, y) for y, z in reversed(EAVE_ACTUAL)]
    return _interp(pts, min(1.3500, z_abs))


# Nose surface geometry: attaches seamlessly to body_shell at x_join = 8.850 m,
# reaches exact nose tip x = 9.4500 m at y = 1.15 m (body length = 18.9000 m).
X_JOIN = 8.850
X_ROOF_START = 8.550


def _nose_x_center(y):
    """Centerline X(y) of the gently raked Meitetsu 2000 front face."""
    prof = [
        (0.36, 9.380),
        (0.62, 9.420),
        (0.89, 9.440),
        (0.90, 9.442),
        (1.07, 9.4410),
        (1.16, 9.4410),
        (1.50, 9.424),
        (1.85, 9.406),
        (2.35, 9.365),
        (2.85, 9.320),
        (3.22, 9.275),
        (3.34, 9.235),
        (3.43, 9.180),
    ]
    return _interp(prof, y)


def _plan_x(y, z_abs):
    """X coordinate on the curved nose surface for y in [0.36, 3.43], |z| in [0, side_w(y)]."""
    ws = _side_w(y)
    xc = _nose_x_center(y)
    z = _clamp(z_abs, 0.0, ws)
    # Gentle convex front across central 78% of half-width, then smooth rounded corner into X_JOIN.
    z_corner = ws * 0.72
    drop_front = 0.125
    if z <= z_corner:
        t = z / max(1e-6, z_corner)
        return xc - drop_front * (t ** 2.15)
    t = (z - z_corner) / max(1e-6, ws - z_corner)
    x_c0 = xc - drop_front
    # Smooth quarter-ellipse sweep back to X_JOIN
    return X_JOIN + (x_c0 - X_JOIN) * sqrt(max(0.0, 1.0 - t * t))


def _nose_normal(y, z_abs, s):
    """Outward unit normal on the curved nose surface."""
    ey = 0.015
    ez = 0.015
    ws = _side_w(y)
    z0 = max(0.0, z_abs - ez)
    z1 = min(ws, z_abs + ez)
    y0 = max(0.36, y - ey)
    y1 = min(3.43, y + ey)
    dx_dz = (_plan_x(y, z1) - _plan_x(y, z0)) / max(1e-6, z1 - z0)
    dx_dy = (_plan_x(y1, min(z_abs, _side_w(y1))) - _plan_x(y0, min(z_abs, _side_w(y0)))) / max(1e-6, y1 - y0)
    # Tangent along +z (signed): (s*dx_dz, 0, s); tangent along +y: (dx_dy, 1, 0)
    # Outward normal points mostly +X: (1, -dx_dy, -s*dx_dz)
    return V((1.0, -dx_dy, -s * dx_dz)).normalized()


def _emit_grid(m, rows, mat, s):
    """Emit structured quad strip grid; rows[j][i] runs y increasing, z_abs decreasing (outside->inside)."""
    for j in range(len(rows) - 1):
        a, b = rows[j], rows[j + 1]
        for i in range(len(a) - 1):
            q = [a[i], a[i + 1], b[i + 1], b[i]]
            m.face(mat, q if s > 0 else q[::-1])


def _nose_surface(m, glass, car):
    """Build the curved nose skin:
    - Royal blue split lower skirt (y=0.36..0.89) with slatted horn grille & dark coupler recess
    - Continuous porcelain-white horizontal bumper band (y=0.89..1.075)
    - Central two-leaf satin silver gangway cover (|z|<=0.515, y=1.075..3.43) with perimeter rubber seal
    - Glossy black polycarbonate corner panels with flush dark-tinted cab windscreens
    - Curved midnight-navy forehead cap lofting smoothly from y=3.43 to the main roof at x=8.550
    """
    # --- 1. Lower skirt (y = 0.36..0.89) + horizontal white bumper band (y = 0.89..1.075) ---
    ys_low = [0.36, 0.44, 0.56, 0.70, 0.82, 0.888, 0.902, 0.985, 1.075]
    z_coup = 0.425
    n_c = 6
    n_w = 14
    for s in BOTH:
        # Center strip (|z| = z_coup -> 0): open below y=0.89 for coupler pocket, white bumper above y=0.89
        c_rows = []
        w_rows = []
        for y in ys_low:
            ws = _side_w(y)
            c_rows.append([(_plan_x(y, _lerp(z_coup, 0.0, i / n_c)), y, s * _lerp(z_coup, 0.0, i / n_c)) for i in range(n_c + 1)])
            w_rows.append([(_plan_x(y, _lerp(ws, z_coup, i / n_w)), y, s * _lerp(ws, z_coup, i / n_w)) for i in range(n_w + 1)])

        for j in range(len(ys_low) - 1):
            y0, y1 = ys_low[j], ys_low[j + 1]
            if y1 <= 0.890:
                # Royal blue lower skirt wings (open in center for coupler)
                _emit_grid(m, [w_rows[j], w_rows[j + 1]], "meitetsu_blue", s)
            elif y0 >= 0.885 and y1 <= 0.905:
                # Crisp dark hairline reveal between blue skirt and white bumper band
                _emit_grid(m, [w_rows[j], w_rows[j + 1]], "rubber", s)
                _emit_grid(m, [c_rows[j], c_rows[j + 1]], "rubber", s)
            else:
                # Continuous porcelain-white horizontal bumper band across ENTIRE width (including center!)
                _emit_grid(m, [w_rows[j], w_rows[j + 1]], "body_white", s)
                _emit_grid(m, [c_rows[j], c_rows[j + 1]], "body_white", s)

        # Close rear edge of royal blue lower skirt cleanly inward at X_JOIN (does NOT extend under crew door)
        sk_ys = [0.36, 0.56, 0.78, 0.89]
        sk_f = [(X_JOIN, y, s * _side_w(y)) for y in sk_ys]
        sk_in = [(X_JOIN, y, s * (_side_w(y) - 0.16)) for y in sk_ys]
        m.strip("meitetsu_blue", sk_f if s > 0 else sk_in, sk_in if s > 0 else sk_f)
        # Close bottom edge of blue skirt wings
        bot_out = w_rows[0]
        bot_in = [(p[0] - 0.14, 0.36, p[2] * 0.92) for p in bot_out]
        m.strip("under_dark", bot_in if s > 0 else bot_out, bot_out if s > 0 else bot_in)
        # Close inner cheek of blue skirt beside coupler pocket (|z| = z_coup)
        in_f = [(_plan_x(y, z_coup), y, s * z_coup) for y in ys_low[:6]]
        in_b = [(_plan_x(y, z_coup) - 0.28, y, s * z_coup) for y in ys_low[:6]]
        m.strip("meitetsu_blue", in_b if s > 0 else in_f, in_f if s > 0 else in_b)

    # Slatted dark horn grille recessed on one skirt wing (driver side -Z on Car 1, matching photo 013)
    grille_s = -1 if car.get("hornGrilleSide", "L") == "L" else 1
    gz_lo, gz_hi = 0.58, 0.90
    gy_lo, gy_hi = 0.52, 0.74
    gn = _nose_normal(0.63, 0.74, grille_s)
    gr = V(UP).cross(gn).normalized()
    gc = V((_plan_x(0.63, 0.74), 0.63, grille_s * 0.74))
    m.panel("under_dark", gc + gn * 0.004, gr, UP, gz_hi - gz_lo, gy_hi - gy_lo)
    for k in range(6):
        sy = _lerp(gy_lo + 0.02, gy_hi - 0.02, k / 5.0)
        sc = V((_plan_x(sy, 0.74), sy, grille_s * 0.74)) + gn * 0.008
        m.panel("graphite", sc, gr, UP, gz_hi - gz_lo - 0.02, 0.011)

    # --- 2. Central two-leaf satin silver gangway cover (|z| <= 0.515, y = 1.075..3.43) ---
    # Dark rubber perimeter backing spanning |z| <= 0.532, y = 1.075..3.43
    ys_face = [1.075, 1.15, 1.28, 1.48, 1.70, 1.84, 2.12, 2.45, 2.80, 3.08, 3.22, 3.34, 3.43]
    z_seam = 0.006
    z_cov = 0.515
    z_seal = 0.532

    for s in BOTH:
        # Rubber backing behind cover & perimeter groove
        rb_rows = []
        for y in ys_face:
            rb_rows.append([(_plan_x(y, _lerp(z_seal, 0.0, i / 8)) - 0.005, y, s * _lerp(z_seal, 0.0, i / 8)) for i in range(9)])
        _emit_grid(m, rb_rows, "rubber", s)

        # Proud metallic silver cover leaf (z_seam -> z_cov, lifted +0.009 m along normal)
        cov_ys = [1.088, 1.16, 1.45, 1.84, 2.25, 2.68, 3.05, 3.28, 3.38, 3.418]
        cov_rows = []
        for y in cov_ys:
            # Slight top-outer corner rounding above y = 3.34
            z_out = z_cov - (0.032 * ((y - 3.34) / 0.078) ** 2 if y > 3.34 else 0.0)
            row = []
            for i in range(9):
                z = _lerp(z_out, z_seam, i / 8)
                n = _nose_normal(y, z, s)
                p = V((_plan_x(y, z), y, s * z)) + n * 0.009
                row.append(tuple(p))
            cov_rows.append(row)
        _emit_grid(m, cov_rows, "cover_silver", s)

        # Close outer, inner, top and bottom bevel edges of each silver leaf
        outer_f = [r[0] for r in cov_rows]
        outer_b = [tuple(V(p) - _nose_normal(p[1], abs(p[2]), s) * 0.014) for p in outer_f]
        m.strip("cover_silver", outer_b if s > 0 else outer_f, outer_f if s > 0 else outer_b)

        inner_f = [r[-1] for r in cov_rows]
        inner_b = [tuple(V(p) - _nose_normal(p[1], abs(p[2]), s) * 0.014) for p in inner_f]
        m.strip("cover_silver", inner_f if s > 0 else inner_b, inner_b if s > 0 else inner_f)

        top_f = cov_rows[-1]
        top_b = [tuple(V(p) - _nose_normal(p[1], abs(p[2]), s) * 0.014) for p in top_f]
        m.strip("cover_silver", top_f if s > 0 else top_b, top_b if s > 0 else top_f)

        bot_f = cov_rows[0]
        bot_b = [tuple(V(p) - _nose_normal(p[1], abs(p[2]), s) * 0.014) for p in bot_f]
        m.strip("cover_silver", bot_b if s > 0 else bot_f, bot_f if s > 0 else bot_b)

    # --- 3. Glossy black polycarbonate side-wrap masks & recessed cab windscreens ---
    # Windscreen clear opening: y in [1.84, 3.22], |z| in [0.61, 1.24]
    z_win_in = 0.61
    z_win_out = 1.24
    y_win_lo = 1.84
    y_win_hi = 3.22

    for s in BOTH:
        # Lower black mask below windscreen (y = 1.075..1.84, z = ws -> z_seal)
        ys_lo_m = [1.075, 1.15, 1.28, 1.48, 1.70, 1.84]
        lo_rows = []
        for y in ys_lo_m:
            ws = _side_w(y)
            lo_rows.append([(_plan_x(y, _lerp(ws, z_seal, i / 16)), y, s * _lerp(ws, z_seal, i / 16)) for i in range(17)])
        _emit_grid(m, lo_rows, "mask_black", s)

        # Upper black brow above windscreen (y = 3.22..3.43, z = ws -> z_seal)
        ys_hi_m = [3.22, 3.30, 3.37, 3.43]
        hi_rows = []
        for y in ys_hi_m:
            ws = _side_w(y)
            hi_rows.append([(_plan_x(y, _lerp(ws, z_seal, i / 16)), y, s * _lerp(ws, z_seal, i / 16)) for i in range(17)])
        _emit_grid(m, hi_rows, "mask_black", s)

        # Middle band (y = 1.84..3.22) split into: outer corner pillar, glass windscreen, inner mullion
        ys_mid = [1.84, 2.04, 2.28, 2.54, 2.80, 3.04, 3.22]
        out_rows, gl_rows, in_rows = [], [], []
        for y in ys_mid:
            ws = _side_w(y)
            out_rows.append([(_plan_x(y, _lerp(ws, z_win_out, i / 5)), y, s * _lerp(ws, z_win_out, i / 5)) for i in range(6)])
            gl_rows.append([(_plan_x(y, _lerp(z_win_out, z_win_in, i / 10)) - 0.004, y, s * _lerp(z_win_out, z_win_in, i / 10)) for i in range(11)])
            in_rows.append([(_plan_x(y, _lerp(z_win_in, z_seal, i / 3)), y, s * _lerp(z_win_in, z_seal, i / 3)) for i in range(4)])
        _emit_grid(m, out_rows, "mask_black", s)
        _emit_grid(m, in_rows, "mask_black", s)
        _emit_grid(glass, gl_rows, "cab_glass", s)

        # Subtle rubber gasket lip around windscreen
        for edge in (gl_rows[0], gl_rows[-1], [r[0] for r in gl_rows], [r[-1] for r in gl_rows]):
            m.tube("rubber", edge, 0.006, 6)

    # --- 4. Curved midnight-navy forehead cap bridging y=3.43 smoothly to main roof at x = X_ROOF_START ---
    # Parameter t in [0, 1]: t=0 is front brow at y=3.43, t=1 is main roof section at x = X_ROOF_START (8.550 m)
    n_u = 10
    n_z = 22
    cap_rows = []
    for iu in range(n_u + 1):
        t = iu / n_u
        # Smooth ease curving up and back to meet roof crown y=3.6385 at x=8.550
        row = []
        for iz in range(-n_z, n_z + 1):
            frac = iz / n_z  # -1..+1
            z_front = frac * _side_w(3.43)
            z_back = frac * 1.3500
            z = _lerp(z_front, z_back, _smooth(t))
            x_f = _plan_x(3.43, abs(z_front))
            x_b = X_ROOF_START
            # Arc profile: front brow slopes smoothly into horizontal roof
            ang = t * pi / 2.0
            x = x_b + (x_f - x_b) * cos(ang)
            y_b = _roof_y_at_z(abs(z_back))
            y_f = 3.43 - 0.015 * (frac * frac)
            y = y_f + (y_b - y_f) * sin(ang)
            row.append((x, y, z))
        cap_rows.append(row)
    # Paint front-most brow band in midnight-navy, blending cleanly into light grey roof behind x=8.78
    for iu in range(n_u):
        mat = "forehead_navy" if iu < 7 else "roof"
        m.strip(mat, cap_rows[iu + 1], cap_rows[iu])

    # Close small side triangular wedge between nose side edge (x=X_JOIN, y=3.22..3.43) and roof cap edge (x=X_ROOF_START..X_JOIN)
    for s in BOTH:
        idx = -1 if s > 0 else 0
        cap_edge = [r[idx] for r in cap_rows]
        eave_edge = [(p[0], 3.22, s * 1.3500) for p in cap_edge]
        for k in range(len(cap_edge) - 1):
            mat = "forehead_navy" if k < 6 else "body_white"
            q = [eave_edge[k], eave_edge[k + 1], cap_edge[k + 1], cap_edge[k]]
            m.face(mat, q[::-1] if s > 0 else q)

    # --- 5. Front destination sign (viewer's left = +Z) & car number plate (viewer's right = -Z) inside glass ---
    # Destination display inside +Z windscreen upper corner (centered cleanly inside clear glass)
    sign_z = 0.84
    sign_y = 2.98
    sn = _nose_normal(sign_y, sign_z, 1)
    sr = V(UP).cross(sn).normalized()
    sc = V((_plan_x(sign_y, sign_z), sign_y, sign_z)) - sn * 0.012
    sb = sc - sn * 0.018
    m.box("frit", sb.x, sb.y, sb.z, 0.020, 0.235, 0.355, 0.005)
    dest_b = Batch()
    dest_b.panel("destination", sc, sr, UP, 0.335, 0.215)
    dest_b.emit("sign_dest_front")

    # Car number plate inside -Z windscreen upper corner (e.g. 2002 / 2102 from labels atlas)
    num_z = -0.84
    num_y = 2.99
    nn = _nose_normal(num_y, abs(num_z), -1)
    nr = V(UP).cross(nn).normalized()
    nc = V((_plan_x(num_y, abs(num_z)), num_y, num_z)) - nn * 0.012
    plate_rect = car.get("frontNumberRect", [0, 512, 512, 256])
    m.plate(nc, nr, 0.30, 0.138, plate_rect, UP, inset=4, k="labels")

    # --- 6. Twin black windscreen wipers resting cleanly on both panes ---
    for s, name in SIDES:
        w = Batch()
        py = 1.79
        pz = s * 0.86
        pn = _nose_normal(py, abs(pz), s)
        p0 = V((_plan_x(py, abs(pz)), py, pz)) + pn * 0.012
        w.rod("rubber", p0 - pn * 0.016, p0 + pn * 0.012, 0.016, 14)
        # Arm sweeping upward and slightly inward toward center
        p_mid = V((_plan_x(2.15, 0.78), 2.15, s * 0.78)) + _nose_normal(2.15, 0.78, s) * 0.024
        p_tip = V((_plan_x(2.58, 0.70), 2.58, s * 0.70)) + _nose_normal(2.58, 0.70, s) * 0.022
        w.tube("frit", [p0 + pn * 0.008, p_mid, p_tip], 0.007, 8)
        # Rubber blade lying parallel to the arm across the glass
        b0 = V((_plan_x(2.18, 0.79), 2.18, s * 0.79)) + _nose_normal(2.18, 0.79, s) * 0.008
        b1 = V((_plan_x(2.74, 0.67), 2.74, s * 0.67)) + _nose_normal(2.74, 0.67, s) * 0.008
        w.tube("rubber", [b0, b1], 0.0065, 8)
        w.emit("cab_wiper_" + name, tuple(p0))


def _lamp_clusters(m, glass):
    """Meitetsu 2000 front light clusters (verified on 4x zooms of 013, 012, nagoya2000):
    - Upper row (y = 1.48 m): 3 horizontal projector lamps per side (inner cool-white HID,
      middle warm-white halogen, outer amber passing lamp) using 3-band head.png UVs.
    - Lower row (y = 1.32 m): 1 horizontal slim red LED tail-lamp bar directly underneath.
    """
    head_l, head_r = Batch(), Batch()
    tail_l, tail_r = Batch(), Batch()

    for s, hb, tb in ((-1, head_l, tail_l), (1, head_r, tail_r)):
        # Subtle recessed dark housing behind flush clear lens
        for z_pos, rad, u_tex in ((0.685, 0.043, 0.16), (0.835, 0.039, 0.50), (0.975, 0.035, 0.84)):
            yc = 1.480
            n = _nose_normal(yc, z_pos, s)
            right = V(UP).cross(n).normalized()
            up_v = n.cross(right).normalized()
            c = V((_plan_x(yc, z_pos), yc, s * z_pos)) + n * 0.005

            # Chrome reflector ring seated cleanly on black mask
            m.lathe("lamp_ring", c - n * 0.004, n, [(0, rad + 0.006), (0.006, rad + 0.005), (0.008, rad)], 28)
            # Rounded projector lens on head material with U pointing to cool/warm/amber band of head.png
            k_seg = 28
            ring_out = [c + right * (rad * cos(t)) + up_v * (rad * sin(t)) + n * 0.004 for t in (i * 2 * pi / k_seg for i in range(k_seg))]
            ring_mid = [c + right * (rad * 0.55 * cos(t)) + up_v * (rad * 0.55 * sin(t)) + n * 0.008 for t in (i * 2 * pi / k_seg for i in range(k_seg))]
            for i in range(k_seg):
                hb.face("head", [ring_out[i - 1], ring_out[i], ring_mid[i], ring_mid[i - 1]], [(u_tex, 0.5)] * 4)
            hb.face("head", ring_mid, [(u_tex, 0.5)] * k_seg)

        # Horizontal slim red LED tail-lamp bar directly underneath the 3 headlamps (y = 1.320 m, z = 0.64..1.02)
        yt = 1.320
        th = 0.025  # half-height -> 50 mm tall luminous LED bar
        n_seg = 10
        bar_lo, bar_hi = [], []
        bar_lo_b, bar_hi_b = [], []
        for i in range(n_seg + 1):
            z = _lerp(1.015, 0.645, i / n_seg)
            n = _nose_normal(yt, z, s)
            # Slight pill taper at ends
            end_k = 0.72 if i in (0, n_seg) else 1.0
            p_lo = V((_plan_x(yt - th * end_k, z), yt - th * end_k, s * z))
            p_hi = V((_plan_x(yt + th * end_k, z), yt + th * end_k, s * z))
            bar_lo.append(tuple(p_lo + n * 0.0085))
            bar_hi.append(tuple(p_hi + n * 0.0085))
            bar_lo_b.append(tuple(p_lo + n * 0.001))
            bar_hi_b.append(tuple(p_hi + n * 0.001))
        tb.strip("tail", bar_lo if s > 0 else bar_hi, bar_hi if s > 0 else bar_lo)
        m.strip("lamp_ring", bar_lo_b if s > 0 else bar_lo, bar_lo if s > 0 else bar_lo_b)
        m.strip("lamp_ring", bar_hi if s > 0 else bar_hi_b, bar_hi_b if s > 0 else bar_hi)

    head_l.emit("light_head_L")
    head_r.emit("light_head_R")
    tail_l.emit("light_tail_L")
    tail_r.emit("light_tail_R")


def _coupler_and_under_nose(m):
    """Recessed dark coupler pocket, Shibata tight-lock coupler and lower black electric coupler box."""
    # Dark pocket backing & floor below bumper (strictly tucked inside curved nose plan so zero blocks poke out)
    m.box("under_dark", 9.02, 0.64, 0.0, 0.22, 0.54, 0.88, 0.01)
    m.box("under_dark", 9.02, 0.89, 0.0, 0.40, 0.04, 1.40, 0.01)
    m.box("graphite", 8.98, 0.96, 0.0, 0.42, 0.12, 1.72, 0.02)

    # Shibata tight-lock coupler (face at x = 9.54 m, y = 0.72 m)
    cx, cy = 9.54, 0.72
    m.rod("coupler", (cx - 0.72, cy, 0), (cx - 0.18, cy, 0), 0.062, 20)
    m.box("coupler", cx - 0.16, cy, 0.0, 0.22, 0.21, 0.26, 0.025, 3)
    m.box("coupler", cx - 0.04, cy, -0.06, 0.09, 0.17, 0.10, 0.018, 2)
    m.box("coupler", cx - 0.04, cy, 0.06, 0.08, 0.14, 0.08, 0.016, 2)
    m.box("rubber", cx - 0.02, cy, 0.0, 0.04, 0.15, 0.18, 0.012)
    # Rectangular electric coupler box directly below coupler head
    m.box("graphite", cx - 0.09, 0.49, 0.0, 0.16, 0.14, 0.34, 0.018, 3)
    m.box("cast", cx - 0.09, 0.49, 0.0, 0.18, 0.03, 0.36, 0.006)
    for s in BOTH:
        m.tube("rubber", rounded([(cx - 0.38, 0.64, s * 0.24), (cx - 0.28, 0.46, s * 0.28), (cx - 0.16, 0.44, s * 0.20)], 0.04, 4), 0.015, 8)


def _cab_interior(car):
    """Driving cab behind the curved front (driver sits on -Z left side, gangway walkthrough in center)."""
    with kit.plain():
        cab = Batch()
        fy = 1.115
        # Dark cab floor & side walls tucked strictly inside nose envelope
        cab.box("cabfloor", 8.58, fy + 0.02, 0.0, 1.35, 0.04, 2.34, 0.01)
        for s in BOTH:
            cab.box("cabwall", 8.55, fy + 1.05, s * 1.19, 1.25, 2.05, 0.04)
        # Driving desk on left (-Z) side, passenger-side equipment cabinet on +Z side
        cab.box("desk", 8.95, fy + 0.46, -0.78, 0.56, 0.78, 0.76, 0.03, 3)
        cab.box("desk_top", 8.90, fy + 0.87, -0.78, 0.52, 0.08, 0.76, 0.02, 3)
        # Angled instrument binnacle with central LCD monitor & twin right-side gauges (fleet-west.md 9.2)
        cab.box("desk_top", 9.04, fy + 0.97, -0.78, 0.26, 0.16, 0.72, 0.02, 3)
        cab.box("bezel", 8.92, fy + 0.99, -0.80, 0.03, 0.13, 0.20, 0.006, 2)
        cab.box("lcd", 8.904, fy + 0.99, -0.80, 0.004, 0.105, 0.17, 0.002)
        for gz in (-0.63, -0.53):
            cab.rod("bezel", (8.92, fy + 1.00, gz), (8.902, fy + 1.00, gz), 0.040, 20)
            cab.rod("panel", (8.903, fy + 1.00, gz), (8.898, fy + 1.00, gz), 0.033, 20)
        # Left auxiliary handle & overhead gauge box
        cab.box("rubber", 8.78, fy + 0.93, -1.04, 0.05, 0.08, 0.05, 0.01)
        cab.box("desk", 8.95, fy + 0.46, 0.78, 0.52, 0.76, 0.70, 0.03, 3)
        # Central walkthrough ceiling tucked strictly behind X_JOIN = 8.85 (zero eyebrow protrusion!)
        cab.box("cabceiling", 8.42, 3.30, 0.0, 0.86, 0.05, 1.90, 0.01)
        cab.emit("cab_interior")

        # Master controller (right hand on Meitetsu 2000 desk)
        ctrl = Batch()
        ctrl.box("rubber", 8.76, fy + 0.94, -0.52, 0.06, 0.12, 0.07, 0.015)
        ctrl.rod("rubber", (8.76, fy + 1.01, -0.58), (8.76, fy + 1.01, -0.46), 0.018, 14)
        ctrl.emit("cab_master_controller", (8.76, fy + 0.90, -0.52), axis="Z")

        # Driver seat (blue fabric)
        seat = Batch()
        seat.box("cast", 8.32, fy + 0.22, -0.76, 0.26, 0.44, 0.26, 0.02)
        seat.box("cabseat", 8.32, fy + 0.48, -0.76, 0.44, 0.12, 0.44, 0.03)
        seat.box("cabseat", 8.12, fy + 0.84, -0.76, 0.12, 0.62, 0.42, 0.03)
        seat.emit("cab_seat")

        # Partition wall between cab & front entry deck (at x = 7.82 m, strictly clear of front door sweep!)
        part = Batch()
        for s in BOTH:
            part.box("panel", 7.86, fy + 1.12, s * 0.82, 0.06, 2.24, 0.82, 0.005)
        part.box("panel", 7.86, fy + 2.08, 0.0, 0.06, 0.32, 0.86, 0.005)
        part.box("glass_door", 7.86, fy + 1.02, 0.0, 0.015, 1.82, 0.80, 0.002)
        part.emit("cab_partition")


def _side_trim(car):
    """Exterior royal-blue roof shoulder over door bays, crew-door window, and side car-number 7-seg bezel."""
    m = Batch()
    with kit.plain():
        # Royal blue curved eave continuation directly above each blue door bay (matches konan_1633b & rf_2002!)
        for bx0, bx1 in car.get("blueDoorSpans", []):
            for s in BOTH:
                pts = [(y + 0.002, s * (z + 0.0022)) for y, z in EAVE_ACTUAL[:5]]
                m.strip("meitetsu_blue", *[[(x, y, z) for y, z in pts] for x in ((bx1, bx0) if s > 0 else (bx0, bx1))])

        # Framed vertical crew-door window on lead cars (trim.crew_painted draws seams/handles/rails only)
        crew = car.get("crewDoor")
        if crew:
            cx = crew["x"]
            for s in BOTH:
                m.box("rubber", cx, 2.34, s * 1.3512, 0.34, 0.88, 0.004, 0.025, 4)
                m.box("lens_dark", cx, 2.34, s * 1.3532, 0.28, 0.82, 0.002, 0.018, 4)
    if m.faces:
        m.emit("meitetsu_side_trim")


def build(car):
    _side_trim(car)
    if car.get("nose"):
        m, glass = Batch(), Batch()
        with kit.plain():
            _nose_surface(m, glass, car)
            _lamp_clusters(m, glass)
            _coupler_and_under_nose(m)
        m.emit("cab_front_assembly")
        glass.emit("cab_windscreen")
        _cab_interior(car)
