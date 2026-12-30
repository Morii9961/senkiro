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
        # Smooth inward lower skirt tumblehome matching front_s107/s116 (zero bell-bottom flare)
        return 1.460 - 0.068 - (0.80 - y) * 0.30
    return 1.460 - _interp_pts(taper, y)


def _nose_x_center(y):
    """Center-line X(Y) wedge profile measured on RailFile S102 rf_car12_tc_e352-2 (53.29 px/m).
    Lower white skirt juts forward to 10.750 m at y=0.20 m; above floor y>1.13 m max X is exact
    10.7150 m (21.4300 m body length) and sweeps smoothly back to windscreen base 10.480 m at y=3.18 m.
    """
    prof = [
        (0.20, 10.750),
        (0.34, 10.736),
        (0.58, 10.720),
        (0.80, 10.718),
        (0.85, 10.720),
        (0.90, 10.720),
        (1.13, 10.715),
        (1.30, 10.706),
        (1.68, 10.678),
        (2.06, 10.642),
        (2.43, 10.596),
        (2.81, 10.542),
        (3.00, 10.512),
        (3.18, 10.480),
        (3.32, 10.355),
        (3.46, 10.220),
    ]
    return _interp_pts(prof, y)


def _mask_half_z(y):
    """Half-width Z of the wide charcoal-metallic central shield (42-56% of body width on front_s116/s107)."""
    pts = [
        (0.20, 0.56),
        (0.34, 0.57),
        (0.58, 0.59),
        (0.85, 0.61),
        (1.13, 0.64),
        (1.68, 0.70),
        (2.06, 0.74),
        (2.43, 0.78),
        (2.81, 0.81),
        (3.00, 0.82),
        (3.18, 0.82),
        (3.46, 0.78),
    ]
    return _interp_pts(pts, y)


def _lamp_outer_z(y):
    """Outer edge Z of the recessed matte-black vertical lamp channel flanking the central shield."""
    pts = [
        (0.20, 0.64),
        (0.34, 0.66),
        (0.58, 0.69),
        (0.85, 0.74),
        (1.13, 0.80),
        (1.68, 0.91),
        (2.06, 0.98),
        (2.43, 1.03),
        (2.81, 1.05),
        (3.00, 1.05),
        (3.18, 1.03),
        (3.30, 1.18),
        (3.46, 1.424),
    ]
    return _interp_pts(pts, y)


def _violet_back_z(y):
    """Outer edge Z of the continuous diagonal Azusa Violet band meeting Alpin White cheek & cant-rail."""
    ws = _side_w(y)
    pts = [
        (0.20, 0.73),
        (0.34, 0.77),
        (0.58, 0.83),
        (0.85, 0.91),
        (1.13, 0.99),
        (1.68, 1.12),
        (2.06, 1.20),
        (2.43, 1.26),
        (2.81, 1.33),
        (2.98, 1.39),
        (3.10, 1.435),
        (3.17, 1.460),
        (3.46, 1.424),
    ]
    return min(ws, _interp_pts(pts, y))


def _mask_edge_x(y):
    """X coordinate along the outer crease of the central dark metallic panel."""
    pts = [
        (0.20, 10.710),
        (0.34, 10.692),
        (0.58, 10.665),
        (0.85, 10.640),
        (1.13, 10.610),
        (1.68, 10.540),
        (2.06, 10.470),
        (2.43, 10.390),
        (2.81, 10.300),
        (3.00, 10.240),
        (3.18, 10.180),
        (3.46, 9.950),
    ]
    return _interp_pts(pts, y)


def _lamp_outer_x(y):
    """X coordinate along the outer rim of the recessed lamp trough (front edge of Azusa Violet band)."""
    pts = [
        (0.20, 10.692),
        (0.34, 10.672),
        (0.58, 10.638),
        (0.85, 10.600),
        (1.13, 10.540),
        (1.68, 10.380),
        (2.06, 10.240),
        (2.43, 10.060),
        (2.81, 9.850),
        (3.00, 9.720),
        (3.18, 9.550),
        (3.30, 9.250),
        (3.46, 8.780),
    ]
    return _interp_pts(pts, y)


def _violet_back_x(y):
    """X coordinate along the rear edge of the diagonal Azusa Violet band (measured on rf_car12_tc_e352-2)."""
    pts = [
        (0.20, 10.675),
        (0.34, 10.655),
        (0.58, 10.618),
        (0.85, 10.560),
        (1.13, 10.450),
        (1.68, 10.220),
        (2.06, 10.030),
        (2.43, 9.800),
        (2.81, 9.500),
        (2.98, 9.300),
        (3.10, 9.050),
        (3.17, 8.650),
        (3.46, 8.650),
    ]
    return _interp_pts(pts, y)


def _skirt_back_x(y):
    """Rear edge X of the sculpted nose cheek/skirt: straight at x=8.65 above y=0.80, curving forward
    below y=0.80 to match the teardrop white lower skirt silhouette on rf_car12_tc_e352-2."""
    if y >= 0.80:
        return 8.650
    pts = [
        (0.20, 10.180),
        (0.26, 9.830),
        (0.34, 9.540),
        (0.48, 9.300),
        (0.64, 9.100),
        (0.76, 8.980),
        (0.80, 8.950),
    ]
    return _interp_pts(pts, y)


def _cheek_bezier(y, t):
    """Evaluate smooth G1-tangent white cheek point (x, z) from violet rear edge (t=0) to side wall (t=1)."""
    xv, zv = _violet_back_x(y), _violet_back_z(y)
    xb, ws = _skirt_back_x(y), _side_w(y)
    if ws - zv < 1e-4 or xv - xb < 1e-4:
        return _lerp(xv, xb, t), _lerp(zv, ws, t)
    p0x, p0z = xv, zv
    p3x, p3z = xb, ws
    # Below y=0.80 keep lower skirt curving smoothly inward toward the front chin without flaring out
    z_pull = 0.56 if y >= 0.80 else _lerp(0.32, 0.56, max(0.0, (y - 0.20) / 0.60))
    p1x, p1z = xv - 0.34 * (xv - xb), zv + z_pull * (ws - zv)
    p2x, p2z = xb + 0.54 * (xv - xb), ws
    u = 1.0 - t
    x = u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x
    z = u * u * u * p0z + 3 * u * u * t * p1z + 3 * u * t * t * p2z + t * t * t * p3z
    return x, z


def _surface_x_at_z(y, z_abs):
    """Evaluate outer nose skin X at height y and |z| across shield, lamp trough, violet ribbon and cheek."""
    xc = _nose_x_center(y)
    zm = _mask_half_z(y)
    zl = _lamp_outer_z(y)
    zv = _violet_back_z(y)
    ws = _side_w(y)
    xm = _mask_edge_x(y)
    xl = _lamp_outer_x(y)
    xv = _violet_back_x(y)
    z = max(0.0, min(ws, z_abs))
    if z <= zm:
        u = z / max(1e-6, zm)
        return xc - (xc - xm) * (u ** 1.85)
    if z <= zl:
        t = (z - zm) / max(1e-6, zl - zm)
        return _lerp(xm, xl, t)
    if z <= zv:
        t = (z - zl) / max(1e-6, zv - zl)
        return _lerp(xl, xv, t)
    t = (z - zv) / max(1e-6, ws - zv)
    xb = _skirt_back_x(y)
    return _lerp(xv, xb, 1.0 - cos(t * pi / 2))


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
    """Build E353 sloped wedge nose: wide dark charcoal-metallic central shield, recessed matte-black
    lamp channels, continuous diagonal Azusa Violet ribbon, G1-tangent Alpin White sculpted cheeks,
    forward-jutting teardrop white lower skirt + chin apron and crisp horizontal black dividing seam."""
    ys = [
        0.20, 0.26, 0.34, 0.46, 0.58, 0.70, 0.80, 0.830, 0.848, 0.90,
        1.02, 1.13, 1.30, 1.50, 1.68, 1.88, 2.06, 2.25, 2.43, 2.62,
        2.81, 2.95, 3.05, 3.17,
    ]
    recess = 0.052
    n_mask = 12
    n_chan = 4
    n_viol = 6
    n_wht = 12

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
        chan_flush_rows = []
        chan_in_outer, chan_in_inner = [], []
        chan_out_outer, chan_out_inner = [], []
        viol_rows = []
        white_rows = []

        for y in ys:
            zm = _mask_half_z(y)
            zl = _lamp_outer_z(y)
            zv = _violet_back_z(y)

            # Zone A: wide dark charcoal-metallic central shield (z: zm -> 0)
            mr = []
            for i in range(n_mask + 1):
                z = _lerp(zm, 0.0, i / n_mask)
                mr.append((_surface_x_at_z(y, z), y, s * z))
            mask_rows.append(mr)

            # Zone B: recessed matte-black vertical lamp channel (z: zl -> zm, stepped back -0.052 m)
            cf, cfl = [], []
            for i in range(n_chan + 1):
                z = _lerp(zl, zm, i / n_chan)
                x0 = _surface_x_at_z(y, z)
                cf.append((x0 - recess, y, s * z))
                cfl.append((x0, y, s * z))
            chan_floor_rows.append(cf)
            chan_flush_rows.append(cfl)
            xm = _surface_x_at_z(y, zm)
            xl = _surface_x_at_z(y, zl)
            chan_in_outer.append((xm, y, s * zm))
            chan_in_inner.append((xm - recess, y, s * zm))
            chan_out_outer.append((xl, y, s * zl))
            chan_out_inner.append((xl - recess, y, s * zl))

            # Zone C: continuous diagonal Azusa Violet ribbon (z: zv -> zl)
            vr = []
            for i in range(n_viol + 1):
                z = _lerp(zv, zl, i / n_viol)
                vr.append((_surface_x_at_z(y, z), y, s * z))
            viol_rows.append(vr)

            # Zone D: sculpted G1-tangent Alpin White cheek / teardrop lower skirt (t: 1 -> 0 so outside->inside)
            wr = []
            for i in range(n_wht + 1):
                t = 1.0 - i / n_wht
                cx, cz = _cheek_bezier(y, t)
                wr.append((cx, y, s * cz))
            white_rows.append(wr)

        # Emit panels row by row
        for j in range(len(ys) - 1):
            y0, y1 = ys[j], ys[j + 1]
            is_chin = y1 <= 0.345
            is_seam = 0.825 <= y0 and y1 <= 0.852
            is_open_coupler = (y0 >= 0.335 and y1 <= 0.905)

            # Zone A & B (central shield + lamp trough / lower white chin + coupler flanking skirt)
            if is_chin:
                emit_strip_grid([mask_rows[j], mask_rows[j + 1]], "alpin_white", s)
                emit_strip_grid([chan_flush_rows[j], chan_flush_rows[j + 1]], "alpin_white", s)
            elif not is_open_coupler:
                emit_strip_grid([mask_rows[j], mask_rows[j + 1]], "mask_paint", s)
                emit_strip_grid([chan_floor_rows[j], chan_floor_rows[j + 1]], "frit", s)
                q_in = [chan_in_inner[j], chan_in_outer[j], chan_in_outer[j + 1], chan_in_inner[j + 1]]
                m.face("frit", q_in if s > 0 else q_in[::-1])
                q_out = [chan_out_outer[j], chan_out_inner[j], chan_out_inner[j + 1], chan_out_outer[j + 1]]
                m.face("frit", q_out if s > 0 else q_out[::-1])
            else:
                # Beside coupler pit (y = 0.34..0.90), flush white lower skirt wings & horizontal black seam
                emit_strip_grid([chan_flush_rows[j], chan_flush_rows[j + 1]],
                                "band_black" if is_seam else "alpin_white", s)

            # Zone C & D (continuous Azusa Violet band down to chin; crisp black seam on white cheek only)
            if is_seam:
                emit_strip_grid([viol_rows[j], viol_rows[j + 1]], "azusa_violet", s)
                emit_strip_grid([white_rows[j], white_rows[j + 1]], "band_black", s)
            elif is_chin:
                emit_strip_grid([viol_rows[j], viol_rows[j + 1]], "alpin_white", s)
                emit_strip_grid([white_rows[j], white_rows[j + 1]], "alpin_white", s)
            else:
                emit_strip_grid([viol_rows[j], viol_rows[j + 1]], "azusa_violet", s)
                # At the y=0.80 step where the cheek connects x=8.65..8.95, keep smooth white cheek continuity
                if y0 == 0.70 and y1 == 0.80:
                    # Top of lower teardrop skirt ends at x=8.95; upper cheek starts at x=8.65 at y=0.80.
                    # Build a clean upper-edge row at y=0.80 ending at x=8.95 so the lower skirt connects cleanly!
                    top_sk = []
                    xv8, zv8 = _violet_back_x(0.80), _violet_back_z(0.80)
                    ws8 = _side_w(0.80)
                    for i in range(n_wht + 1):
                        t = 1.0 - i / n_wht
                        p0x, p0z = xv8, zv8
                        p3x, p3z = 8.950, ws8
                        p1x, p1z = xv8 - 0.34 * (xv8 - 8.950), zv8 + 0.56 * (ws8 - zv8)
                        p2x, p2z = 8.950 + 0.54 * (xv8 - 8.950), ws8
                        u = 1.0 - t
                        cx = u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x
                        cz = u * u * u * p0z + 3 * u * u * t * p1z + 3 * u * t * t * p2z + t * t * t * p3z
                        top_sk.append((cx, 0.80, s * cz))
                    emit_strip_grid([white_rows[j], top_sk], "alpin_white", s)
                    # Seal the tiny horizontal bottom soffit between x=8.65 and x=8.95 at y=0.80
                    q_sof = [(8.650, 0.80, s * ws8), (8.950, 0.80, s * ws8),
                             (8.950, 0.80, s * (ws8 - 0.14)), (8.650, 0.80, s * (ws8 - 0.14))]
                    m.face("under_dark", q_sof if s > 0 else q_sof[::-1])
                else:
                    emit_strip_grid([white_rows[j], white_rows[j + 1]], "alpin_white", s)

        # Crisp dark horizontal sill lip right above the recessed coupler pocket (y = 0.90)
        idx_lip = ys.index(0.90)
        lip_pts = [(p[0] + 0.002, 0.90, p[2]) for p in mask_rows[idx_lip]]
        m.tube("frit", lip_pts, 0.006, 6)
        # Close bottom floor of recessed lamp trough at y=0.90
        q_tbot = [chan_floor_rows[idx_lip][0], chan_floor_rows[idx_lip][-1],
                  chan_flush_rows[idx_lip][-1], chan_flush_rows[idx_lip][0]]
        m.face("frit", q_tbot if s > 0 else q_tbot[::-1])

        # Smooth upper shoulder wrap (y = 3.17 -> 3.46) blending Azusa Violet seamlessly into cant-rail (x=8.65)
        # Taper front shoulder cleanly inward along the dome curve so front view has a rounded shoulder (no sharp corner)
        u_ys = [3.17, 3.24, 3.31, 3.38, 3.46]
        u_viol = []
        for y in u_ys:
            frac = (y - 3.17) / (3.46 - 3.17)
            ws = _side_w(y)
            zl = _lerp(_lamp_outer_z(3.17), ws, frac ** 1.15)
            xl = _lerp(_lamp_outer_x(3.17), 8.650, frac ** 0.85)
            row_v = []
            for i in range(n_viol + 1):
                t = 1.0 - i / n_viol
                u = 1.0 - t
                p0x, p0z = xl, zl
                p3x, p3z = 8.650, ws
                p1x, p1z = xl - 0.30 * (xl - 8.650), zl + 0.45 * (ws - zl)
                p2x, p2z = 8.650 + 0.50 * (xl - 8.650), ws
                cx = u * u * u * p0x + 3 * u * u * t * p1x + 3 * u * t * t * p2x + t * t * t * p3x
                cz = u * u * u * p0z + 3 * u * u * t * p1z + 3 * u * t * t * p2z + t * t * t * p3z
                row_v.append((cx, y, s * cz))
            u_viol.append(row_v)
        emit_strip_grid(u_viol, "azusa_violet", s)

        # Seal white lower skirt underside (y = 0.20) and curved lower rear teardrop rim (y = 0.20..0.80)
        sk_bot = white_rows[0] + viol_rows[0][1:] + chan_flush_rows[0][1:] + mask_rows[0][1:]
        sk_in = [(p[0] - 0.14, 0.20, p[2] * 0.88) for p in sk_bot]
        m.strip("under_dark", sk_in if s > 0 else sk_bot, sk_bot if s > 0 else sk_in)
        rear_sk = [white_rows[j][0] for j in range(ys.index(0.80))]
        rear_sk.append((8.950, 0.80, s * _side_w(0.80)))
        rear_sk_in = [(p[0], p[1], s * (abs(p[2]) - 0.12)) for p in rear_sk]
        m.strip("alpin_white", rear_sk if s > 0 else rear_sk_in, rear_sk_in if s > 0 else rear_sk)


def _lamp_clusters(m):
    """Signature E353 vertical 5-unit LED headlamps & 3-panel red tail brow recessed inside the black channels."""
    head_l, head_r = Batch(), Batch()
    tail_l, tail_r = Batch(), Batch()
    recess = 0.052
    for s, hb, tb in ((-1, head_l, tail_l), (1, head_r, tail_r)):
        # 5 vertically stacked LED headlamp pods following the slanted trough floor (top 3 lit white, bottom 2 dark)
        y0, y1 = 1.60, 2.80
        n_units = 5
        pitch = (y1 - y0) / n_units
        unit_h = pitch * 0.82
        for u in range(n_units):
            yc = y1 - (u + 0.5) * pitch
            zm = _mask_half_z(yc)
            zl = _lamp_outer_z(yc)
            zc = _lerp(zm, zl, 0.48)
            dz = max(0.030, (zl - zm) * 0.28)
            dy = unit_h * 0.45
            p_in = V((_surface_x_at_z(yc, zc - dz) - recess, yc, s * (zc - dz)))
            p_out = V((_surface_x_at_z(yc, zc + dz) - recess, yc, s * (zc + dz)))
            p_lo = V((_surface_x_at_z(yc - dy, _lerp(_mask_half_z(yc - dy), _lamp_outer_z(yc - dy), 0.48)) - recess,
                      yc - dy, s * _lerp(_mask_half_z(yc - dy), _lamp_outer_z(yc - dy), 0.48)))
            p_hi = V((_surface_x_at_z(yc + dy, _lerp(_mask_half_z(yc + dy), _lamp_outer_z(yc + dy), 0.48)) - recess,
                      yc + dy, s * _lerp(_mask_half_z(yc + dy), _lamp_outer_z(yc + dy), 0.48)))
            u_dir = (p_out - p_in).normalized() if s > 0 else (p_in - p_out).normalized()
            v_dir = (p_hi - p_lo).normalized()
            # Ensure normal points forward (+X)
            norm = v_dir.cross(u_dir).normalized()
            if norm.x < 0:
                norm = -norm
            # Re-orthogonalize u_dir
            u_dir = norm.cross(v_dir).normalized()
            center = V((_surface_x_at_z(yc, zc) - recess, yc, s * zc)) + norm * 0.015
            target_b = hb if u < 3 else m
            mat = "head" if u < 3 else "lens_dark"
            w_pan = min(0.088, (zl - zm) * 0.42)
            target_b.panel(mat, center, u_dir, v_dir, w_pan, unit_h)
            # Subtle dark horizontal divider bar between LED pods
            div_c = V((_surface_x_at_z(yc - pitch * 0.5, zc) - recess + 0.010, yc - pitch * 0.5, s * zc))
            m.box("frit", div_c.x, div_c.y, div_c.z, 0.016, 0.010, w_pan * 1.15, 0.002)

        # 3 rectangular red LED tail-lamp modules tucked cleanly inside the upper recessed black trough brow
        y_in_b, y_out_b = 3.045, 2.950
        zm_b = _mask_half_z(3.00) + 0.016
        zl_b = _lamp_outer_z(3.00) - 0.014
        brow_spine = []
        for k in range(3):
            ta, tb_k = k / 3.0, (k + 1) / 3.0
            za, ya = _lerp(zm_b, zl_b, ta), _lerp(y_in_b, y_out_b, ta)
            zb, yb = _lerp(zm_b, zl_b, tb_k), _lerp(y_in_b, y_out_b, tb_k)
            zc, yc = (za + zb) / 2.0, (ya + yb) / 2.0
            pa = V((_surface_x_at_z(ya, za) - recess, ya, s * za))
            pb = V((_surface_x_at_z(yb, zb) - recess, yb, s * zb))
            u_vec = pb - pa
            w_pan = u_vec.length * 0.84
            u_dir = u_vec.normalized()
            p_lo = V((_surface_x_at_z(yc - 0.03, zc) - recess, yc - 0.03, s * zc))
            p_hi = V((_surface_x_at_z(yc + 0.03, zc) - recess, yc + 0.03, s * zc))
            v_dir = (p_hi - p_lo).normalized()
            norm = v_dir.cross(u_dir).normalized()
            if norm.x < 0:
                norm = -norm
            # Adjust u_dir sign so panel face points strictly outward (+X)
            if u_dir.cross(v_dir).dot(norm) < 0:
                u_dir = -u_dir
            center = V((_surface_x_at_z(yc, zc) - recess, yc, s * zc)) + norm * 0.016
            tb.panel("tail", center, u_dir, v_dir, w_pan, 0.044)
            # Subtle chrome reflector trim above/below the 3-segment brow (matching front_s107/s116 & rf_car12)
            m.panel("alloy", center + v_dir * 0.028, u_dir, v_dir, w_pan * 1.04, 0.008)
            m.panel("alloy", center - v_dir * 0.028, u_dir, v_dir, w_pan * 1.04, 0.008)
            brow_spine.append(center)

    head_l.emit("light_head_L")
    head_r.emit("light_head_R")
    tail_l.emit("light_tail_L")
    tail_r.emit("light_tail_R")


def _ws_point(u_z, v_y):
    """Evaluate point (x, y, z) on the curved, 50-deg-raked E353 front windscreen.
    u_z in [-1, 1] across width, v_y in [0, 1] from bottom (y=3.18) to top dome brow (y=3.72)."""
    z_bot = u_z * 0.85
    z_top = u_z * 0.78
    x_bot = _surface_x_at_z(3.18, abs(z_bot))
    # Top edge matches dome front ring (stations[-1]: x=9.86, cy=3.72, hw=0.78, ds=0.30, y_eave=3.17) identically!
    t = abs(u_z)
    x_top = 9.860 - 0.30 * (t ** 1.85)
    y_top = 3.720 - (3.720 - 3.300) * (t ** 2.10)
    # Slight convex forward bulge along windscreen height (smoothly curving into dome brow)
    bulge = 0.048 * sin(v_y * pi) * (1.0 - 0.35 * (u_z * u_z))
    x = _lerp(x_bot, x_top, v_y) + bulge
    y = _lerp(3.180, y_top, v_y)
    z = _lerp(z_bot, z_top, v_y)
    return (x, y, z)


def _cab_dome_and_windscreen(m, glass):
    """High-cab domed dark gunmetal roof fairing (crest 4.045 m), 50-deg-raked curved windscreen,
    flush wrap-around dark cab side windows and surface-hugging wipers."""
    # Roof dome loft measured directly on rf_car12_tc_e352-2 (crest 4.045 m at x=8.25, meeting windscreen top at x=9.86, y=3.72)
    stations = [
        (5.40, 3.540, 1.424, 0.03),
        (6.10, 3.690, 1.422, 0.05),
        (6.80, 3.870, 1.415, 0.08),
        (7.50, 3.995, 1.400, 0.11),
        (8.25, 4.045, 1.385, 0.14),
        (8.85, 4.025, 1.330, 0.19),
        (9.30, 3.950, 1.180, 0.25),
        (9.62, 3.845, 0.980, 0.28),
        (9.86, 3.720, 0.780, 0.30),
    ]
    n_arc = 14
    rings = []
    for x, crown_y, hw, drop_side in stations:
        ring = []
        for i in range(-n_arc, n_arc + 1):
            t = i / n_arc
            z = t * hw
            y_eave = 3.455 if x <= 8.65 else _lerp(3.455, 3.300, min(1.0, (x - 8.65) / 1.21))
            h_drop = (crown_y - y_eave) * (abs(t) ** 2.10)
            ring.append((x - drop_side * (abs(t) ** 1.85), crown_y - h_drop, z))
        rings.append(ring)
    for a, b in zip(rings, rings[1:]):
        m.strip("cab_grey", a, b)

    # Side fairing closure & flush dark wrap-around cab side windows matching rf_car12_tc_e352-2 / car4_kuha353
    for s in BOTH:
        idx = -1 if s > 0 else 0
        top_edge = [r[idx] for r in rings]
        bot_edge = []
        for p in top_edge:
            xx = p[0]
            if xx <= 8.65:
                yy = 3.455
                zz = s * _side_w(3.46)
            else:
                # Track the rounded upper violet shoulder smoothly forward to lamp outer top (9.55, 3.17, 1.03)
                frac = min(1.0, (xx - 8.65) / 0.90)
                yy = _lerp(3.455, 3.17, frac)
                zz = s * _lerp(_side_w(3.46), _lamp_outer_z(3.17), frac ** 0.85)
            bot_edge.append((xx, yy, zz))
        m.strip("cab_grey", top_edge if s < 0 else bot_edge, bot_edge if s < 0 else top_edge)

        # Flush curved cab side window band on dome stations x=8.25..9.62 (rings 4..7, upper-side arc)
        def dome_pt(st_idx, frac_t):
            x, cy, hw, ds = stations[st_idx]
            y_eave = 3.455 if x <= 8.65 else _lerp(3.455, 3.300, min(1.0, (x - 8.65) / 1.21))
            t = frac_t
            return (x - ds * (t ** 1.85), cy - (cy - y_eave) * (t ** 2.10), s * t * hw)

        # Main cab side window (stations 4..6 -> x=8.25..9.30) + front quarter glass (stations 6..7 -> x=9.30..9.62)
        for st_a, st_b in ((4, 5), (5, 6), (6, 7)):
            p00 = dome_pt(st_a, 0.88)
            p10 = dome_pt(st_b, 0.88)
            p11 = dome_pt(st_b, 0.56)
            p01 = dome_pt(st_a, 0.56)
            # Offset +0.004 m outward in Z and +0.002 m in Y so strictly proud of dome skin with zero Z-fighting
            off = lambda p, d: (p[0] + d * 0.4, p[1] + d * 0.4, p[2] + s * d)
            q_frit = [off(p00, 0.003), off(p10, 0.003), off(p11, 0.003), off(p01, 0.003)]
            m.face("frit", q_frit if s > 0 else q_frit[::-1])
            g00 = dome_pt(st_a, 0.84)
            g10 = dome_pt(st_b, 0.84)
            g11 = dome_pt(st_b, 0.61)
            g01 = dome_pt(st_a, 0.61)
            q_gl = [off(g00, 0.006), off(g10, 0.006), off(g11, 0.006), off(g01, 0.006)]
            m.face("lens_dark", q_gl if s > 0 else q_gl[::-1])

        # Seal triangular/trapezoid A-pillar shoulder between windscreen side edge, dome front ring and lamp top
        ws_side_pts = [_ws_point(s * 1.0, v / 4.0) for v in range(5)]
        # Connect dome front outer edge (ring 7..8) & lamp outer rim (3.17, 1.03) cleanly to windscreen side
        p_lamp_top = (_lamp_outer_x(3.18), 3.17, s * _lamp_outer_z(3.18))
        p_dome_7 = rings[7][idx]
        p_dome_8 = rings[8][idx]
        q_ap1 = [p_lamp_top, ws_side_pts[0], ws_side_pts[2], p_dome_7]
        m.face("frit", q_ap1 if s > 0 else q_ap1[::-1])
        q_ap2 = [p_dome_7, ws_side_pts[2], ws_side_pts[4], p_dome_8]
        m.face("cab_grey", q_ap2 if s > 0 else q_ap2[::-1])
        # Seal small wedge between lamp trough top (zm..zl at y=3.17) and windscreen bottom outer corner
        p_mask_top = (_surface_x_at_z(3.17, _mask_half_z(3.17)), 3.17, s * _mask_half_z(3.17))
        q_tr = [p_lamp_top, p_mask_top, ws_side_pts[0]]
        m.face("frit", q_tr if s > 0 else q_tr[::-1])

    # Curved 50-deg-raked front windscreen glass (4 vertical spans x 32 horizontal spans, outward +X/+Y normals!)
    ws_nu = 16
    ws_nv = 4
    ws_rows = [
        [_ws_point(i / ws_nu, j / ws_nv) for i in range(-ws_nu, ws_nu + 1)]
        for j in range(ws_nv + 1)
    ]
    # Note: pass upper row first, lower row second so strip() normals face OUTWARD (+X, +Y)!
    for j in range(ws_nv):
        glass.strip("cab_glass", ws_rows[j + 1], ws_rows[j])

    # Dark rubber/frit windscreen surround frame (bottom cowl, top brow, and A-pillars)
    bot_frit_hi = [_ws_point(i / ws_nu, 0.09) for i in range(-ws_nu, ws_nu + 1)]
    top_frit_lo = [_ws_point(i / ws_nu, 0.90) for i in range(-ws_nu, ws_nu + 1)]
    # Slight +0.003 m proud offset on frit strips
    bump = lambda row: [(p[0] + 0.003, p[1] + 0.002, p[2]) for p in row]
    m.strip("frit", bump(bot_frit_hi), bump(ws_rows[0]))
    m.strip("frit", bump(ws_rows[-1]), bump(top_frit_lo))
    m.tube("frit", [r[0] for r in ws_rows], 0.036, 8)
    m.tube("frit", [r[-1] for r in ws_rows], 0.036, 8)

    # Flush glossy header bridging top of central shield (y=3.17) seamlessly into windscreen bottom
    mask_top_row = [(_surface_x_at_z(3.17, abs(p[2])), 3.165, p[2]) for p in ws_rows[0]]
    m.strip("mask_paint", ws_rows[0], mask_top_row)
    # Close brow seam identically between windscreen top row and dome front ring (rings[-1])
    dome_front = []
    x_d, cy_d, hw_d, ds_d = stations[-1]
    for i in range(-ws_nu, ws_nu + 1):
        t = i / ws_nu
        dome_front.append((x_d - ds_d * (abs(t) ** 1.85), cy_d - (cy_d - 3.300) * (abs(t) ** 2.10), t * hw_d))
    m.strip("cab_grey", dome_front, ws_rows[-1])

    # Twin wipers seated strictly flush (+0.015 m outward) on the curved 50-deg-raked windscreen
    def ws_off(uz, vy, d=0.016):
        p = V(_ws_point(uz, vy))
        return tuple(p + V((0.72, 0.69, 0.0)) * d)

    w1 = Batch()
    w1.rod("frit", _ws_point(-0.52, 0.02), ws_off(-0.52, 0.02, 0.026), 0.020, 12)
    w1.tube("rubber", [ws_off(-0.52, 0.02), ws_off(-0.20, 0.14), ws_off(0.24, 0.22)], 0.009, 8)
    w1.tube("rubber", [ws_off(-0.28, 0.20), ws_off(0.02, 0.22), ws_off(0.32, 0.20)], 0.012, 8)
    w1.emit("cab_wiper_left")

    w2 = Batch()
    w2.rod("frit", _ws_point(0.76, 0.02), ws_off(0.76, 0.02, 0.026), 0.020, 12)
    w2.tube("rubber", [ws_off(0.76, 0.02), ws_off(0.68, 0.45), ws_off(0.58, 0.86)], 0.009, 8)
    w2.tube("rubber", [ws_off(0.71, 0.18), ws_off(0.65, 0.52), ws_off(0.58, 0.84)], 0.012, 8)
    w2.emit("cab_wiper_right")

    # Small roof train-radio antenna behind the high cab dome
    m.rod("ivory", (6.50, 3.80, 0.0), (6.50, 4.02, 0.0), 0.085, 24, 0.055)
    m.box("ivory", 6.45, 4.01, 0.0, 0.24, 0.05, 0.07, 0.02)


def _skirt_and_coupler(m):
    """Dark recessed coupler pocket, Shibata-style tight-lock coupler and lower snowplow wings."""
    # Recessed dark back wall behind coupler (aligned to wider |z|<=0.59 shield opening and forward lower nose)
    m.box("under_dark", 10.16, 0.62, 0.0, 0.16, 0.56, 1.18, 0.01)
    # Recessed dark inner cheeks flanking coupler pit (tucked cleanly behind white lower skirt wings)
    for s in BOTH:
        m.box("under_dark", 10.42, 0.62, s * 0.56, 0.48, 0.54, 0.06, 0.01)
    # Floor shelf inside coupler recess (above white lower chin apron y=0.20..0.34)
    m.box("under_dark", 10.42, 0.36, 0.0, 0.50, 0.04, 1.14, 0.01)
    # Shibata tight-lock coupler with side horns & air hoses (below y=1.13 so audit.length ignores protrusion)
    m.box("cast", 10.36, 0.62, 0.0, 0.58, 0.16, 0.22, 0.02)
    m.box("coupler", 10.66, 0.62, 0.0, 0.24, 0.22, 0.30, 0.03, 3)
    m.box("coupler", 10.76, 0.62, -0.065, 0.09, 0.18, 0.11, 0.02, 2)
    m.box("coupler", 10.76, 0.62, 0.065, 0.08, 0.14, 0.09, 0.02, 2)
    m.box("rubber", 10.79, 0.62, 0.0, 0.04, 0.16, 0.22, 0.015)
    for s in BOTH:
        m.tube("rubber", [(10.28, 0.56, s * 0.30), (10.44, 0.43, s * 0.32), (10.60, 0.45, s * 0.26)], 0.016, 8)
    # Electric coupler box below main coupler (clears white lower chin apron y=0.34)
    m.box("graphite", 10.58, 0.44, 0.0, 0.18, 0.09, 0.26, 0.015)
    # Subtle snowplow blades tucked inside teardrop lower skirt wings
    for s in BOTH:
        m.box("cast", 9.85, 0.28, s * 0.72, 0.28, 0.20, 0.34, 0.015, tilt=-0.25)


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
            cab.box("cab_wall", 8.55, fy + 0.46, s * 0.86, 1.30, 0.90, 0.05)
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
