# Dispatch Report — P3.5-3D-V2-W1-S2

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv2-pbr-postfx`
- **Base Commit**: `03e98a42e52265239a3b6ddab5cfa3e7aa3ec579`
- **Code Head Commit (prior to this report commit)**: `eabf8334ce35d88e37198d61aa0bcff91fa1d9be`
- **Model Used**: `Gemini 4 Neon`

## 1. Owned Paths Check
- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Output of `git diff --name-only 03e98a42e52265239a3b6ddab5cfa3e7aa3ec579...HEAD` (including this report):
  - `docs/dispatch/reports/p35-3dv2-pbr-postfx.md`
  - `packages/rail-3d-assets/package.json`
  - `packages/rail-3d-assets/scripts/build-v2-pbr-ktx2.mjs`
  - `packages/rail-3d-assets/src/materials-v2/atos-led-shader.ts`
  - `packages/rail-3d-assets/src/materials-v2/index.ts`
  - `packages/rail-3d-assets/src/materials-v2/manifest-catalog.ts`
  - `packages/rail-3d-assets/src/materials-v2/pbr-loader.ts`
  - `packages/rail-3d-assets/src/materials-v2/procedural-enhancements.ts`
  - `packages/rail-3d-assets/tests/v2-w1-s2-atos-led.test.ts`
  - `packages/rail-3d-assets/tests/v2-w1-s2-pbr.test.ts`
  - `packages/rail-3d-scene/package.json`
  - `packages/rail-3d-scene/src/postfx/index.ts`
  - `packages/rail-3d-scene/src/postfx/n8ao.d.ts`
  - `packages/rail-3d-scene/src/postfx/physical-sky-hdri-rig.ts`
  - `packages/rail-3d-scene/src/postfx/quality-policy.ts`
  - `packages/rail-3d-scene/src/postfx/v2-postfx-pipeline.ts`
  - `packages/rail-3d-scene/tests/v2-w1-s2-postfx-sky.test.ts`
  - `pnpm-lock.yaml`

## 2. Milestones Completed
- [x] **M1 (`5efeb94fd1c434ed1e92b27c2a0eae9a67dc9889`) · CC0 PBR 目录、三级退化加载器与 `toktx` 离线脚本**：
  - 在 `packages/rail-3d-assets/src/materials-v2/manifest-catalog.ts` 建立与 `docs/3d-research/v2-pbr-hdri-manifest.json` 100% 同步的类型化注册表（8 套 Poly Haven CC0 PBR 材质 + 4 时段 CC0 HDRI）与运行时解析校验器 `parseV2PbrHdriManifest`；
  - 在 `packages/rail-3d-assets/src/materials-v2/pbr-loader.ts` 实现 `V2PbrMaterialLoader`（**KTX2 优先 → 压缩 WebP/PNG/JPG → 升级程序微纹理 PBR** 三级退化链），强制执行 `SRGBColorSpace`（albedo）与 `NoColorSpace`（normal / ARM）分离；
  - 在 `packages/rail-3d-assets/src/materials-v2/procedural-enhancements.ts` 为全部 8 套材质提供离线微纹理回退，并对 `anti_slip_concrete`（JIS T 9251 黄色点状/线状盲道砖）与 `gravel_stones`（棱角碎石道砟 + 缝隙 AO + 铁粉微尘）提供专项高质量程序增强；
  - 在 `packages/rail-3d-assets/scripts/build-v2-pbr-ktx2.mjs` 实现本机 `toktx` 自动检测与 24 张纹理压制计划，实测无 `toktx` 时清晰输出安装指引并安全退出（Exit `0`，`--strict` Exit `2`），绝不伪造 KTX2 二进制；
  - 在 `packages/rail-3d-assets/package.json` 仅新增 `./materials-v2` 导出。
- [x] **M2 (`2baa90efb49af1b47b5d4440d21268cf7fc447db`) · 多规格 ATOS LED 点阵着色器与 4 档硬件边框规格（README §1.5）**：
  - 在 `packages/rail-3d-assets/src/materials-v2/atos-led-shader.ts` 实现 `16dot-3color`、`16dot-fullcolor`、`24dot-fullcolor`、`fpd-stretch-lcd` 四档真实硬件规格配置表，区分独立筐体尺寸、不发光黑边留白比例与内凹有效发光窗口（文字绝不顶满灯箱边缘）；
  - 实现专用 LED Dot-Matrix Fragment Shader：离散网格单元对齐采样、圆形/圆角方形 LED 灯珠及 FPD LCD 子像素网格、灯珠间黑色物理网格间隙、未点亮区暗黑灯珠底纹（`off-LED grid`）、红字延误真实色温亮度差（`uRedLuminanceScale < 1.0`）以及 `> 1.0` HDR 自发光增益（供选择性 HDR Bloom 触发柔和光晕）；
  - 实现离屏 Canvas / Headless `DataTexture` 驱动器 `AtosDisplayController`，默认显式标注 `mode: 'demo_schedule'`，支持 4–6 秒（默认 5 秒）日/英双语定时轮播、`< 250 m` 进站自动闪烁、停站「停車中 / Now Boarding」及发车出清自动翻滚下一班。
- [x] **M3 (`eabf8334ce35d88e37198d61aa0bcff91fa1d9be`) · `postprocessing` / `N8AO` / 选择性 `HDR Bloom` 与物理天空 / HDRI 反射**：
  - 在 `packages/rail-3d-scene/package.json` 仅新增 `postprocessing@^6.39.6`、`n8ao@^2.1.2` 依赖与 `./postfx` 导出（未触碰 `apps/web`，入口首包保持 `189.83 kB gzip < 200 KiB`）；
  - 在 `packages/rail-3d-scene/src/postfx/quality-policy.ts` 与 `v2-postfx-pipeline.ts` 实现 `V2PostFxPipeline`：`HalfFloatType` 自适应检测与缺失 `EXT_color_buffer_float` 自动降级 LDR（`UnsignedByteType`）、`high`（全分辨率 N8AO + HDR Bloom + AgX + SMAA HIGH）/ `default`（`halfRes` N8AO + HDR Bloom + AgX + SMAA MEDIUM）/ `compat`（自动关闭后处理直通渲染 + AgX）三档自适应、以及 `luminanceThreshold > 1.0` 强守卫（白昼自动抬升，杜绝建筑糊白）；
  - 在 `packages/rail-3d-scene/src/postfx/physical-sky-hdri-rig.ts` 实现 `PhysicalSkyAndHdriRig`：基于连续太阳高度角/方位角驱动 Three.js `Sky` 瑞利/米氏大气散射与柔和体积感云层天穹（`compat` 自动隐藏），消费 4 时段 CC0 HDRI 实现权重和为 `1.0` 的 `PMREM` 平滑插值（支持 `.hdr` 懒加载与离线程序 HDRI 零失败回退），复用 `ExposureController` 严守 `[0.88, 1.38]` 入棚曝光钳位，完整接入 `GpuResourceRegistry` 并通过 10× 创建/销毁严格归零单测。

## 3. Verification Results (Real Runs Only)
All Turbo commands ran with isolated cache `$env:TURBO_CACHE_DIR = "E:\Workteree\SENKIRO\p35-3dv2-pbr-postfx\.turbo\p35-3dv2-pbr-postfx-cache"`.

- Command: `node packages/rail-3d-assets/scripts/build-v2-pbr-ktx2.mjs` → Exit `0`, summary: `检测到本机未安装 toktx，清晰输出 winget/GitHub/Homebrew 安装指引与 24 张压制计划，未生成任何伪造 .ktx2 文件后安全退出`
- Command: `pnpm check` → Exit `0`, summary: `Biome check 907 files passed (0 errors/warnings); turbo run typecheck 20/20 packages passed`
- Command: `pnpm --filter @senkiro/rail-3d-assets test` → Exit `0`, summary: `6 test files passed, 64/64 tests passed (含 v2-w1-s2-pbr.test.ts 4 tests + v2-w1-s2-atos-led.test.ts 3 tests)`
- Command: `pnpm --filter @senkiro/rail-3d-scene test` → Exit `0`, summary: `6 test files passed, 33/33 tests passed (含 v2-w1-s2-postfx-sky.test.ts 5 tests，覆盖三档退化、LDR 降级、Bloom > 1.0 阈值守卫、4 时段天空/HDRI 插值与 10× GpuResourceRegistry 回收归零)`
- Command: `pnpm build` → Exit `0`, summary: `20/20 packages built cleanly; @senkiro/web entry bundle index-*.js = 189.83 kB gzip (< 200 KiB 守卫)`

### Untested Boundaries (Explicit Disclosure)
1. **Real `toktx` binary encoding**: 本机未安装 `KTX-Software (toktx)`，未实际执行远程 Poly Haven 下载与 `.ktx2` 二进制压制（已实跑无 `toktx` 安全退出、`--dry-run` 24 条命令计划校验与 `--strict` 退出码 `2`）。
2. **Live WebGL2 GPU visual rendering / Playwright E2E**: 本单专注独立可复用的 `./materials-v2` 与 `./postfx` 模块，未改动 `engine.ts` / `apps/web/**`（严守并行写区隔离）；因此未执行真实浏览器 GPU 帧缓冲渲染、N8AO/Bloom/ATOS 像素视觉截屏或全仓 E2E（留待 `V2-W2` / `V2-W3` / `V2-W4` 合流后实机 60fps 审片验证）。
3. **Other workspace packages' unit tests**: 除 `@senkiro/rail-3d-assets` 与 `@senkiro/rail-3d-scene` 的完整 vitest 外，未运行与本单无关的其余 workspace 包单测（已运行全仓 `pnpm check` 与 `pnpm build` 覆盖全部 20 个包）。

## 4. Contract Requests (if any)
- None.

## 5. Open-Source & Honesty Self-Check
- [x] No API keys, tokens, `.env`, third-party raw/KTX2/HDRI binaries, or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts or fake `.ktx2` files; ATOS demo driver explicitly tagged `mode: 'demo_schedule'`
- [x] Synthetic data / offline procedural fallback & headless fixtures explicitly guarded
- [x] All commits include the sole authorized trailer `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>` verified via `git log -1 --format='%(trailers)'`
