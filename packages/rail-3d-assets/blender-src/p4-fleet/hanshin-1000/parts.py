"""Hanshin 1000 series (6-car basic formation, flagship set 1202F).

Default livery: Re Vermilion (2025 livery, glossy crimson-vermilion full cab collar + doors + headers).
Switchable livery: set env HANSHIN_LIVERY=orange (Vivace Orange brow/apron/doors/headers, bare stainless cab collar).

Measured from RailFile.jp 1211F east/west 60.0 px/m side elevations and Wikimedia Commons photos
(1202F, 1205F, 1608, 1212, 1256, 1254, Tsuruhashi tail, Kintetsu-Nara side LED, cab, saloon).
NO Hanshin corporate logos, HANSHIN wordmarks, heart badges, SDGs wraps, or Tigers plaques are reproduced.
"""
import os

import bogie_ss171
import bpy
import cab_desk
from kit import BOTH, SIDES, UP, Batch, V, cos, outline, pi, plain, rounded, sin
from roof import camber
from surface import Plan, box, fill, frame, loop, mirrored, offset, ring

UP_V = V(UP)
HALF_W = 1.375  # 2.750 m published body width


def _livery(car):
    return os.environ.get("HANSHIN_LIVERY", car.get("livery", "vermilion")).strip().lower()


def _apply_livery_override(car):
    """Switch accent_paint and cab_collar materials cleanly when HANSHIN_LIVERY=orange."""
    liv = _livery(car)
    if liv != "orange":
        return
    # Vivace Orange: warm golden orange on brow, apron strips, doors, and above-door headers.
    if "mat_v3_accent_paint" in bpy.data.materials:
        mat = bpy.data.materials["mat_v3_accent_paint"]
        bs = mat.node_tree.nodes.get("Principled BSDF").inputs
        # sRGB #de6e24 -> linear
        c = [((v / 255 + 0.055) / 1.055) ** 2.4 for v in bytes.fromhex("de6e24")]
        bs["Base Color"].default_value = (*c, 1.0)
        bs["Metallic"].default_value = 0.08
        bs["Roughness"].default_value = 0.28
        bs["Coat Weight"].default_value = 0.92
        bs["Coat Roughness"].default_value = 0.06
    # On Vivace Orange trains, outer cab pillars, cab side cheeks, and crew door are bare satin stainless!
    if "mat_v3_cab_collar" in bpy.data.materials:
        mat = bpy.data.materials["mat_v3_cab_collar"]
        bs = mat.node_tree.nodes.get("Principled BSDF").inputs
        c = [((v / 255 + 0.055) / 1.055) ** 2.4 for v in bytes.fromhex("9aa0a6")]
        bs["Base Color"].default_value = (*c, 1.0)
        bs["Metallic"].default_value = 0.86
        bs["Roughness"].default_value = 0.36
        bs["Coat Weight"].default_value = 0.0


def _roof_y(car, z):
    """Exact cross-section height of body_shell roof after inset (3.49 eave -> 3.67 crown)."""
    az = abs(z)
    if az <= 1.12:
        return 3.67 - 0.03 * (az / 1.12) ** 2
    pts = ((1.12, 3.64), (1.22, 3.63), (1.305, 3.60), (1.355, 3.55), (1.375, 3.49))
    for (z0, y0), (z1, y1) in zip(pts, pts[1:]):
        if az <= z1:
            return y0 + (y1 - y0) * (az - z0) / (z1 - z0)
    return 3.49


def _brow_top_y(z, top_brow):
    """Arched forehead brow height matching body roof cross-section (3.49 eave -> crown)."""
    az = abs(z)
    if az <= 1.12:
        return top_brow - 0.03 * (az / 1.12) ** 2
    pts = ((1.12, top_brow - 0.03), (1.22, 3.63), (1.305, 3.60), (1.355, 3.55), (1.375, 3.49))
    for (z0, y0), (z1, y1) in zip(pts, pts[1:]):
        if az <= z1:
            return y0 + (y1 - y0) * (az - z0) / (z1 - z0)
    return 3.49


def _build_front(car):
    n = car["nose"]
    plan = Plan(n["plan"])
    m, glass, fit = Batch(), Batch(), Batch()
    edge = plan.length
    foot = n["foot"]
    top_brow = n["browTop"]
    split_y = n["browSplitY"]
    apron_top = n["apronTop"]
    gw = n["door"]["half"]
    # Outer vertical cab pillars use cab_collar (Re Vermilion = red, Vivace Orange = satin stainless).
    pillar_u = plan.u(n["maskHalf"])

    door_hole = loop([
        (-gw, n["door"]["y0"], 0.03),
        (gw, n["door"]["y0"], 0.03),
        (gw, n["door"]["y1"], 0.04),
        (-gw, n["door"]["y1"], 0.04),
    ], n=6)

    # Central forehead headlight recessed pill bezel (2 circular LED pods side-by-side)
    hl = n["headlight"]
    hl_hole = loop([
        (-hl["w"] / 2, hl["y"] - hl["h"] / 2, hl["r"]),
        (hl["w"] / 2, hl["y"] - hl["h"] / 2, hl["r"]),
        (hl["w"] / 2, hl["y"] + hl["h"] / 2, hl["r"]),
        (-hl["w"] / 2, hl["y"] + hl["h"] / 2, hl["r"]),
    ], n=8)

    # Lower 7-cell passing/marker & tail light pill bar holes
    ln = n["lamps"]
    u_li, u_lo = plan.u(ln["zIn"]), plan.u(ln["zOut"])
    lamp_base = loop([
        (u_li, ln["y"] - ln["h"] / 2, ln["r"]),
        (u_lo, ln["y"] - ln["h"] / 2, ln["r"]),
        (u_lo, ln["y"] + ln["h"] / 2, ln["r"]),
        (u_li, ln["y"] + ln["h"] / 2, ln["r"]),
    ], n=6)
    lamp_holes = [lamp_base, mirrored(lamp_base)]

    # Left & right tall flush windscreen glass units (arched outer top corners matching Hanshin 1000)
    w_holes = []
    for s in BOTH:
        w = n["window"]
        wp = loop([
            (plan.u(w["zIn"]), w["y0"], 0.045),
            (plan.u(w["zOut"]), w["y0"], 0.065),
            (plan.u(w["zOut"]), w["y1"], 0.24),
            (plan.u(w["zIn"]), w["y1"], 0.055),
        ], n=10)
        w_holes.append(wp if s > 0 else mirrored(wp))

    # 1) Curved forehead brow:
    # - Re Vermilion: full-width red brow seamlessly joining red outer pillars.
    # - Vivace Orange: trapezoidal orange brow framed by bare stainless outer corners (per or_1212_front / or_1608_front)!
    brow_us = [edge * i / 18 for i in range(-18, 19)]
    if _livery(car) == "orange":
        u_top_in = plan.u(0.76)
        u_bot_in = plan.u(1.06)
        trapezoid = [(-u_bot_in, split_y), (u_bot_in, split_y)] + [
            (u, _brow_top_y(plan.at(u)[1], top_brow))
            for u in [u_top_in * i / 10 for i in range(10, -11, -1)]
        ]
        fill(m, "accent_paint", plan, trapezoid, [hl_hole], step=0.05, lift=0.001)
        for s in BOTH:
            wing = [
                (u_bot_in, split_y),
                (edge, split_y),
                (edge, _brow_top_y(plan.at(edge)[1], top_brow)),
                (u_top_in, _brow_top_y(plan.at(u_top_in)[1], top_brow)),
            ]
            fill(m, "cab_collar", plan, wing if s > 0 else mirrored(wing), step=0.05, lift=0.001)
    else:
        brow_poly = [(-edge, split_y), (edge, split_y)] + [
            (u, _brow_top_y(plan.at(u)[1], top_brow)) for u in reversed(brow_us)
        ]
        fill(m, "accent_paint", plan, brow_poly, [hl_hole], step=0.05, lift=0.001)

    # 2) Outer vertical cab corner pillars (cab_collar: red in Re Vermilion, satin stainless in Vivace Orange!)
    for s in BOTH:
        side_p = [(pillar_u, apron_top), (edge, apron_top), (edge, split_y), (pillar_u, split_y)]
        fill(m, "cab_collar", plan, side_p if s > 0 else mirrored(side_p), step=0.05, lift=0.0)
        # Wrap vertical rear edge slightly inward to seal cleanly against the side wall collar at x=9.09
        xe, ze, _, _ = plan.at(s * edge)
        m.box("cab_collar", xe - 0.015, (apron_top + split_y) / 2, ze - s * 0.005, 0.03, split_y - apron_top, 0.010)

    # 3) Glossy black windscreen mask spanning between outer pillars (punched for door, windscreens, lamps)
    mask_poly = [(-pillar_u, apron_top), (pillar_u, apron_top), (pillar_u, split_y), (-pillar_u, split_y)]
    fill(m, "front_mask", plan, mask_poly, [door_hole, *w_holes, *lamp_holes], step=0.05, lift=0.002)

    # 4) Lower bumper apron strips flanking the wide bare-stainless gangway surround (re_1205 / or_1212_front)
    side_wrap_mat = "cab_collar" if _livery(car) == "orange" else "accent_paint"
    ap_mat_outer = "cab_collar" if _livery(car) == "orange" else "accent_paint"
    # Center directly below gangway door stays bare satin stainless continuation of surround
    fill(m, "dull", plan, [(-gw, foot), (gw, foot), (gw, apron_top), (-gw, apron_top)], step=0.05, lift=0.002)
    for s in BOTH:
        ap_in = [(gw, foot), (pillar_u, foot), (pillar_u, apron_top), (gw, apron_top)]
        fill(m, "accent_paint", plan, ap_in if s > 0 else mirrored(ap_in), step=0.05, lift=0.002)
        ap_side = [(pillar_u, foot), (edge, foot), (edge, apron_top), (pillar_u, apron_top)]
        fill(m, ap_mat_outer, plan, ap_side if s > 0 else mirrored(ap_side), step=0.05, lift=0.002)
        xe, ze, _, _ = plan.at(s * edge)
        m.box(side_wrap_mat, xe - 0.015, (foot + apron_top) / 2, ze - s * 0.005, 0.03, apron_top - foot, 0.010)
    # Close bottom lip under front mask
    us = [plan.length * i / 36 for i in range(-36, 37)]
    m.strip(ap_mat_outer, ring(plan, [(u, foot) for u in us], 0.002), ring(plan, [(u, foot) for u in us], -0.055))

    # 5) Windscreen glazing + flush black frit dividers separating upper LED bays from clear lower panes
    for s, wp in zip(BOTH, w_holes):
        frame(m, "rubber", plan, wp, 0.018, 0.007, -0.004)
        fill(glass, "cab_glass", plan, offset(wp, -0.014), step=0.05, lift=-0.004)
        m.join("rubber", ring(plan, offset(wp, -0.016), -0.010), ring(plan, offset(wp, -0.012), 0.001))
        # Upper black frit surround band around the LED signs (y = 2.84..3.22)
        w = n["window"]
        bar = [(plan.u(w["zIn"]) + 0.01, 2.845), (plan.u(w["zOut"]) - 0.01, 2.845), (plan.u(w["zOut"]) - 0.01, 2.875), (plan.u(w["zIn"]) + 0.01, 2.875)]
        fill(m, "lamp_case", plan, bar if s > 0 else mirrored(bar), step=0.06, lift=-0.002)

    # 6) Central bare-metallic-framed gangway door
    _gangway_door(m, glass, fit, plan, door_hole, n["door"])

    # 7) Roof brow fairing curving seamlessly from arched front brow into exact body roof profile (3.49 eave -> 3.67 crown)
    rear = n["roofEnd"]
    zs = [HALF_W * i / 20 for i in range(-20, 21)]
    front_row, mid_row, rear_row = [], [], []
    for z in zs:
        t = abs(z) / HALF_W
        xf, zf, _, _ = plan.at(plan.u(z))
        yf = _brow_top_y(zf, top_brow)
        yr = _roof_y(car, zf)
        front_row.append((xf, yf, zf))
        mid_row.append(((xf + rear) / 2 + 0.03 * (1 - t * t), (yf + yr) / 2 + 0.02 * (1 - t * t), zf))
        rear_row.append((rear, yr, zf))
    fairing_mat = "cab_collar" if _livery(car) == "orange" else "accent_paint"
    m.strip(fairing_mat, mid_row, front_row)
    m.strip(fairing_mat, rear_row, mid_row)
    # Close seam undersides cleanly (front edge lip facing +X/-Y)
    m.strip("front_mask", front_row, [(x - 0.02, y - 0.012, z) for x, y, z in front_row])

    # 8) Top forehead pill headlight bezel (2 circular LED pods side-by-side)
    lights = {}
    back_hl = -0.040
    m.join("lamp_case", ring(plan, offset(hl_hole, -0.014), back_hl), ring(plan, hl_hole, 0.004))
    fill(m, "lamp_case", plan, offset(hl_hole, -0.014), step=0.03, lift=back_hl)
    frame(m, "lamp_case", plan, hl_hole, 0.014, 0.008, back_hl)
    fill(glass, "lamp_cover", plan, offset(hl_hole, -0.006), step=0.03, lift=0.007)
    for s in BOTH:
        pod_u = plan.u(hl["podZ"]) * s
        x0, z0, nx, nz = plan.at(pod_u)
        c = V((x0 - nx * 0.032, hl["y"], z0 - nz * 0.032))
        axis = (nx, 0, nz)
        pr = hl["podR"]
        m.lathe("lamp_case", c, axis, [(0, pr + 0.010), (0.018, pr + 0.010), (0.020, pr - 0.001), (0.008, pr - 0.004)], 28)
        m.lathe("lamp_reflector", c + V(axis) * 0.005, axis, [(0, pr - 0.003), (0.002, pr - 0.003)], 24)
        hb = lights.setdefault(s, {}).setdefault("head", Batch())
        # Left half of head.png (u=0.25) = crisp dense cool-white LED headlight array
        right_v = V((-nz, 0, nx))
        dies = [(0.0, 0.0)] + [(pr * 0.42 * cos(i * pi / 3), pr * 0.42 * sin(i * pi / 3)) for i in range(6)]
        for du, dv in dies:
            p = c + V(axis) * 0.011 + right_v * du + UP_V * dv
            sf = len(hb.faces)
            hb.lathe("head", p, axis, [(0, pr * 0.21), (0.006, pr * 0.19), (0.010, pr * 0.12)], 12)
            for fi in range(sf, len(hb.faces)):
                idx, _ = hb.attrs[fi]
                hb.attrs[fi] = (idx, [(0.25, 0.5) for _ in hb.faces[fi]])

    # 9) Lower slim smoked 7-cell horizontal marker/passing & red tail lamp pill bar
    for s in BOTH:
        on = lambda pts, s=s: pts if s > 0 else mirrored(pts)
        back_l = -0.026
        m.join("lamp_case", ring(plan, on(offset(lamp_base, -0.005)), back_l), ring(plan, on(lamp_base), 0.002))
        fill(m, "lamp_case", plan, on(offset(lamp_base, -0.005)), step=0.03, lift=back_l)
        frame(m, "lamp_case", plan, on(lamp_base), 0.007, 0.005, back_l)
        fill(glass, "lamp_cover", plan, on(offset(lamp_base, -0.003)), step=0.03, lift=0.003)
        hb = lights[s]["head"]
        tb = lights[s].setdefault("tail", Batch())
        # 7 single-row rectangular dual-function LED cells separated by razor-thin vertical ribs
        cell_w = (ln["zOut"] - ln["zIn"] - 0.024) / 7.0
        cell_h = ln["h"] - 0.030
        for ci in range(7):
            zc = s * (ln["zIn"] + 0.012 + (ci + 0.5) * cell_w)
            uc = plan.u(zc)
            if ci > 0:
                zr = s * (ln["zIn"] + 0.012 + ci * cell_w)
                x0, z0, nx, nz = plan.at(plan.u(zr))
                m.box("lamp_case", x0 - nx * 0.010, ln["y"], z0 - nz * 0.010, 0.012, ln["h"] - 0.014, 0.003)
            x0, z0, nx, nz = plan.at(uc)
            right_v = V((nz, 0, -nx))
            c = V((x0 - nx * 0.012, ln["y"], z0 - nz * 0.012))
            sw = cell_w * 0.39
            for off, mat_name, target_b in ((-cell_w * 0.20, "head", hb), (cell_w * 0.20, "tail", tb)):
                pos = c + right_v * (off * s)
                sf = len(target_b.faces)
                target_b.panel(mat_name, pos, right_v, UP_V, sw, cell_h)
                if mat_name == "head":
                    for fi in range(sf, len(target_b.faces)):
                        idx, _ = target_b.attrs[fi]
                        target_b.attrs[fi] = (idx, [(0.75, 0.5) for _ in target_b.faces[fi]])

    # 10) Front LED displays: Left (viewer's left = +Z) Train Type, Right (viewer's right = -Z) Destination
    for key, node_name, mat in (
        ("typeSign", "sign_type_front", "front_type"),
        ("destSign", "sign_dest_front", "front_dest"),
    ):
        d = n[key]
        b = Batch()
        u = plan.u(d["z"])
        x, z, nx, nz = plan.at(u)
        right_v = V((nz, 0, -nx))  # viewer's right when facing the nose
        c = V((x + nx * d.get("lift", 0.004), d["y"], z + nz * d.get("lift", 0.004)))
        nrm = V((nx, 0, nz))
        b.panel("lamp_case", c + nrm * 0.001, right_v, UP_V, d["w"] + 0.032, d["h"] + 0.028)
        b.panel(mat, c + nrm * 0.004, right_v, UP_V, d["w"], d["h"])
        b.emit(node_name)

    # 11) Wipers (3 total: driver left +Z pantograph, center gangway single, right -Z single)
    for item in n["wipers"]:
        w = Batch()
        pz, py = item["pivot"]
        tz, ty = item["tip"]
        def pt(z, y, lift):
            return V(plan.place(plan.u(z), y, lift))
        base = pt(pz, py, 0.004)
        top_p = pt(pz, py, 0.038)
        tip = pt(tz, ty, 0.032)
        w.rod("rubber", base, top_p, 0.016, 14)
        w.rod("frit", top_p, tip, 0.007, 10)
        if item.get("twin"):
            p2 = pt(pz + item["twin"], py - 0.005, 0.035)
            w.rod("frit", p2, tip, 0.006, 8)
        bl = item["blade"]
        w.rod("rubber", pt(tz + bl[0] * 0.5, ty - bl[1] * 0.5, 0.022), pt(tz - bl[0] * 0.5, ty + bl[1] * 0.5, 0.022), 0.008, 10)
        w.box("cast", tip.x, tip.y, tip.z, 0.014, 0.020, 0.020, 0.004)
        w.emit("cab_wiper_" + item["name"], tuple(base))

    # 12) Split silver-grey skirt plates + Shibata tight-lock coupler + dual stacked electrical boxes
    _skirt_and_coupler(n, m)

    # 13) White car number decal below viewer's left (+Z) windscreen (NO heart badge, NO Tigers/SDGs marks!)
    num = n["number"]
    u = plan.u(num["z"])
    x, z, nx, nz = plan.at(u)
    fit.plate((x + nx * 0.005, num["y"], z + nz * 0.005), (nz, 0, -nx), num["w"], num["h"], num["rect"], k="decals")

    m.emit("cab_front_assembly")
    glass.emit("cab_windscreen")
    fit.emit("cab_front_fittings")
    for s, side in SIDES:
        lights[s]["head"].emit("light_head_" + side)
        lights[s]["tail"].emit("light_tail_" + side)


def _gangway_door(m, glass, fit, plan, opening, d):
    back = -0.008
    leaf = offset(opening, -0.008)
    win = loop([
        (-d["winW"] / 2, d["winY0"], 0.055),
        (d["winW"] / 2, d["winY0"], 0.055),
        (d["winW"] / 2, d["winY1"], 0.055),
        (-d["winW"] / 2, d["winY1"], 0.055),
    ], n=6)
    # Wide flat brushed-stainless surround around gangway door (BOTH Re Vermilion & Vivace Orange)
    frame(m, "dull", plan, opening, 0.056, 0.008, -0.012)
    fill(m, "rubber", plan, opening, [offset(win, -0.02)], 0.07, -0.016)
    fill(m, "front_mask", plan, leaf, [offset(win, -0.006)], 0.055, back)
    frame(m, "rubber", plan, win, 0.020, 0.008, back - 0.002)
    fill(glass, "cab_glass", plan, offset(win, -0.018), step=0.055, lift=back - 0.006)
    # Hinges on viewer's right edge (-Z)
    for y in (1.42, 2.28):
        box(fit, "inox", plan, -d["half"] + 0.018, y, 0.018, 0.095, back, back + 0.012, 0.003)
    # Vertical smooth semi-circular hinged crossing plate (渡り板) flush on lower gangway panel
    xp = plan.at(0)[0]
    pw = d["half"] - 0.065
    plate_pts = [(-pw, 0.0), (pw, 0.0), (pw, 0.12)]
    for i in range(1, 16):
        ang = pi * i / 16.0
        plate_pts.append((pw * cos(ang), 0.12 + 0.24 * sin(ang)))
    plate_pts.append((-pw, 0.12))
    fit.solid("dull", *[[(xp + t, d["y0"] + 0.01 + y, z) for z, y in plate_pts] for t in (0.004, 0.016)])
    fit.box("inox", xp + 0.018, d["y0"] + 0.025, 0, 0.018, 0.024, 2 * pw - 0.06, 0.004)
    for hz in (-pw * 0.65, pw * 0.65):
        fit.box("cast", xp + 0.017, d["y0"] + 0.025, hz, 0.020, 0.036, 0.045, 0.004)


def _skirt_and_coupler(n, m):
    k = n["skirt"]
    x0, y0, y1 = k["x"], k["y0"], k["y1"]
    hw, nhw = k["halfW"], k["notchHalfW"]

    def apron_x(z, y):
        # Upright wide outer wings + angled lower inner notch matching re_1205.jpg & or_1212_front.jpg
        t_rake = (y1 - y) / max(0.01, y1 - y0)
        return x0 - 0.12 * t_rake - k["sweep"] * (abs(z) ** 2.1)

    for s in BOTH:
        # Wide, crisp, nearly vertical split deflector shields (outer wings stay straight & full-width down to bottom!)
        zs = [nhw + (hw - nhw) * i / 12 for i in range(13)]
        def bot_y(z):
            # Full depth along outer wing; slight gentle lift only right at the outer vertical flange corner
            return y0 + (0.04 if z > hw - 0.08 else 0.0)
        r_top = [(apron_x(z, y1), y1, s * z) for z in zs]
        r_mid = [(apron_x(z, (bot_y(z) + y1) * 0.48), (bot_y(z) + y1) * 0.48, s * z) for z in zs]
        r_bot = [(apron_x(z, bot_y(z)) - 0.015, bot_y(z), s * (z - 0.012 if z == hw else z)) for z in zs]
        for a, b in ((r_top, r_mid), (r_mid, r_bot)):
            ab = [(p[0] - 0.026, p[1], p[2]) for p in a]
            bb = [(p[0] - 0.026, p[1], p[2]) for p in b]
            m.strip("skirt", *((b, a) if s < 0 else (a, b)))
            m.strip("graphite", *((ab, bb) if s < 0 else (bb, ab)))
        # Crisp upright vertical outer wing cheek sweeping cleanly back toward bogie
        outer_f = [r_top[-1], r_mid[-1], r_bot[-1]]
        outer_b = [(p[0] - 0.36, p[1], p[2]) for p in outer_f]
        m.strip("skirt", *((outer_f, outer_b) if s < 0 else (outer_b, outer_f)))
        # Inner bevel flange flanking coupler notch
        inner_f = [r_top[0], r_mid[0], r_bot[0]]
        inner_b = [(p[0] - 0.026, p[1], p[2]) for p in inner_f]
        m.strip("skirt", *((inner_b, inner_f) if s < 0 else (inner_f, inner_b)))
        # Angled inner corner lip right beside coupler slot (matches re_1205.jpg angled inner skirt edge)
        m.box("graphite", x0 - 0.16, 0.945, s * ((nhw + hw) * 0.5), 0.18, 0.09, hw - nhw - 0.04, 0.008)
    # Recessed under-bumper beam & coupler pocket backplate
    m.box("graphite", x0 - 0.22, 0.97, 0, 0.22, 0.045, 2.48, 0.008)
    m.box("graphite", x0 - 0.30, 0.66, 0, 0.08, 0.48, 2 * nhw + 0.12, 0.010)

    # Tight-lock automatic coupler + two stacked black rectangular electrical coupler blocks below
    c = n["coupler"]
    cx, cy = c["face"], c["y"]
    m.rod("cast", (cx - 0.62, cy, 0), (cx - 0.14, cy, 0), 0.072, 20)
    m.box("graphite", cx - 0.12, cy, 0, 0.19, 0.24, 0.24, 0.028, 4)
    face = [(-0.13, 0.14), (-0.09, 0.17), (0.09, 0.17), (0.13, 0.14), (0.13, -0.14), (-0.13, -0.14)]
    m.solid("graphite", *[[(u, cy + b, a) for a, b in face] for u in (cx - 0.036, cx - 0.006)])
    m.lathe("cast", (cx - 0.010, cy, 0.052), (1, 0, 0), [(0, 0.064), (0.014, 0.056), (0.028, 0.034)], 22)
    # Two stacked black rectangular electrical coupler blocks underneath coupler head
    for dy in (-0.19, -0.32):
        m.box("rubber", cx - 0.11, cy + dy, 0, 0.17, 0.11, 0.23, 0.014, 3)
        for dz in (-0.065, 0.0, 0.065):
            m.rod("alloy", (cx - 0.025, cy + dy, dz), (cx - 0.012, cy + dy, dz), 0.010, 8)
    for s in BOTH:
        m.tube("rubber", [(x0 - 0.12, 0.86, s * 0.30), (x0 - 0.04, 0.62, s * 0.32), (x0 - 0.08, 0.45, s * 0.24)], 0.015, 8)


def _door_headers_and_stripes(car):
    """Above-door painted header blocks + 7 horizontal white dashes on door-flanking piers (BOTH liveries!)."""
    m = Batch()
    for s in BOTH:
        # Rectangular above-door header panels (y=3.04..3.485 m, matching doorway width 1.30 m)
        for dx in car["doors"]["x"]:
            m.box("accent_paint", dx, 3.262, s * (HALF_W + 0.0014), 1.30, 0.445, 0.0028)
        # 7 horizontal white dashes (6 bare-stainless gaps) spanning window height (y=1.93..2.92 m)
        # Strictly on door-flanking piers (x0, x1) supplied in car["whitePiers"].
        for x0, x1 in car.get("whitePiers", []):
            cx, w = (x0 + x1) / 2.0, x1 - x0
            for i in range(7):
                # 7 equal bars + 6 equal gaps spanning 0.99 m: bar = 0.078 m, gap = 0.074 m
                yy = 1.93 + 0.039 + i * 0.152
                m.box("stripe_white", cx, yy, s * (HALF_W + 0.0012), w, 0.078, 0.0020)
    m.emit("body_livery_trim")


def _interior_door_leds(car):
    """Single narrow dark unlit 1-line LED box mounted cleanly on the cove above every door inside (saloon_door.jpg)."""
    m = Batch()
    for s in BOTH:
        for dx in car["doors"]["x"]:
            # Mounted proud of the sloping ivory ceiling cove (cove z~1.208 at y=3.045 after inset)
            m.box("bezel", dx, 3.045, s * 1.196, 0.64, 0.078, 0.028, 0.006, 2)
            m.box("door_led_off", dx, 3.045, s * 1.180, 0.58, 0.048, 0.006, 0.001)
    m.emit("saloon_door_led_boxes")


def _hvac_cu703a(node, cx):
    """CU703A low-profile rounded-arch roof HVAC pod (2 per car, top at y = 4.060 m)."""
    m = Batch()
    hl, hw, base, top = 1.55, 0.88, 3.55, 4.06
    n = 16

    def sec(w, high, k=2.8):
        out = []
        for i in range(n + 1):
            t = pi * i / n
            c, q = cos(t), sin(t)
            out.append((base + (high - base) * abs(q) ** (2 / k), -w * (abs(c) ** (2 / k)) * (1 if c > 0 else -1)))
        return [(base - 0.06, -w), *out, (base - 0.06, w)]

    rows = [
        [(cx - hl, y, z) for y, z in sec(hw * 0.90, base + (top - base) * 0.78, 2.4)],
        [(cx - hl + 0.18, y, z) for y, z in sec(hw, top, 2.9)],
        [(cx + hl - 0.18, y, z) for y, z in sec(hw, top, 2.9)],
        [(cx + hl, y, z) for y, z in sec(hw * 0.90, base + (top - base) * 0.78, 2.4)],
    ]
    for a, b in zip(rows, rows[1:]):
        m.strip("hvac", a, b)
    m.face("hvac", rows[0][::-1])
    m.face("hvac", rows[-1])
    # Darker metallic lower collar with 3 rectangular louvered side grilles
    for s in BOTH:
        m.box("alloy", cx, base + 0.07, s * (hw + 0.002), hl * 1.92, 0.13, 0.010, 0.002)
        for dx in (-0.86, 0.0, 0.86):
            u = cx + dx
            m.box("graphite", u, base + 0.24, s * (hw + 0.005), 0.72, 0.20, 0.008, 0.002)
            for row in range(4):
                m.box("hvac", u, base + 0.17 + row * 0.045, s * (hw + 0.010), 0.68, 0.016, 0.008, 0.002)
    # Two top condenser exhaust grilles
    for dx in (-0.72, 0.72):
        m.rod("graphite", (cx + dx, top + 0.001, 0), (cx + dx, top + 0.008, 0), 0.30, 28)
        for i in range(7):
            dz = (i - 3) * 0.068
            wline = max(0.05, (0.30 ** 2 - dz * dz) ** 0.5)
            m.box("hvac", cx + dx, top + 0.011, dz, 2 * wline, 0.006, 0.012)
    m.emit(node, (cx, base, 0))


def _round_white_straps(car):
    """Round white plastic handstraps on grey straps (verified on saloon_seat.jpg & saloon_door.jpg)."""
    m = Batch()
    for item in car.get("roundStraps", []):
        a, b, z, y, count = item["from"], item["to"], item["z"], item["y"], item["count"]
        drop = item.get("drop", 0.21)
        for s in ((-1, 1) if item.get("side") is None else ((-1,) if item["side"] == "L" else (1,))):
            m.rod("inox", (a, y, s * z), (b, y, s * z), 0.014, 14)
            n_br = max(2, round((b - a) / 1.4))
            for i in range(n_br + 1):
                u = a + 0.04 + (b - a - 0.08) * i / n_br
                m.tube("inox", rounded([(u, y, s * z), (u, y + 0.16, s * z), (u, 3.31, s * (z + 0.04))], 0.04, 4), 0.010, 8)
            for i in range(count):
                u = a + (b - a) * (i + 0.5) / count
                h = y - drop
                m.box("strap_belt", u, (y + h) / 2, s * z, 0.025, drop, 0.006, 0.002)
                m.box("rubber", u, y, s * z, 0.030, 0.038, 0.038, 0.009, 2)
                r = 0.058
                pts = [(u + r * cos(k * pi / 12), h - r + r * sin(k * pi / 12), s * z) for k in range(25)]
                m.tube("strap", pts, 0.010, 10)
    for item in car.get("roundCrossStraps", []):
        x, y, half, count = item["x"], item["y"], item["half"], item["count"]
        m.rod("inox", (x, y, -half), (x, y, half), 0.013, 12)
        for s in BOTH:
            m.tube("inox", rounded([(x, y, s * half), (x, y + 0.12, s * half), (x, 3.27, s * (half - 0.04))], 0.04, 4), 0.010, 8)
        for i in range(count):
            z = -half + 2 * half * (i + 0.5) / count
            h = y - 0.19
            m.box("strap_belt", x, (y + h) / 2, z, 0.006, 0.19, 0.025, 0.002)
            r = 0.056
            pts = [(x, h - r + r * sin(k * pi / 12), z + r * cos(k * pi / 12)) for k in range(25)]
            m.tube("strap", pts, 0.010, 10)
    if m.faces:
        m.emit("tsurikawa")


def _cab_crew_window_frame(car):
    """Flush crew door outline seam (visible outside cab_collar!) + vertical collar seam at x=7.68."""
    if not car.get("nose"):
        return
    m = Batch()
    cd = car["crewDoor"]
    seam_x = cd.get("seamX", 7.68)
    cx, cw, y0, y1 = cd["x"], cd["w"], cd["y0"], cd["y1"]
    for s in BOTH:
        zz = s * (HALF_W + 0.0014)
        # Collar boundary seam separating bare stainless body vs Re Vermilion cab collar
        m.box("rubber", seam_x, 2.26, zz, 0.010, 2.52, 0.003)
        # Crew door perimeter outline seam (left, right, top) on outer face of cab_collar
        for d in BOTH:
            m.box("rubber", cx + d * (cw / 2), (y0 + y1) / 2, zz, 0.012, y1 - y0, 0.003)
        m.box("rubber", cx, y1, zz, cw + 0.012, 0.012, 0.003)
    m.emit("cab_collar_seams")


def body_extra(car, m, windows):
    """Add vertical center mullion + horizontal upper transom bar on wide center 2-pane windows ONLY."""
    for s in BOTH:
        for bay in car["sides"]["L" if s < 0 else "R"]:
            for p in bay["panes"]:
                if p.get("bars") and p["w"] > 2.0:
                    # Per rf_1211f_east.jpg, end windows (1.67 m) are single-pane; center bays (2.70 m) are 2-pane!
                    windows.box("alloy", p["x"], p["y"], s * 1.471, 0.056, p["h"] - 0.02, 0.016, 0.003)
                    windows.box("alloy", p["x"], 2.66, s * 1.471, p["w"] - 0.05, 0.032, 0.016, 0.003)


def _roof_details(car):
    """Small speaker grille next to side LED (observed in side_led_nara.jpg) and cab radio antenna."""
    m = Batch()
    for item in car.get("sideSpeakers", []):
        for s in BOTH:
            m.box("seam", item["x"], item["y"], s * (HALF_W + 0.001), 0.14, 0.14, 0.003, 0.002)
            for i in range(4):
                m.box("graphite", item["x"], item["y"] - 0.045 + i * 0.03, s * (HALF_W + 0.003), 0.10, 0.008, 0.002)
    if m.faces:
        m.emit("body_speakers")


def _panto_hv_links(car):
    """Link damper rod cleanly to single-arm lower arm and add insulator mounting pad."""
    p = car.get("pantograph")
    if not p:
        return
    m = Batch()
    sgn = -1.0 if p.get("turn") else 1.0
    px = p["pivot"]
    kx, ky = p["knee"]
    y_frame = p.get("frame", 3.79)
    tip_x = px + 0.84
    t = (tip_x - px) / max(1e-6, kx - px)
    arm_y = (y_frame + 0.04) + t * (ky - (y_frame + 0.04))
    m.rod("cast", (sgn * tip_x, y_frame + 0.16, sgn * (-0.05)), (sgn * tip_x, arm_y, 0.0), 0.018, 12)
    m.rod("cast", (sgn * tip_x, arm_y, -0.042), (sgn * tip_x, arm_y, 0.042), 0.025, 12)
    m.emit("roof_panto_links")


def _hanshin_antenna(car):
    """Dark-grey slim reverse-L train radio antenna offset to driver's side (-Z), matching re_1205 / or_1212_front."""
    if not car.get("nose"):
        return
    m = Batch()
    ax, az = 8.32, -0.22
    base_y = _roof_y(car, az)
    m.box("graphite", ax, base_y + 0.015, az, 0.28, 0.04, 0.20, 0.010, 3)
    m.rod("cast", (ax, base_y + 0.03, az), (ax, base_y + 0.26, az), 0.024, 16, 0.018)
    m.box("graphite", ax - 0.09, base_y + 0.27, az, 0.24, 0.038, 0.046, 0.010, 3)
    m.emit("cab_radio_antenna", (ax, base_y, az))


def _low_seat_screens(car):
    """Real Hanshin 1000 low flat-topped metallic armrest dividers + vertical curved stanchion pole (saloon_seat.jpg)."""
    m = Batch()
    pitch = car["saloon"].get("seatPitch", 0.45)
    for item in car["saloon"].get("seats", []):
        s = -1 if item["side"] == "L" else 1
        w = item["seats"] * pitch
        cx = item["x"]
        mode = item.get("endDividers", "both")
        for d in BOTH:
            if mode not in ("both", "front" if d > 0 else "rear"):
                continue
            u = cx + d * (w / 2 + 0.024)
            # Low flat-topped backrest-height partition box (true coords: inner wall z=1.265, seat front z=0.69)
            m.box("alloy", u, 1.71, s * 0.99, 0.046, 0.54, 0.55, 0.016, 3)
            m.box("inox", u, 1.985, s * 0.99, 0.052, 0.018, 0.56, 0.008, 2)
            # Slim vertical stainless stanchion pole rising to luggage rack + horizontal wall-return bar above armrest
            m.tube("inox", rounded([(u, 1.44, s * 0.72), (u, 2.02, s * 0.71), (u, 2.75, s * 0.78)], 0.09, 6), 0.016, 14)
            m.rod("inox", (u, 1.985, s * 0.71), (u, 1.985, s * 1.262), 0.014, 12)
            m.rod("inox", (u, 1.985, s * 1.245), (u, 1.985, s * 1.268), 0.026, 14)
    if m.faces:
        m.emit("saloon_armrest_dividers")


def build(car):
    bogie_ss171.replace(car)
    _door_headers_and_stripes(car)
    _interior_door_leds(car)
    _low_seat_screens(car)
    for item in car.get("roofUnits", []):
        _hvac_cu703a(item["node"], item["x"])
    _round_white_straps(car)
    _roof_details(car)
    _panto_hv_links(car)
    if car.get("nose"):
        _build_front(car)
        _cab_crew_window_frame(car)
        _hanshin_antenna(car)
        cab_desk.build(car)
    _apply_livery_override(car)
