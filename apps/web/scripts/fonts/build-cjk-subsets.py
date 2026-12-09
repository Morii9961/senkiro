#!/usr/bin/env python3
"""
Deterministic CJK font subsetting & merging for @senkiro/web (P3.5-R5).

Reads locked @fontsource/* packages under apps/web/node_modules/@fontsource,
collects all glyphs used across UI copy (apps/web/src, index.html) and published
runtime packages (packages/*/src, excluding data-pipeline/tests/scripts), subsets
each hit unicode-range slice via fontTools, merges each weight cut into a single
WOFF2 file, and writes:
  - apps/web/src/assets/fonts/<pkg>-<weight>-subset.woff2 (9 cuts)
  - apps/web/src/assets/fonts/fonts-cjk.css
  - apps/web/src/assets/fonts/manifest.json
  - apps/web/src/assets/fonts/OFL-1.1.txt

Reproduce:
  pnpm --filter @senkiro/web run fonts:subset
"""

from __future__ import annotations

import argparse
from concurrent.futures import ProcessPoolExecutor
import hashlib
import json
import os
import re
import shutil
import sys
import tempfile
from typing import Any

from fontTools.merge import Merger
from fontTools.subset import Options, Subsetter
from fontTools.ttLib import TTFont

WEB_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
REPO_ROOT = os.path.abspath(os.path.join(WEB_DIR, "..", ".."))
NODE_MODULES_FONTSOURCE = os.path.join(WEB_DIR, "node_modules", "@fontsource")
OUT_DIR = os.path.join(WEB_DIR, "src", "assets", "fonts")
REPRO_CMD = "pnpm --filter @senkiro/web run fonts:subset"

# 9 active CJK weight cuts verified in P3.5-R1 against CSS Fonts Level 4 §5.2.
CUTS: list[dict[str, Any]] = [
    {"pkg": "noto-sans-sc", "family": "Noto Sans SC", "weight": 300, "include_ascii": False},
    {"pkg": "noto-sans-sc", "family": "Noto Sans SC", "weight": 400, "include_ascii": False},
    {"pkg": "noto-sans-sc", "family": "Noto Sans SC", "weight": 500, "include_ascii": False},
    {"pkg": "noto-sans-jp", "family": "Noto Sans JP", "weight": 300, "include_ascii": False},
    {"pkg": "noto-sans-jp", "family": "Noto Sans JP", "weight": 500, "include_ascii": False},
    {"pkg": "noto-serif-sc", "family": "Noto Serif SC", "weight": 600, "include_ascii": True},
    {"pkg": "noto-serif-sc", "family": "Noto Serif SC", "weight": 900, "include_ascii": True},
    {"pkg": "shippori-mincho", "family": "Shippori Mincho", "weight": 600, "include_ascii": True},
    {"pkg": "shippori-mincho", "family": "Shippori Mincho", "weight": 800, "include_ascii": True},
]

# Intl.NumberFormat(lang, { style: 'currency', currency: 'JPY' }) and common CJK punctuation.
SAFETY_PUNCT = "￥¥・·—–…※〜～「」『』【】（）〔〕《》〈〉、。，．：；？！"
SCAN_EXTS = {".ts", ".tsx", ".css", ".json"}
COMMENT_STRIP_EXTS = {".ts", ".tsx", ".js", ".css"}
SKIP_DIRS = {"node_modules", "dist", "tests", "scripts", "coverage", ".turbo"}


def walk_source_files() -> list[str]:
    files: list[str] = []
    web_src = os.path.join(WEB_DIR, "src")
    for dp, dns, fns in os.walk(web_src):
        dns[:] = sorted(d for d in dns if d not in SKIP_DIRS and d != "fonts")
        for fn in sorted(fns):
            if os.path.splitext(fn)[1] in SCAN_EXTS:
                files.append(os.path.join(dp, fn))
    index_html = os.path.join(WEB_DIR, "index.html")
    if os.path.exists(index_html):
        files.append(index_html)

    packages_dir = os.path.join(REPO_ROOT, "packages")
    for pkg in sorted(os.listdir(packages_dir)):
        if pkg == "data-pipeline":
            continue
        pkg_src = os.path.join(packages_dir, pkg, "src")
        if not os.path.isdir(pkg_src):
            continue
        for dp, dns, fns in os.walk(pkg_src):
            dns[:] = sorted(d for d in dns if d not in SKIP_DIRS)
            for fn in sorted(fns):
                if os.path.splitext(fn)[1] in SCAN_EXTS:
                    files.append(os.path.join(dp, fn))
    return files


def strip_comments(src: str) -> str:
    out: list[str] = []
    i = 0
    n = len(src)
    state = "code"
    while i < n:
        c = src[i]
        nxt = src[i + 1] if i + 1 < n else ""
        if state == "line":
            if c == "\n":
                state = "code"
                out.append("\n")
            i += 1
            continue
        if state == "block":
            if c == "*" and nxt == "/":
                state = "code"
                i += 2
                continue
            i += 1
            continue
        if state in ("single", "double", "template"):
            out.append(c)
            if c == "\\" and i + 1 < n:
                out.append(nxt)
                i += 2
                continue
            if (
                (state == "single" and c == "'")
                or (state == "double" and c == '"')
                or (state == "template" and c == "`")
            ):
                state = "code"
            i += 1
            continue
        if c == "/" and nxt == "/":
            state = "line"
            i += 2
            continue
        if c == "/" and nxt == "*":
            state = "block"
            i += 2
            continue
        if c == "'":
            state = "single"
            out.append(c)
            i += 1
            continue
        if c == '"':
            state = "double"
            out.append(c)
            i += 1
            continue
        if c == "`":
            state = "template"
            out.append(c)
            i += 1
            continue
        out.append(c)
        i += 1
    return "".join(out)


def decode_unicode_escapes(text: str) -> str:
    text = re.sub(r"\\u\{([0-9a-fA-F]+)\}", lambda m: chr(int(m.group(1), 16)), text)
    text = re.sub(r"\\u([0-9a-fA-F]{4})", lambda m: chr(int(m.group(1), 16)), text)
    return text


def is_cjk_char(cp: int) -> bool:
    return (
        (0x3040 <= cp <= 0x30FF)
        or (0x31F0 <= cp <= 0x31FF)
        or (0x3400 <= cp <= 0x4DBF)
        or (0x4E00 <= cp <= 0x9FFF)
        or (0xF900 <= cp <= 0xFAFF)
        or (0xFF65 <= cp <= 0xFF9F)
        or (0x20000 <= cp <= 0x2EBEF)
        or cp in (0x3005, 0x3006, 0x3007, 0x303B)
    )


def collect_target_codepoints() -> tuple[int, set[int], set[int], set[int]]:
    files = walk_source_files()
    non_ascii: set[int] = set()
    for path in files:
        with open(path, "r", encoding="utf-8") as fh:
            txt = fh.read()
        if os.path.splitext(path)[1] in COMMENT_STRIP_EXTS:
            txt = strip_comments(txt)
        txt = decode_unicode_escapes(txt)
        for ch in txt:
            cp = ord(ch)
            if cp > 0x7F:
                non_ascii.add(cp)
    for ch in SAFETY_PUNCT:
        non_ascii.add(ord(ch))
    ascii_cps = set(range(0x20, 0x7F))
    cjk_cps = {cp for cp in non_ascii if is_cjk_char(cp)}
    return len(files), ascii_cps, non_ascii, cjk_cps


def parse_unicode_range(expr: str) -> set[int]:
    cps: set[int] = set()
    for part in expr.split(","):
        part = part.strip()
        if not part.lower().startswith("u+"):
            continue
        rng = part[2:]
        if "-" in rng:
            a, z = rng.split("-", 1)
            cps.update(range(int(a, 16), int(z, 16) + 1))
        elif "?" in rng:
            a = int(rng.replace("?", "0"), 16)
            z = int(rng.replace("?", "F"), 16)
            cps.update(range(a, z + 1))
        else:
            cps.add(int(rng, 16))
    return cps


def format_unicode_range(cps: set[int]) -> str:
    sorted_cps = sorted(cps)
    if not sorted_cps:
        return ""
    ranges: list[str] = []
    start = prev = sorted_cps[0]
    for cp in sorted_cps[1:]:
        if cp == prev + 1:
            prev = cp
        else:
            ranges.append(f"U+{start:04X}" if start == prev else f"U+{start:04X}-{prev:04X}")
            start = prev = cp
    ranges.append(f"U+{start:04X}" if start == prev else f"U+{start:04X}-{prev:04X}")
    return ", ".join(ranges)


def parse_fontsource_slices(pkg: str, weight: int) -> list[tuple[str, set[int]]]:
    css_path = os.path.join(NODE_MODULES_FONTSOURCE, pkg, f"{weight}.css")
    if not os.path.exists(css_path):
        raise FileNotFoundError(f"Missing @fontsource CSS: {css_path}. Run pnpm install first.")
    with open(css_path, "r", encoding="utf-8") as fh:
        css = fh.read()
    slices: list[tuple[str, set[int]]] = []
    base = os.path.dirname(css_path)
    for block in re.findall(r"@font-face\s*\{([^}]+)\}", css):
        m_url = re.search(r"url\(\./(files/[^)]+\.woff2)\)", block)
        m_ur = re.search(r"unicode-range:\s*([^;]+);", block)
        if not m_url or not m_ur:
            continue
        slices.append((os.path.join(base, m_url.group(1)), parse_unicode_range(m_ur.group(1))))
    return slices


def build_single_cut(args: tuple[dict[str, Any], list[int], str]) -> dict[str, Any]:
    cut, want_list, out_dir = args
    pkg = cut["pkg"]
    family = cut["family"]
    weight = cut["weight"]
    want = set(want_list)

    slices = parse_fontsource_slices(pkg, weight)
    hit_slices: list[tuple[str, set[int]]] = []
    for woff2_path, ur in slices:
        inter = ur & want
        if inter:
            hit_slices.append((woff2_path, inter))

    tmp = tempfile.mkdtemp(prefix=f"sk_subset_{pkg}_{weight}_")
    try:
        sub_ttfs: list[str] = []
        covered: set[int] = set()
        orig_metrics: dict[int, tuple[int, int]] = {}
        head_created = None
        head_modified = None

        for idx, (woff2_path, inter) in enumerate(hit_slices):
            tt = TTFont(woff2_path)
            if head_created is None and "head" in tt:
                head_created = tt["head"].created
                head_modified = tt["head"].modified
            cmap = tt.getBestCmap() or {}
            present = inter & set(cmap.keys())
            if not present:
                tt.close()
                continue
            hmtx = tt["hmtx"]
            for cp in present:
                if cp not in orig_metrics:
                    orig_metrics[cp] = hmtx[cmap[cp]]
            opts = Options()
            opts.layout_features = ["*"]
            opts.name_IDs = ["*"]
            opts.notdef_outline = True
            opts.hinting = True
            opts.recalc_timestamp = False
            subsetter = Subsetter(options=opts)
            subsetter.populate(unicodes=present)
            subsetter.subset(tt)

            ttf_path = os.path.join(tmp, f"{idx:04d}.ttf")
            tt.flavor = None
            tt.save(ttf_path)
            tt.close()
            sub_ttfs.append(ttf_path)
            covered |= present

        if not sub_ttfs:
            raise RuntimeError(f"No matching glyphs found for {pkg} {weight}")

        merger = Merger()
        merged_tt = merger.merge(sub_ttfs)
        if "head" in merged_tt and head_created is not None and head_modified is not None:
            merged_tt["head"].created = head_created
            merged_tt["head"].modified = head_modified

        out_name = f"{pkg}-{weight}-subset.woff2"
        out_path = os.path.join(out_dir, out_name)
        merged_tt.flavor = "woff2"
        merged_tt.save(out_path)

        merged_cmap = merged_tt.getBestCmap() or {}
        merged_hmtx = merged_tt["hmtx"]
        missing = covered - set(merged_cmap.keys())
        if missing:
            raise RuntimeError(f"{out_name}: lost {len(missing)} codepoints during merge")
        for cp in covered:
            if merged_hmtx[merged_cmap[cp]] != orig_metrics[cp]:
                raise RuntimeError(f"{out_name}: hmtx mismatch at U+{cp:04X}")
        glyph_count = len(merged_tt.getGlyphOrder())
        actual_cps = set(merged_cmap.keys())
        merged_tt.close()

        with open(out_path, "rb") as fh:
            data = fh.read()
        sha256 = hashlib.sha256(data).hexdigest()

        return {
            "file": out_name,
            "pkg": pkg,
            "family": family,
            "weight": weight,
            "bytes": len(data),
            "sha256": sha256,
            "sourceSlicesTotal": len(slices),
            "sourceSlicesMatched": len(hit_slices),
            "codepointCount": len(actual_cps),
            "glyphCount": glyph_count,
            "unicodeRange": format_unicode_range(actual_cps),
        }
    finally:
        shutil.rmtree(tmp, ignore_errors=True)


def read_fontsource_metadata() -> list[dict[str, str]]:
    meta: list[dict[str, str]] = []
    seen: set[str] = set()
    for cut in CUTS:
        pkg = cut["pkg"]
        if pkg in seen:
            continue
        seen.add(pkg)
        pj = os.path.join(NODE_MODULES_FONTSOURCE, pkg, "package.json")
        lic = os.path.join(NODE_MODULES_FONTSOURCE, pkg, "LICENSE")
        with open(pj, "r", encoding="utf-8") as fh:
            pkg_json = json.load(fh)
        with open(lic, "r", encoding="utf-8") as fh:
            lic_lines = fh.read().splitlines()
        copyright_line = lic_lines[0].strip() if lic_lines else ""
        meta.append(
            {
                "pkg": pkg,
                "name": pkg_json["name"],
                "version": pkg_json["version"],
                "license": pkg_json.get("license", "OFL-1.1"),
                "copyright": copyright_line,
            }
        )
    return meta


def write_ofl_notice(source_meta: list[dict[str, str]], out_dir: str) -> None:
    sample_lic = os.path.join(NODE_MODULES_FONTSOURCE, "noto-sans-sc", "LICENSE")
    with open(sample_lic, "r", encoding="utf-8") as fh:
        lic_text = fh.read()
    # Extract the standard SIL OFL 1.1 body starting from "SIL OPEN FONT LICENSE"
    idx = lic_text.find("SIL OPEN FONT LICENSE")
    ofl_body = lic_text[idx:].strip() if idx != -1 else lic_text.strip()

    lines = [
        "SENKIRO CJK Font Subsets — SIL Open Font License 1.1 Notice",
        "==========================================================",
        "",
        "These subset WOFF2 files are generated deterministically from locked @fontsource",
        "packages by apps/web/scripts/fonts/build-cjk-subsets.py.",
        f"Reproduce: {REPRO_CMD}",
        "",
        "Source Packages & Copyright Notices:",
    ]
    for item in source_meta:
        lines.append(f"- {item['name']}@{item['version']} ({item['license']})")
        if item["copyright"]:
            lines.append(f"  Package LICENSE: {item['copyright']}")
        if item["pkg"] in ("noto-sans-sc", "noto-sans-jp"):
            lines.append(
                "  Embedded font nameID=0: (c) 2014-2021 Adobe (http://www.adobe.com/), with Reserved Font Name 'Source'."
            )
        if item["pkg"] == "noto-serif-sc":
            lines.append("  Embedded font nameID=0: (c) 2017-2024 Adobe (http://www.adobe.com/).")

    lines.extend(
        [
            "",
            "Reserved Font Name (RFN) Verification:",
            "- Noto Sans SC / Noto Sans JP declare RFN 'Source' only; 'Noto Sans SC' and 'Noto Sans JP' are not RFNs.",
            "- Noto Serif SC and Shippori Mincho declare no RFNs.",
            "- Keeping CSS font-family names ('Noto Sans SC', 'Noto Sans JP', 'Noto Serif SC', 'Shippori Mincho')",
            "  while preserving embedded name tables and this OFL-1.1 notice complies with SIL OFL-1.1 Sections 1-5.",
            "",
            "-----------------------------------------------------------",
            ofl_body,
            "",
        ]
    )
    with open(os.path.join(out_dir, "OFL-1.1.txt"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write("\n".join(lines))


def write_css(entries: list[dict[str, Any]], source_meta: list[dict[str, str]], out_dir: str) -> None:
    pkg_vers = ", ".join(f"{m['name']}@{m['version']}" for m in source_meta)
    lines = [
        "/*",
        " * Generated by apps/web/scripts/fonts/build-cjk-subsets.py (P3.5-R5).",
        f" * Reproduce: {REPRO_CMD}",
        f" * Sources (SIL OFL-1.1): {pkg_vers}.",
        " * Full license & copyright notices: ./OFL-1.1.txt.",
        " * Glyphs outside this project subset fall back to the OS system font stack.",
        " */",
        "",
    ]
    for i, entry in enumerate(entries):
        lines.extend(
            [
                f"/* {entry['pkg']}-{entry['weight']} ({entry['codepointCount']} codepoints) */",
                "@font-face {",
                f"  font-family: '{entry['family']}';",
                "  font-style: normal;",
                "  font-display: swap;",
                f"  font-weight: {entry['weight']};",
                f"  src: url('./{entry['file']}') format('woff2');",
                f"  unicode-range: {entry['unicodeRange']};",
                "}",
            ]
        )
        if i + 1 < len(entries):
            lines.append("")
    lines.append("")
    with open(os.path.join(out_dir, "fonts-cjk.css"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write("\n".join(lines))


def write_manifest(
    entries: list[dict[str, Any]],
    source_meta: list[dict[str, str]],
    file_count: int,
    non_ascii: set[int],
    cjk_cps: set[int],
    out_dir: str,
) -> None:
    manifest = {
        "reproduceCommand": REPRO_CMD,
        "sourcePackages": {m["name"]: m["version"] for m in source_meta},
        "inventory": {
            "scannedFiles": file_count,
            "nonAsciiCodepoints": len(non_ascii),
            "cjkHanAndKanaCodepoints": len(cjk_cps),
            "totalWoff2Bytes": sum(e["bytes"] for e in entries),
            "woff2Files": len(entries),
        },
        "cuts": entries,
    }
    with open(os.path.join(out_dir, "manifest.json"), "w", encoding="utf-8", newline="\n") as fh:
        fh.write(json.dumps(manifest, indent=2, ensure_ascii=False) + "\n")


def run_check() -> int:
    manifest_path = os.path.join(OUT_DIR, "manifest.json")
    css_path = os.path.join(OUT_DIR, "fonts-cjk.css")
    ofl_path = os.path.join(OUT_DIR, "OFL-1.1.txt")
    for required in (manifest_path, css_path, ofl_path):
        if not os.path.exists(required):
            sys.stderr.write(f"Missing generated font artifact: {required}\nRun: {REPRO_CMD}\n")
            return 1

    with open(manifest_path, "r", encoding="utf-8") as fh:
        manifest = json.load(fh)

    _, ascii_cps, _, cjk_cps = collect_target_codepoints()

    covered_by_key: dict[tuple[str, int], set[int]] = {}
    for cut in manifest.get("cuts", []):
        woff2_path = os.path.join(OUT_DIR, cut["file"])
        if not os.path.exists(woff2_path):
            sys.stderr.write(f"Missing subset font file: {woff2_path}\nRun: {REPRO_CMD}\n")
            return 1
        with open(woff2_path, "rb") as fh:
            digest = hashlib.sha256(fh.read()).hexdigest()
        if digest != cut["sha256"]:
            sys.stderr.write(f"SHA-256 mismatch for {cut['file']}.\nRun: {REPRO_CMD}\n")
            return 1
        tt = TTFont(woff2_path)
        cmap = set((tt.getBestCmap() or {}).keys())
        tt.close()
        covered_by_key[(cut["family"], int(cut["weight"]))] = cmap

    pairs = [
        (("Noto Sans SC", 300), ("Noto Sans JP", 300), False),
        (("Noto Sans SC", 400), ("Noto Sans JP", 500), False),
        (("Noto Sans SC", 500), ("Noto Sans JP", 500), False),
        (("Noto Serif SC", 600), ("Shippori Mincho", 600), True),
        (("Noto Serif SC", 900), ("Shippori Mincho", 800), True),
    ]
    for sc_key, jp_key, need_ascii in pairs:
        sc_cps = covered_by_key.get(sc_key, set())
        jp_cps = covered_by_key.get(jp_key, set())
        missing_cjk = sorted(cjk_cps - (sc_cps | jp_cps))
        if missing_cjk:
            chars = "".join(chr(c) for c in missing_cjk[:20])
            sys.stderr.write(
                f"Missing {len(missing_cjk)} CJK codepoints in {sc_key} U {jp_key}: {chars}\nRun: {REPRO_CMD}\n"
            )
            return 1
        if need_ascii:
            for key, cps in ((sc_key, sc_cps), (jp_key, jp_cps)):
                missing_ascii = sorted(ascii_cps - cps)
                if missing_ascii:
                    sys.stderr.write(
                        f"Missing {len(missing_ascii)} ASCII codepoints in {key}.\nRun: {REPRO_CMD}\n"
                    )
                    return 1

    sys.stdout.write(
        f"fonts:check OK ({len(manifest.get('cuts', []))} subsets, {len(cjk_cps)} CJK codepoints covered 100%).\n"
    )
    return 0


def run_build() -> int:
    os.makedirs(OUT_DIR, exist_ok=True)
    file_count, ascii_cps, non_ascii, cjk_cps = collect_target_codepoints()
    source_meta = read_fontsource_metadata()

    tasks: list[tuple[dict[str, Any], list[int], str]] = []
    for cut in CUTS:
        want = sorted(non_ascii | ascii_cps) if cut["include_ascii"] else sorted(non_ascii)
        tasks.append((cut, want, OUT_DIR))

    with ProcessPoolExecutor(max_workers=min(len(tasks), os.cpu_count() or 4)) as pool:
        entries = list(pool.map(build_single_cut, tasks))

    write_ofl_notice(source_meta, OUT_DIR)
    write_css(entries, source_meta, OUT_DIR)
    write_manifest(entries, source_meta, file_count, non_ascii, cjk_cps, OUT_DIR)

    total_bytes = sum(e["bytes"] for e in entries)
    sys.stdout.write(
        f"Generated {len(entries)} CJK subset woff2 files ({total_bytes:,} B / {total_bytes / 1048576:.2f} MiB) "
        f"covering {len(cjk_cps)} CJK + {len(non_ascii) - len(cjk_cps)} other non-ASCII chars.\n"
    )
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Build or check SENKIRO CJK font subsets.")
    parser.add_argument("--check", action="store_true", help="Verify subsets cover all source glyphs.")
    args = parser.parse_args()
    if args.check:
        return run_check()
    return run_build()


if __name__ == "__main__":
    raise SystemExit(main())
