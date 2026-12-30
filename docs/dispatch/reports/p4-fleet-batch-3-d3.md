# P4-S5-D3 交付与验收报告（先发探路车：`jr-east-e353`）

- Status: `READY_FOR_MERGE`（2026-12-29 R2 外观返修验收完成：车头斜楔轮廓、中央盾面宽度占比与深炭黑金属清漆校准全部落地并经 M1 目视放行；5 车重建、审计、15/15 `gltf-validator` 0/0、17 张 40 samples 重渲、6 组左实右模并排图核对、新包 `2026.12.29-1` 与 LOD `2026.12.29-1` + `--check`、`vitest` 519/519（0 跳过）、`pnpm check`、`pnpm build` 全部退出 `0`）
- 分支：`gm/p4-d3-e353`（2026-12-29 R2 干净起点 `00af96f8`，R2 源码提交 `66856230013ae254822a95a5de3909de77df6608`；前序 R1 终版源码提交 `307291d0a7fdac0f4cfd8d1ea51df7c136eff6e8`）
- 封包版本：`p4-fleet/jr-east-e353` **`2026.12.29-1`**（源提交 `66856230013ae254822a95a5de3909de77df6608`；旧版 `2026.12.26-1` / `2026.12.27-1` 按不可变规则保留）
- LOD 版本：`p4-fleet-lod/jr-east-e353` **`2026.12.29-1`**（来源 `p4-fleet/jr-east-e353/2026.12.29-1`；旧版 `2026.12.27-1/2/3` 按不可变规则保留）
- 写区：`packages/rail-3d-assets/blender-src/p4-fleet/e353/**`、`packages/rail-3d-assets/src/manifests/p4-fleet-d3.ts`（仅 `jr-east-e353` 段）、`packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅 `jr-east-e353` 段）、`docs/dispatch/reports/p4-fleet-batch-3-d3.md`

---

## 0A. 2026-12-29 R2 外观返修（第 2 轮）实测与验收

针对 2026-12-28 总控复核图（`E:\Workteree\SENKIRO-evidence\2026-12-28\coord-review\e353.jpg`）与 `HANDOFF.md` 指出的两项核心外观问题，先完成 M1 车头定形四联并排图（提交 `66856230`）并获 Gemini 临时主控目视放行，随后完成整列 5 车重建、新包 `2026.12.29-1`、LOD `2026.12.29-1`、17 张 40-sample 重渲与全套工程验证：

### 0A.1 实拍量测与几何/材质改动

1. **车头侧面斜楔轮廓 `X(Y)`（`e353/parts.py`）**：
   - 在 `rf_car12_tc_e352-2.jpg`（4x 标定网格，比例尺 `53.29 px/m`，轨顶 `py=289.5`、高驾顶 `py=74 -> 4.045 m`、主裙底 `py=247 -> 0.798 m`）及 `rf_car4_tc_e353-2.jpg` 上逐行量测前缘、紫带后缘与下裙弧线。
   - **实测前缘 `X(Y)`**：下裙水滴前尖 `10.750 m @ y=0.20 m`（裙后缘自 `x=8.95 m, y=0.80 m` 弧收至 `x=10.18 m, y=0.20 m`）→ `10.736 m @ 0.34 m` → `10.720 m @ 0.85 m` → 地板以上精确车长基准 `10.7150 m @ y=1.13 m`（`audit.py` 实测 `lead` 车长 `21.4300 m`）→ 顺畅后倾 `10.678 m @ 1.68 m` → `10.642 m @ 2.06 m` → `10.596 m @ 2.43 m` → `10.542 m @ 2.81 m` → `10.480 m @ 3.18 m`（风挡下沿）；曲面高驾风挡以约 `50°` 倾角由 `(10.480, 3.18)` 顺滑后倾至 `(9.860, 3.72)`，与 `4.045 m` 穹顶（`x=8.25`）无缝衔接，并配贴面环绕驾驶室侧窗与贴面双雨刷，同时修正旧版风挡法线朝向。
   - **紫带与白鼻颊**：梓紫飘带后缘按实测 `10.56 m @ 0.85 m → 10.03 m @ 2.06 m → 9.50 m @ 2.81 m → 8.65 m @ 3.17 m` 斜扫后收，白色鼻颊采用 G1 切线三次 Bézier 曲面与 `x=8.65` 平直侧墙无缝相切。
2. **中央面板宽占比与深炭黑金属漆明度校准（`e353/parts.py` / `e353/spec.json`）**：
   - **宽度占比**：在正视 `front_s116.jpg`（`221.1 px/m`）主测、长焦 `front_s107.jpg`（`227 px/m`）复核，中央面板为上宽下收的倒梯形盾面，占车体宽度 **`41.6%–56.6%`**（`half_z` 由 `0.61 m @ y=0.90 m` → `0.70 m @ 1.68 m` → `0.75 m @ 2.19 m` → `0.80 m @ 2.70 m` → `0.82 m @ 3.00–3.18 m`），修正旧版 `33%–38%`（`0.46–0.56 m`）偏窄椭圆。
   - **深色明度读数与材质**：实拍中央面板读数（对照白鼻颊 `Y=0.917`）：`front_s107` 暗侧中位数 `#393e45`（`Y=0.242`）、`front_s116` 暗侧 `#32373e`（`Y=0.212`）/ 整体 `#3b3f4a`（`Y=0.245`）、`side_s211` `#111825`（`Y=0.091`）、`car12_kuha352` `#203940`（`Y=0.195`），漫反射线性反照率约 `0.037–0.049`。将 `mask_paint` 由 `#5e6670`（`metallic 0.62, roughness 0.28`，旧图上部泛亮灰 `MED Y=0.342`）调为深炭黑金属漆 **`#262b33`**（`paint: true, metallic: 0.36, roughness: 0.30, clearcoat: 0.92, clearcoatRoughness: 0.07`），`cab_grey` 由 `#464d56` 调为 **`#303640`**（`metallic: 0.34, roughness: 0.28, clearcoat: 0.88`）。新模型实渲读数（`01-front` / `04-front-detail`）：下部 `MED #252b32`（`Y=0.165`）、上部 `MED #353a3f`（`Y=0.222`，保留清漆高光 `P80=(185,184,182)`）、近景 `MED #23292f`（`Y=0.156`）。
3. **保留项与零商标**：保留 `0.052 m` 深凹哑光黑灯槽、内收 5 段垂直白光头灯 + 3 块红尾灯眉（增配 `8 mm` 细金属反光眉框）、连续白色下裙底梁与 `18 mm` 水平细黑分隔线（`y=0.830–0.848 m`）、车顶至裙底连续梓紫飘带、普通车黑白水磨石宽过道与穿孔中顶格栅；确认无 `E353` 徽标、JR 标或任何商业商标。

### 0A.2 R2 新包（`2026.12.29-1`）与分级包（`2026.12.29-1`）逐车规格

| 文件 | 编组车号 | 车位 | 原包 `near`（`2026.12.29-1`） | 中景 `mid`（`2026.12.29-1`） | 远景 `far`（`2026.12.29-1`） | 原包 SHA256 前 12 位 |
| --- | --- | ---: | ---: | ---: | ---: | --- |
| `lead.glb` | クハE352-2 | 12 | 255,922 tri / 3,152,540 B / 38 nodes | 32,230 tri / 534,144 B | 12,835 tri / 156,852 B | `cc1de1de3601` |
| `mid.glb` | サハE353-2 | 8 | 246,594 tri / 2,964,200 B / 29 nodes | 28,633 tri / 483,368 B | 10,202 tri / 124,952 B | `825e9ac72302` |
| `mid-pantograph.glb` | モハE353-2 | 10 | 262,790 tri / 3,035,004 B / 29 nodes | 31,606 tri / 505,028 B | 11,120 tri / 134,096 B | `fe87f429aa17` |
| `mid-pantograph-twin.glb` | モハE353-502 | 5 | 273,602 tri / 3,082,212 B / 30 nodes | 33,036 tri / 516,780 B | 11,369 tri / 136,056 B | `d8bd9baded34` |
| `green.glb` | サロE353-2 | 9 | 167,202 tri / 2,269,148 B / 29 nodes | 24,354 tri / 562,368 B | 9,183 tri / 120,472 B | `d410a86b1066` |

### 0A.3 R2 终审 40 samples 6 组并排对照与 17 张全量回归核对

全部 17 张 40-sample 审片图由打包后的 `p4-fleet/jr-east-e353/2026.12.29-1` 直接渲染（GPU OptiX 1m58s，已按协议取放 `.blender-render.lock`），并已由本会话亲自 `read_file` 高清检视 6 组左实右模并排图（`e353-r2-side-by-side.jpg`）及全部其余 11 张回归拼板（`plates-contact.jpg`）：

| 对照项 | 实拍 | 模型（`2026.12.29-1`） | 结论 |
| --- | --- | --- | --- |
| 1. 正面（`front_s107.jpg` vs `01-front.png`） | 宽倒梯形深炭黑金属盾面、深凹灯槽、圆润紫肩、白色连续下裙与细黑分隔线 | 倒梯形盾面宽占比 `41.6%–56.6%`、深炭黑 `#262b33` 带清漆高光不发亮灰；紫肩收圆无尖角；白裙黑线连续、零商标 | 通过 |
| 2. 四分之三（`car12_kuha352.jpg` vs `02-quarter.png`） | 下部水滴白裙前伸、斜扫紫带、后倾深色面罩与高驾风挡穹顶 | 斜楔姿态、水滴白裙弧线、紫带斜扫与深色高驾风挡高度吻合 | 通过 |
| 3. 侧面（`rf_car12_tc_e352-2.jpg` vs `03-side.png`） | 水滴白裙前尖最靠前、前脸与高驾风挡流畅后倾、紫带大斜角后扫、暗色环绕侧窗 | `X(Y)` 轮廓、水滴下裙（`8.95→10.18→10.75 m`）、`50°` 后倾风挡与环绕驾驶室侧窗贴合实测网格 | 通过 |
| 4. 头灯近景（`front_s116.jpg` vs `04-front-detail.png`） | 深凹哑光黑灯槽、竖排 5 段 LED（顶 3 亮白）与上方 3 块斜眉 | `0.052 m` 凹槽清晰、顶 3 亮白/下 2 暗锐利、上方 3 段眉线反光分明、面板清漆过渡自然 | 通过 |
| 5. 尾灯近景（`tail_azusa33.jpg` vs `11-rear-lamps.png`） | 后部状态头灯全灭、顶部 3 块矩形红光尾灯眉点亮 | 3 块红光尾灯眉在深凹上槽内清晰点亮，下方 5 段头灯全暗无漏光 | 通过 |
| 6. 普通车客室（`inside_std.jpg` vs `08-saloon-std.png`） | 黑白水磨石宽横带过道、亮白中顶双排穿孔格栅、蓝色波纹 2+2 座椅 | 客室零退化，过道横带、双排穿孔格栅、行李架指示灯与座椅一致 | 通过 |
| 其余 11 张回归板（`05`/`06`/`07`/`09`/`10`/`12`–`17`） | 车顶、车底、高驾双屏、开门、侧 LED、中间车/双弓/绿车与 4 车编组 | 11 张全部检视无破面、无浮件、无穿模、无坏法线；`07-cab` 双屏清晰且新风挡与雨刷可见；`17-consist-quarter` 整列协调 | 通过 |

### 0A.4 R2 仓外产物与证据路径（只增不改）

- R2 新原车包（5 车 + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e353\2026.12.29-1\`
- R2 新分级包（10 件 `.mid`/`.far.glb` + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-east-e353\2026.12.29-1\`
- **R2 最终 6 组左实右模并排图**（`2042×4054`）：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-e353-rework-r2\e353-r2-side-by-side.jpg`
- M1 首轮定形四联并排图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-e353-rework-r2\e353-m1-sbs.jpg`
- 标定网格图与其余 11 张回归拼板：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-e353-rework-r2\{grid_measure.png,ref_noses_zoom.png,plates-contact.jpg}`
- 40 samples 全量 17 张目录：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-e353-rework-r2\plates\`
- 代表审片图（4 张）：
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-e353-rework-r2\plates\01-front.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-e353-rework-r2\plates\02-quarter.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-e353-rework-r2\plates\03-side.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-e353-rework-r2\plates\11-rear-lamps.png`

### 0A.5 R2 验收命令、真实退出码与跳过数

| 命令 | 退出码 | 跳过数 | 结果摘要 |
| --- | ---: | ---: | --- |
| `pwsh -NoProfile -File e353/art.ps1 -OutputDir ...\art` | `0` | `0` | 生成全套贴图（含 `displays.json` 默认帧） |
| `common/build.py --series e353`（全部 5 节，源码 `66856230`） | `0` | `0` | 5/5 车导出成功 |
| `common/audit.py --series e353`（全部 5 节） | `0` | `0` | `lead 2.9200 / 21.4300`（38 meshes）；`mid`/`panto`/`twin`/`green 2.9201 / 20.5000`（29/29/30/29 meshes）；门扫掠、通道净空、玻璃射线、`steel: false` 全过 |
| `common/pack.py --series e353 --version 2026.12.29-1 --commit 66856230013ae254822a95a5de3909de77df6608 --manifest ...\p4-fleet-d3.ts` + `biome check --write` | `0` | `0` | 写出 `p4-fleet/jr-east-e353/2026.12.29-1/` 并仅刷新 `p4-fleet-d3.ts` 中 `jr-east-e353` 段 |
| `node tools/fleet-lod/build.ts --series jr-east-e353 --version 2026.12.29-1 --packs E:\Workteree\SENKIRO-packs --jobs 2` | `0` | `0` | 生成 10 件 `.mid`/`.far.glb` + `pack-index.json`，仅刷新 `p4-fleet-lod.ts` 中 `jr-east-e353` 段 |
| `node tools/fleet-lod/build.ts --series jr-east-e353 --version 2026.12.29-1 --packs E:\Workteree\SENKIRO-packs --jobs 2 --check` | `0` | `0` | 5/5 车 `SAME`，二进制一致 |
| Khronos `gltf-validator@2.0.0-dev.3.10`（5 件原包 + 10 件 LOD） | `0` | `0` | **`GLTF_TOTAL=15 GLTF_BAD=0`**：全部 15 件 `.glb` 均为 **`0 err / 0 warn / 0 hint`** |
| `common/review.py --series e353 --samples 40 --scale 1`（全部 17 张）+ `make_r2_sbs.ps1` | `0` | `0` | GPU OptiX 1m58s 完工并立即释锁，输出 17 张与 6 组并排图 |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs npx vitest run`（`packages/rail-3d-assets`） | `0` | **`0`** | **14/14 文件、519/519 用例全过、0 跳过**（`p4-fleet-spec` 73、`p4-fleet-glb` 132、`p4-fleet-lod` 190） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | `0` | `0` | 1,795 文件 0 错 0 警，28/28 包 typecheck 通过 |
| `pnpm build` | `0` | `0` | 28/28 包构建通过（22.219s） |

### 0A.6 R2 未核实 / 未运行项与跨线引用清单（供总控转 Codex）

- **未核实 / 未运行**：真实浏览器加载、帧率、显存占用与 e2e 回归**未运行**（未触碰 `apps/web`）；外观终审仍待 Morii 确认。
- **仓内其他引用 `jr-east-e353` 的文件（超出本单写区，未改动，交总控转 Codex 接线）**：
  - `apps/web/tests/journey-vehicles/vehicle-views.test.tsx`（L74 硬编码旧版本 `'jr-east-e353': '2026.12.27-1'`，换版接入时需同步改为 `'2026.12.29-1'`）
  - `apps/web/src/features/vehicles/fleet-models.ts`（L547 `'sk:vehicle:jp:jr-east-e353'` 映射 `pack: 'jr-east-e353'`，通过清单读取版本）
  - `apps/web/src/features/vehicles/fleet-estimates.ts`（L610 `jr-east-e353` 估算条目）
  - `packages/rolling-stock/src/catalog.ts`（L2339 `sk:vehicle:jp:jr-east-e353` 目录项）
  - `packages/rolling-stock/src/seat-layout/data/jr-east-e353.ts`（L266 席位图数据）

---

## 0. 2026-12-27 返工摘要与 10 图梓紫采样

针对主控对比拼图（`e353-sheet.jpg`、`e353-keihan8000-fronts.jpg`）指出的 4 项问题已完成闭环返工与复验：

1. **白色下裙与水平黑色分隔线**（`parts.py`）：重塑 `y=0.24–0.79 m` 白色下裙与 `y=0.24–0.36 m` 车钩下方白色底梁（将车钩凹腔暗框缩回 `x <= 10.47, y >= 0.36, |z| <= 0.44`、电钩抬至 `y=0.44` 防止穿模）；在 `y=0.79–0.810 m` 仅于白色鼻颊加细水平黑色分隔线 `band_black`，不再切断紫色弧带。
2. **金属钛灰窄面罩 + 深凹黑色灯槽**（`parts.py` / `spec.json`）：中央面罩收窄至半宽 `0.48–0.56 m`，改用金属钛灰 `mask_paint` `#5e6670`（`metallic: 0.62, roughness: 0.28, clearcoat: 0.9, clearcoatRoughness: 0.06`）；两侧开出 `0.048 m` 深凹哑光黑灯槽 `frit`（修正两侧壁朝内法线），5 段竖排头灯与 3 块红尾灯眉全部内收至槽底内侧。
3. **紫色连续弧线色带与 10 图采样**（`parts.py` / `spec.json`）：`_violet_back_z(y)` 自车顶檐口（`x=8.65, y=3.17–3.46 m`）连续弧线扫过肩部并无间断垂至白色下裙底梁（`y=0.36 m`）。对 6 张 Commons + 4 张 RailFile `S102` 实车照片执行单线程 RGB 中位数采样：

| 照片 | 采样像素数 `n` | 梓紫中位数 RGB | Hex |
| --- | ---: | --- | --- |
| `front_s101.jpg` | 1,031 | `(134, 95, 215)` | `#865fd7` |
| `front_s107.jpg` | 343 | `(82, 91, 196)` | `#525bc4` |
| `front_s116.jpg` | 461 | `(68, 75, 175)` | `#444baf` |
| `tail_azusa33.jpg` | 579 | `(107, 112, 175)` | `#6b70af` |
| `coupling.jpg` | 674 | `(110, 123, 196)` | `#6e7bc4` |
| `car12_kuha352.jpg` | 6,066 | `(97, 89, 212)` | `#6159d4` |
| `rf_car12_tc_e352-2.jpg` | 684 | `(92, 109, 186)` | `#5c6dba` |
| `rf_car8_t_e353-2.jpg` | 476 | `(89, 106, 183)` | `#596ab7` |
| `rf_car9_ts_e353-2.jpg` | 550 | `(90, 107, 183)` | `#5a6bb7` |
| `rf_car5_m_e353-502.jpg` | 749 | `(94, 111, 186)` | `#5e6fba` |

   Commons 6 图原始中位数 `#665dc4`（`102, 93, 196`），10 图原始中位数 `#5d6bba`（`93, 107, 186`）。终版导出 `azusa_violet` 定值为 **`#443cb0`**（`68, 60, 176`，`paint: true, metallic: 0.14, roughness: 0.34, clearcoat: 0.85, clearcoatRoughness: 0.08`），在斜视与前视下呈饱满梓紫而不发黑藏蓝。
4. **普通车客室过道与带孔顶栅**（`saloon_e353.py` / `spec.json`）：过道加宽至 `0.74 m`（`aw=0.37`），铺设整幅黑白交替水磨石横带（`aisle_light` `#d4d6d6` / `aisle_dark` `#383b40`，`0.32 m` 节距）与深色纵边；中央顶板改为 `0.58 m` 宽亮白顶板 + 双排并行穿孔空调格栅（每跨 6 槽、宽 `0.018 m`、节距 `0.044 m`）。

---

## 1. JR 东日本 E353 系（`jr-east-e353`）

中央本线特急「あずさ / かいじ」9 辆基本编组 `S102`（4–12 号车），整车涂装铝合金车体（`audit.steel: false`），窄轨 `1,067 mm`，无商业商标、JR 标、社章或 E353 车头徽标。

### 1.1 车型、文件与分级（LOD）映射（`2026.12.27-1` / LOD `2026.12.27-3`）

| 文件 | 编组代表车号 | 车位 | 车长 (m) | 门位 / 滑动方向 | 原包 `near` | 中景 `mid` | 远景 `far` | 关键特征 |
| --- | --- | --- | ---: | --- | --- | --- | --- | --- |
| `lead.glb` | クハE352-2 | 12 | 21.4300 | `x=7.0` 单开 / `-1`；乘务员门 `x=8.22` | 255,140 tri / 3,148,504 B | 31,556 tri / 529,568 B | 12,381 tri / 154,284 B | 高驾驶室流线前脸（`+X` 方向，车鼻高 `4.045 m`）、窄金属钛灰面罩 + 凹陷黑灯槽、竖排 5 单元 LED 前照灯（减光亮顶 3 段）+ 3 块红尾灯眉、连续紫弧带、白色下裙底梁与黑细分隔线、高地板驾驶台（`y=2.48 m`）正向双 MFD 屏 |
| `mid.glb` | サハE353-2 | 8 | 20.5000 | `x=-7.8` 单开 / `+1` | 246,594 tri / 2,964,200 B | 28,633 tri / 483,368 B | 10,202 tri / 124,952 B | 拖车，含车端洗手间隔断，8 扇黑框连续侧窗，普通车 2+2 横排座席（座距 `0.96 m`）+ 黑白交替宽过道与穿孔顶栅 |
| `mid-pantograph.glb` | モハE353-2 | 10 | 20.5000 | `x=-9.6` 单开 / `+1` | 262,790 tri / 3,035,004 B | 31,606 tri / 505,028 B | 11,120 tri / 134,096 B | 动力车（带电机转向架），单台 PS39 升弓（`x=7.6`，接触网高 `5.10 m`） |
| `mid-pantograph-twin.glb` | モハE353-502 | 5 | 20.5000 | `x=-9.6` 单开 / `+1` | 273,602 tri / 3,082,212 B | 33,036 tri / 516,780 B | 11,369 tri / 136,056 B | 动力车，双 PS39：主升弓 `x=7.6`（`5.10 m`）+ 备用折弓 `x=-8.0`（`turn: true`，折叠高 `3.950 m`） |
| `green.glb` | サロE353-2 | 9 | 20.5000 | `x=-6.4` 单开 / `-1` | 167,202 tri / 2,269,148 B | 24,354 tri / 562,368 B | 9,183 tri / 120,472 B | 绿色车厢，暗红织物 2+2 座席（座距 `1.16 m`）、粉红头枕套、深红通道地毯与门框、宽哑光红顶带、车端厕所区 |

### 1.2 尺寸与实拍解算（未进 Git）

参考资料均存放于仓外 `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\ref\`：15 张 Wikimedia Commons 实拍 + 8 张 RailFile.jp `S102` 编组正侧图（仅作观测，不入库）。

| 项目 | 公开值 | 照片解算 / 估算 | 依据 |
| --- | --- | --- | --- |
| 车体长（先头 / 中间） | `21.430 / 20.500 m` | 实测审计：`lead 21.4300 m`、`mid/panto/twin/green 20.5000 m`（比例尺：`53.29 px/m` 先头、`55.707 px/m` 中间） | 日文维基 E353 / RailFile `S102` |
| 车体宽 / 地板高 / 车顶高 | `2.920 / 1.130 / 3.540 m` | 实测审计：`lead 2.9200 m`、其余 4 节 `2.9201 m`；车顶实测 `3.536 m`（误差 `4 mm`） | 同上 |
| 空调高 / 驾驶室顶高 / 折弓高 | `4.054 / 4.045 / 3.950 m` | HVAC 实测 `4.057 m`；升弓审计接触高 `5.1000 m` | 同上 |
| 转向架中心距 | `14.150 m` | 中间车 `±7.075 m`，先头车 `[-7.85, +6.30] m`（间距 `14.150 m`） | 日文维基 / RailFile `S102` |
| 轴距 / 轮径 | `null` | `2.10 m / 0.86 m`（±0.03 m，符合 JR 东日本窄轨转向架常规） | RailFile `S102` 缩放估算 |
| 客用单开门宽 / 高 | `null` | `0.96 m / 1.88 m`（`y=1.10–2.98 m`） | RailFile `S102`（实测门缝 `0.95–0.98 m`） |
| 紫带 / 连续黑窗带 / 裙板底 / 黑分隔线 | — | `3.168–3.456 m` / `1.678–2.558 m`（取 `1.69–2.56 m`） / `0.799 m` / `0.79–0.810 m` | RailFile `S102` |
| 侧面 LED 外框 / 点阵 | — | 外框 `0.574 × 0.162 m`（比例 `3.54`，实拍 `3.532–3.591`）；FFT 节距 `12.03 px` X / `11.82 px` Y → `128 × 32`；有效屏面 `0.520 × 0.130 m`（比例 `4.000:1`，方点误差 `0.0%`） | `led_kaiji35.jpg`、`led_matsumoto.jpg`、`rf_car8_t_e353-2.jpg` |
| 先头车客窗数量 | — | `7` 扇连续客窗（经 `rf_car12_tc_e352-2.jpg` 逐扇核实） | `rf_car12_tc_e352-2.jpg` |
| 升弓接触高 | `null` | `5.10 m`（JR 东日本直流标准架线高） | `estimated` |

### 1.3 涂装采样与清漆

无官方公开 Munsell / sRGB 色值。终版 `spec.json` 主要涂装材质（`audit.steel: false`，GLB 与 LOD 中均无 `brushed`、`dull` 裸不锈钢材质）：

- 阿尔卑斯白 `alpin_white`：`#e4e7eb`（`paint: true`, `metallic: 0.08`, `roughness: 0.3`, `clearcoat: 0.95`, `clearcoatRoughness: 0.06`）
- 梓紫 `azusa_violet`：**`#443cb0`**（`paint: true`, `metallic: 0.14`, `roughness: 0.34`, `clearcoat: 0.85`, `clearcoatRoughness: 0.08`；10 图实拍原始中位数 `#5d6bba` / Commons 6 图原始中位数 `#665dc4`，见 §0）
- 前脸金属钛灰窄面罩 `mask_paint`：**`#5e6670`**（`paint: true`, `metallic: 0.62`, `roughness: 0.28`, `clearcoat: 0.9`, `clearcoatRoughness: 0.06`）
- 连续黑窗带 / 分隔线 `band_black`：`#101418`（`paint: true`, `metallic: 0.08`, `roughness: 0.22`, `clearcoat: 0.92`, `clearcoatRoughness: 0.06`）
- 高驾驶室顶罩 `cab_grey`：`#464d56`（`paint: true`, `metallic: 0.45`, `roughness: 0.3`, `clearcoat: 0.88`, `clearcoatRoughness: 0.07`）

### 1.4 客室模块取舍（`saloon_e353.py` vs `common/saloon_reclining.py`）

保留已验证的 `packages/rail-3d-assets/blender-src/p4-fleet/e353/saloon_e353.py`，未改用 `common/saloon_reclining.py`：

1. `common/saloon_reclining.py` 面向带白色内压条圆角窗框（`"moulded"` panes）和天花双 LCD 的车体（E259 风格）；E353 实拍为深色连续外窗带、行李架底面嵌入指定席状态灯（绿/琥珀/红）、车端贯通门上方两行全彩 LED，无天花双 LCD。
2. `saloon_e353.py` 满足 `tools/fleet-lod/rules.ts` 节点契约（`saloon_floor`、`saloon_ceiling`、`saloon_seats`、`luggage_racks`、`saloon_end_*`、`gangway_door_*`、`saloon_lcd_end_*`、`saloon_fittings`），且贯通门按 `common/README.md` 规范保持敞开静置并带 `slideZ`。

### 1.5 方向幕（`displays.json`）

- `displays.json` 中 `series` 为 `"e353"`（与目录名一致，`p4-fleet-spec.test.ts` 通过）；`spec.json` 中 `series` 为 `"jr-east-e353"`（与封包 ID 一致）。
- 唯一真实车次：平日 **特急 かいじ35号 甲府行（`5135M`）**（东京 15:15 → 新宿 15:30 → 甲府 17:06）。
- `sideLed`（`128 × 32`）：默认帧 `kaiji-35-jp` 对齐 `Series_E353-LED_Kaiji-35.jpg`；另含 `azusa-81-jp`、`azusa-5-jp`、`ome-2-en`。默认贴图显示 `12` 号车，运行时按 `bind: ["carNumber"]` 绑定各节车号。
- `saloonLedRear` / `saloonLedFront`（`128 × 32`）：默认帧与 `5135M` 一致（新宿 15:30，次站立川）。
- 已入 `notPhotographed`：各帧轮播顺序与停留秒数、车内 `kaiji-35` 近景特写、`kaiji-35` 英文侧幕、5/9/10 号车 `kaiji-35` 实拍帧、Commons 驾驶台照片。

---

## 2. 返工审片与三栏对照核对（40 samples 全尺寸 17 张 + 5 组并排拼图）

返工版 17 张 40-sample 审片图已于 GPU 渲染完成：主会话亲眼核对了 5 组左实车右模型并排拼图 `e353-side-by-side.jpg`（包含第 4 行 `front_s116.jpg` 关闭水平镜像、保证实车 `E353` 字样正向的修复版），其余 12 张回归图经只读审片子代理 `E353 Rework Regression Checker` 逐张检视给出 **`PASS`**（零破面、零浮件、零穿模、零 Z-fighting、零坏法线）。

| 检查项 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 白色下裙、底梁与黑分隔线（`01`/`02`/`03`/`04`） | 下裙与车钩下方底梁同为阿尔卑斯白，白色鼻颊中部有一道细黑水平分隔线 | 白下裙与白底梁连续包裹车钩凹腔下方无穿模，细黑分隔线（`y=0.79–0.810 m`）仅落在白色鼻颊上 | 通过 |
| 窄金属灰面罩、凹陷灯槽与灯组（`01`/`04`/`11`） | 窄金属钛灰中央面罩；两侧深凹黑槽内竖排 5 段头灯（减光亮顶 3 段）与 3 块红尾灯眉 | 半宽 `0.48–0.56 m` 金属钛灰面罩（`#5e6670`）反光自然；`0.048 m` 哑光黑凹槽包裹灯组，减光亮顶 3 段锐利、`11-rear-lamps.png` 红尾灯清晰且未亮头灯深暗 | 通过 |
| 连续紫弧带、涂装与清漆（`01`/`02`/`03`/`04`/`05`/`12`/`13`/`15`/`17`） | 梓紫自车顶檐口连续弧线直垂白色下裙底梁 | `01`/`02`/`04`/`05`/`11`/`14`/`17` 均呈饱满梓紫且不断裂；无黑线截断紫弧 | 通过（**保留提示**：正交平视 `12`/`13`/`15` 檐口 `7.1°` 上斜坡受天光清漆 `clearcoat 0.85` 反射仍显略浅薰衣草紫，非阻断） |
| 侧面 LED 屏面比例与点阵（`09`/`10`） | 约 3.55:1 圆角黑框，`12 特急 かいじ 35号 / 指定席 甲 府` | `10-side-led.png` 正向锐利、有效区 `4.000:1` 方点误差 `0.0%`；`09` 完整不裁切 | 通过 |
| 客门、乘务门与贴花（`02`/`03`/`09`/`15`） | 单开密贴门无黑腰线贯穿；乘务门带竖窗；9 号窄窗无中挺 | 全部客门与 9 号窄窗无穿线；乘务门含框暗窗；`12`/`10`/`9`/`8`/`5` 车号、禁烟与四叶草清晰 | 通过 |
| 单弓 / 双弓与车顶（`05`/`13`/`14`） | 10 号单弓升起，5 号双弓（右升左折），流线空调罩 | `14-twin-panto-roof.png` 双弓（主升 `+7.6`、备折 `-8.0`）完整入画、绝缘子落地清晰；空调格栅锐利 | 通过 |
| 车底设备与转向架（`06`） | 棕灰设备箱与轴梁式转向架 | 轴箱螺栓、抗蛇行减振器、闸盘与箱体扣件清晰且接地阴影扎实 | 通过（各车共用同一排布） |
| 高地板驾驶室（`07`） | 正向双仪表屏、操作台、主控手柄（按文字报道） | `07-cab.png` 双 MFD 面向驾驶员正向锐利，前挡外部零透字 | 通过 |
| 普通 / 绿色车厢客室（`08`/`16`） | 普通：宽幅黑白水磨石横带过道 + 亮白中顶双排穿孔格栅 + 蓝座；绿车：红顶带 + 红门 + 红毯 + 酒红座 | `08-saloon-std.png` `0.74 m` 黑白交替宽过道与双排 6 槽穿孔顶栅匹配实拍；`16-green-saloon.png` 识别度高 | 通过 |
| 4 车编组间距（`17`） | 紧致连接带褶皱幌 | `17-consist-quarter.png` 全 4 节完整入画无裁切，紫弧、白裙、连结间距协调 | 通过 |

---

## 3. 仓外产出与代表审片图路径

- **5 组左实车右模型并排拼图**（`2042×3284`）：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\e353-side-by-side.jpg`（脚本 `make_sbs.ps1`；包含正面、四分之三、侧面、灯组、客室 5 组，注：第 2 行 `car12_kuha352.jpg` 为匹配机位保持水平翻转，第 4 行 `front_s116.jpg` 已设 `FlipL = $false` 保持实车 `E353` 字样正向）
- 返工版原始 GLB 包（5 节 + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e353\2026.12.27-1\`
- 返工版分级 LOD 包（10 个 `.mid`/`.far.glb` + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-east-e353\2026.12.27-3\`
- 返工版 40 samples 审片图目录：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\`（全部 17 张 `01-front.png`–`17-consist-quarter.png`）
- 代表审片图（4 张）：
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\01-front.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\02-quarter.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\04-front-detail.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\08-saloon-std.png`
- （旧版首轮包 `p4-fleet\jr-east-e353\2026.12.26-1\` 与 `p4-fleet-lod\jr-east-e353\2026.12.27-1\` / `2026.12.27-2\` 按不可变规则保留未删。）

---

## 4. 验收命令与真实退出码（2026-12-27 返工版）

| 命令 | 退出码 | 结果摘要 |
| --- | ---: | --- |
| `biome check --error-on-warnings packages/rail-3d-assets/blender-src/p4-fleet/e353/spec.json` | `0` | 1 文件 0 错 0 警 |
| `common/build.py --series e353`（全部 5 节，基于与 `307291d0` 完全一致的终版 3 文件重建） | `0` | `lead 2.9200 / 21.4300`；`mid`/`panto`/`twin`/`green 2.9201 / 20.5000` |
| `common/audit.py --series e353`（全部 5 节） | `0` | 38 / 29 / 29 / 30 / 29 meshes，门扫掠、通道净空、玻璃射线（`lead`–`twin` 4 条、`green` 5 条）、`steel: false` 全过 |
| `common/review.py --series e353 --samples 40 --scale 1`（全部 17 张） | `0` | GPU 渲染 1m52s 完成并已释放 `.blender-render.lock` |
| `common/pack.py --series e353 --version 2026.12.27-1 --commit 307291d0a7fdac0f4cfd8d1ea51df7c136eff6e8` | `0` | 写入 `p4-fleet/jr-east-e353/2026.12.27-1/` 并更新 `p4-fleet-d3.ts`（Biome 格式化退出 `0`） |
| `node tools/fleet-lod/build.ts --series jr-east-e353 --version 2026.12.27-3 --jobs 2` | `0` | 生成 10 个 `.mid`/`.far.glb` 与 `pack-index.json`，仅刷新 `p4-fleet-lod.ts` 中 `jr-east-e353` 段（L2356–2538） |
| Khronos `gltf-validator@2.0.0-dev.3.10`（5 个原包 GLB + 10 个 LOD GLB） | `0` | **`GLTF_TOTAL=15 GLTF_BAD=0`**：全部 15 个 `.glb` 均为 **`0 err / 0 warn / 0 hint`** |
| `npx vitest run`（`packages/rail-3d-assets`，`SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | `0` | **14 文件 / 421 用例全过、0 跳过**（`p4-fleet-spec` 53/53、`p4-fleet-glb` 91/91、`p4-fleet-lod` 153/153；原上游 `jr-east-e235-1000` 版本冲突已不存在） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | `0` | 1,688 文件 0 错 0 警，28/28 包 typecheck 全过 |
| `pnpm build` | `0` | 28/28 包构建全过（23.38s） |

---

## 5. 已知非阻断瑕疵与未验证项

- **未验证项**：浏览器实机加载、帧率、显存占用未运行验证；`5135M` 车内车端 LED 近景实拍及驾驶台实拍不可得，详见 `displays.json` `notPhotographed` 与 `spec.json` `estimated`。
- **审片保留的视觉细项（非阻断）**：正交平视（`12`/`13`/`15`）车顶檐口 `7.1°` 上斜坡清漆反射导致梓紫偏浅薰衣草紫，斜视与前视（`01`/`02`/`04`/`05`/`11`/`14`/`17`）颜色饱满准确；并排拼图第 2 行实车参考 `car12_kuha352.jpg` 为对齐 `02-quarter.png` 朝向做了水平翻转；空调罩端头略圆钝且缺车顶高压走线；各车车底箱体共用同一排布。

---

## 6. 大阪地铁 400 系（`osaka-metro-400`）

中央线 6 辆编组 `406-01`（`406-01` — `401-01` — `408-01` — `403-01` — `402-01` — `409-01`），标准轨 `1,435 mm`，**第三轨 750 V DC（无受电弓）**，全涂装双皮铝合金车体（`audit.steel: false`），4 号车 `408-01` 配 18 席左右反向 1+1 固定单人横排席。严禁并已核查无 Osaka Metro 螺旋「M」社章、2025 万博头标及任何商业广告。

- Status: `READY_FOR_MERGE`
- 分支：`gm/p4-d3-osaka-metro-400`（合并 `integration/phase-4-gemini` `a6b560a6`）
- 封包源提交 SHA（`builtFrom.commit`）：`071d60c114f27779330770f16595cf9ca74c45d2`
- 版本号：原包 `p4-fleet/osaka-metro-400` **`2026.12.27-1`**；分级包 `p4-fleet-lod/osaka-metro-400` **`2026.12.27-3`**（`sourceVersion: '2026.12.27-1'`；因 `tools/fleet-lod/build.ts` 禁止覆盖已完成目录，`-1`/`-2` 为合并集电靴贴花 UV 修复前草稿，终版清单指向 `-3`）
- 写区：`packages/rail-3d-assets/blender-src/p4-fleet/osaka-metro-400/**`、`packages/rail-3d-assets/src/manifests/p4-fleet-d3.ts`（在 `// new series go above` 上方纯追加 +390 行）、`packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（自动纯追加 +180 行）、`docs/dispatch/reports/p4-fleet-batch-3-d3.md`（纯追加本章节）

### 6.1 车型、文件与分级（LOD）映射

| 文件 | 编组代表车号 | 车位 | 车长 / 连结长 (m) | 门色 / 集电靴 | 原包 `near`（`2026.12.27-1`） | 中景 `mid`（`2026.12.27-3`） | 远景 `far`（`2026.12.27-3`） |
| --- | --- | --- | ---: | --- | --- | --- | --- |
| `lead.glb` | `406-01` | 6 | `18.2000 / 18.90` | 蓝-绿-绿-绿 / 有靴（`409-01` 旋转 180° 复用） | 185,666 tri / 2,547,668 B | 30,565 tri / 717,576 B | 14,533 tri / 233,576 B |
| `mid-shoe.glb` | `401-01` | 5 | `18.0000 / 18.70` | 蓝-绿-绿-蓝 / 有靴（代表 `401`/`403`） | 193,506 tri / 2,551,960 B | 30,485 tri / 522,888 B | 14,311 tri / 177,436 B |
| `cross.glb` | `408-01` | 4 | `18.0000 / 18.70` | 蓝-灰-灰-蓝 / 无靴（18 席 1+1 横排） | 191,570 tri / 2,087,960 B | 30,834 tri / 618,436 B | 14,204 tri / 171,704 B |
| `mid.glb` | `402-01` | 2 | `18.0000 / 18.70` | 蓝-绿-绿-蓝 / 无靴 | 188,362 tri / 1,739,536 B | 29,919 tri / 513,876 B | 13,989 tri / 169,384 B |

- 门彩带节点命名为 `om400_side_trim`，自动命中 `tools/fleet-lod/rules.ts` 的 `SKIN` 保护（未改 `rules.ts`）。
- 集电靴梁（含棕色绝缘梁、SF 接线盒、警示贴与靴头）直接合并进 `bogie_rear`/`bogie_front` 并确保父网格存在同名 UV 层，既随转向架过弯转向，又在 `far` LOD 下保持转向架子树与原包一致且 `mat_v3_decals` 无重复槽。

### 6.2 尺寸与实拍解算（未进 Git）

参考资料均存放于仓外 `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-osaka-metro-400\ref\`（Wikimedia Commons CC0/CC BY-SA 实拍、`naniwa-subway.net` 转向架照及日本铝业协会官方 PDF `al_20_02.pdf` 内嵌 `406-01` 正交侧视图 `img_89_81kb.jpg`，2400×534 px，比例尺 `124.34 px/m`）。

| 项目 | 公开值 | 实测 / 解算 | 依据 |
| --- | --- | --- | --- |
| 车体长（先头 / 中间） | `18.200 / 18.000 m` | `audit.py` 实测：`lead 18.1998 m`，`mid-shoe`/`cross`/`mid` `18.0000 m` | 日文维基 / `al_20_02.pdf` p.18 |
| 车体宽 / 地板高 / 车顶高 | `2.800 / 1.150 / 3.735 m` | `audit.py` 实测：`lead 2.8001 m`，其余 3 车 `2.7999 m`（`body.inset=0.0709` 抵消 `eaveSkin` 单侧 `+0.0014`） | 同上 |
| 轨距 / 轴距 / 轮径 | `1.435 m` / `null` / `null` | `WS-400`（`SS-191M/T`），轴距 `2.10 m`、轮径 `0.86 m`、`flange: 0.027`，中心 `lead [-6.23, +6.13]` / `mid ±6.15` | `al_20_02.pdf` p.18 缩放估算（±0.03 m） |
| 客门节距 / 门宽 / 彩带 | — | 节距 `4.41 m`、净开 `1.30 m`（门扇 `0.65 m`）、彩带 `1.43 m`；`lead` 门心 `[-6.715, -2.305, +2.105, +6.515]`，`mid` `[±6.615, ±2.205]` | `al_20_02.pdf` p.18（161 px / 124.34 px/m） |
| 屋肩斜坡彩带绕折 | — | 按 `cross.glb` 实测 `kit.inset(0.0709)` 后 `y=3.63` 处真实 `z=1.1156`（非未修正的 `1.058`）建 7 点外偏曲线包覆至 `z=0.846` | `cross.glb` 顶点实测 + `front_406-18f.jpg` |
| 侧窗 / 端窄窗 / 裙底 | — | 主窗 `1.40 × 0.76 m`（`y=2.12–2.88`），端窄窗 `0.44 × 0.76 m`（`±8.18 m`），裙底 `0.925 m`，设备围板 `[-4.32, 4.32]`（`y=0.45–0.925`） | `al_20_02.pdf` p.18 |
| 侧面 LED 点阵与比例 | `160 × 32` | FFT 点距 `9.33 × 9.32 px`；有效屏面 `0.80 × 0.16 m`（`5.000:1`，方点误差 `0.0%`）；前 LED `96 × 32`（`0.52 × 0.173 m`） | `led_side_402-07.jpg` / `mothji52` |
| 4 号车 1+1 独立横排 | 18 席 | 左（`-Z`）朝 `-X` コスモスクエア、右（`+Z`）朝 `+X` 長田；布面圆润靠背/坐垫、C 形暗色回旋扶手、细孔底座（`pedestal_vent.png`）、透明玻璃隔板（`alpha: 0.18`） | `al_20_02.pdf` p.25 / `inside_cross_408-07.jpg` |

### 6.3 涂装清漆与材质合规

- 全部 4 节车 `audit.steel: false`，GLB 与 LOD 中**零 `brushed`、零 `dull`**。
- 涂装清漆（直接读自打包后 GLB `KHR_materials_clearcoat`）：
  - `silver_body` `#b8bdc4` / `silver_roof` `#c4c8ce`：`clearcoat: 0.86`, `clearcoatRoughness: 0.08`
  - `door_green` `#009358` / `door_blue` `#1a46b8`：`clearcoat: 0.92`, `clearcoatRoughness: 0.06`
  - `door_grey` `#6e7378`：`clearcoat: 0.88`, `clearcoatRoughness: 0.07`
  - `mask_black` `#0c0e11`：`clearcoat: 0.96`, `clearcoatRoughness: 0.05`
  - `deflector_white` `#d6dade`：`clearcoat: 0.90`, `clearcoatRoughness: 0.06`
- `bezel_green` 发光八角绿框终版调为 `#00a832`（`roughness: 0.6`, `emission: 1.15`），避免 AgX 高发光去饱和泛白成薄荷绿。
- LOD 白名单信号材质：`lead.glb` 命中 **5** 个（`decals`、`head`、`tail`、`front_dest`、`side_led`）；`mid-shoe`/`cross`/`mid` 各命中 **2** 个（`decals`、`side_led`）。

### 6.4 方向幕（`displays.json`）

- `series` = `"osaka-metro-400"`（与目录名一致）。
- 唯一真实车次：平日 **普通 学研奈良登美ヶ丘ゆき**（本町 `C16` `12:09` 发 → 次站 堺筋本町 `C17` `12:10` → 终点 学研奈良登美ヶ丘 `C30`）；`train.number = null`。
- `frontDest`（`96 × 32`）与 `sideLed`（`160 × 32`）默认帧均为 `gakken-jp`，双门上 LCD（`lcd_left` / `lcd_right`）默认帧与本町→堺筋本町→学研奈良登美ヶ丘一致。
- 已入 `notPhotographed`：轮播顺序与停留秒数、门上左侧 LCD 韩语帧、专门实拍的 `学研奈良登美ヶ丘 / C30` 外显帧、驾驶室后隔墙与座椅实拍。

### 6.5 终版 40 samples 审片与三栏对照核对（全部 16 张 + 5 组拼图）

经多轮迭代（r2/r3 驳回重做八角前脸 → r4 定位屋肩 `inset` 埋没、灯舱外悬、导流翼悬空、绿框泛白、集电靴 LOD 报错 → r5 与终版微调），终版 16 张全尺寸 40-sample 审片图与 5 组并排拼图全数通过（`01`/`02`/`03`/`04`/`05`/`10` 及拼图经主会话亲眼复核，其余 10 张经只读 `flash` 子代理逐张核查通过）：

| 检查项 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 正面八角轮廓与翠绿框（`01`/`04`） | 圆角拱顶八角前脸，紧贴饱和翠绿光环 | 拱顶弧线、圆角八角、宽斜切面与翠绿光环（`#00a832`）高度一致，无黑沟、无万博头标 | 通过 |
| 四角灯舱与尾灯（`04`/`05`） | 45° 斜角内嵌椭圆/跑道槽：外 4+3 白 LED + 内 4 红/暗光学 | 跑道灯槽完全嵌合银色斜角无悬空；`04` 前亮 4+3 白灯，`05` 尾灯 4 红亮 / 7 白灭准确 | 通过 |
| 导流翼、车钩与角窗（`02`/`05`） | 白色导流翼贴合下部斜角，金属灰密着车钩，下部通透 | `deflector_white` 顶边嵌入斜角下沿无悬空/平阶；角窗贴合收锥；双软管与斜撑杆干净 | 通过（右翼外斜折痕较实拍略显方厚，非阻断） |
| 侧面彩带屋肩绕折与车号（`03`/`13`/`14`/`16`） | 绿/蓝/灰门带越过 45° 屋肩包覆至车顶边缘，无社章 | 全车门带沿实测 7 点曲线无缝包覆屋肩无漏银；4 号车灰门顶干净无绿边；紧凑车号清晰避开端窗 | 通过 |
| 车顶与第三轨集电靴（`06`/`07`/`14`） | 双组百叶空调，无受电弓，棕色绝缘集电靴梁与 SF 盒 | 双 3 风扇空调与低矮天线平贴无受电弓；并入 `bogie` 的棕梁、黄 `!` 盒、线管与靴头完好 | 通过（靴座无印 `TOSHIBA` 小字贴花，非阻断） |
| 驾驶室与客室（`08`/`09`/`10`） | 亮屏玻璃驾驶室；绿长椅与黑白格地板；4 号 1+1 横排 | 双 MFD 与右上 Toughpad 锐利正向；长椅/横排席、C 形扶手、细孔底座与透明隔板贴合实拍 | 通过 |
| 门扇滑动、LED 与编组（`11`/`12`/`15`） | 图标随门扇滑入；160×32 绿框 `C30`；紧凑连结 | D1/D4 图标随门滑移不叠柱；`12-side-led.png` 方点锐利；4 车间距均匀、零商标 | 通过 |

### 6.6 仓外产出与代表图路径

- 原始 GLB 包（4 节 + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet\osaka-metro-400\2026.12.27-1\`
- 分级 LOD 包（8 个 `.mid`/`.far.glb` + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\osaka-metro-400\2026.12.27-3\`
- 40 samples 全尺寸审片图目录（16 张）：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-osaka-metro-400\plates\`
- **强制 5 组实拍对比并排拼图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-osaka-metro-400\osaka-metro-400-side-by-side.jpg`
- 代表审片图（4 张）：
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-osaka-metro-400\plates\01-front.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-osaka-metro-400\plates\05-rear-lamps.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-osaka-metro-400\plates\10-saloon-cross.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-osaka-metro-400\plates\16-cross-door-detail.png`

### 6.7 验收命令与真实退出码

| 命令 | 退出码 | 结果摘要 |
| --- | ---: | --- |
| `common/build.py --series osaka-metro-400`（全部 4 节） | `0` | 4 节均写出（`071d60c1` 终版源码） |
| `common/audit.py --series osaka-metro-400`（全部 4 节） | `0` | `lead`：`2.8001 / 18.1998`；`mid-shoe`/`cross`/`mid`：`2.7999 / 18.0000`；门扫掠、净空、轮缘 `0.027` 与 `steel: false` 全过 |
| `common/pack.py --series osaka-metro-400 --version 2026.12.27-1 --commit 071d60c114f27779330770f16595cf9ca74c45d2` | `0` | 写入 `p4-fleet/osaka-metro-400/2026.12.27-1/` 并纯追加 `p4-fleet-d3.ts` |
| `node tools/fleet-lod/build.ts --series osaka-metro-400 --version 2026.12.27-3 --jobs 2` | `0` | 写入 `p4-fleet-lod/osaka-metro-400/2026.12.27-3/`（8 个 GLB）并纯追加 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（4 个原包 GLB + 8 个 LOD GLB） | `0` | `TOTAL_CHECKED 12 BAD 0`：全部 12 个 `.glb` 均为 **`0 err / 0 warn / 0 hint`**、零 `brushed`/`dull`、白名单信号材质 `lead` 5 / 其余 2 |
| `common/review.py --series osaka-metro-400 --samples 40 --scale 1`（16 张全量）+ `make_side_by_side.ps1` | `0` | GPU OptiX 1m40s 完工并自动释锁，输出 16 张终审图与 5 组拼图（1,115,974 B） |
| `npx vitest run`（`packages/rail-3d-assets`，`SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | `0` | **14/14 文件、441/441 用例通过、0 跳过**（`p4-fleet-spec` 58/58、`p4-fleet-glb` 97/97、`p4-fleet-lod` 162/162） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | `0` | 1,691 文件 0 错 0 警，28/28 包 typecheck 通过 |
| `pnpm build`（更新 manifest 后实跑） | `0` | 28/28 包构建通过 |

### 6.8 已知非阻断细项与未验证项

- **未验证项**：浏览器实机加载、帧率、显存占用未运行验证；`学研奈良登美ヶ丘 / C30` 外显实拍特写及驾驶室后隔墙实拍不可得，详见 `displays.json` `notPhotographed`。
- **非阻断细项**：`lead.glb` / `mid-shoe.glb` 因给 `bogie_rear`/`bogie_front` 创建同名 UV 层以承载集电靴 `HV` 贴花，体积较合并前增加约 0.65 MB（仍在 2.55 MB 合理范围，远低于 `e353` 3.14 MB）；`05-rear-lamps.png` 右侧白色导流翼上斜折角略厚；集电靴座未印 `TOSHIBA` 小字贴花；仓外遗留草稿目录 `p4-fleet-lod\osaka-metro-400\2026.12.27-1` 与 `2026.12.27-2` 未引用（清单指向终版 `2026.12.27-3`）。

---

## 7. 东京地铁丸之内线 2000 系（`tokyo-metro-2000`）

丸之内线 6 辆编组 `2101F`（`2001` — `2201` — `2301` — `2401` — `2501` — `2101`，5M1T），标准轨 `1,435 mm`，**第三轨 600 V DC 集电靴（无受电弓）**，整车高光鲜红（Glowing Scarlet）清漆涂装（`audit.steel: false`），顶部白色双交叉正弦波（sine-wave）装饰带，车端标志性圆形侧窗，流线圆润曲面车头（`common/section_loft.py`）。严禁并已核查全车无东京地铁心形「M」标或任何商业广告。

- Status: `READY_FOR_MERGE`
- 分支：`gm/p4-d3-metro-2000`（起点 `b67a34a8`，M1 提交 `455f0bf5`，合并 `integration/phase-4-gemini` `f21b1a23` 于 `ad2aa452`）
- 封包源提交 SHA（`builtFrom.commit`）：`8b980bef7ff393e5d7cd21740bb4094a05048abd`
- 版本号：原包 `p4-fleet/tokyo-metro-2000` **`2026.12.29-1`**；分级包 `p4-fleet-lod/tokyo-metro-2000` **`2026.12.29-1`**（`sourceVersion: '2026.12.29-1'`）
- 写区：`packages/rail-3d-assets/blender-src/p4-fleet/metro-2000/**`、`packages/rail-3d-assets/src/manifests/p4-fleet-d3.ts`（纯追加 +372 行）、`packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（纯追加 +174 行）、`docs/dispatch/reports/p4-fleet-batch-3-d3.md`（纯追加本章节）

### 7.1 车型、文件与分级（LOD）映射

| 文件 | 编组代表车号 | 车位 | 车长 / 连结长 (m) | 动/拖与集电靴 | 原包 `near`（`2026.12.29-1`） | 中景 `mid`（`2026.12.29-1`） | 远景 `far`（`2026.12.29-1`） | 原包 SHA256 前 12 位 |
| --- | --- | ---: | ---: | --- | ---: | ---: | ---: | --- |
| `lead.glb` | `2001` | 1 | `17.5900 / 18.00` | CM1（动力 + 集电靴） | 231,762 tri / 2,660,360 B / 53 nodes | 33,367 tri / 805,004 B | 17,294 tri / 225,672 B | `f9817a2c70d9` |
| `mid-t.glb` | `2201` | 2 | `17.5000 / 18.00` | T（拖车，无电机/集电靴，独立 SIV/CP 车底排布） | 169,994 tri / 1,666,420 B / 40 nodes | 25,927 tri / 596,688 B | 12,728 tri / 130,712 B | `494564b3ec9f` |
| `mid.glb` | `2301` | 3 | `17.5000 / 18.00` | M（动力 + 集电靴，代表 `2301`/`2401`/`2501`） | 180,538 tri / 2,462,184 B / 40 nodes | 28,441 tri / 616,188 B | 13,873 tri / 144,540 B | `0910465b47e3` |
| `lead-rear.glb` | `2101` | 6 | `17.5900 / 18.00` | CM2（动力 + 集电靴，按模板 `+X` 朝向，编组旋转 180°） | 231,762 tri / 2,660,356 B / 53 nodes | 33,367 tri / 804,992 B | 17,294 tri / 225,668 B | `bc617a6303a8` |

- 侧身顶部白色正弦波装饰带节点命名为 `metro2000_side_trim`，自动命中 `tools/fleet-lod/rules.ts` 的 `\w+_side_trim` 保护（未改 `rules.ts`）。
- 第三轨 600 V DC 集电靴（绝缘梁、接线盒、警示贴与靴头）合并进 `bogie_front`/`bogie_rear` 并保证同名 UV 层，过弯随转向架偏转且在 `far` LOD 下保持完整。

### 7.2 尺寸与实拍解算（未进 Git）

参考实拍存放于仓外 `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-2000\refs\`（仅作观测，不入库）。

| 项目 | 公开值 | 实测 / 解算 | 依据 |
| --- | --- | --- | --- |
| 车体长（先头 / 中间） | `17.590 / 17.500 m` | `audit.py` 实测：`lead`/`lead-rear 17.5900 m`、`mid-t`/`mid 17.5000 m`（连结长 `18.00 m`） | 日本车辆官方页 `trta2000.htm` / 日文维基 |
| 车体宽 / 车顶高 / 地板高 | `2.780 / 3.480 / 1.065 m` | `audit.py` 实测：`lead`/`lead-rear 2.7799 m`、`mid-t`/`mid 2.7801 m` | 同上 |
| 轨距 / 轴距 / 轮径 | `1.435 / 2.000 / 0.860 m` | 转向架 `SC108` 单连杆导向转向架，`flange: 0.027`，中心 `lead [-5.90, +5.80]` / `mid ±5.90`（±0.08 m 估算） | 同上 + `coocan_METRO-2517.jpg` |
| 客门（3 门） / 主窗 / 端头圆窗 | — | 门宽 `1.30 m`（双扇 `0.65 m`）、高 `1.80 m`（`y=1.055–2.855 m`）；双联大窗 `2.30/2.16 × 0.94 m`；车端圆窗外径 `0.92 m`（银框）、玻璃净径 `0.84 m`、圆心 `y=2.26 m` | `coocan_METRO-2517.jpg`、`round_window.jpg` |
| 顶部双交叉正弦波白带 | — | 带宽 `0.24 m`（`y=2.88–3.12 m`），波长 `~0.56 m`、峰峰值 `~0.11 m`，先头斜落带斜率 `dx/dy=-0.36` | `quarter_2134.jpg`、`coocan_METRO-2017.jpg` |
| 前脸弧面与花生双头灯 / 尾灯 | — | 微笑弧形黑面罩（`y=1.504–3.404 m`）、4 块式风挡；花生灯框按 `resp_lamp_1348370.jpg` 实测（上瓣 `218–256 px` > 下瓣 `190–214 px`）采用**大外上主灯**（10 瓣 Koito LED 花环，`r=0.105 m`）+ **小内下辅灯**（`r=0.076 m`）；上部双圆红尾灯（`z=±0.735, y=3.195, r=0.068 m`） | `resp_front_1348367.jpg`（`105.76 px/m`）、`resp_lamp_1348370.jpg`、`front_2102` |
| 前/侧 LED 点阵与比例 | `32×32` / `128×32` | 前运行号 `32×32`（`49`）、前方向幕 `128×32`（`4.000:1`）、侧方向幕 `128×32`（有效面 `0.64×0.16 m = 4.000:1`，外框 `0.68×0.185 m`，方点误差 `0.0%`） | `mothji52`、`led-front-ikebukuro`、`led-side-ogikubo` |

### 7.3 涂装采样与清漆合规

- 全部 4 节车显式写入 `audit.steel: false`，GLB 与 LOD 中**零 `brushed`、零 `dull`**。
- Glowing Scarlet 鲜红车身经 5 张日光实拍采样（`quarter_2134 #df2530`、`quarter_2026 #d72025`、`quarter_2025 #cd1422`、`round_window #b42227`、`tail_2109 #db1a1f`，中位数 `#d72025`），终版定值：
  - `scarlet`：`#d41e26`（`paint: true`, `metallic: 0.10`, `roughness: 0.24`, `clearcoat: 0.96`, `clearcoatRoughness: 0.05`）
  - `scarlet_groove`（前保险杠三道凹槽）：`#680d12`（`paint: true`, `clearcoat: 0.88`, `clearcoatRoughness: 0.07`）
  - `band_white` / `sine_band`：`#f0f2f4` / `#ffffff`（`paint: true`, `clearcoat: 0.90`, `clearcoatRoughness: 0.06`）
  - `mask_black`：`#0b0e13`（`paint: true`, `clearcoat: 0.98`, `clearcoatRoughness: 0.05`）

### 7.4 方向幕（`displays.json`）

- `series` = `"metro-2000"`（与目录名一致）；`spec.json` `series` = `"tokyo-metro-2000"`（与封包 ID 一致）。
- 唯一真实车次：平日 **丸之内线 各駅停車 池袋行（`M25`）**，东高圆寺（`M04`）`10:16` 发 → 次站 新中野（`M05`）；因东京地铁官网时刻表页对自动抓取返回 HTTP 403，采信第三方 Yahoo! Transit 平日时刻表并已在 `displays.json` `train.note` 与 `notPhotographed` 明注。运行号 `49` 取自 2019-02-24 Commons 实拍。
- 车内门上三联 16:9 LCD：`saloon_lcd_center`（日文线路图与 `池袋 ゆき`）与 `saloon_lcd_right`（英文线路与 `For Ikebukuro`）内容与 `train` 一致，左屏为无商业广告的中性线路/乘车提示。

### 7.5 终审 40 samples 5 组并排对照与回归板核对（全部 13 张）

全部 13 张 40-sample 审片图（`01-front`–`13-lead-rear-front`）于 GPU 渲染完成（246.1s，已按协议原子取放 `.blender-render.lock`）。5 组左实右模并排图 `metro-2000-side-by-side.jpg`（`2000×3190`）已获 Gemini 临时主控逐行目视复核通过，本会话亦亲自检视 `metro-2000-side-by-side.jpg` 与 6 联回归拼板 `plates-contact.jpg`（注：该批审片图由几何与材质完全一致的打包前 `m2-glb` 渲染；随后仅对 `displays.json` 文字元数据/分框作 `p4-fleet-spec.test.ts` 对齐并重出终版 GLB 封包，视觉画面不变，按主控收尾指示未重复渲染审片图）：

| 对照项 | 实拍 | 模型（40 spp） | 结论 |
| --- | --- | --- | --- |
| 1. 正面（`resp_front_1348367.jpg` vs `01-front.png`） | 圆润鲜红曲面车头、微笑黑面罩、4 块风挡、上行 `49` + `M25 池袋`、保险杠 3 凹槽、零社徽 | 鲜红高光清漆饱满、微笑黑面罩弧度与风挡分格吻合、双花生头灯亮白、3 凹槽与下黑裙/密着车钩干净、零心形「M」标 | 通过 |
| 2. 四分之三（`quarter_2134.jpg` vs `02-quarter.png`） | 3 车连挂鲜红涂装、顶部正弦波白带与先头斜落白带、第三轨集电靴 | 3 车编组（`lead` + `mid-t` + `mid`）姿态连贯，斜落白带、正弦波白带与标准轨转向架/集电靴清晰 | 通过 |
| 3. 正侧面与端头圆窗（`coocan_METRO-2517` + `round_window` vs `03-lead-side` + `07-round-window`） | 3 门分布、双联大方窗、车端银框圆窗（内见圆形黑吊环与长椅）、顶白波带 | 3 门节距、大方窗比例准确；端头圆窗外银框、顶部残障/婴儿车贴与室内圆形黑吊环透视自然 | 通过 |
| 4. 花生头灯与红尾灯（`resp_lamp_1348370` + `front_2102` vs `05-lamp-detail` + `06-rear-lamps`） | 外上大圆 10 瓣花形主灯 + 内下小圆辅灯；尾灯态上部双圆红亮、下头灯灭 | 大外上 10 瓣 Koito LED 花环 + 小内下辅灯方向与银框饱满准确；`06-rear-lamps` 上部双圆红尾灯清晰点亮、下头灯全灭 | 通过 |
| 5. 客室（`inside_2118.jpg` vs `10-saloon.png`） | 粉红地板与墙面、红黑渐变长椅、弧形点状玻璃袖隔板、圆形黑吊环、门上三联屏 | 粉红地板/墙、红黑渐变长椅、优先席橙端、玻璃隔板、圆形黑吊环与三联屏完整还原、无商业广告 | 通过 |
| 其余回归板（`plates-contact.jpg`：`04`/`08`/`09`/`11`/`12`/`13`） | 中间车 `mid` / 拖车 `mid-t`、无弓车顶双空调、车底集电靴、橄榄灰驾驶台双屏、尾端先头 `2101` | 6 联拼板均已检视：无破面、无浮件、无穿模、无受电弓、车底与集电靴清晰、驾驶台双屏正向锐利 | 通过 |

### 7.6 仓外产物与证据路径（只增不改）

- 原车包（4 节 + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet\tokyo-metro-2000\2026.12.29-1\`
- 分级 LOD 包（8 件 `.mid`/`.far.glb` + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\tokyo-metro-2000\2026.12.29-1\`
- **最终 5 组左实右模并排图**（`2000×3190`）：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-2000\metro-2000-side-by-side.jpg`
- 6 联回归拼板（`1920×1680`）：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-2000\plates-contact.jpg`
- M1 首轮定形四联并排图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-2000\metro-2000-m1-sbs.jpg`
- 40 samples 全量 13 张目录：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-2000\plates\`
- 代表审片图（4 张）：
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-2000\plates\01-front.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-2000\plates\02-quarter.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-2000\plates\06-rear-lamps.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-2000\plates\10-saloon.png`

### 7.7 验收命令、真实退出码与跳过数

| 命令 | 退出码 | 跳过数 | 结果摘要 |
| --- | ---: | ---: | --- |
| `pwsh -NoProfile -File metro-2000/art.ps1 -OutputDir ...\m2-art` | `0` | `0` | 生成全套贴图（含 `displays.json` 终版默认帧） |
| `common/build.py --series metro-2000`（全部 4 节，源码 `8b980bef`） | `0` | `0` | `lead`、`mid-t`、`mid`、`lead-rear` 4/4 导出成功 |
| `common/audit.py --series metro-2000`（全部 4 节） | `0` | `0` | `lead`/`lead-rear 2.7799 / 17.5900`（53 meshes）；`mid-t`/`mid 2.7801 / 17.5000`（40 meshes）；12 门扫掠、通道净空、玻璃射线、轮缘 `0.027`、`steel: false` 全过 |
| `common/pack.py --series metro-2000 --version 2026.12.29-1 --commit 8b980bef7ff393e5d7cd21740bb4094a05048abd --manifest ...\p4-fleet-d3.ts` + `biome check --write` | `0` | `0` | 写出 `p4-fleet/tokyo-metro-2000/2026.12.29-1/` 并纯追加 `p4-fleet-d3.ts`（+372 行） |
| `node tools/fleet-lod/build.ts --series tokyo-metro-2000 --version 2026.12.29-1 --packs E:\Workteree\SENKIRO-packs --jobs 2` + `biome check --write` | `0` | `0` | 生成 8 件 `.mid`/`.far.glb` + `pack-index.json`，纯追加 `p4-fleet-lod.ts`（+174 行） |
| `node tools/fleet-lod/build.ts --series tokyo-metro-2000 --version 2026.12.29-1 --packs E:\Workteree\SENKIRO-packs --jobs 2 --check` | `0` | `0` | **4/4 车 `SAME`**，二进制完全一致 |
| Khronos `gltf-validator@2.0.0-dev.3.10`（4 件原包 + 8 件 LOD） | `0` | `0` | **`TOTAL=12 BAD=0`**：全部 12 件 `.glb` 均为 **`0 err / 0 warn / 0 hint`** |
| `common/review.py --series metro-2000 --samples 40 --scale 1`（全部 13 张）+ `make_m2_sbs.ps1` | `0` | `0` | GPU 246.1s 完工并立刻释锁，输出 13 张终审图、5 组并排图与 6 联拼板 |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs npx vitest run --maxWorkers=2`（`packages/rail-3d-assets`） | `0` | **`0`** | **14/14 文件、539/539 用例通过、0 跳过**（`p4-fleet-spec` 78/78、`p4-fleet-glb` 138/138、`p4-fleet-lod` 199/199） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | `0` | `0` | 1,798 文件 0 错 0 警，28/28 包 typecheck 通过 |
| `pnpm build` | `0` | `0` | 28/28 包构建通过（16.728s） |

### 7.8 未核实 / 未运行项与跨线引用清单（供总控转 Codex）

- **未核实 / 未运行**：真实浏览器加载、帧率、显存占用与 e2e 回归**未运行**（未触碰 `apps/web`）；东京地铁官网时刻表页 HTTP 403、侧显 `M25 池袋` 与门上三联屏东高圆寺段实拍未取得（详见 `displays.json` `notPhotographed`）。
- **仓内其他引用 `tokyo-metro-2000` 的文件（超出本单写区，未改动，交总控转 Codex 接线）**：
  - `packages/rolling-stock/src/catalog.ts`（L2481 `sk:vehicle:jp:tokyo-metro-2000` 目录项）
  - `packages/rolling-stock/src/seat-layout/data/tokyo-metro-2000.ts`（L127 席位图数据，6 车 `[36, 44, 44, 44, 44, 36]`）
  - `packages/rolling-stock/src/seat-layout/index.ts`（L43 导出）
  - `packages/rolling-stock/tests/seat-layout-data.test.ts`（L527 单测）
  - `apps/web/src/features/vehicles/fleet-models.ts` / `fleet-estimates.ts`（后续前端接线由 Codex 统一处理）

## 8. JR 北海道 733 系 3000 番台「快速エアポート」（`jr-hokkaido-733-3000`）

千岁线・函馆本线快速「快速エアポート」6 辆编组 `B-3110 + B-3210`（1 号车 `クハ733-3110` — 2 号车 `モハ733-3110` — 3 号车 `サハ733-3110` — 4 号车 `サハ733-3210` u-seat 指定席 — 5 号车 `モハ733-3210` — 6 号车 `クハ733-3210`），窄轨 `1,067 mm`，20 kV 50 Hz 交流电化（`mid` 配寒地单臂受电弓与车顶特高压瓷碍子/避雷器/VCB/高压走线），无清漆拉丝不锈钢车体（`brushed`/`dull` 裸钢，`audit.steel` 保持默认 `true`）+ 涂装金属银/萌黄绿/亮黑高驾驶台前脸（`paint: true`, `clearcoat 0.86–0.92`）。**按 `HANDOFF.md` §2 与 `fleet-d-gaps.md` 诚实不建驾驶室内部（风挡与侧窗后仅设不透空深色背板），严禁且零 JR 北海道徽标、u-seat 商业商标字徽或商业广告。**

- Status: `READY_FOR_MERGE`
- 分支：`gm/p4-d3-733-3000`（干净起点 `51468e93`，M1 提交 `caf258bc` 经主控复核放行，合并 `integration/phase-4-gemini` `421e6f04`）
- 封包源提交 SHA（`builtFrom.commit`）：`a43d80bb39057a46164b336f442251231a7a3c1e`
- 版本号：原包 `p4-fleet/jr-hokkaido-733-3000` **`2026.12.29-1`**；分级包 `p4-fleet-lod/jr-hokkaido-733-3000` **`2026.12.29-1`**（`sourceVersion: '2026.12.29-1'`，`--check` 5/5 `SAME`）
- 写区：`packages/rail-3d-assets/blender-src/p4-fleet/733-3000/**`、`packages/rail-3d-assets/src/manifests/p4-fleet-d3.ts`（仅追加 `jr-hokkaido-733-3000` 段）、`packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅追加 `jr-hokkaido-733-3000` 段）、`docs/dispatch/reports/p4-fleet-batch-3-d3.md`（纯追加本章节）

### 8.1 车型、文件与分级（LOD）映射（`2026.12.29-1` / LOD `2026.12.29-1`）

| 文件 | 编组代表车号 | 车位 | 车长 / 连结长 (m) | 原包 `near`（`2026.12.29-1`） | 中景 `mid`（`2026.12.29-1`） | 远景 `far`（`2026.12.29-1`） | 原包 SHA256 前 12 位 | 关键特征 |
| --- | --- | ---: | ---: | ---: | ---: | ---: | --- | --- |
| `lead.glb` | `クハ733-3110` | 1 | `21.2000 / 21.67` | 258,538 tri / 18,904,420 B / 32 nodes | 38,143 tri / 1,152,208 B | 16,458 tri / 240,808 B | `ad648f71cf5f` | 新千岁机场端先导车（`B-3110`），涂装银/绿/黑高驾驶台前脸、银色贯通幌框、高位绿带阶梯包角、寒地 V 型排障器、车尾左侧厕所盲窗、无驾驶室内部 |
| `mid.glb` | `モハ733-3110` | 2（兼代表 5 号车 `モハ733-3210`） | `20.8000 / 21.30` | 279,848 tri / 18,896,340 B / 28 nodes | 42,422 tri / 984,820 B | 18,333 tri / 194,964 B | `cdf5095b28d5` | 交流动力车（带电机 `N-DT733` 转向架），20 kV 单臂受电弓（接触高 `5.05 m`）+ 特高压瓷碍子/VCB/避雷器/红高压母线 + `N-AU733` 穹顶空调 |
| `mid-trailer.glb` | `サハ733-3110` | 3 | `20.8000 / 21.30` | 246,586 tri / 18,562,940 B / 27 nodes | 31,291 tri / 932,124 B | 12,071 tri / 154,384 B | `3b49003a28f5` | 普通拖车（无弓、无电机），居中 `N-AU733` 空调，车尾右侧无障碍大厕所盲墙，普通绿长椅+橙色优先席 |
| `useat.glb` | `サハ733-3210` | 4 | `20.8000 / 21.30` | 458,086 tri / 22,788,912 B / 33 nodes | 36,909 tri / 982,076 B | 13,457 tri / 161,864 B | `c006e40eb504` | **4 号车 u-seat 指定席**：钴蓝 `#1d499e` + 绯红 `#c82634` 腰带、端门旁通高钴蓝立柱、3 号车端车掌门+绿带过渡、3 扇裸不锈钢单开门配钴蓝门内面、实拍多窗节奏（`0.62 m + 1.32 m × 2`）、`saloon_useat.py` 11 排 43 席 2+2 蓝红回转躺椅+白色头枕巾+行李置场、零 u-seat 商标 |
| `lead-rear.glb` | `クハ733-3210` | 6 | `21.2000 / 21.67` | 260,324 tri / 18,928,492 B / 32 nodes | 38,592 tri / 1,154,024 B | 16,830 tri / 242,392 B | `c9aa84c2c385` | 札幌・小樽端先导车（`B-3210`），无厕所（后端两侧全开端窗+轮椅空间），无驾驶室内部 |

### 8.2 尺寸、实拍解算与材质合规（未进 Git）

11 张实拍参考照片均存放于仓外 `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-733-3000\refs\`（Wikimedia Commons CC0 / CC BY / CC BY-SA 实拍，仅作观测，不入库）。

| 项目 | 公开值 | 实测 / 解算 | 依据 |
| --- | --- | --- | --- |
| 车体长（先头 / 中间） | `21.200 / 20.800 m` | `audit.py` 实测：`lead`/`lead-rear` `21.2000 m`，`mid`/`mid-trailer`/`useat` `20.8000 m` | 日文维基 / `jr-hokkaido-733-3000.ts` |
| 车体宽 / 地板高 / 空调顶高 | `2.892 / 1.050 / 4.045 m` | `audit.py` 实测：`lead`/`lead-rear` `2.8921 m`，其余 3 车 `2.8920 m`；`N-AU733` 顶高 `4.045 m` | 同上 |
| 轨距 / 轮径 / 转向架中心距与轴距 | `1.067 m` / `0.810 m` / 未公开 | `N-DT733` 轴梁式转向架，轮径 `0.810 m`，中心距 `±7.10 m`、轴距 `2.10 m`（照片估算） | `side_b102.jpg`、`bogie_ndt733.jpg` |
| 客用单开门 / 固定侧窗 | `1.150 × 1.870 m` / `1.990 × 0.935 m × 2` | 每侧 3 扇单开门向 `-X` 滑动（`slide = [-1, -1, -1]`），门扇扫掠与全部窗框净空通过 `audit.py`；普通车双窗间为裸不锈钢柱 | 日文维基 / `side_b102.jpg` / `qtr_b3109.jpg` |
| 4 号车 u-seat 外观实拍核实 | 3 门不锈钢车体（`サハ733-3200`） | 实拍 `JRH-Saha733-3201.jpg` 与 `JRH_733-3000_u-seat_car_20150105.JPG` 证实 733-3000 u-seat 为 3 扇裸不锈钢门 + 端门旁通高钴蓝立柱 + 蓝红腰带 + 蓝色门内壁 + 车掌门，与 721 系全蓝外门不同；已如实按 733-3000 实拍建模并记录于 `estimated` | `useat_ext.jpg`、`useat_3201.jpg` |
| 侧面 LED 点阵与比例 | `128 × 48` | `led_side_jp.jpg` 红底区（`516×501 px`）FFT 点距 ~`10.4 px` → 48 行 × 128 列方阵；有效屏 `0.64 × 0.24 m`（`2.667:1`，方点误差 `0.0%`）；前 LED `96 × 32`（`0.62 × 0.20 m`） | `led_side_jp.jpg`、`led_side_en.jpg`、`front_3110.jpg` |
| 裸不锈钢与前脸涂装清漆 | 不锈钢无清漆 + 前脸涂装清漆 | 全部 5 车 `audit.steel` 保持默认 `true`（`brushed`/`dull` 2048 px 法线/粗糙度贴图且无 `clearcoat`）；前脸 `front_silver` `#b0b6bc` / `front_green` `#6ec038` / `front_black` `#15191d` / `front_skirt` `#6b727a` 均设 `paint: true`, `clearcoat 0.86–0.92`, `clearcoatRoughness 0.06–0.08`；车侧绿/蓝/红色带为无清漆贴膜 | `p4-fleet-glb.test.ts` `checkLacquer` 全过 |

### 8.3 方向幕（`displays.json`）

- `series` = `"733-3000"`（与目录名一致）；唯一真实车次：**快速エアポート 40 号（`3840M`，札幌 `09:00` → 新千歳空港 `09:37`，次站 新札幌）**，默认帧共享字段 `14` 项（> 10）。
- `frontType`（`96 × 32` 红底白字种别幕 `快速エアポート / Rapid Airport`）、`sideLed`（`128 × 48` 红底种别 + 白底飞机图标 + `新千歳空港` / 英文轮播帧）、`saloonLed`（`160 × 16` 门上交错三色 LED，已如实入 `notPhotographed`）。

### 8.4 终审 40 samples 15 张审片与 5 组并排对照

全部 15 张 40-sample 审片图（GPU OptiX 1m13s，原子锁 `.blender-render.lock` 渲完即释）经本会话亲自 `read_file` 高清检视 5 组左实右模并排图（`733-3000-side-by-side.jpg`）及全部其余 10 张回归拼板（`plates-contact.jpg`）：

| 对照项 | 实拍 | 模型（`2026.12.29-1`） | 结论 |
| --- | --- | --- | --- |
| 1. 正面（`front_3110.jpg` vs `01-front.png`） | 涂装金属银前脸、银色贯通幌框、高位萌黄绿带、黑风挡罩、双排头尾灯与寒地 V 排障器 | 比例、银色贯通框、阶梯绿带、`B-3110` 编组号与不透空无驾驶室背板一致，零 JR 标 | 通过 |
| 2. 四分之三（`qtr_b3109.jpg` vs `02-quarter.png`） | 前脸绿带包角停于纯银乘务员门前，门后转低位绿带，2 号车交流受电弓 | 涂装过渡、裸不锈钢侧壁、20 kV 受电弓与瓷碍子高度还原 | 通过 |
| 3. 正侧面（`side_b102.jpg` vs `03-side.png`） | 3 扇单开裸不锈钢门、双联窗间裸不锈钢柱、防雪车底护板、`N-DT733` 转向架 | 全车门窗节奏、防雪护板、转向架与车侧 LED 均准确 | 通过 |
| 4. 4 号车 u-seat 外观（`useat_ext.jpg` vs `11-useat-ext.png` / `12-useat-side.png`） | 钴蓝+绯红腰带、通高蓝立柱、车掌门+绿带、窄+宽+宽多窗、不锈钢门 | 色带、蓝立柱、车掌门、窄/宽窗节奏、蓝门内面与通用 `4`/`指定席` 标高度一致，零 u-seat 商标 | 通过 |
| 5. 客室对照（`interior_ord.jpg` vs `10-saloon-ord.png` & `13-useat-saloon.png`） | 普通车青绿长椅+橙色优先席；u-seat 2+2 蓝红回转躺椅+行李架 | 普通车长椅/优先席/吊环与 u-seat 11 排 43 席 2+2 躺椅/白头枕巾/蓝端壁/行李架均干净无穿模 | 通过 |
| 其余回归板（`04`–`09`、`14`、`15`、`frames.png`） | 上下灯组切换、车顶特高压、转向架、128×48 LED、单开门滑动、4 车编组、`B-3210` | 全部 10 张零破面、零浮件、零坏法线；`05-lamps-rear` 额头红尾灯清晰且前照全灭 | 通过 |

### 8.5 仓外产出与证据路径

- 原始 GLB 包（5 车 + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-hokkaido-733-3000\2026.12.29-1\`
- 分级 LOD 包（10 件 `.mid`/`.far.glb` + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-hokkaido-733-3000\2026.12.29-1\`
- **终审 5 组左实右模并排图**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-733-3000\733-3000-side-by-side.jpg`
- 其余 10 张回归拼板与 M1 过程并排图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-733-3000\{plates-contact.jpg,733-3000-m1-sbs.jpg}`
- 40 samples 全量 15 张目录：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-733-3000\plates\`
- 代表审片图（4 张）：
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-733-3000\plates\01-front.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-733-3000\plates\02-quarter.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-733-3000\plates\11-useat-ext.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-733-3000\plates\13-useat-saloon.png`

### 8.6 验收命令、真实退出码与跳过数

| 命令 | 退出码 | 跳过数 | 结果摘要 |
| --- | ---: | ---: | --- |
| `pwsh -NoProfile -File 733-3000/art.ps1 -OutputDir ...\art -FrameSheet` | `0` | `0` | 生成全套贴图、`frames.png`、u-seat 织物/地毯与零商标贴花 |
| `common/build.py --series 733-3000`（全部 5 节，源提交 `a43d80bb`） | `0` | `0` | 5/5 车导出成功（`lead`/`mid`/`mid-trailer`/`useat`/`lead-rear`） |
| `common/audit.py --series 733-3000`（全部 5 节） | `0` | `0` | `lead`/`lead-rear`: `2.8921 / 21.2000`（32 meshes）；`mid`/`mid-trailer`/`useat`: `2.8920 / 20.8000`（28/27/33 meshes）；门扫掠、通道净空、玻璃射线、裸不锈钢检查全过 |
| `common/pack.py --series 733-3000 --version 2026.12.29-1 --commit a43d80bb39057a46164b336f442251231a7a3c1e --manifest ...\p4-fleet-d3.ts` | `0` | `0` | 写出 `p4-fleet/jr-hokkaido-733-3000/2026.12.29-1/` 并仅追加 `p4-fleet-d3.ts` |
| `node tools/fleet-lod/build.ts --series jr-hokkaido-733-3000 --version 2026.12.29-1 --packs E:\Workteree\SENKIRO-packs --jobs 2` | `0` | `0` | 生成 10 件 `.mid`/`.far.glb` + `pack-index.json` 并仅追加 `p4-fleet-lod.ts` |
| `node tools/fleet-lod/build.ts --series jr-hokkaido-733-3000 --version 2026.12.29-1 --packs E:\Workteree\SENKIRO-packs --jobs 2 --check` | `0` | `0` | **5/5 车 `SAME`**，确定性校验一致 |
| Khronos `gltf-validator@2.0.0-dev.3.10`（5 原包 + 10 LOD） | `0`（原包 5/5 + 远景 5/5） | `0` | **原包 5/5 与远景 `far` 5/5 全部 `0 err / 0 warn / 0 hint`**；中景 `mid` 5/5 均为 `0 err`（9–10 条 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` warning，系共享 `tools/fleet-lod` 对不锈钢 `mid` LOD 保留 `normalTexture` 但省去 `TANGENT` 属性所致，与参考不锈钢车 `jr-east-e233-0/lead.mid.glb` 21 条同类 warning 一致，未改分级工具） |
| `common/review.py --series 733-3000 --samples 40 --scale 1`（15 张）+ `make_m2_sbs.ps1` | `0` | `0` | GPU OptiX 1m13s 完工并立即释锁，输出 15 张、5 组并排图与回归拼板 |
| `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs npx vitest run --maxWorkers=2`（`packages/rail-3d-assets`） | `0` | **`0`** | **14/14 文件、542/542 用例全过、0 跳过**（`p4-fleet-spec` 78、`p4-fleet-glb` 139、`p4-fleet-lod` 201） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | `0` | `0` | 1,801 文件 0 错 0 警，28/28 包 typecheck 通过（24.997s） |

### 8.7 未核实 / 未运行项

- **未运行**：真实浏览器加载、帧率、显存占用、e2e 回归及 `pnpm build` 未运行（未触碰 `apps/web` 与 `fleet-estimates.ts`）。
- **未核实**：驾驶室内部缺实拍故按规范留空不建；u-seat 客室 2+2 座椅细节与门上三色 LED 缺近景特写实拍，已如实记入 `spec.json` `estimated` 与 `displays.json` `notPhotographed`；最终视觉验收仍待主控复核。
