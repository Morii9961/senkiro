r"""Tokyu Railways 2020 series (Den-en-toshi Line, set 2141F):
- Smooth C2 compound-curved clearcoated white FRP rounded nose on common/section_loft.Loft
  extending cleanly from body seam X=9.15 m to nose tip X=10.2500 m (20.0000 m lead body length)
- Full-brow glossy black shield mask sweeping down to the iconic thin white smile arc
- Integrated curved white lower bumper/skirt fairing (Y=0.34..0.63 m) framing the recessed black
  coupler mouth (Shibata coupler at Y=0.88 m, face X=10.47 m)
- Signature emerald-teal + mint ribbon flowing seamlessly from body cantrail (Y=2.98..3.13 m)
  down the curved white nose cheeks behind the slanted teardrop black cab side window and
  continuously across the lower white bumper chin (Y=0.41..0.51 m)
- 6 headlamp clusters: 4 lower lit clusters (outer 7-LED flower + inner 2x2 on mat_v3_head)
  + 2 upper high-beam 7-LED clusters (unlit smoked-silver daytime)
- 2 circular red tail lamps (mat_v3_tail) flanking the 288x48 upper LED display
- Asymmetric 2-pane windshield (narrow left gangway pane with 96x24 run number + wide right pane)
  and 3 parallel wipers tilting '\'
- Single centered 5.10 m brushed-silver roof HVAC unit & TS-1041/TS-1042 bolsterless axle-beam bogies.

ZERO Tokyu corporate logos, ZERO Q SEAT branding, ZERO third-party ads.
"""
import bogie_2020
import cab_desk
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, sin
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from roof import camber
from section_loft import Loft
from surface import dense, inside, loop, offset

UP_V = V(UP)

# Outer lateral extent of the glossy black shield mask (verified on front_5619.jpg & quarter_2141F.jpg)
_MASK_Z_OUT = 1.185
_MASK_RECESS = -0.005


def _build_stations():
    """Symmetric cross-sections (x, [(half_width, height), ...]) from crown (v=0) to body sill (v=11).

    Matches body.py side wall & rounded eave at X=9.150 (after inset=0.086:
    crown 3.620 -> 3.585 at z=1.224 -> eave 3.555/1.312 -> 3.510/1.366 -> 3.460/1.3885).
    Both u=0,1 sit at X=9.150 for flat side/roof tangent; u=5,6 sit at X=10.228 so dx/dz == 0 at z=0.
    """
    s0 = [
        (0.000, 3.620),   # v=0  crown
        (0.655, 3.611),   # v=1  mid roof
        (1.224, 3.585),   # v=2  outer roof
        (1.312, 3.555),   # v=3  upper eave
        (1.366, 3.510),   # v=4  lower eave
        (1.3885, 3.460),  # v=5  top wall
        (1.3885, 3.100),  # v=6  upper cheek
        (1.3885, 2.550),  # v=7  mid-up window
        (1.3885, 1.980),  # v=8  mid-lo window
        (1.3885, 1.540),  # v=9  waist/smile
        (1.3885, 1.240),  # v=10 lower cheek
        (1.3860, 1.020),  # v=11 body bottom sill
    ]

    def scaled(x, roof_s, side_s, low_s, eave_drop=0.0):
        out = []
        for idx, (z, y) in enumerate(s0):
            if idx == 0:
                out.append((0.0, y))
            elif idx <= 2:
                out.append((z * roof_s, y - eave_drop * (0.40 if idx == 2 else 0.10)))
            elif idx <= 5:
                w_drop = {3: 0.90, 4: 1.00, 5: 0.72}[idx]
                s_blend = roof_s + (side_s - roof_s) * ((idx - 2) / 3.0)
                out.append((z * s_blend, y - eave_drop * w_drop))
            elif idx <= 8:
                out.append((z * side_s, y))
            else:
                out.append((z * low_s, y))
        return (x, out)

    return [
        (9.150, s0),                                  # u=0 body seam
        (9.150, s0),                                  # u=1 flat side/roof tangent lock
        scaled(9.580, 0.88, 0.955, 0.960, 0.022),     # u=2 sweeping cab side cheek
        scaled(9.960, 0.70, 0.822, 0.832, 0.048),     # u=3 rounded corner pillar
        scaled(10.175, 0.46, 0.562, 0.575, 0.030),    # u=4 gently convex front face
        scaled(10.228, 0.23, 0.282, 0.286, 0.008),    # u=5 flat center tangent lock
        scaled(10.228, 0.00, 0.000, 0.000, 0.000),    # u=6 centerline closure (z=0)
    ]


def _rake_dx(y):
    """Smooth raked bullet-commuter forehead/windshield profile (railfile_2021_side.jpg).

    Peak belly at y=1.18 m (white smile chin lip) gives dx=+0.022 -> max X=10.2500 m -> exact 20.0000 m lead length.
    Windscreen rakes smoothly back ~0.26 m and forehead rolls continuously back into roof crown.
    """
    if y >= 1.18:
        t = min(1.0, (y - 1.18) / (3.62 - 1.18))
        return 0.022 - 0.245 * (t ** 1.25) - 0.340 * (t ** 4.2)
    t = min(1.0, (1.18 - y) / max(0.1, 1.18 - 0.34))
    return 0.022 - 0.080 * (t ** 1.65)


class Nose2020(Loft):
    """Compound-curved Tokyu 2020 FRP nose built on common/section_loft.Loft."""

    def __init__(self):
        super().__init__(_build_stations())

    def point(self, u, v, side=1):
        p = super().point(u, v, side)
        t = max(0.0, min(1.0, (p.x - 9.150) / 1.078))
        w = t * t * (3.0 - 2.0 * t)
        return V((p.x + _rake_dx(p.y) * w, p.y, p.z))

    def normal(self, u, v, side=1):
        p = self.point(u, v, side)
        if abs(p.z) < 0.002 or u >= self.u_max - 1e-4:
            dv = self.point(u, min(self.v_max, v + 0.006), 1) - self.point(u, max(0.0, v - 0.006), 1)
            n = V((-dv.y, dv.x, 0.0)).normalized()
            return n if n.x >= 0 else -n
        return super().normal(u, v, side)

    def z_of(self, u, v_ref=7.0):
        return self.point(u, v_ref, 1).z

    def u_for_z(self, z_target, v_ref=7.0, lo=0.0, hi=None):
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

    def v_for_y(self, u, y_target, lo=0.0, hi=11.0):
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

    def u_for_x(self, x_target, v_ref=7.0):
        """Find u along side cheek (for side cab window & green S-curve placement)."""
        if x_target <= self.point(0.0, v_ref, 1).x:
            return 0.0
        if x_target >= self.point(self.u_max, v_ref, 1).x:
            return self.u_max
        a, b = 0.0, self.u_max
        for _ in range(28):
            mid = 0.5 * (a + b)
            if self.point(mid, v_ref, 1).x < x_target:
                a = mid
            else:
                b = mid
        return 0.5 * (a + b)

    def place_zy(self, z, y, lift=0.0):
        s = 1 if z >= 0 else -1
        u = self.u_for_z(abs(z))
        v = self.v_for_y(u, y)
        p = self.point(u, v, s)
        n = self.normal(u, v, s)
        return p + n * lift

    def frame_zy(self, z, y):
        """Return (point, normal, right, up) tangent frame on nose surface at (z, y)."""
        s = 1 if z >= 0 else -1
        u = self.u_for_z(abs(z))
        v = self.v_for_y(u, y)
        p = self.point(u, v, s)
        n = self.normal(u, v, s)
        right = UP_V.cross(n)
        if right.length < 1e-6:
            right = V((0, 0, -1))
        else:
            right.normalize()
        up = n.cross(right).normalized()
        return p, n, right, up

    def emit(self, batch, name):
        """Apply exact analytic vertex normals from the Loft surface (zero faceting on clearcoat)."""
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


def _mask_top_y(z_abs):
    """Full-brow glossy black shield top arching smoothly into the roof crown (front_5619.jpg / 2141F)."""
    if z_abs <= 0.72:
        return 3.595 - 0.025 * ((z_abs / 0.72) ** 2.0)
    t = min(1.0, (z_abs - 0.72) / (_MASK_Z_OUT - 0.72))
    return 3.570 - 0.250 * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)


def _mask_bot_y(z_abs):
    """Smiling U-shaped bottom edge of the glossy black shield mask (verified on 2141F & front_5619)."""
    t = min(1.0, z_abs / _MASK_Z_OUT)
    return 1.175 + 0.545 * (t ** 2.15)


def _mask_outline_zy(n_top=28, n_side=10, n_bot=28):
    pts = []
    for i in range(n_bot + 1):
        z = -_MASK_Z_OUT + 2.0 * _MASK_Z_OUT * i / n_bot
        pts.append((z, _mask_bot_y(abs(z))))
    yb = _mask_bot_y(_MASK_Z_OUT)
    yt = _mask_top_y(_MASK_Z_OUT)
    for i in range(1, n_side):
        t = i / n_side
        pts.append((_MASK_Z_OUT, yb + (yt - yb) * t))
    for i in range(n_top + 1):
        z = _MASK_Z_OUT - 2.0 * _MASK_Z_OUT * i / n_top
        pts.append((z, _mask_top_y(abs(z))))
    for i in range(1, n_side):
        t = i / n_side
        pts.append((-_MASK_Z_OUT, yt - (yt - yb) * t))
    return pts


def _fill_zy(m, k, loft, outer, holes=(), step=.045, lift=0.0, uv=None):
    rings = [dense(outer, step), *[dense(h, step) for h in holes]]
    pts, edges = [], []
    for r in rings:
        st = len(pts)
        pts += r
        edges += [(st + i, st + (i + 1) % len(r)) for i in range(len(r))]
    zs, ys = [p[0] for p in outer], [p[1] for p in outer]
    border = [p for r in rings for p in r]
    nz = max(1, round((max(zs) - min(zs)) / step))
    ny = max(1, round((max(ys) - min(ys)) / (step * 1.5)))
    for i in range(1, nz):
        for j in range(1, ny):
            p = (min(zs) + (max(zs) - min(zs)) * i / nz, min(ys) + (max(ys) - min(ys)) * j / ny)
            if inside(p, rings[0]) and not any(inside(p, h) for h in rings[1:]) and \
                    min((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 for q in border) > (step * .45) ** 2:
                pts.append(p)
    verts, _, faces, *_ = delaunay_2d_cdt([Vector(p) for p in pts], edges, [], 0, 1e-6)
    for f in faces:
        q = [verts[i] for i in f]
        c = (sum(p.x for p in q) / len(q), sum(p.y for p in q) / len(q))
        if not inside(c, rings[0]) or any(inside(c, h) for h in rings[1:]):
            continue
        area = sum(a.x * b.y - b.x * a.y for a, b in zip(q, q[1:] + q[:1]))
        q = q[::-1] if area > 0 else q
        m.face(k, [tuple(loft.place_zy(p.x, p.y, lift)) for p in q], uv and [uv(p.x, p.y) for p in q])


def _ring_zy(loft, pts, lift=0.0):
    return [tuple(loft.place_zy(z, y, lift)) for z, y in pts]


def _frame_zy(m, k, loft, pts, w, t, back=0.0):
    r = min(w * .3, .008)
    rows = [(0, back), (0, t * .55), (r * .35, t * .88), (r, t), (w - r, t), (w - r * .35, t * .88), (w, t * .55), (w, back)]
    rings = [_ring_zy(loft, offset(pts, -a), b) for a, b in rows]
    for a, b in zip(rings, rings[1:]):
        m.join(k, b, a)


def _build_frp_shell(loft):
    """Build smooth compound-curved clearcoated white FRP nose shell (roof top + white cheek pillars + chin)."""
    skin_b = Batch()
    u_mask = loft.u_for_z(_MASK_Z_OUT)

    def roof_cap(u):
        # Grey roof matches body roof from v=0..2.2 behind the black forehead brow
        return (0.0, 2.2)

    def mask_band(u):
        z = loft.z_of(u)
        return (loft.v_for_y(u, _mask_top_y(z)), loft.v_for_y(u, _mask_bot_y(z)))

    # Behind the black shield, keep upper roof in roof-grey; white FRP covers cheeks & below smile arc.
    bands = [
        (0.0, u_mask, roof_cap, (skin_b, "roof")),
        (u_mask, loft.u_max, mask_band, None),
    ]
    loft.skin((skin_b, "front_white"), bands, steps=30, across=12)
    return skin_b


def _lower_bumper_and_skirt(loft, n, m):
    """Sculpted white lower bumper fairing (Y=0.34..1.02 m) + recessed dark coupler mouth (Y=0.62..1.14 m)
    + continuous emerald-teal/mint lower chin ribbon + Shibata coupler (Y=0.88 m, face X=10.47 m).
    Matches front_5619.jpg, quarter_2141F.jpg, quarter_2122F.jpg, and railfile_2021_side.jpg."""

    # Sample plan curve from loft bottom edge (v=11, y=1.02 m) from u=0.0 to u_max for both sides
    # Note: u=0 is at x=9.15, z=1.386; u=u_max is at x=10.24, z=0.
    n_seg = 28
    us = [loft.u_max * i / n_seg for i in range(n_seg + 1)]
    # Build ordered full-width sequence from z=-1.386 (right) -> z=0 -> z=+1.386 (left)
    prof = []
    for u in us:
        p = loft.point(u, 11.0, -1)
        prof.append((u, p.x, p.z))
    for u in us[-2::-1]:
        p = loft.point(u, 11.0, 1)
        prof.append((u, p.x, p.z))

    def lower_pt(u, px, pz, y, tuck=0.0):
        """Continue the smooth nose plan curve below y=1.02 down to y=0.30 with gentle chin tuck."""
        t = max(0.0, min(1.0, (px - 9.150) / 1.078))
        w = t * t * (3.0 - 2.0 * t)
        # Additional vertical chin tuck below y=1.02
        dy_t = max(0.0, min(1.0, (1.02 - y) / 0.70))
        dx_tuck = -0.095 * (dy_t ** 1.55) * w - tuck * w
        # Subtle lateral narrowing toward the bottom skirt lip (~3.5 cm)
        z_scale = 1.0 - 0.028 * (dy_t ** 1.3)
        return (px + dx_tuck, y, pz * z_scale)

    def skirt_bot_y(u):
        # Sweeps smoothly down from y=1.02 at body seam (u=0) to y=0.34 across the full front cheeks & chin (u>=1.45)
        t = max(0.0, min(1.0, u / 1.45))
        s = t * t * (3.0 - 2.0 * t)
        return 1.02 - 0.68 * s

    def mouth_top_y(z_abs):
        # Just below the crisp thin white smile rim
        return _mask_bot_y(min(z_abs, _MASK_Z_OUT)) - 0.036

    def mouth_bot_y(z_abs):
        # Compact central recessed coupler mouth (|z|<=0.56 m): y=0.61 at center, rising smoothly into full white cheeks
        t = min(1.0, z_abs / 0.56)
        return 0.610 + 0.640 * (t ** 2.2)

    # 1) Thin crisp white smile rim hugging the underside of the black shield (y = mask_bot - 0.036 .. mask_bot + 0.004)
    smile_n = 36
    s_top, s_bot = [], []
    for i in range(smile_n + 1):
        z = -_MASK_Z_OUT + 2.0 * _MASK_Z_OUT * i / smile_n
        ym = _mask_bot_y(abs(z))
        s_top.append(tuple(loft.place_zy(z, ym + 0.004, 0.0022)))
        s_bot.append(tuple(loft.place_zy(z, ym - 0.038, 0.0022)))
    m.strip("front_white", s_bot, s_top)

    # 2) Continuous sculpted white lower bumper fairing across the FULL curved nose width (z=-1.386..+1.386),
    # with only the compact central coupler mouth (|z|<=0.56 m) recessed darkly between smile arc and white chin!
    #   band 0: y=1.02 -> y_mb (full white curved corner cheeks outside |z|>0.56; recessed black mouth inside |z|<=0.56)
    #   band 1: white bumper upper chin (y_mb -> y_gtop)
    #   band 2: mint thin highlight (y_gtop -> y_ghi) across front chin (white on outer cheek where S-curve sweeps in)
    #   band 3: emerald green ribbon (y_ghi -> y_gbot) across front chin (white on outer cheek where S-curve sweeps in)
    #   band 4: white lower bumper lip (y_gbot -> yb)
    #   band 5: recessed dark charcoal under-skirt (yb -> yb - 0.09)
    y_rows_outer = []
    y_rows_inner = []
    for band_idx in range(7):
        row_o, row_i = [], []
        for u, px, pz in prof:
            za = abs(pz)
            yb = skirt_bot_y(u)
            y_mb = min(1.02, mouth_bot_y(za))
            # Front chin green+mint band runs cleanly horizontally across the lower bumper (y=0.415..0.545)
            # and curves smoothly up around the front corners (za = 0.85..1.25) to meet the side S-curve!
            t_corner = max(0.0, min(1.0, (za - 0.82) / 0.44))
            y_gbot = max(yb + 0.060, 0.415 + 0.36 * (t_corner ** 1.75))
            y_ghi = y_gbot + 0.100
            y_gtop = y_ghi + 0.026
            ys = [
                1.02,
                max(yb + 0.195, min(1.02, y_mb)),
                max(yb + 0.180, min(1.02, y_gtop)),
                max(yb + 0.154, min(1.02, y_ghi)),
                max(yb + 0.060, min(1.02, y_gbot)),
                yb,
                max(0.24, yb - 0.09),
            ]
            y = ys[band_idx]
            tuck = 0.040 if band_idx == 6 else 0.0
            row_o.append(lower_pt(u, px, pz, y, tuck=tuck))
            row_i.append(lower_pt(u, px, pz, y, tuck=tuck + 0.040))
        y_rows_outer.append(row_o)
        y_rows_inner.append(row_i)

    for i in range(len(prof) - 1):
        za_mid = 0.5 * (abs(prof[i][2]) + abs(prof[i + 1][2]))
        if za_mid > 0.56:
            # Smooth continuous white curved cheek flowing unbroken from Loft v=11 down into lower bumper!
            m.face("front_white", [y_rows_outer[0][i], y_rows_outer[0][i + 1], y_rows_outer[1][i + 1], y_rows_outer[1][i]])
            m.face("graphite", [y_rows_inner[1][i], y_rows_inner[1][i + 1], y_rows_inner[0][i + 1], y_rows_inner[0][i]])
        else:
            # Compact recessed dark black coupler mouth (|z| <= 0.56 m, set back 0.09 m behind bumper lip)
            p00 = lower_pt(prof[i][0], prof[i][1], prof[i][2], mouth_top_y(abs(prof[i][2])), tuck=0.090)
            p10 = lower_pt(prof[i + 1][0], prof[i + 1][1], prof[i + 1][2], mouth_top_y(abs(prof[i + 1][2])), tuck=0.090)
            p11 = lower_pt(prof[i + 1][0], prof[i + 1][1], prof[i + 1][2], mouth_bot_y(abs(prof[i + 1][2])), tuck=0.090)
            p01 = lower_pt(prof[i][0], prof[i][1], prof[i][2], mouth_bot_y(abs(prof[i][2])), tuck=0.090)
            m.face("front_mask", [p00, p10, p11, p01])
            m.face("front_mask", [p01, p11, y_rows_outer[1][i + 1], y_rows_outer[1][i]])
            q0 = tuple(loft.place_zy(prof[i][2], mouth_top_y(abs(prof[i][2])), 0.001))
            q1 = tuple(loft.place_zy(prof[i + 1][2], mouth_top_y(abs(prof[i + 1][2])), 0.001))
            m.face("front_mask", [q0, q1, p10, p00])

    # Emit bands 1..5; on far rear side cheeks (za > 1.24) bands 2&3 stay front_white so the diagonal S-curve is clean!
    band_mats = ["front_white", "front_mint", "front_green", "front_white", "graphite"]
    for b_idx, mat in enumerate(band_mats, start=1):
        for i in range(len(prof) - 1):
            za_mid = 0.5 * (abs(prof[i][2]) + abs(prof[i + 1][2]))
            use_mat = "front_white" if (b_idx in (2, 3) and za_mid > 1.24) else mat
            m.face(use_mat, [y_rows_outer[b_idx][i], y_rows_outer[b_idx][i + 1], y_rows_outer[b_idx + 1][i + 1], y_rows_outer[b_idx + 1][i]])
            m.face("graphite", [y_rows_inner[b_idx + 1][i], y_rows_inner[b_idx + 1][i + 1], y_rows_inner[b_idx][i + 1], y_rows_inner[b_idx][i]])
    # Close bottom edge of under-skirt
    m.strip("graphite", y_rows_outer[6], y_rows_inner[6])

    # Bold continuous emerald-teal + mint S-curve ribbon sweeping seamlessly from body cantrail (X=9.15, Y=2.95..3.16)
    # down behind the teardrop cab side window to merge seamlessly into the lower corner bumper green band!
    for s in BOTH:
        n_sc = 28
        top_mint, mid_g, bot_g = [], [], []
        for i in range(n_sc + 1):
            t = i / n_sc
            # Smooth S-curve in (x, y) from cantrail (9.15, 3.04) down-forward to corner bumper join (9.88, 0.72)
            st = t * t * (3.0 - 2.0 * t)
            x_c = 9.150 + 0.730 * (t ** 0.90)
            y_c = 3.038 - 2.318 * st
            # Match cantrail band thickness (~0.175 m emerald + ~0.035 m mint) tapering gracefully to corner bumper
            w_g = 0.088 - 0.032 * t
            w_m = 0.034 - 0.008 * t
            # Offset along normal to curve so diagonal band never thins out on steep descent!
            slope_boost = 1.0 + 0.55 * sin(pi * t)
            dy_g = w_g * slope_boost
            dy_m = w_m * slope_boost
            if y_c >= 1.04:
                u = loft.u_for_x(x_c, 7.0)
                def _s_pt(yv):
                    v = loft.v_for_y(u, max(1.02, min(3.46, yv)))
                    return tuple(loft.point(u, v, s) + loft.normal(u, v, s) * 0.0030)
                top_mint.append(_s_pt(y_c + dy_g + dy_m))
                mid_g.append(_s_pt(y_c + dy_g))
                bot_g.append(_s_pt(y_c - dy_g))
            else:
                u = loft.u_for_x(x_c, 10.5)
                p = loft.point(u, 11.0, s)
                nrm = loft.normal(u, 11.0, s)
                def _l_pt(yv):
                    q = lower_pt(u, p.x, p.z, max(skirt_bot_y(u) + 0.045, yv))
                    return (q[0] + nrm.x * 0.0030, q[1] + nrm.y * 0.0030, q[2] + nrm.z * 0.0030)
                top_mint.append(_l_pt(y_c + dy_g + dy_m))
                mid_g.append(_l_pt(y_c + dy_g))
                bot_g.append(_l_pt(y_c - dy_g))
        if s > 0:
            m.strip("front_mint", mid_g, top_mint)
            m.strip("front_green", bot_g, mid_g)
        else:
            m.strip("front_mint", top_mint, mid_g)
            m.strip("front_green", mid_g, bot_g)

    # Shibata tightlock coupler protruding cleanly from the recessed black coupler mouth (Y=0.88 m, face X=10.47 m)
    c = n["coupler"]
    cx, cy = c["face"], c["y"]
    for s in BOTH:
        m.tube("rubber", [(cx - 0.56, cy + 0.06, s * 0.24), (cx - 0.44, cy - 0.14, s * 0.26), (cx - 0.48, cy - 0.24, s * 0.19)], 0.013, 8)
        m.box("cast", cx - 0.48, cy - 0.25, s * 0.19, 0.036, 0.036, 0.036, 0.005)
    m.rod("cast", (cx - 0.72, cy, 0), (cx - 0.14, cy, 0), 0.075, 22)
    m.box("graphite", cx - 0.12, cy, 0, 0.20, 0.26, 0.24, 0.03, 4)
    m.box("cast", cx - 0.14, cy - 0.20, 0, 0.18, 0.11, 0.22, 0.02, 3)
    for dz in (-0.065, 0.0, 0.065):
        m.rod("alloy", (cx - 0.05, cy - 0.20, dz), (cx - 0.03, cy - 0.20, dz), 0.011, 10)
    face = [(-0.13, 0.15), (-0.09, 0.18), (0.09, 0.18), (0.13, 0.15), (0.13, -0.15), (-0.13, -0.15)]
    m.solid("rusty", *[[(u, cy + b, a) for a, b in face] for u in (cx - 0.034, cx - 0.004)])
    m.lathe("cast", (cx - 0.010, cy, 0.052), (1, 0, 0), [(0, 0.066), (0.016, 0.058), (0.030, 0.034), (0.004, 0.020)], 24)
    m.lathe("rubber", (cx - 0.004, cy, -0.064), (1, 0, 0), [(0, 0.044), (0.002, 0.044)], 20)


def _cab_side_windows(loft, m, glass):
    """Slanted teardrop black cab side windows on the curved white front cheeks (side_lead_5673.jpg / railfile_2021)."""
    for s in BOTH:
        # Four corners in (x, y) on the nose cheek: front edge parallels the raked windshield!
        poly_xy = loop([
            (9.26, 1.94, 0.055),
            (9.80, 1.94, 0.085),
            (9.58, 2.86, 0.085),
            (9.26, 2.86, 0.055),
        ], n=6)
        inner_xy = offset(poly_xy, -0.028)

        def _proj(pts, lift):
            out = []
            for x, y in pts:
                u = loft.u_for_x(x, 7.0)
                v = loft.v_for_y(u, y)
                out.append(tuple(loft.point(u, v, s) + loft.normal(u, v, s) * lift))
            return out

        outer_3 = _proj(poly_xy, 0.0026)
        inner_3 = _proj(inner_xy, 0.0032)
        if s > 0:
            m.join("rubber", outer_3, inner_3)
            glass.face("cab_glass", inner_3)
        else:
            m.join("rubber", inner_3, outer_3)
            glass.face("cab_glass", inner_3[::-1])


def _lamps_and_signs(loft, m, glass):
    """6 headlamp clusters + 2 circular red tail lamps + upper 288x48 LED + gangway 96x24 run number.
    - 4 lower headlamp clusters on mat_v3_head (lit daytime, smoked unlit on rear)
    - 2 upper high-beam clusters on head_high (unlit smoked-silver 7-LED daytime)
    - 2 circular red tail lamps on mat_v3_tail flanking the upper LED destination sign.
    """
    # 1) Upper 288x48 LED destination sign (centered at z=0, y=3.27 m, w=1.08 m, h=0.18 m -> exact 6.00:1)
    p, nrm, right, up = loft.frame_zy(0.0, 3.27)
    c = p + nrm * (_MASK_RECESS + 0.003)
    sb = Batch()
    sb.panel("sign_case", c + nrm * 0.001, right, up, 1.12, 0.21)
    sb.panel("destination", c + nrm * 0.004, right, up, 1.08, 0.18)
    sb.emit("sign_dest_front")

    # 2) Gangway upper-left 96x24 run number LED (z=+0.74 m, y=2.84 m, w=0.28 m, h=0.07 m -> exact 4.00:1)
    p, nrm, right, up = loft.frame_zy(0.74, 2.84)
    c = p + nrm * (_MASK_RECESS - 0.003)
    rb = Batch()
    rb.panel("sign_case", c + nrm * 0.001, right, up, 0.30, 0.09)
    rb.panel("front_run", c + nrm * 0.004, right, up, 0.28, 0.07)
    rb.emit("sign_type_front")

    # 3) 2 Circular RED tail lamps flanking the upper LED sign (z=+/-0.64 m, y=3.27 m, mat_v3_tail)
    for s, side in SIDES:
        tb = Batch()
        p, nrm, right, up = loft.frame_zy(s * 0.64, 3.27)
        c = p + nrm * (_MASK_RECESS + 0.002)
        m.rod("lamp_case", c - nrm * 0.010, c + nrm * 0.003, 0.056, 22)
        tb.rod("tail", c - nrm * 0.004, c + nrm * 0.0055, 0.046, 24)
        glass.rod("lamp_cover", c + nrm * 0.0055, c + nrm * 0.0085, 0.054, 22)
        tb.emit("light_tail_" + side)

    # 4) 2 Upper High-Beam 7-LED clusters outboard of tail lamps (z=+/-0.84 m, y=3.24 m, head_high)
    for s, side in SIDES:
        p, nrm, right, up = loft.frame_zy(s * 0.84, 3.24)
        c = p + nrm * (_MASK_RECESS + 0.002)
        m.rod("lamp_case", c - nrm * 0.010, c + nrm * 0.003, 0.062, 22)
        m.panel("head_high", c + nrm * 0.0045, right, up, 0.110, 0.110)
        glass.rod("lamp_cover", c + nrm * 0.0055, c + nrm * 0.0085, 0.060, 22)

    # 5) 4 Lower Headlamp Clusters (outer 7-LED flower + inner 2x2) on mat_v3_head
    # UV left half [0..0.5] = 7-LED flower; UV right half [0.5..1.0] = 2x2 4-LED cluster
    for s, side in SIDES:
        hb = Batch()
        for kind, z_abs, yc, w, h, u0, u1 in (
            ("outer", 0.91, 1.54, 0.145, 0.145, 0.0, 0.5),
            ("inner", 0.69, 1.38, 0.115, 0.088, 0.5, 1.0),
        ):
            p, nrm, right, up = loft.frame_zy(s * z_abs, yc)
            c = p + nrm * (_MASK_RECESS + 0.003)
            bezel_pts = [c + right * a + up * e + nrm * 0.002 for a, e in outline(w + 0.018, h + 0.018, min(w, h) * 0.42, 8)]
            back_pts = [pt - nrm * 0.014 for pt in bezel_pts]
            m.join("lamp_case", back_pts, bezel_pts)
            # Custom UV quad for exact left/right half of head.png
            hw, hh = w * 0.5, h * 0.5
            q0 = c - right * hw - up * hh + nrm * 0.0055
            q1 = c + right * hw - up * hh + nrm * 0.0055
            q2 = c + right * hw + up * hh + nrm * 0.0055
            q3 = c - right * hw + up * hh + nrm * 0.0055
            hb.face("head", [tuple(q0), tuple(q1), tuple(q2), tuple(q3)], [(u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0)])
            glass.panel("lamp_cover", c + nrm * 0.0085, right, up, w + 0.010, h + 0.010)
        hb.emit("light_head_" + side)


def _wipers_loft(loft, n):
    """3 parallel wipers (1 on left gangway pane + 2 on wide right driver pane), all tilting '\\'."""
    for item in n["wipers"]:
        w = Batch()
        pz, py = item["pivot"]
        tz, ty = item["tip"]

        def pt(z, y, lift):
            return loft.place_zy(z, y, _MASK_RECESS + lift)

        base = pt(pz, py - 0.03, 0.003)
        top_p = pt(pz, py, 0.038)
        tip = pt(tz, ty, 0.034)
        w.rod("rubber", base, top_p, 0.018, 12)
        w.box("cast", base.x, base.y - 0.010, base.z, 0.036, 0.032, 0.040, 0.006, 2)
        w.rod("frit", top_p, tip, 0.010, 10)
        bl = item["blade"]
        a = pt(tz - bl[0] * 0.5, ty - bl[1] * 0.5, 0.022)
        b = pt(tz + bl[0] * 0.5, ty + bl[1] * 0.5, 0.022)
        w.rod("rubber", a, b, 0.012, 10)
        w.rod("frit", top_p, a, 0.006, 8)
        w.box("cast", tip.x, tip.y, tip.z, 0.020, 0.028, 0.024, 0.005)
        w.emit("cab_wiper_" + item["name"], tuple(base))


def _front_decals(loft, n, fit):
    """White car number (2041) on lower-right (-Z) glossy black shield above white smile arc."""
    for d in n.get("decals", []):
        rx, ry, rw, rh = d["rect"]
        inset_px = 3.0
        u0 = (rx + inset_px) / 2048.0
        u1 = (rx + rw - inset_px) / 2048.0
        v0 = 1.0 - (ry + rh - inset_px) / 2048.0
        v1 = 1.0 - (ry + inset_px) / 2048.0
        segs = 6
        z0 = d["z"] + d["w"] * 0.5
        z1 = d["z"] - d["w"] * 0.5
        y0 = d["y"] - d["h"] * 0.5
        y1 = d["y"] + d["h"] * 0.5
        lift = _MASK_RECESS + 0.004
        bot_pts, top_pts, us = [], [], []
        for i in range(segs + 1):
            t = i / segs
            z = z0 + (z1 - z0) * t
            bot_pts.append(tuple(loft.place_zy(z, y0, lift)))
            top_pts.append(tuple(loft.place_zy(z, y1, lift)))
            us.append(u0 + (u1 - u0) * t)
        for i in range(segs):
            fit.face("decals", [bot_pts[i], bot_pts[i + 1], top_pts[i + 1], top_pts[i]],
                     [(us[i], v0), (us[i + 1], v0), (us[i + 1], v1), (us[i], v1)])


def _front_antennas(car):
    """Train radio antenna behind front roof brow (quarter_2141F.jpg)."""
    m = Batch()
    y0 = camber(car, 0)
    ax = 8.92
    m.rod("graphite", (ax, y0 - 0.01, 0), (ax, y0 + 0.06, 0), 0.09, 20)
    m.rod("graphite", (ax, y0 + 0.06, 0), (ax, y0 + 0.25, 0), 0.032, 14)
    m.box("graphite", ax - 0.07, y0 + 0.27, 0, 0.22, 0.048, 0.042, 0.010, 3)
    m.emit("roof_front_antennas")


def _build_front(car):
    n = car["nose"]
    loft = Nose2020()
    skin_b = _build_frp_shell(loft)
    loft.emit(skin_b, "cab_front_assembly")

    mask_b, glass_b, fit_b = Batch(), Batch(), Batch()
    mask_outer = _mask_outline_zy()
    mask_b.join("rubber", _ring_zy(loft, mask_outer, _MASK_RECESS), _ring_zy(loft, mask_outer, 0.0005))

    # Asymmetric 2-pane windshield + upper arched LED/lamp glass band (front_5624.jpg & 2141F)
    w_left = loop([
        (0.45, 1.96, 0.05), (1.03, 1.96, 0.06),
        (1.03, 2.96, 0.09), (0.45, 2.96, 0.05),
    ], n=6)
    w_right = loop([
        (-1.03, 1.96, 0.06), (0.29, 1.96, 0.05),
        (0.29, 2.96, 0.05), (-1.03, 2.96, 0.09),
    ], n=6)
    w_brow = loop([
        (-0.96, 3.12, 0.05), (0.96, 3.12, 0.05),
        (0.92, 3.41, 0.07), (-0.92, 3.41, 0.07),
    ], n=6)

    _fill_zy(mask_b, "front_mask", loft, mask_outer, [w_left, w_right, w_brow], step=.045, lift=_MASK_RECESS)
    for wp in (w_left, w_right):
        _frame_zy(mask_b, "rubber", loft, wp, 0.020, 0.008, _MASK_RECESS - 0.004)
        _fill_zy(glass_b, "cab_glass", loft, offset(wp, -0.015), step=.055, lift=_MASK_RECESS - 0.006)
        mask_b.join("rubber", _ring_zy(loft, offset(wp, -0.017), _MASK_RECESS - 0.014),
                    _ring_zy(loft, offset(wp, -0.013), _MASK_RECESS + 0.001))

    # Upper arched display/lamp glazing (dark backing + clear flush cover glass)
    _fill_zy(mask_b, "sign_case", loft, w_brow, step=.05, lift=_MASK_RECESS - 0.008)
    _frame_zy(mask_b, "rubber", loft, w_brow, 0.016, 0.006, _MASK_RECESS - 0.004)
    _fill_zy(glass_b, "lamp_cover", loft, offset(w_brow, -0.012), step=.05, lift=_MASK_RECESS + 0.009)

    # Vertical gangway door seam lines on left (+Z) side of black shield
    for uz in (0.37, 1.09):
        yb = _mask_bot_y(uz) + 0.015
        seam_pts = [tuple(loft.place_zy(uz, yb + (3.06 - yb) * i / 12.0, _MASK_RECESS + 0.0022)) for i in range(13)]
        fit_b.tube("rubber", seam_pts, 0.0028, 6)

    _lower_bumper_and_skirt(loft, n, fit_b)
    _cab_side_windows(loft, fit_b, glass_b)
    _lamps_and_signs(loft, fit_b, glass_b)
    _wipers_loft(loft, n)
    _front_decals(loft, n, fit_b)

    mask_b.emit("cab_front_mask")
    glass_b.emit("cab_windscreen")
    fit_b.emit("cab_front_fittings")
    _front_antennas(car)


def _hvac_2020(node, cx):
    """Single centered brushed-silver roof HVAC unit (~5.10 m long, matched to railfile_2921_2.jpg)."""
    m = Batch()
    half_l, half_w, base, top = 2.55, 0.94, 3.56, 3.99
    n = 18

    def sec(w, high, k=3.0):
        out = []
        for i in range(n + 1):
            t = pi * i / n
            c, q = cos(t), sin(t)
            out.append((base + (high - base) * abs(q) ** (2 / k), -w * (abs(c) ** (2 / k)) * (1 if c > 0 else -1)))
        return [(base - 0.06, -w), *out, (base - 0.06, w)]

    rows = [
        [(cx - half_l, y, z) for y, z in sec(half_w * 0.90, base + (top - base) * 0.76, 2.5)],
        [(cx - half_l + 0.22, y, z) for y, z in sec(half_w, top, 3.0)],
        [(cx + half_l - 0.22, y, z) for y, z in sec(half_w, top, 3.0)],
        [(cx + half_l, y, z) for y, z in sec(half_w * 0.90, base + (top - base) * 0.76, 2.5)],
    ]
    for a, b in zip(rows, rows[1:]):
        m.strip("hvac", a, b)
    m.face("hvac", rows[0][::-1])
    m.face("hvac", rows[-1])
    for s in BOTH:
        for dx in (-1.18, 1.18):
            u = cx + dx
            m.box("alloy", u, base + 0.20, s * (half_w + 0.004), 1.88, 0.25, 0.010, 0.003)
            for row in range(5):
                m.box("rubber", u, base + 0.10 + row * 0.046, s * (half_w + 0.009), 1.74, 0.018, 0.004, 0.001)
    for dx in (-1.45, 0.0, 1.45):
        m.rod("graphite", (cx + dx, top + 0.001, 0), (cx + dx, top + 0.008, 0), 0.34, 28)
        for i in range(9):
            dz = (i - 4) * 0.065
            hl = max(0.04, (0.34 ** 2 - dz * dz) ** 0.5)
            m.box("hvac", cx + dx, top + 0.011, dz, 2 * hl, 0.006, 0.012)
    m.emit(node, (cx, base, 0))


def build(car):
    bogie_2020.replace(car)
    for item in car.get("roofUnits", []):
        _hvac_2020(item["node"], item["x"])
    if car.get("nose"):
        _build_front(car)
        cab_desk.build(car)
