"""M1: 8 dynamic platform operational widget carriers for SENKIRO 3D v2.

All assets use glTF Y-Up metres, zero non-uniform scale, zero static timetable fakes:
1. atos-16-3color.glb   (housing [2.20, 0.56, 0.16], ATOS_window_off, Service_yoke)
2. atos-16-full.glb     (housing [2.32, 0.58, 0.16], ATOS_window_off, Service_yoke)
3. atos-24-full.glb     (housing [2.78, 0.78, 0.18], ATOS_window_off, Service_yoke)
4. atos-fpd-lcd.glb     (housing [2.42, 0.48, 0.10], ATOS_window_off, Service_yoke)
5. timing-display.glb   (Timing_bracket, timing_window_off, visor, dual cable glands, 1#下SG2 tag)
6. station-clock.glb    (zeroed pivots clock_hour / clock_minute / clock_second, no static hands)
7. signal-mast.glb      (independent emissive slots signal_lamp_red / signal_lamp_green)
8. conductor-repeater.glb (diamond conductor indicator with repeater_lamp_active + nameplate)
"""

from __future__ import annotations

from math import cos, pi, sin, sqrt, tau

from common import Part, get_or_create_material
from textures import (
    make_clock_face_material,
    make_off_led_material,
    make_repeater_nameplate_material,
    make_timing_asset_tag_material,
    make_weathered_material,
)


def _build_atos_carrier(
    *,
    width: float,
    height: float,
    depth: float,
    frame_border: float,
    recess_depth: float,
    bezel_ratio: tuple[float, float, float, float],
    cols: int,
    rows: int,
    is_lcd: bool,
    accent_hex: str | None,
    yoke_drop: float = 0.42,
    hood_protrusion: float = 0.032,
    double_rib: bool = False,
) -> None:
    """Build one hanging double-sided ATOS hardware cabinet with Service_yoke & ATOS_window_off."""
    mat_body = make_weathered_material(
        "mat_v2_atos_cabinet", "2B3037", seed=201, metallic=0.45, roughness=0.48, streak_strength=0.08
    )
    mat_bezel = get_or_create_material("mat_v2_atos_bezel", "15181D", metallic=0.22, roughness=0.34)
    mat_yoke = make_weathered_material(
        "mat_v2_galv_steel", "8E949A", seed=202, metallic=0.78, roughness=0.38, streak_strength=0.10
    )
    mat_bolt = get_or_create_material("mat_v2_dark_steel", "3C424A", metallic=0.82, roughness=0.42)
    mat_cable = get_or_create_material("mat_v2_cable_rubber", "1A1C20", metallic=0.0, roughness=0.78)
    mat_window = make_off_led_material(
        "ATOS_window_off",
        f"atos_off_{cols}x{rows}",
        cols=cols,
        rows=rows,
        tint_rgb=(26, 31, 38) if not is_lcd else (16, 20, 26),
        bezel_ratio=bezel_ratio,
        is_lcd=is_lcd,
    )

    cy = -(yoke_drop + height * 0.5)
    top_y = -yoke_drop
    bot_y = top_y - height

    # 1. Service_yoke (hanging twin steel rods, ceiling flanges, bolts, cable sleeve & saddle bar)
    yoke = Part()
    span_x = width * 0.36
    rod_r = 0.017 if not is_lcd else 0.013
    for sx in (-1.0, 1.0):
        rx = sx * span_x
        # Top ceiling flange anchored at Y = 0
        yoke.box(mat_yoke, rx, -0.008, 0.0, 0.12, 0.016, 0.12, bevel=0.006)
        for bx in (-0.04, 0.04):
            for bz in (-0.04, 0.04):
                yoke.cylinder(mat_bolt, (rx + bx, -0.024, bz), (rx + bx, -0.014, bz), 0.006, sides=6)
        # Main vertical hanger pipe + collar nut
        yoke.cylinder(mat_yoke, (rx, -0.016, 0.0), (rx, top_y + 0.018, 0.0), rod_r, sides=12)
        yoke.cylinder(mat_bolt, (rx, top_y + 0.045, 0.0), (rx, top_y + 0.018, 0.0), rod_r * 1.45, sides=8)
        # Lower saddle yoke U-clamp gripping cabinet top
        yoke.box(mat_yoke, rx, top_y + 0.012, 0.0, 0.085, 0.024, depth * 0.72, bevel=0.004)
    # Crossbar cable duct & flexible conduit drop into cabinet
    yoke.box(mat_yoke, 0.0, top_y + 0.06, 0.0, span_x * 2.04, 0.026, 0.032, bevel=0.004)
    yoke.tube(
        mat_cable,
        [
            (span_x - 0.08, -0.01, -0.025),
            (span_x - 0.08, top_y + 0.11, -0.03),
            (span_x - 0.14, top_y + 0.055, -0.015),
            (span_x - 0.14, top_y - 0.01, 0.0),
        ],
        0.022,
        n=8,
    )
    yoke.finish("Service_yoke")

    # 2. Main cabinet housing with stepped recessed bezel aperture (distinct per generation)
    housing = Part()
    core_depth = max(0.035, depth - recess_depth * 2.0)
    # Inner chassis core behind both display panes
    housing.box(mat_body, 0.0, cy, 0.0, width - frame_border * 1.2, height - frame_border * 1.2, core_depth)
    # Four perimeter outer chassis walls with chamfered edges
    housing.box(mat_body, 0.0, top_y - frame_border * 0.5, 0.0, width, frame_border, depth, bevel=0.005)
    housing.box(mat_body, 0.0, bot_y + frame_border * 0.5, 0.0, width, frame_border, depth, bevel=0.005)
    for sx in (-1.0, 1.0):
        housing.box(
            mat_body,
            sx * (width * 0.5 - frame_border * 0.5),
            cy,
            0.0,
            frame_border,
            height - frame_border * 2.0,
            depth,
            bevel=0.004,
        )
        # Side ventilation louvers / maintenance latches
        louver_count = 6 if height > 0.65 else 4
        for i in range(louver_count):
            ly = bot_y + height * (0.24 + 0.52 * i / max(1, louver_count - 1))
            housing.box(
                mat_bezel,
                sx * (width * 0.5 + 0.002),
                ly,
                0.0,
                0.006,
                0.014,
                depth * 0.52,
            )

    # Front & rear recessed dark anodized inner frame + subtle top anti-glare eyebrow lip
    inner_w = width - frame_border * 2.0
    inner_h = height - frame_border * 2.0
    lip_w = 0.016 if not is_lcd else 0.010
    for sz in (-1.0, 1.0):
        z_outer = sz * (depth * 0.5)
        z_mid = sz * (depth * 0.5 - recess_depth * 0.5)
        # Stepped dark bezel surround around the glass aperture
        housing.box(mat_bezel, 0.0, top_y - frame_border - lip_w * 0.5, z_mid, inner_w, lip_w, recess_depth)
        housing.box(mat_bezel, 0.0, bot_y + frame_border + lip_w * 0.5, z_mid, inner_w, lip_w, recess_depth)
        for sx in (-1.0, 1.0):
            housing.box(
                mat_bezel,
                sx * (inner_w * 0.5 - lip_w * 0.5),
                cy,
                z_mid,
                lip_w,
                inner_h - lip_w * 2.0,
                recess_depth,
            )
        # Upper glare hood overhang (prominent on classic 16-dot/24-dot LED boxes, minimal on FPD)
        if hood_protrusion > 0.008:
            housing.box(
                mat_body,
                0.0,
                top_y - 0.010,
                z_outer + sz * (hood_protrusion * 0.5),
                width - 0.01,
                0.016,
                hood_protrusion,
                bevel=0.003,
            )
        # Maintenance hinge knuckles along bottom edge
        for hx in (-width * 0.34, 0.0, width * 0.34):
            housing.box(mat_bolt, hx, bot_y - 0.006, sz * (depth * 0.38), 0.045, 0.012, 0.016)

    # Optional upper line-color header trim strip (16-full & 24-full modern JR East housings)
    if accent_hex:
        mat_accent = get_or_create_material("mat_v2_atos_accent", accent_hex, metallic=0.1, roughness=0.42)
        for sz in (-1.0, 1.0):
            housing.box(
                mat_accent,
                0.0,
                top_y - frame_border * 0.45,
                sz * (depth * 0.5 + 0.002),
                width - 0.04,
                0.014,
                0.004,
            )
    if double_rib:
        # Heavy-duty top stiffener bar for 24-dot Shinjuku/Shibuya multi-row unit
        housing.box(mat_bezel, 0.0, top_y + 0.012, 0.0, width * 0.88, 0.024, depth * 0.46, bevel=0.004)
    if is_lcd:
        # Slim chamfered cooling spine on FPD housing top/bottom
        housing.box(mat_bezel, 0.0, top_y - 0.005, 0.0, width * 0.72, 0.014, depth * 0.55)

    housing.finish("atos_housing")

    # 3. Recessed active display panes (+Z front, -Z back) carrying replaceable ATOS_window_off slot
    pane_w = inner_w - lip_w * 2.0 + 0.004
    pane_h = inner_h - lip_w * 2.0 + 0.004
    pane_z = depth * 0.5 - recess_depth + 0.002

    front = Part()
    front.uv_panel(mat_window, (0.0, cy, pane_z), pane_w, pane_h, facing="+Z")
    front.finish("atos_window_front")

    back = Part()
    back.uv_panel(mat_window, (0.0, cy, -pane_z), pane_w, pane_h, facing="-Z")
    back.finish("atos_window_back")


def build_atos_16_3color() -> None:
    _build_atos_carrier(
        width=2.20,
        height=0.56,
        depth=0.16,
        frame_border=0.042,
        recess_depth=0.026,
        bezel_ratio=(0.088, 0.088, 0.175, 0.175),
        cols=48,
        rows=10,
        is_lcd=False,
        accent_hex=None,
        hood_protrusion=0.042,
    )


def build_atos_16_full() -> None:
    _build_atos_carrier(
        width=2.32,
        height=0.58,
        depth=0.16,
        frame_border=0.034,
        recess_depth=0.022,
        bezel_ratio=(0.072, 0.072, 0.150, 0.150),
        cols=56,
        rows=12,
        is_lcd=False,
        accent_hex="72B834",
        hood_protrusion=0.030,
    )


def build_atos_24_full() -> None:
    _build_atos_carrier(
        width=2.78,
        height=0.78,
        depth=0.18,
        frame_border=0.036,
        recess_depth=0.024,
        bezel_ratio=(0.058, 0.058, 0.122, 0.122),
        cols=64,
        rows=16,
        is_lcd=False,
        accent_hex="72B834",
        hood_protrusion=0.038,
        double_rib=True,
    )


def build_atos_fpd_lcd() -> None:
    _build_atos_carrier(
        width=2.42,
        height=0.48,
        depth=0.10,
        frame_border=0.022,
        recess_depth=0.011,
        bezel_ratio=(0.036, 0.036, 0.078, 0.078),
        cols=64,
        rows=16,
        is_lcd=True,
        accent_hex="3A424E",
        hood_protrusion=0.006,
    )


def build_timing_display() -> None:
    """出発時機表示器: pipe + U-bracket Timing_bracket + angled hood + dual glands + asset tag + timing_window_off."""
    mat_galv = make_weathered_material(
        "mat_v2_galv_steel", "8C9298", seed=301, metallic=0.76, roughness=0.40, streak_strength=0.10
    )
    mat_box = make_weathered_material(
        "mat_v2_timing_body", "333940", seed=302, metallic=0.38, roughness=0.52, streak_strength=0.10
    )
    mat_hood = get_or_create_material("mat_v2_hood_black", "191C21", metallic=0.25, roughness=0.48)
    mat_gland = get_or_create_material("mat_v2_brass_gland", "7E838A", metallic=0.82, roughness=0.34)
    mat_cable = get_or_create_material("mat_v2_cable_rubber", "16181C", metallic=0.0, roughness=0.82)
    mat_window = make_off_led_material(
        "timing_window_off",
        "timing_off_16x16",
        cols=16,
        rows=16,
        tint_rgb=(54, 30, 12),
        bezel_ratio=(0.10, 0.10, 0.10, 0.10),
        is_lcd=False,
    )
    mat_tag = make_timing_asset_tag_material("mat_v2_timing_tag")

    box_w, box_h, box_d = 0.36, 0.36, 0.24
    cy = -0.58  # box centre Y below hanger flange at Y=0

    # 1. Timing_bracket (hanger flange + vertical pole + U-shaped yoke wrapping cabinet sides)
    bracket = Part()
    bracket.box(mat_galv, 0.0, -0.008, 0.0, 0.14, 0.016, 0.14, bevel=0.005)
    for bx in (-0.048, 0.048):
        for bz in (-0.048, 0.048):
            bracket.cylinder(mat_gland, (bx, -0.022, bz), (bx, -0.012, bz), 0.006, sides=6)
    bracket.cylinder(mat_galv, (0.0, -0.016, 0.0), (0.0, cy + box_h * 0.5 + 0.06, 0.0), 0.022, sides=12)
    # Horizontal top bar of U-bracket
    u_top_y = cy + box_h * 0.5 + 0.055
    u_span = box_w + 0.068
    bracket.box(mat_galv, 0.0, u_top_y, 0.0, u_span, 0.024, 0.056, bevel=0.003)
    # Twin side arms going down to box pivot bolts
    for sx in (-1.0, 1.0):
        ax = sx * (u_span * 0.5 - 0.010)
        bracket.box(mat_galv, ax, (u_top_y + cy) * 0.5, 0.0, 0.020, (u_top_y - cy) + 0.04, 0.052, bevel=0.002)
        # Pivot bolt & washer clamping housing
        bracket.cylinder(mat_gland, (ax + sx * 0.018, cy, 0.0), (ax - sx * 0.024, cy, 0.0), 0.015, sides=8)
    bracket.finish("Timing_bracket")

    # 2. Cabinet housing + angled glare visor + dual bottom waterproof cable glands & pigtails
    housing = Part()
    housing.box(mat_box, 0.0, cy, 0.0, box_w, box_h, box_d, bevel=0.008)
    # Recessed black bezel ring on +Z front face
    housing.box(mat_hood, 0.0, cy + box_h * 0.5 - 0.016, box_d * 0.5 + 0.008, box_w - 0.012, 0.026, 0.020)
    housing.box(mat_hood, 0.0, cy - box_h * 0.5 + 0.016, box_d * 0.5 + 0.008, box_w - 0.012, 0.026, 0.020)
    for sx in (-1.0, 1.0):
        housing.box(mat_hood, sx * (box_w * 0.5 - 0.016), cy, box_d * 0.5 + 0.008, 0.026, box_h - 0.05, 0.020)

    # Angled anti-glare sun visor (deep top overhang + tapered side cheeks)
    z0 = box_d * 0.5
    z_top = z0 + 0.185
    z_bot = z0 + 0.055
    hw = box_w * 0.5 - 0.004
    hh = box_h * 0.5 - 0.004
    t = 0.008
    # Top visor plate
    housing.loft(
        mat_hood,
        [
            [(-hw, cy + hh, z0), (hw, cy + hh, z0), (hw, cy + hh - t, z0), (-hw, cy + hh - t, z0)],
            [(-hw, cy + hh - 0.018, z_top), (hw, cy + hh - 0.018, z_top), (hw, cy + hh - 0.018 - t, z_top), (-hw, cy + hh - 0.018 - t, z_top)],
        ],
    )
    # Tapered left & right visor cheeks
    for sx in (-1.0, 1.0):
        x_out = sx * hw
        x_in = sx * (hw - t)
        pts_cheek = [
            (x_out, cy + hh - 0.006, z0),
            (x_out, cy - hh + 0.04, z0),
            (x_out, cy - hh + 0.08, z_bot),
            (x_out, cy + hh - 0.020, z_top),
        ]
        pts_inner = [(x_in, y, z) for _, y, z in pts_cheek]
        if sx > 0:
            housing.loft(mat_hood, [pts_inner, pts_cheek])
        else:
            housing.loft(mat_hood, [pts_cheek, pts_inner])

    # Rear cooling ribs & mounting plate
    for i in range(4):
        ry = cy - 0.09 + i * 0.06
        housing.box(mat_hood, 0.0, ry, -box_d * 0.5 - 0.008, box_w * 0.72, 0.014, 0.016)

    # Dual bottom waterproof cable glands + smooth curved flexible conduit pigtails
    bot_y = cy - box_h * 0.5
    for sx in (-0.072, 0.072):
        housing.lathe(
            mat_gland,
            (sx, bot_y, -0.025),
            (0.0, -1.0, 0.0),
            [(0.0, 0.022), (0.014, 0.022), (0.020, 0.017), (0.044, 0.016), (0.052, 0.012)],
            n=12,
        )
        # Smooth multi-point arc routing from gland to rear service conduit
        arc_pts = [
            (sx, bot_y - 0.048, -0.025),
            (sx, bot_y - 0.088, -0.032),
            (sx * 1.04, bot_y - 0.112, -0.064),
            (sx * 1.04, bot_y - 0.105, -0.106),
            (sx * 0.96, bot_y - 0.068, -0.132),
            (sx * 0.92, bot_y - 0.010, -0.138),
        ]
        housing.tube(mat_cable, arc_pts, 0.017, n=10)
    housing.finish("timing_housing")

    # 3. Replaceable 16x16 amber LED display slot
    win = Part()
    win.uv_panel(mat_window, (0.0, cy, box_d * 0.5 + 0.002), box_w - 0.054, box_h - 0.054, facing="+Z")
    win.finish("timing_window_front")

    # 4. Original high-contrast asset ID sticker plate ('1#下SG2') on visible front visor eyebrow & side flank
    tag = Part()
    tag_y = bot_y - 0.034
    tag.box(mat_box, 0.0, tag_y, box_d * 0.5 + 0.024, 0.195, 0.074, 0.010, bevel=0.002)
    tag.uv_panel(mat_tag, (0.0, tag_y, box_d * 0.5 + 0.030), 0.186, 0.066, facing="+Z")
    # Small twin mounting tabs linking tag plate to housing chin
    for tx in (-0.065, 0.065):
        tag.box(mat_galv, tx, bot_y - 0.004, box_d * 0.5 + 0.014, 0.018, 0.022, 0.016)
    tag.finish("timing_asset_tag")


def build_station_clock() -> None:
    """Real moving-hand square platform clock with zeroed pivots clock_hour / clock_minute / clock_second."""
    mat_case = make_weathered_material(
        "mat_v2_clock_case", "30353C", seed=401, metallic=0.45, roughness=0.46, streak_strength=0.08
    )
    mat_bezel = get_or_create_material("mat_v2_clock_bezel", "AEB4BC", metallic=0.78, roughness=0.30)
    mat_yoke = make_weathered_material(
        "mat_v2_galv_steel", "8C9298", seed=402, metallic=0.76, roughness=0.40, streak_strength=0.10
    )
    mat_face = make_clock_face_material("mat_v2_clock_face")
    mat_hand_dark = get_or_create_material("mat_v2_clock_hand_dark", "14181E", metallic=0.25, roughness=0.35)
    mat_hand_red = get_or_create_material("mat_v2_clock_hand_red", "CC2622", metallic=0.12, roughness=0.32)
    mat_glass = get_or_create_material("mat_v2_clock_glass", "DCE6EC", metallic=0.05, roughness=0.08, alpha=0.16)

    cy = -0.58  # centre of clock face below hanger flange Y=0
    case_w, case_h, case_d = 0.44, 0.44, 0.13

    # 1. Clock housing + hanger pipe
    case = Part()
    # Hanger flange + vertical stem
    case.box(mat_yoke, 0.0, -0.008, 0.0, 0.13, 0.016, 0.13, bevel=0.005)
    case.cylinder(mat_yoke, (0.0, -0.016, 0.0), (0.0, cy + case_h * 0.5, 0.0), 0.019, sides=12)
    case.box(mat_yoke, 0.0, cy + case_h * 0.5 + 0.014, 0.0, 0.12, 0.028, 0.075, bevel=0.004)
    # Main chamfered square clock cabinet
    case.box(mat_case, 0.0, cy, 0.0, case_w, case_h, case_d, bevel=0.032)
    # Brushed aluminum front bezel frame (4 recessed strips around square dial window)
    f_z = case_d * 0.5 + 0.007
    bw = 0.028
    case.box(mat_bezel, 0.0, cy + case_h * 0.5 - bw * 0.5 - 0.008, f_z, case_w - 0.028, bw, 0.018, bevel=0.003)
    case.box(mat_bezel, 0.0, cy - case_h * 0.5 + bw * 0.5 + 0.008, f_z, case_w - 0.028, bw, 0.018, bevel=0.003)
    for sx in (-1.0, 1.0):
        case.box(mat_bezel, sx * (case_w * 0.5 - bw * 0.5 - 0.008), cy, f_z, bw, case_h - 0.068, 0.018, bevel=0.003)
    # Rear service access plate & cable entry
    case.box(mat_bezel, 0.0, cy, -case_d * 0.5 - 0.004, case_w * 0.65, case_h * 0.65, 0.008, bevel=0.004)
    case.finish("clock_housing")

    # 2. Dial face (no static hands!) + subtle protective glass cover
    face = Part()
    dial_z = case_d * 0.5 + 0.001
    face.uv_panel(mat_face, (0.0, cy, dial_z), 0.365, 0.365, facing="+Z")
    face.uv_panel(mat_glass, (0.0, cy, dial_z + 0.017), 0.365, 0.365, facing="+Z")
    face.finish("clock_face")

    # 3. Three independent zeroed-rotation hand pivots at dial centre (+Y = 12 o'clock, rotate around local Z)
    # Pivot Z positions layered cleanly in front of dial_z without z-fighting
    hour = Part()
    hour.box(mat_hand_dark, 0.0, 0.044, 0.0, 0.016, 0.112, 0.003, bevel=0.001)
    hour.cylinder(mat_hand_dark, (0.0, 0.0, -0.002), (0.0, 0.0, 0.003), 0.011, sides=12)
    hour.finish("clock_hour", pos=(0.0, cy, dial_z + 0.005), extras={"rotationAxis": "Z", "clockwiseSign": -1})

    minute = Part()
    minute.box(mat_hand_dark, 0.0, 0.060, 0.0, 0.011, 0.156, 0.0025, bevel=0.001)
    minute.cylinder(mat_hand_dark, (0.0, 0.0, -0.002), (0.0, 0.0, 0.003), 0.0085, sides=12)
    minute.finish("clock_minute", pos=(0.0, cy, dial_z + 0.009), extras={"rotationAxis": "Z", "clockwiseSign": -1})

    second = Part()
    second.box(mat_hand_red, 0.0, 0.056, 0.0, 0.0045, 0.184, 0.002)
    second.cylinder(mat_hand_red, (0.0, 0.0, -0.002), (0.0, 0.0, 0.0035), 0.006, sides=12)
    second.finish("clock_second", pos=(0.0, cy, dial_z + 0.013), extras={"rotationAxis": "Z", "clockwiseSign": -1})


def build_signal_mast() -> None:
    """JR platform-end departure signal mast with independent signal_lamp_red & signal_lamp_green slots."""
    mat_concrete = make_weathered_material(
        "mat_v2_concrete", "9A9892", seed=501, metallic=0.0, roughness=0.90, streak_strength=0.14
    )
    mat_galv = make_weathered_material(
        "mat_v2_galv_steel", "8B9298", seed=502, metallic=0.75, roughness=0.42, streak_strength=0.12
    )
    mat_hood = make_weathered_material(
        "mat_v2_signal_hood", "1F2329", seed=503, metallic=0.30, roughness=0.52, streak_strength=0.08
    )
    mat_rim = get_or_create_material("mat_v2_signal_trim", "E6E8E4", metallic=0.05, roughness=0.45)
    mat_red = get_or_create_material(
        "signal_lamp_red", "FF2418", metallic=0.0, roughness=0.14, emission_hex="FF2014", emission_strength=2.4
    )
    mat_amber = get_or_create_material(
        "signal_lamp_amber", "B86E14", metallic=0.0, roughness=0.18, emission_hex="FF9E1B", emission_strength=0.45
    )
    mat_green = get_or_create_material(
        "signal_lamp_green", "14D872", metallic=0.0, roughness=0.14, emission_hex="16F082", emission_strength=0.65
    )

    body = Part()
    # Concrete plinth anchored at Y = 0
    body.box(mat_concrete, 0.0, 0.14, 0.0, 0.56, 0.28, 0.56, bevel=0.02)
    # Galvanised steel flange + main mast pole (up to Y = 4.55 m)
    body.cylinder(mat_galv, (0.0, 0.28, 0.0), (0.0, 0.31, 0.0), 0.17, sides=12)
    body.cylinder(mat_galv, (0.0, 0.31, 0.0), (0.0, 4.52, 0.0), 0.068, sides=14)
    body.cylinder(mat_galv, (0.0, 4.52, 0.0), (0.0, 4.60, 0.0), 0.078, sides=14)

    # Side maintenance ladder along -Z back of mast (cleanly offset from front/left relay cabinet)
    for sx in (-0.13, 0.13):
        body.cylinder(mat_galv, (sx, 0.40, -0.24), (sx, 3.85, -0.24), 0.012, sides=8)
    for step_i in range(11):
        ry = 0.58 + step_i * 0.31
        body.cylinder(mat_galv, (-0.13, ry, -0.24), (0.13, ry, -0.24), 0.009, sides=8)
        if step_i % 3 == 0:
            body.box(mat_galv, 0.0, ry, -0.15, 0.28, 0.022, 0.18)

    # Lower relay/junction cabinet mounted on -X / +Z side of mast, completely clear of -Z ladder
    body.box(mat_galv, -0.20, 1.38, 0.06, 0.22, 0.42, 0.20, bevel=0.008)
    body.box(mat_galv, -0.09, 1.38, 0.04, 0.06, 0.34, 0.06)
    body.tube(
        mat_hood,
        [(-0.20, 1.59, 0.06), (-0.18, 1.72, 0.04), (-0.06, 1.78, 0.01)],
        0.024,
        n=8,
    )

    # Upper 3-aspect signal head offset slightly forward (+Z)
    head_y = 3.72
    head_z = 0.16
    # Mounting brackets from mast to signal head
    for by in (head_y - 0.36, head_y + 0.36):
        body.box(mat_galv, 0.0, by, 0.075, 0.16, 0.055, 0.16)
    # Elliptical/rounded vertical backing plate with white safety border
    body.box(mat_rim, 0.0, head_y, head_z - 0.025, 0.56, 1.16, 0.016, bevel=0.14)
    body.box(mat_hood, 0.0, head_y, head_z - 0.012, 0.51, 1.11, 0.020, bevel=0.12)
    # Signal housing drum
    body.box(mat_hood, 0.0, head_y, head_z - 0.10, 0.36, 0.96, 0.18, bevel=0.08)

    # Three cylindrical anti-glare hoods (top green, middle amber, bottom red)
    lamp_specs = [
        ("signal_lamp_green_mesh", mat_green, head_y + 0.28),
        ("signal_lamp_amber_mesh", mat_amber, head_y),
        ("signal_lamp_red_mesh", mat_red, head_y - 0.28),
    ]
    for _, _, ly in lamp_specs:
        # Solid-walled cylindrical anti-glare hood (outer + inner wall + rim, prevents light bleed)
        n_seg = 16
        r_out = 0.112
        r_in = 0.102
        ring0_o, ring1_o, ring0_i, ring1_i = [], [], [], []
        for j in range(n_seg):
            ang = tau * j / n_seg
            dx = cos(ang)
            dy = sin(ang)
            depth_here = 0.22 if dy >= -0.15 else 0.075
            ring0_o.append((dx * r_out, ly + dy * r_out, head_z))
            ring1_o.append((dx * r_out, ly + dy * r_out, head_z + depth_here))
            ring0_i.append((dx * r_in, ly + dy * r_in, head_z))
            ring1_i.append((dx * r_in, ly + dy * r_in, head_z + depth_here))
        body.loft(mat_hood, [ring0_o, ring1_o], cap_start=False, cap_end=False, smooth=True)
        body.loft(mat_hood, [ring1_i, ring0_i], cap_start=False, cap_end=False, smooth=True)
        body.loft(mat_hood, [ring1_o, ring1_i], cap_start=False, cap_end=False, smooth=False)
        # Inner lens bezel collar
        body.lathe(
            mat_hood,
            (0.0, ly, head_z - 0.004),
            (0.0, 0.0, 1.0),
            [(0.0, 0.102), (0.022, 0.102), (0.022, 0.084), (0.004, 0.084)],
            n=16,
            cap_start=False,
            cap_end=False,
        )

    body.finish("signal_mast_body")

    # Separate convex Fresnel lens meshes seated cleanly inside collar with clear gap to hood
    for node_name, mat_lamp, ly in lamp_specs:
        lens = Part()
        lens.lathe(
            mat_lamp,
            (0.0, ly, head_z + 0.008),
            (0.0, 0.0, 1.0),
            [(0.0, 0.082), (0.014, 0.076), (0.024, 0.050), (0.029, 0.004)],
            n=16,
            cap_start=False,
            cap_end=True,
        )
        lens.finish(node_name)


def build_conductor_repeater() -> None:
    """Diamond-shaped conductor departure repeater ('下非K2 / 車掌用') with emissive lamp slot."""
    mat_galv = make_weathered_material(
        "mat_v2_galv_steel", "8B9298", seed=601, metallic=0.76, roughness=0.40, streak_strength=0.10
    )
    mat_case = make_weathered_material(
        "mat_v2_repeater_case", "23272D", seed=602, metallic=0.35, roughness=0.48, streak_strength=0.08
    )
    mat_cable = get_or_create_material("mat_v2_cable_rubber", "16181C", metallic=0.0, roughness=0.80)
    mat_lamp = get_or_create_material(
        "repeater_lamp_active", "F8F5E4", metallic=0.0, roughness=0.16, emission_hex="FFF4C8", emission_strength=2.2
    )
    mat_plate = make_repeater_nameplate_material("mat_v2_repeater_plate")

    cy = -0.54  # diamond centre below hanger Y=0
    diag_r = 0.25  # half-diagonal (~0.35 m square rotated 45 deg)
    depth = 0.14

    # 1. Hanger pipe & mounting bracket
    br = Part()
    br.box(mat_galv, 0.0, -0.008, 0.0, 0.12, 0.016, 0.12, bevel=0.005)
    br.cylinder(mat_galv, (0.0, -0.016, 0.0), (0.0, cy + diag_r - 0.02, 0.0), 0.018, sides=12)
    br.box(mat_galv, 0.0, cy + diag_r - 0.03, -0.02, 0.09, 0.06, 0.08, bevel=0.003)
    # Lower bracket bar fixed cleanly BEHIND nameplate (-Z) so front text is 100% unobstructed
    br.box(mat_galv, 0.0, cy - diag_r - 0.042, -0.014, 0.034, 0.095, 0.014)
    br.finish("repeater_bracket")

    # 2. 45-degree rotated diamond steel cabinet + flared anti-glare hood
    housing = Part()
    outer_pts = [(0.0, cy + diag_r), (diag_r, cy), (0.0, cy - diag_r), (-diag_r, cy)]
    inner_r = diag_r - 0.035
    inner_pts = [(0.0, cy + inner_r), (inner_r, cy), (0.0, cy - inner_r), (-inner_r, cy)]
    # Main body extrusion along Z
    housing.extrude_xy(mat_case, outer_pts, -depth * 0.5, depth * 0.5)
    # Forward hood skirt around all 4 angled sides of the diamond
    z_f = depth * 0.5
    z_hood = z_f + 0.085
    hood_outer = [(x * 1.02, y) for x, y in outer_pts]
    housing.loft(
        mat_case,
        [
            [(x, y, z_f) for x, y in outer_pts],
            [(x, y, z_hood) for x, y in hood_outer],
        ],
        cap_start=False,
        cap_end=False,
    )
    housing.loft(
        mat_case,
        [
            [(x, y, z_hood) for x, y in inner_pts],
            [(x, y, z_f) for x, y in inner_pts],
        ],
        cap_start=False,
        cap_end=False,
    )
    # Join front rim lip between outer & inner hood edges
    for i in range(4):
        j = (i + 1) % 4
        housing.quad(
            mat_case,
            (*hood_outer[i], z_hood),
            (*hood_outer[j], z_hood),
            (*inner_pts[j], z_hood),
            (*inner_pts[i], z_hood),
        )
    # Rear cable gland pigtail
    housing.tube(
        mat_cable,
        [(0.0, cy - 0.06, -depth * 0.5), (0.0, cy - 0.14, -depth * 0.5 - 0.05), (0.0, cy + 0.18, -depth * 0.5 - 0.05)],
        0.016,
        n=8,
    )
    housing.finish("repeater_housing")

    # 3. Active white/warm LED lamp array (3-dot horizontal repeater indicator bar inside diamond)
    lamps = Part()
    # Backing glass disc + 3 glowing optical lenses
    for lx in (-0.075, 0.0, 0.075):
        lamps.lathe(
            mat_lamp,
            (lx, cy, z_f + 0.002),
            (0.0, 0.0, 1.0),
            [(0.0, 0.028), (0.010, 0.025), (0.016, 0.014), (0.018, 0.002)],
            n=14,
            cap_start=False,
            cap_end=True,
        )
    lamps.finish("repeater_lamp_panel")

    # 4. Crisp nameplate ('下非K2 / 車掌用') below the diamond housing
    plate = Part()
    py = cy - diag_r - 0.085
    plate.box(mat_galv, 0.0, py, 0.0, 0.25, 0.095, 0.010, bevel=0.002)
    plate.uv_panel(mat_plate, (0.0, py, 0.006), 0.24, 0.086, facing="+Z")
    plate.finish("repeater_nameplate")


M1_ASSETS = {
    "atos-16-3color": {"build": build_atos_16_3color, "max_bytes": 120_000},
    "atos-16-full": {"build": build_atos_16_full, "max_bytes": 120_000},
    "atos-24-full": {"build": build_atos_24_full, "max_bytes": 140_000},
    "atos-fpd-lcd": {"build": build_atos_fpd_lcd, "max_bytes": 120_000},
    "timing-display": {"build": build_timing_display, "max_bytes": 120_000},
    "station-clock": {"build": build_station_clock, "max_bytes": 120_000},
    "signal-mast": {"build": build_signal_mast, "max_bytes": 140_000},
    "conductor-repeater": {"build": build_conductor_repeater, "max_bytes": 120_000},
}
