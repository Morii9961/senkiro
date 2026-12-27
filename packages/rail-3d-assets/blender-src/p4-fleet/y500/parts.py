"""Yokohama Minatomirai Railway Y500 series (set Y512F):
- Curved metallic periwinkle/sky-blue FRP front with glossy black 3-pane upper mask
- Offset-left tall gangway door (2019+ large window; NO circular M logo)
- Asymmetric navy + curved yellow waist stripe
- Upper outer corner 4x2 LED headlamps + lower outer horizontal red slit tail lamps
- 2 wipers, royal blue angular V-skirt, Shibata tight-lock coupler + electrical box
- Single long brushed-silver HVAC unit centered on roof (side_y504.jpg)
- Single-arm pantograph HV assembly on blue plinth with knee outward (panto_roof.jpg)
- Diagonal blue-to-yellow wave livery panels punched cleanly around doors & windows.

NO circular M corporate logo, no BayStars headmark, no commercial ads.
"""
import bogie_y500
import cab_desk
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, sin
from mathutils import Vector
from mathutils.geometry import delaunay_2d_cdt
from surface import Plan, box, dense, fill, frame, inside, loop, mirrored, offset, ring

UP_V = V(UP)


class FrontY500:
    def __init__(self, car):
        self.n = car["nose"]
        self.plan = Plan(self.n["plan"])
        self.m, self.glass, self.fit = Batch(), Batch(), Batch()
        self.lights = {}


def _headlamps(f):
    """Two rounded-pill 4x2 cool-white LED headlamp pods in upper outer corners of the black mask."""
    plan, m = f.plan, f.m
    hd = f.n["headlamps"]
    w, h = hd["w"], hd["h"]
    for s, side in SIDES:
        b = Batch()
        u = plan.u(s * hd["z"])
        x, z, nx, nz = plan.at(u)
        right = V((nz, 0, -nx))
        nrm = V((nx, 0, nz))
        c = V((x + nx * .003, hd["y"], z + nz * .003))
        # Dark recessed bezel frame
        bezel_pts = [c + right * a + UP_V * e + nrm * .002 for a, e in outline(w + .028, h + .028, .024, 6)]
        back_pts = [p - nrm * .016 for p in bezel_pts]
        m.join("lamp_case", back_pts, bezel_pts)
        # 4x2 LED pod panel on mat_v3_head (with unlit smoked colour when rear=true)
        b.panel("head", c + nrm * .005, right, UP_V, w, h)
        # Clear glossy outer lens cover
        f.glass.panel("lamp_cover", c + nrm * .009, right, UP_V, w + .010, h + .010)
        b.emit("light_head_" + side)


def _taillamps(f):
    """Two slim horizontal red slit tail-lamp bars recessed in the lower blue FRP apron (outer corners)."""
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
            (u0, y0 - hh, .016),
            (u1, y1 - hh, .016),
            (u1, y1 + hh, .016),
            (u0, y0 + hh, .016),
        ], n=5)
        back = -.028
        m.join("lamp_case", ring(plan, offset(contour, -.010), back), ring(plan, contour, .003))
        fill(m, "lamp_case", plan, offset(contour, -.010), step=.03, lift=back)
        frame(m, "lamp_case", plan, contour, .012, .006, back)
        # Multi-cell horizontal red tail bar on mat_v3_tail
        t_loop = offset(contour, -.013)
        tail_b = Batch()
        fill(tail_b, "tail", plan, t_loop, step=.025, lift=-.008)
        tail_b.join("tail", ring(plan, t_loop, -.020), ring(plan, t_loop, -.008))
        # Subtle cell divider ribs behind cover glass (matches front_y511.jpg multi-segment lit bar)
        for k in range(1, 5):
            t = k / 5.0
            uk = u0 + (u1 - u0) * t
            yk = y0 + (y1 - y0) * t
            p0 = V(plan.place(uk, yk - hh * .78, -.005))
            p1 = V(plan.place(uk, yk + hh * .78, -.005))
            m.rod("lamp_case", p0, p1, .0022, 6)
        # Lower subtle chrome reflector accent line directly beneath slit
        p_a = V(plan.place(u0, y0 - hh - .011, .003))
        p_b = V(plan.place(u1, y1 - hh - .011, .003))
        m.rod("inox", p_a, p_b, .0032, 6)
        fill(f.glass, "lamp_cover", plan, offset(contour, -.008), step=.025, lift=.005)
        tail_b.emit("light_tail_" + side)


def _face(car, f):
    """FRP metallic blue surround, glossy black upper 3-pane mask, asymmetric waist band,
    offset-left tall gangway door, lower apron, recessed lamps."""
    n, m, plan = f.n, f.m, f.plan
    edge = plan.length
    foot = n["foot"]
    # Outer metallic blue FRP shell (cutouts for black mask & tail lamps)
    outer_sheet = [(-edge, foot), (edge, foot), (edge, 3.55), (-edge, 3.55)]
    mask_poly = loop([
        (-plan.u(n["maskHalf"]), 1.66, .08),
        (plan.u(n["maskHalf"]), 1.66, .08),
        (plan.u(n["maskHalf"]), 3.36, .14),
        (-plan.u(n["maskHalf"]), 3.36, .14),
    ], n=8)
    # Tail lamp holes in lower FRP apron
    tl = n["taillamps"]
    tl_holes = []
    for s in BOTH:
        ui, uo = plan.u(s * tl["zIn"]), plan.u(s * tl["zOut"])
        if s < 0:
            pts = [(uo, tl["yOut"] - tl["halfH"], .016), (ui, tl["yIn"] - tl["halfH"], .016),
                   (ui, tl["yIn"] + tl["halfH"], .016), (uo, tl["yOut"] + tl["halfH"], .016)]
        else:
            pts = [(ui, tl["yIn"] - tl["halfH"], .016), (uo, tl["yOut"] - tl["halfH"], .016),
                   (uo, tl["yOut"] + tl["halfH"], .016), (ui, tl["yIn"] + tl["halfH"], .016)]
        tl_holes.append(loop(pts, n=5))
    fill(m, "front_blue", plan, outer_sheet, [mask_poly, *tl_holes], step=.07, lift=0.0)

    # Lower cheek step crease line just above tail lamps (matches quarter_y502.jpg)
    for s in BOTH:
        u_a, u_b = (plan.u(0.60), edge) if s > 0 else (-edge, -plan.u(0.60))
        m.rod("front_navy", V(plan.place(u_a, 1.49, .003)), V(plan.place(u_b, 1.52, .003)), .006, 6)

    # Asymmetric curved waist band right below the glossy black mask (quarter_y502.jpg / front_y511.jpg):
    # Viewer's LEFT (+Z, +u): solid deep navy band across left corner down to center.
    # Center to viewer's RIGHT (-Z, -u): navy pinches narrow above a sweeping curved pale-yellow stripe!
    navy_band = [
        (0.0, 1.57), (plan.u(1.30), 1.57), (plan.u(1.30), 1.675), (0.0, 1.675),
    ]
    navy_right = [
        (-plan.u(1.30), 1.62), (0.0, 1.595), (0.0, 1.675), (-plan.u(1.30), 1.675),
    ]
    yellow_sweep = [
        (-plan.u(1.30), 1.56), (-plan.u(0.65), 1.555), (0.06, 1.590),
        (0.06, 1.608), (-plan.u(0.65), 1.605), (-plan.u(1.30), 1.630),
    ]
    fill(m, "front_navy", plan, navy_band, step=.07, lift=.005)
    fill(m, "front_navy", plan, navy_right, step=.07, lift=.0045)
    fill(m, "front_yellow", plan, yellow_sweep, step=.06, lift=.006)

    # Glossy black 3-pane mask cutouts:
    # 1) Narrow left side pane (+Z: viewer's left)
    # 2) Offset-left tall gangway door (+Z: center ~+0.36 m, 2019+ large window!)
    # 3) Wide right driver windscreen (-Z: viewer's right)
    d = n["door"]
    door_hole = loop([
        (plan.u(d["z0"]), d["y0"], .03), (plan.u(d["z1"]), d["y0"], .03),
        (plan.u(d["z1"]), d["y1"], .04), (plan.u(d["z0"]), d["y1"], .04),
    ], n=6)
    w_left = loop([
        (plan.u(n["winLeft"]["z0"]), n["winLeft"]["y0"], .05),
        (plan.u(n["winLeft"]["z1"]), n["winLeft"]["y0"], .06),
        (plan.u(n["winLeft"]["z1"]), n["winLeft"]["y1"], .08),
        (plan.u(n["winLeft"]["z0"]), n["winLeft"]["y1"], .05),
    ], n=6)
    w_right = loop([
        (plan.u(n["winRight"]["z0"]), n["winRight"]["y0"], .06),
        (plan.u(n["winRight"]["z1"]), n["winRight"]["y0"], .05),
        (plan.u(n["winRight"]["z1"]), n["winRight"]["y1"], .05),
        (plan.u(n["winRight"]["z0"]), n["winRight"]["y1"], .08),
    ], n=6)

    fill(m, "front_mask", plan, mask_poly, [door_hole, w_left, w_right], step=.06, lift=.004)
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
    # Gangway door vertical hinge seam on left (+Z) edge and silver handle
    box(f.fit, "inox", plan, plan.u(d["z1"] - .055), 1.80, .022, .12, -.010, .004, .005)
    # Horizontal black upper strip & lower recessed handle bar (visible in front_y511.jpg / Y502)
    xp, zp, _, _ = plan.at(plan.u((d["z0"] + d["z1"]) / 2))
    f.fit.box("rubber", xp - .002, 1.72, zp, .018, .026, .22, .004)
    # Blue vertical lower front panel seam beneath gangway door (NO M badge!)
    for uz in (d["z0"], d["z1"]):
        u = plan.u(uz)
        m.rod("rubber", V(plan.place(u, foot + .02, .004)), V(plan.place(u, 1.56, .004)), .004, 6)

    # Side return edges meeting the body wall neatly at x = roofEnd
    for s in BOTH:
        xe, ze, _, _ = plan.at(s * edge)
        m.box("front_blue", xe - .012, (foot + 3.55) / 2, ze - s * .005, .035, 3.55 - foot, .012)

    # Build headlamp & tail lamp assemblies
    _headlamps(f)
    _taillamps(f)


def _hood(f):
    """Smooth glossy metallic blue FRP brow curving from body roof end (x=9.48) to front mask top (y=3.36..3.55)."""
    plan, m = f.plan, f.m
    rear = f.n["roofEnd"]
    zs = [1.389 * i / 18 for i in range(-18, 19)]
    front_row, mid_row, rear_row = [], [], []
    for z in zs:
        xf, zf, _, _ = plan.at(plan.u(z))
        t = abs(z) / 1.389
        # Gentle dome across the roof crown matching front_y511.jpg
        yf = 3.36 - .06 * (t ** 2.4)
        ym = 3.57 - .14 * (t ** 2.1)
        yr = 3.64 - .16 * (t ** 2.0)
        front_row.append((xf, yf, zf))
        mid_row.append(((xf + rear) / 2 + .06 * (1 - t * t), ym, zf))
        rear_row.append((rear, yr, zf))
    m.strip("front_blue", front_row, mid_row)
    m.strip("front_blue", mid_row, rear_row)
    # Close inner underside lip behind black mask brow
    m.strip("front_mask", [(x - .015, y - .012, z) for x, y, z in front_row], front_row)


def _signs(f):
    """Two front LED boxes inside upper black windscreen surround:
    - sign_type_front (+Z viewer's left): blank run-number cell + blue 各停/Local
    - sign_dest_front (-Z viewer's right): 元町・中華街
    """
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
        c = V((x + nx * d.get("lift", .006), d["y"], z + nz * d.get("lift", .006)))
        b.panel("sign_case", c + nrm * .002, right, UP_V, d["w"] + .04, d["h"] + .04)
        b.panel(mat, c + nrm * .007, right, UP_V, d["w"], d["h"])
        b.emit(node_name)


def _wipers(f):
    """2 wipers (gangway door + wide driver windscreen), both pivoting lower-right and tilting up-left."""
    plan = f.plan
    for item in f.n["wipers"]:
        w = Batch()
        pz, py = item["pivot"]
        tz, ty = item["tip"]
        def pt(z, y, lift):
            return V(plan.place(plan.u(z), y, lift))
        base = pt(pz, py, .004)
        top_p = pt(pz, py, .040)
        tip = pt(tz, ty, .034)
        w.rod("rubber", base, top_p, .016, 14)
        w.rod("frit", top_p, tip, .008, 10)
        bl = item["blade"]
        a = pt(tz + bl[0] * .5, ty - bl[1] * .5, .025)
        b = pt(tz - bl[0] * .5, ty + bl[1] * .5, .025)
        w.rod("rubber", a, b, .008, 10)
        w.box("cast", tip.x, tip.y, tip.z, .015, .020, .020, .004)
        w.emit("cab_wiper_" + item["name"], tuple(base))


def _skirt_and_coupler(f):
    """Royal blue angular snowplow skirt with coupler cutout, Shibata tightlock coupler, electrical box."""
    k, m = f.n["skirt"], f.m
    x0, y0, y1 = k["x"], k["y0"], k["y1"]
    hw, nhw = k["halfW"], k["notchHalfW"]

    def apron_x(z):
        return x0 - k["sweep"] * (abs(z) ** 2.0)

    for s in BOTH:
        zs = [nhw + (hw - nhw) * i / 8 for i in range(9)]
        r0 = [(apron_x(z) - .05, y0, s * z) for z in zs]
        r1 = [(apron_x(z), y1, s * z) for z in zs]
        r0b = [(p[0] - .030, p[1], p[2]) for p in r0]
        r1b = [(p[0] - .030, p[1], p[2]) for p in r1]
        m.strip("front_skirt", *((r0, r1) if s < 0 else (r1, r0)))
        m.strip("graphite", *((r1b, r0b) if s < 0 else (r0b, r1b)))
        # Side return wing curving back toward front bogie
        xe = apron_x(hw)
        wing = [(xe - d, y) for d, y in ((0, y0), (.50, y0 + .06), (.56, y1), (0, y1))]
        m.solid("front_skirt", *[[(x, y, s * (hw - t)) for x, y in wing] for t in ((0, .028) if s > 0 else (.028, 0))])
        # Recessed dark step slot in skirt wing
        hz = (nhw + hw) * .54
        m.box("graphite", apron_x(hz) - .015, y0 + .28, s * hz, .025, .14, .22, .005)
    # Recessed dark backing behind coupler notch + horizontal chin shelf
    m.box("graphite", x0 - .22, .68, 0, .08, .54, 2 * nhw + .10, .01)
    m.box("front_blue", x0 - .14, 1.01, 0, .28, .06, 2.58, .012)
    # Brake hoses flanking coupler
    for s in BOTH:
        m.tube("rubber", [(x0 - .08, .88, s * .28), (x0 - .02, .62, s * .30), (x0 - .06, .46, s * .22)], .015, 8)
        m.box("cast", x0 - .06, .45, s * .22, .04, .04, .04, .006)
    # Tight-lock Shibata coupler (face = +10.20 m -> 20.20 m coupling length!)
    c = f.n["coupler"]
    cx, cy = c["face"], c["y"]
    m.rod("cast", (cx - .65, cy, 0), (cx - .14, cy, 0), .078, 22)
    m.box("graphite", cx - .12, cy, 0, .20, .27, .25, .03, 4)
    # Rectangular electrical coupler box flush below Shibata coupler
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
    """Inverted-L train radio antenna behind front brow (front_y511.jpg / quarter_y502.jpg) + stub puck."""
    from roof import camber
    m = Batch()
    y0 = camber(car, 0)
    # Inverted-L fin mast on indigo collar
    ax = 9.10
    m.rod("cantrail_navy", (ax, y0 - .01, 0), (ax, y0 + .08, 0), .12, 24)
    m.rod("graphite", (ax, y0 + .08, 0), (ax, y0 + .28, 0), .040, 16)
    m.box("graphite", ax - .08, y0 + .30, 0, .24, .055, .048, .012, 3)
    # Secondary stub radio antenna right behind brow (seen on Y502)
    y1 = camber(car, .42)
    m.rod("cantrail_navy", (8.72, y1 - .01, .42), (8.72, y1 + .05, .42), .085, 20)
    m.rod("alloy", (8.72, y1 + .05, .42), (8.72, y1 + .22, .42), .032, 14)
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
    # Side horizontal louvered grille panels (2 long bays per side)
    for s in BOTH:
        for dx in (-1.15, 1.15):
            u = cx + dx
            m.box("alloy", u, base + .20, s * (half_w + .004), 1.85, .26, .010, .003)
            for row in range(5):
                m.box("rubber", u, base + .10 + row * .048, s * (half_w + .009), 1.72, .018, .004, .001)
    # Top mesh fan intake grilles (3 fans along center)
    for dx in (-1.45, 0.0, 1.45):
        m.rod("graphite", (cx + dx, top + .001, 0), (cx + dx, top + .008, 0), .34, 28)
        for i in range(9):
            dz = (i - 4) * .065
            hl = max(.04, (.34 ** 2 - dz * dz) ** .5)
            m.box("hvac", cx + dx, top + .011, dz, 2 * hl, .006, .012)
    m.emit(node, (cx, base, 0))


def _roof_hv_y500(car):
    """Single-arm pantograph mounting plinth (blue), white cylindrical arrester (HVAC side),
    2 rounded junction boxes (gangway side), busbar cables dropping cleanly over end wall (panto_roof.jpg)."""
    p = car.get("pantograph")
    if not p:
        return
    from roof import camber
    m = Batch()
    sgn = -1.0 if p.get("turn") else 1.0  # sgn=+1 means panto sits on +X end (knee -> +X end); sgn=-1 means -X end
    cx = sgn * 7.20
    yc = camber(car, 0)
    # Raised cobalt-blue rectangular mounting plinth under pantograph & 4 insulators
    m.box("cantrail_navy", cx, yc + .04, 0, 1.85, .10, 1.38, .012, 3)
    # White cylindrical lightning arrester on HVAC-facing side of pantograph
    ax = sgn * 5.82
    ya = camber(car, .38)
    m.box("cantrail_navy", ax, ya + .02, .38, .34, .06, .34, .010, 2)
    m.lathe("insulator", (ax, ya + .05, .38), (0, 1, 0), [(0, .11), (.02, .12), (.26, .12), (.30, .09), (.36, .06)], 28)
    m.rod("cast", (ax, ya + .41, .38), (ax, ya + .45, .38), .024, 12)
    # Two rounded-rectangular light-grey junction boxes side-by-side on gangway side
    bx = sgn * 8.75
    yb = camber(car, .40)
    for sz in (-.38, .38):
        m.box("cantrail_navy", bx, yb + .02, sz, .62, .06, .52, .010, 2)
        m.box("hvac", bx, yb + .16, sz, .56, .24, .44, .035, 4)
    # Thick black insulated busbar cables linking arrester -> panto frame -> junction boxes -> end wall
    m.tube("rubber", [(ax, ya + .43, .38), (sgn * 6.08, yc + .24, .40), (sgn * 6.45, yc + .14, .44)], .015, 8)
    m.tube("rubber", [(sgn * 8.05, yc + .14, .44), (sgn * 8.42, yb + .20, .42), (bx, yb + .18, .38)], .015, 8)
    m.tube("rubber", [(bx + sgn * .28, yb + .18, .38), (sgn * 9.52, yb + .16, .38), (sgn * 9.68, 3.30, .38)], .015, 8)
    m.tube("rubber", [(sgn * 8.05, yc + .14, -.44), (sgn * 8.42, yb + .20, -.42), (bx, yb + .18, -.38)], .015, 8)
    m.tube("rubber", [(bx + sgn * .28, yb + .18, -.38), (sgn * 9.52, yb + .16, -.38), (sgn * 9.68, 3.30, -.38)], .015, 8)
    m.emit("roof_hv_details")


def _wave_panel(m, s, x0, x1, y0, y1, holes, uv_fn):
    """Flat vertical decal panel on side s (+1/-1) at |z|=1.3888 (0.8 mm proud of skin 1.3880), punched around openings."""
    z = s * 1.3888
    outer = [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]
    # Clip every hole strictly to panel bounds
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
        # Model (x,y,z) -> Blender (x,-z,y): CCW in (x,y) yields outward +Z normal for s=+1.
        q = q[::-1] if (area * s < 0) else q
        m.face("decals", [(p.x, p.y, z) for p in q], [uv_fn(p.x, p.y) for p in q])


def _side_wave_livery(car):
    """Smooth diagonal blue-to-yellow wave decal panels on ends of car, punched cleanly around doors & windows."""
    wave = car.get("waveLivery")
    if not wave:
        return
    m = Batch()
    y0, y1 = 1.04, 3.55
    # Collect exact door, window, crew door, and side sign holes in TRUE coordinates
    holes = []
    for dx in car["doors"]["x"]:
        holes.append((dx - .685, dx + .685, 1.11, 3.00))
    if car.get("crewDoor"):
        cd = car["crewDoor"]
        holes.append((cd["x"] - cd["w"] / 2 - .015, cd["x"] + cd["w"] / 2 + .015, cd["y0"] - .02, cd["y1"] + .02))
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
                # Panel B [1024, 1024, 1024, 1024]: u=1 at gangway end, u=0.5 toward mid
                end_is_neg = spec.get("end", -1) < 0
                def uv_gang(x, y, x0=x0, x1=x1, neg=end_is_neg):
                    tx = (x1 - x) / max(1e-6, x1 - x0) if neg else (x - x0) / max(1e-6, x1 - x0)
                    tx = max(0.0, min(1.0, tx))
                    ty = max(0.0, min(1.0, (y - y0) / (y1 - y0)))
                    return (.503 + .494 * tx, .003 + .494 * ty)
                _wave_panel(m, s, x0, x1, y0, y1, holes, uv_gang)
    if m.faces:
        m.emit("side_livery_wave")


def build(car):
    bogie_y500.replace(car)
    _side_wave_livery(car)
    for item in car.get("roofUnits", []):
        _hvac_y500(item["node"], item["x"])
    _roof_hv_y500(car)
    if car.get("nose"):
        _build_front(car)
        cab_desk.build(car)
