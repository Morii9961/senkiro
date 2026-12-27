"""Osaka Metro 400 series bespoke geometry (round 2 QA-hardened):
- Open-front satin-silver octagonal chamfered nose shell with deep emerald glowing rim
- 4-corner recessed dark diamond lamp pods mounted BETWEEN outer silver chamfer and green rim
  (7 white circular LEDs outer + 4 red tail optics inner)
- Real cut-out split windscreen panes over glossy black lower apron, twin inverted-V wipers,
  interior front destination LED (96x32) and white 406-01 front number (NO Expo headmark, NO M logo)
- Thin aerodynamic lower white corner deflector wings & Shibata tightlock coupler
- Lit glass-cockpit driving cab (central T-handle cleared below speedometer, TIMS + Toughpad framed)
- Full-height vertical door colour bands (green/blue/grey), clean blue/grey jambs, sliding leaf icons,
  high-contrast dark charcoal side car numbers clear of end windows, crew door window
- Underfloor charcoal equipment fairings, louvered HVAC roof pods (NO pantograph!), flat-seated antenna
- Detailed standard-gauge WS-400 third-rail collector shoe beam (SF box + HV tag + conduit + TOSHIBA shoe)
"""
import bmesh
import bpy
import kit
from kit import BOTH, UP, Batch, V, rounded

HALF_W = 1.400
SKIRT_Y = 0.925
EAVE_Y = 3.280
BEVEL_TOP_Y = 3.630
ROOF_TOP_Y = 3.735
BEVEL_Z = 1.058


def _recolor_doors_and_bands(car):
    """Swap outer door leaf paint material per door, add full-height vertical colour bands,
    sliding door-leaf pictograms, jamb liners, panel seams, and high-contrast car numbers."""
    cfg = car["om400"]
    door_colors = cfg["doorColors"]
    door_icons = cfg.get("doorIcons", {})
    door_xs = car["doors"]["x"]

    mat_green = kit.material("door_green")
    mat_decals = kit.material("decals")
    for idx, mat_key in enumerate(door_colors):
        if mat_key == "door_green":
            continue
        target_mat = kit.material(mat_key)
        for side in ("L", "R"):
            for letter in ("a", "b"):
                obj = bpy.data.objects.get(f"door_{side}{idx + 1}_{letter}")
                if not obj:
                    continue
                for slot in obj.material_slots:
                    if slot.material == mat_green:
                        slot.material = target_mat

    bands = Batch()
    decals = Batch()
    with kit.plain():
        for idx, (dx, mat_key) in enumerate(zip(door_xs, door_colors)):
            for s in BOTH:
                # 0.065 m painted vertical surround pillars + crisp panel seam lines
                for d in BOTH:
                    px = dx + d * (0.65 + 0.0325)
                    bands.box(mat_key, px, (SKIRT_Y + EAVE_Y) / 2, s * 1.3982, 0.065, EAVE_Y - SKIRT_Y, 0.0028)
                    # Thin dark vertical seam groove where coloured band meets silver skin
                    bands.box("sash", dx + d * 0.716, (SKIRT_Y + EAVE_Y) / 2, s * 1.3992, 0.004, EAVE_Y - SKIRT_Y, 0.0018)
                    if mat_key != "door_green":
                        bands.box(mat_key, dx + d * 0.653, 2.05, s * 1.384, 0.004, 1.86, 0.026)
                if mat_key != "door_green":
                    # Top jamb cap & rounded upper corner arcs seal green return completely (clear of door leaf 1.3661)
                    bands.box(mat_key, dx, 2.980, s * 1.386, 1.320, 0.014, 0.032)
                    from math import cos, pi, sin
                    for d in BOTH:
                        r_c = 0.065
                        arc = [(dx + d * (0.65 - r_c + r_c * sin(t)), 2.98 - r_c + r_c * cos(t))
                               for t in (i * pi / 16 for i in range(9))]
                        pts_c = [(dx + d * 0.655, 2.985)] + arc[::-1]
                        bands.solid(mat_key, *[[(a, b, s * e) for a, b in pts_c] for e in (1.370, 1.399)])
                bands.box(mat_key, dx, 3.13, s * 1.3982, 1.43, 0.30, 0.0028)
                bands.box(mat_key, dx, 1.0225, s * 1.3982, 1.43, 0.195, 0.0028)
                # Brushed stainless door sill strip right above bottom skirt edge
                bands.box("chrome", dx, 1.116, s * 1.396, 1.30, 0.024, 0.010)
                # Wrap painted colour band over the roof shoulder bevel
                p0 = [(dx - 0.715, EAVE_Y, s * 1.4002), (dx + 0.715, EAVE_Y, s * 1.4002),
                      (dx + 0.715, BEVEL_TOP_Y, s * (BEVEL_Z - 0.0014)),
                      (dx - 0.715, BEVEL_TOP_Y, s * (BEVEL_Z - 0.0014))]
                bands.face(mat_key, p0 if s > 0 else p0[::-1])

                # Weld door leaf pictograms directly into door_{side}{n}_{a|b} so they slide WITH the door!
                icon_kind = door_icons.get(str(idx))
                if icon_kind in ("access", "seat"):
                    for letter, d_off, rect, sz in (
                        ("a", +0.325,
                         [280, 192, 256, 256] if (icon_kind == "access" and s > 0)
                         else ([0, 192, 256, 256] if icon_kind == "access" else [840, 192, 256, 256]),
                         0.30 if icon_kind == "access" else 0.26),
                        ("b", -0.325,
                         [0, 192, 256, 256] if (icon_kind == "access" and s > 0)
                         else ([280, 192, 256, 256] if icon_kind == "access" else [840, 192, 256, 256]),
                         0.30 if icon_kind == "access" else 0.26),
                    ):
                        leaf_name = f"door_{'L' if s < 0 else 'R'}{idx + 1}_{letter}"
                        leaf_obj = bpy.data.objects.get(leaf_name)
                        if not leaf_obj:
                            continue
                        b_ic = Batch()
                        b_ic.plate((dx + d_off, 1.46, s * 1.3678), (s, 0, 0), sz, sz, rect, k="decals")
                        mesh = leaf_obj.data
                        if mat_decals.name not in [ms.name for ms in mesh.materials]:
                            mesh.materials.append(mat_decals)
                        mat_idx = [ms.name for ms in mesh.materials].index(mat_decals.name)
                        ox, oy, oz = leaf_obj.location
                        bm = bmesh.new()
                        bm.from_mesh(mesh)
                        uv_lay = bm.loops.layers.uv.verify()
                        vs = [bm.verts.new(V(p) - V((ox, oy, oz))) for p in b_ic.verts]
                        f = bm.faces.new(vs)
                        f.material_index = mat_idx
                        _, uvs = b_ic.attrs[0]
                        for loop, uv in zip(f.loops, uvs):
                            loop[uv_lay].uv = uv
                        bm.to_mesh(mesh)
                        bm.free()

                if icon_kind == "access":
                    # Small blue wheelchair+stroller sticker on OUTER (gangway-side) edge of door band!
                    st_x = dx - 0.88 if dx < 0 else dx + 0.88
                    decals.plate((st_x, 2.50, s * 1.402), (s, 0, 0), 0.16, 0.16,
                                 [1120, 192, 256, 256], k="decals")
                elif icon_kind == "priority":
                    st_x = dx + 0.88 if dx > 0 else dx - 0.88
                    decals.plate((st_x, 2.50, s * 1.402), (s, 0, 0), 0.20, 0.20,
                                 [560, 192, 256, 256], k="decals")

        # High-contrast dark charcoal side car numbers cleanly ABOVE end windows (y=3.06 m, NO window overlap!)
        rect = cfg["decalRect"]
        for s in BOTH:
            decals.plate((-8.28 if car.get("nose") else -8.18, 3.06, s * 1.402), (s, 0, 0),
                         0.44, 0.18, rect, k="decals")
            if not car.get("nose"):
                decals.plate((8.18, 3.06, s * 1.402), (s, 0, 0), 0.44, 0.18, rect, k="decals")

        # Flush metallic louver grilles high above windows 1 and 3
        for gx in cfg.get("grilles", []):
            for s in BOTH:
                bands.box("roof", gx, 3.10, s * 1.3995, 0.34, 0.10, 0.002, 0.001)
                for j in range(4):
                    bands.box("header_grey", gx, 3.07 + j * 0.018, s * 1.4008, 0.30, 0.008, 0.0018)

        # Cab crew door tall rounded-corner glass window (matches img_89_81kb.jpg!)
        if car.get("nose"):
            cd = car["crewDoor"]
            for s in BOTH:
                bands.box("sash", cd["x"], 2.48, s * 1.3995, 0.36, 0.88, 0.006, 0.03)
                bands.box("train_glass", cd["x"], 2.48, s * 1.4015, 0.31, 0.83, 0.004, 0.025)

    bands.emit("door_colour_bands")
    decals.emit("body_decals")


def _underfloor_fairing_and_hvac(car):
    """Dark charcoal continuous underfloor equipment skirt + detailed twin roof HVAC pods (NO pantograph!)."""
    cfg = car["om400"]
    x0, x1 = cfg["fairing"]
    uf = Batch()
    with kit.plain():
        length = x1 - x0
        xc = (x0 + x1) / 2
        uf.box("under_dark", xc, 0.638, 0.0, length, 0.576, 2.52, 0.02, 2)
        for s in BOTH:
            n_panels = 6
            pw = length / n_panels
            for i in range(1, n_panels):
                px = x0 + i * pw
                uf.box("sash", px, 0.638, s * 1.262, 0.014, 0.54, 0.008)
            for i in range(n_panels):
                px = x0 + (i + 0.5) * pw
                uf.box("bogie", px, 0.52, s * 1.264, 0.12, 0.04, 0.012, 0.003)
                if i in (1, 4):
                    for j in range(5):
                        uf.box("sash", px, 0.60 + j * 0.032, s * 1.264, 0.68, 0.014, 0.01)
    uf.emit("underfloor_equipment")

    # Twin low-profile light-grey HVAC pods with top recessed fan grilles & panel seams
    hvac = Batch()
    with kit.plain():
        for hx in (-3.6, 3.2 if car.get("nose") else 3.6):
            hvac.box("hvac", hx, 3.745, 0.0, 3.65, 0.10, 1.56, 0.03, 3)
            hvac.box("roof", hx, 3.798, 0.0, 3.40, 0.018, 1.32, 0.008)
            for fx in (-1.05, 0.0, 1.05):
                # Top fan recess rings & panel divider seams
                hvac.rod("sash", (hx + fx, 3.806, 0.0), (hx + fx, 3.812, 0.0), 0.34, 24)
                hvac.rod("bogie", (hx + fx, 3.812, 0.0), (hx + fx, 3.816, 0.0), 0.28, 24)
                hvac.box("hvac", hx + fx, 3.818, 0.0, 0.58, 0.004, 0.035)
                hvac.box("hvac", hx + fx, 3.818, 0.0, 0.035, 0.004, 0.58)
            for sx in (-0.52, 0.52):
                hvac.box("sash", hx + sx, 3.808, 0.0, 0.014, 0.006, 1.34)
            for s in BOTH:
                for gx in (-1.0, 0.0, 1.0):
                    hvac.box("sash", hx + gx, 3.755, s * 0.782, 0.68, 0.055, 0.008, 0.002)
    hvac.emit("hvac_units")


def _third_rail_collector(car):
    """Detailed brown insulated beam, SF junction box w/ bolt flange & HV tag & conduit,
    TOSHIBA collector shoe box w/ twin latches & slotted vertical paddle bracket, axlebox end-caps."""
    centers = car["bogies"]["centers"]
    wb_half = car["bogies"]["wheelbase"] / 2
    for b_idx, name in ((0, "bogie_rear"), (1, "bogie_front")):
        parent = bpy.data.objects.get(name)
        if not parent:
            continue
        bx = centers[b_idx]
        m = Batch()
        with kit.plain():
            # Axlebox end-cap detail rings on ALL cars
            for s in BOTH:
                for d in BOTH:
                    ax = bx + d * wb_half
                    m.rod("bogie_light", (ax, 0.43, s * 1.12), (ax, 0.43, s * 1.16), 0.125, 18)
                    m.rod("sash", (ax, 0.43, s * 1.16), (ax, 0.43, s * 1.175), 0.088, 16)
                    for i in range(6):
                        ang = i * 3.14159 / 3
                        from math import cos, sin
                        m.rod("chrome", (ax + 0.10 * cos(ang), 0.43 + 0.10 * sin(ang), s * 1.158),
                              (ax + 0.10 * cos(ang), 0.43 + 0.10 * sin(ang), s * 1.168), 0.009, 6)

            if car["om400"].get("collectorShoe"):
                for s in BOTH:
                    z_beam = s * 1.095
                    m.box("shoe_beam", bx, 0.34, z_beam, wb_half * 2 + 0.18, 0.085, 0.075, 0.012, 2)
                    for d in BOTH:
                        m.box("bogie_light", bx + d * wb_half, 0.39, s * 1.045, 0.19, 0.16, 0.14, 0.012, 2)
                    # Grey SF junction box with bolted lid, recessed flange & yellow HV warning triangle
                    m.box("shoe_box", bx - 0.38, 0.37, z_beam + s * 0.055, 0.32, 0.15, 0.11, 0.012, 2)
                    m.box("bogie", bx - 0.38, 0.37, z_beam + s * 0.112, 0.27, 0.11, 0.012, 0.004)
                    m.plate((bx - 0.38, 0.37, z_beam + s * 0.120), (s, 0, 0), 0.065, 0.065,
                            [820, 480, 128, 128], k="decals")
                    # Curved HV conduit connecting SF box to underbody
                    m.tube("bogie", rounded([(bx - 0.22, 0.37, z_beam + s * 0.05),
                                             (bx - 0.06, 0.34, z_beam + s * 0.04),
                                             (bx + 0.02, 0.56, s * 0.96)], 0.05, 4), 0.018, 8)
                    # Grey TOSHIBA collector shoe housing with twin latches & slotted vertical bracket
                    m.box("shoe_box", bx + 0.30, 0.35, z_beam + s * 0.065, 0.44, 0.165, 0.13, 0.012, 2)
                    for d in BOTH:
                        m.box("chrome", bx + 0.30 + d * 0.14, 0.36, z_beam + s * 0.132, 0.022, 0.07, 0.014, 0.004)
                        m.box("bogie", bx + 0.30 + d * 0.12, 0.29, z_beam + s * 0.115, 0.036, 0.14, 0.045, 0.006)
                    # Collector paddle bar over third rail
                    m.box("chrome", bx + 0.30, 0.225, z_beam + s * 0.15, 0.38, 0.030, 0.22, 0.008)
        m.emit(f"third_rail_shoe_{b_idx}", (bx, 0, 0), parent)


def _octagon_ring(x, y_bot, y_top, half_z, chamfer):
    """Counter-clockwise closed 8-vertex octagon in (y, z) placed at X."""
    return [
        (x, y_bot, -(half_z - chamfer)),
        (x, y_bot, +(half_z - chamfer)),
        (x, y_bot + chamfer, +half_z),
        (x, y_top - chamfer, +half_z),
        (x, y_top, +(half_z - chamfer)),
        (x, y_top, -(half_z - chamfer)),
        (x, y_top - chamfer, -half_z),
        (x, y_bot + chamfer, -half_z),
    ]


def _nose_and_lamps(car):
    """Iconic Osaka Metro 400 series open-front octagonal nose:
    - Outer satin-silver chamfered shell (NO solid cap blocking interior glass!)
    - 4 corner recessed dark-grey diamond pockets BETWEEN outer silver chamfer and green rim
    - Vivid deep emerald glowing green octagonal ring bordered by dark gaskets
    - Gloss-black lower apron + split tinted windscreen cutout + wipers + front LED + white 406-01
    - Slim aerodynamic white lower corner deflector wings & Shibata tightlock coupler.
    """
    m = Batch()
    glass = Batch()
    head_l, head_r = Batch(), Batch()
    tail_l, tail_r = Batch(), Batch()
    sign = Batch()
    front_decals = Batch()

    with kit.plain():
        x_body = 8.45
        x_tip = 9.0978  # Exact 18.2000 m lead length from -9.10 including mullion/bezel

        # Outer silver nose shell: OPEN BOTH ends so driver cab looks cleanly out the split windscreen!
        body_ring = _octagon_ring(x_body, SKIRT_Y, BEVEL_TOP_Y, HALF_W, 0.35)
        outer_front = _octagon_ring(x_tip - 0.015, 1.00, 3.68, 1.385, 0.52)
        m.join("silver_body", body_ring, outer_front)

        # Wide satin-silver chamfered bezel ring framing the 4 corner lamp pods & green rim
        silver_face_in = _octagon_ring(x_tip, 1.16, 3.52, 1.205, 0.50)
        gasket_out = _octagon_ring(x_tip - 0.004, 1.175, 3.505, 1.190, 0.495)
        green_out = _octagon_ring(x_tip - 0.006, 1.195, 3.485, 1.170, 0.49)
        green_in = _octagon_ring(x_tip - 0.006, 1.235, 3.445, 1.130, 0.475)
        gasket_in = _octagon_ring(x_tip - 0.012, 1.250, 3.430, 1.115, 0.47)
        mask_x = x_tip - 0.016  # 9.0838

        m.join("silver_body", outer_front, silver_face_in)
        m.join("sash", silver_face_in, gasket_out)
        m.join("bezel_green", gasket_out, green_out)
        m.join("bezel_green", green_out, green_in)
        m.join("sash", green_in, gasket_in)

        # Gloss-black inner octagon around windscreen cutout (NO full cap covering glass!):
        # Lower solid gloss-black nose apron (y = 1.250..2.040)
        apron = [
            (mask_x, 1.250, -(1.115 - 0.47)),
            (mask_x, 1.250, +(1.115 - 0.47)),
            (mask_x, 1.720, +1.115),
            (mask_x, 2.040, +1.115),
            (mask_x, 2.040, -1.115),
            (mask_x, 1.720, -1.115),
        ]
        m.face("mask_black", apron)
        # Side vertical black cheek strips beside windscreen (y=2.040..2.960)
        for s in BOTH:
            strip = [(mask_x, 2.040, s * 0.94), (mask_x, 2.040, s * 1.115),
                     (mask_x, 2.960, s * 1.115), (mask_x, 2.960, s * 0.94)]
            m.face("mask_black", strip if s > 0 else strip[::-1])
            # Upper corner black triangles framing chamfered windscreen top
            tri = [(mask_x, 2.960, s * 0.94), (mask_x, 2.960, s * 1.115), (mask_x, 3.30, s * 0.775)]
            m.face("mask_black", tri if s > 0 else tri[::-1])
        # Upper black brow strip above windscreen (y = 3.24..3.43)
        brow = [
            (mask_x, 3.24, -0.84),
            (mask_x, 3.24, +0.84),
            (mask_x, 3.43, +(1.115 - 0.47)),
            (mask_x, 3.43, -(1.115 - 0.47)),
        ]
        m.face("mask_black", brow)

        # Split central tinted windscreen panes (real window over cab interior!)
        win_x = mask_x + 0.002
        for s in BOTH:
            pts_w = [
                (win_x, 2.04, s * 0.025),
                (win_x, 2.04, s * 0.94),
                (win_x, 2.96, s * 0.94),
                (win_x, 3.24, s * 0.66),
                (win_x, 3.24, s * 0.025),
            ]
            glass.face("cab_glass", pts_w if s > 0 else pts_w[::-1])
        # Slim central black mullion & lower windscreen gasket
        m.box("sash", win_x + 0.005, 2.64, 0.0, 0.018, 1.24, 0.048, 0.006)
        m.box("sash", win_x + 0.004, 2.032, 0.0, 0.016, 0.028, 1.92, 0.004)

        # Twin inverted-V wipers
        for s, name in ((-1, "cab_wiper_left"), (1, "cab_wiper_right")):
            wp = Batch()
            wp.rod("sash", (win_x + 0.010, 2.06, s * 0.30), (win_x + 0.024, 2.06, s * 0.30), 0.018, 10)
            wp.tube("rubber", [(win_x + 0.022, 2.06, s * 0.30), (win_x + 0.020, 2.38, s * 0.16),
                               (win_x + 0.016, 2.70, s * 0.07)], 0.009, 8)
            wp.box("rubber", win_x + 0.016, 2.48, s * 0.13, 0.012, 0.56, 0.018, 0.003, tilt=s * 0.28)
            wp.emit(name)

        # Front destination LED (96x32) mounted right inside upper-right windscreen pane (viewer's right = -Z!)
        sign.box("frit", win_x - 0.012, 3.00, -0.45, 0.014, 0.19, 0.52, 0.006)
        sign.panel("front_dest", (win_x - 0.003, 3.00, -0.45), (0, 0, -1), UP, 0.48, 0.16)

        # Crisp white front car number 406-01 on lower-left gloss-black nose apron (viewer's left = +Z!)
        front_decals.plate((mask_x + 0.004, 1.62, 0.44), (0, 0, -1), 0.42, 0.17,
                           [1600, 0, 384, 160], k="decals")

        # 4 Corner recessed dark diamond lamp pockets BETWEEN outer silver chamfer & emerald green rim!
        for s_y, y_c in ((-1, 1.345), (1, 3.335)):
            for s_z in BOTH:
                z_c = s_z * 1.035
                hb = head_l if s_z < 0 else head_r
                tb = tail_l if s_z < 0 else tail_r
                ang_dir = V((0, s_y, s_z)).normalized()   # points outward toward corner tip
                diag = V((0, -s_y, s_z)).normalized()     # tangent along the 45° chamfer line
                # Recessed dark diamond pocket backing
                px = x_tip - 0.003
                d_pts = [
                    V((px, y_c, z_c)) + diag * 0.18 + ang_dir * 0.00,
                    V((px, y_c, z_c)) + diag * 0.00 + ang_dir * 0.09,
                    V((px, y_c, z_c)) - diag * 0.18 + ang_dir * 0.00,
                    V((px, y_c, z_c)) + diag * 0.00 - ang_dir * 0.09,
                ]
                m.face("sash", d_pts if (s_y * s_z < 0) else d_pts[::-1])
                # Outer row: 4 white circular LEDs along chamfer diagonal
                for i in range(4):
                    t = (i - 1.5) * 0.056
                    pos = V((px + 0.003, y_c, z_c)) + diag * t + ang_dir * 0.042
                    m.rod("bogie", (pos.x - 0.010, pos.y, pos.z), (pos.x + 0.002, pos.y, pos.z), 0.022, 14)
                    hb.panel("head", (pos.x + 0.004, pos.y, pos.z), (0, 0, -1), UP, 0.036, 0.036)
                # Inner row: 3 white circular LEDs staggered
                for i in range(3):
                    t = (i - 1.0) * 0.056
                    pos = V((px + 0.003, y_c, z_c)) + diag * t + ang_dir * 0.002
                    m.rod("bogie", (pos.x - 0.010, pos.y, pos.z), (pos.x + 0.002, pos.y, pos.z), 0.022, 14)
                    hb.panel("head", (pos.x + 0.004, pos.y, pos.z), (0, 0, -1), UP, 0.036, 0.036)
                # Innermost tail row: 4 circular red optics
                for i in range(4):
                    t = (i - 1.5) * 0.050
                    pos = V((px + 0.003, y_c, z_c)) + diag * t - ang_dir * 0.042
                    tb.rod("tail", (pos.x - 0.006, pos.y, pos.z), (pos.x + 0.005, pos.y, pos.z), 0.017, 12)

        # Cab side corner windows matching chamfered nose pillar
        for s in BOTH:
            m.box("sash", 8.54, 2.48, s * 1.396, 0.16, 0.88, 0.014, 0.005)
            glass.box("cab_glass", 8.54, 2.48, s * 1.392, 0.12, 0.82, 0.008)

        # Thin angled aerodynamic lower white corner deflector wings (matches front_406-18f.jpg!)
        for s in BOTH:
            m.box("deflector_white", 8.92, 0.72, s * 1.12, 0.11, 0.56, 0.24, 0.018, 2)
            m.box("sash", 8.86, 0.48, s * 1.10, 0.08, 0.18, 0.20, 0.01)

        # Recessed dark under-nose bay & Shibata tightlock coupler
        m.box("under_dark", 8.54, 0.66, 0.0, 0.34, 0.62, 1.80, 0.015)
        m.box("cast", 8.82, 0.62, 0.0, 0.58, 0.15, 0.19, 0.02)
        m.box("coupler", 9.14, 0.62, 0.0, 0.24, 0.22, 0.28, 0.03, 3)
        m.box("coupler", 9.24, 0.62, -0.06, 0.08, 0.18, 0.10, 0.02)
        m.box("coupler", 9.22, 0.45, 0.0, 0.16, 0.10, 0.20, 0.015)
        m.box("rubber", 9.27, 0.62, 0.0, 0.04, 0.15, 0.20, 0.012)
        for s in BOTH:
            m.tube("rubber", [(8.68, 0.56, s * 0.24), (8.90, 0.38, s * 0.26), (9.08, 0.42, s * 0.20)], 0.014, 8)

        # Cab radio dome antenna seated flat on roof centerline (clear of shoulder bevel!)
        m.rod("hvac", (7.10, ROOF_TOP_Y - 0.02, 0.0), (7.10, ROOF_TOP_Y + 0.12, 0.0), 0.11, 24, 0.075)
        m.box("sash", (7.10), ROOF_TOP_Y - 0.005, 0.0, 0.28, 0.025, 0.28, 0.01)

    m.emit("cab_front_assembly")
    glass.emit("cab_windscreen")
    head_l.emit("light_head_L")
    head_r.emit("light_head_R")
    tail_l.emit("light_tail_L")
    tail_r.emit("light_tail_R")
    sign.emit("sign_dest_front")
    front_decals.emit("front_decals")


def _cab_interior():
    """Lit glass-cockpit driving cab matching cab_409-07.jpg:
    - Recessed overhead cab ceiling lamp illuminating console & switches
    - T-handle lowered clear below center speedometer LCD bezel
    - Right-wing TIMS monitor + upper-right Toughpad tablet fully framed."""
    with kit.plain():
        cab = Batch()
        fy = 1.15
        # Wrap-around dark charcoal console
        cab.box("cab_console", 8.58, fy + 0.56, 0.0, 0.44, 0.36, 1.88, 0.03, 2)
        cab.box("cab_console", 8.50, fy + 0.72, 0.0, 0.32, 0.22, 1.56, 0.03, 2)
        cab.box("cab_console", 8.40, fy + 0.62, 0.64, 0.46, 0.28, 0.44, 0.03, 2)
        cab.box("chrome", 8.40, fy + 0.22, 0.0, 0.04, 0.42, 1.40, 0.01)
        # Left A-pillar intercom box & PA switch block
        cab.box("cab_wall", 8.60, fy + 1.00, -0.78, 0.14, 0.32, 0.14, 0.01)
        cab.box("red", 8.52, fy + 0.92, -0.78, 0.03, 0.05, 0.05, 0.008)
        # Recessed overhead cab dome light illuminating the dark console
        cab.box("lamp", 8.15, 3.24, 0.0, 0.40, 0.025, 0.70, 0.008)
        cab.emit("cab_interior")

        # Rear cab partition wall with glass window separating from saloon
        part = Batch()
        part.box("cab_wall", 7.45, 2.28, -0.76, 0.07, 2.24, 1.08)
        part.box("cab_wall", 7.45, 2.28, 0.76, 0.07, 2.24, 1.08)
        part.box("cab_wall", 7.45, 2.98, 0.0, 0.07, 0.84, 0.56)
        part.box("cab_wall", 7.45, 1.48, 0.0, 0.07, 0.68, 0.56)
        part.box("part_glass", 7.45, 2.18, 0.0, 0.02, 0.80, 0.52)
        part.emit("cab_partition")

        # Central T-handle single master controller lowered so it stays below center speedometer bezel!
        ctrl = Batch()
        ctrl.box("sash", 8.28, fy + 0.74, 0.0, 0.14, 0.06, 0.12, 0.01)
        ctrl.rod("arm_dark", (8.28, fy + 0.77, 0.0), (8.24, fy + 0.88, 0.0), 0.015, 12)
        ctrl.rod("cab_console", (8.24, fy + 0.88, -0.10), (8.24, fy + 0.88, 0.10), 0.020, 14)
        ctrl.emit("cab_master_controller", (8.28, fy + 0.74, 0.0), axis="Z")

        # Center speedometer LCD raised cleanly above T-bar (faces -X toward driver)
        ml = Batch()
        ml.box("cab_console", 8.43, fy + 1.05, -0.02, 0.014, 0.24, 0.36, 0.005, tilt=-0.30)
        ml.panel("cab_mfd_l", (8.419, fy + 1.05, -0.02), (0, 0, 1), (0.295, 0.955, 0), 0.33, 0.206)
        ml.emit("cab_mfd_left")

        # Right-wing TIMS monitor (faces -X, well inside framing!)
        mr = Batch()
        mr.box("cab_console", 8.38, fy + 0.98, 0.44, 0.014, 0.22, 0.32, 0.005, tilt=-0.30)
        mr.panel("cab_mfd_r", (8.369, fy + 0.98, 0.44), (0, 0, 1), (0.295, 0.955, 0), 0.29, 0.181)
        mr.emit("cab_mfd_right")

        # Console switches, emergency mushroom button & coiled handset silhouette
        for k in range(4):
            cab.rod("chrome", (8.40, fy + 0.84, -0.58 + k * 0.07), (8.36, fy + 0.87, -0.58 + k * 0.07), 0.012, 8)
        cab.rod("red", (8.36, fy + 0.85, -0.26), (8.32, fy + 0.88, -0.26), 0.022, 12)
        cab.box("sash", 8.34, fy + 0.80, 0.48, 0.08, 0.04, 0.16, 0.01)
        # Upper-right Toughpad timetable tablet on articulated arm (strictly behind x=8.45!)
        tb = Batch()
        tb.rod("sash", (8.48, fy + 1.08, 0.56), (8.40, fy + 1.24, 0.48), 0.014, 10)
        tb.box("cab_console", 8.39, fy + 1.28, 0.48, 0.016, 0.19, 0.27, 0.008, tilt=-0.18)
        tb.panel("cab_tablet", (8.38, fy + 1.28, 0.48), (0, 0, 1), (0.18, 0.984, 0), 0.24, 0.15)
        tb.emit("cab_mfd_tablet")

        # Driver seat
        seat = Batch()
        seat.box("bogie", 7.98, fy + 0.22, 0.0, 0.28, 0.44, 0.28, 0.02)
        seat.box("arm_dark", 7.98, fy + 0.46, 0.0, 0.46, 0.10, 0.46, 0.03)
        seat.box("arm_dark", 7.78, fy + 0.80, 0.0, 0.10, 0.58, 0.44, 0.03)
        seat.emit("cab_seat")


def build(car):
    _recolor_doors_and_bands(car)
    _underfloor_fairing_and_hvac(car)
    _third_rail_collector(car)
    if car.get("nose"):
        _nose_and_lamps(car)
        _cab_interior()
