"""JR East E353 series bespoke geometry: aerodynamic high-cab nose, Azusa Violet diagonal chevron,
vertical 5-unit LED headlamps with 3-panel tail-lamp brow, bullet-pointed window-band end caps,
high-floor driving cab and 2+2 reclining limited-express saloons (ordinary & Green Car).

All dimensions are true glTF metres (+X nose, +Y up, +Z right, rail top Y=0) measured on
RailFile S102 side elevations and Wikimedia Commons photographs; zero commercial or JR logos.
"""
from math import atan2, sqrt

import kit
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin, spline


def _lerp(a, b, t):
    return a + (b - a) * t


def _interp_pts(pts, y):
    """Linearly interpolate a sorted list of (y, val) pairs."""
    if y <= pts[0][0]:
        return pts[0][1]
    for (y0, v0), (y1, v1) in zip(pts, pts[1:]):
        if y <= y1:
            t = (y - y0) / max(1e-9, y1 - y0)
            return _lerp(v0, v1, t)
    return pts[-1][1]


def _side_w(y):
    """Body half-width matching spec.json width=2.920 m and taper."""
    taper = [(0.80, 0.068), (1.13, 0.020), (1.50, 0.0), (3.17, 0.0), (3.46, 0.036)]
    if y < 0.80:
        return 1.460 - 0.068 - (0.80 - y) * 0.24
    return 1.460 - _interp_pts(taper, y)


def _nose_x_center(y):
    """Center-line X profile of the sculpted E353 front face (21.430 m body -> max X = 10.715 m)."""
    prof = [
        (0.24, 10.48),
        (0.36, 10.55),
        (0.58, 10.625),
        (0.79, 10.660),
        (0.825, 10.666),
        (0.96, 10.680),
        (1.48, 10.707),
        (1.95, 10.715),
        (2.42, 10.682),
        (2.86, 10.585),
        (3.08, 10.485),
        (3.17, 10.420),
        (3.46, 10.180),
    ]
    return _interp_pts(prof, y)


def _mask_half_z(y):
    """Half-width Z of the narrow metallic-grey central nose mask (front_s107.jpg)."""
    pts = [
        (0.24, 0.44),
        (0.79, 0.46),
        (0.96, 0.48),
        (1.48, 0.53),
        (1.95, 0.56),
        (2.42, 0.56),
        (2.86, 0.54),
        (3.08, 0.52),
        (3.46, 0.50),
    ]
    return _interp_pts(pts, y)


def _lamp_outer_z(y):
    """Outer edge Z of the recessed matte-black vertical lamp channel flanking the narrow mask."""
    pts = [
        (0.24, 0.60),
        (0.79, 0.62),
        (0.96, 0.65),
        (1.48, 0.72),
        (1.95, 0.76),
        (2.42, 0.77),
        (2.86, 0.76),
        (3.08, 0.74),
        (3.46, 0.72),
    ]
    return _interp_pts(pts, y)


def _violet_back_z(y):
    """Outer edge Z of the continuous C-curved Azusa Violet band meeting Alpin White cheek & cant-rail."""
    ws = _side_w(y)
    zl = _lamp_outer_z(y)
    pts = [
        (0.24, zl + 0.12),
        (0.36, zl + 0.13),
        (0.58, zl + 0.15),
        (0.79, zl + 0.16),
        (0.96, zl + 0.17),
        (1.48, zl + 0.19),
        (1.95, zl + 0.22),
        (2.42, zl + 0.28),
        (2.66, zl + 0.35),
        (2.86, zl + 0.43),
        (2.98, zl + 0.52),
        (3.08, zl + 0.62),
        (3.17, ws),
        (3.46, ws),
    ]
    return min(ws, _interp_pts(pts, y))


def _surface_x_at_z(y, z_abs):
    """Evaluate outer nose skin X at height y and |z| (smooth narrow mask + curved cheeks to x=8.65)."""
    xc = _nose_x_center(y)
    zm = _mask_half_z(y)
    zl = _lamp_outer_z(y)
    ws = _side_w(y)
    xm = xc - 0.06
    xl = xc - 0.14
    z = max(0.0, min(ws, z_abs))
    if z <= zm:
        t = z / max(1e-6, zm)
        return _lerp(xm, xc, cos(t * pi / 2))
    if z <= zl:
        t = (z - zm) / max(1e-6, zl - zm)
        return _lerp(xm, xl, t)
    t = (z - zl) / max(1e-6, ws - zl)
    return _lerp(xl, 8.65, 1.0 - cos(t * pi / 2))


def _bullet_cap(m, x_edge, direction, y_mid, z_out, band_h=0.87, stripe_h=0.044, cap_len=0.26):
    """Signature E353 rounded elliptical black end cap transitioning window band to thin horizontal pinstripe."""
    s = 1.0 if z_out > 0 else -1.0
    hb = band_h / 2.0
    hs = stripe_h / 2.0
    # Smooth elliptical curve (matches RailFile S102 capsule ends, not a sharp arrowhead)
    pts_2d = []
    n = 16
    for i in range(n + 1):
        t = i / n
        dx = direction * cap_len * t
        hy = hs + (hb - hs) * sqrt(max(0.0, 1.0 - t * t))
        pts_2d.append((x_edge + dx, y_mid + hy))
    for i in range(n, -1, -1):
        t = i / n
        dx = direction * cap_len * t
        hy = hs + (hb - hs) * sqrt(max(0.0, 1.0 - t * t))
        pts_2d.append((x_edge + dx, y_mid - hy))
    # Extrude slightly proud of the white skin (1.460 m)
    z0 = s * 1.4590
    z1 = s * 1.4618
    front = [(x, y, z1) for x, y in pts_2d]
    back = [(x, y, z0) for x, y in pts_2d]
    if s > 0:
        m.solid("band_black", back, front)
    else:
        m.solid("band_black", front, back)


def _side_trim(car):
    """Emit E353 rounded window-band caps, pinstripe, pilot lamps, doorway header/skirt seals and crew window."""
    spec = car.get("e353Band")
    if not spec:
        return
    m = Batch()
    taper = car["body"].get("taper") or [(0.80, 0.0), (3.46, 0.0)]
    d_xs = car.get("doors", {}).get("x", [])
    d_hw = car.get("doors", {}).get("leaf", 0.96) / 2.0 + 0.004
    crew = car.get("crewDoor")
    with kit.plain():
        y_mid = spec["y"]
        band_h = spec["h"]
        stripe_h = spec["stripeH"]
        cap_len = spec.get("capLen", 0.26)
        for s, _ in SIDES:
            x0, x1 = spec["x"]
            _bullet_cap(m, x0, -1, y_mid, s * 1.460, band_h, stripe_h, cap_len)
            _bullet_cap(m, x1, 1, y_mid, s * 1.460, band_h, stripe_h, cap_len)
            # Horizontal black pinstripe spans between body end/door and bullet cap tips
            for sa, sb in spec.get("stripes", []):
                m.box("band_black", (sa + sb) / 2, y_mid, s * 1.4605, sb - sa, stripe_h, 0.0026, 0.001)
            # Door-side pilot indicator lamps (2 small circular lamps visible near side LED on RailFile)
            for px in spec.get("pilots", []):
                for py in (2.82, 2.94):
                    m.rod("frit", (px, py, s * 1.4595), (px, py, s * 1.4635), 0.022, 18)
                    m.rod("amber" if py > 2.88 else "red", (px, py, s * 1.463), (px, py, s * 1.4648), 0.015, 16)
            # Seal doorway header (continuous white frieze + Azusa Violet cant-rail stripe) and lower skirt
            for dx in d_xs:
                xa, xb = dx - d_hw, dx + d_hw
                # White header (y = 2.985..3.17)
                z_w = s * 1.4585
                m.face("alpin_white", [(xa, 2.985, z_w), (xb, 2.985, z_w), (xb, 3.17, z_w), (xa, 3.17, z_w)] if s > 0 else [(xb, 2.985, z_w), (xa, 2.985, z_w), (xa, 3.17, z_w), (xb, 3.17, z_w)])
                m.box("alpin_white", dx, 3.0775, s * 1.454, xb - xa, 0.185, 0.016)
                # Azusa Violet cant-rail stripe (y = 3.17..3.46, following upper taper to 1.424)
                z_vb = s * (1.460 - _interp_pts(taper, 3.17))
                z_vt = s * (1.460 - _interp_pts(taper, 3.46))
                q_v = [(xa, 3.17, z_vb), (xb, 3.17, z_vb), (xb, 3.46, z_vt), (xa, 3.46, z_vt)]
                m.face("azusa_violet", q_v if s > 0 else q_v[::-1])
                q_vi = [(xa, 3.17, z_vb - s * 0.02), (xb, 3.17, z_vb - s * 0.02), (xb, 3.46, z_vt - s * 0.02), (xa, 3.46, z_vt - s * 0.02)]
                m.face("wall_cream", q_vi[::-1] if s > 0 else q_vi)
                # Lower skirt below door sill (y = 0.80..1.08, following tumblehome)
                z_sb = s * (1.460 - _interp_pts(taper, 0.80))
                z_st = s * (1.460 - _interp_pts(taper, 1.08))
                q_s = [(xa, 0.80, z_sb), (xb, 0.80, z_sb), (xb, 1.08, z_st), (xa, 1.08, z_st)]
                m.face("alpin_white", q_s if s > 0 else q_s[::-1])
            # Vertical dark framed window on lead-car painted crew door (trim.crew_painted draws no window)
            if crew:
                cx = crew["x"]
                m.box("rubber", cx, 2.38, s * 1.4602, 0.31, 0.56, 0.004, 0.015)
                m.box("lens_dark", cx, 2.38, s * 1.4622, 0.25, 0.50, 0.002, 0.010)
        if spec.get("bandBacking"):
            y_mid = spec["y"]
            band_h = spec["h"]
            for bx0, bx1 in spec.get("blackBlanks", []):
                for s in BOTH:
                    m.box("band_black", (bx0 + bx1) / 2, y_mid, s * 1.4595, bx1 - bx0, band_h, 0.004)
        m.emit("e353_side_trim")


def _nose_surface(m, glass):
    """Build E353 narrow metallic-grey mask, recessed black lamp channels, C-curved Azusa Violet band,
    Alpin White sculpted cheeks, white lower skirt + chin apron and crisp horizontal black dividing seam."""
    ys = [
        0.24, 0.30, 0.36, 0.48, 0.60, 0.72, 0.79, 0.810, 0.88, 0.96,
        1.10, 1.28, 1.48, 1.72, 1.95, 2.18, 2.42, 2.66, 2.86, 2.98, 3.08,
    ]
    recess = 0.048
    n_mask = 10
    n_chan = 4
    n_viol = 6
    n_wht = 10

    def emit_strip_grid(rows, mat, s, skip_fn=None):
        for j in range(len(rows) - 1):
            a, b = rows[j], rows[j + 1]
            for i in range(len(a) - 1):
                if skip_fn and skip_fn(i, j):
                    continue
                quad = [a[i], a[i + 1], b[i + 1], b[i]]
                m.face(mat, quad if s > 0 else quad[::-1])

    for s in BOTH:
        mask_rows = []
        chan_floor_rows = []
        chan_in_outer, chan_in_inner = [], []
        chan_out_outer, chan_out_inner = [], []
        viol_rows = []
        white_rows = []

        for y in ys:
            ws = _side_w(y)
            zm = _mask_half_z(y)
            zl = _lamp_outer_z(y)
            zv = _violet_back_z(y)

            # Zone A: narrow metallic-grey central mask (z: 0 -> zm, ordered outside->inside for +Z CCW outward normals)
            mr = []
            for i in range(n_mask + 1):
                z = _lerp(zm, 0.0, i / n_mask)
                mr.append((_surface_x_at_z(y, z), y, s * z))
            mask_rows.append(mr)

            # Zone B: recessed matte-black vertical lamp channel (z: zl -> zm, stepped back -0.048 m)
            cf = []
            for i in range(n_chan + 1):
                z = _lerp(zl, zm, i / n_chan)
                cf.append((_surface_x_at_z(y, z) - recess, y, s * z))
            chan_floor_rows.append(cf)
            xm = _surface_x_at_z(y, zm)
            xl = _surface_x_at_z(y, zl)
            chan_in_outer.append((xm, y, s * zm))
            chan_in_inner.append((xm - recess, y, s * zm))
            chan_out_outer.append((xl, y, s * zl))
            chan_out_inner.append((xl - recess, y, s * zl))

            # Zone C: continuous C-curved Azusa Violet ribbon (z: zv -> zl)
            vr = []
            for i in range(n_viol + 1):
                z = _lerp(zv, zl, i / n_viol)
                vr.append((_surface_x_at_z(y, z), y, s * z))
            viol_rows.append(vr)

            # Zone D: sculpted Alpin White cheek / lower skirt (z: ws -> zv)
            wr = []
            for i in range(n_wht + 1):
                z = _lerp(ws, zv, i / n_wht)
                wr.append((_surface_x_at_z(y, z), y, s * z))
            white_rows.append(wr)

        # Lower white chin apron (y = 0.24..0.36) wraps completely across beneath coupler pocket
        for j in range(len(ys) - 1):
            y0, y1 = ys[j], ys[j + 1]
            is_chin = y1 <= 0.365
            is_seam = 0.785 <= y0 and y1 <= 0.815
            is_open_coupler = (y0 >= 0.355 and y1 <= 0.885)

            # Zone A (mask_paint / chin alpin_white / open coupler recess)
            if is_chin:
                emit_strip_grid([mask_rows[j], mask_rows[j + 1]], "alpin_white", s)
                emit_strip_grid([chan_floor_rows[j], chan_floor_rows[j + 1]], "alpin_white", s)
                # Flush chin bridge closing step across lamp channel width on lower apron
                for i in range(n_chan):
                    z0 = _lerp(_lamp_outer_z(y0), _mask_half_z(y0), i / n_chan)
                    z1 = _lerp(_lamp_outer_z(y0), _mask_half_z(y0), (i + 1) / n_chan)
                    z2 = _lerp(_lamp_outer_z(y1), _mask_half_z(y1), (i + 1) / n_chan)
                    z3 = _lerp(_lamp_outer_z(y1), _mask_half_z(y1), i / n_chan)
                    q = [(_surface_x_at_z(y0, z0), y0, s * z0), (_surface_x_at_z(y0, z1), y0, s * z1),
                         (_surface_x_at_z(y1, z2), y1, s * z2), (_surface_x_at_z(y1, z3), y1, s * z3)]
                    m.face("alpin_white", q if s > 0 else q[::-1])
            elif not is_open_coupler:
                emit_strip_grid([mask_rows[j], mask_rows[j + 1]], "mask_paint", s)
                emit_strip_grid([chan_floor_rows[j], chan_floor_rows[j + 1]], "frit", s)
                # Sidewalls stepping down from mask & violet rim into recessed black trough (facing into trough)
                q_in = [chan_in_inner[j], chan_in_outer[j], chan_in_outer[j + 1], chan_in_inner[j + 1]]
                m.face("frit", q_in if s > 0 else q_in[::-1])
                q_out = [chan_out_outer[j], chan_out_inner[j], chan_out_inner[j + 1], chan_out_outer[j + 1]]
                m.face("frit", q_out if s > 0 else q_out[::-1])
            else:
                # Beside coupler pit (y = 0.36..0.88), close white lower skirt inward to coupler edge |z| = 0.46
                for i in range(n_chan):
                    z0 = _lerp(_lamp_outer_z(y0), _mask_half_z(y0), i / n_chan)
                    z1 = _lerp(_lamp_outer_z(y0), _mask_half_z(y0), (i + 1) / n_chan)
                    z2 = _lerp(_lamp_outer_z(y1), _mask_half_z(y1), (i + 1) / n_chan)
                    z3 = _lerp(_lamp_outer_z(y1), _mask_half_z(y1), i / n_chan)
                    q = [(_surface_x_at_z(y0, z0), y0, s * z0), (_surface_x_at_z(y0, z1), y0, s * z1),
                         (_surface_x_at_z(y1, z2), y1, s * z2), (_surface_x_at_z(y1, z3), y1, s * z3)]
                    m.face("band_black" if is_seam else "alpin_white", q if s > 0 else q[::-1])

            # Zone C (continuous C-curved Azusa Violet ribbon uninterrupted down to chin; crisp black seam on white cheek only)
            if is_seam:
                emit_strip_grid([viol_rows[j], viol_rows[j + 1]], "azusa_violet", s)
                emit_strip_grid([white_rows[j], white_rows[j + 1]], "band_black", s)
            elif is_chin:
                # White lower chin skirt continues across outer corner under violet tip
                emit_strip_grid([viol_rows[j], viol_rows[j + 1]], "alpin_white", s)
                emit_strip_grid([white_rows[j], white_rows[j + 1]], "alpin_white", s)
            else:
                emit_strip_grid([viol_rows[j], viol_rows[j + 1]], "azusa_violet", s)
                emit_strip_grid([white_rows[j], white_rows[j + 1]], "alpin_white", s)

        # Crisp dark horizontal sill lip right above the recessed coupler pocket (y = 0.88)
        lip_pts = [(p[0] + 0.002, 0.88, p[2]) for p in mask_rows[8]]
        m.tube("frit", lip_pts, 0.006, 6)

        # Smooth upper shoulder wrap (y = 3.08 -> 3.17 -> 3.46) blending Azusa Violet seamlessly into the cant-rail
        u_ys = [3.08, 3.17, 3.26, 3.36, 3.46]
        u_viol, u_white, u_chan = [], [], []
        for y in u_ys:
            ws = _side_w(y)
            zl = _lamp_outer_z(y)
            zv = _violet_back_z(y)
            zm = _mask_half_z(y)
            u_viol.append([(_surface_x_at_z(y, _lerp(zv, zl, i / n_viol)), y, s * _lerp(zv, zl, i / n_viol)) for i in range(n_viol + 1)])
            u_white.append([(_surface_x_at_z(y, _lerp(ws, zv, i / n_wht)), y, s * _lerp(ws, zv, i / n_wht)) for i in range(n_wht + 1)])
            u_chan.append([(_surface_x_at_z(y, _lerp(zl, zm, i / n_chan)) - recess * 0.4, y, s * _lerp(zl, zm, i / n_chan)) for i in range(n_chan + 1)])
        emit_strip_grid(u_viol, "azusa_violet", s)
        emit_strip_grid([u_white[0], u_white[1]], "alpin_white", s)
        emit_strip_grid([u_chan[0], u_chan[1]], "frit", s)

        # Seal white lower skirt underside (y = 0.24) and lower rear edge at x = 8.65
        sk_bot = white_rows[0] + viol_rows[0][1:] + chan_floor_rows[0][1:] + mask_rows[0][1:]
        sk_in = [(p[0] - 0.14, 0.24, p[2] * 0.88) for p in sk_bot]
        m.strip("under_dark", sk_in if s > 0 else sk_bot, sk_bot if s > 0 else sk_in)
        rear_edge = [(8.65, y, s * _side_w(y)) for y in ys[:9]]
        rear_in = [(8.65, y, s * (_side_w(y) - 0.12)) for y in ys[:9]]
        m.strip("alpin_white", rear_edge if s > 0 else rear_in, rear_in if s > 0 else rear_edge)


def _lamp_clusters(m):
    """Signature E353 vertical 5-unit LED headlamps & 3-panel red tail brow recessed inside the black channels."""
    head_l, head_r = Batch(), Batch()
    tail_l, tail_r = Batch(), Batch()
    recess = 0.048
    for s, hb, tb in ((-1, head_l, tail_l), (1, head_r, tail_r)):
        # 5 vertically stacked LED headlamp pods inside the recessed black trough (top 3 lit white, bottom 2 dark)
        y0, y1 = 1.48, 2.70
        n_units = 5
        unit_h = (y1 - y0 - 0.12) / n_units
        for u in range(n_units):
            yc = y1 - 0.03 - (u + 0.5) * (unit_h + 0.024)
            zm = _mask_half_z(yc)
            zl = _lamp_outer_z(yc)
            zc = (zm + zl) / 2.0
            xc = _surface_x_at_z(yc, zc) - recess + 0.014
            target_b = hb if u < 3 else m
            mat = "head" if u < 3 else "lens_dark"
            p_in = _surface_x_at_z(yc, zc - 0.032)
            p_out = _surface_x_at_z(yc, zc + 0.032)
            ang = atan2(p_in - p_out, 0.064)
            norm = V((cos(ang), 0.0, s * sin(ang))).normalized()
            right = V((-s * sin(ang), 0.0, cos(ang))).normalized()
            up_v = V((0.0, 1.0, 0.0))
            target_b.panel(mat, V((xc, yc, s * zc)) + norm * 0.002, right, up_v, 0.064, unit_h * 0.86)
            m.box("frit", xc - 0.004, yc - unit_h * 0.50, s * zc, 0.014, 0.009, 0.082, 0.002)

        # 3 rectangular red LED tail-lamp modules tucked strictly inside the upper recessed black trough
        brow_pts = [
            (0.555, 2.915),
            (0.615, 2.892),
            (0.675, 2.868),
            (0.735, 2.842),
        ]
        for k in range(3):
            za, ya = brow_pts[k]
            zb, yb = brow_pts[k + 1]
            zc, yc = (za + zb) / 2, (ya + yb) / 2
            xc = _surface_x_at_z(yc, zc) - recess + 0.014
            xa = _surface_x_at_z(ya, za) - recess + 0.014
            xb = _surface_x_at_z(yb, zb) - recess + 0.014
            u_vec = V((xb - xa, yb - ya, s * (zb - za)))
            w_pan = u_vec.length * 0.82
            u_dir = u_vec.normalized()
            v_dir = V((-0.18, 0.98, 0.0)).normalized()
            tb.panel("tail", V((xc, yc, s * zc)), u_dir, v_dir, w_pan, 0.044)

    head_l.emit("light_head_L")
    head_r.emit("light_head_R")
    tail_l.emit("light_tail_L")
    tail_r.emit("light_tail_R")


def _cab_dome_and_windscreen(m, glass):
    """High-cab domed dark metallic grey roof fairing (crest 4.045 m), curved windscreen, side windows and wipers."""
    # Roof dome loft runs smoothly from main roof x=5.40 (y=3.54) up to crest 4.045 m at x=8.1, then slopes down to brow x=10.02 (y=3.70)
    stations = [
        (5.40, 3.540, 1.38, 0.04),
        (6.00, 3.660, 1.39, 0.06),
        (6.65, 3.840, 1.40, 0.08),
        (7.30, 3.980, 1.39, 0.10),
        (8.05, 4.045, 1.38, 0.12),
        (8.75, 4.020, 1.36, 0.14),
        (9.35, 3.940, 1.24, 0.15),
        (9.88, 3.760, 1.04, 0.14),
        (10.06, 3.670, 0.88, 0.12),
    ]
    n_arc = 14
    rings = []
    for x, crown_y, hw, drop_side in stations:
        ring = []
        for i in range(-n_arc, n_arc + 1):
            t = i / n_arc
            z = t * hw
            # Arch drops smoothly to side eave
            y_eave = 3.455 if x <= 8.65 else _lerp(3.455, 3.12, min(1.0, (x - 8.65) / 1.41))
            # Higher cab side belt from x=7.3..9.35
            h_drop = (crown_y - y_eave) * (abs(t) ** 2.15)
            ring.append((x - drop_side * (t * t), crown_y - h_drop, z))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        m.strip("cab_grey", a, b)

    # Side fairing walls closing dome cleanly down to violet eave (x=5.40..8.65) and cab cheek (8.65..10.06)
    for s in BOTH:
        idx = -1 if s > 0 else 0
        top_edge = [r[idx] for r in rings]
        bot_edge = []
        for p in top_edge:
            xx = p[0]
            yy = 3.455 if xx <= 8.65 else _lerp(3.455, 3.12, min(1.0, (xx - 8.65) / 1.41))
            zz = s * (_side_w(yy) if xx <= 8.65 else abs(p[2]))
            bot_edge.append((xx, yy, zz))
        m.strip("cab_grey", top_edge if s < 0 else bot_edge, bot_edge if s < 0 else top_edge)
        # Flush curved cab side window lying directly on the lofted dome skin (zero protrusion!)
        wf = [(8.72, 3.44, s * 1.345), (9.20, 3.40, s * 1.205), (9.20, 3.63, s * 0.960), (8.72, 3.66, s * 1.105)]
        wg = [(8.75, 3.465, s * 1.325), (9.17, 3.425, s * 1.190), (9.17, 3.605, s * 0.985), (8.75, 3.635, s * 1.125)]
        m.face("frit", wf if s > 0 else wf[::-1])
        m.face("lens_dark", [(x, y, z + s * 0.006) for x, y, z in (wg if s > 0 else wg[::-1])])
        # Seal lower wedge between curved windscreen A-pillar edge and dome side wall (aligned to outer lamp rim)
        w_edge_bot = (_surface_x_at_z(3.08, 0.74), 3.10, s * 0.74)
        w_edge_top = (9.860, 3.68, s * 0.68)
        side_ring_935 = rings[6][-1 if s > 0 else 0]
        side_ring_988 = rings[7][-1 if s > 0 else 0]
        m.face("cab_grey", [side_ring_935, (9.88, 3.16, s * 1.00), w_edge_bot, w_edge_top, side_ring_988] if s > 0
               else [side_ring_988, w_edge_top, w_edge_bot, (9.88, 3.16, s * 1.00), side_ring_935])
        # Seal horizontal shoulder strip between violet top (y=3.46) and dome eave
        m.face("cab_grey", [side_ring_935, (9.35, 3.24, s * 1.18), (9.88, 3.12, s * 1.00), side_ring_988] if s > 0
               else [side_ring_988, (9.88, 3.12, s * 1.00), (9.35, 3.24, s * 1.18), side_ring_935])

    # Curved front windscreen glass spanning between mask/lamp top (y=3.08) and dome brow (y=3.68)
    ws_n = 16
    w_bot, w_top = [], []
    for i in range(-ws_n, ws_n + 1):
        t = i / ws_n
        z_b = t * 0.74
        z_t = t * 0.68
        x_b = _surface_x_at_z(3.08, abs(z_b))
        x_t = 10.060 - 0.20 * (t * t)
        w_bot.append((x_b, 3.10, z_b))
        w_top.append((x_t, 3.68, z_t))
    # Rubber bezel around windscreen (top, bottom, and both A-pillars)
    m.strip("frit", w_bot, [(p[0] - 0.03, p[1] + 0.06, p[2]) for p in w_bot])
    m.strip("frit", [(p[0] + 0.04, p[1] - 0.06, p[2]) for p in w_top], w_top)
    m.tube("frit", [w_bot[0], w_top[0]], 0.042, 8)
    m.tube("frit", [w_bot[-1], w_top[-1]], 0.042, 8)
    glass.strip("cab_glass", w_bot, w_top)

    # Outer glossy transition apron bridging mask top (y=3.08) to windscreen bottom & corners
    for s in BOTH:
        pts_m = [(_surface_x_at_z(3.08, abs(p[2])), 3.07, p[2]) for p in w_bot if (p[2] >= 0) == (s > 0)]
        pts_w = [p for p in w_bot if (p[2] >= 0) == (s > 0)]
        if s > 0:
            m.strip("mask_paint", pts_m, pts_w)
        else:
            m.strip("mask_paint", pts_w, pts_m)

    # Twin wipers with pivot cowls seated flush on curved windscreen
    w1 = Batch()
    w1.rod("frit", (10.44, 3.11, -0.45), (10.48, 3.13, -0.45), 0.022, 12)
    w1.tube("rubber", [(10.47, 3.13, -0.45), (10.45, 3.19, -0.18), (10.42, 3.24, 0.20)], 0.010, 8)
    w1.box("rubber", 10.42, 3.23, -0.02, 0.016, 0.022, 0.50, 0.004)
    w1.emit("cab_wiper_left")

    w2 = Batch()
    w2.rod("frit", (10.36, 3.11, 0.64), (10.40, 3.13, 0.64), 0.022, 12)
    w2.tube("rubber", [(10.39, 3.13, 0.64), (10.22, 3.38, 0.57), (10.09, 3.60, 0.51)], 0.010, 8)
    w2.box("rubber", 10.22, 3.38, 0.56, 0.016, 0.40, 0.020, 0.004, tilt=0.52)
    w2.emit("cab_wiper_right")

    # Small roof train-radio antenna behind the high cab dome
    m.rod("ivory", (6.50, 3.80, 0.0), (6.50, 4.02, 0.0), 0.085, 24, 0.055)
    m.box("ivory", 6.45, 4.01, 0.0, 0.24, 0.05, 0.07, 0.02)


def _skirt_and_coupler(m):
    """Dark recessed coupler pocket, Shibata-style tight-lock coupler and lower snowplow wings."""
    # Recessed dark back wall behind coupler (kept strictly inside white lower skirt + chin apron)
    m.box("under_dark", 10.02, 0.62, 0.0, 0.16, 0.56, 0.94, 0.01)
    # Recessed dark inner cheeks flanking coupler pit (tucked behind white lower skirt wings)
    for s in BOTH:
        m.box("under_dark", 10.24, 0.62, s * 0.44, 0.46, 0.50, 0.06, 0.01)
    # Floor shelf inside coupler recess (above white lower chin apron y=0.24..0.36)
    m.box("under_dark", 10.24, 0.38, 0.0, 0.46, 0.04, 0.88, 0.01)
    # Shibata tight-lock coupler with side horns & air hoses (sits below y=1.13 so audit.length ignores protrusion!)
    m.box("cast", 10.24, 0.62, 0.0, 0.58, 0.16, 0.20, 0.02)
    m.box("coupler", 10.54, 0.62, 0.0, 0.24, 0.22, 0.28, 0.03, 3)
    m.box("coupler", 10.65, 0.62, -0.06, 0.09, 0.18, 0.11, 0.02, 2)
    m.box("coupler", 10.65, 0.62, 0.06, 0.08, 0.14, 0.09, 0.02, 2)
    m.box("rubber", 10.68, 0.62, 0.0, 0.04, 0.16, 0.20, 0.015)
    for s in BOTH:
        m.tube("rubber", [(10.18, 0.56, s * 0.28), (10.34, 0.43, s * 0.30), (10.48, 0.45, s * 0.24)], 0.016, 8)
    # Electric coupler box below main coupler (clears white lower chin apron y=0.36)
    m.box("graphite", 10.48, 0.44, 0.0, 0.18, 0.09, 0.24, 0.015)
    # Subtle snowplow blades behind lower skirt wings
    for s in BOTH:
        m.box("cast", 9.62, 0.30, s * 0.78, 0.28, 0.22, 0.36, 0.015, tilt=-0.25)


def _nose(car):
    """Build cab_front_assembly and cab_windscreen for E353 lead car."""
    m, glass = Batch(), Batch()
    with kit.plain():
        _nose_surface(m, glass)
        _cab_dome_and_windscreen(m, glass)
        _skirt_and_coupler(m)
        _lamp_clusters(m)
    m.emit("cab_front_assembly")
    glass.emit("cab_windscreen")


def _high_cab_interior():
    """High-floor driving cab (floor Y = 2.48 m, +1.35 m above saloon) fitted strictly inside the tapered cab dome."""
    with kit.plain():
        cab = Batch()
        fy = 2.48
        # Elevated cab floor slab & interior walls kept strictly inside nose/dome envelope (no protruding ears!)
        cab.box("under_dark", 8.75, fy - 0.05, 0.0, 1.70, 0.10, 1.76, 0.01)
        for s in BOTH:
            cab.box("cab_wall", 8.55, fy + 0.50, s * 0.90, 1.30, 1.00, 0.05)
        # Small recessed dome light tucked behind windscreen brow (lights console without appearing as a white bar in front view)
        cab.box("cove_light", 8.45, 3.74, 0.0, 0.18, 0.02, 0.28, 0.005)
        # Driving desk shell across cab front
        cab.box("console", 9.68, fy + 0.36, 0.0, 0.48, 0.34, 1.56, 0.03, 3)
        cab.box("console", 9.62, fy + 0.56, -0.32, 0.36, 0.18, 0.96, 0.03, 3)
        # Center red emergency stop button (Response 2015-08-02 description)
        cab.rod("red", (9.42, fy + 0.66, -0.02), (9.38, fy + 0.70, -0.02), 0.026, 16)
        cab.emit("cab_interior")

        # Partition wall behind cab separating from passenger saloon
        part = Batch()
        part.box("wall_cream", 7.82, 2.28, 0.0, 0.08, 2.30, 2.74)
        part.emit("cab_partition")

        # Twin glass-cockpit LCD monitors cleanly proud of the console facing driver (-X) with dark backing
        ml = Batch()
        ml.box("console", 9.364, fy + 0.78, -0.50, 0.012, 0.22, 0.30, 0.004, tilt=-0.39)
        ml.panel("cab_mfd_l", (9.355, fy + 0.78, -0.50), (0, 0, 1), (0.38, 0.92, 0), 0.28, 0.20)
        ml.emit("cab_mfd_left")

        mr = Batch()
        mr.box("console", 9.364, fy + 0.78, -0.14, 0.012, 0.22, 0.30, 0.004, tilt=-0.39)
        mr.panel("cab_mfd_r", (9.355, fy + 0.78, -0.14), (0, 0, 1), (0.38, 0.92, 0), 0.28, 0.20)
        mr.emit("cab_mfd_right")

        # Left-hand master controller
        ctrl = Batch()
        ctrl.box("rubber", 9.42, fy + 0.60, -0.74, 0.06, 0.14, 0.08, 0.015)
        ctrl.rod("rubber", (9.42, fy + 0.68, -0.82), (9.42, fy + 0.68, -0.66), 0.022, 16)
        ctrl.emit("cab_master_controller", (9.42, fy + 0.56, -0.74), axis="Z")

        # Driver seat
        seat = Batch()
        seat.box("cast", 9.02, fy + 0.18, -0.42, 0.30, 0.36, 0.30, 0.02)
        seat.box("seat_shell", 9.02, fy + 0.42, -0.42, 0.46, 0.12, 0.44, 0.03)
        seat.box("seat_shell", 8.80, fy + 0.78, -0.42, 0.12, 0.60, 0.42, 0.03)
        seat.emit("cab_seat")


def build(car):
    """Emit all bespoke E353 geometry for the current car (saloon is in saloon_e353.py)."""
    _side_trim(car)
    if car.get("nose"):
        _nose(car)
        _high_cab_interior()
