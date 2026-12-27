"""Keihan 8000 series Car 4 (8801, TD double-decker) custom body and two-storey interior.

Measured on RailFile 8001F (60.04 px/m) and dd_side.jpg / dd_1f.jpg / dd_2f.jpg / dd_end.jpg:
- End bays ([-9.12, -4.60] and [+4.60, +9.12]) are built by body.py + doors.py with single-leaf
  1.10 m sliding doors at x = ±5.50 m and side LED sign above the Demachiyanagi (+X) end window.
- Centre double-deck section ([-4.60, +4.60]):
  - Elegant Red upper wall curving into pale grey raised roof cowling ([-5.58, +5.58], crest 4.05 m).
  - Flush continuous curved upper-deck window band (x in [-3.52, +3.52], y in [2.62, 3.22]) plus
    small stair-landing windows at x = ±4.02 m.
  - Red horizontal mid belt with fine gold relief ribs (y in [1.80, 2.55]).
  - Dark olive-gold curved crescent panel (dd_arch) dipping down from (x=±4.58, y=1.80) to flat
    (x=±3.25, y=1.12), framing the continuous lower-deck window (x in [-3.98, +3.98], y in [1.18, 1.72]).
  - Elegant Yellow lower belly tub curving down to y = 0.56 m between bogies.
  - Complete two-storey interior: 2+2 dark velvet seats with coral-red headrests and orange-red
    circular grab hoops, taupe floral carpet, end-room benches, staircases and bright linear lights.
- Zero corporate logos or brand text (no ELEGANT SALOON branding).
- Emits body_decals (car number 8801 + gold 4 markers) so decals + side_dest hit the LOD whitelist.
"""

import bpy
from kit import BOTH, SIDES, UP, Batch, cos, outline, pi, plain, rounded, sin, spline

INSET = 0.0795
Z_SKIN = 1.4695 - INSET  # 1.3900 exact -> 2.7800 m total width
Z_GLASS = Z_SKIN - 0.008
Z_WALL_IN = 1.330


def _drop_objects(names):
    for name in names:
        obj = bpy.data.objects.get(name)
        if obj is not None:
            mesh = obj.data
            bpy.data.objects.remove(obj, do_unlink=True)
            if mesh.users == 0:
                bpy.data.meshes.remove(mesh)


def _crescent_y(x):
    """Graceful sweeping boat-smile lower edge of the olive-gold crescent panel along X (m above rail)."""
    ax = abs(x)
    if ax >= 4.55:
        return 1.80
    t = ax / 4.55
    return 0.80 + 1.00 * (t ** 2.2)


def _tub_y(x):
    """Bottom edge of the yellow lower skirt tub between the bogies."""
    ax = abs(x)
    if ax <= 3.90:
        return 0.56
    if ax >= 4.60:
        return 0.95
    t = (ax - 3.90) / 0.70
    return 0.56 + 0.39 * (t * t)


def build_shell():
    m = Batch()
    win = Batch()
    x0, x1 = -4.60, 4.60
    xs = [x0 + (x1 - x0) * i / 36 for i in range(37)]

    for s, _ in SIDES:
        # 1. Yellow lower belly tub + dark olive-gold curved crescent panel
        for i in range(len(xs) - 1):
            xa, xb = xs[i], xs[i + 1]
            ya_t, yb_t = _tub_y(xa), _tub_y(xb)
            ya_c, yb_c = _crescent_y(xa), _crescent_y(xb)
            z_in = s * (Z_SKIN - 0.04)
            z_out = s * Z_SKIN
            # Yellow belly sheet (bottom tub curve up to crescent bottom)
            start = len(m.faces)
            if ya_c > ya_t + 0.002 or yb_c > yb_t + 0.002:
                pts = [(xa, ya_t, z_out), (xb, yb_t, z_out), (xb, yb_c, z_out), (xa, ya_c, z_out)]
                m.face("yellow", pts if s > 0 else pts[::-1])
            # Thin gold pinstripe following crescent lower arc edge
            p_g = [
                (xa, ya_c - 0.014, s * (Z_SKIN + 0.0012)),
                (xb, yb_c - 0.014, s * (Z_SKIN + 0.0012)),
                (xb, yb_c + 0.012, s * (Z_SKIN + 0.0012)),
                (xa, ya_c + 0.012, s * (Z_SKIN + 0.0012)),
            ]
            m.face("gold", p_g if s > 0 else p_g[::-1])
            # Lower tub inward underside return
            m.face("graphite", [(xa, ya_t, z_out), (xa, ya_t, z_in), (xb, yb_t, z_in), (xb, yb_t, z_out)] if s > 0 else [(xb, yb_t, z_out), (xb, yb_t, z_in), (xa, ya_t, z_in), (xa, ya_t, z_out)])
            # Dark olive-gold crescent backdrop (y in [crescent, 1.80], omitting lower window [-3.98, 3.98] x [1.18, 1.72])
            if abs(xa) >= 3.98 and abs(xb) >= 3.98:
                c_pts = [(xa, ya_c, z_out), (xb, yb_c, z_out), (xb, 1.80, z_out), (xa, 1.80, z_out)]
                m.face("dd_arch", c_pts if s > 0 else c_pts[::-1])
            else:
                if ya_c < 1.18 or yb_c < 1.18:
                    lo_pts = [(xa, min(ya_c, 1.18), z_out), (xb, min(yb_c, 1.18), z_out), (xb, 1.18, z_out), (xa, 1.18, z_out)]
                    m.face("dd_arch", lo_pts if s > 0 else lo_pts[::-1])
                hi_pts = [(xa, 1.72, z_out), (xb, 1.72, z_out), (xb, 1.80, z_out), (xa, 1.80, z_out)]
                m.face("dd_arch", hi_pts if s > 0 else hi_pts[::-1])

        # Vertical end pillars closing the step into the end bays at x = ±4.60 (set back 3 mm to avoid Z-fighting)
        for xe, d in ((x0, -1), (x1, 1)):
            m.box("red", xe, 2.59, s * (Z_SKIN - 0.022), 0.04, 1.62, 0.038, 0.004)
            m.box("yellow", xe, 1.36, s * (Z_SKIN - 0.022), 0.04, 0.88, 0.038, 0.004)
            # Lower deck window side pillars ([-4.60..-3.98] & [+3.98..+4.60]), tucked behind crescent face
            x_mid = xe - d * 0.31
            m.box("dd_arch", x_mid, 1.49, s * (Z_SKIN - 0.017), 0.62, 0.62, 0.028)
            # Upper deck window side pillars ([-4.60..-4.24], [-3.78..-3.52] etc.)
            for xa_p, xb_p in ((xe - d * 0.36, xe), (xe - d * 1.08, xe - d * 0.82)):
                u0, u1 = sorted((xa_p, xb_p))
                m.box("red", (u0 + u1) / 2, 2.93, s * (Z_SKIN - 0.02), u1 - u0, 0.78, 0.04)

        # 2. Middle red horizontal belt (y = 1.80..2.58) with subtle horizontal relief ribs
        m.box("red", 0.0, 2.19, s * (Z_SKIN - 0.022), 9.20, 0.78, 0.044)
        for yr in (1.815, 1.92, 2.02, 2.12):
            m.box("gold" if yr < 1.85 else "red", 0.0, yr, s * (Z_SKIN + 0.0012), 9.20, 0.014 if yr < 1.85 else 0.010, 0.002)

        # 3. Upper red frieze (y = 3.22..3.39) and curved red shoulder (3.39..3.60)
        m.box("red", 0.0, 3.305, s * (Z_SKIN - 0.022), 9.20, 0.17, 0.044)
        eave_pts = [(3.39, Z_SKIN), (3.47, Z_SKIN - 0.05), (3.54, Z_SKIN - 0.15), (3.60, Z_SKIN - 0.30)]
        a_row = [(-4.60, y, s * z) for y, z in eave_pts]
        b_row = [(4.60, y, s * z) for y, z in eave_pts]
        m.strip("red", *( (a_row, b_row) if s > 0 else (b_row, a_row) ))

        # 4. Lower continuous flush window band ([-3.98, +3.98], y=[1.18, 1.72])
        win.box("frit", 0.0, 1.195, s * (Z_SKIN - 0.006), 7.98, 0.032, 0.016)
        win.box("frit", 0.0, 1.705, s * (Z_SKIN - 0.006), 7.98, 0.032, 0.016)
        win.face("train_glass", [(-3.98, 1.21, s * Z_GLASS), (3.98, 1.21, s * Z_GLASS), (3.98, 1.69, s * Z_GLASS), (-3.98, 1.69, s * Z_GLASS)] if s > 0 else [(3.98, 1.21, s * Z_GLASS), (-3.98, 1.21, s * Z_GLASS), (-3.98, 1.69, s * Z_GLASS), (3.98, 1.69, s * Z_GLASS)])
        for xm in (-2.65, -1.32, 0.0, 1.32, 2.65):
            win.box("frit", xm, 1.45, s * (Z_GLASS + 0.003), 0.055, 0.50, 0.008)

        # 5. Upper continuous flush window band ([-3.52, +3.52], y=[2.58, 3.22]) + stair end windows (±4.02)
        for u0, u1 in ((-3.52, 3.52), (-4.24, -3.78), (3.78, 4.24)):
            uc, uw = (u0 + u1) / 2, u1 - u0
            win.box("frit", uc, 2.595, s * (Z_SKIN - 0.006), uw + 0.02, 0.032, 0.016)
            win.box("frit", uc, 3.205, s * (Z_SKIN - 0.006), uw + 0.02, 0.032, 0.016)
            pts_g = [(u0, 2.61, s * Z_GLASS), (u1, 2.61, s * Z_GLASS), (u1, 3.19, s * Z_GLASS), (u0, 3.19, s * Z_GLASS)]
            win.face("train_glass", pts_g if s > 0 else pts_g[::-1])
        for xm in (-2.35, -1.18, 0.0, 1.18, 2.35):
            win.box("frit", xm, 2.90, s * (Z_GLASS + 0.003), 0.055, 0.60, 0.008)

    # 6. Flat bottom plate of lower tub & tub end closing bulkheads
    m.box("graphite", 0.0, 0.55, 0.0, 7.80, 0.03, 2.70)
    for xe in (-4.60, 4.60):
        m.box("yellow", xe, 0.75, 0.0, 0.05, 0.38, 2.74)

    # 7. Hollow pale-grey arched roof cowling over double-deck section ([-5.58, +5.58], crest 4.05 m)
    # Keep inner cavity completely above the 2F ceiling (y=3.84) and light strips (y=3.816)!
    half_z = 1.14
    outer_arc = []
    inner_arc = []
    for i in range(25):
        t = -1.0 + 2.0 * i / 24
        z = t * half_z
        y = 4.05 - 0.45 * (t * t)
        outer_arc.append((y, z))
        inner_arc.append((4.05 - 0.06 - 0.36 * (t * t), t * (half_z - 0.06)))
    vault_ring = outer_arc + inner_arc[::-1]
    m.solid("hvac", *[[(x, y, z) for y, z in vault_ring] for x in (-5.58, 5.58)])
    # Seam strips along the raised cowling
    for xs_r in (-3.7, -1.85, 0.0, 1.85, 3.7):
        m.strip("seam_light", [(xs_r - 0.008, y + 0.002, z) for y, z in outer_arc], [(xs_r + 0.008, y + 0.002, z) for y, z in outer_arc])
    # Solid lower fairing plugs only over the vestibule overhangs ([-5.58..-4.45] & [+4.45..+5.58])
    end_cap = outer_arc + [(3.56, half_z), (3.56, -half_z)]
    for x0_c, x1_c in ((-5.58, -4.45), (4.45, 5.58)):
        m.solid("hvac", *[[(x, y, z) for y, z in end_cap] for x in (x0_c, x1_c)])

    # 8. Compact end roof HVAC boxes above vestibules (x = ±6.95 m)
    for xe in (-6.95, 6.95):
        m.box("hvac", xe, 3.76, 0.0, 1.65, 0.24, 1.50, 0.03, 3)
        for s in BOTH:
            m.box("graphite", xe, 3.77, s * 0.755, 1.20, 0.11, 0.012)
            for j in range(13):
                m.box("hvac", xe - 0.54 + j * 0.09, 3.77, s * 0.761, 0.025, 0.11, 0.008)

    m.emit("deck_shell")
    win.emit("deck_glazing")


def _dd_headrest_curved(m, x_ctr, y_ctr, zc, w, h_side, h_mid, depth, d, tilt):
    """Draped coral-red headrest cover with a smooth curved U-shaped lower hem (after dd_2f.jpg)."""
    n_seg = 14
    y_top = y_ctr + h_side / 2
    # Local 2D (z_off, y_local) profile: straight top corners, smooth cosine-arched bottom hem
    front_prof = []
    for i in range(n_seg + 1):
        u = -1.0 + 2.0 * i / n_seg
        zl = u * (w / 2)
        droop = (h_mid - h_side) * cos(u * pi / 2)
        yl = -h_side / 2 - droop
        front_prof.append((zl, yl))
    # Add rounded top shoulders returning cleanly across top
    front_prof.append((w / 2, h_side / 2 - 0.015))
    front_prof.append((w / 2 - 0.018, h_side / 2))
    front_prof.append((-w / 2 + 0.018, h_side / 2))
    front_prof.append((-w / 2, h_side / 2 - 0.015))

    def to_world(lx, ly, lz):
        wx = x_ctr + lx * cos(tilt) - ly * sin(tilt)
        wy = y_ctr + lx * sin(tilt) + ly * cos(tilt)
        return (wx, wy, zc + lz)

    front_prof = front_prof[::-1]
    a = [to_world(-depth / 2, ly, zl) for zl, ly in front_prof]
    b = [to_world(depth / 2, ly, zl) for zl, ly in front_prof]
    m.solid("head_red", a, b)


def _dd_seat_pair(m, x, y_floor, z_center, d, s):
    """Compact 2+2 Keihan 8000 double-deck velvet seat pair with curved headrest & shoulder semicircular grab bow."""
    sw = 0.43
    gap = 0.025
    total = 2 * sw + gap
    h = y_floor + 0.42
    top = y_floor + 1.07
    tilt = -d * 0.14
    y_back = (h + top - 0.08) / 2
    m.box("graphite", x, y_floor + 0.16, z_center, 0.24, 0.30, total * 0.65, 0.02, 2)
    for i in range(2):
        zc = z_center + (i - 0.5) * (sw + gap)
        m.box("velour", x + d * 0.02, h - 0.05, zc, 0.46, 0.12, sw - 0.01, 0.04, 4)
        m.box("velour", x - d * 0.17, y_back, zc, 0.11, top - h - 0.06, sw - 0.02, 0.04, 4, tilt)
        # Coral-red headrest cover draped over top front & back with curved bottom edge
        _dd_headrest_curved(m, x - d * 0.212, top - 0.058, zc, sw - 0.06, 0.155, 0.225, 0.128, d, tilt)
    # Aisle-side shoulder-mounted semicircular orange-red grab bow (after dd_2f.jpg)
    z_c = z_center - s * (total / 2 - 0.065)
    cy_h, r_arc, r_tube = top - 0.085, 0.120, 0.012
    x_h = x - d * 0.235
    arc_pts = [(x_h, cy_h + r_arc * sin(-0.28 * pi), z_c - s * (r_arc * cos(-0.28 * pi) - 0.07))]
    for k in range(25):
        alpha = -0.28 * pi + (0.94 * pi) * k / 24
        arc_pts.append((x_h, cy_h + r_arc * sin(alpha), z_c - s * r_arc * cos(alpha)))
    # Extend upper leg cleanly into backrest top shoulder so no open tube end shows
    a_end = 0.66 * pi
    arc_pts.append((x_h + d * 0.02, top - 0.04, z_c - s * r_arc * cos(a_end)))
    m.tube("hoop_red", arc_pts, r_tube, 12)
    for az in (z_center - total / 2 - 0.015, z_center + total / 2 + 0.015, z_center):
        m.box("graphite", x + d * 0.02, h + 0.17, az, 0.32, 0.038, 0.042, 0.01, 2)


def build_interior():
    _drop_objects(("saloon_floor", "saloon_ceiling", "saloon_fittings", "saloon_seats", "saloon_benches", "luggage_racks", "tsurikawa", "saloon_end_front", "saloon_end_rear", "gangway_door_front", "gangway_door_rear"))
    m_floor, m_ceil, m_seats, m_fit = Batch(), Batch(), Batch(), Batch()

    # Lower deck (y = 0.59 m), Upper deck (y = 2.15 m), Vestibule & end rooms (y = 1.15 m)
    f_lo, f_hi, f_end = 0.59, 2.15, 1.15
    # End rooms & vestibules
    for x0, x1 in ((-9.05, -4.60), (4.60, 9.05)):
        xc, xw = (x0 + x1) / 2, x1 - x0
        m_floor.face("floor", [(x0, f_end + 0.002, 1.28), (x1, f_end + 0.002, 1.28), (x1, f_end + 0.002, -1.28), (x0, f_end + 0.002, -1.28)], [(x0, 1.28), (x1, 1.28), (x1, -1.28), (x0, -1.28)])
        m_ceil.box("ceiling", xc, 3.40, 0.0, xw, 0.025, 2.40)
        for s in BOTH:
            m_ceil.box("lamp", xc, 3.382, s * 0.42, xw - 0.25, 0.012, 0.10, 0.004)
    # Lower & upper deck floors (continuous taupe floral carpet, NO yellow aisle lines per dd_2f.jpg)
    m_floor.face("carpet_dd", [(-4.60, f_lo + 0.002, 1.30), (4.60, f_lo + 0.002, 1.30), (4.60, f_lo + 0.002, -1.30), (-4.60, f_lo + 0.002, -1.30)], [(-4.6, 1.3), (4.6, 1.3), (4.6, -1.3), (-4.6, -1.3)])
    m_floor.box("graphite", 0.0, f_hi - 0.06, 0.0, 8.80, 0.12, 2.62)
    m_floor.face("carpet_dd", [(-4.40, f_hi + 0.002, 1.30), (4.40, f_hi + 0.002, 1.30), (4.40, f_hi + 0.002, -1.30), (-4.40, f_hi + 0.002, -1.30)], [(-4.4, 1.3), (4.4, 1.3), (4.4, -1.3), (-4.4, -1.3)])

    # Lower & upper deck warm ivory ceilings with twin continuous light strips
    m_ceil.box("ivory", 0.0, 2.02, 0.0, 8.80, 0.03, 2.58)
    m_ceil.box("ivory", 0.0, 3.84, 0.0, 8.80, 0.03, 1.98)
    for s in BOTH:
        m_ceil.box("lamp", 0.0, 1.998, s * 0.40, 7.60, 0.014, 0.095, 0.004)
        m_ceil.box("lamp", 0.0, 3.816, s * 0.36, 7.60, 0.014, 0.105, 0.004)
        # Gold pleated curtains along both deck windows
        for xc in (-3.6, -2.4, -1.2, 0.0, 1.2, 2.4, 3.6):
            m_fit.box("curtain", xc, 1.45, s * 1.31, 0.16, 0.48, 0.018)
            m_fit.box("curtain", xc, 2.90, s * 1.29, 0.16, 0.56, 0.018)
        # End room gold curtains
        for xc in (-8.5, -6.5, 6.5, 8.5):
            m_fit.box("curtain", xc, 2.45, s * 1.28, 0.18, 0.88, 0.02)

    # 2+2 seating on lower deck (7 rows) and upper deck (8 rows)
    for x in (-2.70, -1.80, -0.90, 0.0, 0.90, 1.80, 2.70):
        for s in BOTH:
            _dd_seat_pair(m_seats, x, f_lo, s * 0.80, 1, s)
    for x in (-3.15, -2.25, -1.35, -0.45, 0.45, 1.35, 2.25, 3.15):
        for s in BOTH:
            _dd_seat_pair(m_seats, x, f_hi, s * 0.80, 1, s)

    # End room long benches (x in [-8.75, -6.30] and [+6.30, +8.75])
    for x0, x1 in ((-8.75, -6.30), (6.30, 8.75)):
        xc, xw = (x0 + x1) / 2, x1 - x0
        for s in BOTH:
            m_seats.box("velour", xc, f_end + 0.34, s * 1.06, xw, 0.14, 0.48, 0.04, 3)
            m_seats.box("velour", xc, f_end + 0.68, s * 1.24, xw, 0.50, 0.12, 0.04, 3)
            for j in range(4):
                hx = x0 + xw * (j + 0.5) / 4
                m_seats.box("head_red", hx, f_end + 0.96, s * 1.24, 0.34, 0.16, 0.10, 0.03, 3)
            m_fit.rod("inox", (x0 + 0.08, f_end + 1.65, s * 1.05), (x1 - 0.08, f_end + 1.65, s * 1.05), 0.015, 12)
            # Side glass safety panel + chrome bow rail beside door
            m_fit.box("inox", x1 if x1 < 0 else x0, f_end + 0.60, s * 1.02, 0.03, 1.08, 0.48, 0.01, 2)

    # Stair landings & treads at both ends (vestibule ±4.75 m -> upper & lower decks)
    for d in BOTH:
        for step_i in range(4):
            xs_up = d * (4.65 - step_i * 0.24)
            ys_up = f_end + (f_hi - f_end) * (step_i + 1) / 4
            m_fit.box("ivory", xs_up, ys_up - 0.06, 0.0, 0.24, 0.12, 0.72)
            m_fit.box("yellow", xs_up - d * 0.10, ys_up + 0.005, 0.0, 0.04, 0.01, 0.70)
        for step_i in range(3):
            xs_dn = d * (4.65 - step_i * 0.26)
            ys_dn = f_end + (f_lo - f_end) * (step_i + 1) / 3
            m_fit.box("ivory", xs_dn, ys_dn - 0.06, -d * 0.78, 0.26, 0.12, 0.64)
            m_fit.box("yellow", xs_dn - d * 0.11, ys_dn + 0.005, -d * 0.78, 0.04, 0.01, 0.62)
        # End bulkheads
        ex = d * 9.02
        for s in BOTH:
            m_fit.box("ivory", ex, 2.28, s * 0.85, 0.04, 2.26, 0.90)
        m_fit.box("ivory", ex, 3.24, 0.0, 0.04, 0.36, 0.80)
        m_fit.box("wood_dark", ex + d * 0.02, 2.10, 0.0, 0.025, 1.90, 0.78)

    m_floor.emit("saloon_floor")
    m_ceil.emit("saloon_ceiling")
    m_seats.emit("saloon_seats")
    m_fit.emit("saloon_fittings")


def build_decals(car):
    """Emit body_decals (8801 + gold '4' markers) so decals hits LOD signal whitelist."""
    m = Batch()
    spec = car["ddSpec"]
    for s, _ in SIDES:
        # Dark 8801 on yellow end panel below Demachiyanagi/Osaka end window
        m.plate((-s * 7.65, 1.48, s * (Z_SKIN + 0.0018)), (s, 0, 0), 0.44, 0.154, spec["numRect"], k="decals")
        # Gold '4' car number beside both single-leaf doors
        m.plate((s * 4.78, 2.38, s * (Z_SKIN + 0.0018)), (s, 0, 0), 0.19, 0.27, spec["carNoRect"], k="decals")
        m.plate((-s * 6.22, 2.38, s * (Z_SKIN + 0.0018)), (s, 0, 0), 0.19, 0.27, spec["carNoRect"], k="decals")
    m.emit("body_decals")


def build(car):
    with plain():
        build_shell()
        build_interior()
        build_decals(car)
