"""Keihan 8000 series bespoke geometry:
- Iconic front cab face (front_8051.jpg & quarter_8057.jpg):
  - Elegant Red top brow cap sloping smoothly into grey roof.
  - Gloss black curved crescent mask wrapping the 3-pane windscreen and dipping smoothly below the
    central gangway door; red + gold side waist stripes sweep right into the outer mask corners.
  - Two upper LED display windows inside the black upper glass band: front_type (left +Z) and front_dest (right -Z).
  - Two upper horizontal rectangular bright white LED headlight pods (head) at outer top corners.
  - Two lower chrome-bezelled horizontal rectangular tail/marker lamps (tail) on the yellow lower bumper.
  - Clean tinted central gangway door window — NO pigeon/dove Limited Express emblem, NO KEIHAN logo!
  - White 4-digit car number under the left-hand (+Z) windscreen.
  - Silver-grey box obstacle skirt with recessed coupler pocket, tight-lock coupler, air hoses and step bar.
- Body decals node (body_decals) on all ordinary/lead cars so decals + side_dest hit the LOD whitelist.
- Delegates desk.build (brown analog cab), panto.build (twin lower-frame-crossing diamond pantographs),
  dd8800.build (Car 4 double-decker), and premium8550.build (Car 6 Premium Car).
"""

import desk
import panto
from kit import BOTH, SIDES, UP, Batch, V, outline, plain, rounded, spline
from surface import Plan, box, fill, frame, loop, mirrored, offset, reveal, ring

UP_V = V(UP)
INSET = 0.0795
Z_SKIN = 1.4695 - INSET  # 1.3900 exact


def _curve(points, n):
    p = [(q.x, q.y) for q in spline([(a, b, 0) for a, b in points], 10)]
    run = [0]
    for a, b in zip(p, p[1:]):
        run.append(run[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** 0.5)
    out = []
    for i in range(n + 1):
        d = run[-1] * i / n
        j = next((k for k in range(1, len(run)) if run[k] >= d - 1e-9), len(run) - 1)
        t = (d - run[j - 1]) / max(1e-9, run[j] - run[j - 1])
        out.append((p[j - 1][0] + (p[j][0] - p[j - 1][0]) * t, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * t))
    return out


class Front:
    def __init__(self, car):
        self.n = car["nose"]
        self.plan = Plan(self.n["plan"])
        self.m, self.glass, self.fit = Batch(), Batch(), Batch()
        self.lights = {}

    def u_poly(self, pts):
        return loop([(self.plan.u(z), y, r) for z, y, r in pts])


def _mask_bottom_y(u, edge):
    """Graceful downward crescent of the black mask dipping under the gangway door.

    Meets the side yellow/gold waist line cleanly at y = 1.74 m at the outer corners.
    """
    t = min(1.0, abs(u) / max(0.01, edge))
    return 1.38 + 0.36 * (t ** 1.6)


def face(car, f):
    n, m, plan = f.n, f.m, f.plan
    foot = n["foot"]  # 0.95 m
    top = n["top"]    # 3.40 m
    edge = plan.length

    # Sample curved bottom of the black mask and straight/arched top band
    us = [-edge + 2 * edge * i / 36 for i in range(37)]
    mask_bot = [(u, _mask_bottom_y(u, edge)) for u in us]
    gold_top = [(u, _mask_bottom_y(u, edge) + 0.04) for u in us]

    # Yellow lower bumper (foot -> mask bottom); full-width black mask sits above with NO red/gold waist stripes
    yellow_poly = [(-edge, foot), (edge, foot)] + mask_bot[::-1]
    fill(m, "yellow", plan, yellow_poly, [], 0.045)

    # Openings inside black mask: central gangway door + twin rounded side windscreens + upper LED band
    d = n["door"]
    door_hole = loop([
        (-d["half"], d["y0"], 0.04),
        (d["half"], d["y0"], 0.04),
        (d["half"], d["y1"], 0.05),
        (-d["half"], d["y1"], 0.05),
    ])
    win_l = f.u_poly(n["window"]["outline"])
    win_r = mirrored(win_l)
    # Full continuous upper black mask sheet from mask_bot up to top=3.40
    mask_poly = mask_bot + [(edge, top), (-edge, top)]
    holes = [door_hole, offset(win_l, -0.005), offset(win_r, -0.005)]
    fill(m, "mask", plan, mask_poly, holes, 0.045)

    # Red upper brow band across top edge (y = 3.24..3.42)
    brow_lo = [(u, 3.24) for u in us]
    brow_hi = [(u, 3.42) for u in us]
    m.strip("red", ring(plan, brow_lo, 0.003), ring(plan, brow_hi, 0.003))

    # Side windscreen frames & dark tinted glazing
    for s in BOTH:
        wpoly = win_l if s > 0 else win_r
        frame(m, "frit", plan, wpoly, 0.024, 0.010, -0.003)
        fill(f.glass, "cab_glass", plan, offset(wpoly, -0.024), step=0.055, lift=-0.006)

    # Central gangway door (clean dark tinted glass — NO pigeon emblem!)
    back = -0.008
    leaf = offset(door_hole, -0.008)
    win_d = loop([
        (-d["winW"] / 2, d["winY0"], 0.06),
        (d["winW"] / 2, d["winY0"], 0.06),
        (d["winW"] / 2, d["winY1"], 0.06),
        (-d["winW"] / 2, d["winY1"], 0.06),
    ])
    fill(m, "rubber", plan, door_hole, [offset(win_d, -0.018)], 0.08, -0.016)
    fill(m, "mask", plan, leaf, [offset(win_d, -0.006)], 0.055, back)
    frame(m, "frit", plan, win_d, 0.020, 0.009, back)
    fill(f.glass, "cab_glass", plan, offset(win_d, -0.022), step=0.07, lift=back - 0.005)
    # Neutral dark recessed plate at lower gangway door interior (no bird emblem!)
    fill(m, "rubber", plan, loop([(-0.31, 1.56, 0.03), (0.31, 1.56, 0.03), (0.31, 1.92, 0.03), (-0.31, 1.92, 0.03)]), step=0.06, lift=-0.004)
    # Gangway door handle
    hz, hy = d["handle"]
    a, b = plan.place(plan.u(hz), hy + 0.045, back + 0.01), plan.place(plan.u(hz), hy - 0.045, back + 0.01)
    f.fit.tube("inox", rounded([a, (a[0] + 0.032, a[1], a[2]), (b[0] + 0.032, b[1], b[2]), b], 0.014, 5), 0.008, 10)

    # Upper corner horizontal rectangular bright white LED headlight pods (z = ±0.92 m, y = 3.12 m)
    hl = n["headlight"]
    for s in BOTH:
        hu = plan.u(s * hl["z"])
        head = Batch()
        # Dark recessed bezel frame
        box(m, "frit", plan, hu, hl["y"], hl["w"] + 0.036, hl["h"] + 0.030, -0.012, 0.010, 0.016)
        # Bright multi-LED white reflector bar
        box(head, "head", plan, hu, hl["y"], hl["w"], hl["h"], 0.002, 0.014, 0.012)
        f.glass.box("lamp_glass", *plan.place(hu, hl["y"], 0.016), 0.004, hl["h"] + 0.01, hl["w"] + 0.01, 0.002)
        f.lights.setdefault(s, {})["head"] = head

    # Lower corner silver-bezelled horizontal rectangular tail/marker lamps (on yellow bumper!)
    tl = n["taillight"]
    for s in BOTH:
        tu = plan.u(s * tl["z"])
        tail = Batch()
        # Chrome/silver bezel protruding slightly from yellow bumper
        box(m, "sash", plan, tu, tl["y"], tl["w"] + 0.044, tl["h"] + 0.040, -0.008, 0.018, 0.016)
        box(m, "frit", plan, tu, tl["y"], tl["w"] + 0.012, tl["h"] + 0.012, 0.004, 0.016, 0.010)
        box(tail, "tail", plan, tu, tl["y"], tl["w"], tl["h"], 0.008, 0.020, 0.008)
        f.glass.box("lamp_glass", *plan.place(tu, tl["y"], 0.022), 0.004, tl["h"] + 0.01, tl["w"] + 0.01, 0.002)
        f.lights.setdefault(s, {})["tail"] = tail


def signs(car, f):
    """Upper glass band LED signs: front_type (+Z viewer left) and front_dest (-Z viewer right)."""
    for item in f.n["signs"]:
        b = Batch()
        u = f.plan.u(item["z"])
        c = V(f.plan.place(u, item["y"], 0.006))
        _, _, nx, nz = f.plan.at(u)
        right = V((nz, 0, -nx))
        shape = outline(item["w"], item["h"], item["r"], 6)
        b.face(
            item["material"],
            [c + right * a + UP_V * v for a, v in shape],
            [(a / item["w"] + 0.5, v / item["h"] + 0.5) for a, v in shape],
        )
        b.emit(item["node"])


def hood(car, f):
    """Sloping Elegant Red front roof brow cap blending back to the pale grey roof."""
    n, m, plan = f.n, f.m, f.plan
    rear = n["roofEnd"]
    zs = [1.39 * i / 18 for i in range(19)]
    def front_y(z):
        t = z / 1.39
        return 3.42 - 0.17 * (t ** 3)
    def back_y(z):
        t = z / 1.39
        return 3.66 - 0.26 * (t ** 2.1)
    taus = [0.0, 0.08, 0.20, 0.36, 0.56, 0.78, 1.0]
    rows = []
    for tau in taus:
        row = []
        for z in zs:
            x0 = plan.at(plan.u(z))[0]
            x = x0 - (x0 - rear) * tau
            a = 1.0 - (1.0 - tau) ** 1.9
            y = front_y(z) + (back_y(z) - front_y(z)) * a
            row.append((x, y, z))
        rows.append(row)
    for s in BOTH:
        for a, b in zip(rows, rows[1:]):
            for i in range(len(a) - 1):
                q = [(x, y, s * z) for x, y, z in (a[i], a[i + 1], b[i + 1], b[i])]
                m.face("red", q[::-1] if s > 0 else q)
        # Close back lip
        back = [(rear, y, s * z) for _, y, z in rows[-1]] + [(rear, 3.40, s * 1.39), (rear, 3.40, 0.0)]
        m.face("red", back if s > 0 else back[::-1])
    # Black cylindrical train radio antenna on top of red roof brow
    m.rod("rubber", (8.72, 3.63, 0.0), (8.72, 3.84, 0.0), 0.068, 20)
    m.rod("graphite", (8.72, 3.83, 0.0), (8.72, 3.88, 0.0), 0.078, 20)


def skirt_and_coupler(car, m):
    """Full-width one-piece wrap-around obstacle skirt with central coupler cutout.

    Follows the front nose plan inset under the yellow bumper (y = 0.27..0.965 m),
    tucking 1.5 cm into the bumper underside and wrapping back along the sides so
    no dark structural corner blocks peek out at the front corners.
    """
    plan = Plan(car["nose"]["plan"])
    edge = plan.length
    y_bot, y_top = 0.27, 0.965
    lift_f, lift_b = -0.024, -0.068
    skirt_poly = [(-edge + 0.025, y_bot), (edge - 0.025, y_bot), (edge, y_top), (-edge, y_top)]
    coupler_hole = loop([
        (-0.42, 0.39, 0.03),
        (0.42, 0.39, 0.03),
        (0.42, 0.87, 0.03),
        (-0.42, 0.87, 0.03),
    ])
    fill(m, "skirt", plan, skirt_poly, [coupler_hole], 0.045, lift_f)
    # Recessed walls inside the coupler opening
    reveal(m, "skirt", plan, coupler_hole, lift_f, lift_b)
    # Bottom edge underside return & curved side wings wrapping back toward the front bogie
    bot_f = ring(plan, [(-edge + 0.025 + 2 * (edge - 0.025) * i / 20, y_bot) for i in range(21)], lift_f)
    bot_b = ring(plan, [(-edge + 0.025 + 2 * (edge - 0.025) * i / 20, y_bot) for i in range(21)], lift_b)
    m.strip("skirt", bot_f, bot_b)
    for s in BOTH:
        xf, _, nxf, nzf = plan.at(s * edge)
        zf = s * abs(plan.at(s * edge)[1])
        x_ft, z_ft = xf + nxf * lift_f, zf + nzf * lift_f
        x_fb, z_fb = xf + nxf * lift_b, zf + nzf * lift_b
        xb_edge, _, nxb, nzb = plan.at(s * (edge - 0.025))
        zb_edge = s * abs(plan.at(s * (edge - 0.025))[1])
        x_bt, z_bt = xb_edge + nxb * lift_f, zb_edge + nzb * lift_f
        x_rear = 8.48
        # Outer wrap-around side apron (outward normal ±Z)
        q_out = [(x_ft, y_top, z_ft), (x_bt, y_bot, z_bt), (x_rear, y_bot, z_bt), (x_rear, y_top, z_ft)]
        m.face("skirt", q_out[::-1] if s > 0 else q_out)
        # Front vertical corner closure strip
        q_lip = [(x_fb, y_top, z_fb), (x_ft, y_top, z_ft), (x_bt, y_bot, z_bt), (x_bt - 0.04, y_bot, z_bt)]
        m.face("skirt", q_lip if s > 0 else q_lip[::-1])
    # Recessed light-tight dark coupler pocket walls (never visible on outer corners)
    m.box("graphite", 8.88, 0.63, 0.0, 0.06, 0.54, 0.88)
    for s in BOTH:
        m.box("graphite", 9.00, 0.63, s * 0.435, 0.22, 0.50, 0.02)
    m.box("graphite", 9.00, 0.39, 0.0, 0.22, 0.02, 0.87)
    m.box("graphite", 9.00, 0.87, 0.0, 0.22, 0.02, 0.87)
    # Narrow stainless step bar tucked flush across top of coupler pocket
    m.box("inox", 9.10, 0.905, 0.0, 0.06, 0.020, 0.78, 0.005, 2)
    # Tight-lock coupler + air hoses inside opening
    c = car["nose"]["coupler"]
    cx, cy = c["face"], c["y"]
    m.rod("coupler", (cx - 0.65, cy, 0.0), (cx - 0.14, cy, 0.0), 0.068, 20)
    m.box("coupler", cx - 0.10, cy, 0.0, 0.20, 0.22, 0.24, 0.025, 3)
    for z in (-0.26, 0.26):
        m.tube("rubber", spline([(cx - 0.42, 0.82, z), (cx - 0.28, 0.70, z), (cx - 0.26, 0.54, z * 1.04)], 5), 0.015, 10)
    # Inner floor tie tucked safely narrower than the full-width skirt wings
    m.box("graphite", 8.68, 1.00, 0.0, 0.44, 0.14, 2.34, 0.02)


def wipers_and_number(car, f):
    n, fit, plan = f.n, f.fit, f.plan
    # Twin wipers mounted at lower outer corners of side windscreens
    for s, name in SIDES:
        pz, py = s * 1.12, 2.02
        tz, ty = s * 0.72, 2.60
        base = V(plan.place(plan.u(pz), py, 0.002))
        w = Batch()
        w.rod("rubber", base, plan.place(plan.u(pz), py, 0.036), 0.018, 14)
        w.rod("frit", plan.place(plan.u(pz), py, 0.034), plan.place(plan.u(tz), ty, 0.030), 0.008, 8)
        w.rod("rubber", plan.place(plan.u(tz + s * 0.02), ty - 0.22, 0.022), plan.place(plan.u(tz - s * 0.02), ty + 0.24, 0.022), 0.006, 8)
        w.emit("cab_wiper_" + name, tuple(base))
    # Front 4-digit white car number under left-hand (+Z) windscreen (NO KEIHAN logo on right!)
    num = n["number"]
    u = plan.u(num["z"])
    c = plan.place(u, num["y"], 0.005)
    _, _, nx, nz = plan.at(u)
    fit.plate(c, (nz, 0, -nx), num["w"], num["h"], num["rect"], inset=0, k="decals")


def front(car):
    f = Front(car)
    face(car, f)
    hood(car, f)
    skirt_and_coupler(car, f.m)
    signs(car, f)
    f.m.emit("cab_front_assembly")
    f.glass.emit("cab_windscreen")
    wipers_and_number(car, f)
    f.fit.emit("cab_front_fittings")
    for s, side in SIDES:
        q = f.lights[s]
        q["head"].emit("light_head_" + side)
        q["tail"].emit("light_tail_" + side)


def body_decals(car):
    """Emit body_decals on ordinary and lead cars (car number + car marker, NO commercial logos)."""
    spec = car.get("sideDecals")
    if not spec:
        return
    m = Batch()
    for s, _ in SIDES:
        # Dark car number centered on the yellow lower panel
        m.plate((0.0, 1.44, s * (Z_SKIN + 0.0018)), (s, 0, 0), 0.44, 0.154, spec["numRect"], k="decals")
        # Car number marker beside door
        m.plate((spec["markerX"], 2.38, s * (Z_SKIN + 0.0018)), (s, 0, 0), 0.19, 0.27, spec["carNoRect"], k="decals")
    m.emit("body_decals")


def pocket_windows(car):
    """Build hollow 戸袋窓 (pocket windows) around single-leaf door pockets.

    Outer frit frame + train_glass stay at z >= 1.380; inner alloy trim + train_glass
    stay at z <= 1.290, leaving z in [1.290, 1.380] completely clear for the sliding leaf.
    """
    wins = car.get("pocketWindows")
    if not wins:
        return
    m = Batch()
    for w_spec in wins:
        x0, x1, yc, h = w_spec["x0"], w_spec["x1"], w_spec["y"], w_spec["h"]
        xc, ww = (x0 + x1) / 2, x1 - x0
        y0, y1 = yc - h / 2, yc + h / 2
        fw = 0.026
        for s, _ in SIDES:
            # Outer glazing & frit surround (strictly outside door leaf max z = 1.3525)
            m.box("frit", xc, y0 + fw / 2, s * 1.388, ww, fw, 0.012)
            m.box("frit", xc, y1 - fw / 2, s * 1.388, ww, fw, 0.012)
            m.box("frit", x0 + fw / 2, yc, s * 1.388, fw, h, 0.012)
            m.box("frit", x1 - fw / 2, yc, s * 1.388, fw, h, 0.012)
            q_out = [(x0 + fw, y0 + fw, s * 1.384), (x1 - fw, y0 + fw, s * 1.384), (x1 - fw, y1 - fw, s * 1.384), (x0 + fw, y1 - fw, s * 1.384)]
            m.face("train_glass", q_out if s > 0 else q_out[::-1])
            # Inner lining surround & pocket glass (strictly inside door leaf min z = 1.3120)
            m.box("alloy", xc, y0 + fw / 2, s * 1.272, ww, fw, 0.024)
            m.box("alloy", xc, y1 - fw / 2, s * 1.272, ww, fw, 0.024)
            m.box("alloy", x0 + fw / 2, yc, s * 1.272, fw, h, 0.024)
            m.box("alloy", x1 - fw / 2, yc, s * 1.272, fw, h, 0.024)
            q_in = [(x0 + fw, y0 + fw, s * 1.280), (x1 - fw, y0 + fw, s * 1.280), (x1 - fw, y1 - fw, s * 1.280), (x0 + fw, y1 - fw, s * 1.280)]
            m.face("train_glass", q_in[::-1] if s > 0 else q_in)
    m.emit("pocket_glazing")


def door_top_walls(car):
    """Close exterior red frieze above single-leaf door openings (y in [2.990, 3.390]).

    Starts 2.5 mm above door leaf top (2.9875) so doors sweep cleanly with zero collision,
    while hiding the ivory interior door header from exterior side views.
    """
    d_spec = car.get("doors")
    if not d_spec or not d_spec.get("x"):
        return
    hw = d_spec["leaf"] / 2
    m = Batch()
    for s, _ in SIDES:
        for xd in d_spec["x"]:
            m.box("red", xd, 3.19, s * (Z_SKIN - 0.0025), hw * 2 + 0.006, 0.40, 0.005)
    m.emit("door_frieze_caps")


def build(car):
    with plain():
        door_top_walls(car)
        pocket_windows(car)
        if car.get("nose"):
            front(car)
            desk.build(car)
        if car.get("keihanPanto"):
            panto.build(car)
        if car.get("ddSpec"):
            import dd8800
            dd8800.build(car)
        elif car.get("premiumSpec"):
            import premium8550
            premium8550.build(car)
        else:
            body_decals(car)
