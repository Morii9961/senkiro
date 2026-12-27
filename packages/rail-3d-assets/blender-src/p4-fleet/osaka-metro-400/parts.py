"""Osaka Metro 400 series bespoke geometry (silhouette-matched to front_406-18f.jpg & img_89_81kb.jpg):
- Rounded-corner sculpted octagonal spaceship front with smooth arched roof crown
- Steep ~45° diagonal chamfers, short horizontal top/bottom edges, narrow silver side cheeks
- Flush neon-emerald glowing green octagonal ring (NO black outer/inner trench!)
- Bold deep recessed rounded-rhomboid 4-corner lamp buckets (4+3 white LEDs outer, 4 red tail optics inner)
- Tall, wide split tinted windscreen hugging the green ring, compact black lower chin for 406-01,
  single clean inward-leaning wiper per pane, flush upper-right destination LED (96x32)
- Sleek tapered trapezoidal white corner deflector fins + airy open under-nose bay with crossbeam,
  twin rail-guard pads & detailed Shibata tightlock coupler (NO Expo headmark, NO Osaka Metro M logo)
- Continuous full-height door colour bands wrapped smoothly over the roof shoulder bevel & flat shoulder
  on node `om400_side_trim` (matches tools/fleet-lod/rules.ts SKIN whitelist!)
- Tall wide rounded cab quarter window, sleek crew door window (no protruding towel bars),
  compact high-contrast car numbers, shallower underfloor fairing, louvered HVAC roof pods (NO pantograph),
  detailed WS-400 third-rail collector shoe beam on collector cars (406, 401/403).
"""
from math import cos, pi, sin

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


def _arched_oct(x, y_bot, y_top, half_z, ch_x, ch_y, r=0.14, n=5, arch=0.08):
    """Smoothly rounded-corner octagon in (y, z) at X with optional arched top crown."""
    raw = [
        (y_bot, -(half_z - ch_x)),
        (y_bot, +(half_z - ch_x)),
        (y_bot + ch_y, +half_z),
        (y_top - ch_y, +half_z),
        (y_top, +(half_z - ch_x)),
        (y_top, -(half_z - ch_x)),
        (y_top - ch_y, -half_z),
        (y_bot + ch_y, -half_z),
    ]
    pts3 = [(y, z, 0.0) for y, z in raw]
    # Close loop smoothly with rounded corners
    ext = [pts3[-1], *pts3, pts3[0]]
    loop = rounded(ext, r, n)[1:-1]
    out = []
    half_top = max(0.05, half_z - ch_x)
    for p in loop:
        y, z = p.x, p.y
        # Gently arch the upper crown across Z so the front bezel matches the rounded carbody roof!
        if arch > 0 and y > y_top - 0.16:
            w = max(0.0, 1.0 - (abs(z) / (half_top + 0.18)) ** 2)
            t = max(0.0, min(1.0, (y - (y_top - 0.16)) / 0.16))
            y += arch * w * t
        out.append((x, y, z))
    return out


def _recolor_doors_and_bands(car):
    """Swap outer door leaf paint material per door, wrap full-height door colour bands cleanly
    OVER the roof shoulder bevel onto the roof edge, weld sliding door-leaf icons, add cab quarter window."""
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
                for d in BOTH:
                    px = dx + d * (0.65 + 0.0325)
                    bands.box(mat_key, px, (SKIRT_Y + EAVE_Y) / 2, s * 1.3992, 0.065, EAVE_Y - SKIRT_Y, 0.0036)
                    bands.box("sash", dx + d * 0.716, (SKIRT_Y + EAVE_Y) / 2, s * 1.4002, 0.0035, EAVE_Y - SKIRT_Y, 0.0018)
                    if mat_key != "door_green":
                        bands.box(mat_key, dx + d * 0.653, 2.05, s * 1.387, 0.004, 1.86, 0.024)
                if mat_key != "door_green":
                    bands.box(mat_key, dx, 2.980, s * 1.388, 1.320, 0.014, 0.026)
                    for d in BOTH:
                        r_c = 0.065
                        arc = [(dx + d * (0.65 - r_c + r_c * sin(t)), 2.98 - r_c + r_c * cos(t))
                               for t in (i * pi / 16 for i in range(9))]
                        pts_c = [(dx + d * 0.655, 2.985)] + arc[::-1]
                        bands.solid(mat_key, *[[(a, b, s * e) for a, b in pts_c] for e in (1.374, 1.399)])
                bands.box(mat_key, dx, 3.13, s * 1.3992, 1.43, 0.30, 0.0036)
                bands.box(mat_key, dx, 1.0225, s * 1.3992, 1.43, 0.195, 0.0036)
                bands.box("chrome", dx, 1.116, s * 1.396, 1.30, 0.024, 0.010)
                # Wrap painted colour band boldly OVER the true inset bevel & onto roof arch!
                # Cross-section measured from cross.glb body_shell (kit.inset shifts z=1.128 -> 1.1156!)
                wrap_prof = [
                    (3.2760, 1.4010),
                    (3.2810, 1.4024),
                    (3.6320, 1.1180),
                    (3.6455, 1.0580),
                    (3.6572, 0.9875),
                    (3.6682, 0.9168),
                    (3.6788, 0.8460),
                ]
                for (y0, z0), (y1, z1) in zip(wrap_prof[:-1], wrap_prof[1:]):
                    a0, b0 = (dx - 0.715, y0, s * z0), (dx + 0.715, y0, s * z0)
                    a1, b1 = (dx - 0.715, y1, s * z1), (dx + 0.715, y1, s * z1)
                    bands.face(mat_key, [a0, b0, b1, a1] if s > 0 else [b0, a0, a1, b1])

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
                    st_x = dx - 0.88 if dx < 0 else dx + 0.88
                    decals.plate((st_x, 2.50, s * 1.403), (s, 0, 0), 0.16, 0.16,
                                 [1120, 192, 256, 256], k="decals")
                elif icon_kind == "priority":
                    st_x = dx + 0.88 if dx > 0 else dx - 0.88
                    decals.plate((st_x, 2.50, s * 1.403), (s, 0, 0), 0.20, 0.20,
                                 [560, 192, 256, 256], k="decals")

        # Sleek, authentic compact side car numbers (img_89_81kb.jpg scale ~0.28 x 0.10 m, NO M logo!)
        rect = cfg["decalRect"]
        for s in BOTH:
            decals.plate((-8.40 if car.get("nose") else -8.18, 2.98, s * 1.402), (s, 0, 0),
                         0.30, 0.11, rect, k="decals")
            if not car.get("nose"):
                decals.plate((8.18, 2.98, s * 1.402), (s, 0, 0), 0.30, 0.11, rect, k="decals")

        # Rounded tall crew door glass window (clean flush handle, NO protruding towel bars!)
        if car.get("nose"):
            cd = car["crewDoor"]
            for s in BOTH:
                bands.box("sash", cd["x"], 2.48, s * 1.3995, 0.36, 0.88, 0.005, 0.045, 3)
                bands.box("train_glass", cd["x"], 2.48, s * 1.4015, 0.31, 0.83, 0.004, 0.04, 3)
                bands.box("sash", cd["x"] - 0.18, 1.88, s * 1.401, 0.04, 0.14, 0.004, 0.008)

    # Node named `om400_side_trim` so tools/fleet-lod/rules.ts automatically includes it in SKIN!
    bands.emit("om400_side_trim")
    decals.emit("body_decals")


def _underfloor_fairing_and_hvac(car):
    """Shallower matte charcoal underfloor fairing (y=0.45..0.925 m, clear of bogies!) + twin HVAC pods."""
    cfg = car["om400"]
    x0, x1 = cfg["fairing"]
    uf = Batch()
    with kit.plain():
        length = x1 - x0
        xc = (x0 + x1) / 2
        # Bottom edge y=0.45 m matches axle/hub height per img_89_81kb.jpg!
        uf.box("under_dark", xc, 0.688, 0.0, length, 0.475, 2.48, 0.02, 2)
        for s in BOTH:
            n_panels = 6
            pw = length / n_panels
            for i in range(1, n_panels):
                px = x0 + i * pw
                uf.box("sash", px, 0.688, s * 1.242, 0.012, 0.44, 0.006)
            for i in range(n_panels):
                px = x0 + (i + 0.5) * pw
                uf.box("bogie", px, 0.56, s * 1.244, 0.11, 0.036, 0.010, 0.003)
                if i in (1, 4):
                    for j in range(4):
                        uf.box("sash", px, 0.65 + j * 0.032, s * 1.244, 0.64, 0.013, 0.008)
    uf.emit("underfloor_equipment")

    # Twin low-profile light-grey HVAC pods centered along roof spine (NO pantograph!)
    hvac = Batch()
    with kit.plain():
        for hx in (-3.6, 3.2 if car.get("nose") else 3.6):
            hvac.box("hvac", hx, 3.745, 0.0, 3.65, 0.10, 1.56, 0.03, 3)
            hvac.box("roof", hx, 3.798, 0.0, 3.40, 0.018, 1.32, 0.008)
            for fx in (-1.05, 0.0, 1.05):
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
    """WS-400 brown insulated beam, SF junction box w/ HV tag & conduit, TOSHIBA collector shoe & latches."""
    centers = car["bogies"]["centers"]
    wb_half = car["bogies"]["wheelbase"] / 2
    for b_idx, name in ((0, "bogie_rear"), (1, "bogie_front")):
        parent = bpy.data.objects.get(name)
        if not parent:
            continue
        bx = centers[b_idx]
        m = Batch()
        with kit.plain():
            for s in BOTH:
                for d in BOTH:
                    ax = bx + d * wb_half
                    m.rod("bogie_light", (ax, 0.43, s * 1.12), (ax, 0.43, s * 1.16), 0.125, 18)
                    m.rod("sash", (ax, 0.43, s * 1.16), (ax, 0.43, s * 1.175), 0.088, 16)
                    for i in range(6):
                        ang = i * pi / 3
                        m.rod("chrome", (ax + 0.10 * cos(ang), 0.43 + 0.10 * sin(ang), s * 1.158),
                              (ax + 0.10 * cos(ang), 0.43 + 0.10 * sin(ang), s * 1.168), 0.009, 6)

            if car["om400"].get("collectorShoe"):
                for s in BOTH:
                    z_beam = s * 1.095
                    m.box("shoe_beam", bx, 0.34, z_beam, wb_half * 2 + 0.18, 0.085, 0.075, 0.012, 2)
                    for d in BOTH:
                        m.box("bogie_light", bx + d * wb_half, 0.39, s * 1.045, 0.19, 0.16, 0.14, 0.012, 2)
                    m.box("shoe_box", bx - 0.38, 0.37, z_beam + s * 0.055, 0.32, 0.15, 0.11, 0.012, 2)
                    m.box("bogie", bx - 0.38, 0.37, z_beam + s * 0.112, 0.27, 0.11, 0.012, 0.004)
                    m.plate((bx - 0.38, 0.37, z_beam + s * 0.120), (s, 0, 0), 0.065, 0.065,
                            [820, 480, 128, 128], k="decals")
                    m.tube("bogie", rounded([(bx - 0.22, 0.37, z_beam + s * 0.05),
                                             (bx - 0.06, 0.34, z_beam + s * 0.04),
                                             (bx + 0.02, 0.56, s * 0.96)], 0.05, 4), 0.018, 8)
                    m.box("shoe_box", bx + 0.30, 0.35, z_beam + s * 0.065, 0.44, 0.165, 0.13, 0.012, 2)
                    for d in BOTH:
                        m.box("chrome", bx + 0.30 + d * 0.14, 0.36, z_beam + s * 0.132, 0.022, 0.07, 0.014, 0.004)
                        m.box("bogie", bx + 0.30 + d * 0.12, 0.29, z_beam + s * 0.115, 0.036, 0.14, 0.045, 0.006)
                    m.box("chrome", bx + 0.30, 0.225, z_beam + s * 0.15, 0.38, 0.030, 0.22, 0.008)
        # Merge directly into bogie_rear / bogie_front so the collector shoe rotates with the
        # bogie on curves while keeping bogie children identical to near across far LODs (rules.ts).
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


def _nose_and_lamps(car):
    """Sleek Osaka Metro 400 series spacecraft front closely matched to front_406-18f.jpg:
    - Smooth arched roof crown & generously rounded octagon corners
    - Large ~45° upper/lower chamfers, short horizontal top/bottom edges, narrow silver cheeks
    - Flush vivid neon-emerald glowing green ring (NO black separation trenches!)
    - Large deep sculpted rounded-diamond corner lamp pods (4+3 white LEDs outer, 4 red tail inner)
    - Tall wide split windscreen hugging the green ring, compact black lower chin for 406-01,
      single crisp inward-leaning wiper arm per pane (NO X sticks!), flush front LED (96x32)
    - Tapered trapezoidal white corner deflectors & open under-nose bay with twin rail-guard pads.
    """
    m = Batch()
    glass = Batch()
    head_l, head_r = Batch(), Batch()
    tail_l, tail_r = Batch(), Batch()
    sign = Batch()
    front_decals = Batch()

    with kit.plain():
        x_body = 8.45
        x_tip = 9.0938  # Exact 18.2000 m lead length from -9.10 including mullion/bezel

        # Smooth rounded octagon transition from carbody (x=8.45) forward to front cowl (x=9.08)
        body_ring = _arched_oct(x_body, SKIRT_Y, BEVEL_TOP_Y, HALF_W, 0.36, 0.36, r=0.14, n=5, arch=0.105)
        outer_front = _arched_oct(x_tip - 0.012, 0.98, 3.63, 1.395, 0.66, 0.68, r=0.20, n=5, arch=0.10)
        # Inner ring of satin-silver cheek bezel giving 0.245 m wide chamfers for flush corner lamp pods!
        green_out = _arched_oct(x_tip, 1.18, 3.44, 1.21, 0.64, 0.65, r=0.18, n=5, arch=0.05)
        green_in = _arched_oct(x_tip, 1.23, 3.39, 1.16, 0.61, 0.62, r=0.17, n=5, arch=0.045)
        mask_x = x_tip - 0.008  # 9.0858
        mask_ring = _arched_oct(mask_x, 1.235, 3.385, 1.155, 0.605, 0.615, r=0.17, n=5, arch=0.045)

        m.join("silver_body", body_ring, outer_front)
        m.join("silver_body", outer_front, green_out)
        # Flush vivid emerald glowing ring (zero black outer/inner trenches!)
        m.join("bezel_green", green_out, green_in)
        m.join("mask_black", green_in, mask_ring)

        # Gloss-black inner face framing the tall, wide chamfered split windscreen!
        # Compact lower glossy-black chin (y=1.23..1.80) for white 406-01
        apron = [
            (mask_x, 1.22, -0.57), (mask_x, 1.22, +0.57),
            (mask_x, 1.80, +1.15), (mask_x, 1.80, -1.15),
        ]
        m.face("mask_black", apron)
        # Narrow uniform glossy-black vertical side cheeks hugging the inner green ring (1.04..1.16)
        for s in BOTH:
            cheek = [(mask_x, 1.80, s * 1.04), (mask_x, 1.80, s * 1.16),
                     (mask_x, 2.84, s * 1.16), (mask_x, 2.84, s * 1.04)]
            m.face("mask_black", cheek if s > 0 else cheek[::-1])
            # Upper corner black chamfer border tightly hugging windscreen top chamfer
            tri = [(mask_x, 2.84, s * 1.04), (mask_x, 2.84, s * 1.16),
                   (mask_x, 3.39, s * 0.60), (mask_x, 3.32, s * 0.54)]
            m.face("mask_black", tri if s > 0 else tri[::-1])
        # Slim upper glossy-black brow strip above windscreen (3.30..3.42)
        brow = [
            (mask_x, 3.30, -0.58), (mask_x, 3.30, +0.58),
            (mask_x, 3.42, +0.56), (mask_x, 3.42, -0.56),
        ]
        m.face("mask_black", brow)

        # Tall, wide split central windscreen panes hugging the green ring tightly!
        win_x = mask_x + 0.002
        for s in BOTH:
            pts_w = [
                (win_x, 1.80, s * 0.025),
                (win_x, 1.80, s * 1.04),
                (win_x, 2.84, s * 1.04),
                (win_x, 3.32, s * 0.56),
                (win_x, 3.32, s * 0.025),
            ]
            glass.face("cab_glass", pts_w if s > 0 else pts_w[::-1])
        # Slim central black vertical mullion & crisp lower sill molding
        m.box("sash", win_x + 0.004, 2.56, 0.0, 0.016, 1.54, 0.044, 0.006)
        m.box("sash", win_x + 0.003, 1.795, 0.0, 0.014, 0.028, 2.10, 0.004)

        # Compact realistic single wipers resting low across the windscreen (matching 406-18f.jpg!)
        for s, name in ((-1, "cab_wiper_left"), (1, "cab_wiper_right")):
            wp = Batch()
            wp.rod("sash", (win_x + 0.008, 1.825, s * 0.44), (win_x + 0.018, 1.825, s * 0.44), 0.016, 10)
            wp.tube("rubber", [(win_x + 0.016, 1.825, s * 0.44), (win_x + 0.014, 2.34, s * 0.25)], 0.009, 8)
            wp.tube("rubber", [(win_x + 0.014, 1.98, s * 0.39), (win_x + 0.013, 2.39, s * 0.23)], 0.012, 8)
            wp.emit(name)

        # Front destination LED (96x32) flush behind upper-right windscreen header (viewer's right = -Z)
        sign.box("frit", win_x - 0.010, 3.03, -0.42, 0.012, 0.20, 0.56, 0.006)
        sign.panel("front_dest", (win_x - 0.002, 3.03, -0.42), (0, 0, -1), UP, 0.52, 0.173)

        # Crisp compact white front car number 406-01 on lower-left glossy-black chin (viewer's left = +Z)
        front_decals.plate((mask_x + 0.004, 1.54, 0.42), (0, 0, -1), 0.34, 0.13,
                           [1600, 0, 384, 160], k="decals")

        # 4 sleek rounded-capsule corner lamp pods seated FLUSH inside the 0.245 m wide ~45° silver chamfers!
        # Zero overhang past outer silver bezel, zero touch onto emerald green ring!
        for s_y, y_c in ((-1, 1.410), (1, 3.225)):
            for s_z in BOTH:
                z_c = s_z * 0.985
                hb = head_l if s_z < 0 else head_r
                tb = tail_l if s_z < 0 else tail_r
                ang_dir = V((0, s_y, s_z)).normalized()
                diag = V((0, -s_y, s_z)).normalized()
                px = x_tip - 0.005
                # Rounded-corner stadium/capsule bezel pocket (0.36 m long x 0.17 m wide)
                raw_pts = [
                    V((px, y_c, z_c)) + diag * 0.18 + ang_dir * 0.085,
                    V((px, y_c, z_c)) - diag * 0.18 + ang_dir * 0.085,
                    V((px, y_c, z_c)) - diag * 0.18 - ang_dir * 0.085,
                    V((px, y_c, z_c)) + diag * 0.18 - ang_dir * 0.085,
                ]
                loc = [((p - V((px, y_c, z_c))).dot(diag), (p - V((px, y_c, z_c))).dot(ang_dir), 0.0) for p in raw_pts]
                ext = [loc[-1], *loc, loc[0]]
                cap_2d = rounded(ext, 0.055, 5)[1:-1]
                # Map back onto flat chamfer bezel face at x = px + 0.001
                ring_out = [V((px + 0.001, y_c, z_c)) + diag * p.x + ang_dir * p.y for p in cap_2d]
                ring_in = [V((px + 0.003, y_c, z_c)) + diag * (p.x * 0.88) + ang_dir * (p.y * 0.85) for p in cap_2d]
                cw = (s_y * s_z > 0)
                m.join("sash", ring_out, ring_in)
                m.face("mask_black", ring_in if cw else ring_in[::-1])
                # Outer row: 4 crisp white circular LED projectors
                for i in range(4):
                    t = (i - 1.5) * 0.056
                    pos = V((px + 0.005, y_c, z_c)) + diag * t + ang_dir * 0.042
                    m.rod("bogie", (pos.x - 0.006, pos.y, pos.z), (pos.x + 0.002, pos.y, pos.z), 0.022, 14)
                    hb.panel("head", (pos.x + 0.004, pos.y, pos.z), (0, 0, -1), UP, 0.036, 0.036)
                # Middle row: 3 staggered white circular LED projectors
                for i in range(3):
                    t = (i - 1.0) * 0.056
                    pos = V((px + 0.005, y_c, z_c)) + diag * t + ang_dir * 0.002
                    m.rod("bogie", (pos.x - 0.006, pos.y, pos.z), (pos.x + 0.002, pos.y, pos.z), 0.022, 14)
                    hb.panel("head", (pos.x + 0.004, pos.y, pos.z), (0, 0, -1), UP, 0.036, 0.036)
                # Inner row: 4 circular dark/red tail-lamp optics
                for i in range(4):
                    t = (i - 1.5) * 0.050
                    pos = V((px + 0.005, y_c, z_c)) + diag * t - ang_dir * 0.038
                    tb.rod("tail", (pos.x - 0.005, pos.y, pos.z), (pos.x + 0.005, pos.y, pos.z), 0.017, 12)

        # Flush cab corner quarter window conforming seamlessly to nose side taper (x=8.46..8.72)!
        for s in BOTH:
            q_back = [(8.46, 1.32, s * 1.4005), (8.46, 3.06, s * 1.4005)]
            q_front = [(8.72, 1.48, s * 1.3975), (8.72, 2.94, s * 1.3975)]
            f_out = [q_back[0], q_front[0], q_front[1], q_back[1]]
            m.face("sash", f_out if s > 0 else f_out[::-1])
            g_back = [(8.49, 1.36, s * 1.4018), (8.49, 3.02, s * 1.4018)]
            g_front = [(8.69, 1.51, s * 1.3990), (8.69, 2.91, s * 1.3990)]
            g_out = [g_back[0], g_front[0], g_front[1], g_back[1]]
            glass.face("cab_glass", g_out if s > 0 else g_out[::-1])

        # Integrated tapered white corner deflectors tucked cleanly inside the sloping lower chamfer!
        for s in BOTH:
            fin_top = [
                (8.46, 1.22, s * 1.385), (8.88, 1.37, s * 1.290),
                (8.88, 1.16, s * 1.070), (8.46, 1.02, s * 1.160),
            ]
            fin_bot = [
                (8.58, 0.50, s * 1.340), (8.85, 0.50, s * 1.280),
                (8.85, 0.50, s * 1.120), (8.58, 0.50, s * 1.180),
            ]
            m.solid("deflector_white", fin_bot, fin_top)

        # Airy open under-nose bay: silver-grey crossbeam, angled rail-guard brackets, Shibata coupler & air hose
        m.box("under_dark", 8.56, 0.88, 0.0, 0.28, 0.16, 1.92, 0.015)
        m.box("bogie_light", 8.64, 0.72, 0.0, 0.14, 0.10, 1.48, 0.01)
        for s in BOTH:
            m.tube("bogie", [(8.58, 0.74, s * 0.62), (8.62, 0.44, s * 0.68), (8.65, 0.26, s * 0.72)], 0.028, 8)
            m.box("sash", 8.67, 0.25, s * 0.72, 0.14, 0.09, 0.14, 0.010)
            for sy in (0.48, 0.68):
                m.box("chrome", 8.34, sy, s * 1.16, 0.32, 0.024, 0.12, 0.004)
        # Shibata tightlock coupler in lighter metallic grey (matching 406-18f.jpg!)
        m.box("cast", 8.72, 0.64, 0.0, 0.52, 0.14, 0.18, 0.02)
        m.box("bogie_light", 9.02, 0.64, 0.0, 0.24, 0.21, 0.28, 0.03, 3)
        m.box("bogie_light", 9.14, 0.64, -0.07, 0.09, 0.17, 0.10, 0.02)
        m.box("coupler", 9.12, 0.48, 0.0, 0.16, 0.09, 0.22, 0.015)
        m.box("rubber", 9.17, 0.64, 0.0, 0.04, 0.14, 0.19, 0.012)
        m.rod("chrome", (8.96, 0.52, -0.22), (8.96, 0.52, 0.10), 0.011, 8)
        m.tube("rubber", [(8.66, 0.58, -0.24), (8.84, 0.38, -0.26), (8.98, 0.44, -0.18)], 0.014, 8)
        m.tube("rubber", [(8.66, 0.58, 0.22), (8.80, 0.40, 0.24), (8.94, 0.46, 0.16)], 0.012, 8)

        # Cab radio dome antenna seated flat on roof centerline
        m.rod("hvac", (7.10, ROOF_TOP_Y - 0.02, 0.0), (7.10, ROOF_TOP_Y + 0.12, 0.0), 0.11, 24, 0.075)
        m.box("sash", 7.10, ROOF_TOP_Y - 0.005, 0.0, 0.28, 0.025, 0.28, 0.01)

    m.emit("cab_front_assembly")
    glass.emit("cab_windscreen")
    head_l.emit("light_head_L")
    head_r.emit("light_head_R")
    tail_l.emit("light_tail_L")
    tail_r.emit("light_tail_R")
    sign.emit("sign_dest_front")
    front_decals.emit("front_decals")


def _cab_interior():
    """Lit glass-cockpit driving cab matching cab_409-07.jpg."""
    with kit.plain():
        cab = Batch()
        fy = 1.15
        cab.box("cab_console", 8.58, fy + 0.56, 0.0, 0.44, 0.36, 1.88, 0.03, 2)
        cab.box("cab_console", 8.50, fy + 0.72, 0.0, 0.32, 0.22, 1.56, 0.03, 2)
        cab.box("cab_console", 8.40, fy + 0.62, 0.64, 0.46, 0.28, 0.44, 0.03, 2)
        cab.box("chrome", 8.40, fy + 0.22, 0.0, 0.04, 0.42, 1.40, 0.01)
        cab.box("cab_wall", 8.60, fy + 1.00, -0.78, 0.14, 0.32, 0.14, 0.01)
        cab.box("red", 8.52, fy + 0.92, -0.78, 0.03, 0.05, 0.05, 0.008)
        for k in range(4):
            cab.rod("chrome", (8.40, fy + 0.84, -0.58 + k * 0.07), (8.36, fy + 0.87, -0.58 + k * 0.07), 0.012, 8)
        cab.rod("red", (8.36, fy + 0.85, -0.26), (8.32, fy + 0.88, -0.26), 0.022, 12)
        cab.box("sash", 8.34, fy + 0.80, 0.48, 0.08, 0.04, 0.16, 0.01)
        cab.box("lamp", 8.15, 3.24, 0.0, 0.40, 0.025, 0.70, 0.008)
        cab.emit("cab_interior")

        part = Batch()
        part.box("cab_wall", 7.45, 2.28, -0.76, 0.07, 2.24, 1.08)
        part.box("cab_wall", 7.45, 2.28, 0.76, 0.07, 2.24, 1.08)
        part.box("cab_wall", 7.45, 2.98, 0.0, 0.07, 0.84, 0.56)
        part.box("cab_wall", 7.45, 1.48, 0.0, 0.07, 0.68, 0.56)
        part.box("part_glass", 7.45, 2.18, 0.0, 0.02, 0.80, 0.52)
        part.emit("cab_partition")

        ctrl = Batch()
        ctrl.box("sash", 8.28, fy + 0.74, 0.0, 0.14, 0.06, 0.12, 0.01)
        ctrl.rod("arm_dark", (8.28, fy + 0.77, 0.0), (8.24, fy + 0.88, 0.0), 0.015, 12)
        ctrl.rod("cab_console", (8.24, fy + 0.88, -0.10), (8.24, fy + 0.88, 0.10), 0.020, 14)
        ctrl.emit("cab_master_controller", (8.28, fy + 0.74, 0.0), axis="Z")

        ml = Batch()
        ml.box("cab_console", 8.43, fy + 1.05, -0.02, 0.014, 0.24, 0.36, 0.005, tilt=-0.30)
        ml.panel("cab_mfd_l", (8.419, fy + 1.05, -0.02), (0, 0, 1), (0.295, 0.955, 0), 0.33, 0.206)
        ml.emit("cab_mfd_left")

        mr = Batch()
        mr.box("cab_console", 8.38, fy + 0.98, 0.44, 0.014, 0.22, 0.32, 0.005, tilt=-0.30)
        mr.panel("cab_mfd_r", (8.369, fy + 0.98, 0.44), (0, 0, 1), (0.295, 0.955, 0), 0.29, 0.181)
        mr.emit("cab_mfd_right")

        tb = Batch()
        tb.rod("sash", (8.48, fy + 1.08, 0.56), (8.40, fy + 1.24, 0.48), 0.014, 10)
        tb.box("cab_console", 8.39, fy + 1.28, 0.48, 0.016, 0.19, 0.27, 0.008, tilt=-0.18)
        tb.panel("cab_tablet", (8.38, fy + 1.28, 0.48), (0, 0, 1), (0.18, 0.984, 0), 0.24, 0.15)
        tb.emit("cab_mfd_tablet")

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
