// Noto Sans SC / JP (OFL-1.1), 300 + 500. Their @font-face lists carry long unicode-range
// tables, so they load as a separate, non-render-blocking stylesheet chunk; text paints in
// the fallback stack first (`font-display: swap`) and only the used slices are fetched.
import '@fontsource/noto-sans-sc/300.css';
import '@fontsource/noto-sans-sc/400.css';
import '@fontsource/noto-sans-sc/500.css';
import '@fontsource/noto-sans-jp/300.css';
import '@fontsource/noto-sans-jp/500.css';
import '@fontsource/noto-serif-sc/600.css';
import '@fontsource/noto-serif-sc/900.css';
import '@fontsource/shippori-mincho/600.css';
import '@fontsource/shippori-mincho/800.css';
