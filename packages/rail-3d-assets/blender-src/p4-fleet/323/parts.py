"""JR West 323 series (set LS21): compound-curved Loft nose (common/section_loft.py),
large-radius rounded dark mask with continuous sweeping orange perimeter arc and lower waist pinstripes,
19-deg tilted 3-unit teardrop lamps flush on the curved cheek, brushed stainless wrap-around skirt,
4 wipers, twin WAU708B roof HVAC units, golden-yellow circular handstraps & stanchions,
car 4 warm lamps, car 8 rounded capsule lumbar pads, roof HV details, and yaw-damper-free 0.5M bogies.

NO JR logos or Osaka Loop Line trademark rings anywhere.
"""
import bogie_323
import bpy
import cab_desk
from kit import BOTH, SIDES, UP, Batch, V, cos, pi, plain, rounded, sin, xyz
from section_loft import Loft

UP_V = V(UP)


def _smoothstep(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def _pw_smooth(val, pts):
    """Piecewise smoothstep interpolation across sorted (x, y) pairs."""
    if val <= pts[0][0]:
        return pts[0][1]
    for (x0, y0), (x1, y1) in zip(pts, pts[1:]):
        if val <= x1:
            t = _smoothstep((val - x0) / max(1e-9, x1 - x0))
            return y0 + (y1 - y0) * t
    return pts[-1][1]


def _build_stations():
    """Symmetric cross-sections (x, [(half_width, height), ...]) from crown (v=0) to bumper lip (v=11).

    Matches body.py side wall at x=9.40 (crown 3.63, eave 3.38, width 2.95, lower taper below 1.73),
    double first station for C1 flat tangent against the straight car body, and wrap smoothly
    inward to the centerline z=0 at u=6.
    """
    ys = [3.630, 3.606, 3.540, 3.490, 3.380, 2.950, 2.400, 1.930, 1.730, 1.450, 1.035, 1.035]
    s0 = [
        (0.000, ys[0]), (0.620, ys[1]), (1.220, ys[2]), (1.405, ys[3]),
        (1.470, ys[4]), (1.470, ys[5]), (1.470, ys[6]), (1.470, ys[7]),
        (1.469, ys[8]), (1.454, ys[9]), (1.418, ys[10]), (0.000, ys[11]),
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
        (9.400, s0),                         # u=0 body seam
        (9.400, s0),                         # u=1 tangent lock flat to body
        scaled(9.555, 0.90, 0.965, 0.962),   # u=2 sweeping shoulder
        scaled(9.690, 0.72, 0.840, 0.845),   # u=3 generous rounded corner pillar
        scaled(9.768, 0.46, 0.575, 0.580),   # u=4 curved front face
        scaled(9.796, 0.20, 0.250, 0.255),   # u=5 near-flat gangway cheek
        scaled(9.800, 0.00, 0.000, 0.000),   # u=6 centerline closure (z=0)
    ]


# Longitudinal profile warp (y -> dx in metres) creating the compound-curved brow,
# gently raked windscreen, prominent lamp/waist belly (max X = 9.8200 -> length 19.5700),
# and tucked lower bumper shelf lip.
_RAKE_PTS = [
    (1.035, -0.018),
    (1.260,  0.008),
    (1.560,  0.020),  # peak belly: 9.800 + 0.020 = 9.8200 m -> 19.5700 m exact
    (1.920, -0.004),
    (2.400, -0.036),
    (2.950, -0.072),
    (3.380, -0.118),
    (3.520, -0.165),
    (3.630, -0.240),
]


class Nose323(Loft):
    """Compound-curved JR West 323 nose built on common/section_loft.Loft (zero edits to common/)."""

    def __init__(self):
        super().__init__(_build_stations())
        self._normals_q = {}

    def point(self, u, v, side=1):
        p = super().point(u, v, side)
        # Apply smooth vertical rake & brow pullback fading cleanly to 0 at body seam x=9.40
        w = _smoothstep((p.x - 9.400) / 0.360)
        # Slight extra horizontal dome roundness at upper brow
        dx = _pw_smooth(p.y, _RAKE_PTS) * w
        return V((p.x + dx, p.y, p.z))

    def z_of(self, u, v_ref=6.0):
        return self.point(u, v_ref, 1).z

    def u_for_z(self, z_target, v_ref=6.0, lo=0.0, hi=None):
        """Invert half-width |z| -> u along a reference height row (z decreases with u)."""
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
        """Invert height y -> v at parameter u (y decreases monotonically over v=0..10)."""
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
        """Match custom split vertex normals robustly across float32 conversion and remove_doubles."""
        mesh = batch.emit(name).data
        qmap = {}
        for k, n in self.normals.items():
            qmap[(round(k[0], 4), round(k[1], 4), round(k[2], 4))] = n
        keys = list(self.normals.keys())
        vals = list(self.normals.values())
        resolved = []
        for v in mesh.vertices:
            co = v.co
            qk = (round(co[0], 4), round(co[1], 4), round(co[2], 4))
            n = qmap.get(qk)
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


# Exact front livery profile curves measured from upright front_ls01.jpg & quarter_ls21.jpg (in metres).
_LOW_BROWN_TOP = [(0.00, 1.390), (0.55, 1.390), (0.90, 1.430), (1.25, 1.560), (1.42, 1.735), (1.475, 1.800)]
_LOW_BROWN_BOT = [(0.00, 1.350), (0.55, 1.350), (0.90, 1.385), (1.25, 1.505), (1.42, 1.675), (1.475, 1.730)]
_LOW_ORANG_BOT = [(0.00, 1.295), (0.55, 1.295), (0.90, 1.330), (1.25, 1.445), (1.42, 1.615), (1.475, 1.670)]

_MASK_Z_OUT = 1.265
_ORG_Z_OUT = 1.345
_MASK_BOT_PTS = [
    (0.00, 1.660),
    (0.34, 1.660),
    (0.58, 1.715),
    (0.90, 1.855),
    (1.16, 2.020),
    (1.265, 2.135),
]
_ORG_BOT_PTS = [
    (0.00, 1.585),
    (0.34, 1.585),
    (0.58, 1.640),
    (0.90, 1.775),
    (1.16, 1.940),
    (1.265, 2.055),
    (1.345, 2.170),
]


def _mask_top_y(z):
    """Huge rounded top corner of the dark slate-grey mask (front_ls01.jpg: broader flat brow, R ~ 0.40 m)."""
    if z <= 0.86:
        return 3.515 - 0.025 * (z / 0.86) ** 2
    t = min(1.0, (z - 0.86) / (_MASK_Z_OUT - 0.86))
    return 3.490 - 0.440 * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)


def _org_top_y(z):
    """Outer orange border hugging the rounded top arch of the dark mask (~0.068 m wide)."""
    if z <= 0.86:
        return 3.580 - 0.025 * (z / 0.86) ** 2
    t = min(1.0, (z - 0.86) / (_ORG_Z_OUT - 0.86))
    return 3.555 - 0.505 * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)


def _win_y_span(z):
    """Rounded outer windscreen cutout inside front_mask (z in [0.47, 1.18])."""
    y_bot = 2.14 + 0.12 * max(0.0, (z - 0.47) / 0.71) ** 1.4
    if z <= 0.85:
        y_top = 3.37 - 0.02 * (z / 0.85) ** 2
    else:
        t = min(1.0, (z - 0.85) / (1.18 - 0.85))
        y_top = 3.35 - 0.33 * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)
    # Round bottom-outer corner lightly
    if z > 1.08:
        t = min(1.0, (z - 1.08) / 0.10)
        y_bot += 0.12 * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)
    return y_bot, max(y_bot, y_top)


def _mask_bot_y(z):
    return _pw_smooth(z, _MASK_BOT_PTS)


def _org_bot_y(z):
    return _pw_smooth(z, _ORG_BOT_PTS)


def _loft_uv_from_zy(loft, z, y):
    u = loft.u_for_z(abs(z), 6.0)
    v = loft.v_for_y(u, y, 0.0, 10.0)
    return u, v


def _loft_pt(loft, z, y, lift=0.0):
    s = 1 if z >= 0 else -1
    u, v = _loft_uv_from_zy(loft, z, y)
    p = loft.point(u, v, s)
    n = loft.normal(u, v, s)
    return p + n * lift


def _build_skin(loft):
    """Build compound-curved painted nose skin + glazing using Loft.skin with exact shared trim edges."""
    skin_b = Batch()
    glass_b = Batch()

    u_org = loft.u_for_z(_ORG_Z_OUT, 6.0)
    u_mask = loft.u_for_z(_MASK_Z_OUT, 6.0)
    u_win_out = loft.u_for_z(1.18, 6.0)
    u_win_in = loft.u_for_z(0.47, 6.0)
    u_door = loft.u_for_z(0.25, 6.0)

    def z_u(u):
        return loft.z_of(u, 6.0)

    def lower_brown(u):
        z = z_u(u)
        return (loft.v_for_y(u, _pw_smooth(z, _LOW_BROWN_TOP)),
                loft.v_for_y(u, _pw_smooth(z, _LOW_BROWN_BOT)))

    def lower_orange(u):
        z = z_u(u)
        return (loft.v_for_y(u, _pw_smooth(z, _LOW_BROWN_BOT)),
                loft.v_for_y(u, _pw_smooth(z, _LOW_ORANG_BOT)))

    def side_org_arc(u):
        z = z_u(u)
        return (loft.v_for_y(u, _org_top_y(z)),
                loft.v_for_y(u, _org_bot_y(z)))

    def top_org_band(u):
        z = z_u(u)
        return (loft.v_for_y(u, _org_top_y(z)),
                loft.v_for_y(u, _mask_top_y(z)))

    def bot_org_band(u):
        z = z_u(u)
        return (loft.v_for_y(u, _mask_bot_y(z)),
                loft.v_for_y(u, _org_bot_y(z)))

    def mask_full(u):
        z = z_u(u)
        return (loft.v_for_y(u, _mask_top_y(z)),
                loft.v_for_y(u, _mask_bot_y(z)))

    def mask_above_win(u):
        z = z_u(u)
        _, wt = _win_y_span(z)
        return (loft.v_for_y(u, _mask_top_y(z)),
                loft.v_for_y(u, wt))

    def win_band(u):
        z = z_u(u)
        wb, wt = _win_y_span(z)
        return (loft.v_for_y(u, wt),
                loft.v_for_y(u, wb))

    def mask_below_win(u):
        z = z_u(u)
        wb, _ = _win_y_span(z)
        return (loft.v_for_y(u, wb),
                loft.v_for_y(u, _mask_bot_y(z)))

    def mask_above_door_win(u):
        z = z_u(u)
        return (loft.v_for_y(u, _mask_top_y(z)),
                loft.v_for_y(u, 2.88))

    def door_win_band(u):
        return (loft.v_for_y(u, 2.88),
                loft.v_for_y(u, 1.84))

    def mask_below_door_win(u):
        z = z_u(u)
        return (loft.v_for_y(u, 1.84),
                loft.v_for_y(u, _mask_bot_y(z)))

    bands = [
        # Continuous lower waist pinstripes wrapping smoothly from side seam u=0 to center u=6
        (0.0, loft.u_max, lower_brown, (skin_b, "front_brown")),
        (0.0, loft.u_max, lower_orange, (skin_b, "front_orange")),
        # Outer orange rounded side arc (between z=1.345 and z=1.265)
        (u_org, u_mask, side_org_arc, (skin_b, "front_orange")),
        # Top & bottom sweeping orange arcs flanking the dark rounded mask
        (u_mask, loft.u_max, top_org_band, (skin_b, "front_orange")),
        (u_mask, loft.u_max, bot_org_band, (skin_b, "front_orange")),
        # Dark slate-grey rounded mask outer strip (z=1.265..1.18)
        (u_mask, u_win_out, mask_full, (skin_b, "front_mask")),
        # Windscreen zone (z=1.18..0.47): mask above + curved glass + mask below
        (u_win_out, u_win_in, mask_above_win, (skin_b, "front_mask")),
        (u_win_out, u_win_in, win_band, (glass_b, "cab_glass")),
        (u_win_out, u_win_in, mask_below_win, (skin_b, "front_mask")),
        # Pillar strip between windscreen and gangway door window (z=0.47..0.25)
        (u_win_in, u_door, mask_full, (skin_b, "front_mask")),
        # Central gangway door window zone (z=0.25..0.00): mask above + glass + mask below
        (u_door, loft.u_max, mask_above_door_win, (skin_b, "front_mask")),
        (u_door, loft.u_max, door_win_band, (glass_b, "cab_glass")),
        (u_door, loft.u_max, mask_below_door_win, (skin_b, "front_mask")),
    ]

    loft.skin((skin_b, "front_silver"), bands, steps=18, across=7)
    return skin_b, glass_b


def _add_window_and_door_seams(loft, fit):
    """Crisp rubber gaskets & gangway door perimeter directly along the compound-curved Loft surface."""
    for side in BOTH:
        # Windscreen rounded perimeter rubber frame
        top_pts = []
        for i in range(13):
            z = 0.47 + (1.18 - 0.47) * i / 12
            _, yt = _win_y_span(z)
            top_pts.append(_loft_uv_from_zy(loft, z, yt))
        bot_pts = []
        for i in range(12, -1, -1):
            z = 0.47 + (1.18 - 0.47) * i / 12
            yb, _ = _win_y_span(z)
            bot_pts.append(_loft_uv_from_zy(loft, z, yb))
        loop_uv = top_pts + bot_pts + [top_pts[0]]
        loft.seam(fit, "rubber", loop_uv, side, radius=0.017)

        # Gangway door perimeter seam (|z|=0.33, y=1.19..2.99)
        door_uv = [
            _loft_uv_from_zy(loft, 0.0, 2.99),
            _loft_uv_from_zy(loft, 0.33, 2.99),
            _loft_uv_from_zy(loft, 0.33, 2.20),
            _loft_uv_from_zy(loft, 0.33, 1.19),
            _loft_uv_from_zy(loft, 0.0, 1.19),
        ]
        loft.seam(fit, "rubber", door_uv, side, radius=0.010)

        # Gangway door window rubber frame (|z|=0.25, y=1.84..2.88)
        dwin_uv = [
            _loft_uv_from_zy(loft, 0.0, 2.88),
            _loft_uv_from_zy(loft, 0.25, 2.88),
            _loft_uv_from_zy(loft, 0.25, 1.84),
            _loft_uv_from_zy(loft, 0.0, 1.84),
        ]
        loft.seam(fit, "rubber", dwin_uv, side, radius=0.015)

    # Gangway door silver handle on +Z side (y=1.80) + steel threshold step ledge below door
    hp = _loft_pt(loft, 0.25, 1.80, 0.012)
    fit.box("inox", hp.x, hp.y, hp.z, 0.016, 0.13, 0.022, 0.005)
    sp = _loft_pt(loft, 0.0, 1.185, 0.022)
    fit.box("inox", sp.x + 0.015, sp.y, 0.0, 0.085, 0.022, 0.62, 0.005)


def _curved_lamps(loft, chin, glass):
    """19-deg tilted almond 3-unit teardrop lamps seated flush on the compound-curved metallic silver cheek."""
    lights = {}
    z_in, y_in = 0.62, 1.52
    z_out, y_out = 1.17, 1.72

    def contour(scale_y=1.0, z_pad=0.0):
        pts = []
        n = 28
        zc, yc = 0.5 * (z_in + z_out), 0.5 * (y_in + y_out)
        hz = 0.5 * (z_out - z_in) + z_pad
        slope = (y_out - y_in) / (z_out - z_in)
        for i in range(n):
            th = 2.0 * pi * i / n
            dz = hz * cos(th)
            # Almond teardrop: slightly fuller outboard, sleeker inboard
            t = 0.5 * (cos(th) + 1.0)
            hh = (0.090 + 0.032 * t) * scale_y
            dy = hh * sin(th)
            pts.append((zc + dz, yc + slope * dz + dy))
        return pts

    outer_zy = contour(1.0, 0.0)
    inner_zy = contour(0.84, -0.018)

    for s, side in SIDES:
        # Matte-black contoured bezel rim + recessed backing hugging the exact 3D curved nose
        ring_back = [_loft_pt(loft, s * z, y, 0.002) for z, y in outer_zy]
        ring_front = [_loft_pt(loft, s * z, y, 0.015) for z, y in outer_zy]
        ring_in = [_loft_pt(loft, s * z, y, 0.005) for z, y in inner_zy]
        chin.join("lamp_case", ring_back if s > 0 else ring_back[::-1], ring_front if s > 0 else ring_front[::-1])
        chin.join("lamp_case", ring_front if s > 0 else ring_front[::-1], ring_in if s > 0 else ring_in[::-1])
        chin.face("lamp_case", ring_in if s > 0 else ring_in[::-1])

        # Unit 1: outboard upper prismatic RED tail lens (tucked cleanly inside black almond bezel)
        tail_b = Batch()
        t_zy = [
            (0.968, 1.608), (1.088, 1.654), (1.124, 1.704),
            (1.088, 1.748), (0.968, 1.696), (0.954, 1.650),
        ]
        t_back = [_loft_pt(loft, s * z, y, 0.006) for z, y in t_zy]
        t_front = [_loft_pt(loft, s * z, y, 0.013) for z, y in t_zy]
        tail_b.join("tail", t_back if s > 0 else t_back[::-1], t_front if s > 0 else t_front[::-1])
        tail_b.face("tail", t_front if s > 0 else t_front[::-1])
        # Subtle vertical prism flutes strictly inside wedge height
        for k in range(1, 5):
            zf = 0.975 + (1.095 - 0.975) * (k / 5.0)
            yf_c = 1.652 + (zf - 0.968) * ((1.704 - 1.652) / (1.124 - 0.968))
            chin.rod("lamp_case", _loft_pt(loft, s * zf, yf_c - 0.036, 0.014), _loft_pt(loft, s * zf, yf_c + 0.036, 0.014), 0.0016, 6)

        # Units 2 & 3: middle cool-white + inner lower warm-amber 7-LED hex pods (tilted along cheek)
        head_b = Batch()
        pods = [
            (0.875, 1.615, 0.044, 0.25),  # middle -> cool white left half of head.png
            (0.735, 1.562, 0.042, 0.75),  # inner lower -> warm amber right half of head.png
        ]
        for pz, py, r, uv_u in pods:
            u, v = _loft_uv_from_zy(loft, s * pz, py)
            c = loft.point(u, v, s) + loft.normal(u, v, s) * 0.006
            nrm = loft.normal(u, v, s)
            axis = tuple(nrm)
            chin.lathe("inox", c, axis, [(0, r), (0.011, r), (0.013, r - 0.006), (0.004, r - 0.009)], 24)
            chin.lathe("lamp_reflector", c + nrm * 0.002, axis, [(0, r - 0.008), (0.002, r - 0.008)], 22)
            right = UP_V.cross(nrm).normalized()
            up_loc = nrm.cross(right).normalized()
            pitch = r * 0.50
            bead_r = r * 0.21
            dies = [(0.0, 0.0)] + [(pitch * cos(i * pi / 3), pitch * sin(i * pi / 3)) for i in range(6)]
            for du, dv in dies:
                p = c + nrm * 0.007 + right * du + up_loc * dv
                start_f = len(head_b.faces)
                head_b.lathe("head", p, axis, [(0, bead_r), (0.004, bead_r * 0.90), (0.007, bead_r * 0.48)], 12)
                for fi in range(start_f, len(head_b.faces)):
                    idx, _ = head_b.attrs[fi]
                    head_b.attrs[fi] = (idx, [(uv_u, 0.5) for _ in head_b.faces[fi]])

        # Curved clear cover glass flush across outer almond rim
        cov = [_loft_pt(loft, s * z, y, 0.017) for z, y in contour(0.95, -0.004)]
        glass.face("lamp_cover", cov if s > 0 else cov[::-1])
        lights[s] = {"head": head_b, "tail": tail_b}

    return lights


def _signs(loft, car):
    """Front type sign above gangway door + destination sign tucked behind curved driver windscreen (-Z)."""
    for key, node_name, mat in (
        ("typeSign", "sign_type_front", "front_type"),
        ("destSign", "sign_dest_front", "destination"),
    ):
        d = car["nose"][key]
        b = Batch()
        u, v = _loft_uv_from_zy(loft, d["z"], d["y"])
        s = 1 if d["z"] >= 0 else -1
        nrm = loft.normal(u, v, s)
        right = UP_V.cross(nrm).normalized()  # viewer's right (-Z) when facing the nose
        up_loc = nrm.cross(right).normalized()
        c = loft.point(u, v, s) + nrm * d.get("lift", 0.005)
        b.panel("sign_case", c + nrm * 0.001, right, up_loc, d["w"] + 0.036, d["h"] + 0.036)
        b.panel(mat, c + nrm * 0.005, right, up_loc, d["w"], d["h"])
        b.emit(node_name)


def _wipers(loft, car):
    """All 4 measured wipers conformed to the curved windscreen & gangway door."""
    for item in car["nose"]["wipers"]:
        w = Batch()
        pz, py = item["pivot"]
        tz, ty = item["tip"]
        base = _loft_pt(loft, pz, py, 0.004)
        top_p = _loft_pt(loft, pz, py, 0.036)
        tip = _loft_pt(loft, tz, ty, 0.030)
        w.rod("rubber", base, top_p, 0.017, 14)
        w.rod("frit", top_p, tip, 0.0075, 10)
        if item.get("twin"):
            p2 = _loft_pt(loft, pz + item["twin"], py - 0.005, 0.032)
            w.rod("frit", p2, tip, 0.0055, 8)
        bl = item["blade"]
        a = _loft_pt(loft, tz + bl[0] * 0.5, ty - bl[1] * 0.5, 0.022)
        b = _loft_pt(loft, tz - bl[0] * 0.5, ty + bl[1] * 0.5, 0.022)
        w.rod("rubber", a, b, 0.0085, 10)
        w.box("cast", tip.x, tip.y, tip.z, 0.015, 0.020, 0.020, 0.004)
        w.emit("cab_wiper_" + item["name"], tuple(base))


def _windscreen_decals(loft, car):
    """LS21 sticker (+Z) and Mc 32x-21 car code (-Z) clear of wipers; NO JR logo."""
    fit = Batch()
    for d in car["nose"].get("decals", []):
        u, v = _loft_uv_from_zy(loft, d["z"], d["y"])
        s = 1 if d["z"] >= 0 else -1
        nrm = loft.normal(u, v, s)
        right = UP_V.cross(nrm).normalized()
        up_loc = nrm.cross(right).normalized()
        c = loft.point(u, v, s) + nrm * 0.006
        fit.plate(tuple(c), tuple(right), d["w"], d["h"], d["rect"], up=tuple(up_loc), k="decals")
    return fit


def _skirt_and_coupler(loft, chin, car):
    """Full-piece wrap-around brushed metallic stainless skirt conforming to the Loft bumper contour,
    crisp recessed shadow gap under bumper shelf, flush inspection seams, and Shibata tight-lock coupler.
    """
    k = car["nose"]["skirt"]
    y0, y1 = k["y0"], k["y1"]  # 0.11..0.99
    nhw, ny = k["notchHalfW"], k["notchTop"]  # 0.56, 0.88

    # Sample the exact curved bumper contour from Loft row v=10 (y=1.035) down to outer corner z=1.418
    def skirt_xz(z, y):
        u = loft.u_for_z(abs(z), 10.0)
        p = loft.point(u, 10.0, 1)
        # Gentle vertical rake tucking slightly inward towards the rail bottom
        t_y = (y1 - y) / max(1e-6, y1 - y0)
        return p.x - 0.015 - 0.032 * t_y, abs(p.z)

    # Dark recessed bumper overhang shadow gap between nose bottom (y=1.035) and skirt top (y=0.99)
    gap_pts_t, gap_pts_b = [], []
    for i in range(-12, 13):
        z = 1.418 * i / 12
        xt, az = skirt_xz(z, y1)
        gap_pts_t.append((xt - 0.09, 1.040, (-1 if z < 0 else 1) * az * 0.96))
        gap_pts_b.append((xt - 0.09, y1 - 0.02, (-1 if z < 0 else 1) * az * 0.96))
    chin.strip("graphite", gap_pts_b, gap_pts_t)
    # Horizontal bumper shelf return cap from Loft v=10 back to recessed shadow strip
    lip_f = [loft.point(loft.u_for_z(abs(1.418 * i / 12), 10.0), 10.0, -1 if i < 0 else 1) for i in range(-12, 13)]
    chin.strip("front_silver", gap_pts_t, lip_f)
    # Side vertical closing skirts connecting Loft bottom (1.035) to body.py wall bottom (0.93) at z=±1.418..1.47
    for s in BOTH:
        pts_hi = [loft.point(u, 10.0, s) for u in [i * 0.25 for i in range(9)]]
        pts_lo = [(p.x, 0.93, p.z - s * 0.025) for p in pts_hi]
        chin.strip("front_skirt", pts_lo if s > 0 else pts_hi, pts_hi if s > 0 else pts_lo)

    # Seamless full-piece curved skirt wings flanking coupler notch + return wings wrapping back to bogie
    zs_out = [nhw + (1.418 - nhw) * i / 10 for i in range(11)]
    for s in BOTH:
        r_bot = [(skirt_xz(z, y0)[0], y0, s * skirt_xz(z, y0)[1]) for z in zs_out]
        r_top = [(skirt_xz(z, y1)[0], y1, s * skirt_xz(z, y1)[1]) for z in zs_out]
        r_bot_b = [(p[0] - 0.028, p[1], p[2] - s * 0.01) for p in r_bot]
        r_top_b = [(p[0] - 0.028, p[1], p[2] - s * 0.01) for p in r_top]
        chin.strip("front_skirt", *( (r_bot, r_top) if s < 0 else (r_top, r_bot) ))
        chin.strip("graphite", *( (r_top_b, r_bot_b) if s < 0 else (r_bot_b, r_top_b) ))
        # Top thickness rim + notch vertical side wall
        chin.strip("front_skirt", *( (r_top, r_top_b) if s < 0 else (r_top_b, r_top) ))
        chin.strip("front_skirt", *( (r_bot_b, r_bot) if s < 0 else (r_bot, r_bot_b) ))
        chin.strip("front_skirt",
                   [(r_bot[0][0], y0, s * nhw), (r_top[0][0], y1, s * nhw)][::(1 if s > 0 else -1)],
                   [(r_bot_b[0][0], y0, s * nhw), (r_top_b[0][0], y1, s * nhw)][::(1 if s > 0 else -1)])
        # Smooth side return wing wrapping back 0.62 m toward crew step / bogie
        xe, ze = skirt_xz(1.418, y1)
        xb, _ = skirt_xz(1.418, y0)
        wing = [(xb, y0), (xb - 0.56, y0 + 0.07), (xe - 0.66, y1), (xe, y1)]
        chin.solid("front_skirt", *[[(x, y, s * (ze - t)) for x, y in wing] for t in ((0.0, 0.028) if s > 0 else (0.028, 0.0))])
        # Thin flush dark inspection-hatch seam outline + 2 bolt dots (no raised slab!)
        hz0, hz1 = nhw + 0.14, 1.18
        hy0, hy1 = y0 + 0.16, y1 - 0.14
        hp = [(skirt_xz(z, y)[0] + 0.0025, y, s * z) for z, y in ((hz0, hy0), (hz1, hy0), (hz1, hy1), (hz0, hy1), (hz0, hy0))]
        chin.tube("seam", hp, 0.003, 6)
        for bz, by in ((hz0 + 0.04, hy0 + 0.04), (hz1 - 0.04, hy0 + 0.04)):
            bx, _ = skirt_xz(bz, by)
            chin.rod("cast", (bx, by, s * bz), (bx + 0.006, by, s * bz), 0.009, 8)

    # Full-piece lower chin lip across the bottom of the coupler notch (y=0.11..0.28)
    zs_mid = [nhw * i / 8 for i in range(-8, 9)]
    mb = [(skirt_xz(z, y0)[0], y0, (-1 if z < 0 else 1) * skirt_xz(z, y0)[1]) for z in zs_mid]
    mt = [(skirt_xz(z, 0.28)[0], 0.28, (-1 if z < 0 else 1) * skirt_xz(z, 0.28)[1]) for z in zs_mid]
    chin.strip("front_skirt", mt, mb)
    mbb = [(p[0] - 0.028, p[1], p[2]) for p in mb]
    mtb = [(p[0] - 0.028, p[1], p[2]) for p in mt]
    chin.strip("graphite", mbb, mtb)
    chin.strip("front_skirt", mtb, mt)

    # White set numeral "21" centered cleanly on the curved lower stainless apron
    nx_pos, _ = skirt_xz(0.0, 0.20)
    chin.plate((nx_pos + 0.004, 0.195, 0.0), (0, 0, -1), 0.19, 0.12, [1024, 576, 384, 256], k="decals")

    # Recessed dark bay behind coupler opening + twin louvered spring-damper housings + brake hoses
    chin.box("graphite", nx_pos - 0.22, 0.64, 0.0, 0.12, 0.66, 2 * nhw + 0.08, 0.01)
    for s in BOTH:
        chin.box("alloy", nx_pos - 0.14, 0.66, s * 0.36, 0.14, 0.36, 0.12, 0.012)
        for j in range(3):
            chin.box("rubber", nx_pos - 0.068, 0.56 + j * 0.08, s * 0.36, 0.01, 0.025, 0.075, 0.002)
        chin.tube("rubber", [(nx_pos - 0.07, 0.86, s * 0.26), (nx_pos - 0.01, 0.60, s * 0.28), (nx_pos - 0.05, 0.44, s * 0.20)], 0.015, 8)
        chin.box("cast", nx_pos - 0.05, 0.43, s * 0.20, 0.04, 0.04, 0.04, 0.006)

    # Shibata tight-lock coupler (face at +10.00 m, y = 0.77 m) + lower electrical coupler box
    c = car["nose"]["coupler"]
    cx, cy = c["face"], c["y"]
    chin.rod("cast", (cx - 0.65, cy, 0.0), (cx - 0.14, cy, 0.0), 0.080, 24)
    chin.box("graphite", cx - 0.12, cy, 0.0, 0.20, 0.28, 0.26, 0.03, 4)
    chin.box("cast", cx - 0.15, cy - 0.22, 0.0, 0.18, 0.12, 0.24, 0.02, 3)
    for dz in (-0.07, 0.0, 0.07):
        chin.rod("alloy", (cx - 0.06, cy - 0.22, dz), (cx - 0.04, cy - 0.22, dz), 0.012, 10)
    face = [(-0.14, 0.16), (-0.10, 0.19), (0.10, 0.19), (0.14, 0.16), (0.14, -0.16), (-0.14, -0.16)]
    chin.solid("rusty", *[[(u, cy + b, a) for a, b in face] for u in (cx - 0.036, cx - 0.006)])
    chin.lathe("cast", (cx - 0.012, cy, 0.055), (1, 0, 0), [(0, 0.072), (0.016, 0.064), (0.032, 0.038), (0.004, 0.024)], 28)
    chin.lathe("rubber", (cx - 0.006, cy, -0.068), (1, 0, 0), [(0, 0.048), (0.002, 0.048)], 24)


def _build_front(car):
    with plain():
        loft = Nose323()
        skin_b, glass_b = _build_skin(loft)
        chin = Batch()
        _add_window_and_door_seams(loft, chin)
        lights = _curved_lamps(loft, chin, glass_b)
        _skirt_and_coupler(loft, chin, car)
        fit = _windscreen_decals(loft, car)
        _signs(loft, car)
        _wipers(loft, car)

        loft.emit(skin_b, "cab_front_assembly")
        chin.emit("cab_chin")
        glass_b.emit("cab_windscreen")
        fit.emit("cab_front_fittings")
        for s, side in SIDES:
            lights[s]["head"].emit("light_head_" + side)
            lights[s]["tail"].emit("light_tail_" + side)


def _wau708b(node, cx):
    """WAU708B roof HVAC unit (2 per car on JR West 323): smooth white-grey FRP vault with side slot louvers."""
    m = Batch()
    half_l, half_w, base, top = 2.05, 0.92, 3.55, 3.96
    n = 18

    def sec(w, high, k=2.8):
        out = []
        for i in range(n + 1):
            t = pi * i / n
            c, q = cos(t), sin(t)
            out.append((base + (high - base) * abs(q) ** (2 / k), -w * (abs(c) ** (2 / k)) * (1 if c > 0 else -1)))
        return [(base - 0.05, -w), *out, (base - 0.05, w)]

    rows = [
        [(cx - half_l, y, z) for y, z in sec(half_w * 0.88, base + (top - base) * 0.72, 2.4)],
        [(cx - half_l + 0.24, y, z) for y, z in sec(half_w, top, 2.9)],
        [(cx + half_l - 0.24, y, z) for y, z in sec(half_w, top, 2.9)],
        [(cx + half_l, y, z) for y, z in sec(half_w * 0.88, base + (top - base) * 0.72, 2.4)],
    ]
    for a, b in zip(rows, rows[1:]):
        m.strip("hvac", a, b)
    m.face("hvac", rows[0][::-1])
    m.face("hvac", rows[-1])
    for s in BOTH:
        for dx in (-0.95, 0.95):
            u = cx + dx
            m.box("alloy", u, base + 0.18, s * (half_w + 0.004), 1.35, 0.24, 0.010, 0.003)
            for row in range(4):
                for col in range(7):
                    m.box("rubber", u + (col - 3) * 0.17, base + 0.10 + row * 0.05, s * (half_w + 0.009), 0.12, 0.024, 0.004, 0.001)
    for dx in (-1.05, 1.05):
        m.rod("graphite", (cx + dx, top + 0.001, 0), (cx + dx, top + 0.008, 0), 0.34, 32)
        for i in range(9):
            dz = (i - 4) * 0.065
            hl = max(0.04, (0.34 ** 2 - dz * dz) ** 0.5)
            m.box("hvac", cx + dx, top + 0.011, dz, 2 * hl, 0.006, 0.012)
    m.emit(node, (cx, base, 0))


def _door_header_stripes(car):
    """Signature 19-bar vertical red/orange/yellow stripe decal above every passenger door (y=3.16..3.37)."""
    m = Batch()
    for s in BOTH:
        for x in car["doors"]["x"]:
            m.plate((x, 3.265, s * 1.4712), (s, 0, 0), 1.42, 0.21, [0, 0, 1024, 160], k="labels")
    m.emit("door_header_stripes")


def _round_handstraps(car):
    """Circular golden-amber handstraps (verified on interior_m322_2.jpg) along aisle and cross-bars."""
    m = Batch()
    for item in car.get("roundStraps", []):
        a, b, z, y, count = item["from"], item["to"], item["z"], item["y"], item["count"]
        drop = item.get("drop", 0.21)
        belt_mat = item.get("belt", "strap_belt")
        ring_mat = item.get("ring", "strap_orange")
        for s in ((-1, 1) if item.get("side") is None else ((-1,) if item["side"] == "L" else (1,))):
            m.rod("inox", (a, y, s * z), (b, y, s * z), 0.015, 14)
            for i in range(max(2, round((b - a) / 1.4)) + 1):
                u = a + 0.04 + (b - a - 0.08) * i / max(2, round((b - a) / 1.4))
                m.tube("inox", rounded([(u, y, s * z), (u, y + 0.16, s * z), (u, 3.31, s * (z + 0.04))], 0.04, 4), 0.010, 8)
            for i in range(count):
                u = a + (b - a) * (i + 0.5) / count
                h = y - drop
                m.box(belt_mat, u, (y + h) / 2, s * z, 0.026, drop, 0.006, 0.002)
                m.box("strap_collar", u, y, s * z, 0.032, 0.042, 0.042, 0.010, 2)
                r = 0.062
                pts = [(u + r * cos(k * pi / 14), h - r + r * sin(k * pi / 14), s * z) for k in range(29)]
                m.tube(ring_mat, pts, 0.0105, 12)
    for item in car.get("roundCrossStraps", []):
        x, y, half, count = item["x"], item["y"], item["half"], item["count"]
        belt_mat = item.get("belt", "strap_belt")
        m.rod("inox", (x, y, -half), (x, y, half), 0.013, 12)
        for s in BOTH:
            m.tube("inox", rounded([(x, y, s * half), (x, y + 0.12, s * half), (x, 3.27, s * (half - 0.04))], 0.04, 4), 0.010, 8)
        for i in range(count):
            z = -half + 2 * half * (i + 0.5) / count
            h = y - 0.19
            m.box(belt_mat, x, (y + h) / 2, z, 0.006, 0.19, 0.026, 0.002)
            r = 0.060
            pts = [(x, h - r + r * sin(k * pi / 14), z + r * cos(k * pi / 14)) for k in range(29)]
            m.tube("strap_orange", pts, 0.0105, 12)
    if m.faces:
        m.emit("tsurikawa")


def _car8_lumbar_pads(car):
    """Car 8 (lead-rear) standing-bay white dividers carry 2 horizontal rounded capsule lumbar cushions."""
    if not car.get("lumbarPads"):
        return
    m = Batch()
    for x, d in car["lumbarPads"]:
        for s in BOTH:
            for y in (1.74, 2.00):
                z0, z1, r = 1.055, 1.245, 0.055
                m.box("lumbar_green", x + d * 0.036, y, s * ((z0 + z1) / 2), 0.046, r * 2, z1 - z0, 0.016, 4)
                for ze in (z0, z1):
                    m.rod("lumbar_green", (x + d * 0.013, y, s * ze), (x + d * 0.059, y, s * ze), r, 20)
    m.emit("saloon_lumbar_pads")


def _roof_hv_details(car):
    """Add mounting pad under isolated roof insulators, HV bus cables, and damper piston linkage."""
    p_list = []
    if car.get("pantograph"):
        p_list.append(car["pantograph"])
    p_list.extend(car.get("pantographs", []))
    if not p_list:
        return
    m = Batch()
    from roof import camber
    for p in p_list:
        sgn = -1.0 if p.get("turn") else 1.0
        folded = p.get("folded", False)
        px = p["pivot"]
        kx, ky = p["knee"]
        y_frame = p.get("frame", 3.79)
        tip_y = y_frame + (0.045 if folded else 0.16)
        tip_x = px + 0.84
        t = (tip_x - px) / max(1e-6, kx - px)
        arm_y = (y_frame + 0.04) + t * (ky - (y_frame + 0.04))
        m.rod("cast", (sgn * tip_x, tip_y, sgn * (-0.05)), (sgn * tip_x, arm_y, 0.0), 0.020, 12)
        m.rod("cast", (sgn * tip_x, arm_y, -0.045), (sgn * tip_x, arm_y, 0.045), 0.028, 12)
        ix, iz = sgn * 8.55, 0.55
        iy = camber(car, 0.55)
        m.box("cast", ix, iy + 0.008, iz, 0.20, 0.032, 0.20, 0.008, 2)
        ax, az = sgn * 5.75, 0.48
        ay = camber(car, 0.48)
        m.rod("cast", (ax, ay + 0.44, az), (ax, ay + 0.48, az), 0.030, 12)
        m.tube("rubber", [
            (ax, ay + 0.46, az),
            (sgn * 6.02, ay + 0.34, 0.50),
            (sgn * 6.32, y_frame, 0.52),
        ], 0.014, 8)
        m.tube("rubber", [
            (sgn * 8.08, y_frame, 0.52),
            (sgn * 8.32, iy + 0.18, 0.535),
            (ix, iy + 0.14, iz),
        ], 0.014, 8)
    m.emit("roof_hv_details")


def _apply_car4_warm_lamps(car):
    """Car 4 (women-only) uses warmer interior LED lighting."""
    if car.get("warmLamp") and "mat_v3_lamp" in bpy.data.materials:
        mat = bpy.data.materials["mat_v3_lamp"]
        bs = mat.node_tree.nodes.get("Principled BSDF").inputs
        bs["Base Color"].default_value = (1.0, 0.86, 0.66, 1.0)
        bs["Emission Color"].default_value = (1.0, 0.80, 0.54, 1.0)


def build(car):
    bogie_323.replace(car)
    _door_header_stripes(car)
    for item in car.get("roofUnits", []):
        _wau708b(item["node"], item["x"])
    _round_handstraps(car)
    _car8_lumbar_pads(car)
    _roof_hv_details(car)
    _apply_car4_warm_lamps(car)
    if car.get("nose"):
        _build_front(car)
        cab_desk.build(car)
