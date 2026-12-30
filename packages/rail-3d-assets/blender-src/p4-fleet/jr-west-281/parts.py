"""JR West 281 series (Kansai Airport Limited Express Haruka) bespoke geometry.

- Aerodynamic streamlined cab nose (x = 8.20..10.74 m) lofted cleanly into the straight body:
  - Shining White lower/mid curved shell with subtle concave lower step-in & stainless anti-climber lip.
  - Cosmo Grey (deep slate-blue) sloping brow hood blending seamlessly into roof cant-rail shoulders
    with exact parametric curve splitting (zero stair-stepping along diagonal paint edges).
  - Three-piece raked windscreen (left/right curved panoramic panes + twin upper/lower central panes)
    backed by an opaque dark cabin bulkhead (honest no-cab: no cab photograph exists).
  - Flush central gangway door seams (width 0.69 m) with horizontal white grab bar.
  - Signature teardrop/rounded-trapezoid side cab windows forward of painted crew doors.
  - Deep matte-black horizontal pill/capsule dual halogen headlamp pods (y = 1.49 m, z = +-0.76 m).
  - Vertical rectangular red tail lamps with glare-hooded black housings flanking the tight-lock coupler.
  - Twin sweeping Strato Blue lower aerodynamic obstacle skirts + 3-tier silver electrical coupler drums.
- Roof WAU703 streamlined elliptical-dome HVAC units (2 per car) with end louvres & circular fan grille.
- WPS27D lower-frame-crossing pantograph + roof arrester box + HV cable on motor cars (Moha 281).
- Saloon overhead 3-color bulkhead LED boards (saloon_lcd_end_rear / saloon_lcd_end_front).
- Inter-car yaw dampers on gangway ends.
- Strictly zero commercial logos (no JR marks, no Haruka red-circle pagoda emblems, no Hello Kitty).
"""
from math import sqrt

import kit
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline
from roof import camber

HALF_W = 1.4575
NOSE_REAR = 8.20
ROOF_REAR = 7.40

# Straight body half-width profile z(y) matching spec.json taper & roof eave/crown
BODY_PROF = [
    (0.93, 1.3900),
    (1.07, 1.4180),
    (1.30, 1.4480),
    (1.55, 1.4575),
    (2.70, 1.4575),
    (3.12, 1.4300),
    (3.22, 1.3950),
    (3.34, 1.3200),
    (3.44, 1.2050),
    (3.51, 1.0200),
    (3.54, 0.6000),
    (3.55, 0.0000),
]

# Smooth centerline X(y) measured from side_full_haruka.jpg & front_shinosaka_2012.jpg
CENTER_X = [
    (0.93, 10.655),
    (1.07, 10.655),
    (1.13, 10.590),
    (1.24, 10.562),
    (1.48, 10.585),
    (1.82, 10.624),
    (2.14, 10.656),
    (2.34, 10.672),
    (2.44, 10.672),
    (2.52, 10.655),
    (2.60, 10.610),
    (2.70, 10.528),
    (2.91, 10.305),
    (3.06, 10.140),
    (3.26, 9.910),
    (3.34, 9.780),
    (3.42, 9.535),
    (3.49, 9.080),
    (3.535, 8.420),
    (3.55, ROOF_REAR),
]


def _interp(pts, y):
    if y <= pts[0][0]:
        return pts[0][1]
    for (y0, v0), (y1, v1) in zip(pts, pts[1:]):
        if y <= y1:
            t = (y - y0) / max(1e-9, y1 - y0)
            return v0 + (v1 - v0) * t
    return pts[-1][1]


def _smooth(t):
    t = min(1.0, max(0.0, t))
    return t * t * (3.0 - 2.0 * t)


def _body_z(y):
    return _interp(BODY_PROF, y)


def _nose_x(y, z_abs):
    """Smooth streamlined front surface X(y, |z|) meeting x = NOSE_REAR tangentially at z = _body_z(y)."""
    xc = _interp(CENTER_X, y)
    w = _body_z(y)
    if w < 1e-5:
        return xc
    t = min(1.0, max(0.0, z_abs / w))
    x_back = NOSE_REAR if y <= 3.12 else NOSE_REAR - (NOSE_REAR - ROOF_REAR) * _smooth((y - 3.12) / 0.43)
    p = 2.75 if y < 2.48 else 2.30
    sweep = 1.0 - max(0.0, 1.0 - t ** p) ** (1.0 / p)
    return xc - (xc - x_back) * sweep


def _nose_normal(y, z, s=1.0):
    """Outward unit normal on the nose surface at (y, s*|z|)."""
    za = abs(z)
    dz = 0.012
    dy = 0.012
    w = _body_z(y)
    z0 = max(0.0, za - dz)
    z1 = min(w, za + dz)
    x_z0 = _nose_x(y, z0)
    x_z1 = _nose_x(y, z1)
    tz = V((x_z1 - x_z0, 0.0, s * (z1 - z0)))
    y0 = max(0.93, y - dy)
    y1 = min(3.54, y + dy)
    x_y0 = _nose_x(y0, min(za, _body_z(y0)))
    x_y1 = _nose_x(y1, min(za, _body_z(y1)))
    ty = V((x_y1 - x_y0, y1 - y0, 0.0))
    n = ty.cross(tz) if s > 0 else tz.cross(ty)
    if n.length < 1e-9:
        return V((1.0, 0.0, 0.0))
    if n.x < 0 and za < w * 0.9:
        n = -n
    return n.normalized()


def _white_top_y(t):
    """Exact continuous boundary curve between Shining White body and Cosmo Grey brow / windscreen mask."""
    if t <= 0.77:
        return 2.53
    if t >= 0.93:
        return 3.12
    u = (t - 0.77) / (0.93 - 0.77)
    return 2.53 + (3.12 - 2.53) * _smooth(u)


def _mask_top_y(t):
    """Exact continuous upper edge of the dark slate-grey windscreen mask (meets Cosmo Grey brow smoothly)."""
    if t <= 0.62:
        return 3.315
    if t >= 0.85:
        return _white_top_y(t)
    u = (t - 0.62) / (0.85 - 0.62)
    y_bot = _white_top_y(t)
    return 3.315 - (3.315 - y_bot) * (u ** 1.75)


def _build_nose_shell(m, glass):
    """Build streamlined 281 nose with curve-aligned material splits (zero jagged stair-stepping)."""
    ts = [
        0.00, 0.07, 0.14, 0.21, 0.236, 0.29, 0.36, 0.44, 0.52, 0.60,
        0.67, 0.73, 0.77, 0.80, 0.83, 0.86, 0.89, 0.92, 0.95, 0.975, 1.00,
    ]

    def pt_at(y, t, s):
        z = _body_z(y) * t
        return (_nose_x(y, z), y, s * z)

    def emit_param_band(y_lo_fn, y_hi_fn, nv, mat_fn):
        for s in BOTH:
            grid = []
            for j in range(nv + 1):
                v = j / nv
                row = []
                for t in ts:
                    y0 = y_lo_fn(t)
                    y1 = y_hi_fn(t)
                    y = y0 + (y1 - y0) * v
                    row.append(pt_at(y, t, s))
                grid.append(row)
            for j in range(nv):
                v_mid = (j + 0.5) / nv
                for i in range(len(ts) - 1):
                    t_mid = 0.5 * (ts[i] + ts[i + 1])
                    y0 = y_lo_fn(t_mid)
                    y1 = y_hi_fn(t_mid)
                    if abs(y1 - y0) < 1e-5:
                        continue
                    y_mid = y0 + (y1 - y0) * v_mid
                    mat = mat_fn(y_mid, t_mid)
                    q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
                    m.face(mat, q[::-1] if s > 0 else q)

    emit_param_band(lambda t: 0.93, lambda t: 1.07, 3, lambda y, t: "strato_blue")
    emit_param_band(lambda t: 1.07, _white_top_y, 16, lambda y, t: "white")
    emit_param_band(_white_top_y, _mask_top_y, 10, lambda y, t: "mask_grey")

    def brow_mat(y, t):
        xm = _nose_x(y, _body_z(y) * t)
        if y > 3.455 and xm < 8.55 and t < 0.78:
            return "roof"
        return "cosmo_grey"

    emit_param_band(_mask_top_y, lambda t: 3.55, 12, brow_mat)

    for s in BOTH:
        pts_y = [3.12, 3.22, 3.34, 3.44, 3.51, 3.54, 3.55]
        r0 = [(ROOF_REAR, y, s * _body_z(y)) for y in pts_y]
        r1 = [(NOSE_REAR, y, s * _body_z(y)) for y in pts_y]
        for j in range(len(pts_y) - 1):
            ym = 0.5 * (pts_y[j] + pts_y[j + 1])
            mat = "cosmo_grey" if ym < 3.47 else "roof"
            q = [r0[j], r1[j], r1[j + 1], r0[j + 1]]
            m.face(mat, q if s > 0 else q[::-1])

    # Stainless anti-climber / front step lip at y = 1.065..1.095 m
    lip_ts = [i / 24 for i in range(-24, 25)]
    lip_top, lip_bot, lip_in_t, lip_in_b = [], [], [], []
    for t in lip_ts:
        s = 1.0 if t >= 0 else -1.0
        za = abs(t) * _body_z(1.07) * 0.84
        x_base = _nose_x(1.07, za)
        proj = 0.092 * _smooth(1.0 - abs(t) ** 2.4)
        lip_top.append((x_base + proj, 1.095, s * za))
        lip_bot.append((x_base + proj, 1.066, s * za))
        lip_in_t.append((x_base - 0.02, 1.095, s * za))
        lip_in_b.append((x_base - 0.02, 1.066, s * za))
    m.strip("inox", lip_in_t, lip_top)
    m.strip("inox", lip_top, lip_bot)
    m.strip("inox", lip_bot, lip_in_b)

    # Curved recessed underfloor closure inside the blue skirt
    for s in BOTH:
        ring_out = [pt_at(0.93, t, s) for t in ts]
        ring_in = [(min(p[0] - 0.12, 10.10), 0.93, p[2] * 0.65) for p in ring_out]
        m.strip("graphite", ring_out if s > 0 else ring_in, ring_in if s > 0 else ring_out)
    m.box("graphite", 9.15, 0.94, 0.0, 1.85, 0.04, 1.85, 0.01)


def _build_windscreen(m, glass):
    """Three-piece raked 281 windscreen with rounded outer corners, dark cabin backing (no cab) & twin wipers."""
    def pt(y, z, lift=0.0):
        x = _nose_x(y, abs(z))
        n = _nose_normal(y, z, 1.0 if z >= 0 else -1.0)
        return V((x, y, z)) + n * lift

    def curved_pane(batch, mat, y0, y1, z0_lo, z1_lo, z0_hi, z1_hi, lift=0.008, nu=10, nv=6):
        grid = []
        for j in range(nv + 1):
            v = j / nv
            y = y0 + (y1 - y0) * v
            za = z0_lo + (z0_hi - z0_lo) * v
            zb = z1_lo + (z1_hi - z1_lo) * v
            row = []
            for i in range(nu + 1):
                u = i / nu
                z = za + (zb - za) * u
                row.append(tuple(pt(y, z, lift)))
            grid.append(row)
        for j in range(nv):
            for i in range(nu):
                q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
                batch.face(mat, q[::-1])

    for y0, y1, z_half in ((3.025, 3.275, 0.275), (2.675, 2.895, 0.232)):
        curved_pane(m, "rubber", y0 - 0.018, y1 + 0.018, -(z_half + 0.020), z_half + 0.020, -(z_half + 0.018), z_half + 0.018, lift=0.004, nu=8, nv=4)
        curved_pane(m, "cab_dark", y0, y1, -z_half, z_half, -z_half * 0.96, z_half * 0.96, lift=0.007, nu=8, nv=4)
        curved_pane(glass, "cab_glass", y0, y1, -z_half, z_half, -z_half * 0.96, z_half * 0.96, lift=0.013, nu=8, nv=4)

    for s in BOTH:
        nv, nu = 10, 10
        y0, y1 = 2.625, 3.265

        def side_glass_z(v, pad=0.0):
            z_in = 0.355 - 0.015 * v - pad
            z_out_base = 1.070 - 0.215 * (v ** 1.35)
            corner_cut = 0.055 * ((1.0 - min(1.0, v * 5.0)) ** 2) + 0.045 * ((max(0.0, (v - 0.80) / 0.20)) ** 2)
            z_out = z_out_base - corner_cut + pad
            return (z_in, z_out) if s > 0 else (-z_out, -z_in)

        def emit_side_pane(batch, mat, pad_y, pad_z, lift):
            grid = []
            for j in range(nv + 1):
                v = j / nv
                y = (y0 - pad_y) + ((y1 + pad_y) - (y0 - pad_y)) * v
                za, zb = side_glass_z(v, pad_z)
                row = [tuple(pt(y, za + (zb - za) * (i / nu), lift)) for i in range(nu + 1)]
                grid.append(row)
            for j in range(nv):
                for i in range(nu):
                    q = [grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]]
                    batch.face(mat, q[::-1])

        emit_side_pane(m, "rubber", 0.020, 0.020, 0.004)
        emit_side_pane(m, "cab_dark", 0.0, 0.0, 0.007)
        emit_side_pane(glass, "cab_glass", 0.0, 0.0, 0.013)

        p_base = pt(2.59, s * 0.94, 0.022)
        p_mid = pt(2.83, s * 0.67, 0.036)
        p_tip = pt(3.04, s * 0.45, 0.030)
        m.rod("rubber", pt(2.59, s * 0.94, 0.004), p_base, 0.022, 16)
        m.tube("frit", [p_base, p_mid, p_tip], 0.009, 8)
        b0 = pt(2.74, s * 0.85, 0.022)
        b1 = pt(3.08, s * 0.43, 0.022)
        m.tube("rubber", [b0, b1], 0.007, 8)


def _build_gangway_seams_and_cab_windows(m, glass):
    """Central flush gangway door seams + horizontal white grab bar + signature teardrop side cab windows."""
    ys_seam = [1.095 + (2.53 - 1.095) * i / 20 for i in range(21)]
    for s in BOTH:
        z = s * 0.345
        pts = [tuple(V((_nose_x(y, 0.345), y, z)) + _nose_normal(y, z, s) * 0.003) for y in ys_seam]
        m.tube("rubber", pts, 0.0042, 6)

    y_bar = 1.91
    x_bar = _nose_x(y_bar, 0.175)
    bar_pts = [
        (x_bar - 0.005, y_bar, -0.175),
        (x_bar + 0.028, y_bar, -0.175),
        (x_bar + 0.032, y_bar, 0.0),
        (x_bar + 0.028, y_bar, 0.175),
        (x_bar - 0.005, y_bar, 0.175),
    ]
    m.tube("white", rounded(bar_pts, 0.015, 5), 0.010, 12)

    for s in BOTH:
        poly_xy = [
            (7.88, 2.66),
            (8.38, 2.66),
            (8.54, 2.71),
            (8.62, 2.81),
            (8.58, 2.93),
            (8.46, 3.03),
            (8.26, 3.08),
            (7.92, 3.08),
            (7.86, 3.02),
            (7.86, 2.72),
        ]

        def side_pt(x, y, lift=0.0):
            w = _body_z(y)
            if x <= NOSE_REAR:
                return (x, y, s * (w + lift))
            lo, hi = 0.0, w
            for _ in range(24):
                mid = 0.5 * (lo + hi)
                if _nose_x(y, mid) > x:
                    lo = mid
                else:
                    hi = mid
            z = 0.5 * (lo + hi)
            n = _nose_normal(y, s * z, s)
            return tuple(V((x, y, s * z)) + n * lift)

        cx = sum(p[0] for p in poly_xy) / len(poly_xy)
        cy = sum(p[1] for p in poly_xy) / len(poly_xy)
        outer_xy = [(cx + (px - cx) * 1.06, cy + (py - cy) * 1.09) for px, py in poly_xy]
        inner_xy = [(cx + (px - cx) * 0.94, cy + (py - cy) * 0.92) for px, py in poly_xy]

        ring_out = [side_pt(px, py, 0.004) for px, py in outer_xy]
        ring_mid = [side_pt(px, py, 0.008) for px, py in poly_xy]
        ring_in = [side_pt(px, py, 0.006) for px, py in inner_xy]
        if s > 0:
            m.join("rubber", ring_out, ring_mid)
            m.join("rubber", ring_mid, ring_in)
            m.face("cab_dark", ring_in)
            glass.face("cab_glass", [side_pt(px, py, 0.011) for px, py in inner_xy])
        else:
            m.join("rubber", ring_mid, ring_out)
            m.join("rubber", ring_in, ring_mid)
            m.face("cab_dark", ring_in[::-1])
            glass.face("cab_glass", [side_pt(px, py, 0.011) for px, py in inner_xy][::-1])


def _build_lamps_skirt_coupler(m, glass):
    """Deep-black capsule halogen headlamps, vertical red tail lamps, sweeping Strato Blue skirts & coupler."""
    head_l, head_r = Batch(), Batch()
    tail_l, tail_r = Batch(), Batch()

    # 1. Deep matte-black horizontal capsule dual headlamp pods (y = 1.49 m, z = +-0.76 m)
    # All capsule interior layers sit strictly proud (+0.006..+0.022 m) of the unperforated white nose skin
    # with outward normals so the bright warm-gold halogen beams glow cleanly without clipping.
    for s, hb in ((-1, head_l), (1, head_r)):
        zc = s * 0.76
        yc = 1.49
        xc = _nose_x(yc, 0.76)
        n = _nose_normal(yc, zc, s)
        axis = V((n.x, 0.0, n.z * 0.72)).normalized()
        up_v = V((0.0, 1.0, 0.0))
        right = axis.cross(up_v).normalized()
        c_surf = V((xc, yc, zc))

        pill_out = outline(0.324, 0.132, 0.064, 14)
        pill_in = outline(0.286, 0.100, 0.048, 14)

        def pill_ring(pts, d):
            return [tuple(c_surf + right * u + up_v * v + axis * d) for u, v in pts]

        r_base = pill_ring(pill_out, -0.004)
        r_front = pill_ring(pill_out, 0.022)
        r_rim = pill_ring(pill_in, 0.022)
        r_back = pill_ring(pill_in, 0.006)
        m.join("frit", r_front, r_base)
        m.join("frit", r_rim, r_front)
        m.join("lamp_case", r_back, r_rim)
        m.face("lamp_case", r_back)
        glass.face("lamp_cover", pill_ring(pill_in, 0.021))

        # Twin warm halogen headlamps proud inside the black capsule (UVs sample hot gold-white cores of head.png)
        for dx_off, rad, uv_u in ((-0.064, 0.043, 0.25), (0.064, 0.043, 0.75)):
            lc = c_surf + right * dx_off + axis * 0.007
            m.lathe("lamp_ring", lc, axis, [(0.0, rad + 0.004), (0.009, rad + 0.004), (0.011, rad - 0.002)], 28)
            k_ring = 28
            r0 = [lc + right * (rad * cos(i * 2 * pi / k_ring)) + up_v * (rad * sin(i * 2 * pi / k_ring)) + axis * 0.007 for i in range(k_ring)]
            r1 = [lc + right * (rad * 0.62 * cos(i * 2 * pi / k_ring)) + up_v * (rad * 0.62 * sin(i * 2 * pi / k_ring)) + axis * 0.014 for i in range(k_ring)]
            for i in range(k_ring):
                hb.face("head", [r0[i - 1], r0[i], r1[i], r1[i - 1]], [(uv_u, 0.5)] * 4)
            hb.face("head", r1, [(uv_u, 0.5)] * k_ring)

    # 2. Curved dark under-nose beam + hooded vertical rectangular ruby-red tail lamps
    beam_pts = [
        (0.00, 10.50),
        (0.50, 10.48),
        (0.76, 10.44),
        (1.00, 10.30),
        (1.18, 10.05),
    ]
    for s in BOTH:
        b_top = [(x, 0.925, s * z) for z, x in beam_pts]
        b_bot = [(x, 0.645, s * z) for z, x in beam_pts]
        b_in_t = [(9.90, 0.925, s * z * 0.85) for z, _ in beam_pts]
        b_in_b = [(9.90, 0.645, s * z * 0.85) for z, _ in beam_pts]
        if s > 0:
            m.strip("graphite", b_top, b_bot)
            m.strip("graphite", b_bot, b_in_b)
            m.strip("graphite", b_in_t, b_top)
        else:
            m.strip("graphite", b_bot, b_top)
            m.strip("graphite", b_in_b, b_bot)
            m.strip("graphite", b_top, b_in_t)

    for s, tb in ((-1, tail_l), (1, tail_r)):
        zt = s * 0.68
        yt = 0.77
        xt = 10.485
        # Deep-black recessed housing + subtle upper visor hood blocking sky glare so red tail emission reads vivid ruby-red
        m.box("lamp_case", xt - 0.006, yt, zt, 0.048, 0.220, 0.094, 0.007, 2)
        m.box("lamp_case", xt + 0.022, yt + 0.106, zt, 0.036, 0.012, 0.094, 0.003, 1)
        tb.box("tail", xt + 0.016, yt, zt, 0.022, 0.194, 0.068, 0.005, 2)
        m.box("cast", 10.34, 0.76, s * 0.92, 0.16, 0.16, 0.14, 0.010)

    # 3. Twin sweeping Strato Blue lower aerodynamic obstacle skirts
    skirt_pts = [
        (0.45, 10.60, 0.24, 0.56),
        (0.66, 10.57, 0.24, 0.57),
        (0.90, 10.43, 0.25, 0.59),
        (1.12, 10.17, 0.28, 0.62),
        (1.26, 9.84, 0.34, 0.66),
        (1.34, 9.44, 0.42, 0.74),
    ]
    for s in BOTH:
        outer_bot, outer_top, inner_bot, inner_top = [], [], [], []
        for z, x, yb, yt in skirt_pts:
            outer_bot.append((x + 0.025, yb, s * z))
            outer_top.append((x, yt, s * z))
            inner_bot.append((x - 0.022, yb + 0.010, s * (z - 0.036)))
            inner_top.append((x - 0.045, yt, s * (z - 0.036)))
        if s > 0:
            m.strip("strato_blue", outer_top, outer_bot)
            m.strip("strato_blue", outer_bot, inner_bot)
            m.strip("graphite", inner_bot, inner_top)
            m.strip("strato_blue", inner_top, outer_top)
        else:
            m.strip("strato_blue", outer_bot, outer_top)
            m.strip("strato_blue", inner_bot, outer_bot)
            m.strip("graphite", inner_top, inner_bot)
            m.strip("strato_blue", outer_top, inner_top)
        cap_f = [outer_bot[0], outer_top[0], inner_top[0], inner_bot[0]]
        m.face("strato_blue", cap_f if s > 0 else cap_f[::-1])
        m.box("graphite", 9.82, 0.62, s * 0.88, 0.35, 0.44, 0.08, 0.01)

    # 4. Tight-lock coupler + signature 3-tier silver cylindrical electrical coupler drums
    cx_face = 10.76
    cy_coup = 0.80
    m.rod("coupler", (10.05, cy_coup, 0.0), (cx_face - 0.14, cy_coup, 0.0), 0.068, 22)
    m.box("coupler", cx_face - 0.12, cy_coup, 0.0, 0.22, 0.21, 0.24, 0.025, 3)
    m.box("coupler", cx_face - 0.03, cy_coup, 0.14, 0.12, 0.24, 0.04, 0.008, 2)
    m.box("coupler", cx_face - 0.03, cy_coup, -0.14, 0.12, 0.22, 0.04, 0.008, 2)
    m.rod("cone", (cx_face - 0.04, cy_coup, 0.055), (cx_face + 0.08, cy_coup, 0.055), 0.055, 16, 0.022)
    for ey in (0.61, 0.51, 0.41):
        m.rod("drum", (cx_face - 0.06, ey, -0.155), (cx_face - 0.06, ey, 0.155), 0.040, 20)
        for s in BOTH:
            m.box("coupler", cx_face - 0.08, ey, s * 0.175, 0.10, 0.085, 0.032, 0.008, 2)
    for s in BOTH:
        m.box("coupler", cx_face - 0.16, 0.54, s * 0.20, 0.09, 0.42, 0.035, 0.008, 2)
        m.tube("rubber", spline([(10.38, 0.72, s * 0.34), (10.46, 0.50, s * 0.38), (10.40, 0.36, s * 0.30)], 5), 0.016, 10)

    head_l.emit("light_head_L")
    head_r.emit("light_head_R")
    tail_l.emit("light_tail_L")
    tail_r.emit("light_tail_R")


def _build_wau703_hvac(car):
    """Streamlined WAU703 low-profile elliptical-dome roof HVAC units (2 per car, roof_281.jpg)."""
    specs = car.get("wau703")
    if not specs:
        return
    m = Batch()
    for cx in specs["centers"]:
        half_l = 2.08
        half_w = 0.78
        y_base = camber(car, half_w) - 0.02
        y_top = 3.935

        stations = []
        n_st = 12
        for i in range(n_st + 1):
            u = -1.0 + 2.0 * i / n_st
            x = cx + u * half_l
            h_frac = max(0.08, (1.0 - abs(u) ** 3.2) ** 0.42)
            w_frac = max(0.74, (1.0 - 0.26 * (abs(u) ** 2.6)))
            stations.append((x, h_frac, w_frac))

        def arc_sec(h_frac, w_frac):
            w = half_w * w_frac
            y_crest = y_base + (y_top - y_base) * h_frac
            y_sh = y_base + (y_crest - y_base) * 0.48
            pts = [(y_base, -w), (y_sh, -w)]
            for i in range(1, 16):
                t = -1.0 + 2.0 * i / 16.0
                y = y_sh + (y_crest - y_sh) * sqrt(max(0.0, 1.0 - t * t))
                pts.append((y, w * t))
            pts.extend([(y_sh, w), (y_base, w)])
            return pts

        rings = [[(x, y, z) for y, z in arc_sec(hf, wf)] for x, hf, wf in stations]
        for a, b in zip(rings, rings[1:]):
            m.join("hvac", a, b)
        m.face("hvac", rings[0][::-1])
        m.face("hvac", rings[-1])

        r_fan = 0.42
        m.rod("graphite", (cx, y_top - 0.010, 0.0), (cx, y_top + 0.004, 0.0), r_fan, 36)
        m.lathe("hvac", (cx, y_top - 0.005, 0.0), (0, 1, 0), [(0.0, r_fan + 0.03), (0.011, r_fan + 0.025), (0.013, r_fan - 0.005)], 36)
        for i in range(-6, 7):
            dz = i * 0.062
            hl = sqrt(max(0.001, r_fan * r_fan - dz * dz))
            m.rod("alloy", (cx - hl, y_top + 0.006, dz), (cx + hl, y_top + 0.006, dz), 0.005, 6)

        for d in BOTH:
            ux = cx + d * 1.18
            m.box("graphite", ux, y_top - 0.045, 0.0, 0.56, 0.018, 0.92, 0.005)
            for j in range(9):
                m.box("hvac", ux - 0.24 + j * 0.060, y_top - 0.034, 0.0, 0.018, 0.010, 0.90, 0.002)
        for s in BOTH:
            for d in BOTH:
                ux = cx + d * 0.78
                m.box("graphite", ux, y_base + 0.19, s * (half_w - 0.015), 1.32, 0.12, 0.012, 0.004)
                for j in range(18):
                    m.box("hvac", ux - 0.61 + j * 0.072, y_base + 0.19, s * (half_w - 0.008), 0.016, 0.115, 0.008, 0.002)
    m.emit("hvac_units")


def _build_wps27d_panto(car):
    """WPS27D lower-frame-crossing pantograph + roof HV arrester/fuse box on Moha 281 (side_moha281.jpg)."""
    spec = car.get("wps27d")
    if not spec:
        return
    cx = spec["x"]
    contact = spec.get("contact", 5.10)
    m = Batch()
    roof_y = camber(car, 0.56)
    base_y = roof_y + 0.165
    knee_y = (base_y + contact - 0.14) / 2.0
    head_y = contact - 0.12

    # 4 corrugated porcelain insulators + base frame rails
    for dx in (-0.54, 0.54):
        for s in BOTH:
            x, z = cx + dx, s * 0.56
            m.box("cast", x, roof_y + 0.008, z, 0.18, 0.022, 0.18, 0.006)
            m.lathe(
                "insulator",
                (x, roof_y + 0.018, z),
                (0, 1, 0),
                [(0, 0.055)]
                + [
                    (0.018 + 0.024 * i + t, r)
                    for i in range(5)
                    for t, r in ((0, 0.048), (0.006, 0.078), (0.012, 0.078), (0.019, 0.050))
                ]
                + [(0.150, 0.045)],
                24,
            )
    for s in BOTH:
        z = s * 0.56
        m.rod("cast", (cx - 0.62, base_y, z), (cx + 0.62, base_y, z), 0.032, 16)
    for dx in (-0.54, 0.0, 0.54):
        m.rod("cast", (cx + dx, base_y, -0.56), (cx + dx, base_y, 0.56), 0.028, 16)
    m.rod("graphite", (cx - 0.30, base_y + 0.04, 0.0), (cx + 0.30, base_y + 0.04, 0.0), 0.044, 18)
    m.box("cast", cx, base_y + 0.03, 0.22, 0.34, 0.07, 0.18, 0.01, 2)

    # Signature lower crossed X-frame (下枠交差形 WPS27D)
    for s in BOTH:
        z_arm = s * 0.32
        z_off = 0.045 * s
        m.rod("cast", (cx - 0.28, base_y + 0.02, z_arm + z_off), (cx + 0.78, knee_y, z_arm * 0.62), 0.028, 16)
        m.rod("cast", (cx + 0.28, base_y + 0.02, z_arm - z_off), (cx - 0.78, knee_y, z_arm * 0.62), 0.028, 16)
        m.rod("inox", (cx - 0.42, base_y + 0.02, z_arm * 0.85), (cx + 0.62, knee_y, z_arm * 0.48), 0.013, 12)
        m.rod("inox", (cx + 0.42, base_y + 0.02, z_arm * 0.85), (cx - 0.62, knee_y, z_arm * 0.48), 0.013, 12)
        m.rod("cast", (cx - 0.78, knee_y, z_arm * 0.62), (cx, head_y, s * 0.28), 0.022, 14)
        m.rod("cast", (cx + 0.78, knee_y, z_arm * 0.62), (cx, head_y, s * 0.28), 0.022, 14)
    for x_k, y_k, z_k in ((cx - 0.78, knee_y, 0.26), (cx + 0.78, knee_y, 0.26), (cx, head_y, 0.42)):
        m.rod("cast", (x_k, y_k, -z_k), (x_k, y_k, z_k), 0.026, 16)

    # Collector head: twin graphite contact strips + down-curved copper horns reaching exact contact height
    for s in BOTH:
        m.box("cast", cx, head_y + 0.026, s * 0.40, 0.34, 0.028, 0.048, 0.008)
        for dx in (-0.13, 0.13):
            m.rod("cast", (cx + dx, head_y + 0.032, s * 0.40), (cx + dx, contact - 0.032, s * 0.40), 0.016, 12)
    for dx in (-0.13, 0.13):
        m.box("graphite", cx + dx, contact - 0.010, 0.0, 0.040, 0.020, 1.12, 0.005, 2)
        m.box("alloy", cx + dx, contact - 0.028, 0.0, 0.046, 0.018, 1.18, 0.005, 2)
        for s in BOTH:
            m.tube(
                "copper",
                spline(
                    [
                        (cx + dx, contact - 0.026, s * 0.56),
                        (cx + dx, contact - 0.032, s * 0.68),
                        (cx + dx, contact - 0.088, s * 0.81),
                        (cx + dx, contact - 0.185, s * 0.90),
                    ],
                    5,
                ),
                0.012,
                10,
            )
    m.emit("pantograph_main", (cx, roof_y, 0.0))

    # Roof HV fuse/arrester box + bus lead behind pantograph (clearly visible in side_moha281.jpg)
    hv = Batch()
    bx = spec.get("fuseX", cx + 1.55)
    ry = camber(car, 0.45)
    hv.box("hvac", bx, ry + 0.11, 0.48, 0.64, 0.18, 0.30, 0.015, 2)
    hv.box("cast", bx, ry + 0.015, 0.48, 0.68, 0.03, 0.34, 0.006)
    hv.lathe("insulator", (bx - 0.52, ry, 0.56), (0, 1, 0), [(0, 0.045), (0.04, 0.068), (0.08, 0.045), (0.12, 0.068), (0.16, 0.042)], 18)
    hv.tube("rubber", rounded([(cx + 0.54, base_y - 0.02, 0.56), (bx - 0.52, ry + 0.17, 0.56), (bx - 0.28, ry + 0.14, 0.50)], 0.05, 5), 0.015, 10)
    hv.tube("rubber", rounded([(bx + 0.28, ry + 0.14, 0.50), (9.65, ry + 0.06, 0.50), (9.73, 3.05, 0.50)], 0.06, 5), 0.015, 10)
    hv.emit("roof_hv_gear")


def _build_saloon_leds(car):
    """Overhead 3-color bulkhead LED boards centered above saloon end doors (inside_ord.jpg)."""
    leds = car.get("saloonLeds")
    if not leds:
        return
    for spec in leds:
        x = spec["x"]
        face = spec["face"]  # +1 faces +X (rear bulkhead), -1 faces -X (front bulkhead)
        y = spec.get("y", 3.33)
        w = spec.get("w", 0.76)
        h = spec.get("h", 0.14)
        b = Batch()
        # Dark recessed bezel frame mounted on the bulkhead header panel above the doorway
        b.box("bezel", x + face * 0.022, y, 0.0, 0.030, h + 0.036, w + 0.050, 0.006, 2)
        # Active LED display quad with clean upright UVs (left-to-right when viewed from inside the saloon)
        xf = x + face * 0.039
        hw, hh = w / 2.0, h / 2.0
        if face > 0:
            # Looking toward -X from +X: screen left is +Z, screen right is -Z
            pts = [(xf, y - hh, hw), (xf, y - hh, -hw), (xf, y + hh, -hw), (xf, y + hh, hw)]
        else:
            # Looking toward +X from -X: screen left is -Z, screen right is +Z
            pts = [(xf, y - hh, -hw), (xf, y - hh, hw), (xf, y + hh, hw), (xf, y + hh, -hw)]
        b.face(spec["material"], pts, [(0, 0), (1, 0), (1, 1), (0, 1)])
        b.emit(spec["node"])


def _build_side_extras(car):
    """Inter-car yaw dampers on gangway ends & painted crew door window/steps."""
    m = Batch()
    ends = [-1] if car.get("nose") else BOTH
    for d in ends:
        x_end = car["body"]["rear"] if d < 0 else car["body"]["front"]
        for s in BOTH:
            m.box("alloy", x_end + d * 0.06, 1.56, s * 1.18, 0.14, 0.72, 0.14, 0.02, 2)
            m.rod("cast", (x_end + d * 0.08, 1.98, s * 1.18), (x_end + d * 0.12, 2.48, s * 1.12), 0.035, 14)
            m.rod("alloy", (x_end + d * 0.06, 2.66, s * 1.14), (x_end + d * 0.10, 2.66, s * 0.96), 0.075, 18)

    crew = car.get("crewDoor")
    if crew:
        cx = crew["x"]
        for s in BOTH:
            m.box("rubber", cx, 2.42, s * (HALF_W + 0.002), 0.25, 0.62, 0.006, 0.018, 3)
            m.box("cab_dark", cx, 2.42, s * (HALF_W + 0.004), 0.21, 0.58, 0.004, 0.012, 2)
            m.box("alloy", cx, 0.72, s * 1.32, 0.42, 0.024, 0.12, 0.004)
            for d in BOTH:
                m.box("alloy", cx + d * 0.19, 0.84, s * 1.32, 0.024, 0.24, 0.04, 0.004)

    # Solid interior dividing wall for Kuha 281 former baggage compartment
    bag_x = car.get("baggageWallX")
    if bag_x is not None:
        m.box("panel", bag_x, 2.15, 0.0, 0.06, 2.00, 2.68, 0.005)
    if m.faces:
        m.emit("body_extras")


def build(car):
    """Hook called by common/build.py to emit 281 bespoke nose, WAU703 HVAC, WPS27D panto, saloon LEDs & fittings."""
    import bpy

    for obj in list(bpy.data.objects):
        if obj.type == "MESH" and len(obj.data.polygons) == 0:
            bpy.data.objects.remove(obj, do_unlink=True)

    with kit.plain():
        _build_wau703_hvac(car)
        _build_wps27d_panto(car)
        _build_saloon_leds(car)
        _build_side_extras(car)
        if car.get("nose"):
            m = Batch()
            glass = Batch()
            _build_nose_shell(m, glass)
            _build_windscreen(m, glass)
            _build_gangway_seams_and_cab_windows(m, glass)
            _build_lamps_skirt_coupler(m, glass)
            m.emit("cab_front_assembly")
            glass.emit("cab_windscreen")
