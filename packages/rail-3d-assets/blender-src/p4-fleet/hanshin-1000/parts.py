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
    # Vivace Orange: warm vivid golden-orange on brow, apron strips, doors, and above-door headers.
    if "mat_v3_accent_paint" in bpy.data.materials:
        mat = bpy.data.materials["mat_v3_accent_paint"]
        bs = mat.node_tree.nodes.get("Principled BSDF").inputs
        # sRGB #eb8220 -> linear (matched to or_1212_front & or_1608_front)
        c = [((v / 255 + 0.055) / 1.055) ** 2.4 for v in bytes.fromhex("eb8220")]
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


class _FacePlan(Plan):
    """Wrap-around curved front face: G1 large-radius horizontal plan + gentle upper brow setback."""

    def __init__(self, points, steps=12):
        super().__init__(points, steps=steps)

    def _setback(self, z, y):
        if y <= 3.18:
            return 0.0, 0.0
        t = max(0.0, min(1.0, (y - 3.18) / (3.67 - 3.18)))
        fade = max(0.0, 1.0 - (abs(z) / HALF_W) ** 2.4)
        dx = 0.068 * (t ** 2.1) * fade
        ddx_dy = 0.068 * 2.1 * (t ** 1.1) / (3.67 - 3.18) * fade
        return dx, ddx_dy

    def frame_at(self, u, y):
        x, z, nx, nz = self.at(u)
        dx, ddx_dy = self._setback(z, y)
        # Surface shifts in -X by dx(y); outward normal tilts slightly upward (+Y) proportional to ddx_dy * nx
        ny = ddx_dy * max(0.0, nx)
        nlen = (nx * nx + ny * ny + nz * nz) ** 0.5
        return x - dx, y, z, nx / nlen, ny / nlen, nz / nlen

    def place(self, u, y, lift=0.0):
        x, yy, z, nx, ny, nz = self.frame_at(u, y)
        return x + nx * lift, yy + ny * lift, z + nz * lift


def _build_front(car):
    n = car["nose"]
    plan = _FacePlan(n["plan"], steps=12)
    m, glass, fit = Batch(), Batch(), Batch()
    edge = plan.length
    foot = n["foot"]
    top_brow = n["browTop"]
    is_orange = _livery(car) == "orange"

    d_spec = n["door"]
    gw = d_spec["half"]
    u_gw = plan.u(gw)
    u_gw_out = plan.u(d_spec["outerHalf"])
    gw_top = d_spec["outerY1"]
    u_brow_top = plan.u(n["browTopHalf"])
    u_mask_out = plan.u(n["maskHalf"])
    top_margin = n["maskTopMargin"]
    mb_in = n["maskBotIn"]
    mb_out = n["maskBotOut"]

    # Central gangway wide stainless surround outer hole (bottom goes down to foot)
    door_outer_hole = loop([
        (-u_gw_out, foot, 0.0),
        (u_gw_out, foot, 0.0),
        (u_gw_out, gw_top, 0.04),
        (-u_gw_out, gw_top, 0.04),
    ], n=6)
    door_hole = loop([
        (-u_gw, d_spec["y0"], 0.03),
        (u_gw, d_spec["y0"], 0.03),
        (u_gw, d_spec["y1"], 0.04),
        (-u_gw, d_spec["y1"], 0.04),
    ], n=6)

    # Central forehead headlight recessed pill bezel (2 circular LED pods side-by-side)
    hl = n["headlight"]
    hl_hole = loop([
        (-hl["w"] / 2, hl["y"] - hl["h"] / 2, hl["r"]),
        (hl["w"] / 2, hl["y"] - hl["h"] / 2, hl["r"]),
        (hl["w"] / 2, hl["y"] + hl["h"] / 2, hl["r"]),
        (-hl["w"] / 2, hl["y"] + hl["h"] / 2, hl["r"]),
    ], n=10)

    # Lower slim angled 7-cell passing/marker & tail light pill bar holes
    ln = n["lamps"]
    u_li, u_lo = plan.u(ln["zIn"]), plan.u(ln["zOut"])
    yi, yo = ln["yIn"], ln["yOut"]
    hh = ln["h"] / 2.0
    lamp_base = loop([
        (u_li, yi - hh, ln["r"]),
        (u_lo, yo - hh, ln["r"]),
        (u_lo, yo + hh, ln["r"]),
        (u_li, yi + hh, ln["r"]),
    ], n=8)
    lamp_holes = [lamp_base, mirrored(lamp_base)]

    # Left & right tall wrap-around glossy black mask outlines (4 strongly rounded corners!)
    # Follows trapezoid central forehead on inner-top, narrow ~65 mm top frame, large R=0.28 m shoulder corner,
    # wraps to |z|=1.305 m (~45 deg into corner arc!), and gently rises outward along bottom apron.
    y_top_brow_in = _brow_top_y(n["browTopHalf"], top_brow) - top_margin
    y_top_mid = _brow_top_y(0.98, top_brow) - top_margin
    y_top_out = _brow_top_y(n["maskHalf"], top_brow) - top_margin - 0.025
    mask_r_poly = loop([
        (u_gw_out, mb_in, 0.035),
        (u_mask_out, mb_out, 0.14),
        (u_mask_out, y_top_out, 0.27),
        (plan.u(0.98), y_top_mid, 0.20),
        (u_brow_top, y_top_brow_in, 0.065),
        (u_gw_out, gw_top, 0.08),
    ], n=12)
    mask_polys = [mask_r_poly, mirrored(mask_r_poly)]

    # Windscreen glass openings inside upper half of each black mask (y >= 1.92 m, concentric rounded top!)
    win_y0 = n["window"]["y0"]
    wm = n["window"]["margin"]
    win_r_poly = loop([
        (u_gw_out + wm, win_y0, 0.03),
        (u_mask_out - wm, win_y0, 0.045),
        (u_mask_out - wm, y_top_out - wm * 0.9, 0.24),
        (plan.u(0.98), y_top_mid - wm * 0.9, 0.18),
        (u_brow_top + wm * 0.6, y_top_brow_in - wm * 0.9, 0.055),
        (u_gw_out + wm, gw_top + 0.01, 0.065),
    ], n=12)
    w_holes = [win_r_poly, mirrored(win_r_poly)]

    # 1) Outer front frame shell (narrow top arch + narrow outer pillars + trapezoid forehead + lower apron):
    # Full outer boundary from -edge to +edge, foot to _brow_top_y(z).
    brow_us = [edge * i / 28 for i in range(-28, 29)]
    if not is_orange:
        # Re Vermilion: one seamless glossy crimson-vermilion outer front mask frame!
        outer_poly = [(-edge, foot), (edge, foot)] + [
            (u, _brow_top_y(plan.at(u)[1], top_brow)) for u in reversed(brow_us)
        ]
        # Exclude gangway door stainless surround (we build it cleanly at foot..gw_top) & both black masks & headlight
        # Keep door_outer_hole slightly lifted above foot (+0.002) so outer_poly stays a single valid polygon with interior holes
        door_cut = loop([
            (-u_gw_out, foot + 0.004, 0.002),
            (u_gw_out, foot + 0.004, 0.002),
            (u_gw_out, gw_top, 0.04),
            (-u_gw_out, gw_top, 0.04),
        ], n=6)
        fill(m, "accent_paint", plan, outer_poly, [door_cut, *mask_polys, hl_hole], step=0.04, lift=0.001)
    else:
        # Vivace Orange:
        # (a) Central orange trapezoid forehead between (-u_gw_out, gw_top) -> (-u_brow_top, top) -> (+u_brow_top, top) -> (+u_gw_out, gw_top)
        u_top_b = plan.u(n["browTopHalf"] + 0.015)
        trapezoid = [
            (-u_gw_out, gw_top),
            (u_gw_out, gw_top),
        ] + [
            (u, _brow_top_y(plan.at(u)[1], top_brow))
            for u in [u_top_b * i / 12 for i in range(12, -13, -1)]
        ]
        fill(m, "accent_paint", plan, trapezoid, [hl_hole], step=0.04, lift=0.001)
        # (b) Left & right bare-stainless outer wrap-around frames (narrow top arch + narrow pillar + lower apron base)
        for s in BOTH:
            side_us = [u_top_b + (edge - u_top_b) * i / 16 for i in range(16, -1, -1)]
            wing_poly = [
                (u_gw_out, foot),
                (edge, foot),
            ] + [
                (u, _brow_top_y(plan.at(u)[1], top_brow)) for u in side_us
            ] + [
                (u_gw_out, gw_top),
            ]
            # Cut out the black mask AND the recessed lower Vivace Orange wedge stripe cleanly
            u_os_in = plan.u(0.445)
            u_os_out = plan.u(1.335)
            orange_stripe = loop([
                (u_os_in, foot + 0.020, 0.014),
                (u_os_out, foot + 0.020, 0.016),
                (u_os_out, mb_out - 0.022, 0.016),
                (u_os_in, mb_in - 0.020, 0.014),
            ], n=6)
            w_p = wing_poly if s > 0 else mirrored(wing_poly)
            m_h = mask_r_poly if s > 0 else mirrored(mask_r_poly)
            o_h = orange_stripe if s > 0 else mirrored(orange_stripe)
            fill(m, "cab_collar", plan, w_p, [m_h, o_h], step=0.04, lift=0.001)
            fill(m, "accent_paint", plan, o_h, step=0.035, lift=0.0018)

    # Seal rear vertical edge of curved front corner cleanly against body side wall at x = 8.94
    side_wrap_mat = "cab_collar" if is_orange else "accent_paint"
    for s in BOTH:
        xe, ze, _, _ = plan.at(s * edge)
        top_e = _brow_top_y(ze, top_brow)
        m.box(side_wrap_mat, xe - 0.012, (foot + top_e) / 2, ze - s * 0.005, 0.026, top_e - foot, 0.010)
    # Close bottom lip under front apron
    us = [plan.length * i / 36 for i in range(-36, 37)]
    m.strip(side_wrap_mat, ring(plan, [(u, foot) for u in us], 0.001), ring(plan, [(u, foot) for u in us], -0.065))

    # 2) Left & right glossy black wrap-around masks (punched for windscreen + angled 7-cell lamp bar)
    for s, mp, wp, lp in zip(BOTH, mask_polys, w_holes, lamp_holes):
        fill(m, "front_mask", plan, mp, [wp, lp], step=0.038, lift=0.0022)
        # Subtle flush rubber seam around the outer perimeter of each black mask
        frame(m, "rubber", plan, mp, 0.009, 0.0032, -0.002)

    # 3) Wide flat brushed-stainless gangway surround + gangway door (BOTH liveries!)
    # Runs continuously from foot (0.99 m) up to gw_top (3.09 m) between -u_gw_out and +u_gw_out
    fill(m, "dull", plan, door_outer_hole, [door_hole], step=0.038, lift=0.0026)
    _gangway_door(m, glass, fit, plan, door_hole, d_spec)

    # 4) Windscreen glazing + upper LED compartment black backing & frit divider
    for s, wp in zip(BOTH, w_holes):
        frame(m, "rubber", plan, wp, 0.016, 0.005, -0.004)
        fill(glass, "cab_glass", plan, offset(wp, -0.012), step=0.04, lift=-0.004)
        m.join("rubber", ring(plan, offset(wp, -0.014), -0.010), ring(plan, offset(wp, -0.010), 0.001))
        # Black backing enclosure behind the upper LED sign zone (y = 3.03..top) so roof cavity is never seen
        u_in_b = u_gw_out + wm + 0.008
        u_out_b = u_mask_out - wm - 0.008
        led_back = loop([
            (u_in_b, 3.03, 0.015),
            (u_out_b, 3.03, 0.025),
            (u_out_b, y_top_out - wm - 0.01, 0.22),
            (plan.u(0.98), y_top_mid - wm - 0.01, 0.16),
            (u_brow_top + wm, y_top_brow_in - wm - 0.01, 0.045),
            (u_in_b, gw_top, 0.05),
        ], n=10)
        fill(m, "lamp_case", plan, led_back if s > 0 else mirrored(led_back), step=0.05, lift=-0.032)
        # Subtle horizontal dark frit band separating upper LED display zone from lower clear view
        bar = [
            (u_in_b, 3.015),
            (u_out_b, 3.015),
            (u_out_b, 3.045),
            (u_in_b, 3.045),
        ]
        fill(m, "lamp_case", plan, bar if s > 0 else mirrored(bar), step=0.05, lift=-0.002)

    # 5) Smooth multi-ring curved roof brow fairing transitioning tangentially from FacePlan top to body roof (x=8.70)
    rear = n["roofEnd"]
    zs = [HALF_W * i / 24 for i in range(-24, 25)]
    n_rings = 7
    fairing_rows = [[] for _ in range(n_rings)]
    for z in zs:
        u = plan.u(z)
        yf = _brow_top_y(z, top_brow)
        xf, yf_p, zf, nxf, nyf, _ = plan.frame_at(u, yf)
        yr = _roof_y(car, z)
        # Smooth cubic Hermite arc from front top edge (tangential to brow) to horizontal roof at x=rear
        for ri in range(n_rings):
            s_t = ri / (n_rings - 1)
            # Ease X smoothly from xf back to rear
            xx = xf + (rear - xf) * (s_t ** 1.15)
            # Gentle convex arch smoothly rolling onto the horizontal roof without front bulge
            arch = 0.014 * sin(pi * s_t) * (1.0 - (abs(z) / HALF_W) ** 2.2)
            yy = yf_p * (1.0 - s_t) + yr * s_t + arch
            fairing_rows[ri].append((xx, yy, zf))
    fairing_mat = "cab_collar" if is_orange else "accent_paint"
    for a, b in zip(fairing_rows, fairing_rows[1:]):
        m.strip(fairing_mat, b, a)
    # Re Vermilion: carry crimson roof-shoulder paint seamlessly back to the cab collar seam (x = 7.68 m)
    if not is_orange:
        seam_x = car["crewDoor"].get("seamX", 7.68)
        for s in BOTH:
            eave_zs = [1.14, 1.22, 1.28, 1.33, 1.36, 1.375]
            row_f = [(rear + 0.004, _roof_y(car, z) + 0.0014, s * (z + 0.0010)) for z in eave_zs]
            row_r = [(seam_x, _roof_y(car, z) + 0.0014, s * (z + 0.0010)) for z in eave_zs]
            m.strip("accent_paint", *((row_r, row_f) if s < 0 else (row_f, row_r)))
    # Close seam undersides cleanly
    m.strip("front_mask", fairing_rows[0], [(x - 0.02, y - 0.012, z) for x, y, z in fairing_rows[0]])

    # 6) Top forehead pill headlight bezel (2 circular LED pods side-by-side)
    lights = {}
    back_hl = -0.040
    m.join("lamp_case", ring(plan, offset(hl_hole, -0.012), back_hl), ring(plan, hl_hole, 0.004))
    fill(m, "lamp_case", plan, offset(hl_hole, -0.012), step=0.03, lift=back_hl)
    frame(m, "lamp_case", plan, hl_hole, 0.013, 0.007, back_hl)
    fill(glass, "lamp_cover", plan, offset(hl_hole, -0.006), step=0.03, lift=0.006)
    for s in BOTH:
        pod_u = plan.u(hl["podZ"]) * s
        x0, y0, z0, nx, ny, nz = plan.frame_at(pod_u, hl["y"])
        nrm = V((nx, ny, nz))
        c = V((x0, y0, z0)) - nrm * 0.032
        axis = (nx, ny, nz)
        pr = hl["podR"]
        m.lathe("lamp_case", c, axis, [(0, pr + 0.010), (0.018, pr + 0.010), (0.020, pr - 0.001), (0.008, pr - 0.004)], 28)
        m.lathe("lamp_reflector", c + nrm * 0.005, axis, [(0, pr - 0.003), (0.002, pr - 0.003)], 24)
        hb = lights.setdefault(s, {}).setdefault("head", Batch())
        right_v = V((-nz, 0, nx)).normalized()
        up_l = nrm.cross(right_v).normalized()
        dies = [(0.0, 0.0)] + [(pr * 0.42 * cos(i * pi / 3), pr * 0.42 * sin(i * pi / 3)) for i in range(6)]
        for du, dv in dies:
            p = c + nrm * 0.011 + right_v * du + up_l * dv
            sf = len(hb.faces)
            hb.lathe("head", p, axis, [(0, pr * 0.21), (0.006, pr * 0.19), (0.010, pr * 0.12)], 12)
            for fi in range(sf, len(hb.faces)):
                idx, _ = hb.attrs[fi]
                hb.attrs[fi] = (idx, [(0.25, 0.5) for _ in hb.faces[fi]])

    # 7) Lower slim angled smoked 7-cell marker/passing & red tail lamp pill bar (with subtle silver-grey outer trim!)
    for s in BOTH:
        on = lambda pts, s=s: pts if s > 0 else mirrored(pts)
        back_l = -0.024
        m.join("lamp_case", ring(plan, on(offset(lamp_base, -0.005)), back_l), ring(plan, on(lamp_base), 0.002))
        fill(m, "lamp_case", plan, on(offset(lamp_base, -0.005)), step=0.025, lift=back_l)
        frame(m, "dull", plan, on(lamp_base), 0.006, 0.0038, back_l)
        fill(glass, "lamp_cover", plan, on(offset(lamp_base, -0.003)), step=0.025, lift=0.003)
        hb = lights[s]["head"]
        tb = lights[s].setdefault("tail", Batch())
        cell_du = (u_lo - u_li - 0.022) / 7.0
        cell_h = ln["h"] - 0.026
        slope = (yo - yi) / max(1e-6, u_lo - u_li)
        for ci in range(7):
            u_rel = u_li + 0.011 + (ci + 0.5) * cell_du
            yc = yi + slope * (u_rel - u_li)
            uc = s * u_rel
            if ci > 0:
                ur = u_li + 0.011 + ci * cell_du
                yr = yi + slope * (ur - u_li)
                x0, y0, z0, nx, ny, nz = plan.frame_at(s * ur, yr)
                m.box("lamp_case", x0 - nx * 0.010, y0, z0 - nz * 0.010, 0.012, ln["h"] - 0.014, 0.003)
            x0, y0, z0, nx, ny, nz = plan.frame_at(uc, yc)
            right_v = V((nz, 0, -nx)).normalized()
            c = V((x0 - nx * 0.011, y0, z0 - nz * 0.011))
            sw = cell_du * 0.39
            for off, mat_name, target_b in ((-cell_du * 0.20, "head", hb), (cell_du * 0.20, "tail", tb)):
                pos = c + right_v * (off * s)
                sf = len(target_b.faces)
                target_b.panel(mat_name, pos, right_v, UP_V, sw, cell_h)
                if mat_name == "head":
                    for fi in range(sf, len(target_b.faces)):
                        idx, _ = target_b.attrs[fi]
                        target_b.attrs[fi] = (idx, [(0.75, 0.5) for _ in target_b.faces[fi]])

    # 8) Front LED displays: Left (viewer's left = +Z) Train Type, Right (viewer's right = -Z) Destination
    for key, node_name, mat in (
        ("typeSign", "sign_type_front", "front_type"),
        ("destSign", "sign_dest_front", "front_dest"),
    ):
        d = n[key]
        b = Batch()
        u = plan.u(d["z"])
        x, y, z, nx, ny, nz = plan.frame_at(u, d["y"])
        nrm = V((nx, ny, nz))
        right_v = V((nz, 0, -nx)).normalized()
        up_l = right_v.cross(nrm).normalized()
        if up_l.y < 0:
            up_l = -up_l
        c = V((x, y, z)) + nrm * d.get("lift", -0.014)
        b.panel("lamp_case", c + nrm * 0.001, right_v, up_l, d["w"] + 0.032, d["h"] + 0.028)
        b.panel(mat, c + nrm * 0.004, right_v, up_l, d["w"], d["h"])
        b.emit(node_name)

    # 9) Wipers (3 total: driver left +Z pantograph, center gangway single, right -Z single)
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

    # 10) Light silver-grey forward-raked V-split skirt plates + Shibata tight-lock coupler + dual electrical boxes
    _skirt_and_coupler(n, m)

    # 11) White car number decal below viewer's left (+Z) windscreen (NO heart badge, NO Tigers/SDGs marks!)
    num = n["number"]
    u = plan.u(num["z"])
    x, y, z, nx, ny, nz = plan.frame_at(u, num["y"])
    fit.plate((x + nx * 0.005, y + ny * 0.005, z + nz * 0.005), (nz, 0, -nx), num["w"], num["h"], num["rect"], k="decals")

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
    # Recessed black rubber border & dark gangway leaf inside the wide bare-stainless surround
    frame(m, "rubber", plan, opening, 0.012, 0.005, -0.012)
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
    x_top = k["xTop"]
    x_bo = k["xBotOut"]
    x_bi = k["xBotIn"]
    x_back = k["xBack"]
    y0, y_knee, y_bend, y1 = k["y0"], k["yKnee"], k["yBend"], k["y1"]
    hw = k["halfW"]
    nhw_top = k["topNotchHalfW"]
    nhw_bot = k["botNotchHalfW"]
    thick = 0.034

    # Real Hanshin 1000 light silver-grey forward-raked V-split snow/obstacle deflector skirt
    # (verified on or_1212_front.jpg, or_1608_front.jpg, re_1205.jpg, re_1202f_orig.jpg):
    # - Narrow upright shoulder at top (y=0.78..0.94 m, |z|=1.02..1.22 m)
    # - Broad forward-sweeping sloped scoop below y=0.78 m flaring INWARD to |z|=0.46 m and FORWARD by ~0.18-0.21 m!
    # - Rounded lower lip + outer side cheek extending back to bogie front.
    for s in BOTH:
        # Smooth 9-row stamped-steel profile: upright top shoulder -> rounded bend at y_bend ->
        # broad forward-swept V-flared scoop -> smooth rounded bottom lip (no harsh crease lines!)
        levels = [
            (y1, nhw_top, hw, x_top, x_top - 0.02),
            (y_bend + 0.04, nhw_top, hw, x_top + 0.004, x_top - 0.015),
            (y_bend, nhw_top - 0.012, hw, x_top + 0.014, x_top - 0.004),
            (y_bend - 0.045, nhw_top - 0.065, hw - 0.003, x_top + 0.036, x_top + 0.016),
            ((y_bend + y_knee) * 0.5, (nhw_top + nhw_bot) * 0.5, hw - 0.008, (x_top + x_bi) * 0.5 + 0.012, (x_top + x_bo) * 0.5 + 0.005),
            (y_knee + 0.055, nhw_bot + 0.048, hw - 0.012, x_bi - 0.022, x_bo - 0.018),
            (y_knee, nhw_bot + 0.006, hw - 0.018, x_bi - 0.002, x_bo - 0.002),
            ((y_knee + y0) * 0.5, nhw_bot + 0.018, hw - 0.028, x_bi, x_bo),
            (y0, nhw_bot + 0.055, hw - 0.052, x_bi - 0.018, x_bo - 0.018),
        ]
        n_seg = 10
        f_rows, b_rows = [], []
        for yy, z_in, z_out, x_in, x_out in levels:
            frow, brow = [], []
            for i in range(n_seg + 1):
                t = i / n_seg
                zz = z_in + (z_out - z_in) * t
                # Gentle horizontal sweep so inner nose tip leads slightly ahead of outer wing
                xx = x_in + (x_out - x_in) * (t ** 1.25)
                frow.append((xx, yy, s * zz))
                brow.append((xx - thick, yy, s * zz))
            f_rows.append(frow)
            b_rows.append(brow)

        # Front light silver-grey face + dark recessed back face
        for a, b, ab, bb in zip(f_rows, f_rows[1:], b_rows, b_rows[1:]):
            m.strip("skirt", *((b, a) if s < 0 else (a, b)))
            m.strip("graphite", *((ab, bb) if s < 0 else (bb, ab)))
        # Bottom rolled lip closing front-to-back underneath
        m.strip("skirt", *((f_rows[-1], b_rows[-1]) if s < 0 else (b_rows[-1], f_rows[-1])))
        # Top cap
        m.strip("skirt", *((b_rows[0], f_rows[0]) if s < 0 else (f_rows[0], b_rows[0])))
        # Inner V-bevel edge wall facing coupler opening (clean thick stamped steel flange!)
        in_f = [row[0] for row in f_rows]
        in_b = [row[0] for row in b_rows]
        m.strip("skirt", *((in_b, in_f) if s < 0 else (in_f, in_b)))
        # Outer side cheek sweeping cleanly back toward bogie front (both outer visible face + dark inner backing)
        out_f = [row[-1] for row in f_rows]
        out_b = [(x_back, p[1], s * (hw - 0.02)) for p in out_f]
        m.strip("skirt", *((out_f, out_b) if s < 0 else (out_b, out_f)))
        out_fi = [(p[0] - thick, p[1], p[2] - s * 0.012) for p in out_f]
        out_bi = [(x_back, p[1], s * (hw - 0.032)) for p in out_f]
        m.strip("graphite", *((out_bi, out_fi) if s < 0 else (out_fi, out_bi)))
        # Mounting bracket gusset behind upper skirt shoulder
        m.box("graphite", (x_top + x_back) * 0.5, 0.945, s * ((nhw_top + hw) * 0.5), x_top - x_back, 0.07, hw - nhw_top + 0.02, 0.008)

    # Recessed dark under-bumper beam & coupler pocket backplate (visible behind the wide upper V-opening)
    m.box("graphite", x_top - 0.14, 0.96, 0, 0.24, 0.05, 2.44, 0.008)
    m.box("graphite", x_top - 0.24, 0.68, 0, 0.10, 0.48, 2 * nhw_top - 0.10, 0.010)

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
        m.tube("rubber", [(x_top - 0.08, 0.86, s * 0.30), (x_top + 0.02, 0.62, s * 0.32), (x_top - 0.04, 0.45, s * 0.24)], 0.015, 8)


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
