# Dispatch Report — P3.5-3D-V3-W4-S2 (`p35-3dv3-platform-ssr-ux`)

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv3-platform-ssr-ux`
- **Base Commit**: `5fdfa462cb35ddd2e454312961115277b563b96b`
- **Head Commit**: Updated upon R2 report commit (see `git rev-parse HEAD`; includes R2 self-lit backlit signboard fix)
- **Model Used**: Gemini 4 Neon (High)

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths` (zero edits to `packages/rail-3d-assets/**`, `pnpm-lock.yaml`, `apps/web/src/shell/**`, or `apps/web/src/slots/**`): **`YES`**
- Output of `git diff --name-only 5fdfa462cb35ddd2e454312961115277b563b96b...HEAD` (plus this report):
  - `apps/web/src/features/rail-3d/Rail3dOverlayView.tsx`
  - `apps/web/src/features/rail-3d/ShinjukuTrackBridge.tsx`
  - `apps/web/src/features/rail-3d/rail-3d-store.ts`
  - `apps/web/src/modules/rail-3d/StationExplorerBridgeSlot.tsx`
  - `apps/web/src/modules/rail-3d/WorldCockpit.tsx`
  - `apps/web/src/modules/rail-3d/cockpit.module.css`
  - `apps/web/src/modules/rail-3d/index.tsx`
  - `apps/web/src/modules/rail-3d/messages.ts`
  - `apps/web/src/modules/rail-3d/qa-hook.ts`
  - `apps/web/tests/e2e/p35-3dv3-vertical-slice.spec.ts`
  - `docs/dispatch/reports/p35-3dv3-platform-ssr-ux.md`
  - `packages/station-3d/src/i18n.ts`
  - `packages/station-3d/src/ui/StationDetails.tsx`
  - `packages/station-3d/src/ui/StationExplorer.module.css`
  - `packages/station-3d/src/ui/StationExplorer.tsx`
  - `packages/station-3d/tests/fullscreen-platform-3d.test.tsx`
  - `packages/world-3d-renderer/src/postfx/ssr-pass.ts`
  - `packages/world-3d-renderer/tests/m2-lighting-gi-postfx.test.ts`
  - `packages/world-3d-runtime/rail-alignments/tokyo-yamanote-west.json`
  - `packages/world-3d-runtime/src/departure-board.ts`
  - `packages/world-3d-runtime/src/rail-alignment.ts`
  - `packages/world-3d-runtime/src/station-layer.ts`
  - `packages/world-3d-runtime/src/station-materials.ts`
  - `packages/world-3d-runtime/src/station-signage-canvas.ts`
  - `packages/world-3d-runtime/src/train-signs.ts`
  - `packages/world-3d-runtime/src/world-runtime.ts`
  - `packages/world-3d-runtime/src/world-scene.ts`
  - `packages/world-3d-runtime/tests/signage.test.ts`
  - `packages/world-3d-runtime/tests/world-scene.test.ts`

---

## 2. Milestones Completed

- [x] **M1 · Curved Platform Sweep & SSR Ghosting Fix** (`6f7e4a1`)
  - Replaced rigid per-bay GLB floor segments (`paving`, `tactile_tiles`, `edge_grates`) and the `FLOOR_DETAIL_M = 30` material cutoff in `station-layer.ts` with a single continuous 2 m-step `SmoothTrack` sweep across each `PlatformRun`: unified honed granite slab (`0–220 m`, continuous canopy-tube reflection via `aPlatCoord`/`aPlatTangent`), non-overlapping anti-aliased edge coping/drainage grate band, unbroken JIS T 9251 yellow tactile paving (`点字ブロック`), recessed outer concrete apron walls, and exact stairwell cutout (`[-4.5, +3.3] × [-1.5·zScale, +1.5·zScale]`).
  - Hardened `packages/world-3d-renderer/src/postfx/ssr-pass.ts` with foreground occlusion rejection (`sceneViewPos.z > viewPos.z + 0.05` across both `uDepthBuffer` and full-scene `uSceneDepth`), front-side crossing validation (`prevDelta <= 0.0`), refined hit re-validation, and per-tap depth consistency weighting in the `roughness > 0.14` streak blur loop; added unit tests in `m2-lighting-gi-postfx.test.ts` and `world-scene.test.ts`.
- [x] **M2 · 1:1 ATOS / E235 LED & JR East Station Signage Calibration** (`528ebd8`, city-agnostic data refactor in `83c844f`, day/night contrast polish in `3e844e3`)
  - Removed fabricated `"Now stopping"` and standalone `"停車致します。"` from `departure-board.ts`: approaching blinks red `電車がまいります` / `Train Approaching`, dwelling keeps normal 2 departure rows.
  - Calibrated `train-signs.ts` front/rear stacked `Bound for` / `方面` to real-photo light yellow-green (`#c0ec62`) while keeping station names crisp white.
  - Rebuilt 1:1 4-language LED backlit JR East `駅名標` (`SJK/JY17`, `JY18`, `JY19`, `SBY/JY20` with `山`/`区`, hiragana/ZH/KO, directional green arrow band with black neighbor kanji) and replaced the generic GLB `exit_lightbox` with GK-Graphics composite exit/transfer signboards (bright yellow concrete exit names + white panel with colored `[JC][JB][JA][JS]` line badges and connecting lines strip). Moved all station-specific text/badges into `rail-alignments/tokyo-yamanote-west.json` so `world-3d-runtime/src/*.ts` remains 100% city-agnostic.
- [x] **M3 · Two-Stage Stair UX, Smooth Transitions, Default Fullscreen Explorer & Visual Verification** (`83c844f`, `3e844e3`)
  - Split platform stair interaction into a restrained zero-radius dark-slate hairline approach prompt within `6.5 m` of the stair mouth (`靠近新宿站内通道 · 步入楼梯口或按 E 进入站内 3D`) and a tight inner stairwell trigger strictly inside the guardrails so walking past along the platform never triggers an accidental exit.
  - Added smooth first-load curtain fade-out + gentle 0.85 s camera intro settle and bidirectional 3D ↔ `<StationExplorer />` veil transitions honoring `prefers-reduced-motion`.
  - Wired `StationExplorerBridgeSlot` and `packages/station-3d` so entering Shinjuku Station from the 3D world (via button, stair entry, or `E` key) always opens `<StationExplorer />` in fullscreen mode with all floors expanded (`全部楼层`), and natively surfaces the `进入该站台 3D 实景` return action in both the fullscreen header and platform details card.

- [x] **R1 · P1 Daytime Signage AgX Glare & Saturation Fix**
  - Lowered backlit sign face diffuse albedo and specular washout in `station-layer.ts` (`color: 0x64686e`, `roughness: 0.94`, `metalness: 0`, `envMapIntensity: 0.05`, day/night `emissiveIntensity: 0.26 / 0.72`) so noon sunlight + GI never pushes the yellow exit block or colored line badges into AgX's desaturating highlight shoulder while keeping night backlit signs crisp and bright.
  - Deepened dark ink, arrows, pictograms, and header bar in `station-signage-canvas.ts` to `#0b0d10` (secondary `#1a1e24`) and added a crisp `#0b0d10` outline on non-white-text badges (`[JB]`) for strong daytime legibility.
  - Recaptured and pixel-audited `05-shinjuku-exit-sign-and-stair-prompt.png` (noon 12:00) and `06-shinjuku-night-signage-no-ssr-ghost.png` (night 19:30): both **PASS**.

- [x] **R2 · Backlit Signboard Self-Lit Acrylic Material Fix (Eliminating Lamp Specular Haze)**
  - Root cause: wrapping backlit signboard faces in `this.#lit(...)` added `world-lighting.ts`'s `senkLamp * specularColorBlended * (0.1 + 0.16 * roughness)` haze on top of `#0b0d10` ink while `color: 0x64686e` muted bright yellows and whites.
  - Removed `this.#lit(...)` from `drawStationNameSign` and `drawExitTransferSign` face materials in `packages/world-3d-runtime/src/station-layer.ts` (keeping `frame`/`housingMat` and `rodMat` lit), replacing them with a clean self-lit backlit acrylic `MeshStandardMaterial` (`color: 0x000000`, `emissiveMap: texture`, `emissive: 0xffffff`, `emissiveIntensity: 0.95` day / `0.78` night in `setTimeOfDay`, `roughness: 1.0`, `metalness: 0.0`, `envMapIntensity: 0.0`) tracked directly via `this.#o.registry.trackMaterial(...)` (0 GPU leaks across 10× mount/dispose).
  - Re-ran `pnpm check`, `pnpm --filter @senkiro/world-3d-runtime test` (8/8 files, 104/104 tests), and `pnpm build` (26/26 packages), then re-captured and inspected `05-shinjuku-exit-sign-and-stair-prompt.png` (jet-black `#0b0d10` ink/arrows, vivid GK-Graphics yellow, deep charcoal header, saturated `[JC][JB][JA][JS]` badges) and `06-shinjuku-night-signage-no-ssr-ghost.png` (crisp, bright, non-blinding night signage with zero SSR ghosting): both **PASS**.

---

## 3. Verification Results (Real Runs Only)

All checks ran inside `E:\Workteree\SENKIRO\p35-3dv3-platform-ssr-ux` with isolated Turbo cache `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-platform-ssr-ux\.turbo\cache'`:

- `pnpm --filter @senkiro/web fonts:check` → Exit `0` (`fonts:check OK (9 subsets, 1903 CJK codepoints covered 100%)`)
- `pnpm check` (`biome check --error-on-warnings . && turbo run typecheck`) → Exit `0` (1,199 files clean, 26/26 packages typechecked)
- `pnpm build` (`turbo run build`) → Exit `0` (26/26 packages built; web entry chunk `dist/assets/index-B0BVFjVU.js` = `603.32 kB` / **`190.40 kB` gzip < 200 KiB gzip**)
- `pnpm --filter @senkiro/world-3d-renderer test` → Exit `0` (4/4 files, 26/26 tests passed)
- `pnpm --filter @senkiro/world-3d-runtime test` → Exit `0` (8/8 files, 104/104 tests passed, including `city-agnostic.test.ts` 41/41, `signage.test.ts` 11/11, `world-scene.test.ts` 12/12 with 10× zero-leak; re-verified 64/64 after final polish commit `3e844e3`)
- `pnpm --filter @senkiro/station-3d test` → Exit `0` (20/20 files, 141/141 tests passed, including new `fullscreen-platform-3d.test.tsx`)
- `pnpm --filter @senkiro/web test tests/rail-3d/` → Exit `0` (6/6 files, 21/21 tests passed)
- `pnpm --filter @senkiro/web exec playwright test tests/e2e/p35-3dv3-vertical-slice.spec.ts --project=chromium` → Exit `0` (5/5 tests passed on real `vite preview` WebGL2, including 10× zero-leak GPU/worker check, fullscreen Shinjuku Station 3D, and two-stage stair prompt + `E` key entry)

### Real WebGL2 Visual Evidence Index (`E:\Workteree\SENKIRO-evidence\2026-12-24\p35-3dv3-platform-ssr-ux\`)

Every screenshot was captured under `vite preview` real WebGL2 (`1440×900`, `high` quality tier) and audited pixel-by-pixel:

1. `01a-atos-dwelling.png` — **PASS**: Shinjuku Track 14 ATOS dwelling shows normal 2 departure rows (`12:02` / `12:06`), zero `"Now stopping"`, zero `"停車致します。"`.
2. `01b-atos-approaching.png` — **PASS**: Yoyogi Track 2 ATOS approaching displays crisp red LED `電車がまいります` on row 2 beneath row 1 (`12:02`).
3. `02a-e235-front-frame1.png` & `02b-e235-front-frame2.png` — **PASS**: E235-000 front destination LED Frame B shows light yellow-green `Bound for` / `方面` with crisp white `渋谷・品川` / `Shibuya & Shinagawa`; Frame A shows white `山手線 Yamanote Line`.
4. `03-platform-uniform-granite-and-no-ssr-ghost.png` — **PASS**: Uniform satin-honed granite paving across full platform length (zero 30 m jump, refined flat stone normals), smooth edges, zero foreground-sign SSR ghosting.
5. `04-platform-curve-tactile-continuity.png` — **PASS**: Curved Yoyogi platform shows continuous unbroken yellow JIS tactile line (`点字ブロック`) and smooth edge coping without sawtooth stepping or Z-fighting.
6. `05-shinjuku-exit-sign-and-stair-prompt.png` — **PASS**: Shinjuku GK-Graphics suspended exit/transfer board (`南口・甲州街道改札`, `中央東口・東口・西口`, `[JC][JB][JA][JS]`) replaces old placeholder; bottom stair micro-prompt renders as restrained zero-radius dark slate hairline (`靠近新宿站内通道 · 步入楼梯口或按 E 进入站内 3D`).
7. `06-shinjuku-night-signage-no-ssr-ghost.png` — **PASS**: Night (`19:30`) backlit 4-language JR East Shinjuku `駅名標` (`SJK`, `[JY 17]`, `新　宿`, `しんじゅく`, `新宿`/`신주쿠`, `山`/`区`, directional green arrow band with black `新大久保`/`代々木` & `[JY 18]`) razor-sharp with zero SSR ghost reflection on the distant satin platform floor.
8. `07-shinjuku-station-fullscreen-return-btn.png` — **PASS**: Entering Shinjuku Station from 3D world opens `<StationExplorer />` directly in fullscreen mode with `全部楼层` expanded and native `进入该站台 3D 实景` CTA in the fullscreen header.

---

## 4. Contract Requests (if any)

- None.

---

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null` / `—`
- [x] Synthetic data / demonstration runs explicitly guarded (`演示运行，非实际时刻`; `doorSyncAllowed: false`; zero fare figures)
