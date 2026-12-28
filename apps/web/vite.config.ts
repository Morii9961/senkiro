import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { world3dAssets } from './src/modules/rail-3d/vite/world-3d-assets.ts';
import { timetablePacks } from './src/modules/timetables/vite/timetable-packs.ts';
import { senkiroTiles } from './vite/senkiro-tiles.ts';

/**
 * Cross-origin isolation for the SQLite WASM OPFS `sahpool` VFS used by
 * `@senkiro/local-db/web`. `credentialless` keeps cross-origin no-cors subresources loadable
 * while still isolating the page. Static hosting must send the same two headers.
 */
const CROSS_ORIGIN_ISOLATION = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
} as const;

export default defineConfig({
  // `/tiles/*.pmtiles` come straight from `@senkiro/data-kansai` (no copy under `public/`).
  // `/world-3d/**` (city packs, PBR + HDRI, V3 models, Draco decoder) likewise.
  plugins: [react(), senkiroTiles(), world3dAssets(), timetablePacks()],
  server: { headers: CROSS_ORIGIN_ISOLATION },
  preview: { headers: CROSS_ORIGIN_ISOLATION },
  // The SQLite WASM build locates `sqlite3.wasm` relative to its own module URL; prebundling
  // it into `.vite/deps` would break that lookup in dev.
  optimizeDeps: { exclude: ['@sqlite.org/sqlite-wasm'] },
  worker: { format: 'es' },
  build: {
    target: 'es2023',
    sourcemap: true,
    // Chunks above Vite's 500 kB default are lazy only: three.js inside the station-explorer
    // adapter, MapLibre + pmtiles inside AtlasMapView, the Shinjuku dataset and the two
    // regional atlas data chunks (atlas-kansai ≈ 1.6 MB, atlas-kanto ≈ 1.1 MB minified). This
    // limit cannot catch a shell regression on its own; tests/e2e/bundle.spec.ts asserts that
    // the entry chunk holds neither engine nor atlas data and stays inside its gzip budget.
    chunkSizeWarningLimit: 1800,
    // Phase 3.5 fonts: never base64-inline the small unicode-range font slices into the
    // entry CSS (hundreds of @font-face rules would otherwise inflate it ~25×); each slice
    // stays a separate file that the browser fetches only when a page uses its glyphs.
    assetsInlineLimit: (file) => (/\.woff2?$/.test(file) ? false : undefined),
  },
});
