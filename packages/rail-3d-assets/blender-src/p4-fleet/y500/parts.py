r"""Yokohama Minatomirai Railway Y500 series (set Y512F):
- Compound-curved metallic sky-blue FRP front built on common/section_loft.Loft
  (generous 3D rounded brow & upper shoulders, smooth plan shoulder taper-back,
  recessed glossy black 3-pane upper mask with concentric rounded corners)
- Offset-left tall gangway door (2019+ large window; NO circular M logo)
- Edge-to-edge flush navy waist band + curved tapered white-to-gold yellow band
- Upper outer corner 4x2 rounded-capsule LED headlamps + lower outer horizontal 6-cell red slit tail lamps
- 2 parallel wipers (bottom-right pivot tilting \), swept royal blue chevron prow skirt, Shibata coupler
- Single long brushed-silver HVAC unit centered on roof (side_y504.jpg)
- Bespoke brushed-aluminum single-arm pantograph on blue plinth (panto_roof.jpg)
- Flowing continuous S-wave blue->light-blue->yellow side livery matched to Y504-side-tsunashima.jpg
  (including moving flush lower-wave overlay on Door 1 leaves; omitted between cars 4 and 5).

NO circular M corporate logo, no BayStars headmark, no commercial ads.
"""
import bmesh
import bogie_y500
import bpy
import cab_desk
from kit import BOTH, SIDES, UP, Batch, V, cos, material, outline, pi, sin, spline, xyz
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from roof import camber
from section_loft import Loft
from surface import dense, inside, loop, offset

UP_V = V(UP)

# Symmetric outer extent of the glossy black 3-pane upper mask (measured on Y511/Y507/Y502).
_MASK_Z_OUT = 1.235
_MASK_RECESS = -0.009


def _remove_obj(name):
    if name in bpy.data.objects:
        obj = bpy.data.objects[name]
        mesh = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if mesh and mesh.users == 0:
            bpy.data.meshes.remove(mesh)


def _build_stations():
    """Symmetric cross-sections (x, [(half_width, height), ...]) from crown (v=0) to bottom chin (v=12).

    Matches body.py side wall & rounded eave at x=9.480 (after inset=0.086:
    crown 3.640 -> 3.605 at z=1.254 -> eave 3.575/1.326 -> 3.535/1.370 -> 3.490/1.3885).
    Both u=0,1 sit at x=9.480 for flat side/roof tangent; u=5,6 sit at x=9.926 so dx/dz == 0 at z=0.
    """
    s0 = [
        (0.000, 3.640),  # v=0  crown
        (0.655, 3.631),  # v=1  mid roof
        (1.224, 3.605),  # v=2  outer roof (1.31 - 0.086)
        (1.312, 3.565),  # v=3  upper eave (1.398 - 0.086)
        (1.366, 3.515),  # v=4  lower eave (1.452 - 0.086)
        (1.3885, 3.460), # v=5  top wall
        (1.3885, 3.100), # v=6  upper cheek
        (1.3885, 2.550), # v=7  mid-up window
        (1.3885, 1.980), # v=8  mid-lo window
        (1.3885, 1.620), # v=9  waist
        (1.3885, 1.260), # v=10 lower apron
        (1.3860, 1.045), # v=11 chin corner
        (0.000, 1.045),  # v=12 chin center
    ]

    def scaled(x, roof_s, side_s, low_s, eave_drop=0.0):
        out = []
        for idx, (z, y) in enumerate(s0):
            if idx == 0 or idx == 12:
                out.append((0.0, y))
            elif idx <= 2:
                out.append((z * roof_s, y - eave_drop * (0.42 if idx == 2 else 0.10)))
            elif idx <= 5:
                w_drop = {3: 0.90, 4: 1.00, 5: 0.78}[idx]
                s_blend = roof_s + (side_s - roof_s) * ((idx - 2) / 3.0)
                out.append((z * s_blend, y - eave_drop * w_drop))
            elif idx <= 9:
                out.append((z * side_s, y))
            else:
                out.append((z * low_s, y))
        return (x, out)

    return [
        (9.480, s0),                                  # u=0 body seam
        (9.480, s0),                                  # u=1 flat side/roof tangent lock
        scaled(9.655, 0.82, 0.938, 0.936, 0.032),     # u=2 sweeping shoulder taper-back
        scaled(9.812, 0.64, 0.794, 0.790, 0.062),     # u=3 lush rounded corner pillar
        scaled(9.900, 0.44, 0.552, 0.548, 0.038),     # u=4 gently convex front face
        scaled(9.926, 0.22, 0.275, 0.275, 0.010),     # u=5 flat center tangent lock (dx/dz = 0)
        scaled(9.926, 0.00, 0.000, 0.000, 0.000),     # u=6 centerline closure (z=0)
    ]


def _rake_dx(y):
    """Smooth analytic forehead-dome / windscreen-rake / lower-chin-tuck profile (side_y504.jpg).

    Peak belly at y=1.60 m gives dx=+0.024 -> max X=9.9500 m -> exact body length 19.7000 m.
    Upper brow (y=3.05..3.64) rolls smoothly back ~0.34 m into the roof crown (zero boxy overhang).
    Lower chin (y=1.045..1.60) tucks gently back ~0.064 m for pillowy lower apron shading.
    """
    if y >= 1.60:
        t = min(1.0, (y - 1.60) / (3.64 - 1.60))
        return 0.024 - 0.068 * (t ** 1.25) - 0.292 * (t ** 4.8)
    t = min(1.0, (1.60 - y) / (1.60 - 1.045))
    return 0.024 - 0.064 * (t ** 1.85)


class NoseY500(Loft):
    """Compound-curved Y500 metallic sky-blue FRP nose on common/section_loft.Loft."""

    def __init__(self):
        super().__init__(_build_stations())

    def point(self, u, v, side=1):
        p = super().point(u, v, side)
        t = max(0.0, min(1.0, (p.x - 9.480) / 0.446))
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
        """Apply exact analytic vertex normals from the Loft surface (zero faceting on metallic clearcoat)."""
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
    """Generously arched upper mask contour with big soft rounded corners concentric inside FRP brow."""
    if z_abs <= 0.80:
        return 3.360 - 0.036 * ((z_abs / 0.80) ** 2.0)
    t = min(1.0, (z_abs - 0.80) / (_MASK_Z_OUT - 0.80))
    return 3.324 - 0.340 * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)


def _mask_bot_y(z_abs):
    """Bottom edge of glossy black upper mask: crisp flush line with subtle ~0.045 m lower-outer corner fillet."""
    base = 1.662 + 0.022 * ((min(z_abs, 1.18) / 1.18) ** 2.0)
    if z_abs <= 1.18:
        return base
    t = min(1.0, (z_abs - 1.18) / (_MASK_Z_OUT - 1.18))
    return base + 0.045 * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)


def _mask_outline_zy(n_top=24, n_side=8, n_bot=20):
    """Counter-clockwise closed (z, y) polygon of the symmetric rounded black 3-pane mask."""
    pts = []
    # Bottom edge: left (+z) -> right (-z) is clockwise; use (-z -> +z) on bottom, (+z -> -z) on top for CCW in (z, y)
    for i in range(n_bot + 1):
        z = -_MASK_Z_OUT + 2.0 * _MASK_Z_OUT * i / n_bot
        pts.append((z, _mask_bot_y(abs(z))))
    y_b_end = _mask_bot_y(_MASK_Z_OUT)
    y_t_end = _mask_top_y(_MASK_Z_OUT)
    for i in range(1, n_side):
        t = i / n_side
        pts.append((_MASK_Z_OUT, y_b_end + (y_t_end - y_b_end) * t))
    for i in range(n_top + 1):
        z = _MASK_Z_OUT - 2.0 * _MASK_Z_OUT * i / n_top
        pts.append((z, _mask_top_y(abs(z))))
    for i in range(1, n_side):
        t = i / n_side
        pts.append((-_MASK_Z_OUT, y_t_end - (y_t_end - y_b_end) * t))
    return pts


def _fill_zy(m, k, loft, outer, holes=(), step=.045, lift=0.0, uv=None):
    """Curved sheet in (z, y) with holes cut out, projected cleanly onto NoseY500(Loft) + lift."""
    rings = [dense(outer, step), *[dense(h, step) for h in holes]]
    pts, edges = [], []
    for r in rings:
        st = len(pts)
        pts += r
        edges += [(st + i, st + (i + 1) % len(r)) for i in range(len(r))]
    zs, ys = [p[0] for p in outer], [p[1] for p in outer]
    border = [p for r in rings for p in r]
    nz = max(1, round((max(zs) - min(zs)) / step))
    ny = max(1, round((max(ys) - min(ys)) / (step * 1.6)))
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
        # Looking at +X front: +Z is left, +Y is up -> CCW in (z, y) points toward -X, so reverse for +X outward.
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


def _build_frp_shell(loft, n):
    """Build smooth compound-curved metallic sky-blue FRP helmet shell via Loft.skin."""
    skin_b = Batch()
    u_mask = loft.u_for_z(_MASK_Z_OUT)
    tl = n["taillamps"]
    u_tl_out = loft.u_for_z(tl["zOut"])
    u_tl_in = loft.u_for_z(tl["zIn"])

    def mask_band(u):
        z = loft.z_of(u)
        return (loft.v_for_y(u, _mask_top_y(z)), loft.v_for_y(u, _mask_bot_y(z)))

    def tail_band(u):
        return (loft.v_for_y(u, tl["yIn"] + tl["halfH"]), loft.v_for_y(u, tl["yIn"] - tl["halfH"]))

    bands = [
        (u_mask, loft.u_max, mask_band, None),
        (u_tl_out, u_tl_in, tail_band, None),
    ]
    loft.skin((skin_b, "front_blue"), bands, steps=28, across=10)
    return skin_b


def _waist_bands_loft(loft, m):
    """Flush cobalt-blue left/center waist band seamlessly blending into curved white->gold yellow right accent
    (matches Y511/Y507/Y502: flush against lower black mask edge with zero corner gap)."""
    # 1) Cobalt-blue waist band: full height across left (+Z) and center, smoothly tapering out on right (-Z)
    z_l = 1.387
    z_r = -0.58
    n_steps = 24
    navy_top, navy_bot = [], []
    for i in range(n_steps + 1):
        z = z_r + (z_l - z_r) * i / n_steps
        y_top = _mask_bot_y(min(abs(z), _MASK_Z_OUT)) + 0.003
        if z >= 0.0:
            h = 0.088
        else:
            t = min(1.0, abs(z) / abs(z_r))
            h = 0.088 * max(0.0, (1.0 - t) ** 1.15)
        navy_top.append((z, y_top))
        navy_bot.append((z, y_top - h))
    for i in range(n_steps):
        p00 = tuple(loft.place_zy(navy_bot[i][0], navy_bot[i][1], .0024))
        p10 = tuple(loft.place_zy(navy_bot[i + 1][0], navy_bot[i + 1][1], .0024))
        p11 = tuple(loft.place_zy(navy_top[i + 1][0], navy_top[i + 1][1], .0024))
        p01 = tuple(loft.place_zy(navy_top[i][0], navy_top[i][1], .0024))
        m.face("front_navy", [p00, p01, p11, p10])

    # 2) Sweeping white -> cream -> vibrant gold yellow accent band on right (-Z) side [1504, 0, 512, 128]
    # Hugs flush against lower edge of black mask all the way round the right cheek (z=-1.387).
    z_start = 0.10
    z_end = -1.387
    ny = 24
    top_row, bot_row, uv_top, uv_bot = [], [], [], []
    for i in range(ny + 1):
        t = i / ny
        z = z_start + (z_end - z_start) * t
        y_mask = _mask_bot_y(min(abs(z), _MASK_Z_OUT)) + 0.003
        # Smoothly rises from lower edge of navy near center up to flush right beneath black mask on right cheek
        y_top = y_mask - 0.068 * max(0.0, 1.0 - t * 2.1) ** 1.4
        h = 0.022 + 0.062 * (t ** 0.72)
        top_row.append(tuple(loft.place_zy(z, y_top, .0032)))
        bot_row.append(tuple(loft.place_zy(z, y_top - h, .0032)))
        tex_u = (1508 + 504 * t) / 2048.0
        uv_top.append((tex_u, 1.0 - 12 / 2048.0))
        uv_bot.append((tex_u, 1.0 - 116 / 2048.0))
    for i in range(ny):
        m.face("decals", [bot_row[i], bot_row[i + 1], top_row[i + 1], top_row[i]],
               [uv_bot[i], uv_bot[i + 1], uv_top[i + 1], uv_top[i]])


def _headlamps_loft(loft, n, m, glass):
    """Two 4x2 rounded-capsule cool-white LED headlamp pods tucked inside upper glossy black mask corners."""
    hd = n["headlamps"]
    w, h = hd["w"], hd["h"]
    for s, side in SIDES:
        b = Batch()
        p, nrm, right, up = loft.frame_zy(s * hd["z"], hd["y"])
        c = p + nrm * (_MASK_RECESS + .003)
        bezel_pts = [c + right * a + up * e + nrm * .002 for a, e in outline(w + .020, h + .020, .036, 6)]
        back_pts = [pt - nrm * .014 for pt in bezel_pts]
        m.join("lamp_case", back_pts, bezel_pts)
        b.panel("head", c + nrm * .0055, right, up, w, h)
        glass.panel("lamp_cover", c + nrm * .0085, right, up, w + .010, h + .010)
        b.emit("light_head_" + side)


def _taillamps_loft(loft, n, m, glass):
    """Two slim horizontal 6-cell red slit tail-lamp bars recessed cleanly in lower metallic blue FRP apron."""
    tl = n["taillamps"]
    hh = tl["halfH"]
    for s, side in SIDES:
        z0, z1 = (tl["zIn"], tl["zOut"]) if s > 0 else (-tl["zOut"], -tl["zIn"])
        yc = tl["yIn"]
        contour = loop([
            (z0, yc - hh, .010),
            (z1, yc - hh, .010),
            (z1, yc + hh, .010),
            (z0, yc + hh, .010),
        ], n=5)
        outer_lip = offset(contour, -.001)
        inner_lip = offset(contour, -.007)
        back = -.026
        m.join("lamp_case", _ring_zy(loft, inner_lip, back), _ring_zy(loft, outer_lip, .0005))
        _fill_zy(m, "lamp_case", loft, inner_lip, step=.025, lift=back)
        # 6-cell horizontal red tail bar on mat_v3_tail
        t_loop = offset(contour, -.009)
        tail_b = Batch()
        _fill_zy(tail_b, "tail", loft, t_loop, step=.022, lift=-.007)
        tail_b.join("tail", _ring_zy(loft, t_loop, -.018), _ring_zy(loft, t_loop, -.007))
        for k in range(1, 6):
            t = k / 6.0
            zk = z0 + (z1 - z0) * t
            p0 = loft.place_zy(zk, yc - hh * .74, -.004)
            p1 = loft.place_zy(zk, yc + hh * .74, -.004)
            m.rod("lamp_case", p0, p1, .0022, 6)
        _fill_zy(glass, "lamp_cover", loft, offset(contour, -.005), step=.022, lift=.002)
        # Subtle sculpted eyebrow shadow line just above pocket (matches front_y511.jpg / quarter_y507.jpg)
        eb_pts = [tuple(loft.place_zy(z0 + (z1 - z0) * i / 8.0, yc + hh + .013, .0006)) for i in range(9)]
        m.tube("lamp_case", eb_pts, .0016, 6)
        tail_b.emit("light_tail_" + side)


def _signs_loft(loft, n):
    """Two front full-color LED displays recessed cleanly behind upper black windscreen surround."""
    for key, node_name, mat in (
        ("typeSign", "sign_type_front", "front_type"),
        ("destSign", "sign_dest_front", "destination"),
    ):
        d = n[key]
        b = Batch()
        p, nrm, right, up = loft.frame_zy(d["z"], d["y"])
        lift = _MASK_RECESS + d.get("lift", .004)
        c = p + nrm * lift
        b.panel("sign_case", c + nrm * .001, right, up, d["w"] + .018, d["h"] + .018)
        b.panel(mat, c + nrm * .004, right, up, d["w"], d["h"])
        b.emit(node_name)


def _wipers_loft(loft, n):
    """2 parallel wipers (gangway door + wide driver windscreen), bottom-right pivot tilting '\\'."""
    for item in n["wipers"]:
        w = Batch()
        pz, py = item["pivot"]
        tz, ty = item["tip"]

        def pt(z, y, lift):
            return loft.place_zy(z, y, _MASK_RECESS + lift)

        base = pt(pz, py - .04, .002)
        top_p = pt(pz, py - .01, .042)
        tip = pt(tz, ty, .036)
        w.rod("rubber", base, top_p, .022, 14)
        w.box("cast", base.x, base.y - .012, base.z, .040, .036, .046, .008, 2)
        w.rod("frit", top_p, tip, .012, 10)
        mid_a = (top_p + tip) * .5 + V((0, .014, -.016))
        w.rod("frit", top_p + V((0, .012, -.014)), mid_a, .007, 8)
        w.rod("frit", mid_a, tip, .007, 8)
        bl = item["blade"]
        a = pt(tz - bl[0] * .5, ty - bl[1] * .5, .024)
        b = pt(tz + bl[0] * .5, ty + bl[1] * .5, .024)
        w.rod("rubber", a, b, .014, 10)
        w.rod("frit", top_p, a, .007, 8)
        w.box("cast", tip.x, tip.y, tip.z, .022, .032, .028, .005)
        w.emit("cab_wiper_" + item["name"], tuple(base))


def _windscreen_decals_loft(loft, n, fit):
    """Curved decals hugging the convex windscreen cleanly (car number Y512/Y502 + '8 CARS', NO M logo!)."""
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
        lift = _MASK_RECESS + 0.002
        bot_pts, top_pts, us = [], [], []
        for i in range(segs + 1):
            t = i / segs
            z = z0 + (z1 - z0) * t
            bot_pts.append(tuple(loft.place_zy(z, y0, lift)))
            top_pts.append(tuple(loft.place_zy(z, y1, lift)))
            us.append(u0 + (u1 - u0) * t)
        for i in range(segs):
            # z decreases (+Z -> -Z), so (-Z) x (+Y) = +X outward
            fit.face("decals", [bot_pts[i], bot_pts[i + 1], top_pts[i + 1], top_pts[i]],
                     [(us[i], v0), (us[i + 1], v0), (us[i + 1], v1), (us[i], v1)])


def _skirt_and_coupler(n, m):
    """One-piece swept royal-blue chevron cowcatcher skirt (connected lower beam beneath coupler,
    compact trapezoidal notch, dark recessed under-chin shadow lip) matching Y507/Y502 photos."""
    k = n["skirt"]
    x0, y0, y1 = k["x"], k["y0"], k["y1"]
    hw, nhw = k["halfW"], k["notchHalfW"]
    y_bridge = 0.44

    def apron_x(z):
        return x0 - k["sweep"] * ((abs(z) / hw) ** 1.55)

    def bot_y(z):
        t = max(0.0, (abs(z) - 0.68) / max(1e-6, hw - 0.68))
        return y0 + 0.11 * (t ** 1.4)

    zs_all = [-hw + 2 * hw * i / 20 for i in range(21)]
    b_lo = [(apron_x(z) - .06, bot_y(z), z) for z in zs_all]
    b_mid = [(apron_x(z) + .02, y_bridge, z) for z in zs_all]
    b_lo_b = [(p[0] - .036, p[1], p[2]) for p in b_lo]
    b_mid_b = [(p[0] - .036, p[1], p[2]) for p in b_mid]
    m.strip("front_skirt", b_mid, b_lo)
    m.strip("graphite", b_lo_b, b_mid_b)
    m.strip("front_skirt", b_mid_b, b_mid)
    m.strip("front_skirt", b_lo, b_lo_b)

    for s in BOTH:
        zs_top = [nhw + .07 + (hw - (nhw + .07)) * i / 8 for i in range(9)]
        zs_bot = [nhw + (hw - nhw) * i / 8 for i in range(9)]
        r0 = [(apron_x(z) + .02, y_bridge, s * z) for z in zs_bot]
        r1 = [(apron_x(z) - .03, y1, s * z) for z in zs_top]
        r0b = [(p[0] - .036, p[1], p[2]) for p in r0]
        r1b = [(p[0] - .036, p[1], p[2]) for p in r1]
        m.strip("front_skirt", *((r0, r1) if s < 0 else (r1, r0)))
        m.strip("graphite", *((r1b, r0b) if s < 0 else (r0b, r1b)))
        m.strip("front_skirt",
                *(([(r0[0][0] - .036, r0[0][1], r0[0][2]), (r1[0][0] - .036, r1[0][1], r1[0][2])],
                   [r0[0], r1[0]]) if s > 0 else
                  ([r0[0], r1[0]],
                   [(r0[0][0] - .036, r0[0][1], r0[0][2]), (r1[0][0] - .036, r1[0][1], r1[0][2])])))
        xe_top = apron_x(hw) - .03
        xe_bot = apron_x(hw) - .06
        yb_e = bot_y(hw)
        wing = [(xe_bot, yb_e), (xe_bot - .44, yb_e + .07), (xe_top - .50, y1), (xe_top, y1)]
        m.solid("front_skirt", *[[(x, y, s * (hw - t)) for x, y in wing] for t in ((0, .036) if s > 0 else (.036, 0))])
        m.box("front_navy", apron_x(hw * .50) - .016, y_bridge - .06, s * hw * .50, .012, .055, .28, .003)

    m.box("graphite", x0 - .30, (y_bridge + y1) * .5, 0, .08, y1 - y_bridge + .06, 2 * nhw + .18, .01)
    m.box("graphite", x0 - .22, 0.96, 0, .28, 0.16, 2.26, .012)
    c = n["coupler"]
    cx, cy = c["face"], c["y"]
    for s in BOTH:
        m.tube("rubber", [(x0 - .14, .82, s * .25), (x0 - .06, .62, s * .27), (x0 - .10, .48, s * .20)], .014, 8)
        m.box("cast", x0 - .10, .47, s * .20, .036, .036, .036, .005)
    m.rod("cast", (cx - .65, cy, 0), (cx - .14, cy, 0), .078, 22)
    m.box("graphite", cx - .12, cy, 0, .20, .27, .25, .03, 4)
    m.box("cast", cx - .14, cy - .21, 0, .18, .12, .24, .02, 3)
    for dz in (-.07, 0.0, .07):
        m.rod("alloy", (cx - .05, cy - .21, dz), (cx - .03, cy - .21, dz), .012, 10)
    face = [(-.14, .16), (-.10, .19), (.10, .19), (.14, .16), (.14, -.16), (-.14, -.16)]
    m.solid("rusty", *[[(u, cy + b, a) for a, b in face] for u in (cx - .036, cx - .006)])
    m.lathe("cast", (cx - .012, cy, .055), (1, 0, 0), [(0, .070), (.016, .062), (.032, .036), (.004, .022)], 24)
    m.lathe("rubber", (cx - .006, cy, -.068), (1, 0, 0), [(0, .046), (.002, .046)], 20)


def _front_antennas(car):
    """Inverted-L train radio antenna behind front brow + offset secondary stub antenna (quarter_y502.jpg)."""
    m = Batch()
    y0 = camber(car, 0)
    ax = 9.10
    m.rod("cantrail_navy", (ax, y0 - .01, 0), (ax, y0 + .08, 0), .12, 24)
    m.rod("graphite", (ax, y0 + .08, 0), (ax, y0 + .28, 0), .040, 16)
    m.box("graphite", ax - .08, y0 + .30, 0, .24, .055, .048, .012, 3)
    y1 = camber(car, .52)
    m.rod("cantrail_navy", (8.68, y1 - .01, .52), (8.68, y1 + .05, .52), .085, 20)
    m.rod("alloy", (8.68, y1 + .05, .52), (8.68, y1 + .22, .52), .032, 14)
    m.emit("roof_front_antennas")


def _build_front(car):
    n = car["nose"]
    loft = NoseY500()
    skin_b = _build_frp_shell(loft, n)
    loft.emit(skin_b, "cab_front_assembly")

    # Recessed curved glossy black 3-pane upper mask + 3 windows + offset-left gangway door + waist bands
    mask_b, glass_b, fit_b = Batch(), Batch(), Batch()
    mask_outer = _mask_outline_zy()
    # Sleek recessed bezel lip joining FRP cutout edge (lift=0) to recessed glossy black mask (lift=_MASK_RECESS)
    mask_b.join("rubber", _ring_zy(loft, mask_outer, _MASK_RECESS), _ring_zy(loft, mask_outer, 0.0005))

    d = n["door"]
    door_hole = loop([
        (d["z0"], d["y0"], .03), (d["z1"], d["y0"], .03),
        (d["z1"], d["y1"], .04), (d["z0"], d["y1"], .04),
    ], n=6)
    w_left = loop([
        (n["winLeft"]["z0"], n["winLeft"]["y0"], .05),
        (n["winLeft"]["z1"], n["winLeft"]["y0"], .06),
        (n["winLeft"]["z1"], n["winLeft"]["y1"], .11),
        (n["winLeft"]["z0"], n["winLeft"]["y1"], .05),
    ], n=6)
    w_right = loop([
        (n["winRight"]["z0"], n["winRight"]["y0"], .06),
        (n["winRight"]["z1"], n["winRight"]["y0"], .05),
        (n["winRight"]["z1"], n["winRight"]["y1"], .05),
        (n["winRight"]["z0"], n["winRight"]["y1"], .11),
    ], n=6)

    _fill_zy(mask_b, "front_mask", loft, mask_outer, [door_hole, w_left, w_right], step=.045, lift=_MASK_RECESS)
    for wp in (w_left, w_right):
        _frame_zy(mask_b, "rubber", loft, wp, .022, .009, _MASK_RECESS - .004)
        _fill_zy(glass_b, "cab_glass", loft, offset(wp, -.016), step=.055, lift=_MASK_RECESS - .007)
        mask_b.join("rubber", _ring_zy(loft, offset(wp, -.018), _MASK_RECESS - .015),
                    _ring_zy(loft, offset(wp, -.014), _MASK_RECESS + .001))

    # Offset-left gangway door (2019+ large window, NO circular M logo!)
    leaf_poly = offset(door_hole, -.008)
    win_door = loop([
        (d["z0"] + .075, d["winY0"], .04),
        (d["z1"] - .075, d["winY0"], .04),
        (d["z1"] - .075, d["winY1"], .04),
        (d["z0"] + .075, d["winY1"], .04),
    ], n=6)
    _fill_zy(mask_b, "rubber", loft, door_hole, [offset(win_door, -.016)], .06, _MASK_RECESS - .018)
    _fill_zy(mask_b, "front_mask", loft, leaf_poly, [offset(win_door, -.006)], .055, _MASK_RECESS - .010)
    _frame_zy(mask_b, "rubber", loft, win_door, .018, .008, _MASK_RECESS - .012)
    _fill_zy(glass_b, "cab_glass", loft, offset(win_door, -.016), step=.055, lift=_MASK_RECESS - .015)

    # Flush vertical gangway door panel seams on lower FRP apron below black mask (no gap)
    for uz in (d["z0"], d["z1"]):
        seam_pts = [tuple(loft.place_zy(uz, n["foot"] + .02 + (1.665 - (n["foot"] + .02)) * i / 10.0, .0016))
                    for i in range(11)]
        fit_b.tube("rubber", seam_pts, .0028, 6)
    # Recessed lower handle bar on gangway door
    hp = loft.place_zy((d["z0"] + d["z1"]) / 2.0, 1.72, _MASK_RECESS - .002)
    fit_b.box("rubber", hp.x, hp.y, hp.z, .018, .024, .22, .004)

    _waist_bands_loft(loft, fit_b)
    _headlamps_loft(loft, n, fit_b, glass_b)
    _taillamps_loft(loft, n, fit_b, glass_b)
    _signs_loft(loft, n)
    _wipers_loft(loft, n)
    _skirt_and_coupler(n, fit_b)
    _windscreen_decals_loft(loft, n, fit_b)

    mask_b.emit("cab_front_mask")
    glass_b.emit("cab_windscreen")
    fit_b.emit("cab_front_fittings")
    _front_antennas(car)


def _hvac_y500(node, cx):
    """Single long sleek brushed-silver HVAC unit centered on Y500 roof (~5.0 m long, side_y504.jpg)."""
    m = Batch()
    half_l, half_w, base, top = 2.52, .94, 3.58, 4.02
    n = 18

    def sec(w, high, k=3.0):
        out = []
        for i in range(n + 1):
            t = pi * i / n
            c, q = cos(t), sin(t)
            out.append((base + (high - base) * abs(q) ** (2 / k), -w * (abs(c) ** (2 / k)) * (1 if c > 0 else -1)))
        return [(base - .06, -w), *out, (base - .06, w)]

    rows = [
        [(cx - half_l, y, z) for y, z in sec(half_w * .90, base + (top - base) * .76, 2.5)],
        [(cx - half_l + .22, y, z) for y, z in sec(half_w, top, 3.0)],
        [(cx + half_l - .22, y, z) for y, z in sec(half_w, top, 3.0)],
        [(cx + half_l, y, z) for y, z in sec(half_w * .90, base + (top - base) * .76, 2.5)],
    ]
    for a, b in zip(rows, rows[1:]):
        m.strip("hvac", a, b)
    m.face("hvac", rows[0][::-1])
    m.face("hvac", rows[-1])
    for s in BOTH:
        for dx in (-1.15, 1.15):
            u = cx + dx
            m.box("alloy", u, base + .20, s * (half_w + .004), 1.85, .26, .010, .003)
            for row in range(5):
                m.box("rubber", u, base + .10 + row * .048, s * (half_w + .009), 1.72, .018, .004, .001)
    for dx in (-1.45, 0.0, 1.45):
        m.rod("graphite", (cx + dx, top + .001, 0), (cx + dx, top + .008, 0), .34, 28)
        for i in range(9):
            dz = (i - 4) * .065
            hl = max(.04, (.34 ** 2 - dz * dz) ** .5)
            m.box("hvac", cx + dx, top + .011, dz, 2 * hl, .006, .012)
    m.emit(node, (cx, base, 0))


def _panto_y500(car):
    """Replace common/roof.py's dark charcoal panto_single with a bare brushed-aluminum Y500 single-arm
    pantograph matching panto_roof.jpg."""
    p = car.get("pantograph")
    if not p:
        return
    _remove_obj(p.get("node", "pantograph_main"))
    x, top = p["head"], p["contact"]
    px, kx, ky = p["pivot"], p["knee"][0], p["knee"][1]
    b0, b1 = p["base"]
    y = p.get("frame", 3.79)
    m = Batch()

    for u in (b0 + .12, b1 - .12):
        for s in BOTH:
            m.lathe("insulator", (u, camber(car, .52) - .01, s * .52), (0, 1, 0),
                    [(0, .055)] + [(.02 + .026 * i + t, r) for i in range(6)
                                   for t, r in ((0, .052), (.006, .082), (.012, .084), (.02, .054))] + [(.18, .05)], 28)
            m.box("alloy", u, camber(car, .52) + .004, s * .52, .20, .022, .17, .006)
    for s in BOTH:
        m.rod("alloy", (b0, y, s * .52), (b1, y, s * .52), .036, 20)
    for u in (b0 + .12, px, b1 - .12):
        m.rod("alloy", (u, y, -.52), (u, y, .52), .034, 20)
    m.rod("alloy", (px, y + .04, -.30), (px, y + .04, .30), .058, 28)

    m.rod("alloy", (px, y + .04, 0), (kx, ky, 0), .054, 24, .042)
    m.rod("inox", (px - .32, y + .02, .13), (kx + .08, ky - .09, .07), .017, 14)
    m.rod("alloy", (px - .32, y + .02, .05), (px - .32, y + .02, .20), .032, 16)
    m.tube("alloy", [(kx, ky, 0), (kx + .08, ky - .045, .035), (kx + .08, ky - .09, .07)], .020, 10)
    m.rod("alloy", (kx, ky, -.17), (kx, ky, .17), .048, 24)

    clevis_x = px + (kx - px) * .52
    clevis_y = (y + .04) + (ky - (y + .04)) * .52
    m.rod("alloy", (b1 - .18, y + .045, -.11), (b1 - .56, y + .085, -.11), .052, 24)
    m.rod("inox", (b1 - .56, y + .085, -.11), (clevis_x, clevis_y - .04, -.06), .020, 16)
    m.box("alloy", clevis_x, clevis_y - .04, -.03, .08, .08, .09, .010, 2)
    m.box("alloy", b1 - .16, y + .06, 0, .20, .12, .28, .020, 3)

    hy = top - .10
    for s in BOTH:
        m.rod("alloy", (kx, ky, s * .15), (x + .04, hy, s * .27), .025, 18, .020)
    for t in (.33, .66):
        u = kx + (x + .04 - kx) * t
        v = ky + (hy - ky) * t
        m.rod("alloy", (u, v, -.15 - .12 * t), (u, v, .15 + .12 * t), .015, 12)
    m.tube("inox", [(kx + .03, ky + .05, .02), (x + .10, hy + .02, .02)], .011, 10)
    m.rod("alloy", (x + .04, hy, -.50), (x + .04, hy, .50), .024, 18)
    for s in BOTH:
        m.box("alloy", x + .02, hy + .025, s * .46, .36, .03, .05, .008)
        for u in (x - .14, x + .16):
            m.rod("alloy", (u, hy + .03, s * .46), (u, top - .035, s * .46), .019, 14)
    for u in (x - .14, x + .16):
        m.box("graphite", u, top - .012, 0, .042, .024, 1.10, .006, 3)
        m.box("alloy", u, top - .033, 0, .05, .02, 1.16, .006, 3)
        for s in BOTH:
            m.tube("alloy", spline([
                (u, top - .03, s * .56), (u, top - .034, s * .66),
                (u, top - .075, s * .78), (u, top - .15, s * .87), (u, top - .23, s * .905),
            ], 5), .014, 12)
    if p.get("turn"):
        m.verts = [(-a, -b, c) for a, b, c in m.verts]
        x = -x
    m.emit(p.get("node", "pantograph_main"), (x, 3.58, 0))

    hv = Batch()
    sgn = -1.0 if p.get("turn") else 1.0
    cx = sgn * 7.20
    yc = camber(car, 0)
    hv.box("cantrail_navy", cx, yc + .04, 0, 1.85, .10, 1.38, .012, 3)
    ax = sgn * 6.08
    ya = camber(car, .38)
    hv.lathe("insulator", (ax, ya + .08, .38), (0, 1, 0),
             [(0, .13), (.26, .13), (.28, .12), (.29, .09)], 32)
    hv.rod("cast", (ax, ya + .37, .38), (ax, ya + .40, .38), .028, 12)
    bx = sgn * 8.75
    yb = camber(car, .38)
    for sz in (-.38, .38):
        hv.box("cantrail_navy", bx, yb + .02, sz, .62, .05, .52, .010, 2)
        hv.box("jbox", bx, yb + .15, sz, .54, .22, .42, .022, 4)
        hv.box("alloy", bx, yb + .25, sz, .56, .018, .44, .006, 2)
        for dx in (-.20, .20):
            hv.box("cast", bx + dx, yb + .19, sz + (.22 if sz > 0 else -.22), .035, .06, .02, .004)
    hv.tube("rubber", [(ax, ya + .39, .38), (sgn * 6.32, yc + .24, .44), (sgn * 6.50, yc + .18, .50)], .015, 8)
    for sz in (-.38, .38):
        c_pts = [
            (sgn * 8.05, yc + .18, sz * 1.15),
            (sgn * 8.38, yb + .18, sz),
            (bx - sgn * .26, yb + .16, sz),
        ]
        hv.tube("rubber", c_pts, .015, 8)
        end_pts = [
            (bx + sgn * .26, yb + .16, sz),
            (sgn * 9.25, yb + .09, sz),
            (sgn * 9.62, yb + .07, sz),
            (sgn * 9.72, yb + .02, sz),
            (sgn * 9.732, 3.48, sz),
            (sgn * 9.732, 3.05, sz),
        ]
        hv.tube("rubber", end_pts, .015, 8)
        for cx_cleat in (sgn * 8.34, sgn * 9.26, sgn * 9.62):
            hv.box("alloy", cx_cleat, camber(car, sz) + .05, sz, .055, .07, .09, .006)
    hv.emit("roof_hv_details")


def _wave_panel(m, s, x0, x1, y0, y1, holes, uv_fn):
    """Flat vertical decal panel on side s (+1/-1) at |z|=1.3888, punched around openings."""
    z = s * 1.3888
    outer = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    clipped = []
    for hx0, hx1, hy0, hy1 in holes:
        ax, bx = max(x0, hx0), min(x1, hx1)
        ay, by = max(y0, hy0), min(y1, hy1)
        if bx - ax > .01 and by - ay > .01:
            clipped.append([(ax, ay), (bx, ay), (bx, by), (ax, by)])
    rings = [dense(outer, .18), *[dense(h, .14) for h in clipped]]
    pts, edges = [], []
    for r in rings:
        st = len(pts)
        pts += r
        edges += [(st + i, st + (i + 1) % len(r)) for i in range(len(r))]
    verts, _, faces, *_ = delaunay_2d_cdt([Vector(p) for p in pts], edges, [], 0, 1e-6)
    for f in faces:
        q = [verts[i] for i in f]
        cx = sum(p.x for p in q) / len(q)
        cy = sum(p.y for p in q) / len(q)
        if not inside((cx, cy), rings[0]) or any(inside((cx, cy), h) for h in rings[1:]):
            continue
        area = sum(a.x * b.y - b.x * a.y for a, b in zip(q, q[1:] + q[:1]))
        q = q[::-1] if (area * s < 0) else q
        m.face("decals", [(p.x, p.y, z) for p in q], [uv_fn(p.x, p.y) for p in q])


def _door1_wave_overlay(car, cab_spec):
    """Append flush moving wave-livery decal quads onto Door 1 leaves (door_L1_a/b, door_R1_a/b),
    matching Y504-side-tsunashima.jpg where the lower yellow wave & upper corner sweep right across Door 1.
    Stays strictly inside each leaf's existing X/Y/Z AABB (|z|=1.3676 vs outer skin 1.3670, trim 1.3680)."""
    x0_cab, x1_cab = cab_spec["x0"], cab_spec["x1"]
    y0_cab, y1_cab = 1.04, 3.33
    d_spec = car["doors"]
    dx_door = d_spec["x"][0]
    w_leaf = d_spec["leaf"]
    low = d_spec["centerY"] - d_spec["height"] / 2.0
    top = d_spec["centerY"] + d_spec["height"] / 2.0
    g = d_spec["glass"]
    gy0 = g["y"] - g["h"] / 2.0
    gy1 = g["y"] + g["h"] / 2.0
    decal_mat = material("decals")

    def uv_cab(x, y):
        tx = max(0.0, min(1.0, (x1_cab - x) / max(1e-6, x1_cab - x0_cab)))
        ty = max(0.0, min(1.0, (y - y0_cab) / (y1_cab - y0_cab)))
        return (.002 + .496 * tx, .002 + .496 * ty)

    for s, side in SIDES:
        z_world = s * 1.3676
        for d_dir, letter in ((1, "a"), (-1, "b")):
            obj_name = f"door_{side}1_{letter}"
            obj = bpy.data.objects.get(obj_name)
            if not obj:
                continue
            mesh = obj.data
            if decal_mat.name not in [mat.name for mat in mesh.materials]:
                mesh.materials.append(decal_mat)
            mat_idx = [mat.name for mat in mesh.materials].index(decal_mat.name)

            # Frame regions strictly inside outer steel sheet [a0+0.004, a1-0.004] & avoiding door glass
            c_leaf = dx_door + d_dir * w_leaf / 2.0
            xa = min(dx_door + d_dir * .017, dx_door + d_dir * (w_leaf - .017))
            xb = max(dx_door + d_dir * .017, dx_door + d_dir * (w_leaf - .017))
            g0 = c_leaf - g["w"] / 2.0 - .006
            g1 = c_leaf + g["w"] / 2.0 + .006
            rects = [
                (xa, xb, low + .004, gy0 - .006),
                (xa, xb, gy1 + .006, top - .004),
                (xa, g0, gy0 - .006, gy1 + .006),
                (g1, xb, gy0 - .006, gy1 + .006),
            ]
            origin = obj.location
            bm = bmesh.new()
            bm.from_mesh(mesh)
            uv_layer = bm.loops.layers.uv.verify()
            for rx0, rx1, ry0, ry1 in rects:
                if rx1 - rx0 < .005 or ry1 - ry0 < .005:
                    continue
                # Subdivide gently so alpha-clipped curved boundary stays crisp
                quad_xy = [(rx0, ry0), (rx1, ry0), (rx1, ry1), (rx0, ry1)]
                if s < 0:
                    quad_xy = quad_xy[::-1]
                bverts = [bm.verts.new(V(xyz((qx, qy, z_world))) - origin) for qx, qy in quad_xy]
                face = bm.faces.new(bverts)
                face.material_index = mat_idx
                for loop_v, (qx, qy) in zip(face.loops, quad_xy):
                    loop_v[uv_layer].uv = uv_cab(qx, qy)
            bm.to_mesh(mesh)
            bm.free()
            mesh.update()


def _side_wave_livery(car):
    """Flowing S-wave blue->light-blue->warm-yellow side livery matched to Y504-side-tsunashima.jpg.
    Consistent slant (dX/dY < 0) on both sides and across every gangway joint (omitted between cars 4 & 5)."""
    wave = car.get("waveLivery")
    if not wave:
        return
    m = Batch()
    y0, y1 = 1.04, 3.33
    holes = []
    for dx in car["doors"]["x"]:
        holes.append((dx - .685, dx + .685, 1.11, 3.00))
    # Crew door body stays painted flush with the wave; only punch its window pane.
    for bay in car["sides"]["L"]:
        for p in bay["panes"]:
            holes.append((p["x"] - p["w"] / 2 - .015, p["x"] + p["w"] / 2 + .015,
                          p["y"] - p["h"] / 2 - .015, p["y"] + p["h"] / 2 + .015))
    signs = car.get("sideSign") or []
    for sg in signs if isinstance(signs, list) else [signs]:
        for side_list in sg["x"].values():
            for sx in side_list:
                holes.append((sx - sg["w"] / 2 - .03, sx + sg["w"] / 2 + .03,
                              sg["y"] - sg["h"] / 2 - .03, sg["y"] + sg["h"] / 2 + .03))

    cab_spec = None
    for spec in wave:
        x0, x1, kind = spec["x0"], spec["x1"], spec["kind"]
        if kind == "cab":
            cab_spec = spec
        for s in BOTH:
            if kind == "cab":
                # Panel A [0, 1024, 1024, 1024]: u=0 at cab front (x1=9.48), u=0.5 at x0=3.35
                def uv_cab(x, y, x0=x0, x1=x1):
                    tx = max(0.0, min(1.0, (x1 - x) / max(1e-6, x1 - x0)))
                    ty = max(0.0, min(1.0, (y - y0) / (y1 - y0)))
                    return (.002 + .496 * tx, .002 + .496 * ty)
                _wave_panel(m, s, x0, x1, y0, y1, holes, uv_cab)
            elif spec.get("end", -1) < 0:
                # Panel B_R [1024, 1024, 512, 1024]: rear gangway end (-9.75), d = x - (-9.75) in [0..1.975]
                def uv_br(x, y):
                    d = max(0.0, min(1.975, x - (-9.75)))
                    tx = 1.0 - d / 1.975
                    ty = max(0.0, min(1.0, (y - y0) / (y1 - y0)))
                    return (.502 + .246 * tx, .002 + .496 * ty)
                _wave_panel(m, s, x0, x1, y0, y1, holes, uv_br)
            else:
                # Panel B_L [1536, 1024, 512, 1024]: front gangway end (+9.75), d = 9.75 - x in [0..1.825]
                def uv_bl(x, y):
                    d = max(0.0, min(1.825, 9.75 - x))
                    tx = d / 1.825
                    ty = max(0.0, min(1.0, (y - y0) / (y1 - y0)))
                    return (.752 + .246 * tx, .002 + .496 * ty)
                _wave_panel(m, s, x0, x1, y0, y1, holes, uv_bl)

    if car.get("crewDoor"):
        cd = car["crewDoor"]
        for s in BOTH:
            for d in BOTH:
                m.rod("rubber", (cd["x"] + d * cd["w"] / 2, cd["y0"], s * 1.3889),
                      (cd["x"] + d * cd["w"] / 2, cd["y1"], s * 1.3889), .0028, 6)
    if m.faces:
        m.emit("side_livery_wave")
    if cab_spec:
        _door1_wave_overlay(car, cab_spec)


def build(car):
    bogie_y500.replace(car)
    _side_wave_livery(car)
    for item in car.get("roofUnits", []):
        _hvac_y500(item["node"], item["x"])
    _panto_y500(car)
    if car.get("nose"):
        _build_front(car)
        cab_desk.build(car)
