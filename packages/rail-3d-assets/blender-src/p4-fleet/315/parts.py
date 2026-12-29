"""JR Central 315 series (set C6, 8-car 0-series, Chuo Main Line):
- Compound-curved warm pearl-white FRP nose built on common/section_loft.Loft (zero edits to common/)
- Lower metallic silver apron with central coupler recess & rounded-top gangway folding step plate
- Two separated glossy black upper face zones (wide stadium LED header + 3-pane windscreen)
- Iconic 3-band JR Central front orange stripes (wide + 2 thin pinstripes)
- Horizontal pill/stadium black lamp housings: outboard circular white LED headlight + inboard crimson LED tail matrix
- Light cool-grey wrap-around skirt with continuous lower bar below Shibata coupler
- Curved orange leading-edge side band transition ahead of crew door
- Twin streamlined C-AU714 roof HVAC units + central roof shroud + C-DT69/C-TR257 bogies + cab desk

NO JR logos, company badges, or commercial advertisements anywhere.
"""
import bogie_315
import cab_315
from kit import BOTH, SIDES, UP, Batch, V, cos, pi, plain, rounded, sin
from section_loft import Loft

UP_V = V(UP)


def _build_stations():
    """Symmetric cross-sections (x, [(half_width, height), ...]) from crown (v=0) to sill/keel (v=11).

    Matches body.py side wall at x=9.220 (crown 3.63, eave 3.38, width 2.95, lower tumblehome below 1.88).
    u=0,1 lock flat side tangent across the 200 mm white FRP cheek; u=5,6 lock dx/dz == 0 across z=0.
    """
    ys = [3.630, 3.608, 3.550, 3.495, 3.380, 2.950, 2.400, 1.880, 1.550, 1.315, 0.950, 0.950]
    s0 = [
        (0.000, ys[0]), (0.620, ys[1]), (1.220, ys[2]), (1.405, ys[3]),
        (1.470, ys[4]), (1.470, ys[5]), (1.470, ys[6]), (1.470, ys[7]),
        (1.462, ys[8]), (1.452, ys[9]), (1.425, ys[10]), (0.000, ys[11]),
    ]

    def scaled(x, roof_s, side_s, low_s):
        out = []
        for idx, (z, y) in enumerate(s0):
            if idx == 0 or idx == 11:
                out.append((0.0, y))
            elif idx <= 3:
                out.append((z * roof_s, y))
            elif idx <= 7:
                out.append((z * side_s, y))
            else:
                out.append((z * low_s, y))
        return (x, out)

    return [
        (9.220, s0),                         # u=0 body seam
        (9.420, s0),                         # u=1 flat white FRP side cheek lock
        scaled(9.615, 0.92, 0.972, 0.968),   # u=2 sweeping front shoulder
        scaled(9.760, 0.76, 0.860, 0.860),   # u=3 generous rounded vertical corner pillar
        scaled(9.834, 0.50, 0.590, 0.590),   # u=4 gently bowed front face
        scaled(9.855, 0.24, 0.285, 0.285),   # u=5 flat center tangent lock (dx/dz = 0)
        scaled(9.855, 0.00, 0.000, 0.000),   # u=6 centerline closure (z=0)
    ]


def _rake_dx(y):
    """Smooth vertical rake & subtle lower belly matching front_c6.jpg & quarter_kuha314.jpg.

    Peak belly at y=1.60 m gives dx=+0.015 -> max X=9.8700 m -> body length 19.6700 m (MLIT exact).
    """
    if y >= 1.60:
        t = min(1.0, (y - 1.60) / (3.63 - 1.60))
        return 0.015 - 0.072 * (t ** 1.35) - 0.128 * (t ** 4.4)
    t = min(1.0, (1.60 - y) / (1.60 - 0.95))
    return 0.015 - 0.028 * (t ** 1.7)


class Nose315(Loft):
    """Compound-curved JR Central 315 series white FRP nose built on common/section_loft.Loft."""

    def __init__(self):
        super().__init__(_build_stations())

    def point(self, u, v, side=1):
        p = super().point(u, v, side)
        t = max(0.0, min(1.0, (p.x - 9.400) / 0.455))
        w = t * t * (3.0 - 2.0 * t)
        return V((p.x + _rake_dx(p.y) * w, p.y, p.z))

    def normal(self, u, v, side=1):
        p = self.point(u, v, side)
        if abs(p.z) < 0.002 or u >= self.u_max - 1e-4:
            dv = self.point(u, min(self.v_max, v + 0.006), 1) - self.point(u, max(0.0, v - 0.006), 1)
            n = V((-dv.y, dv.x, 0.0)).normalized()
            return n if n.x >= 0 else -n
        return super().normal(u, v, side)

    def z_of(self, u, v_ref=6.0):
        return self.point(u, v_ref, 1).z

    def u_for_z(self, z_target, v_ref=6.0, lo=0.0, hi=None):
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


def _loft_uv(loft, z, y):
    u = loft.u_for_z(abs(z), 6.0)
    v = loft.v_for_y(u, y, 0.0, 10.0)
    return u, v


def _loft_pt(loft, z, y, lift=0.0):
    s = 1 if z >= 0 else -1
    u, v = _loft_uv(loft, z, y)
    return loft.point(u, v, s) + loft.normal(u, v, s) * lift


def _pill_span(z, z_outer, r_z, y_bot, y_top, r_y):
    """Rounded stadium/rectangle [y_lo, y_hi] for z in [0, z_outer]."""
    z_flat = z_outer - r_z
    if z <= z_flat:
        return y_bot, y_top
    t = min(1.0, (z - z_flat) / max(1e-6, r_z))
    dy = r_y * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)
    lo = y_bot + dy
    hi = y_top - dy
    if lo > hi:
        mid = 0.5 * (y_bot + y_top)
        return mid, mid
    return lo, hi


def _build_skin(loft):
    """Build smooth painted white FRP nose with separate black LED bezel, 3-pane windscreen,
    3 horizontal JR Central orange stripes, lower metallic silver apron, and coupler cutout.
    """
    skin_b = Batch()
    glass_b = Batch()

    u_wblk = loft.u_for_z(1.385, 6.0)
    u_org = loft.u_for_z(1.372, 6.0)
    u_wout = loft.u_for_z(1.310, 6.0)
    u_led = loft.u_for_z(1.315, 6.0)
    u_win = loft.u_for_z(0.415, 6.0)
    u_cut = loft.u_for_z(0.420, 6.0)
    u_gwin = loft.u_for_z(0.265, 6.0)

    def z_u(u):
        return loft.z_of(u, 6.0)

    def led_bezel(u):
        lo, hi = _pill_span(z_u(u), 1.315, 0.115, 3.235, 3.545, 0.115)
        return (loft.v_for_y(u, hi), loft.v_for_y(u, lo))

    def win_blk_full(u):
        lo, hi = _pill_span(z_u(u), 1.385, 0.105, 2.005, 3.145, 0.105)
        return (loft.v_for_y(u, hi), loft.v_for_y(u, lo))

    def win_glass_span(z):
        lo, hi = _pill_span(z, 1.310, 0.085, 2.075, 3.070, 0.085)
        if z < 0.495:
            t = min(1.0, (0.495 - z) / 0.080)
            dy = 0.075 * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)
            lo = min(hi, lo + dy)
            hi = max(lo, hi - dy)
        return lo, hi

    def win_blk_top(u):
        z = z_u(u)
        _, bhi = _pill_span(z, 1.385, 0.105, 2.005, 3.145, 0.105)
        _, ghi = win_glass_span(z)
        return (loft.v_for_y(u, bhi), loft.v_for_y(u, min(bhi, ghi)))

    def win_glass(u):
        glo, ghi = win_glass_span(z_u(u))
        return (loft.v_for_y(u, ghi), loft.v_for_y(u, glo))

    def win_blk_bot(u):
        z = z_u(u)
        blo, _ = _pill_span(z, 1.385, 0.105, 2.005, 3.145, 0.105)
        glo, _ = win_glass_span(z)
        return (loft.v_for_y(u, max(blo, glo)), loft.v_for_y(u, blo))

    def gwin_top(u):
        return (loft.v_for_y(u, 3.145), loft.v_for_y(u, 3.055))

    def gwin_glass(u):
        lo, hi = _pill_span(z_u(u), 0.265, 0.055, 2.090, 3.055, 0.055)
        return (loft.v_for_y(u, hi), loft.v_for_y(u, lo))

    def gwin_bot(u):
        lo, _ = _pill_span(z_u(u), 0.265, 0.055, 2.090, 3.055, 0.055)
        return (loft.v_for_y(u, lo), loft.v_for_y(u, 2.005))

    def org_wide(u):
        z = z_u(u)
        # Subtle clean corner taper on outer curved cheeks (front_c6.jpg)
        t = max(0.0, min(1.0, (z - 1.24) / 0.132))
        y1 = 1.922 - 0.014 * (t ** 1.6)
        y0 = 1.772 + 0.022 * (t ** 1.6)
        return (loft.v_for_y(u, y1), loft.v_for_y(u, y0))

    def org_mid(u):
        z = z_u(u)
        t = max(0.0, min(1.0, (z - 1.24) / 0.132))
        y1 = 1.744 - 0.004 * t
        y0 = 1.696 + 0.008 * t
        return (loft.v_for_y(u, y1), loft.v_for_y(u, y0))

    def org_bot(u):
        z = z_u(u)
        t = max(0.0, min(1.0, (z - 1.24) / 0.132))
        y1 = 1.658 - 0.003 * t
        y0 = 1.628 + 0.006 * t
        return (loft.v_for_y(u, y1), loft.v_for_y(u, y0))

    def lower_silver_full(u):
        return (loft.v_for_y(u, 1.225), float(loft.v_max))

    def lower_silver_above_cut(u):
        # Smooth rounded upper corner of central coupler cutout (y=1.078 at center)
        z = z_u(u)
        t = max(0.0, min(1.0, (z - 0.34) / 0.08))
        y_cut = 1.078 - 0.128 * (t ** 2.2)
        return (loft.v_for_y(u, 1.225), loft.v_for_y(u, max(0.950, y_cut)))

    def coupler_hole(u):
        z = z_u(u)
        t = max(0.0, min(1.0, (z - 0.34) / 0.08))
        y_cut = 1.078 - 0.128 * (t ** 2.2)
        return (loft.v_for_y(u, max(0.950, y_cut)), float(loft.v_max))

    bands = [
        # Upper black LED header (separate stadium panel with crisp white bridge below)
        (u_led, loft.u_max, led_bezel, (skin_b, "front_black")),
        # Windscreen glossy black band & 3 glazed openings
        (u_wblk, u_wout, win_blk_full, (skin_b, "front_black")),
        (u_wout, u_win, win_blk_top, (skin_b, "front_black")),
        (u_wout, u_win, win_glass, (glass_b, "cab_glass")),
        (u_wout, u_win, win_blk_bot, (skin_b, "front_black")),
        (u_win, u_gwin, win_blk_full, (skin_b, "front_black")),
        (u_gwin, loft.u_max, gwin_top, (skin_b, "front_black")),
        (u_gwin, loft.u_max, gwin_glass, (glass_b, "cab_glass")),
        (u_gwin, loft.u_max, gwin_bot, (skin_b, "front_black")),
        # 3 horizontal JR Central orange stripes
        (u_org, loft.u_max, org_wide, (skin_b, "front_orange")),
        (u_org, loft.u_max, org_mid, (skin_b, "front_orange")),
        (u_org, loft.u_max, org_bot, (skin_b, "front_orange")),
        # Lower metallic silver chin apron + central coupler recess cutout
        (0.0, u_cut, lower_silver_full, (skin_b, "front_silver")),
        (u_cut, loft.u_max, lower_silver_above_cut, (skin_b, "front_silver")),
        (u_cut, loft.u_max, coupler_hole, None),
    ]

    loft.skin((skin_b, "front_white"), bands, steps=26, across=10)
    return skin_b, glass_b


def _add_gangway_and_seams(loft, fit):
    """Gangway door hairline perimeter seam, rounded-top folding bridge/step plate, handles, and window gaskets."""
    # Gangway door fine hairline perimeter seam (|z| = 0.35 m, y = 1.20 .. 3.11 m)
    door_pts = (
        [_loft_pt(loft, -0.35 + 0.70 * i / 10, 3.110, 0.002) for i in range(11)]
        + [_loft_pt(loft, 0.35, 3.110 - 1.910 * i / 14, 0.002) for i in range(1, 15)]
        + [_loft_pt(loft, 0.35 - 0.70 * i / 10, 1.200, 0.002) for i in range(1, 11)]
        + [_loft_pt(loft, -0.35, 1.200 + 1.910 * i / 14, 0.002) for i in range(1, 15)]
    )
    fit.tube("rubber", door_pts, 0.0048, 8)

    # Gangway door window gasket
    gw = (
        [_loft_pt(loft, -0.22 + 0.44 * i / 8, 3.055, 0.003) for i in range(9)]
        + [_loft_pt(loft, 0.265, 3.000 - 0.855 * i / 8, 0.003) for i in range(9)]
        + [_loft_pt(loft, 0.22 - 0.44 * i / 8, 2.090, 0.003) for i in range(9)]
        + [_loft_pt(loft, -0.265, 2.145 + 0.855 * i / 8, 0.003) for i in range(9)]
    )
    gw.append(gw[0])
    fit.tube("rubber", gw, 0.0095, 8)

    # Signature JR Central 315 rounded-top white folding bridge/step plate (渡り板) sitting proud of seam
    plate_zy = []
    w_half, y0, y1, rad = 0.310, 1.215, 1.455, 0.085
    plate_zy.append((-w_half, y0))
    for i in range(7):
        th = pi - (pi / 2) * i / 6
        plate_zy.append((-(w_half - rad) + rad * cos(th), (y1 - rad) + rad * sin(th)))
    for i in range(7):
        th = (pi / 2) * (1.0 - i / 6)
        plate_zy.append(((w_half - rad) + rad * cos(th), (y1 - rad) + rad * sin(th)))
    plate_zy.append((w_half, y0))

    p_back = [_loft_pt(loft, z, y, 0.002) for z, y in plate_zy]
    p_front = [_loft_pt(loft, z, y, 0.017) for z, y in plate_zy]
    fit.join("front_white", p_back, p_front)
    fit.face("front_white", p_front)
    fit.tube("seam", p_front + [p_front[0]], 0.0026, 6)

    # 3 metallic bottom hinge clasps + subtle recessed latch slot on folding plate (matches Crops 1, 2, 3)
    for hz in (-0.23, 0.0, 0.23):
        hp = _loft_pt(loft, hz, y0 + 0.014, 0.022)
        fit.box("inox", hp.x, hp.y, hp.z, 0.026, 0.044, 0.052, 0.006, 2)
        fit.rod("cast", (hp.x + 0.004, hp.y, hp.z - 0.032), (hp.x + 0.004, hp.y, hp.z + 0.032), 0.007, 10)
    gp = _loft_pt(loft, 0.0, y1 - 0.028, 0.018)
    fit.box("seam", gp.x, gp.y, gp.z, 0.006, 0.014, 0.110, 0.003)

    # Subtle vertical panel joint line at x=9.220 between white FRP nose and stainless body side
    for s in BOTH:
        seam_pts = [loft.point(0.0, i * 10.0 / 16, s) + loft.normal(0.0, i * 10.0 / 16, s) * 0.0015 for i in range(17)]
        fit.tube("seam", seam_pts, 0.0026, 6)


def _curved_lamps(loft, chin, glass):
    """Horizontal pill/stadium black lamp housings (|z|=0.740..1.162, y=1.594..1.802):
    - Top edge bites ~28 mm into bottom of wide orange band; straddles both thin orange stripes
    - OUTBOARD: bright circular white LED projector headlight + small outer secondary LED pod
    - INBOARD: horizontal rounded-rectangle crimson LED tail lamp matrix (dark ruby unlit, vivid crimson lit)
    """
    lights = {}
    zc, yc = 0.951, 1.698
    hw, hh = 0.211, 0.104  # width 0.422 m, height 0.208 m

    def stadium_pts(scale_w=1.0, scale_h=1.0, n_arc=14):
        w = hw * scale_w
        h = hh * scale_h
        r = min(h, w * 0.96)
        flat = max(0.0, w - r)
        pts = []
        for i in range(n_arc + 1):
            th = -pi / 2 + pi * i / n_arc
            pts.append((zc + flat + r * cos(th), yc + r * sin(th)))
        for i in range(n_arc + 1):
            th = pi / 2 + pi * i / n_arc
            pts.append((zc - flat + r * cos(th), yc + r * sin(th)))
        return pts

    outer_zy = stadium_pts(1.0, 1.0)
    inner_zy = stadium_pts(0.92, 0.87)
    cover_zy = stadium_pts(0.96, 0.93)

    for s, side in SIDES:
        ring_b = [_loft_pt(loft, s * z, y, 0.001) for z, y in outer_zy]
        ring_f = [_loft_pt(loft, s * z, y, 0.008) for z, y in outer_zy]
        ring_in = [_loft_pt(loft, s * z, y, 0.003) for z, y in inner_zy]
        chin.join("lamp_case", ring_b if s > 0 else ring_b[::-1], ring_f if s > 0 else ring_f[::-1])
        chin.join("lamp_case", ring_f if s > 0 else ring_f[::-1], ring_in if s > 0 else ring_in[::-1])
        chin.face("lamp_case", ring_in if s > 0 else ring_in[::-1])

        # OUTBOARD: Circular LED headlight projector + outer chrome ring + small outer accent ring
        head_b = Batch()
        u_h, v_h = _loft_uv(loft, s * 1.036, yc)
        nrm_h = loft.normal(u_h, v_h, s)
        c_h = loft.point(u_h, v_h, s) + nrm_h * 0.004
        axis_h = tuple(nrm_h)
        r_main = 0.056
        chin.lathe("inox", c_h, axis_h, [(0, r_main), (0.005, r_main), (0.006, r_main - 0.007), (0.002, r_main - 0.009)], 28)
        chin.lathe("lamp_reflector", c_h + nrm_h * 0.001, axis_h, [(0, r_main - 0.008), (0.002, r_main - 0.008)], 24)
        st = len(head_b.faces)
        head_b.lathe("head", c_h + nrm_h * 0.0025, axis_h, [
            (0.0, r_main - 0.011),
            (0.003, (r_main - 0.011) * 0.86),
            (0.005, (r_main - 0.011) * 0.45),
        ], 24)
        for fi in range(st, len(head_b.faces)):
            idx, _ = head_b.attrs[fi]
            head_b.attrs[fi] = (idx, [(0.5, 0.5) for _ in head_b.faces[fi]])

        u_a, v_a = _loft_uv(loft, s * 1.114, yc + 0.010)
        nrm_a = loft.normal(u_a, v_a, s)
        c_a = loft.point(u_a, v_a, s) + nrm_a * 0.004
        chin.lathe("inox", c_a, tuple(nrm_a), [(0, 0.019), (0.005, 0.019), (0.0055, 0.014)], 18)
        st2 = len(head_b.faces)
        head_b.lathe("head", c_a + nrm_a * 0.002, tuple(nrm_a), [(0, 0.013), (0.003, 0.008)], 16)
        for fi in range(st2, len(head_b.faces)):
            idx, _ = head_b.attrs[fi]
            head_b.attrs[fi] = (idx, [(0.5, 0.5) for _ in head_b.faces[fi]])

        # INBOARD: Horizontal rounded-rectangle crimson LED tail lamp matrix (|z|=0.775..0.958, y=1.652..1.744)
        tail_b = Batch()
        tz0, tz1 = 0.775, 0.958
        ty0, ty1 = 1.652, 1.744
        tr = 0.036
        t_zy = []
        for i in range(9):
            th = -pi / 2 + pi * i / 8
            t_zy.append(((tz1 - tr) + tr * cos(th), 0.5 * (ty0 + ty1) + (0.5 * (ty1 - ty0)) * sin(th)))
        for i in range(9):
            th = pi / 2 + pi * i / 8
            t_zy.append(((tz0 + tr) + tr * cos(th), 0.5 * (ty0 + ty1) + (0.5 * (ty1 - ty0)) * sin(th)))
        t_back = [_loft_pt(loft, s * z, y, 0.0035) for z, y in t_zy]
        t_front = [_loft_pt(loft, s * z, y, 0.0080) for z, y in t_zy]
        tail_b.join("tail", t_back if s > 0 else t_back[::-1], t_front if s > 0 else t_front[::-1])
        tail_b.face("tail", t_front if s > 0 else t_front[::-1])
        # Subtle dark matrix grid bars across tail lens (reads as LED array in close-ups)
        for gy in (1.682, 1.714):
            gp0 = _loft_pt(loft, s * (tz0 + 0.015), gy, 0.0086)
            gp1 = _loft_pt(loft, s * (tz1 - 0.015), gy, 0.0086)
            chin.rod("lamp_case", gp0, gp1, 0.0022, 6)

        cov = [_loft_pt(loft, s * z, y, 0.0105) for z, y in cover_zy]
        glass.face("lamp_cover", cov if s > 0 else cov[::-1])

        lights[s] = {"head": head_b, "tail": tail_b}
    return lights


def _signs(loft, car):
    """Upper black stadium LED signs: frontType (+Z viewer-left) and frontDest (-Z viewer-right)."""
    for key, node_name, mat in (
        ("typeSign", "sign_type_front", "front_type"),
        ("destSign", "sign_dest_front", "destination"),
    ):
        d = car["nose"][key]
        b = Batch()
        u, v = _loft_uv(loft, d["z"], d["y"])
        s = 1 if d["z"] >= 0 else -1
        nrm = loft.normal(u, v, s)
        right = UP_V.cross(nrm).normalized()
        up_loc = nrm.cross(right).normalized()
        c = loft.point(u, v, s) + nrm * d.get("lift", 0.005)
        b.panel("sign_case", c + nrm * 0.001, right, up_loc, d["w"] + 0.028, d["h"] + 0.028)
        b.panel(mat, c + nrm * 0.0045, right, up_loc, d["w"], d["h"])
        b.emit(node_name)


def _wipers(loft, car):
    for item in car["nose"]["wipers"]:
        w = Batch()
        pz, py = item["pivot"]
        tz, ty = item["tip"]
        base = _loft_pt(loft, pz, py, 0.004)
        top_p = _loft_pt(loft, pz, py, 0.032)
        tip = _loft_pt(loft, tz, ty, 0.028)
        w.rod("rubber", base, top_p, 0.015, 12)
        w.rod("frit", top_p, tip, 0.0070, 10)
        if item.get("twin"):
            p2 = _loft_pt(loft, pz + item["twin"], py - 0.004, 0.028)
            w.rod("frit", p2, tip, 0.0050, 8)
        bl = item["blade"]
        a = _loft_pt(loft, tz + bl[0] * 0.5, ty - bl[1] * 0.5, 0.020)
        b = _loft_pt(loft, tz - bl[0] * 0.5, ty + bl[1] * 0.5, 0.020)
        w.rod("rubber", a, b, 0.0080, 10)
        w.box("cast", tip.x, tip.y, tip.z, 0.014, 0.018, 0.018, 0.004)
        w.emit("cab_wiper_" + item["name"], tuple(base))


def _windscreen_decals(loft, car):
    fit = Batch()
    for d in car["nose"].get("decals", []):
        u, v = _loft_uv(loft, d["z"], d["y"])
        s = 1 if d["z"] >= 0 else -1
        nrm = loft.normal(u, v, s)
        right = UP_V.cross(nrm).normalized()
        up_loc = nrm.cross(right).normalized()
        c = loft.point(u, v, s) + nrm * 0.006
        fit.plate(tuple(c), tuple(right), d["w"], d["h"], d["rect"], up=tuple(up_loc), k="decals")
    return fit


def _skirt_and_coupler(loft, chin, car):
    """Light cool-grey wrap-around skirt (front_c6.jpg & quarter_kuha314.jpg):
    - Chamfered upward outer bottom corners
    - Deep central coupler opening with continuous solid horizontal lower bar beneath coupler
    - Twin dark recessed slots in upper outer skirt flanks
    - Shibata tightlock coupler (face at x=10.050 m) with electrical coupler box & twin hoses
    """
    k = car["nose"]["skirt"]
    y0_base, y1 = k["y0"], k["y1"]  # 0.24 .. 0.875
    nhw = k["notchHalfW"]            # 0.49
    bar_top = k.get("barTop", 0.390)

    def y_bot_at(z):
        az = abs(z)
        if az <= 1.04:
            return y0_base
        t = min(1.0, (az - 1.04) / (1.425 - 1.04))
        return y0_base + 0.135 * (t ** 1.35)

    def skirt_xz(z, y):
        u = loft.u_for_z(abs(z), 10.0)
        p = loft.point(u, 10.0, 1)
        t_y = (y1 - y) / max(1e-6, y1 - y0_base)
        return p.x - 0.018 - 0.048 * (t_y ** 1.25), abs(p.z)

    # Dark recessed shadow channel between nose bottom (y=0.950) and skirt top (y=0.875)
    zs_all = [1.425 * i / 16 for i in range(-16, 17)]
    gap_top = [(skirt_xz(z, y1)[0] - 0.040, 0.952, (-1 if z < 0 else 1) * skirt_xz(z, y1)[1] * 0.985) for z in zs_all]
    gap_bot = [(skirt_xz(z, y1)[0] - 0.040, y1 - 0.008, (-1 if z < 0 else 1) * skirt_xz(z, y1)[1] * 0.985) for z in zs_all]
    chin.strip("graphite", gap_bot, gap_top)

    # Outer skirt wings flanking the central coupler recess
    zs_out = [nhw + (1.425 - nhw) * i / 12 for i in range(13)]
    for s in BOTH:
        yb_row = [y_bot_at(z) for z in zs_out]
        r_bot = [(skirt_xz(z, yb)[0], yb, s * skirt_xz(z, yb)[1]) for z, yb in zip(zs_out, yb_row)]
        r_top = [(skirt_xz(z, y1)[0], y1, s * skirt_xz(z, y1)[1]) for z in zs_out]
        r_bot_b = [(p[0] - 0.030, p[1], p[2] - s * 0.014) for p in r_bot]
        r_top_b = [(p[0] - 0.030, p[1], p[2] - s * 0.014) for p in r_top]
        chin.strip("front_skirt", *((r_bot, r_top) if s < 0 else (r_top, r_bot)))
        chin.strip("graphite", *((r_top_b, r_bot_b) if s < 0 else (r_bot_b, r_top_b)))
        chin.strip("front_skirt", *((r_top, r_top_b) if s < 0 else (r_top_b, r_top)))
        chin.strip("front_skirt", *((r_bot_b, r_bot) if s < 0 else (r_bot, r_bot_b)))
        # Inner vertical jambs of central coupler opening
        chin.strip(
            "front_skirt",
            [(r_bot[0][0], yb_row[0], s * nhw), (r_top[0][0], y1, s * nhw)][::(1 if s > 0 else -1)],
            [(r_bot_b[0][0], yb_row[0], s * nhw), (r_top_b[0][0], y1, s * nhw)][::(1 if s > 0 else -1)],
        )
        # Swept-back side return wing toward front bogie
        xe, ze = skirt_xz(1.425, y1)
        xb, _ = skirt_xz(1.425, yb_row[-1])
        wing = [(xb, yb_row[-1]), (xb - 0.50, yb_row[-1] + 0.08), (xe - 0.62, y1), (xe, y1)]
        chin.solid("front_skirt", *[[(x, y, s * (ze - t)) for x, y in wing] for t in ((0.0, 0.028) if s > 0 else (0.028, 0.0))])
        # Twin subtle dark oval vent slots tucked tightly beneath top skirt lip (front_c6.jpg)
        for sz in (nhw + 0.30, nhw + 0.43):
            sx, _ = skirt_xz(sz, y1 - 0.055)
            chin.box("graphite", sx + 0.002, y1 - 0.055, s * sz, 0.010, 0.030, 0.052, 0.012, 3)

    # Continuous solid light-grey lower chin bar spanning beneath the coupler opening
    zs_mid = [nhw * i / 8 for i in range(-8, 9)]
    mb = [(skirt_xz(z, y0_base)[0] - 0.012, y0_base, (-1 if z < 0 else 1) * skirt_xz(z, y0_base)[1]) for z in zs_mid]
    mt = [(skirt_xz(z, bar_top)[0] - 0.012, bar_top, (-1 if z < 0 else 1) * skirt_xz(z, bar_top)[1]) for z in zs_mid]
    chin.strip("front_skirt", mt, mb)
    mbb = [(p[0] - 0.030, p[1], p[2]) for p in mb]
    mtb = [(p[0] - 0.030, p[1], p[2]) for p in mt]
    chin.strip("graphite", mbb, mtb)
    chin.strip("front_skirt", mtb, mt)
    chin.strip("front_skirt", mb, mbb)

    # Deep recessed dark coupler bay behind cutout
    nx_pos, _ = skirt_xz(0.0, 0.55)
    chin.box("graphite", nx_pos - 0.38, 0.72, 0.0, 0.14, 0.78, 2 * nhw + 0.16, 0.01)
    for s in BOTH:
        chin.box("cast", nx_pos - 0.24, 0.72, s * 0.36, 0.14, 0.38, 0.10, 0.012)
        chin.tube("rubber", [(nx_pos - 0.14, 0.90, s * 0.25), (nx_pos - 0.05, 0.64, s * 0.28), (nx_pos - 0.10, 0.48, s * 0.21)], 0.014, 8)
        chin.box("cast", nx_pos - 0.10, 0.47, s * 0.21, 0.038, 0.038, 0.038, 0.006)

    # Shibata tightlock coupler + lower electrical coupler box (MLIT face = 10.050 m)
    c = car["nose"]["coupler"]
    cx, cy = c["face"], c["y"]
    chin.rod("cast", (cx - 0.74, cy, 0.0), (cx - 0.14, cy, 0.0), 0.078, 24)
    chin.box("graphite", cx - 0.12, cy, 0.0, 0.20, 0.26, 0.26, 0.028, 4)
    # Electrical coupler box underneath
    chin.box("cast", cx - 0.14, cy - 0.21, 0.0, 0.18, 0.12, 0.24, 0.018, 3)
    for dz in (-0.07, 0.0, 0.07):
        chin.rod("alloy", (cx - 0.05, cy - 0.21, dz), (cx - 0.03, cy - 0.21, dz), 0.012, 10)
    face = [(-0.14, 0.15), (-0.10, 0.18), (0.10, 0.18), (0.14, 0.15), (0.14, -0.15), (-0.14, -0.15)]
    chin.solid("cast", *[[(u, cy + b, a) for a, b in face] for u in (cx - 0.036, cx - 0.006)])
    chin.lathe("cast", (cx - 0.012, cy, 0.054), (1, 0, 0), [(0, 0.070), (0.016, 0.062), (0.032, 0.036), (0.004, 0.022)], 24)
    chin.lathe("rubber", (cx - 0.006, cy, -0.066), (1, 0, 0), [(0, 0.046), (0.002, 0.046)], 20)


def _side_orange_nose_fairing(car):
    """Smooth curved leading edge of the side wide orange band ahead of the crew door
    (x=8.76..9.18 m, matching quarter_kuha314.jpg Crop 4).
    """
    m = Batch()
    x_rear = 8.760
    n = 14
    y0, y1 = 2.098, 2.860
    for s in BOTH:
        z = s * 1.4702
        pts_l = []
        pts_r = []
        for i in range(n + 1):
            t = i / n  # 0 at bottom (2.098), 1 at top (2.860)
            y = y0 + (y1 - y0) * t
            # Leading edge starts at x=9.16 at bottom and sweeps back smoothly to x=8.98 at top
            x_lead = 9.160 - 0.180 * (t ** 2.2)
            pts_l.append((x_rear, y, z))
            pts_r.append((x_lead, y, z))
        m.strip("stripe_orange", pts_l if s > 0 else pts_r, pts_r if s > 0 else pts_l)
    m.emit("cab_side_orange_fairing")


def _build_front(car):
    with plain():
        loft = Nose315()
        skin_b, glass_b = _build_skin(loft)
        chin = Batch()
        _add_gangway_and_seams(loft, chin)
        lights = _curved_lamps(loft, chin, glass_b)
        _skirt_and_coupler(loft, chin, car)
        fit = _windscreen_decals(loft, car)
        _signs(loft, car)
        _wipers(loft, car)
        _side_orange_nose_fairing(car)

        loft.emit(skin_b, "cab_front_assembly")
        chin.emit("cab_chin")
        glass_b.emit("cab_windscreen")
        fit.emit("cab_front_fittings")
        for s, side in SIDES:
            lights[s]["head"].emit("light_head_" + side)
            lights[s]["tail"].emit("light_tail_" + side)


def _cau714_hvac(node, cx):
    """Low-profile JR Central 315 roof HVAC unit (C-AU714 style, side_moha315_508.jpg):
    tapered aerodynamic ends, twin recessed louvered side grilles, top fan mesh covers, y<=3.97 m.
    """
    m = Batch()
    half_l, half_w, base, top = 1.85, 0.90, 3.55, 3.96
    n = 18

    def sec(w, high, k=2.8):
        out = []
        for i in range(n + 1):
            t = pi * i / n
            c, q = cos(t), sin(t)
            out.append((base + (high - base) * abs(q) ** (2 / k), -w * (abs(c) ** (2 / k)) * (1 if c > 0 else -1)))
        return [(base - 0.05, -w), *out, (base - 0.05, w)]

    rows = [
        [(cx - half_l, y, z) for y, z in sec(half_w * 0.86, base + (top - base) * 0.68, 2.4)],
        [(cx - half_l + 0.24, y, z) for y, z in sec(half_w, top, 2.9)],
        [(cx + half_l - 0.24, y, z) for y, z in sec(half_w, top, 2.9)],
        [(cx + half_l, y, z) for y, z in sec(half_w * 0.86, base + (top - base) * 0.68, 2.4)],
    ]
    for a, b in zip(rows, rows[1:]):
        m.strip("hvac", a, b)
    m.face("hvac", rows[0][::-1])
    m.face("hvac", rows[-1])
    for s in BOTH:
        for dx in (-0.84, 0.84):
            u = cx + dx
            m.box("alloy", u, base + 0.17, s * (half_w + 0.004), 1.18, 0.22, 0.010, 0.003)
            for row in range(4):
                for col in range(6):
                    m.box("rubber", u + (col - 2.5) * 0.17, base + 0.095 + row * 0.048, s * (half_w + 0.009), 0.12, 0.022, 0.004, 0.001)
    for dx in (-0.92, 0.92):
        m.rod("graphite", (cx + dx, top + 0.001, 0), (cx + dx, top + 0.008, 0), 0.32, 28)
        for i in range(9):
            dz = (i - 4) * 0.062
            hl = max(0.04, (0.32 ** 2 - dz * dz) ** 0.5)
            m.box("hvac", cx + dx, top + 0.011, dz, 2 * hl, 0.006, 0.012)
    m.emit(node, (cx, base, 0))


def _central_roof_shroud():
    """Small streamlined central shroud between twin HVAC units (fleet-west.md §8.2)."""
    m = Batch()
    m.box("hvac", 0.0, 3.69, 0.0, 1.35, 0.18, 0.86, 0.045, 4)
    for s in BOTH:
        m.box("graphite", 0.0, 3.69, s * 0.432, 0.88, 0.08, 0.006, 0.002)
    m.emit("roof_center_shroud", (0.0, 3.60, 0.0))


def _round_handstraps(car):
    """White/yellow circular handstraps matching JRC_Kuha315-3041_Inside.jpg & Priority-seat.jpg."""
    m = Batch()
    for item in car.get("roundStraps", []):
        a, b, z, y, count = item["from"], item["to"], item["z"], item["y"], item["count"]
        drop = item.get("drop", 0.20)
        belt_mat = item.get("belt", "strap_belt")
        ring_mat = item.get("ring", "strap_white")
        for s in ((-1, 1) if item.get("side") is None else ((-1,) if item["side"] == "L" else (1,))):
            m.rod("inox", (a, y, s * z), (b, y, s * z), 0.0145, 14)
            for i in range(max(2, round((b - a) / 1.4)) + 1):
                u = a + 0.04 + (b - a - 0.08) * i / max(2, round((b - a) / 1.4))
                m.tube("inox", rounded([(u, y, s * z), (u, y + 0.16, s * z), (u, 3.31, s * (z + 0.04))], 0.04, 4), 0.010, 8)
            for i in range(count):
                u = a + (b - a) * (i + 0.5) / count
                h = y - drop
                m.box(belt_mat, u, (y + h) / 2, s * z, 0.025, drop, 0.006, 0.002)
                m.box("strap_collar", u, y, s * z, 0.030, 0.038, 0.038, 0.008, 2)
                r = 0.058
                pts = [(u + r * cos(k * pi / 14), h - r + r * sin(k * pi / 14), s * z) for k in range(29)]
                m.tube(ring_mat, pts, 0.010, 10)
    if m.faces:
        m.emit("tsurikawa")


def build(car):
    bogie_315.replace(car)
    for item in car.get("roofUnits", []):
        _cau714_hvac(item["node"], item["x"])
    _central_roof_shroud()
    _round_handstraps(car)
    if car.get("nose"):
        _build_front(car)
        cab_315.build(car)
