#!/usr/bin/env python3
"""
Builds the dot-matrix lettering of the printed ticket faces (P4-S12-B).

Source: Noto Sans JP from the locked `@fontsource/noto-sans-jp` package (SIL OFL 1.1). Each
glyph is set at a fixed dot size with FreeType's monochrome auto-hinter and stored as bits,
so screen, SVG, PNG and print all draw the same dots with no font installed.

The figures and letters of the JR faces, and the figures of the Odakyu face, are SENKIRO's own:
centre lines in PEN below, drawn with a round pen, because Noto's figures are unlike the
even-stroked ones on the real tickets.

Characters: every one used by the station, operator and line names of data-japan and
data-kansai, plus kana, ASCII and the fixed wording of the faces.

Needs Python 3 with Pillow, numpy and fontTools:
  python packages/ticket-museum/scripts/build-print-glyphs.py [--check]
"""

from __future__ import annotations

import argparse
import base64
import glob
import io
import os
import re
import sys
from concurrent.futures import ProcessPoolExecutor

import numpy as np
from fontTools.pens.recordingPen import DecomposingRecordingPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont
from PIL import Image, ImageDraw, ImageFont

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
FONTS = os.path.join(ROOT, "apps", "web", "node_modules", "@fontsource", "noto-sans-jp", "files")
OUT = os.path.join(ROOT, "packages", "ticket-museum", "src", "print")
NAME_SOURCES = [
    "packages/data-japan/src/generated/national-stations.ts",
    "packages/data-japan/src/generated/national-rail.ts",
    "packages/data-kansai/src/kansai/generated/kansai-stations.ts",
    "packages/data-kansai/src/kanto-preview/generated/kanto-stations.ts",
]
CJK = re.compile("[\u3005\u3006\u3400-\u9fff\uf900-\ufaff]")
KANA = "".join(map(chr, [*range(0x3041, 0x3097), *range(0x30A1, 0x30FB), 0x30FC, 0x30FB])) + "、。＆"
ASCII = "".join(map(chr, range(0x21, 0x7F))) + "¥"
WORDING = (
    "乗車券指定席特急自由別行普通入場経由月日から有効券面表示の都区市内各駅下前途無証明書携帯学割"
    "発着号番円記念館幹制関西東北海南予約取消変山手線環状福岡仙台札幌広島神戸横浜"
    "新快速特別急行準通勤区間直臨時寝台列車料金運賃"
    "全線限定旅客会社利用案内覧箱根登山海賊船社学"
)

OPERATORS = "小田急電鉄東武西武京成京浜急行京王東京地下鉄近畿日本鉄道南海阪急阪神京阪名古屋泉北高速記念館"

# name: (weight, x scale, px per em, cell width, cell height, baseline, characters)
SETS = {
    "mars": {
        "station": (400, 0.74, 49, 37, 51, 44, "names"),
        "text": (300, 0.72, 24, 19, 26, 22, "names"),
        "wide": (300, 0.92, 24, 24, 26, 22, "証明書を携帯して下さい学割変定期"),
    },
    "square": {
        "station": (500, 1.0, 52, 54, 56, 48, "names"),
        "medium": (400, 1.0, 32, 36, 36, 31, "wording+wide figures"),
        "company": (400, 1.0, 24, 28, 28, 24, OPERATORS),
        "latin": (400, 0.92, 23, 24, 26, 20, "ascii"),
        "small": (500, 1.0, 24, 26, 27, 22, "発着号車番席円"),
    },
}

# Sets whose strokes should stay even: averaged over 8 × 8 samples instead of hinted.
EVEN = {"medium", "company", "latin", "small"}

# name: (box width, box height, pen, letter pen, cell width, cell height, baseline)
# The box is the outer size of a figure; everything else keeps to its proportions.
PEN_SETS = {
    "mars": {
        "figure": (15, 23, 2.3, 1.3, 23, 31, 25),
        "large": (19, 28, 3.0, 3.0, 27, 36, 30),
        "half": (9, 21, 2.1, 1.9, 13, 29, 24),
        "mark": (33, 38, 3.4, 3.4, 41, 45, 43),
        "yen": (15, 20, 1.6, 1.6, 21, 26, 22),
    },
    "square": {
        "tall": (18, 45, 4.0, 4.0, 26, 56, 47),
        "digit": (16, 21, 2.6, 2.6, 22, 28, 23),
        "serial": (11, 24, 2.3, 2.3, 15, 31, 25),
    },
}

# Centre lines on a field 10 wide and 16 high, M/L/C only. `1` has no foot on the JR faces.
PEN = {
    "0": "M5 0C8.6 0 10 2.6 10 8C10 13.4 8.6 16 5 16C1.4 16 0 13.4 0 8C0 2.6 1.4 0 5 0",
    "1": "M2.4 3.4L5.8 0L5.8 16",
    "2": "M0.2 4.2C0.4 1.6 2.3 0 5 0C7.9 0 9.7 1.7 9.7 4.3C9.7 6.6 8.2 8.2 5.6 10.3C2.6 12.7 0.7 14.2 0.1 16L10 16",
    "3": "M0.4 2.9C1.1 1 2.8 0 5 0C7.8 0 9.5 1.5 9.5 3.8C9.5 6.2 7.6 7.4 4.4 7.4C8 7.4 10 9 10 11.6C10 14.4 8 16 5 16C2.3 16 0.6 14.9 0 12.7",
    "4": "M7.5 16L7.5 0L0 11.3L10 11.3",
    "5": "M9.3 0L1.7 0L0.9 7.6C2 6.5 3.5 5.9 5.1 5.9C8.1 5.9 10 7.9 10 10.9C10 14 8 16 5 16C2.4 16 0.7 15 0 12.9",
    "6": "M9.3 2.6C8.6 0.9 7.2 0 5.4 0C1.8 0 0 3.4 0 9C0 13.6 1.8 16 5 16C8.1 16 10 14.1 10 11.1C10 8.1 8.1 6.3 5.2 6.3C2.6 6.3 0.7 7.7 0 10",
    "7": "M0 0L10 0C6.6 4.6 4.7 9.6 4.3 16",
    "8": "M5 0C7.7 0 9.3 1.5 9.3 3.8C9.3 6 7.6 7.4 5 7.4C2.4 7.4 0.7 6 0.7 3.8C0.7 1.5 2.3 0 5 0M5 7.4C8.2 7.4 10 9.1 10 11.7C10 14.4 8.1 16 5 16C1.9 16 0 14.4 0 11.7C0 9.1 1.8 7.4 5 7.4",
    "9": "M0.7 13.4C1.4 15.1 2.8 16 4.6 16C8.2 16 10 12.6 10 7C10 2.4 8.2 0 5 0C1.9 0 0 1.9 0 4.9C0 7.9 1.9 9.7 4.8 9.7C7.4 9.7 9.3 8.3 10 6",
    "A": "M0 16L5 0L10 16M1.7 10.8L8.3 10.8",
    "B": "M0 0L0 16L5.6 16C8.6 16 10 14.3 10 11.8C10 9.2 8.5 7.6 5.6 7.6L0 7.6M0 0L5.2 0C7.9 0 9.3 1.4 9.3 3.8C9.3 6.2 7.9 7.6 5.2 7.6",
    "C": "M10 4.2C9.3 1.6 7.6 0 5.2 0C1.7 0 0 3 0 8C0 13 1.7 16 5.2 16C7.6 16 9.3 14.4 10 11.8",
    "D": "M0 0L4.4 0C8.4 0 10 3 10 8C10 13 8.4 16 4.4 16L0 16L0 0",
    "E": "M9.6 0L0 0L0 16L10 16M0 7.7L8.6 7.7",
    "F": "M10 0L0 0L0 16M0 7.8L8.8 7.8",
    "G": "M9.8 4C9.1 1.5 7.5 0 5.2 0C1.7 0 0 3 0 8C0 13 1.7 16 5.2 16C8.4 16 10 13.6 10 8.8L5.6 8.8",
    "H": "M0 0L0 16M10 0L10 16M0 7.7L10 7.7",
    "I": "M5 0L5 16",
    "J": "M8.4 0L8.4 11.4C8.4 14.4 7.1 16 4.4 16C1.8 16 0.4 14.5 0.2 11.8",
    "K": "M0 0L0 16M9.6 0L0 10.4M3.6 6.6L10 16",
    "L": "M0 0L0 16L10 16",
    "M": "M0 16L0 0L5 10.5L10 0L10 16",
    "N": "M0 16L0 0L10 16L10 0",
    "O": "M5 0C8.4 0 10 3 10 8C10 13 8.4 16 5 16C1.6 16 0 13 0 8C0 3 1.6 0 5 0",
    "P": "M0 16L0 0L5.6 0C8.6 0 10 1.7 10 4.4C10 7.1 8.6 8.8 5.6 8.8L0 8.8",
    "Q": "M5 0C8.4 0 10 3 10 8C10 13 8.4 16 5 16C1.6 16 0 13 0 8C0 3 1.6 0 5 0M5.6 11.6L10 17.2",
    "R": "M0 16L0 0L5.6 0C8.6 0 10 1.6 10 4.2C10 6.8 8.6 8.4 5.6 8.4L0 8.4M5.6 8.4L10 16",
    "S": "M9.5 3.4C8.8 1.2 7.3 0 5 0C2.2 0 0.4 1.6 0.4 4C0.4 9 10 6.6 10 11.8C10 14.4 8 16 5 16C2.4 16 0.7 14.7 0 12.3",
    "T": "M0 0L10 0M5 0L5 16",
    "U": "M0 0L0 10.6C0 14.4 1.7 16 5 16C8.3 16 10 14.4 10 10.6L10 0",
    "V": "M0 0L5 16L10 0",
    "W": "M0 0L2.5 16L5 4L7.5 16L10 0",
    "X": "M0 0L10 16M10 0L0 16",
    "Y": "M0 0L5 8.2L10 0M5 8.2L5 16",
    "Z": "M0.4 0L10 0L0 16L10 16",
    "e": "M1.2 11L8.2 11C8.2 8.2 7 6.8 4.8 6.8C2.4 6.8 1.1 8.5 1.1 11.4C1.1 14.4 2.5 16 5 16C6.6 16 7.7 15.3 8.3 13.8",
    "(": "M7.6 -1C5.4 1.8 4.4 4.6 4.4 8C4.4 11.4 5.4 14.2 7.6 17",
    ")": "M2.4 -1C4.6 1.8 5.6 4.6 5.6 8C5.6 11.4 4.6 14.2 2.4 17",
    "-": "M0.4 8.6L9.6 8.6",
    "¥": "M0.8 0L5 7.4L9.2 0M5 7.4L5 16M1 8.6L9 8.6M1 11.6L9 11.6",
    ",": "M5 15.2L5 16C5 17.4 4.5 18.4 3.6 19.2",
    ".": "M5 15.6L5 16",
    ":": "M5 4.6L5 5M5 11.6L5 12",
}
SQUARE_ONE = "M1.6 2.8C3.6 2.6 5 1.6 5.4 0L5.4 16M1.2 16L9.4 16"
THIN = set("()-,¥e")


def name_characters() -> str:
    found: set[str] = set(KANA) | set(CJK.findall(WORDING))
    for rel in NAME_SOURCES:
        with open(os.path.join(ROOT, rel), encoding="utf-8") as handle:
            found |= set(CJK.findall(handle.read()))
    return "".join(sorted(found))


def scaled_fonts(weight: int, sx: float, px: int, wanted: str) -> dict[str, ImageFont.FreeTypeFont]:
    """Slices of the package that hold `wanted`, condensed horizontally by `sx`."""
    need = {ord(c) for c in wanted}
    fonts: dict[str, ImageFont.FreeTypeFont] = {}
    files = [os.path.join(FONTS, f"noto-sans-jp-latin-{weight}-normal.woff")]
    files += sorted(
        glob.glob(os.path.join(FONTS, f"noto-sans-jp-[0-9]*-{weight}-normal.woff")),
        key=lambda p: int(re.search(r"jp-(\d+)-", p).group(1)),
    )
    for path in files:
        font = TTFont(path)
        cmap = font.getBestCmap()
        hit = sorted((set(cmap) & need) - {ord(c) for c in fonts})
        if not hit:
            continue
        glyph_set, glyf = font.getGlyphSet(), font["glyf"]
        drawn = {}
        for code in hit:
            record = DecomposingRecordingPen(glyph_set)
            glyph_set[cmap[code]].draw(record)
            pen = TTGlyphPen(None)
            record.replay(TransformPen(pen, (sx, 0, 0, 1, 0, 0)))
            drawn[cmap[code]] = pen.glyph()
        for name, glyph in drawn.items():
            glyf[name] = glyph
            advance, lsb = font["hmtx"][name]
            font["hmtx"][name] = (round(advance * sx), round(lsb * sx))
        for table in list(font.keys()):
            if table not in {"head", "hhea", "maxp", "OS/2", "hmtx", "cmap", "loca", "glyf", "name", "post", "GlyphOrder"}:
                del font[table]
        for name in font.getGlyphOrder():
            glyf[name].removeHinting()
        font.flavor = None
        buffer = io.BytesIO()
        font.save(buffer)
        for code in hit:
            fonts[chr(code)] = ImageFont.truetype(
                io.BytesIO(buffer.getvalue()), px, layout_engine=ImageFont.Layout.BASIC
            )
    missing = sorted(set(wanted) - set(fonts))
    if missing:
        print("not in Noto Sans JP:", " ".join(f"U+{ord(c):04X}" for c in missing), file=sys.stderr)
    return fonts


def bits(font: ImageFont.FreeTypeFont, char: str, w: int, h: int, baseline: int) -> bytes:
    """One glyph, centred in its cell, row by row, padded to whole bytes per glyph."""
    pad = 24
    image = Image.new("1", (w + pad * 2, h + pad * 2))
    draw = ImageDraw.Draw(image)
    draw.fontmode = "1"
    left = pad + round((w - font.getlength(char)) / 2)
    draw.text((left, pad + baseline), char, font=font, fill=1, anchor="ls")
    return np.packbits(np.array(image, dtype=bool)[pad : pad + h, pad : pad + w].reshape(-1)).tobytes()


def even_bits(font: ImageFont.FreeTypeFont, char: str, w: int, h: int, baseline: int) -> bytes:
    """One glyph from an eight times larger font, a dot being set when it is half covered."""
    zoom = 8
    image = Image.new("L", (w * zoom, h * zoom))
    left = round((w * zoom - font.getlength(char)) / 2)
    ImageDraw.Draw(image).text((left, baseline * zoom), char, font=font, fill=255, anchor="ls")
    cover = np.asarray(image, dtype=np.float32).reshape(h, zoom, w, zoom).mean(axis=(1, 3))
    return np.packbits((cover >= 118).reshape(-1)).tobytes()


def pen_bits(char: str, box: tuple[int, int], pen: float, w: int, h: int, baseline: int, foot: bool) -> bytes:
    """One drawn figure, centred in its cell. `box` is the outer size, pen included."""
    zoom = 8
    path = SQUARE_ONE if foot and char == "1" else PEN[char]
    left = (w - box[0]) / 2 + pen / 2
    top = baseline - box[1] + pen / 2
    sx, sy = (box[0] - pen) / 10, (box[1] - pen) / 16
    image = Image.new("L", (w * zoom, h * zoom))
    draw = ImageDraw.Draw(image)

    def dab(x: float, y: float) -> None:
        cx, cy, r = (left + x * sx) * zoom, (top + y * sy) * zoom, pen * zoom / 2
        draw.ellipse((cx - r, cy - r, cx + r, cy + r), fill=255)

    at = (0.0, 0.0)
    for command, numbers in re.findall(r"([MLC])([^MLC]+)", path):
        v = [float(n) for n in numbers.split()]
        if command == "C":
            for i in range(201):
                t = i / 200
                k = ((1 - t) ** 3, 3 * t * (1 - t) ** 2, 3 * t * t * (1 - t), t**3)
                dab(
                    k[0] * at[0] + k[1] * v[0] + k[2] * v[2] + k[3] * v[4],
                    k[0] * at[1] + k[1] * v[1] + k[2] * v[3] + k[3] * v[5],
                )
        elif command == "L":
            for i in range(201):
                dab(at[0] + (v[0] - at[0]) * i / 200, at[1] + (v[1] - at[1]) * i / 200)
        at = (v[-2], v[-1])
    cover = np.asarray(image, dtype=np.float32).reshape(h, zoom, w, zoom).mean(axis=(1, 3))
    return np.packbits((cover >= 127).reshape(-1)).tobytes()


def key_string(chars: str) -> str:
    """Code points as base-36 deltas: no CJK text, so the UI font subset does not grow."""
    out, last = [], 0
    for char in chars:
        value, digits = ord(char) - last, ""
        last = ord(char)
        while True:
            value, rest = divmod(value, 36)
            digits = "0123456789abcdefghijklmnopqrstuvwxyz"[rest] + digits
            if value == 0:
                break
        out.append(digits)
    return " ".join(out)


def font_set(family: str, key: str, names: str) -> tuple[str, bytes]:
    weight, sx, px, w, h, baseline, which = SETS[family][key]
    wide = "０１２３４５６７８９"
    wanted = {
        "names": names,
        "wording+wide figures": "".join(sorted(set(WORDING + KANA + wide))),
        "ascii": ASCII,
    }.get(which, which)
    even = key in EVEN
    fonts = scaled_fonts(weight, sx, px * 8 if even else px, wanted)
    draw = even_bits if even else bits
    chars = "".join(sorted(set(wanted) & set(fonts)))
    return chars, b"".join(draw(fonts[c], c, w, h, baseline) for c in chars)


def pen_set(family: str, key: str) -> tuple[str, bytes]:
    bw, bh, pen, letter_pen, w, h, baseline = PEN_SETS[family][key]

    def pen_of(char: str) -> float:
        if char in ".:":
            return pen + 0.8
        if char.isdigit():
            return pen
        return min(letter_pen, 1.6) if char in THIN else letter_pen

    chars = {"mark": "C", "yen": "¥"}.get(key) or "".join(sorted(PEN))
    foot = family == "square"
    return chars, b"".join(pen_bits(c, (bw, bh), pen_of(c), w, h, baseline, foot) for c in chars)


def entry(key: str, value: str) -> list[str]:
    """One property as Biome formats it: text with spaces breaks after the key at 100 columns."""
    line = f"    {key}: '{value}',"
    return [line] if len(line) <= 100 else [f"    {key}:", f"      '{value}',"]


def source_of(family: str, built: dict[tuple[str, str], tuple[str, bytes]]) -> str:
    lines = [
        "// Generated by packages/ticket-museum/scripts/build-print-glyphs.py. Do not edit.",
        "// Kanji, kana and Latin text: dots derived from Noto Sans JP, SIL Open Font License 1.1",
        "// (see OFL-1.1.txt here). Pen-drawn figures: SENKIRO's own.",
        "import type { GlyphSetData } from './glyphs.ts';",
        "",
        f"export const {family.upper()}_GLYPHS = {{",
    ]
    for key in [*SETS[family], *PEN_SETS[family]]:
        w, h, baseline = SETS[family][key][3:6] if key in SETS[family] else PEN_SETS[family][key][4:7]
        chars, data = built[family, key]
        lines += [
            f"  {key}: {{",
            f"    width: {w},",
            f"    height: {h},",
            f"    baseline: {baseline},",
            *entry("codes", key_string(chars)),
            f"    bits: '{base64.b64encode(data).decode()}',",
            "  },",
        ]
        print(f"{family}.{key}: {len(chars)} glyphs, {len(data)} bytes")
    lines += ["} as const satisfies Readonly<Record<string, GlyphSetData>>;", ""]
    return "\n".join(lines)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--check", action="store_true", help="fail when the output is stale")
    check = parser.parse_args().check
    names = name_characters()
    with ProcessPoolExecutor(max_workers=4) as pool:
        jobs = {(f, k): pool.submit(font_set, f, k, names) for f in SETS for k in SETS[f]}
        jobs |= {(f, k): pool.submit(pen_set, f, k) for f in PEN_SETS for k in PEN_SETS[f]}
        built = {name: job.result() for name, job in jobs.items()}
    stale = False
    for family in SETS:
        text = source_of(family, built)
        path = os.path.join(OUT, f"{family}-glyphs.generated.ts")
        if check:
            with open(path, encoding="utf-8", newline="") as handle:
                stale |= handle.read().replace("\r\n", "\n") != text
        else:
            with open(path, "w", encoding="utf-8", newline="\n") as handle:
                handle.write(text)
    if stale:
        print("print glyphs are out of date", file=sys.stderr)
    return 1 if stale else 0


if __name__ == "__main__":
    raise SystemExit(main())
