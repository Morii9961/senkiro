# Dispatch Report — P3.5-3D-V2-W2-S3 (`p35-3dv2-blender-rail-fleet`)

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv2-blender-rail-fleet`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3dv2-blender-rail-fleet`
- **Base Commit**: `2511c648b66277e7aee8a4a717d4803c4d29e46e`
- **Milestone Commits**:
  - **M1**: `272649274c24e1415ac24178a8c50c94240fc228` — 8 件站台动态运行微件 GLB 与 Blender 5.3.1 可复现生成/审片管线
  - **M2**: `edd54a8f677a32a5fe176f1a8e695db277df6681` — 9 件棚下工业管线、街景灯杆与山手/银座高架截面 GLB
  - **M3**: `e931ce801b7f7f9105fb95ddd5b8008b381fd48e` — 4 件车辆精修与多车系沙盘编组 GLB、`v2-shared-fleet.ts` 强类型清单、`./v2-shared` 导出与 26 项自动化单测
  - **Report Commit**: 见本文件提交后的最终 `HEAD`
- **Model Used**: `Gemini 4 Neon`（Blender `5.3.1`, build hash `6dba84d904e6`, Windows Cycles OPTIX GPU）

> **件数透明说明**：派单书正文点名列出 21 个独立 `.glb` 文件名（M1 8 件、M2 9 件——其中灯杆与灯具拆分 `street-mast.glb` 与 `luminaire.glb` 两件以分别对接 `street_mast_*` / `gate_lamp` 与 `luminaire` / `lamp_socket` 挂点、M3 4 件）。全部 21 件已悉数生成、独立回读审片并纳入清单，**21 件总计 `1,373,392` 字节（`1.31 MiB`），远低于 `2.5 MiB`（`2,621,440` 字节）套件上限**。

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: **YES**
- Verified untouched protected paths: `packages/rail-3d-assets/src/index.ts`, `packages/rail-3d-assets/assets/glb/{corridor-hero,e235}/**`, `packages/rail-3d-scene/**`, `packages/rail-3d-core/**`, `packages/rolling-stock/**`, `apps/web/**`, `pnpm-lock.yaml`, `E:\SENKIRO`, `integration-phase-3.5`.
- Output of `git diff --name-only 2511c648b66277e7aee8a4a717d4803c4d29e46e...HEAD` (plus this report):
  - `docs/dispatch/reports/p35-3dv2-blender-rail-fleet.md`
  - `packages/rail-3d-assets/assets/glb/v2-shared/atos-16-3color.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/atos-16-full.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/atos-24-full.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/atos-fpd-lcd.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/cable-rack.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/conductor-repeater.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/e233-0-consist.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/e235-bogie-detail.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/e235-cabin-bay-v2.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/luminaire.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/n700s-sandbox-consist.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/signal-mast.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/station-clock.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/stop-button.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/street-mast.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/telespi-box.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/timing-display.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/trash-bins.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/vending-machine.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/viaduct-ginza.glb`
  - `packages/rail-3d-assets/assets/glb/v2-shared/viaduct-yamanote.glb`
  - `packages/rail-3d-assets/blender-src/v2-shared/common.py`
  - `packages/rail-3d-assets/blender-src/v2-shared/generate.py`
  - `packages/rail-3d-assets/blender-src/v2-shared/m1_platform_widgets.py`
  - `packages/rail-3d-assets/blender-src/v2-shared/m2_industrial_viaduct.py`
  - `packages/rail-3d-assets/blender-src/v2-shared/m3_fleet_vehicles.py`
  - `packages/rail-3d-assets/blender-src/v2-shared/review.py`
  - `packages/rail-3d-assets/blender-src/v2-shared/textures.py`
  - `packages/rail-3d-assets/package.json`（仅增 `"./v2-shared": "./src/manifests/v2-shared-fleet.ts"`）
  - `packages/rail-3d-assets/src/manifests/v2-shared-fleet.ts`
  - `packages/rail-3d-assets/tests/v2-w2-s3-shared-fleet.test.ts`

---

## 2. Milestones Completed

- [x] **M1 · 站台动态运行微件载体（8 件）**：4 档 ATOS 发车案内筐体（精确匹配 W1-S2 `ATOS_HARDWARE_SPECS` 尺寸与黑边比例，保留 `ATOS_window_off` 与 `Service_yoke`）、`timing-display`（`Timing_bracket` + 斜角遮阳檐 + 双电缆接头 + `1#下SG2` 原创标贴 + `timing_window_off`）、`station-clock`（归零枢轴 `clock_hour` / `clock_minute` / `clock_second`，淘汰 10:10 静态贴图）、`signal-mast`（独立 `signal_lamp_red` / `signal_lamp_green` / `signal_lamp_amber` 槽）与菱形 `conductor-repeater`（`下非K2 / 車掌用` 原创铭牌 + `repeater_lamp_active`）。
- [x] **M2 · 棚下工业管线、街景灯杆与高架共享截面（9 件）**：`cable-rack`（2 m 镀锌梯式桥架 + 成束黑线缆 + `rack_end` 锚点）、`telespi-box`（百叶孔 + U 型软管 + 接线盒 + 原创日式安全告示贴纸）、`stop-button`（`STOP / 非常停止` 警示牌 + 透明掀盖 + 红色蘑菇头按钮）、`vending-machine`（无品牌自发光展示窗 `vending_display_emissive` + 立体饮品罐）、`trash-bins`（双联透明防爆视窗与回收筒）、`street-mast`（`lamp_socket` / `gate_lamp` 空锚点）& `luminaire`（`luminaire_emitter` 槽）、`viaduct-yamanote`（12 m 山手混凝土箱梁 + 隔音墙 + 护栏 + 接触网底座）与 `viaduct-ginza`（12 m 银座线钢板梁 + 第三轨琥珀黄绝缘罩 + 侧步道护栏）。
- [x] **M3 · 车辆精修与多车系沙盘编组（4 件）+ 强类型清单与单测**：`e235-cabin-bay-v2`（`132,824 B ≤ 250 KB`，双排嵌入式 LED 顶灯带、网状行李架、拉丝扶手、实例化吊环、独立 `lcd_door_left` / `lcd_door_right` 槽与兼容 `slideX` 滑动门叶）、`e235-bogie-detail`（`wheelset_1` / `wheelset_2` 归零枢轴、刹车盘/卡钳、螺旋弹簧、双空气弹簧）、`e233-0-consist`（`49,308 B ≤ 180 KB`，10 辆朱色 1 号中央快速线编组）、`n700s-sandbox-consist`（`43,244 B ≤ 150 KB`，16 辆流线型双蓝带东海道新干线编组）；交付 `v2-shared-fleet.ts`、`./v2-shared` 导出与 `v2-w2-s3-shared-fleet.test.ts`（26/26 全绿）。

---

## 3. Asset Inventory Table (Triangles, Bytes, Budgets, Dynamic Slots & Pivots)

全部 21 件均为 **1 unit = 1 m、glTF 2.0 Y-Up、Draco L8/Q16、零非均匀缩放、零外链 URI/外部贴图、零第三方商标**。

| # | Milestone | GLB 文件 | 三角面 | 字节数 (Bytes) | 单件上限 | 锚点平面 | 动态材质槽 / 关键枢轴与锚点 |
|---|---|---|---:|---:|---:|---|---|
| 1 | M1 | `atos-16-3color.glb` | 952 | 55,336 | 120,000 | `hanger` | 槽 `ATOS_window_off` · 节点 `Service_yoke` |
| 2 | M1 | `atos-16-full.glb` | 976 | 56,476 | 120,000 | `hanger` | 槽 `ATOS_window_off` · 节点 `Service_yoke` |
| 3 | M1 | `atos-24-full.glb` | 1,052 | 57,000 | 140,000 | `hanger` | 槽 `ATOS_window_off` · 节点 `Service_yoke` |
| 4 | M1 | `atos-fpd-lcd.glb` | 932 | 56,228 | 120,000 | `hanger` | 槽 `ATOS_window_off` · 节点 `Service_yoke` |
| 5 | M1 | `timing-display.glb` | 972 | 61,108 | 120,000 | `hanger` | 槽 `timing_window_off` · 节点 `Timing_bracket` |
| 6 | M1 | `station-clock.glb` | 472 | 56,676 | 120,000 | `hanger` | 归零枢轴 `clock_hour` / `clock_minute` / `clock_second` |
| 7 | M1 | `signal-mast.glb` | 1,686 | 83,768 | 140,000 | `railTop` | 槽 `signal_lamp_red` / `signal_lamp_green` / `signal_lamp_amber` |
| 8 | M1 | `conductor-repeater.glb` | 510 | 48,692 | 120,000 | `hanger` | 槽 `repeater_lamp_active` · 节点 `repeater_bracket` |
| 9 | M2 | `cable-rack.glb` | 1,604 | 38,004 | 120,000 | `hanger` | 拼接空锚点 `rack_end` (`[2, 0, 0]`) |
| 10 | M2 | `telespi-box.glb` | 634 | 63,056 | 120,000 | `columnMount` | 槽 `mat_v2_telespi_status_led` · 节点 `telespi_sticker` |
| 11 | M2 | `stop-button.glb` | 456 | 55,440 | 120,000 | `columnMount` | 槽 `mat_v2_stop_btn_red` · 节点 `stop_button_plunger` |
| 12 | M2 | `vending-machine.glb` | 1,388 | 64,404 | 150,000 | `platform` | 槽 `vending_display_emissive` |
| 13 | M2 | `trash-bins.glb` | 742 | 39,332 | 120,000 | `platform` | 双透明防爆观察窗 + `trash_bins_labels` |
| 14 | M2 | `street-mast.glb` | 484 | 71,496 | 120,000 | `ground` | 空锚点 `lamp_socket` / `gate_lamp` |
| 15 | M2 | `luminaire.glb` | 388 | 25,356 | 100,000 | `socket` | 槽 `luminaire_emitter` |
| 16 | M2 | `viaduct-yamanote.glb` | 2,008 | 144,008 | 200,000 | `railTop` | 12 m 标准段 · `viaduct_yamanote_catenary_base` |
| 17 | M2 | `viaduct-ginza.glb` | 2,276 | 93,728 | 180,000 | `railTop` | 12 m 标准段 · `viaduct_ginza_third_rail` |
| 18 | M3 | `e235-cabin-bay-v2.glb` | 9,164 | 132,824 | **250,000** | `railTop` | 槽 `lcd_door_left` / `lcd_door_right` · 8 门叶 `slideX` · 10 吊环共享 Mesh |
| 19 | M3 | `e235-bogie-detail.glb` | 6,612 | 77,908 | 150,000 | `railTop` | 归零枢轴 `wheelset_1` / `wheelset_2` (`±1.05, 0.43, 0`) |
| 20 | M3 | `e233-0-consist.glb` | 9,896 | 49,308 | **180,000** | `railTop` | 10 辆实例化编组 `car_1..car_10` · 头尾灯/行先槽 |
| 21 | M3 | `n700s-sandbox-consist.glb` | 8,648 | 43,244 | **150,000** | `railTop` | 16 辆实例化编组 `car_1..car_16` · 头尾灯槽 |
| **合计** | **M1–M3** | **21 GLBs** | **51,852** | **1,373,392** (`1.31 MiB`) | **2,621,440** (`2.50 MiB`) | — | **余量 `1,248,048` 字节（占用 52.4%）** |

---

## 4. Out-of-Repo Review Render Index (Blender 5.3.1 Independent Re-import)

所有审片图均通过 `packages/rail-3d-assets/blender-src/v2-shared/review.py` **独立回读已导出的 Draco `.glb`**（非源网格）后由 Cycles OPTIX GPU 渲染，存放于仓外目录 `E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-blender-rail-fleet\`，全部 21 张单件图已逐张放大目视核查并完成返修闭环（21/21 PASS）：

- **总览联系表 & 实测元数据**：
  - `m1-sheet.png`、`m2-sheet.png`、`m3-sheet.png`、`metrics.json`
- **M1 单件审片图（8/8 PASS）**：
  - `atos-16-3color.png`、`atos-16-full.png`、`atos-24-full.png`、`atos-fpd-lcd.png`
  - `timing-display.png`（返修：放大高对比度 `1#下SG2` 标贴、平滑双软管弧度）
  - `station-clock.png`（返修：降低表盘发光避免高光过曝、增强数字刻度锐度）
  - `signal-mast.png`（返修：接线箱移至左侧避让爬梯、双壁防漏光遮阳罩与黄灯亮度均衡）
  - `conductor-repeater.png`（返修：下支撑杆移至铭牌背面消除「非」字穿模遮挡）
- **M2 单件审片图（9/9 PASS）**：
  - `cable-rack.png`、`telespi-box.png`、`vending-machine.png`、`street-mast.png`、`viaduct-yamanote.png`、`viaduct-ginza.png`
  - `stop-button.png`（返修：小物体补光衰减修正 + 高透防尘掀盖 + 深对比安全黄/红蘑菇头）
  - `trash-bins.png`（返修：烟熏透明防爆视窗 + 内部色圈回收筒拉出清晰纵深）
  - `luminaire.png`（返修：仰拍机位移除遮挡地板完整呈现散热鳍片、抱箍与 LED 发光面）
- **M3 单件审片图（4/4 PASS）**：
  - `e235-cabin-bay-v2.png`（返修：行李架止步座椅挡板远离门上双 LCD、去除大窗错误中横条、补齐端墙玻璃贯通门）
  - `e235-bogie-detail.png`（返修：拉近特写清晰核验刹车盘、卡钳、螺旋弹簧与空气弹簧）
  - `e233-0-consist.png`（返修：修正先头车 4 门对称布局与驾驶室小门、平齐前脸灯槽与斜角排障裙板）
  - `n700s-sandbox-consist.png`（返修：统一流线参数函数生成 100% 贴体双蓝带、翼缘头灯与顶部弧面驾驶室风挡）

---

## 5. Verification Results (Real Runs Only)

显式启用独立缓存：`$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv2-blender-rail-fleet\.turbo\p35-3dv2-blender-rail-fleet-cache'`

- Command: `& 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --version` → Exit `0`（`Blender 5.3.1`, hash `6dba84d904e6`）
- Command: `blender ... generate.py -- m1` + `review.py -- m1`（含返修重跑）→ Exit `0`（8 件 GLB 导出 + 8 张回读渲染 PASS）
- Command: `blender ... generate.py -- m2` + `review.py -- m2`（含返修重跑）→ Exit `0`（9 件 GLB 导出 + 9 张回读渲染 PASS）
- Command: `blender ... generate.py -- m3` + `review.py -- m3`（含 2 轮返修重跑）→ Exit `0`（4 件 GLB 导出 + 4 张回读渲染 PASS，总计 `1,373,392 / 2,621,440` 字节）
- Command: `pnpm install --frozen-lockfile` → Exit `0`（未改动 `pnpm-lock.yaml`）
- Command: `pnpm --filter @senkiro/rail-3d-assets test` → Exit `0`（`7 test files / 90 tests passed`，含 `tests/v2-w2-s3-shared-fleet.test.ts` `26/26 passed`）
- Command: `pnpm check` → Exit `0`（`biome check --error-on-warnings .` 检查 943 文件 0 错 0 警告；`turbo run typecheck` 20/20 包通过）
- Command: `pnpm build` → Exit `0`（20/20 包全绿构建，`@senkiro/web` 入口 `index-*.js` `189.84 kB gzip` 未受影响）

### Untested Boundaries (未测边界)
- 本单仅交付独立共享件与多车系车辆 GLB、强类型清单（`./v2-shared`）与离线 GLB/Draco/枢轴单测；未在浏览器 WebGL / Three.js 场景中加载绑定到 `W2-S1`（新宿景箱）、`W2-S2`（涩谷景箱）或 `W3-S1`（V2 东京 3D 场景总装）做实机交互联调（该联调归属 `W3-S1` 接线后与 `W4` 终验），亦未运行 `apps/web` Playwright E2E。
- 站台微件与门上 LCD 内嵌贴图均为原创占位底纹（无实时时刻/第三方商标），运行时需由 `W1-S2` `AtosDisplayController` 及站台/车辆状态机替换 `ATOS_window_off`、`timing_window_off`、`lcd_door_left`、`lcd_door_right` 材质并驱动 `clock_hour`/`clock_minute`/`clock_second` 绕本地 Z 轴旋转。

---

## 6. Contract Requests (if any)

- None. 所有资产通过新增 subpath `@senkiro/rail-3d-assets/v2-shared` 独立暴露，零外部 npm 依赖、零跨区修改。

---

## 7. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env`, screenshots, `.blend` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; no third-party trademarks or unauthorized photos (all embedded PNGs are procedurally generated original artwork)
- [x] Synthetic placeholder display screens & unverified dimensions explicitly documented in manifest and report
