"""JR West 323 series (set LS21): painted weather-steel front, 3-unit teardrop lamps,
4 wipers, twin WAU708B roof HVAC units, circular orange handstraps, car 4 warm lamps,
car 8 lumbar-cushioned dividers, and yaw-damper-free 0.5M bogies.

NO JR logos or Osaka Loop Line trademark rings anywhere.
"""
import bogie_323
import bpy
import cab_desk
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, rounded, sin
from surface import Plan, box, fill, frame, loop, mirrored, offset, ring

UP_V = V(UP)


def _curve(points, n):
    from kit import spline
    p = [(q.x, q.y) for q in spline([(a, b, 0) for a, b in points], 10)]
    run = [0]
    for a, b in zip(p, p[1:]):
        run.append(run[-1] + ((a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2) ** .5)
    out = []
    for i in range(n + 1):
        d = run[-1] * i / n
        j = next((k for k in range(1, len(run)) if run[k] >= d - 1e-9), len(run) - 1)
        t = (d - run[j - 1]) / max(1e-9, run[j] - run[j - 1])
        out.append((p[j - 1][0] + (p[j][0] - p[j - 1][0]) * t, p[j - 1][1] + (p[j][1] - p[j - 1][1]) * t))
    return out


class Front323:
    def __init__(self, car):
        self.n = car["nose"]
        self.plan = Plan(self.n["plan"])
        self.m, self.glass, self.fit = Batch(), Batch(), Batch()
        self.lights = {}


def _lamp_housing(f, s, on):
    """Swept rounded almond/teardrop black housing measured from zoomed crops of LS01/LS02/LS20/LS21.

    Per side:
    - Unit 1 (outboard wedge): prismatic RED tail lens -> light_tail_L / light_tail_R (mat_v3_tail)
    - Unit 2 (middle round pod): 7 circular LEDs (1 center + 6 hex), cool WHITE half of head.png
    - Unit 3 (inner/lower round pod): 7 circular LEDs (1 center + 6 hex), warm AMBER half of head.png
    """
    plan, m = f.plan, f.m
    n = f.n["lamps"]
    u_in, u_out = plan.u(n["zIn"]), plan.u(n["zOut"])
    y_in, y_out = n["yIn"], n["yOut"]
    hh = n["halfH"]
    # Almond / teardrop contour leaning slightly downward towards the center line
    contour = loop([
        (u_in, y_in - hh * .82, .055),
        (u_out, y_out - hh * .96, .085),
        (u_out + .018, y_out + hh * .96, .090),
        (u_in, y_in + hh * .82, .062),
    ], n=8)
    back = -.042
    # Matte black recessed housing
    m.join("lamp_case", ring(plan, on(offset(contour, -.018)), back), ring(plan, on(contour), .004))
    fill(m, "lamp_case", plan, on(offset(contour, -.018)), step=.04, lift=back)
    frame(m, "lamp_case", plan, on(contour), .018, .009, back)

    # Unit 1: outboard prismatic red tail lens (clear gap from middle 7-LED pod!)
    tail_b = Batch()
    u_t0 = u_in + (u_out - u_in) * .665
    t_loop = loop([
        (u_t0, (y_in + y_out) * .5 - hh * .66, .022),
        (u_out - .022, y_out - hh * .68, .048),
        (u_out - .014, y_out + hh * .68, .052),
        (u_t0, (y_in + y_out) * .5 + hh * .66, .022),
    ], n=6)
    fill(tail_b, "tail", plan, on(t_loop), step=.03, lift=-.010)
    tail_b.join("tail", ring(plan, on(t_loop), -.026), ring(plan, on(t_loop), -.010))
    # Subtle vertical prism flutes behind clear cover glass for red tail depth
    for k in range(1, 5):
        uk = u_t0 + (u_out - .020 - u_t0) * (k / 5.0)
        p0 = V(plan.place(s * uk, (y_in + y_out) * .5 - hh * .55, -.007))
        p1 = V(plan.place(s * uk, (y_in + y_out) * .5 + hh * .55, -.007))
        m.rod("lamp_case", p0, p1, .0022, 6)

    # Units 2 & 3: round 7-LED pods (1 center + 6 hexagonal ring), both on mat_v3_head with split UVs
    head_b = Batch()
    pods = [
        (plan.u(n["midPod"][0]), n["midPod"][1], n["midPod"][2], .25),     # middle -> cool white left half
        (plan.u(n["innerPod"][0]), n["innerPod"][1], n["innerPod"][2], .75),  # inner -> warm amber right half
    ]
    for uc, yc, r, uv_u in pods:
        x0, z0, nx, nz = plan.at(s * uc)
        c = V((x0 - nx * .028, yc, z0 - nz * .028))
        axis = (nx, 0, nz)
        # Bright metallic reflector bezel ring
        m.lathe("inox", c, axis, [(0, r), (.016, r), (.018, r - .007), (.006, r - .010)], 28)
        m.lathe("lamp_reflector", c + V(axis) * .003, axis, [(0, r - .009), (.002, r - .009)], 24)
        # 1 center + 6 hex LED dies
        pitch = r * .50
        bead_r = r * .21
        dies = [(0.0, 0.0)] + [(pitch * cos(i * pi / 3), pitch * sin(i * pi / 3)) for i in range(6)]
        right = V((-nz, 0, nx))
        for du, dv in dies:
            p = c + V(axis) * .010 + right * du + UP_V * dv
            start_f = len(head_b.faces)
            head_b.lathe("head", p, axis, [(0, bead_r), (.005, bead_r * .92), (.008, bead_r * .5)], 12)
            # Map every vertex UV into the dedicated half of head.png (white vs warm amber).
            for fi in range(start_f, len(head_b.faces)):
                idx, _ = head_b.attrs[fi]
                head_b.attrs[fi] = (idx, [(uv_u, .5) for _ in head_b.faces[fi]])

    # Clear protective cover glass over the almond lamp housing
    fill(f.glass, "lamp_cover", plan, on(offset(contour, -.010)), step=.035, lift=.007)
    f.lights[s] = {"head": head_b, "tail": tail_b}
    return contour


def _face(car, f):
    """Painted weather-steel front: orange outer frame arch + cheeks, dark slate-grey central mask,
    silver-beige waist band & lower orange/brown curves, central gangway door, two wrap windscreens."""
    n, m, plan = f.n, f.m, f.plan
    edge = plan.length
    foot = n["foot"]
    gw = n["door"]["half"]
    # Outer orange frame wraps from arch crown (y=3.60) down sides to waist (y=1.06)
    outer_sheet = [(-edge, foot), (edge, foot), (edge, 3.60), (-edge, 3.60)]
    mu = plan.u(n["maskHalf"])
    mask_poly = loop([
        (-mu, 1.59, .05), (mu, 1.59, .05),
        (mu, 3.55, .14), (-mu, 3.55, .14),
    ], n=8)
    door_hole = loop([
        (-gw, n["door"]["y0"], .04), (gw, n["door"]["y0"], .04),
        (gw, n["door"]["y1"], .05), (-gw, n["door"]["y1"], .05),
    ], n=6)
    w_holes = []
    for s in BOTH:
        w = n["window"]
        pts = [(plan.u(w["zIn"]), w["y0"], .05), (plan.u(w["zOut"]), w["y0"], .08),
               (plan.u(w["zOut"]), w["y1"], .11), (plan.u(w["zIn"]), w["y1"], .06)]
        wp = loop(pts, n=8)
        w_holes.append(wp if s > 0 else mirrored(wp))

    # Build almond lamp cutout loops so recessed lamp pods sit genuinely behind the nose stripes!
    ln = n["lamps"]
    u_in, u_out = plan.u(ln["zIn"]), plan.u(ln["zOut"])
    y_in, y_out, hh = ln["yIn"], ln["yOut"], ln["halfH"]
    lamp_base = loop([
        (u_in, y_in - hh * .82, .055),
        (u_out, y_out - hh * .96, .085),
        (u_out + .018, y_out + hh * .96, .090),
        (u_in, y_in + hh * .82, .062),
    ], n=8)
    lamp_holes = [offset(lamp_base, -.004), mirrored(offset(lamp_base, -.004))]

    # Orange outer surround frame (punched for central mask, gangway door, and almond lamps)
    fill(m, "front_orange", plan, outer_sheet, [mask_poly, door_hole, *lamp_holes], step=.07, lift=0.0)
    # Central dark grey mask plate (cutouts for gangway door, windscreens, AND almond lamps!)
    fill(m, "front_mask", plan, mask_poly, [door_hole, *w_holes, *lamp_holes], step=.06, lift=.003)

    # Lower horizontal livery bands across the front cheeks (clipped tightly to almond lamp holes)
    bands = [
        ("front_orange", 1.544, 1.593, .005),
        ("front_silver", 1.348, 1.544, .0045),
        ("front_brown", 1.313, 1.348, .0055),
        ("front_orange", 1.268, 1.313, .005),
        ("front_silver", foot, 1.268, .004),
    ]
    for mat, y0, y1, dz in bands:
        if y1 > n["door"]["y0"] and y0 < n["door"]["y1"]:
            for s in BOTH:
                p = [(gw, y0), (edge, y0), (edge, y1), (gw, y1)]
                lh = lamp_base if s > 0 else mirrored(lamp_base)
                poly = p if s > 0 else mirrored(p)
                if y1 > 1.40 and y0 < 1.74:
                    # Clip strictly outside the almond contour using exact cheek cutouts
                    inner_p = [(gw, y0), (u_in, y0), (u_in, y1), (gw, y1)]
                    outer_p = [(u_out + .018, y0), (edge, y0), (edge, y1), (u_out + .018, y1)]
                    fill(m, mat, plan, inner_p if s > 0 else mirrored(inner_p), step=.06, lift=dz)
                    fill(m, mat, plan, outer_p if s > 0 else mirrored(outer_p), step=.06, lift=dz)
                    # Continuous band strip beneath the lamp opening up to its lower curve
                    if y0 < 1.41:
                        low_p = [(u_in, y0), (u_out + .018, y0), (u_out + .018, min(y1, 1.405)), (u_in, min(y1, 1.405))]
                        fill(m, mat, plan, low_p if s > 0 else mirrored(low_p), step=.06, lift=dz)
                else:
                    fill(m, mat, plan, poly, step=.08, lift=dz)
        else:
            fill(m, mat, plan, [(-edge, y0), (edge, y0), (edge, y1), (-edge, y1)], step=.08, lift=dz)

    # Windscreen bezels & glazing
    for s, wp in zip(BOTH, w_holes):
        frame(m, "rubber", plan, wp, .024, .012, -.004)
        fill(f.glass, "cab_glass", plan, offset(wp, -.018), step=.06, lift=-.005)
        m.join("rubber", ring(plan, offset(wp, -.020), -.012), ring(plan, offset(wp, -.016), .002))

    # Swept almond lamps cut/mounted on both lower cheeks over the stripe zone
    for s in BOTH:
        on = (lambda pts, s=s: pts if s > 0 else mirrored(pts))
        _lamp_housing(f, s, on)

    # Central gangway door (no Osaka Loop trademark ring-dot logo!)
    _gangway_door(f, door_hole, n["door"])

    # Orange cheeks sweep slightly upward at rear edge to meet the side wall neatly
    for s in BOTH:
        x_end, z_end, _, _ = plan.at(s * edge)
        m.box("front_orange", x_end - .01, (1.59 + 3.60) / 2, z_end - s * .005, .03, 3.60 - 1.59, .012)


def _gangway_door(f, opening, d):
    m, plan, fit = f.m, f.plan, f.fit
    back = -.012
    leaf = offset(opening, -.008)
    win = loop([
        (-d["winW"] / 2, d["winY0"], .06),
        (d["winW"] / 2, d["winY0"], .06),
        (d["winW"] / 2, d["winY1"], .06),
        (-d["winW"] / 2, d["winY1"], .06),
    ], n=6)
    fill(m, "rubber", plan, opening, [offset(win, -.02)], .08, -.020)
    fill(m, "front_mask", plan, leaf, [offset(win, -.006)], .06, back)
    # Matching horizontal waist bands across the gangway door lower panel (continuous with cheeks)
    for mat, y0, y1, dl in (
        ("front_orange", 1.544, 1.593, .005),
        ("front_silver", 1.348, 1.544, .0045),
        ("front_brown", 1.313, 1.348, .0055),
        ("front_orange", 1.268, 1.313, .005),
        ("front_silver", d["y0"] + .006, 1.268, .004),
    ):
        fill(m, mat, plan, [(-d["half"] + .008, y0), (d["half"] - .008, y0), (d["half"] - .008, y1), (-d["half"] + .008, y1)], step=.07, lift=back + dl)
    frame(m, "rubber", plan, win, .022, .009, back - .002)
    fill(f.glass, "cab_glass", plan, offset(win, -.020), step=.06, lift=back - .006)
    # Silver handle on viewer's left (+Z) edge near waist
    hz, hy = d["half"] - .08, 1.80
    box(fit, "inox", plan, hz, hy, .024, .14, back, back + .012, .006)
    # Projecting steel step plate below door seal
    xp = plan.at(0)[0]
    fit.box("inox", xp + .03, d["y0"] - .01, 0, .10, .024, 2 * d["half"] - .04, .005)


def _hood(car, f):
    """Silver-grey fairing curving from body roof end (x=9.40) to the front orange arch top (y=3.60..3.68)."""
    plan, m = f.plan, f.m
    rear = f.n["roofEnd"]
    zs = [1.469 * i / 18 for i in range(-18, 19)]
    front_row = []
    rear_row = []
    mid_row = []
    for z in zs:
        u = plan.u(z)
        xf, zf, _, _ = plan.at(u)
        t = abs(z) / 1.469
        # Front top arch height: gentle rounded brow showing silver hood fairing clearly from straight-on
        yf = 3.58 - .20 * (t ** 2.2)
        yr = 3.635 - .25 * (t ** 2.1)
        front_row.append((xf, yf, zf))
        mid_row.append(((xf + rear) / 2 + .045 * (1 - t * t), (yf + yr) / 2 + .085 * (1 - t * t), zf))
        rear_row.append((rear, yr, zf))
    m.strip("front_silver", front_row, mid_row)
    m.strip("front_silver", mid_row, rear_row)
    # Close upper cheek underside lip
    m.strip("front_mask", [(x - .02, y - .015, z) for x, y, z in front_row], front_row)


def _signs(f):
    """Front type sign (above gangway door, center) + destination sign (right windscreen, driver's side -Z)."""
    plan = f.plan
    for key, node_name, mat in (
        ("typeSign", "sign_type_front", "front_type"),
        ("destSign", "sign_dest_front", "destination"),
    ):
        d = f.n[key]
        b = Batch()
        u = plan.u(d["z"])
        x, z, nx, nz = plan.at(u)
        right = V((nz, 0, -nx))  # viewer's right when facing the nose
        c = V((x + nx * d.get("lift", .007), d["y"], z + nz * d.get("lift", .007)))
        # Oriented dark recessed bezel backing parallel to the nose curve
        nrm = V((nx, 0, nz))
        b.panel("sign_case", c + nrm * .002, right, UP_V, d["w"] + .04, d["h"] + .04)
        b.panel(mat, c + nrm * .007, right, UP_V, d["w"], d["h"])
        b.emit(node_name)


def _wipers(f):
    """All 4 measured wipers on front_ls01.jpg:
    - left (+Z, assistant): twin-arm pantograph
    - center (gangway door top-left +Z): compact single-arm
    - right_aux (-Z, driver inner): single-arm backup
    - right (-Z, driver outer): twin-arm pantograph
    """
    plan = f.plan
    for item in f.n["wipers"]:
        w = Batch()
        pz, py = item["pivot"]
        tz, ty = item["tip"]
        def pt(z, y, lift):
            return V(plan.place(plan.u(z), y, lift))
        base = pt(pz, py, .004)
        top_p = pt(pz, py, .042)
        tip = pt(tz, ty, .036)
        w.rod("rubber", base, top_p, .018, 16)
        w.rod("frit", top_p, tip, .008, 10)
        if item.get("twin"):
            p2 = pt(pz + item["twin"], py - .005, .038)
            w.rod("frit", p2, tip, .006, 8)
        bl = item["blade"]
        a = pt(tz + bl[0] * .5, ty - bl[1] * .5, .026)
        b = pt(tz - bl[0] * .5, ty + bl[1] * .5, .026)
        w.rod("rubber", a, b, .009, 10)
        w.box("cast", tip.x, tip.y, tip.z, .016, .022, .022, .004)
        w.emit("cab_wiper_" + item["name"], tuple(base))


def _skirt_and_coupler(f):
    """Warm silver-beige apron/skirt (y=0.11..1.01), coupler cutout notch, bolted hatches, Shibata tight-lock coupler."""
    k, m = f.n["skirt"], f.m
    x0, y0, y1 = k["x"], k["y0"], k["y1"]
    hw, nhw, ny = k["halfW"], k["notchHalfW"], k["notchTop"]
    # Front skirt with central rounded cutout notch for tight-lock coupler
    def apron_x(z):
        return x0 - k["sweep"] * (abs(z) ** 2.2)

    for s in BOTH:
        # Outer full-height skirt panels flanking the coupler notch
        zs_out = [nhw + (hw - nhw) * i / 8 for i in range(9)]
        for a, b in ((y0, y1),):
            r0 = [(apron_x(z), a, s * z) for z in zs_out]
            r1 = [(apron_x(z), b, s * z) for z in zs_out]
            r0b = [(p[0] - .025, p[1], p[2]) for p in r0]
            r1b = [(p[0] - .025, p[1], p[2]) for p in r1]
            m.strip("front_silver", *((r0, r1) if s < 0 else (r1, r0)))
            m.strip("graphite", *((r1b, r0b) if s < 0 else (r0b, r1b)))
        # Side return wing curving back towards the front bogie/crew step
        xe = apron_x(hw)
        wing = [(xe - d, y) for d, y in ((0, y0), (.52, y0 + .08), (.60, y1), (0, y1))]
        m.solid("front_silver", *[[(x, y, s * (hw - t)) for x, y in wing] for t in ((0, .025) if s > 0 else (.025, 0))])
        # Lower chin edge bar under coupler notch
        zs_mid = [nhw * i / 6 for i in range(7)]
        if ny < y1:
            r0 = [(apron_x(z), y0, s * z) for z in zs_mid]
            r1 = [(apron_x(z), y0 + .16, s * z) for z in zs_mid]
            m.strip("front_silver", *((r0, r1) if s < 0 else (r1, r0)))
        # Flush recessed inspection hatch outline (no protruding thick slab)
        hz = (nhw + hw) * .52
        m.box("seam", apron_x(hz) + .001, (y0 + y1) * .5, s * hz, .003, .44, .32, .001)
        m.box("front_silver", apron_x(hz) + .002, (y0 + y1) * .5, s * hz, .003, .42, .30, .001)
    # Recessed dark shelf behind bumper/coupler notch
    m.box("graphite", x0 - .22, .72, 0, .08, .54, 2 * nhw + .10, .01)
    # Horizontal bumper shelf ledge connecting nose sheet to skirt
    m.box("front_silver", x0 - .14, 1.035, 0, .28, .055, 2.74, .012)
    # White set numeral "21" on lower center apron below coupler
    m.plate((x0 + .012, .24, 0), (0, 0, -1), .20, .13, [1024, 576, 384, 256], k="decals")
    # Twin vertical spring-box dampers and brake hoses flanking coupler
    for s in BOTH:
        m.box("cast", x0 - .14, .78, s * .42, .12, .32, .10, .01)
        m.tube("rubber", [(x0 - .08, .88, s * .30), (x0 - .02, .64, s * .32), (x0 - .06, .48, s * .24)], .016, 8)
        m.box("cast", x0 - .06, .47, s * .24, .04, .04, .04, .006)

    # Tight-lock Shibata coupler (face at +10.00 m, y = 0.77 m) + lower electrical coupler box
    c = f.n["coupler"]
    cx, cy = c["face"], c["y"]
    m.rod("cast", (cx - .65, cy, 0), (cx - .14, cy, 0), .080, 24)
    m.box("graphite", cx - .12, cy, 0, .20, .28, .26, .03, 4)
    m.box("cast", cx - .15, cy - .22, 0, .18, .12, .24, .02, 3)
    for dz in (-.07, 0.0, .07):
        m.rod("alloy", (cx - .06, cy - .22, dz), (cx - .04, cy - .22, dz), .012, 10)
    face = [(-.14, .16), (-.10, .19), (.10, .19), (.14, .16), (.14, -.16), (-.14, -.16)]
    m.solid("rusty", *[[(u, cy + b, a) for a, b in face] for u in (cx - .036, cx - .006)])
    m.lathe("cast", (cx - .012, cy, .055), (1, 0, 0), [(0, .072), (.016, .064), (.032, .038), (.004, .024)], 28)
    m.lathe("rubber", (cx - .006, cy, -.068), (1, 0, 0), [(0, .048), (.002, .048)], 24)


def _windscreen_decals(f):
    """LS21 sticker on left windscreen (+Z), car number WITHOUT JR logo on right windscreen (-Z)."""
    plan, m = f.plan, f.fit
    for d in f.n.get("decals", []):
        u = plan.u(d["z"])
        x, z, nx, nz = plan.at(u)
        m.plate((x + nx * .004, d["y"], z + nz * .004), (nz, 0, -nx), d["w"], d["h"], d["rect"], k="decals")


def _build_front(car):
    f = Front323(car)
    _face(car, f)
    _hood(car, f)
    _signs(f)
    _wipers(f)
    _skirt_and_coupler(f)
    _windscreen_decals(f)
    f.m.emit("cab_front_assembly")
    f.glass.emit("cab_windscreen")
    f.fit.emit("cab_front_fittings")
    for s, side in SIDES:
        f.lights[s]["head"].emit("light_head_" + side)
        f.lights[s]["tail"].emit("light_tail_" + side)


def _wau708b(node, cx):
    """WAU708B roof HVAC unit (2 per car on JR West 323): smooth white-grey FRP vault with side slot louvers."""
    m = Batch()
    half_l, half_w, base, top = 2.05, .92, 3.55, 3.96
    n = 18

    def sec(w, high, k=2.8):
        out = []
        for i in range(n + 1):
            t = pi * i / n
            c, q = cos(t), sin(t)
            out.append((base + (high - base) * abs(q) ** (2 / k), -w * (abs(c) ** (2 / k)) * (1 if c > 0 else -1)))
        return [(base - .05, -w), *out, (base - .05, w)]

    rows = [
        [(cx - half_l, y, z) for y, z in sec(half_w * .88, base + (top - base) * .72, 2.4)],
        [(cx - half_l + .24, y, z) for y, z in sec(half_w, top, 2.9)],
        [(cx + half_l - .24, y, z) for y, z in sec(half_w, top, 2.9)],
        [(cx + half_l, y, z) for y, z in sec(half_w * .88, base + (top - base) * .72, 2.4)],
    ]
    for a, b in zip(rows, rows[1:]):
        m.strip("hvac", a, b)
    m.face("hvac", rows[0][::-1])
    m.face("hvac", rows[-1])
    # Two grey side louver grille bays per side
    for s in BOTH:
        for dx in (-.95, .95):
            u = cx + dx
            m.box("alloy", u, base + .18, s * (half_w + .004), 1.35, .24, .010, .003)
            for row in range(4):
                for col in range(7):
                    m.box("rubber", u + (col - 3) * .17, base + .10 + row * .05, s * (half_w + .009), .12, .024, .004, .001)
    # Top exhaust fan grilles
    for dx in (-1.05, 1.05):
        m.rod("graphite", (cx + dx, top + .001, 0), (cx + dx, top + .008, 0), .34, 32)
        for i in range(9):
            dz = (i - 4) * .065
            hl = max(.04, (.34 ** 2 - dz * dz) ** .5)
            m.box("hvac", cx + dx, top + .011, dz, 2 * hl, .006, .012)
    m.emit(node, (cx, base, 0))


def _door_header_stripes(car):
    """Signature 19-bar vertical red/orange/yellow stripe decal above every passenger door (y=3.16..3.37)."""
    m = Batch()
    for s in BOTH:
        for x in car["doors"]["x"]:
            m.plate((x, 3.265, s * 1.4712), (s, 0, 0), 1.42, .21, [0, 0, 1024, 160], k="labels")
    m.emit("door_header_stripes")


def _round_handstraps(car):
    """Circular orange handstraps (verified on interior_m322_2.jpg — NOT triangular!) along aisle and cross-bars."""
    m = Batch()
    for item in car.get("roundStraps", []):
        a, b, z, y, count = item["from"], item["to"], item["z"], item["y"], item["count"]
        drop = item.get("drop", .21)
        belt_mat = item.get("belt", "strap_belt")
        ring_mat = item.get("ring", "strap_orange")
        for s in ((-1, 1) if item.get("side") is None else ((-1,) if item["side"] == "L" else (1,))):
            m.rod("inox", (a, y, s * z), (b, y, s * z), .015, 14)
            for i in range(max(2, round((b - a) / 1.4)) + 1):
                u = a + .04 + (b - a - .08) * i / max(2, round((b - a) / 1.4))
                m.tube("inox", rounded([(u, y, s * z), (u, y + .16, s * z), (u, 3.31, s * (z + .04))], .04, 4), .010, 8)
            for i in range(count):
                u = a + (b - a) * (i + .5) / count
                h = y - drop
                m.box(belt_mat, u, (y + h) / 2, s * z, .026, drop, .006, .002)
                m.box("rubber", u, y, s * z, .032, .040, .040, .010, 2)
                # Smooth circular orange ring
                r = .062
                pts = [(u + r * cos(k * pi / 14), h - r + r * sin(k * pi / 14), s * z) for k in range(29)]
                m.tube(ring_mat, pts, .0105, 12)
    for item in car.get("roundCrossStraps", []):
        x, y, half, count = item["x"], item["y"], item["half"], item["count"]
        belt_mat = item.get("belt", "strap_belt")
        m.rod("inox", (x, y, -half), (x, y, half), .013, 12)
        for s in BOTH:
            m.tube("inox", rounded([(x, y, s * half), (x, y + .12, s * half), (x, 3.27, s * (half - .04))], .04, 4), .010, 8)
        for i in range(count):
            z = -half + 2 * half * (i + .5) / count
            h = y - .19
            m.box(belt_mat, x, (y + h) / 2, z, .006, .19, .026, .002)
            r = .060
            pts = [(x, h - r + r * sin(k * pi / 14), z + r * cos(k * pi / 14)) for k in range(29)]
            m.tube("strap_orange", pts, .0105, 12)
    if m.faces:
        m.emit("tsurikawa")


def _car8_lumbar_pads(car):
    """Car 8 (lead-rear) standing-bay white dividers carry 2 horizontal rounded capsule lumbar cushions
    mounted strictly inside the door-facing surface of the full-height white divider."""
    if not car.get("lumbarPads"):
        return
    m = Batch()
    for x, d in car["lumbarPads"]:
        for s in BOTH:
            for y in (1.74, 2.00):
                # Capsule (stadium profile): width 0.30 m (z=1.00..1.30 inside divider edge), height 0.11 m
                z0, z1, r = 1.055, 1.245, .055
                m.box("lumbar_green", x + d * .036, y, s * ((z0 + z1) / 2), .046, r * 2, z1 - z0, .016, 4)
                for ze in (z0, z1):
                    m.rod("lumbar_green", (x + d * .013, y, s * ze), (x + d * .059, y, s * ze), r, 20)
    m.emit("saloon_lumbar_pads")


def _roof_hv_details(car):
    """Add mounting pad under isolated roof insulators, HV bus cable runs between arrester/box/insulator/panto,
    and link the panto_single damper piston tip cleanly up to the lower arm."""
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
        # Connect damper piston tip (common/roof.py puts it at (px+0.84, y+0.16/-, -0.05)) to lower arm
        tip_y = y_frame + (.045 if folded else .16)
        tip_x = px + .84
        t = (tip_x - px) / max(1e-6, kx - px)
        arm_y = (y_frame + .04) + t * (ky - (y_frame + .04))
        m.rod("cast", (sgn * tip_x, tip_y, sgn * (-.05)), (sgn * tip_x, arm_y, 0.0), .020, 12)
        m.rod("cast", (sgn * tip_x, arm_y, -.045), (sgn * tip_x, arm_y, .045), .028, 12)
        # Base pad under the isolated end insulator + HV cable tying arrester -> panto frame -> insulator
        # Note: spec.json places arrester (z=0.48) and insulator (z=0.55) at +Z on all cars.
        ix, iz = sgn * 8.55, .55
        iy = camber(car, .55)
        m.box("cast", ix, iy + .008, iz, .20, .032, .20, .008, 2)
        ax, az = sgn * 5.75, .48
        ay = camber(car, .48)
        m.rod("cast", (ax, ay + .44, az), (ax, ay + .48, az), .030, 12)
        m.tube("rubber", [
            (ax, ay + .46, az),
            (sgn * 6.02, ay + .34, .50),
            (sgn * 6.32, y_frame, .52),
        ], .014, 8)
        m.tube("rubber", [
            (sgn * 8.08, y_frame, .52),
            (sgn * 8.32, iy + .18, .535),
            (ix, iy + .14, iz),
        ], .014, 8)
    m.emit("roof_hv_details")


def _apply_car4_warm_lamps(car):
    """Car 4 (women-only) uses warmer interior LED lighting."""
    if car.get("warmLamp") and "mat_v3_lamp" in bpy.data.materials:
        mat = bpy.data.materials["mat_v3_lamp"]
        bs = mat.node_tree.nodes.get("Principled BSDF").inputs
        bs["Base Color"].default_value = (1.0, .86, .66, 1.0)
        bs["Emission Color"].default_value = (1.0, .80, .54, 1.0)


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
