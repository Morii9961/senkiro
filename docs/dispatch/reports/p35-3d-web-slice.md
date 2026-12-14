# Dispatch Report — P3.5-3D-W3-S1

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3d-web-slice`
- **Target Integration Branch**: `integration/phase-3.5-3d`
- **Base Commit**: `a7909f662d0a86e9e6498614ecfd047ca910f862`
- **Code Head Commit (pre-report)**: `0e5676fd1708e36f44ac92c1f01debfa23facb29`
- **Model Used**: `Gemini 4 Neon`

## 1. Owned Paths Check

- `packages/**` (including `@senkiro/station-3d`) modified: **NO** (`0` files)
- Root `pnpm-lock.yaml` modified: **NO** (`0` files)
- Kansai Route / Fare / Journey business logic modified: **NO**
- Modified/created files stay within `ownedPaths` plus minimal Wave 0–2 ruling / bundle-gate companions explained below: **YES (with explicit companion notes)**

### Companion file notes (transparent disclosure)
1. `apps/web/package.json`: Authorized by Wave 0–2 Ruling #1 — added only existing workspace 3D packages (`@senkiro/data-tokyo-3d`, `@senkiro/rail-3d-assets`, `@senkiro/rail-3d-core`, `@senkiro/rail-3d-scene`) linked locally via `pnpm install --no-lockfile --prefer-offline --ignore-scripts` with zero external downloads and root `pnpm-lock.yaml` untouched.
2. `apps/web/src/slots/slots.tsx`, `apps/web/src/slots/registry.ts`, `apps/web/src/shell/AppShell.tsx`: Minimal lazy-slot registration and full-screen overlay mount for `apps/web/src/slots/adapters/rail-3d.tsx` (matching existing `stationExplorer` slot pattern).
3. `apps/web/src/assets/fonts/*` (`fonts-cjk.css`, `manifest.json`, 9 subset `.woff2`): Regenerated deterministically via `pnpm --filter @senkiro/web run fonts:subset` because `bundle.spec.ts` #8 failed on unmodified base HEAD due to 17 new CJK glyphs introduced by Wave 1/2 in `packages/data-tokyo-3d` plus W3-S1 3D HUD copy; regeneration keeps all 9 cuts verified by SHA-256 and under the 4.0 MiB cap (`2.87 MiB`, 16 woff2 files, 0 legacy `.woff`).
4. `apps/web/tests/e2e/bundle.spec.ts`: Minimal 4-line positive-control update (same pattern as P3.5-W4-S5 commit `e030123` for MapLibre): because `rail-3d` and `GLTFLoader` are now additional lazy consumers of `three`, Rolldown places `three` in a shared lazy vendor chunk (`three.module-*.js`) imported by both `station-explorer` and `rail-3d`, so the positive control checks `withImports(lazyChunk(prefix))` for both `station-explorer` and `rail-3d` while keeping the entry-chunk zero-`three` and `< 200 KiB` checks completely untouched.

### Output of `git diff --name-only a7909f662d0a86e9e6498614ecfd047ca910f862...0e5676fd1708e36f44ac92c1f01debfa23facb29`
- `apps/web/package.json`
- `apps/web/src/assets/fonts/fonts-cjk.css`
- `apps/web/src/assets/fonts/manifest.json`
- `apps/web/src/assets/fonts/noto-sans-jp-300-subset.woff2`
- `apps/web/src/assets/fonts/noto-sans-jp-500-subset.woff2`
- `apps/web/src/assets/fonts/noto-sans-sc-300-subset.woff2`
- `apps/web/src/assets/fonts/noto-sans-sc-400-subset.woff2`
- `apps/web/src/assets/fonts/noto-sans-sc-500-subset.woff2`
- `apps/web/src/assets/fonts/noto-serif-sc-600-subset.woff2`
- `apps/web/src/assets/fonts/noto-serif-sc-900-subset.woff2`
- `apps/web/src/assets/fonts/shippori-mincho-600-subset.woff2`
- `apps/web/src/assets/fonts/shippori-mincho-800-subset.woff2`
- `apps/web/src/features/atlas/AtlasEncyclopedia.tsx`
- `apps/web/src/features/rail-3d/CorridorEntryCard.module.css`
- `apps/web/src/features/rail-3d/CorridorEntryCard.tsx`
- `apps/web/src/features/rail-3d/Rail3dAttributionDrawer.tsx`
- `apps/web/src/features/rail-3d/Rail3dFallbackPanel.tsx`
- `apps/web/src/features/rail-3d/Rail3dOverlay.module.css`
- `apps/web/src/features/rail-3d/Rail3dOverlay.tsx`
- `apps/web/src/features/rail-3d/Rail3dViewport.module.css`
- `apps/web/src/features/rail-3d/Rail3dViewport.tsx`
- `apps/web/src/features/rail-3d/ShinjukuTrackBridge.module.css`
- `apps/web/src/features/rail-3d/ShinjukuTrackBridge.tsx`
- `apps/web/src/features/rail-3d/coverage.ts`
- `apps/web/src/features/rail-3d/entry-messages.ts`
- `apps/web/src/features/rail-3d/rail-3d-store.ts`
- `apps/web/src/features/rail-3d/return-snapshot.ts`
- `apps/web/src/features/rail-3d/runtime/asset-loader.ts`
- `apps/web/src/features/rail-3d/runtime/corridor-runtime.ts`
- `apps/web/src/features/rail-3d/runtime/hud-messages.ts`
- `apps/web/src/shell/AppShell.tsx`
- `apps/web/src/shell/HubPanel.tsx`
- `apps/web/src/slots/adapters/rail-3d.tsx`
- `apps/web/src/slots/registry.ts`
- `apps/web/src/slots/slots.tsx`
- `apps/web/tests/e2e/bundle.spec.ts`
- `apps/web/tests/rail-3d/capture-visual.mjs`
- `apps/web/tests/rail-3d/m1-entry-and-lazy.test.tsx`
- `apps/web/tests/rail-3d/m2-hud-and-qa-hook.test.tsx`
- `apps/web/tests/rail-3d/m3-bidirectional-snapshot-faults.test.tsx`
- Plus this report: `docs/dispatch/reports/p35-3d-web-slice.md`

## 2. Milestones Completed

- [x] **M1 (`f51b2e7`)**: Linked workspace 3D packages (`--no-lockfile --prefer-offline --ignore-scripts`), built lightweight read-only coverage table (`coverage.ts`), zero-radius Exhibition Timetable 3D entry card on Shin-Okubo (`sk:station:kanto:jr-east-shin-okubo`, E235-000 + D3D-1 schematic arrival disclosure, hidden on uncovered stations / Kansai), and `React.lazy` `rail-3d` slot adapter keeping `three` and all 3D packages out of the entry chunk.
- [x] **M2 (`db16dda`)**: Mounted real `@senkiro/rail-3d-scene` (`worldMode: 'procedural_real'`, dynamic Vite `?url` Draco GLB loader consuming `resolveDynamicAssetCatalog()` automatically compatible with W1-S4 R1), implemented zero-radius Exhibition Timetable 3D HUD (Yamanote `#9ACD32` 4px strip outside tone mapping, play/pause/seek/K0–K4 checkpoints, 3 locked cameras `forward` / `side_window` with L/R toggle defaulting to left / `platform_side`, 4 solar periods `noon` / `sunset` / `blue_hour` / `night`, 3 quality tiers, 7-item `SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK` attribution drawer, always-visible `Esc` exit), and exposed controlled `window.__SENKIRO_RAIL_3D_QA__` regression hook for W3-S2.
- [x] **M3 (`47cba51`)**: Implemented Shinjuku 14 番线 bidirectional `HubPanel` / `StationExplorer` linkage (`hub=shinjuku`, `level=sk:level:shinjuku:jr-east-shinjuku-1f`, `selection=sk:place:shinjuku:jr-east-shinjuku-13-14`, `trackNumber=14`, B1F North Concourse route trigger preserving `stepFree`, reverse-jump to exact stopped script time `62_000 ms` in `platform_side`, verified street-exit gating excluding `west-exit-underground-plaza` & `subnade-underground-mall`), unified exact Atlas return snapshot restoration (`deltaPx = 0`, `deltaZoom = 0`, operator filter, parent complex, focus, deep-link safe fallback), and full fault-isolation degradation UI (`unsupported_corridor`, `version_incompatible`, `webgl2_unavailable`, `context_lost`, `bad_tile`, `missing_model`, `runtime_error`).
- [x] **Visual QA Polish (`0e5676f`)**: Fixed all Round-1 mobile HUD defects (unified `.bottomStack` flex column eliminating `arrivalBar`/`controlDock` overlap on `390×844`, `<fieldset>` `min-inline-size: 0` + wrapped `.sideWindowGroup` eliminating horizontal overflow on `390×844`, sharp `0px` rectangular range slider thumb, wider desktop `arrivalBar`, non-breaking `N02‑24`, compact mobile Track 14 bridge) and re-verified 24/24 screenshots.

## 3. Verification Results (Real Runs Only)

| Check | Command | Exit Code | Summary |
| --- | --- | ---: | --- |
| Root lint + typecheck | `pnpm check` | `0` | Biome checked 845 files (0 errors); `turbo run typecheck` passed 19/19 packages |
| Web unit & integration tests | `pnpm --filter @senkiro/web test` | `0` | 31/31 test files, 294/294 tests passed (incl. M1/M2/M3 rail-3d suites) |
| Root workspace build | `pnpm build` | `0` | `turbo run build` passed 19/19 packages |
| Bundle & font-subset gate | `pnpm --filter @senkiro/web exec playwright test tests/e2e/bundle.spec.ts --reporter=line` | `0` | 8/8 passed; **entry + static chunks = `198.4 kB gzip` (< 200 KiB)**; zero `three`/`MapLibre`/`pmtiles` in entry; 16 woff2 (`2.87 MiB`, 0 `.woff`), 100% CJK glyph coverage |
| Production visual capture | `node tests/rail-3d/capture-visual.mjs --out <scratch>/p35-3d-shots-r2` | `0` | 24/24 PNGs (6 states × light/dark × `1440×900` & `390×844`), `errors=0`, `overflowX=false` on all 24 frames, exact Atlas return `deltaPx=0`, `deltaZoom=0` across all 4 return flows |

### Visual Inspection Conclusions (24/24 Round-2 Screenshots Opened & Audited)
- **Verdict**: `UI_PASS` across all 24 frames (`01-entry`, `02-forward`, `03-side-window`, `04-platform-arrived`, `05-shinjuku-1f`, `06-return-atlas` × `light`/`dark` × `1440×900`/`390×844`).
- **Exhibition Timetable compliance**: Zero `border-radius` (`0px` corners including custom rectangular range slider thumb), crisp `1px`/`2px` ink rules, zero drop shadows or frosted glass, `4px` Yamanote green `#9ACD32` strip isolated in HTML/CSS outside WebGL tone mapping, independent light (`#FFFEF8`) / dark (`#171A20`) HUD polarity, vermilion seal restricted to active camera underline, `示意` stamp, and primary arrival CTA.
- **Honesty & Frozen StationExplorer**: E235-000 and `示意进站（非实测停车位）` clearly shown on both Atlas entry card and 3D HUD; Shinjuku `StationExplorer` frozen appearance, 1F/B1F floor selection, and red transfer path to B1F North Concourse render cleanly with Track 14 bridge intact; `06-return-atlas` matches `01-entry` with exact `0 px` / `0.00` zoom delta.

## 4. Contract Requests / Upstream Observations (Non-Blocking for W3-S1, For W3-S2 / Coordinator)

Because `packages/**` is strictly frozen outside `P3.5-3D-W3-S1` `ownedPaths`, two upstream 3D rendering observations noticed during our real browser screenshots are documented here without modifying `packages/**`:
1. **`packages/rail-3d-scene` forward camera at `K1` (`t = 8s`)**: In `02-forward-*`, a dark structural/car block sits ahead of the `forward` camera along the centerline at `K1`. Recommend verifying `RailCameraRig` forward offset vs E235 lead nose / Shin-Okubo hero placement during `W3-S2` K0–K5 visual regression.
2. **`packages/rail-3d-scene` night-preset Shinjuku canopy fill (`04-platform-arrived-*-dark`)**: Under `night` (`-29.86°`), the E235 exterior and Shinjuku 14 canopy underside are very dark (~2% luminance) because `SceneLightingRig` relies on low ambient/hemisphere intensity without local canopy fill lighting; `blue_hour` and `noon` remain well-lit and legible.
3. **Lockfile refresh on merge**: Per Wave 0–2 Ruling #1, root `pnpm-lock.yaml` was intentionally not modified; please run `pnpm install --lockfile-only` when merging `feat/p35-3d-web-slice` into `integration/phase-3.5-3d`.

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env`, temporary screenshots, or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; `railTopElevationM = null` and `D3D-1` schematic arrival (`doorSyncAllowed: false`, `platformDoors: none`) explicitly disclosed
- [x] Synthetic demo script guarded: never auto-logs rides, never quotes fabricated Tokyo fares, never leaks Tokyo 3D params into Kansai Journey/Route views
- [x] All 7 official corridor attributions (PLATEAU 2025 Shinjuku/Shibuya/Nakano, GSI DEM5A/10B, MLIT N02-24, SENKIRO AGPL-3.0-only) exposed in the 3D HUD attribution drawer

## 6. Resume Instructions

Not applicable (`Status: READY_FOR_MERGE`).
