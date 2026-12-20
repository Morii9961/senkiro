"""Zero-dependency procedural sRGB PNG texture generator using numpy + zlib.

Produces crisp, original, trademark-free embedded textures for:
- Off-LED physical diode grid substrate (for ATOS & timing displays)
- Timing display asset code tag (e.g. '1#下SG2')
- Station clock dial (60 ticks + crisp numerals 1..12, NO static hands!)
- Conductor repeater nameplate ('下非K2' / '車掌用')
- Telespi Japanese safety notices ('張り紙' style, original copy)
- Emergency STOP button signage ('STOP / 非常停止ボタン')
- Vending machine unbranded beverage showcase display (emissive)
- Trash bin recycling icons
- Subtle weathered metal / concrete patina tiles (to eliminate plastic cleanliness)
"""

from __future__ import annotations

from math import cos, pi, sin, tau
import struct
import zlib

import bpy
import numpy as np

from common import get_or_create_material


def _encode_png_rgb(rgb_uint8: np.ndarray) -> bytes:
    """Encode HxWx3 uint8 array (top-to-bottom) as compact RGB PNG bytes."""
    h, w, c = rgb_uint8.shape
    assert c == 3
    raw = bytearray()
    for y in range(h):
        raw.append(0)  # filter type 0
        raw.extend(rgb_uint8[y].tobytes())
    compressed = zlib.compress(bytes(raw), level=9)

    def chunk(tag: bytes, data: bytes) -> bytes:
        crc = zlib.crc32(tag + data) & 0xFFFFFFFF
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", crc)

    ihdr = struct.pack(">IIBBBBB", w, h, 8, 2, 0, 0, 0)
    return b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", compressed) + chunk(b"IEND", b"")


def pack_texture_material(
    mat_name: str,
    image_name: str,
    rgb_uint8: np.ndarray,
    *,
    metallic: float = 0.05,
    roughness: float = 0.45,
    emission_strength: float = 0.0,
    repeat: bool = False,
) -> bpy.types.Material:
    mat = get_or_create_material(
        mat_name,
        "FFFFFF",
        metallic=metallic,
        roughness=roughness,
        emission_strength=emission_strength,
    )
    img = bpy.data.images.get(image_name)
    if img is None:
        png_bytes = _encode_png_rgb(rgb_uint8)
        h, w, _ = rgb_uint8.shape
        img = bpy.data.images.new(image_name, width=w, height=h, alpha=False)
        img.source = "FILE"
        img.filepath_raw = f"//{image_name}.png"
        img.pack(data=png_bytes, data_len=len(png_bytes))
    tree = mat.node_tree
    tex = tree.nodes.new("ShaderNodeTexImage")
    tex.image = img
    tex.extension = "REPEAT" if repeat else "EXTEND"
    bsdf = tree.nodes.get("Principled BSDF")
    assert bsdf is not None
    tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if emission_strength > 0.0:
        tree.links.new(tex.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def _hex(s: str) -> tuple[int, int, int]:
    s = s.lstrip("#")
    return (int(s[0:2], 16), int(s[2:4], 16), int(s[4:6], 16))


def _fill_rect(img: np.ndarray, x0: int, y0: int, x1: int, y1: int, color: tuple[int, int, int]) -> None:
    h, w, _ = img.shape
    ix0, ix1 = max(0, x0), min(w, x1)
    iy0, iy1 = max(0, y0), min(h, y1)
    if ix0 < ix1 and iy0 < iy1:
        img[iy0:iy1, ix0:ix1] = color


def _draw_circle(img: np.ndarray, cx: float, cy: float, r: float, color: tuple[int, int, int]) -> None:
    h, w, _ = img.shape
    x0, x1 = max(0, int(cx - r - 1)), min(w, int(cx + r + 2))
    y0, y1 = max(0, int(cy - r - 1)), min(h, int(cy + r + 2))
    if x0 >= x1 or y0 >= y1:
        return
    yy, xx = np.ogrid[y0:y1, x0:x1]
    mask = (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r
    img[y0:y1, x0:x1][mask] = color


def _draw_line(
    img: np.ndarray,
    x0: float,
    y0: float,
    x1: float,
    y1: float,
    thickness: float,
    color: tuple[int, int, int],
) -> None:
    h, w, _ = img.shape
    pad = int(thickness) + 2
    ix0, ix1 = max(0, int(min(x0, x1)) - pad), min(w, int(max(x0, x1)) + pad + 1)
    iy0, iy1 = max(0, int(min(y0, y1)) - pad), min(h, int(max(y0, y1)) + pad + 1)
    if ix0 >= ix1 or iy0 >= iy1:
        return
    yy, xx = np.mgrid[iy0:iy1, ix0:ix1]
    dx, dy = x1 - x0, y1 - y0
    l2 = dx * dx + dy * dy
    if l2 < 1e-6:
        dist2 = (xx - x0) ** 2 + (yy - y0) ** 2
    else:
        t = np.clip(((xx - x0) * dx + (yy - y0) * dy) / l2, 0.0, 1.0)
        px = x0 + t * dx
        py = y0 + t * dy
        dist2 = (xx - px) ** 2 + (yy - py) ** 2
    mask = dist2 <= (thickness * 0.5) ** 2
    img[iy0:iy1, ix0:ix1][mask] = color


# Compact crisp 5x7 ASCII pixel font for asset codes, clock numerals, STOP, etc.
_FONT_5X7: dict[str, list[str]] = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"],
    "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00110", "01000", "10000", "11111"],
    "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"],
    "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["01110", "10000", "11110", "10001", "10001", "10001", "01110"],
    "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"],
    "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    "A": ["01110", "10001", "10001", "11111", "10001", "10001", "10001"],
    "B": ["11110", "10001", "10001", "11110", "10001", "10001", "11110"],
    "C": ["01110", "10001", "10000", "10000", "10000", "10001", "01110"],
    "D": ["11100", "10010", "10001", "10001", "10001", "10010", "11100"],
    "E": ["11111", "10000", "10000", "11110", "10000", "10000", "11111"],
    "F": ["11111", "10000", "10000", "11110", "10000", "10000", "10000"],
    "G": ["01110", "10001", "10000", "10111", "10001", "10001", "01110"],
    "H": ["10001", "10001", "10001", "11111", "10001", "10001", "10001"],
    "I": ["01110", "00100", "00100", "00100", "00100", "00100", "01110"],
    "J": ["00111", "00010", "00010", "00010", "10010", "10010", "01100"],
    "K": ["10001", "10010", "10100", "11000", "10100", "10010", "10001"],
    "L": ["10000", "10000", "10000", "10000", "10000", "10000", "11111"],
    "M": ["10001", "11011", "10101", "10101", "10001", "10001", "10001"],
    "N": ["10001", "11001", "10101", "10011", "10001", "10001", "10001"],
    "O": ["01110", "10001", "10001", "10001", "10001", "10001", "01110"],
    "P": ["11110", "10001", "10001", "11110", "10000", "10000", "10000"],
    "R": ["11110", "10001", "10001", "11110", "10100", "10010", "10001"],
    "S": ["01111", "10000", "10000", "01110", "00001", "00001", "11110"],
    "T": ["11111", "00100", "00100", "00100", "00100", "00100", "00100"],
    "U": ["10001", "10001", "10001", "10001", "10001", "10001", "01110"],
    "V": ["10001", "10001", "10001", "10001", "01010", "01010", "00100"],
    "W": ["10001", "10001", "10001", "10101", "10101", "11011", "10001"],
    "X": ["10001", "10001", "01010", "00100", "01010", "10001", "10001"],
    "Y": ["10001", "10001", "01010", "00100", "00100", "00100", "00100"],
    "#": ["01010", "11111", "01010", "01010", "11111", "01010", "00000"],
    "-": ["00000", "00000", "00000", "11111", "00000", "00000", "00000"],
    "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"],
    "!": ["00100", "00100", "00100", "00100", "00100", "00000", "00100"],
    " ": ["00000", "00000", "00000", "00000", "00000", "00000", "00000"],
}

# Clean 9x9 Japanese Kanji/Kana glyphs for railway asset labels & safety notices
_GLYPHS_9X9: dict[str, list[str]] = {
    "下": [
        "111111111",
        "000010000",
        "000011000",
        "000010110",
        "000010001",
        "000010000",
        "000010000",
        "000010000",
        "000010000",
    ],
    "非": [
        "001000100",
        "111000111",
        "001000100",
        "111000111",
        "001000100",
        "111000111",
        "001000100",
        "010000100",
        "100000100",
    ],
    "常": [
        "010010010",
        "111111111",
        "100000001",
        "001111100",
        "001000100",
        "001111100",
        "011111110",
        "010010010",
        "010010010",
    ],
    "停": [
        "010001000",
        "010111111",
        "110011110",
        "010100001",
        "010011110",
        "010111111",
        "010000100",
        "010000100",
        "010001100",
    ],
    "止": [
        "000010000",
        "000010000",
        "000011110",
        "010010000",
        "010010000",
        "010010000",
        "010010000",
        "010010000",
        "111111111",
    ],
    "車": [
        "000010000",
        "111111111",
        "011111110",
        "010010010",
        "011111110",
        "010010010",
        "011111110",
        "111111111",
        "000010000",
    ],
    "掌": [
        "010010010",
        "111111111",
        "101111101",
        "001000100",
        "001111100",
        "011111110",
        "000010000",
        "111111111",
        "000110000",
    ],
    "用": [
        "011111110",
        "010010010",
        "011111110",
        "010010010",
        "011111110",
        "010010010",
        "010010010",
        "010010010",
        "100010110",
    ],
    "安": [
        "000010000",
        "111111111",
        "100010001",
        "000100000",
        "111111111",
        "001000100",
        "000101000",
        "001010100",
        "110000011",
    ],
    "全": [
        "000010000",
        "000101000",
        "001000100",
        "111111111",
        "000010000",
        "001111100",
        "000010000",
        "000010000",
        "111111111",
    ],
    "連": [
        "100001000",
        "010111111",
        "000011110",
        "110010101",
        "010011110",
        "010010101",
        "010111111",
        "010000100",
        "101111111",
    ],
    "絡": [
        "010001000",
        "100011110",
        "011001010",
        "110000100",
        "011011011",
        "010010001",
        "111011111",
        "010010001",
        "010011111",
    ],
    "テ": [
        "011111100",
        "000000000",
        "111111111",
        "000010000",
        "000010000",
        "000010000",
        "000100000",
        "001000000",
        "010000000",
    ],
    "レ": [
        "010000000",
        "010000000",
        "010000000",
        "010000000",
        "010000010",
        "010000100",
        "010001000",
        "010010000",
        "011100000",
    ],
    "ス": [
        "111111110",
        "000000010",
        "000000100",
        "000001000",
        "000010000",
        "000101000",
        "001000100",
        "010000010",
        "100000001",
    ],
    "ピ": [
        "010000110",
        "010000110",
        "010011000",
        "011100000",
        "010000000",
        "010000000",
        "010000000",
        "010000001",
        "001111110",
    ],
}


def _draw_text(
    img: np.ndarray,
    cx: int,
    cy: int,
    text: str,
    scale: int,
    color: tuple[int, int, int],
    *,
    spacing: int = 1,
) -> None:
    glyphs: list[list[str]] = []
    for ch in text:
        if ch in _GLYPHS_9X9:
            glyphs.append(_GLYPHS_9X9[ch])
        else:
            glyphs.append(_FONT_5X7.get(ch.upper(), _FONT_5X7[" "]))
    if not glyphs:
        return
    total_cols = sum(len(g[0]) for g in glyphs) + spacing * (len(glyphs) - 1)
    max_rows = max(len(g) for g in glyphs)
    start_x = cx - (total_cols * scale) // 2
    x_cursor = start_x
    for g in glyphs:
        rows = len(g)
        cols = len(g[0])
        start_y = cy - (rows * scale) // 2
        for r_idx, row in enumerate(g):
            for c_idx, bit in enumerate(row):
                if bit == "1":
                    _fill_rect(
                        img,
                        x_cursor + c_idx * scale,
                        start_y + r_idx * scale,
                        x_cursor + (c_idx + 1) * scale,
                        start_y + (r_idx + 1) * scale,
                        color,
                    )
        x_cursor += (cols + spacing) * scale


def make_off_led_material(
    mat_name: str,
    image_name: str,
    *,
    cols: int = 48,
    rows: int = 12,
    tint_rgb: tuple[int, int, int] = (28, 32, 38),
    bezel_ratio: tuple[float, float, float, float] = (0.06, 0.06, 0.14, 0.14),
    is_lcd: bool = False,
) -> bpy.types.Material:
    """Create a realistic dark off-LED / stretch-LCD placeholder substrate material.

    Replaced at runtime by W1-S2 atos-led-shader.ts or timing shader; renders cleanly in static Blender review.
    """
    w, h = 256, 64
    img = np.zeros((h, w, 3), dtype=np.uint8)
    img[:, :] = (10, 12, 15)  # matte anti-glare black glass bezel
    l_r, r_r, t_r, b_r = bezel_ratio
    x0, x1 = int(w * l_r), int(w * (1.0 - r_r))
    y0, y1 = int(h * t_r), int(h * (1.0 - b_r))
    # Subtle metallic inner recess border
    _fill_rect(img, max(0, x0 - 2), max(0, y0 - 2), min(w, x1 + 2), min(h, y1 + 2), (24, 28, 34))
    _fill_rect(img, x0, y0, x1, y1, (7, 8, 10))
    if is_lcd:
        # Fine dark satin LCD panel with subtle scanline grid
        img[y0:y1, x0:x1] = tint_rgb
        img[y0:y1:2, x0:x1] = tuple(max(0, v - 5) for v in tint_rgb)
    else:
        # Discrete unlit diode dots inside active aperture
        aw = max(1, x1 - x0)
        ah = max(1, y1 - y0)
        step_x = max(2, aw // cols)
        step_y = max(2, ah // rows)
        for py in range(y0 + 1, y1 - 1, step_y):
            for px in range(x0 + 1, x1 - 1, step_x):
                img[py : min(y1, py + max(1, step_y - 1)), px : min(x1, px + max(1, step_x - 1))] = tint_rgb
    return pack_texture_material(
        mat_name,
        image_name,
        img,
        metallic=0.05,
        roughness=0.18 if is_lcd else 0.24,
        emission_strength=0.0,
        repeat=False,
    )


def make_timing_asset_tag_material(mat_name: str = "mat_v2_timing_tag") -> bpy.types.Material:
    """Original railway asset ID sticker ('1#下SG2') for departure timing display."""
    w, h = 256, 96
    img = np.full((h, w, 3), _hex("E6E2D4"), dtype=np.uint8)
    _fill_rect(img, 0, 0, w, 7, _hex("151920"))
    _fill_rect(img, 0, h - 7, w, h, _hex("151920"))
    _fill_rect(img, 0, 0, 7, h, _hex("151920"))
    _fill_rect(img, w - 7, 0, w, h, _hex("151920"))
    _fill_rect(img, 8, 8, w - 8, 22, _hex("233A58"))
    _draw_text(img, w // 2, 58, "1#下SG2", 5, _hex("0C0E12"), spacing=2)
    return pack_texture_material(mat_name, "v2_timing_tag", img, metallic=0.0, roughness=0.62)


def make_clock_face_material(mat_name: str = "mat_v2_clock_face") -> bpy.types.Material:
    """Crisp station clock dial with 60 ticks and 1-12 numerals, ZERO static hands."""
    size = 384
    cx = cy = size // 2
    img = np.full((size, size, 3), _hex("DCE0D4"), dtype=np.uint8)
    # Subtle outer metallic shadow ring
    yy, xx = np.ogrid[:size, :size]
    r2 = (xx - cx) ** 2 + (yy - cy) ** 2
    img[r2 > (size * 0.485) ** 2] = _hex("BAC0B8")
    img[(r2 <= (size * 0.485) ** 2) & (r2 > (size * 0.466) ** 2)] = _hex("1C2026")
    for i in range(60):
        ang = tau * i / 60.0
        major = (i % 5) == 0
        r_out = size * 0.445
        r_in = size * (0.370 if major else 0.412)
        x0, y0 = cx + r_in * sin(ang), cy - r_in * cos(ang)
        x1, y1 = cx + r_out * sin(ang), cy - r_out * cos(ang)
        _draw_line(img, x0, y0, x1, y1, 7.0 if major else 2.8, _hex("0B0E12"))
        if major:
            num = str(i // 5 or 12)
            rn = size * 0.300
            nx = int(round(cx + rn * sin(ang)))
            ny = int(round(cy - rn * cos(ang)))
            _draw_text(img, nx, ny, num, 5, _hex("0B0E12"), spacing=1)
    _draw_circle(img, cx, cy, 8.5, _hex("0B0E12"))
    return pack_texture_material(
        mat_name,
        "v2_clock_dial",
        img,
        metallic=0.0,
        roughness=0.52,
        emission_strength=0.04,
    )


def make_repeater_nameplate_material(mat_name: str = "mat_v2_repeater_plate") -> bpy.types.Material:
    """Original railway conductor repeater nameplate ('下非K2 / 車掌用')."""
    w, h = 256, 96
    img = np.full((h, w, 3), _hex("F0EFE8"), dtype=np.uint8)
    _fill_rect(img, 0, 0, w, 5, _hex("181C22"))
    _fill_rect(img, 0, h - 5, w, h, _hex("181C22"))
    _fill_rect(img, 0, 0, 5, h, _hex("181C22"))
    _fill_rect(img, w - 5, 0, w, h, _hex("181C22"))
    _fill_rect(img, 10, 50, w - 10, 53, _hex("323842"))
    _draw_text(img, w // 2, 27, "下非K2", 4, _hex("12161C"), spacing=2)
    _draw_text(img, w // 2, 72, "車掌用", 3, _hex("1E242C"), spacing=3)
    return pack_texture_material(mat_name, "v2_repeater_plate", img, metallic=0.04, roughness=0.46)


def make_telespi_sticker_material(mat_name: str = "mat_v2_telespi_sticker") -> bpy.types.Material:
    """Original Japanese platform intercom safety notice sticker ('張り紙', zero trademarks)."""
    w, h = 192, 256
    img = np.full((h, w, 3), _hex("EFECE1"), dtype=np.uint8)
    # Header safety stripe (cobalt blue)
    _fill_rect(img, 6, 6, w - 6, 52, _hex("1D4E89"))
    _draw_text(img, w // 2, 29, "テレスピ", 3, _hex("F7F9FA"), spacing=1)
    # Yellow caution sub-band
    _fill_rect(img, 6, 58, w - 6, 96, _hex("E7B82A"))
    _draw_text(img, w // 2, 77, "安全連絡", 3, _hex("181C22"), spacing=2)
    # Body bullet lines (clean technical diagram / instruction blocks)
    _fill_rect(img, 14, 112, w - 14, 116, _hex("3A4048"))
    for row_y in (130, 152, 174, 196):
        _draw_circle(img, 24, row_y + 4, 4.5, _hex("C63628") if row_y == 130 else _hex("2B3440"))
        _fill_rect(img, 36, row_y, w - 22 if row_y != 196 else w - 58, row_y + 8, _hex("3C434D"))
    # Footer emergency band
    _fill_rect(img, 6, 218, w - 6, h - 6, _hex("B92B27"))
    _draw_text(img, w // 2, 234, "TEL-02", 3, _hex("F8F8F4"), spacing=1)
    return pack_texture_material(mat_name, "v2_telespi_sticker", img, metallic=0.0, roughness=0.58)


def make_stop_sign_material(mat_name: str = "mat_v2_stop_sign") -> bpy.types.Material:
    """Original emergency stop button warning sign ('STOP / 非常停止')."""
    w, h = 256, 160
    img = np.full((h, w, 3), _hex("F2C01D"), dtype=np.uint8)
    # Outer black border
    _fill_rect(img, 0, 0, w, 6, _hex("181A1F"))
    _fill_rect(img, 0, h - 6, w, h, _hex("181A1F"))
    _fill_rect(img, 0, 0, 6, h, _hex("181A1F"))
    _fill_rect(img, w - 6, 0, w, h, _hex("181A1F"))
    # Red top header
    _fill_rect(img, 8, 8, w - 8, 78, _hex("C8201C"))
    _draw_text(img, w // 2, 43, "STOP", 6, _hex("F8F9FA"), spacing=2)
    # Japanese warning below
    _draw_text(img, w // 2, 112, "非常停止", 4, _hex("14171D"), spacing=2)
    # Downward triangle arrow cue
    for dy in range(14):
        span = max(1, 16 - dy)
        _fill_rect(img, w // 2 - span, 138 + dy, w // 2 + span, 139 + dy, _hex("C8201C"))
    return pack_texture_material(mat_name, "v2_stop_sign", img, metallic=0.05, roughness=0.40)


def make_vending_display_material(mat_name: str = "vending_display_emissive") -> bpy.types.Material:
    """Original unbranded glowing Japanese platform beverage vending showcase."""
    w, h = 256, 256
    img = np.full((h, w, 3), _hex("ECEFE9"), dtype=np.uint8)
    # Subtle warm fluorescent shelf backlighting gradient
    for y in range(h):
        shade = 0.92 + 0.08 * sin(pi * (y % 80) / 80.0)
        img[y] = np.clip(img[y].astype(np.float32) * shade, 0, 255).astype(np.uint8)

    shelf_ys = [68, 148, 228]
    palette = [
        _hex("2A7B4F"), _hex("D84A32"), _hex("2864A8"), _hex("E8B828"),
        _hex("4AA1C8"), _hex("70A83C"), _hex("C86832"), _hex("3A4E74"),
    ]
    for row_i, sy in enumerate(shelf_ys):
        # Shelf bar + cold/hot color indicator strip (blue=cold, red=hot)
        _fill_rect(img, 6, sy, w - 6, sy + 7, _hex("A8B0B8"))
        for slot in range(8):
            bx = 16 + slot * 29
            col = palette[(slot + row_i * 3) % len(palette)]
            # Unbranded bottle/can silhouette
            bh = 44 if row_i < 2 else 36
            bw = 18
            _fill_rect(img, bx, sy - bh, bx + bw, sy - 2, col)
            _fill_rect(img, bx + 4, sy - bh - 6, bx + bw - 4, sy - bh, _hex("D8DDE2"))
            # Neutral geometric label band (no trademark)
            _fill_rect(img, bx + 1, sy - bh + 12, bx + bw - 1, sy - bh + 22, _hex("F4F6F4"))
            # Cold (blue) / hot (red) price strip
            strip_col = _hex("D63228") if (row_i == 2 and slot >= 5) else _hex("1E6BB8")
            _fill_rect(img, bx - 1, sy + 8, bx + bw + 1, sy + 16, strip_col)
    return pack_texture_material(
        mat_name,
        "v2_vending_showcase",
        img,
        metallic=0.0,
        roughness=0.22,
        emission_strength=1.25,
    )


def make_trash_label_material(mat_name: str = "mat_v2_trash_label") -> bpy.types.Material:
    """Original recycling classification placard for dual platform trash bins."""
    w, h = 256, 128
    img = np.full((h, w, 3), _hex("E6E8E6"), dtype=np.uint8)
    # Left half: bottles & cans (teal-blue), Right half: general/paper (amber-green)
    _fill_rect(img, 6, 6, 122, 42, _hex("1E6B9E"))
    _fill_rect(img, 134, 6, 250, 42, _hex("2E7D4E"))
    _draw_text(img, 64, 24, "PET/CAN", 2, _hex("F6F8F8"), spacing=1)
    _draw_text(img, 192, 24, "PAPER", 2, _hex("F6F8F8"), spacing=1)
    # Simple geometric bottle & sheet icons
    _fill_rect(img, 42, 62, 62, 110, _hex("1E6B9E"))
    _fill_rect(img, 48, 52, 56, 62, _hex("1E6B9E"))
    _fill_rect(img, 72, 72, 90, 110, _hex("2E84B8"))
    _fill_rect(img, 168, 56, 216, 110, _hex("2E7D4E"))
    _fill_rect(img, 174, 66, 210, 72, _hex("E6E8E6"))
    _fill_rect(img, 174, 80, 210, 86, _hex("E6E8E6"))
    _fill_rect(img, 174, 94, 202, 100, _hex("E6E8E6"))
    return pack_texture_material(mat_name, "v2_trash_label", img, metallic=0.02, roughness=0.45)


def make_weathered_material(
    mat_name: str,
    base_hex: str,
    *,
    seed: int = 101,
    metallic: float = 0.05,
    roughness: float = 0.78,
    streak_strength: float = 0.14,
) -> bpy.types.Material:
    """Procedural weathered concrete / galvanized steel / painted metal patina tile (zero plastic look)."""
    if mat_name in bpy.data.materials:
        return bpy.data.materials[mat_name]
    rng = np.random.default_rng(seed)
    size = 128
    base = np.array(_hex(base_hex), dtype=np.float32)
    noise = rng.normal(0.0, 1.0, (size, size)).astype(np.float32)
    # Vertical mineral streaks + fine grain
    col_var = rng.normal(0.0, 1.0, (1, size)).astype(np.float32)
    row_grad = np.linspace(0.95, 1.04, size, dtype=np.float32)[:, None]
    factor = row_grad + streak_strength * (0.55 * col_var + 0.45 * noise)
    rgb = np.clip(base[None, None, :] * factor[:, :, None], 0, 255).astype(np.uint8)
    return pack_texture_material(
        mat_name,
        f"patina_{mat_name}",
        rgb,
        metallic=metallic,
        roughness=roughness,
        repeat=True,
    )
