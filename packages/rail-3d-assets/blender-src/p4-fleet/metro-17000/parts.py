"""Tokyo Metro 17000 series (Yurakucho / Fukutoshin Line, 10-car set 17105F):
- Compound-curved retro-modern Loft nose built on read-only common/section_loft.py
  (smooth ~19 deg upper windscreen rake curving seamlessly into the 3.635 m roof brow,
  max X = 10.2550 m matching the published 20,005 mm lead body length).
- Iconic U-shaped warm brown (#cb5c2a) + thin white + gold (#edb91c) perimeter band
  hugging the large curved dark mask and flowing cleanly into the bare aluminum sides.
- Asymmetric 3-pane windscreen (left run-number pane + offset emergency door + wide driver pane)
  with vertical emergency door seams running through the lower apron and single main wiper.
- Iconic tilted oval black lamp housings with bright silver trim rings, outboard large round
  + inboard smaller round white LED headlamps, and curved crescent red tail-lamp arc below.
- Recessed dark bumper/coupler bay flanked by brushed silver corner cheeks, Shibata coupler
  at X = 10.470 m (20,470 mm coupling length), and continuous wrap-around light-silver skirt.
- Central rooftop HVAC unit (5.20 m long, top Y = 4.022 m) and shoulder brown eave wrap.

Strictly NO Tokyo Metro heart-M logos or commercial advertisements.
"""
from math import atan2

from kit import BOTH, SIDES, UP, Batch, V, cos, inset, pi, plain, rounded, sin
from section_loft import Loft

UP_V = V(UP)


def _c2_arc(z, z_flat, z_end, y_flat, y_end, power=1.0):
    if z <= z_flat:
        return y_flat
    if z >= z_end:
        return y_end
    t = ((z - z_flat) / max(1e-9, z_end - z_flat)) ** power
    return y_flat + (y_end - y_flat) * (0.5 - 0.5 * cos(pi * t))


def _build_stations():
    """Cross-sections from roof crown (v=0) to lower bumper lip (v=11) at true 2.800 m width (half=1.400).

    u=0,1 sit at x=9.320 (exact join with inset-narrowed body.py at half-width 1.3945..1.400 m).
    u=5,6 sit at x=10.235 so dx/dz == 0 across z=0 (zero centerline crease).
    """
    # Exact match to body.py eave [3.42..3.635] & straight aluminum wall [1.045..3.42] after inset=0.075
    s0 = [
        (0.000, 3.635),  # v=0 roof crown
        (0.620, 3.621),  # v=1
        (1.165, 3.580),  # v=2 eave top (1.24 - 0.075)
        (1.265, 3.560),  # v=3
        (1.340, 3.520),  # v=4
        (1.385, 3.470),  # v=5
        (1.395, 3.420),  # v=6 eave corner (body wall top)
        (1.395, 2.750),  # v=7 upper side wall
        (1.395, 2.050),  # v=8 window sill
        (1.395, 1.520),  # v=9 lower belt
        (1.390, 1.055),  # v=10 lower apron lip
        (0.000, 1.055),  # v=11 keel closure
    ]

    def scaled(x, roof_s, wall_s, low_s):
        out = []
        for idx, (z, y) in enumerate(s0):
            if idx == 0 or idx == 11:
                out.append((0.0, y))
            elif idx <= 5:
                out.append((z * roof_s, y))
            elif idx <= 8:
                out.append((z * wall_s, y))
            else:
                out.append((z * low_s, y))
        return (x, out)

    return [
        (9.320, s0),                         # u=0 body join
        (9.320, s0),                         # u=1 flat longitudinal tangent
        scaled(9.620, 0.96, 0.985, 0.985),   # u=2 sweeping forward cheek
        scaled(9.920, 0.84, 0.910, 0.915),   # u=3 generous rounded corner pillar
        scaled(10.145, 0.56, 0.640, 0.645),  # u=4 curved front face
        scaled(10.235, 0.25, 0.280, 0.280),  # u=5 flat center tangent (dx/dz=0)
        scaled(10.235, 0.00, 0.000, 0.000),  # u=6 centerline closure
    ]


def _rake_dx(y):
    """Smooth ~19 deg upper windscreen rake with rounded retro brow and protruding lower nose belly.

    Peak at y=1.46 m gives dx=+0.020 -> max X = 10.2550 m -> exact 20.0050 m lead body length.
    At roof crown y=3.635 m, dx = -0.82 m so crown curves smoothly back toward roofEnd=9.320 m.
    """
    if y >= 1.46:
        t = min(1.0, (y - 1.46) / (3.635 - 1.46))
        # Smooth linear-ish windscreen slope (~19 deg) + quadratic/quartic rounded brow into roof
        return 0.0205 - 0.52 * (t ** 1.15) - 0.32 * (t ** 4.4)
    t = min(1.0, (1.46 - y) / (1.46 - 1.055))
    return 0.0205 - 0.036 * (t ** 1.8)


class Nose17000(Loft):
    """Compound-curved Tokyo Metro 17000 nose built on read-only common/section_loft.Loft."""

    def __init__(self):
        super().__init__(_build_stations())

    def point(self, u, v, side=1):
        p = super().point(u, v, side)
        t = max(0.0, min(1.0, (p.x - 9.320) / (10.235 - 9.320)))
        w = t * t * (3.0 - 2.0 * t)
        return V((p.x + _rake_dx(p.y) * w, p.y, p.z))

    def normal(self, u, v, side=1):
        p = self.point(u, v, side)
        if abs(p.z) < 0.002 or u >= self.u_max - 1e-4:
            dv = self.point(u, min(self.v_max, v + 0.006), 1) - self.point(u, max(0.0, v - 0.006), 1)
            n = V((-dv.y, dv.x, 0.0)).normalized()
            return n if n.x >= 0 else -n
        return super().normal(u, v, side)

    def z_of(self, u, v_ref=8.0):
        return self.point(u, v_ref, 1).z

    def u_for_z(self, z_target, v_ref=8.0, lo=0.0, hi=None):
        hi = self.u_max if hi is None else hi
        if z_target >= self.z_of(lo, v_ref):
            return lo
        if z_target <= self.z_of(hi, v_ref):
            return hi
        a, b = lo, hi
        for _ in range(28):
            mid = 0.5 * (a + b)
            if self.z_of(mid, v_ref) > z_target:
                a = mid
            else:
                b = mid
        return 0.5 * (a + b)

    def v_for_y(self, u, y_target, lo=0.0, hi=10.0):
        if y_target >= self.point(u, lo, 1).y:
            return lo
        if y_target <= self.point(u, hi, 1).y:
            return hi
        a, b = lo, hi
        for _ in range(28):
            mid = 0.5 * (a + b)
            if self.point(u, mid, 1).y > y_target:
                a = mid
            else:
                b = mid
        return 0.5 * (a + b)

    def emit(self, batch, name):
        mesh = batch.emit(name).data
        qmap = {(round(k[0], 4), round(k[1], 4), round(k[2], 4)): n for k, n in self.normals.items()}
        keys = list(self.normals.keys())
        vals = list(self.normals.values())
        resolved = []
        for v in mesh.vertices:
            co = v.co
            n = qmap.get((round(co[0], 4), round(co[1], 4), round(co[2], 4)))
            if n is None:
                best_i, best_d = 0, float("inf")
                for i, p in enumerate(keys):
                    d = (p[0] - co[0]) ** 2 + (p[1] - co[1]) ** 2 + (p[2] - co[2]) ** 2
                    if d < best_d:
                        best_d, best_i = d, i
                n = vals[best_i]
            resolved.append(n)
        mesh.normals_split_custom_set_from_vertices(resolved)
        return mesh


# Exact 17000 face band & mask boundary curves (calibrated from straight front 17101 & 17105F)
_MASK_Z_OUT = 1.245
_BROWN_Z_OUT = 1.388
_WIN_Z_OUT = 1.195


def _mask_top_y(z):
    """Dark rounded brow across top of windscreen; does not wrap in orange across the crown."""
    if z <= 0.72:
        return 3.555 - 0.025 * (z / 0.72) ** 2
    t = min(1.0, (z - 0.72) / (_MASK_Z_OUT - 0.72))
    return 3.530 - 0.215 * (t ** 1.8)


def _brown_pillar_top_y(z):
    """Side brown pillar wraps cleanly from roof shoulder eave (3.52) down the nose cheek."""
    t = max(0.0, min(1.0, (z - _MASK_Z_OUT) / (1.398 - _MASK_Z_OUT)))
    return 3.455 + 0.075 * t


def _mask_bot_y(z):
    """Curved lower boundary of the black front mask above the wide warm-brown transverse band."""
    return _c2_arc(z, 0.52, _MASK_Z_OUT, 1.965, 2.340, power=1.75)


def _brown_bot_y(z):
    """Lower boundary of the wide warm-brown horizontal band, rising gently toward the lamp cheek."""
    return _c2_arc(z, 0.62, 1.398, 1.635, 1.885, power=1.65)


def _white_bot_y(z):
    return _brown_bot_y(z) - 0.023


def _yellow_bot_y(z):
    return _white_bot_y(z) - 0.082


def _win_y_span(z):
    """Full-width curved windscreen cutout inside the black mask (subdivided by asymmetric mullions)."""
    y_bot = _c2_arc(z, 0.58, _WIN_Z_OUT, 2.215, 2.390, power=1.85)
    if z <= 0.78:
        y_top = 3.315 - 0.022 * (z / 0.78) ** 2
    else:
        t = min(1.0, (z - 0.78) / (_WIN_Z_OUT - 0.78))
        y_top = 3.293 - 0.145 * (t ** 2.0)
    return y_bot, max(y_bot, y_top)


def _loft_uv_from_zy(loft, z, y):
    u = loft.u_for_z(abs(z), 8.0)
    v = loft.v_for_y(u, y, 0.0, 10.0)
    return u, v


def _loft_pt(loft, z, y, lift=0.0):
    s = 1 if z >= 0 else -1
    u, v = _loft_uv_from_zy(loft, z, y)
    return loft.point(u, v, s) + loft.normal(u, v, s) * lift


def _build_skin(loft):
    """Build smooth compound-curved painted front shell + windscreen cutout."""
    skin_b = Batch()
    glass_b = Batch()

    u_brn = loft.u_for_z(_BROWN_Z_OUT, 8.0)
    u_mask = loft.u_for_z(_MASK_Z_OUT, 8.0)
    u_win = loft.u_for_z(_WIN_Z_OUT, 8.0)

    def z_u(u):
        return loft.z_of(u, 8.0)

    # Side transition zone u in [0, u_brn]: matches side eave stripe [3.335..3.53] seamlessly
    def side_eave_brn(u):
        return (loft.v_for_y(u, 3.530), loft.v_for_y(u, 3.395))

    def side_eave_wht(u):
        return (loft.v_for_y(u, 3.395), loft.v_for_y(u, 3.375))

    def side_eave_yel(u):
        return (loft.v_for_y(u, 3.375), loft.v_for_y(u, 3.335))

    # Brown U-frame outer pillar u in [u_brn, u_mask]: full height from brow down to white line
    def pillar_brn(u):
        z = z_u(u)
        return (loft.v_for_y(u, _brown_pillar_top_y(z)), loft.v_for_y(u, _brown_bot_y(z)))

    def pillar_wht(u):
        z = z_u(u)
        return (loft.v_for_y(u, _brown_bot_y(z)), loft.v_for_y(u, _white_bot_y(z)))

    def pillar_yel(u):
        z = z_u(u)
        return (loft.v_for_y(u, _white_bot_y(z)), loft.v_for_y(u, _yellow_bot_y(z)))

    # Mask rim beside windscreen u in [u_mask, u_win]
    def mask_full(u):
        z = z_u(u)
        return (loft.v_for_y(u, _mask_top_y(z)), loft.v_for_y(u, _mask_bot_y(z)))

    # Windscreen zone u in [u_win, u_max]
    def mask_above_win(u):
        z = z_u(u)
        _, wt = _win_y_span(z)
        return (loft.v_for_y(u, _mask_top_y(z)), loft.v_for_y(u, wt))

    def win_band(u):
        z = z_u(u)
        wb, wt = _win_y_span(z)
        return (loft.v_for_y(u, wt), loft.v_for_y(u, wb))

    def mask_below_win(u):
        z = z_u(u)
        wb, _ = _win_y_span(z)
        return (loft.v_for_y(u, wb), loft.v_for_y(u, _mask_bot_y(z)))

    # Transverse warm-brown + white + gold bands across the full front face u in [u_mask, u_max]
    def front_brn(u):
        z = z_u(u)
        return (loft.v_for_y(u, _mask_bot_y(z)), loft.v_for_y(u, _brown_bot_y(z)))

    def front_wht(u):
        z = z_u(u)
        return (loft.v_for_y(u, _brown_bot_y(z)), loft.v_for_y(u, _white_bot_y(z)))

    def front_yel(u):
        z = z_u(u)
        return (loft.v_for_y(u, _white_bot_y(z)), loft.v_for_y(u, _yellow_bot_y(z)))

    bands = [
        # Side shoulder continuation behind the orange pillar
        (0.0, u_brn, side_eave_brn, (skin_b, "front_brown")),
        (0.0, u_brn, side_eave_wht, (skin_b, "front_white")),
        (0.0, u_brn, side_eave_yel, (skin_b, "front_yellow")),
        # Wide rounded warm-brown U-frame pillars on left & right cheeks
        (u_brn, u_mask, pillar_brn, (skin_b, "front_brown")),
        (u_brn, u_mask, pillar_wht, (skin_b, "front_white")),
        (u_brn, u_mask, pillar_yel, (skin_b, "front_yellow")),
        # Front dark mask + windscreen + transverse tri-color bands
        (u_mask, u_win, mask_full, (skin_b, "front_mask")),
        (u_win, loft.u_max, mask_above_win, (skin_b, "front_mask")),
        (u_win, loft.u_max, win_band, (glass_b, "cab_glass")),
        (u_win, loft.u_max, mask_below_win, (skin_b, "front_mask")),
        (u_mask, loft.u_max, front_brn, (skin_b, "front_brown")),
        (u_mask, loft.u_max, front_wht, (skin_b, "front_white")),
        (u_mask, loft.u_max, front_yel, (skin_b, "front_yellow")),
    ]

    loft.skin((skin_b, "front_silver"), bands, steps=26, across=9)
    return skin_b, glass_b


def _asymmetric_windscreen_and_door(loft, fit):
    """Subdivide the curved windscreen into the authentic 17000 3-pane layout:
    - Left run-number pane: z in [+0.80, +1.19]
    - Offset emergency door pane: z in [-0.02, +0.69]
    - Wide right driver pane: z in [-1.19, -0.15]
    Plus crisp vertical emergency door seam lines down to the lower bumper lip.
    """
    # Two flush painted dark mullions dividing the 3 panes cleanly along the Loft curvature
    for z0, z1 in ((0.69, 0.80), (-0.15, -0.02)):
        n_y = 14
        col_a, col_b = [], []
        col_ab, col_bb = [], []
        for i in range(n_y + 1):
            t = i / n_y
            # Span slightly beyond glass cutout so zero gap shows at top/bottom
            y0a, y1a = _win_y_span(abs(z0))
            y0b, y1b = _win_y_span(abs(z1))
            ya = (y0a - 0.025) + (y1a - y0a + 0.05) * t
            yb = (y0b - 0.025) + (y1b - y0b + 0.05) * t
            col_a.append(_loft_pt(loft, z0, ya, 0.0045))
            col_b.append(_loft_pt(loft, z1, yb, 0.0045))
            col_ab.append(_loft_pt(loft, z0, ya, -0.012))
            col_bb.append(_loft_pt(loft, z1, yb, -0.012))
        fit.strip("front_mask", col_a, col_b)
        fit.strip("rubber", col_ab, col_a)
        fit.strip("rubber", col_b, col_bb)

    # Outer rubber perimeter gasket around the entire windscreen cutout
    zs = [-_WIN_Z_OUT + 2 * _WIN_Z_OUT * i / 36 for i in range(37)]
    top_pts = [_loft_pt(loft, z, _win_y_span(abs(z))[1], 0.005) for z in zs]
    bot_pts = [_loft_pt(loft, z, _win_y_span(abs(z))[0], 0.005) for z in reversed(zs)]
    fit.tube("rubber", top_pts + bot_pts + [top_pts[0]], 0.014, 8)

    # Two crisp vertical emergency-door panel seams running from windscreen top down to apron lip
    for z_seam in (0.745, -0.085):
        pts = [_loft_pt(loft, z_seam, 1.06 + (3.52 - 1.06) * i / 24, 0.0045) for i in range(25)]
        fit.tube("rubber", pts, 0.0065, 6)

    # Subtle silver door hinge/drain strip along the bottom edge of the emergency door
    pts_b = [_loft_pt(loft, -0.085 + 0.83 * i / 10, 1.065, 0.005) for i in range(11)]
    fit.tube("seam", pts_b, 0.005, 6)


def _curved_lamps(loft, chin, glass):
    """Signature Tokyo Metro 17000 tilted oval retro-modern lamp housings:
    - Positioned at the lower corners of the brown U-frame (|z|=1.145 m, Y=1.745 m)
    - Tilted ~49 deg (outer-upper to inner-lower) matching straight-front and 4a/4b ratios
    - Bright thin silver trim ring around deep matte-black curved-floor housing (zero skin bleed)
    - Outboard large round LED headlamp (r=0.062 m) + inboard smaller round LED headlamp (r=0.047 m)
    - Curved red crescent tail-lamp LED arc hugging the lower rim of the oval housing.
    """
    lights = {}
    zc, yc = 1.145, 1.745
    tilt = 0.86  # ~49.3 deg: steeper outer-upper to inner-lower matching real 4a/4b proportion
    ct, st = cos(tilt), sin(tilt)
    rx, ry = 0.192, 0.150  # oval semi-axes (0.384 m x 0.300 m, ~1.28:1 aspect)

    def oval_pts(scale_a=1.0, scale_b=1.0, n=36):
        pts = []
        a, b = rx * scale_a, ry * scale_b
        for i in range(n):
            th = 2.0 * pi * i / n
            lx, ly = a * cos(th), b * sin(th)
            # Rotate into (z, y): +lx points outer-up (+z, +y)
            dz = lx * ct - ly * st
            dy = lx * st + ly * ct
            pts.append((zc + dz, yc + dy))
        return pts

    outer_zy = oval_pts(1.00, 1.00)
    inner_zy = oval_pts(0.88, 0.87)
    mid_zy = oval_pts(0.46, 0.46)
    trim_zy = oval_pts(1.035, 1.04)

    for s, side in SIDES:
        # Deep black flush oval bezel + Loft-conforming curved bowl floor (prevents convex skin bleed)
        r_back = [_loft_pt(loft, s * z, y, 0.001) for z, y in outer_zy]
        r_front = [_loft_pt(loft, s * z, y, 0.0145) for z, y in outer_zy]
        r_in = [_loft_pt(loft, s * z, y, 0.0085) for z, y in inner_zy]
        r_mid = [_loft_pt(loft, s * z, y, 0.0092) for z, y in mid_zy]
        chin.join("lamp_case", r_back if s > 0 else r_back[::-1], r_front if s > 0 else r_front[::-1])
        chin.join("lamp_case", r_front if s > 0 else r_front[::-1], r_in if s > 0 else r_in[::-1])
        chin.join("lamp_case", r_in if s > 0 else r_in[::-1], r_mid if s > 0 else r_mid[::-1])
        chin.face("lamp_case", r_mid if s > 0 else r_mid[::-1])
        tr = [_loft_pt(loft, s * z, y, 0.0125) for z, y in trim_zy]
        chin.tube("inox", tr + [tr[0]], 0.006, 8)

        # Twin round white LED headlamps (outboard larger upper, inboard slightly smaller lower)
        head_b = Batch()
        pods = [
            (0.056, 0.032, 0.062, 0.25),
            (-0.054, -0.012, 0.047, 0.75),
        ]
        for lx, ly, rad, uv_u in pods:
            pz = zc + lx * ct - ly * st
            py = yc + lx * st + ly * ct
            u, v = _loft_uv_from_zy(loft, s * pz, py)
            nrm = loft.normal(u, v, s)
            c = loft.point(u, v, s) + nrm * 0.010
            axis = tuple(nrm)
            # Chrome outer reflector bezel + recessed bright dish
            chin.lathe("inox", c, axis, [(0, rad), (0.0065, rad), (0.008, rad - 0.006), (0.0025, rad - 0.010)], 28)
            chin.lathe("lamp_reflector", c + nrm * 0.002, axis, [(0, rad - 0.009), (0.002, rad - 0.009)], 26)
            # Glowing circular outer LED ring + central bright projector core
            start_f = len(head_b.faces)
            head_b.lathe(
                "head",
                c + nrm * 0.0045,
                axis,
                [(0, rad * 0.72), (0.003, rad * 0.68), (0.005, rad * 0.42), (0.006, 0.002)],
                24,
            )
            for fi in range(start_f, len(head_b.faces)):
                idx, _ = head_b.attrs[fi]
                head_b.attrs[fi] = (idx, [(uv_u, 0.5) for _ in head_b.faces[fi]])

        # Curved red crescent tail-lamp arc hugging the lower rim inside the oval bezel
        tail_b = Batch()
        n_arc = 18
        arc_out, arc_in = [], []
        for i in range(n_arc + 1):
            # Lower-inner crescent arc in local oval angle
            th = (-162.0 + 136.0 * i / n_arc) * pi / 180.0
            for a_s, b_s, dst in ((0.83, 0.81, arc_out), (0.66, 0.56, arc_in)):
                lx, ly = rx * a_s * cos(th), ry * b_s * sin(th)
                pz = zc + lx * ct - ly * st
                py = yc + lx * st + ly * ct
                dst.append(_loft_pt(loft, s * pz, py, 0.0132))
        tail_b.strip("tail", arc_out if s > 0 else arc_in, arc_in if s > 0 else arc_out)

        # Flush clear smoked lens cover over the oval bezel
        cov = [_loft_pt(loft, s * z, y, 0.0185) for z, y in oval_pts(0.96, 0.95)]
        glass.face("lamp_cover", cov if s > 0 else cov[::-1])
        lights[s] = {"head": head_b, "tail": tail_b}

    return lights


def _signs_and_decal(loft, car):
    """Front 48x32 run-number LED (left pane), 160x32 destination LED (right driver pane),
    and white car number decal on the central warm-brown transverse band.
    """
    for key, node_name, mat in (
        ("runSign", "sign_run_front", "service_id"),
        ("destSign", "sign_dest_front", "destination"),
    ):
        d = car["nose"][key]
        b = Batch()
        u, v = _loft_uv_from_zy(loft, d["z"], d["y"])
        s = 1 if d["z"] >= 0 else -1
        nrm = loft.normal(u, v, s)
        right = UP_V.cross(nrm).normalized()
        up_loc = nrm.cross(right).normalized()
        # Sit cleanly behind the glass plane (lift = -0.016 m) so glass covers it naturally
        c = loft.point(u, v, s) + nrm * (-0.014)
        b.panel("sign_case", c - nrm * 0.003, right, up_loc, d["w"] + 0.032, d["h"] + 0.028)
        b.panel(mat, c, right, up_loc, d["w"], d["h"])
        b.emit(node_name)

    # White car number decal "17105" on the warm-brown transverse band (offset slightly +Z in door bay)
    dec = car["nose"]["decal"]
    fit = Batch()
    u, v = _loft_uv_from_zy(loft, dec["z"], dec["y"])
    s = 1 if dec["z"] >= 0 else -1
    nrm = loft.normal(u, v, s)
    right = UP_V.cross(nrm).normalized()
    up_loc = nrm.cross(right).normalized()
    c = loft.point(u, v, s) + nrm * 0.006
    fit.plate(tuple(c), tuple(right), dec["w"], dec["h"], dec["rect"], up=tuple(up_loc), k="decals")
    return fit


def _wiper(loft):
    """Single diagonal main pantograph/single-arm wiper on the wide right (-Z) driver windscreen."""
    w = Batch()
    # Pivot near lower-right corner of driver pane (-0.84, 2.08), sweeping diagonally up-left to (-0.28, 2.74)
    pz, py = -0.86, 2.08
    tz, ty = -0.44, 2.52
    base = _loft_pt(loft, pz, py, 0.005)
    top_p = _loft_pt(loft, pz, py, 0.034)
    tip = _loft_pt(loft, tz, ty, 0.028)
    w.rod("rubber", base, top_p, 0.018, 14)
    w.rod("frit", top_p, tip, 0.008, 10)
    # Long blade angled along the sweep (~42 deg)
    a = _loft_pt(loft, -0.78, 2.22, 0.021)
    b = _loft_pt(loft, -0.18, 2.76, 0.021)
    w.rod("rubber", a, b, 0.0085, 10)
    w.box("cast", tip.x, tip.y, tip.z, 0.016, 0.022, 0.022, 0.004)
    w.emit("cab_wiper_main", tuple(base))


def _skirt_and_coupler(loft, chin, car):
    """Authentic Tokyo Metro 17000 lower bumper & continuous wrap-around light-silver skirt:
    - Recessed dark charcoal bumper/coupler bay (Y=0.52..1.05 m, |z|<=0.86 m) flanked by
      brushed silver bumper corner cheeks (Y=0.84..1.05 m, |z|=0.86..1.38 m).
    - Full-width continuous light-silver curved skirt (Y=0.24..0.84 m) uninterrupted beneath
      the coupler, with dark 3 cm bottom lip and gracefully swept-back side wings.
    - Shibata tightlock coupler at X=10.470 m (20,470 mm coupling length) with electrical box.
    """
    y_lip = 1.055
    y_chk_bot = 0.845
    y_sk_top = 0.845
    y_sk_mid = 0.495
    y_sk_bot = 0.245
    y_black_bot = 0.215
    z_bay = 0.855
    z_notch = 0.625

    def hull_xz(z, y):
        u = loft.u_for_z(abs(z), 10.0)
        p = loft.point(u, 10.0, 1)
        t_y = max(0.0, (y_lip - y) / (y_lip - y_black_bot))
        # Subtle curved downward tuck matching side_17103a.jpg
        return p.x - 0.018 - 0.068 * (t_y ** 1.35), abs(p.z)

    # 1. Under-lip shadow closure from nose apron (1.055) back into recessed bay
    zs_all = [1.390 * i / 14 for i in range(-14, 15)]
    lip_f = [loft.point(loft.u_for_z(abs(z), 10.0), 10.0, -1 if z < 0 else 1) for z in zs_all]
    lip_b = [(p.x - 0.08, y_lip, p.z * 0.96) for p in lip_f]
    chin.strip("front_silver", lip_b, lip_f)

    # 2. Recessed dark charcoal coupler bay backing wall (Y=0.49..1.055, |z|<=0.90)
    bay_x = hull_xz(0.0, 0.78)[0] - 0.22
    chin.box("graphite", bay_x - 0.06, 0.77, 0.0, 0.14, 0.56, 2 * z_bay + 0.08, 0.01)
    # Recessed dark horizontal bar across the top of the bay
    chin.box("graphite", bay_x + 0.05, 0.98, 0.0, 0.18, 0.13, 2 * z_bay + 0.04, 0.01)

    # 3. Brushed silver corner bumper cheeks (Y=0.845..1.050, |z|=z_bay..1.385)
    zs_chk = [z_bay + (1.385 - z_bay) * i / 8 for i in range(9)]
    for s in BOTH:
        top_f = [(hull_xz(z, y_lip)[0] + 0.008, y_lip - 0.005, s * hull_xz(z, y_lip)[1]) for z in zs_chk]
        bot_f = [(hull_xz(z, y_chk_bot)[0] + 0.006, y_chk_bot, s * hull_xz(z, y_chk_bot)[1]) for z in zs_chk]
        top_b = [(p[0] - 0.05, p[1], p[2] - s * 0.02) for p in top_f]
        bot_b = [(p[0] - 0.05, p[1], p[2] - s * 0.02) for p in bot_f]
        st = len(chin.faces)
        chin.strip("brushed", *( (bot_f, top_f) if s < 0 else (top_f, bot_f) ))
        chin.face_out(st, s)
        chin.strip("graphite", *( (bot_b, bot_f) if s < 0 else (bot_f, bot_b) ))
        # Inner end cap of bumper cheek facing the dark bay
        chin.face("graphite", [bot_f[0], top_f[0], top_b[0], bot_b[0]][::(1 if s > 0 else -1)])

    # 4. Continuous light-silver wrap-around skirt wings (|z|=z_notch..1.380, Y=y_sk_bot..y_sk_top)
    zs_wing = [z_notch + (1.380 - z_notch) * i / 12 for i in range(13)]
    for s in BOTH:
        def yb_wing(z):
            t = max(0.0, (z - 1.05) / (1.380 - 1.05))
            return y_sk_bot + 0.045 * (t ** 1.8)

        r_top = [(hull_xz(z, y_sk_top)[0] - 0.020, y_sk_top, s * hull_xz(z, y_sk_top)[1] * 0.992) for z in zs_wing]
        r_bot = [(hull_xz(z, yb_wing(z))[0] - 0.020, yb_wing(z), s * hull_xz(z, yb_wing(z))[1] * 0.985) for z in zs_wing]
        r_blk = [(p[0] - 0.010, p[1] - 0.032, p[2] * 0.995) for p in r_bot]
        r_top_b = [(p[0] - 0.035, p[1], p[2] - s * 0.015) for p in r_top]
        r_bot_b = [(p[0] - 0.035, p[1], p[2] - s * 0.015) for p in r_bot]

        chin.strip("skirt_silver", *( (r_bot, r_top) if s < 0 else (r_top, r_bot) ))
        chin.strip("graphite", *( (r_blk, r_bot) if s < 0 else (r_bot, r_blk) ))
        chin.strip("graphite", *( (r_top_b, r_bot_b) if s < 0 else (r_bot_b, r_top_b) ))
        chin.strip("skirt_silver", *( (r_top, r_top_b) if s < 0 else (r_top_b, r_top) ))
        # Inner cutout return wall flanking the coupler opening
        chin.face("graphite", [r_bot[0], r_top[0], r_top_b[0], r_bot_b[0]][::(1 if s > 0 else -1)])

        # Swept-back side return wing matching side_17103a.jpg (graceful diagonal snowplow sweep back to X=9.36)
        xe, ze = r_top[-1][0], abs(r_top[-1][2])
        xb, yb_end = r_bot[-1][0], r_bot[-1][1]
        wing_poly = [
            (xb, yb_end),
            (xb - 0.20, yb_end + 0.08),
            (xe - 0.72, y_sk_top),
            (xe, y_sk_top),
        ]
        chin.solid(
            "skirt_silver",
            *[[(x, y, s * (ze - t)) for x, y in wing_poly] for t in ((0.0, 0.030) if s > 0 else (0.030, 0.0))],
        )

    # 5. Full continuous central light-silver lower skirt beam beneath the coupler (|z|<=z_notch)
    zs_mid = [z_notch * i / 10 for i in range(-10, 11)]
    m_top = [(hull_xz(z, y_sk_mid)[0] - 0.020, y_sk_mid, (-1 if z < 0 else 1) * hull_xz(z, y_sk_mid)[1] * 0.99) for z in zs_mid]
    m_bot = [(hull_xz(z, y_sk_bot)[0] - 0.020, y_sk_bot, (-1 if z < 0 else 1) * hull_xz(z, y_sk_bot)[1] * 0.985) for z in zs_mid]
    m_blk = [(p[0] - 0.010, p[1] - 0.032, p[2] * 0.995) for p in m_bot]
    m_top_b = [(p[0] - 0.040, p[1], p[2]) for p in m_top]
    m_bot_b = [(p[0] - 0.040, p[1], p[2]) for p in m_bot]
    chin.strip("skirt_silver", m_top, m_bot)
    chin.strip("graphite", m_bot, m_blk)
    chin.strip("graphite", m_bot_b, m_top_b)
    chin.strip("skirt_silver", m_top_b, m_top)

    # 6. Coupler bay equipment: twin air hoses + central Shibata tightlock coupler + electrical box
    for s in BOTH:
        chin.box("cast", bay_x + 0.06, 0.72, s * 0.44, 0.14, 0.24, 0.14, 0.012)
        chin.tube(
            "rubber",
            [(bay_x + 0.08, 0.88, s * 0.28), (bay_x + 0.15, 0.68, s * 0.30), (bay_x + 0.10, 0.54, s * 0.22)],
            0.014,
            8,
        )

    c = car["nose"]["coupler"]
    cx, cy = c["face"], c["y"]  # X=10.470 m, Y=0.76 m
    chin.rod("cast", (cx - 0.68, cy, 0.0), (cx - 0.16, cy, 0.0), 0.075, 24)
    chin.box("alloy", cx - 0.14, cy + 0.01, 0.0, 0.22, 0.28, 0.28, 0.025, 4)
    # Electrical coupler box hanging below the Shibata head
    chin.box("cast", cx - 0.18, cy - 0.18, 0.0, 0.18, 0.13, 0.22, 0.018, 3)
    for dz in (-0.06, 0.0, 0.06):
        chin.rod("inox", (cx - 0.09, cy - 0.18, dz), (cx - 0.07, cy - 0.18, dz), 0.011, 10)
    # Metallic coupler face + guide cone + socket
    face = [(-0.14, 0.15), (-0.10, 0.18), (0.10, 0.18), (0.14, 0.15), (0.14, -0.15), (-0.14, -0.15)]
    chin.solid("alloy", *[[(u, cy + b, a) for a, b in face] for u in (cx - 0.036, cx - 0.006)])
    chin.lathe("cast", (cx - 0.010, cy, 0.055), (1, 0, 0), [(0, 0.068), (0.015, 0.060), (0.030, 0.035), (0.004, 0.022)], 24)
    chin.lathe("rubber", (cx - 0.006, cy, -0.065), (1, 0, 0), [(0, 0.045), (0.002, 0.045)], 20)


def _central_hvac(car):
    """Single central rooftop centralized HVAC unit (measured on 17103a/17303:
    length 5.20 m centered at X=0, width 1.82 m, roof base 3.59 m to top 4.022 m).
    """
    m = Batch()
    x0, x1 = -2.60, 2.60
    half_w = 0.91
    y0, y1 = 3.59, 4.022
    # Main chamfered/rounded stainless-silver shell
    sec = [
        (y0, half_w),
        (y1 - 0.10, half_w - 0.02),
        (y1 - 0.02, half_w - 0.12),
        (y1, half_w - 0.24),
        (y1, -(half_w - 0.24)),
        (y1 - 0.02, -(half_w - 0.12)),
        (y1 - 0.10, -(half_w - 0.02)),
        (y0, -half_w),
    ]
    m.prism("hvac", sec, x0 + 0.24, x1 - 0.24)
    # Tapered end fairings
    for d in BOTH:
        xe = d * 2.60
        xi = d * 2.36
        ring_i = [(xi, y, z) for y, z in sec]
        ring_e = [(xe, y0 + (y - y0) * 0.72, z * 0.86) for y, z in sec]
        m.solid("hvac", *( (ring_e, ring_i) if d < 0 else (ring_i, ring_e) ))
    # Side intake grille strips + central inspection louvers matching 17103a/17303
    for s in BOTH:
        for gx in (-1.35, 1.35):
            m.box("graphite", gx, y0 + 0.20, s * (half_w - 0.008), 1.32, 0.16, 0.014, 0.004)
            for k in range(11):
                m.box("alloy", gx - 0.56 + k * 0.112, y0 + 0.20, s * (half_w + 0.002), 0.045, 0.11, 0.008, 0.002)
        m.box("seam", 0.0, y0 + 0.20, s * (half_w - 0.006), 0.96, 0.18, 0.010, 0.003)
    # Top fan grilles (two circular exhaust covers)
    for fx in (-1.15, 1.15):
        m.rod("graphite", (fx, y1 - 0.005, 0.0), (fx, y1 + 0.004, 0.0), 0.42, 32)
        for ring_r in (0.14, 0.26, 0.37):
            m.tube(
                "alloy",
                [(fx + ring_r * cos(2 * pi * i / 24), y1 + 0.006, ring_r * sin(2 * pi * i / 24)) for i in range(25)],
                0.007,
                6,
            )
    m.emit("hvac_central")


def body_extra(car, m, windows):
    """Wrap the upper warm-brown eave stripe smoothly onto the roof shoulder (y=3.42..3.53 m)
    strictly within the 1.475 m raw body half-width (1.400 m after inset=0.075) so width stays exact.
    """
    x0 = car["body"]["rear"]
    x1 = car["body"]["front"]
    # Follow eave points from (3.42, 1.4748) up to (3.52, 1.4158)
    pts_base = [(3.420, 1.4748), (3.470, 1.4608), (3.520, 1.4158)]
    for s in BOTH:
        row0 = [(x0, y, s * z) for y, z in pts_base]
        row1 = [(x1, y, s * z) for y, z in pts_base]
        m.strip("stripe_brown", row0 if s > 0 else row1, row1 if s > 0 else row0)


def build(car):
    with plain():
        _central_hvac(car)
        if car.get("nose"):
            loft = Nose17000()
            skin_b, glass_b = _build_skin(loft)
            chin = Batch()
            _asymmetric_windscreen_and_door(loft, chin)
            lights = _curved_lamps(loft, chin, glass_b)
            _skirt_and_coupler(loft, chin, car)
            fit = _signs_and_decal(loft, car)
            _wiper(loft)

            loft.emit(skin_b, "cab_front_assembly")
            chin.emit("cab_chin")
            glass_b.emit("cab_windscreen")
            fit.emit("cab_front_fittings")
            for s, side in SIDES:
                lights[s]["head"].emit("light_head_" + side)
                lights[s]["tail"].emit("light_tail_" + side)

            # Standard shared driving cab interior, narrowed by body.inset for 2.80 m width
            import cab
            with inset(car["body"].get("inset")):
                cab.build(car)
