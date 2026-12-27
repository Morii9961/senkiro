r"""Yokohama Minatomirai Railway Y500 series (set Y512F):
- Softly domed metallic periwinkle/sky-blue FRP front with rounded glossy black 3-pane upper mask
- Offset-left tall gangway door (2019+ large window; NO circular M logo)
- Edge-to-edge flush navy waist band + curved tapered white-to-gold yellow band
- Upper outer corner 4x2 LED headlamps + lower outer horizontal 6-cell red slit tail lamps
- 2 parallel wipers (bottom-right pivot tilting \), swept royal blue chevron prow skirt, Shibata coupler
- Single long brushed-silver HVAC unit centered on roof (side_y504.jpg)
- Bespoke brushed-aluminum single-arm pantograph on blue plinth with anchored piston rod, flat-top arrester,
  medium-grey latched twin junction boxes, and cleated busbar cables (panto_roof.jpg)
- Parallel '/' diagonal blue-to-yellow multi-ribbon wave livery (unbroken indigo shoulder, painted crew door).

NO circular M corporate logo, no BayStars headmark, no commercial ads.
"""
import bogie_y500
import bpy
import cab_desk
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, sin, spline
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from roof import camber
from surface import Plan, box, dense, fill, frame, inside, loop, offset, ring

UP_V = V(UP)


class FrontY500:
    def __init__(self, car):
        self.n = car["nose"]
        self.plan = Plan(self.n["plan"])
        self.m, self.glass, self.fit = Batch(), Batch(), Batch()
        self.lights = {}


def _remove_obj(name):
    if name in bpy.data.objects:
        obj = bpy.data.objects[name]
        mesh = obj.data
        bpy.data.objects.remove(obj, do_unlink=True)
        if mesh and mesh.users == 0:
            bpy.data.meshes.remove(mesh)


def _headlamps(f):
    """Two compact rounded-oval 3x2 cool-white LED headlamp pods tucked inside the upper glossy black mask corners."""
    plan, m = f.plan, f.m
    hd = f.n["headlamps"]
    w, h = hd["w"], hd["h"]
    for s, side in SIDES:
        b = Batch()
        u = plan.u(s * hd["z"])
        x, z, nx, nz = plan.at(u)
        right = V((nz, 0, -nx))
        nrm = V((nx, 0, nz))
        c = V((x + nx * .004, hd["y"], z + nz * .004))
        bezel_pts = [c + right * a + UP_V * e + nrm * .002 for a, e in outline(w + .022, h + .022, .034, 6)]
        back_pts = [p - nrm * .014 for p in bezel_pts]
        m.join("lamp_case", back_pts, bezel_pts)
        b.panel("head", c + nrm * .0058, right, UP_V, w, h)
        f.glass.panel("lamp_cover", c + nrm * .0088, right, UP_V, w + .010, h + .010)
        b.emit("light_head_" + side)


def _taillamps(f):
    """Two slim horizontal 6-cell red slit tail-lamp bars recessed cleanly in the lower blue FRP apron."""
    plan, m = f.plan, f.m
    tl = f.n["taillamps"]
    for s, side in SIDES:
        u_in = plan.u(s * tl["zIn"])
        u_out = plan.u(s * tl["zOut"])
        if s < 0:
            u0, u1 = u_out, u_in
            y0, y1 = tl["yOut"], tl["yIn"]
        else:
            u0, u1 = u_in, u_out
            y0, y1 = tl["yIn"], tl["yOut"]
        hh = tl["halfH"]
        contour = loop([
            (u0, y0 - hh, .012),
            (u1, y1 - hh, .012),
            (u1, y1 + hh, .012),
            (u0, y0 + hh, .012),
        ], n=5)
        # Keep housing strictly inset within the FRP cutout (no proud outer flange poking shards!)
        outer_lip = offset(contour, -.001)
        inner_lip = offset(contour, -.008)
        back = -.026
        m.join("lamp_case", ring(plan, inner_lip, back), ring(plan, outer_lip, .0005))
        fill(m, "lamp_case", plan, inner_lip, step=.025, lift=back)
        # Multi-cell horizontal red tail bar on mat_v3_tail (6 cells per front_y511.jpg)
        t_loop = offset(contour, -.010)
        tail_b = Batch()
        fill(tail_b, "tail", plan, t_loop, step=.02, lift=-.007)
        tail_b.join("tail", ring(plan, t_loop, -.018), ring(plan, t_loop, -.007))
        for k in range(1, 6):
            t = k / 6.0
            uk = u0 + (u1 - u0) * t
            yk = y0 + (y1 - y0) * t
            p0 = V(plan.place(uk, yk - hh * .74, -.004))
            p1 = V(plan.place(uk, yk + hh * .74, -.004))
            m.rod("lamp_case", p0, p1, .0022, 6)
        fill(f.glass, "lamp_cover", plan, offset(contour, -.006), step=.022, lift=.003)
        tail_b.emit("light_tail_" + side)


def _waist_bands(plan, m, edge):
    """Edge-to-edge flush deep navy waist stripe + smooth white->gold curved yellow band."""
    # Left cheek (+Z, +u) through center: full-height navy wrapping edge-to-edge
    n_steps = 16
    u_r_max = edge
    u_l_max = edge
    # Build edge-to-edge navy band right beneath black fascia (flush at lift=.0015 -> no drop shadow)
    navy_top = []
    navy_bot = []
    for i in range(n_steps + 1):
        u = -u_r_max + (u_l_max + u_r_max) * i / n_steps
        # Follow gently arched bottom boundary (lower on left +Z, tapering thinner on right -Z above yellow band)
        if u >= 0.0:
            y_bot = 1.565
        else:
            t = min(1.0, abs(u) / u_r_max)
            y_bot = 1.565 + 0.090 * (t ** 0.85)
        navy_top.append((u, 1.664))
        navy_bot.append((u, y_bot))
    navy_poly = navy_bot + navy_top[::-1]
    fill(m, "front_navy", plan, navy_poly, step=.045, lift=.0034)

    # Right-side sweeping white->cream->gold yellow accent band on decals [1504, 0, 512, 128]
    # Maps u from +0.08 (pale white near center seam) to -edge (rich gold wrapping right cheek).
    u_start = 0.08
    u_end = -u_r_max
    ny = 16
    top_row, bot_row = [], []
    uv_top, uv_bot = [], []
    for i in range(ny + 1):
        t = i / ny
        u = u_start + (u_end - u_start) * t
        # Sweeps cleanly upward into the bottom edge of the black fascia, tapering bold gold at right cheek
        yc = 1.565 + 0.064 * (t ** 1.15)
        half_h = 0.012 + 0.028 * (t ** 0.72)
        top_row.append(plan.place(u, yc + half_h, .0042))
        bot_row.append(plan.place(u, yc - half_h, .0042))
        tex_u = (1508 + 504 * t) / 2048.0
        uv_top.append((tex_u, 1.0 - 12 / 2048.0))
        uv_bot.append((tex_u, 1.0 - 116 / 2048.0))
    for i in range(ny):
        q = [bot_row[i], bot_row[i + 1], top_row[i + 1], top_row[i]]
        uv = [uv_bot[i], uv_bot[i + 1], uv_top[i + 1], uv_top[i]]
        # In model (x,y,z) viewing +X front: (-Z) x (+Y) = +X outward.
        m.face("decals", q, uv)


def _face(car, f):
    """Softly domed FRP metallic blue surround, rounded glossy black upper 3-pane mask,
    edge-to-edge waist band, offset-left tall gangway door, lower apron, recessed lamps."""
    n, m, plan = f.n, f.m, f.plan
    edge = plan.length
    foot = n["foot"]
    outer_sheet = [(-edge, foot), (edge, foot), (edge, 3.55), (-edge, 3.55)]
    # Softer arched upper mask matching front_y511.jpg curved brow
    um = plan.u(n["maskHalf"])
    mask_top = [(u, 3.41 - .14 * ((abs(u) / um) ** 2.0), 0.0) for u in (-um + 2 * um * i / 12 for i in range(1, 12))]
    mask_poly = loop([
        (-um, 1.66, .12),
        (um, 1.66, .12),
        (um, 3.27, .24),
        *mask_top[::-1],
        (-um, 3.27, .24),
    ], n=8)
    # Tail lamp holes in lower FRP apron
    tl = n["taillamps"]
    tl_holes = []
    for s in BOTH:
        ui, uo = plan.u(s * tl["zIn"]), plan.u(s * tl["zOut"])
        if s < 0:
            pts = [(uo, tl["yOut"] - tl["halfH"], .012), (ui, tl["yIn"] - tl["halfH"], .012),
                   (ui, tl["yIn"] + tl["halfH"], .012), (uo, tl["yOut"] + tl["halfH"], .012)]
        else:
            pts = [(ui, tl["yIn"] - tl["halfH"], .012), (uo, tl["yOut"] - tl["halfH"], .012),
                   (uo, tl["yOut"] + tl["halfH"], .012), (ui, tl["yIn"] + tl["halfH"], .012)]
        tl_holes.append(loop(pts, n=5))
    # Finer step keeps curved FRP surface tight against tail-lamp housing with zero shard bleed
    fill(m, "front_blue", plan, outer_sheet, [mask_poly, *tl_holes], step=.038, lift=0.0)

    # Subtle lower cheek crease line just above tail lamps + dark indigo lower bumper lip wrapping beneath nose
    for s in BOTH:
        u_a, u_b = (plan.u(0.66), edge) if s > 0 else (-edge, -plan.u(0.66))
        m.rod("front_navy", V(plan.place(u_a, 1.49, .0015)), V(plan.place(u_b, 1.49, .0015)), .0045, 6)
    fill(m, "front_navy", plan, [(-edge, foot), (edge, foot), (edge, foot + .095), (-edge, foot + .095)], step=.05, lift=.0015)

    # Edge-to-edge flush navy + white->gold yellow waist band
    _waist_bands(plan, m, edge)

    # Glossy black 3-pane mask cutouts
    d = n["door"]
    door_hole = loop([
        (plan.u(d["z0"]), d["y0"], .03), (plan.u(d["z1"]), d["y0"], .03),
        (plan.u(d["z1"]), d["y1"], .04), (plan.u(d["z0"]), d["y1"], .04),
    ], n=6)
    w_left = loop([
        (plan.u(n["winLeft"]["z0"]), n["winLeft"]["y0"], .05),
        (plan.u(n["winLeft"]["z1"]), n["winLeft"]["y0"], .06),
        (plan.u(n["winLeft"]["z1"]), n["winLeft"]["y1"], .10),
        (plan.u(n["winLeft"]["z0"]), n["winLeft"]["y1"], .05),
    ], n=6)
    w_right = loop([
        (plan.u(n["winRight"]["z0"]), n["winRight"]["y0"], .06),
        (plan.u(n["winRight"]["z1"]), n["winRight"]["y0"], .05),
        (plan.u(n["winRight"]["z1"]), n["winRight"]["y1"], .05),
        (plan.u(n["winRight"]["z0"]), n["winRight"]["y1"], .10),
    ], n=6)

    fill(m, "front_mask", plan, mask_poly, [door_hole, w_left, w_right], step=.055, lift=.003)
    for wp in (w_left, w_right):
        frame(m, "rubber", plan, wp, .022, .010, -.003)
        fill(f.glass, "cab_glass", plan, offset(wp, -.016), step=.06, lift=-.006)
        m.join("rubber", ring(plan, offset(wp, -.018), -.014), ring(plan, offset(wp, -.014), .002))

    # Offset-left gangway door (tall 2019+ window, NO circular M emblem!)
    leaf_poly = offset(door_hole, -.008)
    win_door = loop([
        (plan.u(d["z0"] + .075), d["winY0"], .04),
        (plan.u(d["z1"] - .075), d["winY0"], .04),
        (plan.u(d["z1"] - .075), d["winY1"], .04),
        (plan.u(d["z0"] + .075), d["winY1"], .04),
    ], n=6)
    fill(m, "rubber", plan, door_hole, [offset(win_door, -.016)], .07, -.018)
    fill(m, "front_mask", plan, leaf_poly, [offset(win_door, -.006)], .06, -.010)
    frame(m, "rubber", plan, win_door, .018, .008, -.012)
    fill(f.glass, "cab_glass", plan, offset(win_door, -.016), step=.06, lift=-.015)
    # Recessed lower handle bar on gangway door (clean face without stray outer vertical grey bar)
    xp, zp, _, _ = plan.at(plan.u((d["z0"] + d["z1"]) / 2))
    f.fit.box("rubber", xp - .002, 1.72, zp, .018, .024, .22, .004)
    # Flush vertical panel seams beneath gangway door extending straight up to the black fascia (zero gap)
    for uz in (d["z0"], d["z1"]):
        u = plan.u(uz)
        m.rod("rubber", V(plan.place(u, foot + .01, .002)), V(plan.place(u, 1.67, .002)), .0032, 6)

    # Side return edges meeting the body wall neatly at x = roofEnd
    for s in BOTH:
        xe, ze, _, _ = plan.at(s * edge)
        m.box("front_blue", xe - .012, (foot + 3.55) / 2, ze - s * .005, .035, 3.55 - foot, .012)

    _headlamps(f)
    _taillamps(f)


def _hood(f):
    """Softly domed metallic blue FRP brow curving from body roof end (x=9.48) to rounded front mask arch."""
    plan, m = f.plan, f.m
    rear = f.n["roofEnd"]
    zs = [1.389 * i / 20 for i in range(-20, 21)]
    front_row, mid_row, rear_row = [], [], []
    for z in zs:
        xf, zf, _, _ = plan.at(plan.u(z))
        t = abs(z) / 1.389
        # Pronounced graceful dome matching front_y511.jpg
        yf = 3.44 - .20 * (t ** 2.0)
        ym = 3.60 - .18 * (t ** 2.0)
        yr = 3.64 - .16 * (t ** 2.0)
        front_row.append((xf, yf, zf))
        mid_row.append(((xf + rear) / 2 + .06 * (1 - t * t), ym, zf))
        rear_row.append((rear, yr, zf))
    m.strip("front_blue", front_row, mid_row)
    m.strip("front_blue", mid_row, rear_row)
    m.strip("front_mask", [(x - .015, y - .012, z) for x, y, z in front_row], front_row)


def _signs(f):
    """Two front LED boxes recessed cleanly behind upper black windscreen surround."""
    plan = f.plan
    for key, node_name, mat in (
        ("typeSign", "sign_type_front", "front_type"),
        ("destSign", "sign_dest_front", "destination"),
    ):
        d = f.n[key]
        b = Batch()
        u = plan.u(d["z"])
        x, z, nx, nz = plan.at(u)
        right = V((nz, 0, -nx))
        nrm = V((nx, 0, nz))
        lift = d.get("lift", .0065)
        c = V((x + nx * lift, d["y"], z + nz * lift))
        b.panel("sign_case", c + nrm * .001, right, UP_V, d["w"] + .020, d["h"] + .020)
        b.panel(mat, c + nrm * .0045, right, UP_V, d["w"], d["h"])
        b.emit(node_name)


def _wipers(f):
    """2 parallel wipers (gangway door + wide driver windscreen), both pivoting bottom-right tilting '\\'."""
    plan = f.plan
    for item in f.n["wipers"]:
        w = Batch()
        pz, py = item["pivot"]
        tz, ty = item["tip"]

        def pt(z, y, lift):
            return V(plan.place(plan.u(z), y, lift))

        base = pt(pz, py - .04, .003)
        top_p = pt(pz, py - .01, .042)
        tip = pt(tz, ty, .036)
        w.rod("rubber", base, top_p, .022, 14)
        w.box("cast", base.x, base.y - .012, base.z, .040, .036, .046, .008, 2)
        # Main arm connects solidly into blade center bracket; blade leans cleanly along arm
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


def _skirt_and_coupler(f):
    """One-piece swept royal-blue chevron cowcatcher skirt (connected lower beam beneath coupler,
    compact trapezoidal notch, dark recessed under-chin shadow lip) matching Y507/Y502 photos."""
    k, m = f.n["skirt"], f.m
    x0, y0, y1 = k["x"], k["y0"], k["y1"]
    hw, nhw = k["halfW"], k["notchHalfW"]
    y_bridge = 0.44  # continuous royal-blue lower chin bar beneath coupler!

    def apron_x(z):
        return x0 - k["sweep"] * ((abs(z) / hw) ** 1.55)

    def bot_y(z):
        # Gently bevels up toward the outer corners (matches quarter_y507.jpg / quarter_y502.jpg)
        t = max(0.0, (abs(z) - 0.68) / max(1e-6, hw - 0.68))
        return y0 + 0.11 * (t ** 1.4)

    # 1) Continuous lower full-width royal-blue beam bridging beneath the coupler (-hw..+hw)
    zs_all = [-hw + 2 * hw * i / 20 for i in range(21)]
    b_lo = [(apron_x(z) - .06, bot_y(z), z) for z in zs_all]
    b_mid = [(apron_x(z) + .02, y_bridge, z) for z in zs_all]
    b_lo_b = [(p[0] - .036, p[1], p[2]) for p in b_lo]
    b_mid_b = [(p[0] - .036, p[1], p[2]) for p in b_mid]
    m.strip("front_skirt", b_mid, b_lo)
    m.strip("graphite", b_lo_b, b_mid_b)
    m.strip("front_skirt", b_mid_b, b_mid)
    m.strip("front_skirt", b_lo, b_lo_b)

    # 2) Upper flanking cheek wings framing a compact trapezoidal coupler notch
    for s in BOTH:
        zs_top = [nhw + .07 + (hw - (nhw + .07)) * i / 8 for i in range(9)]
        zs_bot = [nhw + (hw - nhw) * i / 8 for i in range(9)]
        r0 = [(apron_x(z) + .02, y_bridge, s * z) for z in zs_bot]
        r1 = [(apron_x(z) - .03, y1, s * z) for z in zs_top]
        r0b = [(p[0] - .036, p[1], p[2]) for p in r0]
        r1b = [(p[0] - .036, p[1], p[2]) for p in r1]
        m.strip("front_skirt", *((r0, r1) if s < 0 else (r1, r0)))
        m.strip("graphite", *((r1b, r0b) if s < 0 else (r0b, r1b)))
        # Inner trapezoidal cheek return walls inside coupler notch
        m.strip("front_skirt",
                *(([(r0[0][0] - .036, r0[0][1], r0[0][2]), (r1[0][0] - .036, r1[0][1], r1[0][2])],
                   [r0[0], r1[0]]) if s > 0 else
                  ([r0[0], r1[0]],
                   [(r0[0][0] - .036, r0[0][1], r0[0][2]), (r1[0][0] - .036, r1[0][1], r1[0][2])])))
        # Swept side return wing wrapping back toward front bogie
        xe_top = apron_x(hw) - .03
        xe_bot = apron_x(hw) - .06
        yb_e = bot_y(hw)
        wing = [(xe_bot, yb_e), (xe_bot - .44, yb_e + .07), (xe_top - .50, y1), (xe_top, y1)]
        m.solid("front_skirt", *[[(x, y, s * (hw - t)) for x, y in wing] for t in ((0, .036) if s > 0 else (.036, 0))])
        # Subtle recessed horizontal shadow crease near bottom beam (zero protruding blocks!)
        m.box("front_navy", apron_x(hw * .50) - .016, y_bridge - .06, s * hw * .50, .012, .055, .28, .003)

    # Dark recessed backing inside coupler notch & recessed under-chin shadow gap below FRP nose (y=0.88..1.04)
    m.box("graphite", x0 - .30, (y_bridge + y1) * .5, 0, .08, y1 - y_bridge + .06, 2 * nhw + .18, .01)
    m.box("graphite", x0 - .22, 0.96, 0, .28, 0.16, 2.26, .012)
    # Tight-lock Shibata coupler (face = +10.20 m -> 20.20 m coupling length!)
    c = f.n["coupler"]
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


def _windscreen_decals(f):
    """Car number (Y512/Y502) bottom-right + pink-bordered '8 CARS' sticker upper-right (NO M logo!)."""
    plan, m = f.plan, f.fit
    for d in f.n.get("decals", []):
        u = plan.u(d["z"])
        x, z, nx, nz = plan.at(u)
        m.plate((x + nx * .005, d["y"], z + nz * .005), (nz, 0, -nx), d["w"], d["h"], d["rect"], k="decals")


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
    f = FrontY500(car)
    _face(car, f)
    _hood(f)
    _signs(f)
    _wipers(f)
    _skirt_and_coupler(f)
    _windscreen_decals(f)
    f.m.emit("cab_front_assembly")
    f.glass.emit("cab_windscreen")
    f.fit.emit("cab_front_fittings")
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
    pantograph matching panto_roof.jpg: anchored actuator piston rod, low-profile drive box, 4 porcelain
    insulators, flat-topped cylindrical white arrester on the plinth, latched medium-grey junction boxes,
    and cleated busbar cables routed cleanly to the gangway end fascia."""
    p = car.get("pantograph")
    if not p:
        return
    _remove_obj(p.get("node", "pantograph_main"))
    x, top = p["head"], p["contact"]
    px, kx, ky = p["pivot"], p["knee"][0], p["knee"][1]
    b0, b1 = p["base"]
    y = p.get("frame", 3.79)
    m = Batch()

    # 4 white porcelain shedded insulators on cobalt-blue plinth
    for u in (b0 + .12, b1 - .12):
        for s in BOTH:
            m.lathe("insulator", (u, camber(car, .52) - .01, s * .52), (0, 1, 0),
                    [(0, .055)] + [(.02 + .026 * i + t, r) for i in range(6)
                                   for t, r in ((0, .052), (.006, .082), (.012, .084), (.02, .054))] + [(.18, .05)], 28)
            m.box("alloy", u, camber(car, .52) + .004, s * .52, .20, .022, .17, .006)
    # Brushed-aluminum base frame rails and crossbars
    for s in BOTH:
        m.rod("alloy", (b0, y, s * .52), (b1, y, s * .52), .036, 20)
    for u in (b0 + .12, px, b1 - .12):
        m.rod("alloy", (u, y, -.52), (u, y, .52), .034, 20)
    m.rod("alloy", (px, y + .04, -.30), (px, y + .04, .30), .058, 28)

    # Lower arm (brushed aluminum, tapered toward knee)
    m.rod("alloy", (px, y + .04, 0), (kx, ky, 0), .054, 24, .042)
    # Thrust/guide rod anchored at both ends (frame pivot bracket <-> knee crank lug)
    m.rod("inox", (px - .32, y + .02, .13), (kx + .08, ky - .09, .07), .017, 14)
    m.rod("alloy", (px - .32, y + .02, .05), (px - .32, y + .02, .20), .032, 16)
    m.tube("alloy", [(kx, ky, 0), (kx + .08, ky - .045, .035), (kx + .08, ky - .09, .07)], .020, 10)
    m.rod("alloy", (kx, ky, -.17), (kx, ky, .17), .048, 24)

    # Spring/damper cylinder + piston rod ATTACHED directly to clevis bracket on the lower arm (zero floating rod!)
    clevis_x = px + (kx - px) * .52
    clevis_y = (y + .04) + (ky - (y + .04)) * .52
    m.rod("alloy", (b1 - .18, y + .045, -.11), (b1 - .56, y + .085, -.11), .052, 24)
    m.rod("inox", (b1 - .56, y + .085, -.11), (clevis_x, clevis_y - .04, -.06), .020, 16)
    m.box("alloy", clevis_x, clevis_y - .04, -.03, .08, .08, .09, .010, 2)
    m.box("alloy", b1 - .16, y + .06, 0, .20, .12, .28, .020, 3)

    # Upper twin-tube frame, cross braces, balance rod, and contact head (brushed aluminum)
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

    # Plinth, flat-topped white cylindrical arrester, medium-grey latched twin junction boxes, cleated busbar cables
    hv = Batch()
    sgn = -1.0 if p.get("turn") else 1.0
    cx = sgn * 7.20
    yc = camber(car, 0)
    hv.box("cantrail_navy", cx, yc + .04, 0, 1.85, .10, 1.38, .012, 3)
    # Flat-topped cylindrical white arrester on plinth edge (panto_roof.jpg)
    ax = sgn * 6.08
    ya = camber(car, .38)
    hv.lathe("insulator", (ax, ya + .08, .38), (0, 1, 0),
             [(0, .13), (.26, .13), (.28, .12), (.29, .09)], 32)
    hv.rod("cast", (ax, ya + .37, .38), (ax, ya + .40, .38), .028, 12)
    # Twin neutral medium-grey junction boxes with lid seam + corner latches (panto_roof.jpg)
    bx = sgn * 8.75
    yb = camber(car, .38)
    for sz in (-.38, .38):
        hv.box("cantrail_navy", bx, yb + .02, sz, .62, .05, .52, .010, 2)
        hv.box("jbox", bx, yb + .15, sz, .54, .22, .42, .022, 4)
        hv.box("alloy", bx, yb + .25, sz, .56, .018, .44, .006, 2)
        for dx in (-.20, .20):
            hv.box("cast", bx + dx, yb + .19, sz + (.22 if sz > 0 else -.22), .035, .06, .02, .004)
    # Busbar cables supported by roof cleats running smoothly OVER the rolled roof edge down the gangway end fascia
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


def _side_wave_livery(car):
    """Parallel '/' diagonal blue-to-yellow multi-ribbon wave decals below unbroken indigo shoulder (y=1.04..3.33).
    Gangway panels stay strictly outboard of passenger doors; cab panel wraps onto the crew door leaf."""
    wave = car.get("waveLivery")
    if not wave:
        return
    m = Batch()
    y0, y1 = 1.04, 3.33
    holes = []
    for dx in car["doors"]["x"]:
        holes.append((dx - .685, dx + .685, 1.11, 3.00))
    # Do NOT punch crewDoor body rectangle: it is painted flush with the wave! Only punch its window pane.
    for bay in car["sides"]["L"]:
        for p in bay["panes"]:
            holes.append((p["x"] - p["w"] / 2 - .015, p["x"] + p["w"] / 2 + .015, p["y"] - p["h"] / 2 - .015, p["y"] + p["h"] / 2 + .015))
    signs = car.get("sideSign") or []
    for sg in signs if isinstance(signs, list) else [signs]:
        for side_list in sg["x"].values():
            for sx in side_list:
                holes.append((sx - sg["w"] / 2 - .03, sx + sg["w"] / 2 + .03, sg["y"] - sg["h"] / 2 - .03, sg["y"] + sg["h"] / 2 + .03))

    for spec in wave:
        x0, x1, kind = spec["x0"], spec["x1"], spec["kind"]
        for s in BOTH:
            if kind == "cab":
                # Panel A [0, 1024, 1024, 1024]: u=0 at cab front (x1), u=0.5 toward mid (x0)
                def uv_cab(x, y, x0=x0, x1=x1):
                    tx = max(0.0, min(1.0, (x1 - x) / max(1e-6, x1 - x0)))
                    ty = max(0.0, min(1.0, (y - y0) / (y1 - y0)))
                    return (.003 + .494 * tx, .003 + .494 * ty)
                _wave_panel(m, s, x0, x1, y0, y1, holes, uv_cab)
            else:
                # Consistent viewer-left -> viewer-right '/' slant across ALL cars (zero bowtie V-mirroring!)
                # On s=+1 (viewer right=-X), end=-1 is B_R (right) and end=+1 is B_L (left).
                # On s=-1 (viewer right=+X), end=+1 is B_R (right) and end=-1 is B_L (left).
                is_right = (s > 0 and spec.get("end", -1) < 0) or (s < 0 and spec.get("end", -1) > 0)
                if is_right:
                    # Panel B_R [1024, 1024, 512, 1024]: u=0.503 outboard -> 0.747 gangway seam
                    def uv_br(x, y, x0=x0, x1=x1, s=s):
                        tx = (x1 - x) / max(1e-6, x1 - x0) if s > 0 else (x - x0) / max(1e-6, x1 - x0)
                        tx = max(0.0, min(1.0, tx))
                        ty = max(0.0, min(1.0, (y - y0) / (y1 - y0)))
                        return (.503 + .244 * tx, .003 + .494 * ty)
                    _wave_panel(m, s, x0, x1, y0, y1, holes, uv_br)
                else:
                    # Panel B_L [1536, 1024, 512, 1024]: u=0.753 gangway seam -> 0.997 outboard
                    def uv_bl(x, y, x0=x0, x1=x1, s=s):
                        tx = (x1 - x) / max(1e-6, x1 - x0) if s > 0 else (x - x0) / max(1e-6, x1 - x0)
                        tx = max(0.0, min(1.0, tx))
                        ty = max(0.0, min(1.0, (y - y0) / (y1 - y0)))
                        return (.753 + .244 * tx, .003 + .494 * ty)
                    _wave_panel(m, s, x0, x1, y0, y1, holes, uv_bl)
    # Thin outer rubber door seams for the painted crew door on top of wave panel
    if car.get("crewDoor"):
        cd = car["crewDoor"]
        for s in BOTH:
            for d in BOTH:
                m.rod("rubber", (cd["x"] + d * cd["w"] / 2, cd["y0"], s * 1.3889),
                      (cd["x"] + d * cd["w"] / 2, cd["y1"], s * 1.3889), .0028, 6)
    if m.faces:
        m.emit("side_livery_wave")


def build(car):
    bogie_y500.replace(car)
    _side_wave_livery(car)
    for item in car.get("roofUnits", []):
        _hvac_y500(item["node"], item["x"])
    _panto_y500(car)
    if car.get("nose"):
        _build_front(car)
        cab_desk.build(car)
