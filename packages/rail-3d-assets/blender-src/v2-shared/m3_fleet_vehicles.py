"""M3: 4 rolling-stock hero & multi-series sandbox consist GLBs (strictly outside packages/rolling-stock/**).

1. e235-cabin-bay-v2.glb      (<= 250 KB: dual recessed LED strips, mesh luggage racks, brushed handrails,
                               detailed seats/straps, two independent dynamic door LCD slots lcd_door_left / lcd_door_right)
2. e235-bogie-detail.glb      (<= 150 KB: close-up DT80/TR264 bogie with wheelset_1/wheelset_2, brake discs/calipers,
                               axle boxes, coil springs, air springs)
3. e233-0-consist.glb         (<= 180 KB: 10-car Chuo Rapid E233-0 orange-vermilion band sandbox consist)
4. n700s-sandbox-consist.glb  (<= 150 KB: 16-car Tokaido Shinkansen N700S dual-wing nose sandbox consist)
"""

from __future__ import annotations

from math import cos, pi, sin, tau

import bpy
import numpy as np

from common import Part, get_or_create_material, make_empty, xyz
from textures import _draw_text, _fill_rect, _hex, make_weathered_material, pack_texture_material


def _make_door_lcd_material(mat_name: str, label: str, accent_hex: str) -> bpy.types.Material:
    """Crisp original placeholder artwork for replaceable door-top dynamic LCD slots."""
    w, h = 256, 128
    img = np.full((h, w, 3), _hex("10151C"), dtype=np.uint8)
    _fill_rect(img, 0, 0, w, 36, _hex(accent_hex))
    _draw_text(img, w // 2, 18, label, 3, _hex("F6FAF6"), spacing=1)
    # Clean schematic line-route bar & stop dots (zero fabricated live schedule)
    _fill_rect(img, 20, 72, w - 20, 82, _hex(accent_hex))
    for i in range(5):
        cx = 34 + i * 47
        _fill_rect(img, cx - 7, 65, cx + 7, 89, _hex("F4F6F8"))
        _fill_rect(img, cx - 4, 68, cx + 4, 86, _hex(accent_hex))
    _fill_rect(img, 20, 106, w - 20, 114, _hex("323C48"))
    return pack_texture_material(
        mat_name,
        f"v2_{mat_name}",
        img,
        metallic=0.02,
        roughness=0.18,
        emission_strength=1.05,
    )


def build_e235_cabin_bay_v2() -> None:
    """Upgraded E235-000 single-window interior bay (glTF Y-Up, X in [-3.6, +3.6], floor Y = 1.13 m)."""
    mat_wall = get_or_create_material("mat_cabin_v2_wall_ivory", "EAE9E2", metallic=0.02, roughness=0.56)
    mat_ceiling = get_or_create_material("mat_cabin_v2_ceiling_white", "F2F2EC", metallic=0.02, roughness=0.52)
    mat_floor = make_weathered_material(
        "mat_cabin_v2_floor_grey", "72777E", seed=1601, metallic=0.02, roughness=0.76, streak_strength=0.07
    )
    mat_yellow_step = get_or_create_material("mat_cabin_v2_door_threshold", "E2B224", metallic=0.04, roughness=0.58)
    mat_pole = get_or_create_material("mat_cabin_v2_pole_brushed", "D4D9DF", metallic=0.90, roughness=0.22)
    mat_rack_frame = get_or_create_material("mat_cabin_v2_rack_alloy", "BFC6CE", metallic=0.86, roughness=0.28)
    mat_dark = get_or_create_material("mat_cabin_v2_bezel_dark", "1A1E24", metallic=0.25, roughness=0.36)
    mat_led = get_or_create_material(
        "mat_cabin_v2_led_strip", "F6FAFF", metallic=0.0, roughness=0.20, emission_hex="F4F9FF", emission_strength=2.1
    )
    mat_seat_green = make_weathered_material(
        "mat_cabin_v2_seat_fabric", "5F9E32", seed=1602, metallic=0.0, roughness=0.90, streak_strength=0.10
    )
    mat_seat_edge = get_or_create_material("mat_cabin_v2_seat_trim", "3D6A22", metallic=0.0, roughness=0.86)
    mat_strap = get_or_create_material("mat_cabin_v2_strap_green", "7EC038", metallic=0.0, roughness=0.52)
    mat_glass = get_or_create_material(
        "mat_cabin_v2_glass_inner", "D4E6E2", metallic=0.04, roughness=0.08, alpha=0.15
    )
    mat_lcd_left = _make_door_lcd_material("lcd_door_left", "YAMANOTE", "6EB630")
    mat_lcd_right = _make_door_lcd_material("lcd_door_right", "NEXT STOP", "1E6BB8")

    root = make_empty("e235_cabin_bay_v2")
    bay = make_empty("cabin_bay_root", parent=root)

    # 1. Floor, side walls, end gangway doors, contoured ceiling & HVAC linear vents
    shell = Part()
    # Continuous seamless floor deck (top at Y = 1.13 m)
    shell.box(mat_floor, 0.0, 1.110, 0.0, 7.20, 0.040, 2.80)
    for dx in (-2.47, 2.47):
        for sz in (-1.0, 1.0):
            shell.box(mat_yellow_step, dx, 1.132, sz * 1.26, 1.30, 0.004, 0.21)

    # End bulkheads with authentic stainless-framed glass gangway door at X = ±3.58 m
    for sx in (-1.0, 1.0):
        ex = sx * 3.58
        shell.box(mat_wall, ex, 2.23, -1.02, 0.04, 2.20, 0.76)
        shell.box(mat_wall, ex, 2.23, 1.02, 0.04, 2.20, 0.76)
        shell.box(mat_wall, ex, 3.16, 0.0, 0.04, 0.36, 1.28)
        # Brushed aluminum gangway door frame + glass window
        shell.box(mat_pole, ex, 2.06, -0.60, 0.05, 1.86, 0.07)
        shell.box(mat_pole, ex, 2.06, 0.60, 0.05, 1.86, 0.07)
        shell.box(mat_pole, ex, 2.97, 0.0, 0.05, 0.06, 1.24)
        shell.box(mat_pole, ex, 1.56, 0.0, 0.045, 0.84, 1.14)
        shell.uv_panel(mat_glass, (ex - sx * 0.01, 2.46, 0.0), 1.12, 0.96, facing="-X" if sx > 0 else "+X")

    # Contoured arched ceiling + central HVAC linear diffuser grille
    shell.box(mat_ceiling, 0.0, 3.355, 0.0, 7.20, 0.040, 2.80)
    shell.box(mat_ceiling, 0.0, 3.318, 0.0, 7.20, 0.036, 0.68)
    for vz in (-0.24, -0.18, -0.12, 0.12, 0.18, 0.24):
        shell.box(mat_dark, 0.0, 3.298, vz, 7.16, 0.008, 0.016)
    for sz in (-1.0, 1.0):
        shell.box(mat_wall, 0.0, 3.27, sz * 1.06, 7.20, 0.06, 0.66)

    # Side walls with full unobstructed window opening (X in [-1.02, 1.02], Y in [1.94, 2.90]) & twin doors
    for sz in (-1.0, 1.0):
        wz = sz * 1.36
        shell.box(mat_wall, 0.0, 1.535, wz, 3.64, 0.81, 0.05)
        shell.box(mat_wall, 0.0, 3.125, wz, 3.64, 0.45, 0.05)
        for dx in (-1.0, 1.0):
            shell.box(mat_wall, dx * 1.425, 2.42, wz, 0.80, 0.98, 0.05)
            shell.box(mat_wall, dx * 3.36, 2.24, wz, 0.48, 2.22, 0.05)
            shell.box(mat_wall, dx * 2.47, 3.165, wz, 1.32, 0.37, 0.05)
            for jx in (1.812, 3.128):
                shell.box(mat_pole, dx * jx, 2.055, sz * 1.34, 0.022, 1.85, 0.065)
            # Door header recessed black LCD carrier housing (X in [1.85, 3.09], strictly clear of luggage rack)
            shell.box(mat_dark, dx * 2.47, 3.145, sz * 1.312, 1.24, 0.285, 0.055, bevel=0.012)
        # Window sill ledge + clean top & bottom trim bars (NO bisecting mid bar!) + vertical pillar divider
        shell.box(mat_wall, 0.0, 1.93, sz * 1.30, 2.18, 0.048, 0.095, bevel=0.014)
        shell.box(mat_pole, 0.0, 1.955, sz * 1.335, 2.08, 0.030, 0.052)
        shell.box(mat_pole, 0.0, 2.90, sz * 1.335, 2.08, 0.030, 0.052)
        shell.box(mat_pole, 0.22, 2.428, sz * 1.345, 0.034, 0.92, 0.042)
        shell.uv_panel(mat_glass, (0.0, 2.428, sz * 1.375), 2.02, 0.92, facing="-Z" if sz > 0 else "+Z")
    shell.finish("cabin_shell", parent=bay)

    # 2. Dual recessed continuous LED ceiling light strips
    lights = Part()
    for sz in (-1.0, 1.0):
        lz = sz * 0.54
        lights.box(mat_pole, 0.0, 3.310, lz, 7.18, 0.064, 0.215)
        lights.box(mat_led, 0.0, 3.274, lz, 7.14, 0.016, 0.165)
        for rx in (-2.4, -0.8, 0.8, 2.4):
            lights.box(mat_pole, rx, 3.271, lz, 0.016, 0.018, 0.175)
    lights.finish("cabin_ceiling_lights", parent=bay)

    # 3. Metallic mesh luggage racks (strictly bounded within X in [-1.62, +1.62], never touching door LCDs!)
    racks = Part()
    for sz in (-1.0, 1.0):
        # Overhead strap rail spanning full bay and anchored cleanly into both end bulkheads at X = ±3.56
        racks.cylinder(mat_pole, (-3.56, 3.065, sz * 0.72), (3.56, 3.065, sz * 0.72), 0.018, sides=12)
        for hx in (-3.54, -2.47, -1.65, 0.0, 1.65, 2.47, 3.54):
            racks.cylinder(mat_pole, (hx, 3.065, sz * 0.72), (hx, 3.33, sz * 0.72), 0.016, sides=10)
            racks.cylinder(mat_rack_frame, (hx, 3.31, sz * 0.72), (hx, 3.335, sz * 0.72), 0.030, sides=10)

        # Metallic mesh luggage rack strictly between seat partitions (X in [-1.62, +1.62])
        racks.cylinder(mat_pole, (-1.62, 3.025, sz * 0.87), (1.62, 3.025, sz * 0.87), 0.014, sides=10)
        for i in range(6):
            rz = sz * (0.92 + i * 0.072)
            racks.cylinder(mat_rack_frame, (-1.60, 3.020, rz), (1.60, 3.020, rz), 0.006, sides=6)
        for i in range(13):
            rx = -1.56 + i * 0.26
            racks.cylinder(mat_rack_frame, (rx, 3.016, sz * 0.87), (rx, 3.024, sz * 1.32), 0.0055, sides=6)
        for bx in (-1.58, -0.52, 0.52, 1.58):
            racks.tube(
                mat_rack_frame,
                [(bx, 3.19, sz * 1.33), (bx, 3.04, sz * 1.24), (bx, 3.01, sz * 1.02), (bx, 3.025, sz * 0.87)],
                0.022,
                n=8,
            )
            racks.box(mat_rack_frame, bx, 3.19, sz * 1.335, 0.048, 0.082, 0.018)

        # Brushed curved vertical stanchion handrails + glass windbreak partitions
        for dx in (-1.0, 1.0):
            px = dx * 1.66
            racks.box(mat_wall, px, 1.69, sz * 1.06, 0.056, 0.86, 0.54, bevel=0.024)
            racks.box(mat_glass, px, 2.28, sz * 1.12, 0.014, 0.42, 0.40)
            racks.box(mat_strap, px, 1.75, sz * 0.785, 0.044, 0.66, 0.012)
            for gx in (dx * 0.68, px):
                curve = [
                    (gx, 1.44, sz * 0.89),
                    (gx, 1.54, sz * 0.77),
                    (gx, 1.68, sz * 0.715),
                    (gx, 2.74, sz * 0.705),
                    (gx, 3.065, sz * 0.72),
                    (gx, 3.025, sz * 0.87),
                ]
                racks.tube(mat_pole, curve, 0.035, n=10)
    racks.finish("cabin_racks_and_handrails", parent=bay)

    # 4. Contoured 7-passenger longitudinal seats
    seats = Part()
    for sz in (-1.0, 1.0):
        seats.box(mat_floor, 0.0, 1.32, sz * 1.16, 3.22, 0.38, 0.34, bevel=0.02)
        seats.box(mat_wall, 0.0, 1.50, sz * 1.08, 3.24, 0.075, 0.48, bevel=0.025)
        for i in range(-3, 4):
            sx = i * 0.46
            seats.box(mat_seat_edge, sx, 1.565, sz * 0.99, 0.448, 0.095, 0.44, bevel=0.032)
            seats.box(mat_seat_green, sx, 1.585, sz * 1.00, 0.432, 0.075, 0.40, bevel=0.026)
            seats.box(mat_seat_green, sx, 1.765, sz * 1.245, 0.440, 0.34, 0.115, bevel=0.032)
            seats.cylinder(mat_seat_edge, (sx - 0.224, 1.618, sz * 0.80), (sx - 0.224, 1.608, sz * 1.18), 0.005, sides=6)
    seats.finish("cabin_seats", parent=bay)

    # 5. Instanced E235 signature lime-green hanging hand straps (1 shared mesh x 10 instances)
    strap_part = Part()
    strap_part.box(mat_strap, 0.0, -0.090, 0.0, 0.036, 0.180, 0.012)
    strap_part.cylinder(mat_dark, (0.0, -0.150, -0.010), (0.0, -0.150, 0.010), 0.008, sides=8)
    ring_pts = []
    n_loop = 16
    for k in range(n_loop):
        a = tau * k / n_loop
        ring_pts.append((0.068 * cos(a), -0.242 + 0.068 * sin(a), 0.0))
    ring_pts.append(ring_pts[0])
    strap_part.tube(mat_strap, ring_pts, 0.020, n=6, caps=False)
    straps_group = make_empty("cabin_straps_instanced", parent=bay)
    shared_strap_mesh = None
    for sz, side in [(1.0, "L"), (-1.0, "R")]:
        for i in range(5):
            at = ((i - 2) * 0.54, 3.065, sz * 0.72)
            name = f"strap_{side}{i + 1}"
            if shared_strap_mesh is None:
                obj = strap_part.finish(name, pos=at, parent=straps_group)
                shared_strap_mesh = obj.data
            else:
                inst = bpy.data.objects.new(name, shared_strap_mesh)
                bpy.context.collection.objects.link(inst)
                inst.parent = straps_group
                inst.location = xyz(at)

    # 6. Two independent dynamic door-top LCD slots (lcd_door_left & lcd_door_right)
    lcd_left = Part()
    lcd_right = Part()
    for sz in (-1.0, 1.0):
        facing = "-Z" if sz > 0 else "+Z"
        pz = sz * 1.283
        for dx in (-2.47, 2.47):
            left_x = dx - sz * 0.295
            right_x = dx + sz * 0.295
            lcd_left.uv_panel(mat_lcd_left, (left_x, 3.145, pz), 0.545, 0.228, facing=facing)
            lcd_right.uv_panel(mat_lcd_right, (right_x, 3.145, pz), 0.545, 0.228, facing=facing)
    lcd_left.finish("lcd_door_left", parent=bay)
    lcd_right.finish("lcd_door_right", parent=bay)

    # 7. Sliding cabin door leaves compatible with v1 slideX contract
    for sz, side in [(1.0, "L"), (-1.0, "R")]:
        for dx, door_no in [(2.47, 2), (-2.47, 3)]:
            for k, suffix in [(1, "a"), (-1, "b")]:
                leaf = Part()
                lx = k * 0.012
                lz = sz * 1.392
                leaf.box(mat_dark, -k * 0.312, 0.925, lz, 0.024, 1.85, 0.022)
                leaf.box(mat_wall, lx, 0.425, lz, 0.625, 0.85, 0.022)
                leaf.box(mat_wall, lx, 1.810, lz, 0.625, 0.08, 0.022)
                for sk in (-1.0, 1.0):
                    leaf.box(mat_wall, lx + sk * 0.264, 1.310, lz, 0.098, 0.92, 0.022)
                leaf.uv_panel(mat_glass, (lx, 1.310, sz * 1.380), 0.43, 0.90, facing="-Z" if sz > 0 else "+Z")
                leaf.box(mat_pole, lx, 0.080, sz * 1.376, 0.625, 0.15, 0.010)
                leaf.finish(
                    f"cabin_door_{side}{door_no}_{suffix}",
                    pos=(dx + k * 0.325, 1.13, 0.0),
                    parent=bay,
                    extras={"slideX": k * 0.65},
                )


def build_e235_bogie_detail() -> None:
    """Close-up detailed DT80/TR264 bogie (railTop Y = 0, wheelbase 2.10 m, wheel dia 0.86 m, gauge 1.067 m)."""
    mat_frame = make_weathered_material(
        "mat_v2_bogie_frame", "2F343C", seed=1701, metallic=0.62, roughness=0.58, streak_strength=0.14
    )
    mat_wheel = get_or_create_material("mat_v2_wheel_steel", "8F969E", metallic=0.90, roughness=0.26)
    mat_disc = get_or_create_material("mat_v2_brake_disc", "A4AAB2", metallic=0.88, roughness=0.22)
    mat_caliper = get_or_create_material("mat_v2_brake_caliper", "4C525C", metallic=0.72, roughness=0.44)
    mat_spring = get_or_create_material("mat_v2_coil_spring", "22262C", metallic=0.55, roughness=0.52)
    mat_rubber = get_or_create_material("mat_v2_air_spring_rubber", "181A1F", metallic=0.02, roughness=0.82)
    mat_bolt = get_or_create_material("mat_v2_bogie_bolt", "7A8088", metallic=0.84, roughness=0.34)

    wheel_r = 0.430
    half_g = 0.5335
    half_wb = 1.050

    def make_wheelset(name: str, x_pos: float) -> None:
        ws = Part()
        ws.cylinder(mat_frame, (0.0, 0.0, -0.84), (0.0, 0.0, 0.84), 0.072, sides=16)
        for sz in (-1.0, 1.0):
            wz = sz * half_g
            profile = [
                (-0.070, 0.460), (-0.056, 0.460), (-0.044, wheel_r), (0.068, wheel_r),
                (0.068, 0.355), (0.040, 0.340), (0.040, 0.135), (0.062, 0.130),
                (-0.062, 0.130), (-0.040, 0.135), (-0.040, 0.350), (-0.070, 0.365),
            ]
            ws.lathe(mat_wheel, (0.0, 0.0, wz), (0.0, 0.0, sz), profile, n=24, cap_start=False, cap_end=False)
            dz = sz * (half_g - 0.155)
            ws.cylinder(mat_disc, (0.0, 0.0, dz - 0.024), (0.0, 0.0, dz + 0.024), 0.285, sides=22)
            ws.cylinder(mat_frame, (0.0, 0.0, dz - 0.028), (0.0, 0.0, dz + 0.028), 0.135, sides=16)
        ws.finish(name, pos=(x_pos, wheel_r, 0.0), extras={"spinAxis": "Z", "wheelRadiusM": wheel_r})

    make_wheelset("wheelset_1", half_wb)
    make_wheelset("wheelset_2", -half_wb)

    frame = Part()
    for sz in (-1.0, 1.0):
        fz = sz * 0.81
        frame.box(mat_frame, 0.0, 0.55, fz, 2.38, 0.17, 0.15, bevel=0.015)
        frame.box(mat_frame, 0.0, 0.44, fz, 1.18, 0.14, 0.16, bevel=0.012)
        for sx in (-1.0, 1.0):
            ax = sx * half_wb
            frame.box(mat_frame, ax, wheel_r, fz, 0.26, 0.24, 0.21, bevel=0.018)
            frame.cylinder(mat_bolt, (ax, wheel_r, fz + sz * 0.09), (ax, wheel_r, fz + sz * 0.135), 0.088, sides=12)
            for cx_off in (-0.175, 0.175):
                cx = ax + cx_off
                for ring_i in range(5):
                    ry = 0.405 + ring_i * 0.032
                    frame.cylinder(mat_spring, (cx, ry, fz), (cx, ry + 0.020, fz), 0.052, sides=12)
                frame.cylinder(mat_bolt, (cx, 0.39, fz), (cx, 0.56, fz), 0.022, sides=8)
            frame.cylinder(mat_caliper, (ax + sx * 0.02, 0.34, fz + sz * 0.125), (ax + sx * 0.02, 0.62, fz + sz * 0.125), 0.024, sides=10)
        frame.cylinder(mat_caliper, (-0.42, 0.48, fz + sz * 0.13), (0.42, 0.48, fz + sz * 0.13), 0.032, sides=10)

    for tx in (-0.34, 0.34):
        frame.box(mat_frame, tx, 0.45, 0.0, 0.16, 0.18, 1.56, bevel=0.012)
    frame.box(mat_frame, 0.0, 0.42, 0.0, 0.62, 0.22, 0.42, bevel=0.015)
    frame.cylinder(mat_bolt, (0.0, 0.53, 0.0), (0.0, 0.66, 0.0), 0.085, sides=14)
    frame.cylinder(mat_caliper, (0.0, 0.52, -0.45), (0.0, 0.52, 0.45), 0.026, sides=10)
    frame.finish("bogie_frame")

    air = Part()
    for sz in (-1.0, 1.0):
        az = sz * 0.81
        air.lathe(
            mat_rubber,
            (0.0, 0.635, az),
            (0.0, 1.0, 0.0),
            [(0.0, 0.22), (0.03, 0.265), (0.08, 0.278), (0.13, 0.258), (0.18, 0.272), (0.21, 0.235)],
            n=20,
        )
        air.cylinder(mat_bolt, (0.0, 0.620, az), (0.0, 0.642, az), 0.245, sides=20)
        air.cylinder(mat_bolt, (0.0, 0.840, az), (0.0, 0.872, az), 0.255, sides=20)
    air.finish("air_springs")

    calipers = Part()
    for sx in (-1.0, 1.0):
        cx = sx * (half_wb - 0.27)
        for sz in (-1.0, 1.0):
            cz = sz * (half_g - 0.155)
            calipers.box(mat_caliper, cx, wheel_r + 0.02, cz, 0.15, 0.21, 0.11, bevel=0.012)
            calipers.cylinder(mat_bolt, (cx - sx * 0.09, wheel_r + 0.04, cz), (cx + sx * 0.02, wheel_r + 0.04, cz), 0.044, sides=10)
    calipers.finish("brake_calipers")


def _build_e233_car_part(
    *,
    is_lead: bool,
    direction: float,
    has_panto: bool,
    mats: dict[str, bpy.types.Material],
) -> Part:
    """Build one E233-0 Chuo Rapid car mesh with accurate 4-door cadence & clean flush cab front."""
    p = Part()
    body_l = 19.56 if is_lead else 19.50
    w = 2.95
    floor_y = 1.13
    roof_y = 3.62
    body_h = roof_y - floor_y
    body_cy = (floor_y + roof_y) * 0.5

    # Continuous clean stainless steel carbody shell (eliminates roof seam gap on lead car)
    p.box(mats["body"], 0.0, body_cy, 0.0, body_l, body_h, w, bevel=0.055)

    if is_lead:
        front_x = direction * (body_l * 0.5)
        # Flush full-height FRP white/silver E233 front mask frame wrapping nose smoothly
        p.box(mats["body"], front_x - direction * 0.02, body_cy, 0.0, 0.08, body_h - 0.04, w - 0.04, bevel=0.04)
        # Flush black cab front visor + recessed windshield + distinct upper header strip for headlights & LED dest
        p.box(mats["mask"], front_x + direction * 0.018, 2.66, 0.0, 0.045, 1.48, w * 0.90, bevel=0.02)
        p.box(mats["glass"], front_x + direction * 0.042, 2.52, 0.0, 0.018, 0.92, w * 0.84)
        # Clear dedicated upper light/destination band (Y in [3.08, 3.34]) with crisp separation
        hl_mat = mats["head"] if direction > 0 else mats["tail"]
        for sz in (-1.0, 1.0):
            p.box(hl_mat, front_x + direction * 0.044, 3.20, sz * 0.96, 0.018, 0.17, 0.34)
        p.box(mats["dest"], front_x + direction * 0.044, 3.20, 0.0, 0.018, 0.19, 1.06)
        # Flush Chuo Rapid vermilion-orange chin stripe & roof eyebrow matching side bands seamlessly
        p.box(mats["orange"], front_x + direction * 0.020, 1.68, 0.0, 0.042, 0.42, w * 0.96, bevel=0.015)
        p.box(mats["orange"], front_x + direction * 0.018, 3.48, 0.0, 0.040, 0.14, w * 0.88, bevel=0.01)
        # Angled aerodynamic under-cab skirt (tapered loft, NOT a blocky grey slab) + compact Scharfenberg coupler
        sk_r0 = [
            (front_x - direction * 0.52, 0.34, -1.26), (front_x - direction * 0.52, 0.34, 1.26),
            (front_x - direction * 0.52, 1.12, 1.36), (front_x - direction * 0.52, 1.12, -1.36),
        ]
        sk_r1 = [
            (front_x - direction * 0.04, 0.42, -1.08), (front_x - direction * 0.04, 0.42, 1.08),
            (front_x - direction * 0.02, 1.12, 1.30), (front_x - direction * 0.02, 1.12, -1.30),
        ]
        if direction > 0:
            p.loft(mats["skirt"], [sk_r0, sk_r1])
        else:
            p.loft(mats["skirt"], [sk_r1, sk_r0])
        p.box(mats["dark"], front_x + direction * 0.14, 0.84, 0.0, 0.32, 0.16, 0.24)

    # Signature Chuo Rapid Orange Vermilion #1 (朱色1号) waist band & roofline band on both flanks
    door_xs = (
        [direction * x for x in (6.72, 2.47, -2.47, -7.41)]
        if is_lead
        else [7.41, 2.47, -2.47, -7.41]
    )
    for sz in (-1.0, 1.0):
        fz = sz * (w * 0.5 + 0.008)
        p.box(mats["orange"], 0.0, 1.68, fz, body_l - 0.08, 0.40, 0.016)
        p.box(mats["orange"], 0.0, 3.40, fz, body_l - 0.12, 0.13, 0.016)

        # Passenger window panels strictly between each pair of doors + end windows
        if is_lead:
            win_spans = [
                (direction * 8.65, 0.96),   # dedicated cab side window
                (direction * 4.60, 2.46),   # D1-D2 bay
                (0.0, 3.06),                # D2-D3 bay
                (-direction * 4.94, 3.06),  # D3-D4 bay
                (-direction * 8.74, 1.16),  # rear end window
            ]
            # Crew cab side access door outline ahead of D1
            p.box(mats["body"], direction * 8.05, 2.18, fz + sz * 0.004, 0.56, 1.88, 0.012)
        else:
            win_spans = [
                (8.74, 1.16),
                (4.94, 3.06),
                (0.0, 3.06),
                (-4.94, 3.06),
                (-8.74, 1.16),
            ]
        for wx, ww in win_spans:
            p.box(mats["glass"], wx, 2.54, fz, ww, 0.92, 0.016)

        # All 4 brushed stainless double-leaf passenger doors with twin door windows
        for dx in door_xs:
            p.box(mats["body"], dx, 2.18, fz + sz * 0.006, 1.30, 1.94, 0.014)
            for leaf_off in (-0.29, 0.29):
                p.box(mats["glass"], dx + leaf_off, 2.54, fz + sz * 0.014, 0.46, 0.88, 0.010)

    # Roof crown, AU726 HVAC unit & optional single-arm pantograph
    p.box(mats["roof"], 0.0, roof_y + 0.025, 0.0, body_l - 0.5, 0.07, w * 0.78)
    p.box(mats["hvac"], 0.0, roof_y + 0.21, 0.0, 4.4, 0.34, 1.48, bevel=0.04)
    if has_panto:
        px = -5.6
        p.box(mats["dark"], px, roof_y + 0.09, 0.0, 1.4, 0.10, 1.2)
        p.beam(mats["panto"], (px - 0.5, roof_y + 0.13, 0.0), (px + 0.65, roof_y + 0.62, 0.0), 0.06, 0.06)
        p.beam(mats["panto"], (px + 0.65, roof_y + 0.62, 0.0), (px - 0.25, roof_y + 1.12, 0.0), 0.05, 0.05)
        p.box(mats["panto"], px - 0.25, roof_y + 1.15, 0.0, 0.22, 0.06, 1.42)

    # Underfloor traction boxes & twin bogies grounded at Y = 0
    p.box(mats["dark"], 0.0, 0.76, 0.0, 9.6, 0.68, 2.24)
    for bx in (-6.9, 6.9):
        p.box(mats["dark"], bx, 0.56, 0.0, 2.45, 0.42, 2.18)
        for wx in (-1.05, 1.05):
            for sz in (-0.54, 0.54):
                p.cylinder(mats["wheel"], (bx + wx, 0.43, sz - 0.06), (bx + wx, 0.43, sz + 0.06), 0.43, sides=12)

    if not is_lead or direction < 0:
        p.box(mats["dark"], 9.86, 2.26, 0.0, 0.36, 2.12, 1.56)
    if not is_lead or direction > 0:
        p.box(mats["dark"], -9.86, 2.26, 0.0, 0.36, 2.12, 1.56)
    return p


def build_e233_0_consist() -> None:
    """10-car JR East Chuo Rapid E233-0 sandbox consist (200 m, instanced shared meshes, <= 180 KB)."""
    mats = {
        "body": get_or_create_material("mat_e233_stainless", "B8BFC6", metallic=0.84, roughness=0.28),
        "orange": get_or_create_material("mat_e233_chuo_orange", "EB5A28", metallic=0.08, roughness=0.34),
        "mask": get_or_create_material("mat_e233_cab_mask", "16191F", metallic=0.14, roughness=0.20),
        "glass": get_or_create_material("mat_e233_window_glass", "18242E", metallic=0.18, roughness=0.12),
        "roof": get_or_create_material("mat_e233_roof_grey", "868D96", metallic=0.18, roughness=0.72),
        "hvac": get_or_create_material("mat_e233_hvac", "AEB5BD", metallic=0.35, roughness=0.52),
        "skirt": get_or_create_material("mat_e233_skirt", "4A5058", metallic=0.45, roughness=0.48),
        "dark": get_or_create_material("mat_e233_underframe", "23272E", metallic=0.42, roughness=0.68),
        "wheel": get_or_create_material("mat_e233_wheel", "7E848C", metallic=0.86, roughness=0.32),
        "panto": get_or_create_material("mat_e233_pantograph", "727880", metallic=0.80, roughness=0.36),
        "head": get_or_create_material(
            "mat_e233_headlight", "FFF5DC", metallic=0.0, roughness=0.14, emission_hex="FFF4D2", emission_strength=2.4
        ),
        "tail": get_or_create_material(
            "mat_e233_taillight", "E0241C", metallic=0.0, roughness=0.18, emission_hex="E82018", emission_strength=1.8
        ),
        "dest": get_or_create_material(
            "mat_e233_led_dest", "FF7A28", metallic=0.0, roughness=0.22, emission_hex="FF7424", emission_strength=1.2
        ),
    }

    root = make_empty("e233_0_consist", extras={"carCount": 10, "pitchM": 20.0, "line": "chuo_rapid"})
    _build_e233_car_part(is_lead=True, direction=1.0, has_panto=False, mats=mats).finish(
        "car_1", pos=(90.0, 0.0, 0.0), parent=root
    )

    mid_plain_mesh = None
    mid_panto_mesh = None
    panto_cars = {2, 5, 8}
    for car_no in range(2, 10):
        cx = (5.5 - car_no) * 20.0
        has_panto = car_no in panto_cars
        if has_panto:
            if mid_panto_mesh is None:
                mid_panto_mesh = _build_e233_car_part(
                    is_lead=False, direction=1.0, has_panto=True, mats=mats
                ).finish(f"car_{car_no}", pos=(cx, 0.0, 0.0), parent=root).data
            else:
                inst = bpy.data.objects.new(f"car_{car_no}", mid_panto_mesh)
                bpy.context.collection.objects.link(inst)
                inst.parent = root
                inst.location = xyz((cx, 0.0, 0.0))
        else:
            if mid_plain_mesh is None:
                mid_plain_mesh = _build_e233_car_part(
                    is_lead=False, direction=1.0, has_panto=False, mats=mats
                ).finish(f"car_{car_no}", pos=(cx, 0.0, 0.0), parent=root).data
            else:
                inst = bpy.data.objects.new(f"car_{car_no}", mid_plain_mesh)
                bpy.context.collection.objects.link(inst)
                inst.parent = root
                inst.location = xyz((cx, 0.0, 0.0))

    _build_e233_car_part(is_lead=True, direction=-1.0, has_panto=False, mats=mats).finish(
        "car_10", pos=(-90.0, 0.0, 0.0), parent=root
    )


def _n700s_station_params(t: float) -> tuple[float, float, float, float]:
    """Smooth parametric N700S Supreme dual-wing nose envelope for t in [0, 1].

    Returns (half_width_m, y_bot_m, y_top_m, wing_ridge_m).
    Used identically by body shell, conformal blue stripes, canopy glass & wing headlights
    to guarantee ZERO clipping or floating protrusions.
    """
    hw0 = 1.68
    # Smooth cosine/polynomial nose taper with rounded duckbill tip
    if t <= 0.0:
        return (hw0, 0.38, 3.60, 0.0)
    ws = max(0.05, (1.0 - t ** 2.35) ** 0.55)
    # Canopy drops smoothly between t = 0.12 and t = 0.58 then flattens into sleek duckbill
    y_top = 0.88 + (3.60 - 0.88) * (1.0 - min(1.0, max(0.0, (t - 0.04) / 0.96)) ** 1.45)
    y_bot = 0.38 + 0.24 * (t ** 3.2)
    ridge = 0.10 * sin(pi * min(1.0, t / 0.88)) * (1.0 - t * 0.45)
    return (hw0 * ws, y_bot, y_top, ridge)


def _n700s_ring(x: float, hw: float, y_bot: float, y_top: float, ridge: float = 0.0) -> list[tuple[float, float, float]]:
    """12-point smooth cross-section ring (CW in Y-Z for outward +X loft)."""
    h = y_top - y_bot
    return [
        (x, y_bot, -hw * 0.72),
        (x, y_bot + h * 0.18, -hw * 0.98),
        (x, y_bot + h * 0.44, -hw),
        (x, y_bot + h * 0.72, -hw * 0.92),
        (x, y_top - h * 0.11 + ridge, -hw * 0.54),
        (x, y_top, -hw * 0.18),
        (x, y_top, hw * 0.18),
        (x, y_top - h * 0.11 + ridge, hw * 0.54),
        (x, y_bot + h * 0.72, hw * 0.92),
        (x, y_bot + h * 0.44, hw),
        (x, y_bot + h * 0.18, hw * 0.98),
        (x, y_bot, hw * 0.72),
    ]


def _n700s_side_z(hw: float, y_bot: float, y_top: float, y_val: float) -> float:
    """Exact lateral half-width Z on the N700S side hull at elevation y_val."""
    h = max(0.05, y_top - y_bot)
    f = min(1.0, max(0.0, (y_val - y_bot) / h))
    # Piecewise linear interpolation matching _n700s_ring side segments
    if f <= 0.18:
        k = f / 0.18
        return hw * (0.72 + 0.26 * k)
    if f <= 0.44:
        k = (f - 0.18) / 0.26
        return hw * (0.98 + 0.02 * k)
    if f <= 0.72:
        k = (f - 0.44) / 0.28
        return hw * (1.00 - 0.08 * k)
    k = (f - 0.72) / 0.28
    return hw * (0.92 - 0.38 * k)


def _add_conformal_ribbon(
    p: Part,
    mat: bpy.types.Material,
    xs: list[float],
    y_lows: list[float],
    y_highs: list[float],
    zs_low: list[float],
    zs_high: list[float],
    side_sign: float,
) -> None:
    """Add a 100% hull-conformal outward-facing ribbon strip along a curved nose or side."""
    for i in range(len(xs) - 1):
        p0 = (xs[i], y_lows[i], side_sign * zs_low[i])
        p1 = (xs[i + 1], y_lows[i + 1], side_sign * zs_low[i + 1])
        p2 = (xs[i + 1], y_highs[i + 1], side_sign * zs_high[i + 1])
        p3 = (xs[i], y_highs[i], side_sign * zs_high[i])
        # Ensure outward winding for both +Z and -Z flanks and both +X/-X directions
        dx = xs[i + 1] - xs[i]
        if (dx > 0 and side_sign > 0) or (dx < 0 and side_sign < 0):
            p.quad(mat, p0, p1, p2, p3, smooth=True)
        else:
            p.quad(mat, p1, p0, p3, p2, smooth=True)


def _build_n700s_car_part(
    *,
    is_lead: bool,
    direction: float,
    has_panto: bool,
    mats: dict[str, bpy.types.Material],
) -> Part:
    """Build one Tokaido Shinkansen N700S car with 100% conformal stripes, canopy & wing headlights."""
    p = Part()
    hw0, y_bot0, y_top0, _ = _n700s_station_params(0.0)

    if is_lead:
        rear_x = -direction * 12.50
        nose_base_x = direction * 4.15
        nose_len = 10.70

        # Smooth 11-station nose loft ending in rounded closed tip (no flat cut end)
        ts = [0.0, 0.12, 0.24, 0.36, 0.48, 0.60, 0.72, 0.83, 0.92, 0.975, 1.0]
        rings = [_n700s_ring(rear_x, hw0, y_bot0, y_top0)]
        for t in ts:
            hw, yb, yt, rg = _n700s_station_params(t)
            rings.append(_n700s_ring(nose_base_x + direction * (t * nose_len), hw, yb, yt, rg))
        if direction > 0:
            p.loft(mats["white"], rings, cap_start=True, cap_end=True, smooth=True)
        else:
            p.loft(mats["white"], list(reversed(rings)), cap_start=True, cap_end=True, smooth=True)

        # 100% conformal curved cockpit windshield skin matching exact top hull profile for t in [0.16, 0.36]
        cab_ts = [0.16, 0.22, 0.29, 0.36]
        cab_cols = [-0.52, -0.36, -0.18, 0.0, 0.18, 0.36, 0.52]
        cab_grid: list[list[tuple[float, float, float]]] = []
        for t in cab_ts:
            hw, yb, yt, rg = _n700s_station_params(t)
            cx = nose_base_x + direction * (t * nose_len)
            h = yt - yb
            row = []
            for fz in cab_cols:
                af = abs(fz)
                if af <= 0.18:
                    y_hull = yt
                else:
                    k = (af - 0.18) / (0.54 - 0.18)
                    y_hull = yt + k * (-0.11 * h + rg)
                row.append((cx + direction * 0.025, y_hull + 0.032, fz * hw))
            cab_grid.append(row)
        for i in range(len(cab_grid) - 1):
            for j in range(len(cab_cols) - 1):
                a, b, c, d = cab_grid[i][j], cab_grid[i][j + 1], cab_grid[i + 1][j + 1], cab_grid[i + 1][j]
                if direction > 0:
                    p.quad(mats["glass"], a, d, c, b, smooth=True)
                else:
                    p.quad(mats["glass"], a, b, c, d, smooth=True)

        # 100% conformal Supreme wing LED headlight blades hugging t in [0.54, 0.68] on upper wing ridge
        hl_mat = mats["head"] if direction > 0 else mats["tail"]
        hl_ts = [0.54, 0.61, 0.68]
        for sz in (-1.0, 1.0):
            xs_h, ylo_h, yhi_h, zlo_h, zhi_h = [], [], [], [], []
            for t in hl_ts:
                hw, yb, yt, _ = _n700s_station_params(t)
                h = yt - yb
                xs_h.append(nose_base_x + direction * (t * nose_len))
                y0 = yb + h * 0.56
                y1 = yb + h * 0.72
                ylo_h.append(y0)
                yhi_h.append(y1)
                zlo_h.append(_n700s_side_z(hw, yb, yt, y0) + 0.018)
                zhi_h.append(_n700s_side_z(hw, yb, yt, y1) + 0.018)
            _add_conformal_ribbon(p, hl_mat, xs_h, ylo_h, yhi_h, zlo_h, zhi_h, sz)

        # 100% conformal Tokaido double-blue waist stripes continuously sweeping from rear to t = 0.76
        stripe_ts = [0.0, 0.14, 0.28, 0.42, 0.56, 0.68, 0.78]
        for sz in (-1.0, 1.0):
            # Cabin straight section + smooth nose sweep in one unbroken ribbon!
            for y_base_lo, y_base_hi, drop_lo, drop_hi in [
                (1.76, 1.98, 0.80, 0.94),  # thick upper blue stripe
                (1.50, 1.59, 0.66, 0.72),  # slim lower blue stripe
            ]:
                xs = [rear_x]
                ylos = [y_base_lo]
                yhis = [y_base_hi]
                zlos = [_n700s_side_z(hw0, y_bot0, y_top0, y_base_lo) + 0.015]
                zhis = [_n700s_side_z(hw0, y_bot0, y_top0, y_base_hi) + 0.015]
                for t in stripe_ts:
                    hw, yb, yt, _ = _n700s_station_params(t)
                    xs.append(nose_base_x + direction * (t * nose_len))
                    yl = max(yb + 0.12, y_base_lo - drop_lo * (t ** 1.25))
                    yh = max(yl + 0.04, y_base_hi - drop_hi * (t ** 1.25))
                    ylos.append(yl)
                    yhis.append(yh)
                    zlos.append(_n700s_side_z(hw, yb, yt, yl) + 0.016)
                    zhis.append(_n700s_side_z(hw, yb, yt, yh) + 0.016)
                _add_conformal_ribbon(p, mats["blue"], xs, ylos, yhis, zlos, zhis, sz)

            # Passenger windows along straight cabin section (conformal Z on hull)
            z_win = _n700s_side_z(hw0, y_bot0, y_top0, 2.38) + 0.012
            for wx_off in range(11):
                wx = rear_x + direction * (1.8 + wx_off * 1.32)
                p.uv_panel(mats["glass"], (wx, 2.38, sz * z_win), 0.62, 0.44, facing="+Z" if sz > 0 else "-Z")
    else:
        # Intermediate 25 m car sharing exact cross-section _n700s_ring(y_bot=0.38, y_top=3.60) -> ZERO step at joints!
        r0 = _n700s_ring(-12.46, hw0, y_bot0, y_top0)
        r1 = _n700s_ring(12.46, hw0, y_bot0, y_top0)
        p.loft(mats["white"], [r0, r1], cap_start=True, cap_end=True, smooth=True)
        for sz in (-1.0, 1.0):
            for y_lo, y_hi in [(1.76, 1.98), (1.50, 1.59)]:
                z_lo = _n700s_side_z(hw0, y_bot0, y_top0, y_lo) + 0.015
                z_hi = _n700s_side_z(hw0, y_bot0, y_top0, y_hi) + 0.015
                _add_conformal_ribbon(p, mats["blue"], [-12.46, 12.46], [y_lo, y_lo], [y_hi, y_hi], [z_lo, z_lo], [z_hi, z_hi], sz)
            z_win = _n700s_side_z(hw0, y_bot0, y_top0, 2.38) + 0.012
            for i in range(-8, 9):
                p.uv_panel(mats["glass"], (i * 1.32, 2.38, sz * z_win), 0.62, 0.44, facing="+Z" if sz > 0 else "-Z")

    # Recessed dark bogie wheelsets grounded cleanly at Y = 0 (tucked inside streamlined hull bottom)
    for bx in (-8.75, 8.75):
        if is_lead and direction * bx > 6.0:
            bx = direction * 5.2
        for wx in (-1.25, 1.25):
            for sz in (-0.72, 0.72):
                p.cylinder(mats["dark"], (bx + wx, 0.43, sz - 0.055), (bx + wx, 0.43, sz + 0.055), 0.43, sides=10)

    if has_panto:
        for sz in (-1.0, 1.0):
            p.box(mats["white"], 0.0, y_top0 + 0.24, sz * 0.80, 4.4, 0.46, 0.14, bevel=0.04)
        p.beam(mats["panto"], (-0.45, y_top0 + 0.06, 0.0), (0.55, y_top0 + 0.54, 0.0), 0.06, 0.06)
        p.beam(mats["panto"], (0.55, y_top0 + 0.54, 0.0), (-0.15, y_top0 + 1.04, 0.0), 0.05, 0.05)
        p.box(mats["panto"], -0.15, y_top0 + 1.08, 0.0, 0.24, 0.06, 1.24)

    # Flush full-profile inter-car flexible diaphragm matching hull silhouette exactly
    if not is_lead or direction < 0:
        d0 = _n700s_ring(12.42, hw0 * 0.96, y_bot0 + 0.04, y_top0 - 0.04)
        d1 = _n700s_ring(12.56, hw0 * 0.96, y_bot0 + 0.04, y_top0 - 0.04)
        p.loft(mats["skirt"], [d0, d1], cap_start=True, cap_end=True, smooth=True)
    if not is_lead or direction > 0:
        d0 = _n700s_ring(-12.56, hw0 * 0.96, y_bot0 + 0.04, y_top0 - 0.04)
        d1 = _n700s_ring(-12.42, hw0 * 0.96, y_bot0 + 0.04, y_top0 - 0.04)
        p.loft(mats["skirt"], [d0, d1], cap_start=True, cap_end=True, smooth=True)
    return p


def build_n700s_sandbox_consist() -> None:
    """16-car Tokaido Shinkansen N700S sandbox consist (404.7 m, instanced shared meshes, <= 150 KB)."""
    mats = {
        "white": get_or_create_material("mat_n700s_white", "F2F4F7", metallic=0.14, roughness=0.22),
        "blue": get_or_create_material("mat_n700s_tokaido_blue", "0052A5", metallic=0.12, roughness=0.28),
        "glass": get_or_create_material("mat_n700s_window", "131C28", metallic=0.22, roughness=0.10),
        "skirt": get_or_create_material("mat_n700s_skirt_grey", "D8DDE2", metallic=0.18, roughness=0.38),
        "dark": get_or_create_material("mat_n700s_bogie_dark", "262B32", metallic=0.45, roughness=0.65),
        "panto": get_or_create_material("mat_n700s_pantograph", "78808A", metallic=0.80, roughness=0.34),
        "head": get_or_create_material(
            "mat_n700s_headlight", "FFF8E8", metallic=0.0, roughness=0.12, emission_hex="FFF8E0", emission_strength=2.6
        ),
        "tail": get_or_create_material(
            "mat_n700s_taillight", "E0201C", metallic=0.0, roughness=0.18, emission_hex="E82018", emission_strength=1.8
        ),
    }

    root = make_empty(
        "n700s_sandbox_consist",
        extras={"carCount": 16, "intermediatePitchM": 25.0, "line": "tokaido_shinkansen"},
    )
    _build_n700s_car_part(is_lead=True, direction=1.0, has_panto=False, mats=mats).finish(
        "car_1", pos=(187.5, 0.0, 0.0), parent=root
    )

    mid_plain_mesh = None
    mid_panto_mesh = None
    panto_cars = {5, 12}
    for car_no in range(2, 16):
        cx = (8.5 - car_no) * 25.0
        has_panto = car_no in panto_cars
        if has_panto:
            if mid_panto_mesh is None:
                mid_panto_mesh = _build_n700s_car_part(
                    is_lead=False, direction=1.0, has_panto=True, mats=mats
                ).finish(f"car_{car_no}", pos=(cx, 0.0, 0.0), parent=root).data
            else:
                inst = bpy.data.objects.new(f"car_{car_no}", mid_panto_mesh)
                bpy.context.collection.objects.link(inst)
                inst.parent = root
                inst.location = xyz((cx, 0.0, 0.0))
        else:
            if mid_plain_mesh is None:
                mid_plain_mesh = _build_n700s_car_part(
                    is_lead=False, direction=1.0, has_panto=False, mats=mats
                ).finish(f"car_{car_no}", pos=(cx, 0.0, 0.0), parent=root).data
            else:
                inst = bpy.data.objects.new(f"car_{car_no}", mid_plain_mesh)
                bpy.context.collection.objects.link(inst)
                inst.parent = root
                inst.location = xyz((cx, 0.0, 0.0))

    _build_n700s_car_part(is_lead=True, direction=-1.0, has_panto=False, mats=mats).finish(
        "car_16", pos=(-187.5, 0.0, 0.0), parent=root
    )


M3_ASSETS = {
    "e235-cabin-bay-v2": {"build": build_e235_cabin_bay_v2, "max_bytes": 250_000},
    "e235-bogie-detail": {"build": build_e235_bogie_detail, "max_bytes": 150_000},
    "e233-0-consist": {"build": build_e233_0_consist, "max_bytes": 180_000},
    "n700s-sandbox-consist": {"build": build_n700s_sandbox_consist, "max_bytes": 150_000},
}
