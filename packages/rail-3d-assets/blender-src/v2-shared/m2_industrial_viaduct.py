"""M2: 9 industrial under-canopy utilities, street lighting & elevated viaduct sections.

Directly mates with Shinjuku (W2-S1) and Shibuya (W2-S2) replacement anchors:
1. cable-rack.glb       (2 m galvanized ladder tray + bundled black cables + rack_end anchor)
2. telespi-box.glb      (column intercom box: louvers + U-conduit + junction box + original notice)
3. stop-button.glb      (STOP / 非常停止ボタン warning sign + shrouded red mushroom button)
4. vending-machine.glb  (unbranded glowing Japanese platform beverage vending machine)
5. trash-bins.glb       (dual anti-terror transparent-window recycling bins)
6. street-mast.glb      (tapered street/plaza pole with lamp_socket & gate_lamp empty anchors)
7. luminaire.glb        (die-cast LED luminaire head with luminaire_emitter slot, socket origin)
8. viaduct-yamanote.glb (12 m JR Yamanote concrete box girder + soundwall + guardrails + catenary bases)
9. viaduct-ginza.glb    (12 m Tokyo Metro Ginza steel plate-girder viaduct + third rail + walkways)
"""

from __future__ import annotations

from math import cos, pi, sin, tau

from common import Part, get_or_create_material, make_empty
from textures import (
    make_stop_sign_material,
    make_telespi_sticker_material,
    make_trash_label_material,
    make_vending_display_material,
    make_weathered_material,
)


def build_cable_rack() -> None:
    """2 m galvanized ladder cable rack (ケーブルラック) with bundled black cables & rack_end anchor."""
    mat_galv = make_weathered_material(
        "mat_v2_galv_steel", "949AA0", seed=701, metallic=0.78, roughness=0.38, streak_strength=0.12
    )
    mat_bolt = get_or_create_material("mat_v2_dark_steel", "3C424A", metallic=0.82, roughness=0.42)
    mat_cable_a = get_or_create_material("mat_v2_cable_jacket_a", "16181D", metallic=0.02, roughness=0.72)
    mat_cable_b = get_or_create_material("mat_v2_cable_jacket_b", "23272E", metallic=0.05, roughness=0.62)
    mat_tie = get_or_create_material("mat_v2_cable_tie", "4A5058", metallic=0.55, roughness=0.45)

    length = 2.0
    tray_y = -0.26
    half_w = 0.20

    frame = Part()
    # Two C-channel longitudinal side rails running X in [0, 2.0]
    for sz in (-1.0, 1.0):
        rz = sz * half_w
        # Vertical web + upper/lower inward lips
        frame.box(mat_galv, length * 0.5, tray_y, rz, length, 0.068, 0.008)
        frame.box(mat_galv, length * 0.5, tray_y + 0.032, rz - sz * 0.014, length, 0.008, 0.030)
        frame.box(mat_galv, length * 0.5, tray_y - 0.032, rz - sz * 0.014, length, 0.008, 0.030)
        # End splice fishplates with bolts at X = 0.04 and X = 1.96
        for ex in (0.04, length - 0.04):
            frame.box(mat_bolt, ex, tray_y, rz + sz * 0.006, 0.075, 0.052, 0.005)

    # 8 ladder rungs spaced every 0.25 m
    for i in range(8):
        rx = 0.125 + i * 0.25
        frame.box(mat_galv, rx, tray_y - 0.020, 0.0, 0.026, 0.016, half_w * 1.94)

    # Twin ceiling hanger drops at X = 0.30 and X = 1.70 (top anchor at Y = 0)
    for hx in (0.30, 1.70):
        # Crossbar under tray
        frame.box(mat_galv, hx, tray_y - 0.048, 0.0, 0.036, 0.028, half_w * 2.38, bevel=0.003)
        for sz in (-1.0, 1.0):
            hz = sz * (half_w + 0.035)
            # Top flange plate at Y = 0
            frame.box(mat_galv, hx, -0.007, hz, 0.085, 0.014, 0.085, bevel=0.003)
            # Threaded hanger rod
            frame.cylinder(mat_galv, (hx, -0.014, hz), (hx, tray_y - 0.068, hz), 0.008, sides=8)
            frame.cylinder(mat_bolt, (hx, tray_y - 0.064, hz), (hx, tray_y - 0.056, hz), 0.014, sides=6)
    frame.finish("cable_rack_frame")

    # Bundled black power & signal cables resting naturally on rungs with subtle sag & straps
    cables = Part()
    cable_specs = [
        (-0.135, 0.034, mat_cable_a, 0.005),
        (-0.088, 0.028, mat_cable_b, 0.004),
        (-0.044, 0.024, mat_cable_a, 0.006),
        (0.010, 0.038, mat_cable_a, 0.005),
        (0.068, 0.026, mat_cable_b, 0.007),
        (0.118, 0.030, mat_cable_a, 0.004),
        (0.040, 0.022, mat_cable_b, 0.024),  # upper piggyback signal cable
    ]
    base_y = tray_y - 0.010
    for idx, (cz, diam, mat_c, extra_y) in enumerate(cable_specs):
        pts = []
        segs = 8
        for s in range(segs + 1):
            t = s / segs
            px = t * length
            sag = -0.0035 * abs(sin(t * 2.0 * pi))
            wiggle = 0.004 * sin(t * pi * 2.0 + idx * 1.1)
            pts.append((px, base_y + diam * 0.5 + extra_y + sag, cz + wiggle))
        cables.tube(mat_c, pts, diam, n=8)
    # Stainless retention straps clamping the cable bundle
    for bx in (0.375, 0.875, 1.375, 1.875):
        cables.box(mat_tie, bx, base_y + 0.022, -0.01, 0.018, 0.044, 0.32)
    cables.finish("cable_bundle")

    # End chaining anchor for seamless modular platform runs
    make_empty("rack_end", pos=(length, 0.0, 0.0), extras={"pitchXM": length})


def build_telespi_box() -> None:
    """Column-mounted テレスピ intercom box: louvers + U-conduit + junction box + original notice."""
    mat_case = make_weathered_material(
        "mat_v2_telespi_enamel", "B8B6AC", seed=801, metallic=0.18, roughness=0.50, streak_strength=0.10
    )
    mat_dark = get_or_create_material("mat_v2_dark_steel", "2A2F36", metallic=0.65, roughness=0.45)
    mat_galv = make_weathered_material(
        "mat_v2_galv_steel", "8E949A", seed=802, metallic=0.76, roughness=0.40, streak_strength=0.10
    )
    mat_btn_red = get_or_create_material(
        "mat_v2_telespi_call_btn", "CC2B24", metallic=0.05, roughness=0.32, emission_hex="E03024", emission_strength=0.35
    )
    mat_led_green = get_or_create_material(
        "mat_v2_telespi_status_led", "1AE06E", metallic=0.0, roughness=0.20, emission_hex="1AE06E", emission_strength=1.4
    )
    mat_sticker = make_telespi_sticker_material("mat_v2_telespi_sticker")

    w, h, d = 0.28, 0.44, 0.16
    cz = d * 0.5 + 0.012  # back mounting plate rests at Z = 0

    housing = Part()
    # Rear steel mounting ears resting at Z = 0
    housing.box(mat_galv, 0.0, h * 0.5 + 0.018, 0.006, 0.18, 0.048, 0.012)
    housing.box(mat_galv, 0.0, -h * 0.5 - 0.018, 0.006, 0.18, 0.048, 0.012)
    # Main industrial sheet-metal intercom enclosure
    housing.box(mat_case, 0.0, 0.0, cz, w, h, d, bevel=0.008)
    # Top sloped rain drip hood
    housing.loft(
        mat_case,
        [
            [(-w * 0.52, h * 0.5 + 0.018, 0.012), (w * 0.52, h * 0.5 + 0.018, 0.012),
             (w * 0.52, h * 0.5, 0.012), (-w * 0.52, h * 0.5, 0.012)],
            [(-w * 0.52, h * 0.5 + 0.004, d + 0.042), (w * 0.52, h * 0.5 + 0.004, d + 0.042),
             (w * 0.52, h * 0.5 - 0.008, d + 0.042), (-w * 0.52, h * 0.5 - 0.008, d + 0.042)],
        ],
    )
    # Recessed front speaker/microphone faceplate
    front_z = d + 0.012
    housing.box(mat_dark, 0.0, 0.088, front_z + 0.003, 0.21, 0.175, 0.008, bevel=0.003)
    # 7 horizontal stamped speaker louver slats
    for i in range(7):
        ly = 0.145 - i * 0.015
        housing.box(mat_case, 0.0, ly, front_z + 0.010, 0.165, 0.007, 0.010)
    # Call push button + status pilot lamp below speaker grille
    housing.cylinder(mat_galv, (-0.032, 0.025, front_z + 0.004), (-0.032, 0.025, front_z + 0.018), 0.019, sides=12)
    housing.cylinder(mat_btn_red, (-0.032, 0.025, front_z + 0.016), (-0.032, 0.025, front_z + 0.026), 0.014, sides=12)
    housing.cylinder(mat_led_green, (0.042, 0.025, front_z + 0.006), (0.042, 0.025, front_z + 0.014), 0.008, sides=10)
    # Side hinge & lock latch
    housing.box(mat_galv, -w * 0.5 - 0.006, 0.11, front_z - 0.018, 0.012, 0.045, 0.016)
    housing.box(mat_galv, -w * 0.5 - 0.006, -0.11, front_z - 0.018, 0.012, 0.045, 0.016)
    housing.cylinder(mat_dark, (w * 0.5 + 0.004, 0.0, front_z - 0.022), (w * 0.5 + 0.014, 0.0, front_z - 0.022), 0.011, sides=8)
    housing.finish("telespi_housing")

    # Side cast-aluminum junction box + smooth U-shaped metallic flex conduit from bottom of box
    conduit = Part()
    jbox_x = w * 0.5 + 0.088
    jbox_y = -0.155
    jbox_z = 0.046
    conduit.box(mat_galv, jbox_x, jbox_y, jbox_z, 0.105, 0.125, 0.082, bevel=0.006)
    conduit.box(mat_dark, jbox_x, jbox_y, jbox_z + 0.043, 0.088, 0.108, 0.008, bevel=0.002)
    # Vertical steel conduit running up the column from junction box
    conduit.cylinder(mat_galv, (jbox_x, jbox_y + 0.062, 0.028), (jbox_x, h * 0.5 + 0.16, 0.028), 0.015, sides=10)
    # Bottom cable gland on intercom + smooth U-bend flexible metallic hose into junction box bottom
    conduit.cylinder(mat_galv, (0.045, -h * 0.5, cz), (0.045, -h * 0.5 - 0.028, cz), 0.018, sides=10)
    conduit.cylinder(mat_galv, (jbox_x, jbox_y - 0.062, jbox_z), (jbox_x, jbox_y - 0.088, jbox_z), 0.016, sides=10)
    u_pts = [
        (0.045, -h * 0.5 - 0.024, cz),
        (0.052, -h * 0.5 - 0.078, cz - 0.004),
        (0.095, -h * 0.5 - 0.112, cz - 0.018),
        (0.162, -h * 0.5 - 0.112, jbox_z + 0.006),
        (jbox_x - 0.018, -h * 0.5 - 0.082, jbox_z),
        (jbox_x, jbox_y - 0.084, jbox_z),
    ]
    conduit.tube(mat_dark, u_pts, 0.024, n=10)
    conduit.finish("telespi_conduit_box")

    # Original Japanese safety notice sticker ('張り紙') cleanly seated on lower front door
    sticker = Part()
    sticker.uv_panel(mat_sticker, (0.0, -0.105, front_z + 0.003), 0.155, 0.185, facing="+Z")
    sticker.finish("telespi_sticker")


def build_stop_button() -> None:
    """Emergency stop button box + STOP / 非常停止ボタン warning sign (columnMount at Z = 0)."""
    mat_yellow = make_weathered_material(
        "mat_v2_safety_yellow", "D9A012", seed=901, metallic=0.10, roughness=0.48, streak_strength=0.08
    )
    mat_dark = get_or_create_material("mat_v2_dark_steel", "1E222A", metallic=0.55, roughness=0.46)
    mat_galv = make_weathered_material(
        "mat_v2_galv_steel", "8A9098", seed=902, metallic=0.76, roughness=0.40, streak_strength=0.09
    )
    mat_red = get_or_create_material(
        "mat_v2_stop_btn_red", "C41612", metallic=0.04, roughness=0.22, emission_hex="D81814", emission_strength=0.22
    )
    mat_cover = get_or_create_material(
        "mat_v2_clear_acrylic", "B8CCD8", metallic=0.02, roughness=0.04, alpha=0.10
    )
    mat_sign = make_stop_sign_material("mat_v2_stop_sign")

    # 1. Yellow shrouded enclosure + steel conduit
    housing = Part()
    # Mounting spine plate against column at Z = 0
    housing.box(mat_galv, 0.0, 0.05, 0.006, 0.16, 0.46, 0.012)
    # Main safety-yellow switch body centered around Y = -0.06
    by = -0.065
    bw, bh, bd = 0.165, 0.195, 0.095
    housing.box(mat_yellow, 0.0, by, bd * 0.5 + 0.012, bw, bh, bd, bevel=0.006)
    # Protective yellow shroud walls around button face
    shroud_z = bd + 0.036
    housing.box(mat_yellow, 0.0, by + bh * 0.5 - 0.009, shroud_z, bw, 0.018, 0.048)
    housing.box(mat_yellow, 0.0, by - bh * 0.5 + 0.009, shroud_z, bw, 0.018, 0.048)
    for sx in (-1.0, 1.0):
        housing.box(mat_yellow, sx * (bw * 0.5 - 0.009), by, shroud_z, 0.018, bh - 0.036, 0.048)
    # Inner dark backing plate & crisp contrast collar around emergency button
    housing.box(mat_dark, 0.0, by, bd + 0.016, bw - 0.038, bh - 0.038, 0.008)
    housing.cylinder(mat_galv, (0.0, by, bd + 0.018), (0.0, by, bd + 0.026), 0.044, sides=16)
    # Hinged crystal-clear protective flap (open-sided top hinge frame + ultra-clear glass)
    housing.box(mat_dark, 0.0, by + bh * 0.5 - 0.018, bd + 0.058, bw - 0.024, 0.012, 0.008)
    housing.uv_panel(mat_cover, (0.0, by - 0.004, bd + 0.058), bw - 0.030, bh - 0.038, facing="+Z")
    # Bottom conduit pipe + gland
    housing.cylinder(mat_galv, (0.0, by - bh * 0.5, 0.042), (0.0, by - bh * 0.5 - 0.14, 0.042), 0.014, sides=10)
    housing.cylinder(mat_dark, (0.0, by - bh * 0.5, 0.042), (0.0, by - bh * 0.5 - 0.026, 0.042), 0.020, sides=8)
    housing.finish("stop_button_housing")

    # 2. Prominent red mushroom emergency plunger
    plunger = Part()
    plunger.lathe(
        mat_red,
        (0.0, by, bd + 0.018),
        (0.0, 0.0, 1.0),
        [(0.0, 0.018), (0.014, 0.018), (0.018, 0.034), (0.030, 0.036), (0.037, 0.028), (0.040, 0.004)],
        n=16,
    )
    plunger.finish("stop_button_plunger")

    # 3. High-visibility STOP / 非常停止 warning plate above box
    sign = Part()
    sy = 0.165
    sign.box(mat_dark, 0.0, sy, 0.018, 0.285, 0.178, 0.012, bevel=0.003)
    sign.uv_panel(mat_sign, (0.0, sy, 0.025), 0.276, 0.170, facing="+Z")
    sign.finish("stop_sign_plate")


def build_vending_machine() -> None:
    """Unbranded glowing Japanese station platform vending machine (anchorPlane: platform, Y >= 0)."""
    mat_body = make_weathered_material(
        "mat_v2_vending_white", "CFD3D6", seed=1001, metallic=0.22, roughness=0.42, streak_strength=0.06
    )
    mat_trim = make_weathered_material(
        "mat_v2_vending_navy", "2A3B52", seed=1002, metallic=0.35, roughness=0.40, streak_strength=0.06
    )
    mat_dark = get_or_create_material("mat_v2_dark_steel", "1D2128", metallic=0.55, roughness=0.48)
    mat_chrome = get_or_create_material("mat_v2_brushed_steel", "BCC2C8", metallic=0.86, roughness=0.28)
    mat_ic_glow = get_or_create_material(
        "mat_v2_vending_ic_pad", "2EA4E8", metallic=0.05, roughness=0.25, emission_hex="2EA4E8", emission_strength=1.1
    )
    mat_glass = get_or_create_material(
        "mat_v2_vending_glass", "DCE8EE", metallic=0.04, roughness=0.08, alpha=0.18
    )
    mat_display = make_vending_display_material("vending_display_emissive")

    w, h, d = 1.14, 1.84, 0.72
    foot_h = 0.045
    body_bot = foot_h
    body_h = h - foot_h
    body_cy = body_bot + body_h * 0.5

    body = Part()
    # 4 adjustable leveling feet grounded at Y = 0
    for sx in (-1.0, 1.0):
        for sz in (-1.0, 1.0):
            body.cylinder(mat_dark, (sx * 0.48, 0.0, sz * 0.28), (sx * 0.48, foot_h, sz * 0.28), 0.032, sides=10)
    # Recessed dark kickplate plinth
    body.box(mat_dark, 0.0, foot_h + 0.04, 0.0, w - 0.04, 0.08, d - 0.06)

    # Rear & side structural cabinet behind display recess
    body.box(mat_body, 0.0, body_cy, -0.04, w, body_h, d - 0.08, bevel=0.012)
    # Front surround framing upper display window (window occupies Y in [0.94, 1.72], X in [-0.48, 0.48])
    front_z = d * 0.5
    # Lower front door panel (Y in [0.08, 0.94])
    body.box(mat_trim, 0.0, 0.51, front_z - 0.04, w, 0.86, 0.08, bevel=0.008)
    # Upper header bezel & side vertical mullions around showcase window
    body.box(mat_trim, 0.0, 1.78, front_z - 0.04, w, 0.12, 0.08, bevel=0.006)
    for sx in (-1.0, 1.0):
        body.box(mat_trim, sx * 0.525, 1.33, front_z - 0.04, 0.09, 0.80, 0.08, bevel=0.005)
    # Subtle side decorative navy stripe
    for sx in (-1.0, 1.0):
        body.box(mat_trim, sx * (w * 0.5 + 0.002), 0.51, -0.02, 0.004, 0.84, d - 0.12)

    # Coin/bill/IC payment console on right of lower panel
    px = 0.30
    py = 0.72
    body.box(mat_dark, px, py, front_z + 0.008, 0.34, 0.30, 0.024, bevel=0.005)
    body.box(mat_chrome, px - 0.08, py + 0.04, front_z + 0.022, 0.11, 0.06, 0.008)  # bill slot
    body.cylinder(mat_chrome, (px + 0.08, py + 0.04, front_z + 0.018), (px + 0.08, py + 0.04, front_z + 0.028), 0.026, sides=12)
    body.box(mat_ic_glow, px - 0.02, py - 0.075, front_z + 0.022, 0.14, 0.095, 0.008, bevel=0.004)

    # Recessed illuminated pickup chute at lower front
    body.box(mat_dark, -0.08, 0.29, front_z - 0.02, 0.76, 0.26, 0.08, bevel=0.006)
    body.box(mat_chrome, -0.08, 0.38, front_z + 0.002, 0.72, 0.032, 0.025)
    body.box(mat_body, -0.08, 0.27, front_z - 0.005, 0.70, 0.16, 0.014)

    # 3 interior metallic display shelves + row of stylized 3D unbranded cans inside showcase recess
    mat_can_a = get_or_create_material("mat_v2_can_green", "3B8C52", metallic=0.45, roughness=0.35)
    mat_can_b = get_or_create_material("mat_v2_can_blue", "2E6DB4", metallic=0.45, roughness=0.35)
    mat_can_c = get_or_create_material("mat_v2_can_red", "C94634", metallic=0.45, roughness=0.35)
    can_mats = [mat_can_a, mat_can_b, mat_can_c]
    for row_i, sy in enumerate((1.03, 1.28, 1.53)):
        body.box(mat_chrome, 0.0, sy, front_z - 0.045, 0.94, 0.014, 0.07)
        for slot in range(6):
            cx = -0.375 + slot * 0.15
            body.cylinder(
                can_mats[(slot + row_i) % 3],
                (cx, sy + 0.008, front_z - 0.042),
                (cx, sy + 0.135, front_z - 0.042),
                0.028,
                sides=10,
            )
            # Selection push button strip below shelf
            body.box(mat_chrome, cx, sy - 0.022, front_z - 0.018, 0.055, 0.016, 0.012)
    body.finish("vending_body")

    # Emissive backlit showcase graphic behind the 3D cans (replaceable / Bloom-ready)
    disp = Part()
    disp.uv_panel(mat_display, (0.0, 1.33, front_z - 0.078), 0.95, 0.78, facing="+Z")
    disp.finish("vending_display_window")

    # Outer front clear showcase glass
    glass = Part()
    glass.uv_panel(mat_glass, (0.0, 1.33, front_z - 0.002), 0.96, 0.79, facing="+Z")
    glass.finish("vending_glass")


def build_trash_bins() -> None:
    """Dual platform recycling bins with anti-terror transparent front windows (Y >= 0)."""
    mat_steel = make_weathered_material(
        "mat_v2_bin_steel", "A6ACB2", seed=1101, metallic=0.68, roughness=0.38, streak_strength=0.08
    )
    mat_dark = get_or_create_material("mat_v2_dark_steel", "1A1E24", metallic=0.42, roughness=0.62)
    mat_liner = get_or_create_material("mat_v2_bin_liner", "14171D", metallic=0.05, roughness=0.72)
    mat_blue = get_or_create_material("mat_v2_bin_blue", "1B6499", metallic=0.12, roughness=0.40)
    mat_green = get_or_create_material("mat_v2_bin_green", "287346", metallic=0.12, roughness=0.40)
    mat_poly = get_or_create_material(
        "mat_v2_bin_window", "364652", metallic=0.04, roughness=0.06, alpha=0.16
    )
    mat_label = make_trash_label_material("mat_v2_trash_label")

    total_w, h, d = 0.92, 0.94, 0.46
    foot_h = 0.04

    body = Part()
    # Grounded leveling feet & base chassis tray
    for sx in (-0.41, 0.0, 0.41):
        for sz in (-0.18, 0.18):
            body.cylinder(mat_dark, (sx, 0.0, sz), (sx, foot_h, sz), 0.022, sides=8)
    body.box(mat_steel, 0.0, foot_h + 0.025, 0.0, total_w, 0.05, d, bevel=0.006)
    # Solid rear & side walls + center divider (interior dark cavity for high window depth contrast)
    body.box(mat_steel, 0.0, 0.44, -d * 0.5 + 0.015, total_w, 0.72, 0.03)
    body.box(mat_liner, 0.0, 0.44, -d * 0.5 + 0.032, total_w - 0.06, 0.68, 0.01)
    for sx in (-total_w * 0.5 + 0.015, 0.0, total_w * 0.5 - 0.015):
        body.box(mat_steel, sx, 0.44, 0.0, 0.03, 0.72, d)
    # Front corner & middle frame bars framing the transparent inspection windows
    body.box(mat_steel, 0.0, 0.76, d * 0.5 - 0.015, total_w, 0.06, 0.03)
    body.box(mat_steel, 0.0, 0.12, d * 0.5 - 0.015, total_w, 0.06, 0.03)

    # Interior visible collection bin drums + rolled rim sitting back inside cavity behind clear window
    for bx, rim_mat in [(-0.23, mat_blue), (0.23, mat_green)]:
        body.cylinder(mat_liner, (bx, 0.13, -0.02), (bx, 0.61, -0.02), 0.145, sides=14)
        body.cylinder(rim_mat, (bx, 0.60, -0.02), (bx, 0.635, -0.02), 0.155, sides=14)
        body.uv_panel(mat_poly, (bx, 0.44, d * 0.5 - 0.012), 0.39, 0.58, facing="+Z")

    # Sloped stainless hood with distinct color-coded throw-in slots (left: round PET/can, right: slot paper)
    body.loft(
        mat_steel,
        [
            [(-total_w * 0.5, 0.79, -d * 0.5), (total_w * 0.5, 0.79, -d * 0.5),
             (total_w * 0.5, 0.79, d * 0.5), (-total_w * 0.5, 0.79, d * 0.5)],
            [(-total_w * 0.5, h, -d * 0.5), (total_w * 0.5, h, -d * 0.5),
             (total_w * 0.5, 0.85, d * 0.5), (-total_w * 0.5, 0.85, d * 0.5)],
        ],
    )
    # Left circular bottle/can aperture collar (blue)
    body.lathe(
        mat_blue,
        (-0.23, 0.895, 0.01),
        (0.0, 0.98, 0.19),
        [(0.0, 0.105), (0.020, 0.105), (0.020, 0.072), (-0.01, 0.072)],
        n=16,
    )
    body.cylinder(mat_dark, (-0.23, 0.885, 0.01), (-0.23, 0.902, 0.013), 0.071, sides=16)
    # Right rectangular paper/general chute collar (green)
    body.box(mat_green, 0.23, 0.895, 0.01, 0.28, 0.026, 0.14, bevel=0.008)
    body.box(mat_dark, 0.23, 0.904, 0.01, 0.22, 0.016, 0.085)
    body.finish("trash_bins_body")

    # Upper front recycling signage bar
    labels = Part()
    labels.box(mat_dark, 0.0, 0.755, d * 0.5 + 0.004, total_w - 0.04, 0.115, 0.010)
    labels.uv_panel(mat_label, (0.0, 0.755, d * 0.5 + 0.010), total_w - 0.06, 0.105, facing="+Z")
    labels.finish("trash_bins_labels")


def build_street_mast() -> None:
    """Tapered Tokyo station-front street light mast with lamp_socket & gate_lamp empty anchors."""
    mat_concrete = make_weathered_material(
        "mat_v2_concrete", "908E88", seed=1201, metallic=0.0, roughness=0.90, streak_strength=0.14
    )
    mat_pole = make_weathered_material(
        "mat_v2_mast_charcoal", "3A4048", seed=1202, metallic=0.62, roughness=0.44, streak_strength=0.09
    )
    mat_galv = make_weathered_material(
        "mat_v2_galv_steel", "8F959C", seed=1203, metallic=0.76, roughness=0.40, streak_strength=0.10
    )

    pole = Part()
    # Octagonal concrete plinth & cast-iron base skirt grounded at Y = 0
    pole.cylinder(mat_concrete, (0.0, 0.0, 0.0), (0.0, 0.22, 0.0), 0.24, sides=8, smooth=False)
    pole.lathe(
        mat_pole,
        (0.0, 0.22, 0.0),
        (0.0, 1.0, 0.0),
        [
            (0.0, 0.19), (0.05, 0.19), (0.12, 0.145), (0.85, 0.125),
            (0.92, 0.102), (6.05, 0.068), (6.15, 0.072), (6.22, 0.055),
        ],
        n=14,
    )
    # Recessed inspection door on lower shaft
    pole.box(mat_galv, 0.0, 0.62, -0.128, 0.11, 0.34, 0.018, bevel=0.004)
    # Upper curved cantilever luminaire boom sweeping toward +Z to (0, 6.38, 1.55)
    boom_pts = [
        (0.0, 5.88, 0.04),
        (0.0, 6.12, 0.28),
        (0.0, 6.28, 0.65),
        (0.0, 6.36, 1.12),
        (0.0, 6.38, 1.55),
    ]
    pole.tube(mat_pole, boom_pts, 0.068, n=12)
    # Reinforcement gusset collar at mast-to-boom joint
    pole.box(mat_galv, 0.0, 5.88, 0.0, 0.16, 0.24, 0.16, bevel=0.012)
    # Mid-height secondary gate_lamp bracket arm at Y = 4.10 m
    pole.box(mat_galv, 0.0, 4.10, 0.0, 0.15, 0.12, 0.16, bevel=0.008)
    pole.cylinder(mat_pole, (0.0, 4.10, 0.06), (0.0, 4.10, 0.48), 0.028, sides=10)
    pole.finish("street_mast_pole")

    # Replacement anchors matching Shibuya street_mast_* / gate_lamp and Shinjuku lamp_socket
    make_empty("lamp_socket", pos=(0.0, 6.38, 1.55), extras={"accepts": "luminaire"})
    make_empty("gate_lamp", pos=(0.0, 4.10, 0.48), extras={"accepts": "luminaire"})


def build_luminaire() -> None:
    """Die-cast aluminum LED street/canopy luminaire head (socket origin at [0,0,0], extends +Z)."""
    mat_body = make_weathered_material(
        "mat_v2_luminaire_body", "464D56", seed=1301, metallic=0.68, roughness=0.38, streak_strength=0.07
    )
    mat_clamp = get_or_create_material("mat_v2_dark_steel", "282D34", metallic=0.75, roughness=0.42)
    mat_emitter = get_or_create_material(
        "luminaire_emitter", "FFF7E2", metallic=0.0, roughness=0.14, emission_hex="FFF4D4", emission_strength=3.4
    )

    housing = Part()
    # Rear socket collar gripping pipe end at [0, 0, 0]
    housing.cylinder(mat_clamp, (0.0, 0.0, -0.04), (0.0, 0.0, 0.11), 0.044, sides=14)
    for bx in (-0.036, 0.036):
        housing.cylinder(mat_clamp, (bx, -0.052, 0.035), (bx, 0.010, 0.035), 0.008, sides=6)

    # Streamlined tapered cobra-head cast housing extending along +Z to Z = 0.62 m
    rings = [
        [(-0.055, -0.036, 0.10), (0.055, -0.036, 0.10), (0.062, 0.020, 0.10), (0.045, 0.050, 0.10), (-0.045, 0.050, 0.10), (-0.062, 0.020, 0.10)],
        [(-0.125, -0.042, 0.24), (0.125, -0.042, 0.24), (0.135, 0.022, 0.24), (0.105, 0.058, 0.24), (-0.105, 0.058, 0.24), (-0.135, 0.022, 0.24)],
        [(-0.142, -0.042, 0.48), (0.142, -0.042, 0.48), (0.150, 0.018, 0.48), (0.115, 0.050, 0.48), (-0.115, 0.050, 0.48), (-0.150, 0.018, 0.48)],
        [(-0.088, -0.036, 0.62), (0.088, -0.036, 0.62), (0.095, 0.006, 0.62), (0.065, 0.028, 0.62), (-0.065, 0.028, 0.62), (-0.095, 0.006, 0.62)],
    ]
    housing.loft(mat_body, rings, cap_start=True, cap_end=True, smooth=False)

    # 7 dorsal cooling heatsink fins
    for i in range(-3, 4):
        fx = i * 0.032
        housing.box(mat_body, fx, 0.056, 0.36, 0.008, 0.024, 0.32, bevel=0.001)
    # Bottom perimeter bezel around LED lens
    housing.box(mat_clamp, 0.0, -0.045, 0.38, 0.25, 0.012, 0.36, bevel=0.008)
    housing.finish("luminaire_housing")

    # Downward-facing emissive LED optical diffuser pane
    lens = Part()
    lens.box(mat_emitter, 0.0, -0.052, 0.38, 0.21, 0.008, 0.31, bevel=0.004)
    lens.finish("luminaire_lens")


def build_viaduct_yamanote() -> None:
    """12 m JR Yamanote twin-track concrete box girder + soundwalls + guardrails + catenary bases."""
    mat_conc = make_weathered_material(
        "mat_v2_viaduct_concrete", "9C9A93", seed=1401, metallic=0.0, roughness=0.88, streak_strength=0.16
    )
    mat_conc_dark = make_weathered_material(
        "mat_v2_viaduct_concrete_dark", "76756F", seed=1402, metallic=0.0, roughness=0.92, streak_strength=0.18
    )
    mat_ballast = make_weathered_material(
        "mat_v2_ballast", "625E57", seed=1403, metallic=0.0, roughness=0.96, streak_strength=0.22
    )
    mat_panel = make_weathered_material(
        "mat_v2_soundwall_panel", "AEB3B6", seed=1404, metallic=0.35, roughness=0.52, streak_strength=0.10
    )
    mat_galv = make_weathered_material(
        "mat_v2_galv_steel", "8B9298", seed=1405, metallic=0.76, roughness=0.40, streak_strength=0.10
    )
    mat_rail = get_or_create_material("mat_v2_rail_steel", "7C8086", metallic=0.88, roughness=0.32)
    mat_poly = get_or_create_material(
        "mat_v2_soundwall_glass", "CBD8DF", metallic=0.04, roughness=0.14, alpha=0.32
    )

    span = 12.0
    half_x = span * 0.5
    deck = Part()

    # Tapered prestressed concrete box girder cross-section extruded X in [-6, +6]
    # Profile in (Y, Z): railTop is Y = 0, track slab top at Y = -0.34, girder soffit at Y = -1.68
    girder_yz = [
        (-0.34, -4.65),
        (-0.34, 4.65),
        (-0.62, 4.65),
        (-0.84, 3.35),
        (-1.68, 2.85),
        (-1.68, -2.85),
        (-0.84, -3.35),
        (-0.62, -4.65),
    ]
    deck.extrude_yz(mat_conc, girder_yz, -half_x, half_x)

    # Raised concrete side curb walls & cable troughs (Z = ±4.30 m)
    for sz in (-1.0, 1.0):
        deck.box(mat_conc, 0.0, 0.14, sz * 4.44, span, 0.96, 0.42)
        # Concrete cable duct cover along inner sidewalk
        deck.box(mat_conc_dark, 0.0, -0.22, sz * 3.88, span, 0.24, 0.68)

    # Ballast bed + twin-track sleepers + 1067 mm gauge rails (track centres Z = ±1.90 m, rail top EXACTLY Y = 0)
    deck.box(mat_ballast, 0.0, -0.25, 0.0, span, 0.18, 7.05)
    for tc_z in (-1.90, 1.90):
        # 20 concrete sleepers at 0.60 m pitch
        for i in range(20):
            sx = -half_x + 0.30 + i * 0.60
            deck.box(mat_conc_dark, sx, -0.175, tc_z, 0.22, 0.11, 2.05)
        # Two steel rails per track (gauge 1.067 m -> half gauge 0.5335 m, rail height 0.14 m -> top at Y = 0.0)
        for rg in (-0.5335, 0.5335):
            rz = tc_z + rg
            deck.box(mat_rail, 0.0, -0.070, rz, span, 0.14, 0.068)
            deck.box(mat_rail, 0.0, -0.132, rz, span, 0.022, 0.125)
    deck.finish("viaduct_yamanote_deck")

    # Acoustic soundwalls + maintenance safety handrails along both edges
    wall = Part()
    for sz in (-1.0, 1.0):
        wz = sz * 4.46
        # H-section galvanized posts every 2.0 m
        for i in range(7):
            px = -half_x + i * 2.0
            wall.box(mat_galv, px, 1.38, wz, 0.12, 1.56, 0.14)
        # Acoustic perforated aluminum louver panels (Y in [0.62, 1.72])
        wall.box(mat_panel, 0.0, 1.17, wz, span, 1.10, 0.07)
        # Horizontal acoustic rib mullions
        for ry in (0.78, 1.17, 1.56):
            wall.box(mat_galv, 0.0, ry, wz + sz * 0.042, span, 0.045, 0.025)
        # Upper semi-transparent polycarbonate noise barrier band (Y in [1.72, 2.12])
        wall.box(mat_poly, 0.0, 1.92, wz, span, 0.38, 0.024)
        wall.box(mat_galv, 0.0, 2.12, wz, span, 0.045, 0.09)
        # Inner maintenance walkway tubular handrail
        rz_rail = sz * 3.52
        for hy in (0.48, 0.92):
            wall.cylinder(mat_galv, (-half_x, hy, rz_rail), (half_x, hy, rz_rail), 0.020, sides=8)
        for i in range(7):
            px = -half_x + i * 2.0
            wall.cylinder(mat_galv, (px, -0.12, rz_rail), (px, 0.94, rz_rail), 0.022, sides=8)
    wall.finish("viaduct_yamanote_soundwall")

    # Heavy steel catenary portal anchor bases embedded along outer curb at X = ±4.0 m
    bases = Part()
    for bx in (-4.0, 4.0):
        for sz in (-1.0, 1.0):
            bz = sz * 4.22
            bases.box(mat_conc_dark, bx, 0.36, bz, 0.68, 0.56, 0.58)
            bases.box(mat_galv, bx, 0.66, bz, 0.52, 0.036, 0.48, bevel=0.006)
            # Anchor bolt stub cluster + mast socket collar
            bases.box(mat_galv, bx, 0.78, bz, 0.30, 0.22, 0.28)
            for dx in (-0.19, 0.19):
                for dz in (-0.17, 0.17):
                    bases.cylinder(mat_rail, (bx + dx, 0.67, bz + dz), (bx + dx, 0.74, bz + dz), 0.018, sides=6)
    bases.finish("viaduct_yamanote_catenary_base")


def build_viaduct_ginza() -> None:
    """12 m Tokyo Metro Ginza Line elevated steel plate-girder viaduct + third rail + walkways."""
    mat_girder = make_weathered_material(
        "mat_v2_ginza_steel", "5A6A78", seed=1501, metallic=0.58, roughness=0.48, streak_strength=0.14
    )
    mat_deck = make_weathered_material(
        "mat_v2_viaduct_concrete", "92908A", seed=1502, metallic=0.0, roughness=0.88, streak_strength=0.15
    )
    mat_galv = make_weathered_material(
        "mat_v2_galv_steel", "8D949A", seed=1503, metallic=0.76, roughness=0.40, streak_strength=0.10
    )
    mat_rail = get_or_create_material("mat_v2_rail_steel", "7E838A", metallic=0.88, roughness=0.30)
    mat_third_cover = get_or_create_material("mat_v2_ginza_third_cover", "E49524", metallic=0.08, roughness=0.42)
    mat_insulator = get_or_create_material("mat_v2_ceramic_insulator", "C6BEB0", metallic=0.02, roughness=0.36)

    span = 12.0
    half_x = span * 0.5

    # 1. Twin heavy riveted-style steel plate girders + cross floorbeams + concrete deck slab
    girder = Part()
    # Deck slab (Y in [-0.46, -0.22], width 7.4 m)
    girder.box(mat_deck, 0.0, -0.34, 0.0, span, 0.24, 7.20)
    # Main longitudinal steel I-plate girders on both outer flanks (Z = ±3.48 m)
    for sz in (-1.0, 1.0):
        gz = sz * 3.52
        # Web plate (Y from -1.48 to +0.28)
        girder.box(mat_girder, 0.0, -0.60, gz, span, 1.76, 0.09)
        # Wide top & bottom riveted flange plates
        girder.box(mat_girder, 0.0, 0.28, gz, span, 0.11, 0.44)
        girder.box(mat_girder, 0.0, -1.48, gz, span, 0.12, 0.48)
        # Vertical web stiffener ribs spaced every 1.5 m
        for i in range(9):
            sx = -half_x + i * 1.5
            girder.box(mat_girder, sx, -0.60, gz, 0.08, 1.66, 0.38)
        # Side cable bracket tray along outer web
        girder.box(mat_galv, 0.0, -0.24, gz + sz * 0.24, span, 0.14, 0.18)

    # Transverse steel floorbeams & diagonal sway bracing underneath deck
    for i in range(5):
        bx = -half_x + 1.2 + i * 2.4
        girder.box(mat_girder, bx, -0.96, 0.0, 0.24, 0.72, 6.96)
        girder.box(mat_girder, bx, -1.34, 0.0, 0.36, 0.08, 6.96)

    # Twin-track Ginza Line 1435 mm standard-gauge rails (track centres Z = ±1.65 m, rail top Y = 0.0)
    for tc_z in (-1.65, 1.65):
        for i in range(20):
            sx = -half_x + 0.30 + i * 0.60
            girder.box(mat_deck, sx, -0.175, tc_z, 0.22, 0.10, 2.25)
        for rg in (-0.7175, 0.7175):
            rz = tc_z + rg
            girder.box(mat_rail, 0.0, -0.070, rz, span, 0.14, 0.068)
            girder.box(mat_rail, 0.0, -0.132, rz, span, 0.022, 0.125)
    girder.finish("viaduct_ginza_girder")

    # 2. Iconic Tokyo Metro Ginza Line third rail + amber-orange insulated protection shroud
    third = Part()
    for sz, tc_z in [(-1.0, -1.65), (1.0, 1.65)]:
        tz = tc_z + sz * 1.10
        # Steel conductor rail
        third.box(mat_rail, 0.0, 0.045, tz, span, 0.095, 0.065)
        # Iconic Ginza amber/orange fiberglass insulating cover over top & outer flank
        third.box(mat_third_cover, 0.0, 0.135, tz, span, 0.032, 0.19)
        third.box(mat_third_cover, 0.0, 0.055, tz + sz * 0.082, span, 0.15, 0.026)
        # Ceramic insulator pedestals every 2.0 m
        for i in range(6):
            ix = -half_x + 1.0 + i * 2.0
            third.cylinder(mat_insulator, (ix, -0.22, tz), (ix, 0.0, tz), 0.048, sides=10)
    third.finish("viaduct_ginza_third_rail")

    # 3. Outer steel inspection walkways & dual tubular guardrails
    railings = Part()
    for sz in (-1.0, 1.0):
        wz = sz * 3.86
        # Cantilevered side catwalk plank & brackets
        railings.box(mat_galv, 0.0, 0.24, wz, span, 0.05, 0.56)
        for i in range(7):
            px = -half_x + i * 2.0
            railings.box(mat_girder, px, 0.06, sz * 3.74, 0.08, 0.34, 0.42)
            # Handrail vertical stanchion
            railings.cylinder(mat_galv, (px, 0.26, sz * 4.10), (px, 1.38, sz * 4.10), 0.024, sides=8)
        # Top, middle & kickplate horizontal guardrail bars
        for hy in (0.42, 0.88, 1.34):
            railings.cylinder(mat_galv, (-half_x, hy, sz * 4.10), (half_x, hy, sz * 4.10), 0.020, sides=8)
    railings.finish("viaduct_ginza_railing")


M2_ASSETS = {
    "cable-rack": {"build": build_cable_rack, "max_bytes": 120_000},
    "telespi-box": {"build": build_telespi_box, "max_bytes": 120_000},
    "stop-button": {"build": build_stop_button, "max_bytes": 120_000},
    "vending-machine": {"build": build_vending_machine, "max_bytes": 150_000},
    "trash-bins": {"build": build_trash_bins, "max_bytes": 120_000},
    "street-mast": {"build": build_street_mast, "max_bytes": 120_000},
    "luminaire": {"build": build_luminaire, "max_bytes": 100_000},
    "viaduct-yamanote": {"build": build_viaduct_yamanote, "max_bytes": 200_000},
    "viaduct-ginza": {"build": build_viaduct_ginza, "max_bytes": 180_000},
}
