// Lazy-loaded CJK @font-face subsets (SIL OFL-1.1). Every face carries a long
// unicode-range table, so main.tsx imports this file dynamically into a separate
// non-blocking stylesheet chunk (`fonts-cjk-*.css`); only used glyph slices are fetched.
//
// Weight inventory (P3.5-R1; CSS uses `font-synthesis: none`, so every cut is matched
// per CSS Fonts Level 4 §5.2):
// - Noto Sans SC 300/400/500: body 350 -> 300, nav/tabs 400, controls/headings 500–800 -> 500.
// - Noto Sans JP 300/500: :lang(ja) body/kana 300–350 -> 300, 400–800 -> 500.
// - Noto Serif SC 600/900: --sk-font-serif 350/600 -> 600, 700/800 headings -> 900.
// - Shippori Mincho 600/800: :lang(ja) --sk-font-serif 350/600 -> 600, 700/800 -> 800.
import '@fontsource/noto-sans-sc/300.css';
import '@fontsource/noto-sans-sc/400.css';
import '@fontsource/noto-sans-sc/500.css';
import '@fontsource/noto-sans-jp/300.css';
import '@fontsource/noto-sans-jp/500.css';
import '@fontsource/noto-serif-sc/600.css';
import '@fontsource/noto-serif-sc/900.css';
import '@fontsource/shippori-mincho/600.css';
import '@fontsource/shippori-mincho/800.css';
