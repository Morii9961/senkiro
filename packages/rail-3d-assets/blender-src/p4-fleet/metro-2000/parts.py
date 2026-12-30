"""Tokyo Metro 2000 series (Marunouchi Line) bespoke geometry:
- Compound-curved pebble-smooth capsule nose built on common/section_loft.py (zero edits to common/)
- Wide elliptical gloss-black smile-arc front glass mask with 4 symmetrical windscreen panes
  (twin main panes + twin wrap-around corner panes), upper LED row (32x32 run 49 + 128x32 M25 Ikebukuro),
  twin round crimson tail lamps at mask corners, single driver-side wiper, subtle 2001 front car number
- Iconic peanut/gourd silver-bezel headlamp pods (10-petal Koito flower main LED outer-upper + aux inner-lower)
- Scarlet front bumper with 3 horizontal wrap-around grooves, central chrome accent bar, recessed coupler
  pocket with Shibata tightlock coupler and dark lower skirt/pilot blocks
- Signature circular end windows (diameter 0.92 m) with brushed silver outer ring and dark gasket
- Roof-edge white band with dual intersecting black sine-wave pattern + lead car diagonal front drop band
  (node `metro2000_side_trim` automatically protected by tools/fleet-lod/rules.ts SKIN!)
- Flush low-profile embedded roof HVAC grilles (NO pantograph!)
- Light-silver underfloor equipment boxes and SC108 third-rail 600 V DC collector shoe beams merged into bogies
- Olive-grey driving cab desk with dual LCD instruments and yellow 6-car plaque.

NO Tokyo Metro heart-M logo or commercial advertising anywhere.
"""
from math import atan2, cos, pi, sin

import bpy
import kit
from kit import BOTH, SIDES, UP, Batch, V, rounded
from section_loft import Loft

UP_V = V(UP)
BODY_INSET = 0.0809
HALF_W = 1.3900  # Exact 2.7800 m width after kit.inset(0.0809)


def _inset_z(z_spec):
    """Exact replica of kit.Batch.emit inset shift so Nose2000 joins body_shell to 0.0000 m."""
    return z_spec - BODY_INSET * min(1.0, max(0.0, (abs(z_spec) - 1.10) / 0.15))


def _c2_arc(z, z0, z1, y0, y1, power=1.0):
    if z <= z0:
        return y0
    if z >= z1:
        return y1
    t = ((z - z0) / max(1e-9, z1 - z0)) ** power
    return y0 + (y1 - y0) * (0.5 - 0.5 * cos(pi * t))


# ---------------------------------------------------------------------------
# 1. Circular end windows (body_extra hook, runs inside kit.inset context)
# ---------------------------------------------------------------------------
def body_extra(car, m, windows):
    """Build signature 0.92 m circular end windows inside the open square holes in body_shell."""
    cfg = car.get("m2000")
    if not cfg:
        return
    body = car["body"]
    z_skin_out = body["skin"]["z"] + body["skin"]["t"] / 2   # 1.4709
    z_skin_in = body["skin"]["z"] - body["skin"]["t"] / 2    # 1.4659
    z_lin_in = body["lining"]["z"] - body["lining"]["t"] / 2 # 1.3650
    z_lin_out = body["lining"]["z"] + body["lining"]["t"] / 2 # 1.3850

    n_seg = 48
    for rw in cfg.get("roundWindows", []):
        cx, cy, r_out = rw["x"], rw["y"], rw["r"]  # r_out = 0.460 m (diameter 0.92 m)
        half_sq = 0.480  # Matches 0.96 x 0.96 open pane in spec.json
        r_frame_in = r_out - 0.028  # 0.432 m silver frame inner edge
        r_glass = r_frame_in - 0.014  # 0.418 m rubber seal inner edge (glass clear radius)

        def circle_ring(rad, z_val, s):
            return [(cx + rad * cos(2 * pi * i / n_seg), cy + rad * sin(2 * pi * i / n_seg), s * z_val)
                    for i in range(n_seg)]

        def square_proj(rad_ang, s, z_val):
            # Project angle onto the 0.96 x 0.96 square boundary seamlessly
            ca, sa = cos(rad_ang), sin(rad_ang)
            scale = half_sq / max(abs(ca), abs(sa))
            return (cx + ca * scale, cy + sa * scale, s * z_val)

        for s in BOTH:
            # Fill spandrels between square cut-out and circular outer edge (exterior scarlet + interior pink)
            sq_out = [square_proj(2 * pi * i / n_seg, s, z_skin_out) for i in range(n_seg)]
            sq_in = [square_proj(2 * pi * i / n_seg, s, z_lin_in) for i in range(n_seg)]
            circ_out = circle_ring(r_out - 0.002, z_skin_out, s)
            circ_in = circle_ring(r_frame_in, z_lin_in, s)
            # Outer scarlet skin spandrel
            if s > 0:
                m.join("scarlet", sq_out, circ_out)
                m.join("wall_pink", circ_in, sq_in)
            else:
                m.join("scarlet", circ_out, sq_out)
                m.join("wall_pink", sq_in, circ_in)

            # Raised rounded brushed-silver circular outer bezel (matches round_window.jpg!)
            bezel_rows = [
                (r_out, z_skin_out - 0.002),
                (r_out, z_skin_out + 0.004),
                (r_out - 0.006, z_skin_out + 0.007),
                (r_frame_in + 0.005, z_skin_out + 0.007),
                (r_frame_in, z_skin_out + 0.003),
                (r_frame_in, z_skin_out - 0.008),
            ]
            b_rings = [circle_ring(rad, zv, s) for rad, zv in bezel_rows]
            for a, b in zip(b_rings, b_rings[1:]):
                windows.join("sash_silver", a if s > 0 else a[::-1], b if s > 0 else b[::-1])

            # Dark rubber gasket ring + interior pink reveal sleeve + single glazing disc
            g_outer = circle_ring(r_frame_in, z_skin_out - 0.008, s)
            g_inner = circle_ring(r_glass, z_skin_out - 0.011, s)
            windows.join("rubber", g_outer if s > 0 else g_outer[::-1], g_inner if s > 0 else g_inner[::-1])
            lin_ring = circle_ring(r_frame_in, z_lin_in, s)
            windows.join("wall_pink", g_outer if s > 0 else g_outer[::-1], lin_ring if s > 0 else lin_ring[::-1])
            # Single clean circular glass pane (audit glazing ray hits exactly 2 train_glass panes across car!)
            pane = circle_ring(r_glass + 0.002, z_skin_out - 0.010, s)
            windows.face("train_glass", pane if s > 0 else pane[::-1])


# ---------------------------------------------------------------------------
# 2. Compound-curved capsule nose (common/section_loft.Loft)
# ---------------------------------------------------------------------------
def _build_nose_stations():
    """Exact cross-section from roof crown (v=0) to red skirt lip (v=10) at x=8.100 m."""
    # Exact true Z coordinates after kit.inset(0.0809) on body.eave & body.crown
    s0 = [
        (0.0000, 3.4800),                 # v=0 roof crown center
        (0.5000, 3.4675),                 # v=1 crown arc mid
        (1.0000, 3.4300),                 # v=2 crown/eave seam
        (_inset_z(1.1864), 3.3700),       # v=3 upper shoulder
        (_inset_z(1.3314), 3.2800),       # v=4 mid shoulder
        (_inset_z(1.4264), 3.1800),       # v=5 lower shoulder
        (HALF_W, 3.0800),                 # v=6 top of vertical side wall
        (HALF_W, 2.4500),                 # v=7 mid-upper wall
        (HALF_W, 1.6200),                 # v=8 lower-mid wall
        (HALF_W, 0.8700),                 # v=9 bottom skirt edge
        (0.0000, 0.8700),                 # v=10 bottom centerline closure
    ]

    def scaled(x, roof_s, shoulder_s, side_s, low_s):
        out = []
        for idx, (z, y) in enumerate(s0):
            if idx in (0, 10):
                out.append((0.0, y))
            elif idx <= 2:
                out.append((z * roof_s, y))
            elif idx <= 5:
                out.append((z * shoulder_s, y))
            elif idx <= 7:
                out.append((z * side_s, y))
            else:
                out.append((z * low_s, y))
        return (x, out)

    # Smooth rounded capsule planform from x=8.100 to x=8.815 (+0.025 belly -> 8.8400 m exact!)
    # Keep lower side walls taut & upright (matching resp_front_1348367.jpg) rather than boat-hull tapered!
    return [
        (8.100, s0),                                # u=0 body seam
        (8.100, s0),                                # u=1 flat side tangent lock
        scaled(8.340, 0.93, 0.965, 0.980, 0.978),   # u=2 gentle side wrap
        scaled(8.560, 0.80, 0.865, 0.905, 0.900),   # u=3 generous upright rounded corner
        scaled(8.730, 0.58, 0.650, 0.700, 0.695),   # u=4 curved face transition
        scaled(8.815, 0.29, 0.325, 0.350, 0.348),   # u=5 flat center tangent lock (dx/dz = 0)
        scaled(8.815, 0.00, 0.000, 0.000, 0.000),   # u=6 centerline closure (z=0)
    ]


def _rake_dx(y):
    """Smooth analytic dome/rake profile for the capsule front (max +0.025 m at y=1.35 m -> X=8.8400 m)."""
    if y >= 1.35:
        t = min(1.0, (y - 1.35) / (3.48 - 1.35))
        return 0.025 - 0.130 * (t ** 1.45) - 0.130 * (t ** 3.8)
    t = min(1.0, (1.35 - y) / (1.35 - 0.87))
    return 0.025 - 0.032 * (t ** 1.8)


class Nose2000(Loft):
    """Pebble-smooth compound-curved Tokyo Metro 2000 nose on common/section_loft.Loft."""

    def __init__(self):
        super().__init__(_build_nose_stations())

    def point(self, u, v, side=1):
        p = super().point(u, v, side)
        # Start rake smoothstep cleanly past x=8.12 so x=8.10 body_shell seam has zero normal step!
        t = max(0.0, min(1.0, (p.x - 8.120) / 0.695))
        w = t * t * (3.0 - 2.0 * t)
        dy = 0.0
        if p.y < 1.10:
            ky = (1.10 - p.y) / (1.10 - 0.87)
            dy = -0.020 * ky * w
        return V((p.x + _rake_dx(p.y) * w, p.y + dy, p.z))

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

    def v_for_y(self, u, y_target, lo=0.0, hi=9.0):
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


# Elliptical gloss-black smile-arc front mask (measured on resp_front_1348367.jpg, 105.76 px/m)
_MASK_Z_OUT = 1.326


def _mask_top_y(z):
    t = min(1.0, abs(z) / _MASK_Z_OUT)
    # Full arched crown hugging roof brow tightly (only ~4.5 cm scarlet hairline at top!)
    return 2.520 + (3.435 - 2.520) * max(0.0, 1.0 - t ** 2.35) ** 0.45


def _mask_bot_y(z):
    t = min(1.0, abs(z) / _MASK_Z_OUT)
    # Iconic sweeping smile arc (1.510 m at center -> 2.52 m at side cheek)
    return 2.520 - (2.520 - 1.510) * max(0.0, 1.0 - t ** 2.15) ** 0.54


def _win_span(z):
    """4-pane tall windscreen top & bottom edges inside the elliptical black mask."""
    az = abs(z)
    # Taller upper edge just below compact LED brow (y=3.02 m -> tall stately panes like resp_front!)
    if az <= 0.86:
        y_top = 3.015 - 0.015 * (az / 0.86) ** 2
    else:
        t = min(1.0, (az - 0.86) / (1.255 - 0.86))
        y_top = 3.000 - 0.340 * (t ** 1.95)
    t_b = min(1.0, az / 1.255)
    y_bot = 1.845 + 0.415 * (t_b ** 2.15)
    return y_bot, max(y_bot + 0.02, y_top)


def _loft_pt(loft, z, y, lift=0.0):
    s = 1 if z >= 0 else -1
    u = loft.u_for_z(abs(z), 7.0)
    v = loft.v_for_y(u, y, 0.0, 9.0)
    return loft.point(u, v, s) + loft.normal(u, v, s) * lift


def _build_nose_skin(loft):
    skin_b = Batch()
    glass_b = Batch()

    u_mask = loft.u_for_z(_MASK_Z_OUT, 7.0)
    u_cor_out = loft.u_for_z(1.248, 7.0)
    u_cor_in = loft.u_for_z(0.955, 7.0)
    u_main_out = loft.u_for_z(0.902, 7.0)
    u_main_in = loft.u_for_z(0.030, 7.0)

    def z_u(u):
        return loft.z_of(u, 7.0)

    def roof_grey(u):
        # Smooth matte-grey roof crown blending back to body_shell grey roof (z<=1.00)
        return (0.0, 2.0)

    def mask_full(u):
        z = z_u(u)
        return (loft.v_for_y(u, _mask_top_y(z)), loft.v_for_y(u, _mask_bot_y(z)))

    def mask_above(u):
        z = z_u(u)
        _, wt = _win_span(z)
        return (loft.v_for_y(u, _mask_top_y(z)), loft.v_for_y(u, wt))

    def win_glass(u):
        z = z_u(u)
        wb, wt = _win_span(z)
        return (loft.v_for_y(u, wt), loft.v_for_y(u, wb))

    def mask_below(u):
        z = z_u(u)
        wb, _ = _win_span(z)
        return (loft.v_for_y(u, wb), loft.v_for_y(u, _mask_bot_y(z)))

    bands = [
        # Rear roof crown stays matte grey to match body_shell roof, fading to scarlet dome at brow
        (0.0, 1.8, roof_grey, (skin_b, "roof")),
        (u_mask, u_cor_out, mask_full, (skin_b, "mask_black")),
        (u_cor_out, u_cor_in, mask_above, (skin_b, "mask_black")),
        (u_cor_out, u_cor_in, win_glass, (glass_b, "cab_glass")),
        (u_cor_out, u_cor_in, mask_below, (skin_b, "mask_black")),
        (u_cor_in, u_main_out, mask_full, (skin_b, "mask_black")),
        (u_main_out, u_main_in, mask_above, (skin_b, "mask_black")),
        (u_main_out, u_main_in, win_glass, (glass_b, "cab_glass")),
        (u_main_out, u_main_in, mask_below, (skin_b, "mask_black")),
        (u_main_in, loft.u_max, mask_full, (skin_b, "mask_black")),
    ]

    loft.skin((skin_b, "scarlet"), bands, steps=24, across=9)
    return skin_b, glass_b


def _peanut_contour(z_in, y_in, r_in, z_out, y_out, r_out, scale=1.0):
    """Smooth gourd / peanut (300-series homage) outline around two circles (in-lower & out-upper)."""
    # Parametric envelope via radial distance from segment / metaball iso-contour (smooth pinched waist!)
    zc = 0.5 * (z_in + z_out)
    yc = 0.5 * (y_in + y_out)
    ang0 = atan2(y_out - y_in, z_out - z_in)
    ca, sa = cos(ang0), sin(ang0)
    # Solve smooth metaball field f(p) = (r_in/d1)^p + (r_out/d2)^p == 1.0 along polar rays
    pts = []
    n = 48
    ri = r_in * scale
    ro = r_out * scale
    for i in range(n):
        th = 2.0 * pi * i / n
        dz, dy = cos(th), sin(th)
        # Bisect ray from (zc, yc) outward until metaball potential drops to 1.0
        lo, hi = 0.02, 0.30
        for _ in range(18):
            mid = 0.5 * (lo + hi)
            pz = zc + mid * dz
            py = yc + mid * dy
            d1 = ((pz - z_in) ** 2 + (py - y_in) ** 2) ** 0.5
            d2 = ((pz - z_out) ** 2 + (py - y_out) ** 2) ** 0.5
            val = (ri / max(1e-5, d1)) ** 4.2 + (ro / max(1e-5, d2)) ** 4.2
            if val > 1.0:
                lo = mid
            else:
                hi = mid
        r_hit = 0.5 * (lo + hi)
        pts.append((zc + r_hit * dz, yc + r_hit * dy))
    return pts


def _build_headlamps_and_taillamps(loft, fit, glass):
    """Iconic bold silver peanut/gourd headlamp pods (10-petal 3D Koito flower main LED at outer-upper
    + smaller aux LED at inner-lower) & prominent round upper tail lamps aligned with the LED row."""
    lights = {}
    # Bold peanut pod matched to resp_lamp_1348370.jpg (measured span 218-256 px upper vs 190-214 px lower):
    # Larger circular main lamp at outer-upper, smaller circular aux lamp at inner-lower.
    z_out, y_out, r_out = 1.080, 1.610, 0.105   # Outer-upper large lobe (10-petal Koito main LED)
    z_in, y_in, r_in = 0.950, 1.495, 0.076      # Inner-lower smaller lobe (auxiliary LED)

    outer_zy = _peanut_contour(z_in, y_in, r_in, z_out, y_out, r_out, scale=1.10)
    rim_zy = _peanut_contour(z_in, y_in, r_in, z_out, y_out, r_out, scale=0.96)
    inner_zy = _peanut_contour(z_in, y_in, r_in, z_out, y_out, r_out, scale=0.83)

    for s, _ in SIDES:
        # Thick sculpted brushed-silver peanut bezel with deep dark inner cavity
        b0 = [_loft_pt(loft, s * z, y, -0.002) for z, y in outer_zy]
        b1 = [_loft_pt(loft, s * z, y, 0.015) for z, y in outer_zy]
        b2 = [_loft_pt(loft, s * z, y, 0.018) for z, y in rim_zy]
        b3 = [_loft_pt(loft, s * z, y, 0.006) for z, y in inner_zy]
        b4 = [_loft_pt(loft, s * z, y, -0.012) for z, y in inner_zy]
        for a, b in ((b0, b1), (b1, b2), (b2, b3)):
            fit.join("sash_silver", a if s > 0 else a[::-1], b if s > 0 else b[::-1])
        fit.join("lamp_cavity", b3 if s > 0 else b3[::-1], b4 if s > 0 else b4[::-1])
        fit.face("lamp_cavity", b4 if s > 0 else b4[::-1])

        # 3D multi-bead Koito 10-petal flower main headlamp (outer-upper) + crisp aux headlamp (inner-lower)
        head_b = Batch()
        # 1) Main 10-petal flower ring (outer-upper large lobe)
        u_m = loft.u_for_z(z_out, 7.0)
        v_m = loft.v_for_y(u_m, y_out, 0.0, 9.0)
        nrm_m = loft.normal(u_m, v_m, s)
        right_m = UP_V.cross(nrm_m).normalized()
        up_m = nrm_m.cross(right_m).normalized()
        cm = loft.point(u_m, v_m, s) - nrm_m * 0.003
        fit.lathe("chrome", cm, tuple(nrm_m), [(0, 0.068), (0.006, 0.068), (0.007, 0.059)], 24)
        # 10 individual flower-petal LED dies arranged in a ring + bright center emitter
        ring_r = 0.039
        bead_r = 0.0135
        for k in range(10):
            ang = 2.0 * pi * k / 10.0
            p = cm + nrm_m * 0.006 + right_m * (ring_r * cos(ang)) + up_m * (ring_r * sin(ang))
            sf = len(head_b.faces)
            head_b.lathe("head", p, tuple(nrm_m), [(0, bead_r), (0.003, bead_r * 0.92), (0.006, bead_r * 0.50)], 10)
            for fi in range(sf, len(head_b.faces)):
                idx, _ = head_b.attrs[fi]
                head_b.attrs[fi] = (idx, [(0.75, 0.5) for _ in head_b.faces[fi]])
        # Center lens bead
        sf = len(head_b.faces)
        head_b.lathe("head", cm + nrm_m * 0.006, tuple(nrm_m), [(0, 0.020), (0.005, 0.016)], 12)
        for fi in range(sf, len(head_b.faces)):
            idx, _ = head_b.attrs[fi]
            head_b.attrs[fi] = (idx, [(0.75, 0.5) for _ in head_b.faces[fi]])

        # 2) Auxiliary round headlamp (inner-lower smaller lobe)
        u_a = loft.u_for_z(z_in, 7.0)
        v_a = loft.v_for_y(u_a, y_in, 0.0, 9.0)
        nrm_a = loft.normal(u_a, v_a, s)
        ca = loft.point(u_a, v_a, s) - nrm_a * 0.003
        fit.lathe("chrome", ca, tuple(nrm_a), [(0, 0.044), (0.006, 0.044), (0.007, 0.037)], 20)
        sf = len(head_b.faces)
        head_b.lathe("head", ca + nrm_a * 0.006, tuple(nrm_a), [(0, 0.033), (0.005, 0.028), (0.007, 0.016)], 18)
        for fi in range(sf, len(head_b.faces)):
            idx, _ = head_b.attrs[fi]
            head_b.attrs[fi] = (idx, [(0.75, 0.5) for _ in head_b.faces[fi]])

        # Clear flush protective glass cover over the peanut bezel
        cov = [_loft_pt(loft, s * z, y, 0.015) for z, y in inner_zy]
        glass.face("lamp_cover", cov if s > 0 else cov[::-1])

        # Upper round crimson tail lamp aligned horizontally with LED row (z=+-0.735 m, y=3.195 m)
        tail_b = Batch()
        tz, ty, tr = 0.735, 3.195, 0.068
        u_t = loft.u_for_z(tz, 7.0)
        v_t = loft.v_for_y(u_t, ty, 0.0, 9.0)
        nrm_t = (loft.normal(u_t, v_t, s) + V((0.65, 0.0, 0.0))).normalized()
        ct = loft.point(u_t, v_t, s) + loft.normal(u_t, v_t, s) * 0.007
        fit.lathe("sash", ct - nrm_t * 0.003, tuple(nrm_t), [(0, tr + 0.010), (0.006, tr + 0.010), (0.007, tr)], 24)
        tail_b.lathe("tail", ct, tuple(nrm_t), [(0, tr), (0.006, tr * 0.96), (0.011, tr * 0.76)], 24)

        lights[s] = {"head": head_b, "tail": tail_b}
    return lights


def _build_front_signs_wiper_bumper(loft, fit, car):
    """Upper LED signs (32x32 run 49 at +Z, 128x32 M25 Ikebukuro at -Z), single wiper,
    front car number, 3 scarlet bumper grooves, chrome bar, open coupler bay & slender pilot blocks."""
    # 1. Front LED panels inside upper black brow (aligned with tail lamps at y=3.195 m)
    for node_name, mat, zc, yc, w, h in (
        ("sign_type_front", "service_id", +0.470, 3.195, 0.165, 0.165),   # 32x32 run "49"
        ("sign_dest_front", "front_dest", -0.105, 3.195, 0.660, 0.165),   # 128x32 "M25 池袋"
    ):
        b = Batch()
        s = 1 if zc >= 0 else -1
        u = loft.u_for_z(abs(zc), 7.0)
        v = loft.v_for_y(u, yc, 0.0, 9.0)
        nrm = loft.normal(u, v, s)
        right = UP_V.cross(nrm).normalized()
        up_loc = nrm.cross(right).normalized()
        c = loft.point(u, v, s) + nrm * 0.006
        b.panel("lamp_cavity", c - nrm * 0.001, right, up_loc, w + 0.024, h + 0.024)
        b.panel(mat, c + nrm * 0.002, right, up_loc, w, h)
        b.emit(node_name)

    # 2. Windscreen pane perimeter rubber gaskets
    for s in BOTH:
        for z0, z1 in ((0.030, 0.902), (0.955, 1.248)):
            top_pts = [_loft_pt(loft, s * (z0 + (z1 - z0) * i / 10), _win_span(z0 + (z1 - z0) * i / 10)[1], 0.003)
                       for i in range(11)]
            bot_pts = [_loft_pt(loft, s * (z0 + (z1 - z0) * i / 10), _win_span(z0 + (z1 - z0) * i / 10)[0], 0.003)
                       for i in range(10, -1, -1)]
            fit.tube("rubber", top_pts + bot_pts + [top_pts[0]], 0.009, 6)

    # 3. Single driver-side windscreen wiper (on -Z pane, sweeping from lower-right up-left)
    w_b = Batch()
    piv = _loft_pt(loft, -0.56, 1.85, 0.008)
    piv_top = _loft_pt(loft, -0.56, 1.85, 0.034)
    tip = _loft_pt(loft, -0.34, 2.44, 0.028)
    w_b.rod("rubber", piv, piv_top, 0.015, 12)
    w_b.rod("sash", piv_top, tip, 0.007, 8)
    bl_a = _loft_pt(loft, -0.22, 2.74, 0.020)
    bl_b = _loft_pt(loft, -0.46, 2.14, 0.020)
    w_b.rod("rubber", bl_a, bl_b, 0.008, 8)
    w_b.emit("cab_wiper_main", tuple(piv))

    # 4. Subtle silver front car number "2001" on +Z main windscreen lower-inner corner
    u_n = loft.u_for_z(0.45, 7.0)
    v_n = loft.v_for_y(u_n, 1.94, 0.0, 9.0)
    nrm_n = loft.normal(u_n, v_n, 1)
    r_n = UP_V.cross(nrm_n).normalized()
    u_loc_n = nrm_n.cross(r_n).normalized()
    cn = loft.point(u_n, v_n, 1) + nrm_n * 0.006
    dec = Batch()
    dec.plate(tuple(cn), tuple(r_n), 0.34, 0.11, car["m2000"]["frontNumRect"], up=tuple(u_loc_n), k="decals")
    # Yellow 6-car plaque inside upper-right of driver windscreen (-Z side)
    u_6 = loft.u_for_z(0.80, 7.0)
    v_6 = loft.v_for_y(u_6, 2.80, 0.0, 9.0)
    nrm_6 = loft.normal(u_6, v_6, -1)
    r_6 = UP_V.cross(nrm_6).normalized()
    u_loc_6 = nrm_6.cross(r_6).normalized()
    c6 = loft.point(u_6, v_6, -1) + nrm_6 * 0.005
    dec.plate(tuple(c6), tuple(r_6), 0.12, 0.09, [600, 540, 160, 120], up=tuple(u_loc_6), k="decals")
    dec.emit("cab_front_decals")

    # 5. Three signature horizontal bumper grooves wrapping around nose + central chrome bar
    for gy in (1.085, 1.020, 0.955):
        pts = [_loft_pt(loft, -1.36 + 2.72 * i / 36, gy, 0.003) for i in range(37)]
        fit.tube("scarlet_groove", pts, 0.0065, 8)
    bar_pts = [_loft_pt(loft, -0.58 + 1.16 * i / 20, 1.085, 0.009) for i in range(21)]
    fit.tube("chrome", bar_pts, 0.0085, 8)

    # 6. Airy open under-bumper bay with slender dark frame, pale rail-guard blocks & Shibata coupler
    # Recessed underframe crossbeam set cleanly back under the red bumper (NO chunky black brick!)
    fit.box("skirt_dark", 8.28, 0.78, 0.0, 0.36, 0.18, 2.24, 0.012, 2)
    for s in BOTH:
        # Slender vertical dark under-frame hanger & pale-grey rail-guard foot (resp_coupler_1348369.jpg!)
        fit.box("skirt_dark", 8.50, 0.64, s * 0.76, 0.14, 0.34, 0.18, 0.012, 2)
        fit.box("under_light", 8.54, 0.44, s * 0.76, 0.12, 0.22, 0.14, 0.010, 2)
        fit.box("skirt_dark", 8.54, 0.31, s * 0.76, 0.10, 0.05, 0.20, 0.006, 2)
        # Subtle lower dark coupler pocket side cheeks
        fit.box("skirt_dark", 8.56, 0.72, s * 0.42, 0.18, 0.20, 0.05, 0.008)
    # Central Shibata tightlock coupler assembly at y=0.61 m (clear of nose tip X=8.8400)
    fit.box("skirt_dark", 8.46, 0.61, 0.0, 0.38, 0.13, 0.20, 0.01)
    fit.box("coupler", 8.68, 0.61, 0.0, 0.26, 0.19, 0.28, 0.018, 2)
    fit.box("coupler", 8.79, 0.61, 0.0, 0.06, 0.22, 0.32, 0.014, 2)
    fit.box("skirt_dark", 8.815, 0.61, 0.0, 0.02, 0.10, 0.12, 0.005)
    fit.box("coupler", 8.72, 0.46, 0.0, 0.18, 0.09, 0.24, 0.012, 2)


# ---------------------------------------------------------------------------
# 3. White dual sine-wave band, lead diagonal drop, crew window & decals
# ---------------------------------------------------------------------------
def _side_bands_and_decals(car):
    """Roof-edge white band with dual intersecting black sine-wave texture (`metro2000_side_trim`),
    lead diagonal drop band, crew door window, and side car numbers / wheelchair-pram icons."""
    cfg = car["m2000"]
    trim_b = Batch()
    dec_b = Batch()

    z_band = HALF_W + 0.0016  # 1.3916 m (flush on scarlet skin, well clear of sliding doors!)
    y_bot, y_top = 2.880, 3.105
    x0, x1 = cfg["bandSpan"]
    sign_xs = car.get("sideSign", [{}])[0].get("x", {}).get("L", [])
    rw_xs = [rw["x"] for rw in cfg.get("roundWindows", []) if rw.get("icons")]

    def band_segment(a, b, s, plain_white=False):
        if b - a < 0.02:
            return
        mat = "band_white" if plain_white else "sine_band"
        # Tile sine_band at 1.12 m per texture repeat (2 full cycles = 4 eye-ovals per 1.12 m -> 0.56 m wavelength)
        u0, u1 = a / 1.12, b / 1.12
        pts = [(a, y_bot, s * z_band), (b, y_bot, s * z_band), (b, y_top, s * z_band), (a, y_top, s * z_band)]
        uvs = [(u0, 0.0), (u1, 0.0), (u1, 1.0), (u0, 1.0)]
        trim_b.face(mat, pts if s > 0 else pts[::-1], uvs if s > 0 else uvs[::-1])

    with kit.plain():
        for s in BOTH:
            # Split horizontal band around plain-white icon zones (above round windows with wheelchair/pram)
            # and side LED cutouts so icons sit on clean solid white (matches round_window.jpg!)
            cuts = []
            for rx in rw_xs:
                cuts.append((max(x0, rx - 0.65), min(x1, rx + 0.65), True))
            for sx in sign_xs:
                cuts.append((max(x0, sx - 0.36), min(x1, sx + 0.36), True))
            cuts.sort()
            cur = x0
            for ca, cb, is_plain in cuts:
                if ca > cur:
                    band_segment(cur, ca, s, plain_white=False)
                band_segment(ca, cb, s, plain_white=is_plain)
                cur = max(cur, cb)
            if cur < x1:
                band_segment(cur, x1, s, plain_white=False)

            # Lead car signature diagonal white drop band at front of window 1 (coocan_METRO-2017.jpg)
            diag = cfg.get("diagDrop")
            if diag:
                xt, yt, yb, sl, bw = diag["xTop"], diag["yTop"], diag["yBot"], diag["slope"], diag["w"]
                # Smooth rounded knee joining horizontal white band (y=2.88..3.105) to diagonal stripe
                n_k = 10
                # Diagonal stripe descends from (xt, 2.88..3.105) down to (xt + (2.99-yb)*sl, yb)
                xb_c = xt + (yt - yb) * sl
                # Half-horizontal width of diagonal band
                hw = bw * 0.52
                # Rounded elbow cap at (xt, yt)
                knee = [
                    (xt - 0.02, y_bot, s * z_band),
                    (xt + hw * 0.45, y_bot, s * z_band),
                    (xt + hw * 1.15, y_bot + 0.06, s * z_band),
                    (xt + hw * 0.90, y_top - 0.03, s * z_band),
                    (xt + hw * 0.20, y_top, s * z_band),
                    (xt - 0.02, y_top, s * z_band),
                ]
                trim_b.face("band_white", knee if s > 0 else knee[::-1])
                # Clean diagonal band running down to bottom red skirt edge (y=0.870)
                # Note: window 1 frame stands at z=1.394, so band at z=1.3916 passes cleanly behind corner frame
                p_top_l = (xt + hw * 0.18, y_bot + 0.02, s * z_band)
                p_top_r = (xt + hw * 1.15, y_bot + 0.06, s * z_band)
                p_bot_r = (xb_c + hw * 0.88, yb, s * z_band)
                p_bot_l = (xb_c - hw * 0.10, yb, s * z_band)
                quad = [p_bot_l, p_bot_r, p_top_r, p_top_l]
                trim_b.face("band_white", quad if s > 0 else quad[::-1])

            # Crew door window with silver bezel (lead car only)
            if car.get("nose"):
                cd = car["crewDoor"]
                trim_b.box("sash_silver", cd["x"], 2.30, s * (HALF_W + 0.001), 0.36, 0.84, 0.005, 0.045, 3)
                trim_b.box("train_glass", cd["x"], 2.30, s * (HALF_W + 0.003), 0.31, 0.79, 0.004, 0.04, 3)

            # Wheelchair & stroller blue icons on white band above round window (matches round_window.jpg!)
            for rw in cfg.get("roundWindows", []):
                if rw.get("icons"):
                    dec_b.plate((rw["x"] - 0.16, 2.992, s * (HALF_W + 0.0032)), (s, 0, 0),
                                0.175, 0.175, [0, 540, 256, 256], k="decals")
                    dec_b.plate((rw["x"] + 0.06, 2.992, s * (HALF_W + 0.0032)), (s, 0, 0),
                                0.175, 0.175, [280, 540, 256, 256], k="decals")

            # Crisp white side car number near lower-end scarlet body (NO heart-M logo!)
            num_x = -7.84 if car.get("nose") else -7.65
            dec_b.plate((num_x, 1.32, s * (HALF_W + 0.003)), (s, 0, 0),
                        0.32, 0.11, cfg["sideNumRect"], k="decals")

    # Node named `metro2000_side_trim` automatically matches tools/fleet-lod/rules.ts SKIN whitelist!
    trim_b.emit("metro2000_side_trim")
    dec_b.emit("body_decals")


# ---------------------------------------------------------------------------
# 4. Low-profile roof HVAC grilles (NO pantograph) & light-silver underfloor
# ---------------------------------------------------------------------------
def _roof_and_underfloor(car):
    cfg = car["m2000"]
    # Low-profile embedded shallow silver-grey HVAC roof grilles (matches coocan_METRO-2017.jpg)
    roof_b = Batch()
    with kit.plain():
        spans = [(-4.8, -0.8), (0.8, 4.8)]
        for x0, x1 in spans:
            xc, ln = 0.5 * (x0 + x1), x1 - x0
            roof_b.box("hvac", xc, 3.475, 0.0, ln, 0.036, 1.44, 0.014, 2)
            roof_b.box("roof", xc, 3.495, 0.0, ln - 0.24, 0.012, 1.18, 0.006)
            for fx in (-1.2, 0.0, 1.2):
                roof_b.rod("sash", (xc + fx, 3.501, 0.0), (xc + fx, 3.506, 0.0), 0.30, 20)
                roof_b.box("hvac", xc + fx, 3.508, 0.0, 0.54, 0.004, 0.03)
                roof_b.box("hvac", xc + fx, 3.508, 0.0, 0.03, 0.004, 0.54)
        # Front cab low radio/antenna cover plate on lead roof (coocan_METRO-2017.jpg)
        if car.get("nose"):
            roof_b.box("hvac", 6.45, 3.478, 0.0, 1.85, 0.034, 1.28, 0.015, 2)
            roof_b.box("roof", 6.45, 3.498, 0.0, 1.65, 0.008, 1.08, 0.005)
    roof_b.emit("hvac_units")

    # Light silver-grey underfloor equipment cabinets (matches quarter_2134.jpg & coocan_METRO-2017.jpg)
    uf = Batch()
    x0, x1 = cfg["underBoxes"]
    with kit.plain():
        # Main longitudinal central spine & modular pale-grey boxes on both sides
        uf.box("skirt_dark", 0.5 * (x0 + x1), 0.72, 0.0, x1 - x0, 0.34, 1.60, 0.015)
        if cfg.get("kind") == "mid-t":
            # Trailer/auxiliary car (2200): SIV cabinet, air compressor, battery box & twin air tanks
            boxes = [
                (x0 + 0.85, 1.48, 0.44, 1.15),
                (x0 + 2.65, 1.10, 0.42, 1.12),
                (x0 + 4.45, 1.32, 0.44, 1.16),
                (x0 + 6.10, 1.16, 0.40, 1.12),
            ]
        else:
            boxes = [
                (x0 + 0.65, 1.18, 0.44, 1.16),
                (x0 + 2.05, 1.38, 0.46, 1.18),
                (x0 + 3.55, 1.30, 0.44, 1.16),
                (x0 + 5.00, 1.26, 0.46, 1.18),
                (x0 + 6.35, 1.06, 0.42, 1.14),
            ]
        for bx, bw, bh, bz in boxes:
            if bx + bw / 2 > x1 + 0.1:
                continue
            by = 0.86 - bh / 2
            for s in BOTH:
                uf.box("under_light", bx, by, s * (bz - 0.32), bw, bh, 0.62, 0.014, 2)
                uf.box("sash", bx, by, s * bz, bw - 0.06, bh - 0.06, 0.006)
                uf.box("under_light", bx, by, s * (bz + 0.004), bw - 0.08, bh - 0.08, 0.008, 0.004)
                for j in range(4):
                    uf.box("sash", bx, by - 0.05 + j * 0.032, s * (bz + 0.009), bw * 0.55, 0.012, 0.006)
        # Underfloor air reservoirs
        for tx in (-0.9, 0.9):
            uf.rod("under_light", (tx - 0.55, 0.64, -0.45), (tx + 0.55, 0.64, -0.45), 0.14, 18)
    uf.emit("underfloor_equipment")


# ---------------------------------------------------------------------------
# 5. SC108 third-rail 600 V DC collector shoe beam + yellow axle cap dot
# ---------------------------------------------------------------------------
def _third_rail_collector(car):
    """Add SC108 yellow-dot axle cap & 600 V third-rail collector shoe beam directly into bogie nodes."""
    centers = car["bogies"]["centers"]
    wb_half = car["bogies"]["wheelbase"] / 2  # 1.000 m
    for b_idx, name in ((0, "bogie_rear"), (1, "bogie_front")):
        parent = bpy.data.objects.get(name)
        if not parent:
            continue
        bx = centers[b_idx]
        m = Batch()
        with kit.plain():
            for s in BOTH:
                # SC108 iconic yellow circular mark on axle-box cover center (resp_bogie_1348371.jpg!)
                for d in BOTH:
                    ax = bx + d * wb_half
                    m.rod("sash", (ax, 0.43, s * 1.22), (ax, 0.43, s * 1.24), 0.062, 16)
                    m.rod("axle_yellow", (ax, 0.43, s * 1.24), (ax, 0.43, s * 1.248), 0.030, 14)

            if car["m2000"].get("collectorShoe"):
                for s in BOTH:
                    z_beam = s * 1.085
                    # Brown insulated collector beam spanning axle boxes
                    m.box("shoe_beam", bx, 0.34, z_beam, wb_half * 2 + 0.14, 0.080, 0.072, 0.010, 2)
                    for d in BOTH:
                        m.box("bogie_light", bx + d * wb_half, 0.39, s * 1.035, 0.18, 0.15, 0.13, 0.010, 2)
                    # Fuse / junction box with HV warning decal
                    m.box("shoe_box", bx - 0.34, 0.36, z_beam + s * 0.052, 0.30, 0.14, 0.10, 0.010, 2)
                    m.plate((bx - 0.34, 0.36, z_beam + s * 0.105), (s, 0, 0), 0.06, 0.06,
                            [780, 560, 240, 200], k="decals")
                    # Collector shoe paddle assembly reaching outward to 600 V third rail
                    m.box("shoe_box", bx + 0.28, 0.35, z_beam + s * 0.062, 0.42, 0.155, 0.125, 0.010, 2)
                    for d in BOTH:
                        m.box("bogie", bx + 0.28 + d * 0.11, 0.29, z_beam + s * 0.110, 0.034, 0.13, 0.044, 0.006)
                    m.box("chrome", bx + 0.28, 0.225, z_beam + s * 0.145, 0.36, 0.028, 0.21, 0.008)

        shoe = m.emit(f"_shoe_tmp_{b_idx}", (bx, 0, 0))
        if shoe.data.uv_layers:
            if not parent.data.uv_layers:
                parent.data.uv_layers.new(name=shoe.data.uv_layers[0].name)
            else:
                shoe.data.uv_layers[0].name = parent.data.uv_layers[0].name
        bpy.ops.object.select_all(action="DESELECT")
        shoe.select_set(True)
        parent.select_set(True)
        bpy.context.view_layer.objects.active = parent
        bpy.ops.object.join()


# ---------------------------------------------------------------------------
# 6. Olive-grey driving cab desk & rear bulkhead (cab_2019.jpg)
# ---------------------------------------------------------------------------
def _build_cab(car):
    """Olive-grey driving console on -Z (left) side with dual LCDs, master controller & rear bulkhead."""
    cab = Batch()
    mfd_l, mfd_r = Batch(), Batch()
    with kit.plain():
        # Cab floor & rear partition wall behind driver (x=7.08 m)
        cab.box("skirt_dark", 7.82, 1.07, 0.0, 1.48, 0.03, 2.52)
        cab.box("cab_wall", 7.08, 2.08, 0.0, 0.05, 2.02, 2.56, 0.008)
        # Partition windows letting light from saloon into cab
        cab.box("part_glass", 7.08, 2.26, -0.58, 0.06, 0.90, 0.72)
        cab.box("part_glass", 7.08, 2.26, +0.58, 0.06, 0.90, 0.72)

        # Olive-grey driving console on -Z driver side (cab_2019.jpg!)
        cab.box("cab_olive", 8.26, 1.62, -0.42, 0.62, 0.72, 1.18, 0.025, 3)
        cab.box("cab_olive", 8.38, 1.98, -0.42, 0.44, 0.24, 1.14, 0.020, 3)
        # Slanted dark instrument hood facing driver (-X)
        cab.box("skirt_dark", 8.36, 2.08, -0.42, 0.36, 0.28, 1.04, 0.015, 2)

        # Dual embedded glass MFD instrument screens facing driver (-X, tilted up slightly)
        tilt = 0.32
        u_sc = V((0, 0, -1))  # Right from driver's view looking +X is +Z, so panel right = (0,0,1)
        up_sc = V((sin(tilt), cos(tilt), 0))
        mfd_l.panel("cab_mfd_l", (8.175, 2.07, -0.66), (0, 0, 1), up_sc, 0.30, 0.225)
        mfd_r.panel("cab_mfd_r", (8.175, 2.07, -0.22), (0, 0, 1), up_sc, 0.30, 0.225)

        # Single T-handle left-hand master controller
        mc = Batch()
        mc.box("skirt_dark", 8.06, 1.90, -0.64, 0.14, 0.08, 0.12, 0.01)
        mc.rod("chrome", (8.06, 1.94, -0.64), (8.02, 2.04, -0.64), 0.012, 10)
        mc.rod("skirt_dark", (8.02, 2.04, -0.73), (8.02, 2.04, -0.55), 0.018, 12)
        mc.emit("cab_master_controller", (8.06, 1.90, -0.64))

        # Driver seat pedestal & contoured cushion on -Z side
        cab.rod("skirt_dark", (7.52, 1.08, -0.46), (7.52, 1.56, -0.46), 0.055, 14)
        cab.box("seat_base", 7.52, 1.60, -0.46, 0.44, 0.10, 0.46, 0.03, 2)
        cab.box("seat_base", 7.34, 1.96, -0.46, 0.10, 0.64, 0.44, 0.03, 2)

    cab.emit("cab_desk")
    mfd_l.emit("cab_mfd_left")
    mfd_r.emit("cab_mfd_right")


# ---------------------------------------------------------------------------
# Entry point called by common/build.py
# ---------------------------------------------------------------------------
def build(car):
    _side_bands_and_decals(car)
    _roof_and_underfloor(car)
    _third_rail_collector(car)

    if car.get("nose"):
        with kit.plain():
            loft = Nose2000()
            skin_b, glass_b = _build_nose_skin(loft)
            fit_b = Batch()
            lights = _build_headlamps_and_taillamps(loft, fit_b, glass_b)
            _build_front_signs_wiper_bumper(loft, fit_b, car)
            loft.emit(skin_b, "cab_front_assembly")
            glass_b.emit("cab_front_glazing")
            fit_b.emit("cab_front_fittings")
            for s, side in SIDES:
                lights[s]["head"].emit("light_head_" + side)
                lights[s]["tail"].emit("light_tail_" + side)
        _build_cab(car)
