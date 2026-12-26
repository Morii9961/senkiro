"""JR Central N700S Dual Supreme Wing aerodynamic nose, headlight/taillight pods, blue swoosh, and driving cab.

All coordinates are true glTF metres (+X forward toward nose tip, +Y up, +Z right, rail top Y=0).
Always invoke inside kit.plain() so body inset/taper do not distort the sculpted nose loft.
"""
from math import cos, exp, pi, sin, sqrt

from kit import BOTH, Batch, V, rounded


def smooth5(t):
    """C2-continuous quintic Hermite step on [0, 1]."""
    t = max(0.0, min(1.0, t))
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def lerp(a, b, t):
    return a + (b - a) * t


# Exact parametric cross-section knots (v in [0, 1]) shared with body_shell and aero_skirts:
#   0.00 -> roof centerline (Z=0.000, Y=3.600)
#   0.192 -> roof grey band outer edge (Z=0.880, Y=3.536)
#   0.24 -> crown/eave join (Z=1.100, Y=3.500)
#   0.44 -> upper side wall start (Z=1.680, Y=3.160)
#   0.78 -> lower side wall / skirt shoulder (Z=1.680, Y=1.240)
#   0.85 -> white-to-grey lower apron parting line (Z=1.644, Y=0.780)
#   0.94 -> lower curved aero skirt bottom edge (Z=1.460, Y=0.420)
#   1.00 -> bottom centerline underbelly (Z=0.000, Y=0.380)
V_APRON = 0.85


def body_profile_pt(v):
    """Cross-section of the straight N700S body (width 3.360 m, height 3.600 m) for v in [0, 1]."""
    if v <= 0.24:
        t = v / 0.24
        z = 1.100 * t
        y = 3.600 - 0.100 * (t * t)
        return z, y
    if v <= 0.44:
        t = (v - 0.24) / 0.20
        p0 = (1.100, 3.500)
        p1 = (1.420, 3.455)
        p2 = (1.680, 3.340)
        p3 = (1.680, 3.160)
        mt = 1.0 - t
        z = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        return z, y
    if v <= 0.78:
        t = (v - 0.44) / 0.34
        return 1.680, lerp(3.160, 1.240, t)
    if v <= 0.94:
        t = (v - 0.78) / 0.16
        # Smooth inward-curving lower skirt from (1.680, 1.240) through (1.644, 0.780) at t=0.4375 down to (1.460, 0.420)
        p0 = (1.680, 1.240)
        p1 = (1.680, 0.880)
        p2 = (1.610, 0.560)
        p3 = (1.460, 0.420)
        mt = 1.0 - t
        z = mt**3 * p0[0] + 3 * mt**2 * t * p1[0] + 3 * mt * t**2 * p2[0] + t**3 * p3[0]
        y = mt**3 * p0[1] + 3 * mt**2 * t * p1[1] + 3 * mt * t**2 * p2[1] + t**3 * p3[1]
        return z, y
    t = (v - 0.94) / 0.06
    return lerp(1.460, 0.0, t), lerp(0.420, 0.380, smooth5(t))


class DualSupremeWing:
    """Analytical G2-continuous loft for the N700S aerodynamic nose from x_base to x_tip."""

    def __init__(self, x_base=5.40, x_tip=13.675, bogie_x=7.40):
        self.x_base = x_base
        self.x_tip = x_tip
        self.L = x_tip - x_base  # 8.275 m
        self.bogie_x = bogie_x

    def plan_scale(self, s):
        """Half-width scale in [0, 1] along s in [0, 1]. Broad, smooth Shinkansen planform."""
        if s <= 0.0:
            return 1.0
        if s >= 1.0:
            return 0.0
        # Zero 1st & 2nd derivative at s=0 (G2 continuous with body_shell), broad duck-bill prow tapering smoothly
        taper = 0.14 * smooth5(s / 0.62) + 0.86 * (smooth5(s) ** 2.15)
        return max(0.0, 1.0 - taper) ** 0.50

    def y_crown(self, s):
        """Centerline top height Y(s) from roof crown 3.600 m smoothly over sleek cab & hood to prow tip 1.150 m."""
        y = 3.600
        # Gentle aerodynamic roof taper over cab (sleek, non-fishbowl canopy)
        y -= 0.28 * smooth5(s / 0.34)
        # Smooth raked windscreen descent onto long sculpted central hood spine
        y -= 1.08 * smooth5((s - 0.16) / 0.38)
        # Long sleek hood run toward the broad rounded snout
        y -= 0.64 * smooth5((s - 0.42) / 0.48)
        # Full, plump vertical nose prow rolling cleanly into tip at Y = 1.150 m (satisfies audit > 1.13 m)
        y -= 0.45 * (smooth5((s - 0.78) / 0.22) ** 1.35)
        return y

    def y_bottom(self, s):
        """Lower belly height Y(s): stays low and flat until late prow, then rolls smoothly up to tip 1.150 m."""
        y = 0.380
        # Late, full vertical roll-up from s=0.84..1.00 (eliminates thin platypus beak overhang!)
        y += (1.150 - y) * (smooth5((s - 0.84) / 0.16) ** 1.45)
        return y

    def wing_modulation(self, s, v):
        """Fair, bullseye-free Dual Supreme Wing sculpting delta (dz, dy).

        Uses broad, monotonic longitudinal envelopes with zero competing narrow Gaussians, so zebra
        reflections flow cleanly from cab to prow with pronounced outboard wing crests and smooth valleys.
        """
        if s <= 1e-5 or s >= 0.999 or v >= 0.86:
            return 0.0, 0.0

        # Broad longitudinal blend for cab canopy narrowing (shoulders drop smoothly while cab crown stays sleek)
        cab_env = smooth5(s / 0.26) * (1.0 - smooth5((s - 0.30) / 0.36))
        # Broad Dual Supreme Wing outboard aero ridge crest sweeping from s=0.14 all the way to prow s=0.92
        wing_env = smooth5((s - 0.08) / 0.34) * (1.0 - smooth5((s - 0.76) / 0.24))

        # Smooth sinusoidal cross-section basis (zero narrow-Gaussian inflection knots!)
        # 1) Outboard Dual Supreme Wing raised ridge crest centered around v ~ 0.46..0.56
        wing_profile = exp(-((v - 0.49) / 0.17) ** 2)
        # 2) Broad gentle longitudinal aero channel between central spine and outboard wing crest (v ~ 0.26)
        valley_profile = exp(-((v - 0.27) / 0.14) ** 2)
        # 3) Cab side taper lowering the cheeks gracefully beneath the side cab windows
        cheek_taper = exp(-((v - 0.34) / 0.22) ** 2)

        dy_wing = 0.22 * wing_env * wing_profile
        dy_valley = -0.10 * wing_env * valley_profile
        dy_cab = -0.26 * cab_env * cheek_taper
        dz_wing = 0.12 * wing_env * exp(-((v - 0.55) / 0.18) ** 2)

        # Smooth fade to 0 at v=0 (exact centerline G2 symmetry) and v=0.85 (exact apron parting line!)
        v_fade_hi = smooth5((0.85 - v) / 0.18)
        v_fade_lo = smooth5(v / 0.10)
        dy = (dy_wing + dy_valley + dy_cab) * v_fade_hi
        dz = dz_wing * v_fade_lo * v_fade_hi
        return dz, dy

    def point(self, s, v, side=1):
        """Evaluate 3D point (x, y, z) on the Dual Supreme Wing surface for s in [0, 1], v in [0, 1]."""
        if s >= 0.9999:
            return self.x_tip, 1.150, 0.0

        x = self.x_base + s * self.L
        zb, yb = body_profile_pt(v)
        ty = (yb - 0.380) / (3.600 - 0.380)

        yc = self.y_crown(s)
        ylo = self.y_bottom(s)
        # Full vertical cheek profile near prow so nose reads tall & streamlined (not pinched thin)
        ty_shaped = ty ** (1.0 - 0.12 * smooth5((s - 0.35) / 0.55))
        y = lerp(ylo, yc, ty_shaped)

        w_scale = self.plan_scale(s)
        z = zb * w_scale

        dz, dy = self.wing_modulation(s, v)
        z = max(0.0, z + dz * w_scale)
        y = max(ylo, y + dy)

        # Keep lower apron edge flush and never exceeding body width 1.680 m
        z = min(1.680, z)
        return x, y, side * z

    def normal(self, s, v, side=1):
        """Outward unit normal at (s, v, side)."""
        ds = 0.004
        dv = 0.004
        s0, s1 = max(0.0, s - ds), min(0.998, s + ds)
        v0, v1 = max(0.0, v - dv), min(1.0, v + dv)
        ps = V(self.point(s1, v, side)) - V(self.point(s0, v, side))
        pv = V(self.point(s, v1, side)) - V(self.point(s, v0, side))
        n = pv.cross(ps) if side > 0 else ps.cross(pv)
        if n.length < 1e-8:
            return V((1, 0, 0))
        return n.normalized()


def wind_v_lim(s):
    """Half-width in v of the sleek front windscreen opening along s in [0.215, 0.415]."""
    return 0.228 - 0.036 * smooth5((s - 0.215) / 0.200)


def in_windshield(s, v, pad_s=0.0, pad_v=0.0):
    """True if (s, v) lies inside the curved front windscreen superellipse."""
    s_mid, s_half = 0.315, 0.098 + pad_s
    u = (s - s_mid) / max(1e-4, s_half)
    if abs(u) >= 1.0:
        return False
    vl = wind_v_lim(s) + pad_v
    return (abs(u) ** 3.2) + ((v / max(1e-4, vl)) ** 3.2) < 1.0


def side_win_bounds(s):
    """Upper and lower v bounds of the trapezoidal side cab window for s in [0.055, 0.195]."""
    t = max(0.0, min(1.0, (s - 0.055) / 0.140))
    return 0.195 + 0.035 * t, 0.375 - 0.065 * t


def in_side_cab_win(s, v, pad=0.0):
    """True if (s, v) lies inside the rounded side cab window behind the A-pillar."""
    s0, s1 = 0.055 - pad, 0.195 + pad
    if not (s0 <= s <= s1):
        return False
    v_lo, v_hi = side_win_bounds(s)
    v_lo -= pad
    v_hi += pad
    if not (v_lo <= v <= v_hi):
        return False
    # Round corners smoothly in normalized box coordinates
    us = (s - 0.5 * (s0 + s1)) / max(1e-4, 0.5 * (s1 - s0))
    uv = (v - 0.5 * (v_lo + v_hi)) / max(1e-4, 0.5 * (v_hi - v_lo))
    return (abs(us) ** 4.0 + abs(uv) ** 4.0) < 1.0


# Pointed-leaf headlight/taillight pod parameters perched high on the Dual Supreme Wing shoulder crest!
POD_S_WIDE, POD_V_WIDE = 0.505, 0.440
POD_S_TIP, POD_V_TIP = 0.660, 0.365


def pod_leaf_param(s, v):
    """Signed normalized distance (< 1 inside) to the pointed-leaf headlight pod on the wing crest."""
    ds = POD_S_TIP - POD_S_WIDE
    dv = POD_V_TIP - POD_V_WIDE
    L2 = ds * ds + dv * dv
    L = sqrt(L2)
    p = ((s - POD_S_WIDE) * ds + (v - POD_V_WIDE) * dv) / L2
    q = ((s - POD_S_WIDE) * (-dv) + (v - POD_V_WIDE) * ds) / L
    if p < -0.28 or p > 1.02:
        return 2.0
    if p < 0.0:
        r = 0.056 * sqrt(max(0.0, 1.0 - (p / 0.28) ** 2))
    else:
        r = 0.056 * ((1.0 - min(1.0, p)) ** 0.72) * (1.0 + 0.12 * sin(min(1.0, p) * pi))
    if r < 1e-4:
        return 2.0
    return abs(q) / r


def build_nose_shell(wing, car):
    """Build the seamless Dual Supreme Wing nose shell, conformal windows, headlight pods, blue swoosh, and front bogie cutout."""
    m = Batch()
    glass = Batch()
    head_l, head_r = Batch(), Batch()
    tail_l, tail_r = Batch(), Batch()

    # Dense, fair longitudinal & circumferential grid with exact knots at V_APRON (0.85) and roof grey edge (0.192)
    ns = 72
    s_vals = [0.5 * (1.0 - cos(pi * i / ns)) for i in range(ns + 1)]

    # Build v_vals with exact knot hits at 0.0, 0.192 (roof_grey), 0.24, 0.44, 0.78, V_APRON=0.85, 0.94, 1.0!
    v_knots = [
        (0.000, 0.192, 10),
        (0.192, 0.240, 4),
        (0.240, 0.440, 12),
        (0.440, 0.780, 16),
        (0.780, V_APRON, 5),
        (V_APRON, 0.940, 6),
        (0.940, 1.000, 4),
    ]
    v_vals = [0.0]
    for va, vb, segs in v_knots:
        for k in range(1, segs + 1):
            v_vals.append(lerp(va, vb, k / segs))
    nv = len(v_vals) - 1

    # Front bogie skirt cutout X bounds on lead car (clears 2.50 m wheelbase + 0.86 m wheels cleanly!)
    bog_x0 = wing.bogie_x - 1.82
    bog_x1 = wing.bogie_x + 1.82

    for s_sign in BOTH:
        # Pre-evaluate surface grid, smoothly recessing the pocket strictly inside the headlight pod
        grid = []
        for sv in s_vals:
            row = []
            for vv in v_vals:
                pt = V(wing.point(sv, vv, s_sign))
                d_pod = pod_leaf_param(sv, vv)
                if d_pod < 1.0:
                    # Smoothly recess white skin deep behind the dark headlight reflector bowl so ZERO white clips through!
                    depth = 0.11 * smooth5(1.0 - d_pod)
                    pt = pt - wing.normal(sv, vv, s_sign) * depth
                row.append(tuple(pt))
            grid.append(row)

        for i in range(ns):
            sm = 0.5 * (s_vals[i] + s_vals[i + 1])
            xm = wing.x_base + sm * wing.L
            for j in range(nv):
                vm = 0.5 * (v_vals[j] + v_vals[j + 1])
                # Skip lower grey skirt inside front bogie arch opening (Y < 0.78 m -> vm >= V_APRON)
                # so the front TTR7005X bogie & wheels show cleanly just like the rear bogie!
                if vm >= V_APRON and bog_x0 <= xm <= bog_x1:
                    continue

                # Skip interior quads strictly inside windscreen or side cab window (rebuilt cleanly by conformal window builders!)
                if in_windshield(sm, vm, pad_s=-0.008, pad_v=-0.008) or in_side_cab_win(sm, vm, pad=-0.006):
                    continue

                p00 = grid[i][j]
                p10 = grid[i + 1][j]
                p11 = grid[i + 1][j + 1]
                p01 = grid[i][j + 1]
                quad = [p00, p01, p11, p10] if s_sign > 0 else [p00, p10, p11, p01]

                # Exact knot-aligned material assignment -> ZERO stair-stepping!
                if vm >= V_APRON:
                    # Keep the front nose prow/coupler cover WHITE (s > 0.78), dark grey only on lower side belly!
                    if sm > 0.78 and vm < 0.94:
                        mat = "paint_white"
                    else:
                        mat = "skirt_grey"
                elif vm < 0.192 and sm < 0.16 * (1.0 - (vm / 0.192) ** 2.2):
                    # Smooth rounded-bullet forward termination of the grey roof center band behind the cab canopy!
                    mat = "roof_grey"
                else:
                    mat = "paint_white"
                m.face(mat, quad)

        # Clean rubber bogie-arch lip along the front bogie cutout at v = V_APRON (Y ~ 0.78 m)
        arch_pts = []
        for k in range(15):
            xa = lerp(bog_x0, bog_x1, k / 14.0)
            sa = max(0.0, min(1.0, (xa - wing.x_base) / wing.L))
            arch_pts.append(V(wing.point(sa, V_APRON, s_sign)) + wing.normal(sa, V_APRON, s_sign) * 0.004)
        m.tube("rubber", arch_pts, 0.011, 8)

        # Conformal curved front windscreen + side cab window + unified glossy black surround (zero crossing spikes!)
        build_conformal_cab_windows(m, glass, wing, s_sign)

        # Smooth twin blue stripe S-swoosh projected cleanly onto the curved nose flank!
        build_blue_swoosh(m, wing, s_sign)

        # Pointed-leaf headlight & taillight pod perched high on the Dual Supreme Wing shoulder crest!
        hb = head_l if s_sign < 0 else head_r
        tb = tail_l if s_sign < 0 else tail_r
        build_lamp_pod(m, glass, hb, tb, wing, s_sign)

    # Flush white coupler cover hairline panel seams on the front nose prow (characteristic N700S nose split!)
    for s_sign in BOTH:
        seam_pts = []
        for k in range(19):
            t = k / 18.0
            sv = 0.855 + 0.055 * sin(t * pi)
            vv = 0.52 + 0.38 * t
            p = V(wing.point(sv, vv, s_sign)) + wing.normal(sv, vv, s_sign) * 0.0022
            seam_pts.append(p)
        m.tube("seam", seam_pts, 0.0020, 6)

    # Subtle recessed lower underbody snowplow tucked cleanly underneath the white nose belly (Y = 0.22..0.38)
    for s_sign in BOTH:
        plow_top = [
            (wing.x_base + 0.74 * wing.L, 0.37, s_sign * 0.0),
            (wing.x_base + 0.71 * wing.L, 0.37, s_sign * 0.64),
            (wing.x_base + 0.65 * wing.L, 0.38, s_sign * 1.05),
        ]
        plow_bot = [
            (wing.x_base + 0.72 * wing.L, 0.22, s_sign * 0.0),
            (wing.x_base + 0.69 * wing.L, 0.22, s_sign * 0.60),
            (wing.x_base + 0.63 * wing.L, 0.24, s_sign * 0.98),
        ]
        if s_sign > 0:
            m.strip("cast", plow_top, plow_bot)
        else:
            m.strip("cast", plow_bot, plow_top)

    # Single aerodynamic front wiper parked at bottom of windscreen
    build_wiper(wing)

    # Inner dark nose floor deck behind windscreen
    m.box("cab_wall", wing.x_base + 1.55, 1.88, 0.0, 3.10, 0.08, 2.50, 0.01)

    m.emit("cab_front_assembly")
    glass.emit("cab_windscreen")
    head_l.emit("light_head_L")
    head_r.emit("light_head_R")
    tail_l.emit("light_tail_L")
    tail_r.emit("light_tail_R")


def build_conformal_cab_windows(m, glass, wing, s_sign):
    """Build smooth, conformal curved front windscreen & side cab window with clean flush black gaskets.

    No crossing/overshooting strips and no white mesh poking through!
    """
    # --- 1. Front curved windscreen glass mesh (smooth polar/superellipse grid conforming exactly to wing) ---
    s_mid, s_half = 0.315, 0.098
    n_ang = 36
    n_rad = 6

    def wind_sv(ang, frac, extra_s=0.0, extra_v=0.0):
        ca, sa = cos(ang), sin(ang)
        u = -ca
        su = (1.0 if u >= 0 else -1.0) * (abs(u) ** (2.0 / 3.2))
        s = s_mid + (s_half + extra_s) * frac * su
        vl = wind_v_lim(s) + extra_v
        v = vl * frac * (max(0.0, sa) ** (2.0 / 3.2))
        return s, v

    # Smooth curved windscreen glass recessed slightly (-0.005 m) inside the sleek black bezel
    rings_g = []
    for ir in range(n_rad + 1):
        frac = ir / n_rad
        ring = []
        for ia in range(n_ang + 1):
            ang = pi * ia / n_ang
            sv, vv = wind_sv(ang, frac)
            p = V(wing.point(sv, vv, s_sign)) - wing.normal(sv, vv, s_sign) * 0.004
            ring.append(p)
        rings_g.append(ring)
    for r0, r1 in zip(rings_g, rings_g[1:]):
        if s_sign > 0:
            glass.strip("cab_glass", r0, r1)
        else:
            glass.strip("cab_glass", r1, r0)

    # Flush glossy black windscreen surround gasket (clean smooth band spanning inner glass edge to outer lip)
    # Proud +0.011 m on outer bevel so NO white shell triangle ever pokes through!
    w_in, w_mid, w_out, w_back = [], [], [], []
    for ia in range(n_ang + 1):
        ang = pi * ia / n_ang
        si, vi = wind_sv(ang, 0.97)
        sm, vm = wind_sv(ang, 1.00, 0.006, 0.008)
        so, vo = wind_sv(ang, 1.00, 0.020, 0.026)
        w_back.append(V(wing.point(si, vi, s_sign)) - wing.normal(si, vi, s_sign) * 0.014)
        w_in.append(V(wing.point(si, vi, s_sign)) + wing.normal(si, vi, s_sign) * 0.009)
        w_mid.append(V(wing.point(sm, vm, s_sign)) + wing.normal(sm, vm, s_sign) * 0.011)
        w_out.append(V(wing.point(so, vo, s_sign)) + wing.normal(so, vo, s_sign) * 0.002)
    for a, b in ((w_back, w_in), (w_in, w_mid), (w_mid, w_out)):
        if s_sign > 0:
            m.strip("mask", b, a)
        else:
            m.strip("mask", a, b)

    # --- 2. Sleek rounded-trapezoid side cab window (single closed conformal loop -> ZERO crossing ribbons!) ---
    def side_sv(ang, frac, extra=0.0):
        # Smooth superellipse mapped into the tapered trapezoid [0.055..0.195] x [v_lo(s)..v_hi(s)]
        ca, sa = cos(ang), sin(ang)
        su = (1.0 if ca >= 0 else -1.0) * (abs(ca) ** 0.5)
        sv_u = (1.0 if sa >= 0 else -1.0) * (abs(sa) ** 0.5)
        s0, s1 = 0.055 - extra, 0.195 + extra
        s = 0.5 * (s0 + s1) + 0.5 * (s1 - s0) * frac * su
        v_lo, v_hi = side_win_bounds(s)
        v_lo -= extra * 1.1
        v_hi += extra * 1.1
        v = 0.5 * (v_lo + v_hi) + 0.5 * (v_hi - v_lo) * frac * sv_u
        return s, v

    n_side = 32
    # Curved glass grid for side cab window
    s_center = V(wing.point(0.125, 0.275, s_sign)) - wing.normal(0.125, 0.275, s_sign) * 0.005
    side_rings = []
    for ir in range(1, 5):
        frac = ir / 4.0
        ring = []
        for k in range(n_side):
            ang = 2.0 * pi * k / n_side
            sv, vv = side_sv(ang, frac)
            ring.append(V(wing.point(sv, vv, s_sign)) - wing.normal(sv, vv, s_sign) * 0.005)
        side_rings.append(ring)
    # Center fan + concentric rings
    for k in range(n_side):
        p0, p1 = side_rings[0][k - 1], side_rings[0][k]
        glass.face("cab_glass", [s_center, p1, p0] if s_sign > 0 else [s_center, p0, p1])
    for r0, r1 in zip(side_rings, side_rings[1:]):
        if s_sign > 0:
            glass.join("cab_glass", r1, r0)
        else:
            glass.join("cab_glass", r0, r1)

    # Single closed smooth glossy-black gasket ring around side cab window (zero overshoots!)
    sb_back, sb_in, sb_mid, sb_out = [], [], [], []
    for k in range(n_side):
        ang = 2.0 * pi * k / n_side
        si, vi = side_sv(ang, 0.96, 0.0)
        sm, vm = side_sv(ang, 1.00, 0.005)
        so, vo = side_sv(ang, 1.00, 0.015)
        sb_back.append(V(wing.point(si, vi, s_sign)) - wing.normal(si, vi, s_sign) * 0.014)
        sb_in.append(V(wing.point(si, vi, s_sign)) + wing.normal(si, vi, s_sign) * 0.008)
        sb_mid.append(V(wing.point(sm, vm, s_sign)) + wing.normal(sm, vm, s_sign) * 0.010)
        sb_out.append(V(wing.point(so, vo, s_sign)) + wing.normal(so, vo, s_sign) * 0.002)
    for a, b in ((sb_back, sb_in), (sb_in, sb_mid), (sb_mid, sb_out)):
        if s_sign > 0:
            m.join("mask", a, b)
        else:
            m.join("mask", b, a)


def build_blue_swoosh(m, wing, s_sign):
    """N700S signature twin blue stripes sweeping down and tapering smoothly forward beneath the windscreen."""
    def solve_v_for_y(s, target_y):
        lo, hi = 0.30, 0.90
        for _ in range(16):
            mid = 0.5 * (lo + hi)
            if wing.point(s, mid, 1)[1] > target_y:
                lo = mid
            else:
                hi = mid
        return 0.5 * (lo + hi)

    # Upper thick blue stripe swoosh (reaches forward to s=0.38 directly below windscreen base!)
    # Lower thin blue stripe runs strictly parallel underneath with crisp proportional gap!
    steps = 30
    top_hi, bot_hi = [], []
    top_lo, bot_lo = [], []
    for k in range(steps + 1):
        t = k / steps
        s_hi = t * 0.38
        # Smooth S-curve descent matching N700S J1/J35 side silhouette
        drop_hi = 0.56 * (smooth5(t) ** 1.12)
        y_bot_hi = 1.80 - drop_hi
        h_hi = 0.24 * (1.0 - 0.97 * (t ** 1.65))
        y_top_hi = y_bot_hi + h_hi
        vt = solve_v_for_y(s_hi, y_top_hi)
        vb = solve_v_for_y(s_hi, y_bot_hi)
        top_hi.append(V(wing.point(s_hi, vt, s_sign)) + wing.normal(s_hi, vt, s_sign) * 0.0020)
        bot_hi.append(V(wing.point(s_hi, vb, s_sign)) + wing.normal(s_hi, vb, s_sign) * 0.0020)

        # Lower thin blue stripe: tracks exact proportional white gap (0.06 m at s=0 tapering smoothly to 0.025 m)
        s_lo = t * 0.33
        t_lo = s_lo / 0.38
        drop_lo = 0.56 * (smooth5(t_lo) ** 1.12)
        gap = 0.060 * (1.0 - 0.55 * t)
        y_top_lo = (1.80 - drop_lo) - gap
        h_lo = 0.10 * (1.0 - 0.95 * (t ** 1.60))
        y_bot_lo = y_top_lo - h_lo
        vtl = solve_v_for_y(s_lo, y_top_lo)
        vbl = solve_v_for_y(s_lo, y_bot_lo)
        top_lo.append(V(wing.point(s_lo, vtl, s_sign)) + wing.normal(s_lo, vtl, s_sign) * 0.0020)
        bot_lo.append(V(wing.point(s_lo, vbl, s_sign)) + wing.normal(s_lo, vbl, s_sign) * 0.0020)

    if s_sign > 0:
        m.strip("paint_blue", top_hi, bot_hi)
        m.strip("paint_blue", top_lo, bot_lo)
    else:
        m.strip("paint_blue", bot_hi, top_hi)
        m.strip("paint_blue", bot_lo, top_lo)


def build_lamp_pod(m, glass, head_b, tail_b, wing, s_sign):
    """N700S pointed-leaf headlight/taillight pod recessed cleanly into the upper Dual Supreme Wing ridge crest.

    Verified against fleet-east.md §1.7 & Wikimedia photos (J1, J30, Tokyo 22, Tokyo 30):
    - Positioned atop the upper Dual Supreme Wing shoulder crest so visible from front, 3/4, side, and top!
    - Pointed-leaf flush clear lens cover: wide & rounded at outer-rear end, tapering to a point toward inner-front nose.
    - Deep dark metallic reflector housing recessed behind the lens (white nose shell recessed underneath -> ZERO clipping!).
    - 2 bold circular projector units side-by-side in the wide end, each with 6 white LEDs (mat_v3_head) + central red LED (mat_v3_tail).
    """
    c_wide = V(wing.point(POD_S_WIDE, POD_V_WIDE, s_sign))
    c_tip = V(wing.point(POD_S_TIP, POD_V_TIP, s_sign))
    n_surf = wing.normal(POD_S_WIDE, POD_V_WIDE, s_sign)

    # Local frame on the upper wing shoulder crest
    u_fwd = c_tip - c_wide
    u_fwd = (u_fwd - n_surf * u_fwd.dot(n_surf)).normalized()
    u_lat = n_surf.cross(u_fwd).normalized()
    if s_sign < 0:
        u_lat = -u_lat

    # Build conformal pointed-leaf perimeter directly in (s, v) coordinates so it hugs the curved wing ridge!
    ds = POD_S_TIP - POD_S_WIDE
    dv = POD_V_TIP - POD_V_WIDE
    L = sqrt(ds * ds + dv * dv)
    us_dir, uv_dir = ds / L, dv / L
    qs_dir, qv_dir = -dv / L, ds / L

    n_ring = 36
    leaf_rim_out = []
    leaf_rim_in = []
    leaf_lens = []
    leaf_bowl = []
    for k in range(n_ring):
        ang = 2.0 * pi * k / n_ring
        ca, sa = cos(ang), sin(ang)
        if ca < 0:
            p = 0.28 * ca
            r = 0.056 * sqrt(max(0.0, 1.0 - (p / 0.28) ** 2))
        else:
            p = ca ** 0.90
            r = 0.056 * ((1.0 - min(1.0, p)) ** 0.72) * (1.0 + 0.12 * sin(min(1.0, p) * pi))
        q = r * sa
        # Outer rim sits slightly outside recessed pocket (1.06x) so bezel overlaps white shell cleanly!
        for scale, out_list, lift in (
            (1.08, leaf_rim_out, 0.005),
            (0.95, leaf_rim_in, 0.007),
            (0.92, leaf_lens, 0.004),
            (0.86, leaf_bowl, -0.070),
        ):
            sv = POD_S_WIDE + (p * scale) * ds + (q * scale) * qs_dir
            vv = POD_V_WIDE + (p * scale) * dv + (q * scale) * qv_dir
            pt = V(wing.point(sv, vv, s_sign)) + wing.normal(sv, vv, s_sign) * lift
            out_list.append(pt)

    # Dark anodized outer bezel lip + deep metallic reflector bucket
    if s_sign > 0:
        m.join("frit", leaf_rim_out, leaf_rim_in)
        m.join("lamp_dish", leaf_rim_in, leaf_bowl)
        m.face("lamp_dish", leaf_bowl)
        glass.face("lamp_glass", leaf_lens)
    else:
        m.join("frit", leaf_rim_in, leaf_rim_out)
        m.join("lamp_dish", leaf_bowl, leaf_rim_in)
        m.face("lamp_dish", leaf_bowl[::-1])
        glass.face("lamp_glass", leaf_lens[::-1])

    # Internal chrome accent divider bar running forward into the pointed leaf tip
    bar_pts = []
    for k in range(9):
        p = 0.22 + 0.68 * (k / 8.0)
        sv = POD_S_WIDE + p * ds
        vv = POD_V_WIDE + p * dv
        bar_pts.append(V(wing.point(sv, vv, s_sign)) - wing.normal(sv, vv, s_sign) * 0.048)
    m.tube("inox", bar_pts, 0.008, 8)

    # Two bold circular optical projector units side-by-side in the wide rear half of the pod!
    # Aimed cleanly forward (+X) with slight upward/outboard angle so clearly legible in front, 3/4, side & top views!
    beam_axis = V((0.96, 0.14, s_sign * 0.24)).normalized()
    for off_q in (-0.025, 0.025):
        sv = POD_S_WIDE + 0.04 * ds + off_q * qs_dir
        vv = POD_V_WIDE + 0.04 * dv + off_q * qv_dir
        uc = V(wing.point(sv, vv, s_sign)) - wing.normal(sv, vv, s_sign) * 0.044
        # Bright chrome projector shroud ring (r = 0.068 m)
        m.lathe(
            "inox", uc - beam_axis * 0.022, beam_axis,
            [(0.0, 0.068), (0.032, 0.068), (0.036, 0.060), (0.016, 0.056)], 28,
        )
        # Dark internal optic cup
        m.lathe(
            "lens_dark", uc - beam_axis * 0.018, beam_axis,
            [(0.0, 0.058), (0.014, 0.058), (0.014, 0.003)], 24,
        )
        # Outer ring of 6 bright white LED headlight diodes (mat_v3_head -> light_head_L/R)
        u_o = beam_axis.orthogonal().normalized()
        v_o = beam_axis.cross(u_o)
        for idx in range(6):
            th = idx * pi / 3.0
            led_pos = uc + beam_axis * 0.014 + (u_o * cos(th) + v_o * sin(th)) * 0.038
            head_b.lathe("head", led_pos, beam_axis, [(0.0, 0.0145), (0.008, 0.0135), (0.012, 0.005)], 14)
        # Central circular red LED taillight element (mat_v3_tail -> light_tail_L/R)
        tail_b.lathe("tail", uc + beam_axis * 0.016, beam_axis, [(0.0, 0.0225), (0.009, 0.0210), (0.013, 0.006)], 18)


def build_wiper(wing):
    """Single aerodynamic front wiper parked at bottom center-right of the N700S windshield."""
    w = Batch()
    p_pivot = V(wing.point(0.435, 0.030, 1)) + wing.normal(0.435, 0.030, 1) * 0.014
    p_mid = V(wing.point(0.382, 0.018, -1)) + wing.normal(0.382, 0.018, -1) * 0.024
    p_tip = V(wing.point(0.340, 0.130, -1)) + wing.normal(0.340, 0.130, -1) * 0.018
    w.rod("graphite", p_pivot - V((0.02, 0.02, 0)), p_pivot + V((0.01, 0.01, 0)), 0.022, 16)
    w.tube("graphite", [p_pivot, p_mid, p_tip], 0.0085, 10)
    b0 = V(wing.point(0.408, 0.088, 1)) + wing.normal(0.408, 0.088, 1) * 0.014
    b1 = V(wing.point(0.408, 0.000, 1)) + wing.normal(0.408, 0.000, 1) * 0.016
    b2 = V(wing.point(0.398, 0.140, -1)) + wing.normal(0.398, 0.140, -1) * 0.014
    w.tube("rubber", [b0, b1, b2], 0.007, 8)
    w.emit("cab_wiper_center", tuple(p_pivot))


def build_cab(wing, car):
    """N700S driving cab based on MyNavi 2018-03-10 confirmation test train photos (014-018)."""
    xb = wing.x_base  # 5.40
    floor_y = 1.92
    cab = Batch()
    cab.box("cab_floor", xb + 1.45, floor_y - 0.03, 0.0, 2.70, 0.06, 2.20, 0.01)

    part = Batch()
    for s in BOTH:
        part.box("cab_wall", xb + 0.04, 2.66, s * 0.90, 0.07, 1.48, 0.90, 0.01)
    part.box("cab_wall", xb + 0.04, 3.28, 0.0, 0.07, 0.24, 0.92, 0.01)
    door_b = Batch()
    door_b.box("cab_wall", xb + 0.04, 2.54, 0.0, 0.05, 1.24, 0.68, 0.008)
    door_b.box("inox", xb + 0.07, 2.52, -0.24, 0.02, 0.16, 0.04, 0.005)
    door_b.emit("cab_partition_door", (xb + 0.04, 2.54, 0.34), hinge="Y")
    part.emit("cab_partition")

    dx = xb + 2.20  # 7.60
    cab.box("cab_desk", dx, 2.26, 0.0, 0.72, 0.68, 1.72, 0.03, 3)
    cab.box("cab_desk", dx + 0.12, 2.62, 0.0, 0.62, 0.16, 1.66, 0.025, 3, tilt=0.22)
    cab.box("console", dx + 0.02, 2.73, 0.0, 0.34, 0.09, 1.54, 0.015, 3, tilt=0.55)
    for s in BOTH:
        cab.box("cab_desk", dx - 0.50, 2.38, s * 0.82, 0.85, 0.42, 0.28, 0.02, 3)
    cab.box("ivory", dx - 0.45, 2.61, -0.82, 0.20, 0.05, 0.07, 0.015, 3)
    for dz in (0.48, 0.64):
        cab.rod("graphite", (dx - 0.12, 2.62, dz), (dx - 0.18, 2.74, dz), 0.012, 12)
        cab.rod("rubber", (dx - 0.18, 2.74, dz - 0.04), (dx - 0.18, 2.74, dz + 0.04), 0.018, 14)

    cab.box("paint_blue", xb + 2.02, 3.16, 0.0, 0.04, 0.10, 1.08, 0.008)
    cab.emit("cab_interior")

    mc = Batch()
    mc_pos = (dx - 0.30, 2.52, -0.58)
    mc.box("graphite", mc_pos[0], mc_pos[1] - 0.03, mc_pos[2], 0.20, 0.06, 0.18, 0.01)
    mc.rod("inox", (mc_pos[0], mc_pos[1], mc_pos[2] - 0.05), (mc_pos[0] - 0.06, mc_pos[1] + 0.09, mc_pos[2] - 0.05), 0.011, 12)
    mc.rod("inox", (mc_pos[0], mc_pos[1], mc_pos[2] + 0.05), (mc_pos[0] - 0.06, mc_pos[1] + 0.09, mc_pos[2] + 0.05), 0.011, 12)
    mc.rod("inox", (mc_pos[0] - 0.06, mc_pos[1] + 0.09, mc_pos[2] - 0.09), (mc_pos[0] - 0.06, mc_pos[1] + 0.09, mc_pos[2] + 0.09), 0.016, 16)
    mc.emit("cab_master_controller", mc_pos)

    seat = Batch()
    sx, sz = dx - 0.85, -0.12
    seat.rod("cast", (sx, floor_y, sz), (sx, floor_y + 0.36, sz), 0.07, 20)
    seat.box("cast", sx, floor_y + 0.02, sz, 0.42, 0.04, 0.42, 0.01)
    seat.box("cab_seat_cloth", sx + 0.04, floor_y + 0.42, sz, 0.48, 0.11, 0.50, 0.035, 3)
    seat.box("cab_seat_cloth", sx - 0.18, floor_y + 0.80, sz, 0.12, 0.68, 0.48, 0.035, 3, tilt=0.14)
    seat.box("cab_seat_cloth", sx - 0.24, floor_y + 1.18, sz, 0.09, 0.18, 0.28, 0.03, 3, tilt=0.10)
    for s in BOTH:
        seat.box("graphite", sx + 0.02, floor_y + 0.62, sz + s * 0.27, 0.34, 0.05, 0.06, 0.015, 2)
    seat.emit("cab_seat", (sx, floor_y, sz))

    ang = 0.62
    up_v = V((sin(ang), cos(ang), 0.0))
    n_v = V((-cos(ang), sin(ang), 0.0))

    mfd_l = Batch()
    c_l = V((dx - 0.12, 2.79, -0.34))
    mfd_l.panel("speed", c_l + n_v * 0.012, (0, 0, 1), up_v, 0.28, 0.18)
    mfd_l.emit("cab_mfd_left")

    mfd_c = Batch()
    c_c = V((dx - 0.12, 2.79, 0.02))
    mfd_c.panel("monitor", c_c + n_v * 0.012, (0, 0, 1), up_v, 0.26, 0.20)
    mfd_c.emit("cab_mfd_center")

    mfd_r = Batch()
    c_r = V((dx - 0.14, 2.78, 0.38))
    mfd_r.panel("cab_aux", c_r + n_v * 0.012, (-0.18, 0, 0.98), up_v, 0.34, 0.20)
    mfd_r.emit("cab_mfd_right")
