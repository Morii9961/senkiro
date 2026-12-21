# Dispatch Report — P3.5-3D-V2-W3-S3 (`p35-3dv2-hero-pbr-polish`)

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv2-hero-pbr-polish`
- **Base Commit**: `662befd2f73619c2615a4dfc2560071cf126b607` (`integration/phase-3.5-3d`)
- **Head Commit (code)**: `aff7c2717555889a874becb7eeb1dd7ce58e1d13` (followed by this report commit on `feat/p35-3dv2-hero-pbr-polish`)
- **Model Used**: `Gemini Neon (High)` (Gemini execution window, zero Codex quota consumed; sole trailer `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`)

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Forbidden paths untouched (`packages/rail-3d-assets/assets/glb/**`, `packages/rail-3d-core/**`, `apps/web/tests/e2e/bundle.spec.ts`, `pnpm-lock.yaml`, `packages/rail-3d-scene/src/engine.ts`, main checkout `E:\SENKIRO`): `VERIFIED`
- Output of `git diff --name-only 662befd2f73619c2615a4dfc2560071cf126b607...HEAD` (plus this report):
  - `apps/web/src/features/rail-3d/TokyoV2SandboxViewport.tsx`
  - `apps/web/src/features/rail-3d/runtime/hud-messages.ts`
  - `apps/web/tests/rail-3d/v2-hero-wiring.test.tsx`
  - `docs/dispatch/reports/p35-3dv2-hero-pbr-polish.md`
  - `packages/rail-3d-assets/src/manifests/v2-hero-shibuya.ts`
  - `packages/rail-3d-assets/src/manifests/v2-hero-shinjuku.ts`
  - `packages/rail-3d-assets/tests/v2-hero-shibuya.test.ts`
  - `packages/rail-3d-assets/tests/v2-hero-shinjuku.test.ts`
  - `packages/rail-3d-scene/src/plateau/registry-data.ts`
  - `packages/rail-3d-scene/src/v2-engine/hero-diorama-loader.ts`
  - `packages/rail-3d-scene/src/v2-engine/hero-pbr-upgrader.ts`
  - `packages/rail-3d-scene/src/v2-engine/index.ts`
  - `packages/rail-3d-scene/src/v2-engine/tokyo-v2-scene-engine.ts`
  - `packages/rail-3d-scene/tests/v2-w1-s1-m1-registry-cors-coords.test.ts`
  - `packages/rail-3d-scene/tests/v2-w3-s2-fixtures-hero.test.ts`
  - `packages/rail-3d-scene/tests/v2-w3-s3-pbr-upgrader.test.ts`

## 2. Milestones Completed

- [x] **M1 (`065672f`) · Hero PBR Upgrader + Shibuya 109 West Cutout + 16 MiB Budget**:
  - Built `packages/rail-3d-scene/src/v2-engine/hero-pbr-upgrader.ts` (`upgradeHeroDioramaMaterials`) and wired it automatically into `hero-diorama-loader.ts` + continuous `solarAltitudeDeg` synchronization.
  - Preserves every frozen dynamic slot (`ATOS_window_off`, `timing_window_off`, `signal_lamp_*`, `repeater_lamp_active`, `luminaire_emitter`, `vending_display_emissive`) and every baked texture (`map` / `emissiveMap`), synthesizes metric box-projected UVs only on UV-less geometries (covering 152 Shibuya & 8 Shinjuku primitives without touching authored UVs), layers W1-S2 procedural micro-detail maps (`asphalt_02` + tire wear, `concrete_wall_007`, `concrete_pavement`, `granite_tile`, `rusty_metal_02`, JIS `anti_slip_concrete`), calibrates reflective glazing + Shinjuku underpass IBL fill + Hachiko bronze/steel + restrained Tokyo night glow (`~2700K` lanterns / `~5000K` underpass diffusers / `~6500K` QFRONT), and tracks all created textures in `GpuResourceRegistry` (10× mount/dispose -> exact `0`).
  - Extended Shibuya PLATEAU cutout west boundary in `registry-data.ts` to `eastMin = -12240.249` (`450 × 300 m`, `featherM = 12 m`) enclosing `SB-08` (Shibuya 109 at `eastM ≈ -12184.4`) and its western apron (`≈ -12229`) without touching any of the 60 PLATEAU URLs; synced `v2-w1-s1-m1-registry-cors-coords.test.ts`.
  - Relaxed lazy hero GLB budget cap from `2.5 MiB` to `16 MiB` (`16_777_216 B`) in `v2-hero-shinjuku.ts`, `v2-hero-shibuya.ts`, and their tests while retaining exact byte counts (`2,411,408 B` / `2,592,452 B`).
  - Updated `v2-w3-s2-fixtures-hero.test.ts` to dual assertions (`isGlbAvailable: () => false` stays `plateau_base_only` with 0 fetches + real merged GLBs on disk mount cleanly) and added `v2-w3-s3-pbr-upgrader.test.ts` (7 tests).
- [x] **M2 (`a1428d8`) · `hud-messages.ts` Migration + `v2-hero-wiring.test.tsx` Update**:
  - Migrated trilingual `HERO_MOUNTED_NOTICE` copy from `TokyoV2SandboxViewport.tsx` into `apps/web/src/features/rail-3d/runtime/hud-messages.ts` (`v2.dioramaPlacard.mountedNotice`) with `fonts:check` 100% CJK coverage (`1893` codepoints across `9` subsets).
  - Updated `apps/web/tests/rail-3d/v2-hero-wiring.test.tsx` to assert real lazy glob auto-discovery (`supports('shinjuku') === true` & `supports('shibuya') === true`) alongside explicit empty `glbUrls: {}` fallback coverage.
- [x] **M3 (`aff7c27` + report) · Visual QA Polish, Full Build, 4 Chromium E2E Suites & 10 Hardware WebGL2 Captures**:
  - Based on real RTX 4080 visual inspection rounds, added a camera-centered twilight/night gradient sky dome (`radius = 4500 m`, strictly inside `diorama_free` `camera.far = 6000 m`, `depthTest: true`, `fog: false`) and diorama sky scaling to eliminate pitch-black blue-hour/night sky cutouts; added landmark-aligned authored diorama shots for Shinjuku & Shibuya; prevented co-located `Service_yoke`/`Timing_bracket` hooks from spawning duplicate overlapping cabinets atop native `atos_housing`/`timing_housing` on Shinjuku Platform 14; refined blue-hour diorama ambient/IBL damping, dark reflective architectural glass albedo, fine baked-UV micro-normals, and lightweight non-shadowing Tokyo night accent `PointLight`s.
  - Verified full workspace checks, unit tests, production build (`dist/assets/*.ts === 0`), 4 Chromium E2E suites (`24/24`, entry `184.0 kB gzip`), and 10 real hardware WebGL2 screenshots.

## 3. Verification Results (Real Runs Only)

All checks below ran on the final code commit `aff7c2717555889a874becb7eeb1dd7ce58e1d13` with `TURBO_CACHE_DIR=E:\Workteree\SENKIRO\p35-3dv2-hero-pbr-polish\.turbo\p35-3dv2-hero-pbr-polish-cache` and `SENKIRO_E2E_PORT=27839`:

- Command: `pnpm check` → Exit `0` (`biome check --error-on-warnings .`: 970 files clean; `turbo run typecheck`: 20/20 packages passed)
- Command: `pnpm --filter @senkiro/rail-3d-assets test` → Exit `0` (`9` test files, `98/98` tests passed)
- Command: `pnpm --filter @senkiro/rail-3d-scene test` → Exit `0` (`16` test files, `101/101` tests passed, including `v2-w3-s3-pbr-upgrader.test.ts` 10× mount/dispose -> exact `0` GPU resources)
- Command: `pnpm --filter @senkiro/web test` → Exit `0` (`34` test files, `358/358` tests passed)
- Command: `pnpm --filter @senkiro/web run fonts:check` → Exit `0` (`fonts:check OK (9 subsets, 1893 CJK codepoints covered 100%)`)
- Command: `pnpm build` → Exit `0` (`20/20` packages built; `apps/web/dist/assets/*.ts` count = `0`)
- Command: `pnpm --filter @senkiro/web exec playwright test tests/e2e/bundle.spec.ts tests/e2e/p35-3d-corridor.spec.ts tests/e2e/p35-3d-isolation.spec.ts tests/e2e/p35-3d-v2-cockpit.spec.ts` → Exit `0` (`24/24` passed in 5.7m; `[bundle] entry + static chunks: 184.0 kB gzip` < `200 KiB`)

### Real WebGL2 Production-Build Captures (`vite preview` @ `http://127.0.0.1:27839`)

- **GPU Renderer**: `ANGLE (NVIDIA, NVIDIA GeForce RTX 4080 Laptop GPU (0x000027A0) Direct3D11 vs_5_0 ps_5_0, D3D11)` · `EXT_color_buffer_float: true` · `quality=high` · `fleet=glb` · `fixtures=40` · `pageErrors: 0` · `consoleErrors: 0`
- **Evidence Directory (outside repo)**: `E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-hero-pbr-polish\` (10 PNGs, all visually inspected):
  1. `01-shinjuku-noon-oguard-aerial.png` (`PASS`) — Unobstructed aerial over Shinjuku O-Guard tracks/girders, catenary trusses, Ome-kaido crosswalk, Omoide Yokocho & live PLATEAU 2025 background towers.
  2. `02-shinjuku-bluehour-street-yokocho.png` (`PASS`) — Omoide Yokocho (`思い出横丁`) warm ~2700K lantern spill on shutter/woodwork, O-Guard bridge & lit underpass under smooth cobalt blue-hour sky (zero crushed shadows, zero bloom blowout).
  3. `03-shinjuku-night-platform14-atos.png` (`PASS with minor upstream note`) — Platform 14 canopy, circular station clock (`19:30`), `14` sign, CCTV, fluorescent bars, and live ATOS board under deep midnight sky; duplicate-cabinet Z-fighting stripes eliminated. *(Honest visual note: `AtosDisplayController` dot-matrix glyph rendering in `packages/rail-3d-assets/src/materials-v2/atos-led-shader.ts` — outside `ownedPaths` — still shows mild horizontal glyph doubling/softness on close inspection.)*
  4. `04-shinjuku-sunset-oguard.png` (`PASS`) — Golden-hour Ome-kaido approach into O-Guard riveted steel spans & yellow-black piers backlit by real PLATEAU 2025 Nishi-Shinjuku towers.
  5. `05-shibuya-noon-crossing-109.png` (`PASS`) — Aerial Scramble Crossing, QFRONT, center LED cylinder, and Shibuya 109 (`道玄坂 DOGENZAKA` + red diamond crown) with zero double-layer PLATEAU overlap.
  6. `06-shibuya-bluehour-street-qfront-109.png` (`PASS`) — Scramble Crossing street view + crisp QFRONT 6500K screen under warm rose-to-cobalt twilight sky with zero glare blowout.
  7. `07-shibuya-night-109-cutout.png` (`PASS`) — Unobstructed Dogenzaka night view of Shibuya 109 white cylinder, `道玄坂` crown & red diamond neon under midnight sky confirming clean western cutout with zero PLATEAU overlap.
  8. `08-shibuya-bluehour-hachiko-bronze.png` (`PASS`) — Close-up bronze Hachiko statue on granite plinth with metallic bronze specular highlights, tactile paving & twilight sky.
  9. `09-sandbox-noon-tokyo-fleet.png` (`PASS`) — Tokyo Core 3D Sandbox noon with real 11-car E235-0 GLB & N700S consists on corridors.
  10. `10-sandbox-night-footprint-glow.png` (`PASS`) — Tokyo Core 3D Sandbox night at Harajuku showing 5 lit Yamanote footprint night-glow segments & live PLATEAU 2025 Japan National Stadium silhouette.

- Unrun checks: None.

## 4. Contract Requests (if any)

- None.

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null` (`railTopElevationM = null`, `stop = null`, `doorAlignment = null`, `doorSyncAllowed = false` untouched)
- [x] Synthetic data / non-valid tickets explicitly guarded (honesty stamps & disclosures preserved across zh-CN / ja / en)

## 6. Resume Instructions (Required if PAUSED_QUOTA or BLOCKED)

- N/A — All milestones (M1 / M2 / M3), verifications, and hardware WebGL2 visual inspections are complete (`READY_FOR_MERGE`).
