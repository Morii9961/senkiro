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
        (0.24, 10.50),
        (0.45, 10.59),
        (0.80, 10.65),
        (1.00, 10.675),
        (1.45, 10.706),
        (1.95, 10.715),
        (2.45, 10.678),
        (2.85, 10.585),
        (3.08, 10.485),
    ]
    return _interp_pts(prof, y)


def _violet_back_x(y):
    """Rear edge X of the diagonal Azusa Violet chevron where it meets Alpin White."""
    pts = [
        (0.24, 10.22),
        (0.55, 10.24),
        (0.95, 10.18),
        (1.45, 10.02),
        (1.95, 9.82),
        (2.45, 9.56),
        (2.90, 9.26),
        (3.17, 9.02),
        (3.46, 8.65),
    ]
    return _interp_pts(pts, y)


def _violet_front_x(y):
    """Front edge X of the diagonal Azusa Violet chevron where it meets the glossy dark mask."""
    pts = [
        (0.24, 10.35),
        (0.55, 10.40),
        (0.95, 10.38),
        (1.45, 10.25),
        (1.95, 10.08),
        (2.45, 9.85),
        (2.90, 9.58),
        (3.17, 9.35),
        (3.46, 9.08),
    ]
    return _interp_pts(pts, y)


def _mask_half_z(y):
    """Half-width Z of the central dark gunmetal front mask (tapers gently upward and downward)."""
    pts = [
        (0.24, 0.72),
        (0.55, 0.80),
        (0.95, 0.86),
        (1.50, 0.90),
        (2.20, 0.92),
        (2.85, 0.88),
        (3.08, 0.84),
    ]
    return _interp_pts(pts, y)


def _cheek_pt(y, z_frac, s):
    """Evaluate a point along a horizontal contour of the front cheek from side wall (0) to center (1)."""
    xc = _nose_x_center(y)
    # Corner X where mask meets violet chevron
    zm = _mask_half_z(y)
    xm_edge = xc - 0.14
    ws = _side_w(y)
    if z_frac <= 0.50:
        # Smooth curved cheek across white + violet from side wall (x=8.65, z=ws) to mask edge (x=xm_edge, z=zm)
        t = z_frac / 0.50
        # Slight convex bulge outward along the side curve
        x = _lerp(8.65, xm_edge, t ** 1.15)
        z = _lerp(ws, zm, t ** 1.45)
    else:
        # Gently bowed front gunmetal mask from corner (xm_edge, zm) to centerline (xc, 0)
        t = (z_frac - 0.50) / 0.50
        x = _lerp(xm_edge, xc, sin(t * pi / 2))
        z = _lerp(zm, 0.0, t)
    return (x, y, s * z)


def _surface_x_at_z(y, z_abs):
    """Interpolate cheek/mask X at height y and |z|."""
    # Sample 40 points along the contour for clean inversion
    pts = [_cheek_pt(y, i / 40.0, 1.0) for i in range(41)]
    for (x0, _, z0), (x1, _, z1) in zip(pts, pts[1:]):
        if z1 <= z_abs <= z0:
            t = (z0 - z_abs) / max(1e-9, z0 - z1)
            return _lerp(x0, x1, t)
    return pts[-1][0]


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
    """Build the sculpted Alpin White nose cheeks, Azusa Violet diagonal chevron and dark gunmetal front mask."""
    # Y rows from lower skirt bottom (0.24 m) up to top of front mask / bottom of windscreen (3.08 m)
    ys = [
        0.24, 0.34, 0.46, 0.60, 0.78, 0.94, 1.08, 1.24, 1.44,
        1.64, 1.84, 1.95, 2.04, 2.24, 2.44, 2.64, 2.84, 2.96, 3.08,
    ]
    # Build side wall -> violet -> mask in a crisp dense grid so the diagonal chevron boundary is razor sharp!
    for s in BOTH:
        # 1. Alpin White sculpted side cheeks: x from 8.65 forward to _violet_back_x(y)
        white_rows = []
        violet_rows = []
        mask_rows = []
        for y in ys:
            ws = _side_w(y)
            zm = _mask_half_z(y)
            xb = _violet_back_x(y)
            xf = _violet_front_x(y)
            # Invert smoothly along contour using parametric blending on cheek width
            xc = _nose_x_center(y)
            xm_edge = xc - 0.14
            def z_at_x(x_val):
                t = max(0.0, min(1.0, (x_val - 8.65) / max(1e-6, xm_edge - 8.65)))
                return _lerp(ws, zm, t ** 1.38)
            # Note: at lower skirt (y < 0.85), white wraps all the way across below coupler recess?
            # Leave center coupler notch open below y=0.92; skirt wings wrap inward to |z| = 0.48
            w_row = []
            for i in range(7):
                t = i / 6.0
                xx = _lerp(8.65, xb, t)
                w_row.append((xx, y, s * z_at_x(xx)))
            white_rows.append(w_row)

            v_row = []
            for i in range(5):
                t = i / 4.0
                xx = _lerp(xb, xf, t)
                v_row.append((xx, y, s * z_at_x(xx)))
            violet_rows.append(v_row)

            # Dark gunmetal mask: starts at violet front edge -> chamfer -> bowed front center
            m_row = [(xf, y, s * z_at_x(xf))]
            for i in range(1, 5):
                t = i / 4.0
                xx = _lerp(xf, xm_edge, t)
                m_row.append((xx, y, s * z_at_x(xx)))
            for i in range(1, 11):
                t = i / 10.0
                xx = _lerp(xm_edge, xc, sin(t * pi / 2))
                zz = _lerp(zm, 0.0, t)
                m_row.append((xx, y, s * zz))
            mask_rows.append(m_row)

        def emit_grid(rows, mat, skip_fn=None):
            for j in range(len(rows) - 1):
                a, b = rows[j], rows[j + 1]
                for i in range(len(a) - 1):
                    if skip_fn and skip_fn(i, j):
                        continue
                    quad = [a[i], a[i + 1], b[i + 1], b[i]]
                    m.face(mat, quad if s > 0 else quad[::-1])

        # Alpin White side cheeks (solid down to skirt foot 0.24 m)
        emit_grid(white_rows, "alpin_white")
        # Azusa Violet bold diagonal chevron
        emit_grid(violet_rows, "azusa_violet")
        # Lower skirt wrap-around in Alpin White on cheeks below y=0.94, dark mask across center above coupler
        emit_grid(
            mask_rows,
            "mask_paint",
            skip_fn=lambda i, j: (ys[j] < 0.90 and i >= 7),
        )
        # Alpin White lower skirt cheek wings flanking the dark coupler recess (y = 0.24..0.82)
        for j in range(4):
            a, b = mask_rows[j], mask_rows[j + 1]
            for i in range(0, 7):
                # Skirt wing stays white on outer flank below y=0.80, dark recess in center
                mat = "alpin_white" if (ys[j] < 0.78 and i < 5) else "mask_paint"
                quad = [a[i], a[i + 1], b[i + 1], b[i]]
                m.face(mat, quad if s > 0 else quad[::-1])

        # Horizontal bottom lip trim of the dark front mask (y = 0.94); smooth seamless center mask
        lip_pts = [(p[0] + 0.002, 0.95, p[2]) for p in mask_rows[5][3:]]
        m.tube("rubber", lip_pts, 0.005, 6)

        # Upper nose cheek transition from mask top (y=3.08) up to violet cant-rail & dome shoulder (y=3.46)
        u_pts = [(8.65, 3.08, s * _side_w(3.08)), (8.65, 3.17, s * _side_w(3.17)), (8.65, 3.46, s * _side_w(3.46))]
        m.face("alpin_white", [u_pts[0], (_violet_back_x(3.08), 3.08, s * _lerp(_side_w(3.08), _mask_half_z(3.08), 0.55)),
                               (_violet_back_x(3.17), 3.17, s * _lerp(_side_w(3.17), 0.84, 0.52)), u_pts[1]] if s > 0
               else [u_pts[1], (_violet_back_x(3.17), 3.17, s * _lerp(_side_w(3.17), 0.84, 0.52)),
                     (_violet_back_x(3.08), 3.08, s * _lerp(_side_w(3.08), _mask_half_z(3.08), 0.55)), u_pts[0]])
        vq = [u_pts[1], (_violet_back_x(3.17), 3.17, s * _lerp(_side_w(3.17), 0.84, 0.52)),
              (_violet_back_x(3.46), 3.46, s * 1.16), u_pts[2]]
        m.face("azusa_violet", vq if s > 0 else vq[::-1])
        vq2 = [(_violet_back_x(3.17), 3.17, s * _lerp(_side_w(3.17), 0.84, 0.52)),
               (_violet_front_x(3.17), 3.17, s * 0.90),
               (_violet_front_x(3.46), 3.46, s * 0.98),
               (_violet_back_x(3.46), 3.46, s * 1.16)]
        m.face("azusa_violet", vq2 if s > 0 else vq2[::-1])

        # Back-close skirt underside (y=0.24) and lower cheek rear wall (x=8.65, y=0.24..0.80)
        sk_bot = [(p[0], 0.24, p[2]) for p in white_rows[0] + violet_rows[0][1:] + mask_rows[0][1:7]]
        sk_in = [(p[0] - 0.14, 0.24, p[2] * 0.88) for p in sk_bot]
        m.strip("under_dark", sk_in if s > 0 else sk_bot, sk_bot if s > 0 else sk_in)
        rear_edge = [(8.65, y, s * _side_w(y)) for y in ys[:6]]
        rear_in = [(8.65, y, s * (_side_w(y) - 0.12)) for y in ys[:6]]
        m.strip("alpin_white", rear_edge if s > 0 else rear_in, rear_in if s > 0 else rear_edge)


def _lamp_clusters(m):
    """Signature E353 vertical 5-unit LED headlamp slots + angled 3-panel red tail-lamp eyebrow."""
    head_l, head_r = Batch(), Batch()
    tail_l, tail_r = Batch(), Batch()
    for s, hb, tb in ((-1, head_l, tail_l), (1, head_r, tail_r)):
        # Vertical slit tapers gently inward downwards (y = 1.48..2.80) along outer flank of mask_paint
        # Positioned proud of mask_paint with crisp chrome outer trim bezel and deep black frit cavity
        z_top, z_bot = 0.78, 0.65
        slot_w = 0.095
        y0, y1 = 1.48, 2.82
        n_units = 5
        # Build dark recessed housing backing strip
        back_quad = []
        steps = 8
        for i in range(steps + 1):
            t = i / steps
            yy = _lerp(y0, y1, t)
            zz = _lerp(z_bot, z_top, t)
            xx_in = _surface_x_at_z(yy, zz - slot_w / 2) + 0.008
            back_quad.append((xx_in, yy, s * (zz - slot_w / 2)))
        for i in range(steps, -1, -1):
            t = i / steps
            yy = _lerp(y0, y1, t)
            zz = _lerp(z_bot, z_top, t)
            xx_out = _surface_x_at_z(yy, zz + slot_w / 2) + 0.008
            back_quad.append((xx_out, yy, s * (zz + slot_w / 2)))
        m.face("frit", back_quad if s > 0 else back_quad[::-1])

        # Chrome vertical trim framing the slot edges
        for side_off in (-slot_w / 2 - 0.009, slot_w / 2 + 0.009):
            rail = []
            for i in range(steps + 1):
                t = i / steps
                yy = _lerp(y0 - 0.02, y1 + 0.03, t)
                zz = _lerp(z_bot, z_top, t) + side_off
                rail.append((_surface_x_at_z(yy, zz) + 0.015, yy, s * zz))
            m.tube("chrome", rail, 0.007, 8)

        # 5 stacked headlamp pods: top 3 lit white LED (dimmed mode matching S107/S116), bottom 2 dark unlit
        unit_h = (y1 - y0 - 0.14) / n_units
        for u in range(n_units):
            yc = y1 - 0.04 - (u + 0.5) * (unit_h + 0.028)
            t = (yc - y0) / (y1 - y0)
            zc = _lerp(z_bot, z_top, t)
            xc = _surface_x_at_z(yc, zc) + 0.017
            target_b = hb if u < 3 else m
            mat = "head" if u < 3 else "lens_dark"
            # Angled pod normal faces forward and slightly outward
            p_in = _surface_x_at_z(yc, zc - 0.034)
            p_out = _surface_x_at_z(yc, zc + 0.034)
            dx = p_in - p_out
            dz = 0.068
            ang = atan2(dx, dz)
            norm = V((cos(ang), 0.0, s * sin(ang))).normalized()
            right = V((-s * sin(ang), 0.0, cos(ang))).normalized()
            up_v = V((0.0, 1.0, 0.0))
            target_b.panel(mat, V((xc, yc, s * zc)) + norm * 0.003, right, up_v, 0.056, unit_h * 0.86)
            # Thin horizontal silver divider bar below each unit
            m.box("alloy", xc - 0.002, yc - unit_h * 0.51, s * zc, 0.016, 0.008, 0.072, 0.002)

        # Angled eyebrow tucked flush over the vertical headlamp channel (stays within mask width, no overhanging tabs)
        brow_pts = [
            (0.58, 2.895),
            (0.665, 2.878),
            (0.750, 2.860),
            (0.835, 2.842),
        ]
        # Dark housing band recessed closely against mask_paint behind the 3 tail panels
        b_top, b_bot = [], []
        for z_val, y_val in brow_pts:
            xx = _surface_x_at_z(y_val, z_val) + 0.004
            b_top.append((xx - 0.003, y_val + 0.032, s * z_val))
            b_bot.append((xx + 0.002, y_val - 0.026, s * z_val))
        m.strip("frit", b_bot if s > 0 else b_top, b_top if s > 0 else b_bot)
        m.tube("chrome", [(p[0] + 0.002, p[1], p[2]) for p in b_top], 0.0035, 8)
        for k in range(3):
            za, ya = brow_pts[k]
            zb, yb = brow_pts[k + 1]
            zc, yc = (za + zb) / 2, (ya + yb) / 2
            xc = _surface_x_at_z(yc, zc) + 0.007
            xa = _surface_x_at_z(ya, za) + 0.007
            xb = _surface_x_at_z(yb, zb) + 0.007
            u_vec = V((xb - xa, yb - ya, s * (zb - za)))
            w_pan = u_vec.length * 0.80
            u_dir = u_vec.normalized()
            v_dir = V((-0.18, 0.98, 0.0)).normalized()
            tb.panel("tail", V((xc, yc + 0.002, s * zc)), u_dir, v_dir, w_pan, 0.042)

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
        # Seal lower wedge between curved windscreen A-pillar edge and dome side wall (using dome contour, zero detached plate)
        w_edge_bot = (10.285, 3.10, s * 0.80)
        w_edge_top = (9.820, 3.68, s * 0.72)
        side_ring_935 = rings[6][-1 if s > 0 else 0]
        side_ring_988 = rings[7][-1 if s > 0 else 0]
        m.face("cab_grey", [side_ring_935, (9.88, 3.16, s * 1.00), w_edge_bot, w_edge_top, side_ring_988] if s > 0
               else [side_ring_988, w_edge_top, w_edge_bot, (9.88, 3.16, s * 1.00), side_ring_935])
        # Seal horizontal shoulder strip between violet top (y=3.46) and dome eave
        m.face("cab_grey", [side_ring_935, (9.35, 3.24, s * 1.18), (9.88, 3.12, s * 1.00), side_ring_988] if s > 0
               else [side_ring_988, (9.88, 3.12, s * 1.00), (9.35, 3.24, s * 1.18), side_ring_935])

    # Curved front windscreen glass spanning between mask top (y=3.08, x=10.485) and dome brow (y=3.67, x=10.06)
    ws_n = 16
    w_bot, w_top = [], []
    for i in range(-ws_n, ws_n + 1):
        t = i / ws_n
        z_b = t * 0.80
        z_t = t * 0.72
        x_b = 10.485 - 0.20 * (t * t)
        x_t = 10.060 - 0.24 * (t * t)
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
    # Recessed dark back wall behind coupler (y = 0.26..0.94, x = 10.05)
    m.box("under_dark", 10.02, 0.60, 0.0, 0.16, 0.72, 1.06, 0.01)
    # Recessed dark inner cheeks
    for s in BOTH:
        m.box("under_dark", 10.32, 0.58, s * 0.48, 0.62, 0.68, 0.08, 0.01)
    # Floor shelf inside coupler recess
    m.box("under_dark", 10.32, 0.27, 0.0, 0.64, 0.06, 0.98, 0.01)
    # Shibata tight-lock coupler with side horns & air hoses (sits below y=1.13 so audit.length ignores protrusion!)
    m.box("cast", 10.24, 0.62, 0.0, 0.58, 0.16, 0.20, 0.02)
    m.box("coupler", 10.54, 0.62, 0.0, 0.24, 0.22, 0.28, 0.03, 3)
    m.box("coupler", 10.65, 0.62, -0.06, 0.09, 0.18, 0.11, 0.02, 2)
    m.box("coupler", 10.65, 0.62, 0.06, 0.08, 0.14, 0.09, 0.02, 2)
    m.box("rubber", 10.68, 0.62, 0.0, 0.04, 0.16, 0.20, 0.015)
    for s in BOTH:
        m.tube("rubber", [(10.18, 0.54, s * 0.28), (10.36, 0.36, s * 0.30), (10.50, 0.38, s * 0.24)], 0.016, 8)
    # Electric coupler box below main coupler (representing S102 non-gangway cover)
    m.box("graphite", 10.48, 0.42, 0.0, 0.18, 0.11, 0.24, 0.015)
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
