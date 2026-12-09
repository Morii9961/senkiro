// Lazy-loaded CJK @font-face subsets (SIL OFL-1.1, P3.5-R5).
// main.tsx imports this file dynamically into a separate non-blocking stylesheet
// chunk (`fonts-cjk-*.css`) that references pre-generated, per-cut merged WOFF2
// subsets under `./assets/fonts/` (no `.woff` fallback).
//
// Subset scope & fallback:
// - Generated deterministically from UI copy (zh-CN / ja / en) and all published
//   runtime data (Kansai + Kanto stations, lines, operators, complexes, hubs) via
//   `pnpm --filter @senkiro/web run fonts:subset`.
// - Glyphs outside the project subset (e.g. arbitrary user-typed text) fall back
//   automatically via each `@font-face` `unicode-range` to the OS system font stack
//   defined in `@senkiro/ui-kit` (`--sk-font-sans`, `--sk-font-serif`).
// - Copyright notices, source versions, and SIL OFL-1.1 full text live in
//   `apps/web/src/assets/fonts/OFL-1.1.txt`.
//
// Weight inventory (P3.5-R1; CSS uses `font-synthesis: none`, so every cut is matched
// per CSS Fonts Level 4 §5.2):
// - Noto Sans SC 300/400/500: body 350 -> 300, nav/tabs 400, controls/headings 500–800 -> 500.
// - Noto Sans JP 300/500: :lang(ja) body/kana 300–350 -> 300, 400–800 -> 500.
// - Noto Serif SC 600/900: --sk-font-serif 350/600 -> 600, 700/800 headings -> 900.
// - Shippori Mincho 600/800: :lang(ja) --sk-font-serif 350/600 -> 600, 700/800 -> 800.
import './assets/fonts/fonts-cjk.css';
