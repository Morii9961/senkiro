r"""Tokyo Metro 18000 series (Hanzomon Line, 10-car set 18101F):
- Angular raked front built on common/section_loft.Loft (distinct from 17000's round-lamp nose):
  - Continuous pale-lavender U-frame sweeping smoothly down from the side cantrail
  - Glossy black 3-pane raked upper windscreen with graceful inward-curved lower corners
  - Offset-left gangway door with right seam aligned exactly on centerline (z=0.00 m)
  - Three-tone central purple apron (pale lavender / mid lavender with embossed 18101 / deep royal purple)
  - Signature upward-slanted angular wedge headlamp/taillamp clusters (4 stepped white LEDs + red wedge bar + 6 bottom-rim red LED dots)
  - Metallic silver lower cheeks + horizontal protruding chin flange + one-piece silver U-skirt + Shibata coupler
  - Single driver wiper (bottom-center-right pivot tilting '\')
- Bare brushed/dull aluminum body (no clearcoat) + Hanzomon Line pale-lavender/royal-purple double waist band
  - Waist stripes continue cleanly across passenger door leaves
  - Lead car Door 1 diagonal slash step (royal purple steps down to slim stripe, pale lavender widens across Door 1 to crew door)
- Two-pane main side windows with central vertical mullion & upper horizontal transom bars
- Single long brushed-silver roof HVAC unit, twin cab roof antennas, brushed-aluminum single-arm pantograph on cars 2/4/7/9
- FS-781 light-grey bolstered single-link bogies with black hub caps & yellow center dots.

Strictly ZERO Tokyo Metro heart "M" logos and ZERO commercial advertisements.
"""
import bmesh
import bogie_18000
import bpy
import cab_desk
from kit import BOTH, SIDES, UP, Batch, V, cos, material, outline, pi, sin, spline, xyz
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from roof import camber
from section_loft import Loft
from surface import dense, inside, loop, offset

UP_V = V(UP)

_MASK_Z_OUT = 1.225
_MASK_RECESS = -0.008


def _remove_obj(name):
    if name in bpy.data.objects:
        obj = bpy.data.objects[name]
        mesh = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if mesh and mesh.users == 0:
            bpy.data.meshes.remove(mesh)


def _build_stations():
    """Symmetric cross-sections (x, [(half_width, height), ...]) from crown (v=0) to chin bottom (v=12).

    Matches body.py side wall & rounded eave at x=9.480 (after inset=0.085 -> halfW=1.390, W=2.780 m;
    crown 3.635 m). Plan shape has crisp sculpted 18000-series corner shoulders tapering to x_base=10.175.
    """
    s0 = [
        (0.000, 3.635),  # v=0  crown
        (0.655, 3.626),  # v=1  mid roof
        (1.225, 3.600),  # v=2  outer roof (1.310 - 0.085)
        (1.313, 3.562),  # v=3  upper eave (1.398 - 0.085)
        (1.367, 3.512),  # v=4  lower eave (1.452 - 0.085)
        (1.3895, 3.460), # v=5  top wall
        (1.3895, 3.080), # v=6  upper cheek
        (1.3895, 2.550), # v=7  mid-up window
        (1.3895, 2.040), # v=8  windscreen bottom
        (1.3895, 1.660), # v=9  lamp / mid apron
        (1.3895, 1.260), # v=10 silver chin flange
        (1.3840, 1.060), # v=11 lower chin tuck
        (0.000, 1.060),  # v=12 chin center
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
        scaled(9.710, 0.88, 0.956, 0.954, 0.020),     # u=2 crisp corner shoulder
        scaled(9.940, 0.74, 0.858, 0.856, 0.040),     # u=3 sculpted angular corner bevel
        scaled(10.105, 0.50, 0.610, 0.608, 0.025),    # u=4 gently swept front plane
        scaled(10.175, 0.24, 0.300, 0.300, 0.006),    # u=5 flat center tangent lock (dx/dz = 0)
        scaled(10.175, 0.00, 0.000, 0.000, 0.000),    # u=6 centerline closure
    ]


def _rake_dx(y):
    """Crisp raked 18000-series side profile (railfile_18001a.jpg & commons_18101_topside.jpg).

    Peak nose chin at y=1.24 m gives dx=+0.080 -> max X=10.2550 m -> exact body length 20.0050 m.
    Upper windscreen (y=2.04..3.32 m) rakes crisply back ~13 deg; brow curves cleanly into roof crown.
    """
    if y >= 2.04:
        t = min(1.0, (y - 2.04) / (3.635 - 2.04))
        return -0.055 - 0.355 * t - 0.145 * (t ** 3.6)
    if y >= 1.24:
        t = (y - 1.24) / (2.04 - 1.24)
        return 0.080 - 0.135 * (t ** 1.15)
    t = min(1.0, (1.24 - y) / (1.24 - 1.06))
    return 0.080 - 0.125 * (t ** 1.6)


class Nose18000(Loft):
    """Angular raked Tokyo Metro 18000 front built on common/section_loft.Loft."""

    def __init__(self):
        super().__init__(_build_stations())

    def point(self, u, v, side=1):
        p = super().point(u, v, side)
        t = max(0.0, min(1.0, (p.x - 9.480) / 0.695))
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
        """Apply exact analytic vertex normals from the Loft surface (zero faceting on lacquered front)."""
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
    """Upper contour of the glossy black forehead/windscreen wrapping over the brow (resp_front_1640269.jpg)."""
    if z_abs <= 0.88:
        return 3.455 - 0.045 * ((z_abs / 0.88) ** 2.0)
    t = min(1.0, (z_abs - 0.88) / (_MASK_Z_OUT - 0.88))
    return 3.410 - 0.255 * (1.0 - max(0.0, 1.0 - t * t) ** 0.5)


def _mask_bot_y(z_abs):
    """Lower contour of the black windscreen: flat center (y=2.055), sweeping gracefully UP at outer corners
    into the signature pale-lavender U-frame (verified on resp_front_1640269.jpg & commons_18007_qtr.jpg)."""
    if z_abs <= 0.86:
        return 2.055 + 0.015 * ((z_abs / 0.86) ** 2.0)
    t = min(1.0, (z_abs - 0.86) / (_MASK_Z_OUT - 0.86))
    return 2.070 + 0.145 * (t ** 2.1)


def _mask_outline_zy(n_top=24, n_side=10, n_bot=24):
    pts = []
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


def _lamp_wedge_zy(s, n_spec):
    """Signature upward-slanted angular wedge headlamp/taillamp housing polygon in (z, y).

    Measured on resp_front_1640269.jpg (y_rail=412, 100 px/m):
    - Inner edge |z|=0.855 m: y = 1.56 .. 1.82 m
    - Outer edge |z|=1.280 m: y = 1.71 .. 1.98 m (angled sharply up toward outer corner!).
    """
    lm = n_spec["lamps"]
    zi, zo = lm["zIn"], lm["zOut"]
    # Counter-clockwise polygon in (z, y)
    corners_pos = [
        (zi, lm["yInBot"], .028),
        (zo, lm["yOutBot"], .032),
        (zo, lm["yOutTop"], .030),
        (zi, lm["yInTop"], .022),
    ]
    if s > 0:
        return loop(corners_pos, n=5)
    corners_neg = [
        (-zo, lm["yOutBot"], .032),
        (-zi, lm["yInBot"], .028),
        (-zi, lm["yInTop"], .022),
        (-zo, lm["yOutTop"], .030),
    ]
    return loop(corners_neg, n=5)


def _fill_zy(m, k, loft, outer, holes=(), step=.042, lift=0.0, uv=None):
    """Curved sheet in (z, y) with holes cut out, projected cleanly onto Nose18000(Loft) + lift."""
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
                    min((p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2 for q in border) > (step * .42) ** 2:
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


def _build_front_shell(loft, n):
    """Build smooth lacquered front shell via Loft.skin.

    Base material is front_lavender so the iconic pale-lavender U-frame around the windscreen
    and flowing from the side cantrail is seamlessly smooth. Cutouts are punched for the
    glossy black windscreen and the two upward-slanted angular lamp housings.
    """
    skin_b = Batch()
    u_mask = loft.u_for_z(_MASK_Z_OUT)
    lm = n["lamps"]
    u_lm_out = loft.u_for_z(lm["zOut"])
    u_lm_in = loft.u_for_z(lm["zIn"])

    def mask_band(u):
        z = loft.z_of(u)
        return (loft.v_for_y(u, _mask_top_y(z)), loft.v_for_y(u, _mask_bot_y(z)))

    def lamp_band(u):
        z = loft.z_of(u)
        t = max(0.0, min(1.0, (z - lm["zIn"]) / max(1e-6, lm["zOut"] - lm["zIn"])))
        yt = lm["yInTop"] + (lm["yOutTop"] - lm["yInTop"]) * t
        yb = lm["yInBot"] + (lm["yOutBot"] - lm["yInBot"]) * t
        return (loft.v_for_y(u, yt), loft.v_for_y(u, yb))

    bands = [
        (u_mask, loft.u_max, mask_band, None),
        (u_lm_out, u_lm_in, lamp_band, None),
    ]
    loft.skin((skin_b, "front_lavender"), bands, steps=28, across=10)
    return skin_b


def _front_apron_and_cheeks(loft, n, m):
    """Distinctive 18000-series front colour blocking (verified on resp_front_1640269.jpg & commons_18007_qtr.jpg):
    - Center middle band (y=1.54..1.79 m, |z|<=0.855 m): soft lavender-violet (front_purple_mid)
    - Center lower trapezoid (y=1.245..1.54 m, |z|<=0.855 m): bold Hanzomon deep royal purple (front_purple_deep)
    - Outer lower cheeks & side wrap below lamp housings: metallic silver (front_silver)
    - Sleek protruding metallic silver horizontal chin flange at y=1.18..1.25 m.
    """
    lm = n["lamps"]
    zi, zo = lm["zIn"], lm["zOut"]

    # 1. Center middle soft lavender-violet band (carries embossed 18101 digits)
    mid_poly = [(-zi, 1.545), (zi, 1.545), (zi, 1.795), (-zi, 1.795)]
    _fill_zy(m, "front_purple_mid", loft, mid_poly, step=.042, lift=.0034)

    # 2. Center bottom bold deep royal-purple band
    deep_poly = [(-zi + .012, 1.248), (zi - .012, 1.248), (zi, 1.545), (-zi, 1.545)]
    _fill_zy(m, "front_purple_deep", loft, deep_poly, step=.042, lift=.0038)

    # 3. Outer metallic silver lower cheeks wrapping around side corners (below lamps down to bottom)
    for s in BOTH:
        # Keep top edge of silver cheek just under the slanted lamp bottom & curving down the outer cheek;
        # higher lift (.0044) & finer step (.035) prevents curved-surface z-fighting with front_lavender base!
        pts = [
            (s * (zi - .012), 1.075),
            (s * 1.388, 1.075),
            (s * 1.388, 1.745),
            (s * zo, lm["yOutBot"] + .004),
            (s * zi, lm["yInBot"] + .004),
            (s * zi, 1.545),
        ]
        if s < 0:
            pts = pts[::-1]
        _fill_zy(m, "front_silver", loft, pts, step=.035, lift=.0044)

    # 4. Protruding horizontal silver chin bumper lip (y=1.175..1.252 m, spanning full front width)
    nz = 24
    z_all = [-1.375 + 2.750 * i / nz for i in range(nz + 1)]
    r_top_in = [tuple(loft.place_zy(z, 1.252, .003)) for z in z_all]
    r_top_out = [tuple(loft.place_zy(z, 1.242, .026)) for z in z_all]
    r_bot_out = [tuple(loft.place_zy(z, 1.192, .024)) for z in z_all]
    r_bot_in = [tuple(loft.place_zy(z, 1.175, .001)) for z in z_all]
    m.strip("front_silver", r_top_in, r_top_out)
    m.strip("front_silver", r_top_out, r_bot_out)
    m.strip("front_silver", r_bot_out, r_bot_in)

    # 5. Metallic silver side-cheek wrap above lamp outer end (between windscreen cheek and body seam)
    # Note: on 18000 series, the pale-lavender U-frame stays lavender all the way up along the windscreen cheek,
    # transitioning cleanly into the bare aluminum side wall at x=9.480! Add sleek dark shoulder trim seam.
    for s in BOTH:
        # Subtle diagonal silver body lower corner skirt continuation from x=9.48 to front cheek
        seam = [tuple(loft.place_zy(s * 1.387, 1.08 + 2.34 * i / 12.0, .0012)) for i in range(13)]
        m.tube("seam", seam, .0022, 6)


def _lamp_clusters_loft(loft, n, m, glass):
    """Signature 18000-series upward-slanted angular wedge headlamp + taillamp clusters.

    - Recessed smoked-black angular wedge housing (lamp_case)
    - Upper-outer 4 stepped rectangular cool-white LED headlamp modules (light_head_L/R, mat_v3_head)
    - Mid-lower slanted red wedge bar + 6 bottom-rim red LED dots (light_tail_L/R, mat_v3_tail, verified on tail_18112.jpg)
    - Flush smoked clear acrylic outer lens (lamp_cover).
    """
    lm = n["lamps"]
    zi, zo = lm["zIn"], lm["zOut"]
    for s, side in SIDES:
        contour = _lamp_wedge_zy(s, n)
        outer_lip = offset(contour, -.001)
        inner_lip = offset(contour, -.008)
        back = -.036
        # Deep smoked-black housing walls & back reflector plate
        m.join("lamp_case", _ring_zy(loft, inner_lip, back), _ring_zy(loft, outer_lip, .001))
        _fill_zy(m, "lamp_case", loft, inner_lip, step=.028, lift=back)
        # Subtle chrome trim bevel along lower-outer rim (catches sunlight nicely in 3/4 view)
        rim_pts = [tuple(loft.place_zy(s * (zi + (zo - zi) * i / 8.0),
                                       lm["yInBot"] + (lm["yOutBot"] - lm["yInBot"]) * i / 8.0 - .004, .0018))
                   for i in range(9)]
        m.tube("inox", rim_pts, .0028, 6)

        # ---- Headlamps (mat_v3_head with 4 stepped cool-white rectangular LED emitters) ----
        head_b = Batch()
        # Sit inside upper-outer 60% of the slanted wedge housing
        zc = s * (zi + (zo - zi) * 0.56)
        yc = (lm["yInTop"] + lm["yOutTop"]) * 0.50 - 0.055
        p, nrm, right, up = loft.frame_zy(zc, yc)
        # Rotate tangent frame to follow the upward slant (~20 deg outward)
        ang = s * (-0.31)
        ca, sa = cos(ang), sin(ang)
        r_tilt = (right * ca + up * sa).normalized()
        u_tilt = (-right * sa + up * ca).normalized()
        c_head = p + nrm * (-0.015)
        # Textured 4-LED cluster panel + 4 crisp physical emitter bezels
        head_b.panel("head", c_head, r_tilt, u_tilt, 0.295, 0.138)
        for dx_m, dy_m in ((-.084, .030), (.052, .030), (-.052, -.032), (.084, -.032)):
            pm = c_head + r_tilt * (s * dx_m) + u_tilt * dy_m
            m.rod("lamp_case", pm - nrm * .018, pm - nrm * .002, .034, 8)
        head_b.emit("light_head_" + side)

        # ---- Taillamps (mat_v3_tail: mid-lower red slanted bar + 6 curved bottom-rim LED dots) ----
        tail_b = Batch()
        # 1) Middle horizontal-slanted red wedge bar (inner-lower zone, clearly visible on tail_18112.jpg)
        t_bar_pos = [
            (zi + .026, lm["yInBot"] + .078),
            (zi + .250, lm["yInBot"] + .142),
            (zi + .242, lm["yInBot"] + .176),
            (zi + .026, lm["yInBot"] + .118),
        ]
        t_bar = t_bar_pos if s > 0 else [(-z, y) for z, y in t_bar_pos[::-1]]
        _fill_zy(tail_b, "tail", loft, t_bar, step=.025, lift=-.016)
        tail_b.join("tail", _ring_zy(loft, t_bar, -.026), _ring_zy(loft, t_bar, -.016))

        # 2) Signature 6 small red LED dots curving along the bottom rim of the housing
        for k in range(6):
            tk = (k + 0.5) / 6.0
            zd = s * (zi + .030 + (zo - zi - .065) * tk)
            # Gentle concave curve hugging the bottom edge
            yd = lm["yInBot"] + (lm["yOutBot"] - lm["yInBot"]) * tk + .034 - .008 * sin(pi * tk)
            pd, nd, _, _ = loft.frame_zy(zd, yd)
            tail_b.rod("tail", pd + nd * (-.022), pd + nd * (-.009), .0125, 14)
        tail_b.emit("light_tail_" + side)

        # Flush smoked clear glass outer cover
        _fill_zy(glass, "lamp_cover", loft, offset(contour, -.004), step=.028, lift=.0015)


def _signs_loft(loft, n):
    """Front full-color LED displays behind upper black windscreen:
    - Left (z=+0.92): 48x32 run number (sign_run_front)
    - Right (z=-0.56): 160x32 destination (sign_dest_front).
    """
    for key, node_name, mat in (
        ("runSign", "sign_run_front", "front_run"),
        ("destSign", "sign_dest_front", "destination"),
    ):
        d = n[key]
        b = Batch()
        p, nrm, right, up = loft.frame_zy(d["z"], d["y"])
        lift = _MASK_RECESS + d.get("lift", .003)
        c = p + nrm * lift
        b.panel("sign_case", c + nrm * .001, right, up, d["w"] + .018, d["h"] + .018)
        b.panel(mat, c + nrm * .004, right, up, d["w"], d["h"])
        b.emit(node_name)


def _wipers_loft(loft, n):
    """Single driver wiper pivoting near bottom-center-right tilting '\\' up-left (resp_front_1640269.jpg)."""
    for item in n["wipers"]:
        w = Batch()
        pz, py = item["pivot"]
        tz, ty = item["tip"]

        def pt(z, y, lift):
            return loft.place_zy(z, y, _MASK_RECESS + lift)

        base = pt(pz, py - .03, .002)
        top_p = pt(pz, py, .038)
        tip = pt(tz, ty, .032)
        w.rod("rubber", base, top_p, .020, 14)
        w.box("cast", base.x, base.y - .010, base.z, .036, .032, .042, .006, 2)
        w.rod("frit", top_p, tip, .011, 10)
        mid_a = (top_p + tip) * .5 + V((0, .012, -.014))
        w.rod("frit", top_p + V((0, .010, -.012)), mid_a, .006, 8)
        w.rod("frit", mid_a, tip, .006, 8)
        bl = item["blade"]
        a = pt(tz - bl[0] * .5, ty - bl[1] * .5, .022)
        b = pt(tz + bl[0] * .5, ty + bl[1] * .5, .022)
        w.rod("rubber", a, b, .013, 10)
        w.rod("frit", top_p, a, .006, 8)
        w.box("cast", tip.x, tip.y, tip.z, .020, .028, .024, .004)
        w.emit("cab_wiper_" + item["name"], tuple(base))


def _front_decals_loft(loft, n, fit):
    """Embossed silver car number (18101/18001) on middle lavender apron panel of gangway door. NO M logo!"""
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
        lift = d.get("lift", .0042)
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


def _skirt_and_coupler(n, m):
    """One-piece curved metallic-silver U-skirt with dark lower lip + dark coupler bay + Shibata coupler
    (verified on resp_front_1640269.jpg & commons_18007_qtr.jpg)."""
    k = n["skirt"]
    x0, y0, y1 = k["x"], k["y0"], k["y1"]
    hw, nhw = k["halfW"], k["notchHalfW"]
    y_bridge = 0.48

    def apron_x(z):
        return x0 - k["sweep"] * ((abs(z) / hw) ** 1.6)

    def bot_y(z):
        t = max(0.0, (abs(z) - 0.72) / max(1e-6, hw - 0.72))
        return y0 + 0.08 * (t ** 1.5)

    # Continuous lower silver horizontal bridge beneath coupler + dark rubber bottom trim
    zs_all = [-hw + 2 * hw * i / 20 for i in range(21)]
    b_lo = [(apron_x(z) - .04, bot_y(z), z) for z in zs_all]
    b_mid = [(apron_x(z) + .01, y_bridge, z) for z in zs_all]
    b_lo_b = [(p[0] - .036, p[1], p[2]) for p in b_lo]
    b_mid_b = [(p[0] - .036, p[1], p[2]) for p in b_mid]
    m.strip("front_skirt", b_mid, b_lo)
    m.strip("graphite", b_lo_b, b_mid_b)
    m.strip("front_skirt", b_mid_b, b_mid)
    m.strip("graphite", b_lo, b_lo_b)
    # Dark bottom lip along lowest edge of U-skirt
    b_lip = [(p[0] - .006, p[1] - .032, p[2]) for p in b_lo]
    m.strip("rubber", b_lo, b_lip)

    # Left & right curved vertical silver U-skirt flanks framing the dark coupler pocket
    for s in BOTH:
        zs_top = [nhw + .04 + (hw - (nhw + .04)) * i / 8 for i in range(9)]
        zs_bot = [nhw + (hw - nhw) * i / 8 for i in range(9)]
        r0 = [(apron_x(z) + .01, y_bridge, s * z) for z in zs_bot]
        r1 = [(apron_x(z) - .02, y1, s * z) for z in zs_top]
        r0b = [(p[0] - .036, p[1], p[2]) for p in r0]
        r1b = [(p[0] - .036, p[1], p[2]) for p in r1]
        m.strip("front_skirt", *((r0, r1) if s < 0 else (r1, r0)))
        m.strip("graphite", *((r1b, r0b) if s < 0 else (r0b, r1b)))
        m.strip("front_skirt",
                *(([(r0[0][0] - .036, r0[0][1], r0[0][2]), (r1[0][0] - .036, r1[0][1], r1[0][2])],
                   [r0[0], r1[0]]) if s > 0 else
                  ([r0[0], r1[0]],
                   [(r0[0][0] - .036, r0[0][1], r0[0][2]), (r1[0][0] - .036, r1[0][1], r1[0][2])])))
        xe_top = apron_x(hw) - .02
        xe_bot = apron_x(hw) - .04
        yb_e = bot_y(hw)
        wing = [(xe_bot, yb_e), (xe_bot - .44, yb_e + .07), (xe_top - .48, y1), (xe_top, y1)]
        m.solid("front_skirt", *[[(x, y, s * (hw - t)) for x, y in wing] for t in ((0, .036) if s > 0 else (.036, 0))])

    # Dark recessed coupler pocket back wall & under-chin shadow baffle
    m.box("rubber", x0 - .26, (y_bridge + y1) * .5, 0, .08, y1 - y_bridge + .12, 2 * nhw + .18, .01)
    m.box("rubber", x0 - .20, 1.07, 0, .30, 0.14, 2.34, .012)

    # Shibata tightlock coupler + electrical contact box + twin brake hoses
    c = n["coupler"]
    cx, cy = c["face"], c["y"]
    for s in BOTH:
        m.tube("rubber", [(x0 - .14, .84, s * .28), (x0 - .06, .64, s * .30), (x0 - .10, .50, s * .22)], .014, 8)
        m.box("cast", x0 - .10, .49, s * .22, .036, .036, .036, .005)
    m.rod("cast", (cx - .65, cy, 0), (cx - .14, cy, 0), .078, 22)
    m.box("graphite", cx - .12, cy, 0, .20, .27, .25, .03, 4)
    m.box("cast", cx - .14, cy - .20, 0, .18, .12, .24, .02, 3)
    for dz in (-.07, 0.0, .07):
        m.rod("alloy", (cx - .05, cy - .20, dz), (cx - .03, cy - .20, dz), .012, 10)
    face = [(-.14, .16), (-.10, .19), (.10, .19), (.14, .16), (.14, -.16), (-.14, -.16)]
    m.solid("rusty", *[[(u, cy + b, a) for a, b in face] for u in (cx - .036, cx - .006)])
    m.lathe("cast", (cx - .012, cy, .055), (1, 0, 0), [(0, .070), (.016, .062), (.032, .036), (.004, .022)], 24)
    m.lathe("rubber", (cx - .006, cy, -.068), (1, 0, 0), [(0, .046), (.002, .046)], 20)


def _front_antennas(car):
    """Twin stub radio antennas + inverted-L antenna ahead of HVAC (commons_18007_qtr.jpg & railfile_18001a.jpg)."""
    m = Batch()
    y0 = camber(car, 0)
    # Center inverted-L train radio antenna
    ax = 9.02
    m.rod("roof", (ax, y0 - .01, 0), (ax, y0 + .07, 0), .11, 22)
    m.rod("graphite", (ax, y0 + .07, 0), (ax, y0 + .26, 0), .038, 16)
    m.box("graphite", ax - .08, y0 + .28, 0, .24, .052, .046, .012, 3)
    # Twin stub radio antennas on left & right shoulders
    for sz in (-.54, .54):
        ys = camber(car, abs(sz))
        m.rod("roof", (8.42, ys - .01, sz), (8.42, ys + .05, sz), .08, 18)
        m.rod("alloy", (8.42, ys + .05, sz), (8.42, ys + .21, sz), .030, 14)
    m.emit("roof_front_antennas")


def _build_front(car):
    n = car["nose"]
    loft = Nose18000()
    skin_b = _build_front_shell(loft, n)
    loft.emit(skin_b, "cab_front_assembly")

    mask_b, glass_b, fit_b = Batch(), Batch(), Batch()
    mask_outer = _mask_outline_zy()
    mask_b.join("rubber", _ring_zy(loft, mask_outer, _MASK_RECESS), _ring_zy(loft, mask_outer, 0.0005))

    d = n["door"]
    door_hole = loop([
        (d["z0"], d["y0"], .025), (d["z1"], d["y0"], .025),
        (d["z1"], d["y1"], .035), (d["z0"], d["y1"], .035),
    ], n=6)
    w_left = loop([
        (n["winLeft"]["z0"], n["winLeft"]["y0"], .045),
        (n["winLeft"]["z1"], n["winLeft"]["y0"], .085),
        (n["winLeft"]["z1"], n["winLeft"]["y1"], .100),
        (n["winLeft"]["z0"], n["winLeft"]["y1"], .045),
    ], n=6)
    w_right = loop([
        (n["winRight"]["z0"], n["winRight"]["y0"], .085),
        (n["winRight"]["z1"], n["winRight"]["y0"], .045),
        (n["winRight"]["z1"], n["winRight"]["y1"], .045),
        (n["winRight"]["z0"], n["winRight"]["y1"], .100),
    ], n=6)

    _fill_zy(mask_b, "front_mask", loft, mask_outer, [door_hole, w_left, w_right], step=.042, lift=_MASK_RECESS)
    for wp in (w_left, w_right):
        _frame_zy(mask_b, "rubber", loft, wp, .020, .008, _MASK_RECESS - .004)
        _fill_zy(glass_b, "cab_glass", loft, offset(wp, -.015), step=.055, lift=_MASK_RECESS - .007)
        mask_b.join("rubber", _ring_zy(loft, offset(wp, -.017), _MASK_RECESS - .015),
                    _ring_zy(loft, offset(wp, -.013), _MASK_RECESS + .001))

    # Offset-left gangway door (right seam sits right on centerline z=0.00 m!)
    leaf_poly = offset(door_hole, -.007)
    win_door = loop([
        (d["z0"] + .055, d["winY0"], .035),
        (d["z1"] - .055, d["winY0"], .035),
        (d["z1"] - .055, d["winY1"], .035),
        (d["z0"] + .055, d["winY1"], .035),
    ], n=6)
    _fill_zy(mask_b, "rubber", loft, door_hole, [offset(win_door, -.015)], .055, _MASK_RECESS - .016)
    _fill_zy(mask_b, "front_mask", loft, leaf_poly, [offset(win_door, -.005)], .050, _MASK_RECESS - .009)
    _frame_zy(mask_b, "rubber", loft, win_door, .016, .007, _MASK_RECESS - .011)
    _fill_zy(glass_b, "cab_glass", loft, offset(win_door, -.014), step=.055, lift=_MASK_RECESS - .014)

    # Flush vertical gangway door seams running continuously down through the 3-tone purple apron to chin lip!
    for uz in (d["z0"], d["z1"]):
        seam_pts = [tuple(loft.place_zy(uz, 1.255 + (2.060 - 1.255) * i / 12.0, .0034))
                    for i in range(13)]
        fit_b.tube("rubber", seam_pts, .0026, 6)

    # Gangway door horizontal silver step-handle bar right below glass
    hp = loft.place_zy((d["z0"] + d["z1"]) / 2.0, 2.09, _MASK_RECESS - .001)
    fit_b.box("rubber", hp.x, hp.y, hp.z, .016, .022, .20, .004)

    _front_apron_and_cheeks(loft, n, fit_b)
    _lamp_clusters_loft(loft, n, fit_b, glass_b)
    _signs_loft(loft, n)
    _wipers_loft(loft, n)
    _skirt_and_coupler(n, fit_b)
    _front_decals_loft(loft, n, fit_b)

    mask_b.emit("cab_front_mask")
    glass_b.emit("cab_windscreen")
    fit_b.emit("cab_front_fittings")
    _front_antennas(car)


def _hvac_18000(node, cx):
    """Single long sleek brushed-silver roof HVAC unit (y=3.58..4.022 m, ~5.10 m long, railfile_18201a.jpg)."""
    m = Batch()
    half_l, half_w, base, top = 2.55, .94, 3.58, 4.022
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
        for dx in (-1.20, 1.20):
            u = cx + dx
            m.box("alloy", u, base + .20, s * (half_w + .004), 1.88, .26, .010, .003)
            for row in range(5):
                m.box("rubber", u, base + .10 + row * .048, s * (half_w + .009), 1.74, .018, .004, .001)
    for dx in (-1.45, 0.0, 1.45):
        m.rod("graphite", (cx + dx, top + .001, 0), (cx + dx, top + .008, 0), .34, 28)
        for i in range(9):
            dz = (i - 4) * .065
            hl = max(.04, (.34 ** 2 - dz * dz) ** .5)
            m.box("hvac", cx + dx, top + .011, dz, 2 * hl, .006, .012)
    m.emit(node, (cx, base, 0))


def _panto_18000(car):
    """Replace common/roof.py's dark panto with bare brushed-aluminum single-arm pantograph
    (verified on railfile_18201a.jpg for car 2 / 18201)."""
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
                                   for t, r in ((0, .052), (.006, .082), (.012, .084), (.02, .054))] + [(.18, .05)], 24)
            m.box("alloy", u, camber(car, .52) + .004, s * .52, .20, .022, .17, .006)
    for s in BOTH:
        m.rod("alloy", (b0, y, s * .52), (b1, y, s * .52), .036, 18)
    for u in (b0 + .12, px, b1 - .12):
        m.rod("alloy", (u, y, -.52), (u, y, .52), .034, 18)
    m.rod("alloy", (px, y + .04, -.30), (px, y + .04, .30), .058, 24)

    m.rod("alloy", (px, y + .04, 0), (kx, ky, 0), .054, 22, .042)
    m.rod("inox", (px - .32, y + .02, .13), (kx + .08, ky - .09, .07), .017, 14)
    m.rod("alloy", (px - .32, y + .02, .05), (px - .32, y + .02, .20), .032, 14)
    m.tube("alloy", [(kx, ky, 0), (kx + .08, ky - .045, .035), (kx + .08, ky - .09, .07)], .020, 10)
    m.rod("alloy", (kx, ky, -.17), (kx, ky, .17), .048, 22)

    clevis_x = px + (kx - px) * .52
    clevis_y = (y + .04) + (ky - (y + .04)) * .52
    m.rod("alloy", (b1 - .18, y + .045, -.11), (b1 - .56, y + .085, -.11), .052, 22)
    m.rod("inox", (b1 - .56, y + .085, -.11), (clevis_x, clevis_y - .04, -.06), .020, 14)
    m.box("alloy", clevis_x, clevis_y - .04, -.03, .08, .08, .09, .010, 2)
    m.box("alloy", b1 - .16, y + .06, 0, .20, .12, .28, .020, 3)

    hy = top - .10
    for s in BOTH:
        m.rod("alloy", (kx, ky, s * .15), (x + .04, hy, s * .27), .025, 16, .020)
    for t in (.33, .66):
        u = kx + (x + .04 - kx) * t
        v = ky + (hy - ky) * t
        m.rod("alloy", (u, v, -.15 - .12 * t), (u, v, .15 + .12 * t), .015, 12)
    m.tube("inox", [(kx + .03, ky + .05, .02), (x + .10, hy + .02, .02)], .011, 10)
    m.rod("alloy", (x + .04, hy, -.50), (x + .04, hy, .50), .024, 16)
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
    hv.box("roof", cx, yc + .03, 0, 1.85, .08, 1.38, .012, 3)
    ax = sgn * 6.08
    ya = camber(car, .38)
    hv.lathe("insulator", (ax, ya + .08, .38), (0, 1, 0),
             [(0, .13), (.26, .13), (.28, .12), (.29, .09)], 28)
    hv.rod("cast", (ax, ya + .37, .38), (ax, ya + .40, .38), .028, 12)
    bx = sgn * 8.75
    yb = camber(car, .38)
    for sz in (-.38, .38):
        hv.box("jbox", bx, yb + .14, sz, .52, .20, .40, .020, 4)
        hv.box("alloy", bx, yb + .24, sz, .54, .016, .42, .006, 2)
    hv.tube("rubber", [(ax, ya + .39, .38), (sgn * 6.32, yc + .24, .44), (sgn * 6.50, yc + .18, .50)], .014, 8)
    hv.emit("roof_hv_details")


def body_extra(car, m, windows):
    """Add 18000-series window central vertical mullions + upper horizontal transom bars (railfile_18201a.jpg).
    Called inside `with kit.inset(...)`, so z is in pre-inset body coordinates (skin outer = 1.4750).
    """
    z_out = 1.4712
    for s, side in SIDES:
        for bay in car["sides"][side]:
            for p in bay["panes"]:
                if p["w"] > 1.3:
                    # 2-pane wide bay window: crisp dark central vertical mullion + upper horizontal transom
                    windows.box("rubber", p["x"], p["y"], s * (z_out - .003), .036, p["h"] - .05, .010, .003)
                    windows.box("inox", p["x"], p["y"], s * (z_out - .0005), .018, p["h"] - .06, .005, .002)
                    # Upper transom bar (opening sash divider at ~70% height)
                    yt = p["y"] + p["h"] * 0.20
                    windows.box("rubber", p["x"], yt, s * (z_out - .004), p["w"] - .06, .022, .008, .002)
                elif p["w"] > 0.65:
                    # End narrow window: upper horizontal transom bar
                    yt = p["y"] + p["h"] * 0.20
                    windows.box("rubber", p["x"], yt, s * (z_out - .004), p["w"] - .06, .022, .008, .002)


def _lead_waist_step(car):
    """Lead car crew-door diagonal waist-band termination (railfile_18001a.jpg & commons_18007_qtr.jpg):
    Applies the crisp forward diagonal royal-purple slash + continuous pale-lavender band across the crew door
    (x=8.68..9.48, y=1.72..1.98) directly on the bare aluminum side wall.
    """
    if not car.get("leadWaistStep"):
        return
    inset = car["body"].get("inset", 0.0)
    z_wall = 1.4750 - inset + 0.0008  # 1.3908 m, flush on bare aluminum skin
    x0_map, x1_map = 8.68, 9.48
    y0_map, y1_map = 1.72, 1.98

    def uv_step(x, y):
        tx = max(0.0, min(1.0, (x - x0_map) / (x1_map - x0_map)))
        ty = max(0.0, min(1.0, (y - y0_map) / (y1_map - y0_map)))
        # decals atlas [0, 1024, 1024, 512] -> u in [0..0.5], v in [0.25..0.50]
        return (0.001 + 0.498 * tx, 0.251 + 0.248 * ty)

    m = Batch()
    for s in BOTH:
        quad = [(x0_map, y0_map), (x1_map, y0_map), (x1_map, y1_map), (x0_map, y1_map)]
        if s < 0:
            quad = quad[::-1]
        m.face("decals", [(qx, qy, s * z_wall) for qx, qy in quad],
               [uv_step(qx, qy) for qx, qy in quad])
    if m.faces:
        m.emit("lead_waist_step")


def build(car):
    bogie_18000.replace(car)
    _lead_waist_step(car)
    for item in car.get("roofUnits", []):
        _hvac_18000(item["node"], item["x"])
    _panto_18000(car)
    if car.get("nose"):
        _build_front(car)
        cab_desk.build(car)
