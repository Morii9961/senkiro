# Dispatch Report — P4-S5-D1（JR 西日本 323 系探路车）

- **Status**: `READY_FOR_MERGE`（精修终版 `2026.12.27-5`，5 项 P0/P1 打回缺陷全部清零）
- **Branch**: `gm/p4-d1-323`
- **Source Commit (packed `builtFrom.commit`)**: `7bbb80d0070a8c03293a73f909a2ad335e511408`（前序：`b6731d72` / `831de55c`）
- **Pack Version**: `2026.12.27-5`（不可变新版本；旧版 `-1/-2/-3/-4` 全部保留未动）
- **5-Pair Side-by-Side Gate**: `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323-rework\323-side-by-side.jpg`（2276×3112）
- **Model Used**: Gemini

## 1. Owned Paths Check

改动全部在派单写区及主控显式授权范围内：

- `packages/rail-3d-assets/blender-src/p4-fleet/323/**`
- `packages/rail-3d-assets/src/manifests/p4-fleet-d1.ts`（导出 `p4FleetD1`）
- `packages/rail-3d-assets/src/manifests/p4-fleet.ts`（仅添加 `import { p4FleetD1 } from './p4-fleet-d1.ts';` 与 `...p4FleetD1,` 两行，不改已有车型段）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（按主控 2026-12-27 唤醒指示运行 `tools/fleet-lod/build.ts --series jr-west-323 --version 2026.12.27-1` 刷新本车段落）
- `docs/dispatch/reports/p4-fleet-batch-3-d1.md`（本报告）
- **未改动**：`common/` 已有文件、`v3-*`、`tests/p4-fleet-{spec,glb,lod}.test.ts`、`pnpm-lock.yaml`、根目录配置。
- **未入库**：无 `.glb` / `.png` / `.jpg` 或参考照片进入 Git。

## 2. JR 西日本 323 系（大阪环状线，LS21 编成，8 辆）

### 2.1 交付的 GLB 与 LOD 包

- 原车包目录：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-west-323\2026.12.27-1\`（附 `pack-index.json`）
- LOD 包目录：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-west-323\2026.12.27-1\`（附 `pack-index.json`）
- 审片图目录：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323\plates\`（28 张，40 采样；跨日后目录由 `2026-12-26` 顺延至 `2026-12-27`）
- 贴图与图板：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323\{tex\,framesheet.png}`
- 参考照片（仅本机对照观察）：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-323\refs\`（26 张 Wikimedia Commons + `meta.json`）

#### 编组映射（1 号车朝大阪外环京桥/天王寺方向 `+X`）

| 号车 | 车号 | GLB | 车长 (m) | 最高点 (m) | 三角面 (`near`) | 字节 (`near`) | SHA-256 (`near`) | 说明 |
|---:|---|---|---:|---:|---:|---:|---|---|
| 1 | クモハ322-21 | `lead.glb` | 19.5701 | 3.974 | 400,069 | 21,634,032 | `c39cb0d8231c2944167d4e557ef347cde3bf2231ee1bce86070db0c4a7819d14` | 先头车、3 门、无受电弓、`LS21`/`Mc 322-21` |
| 2 | モハ323-21 | `mid-pantograph-spare.glb` | 19.5000 | 5.150 | 421,280 | 21,110,228 | `f9cf325af2ea222aea0bc235340b726ab4d8379b787417d1999240aec63948fb` | 双 `WPS28E`（`+X` 升弓、`-X` 折叠备弓 ≤4.085 m） |
| 3 | モハ322-5 | `mid.glb` | 19.5000 | 3.974 | 393,808 | 20,922,660 | `d8252a1cab5bf4db99ac8e190c947d852f1bf581cd79de30222afa9fe5ebf4b0` | 中间车、无受电弓 |
| 4 | モハ322-7 | `mid-women.glb` | 19.5000 | 3.974 | 393,832 | 20,925,692 | `3b6a5b4dc5086280f408e2db86b7aff4f62dcc6909c463a5deae5f58fe714994` | 女性专用车（冷玫粉洋红色块 + 暖色调客室灯） |
| 5 | モハ323-503 | `mid-pantograph.glb` | 19.5000 | 5.150 | 407,544 | 21,024,476 | `29233b93e248cf26ee2e354d4a6f3d70cf908621d1f8b239148c6f7fb042e189` | 单 `WPS28E`（`+X` 升弓） |
| 6 | モハ322-5 | `mid.glb` | 19.5000 | 3.974 | — | — | 同 3 号车 | 复用 `mid.glb` |
| 7 | モハ322-5 | `mid.glb` | 19.5000 | 3.974 | — | — | 同 3 号车 | 复用 `mid.glb` |
| 8 | クモハ323-21 | `lead-rear.glb` | 19.5701 | 5.150 | 412,557 | 21,671,004 | `005f3ac24b3df5dd8532b892e410d29f38600a31d464a0de1c63ca42c2b23b6b` | 先头车（编组绕 Y 转 180°）、`-X` 升弓、4+4 座与绿色靠腰垫 |

#### LOD 缩减结果（`2026.12.27-1`）

| 车体 | `near` 三角面 / 字节 | `mid` 三角面 / 字节 | `far` 三角面 / 字节 |
|---|---:|---:|---:|
| `lead` | 400,069 / 21,634,032 | 52,725 / 1,515,660 | 25,857 / 311,952 |
| `mid-pantograph-spare` | 421,280 / 21,110,228 | 50,232 / 1,354,984 | 23,140 / 260,748 |
| `mid` | 393,808 / 20,922,660 | 44,803 / 1,317,732 | 20,955 / 245,148 |
| `mid-women` | 393,832 / 20,925,692 | 44,826 / 1,319,828 | 20,979 / 246,296 |
| `mid-pantograph` | 407,544 / 21,024,476 | 47,400 / 1,338,096 | 22,001 / 253,428 |
| `lead-rear` | 412,557 / 21,671,004 | 54,961 / 1,531,720 | 26,926 / 319,904 |

### 2.2 尺寸与照片解算依据

| 项目 | 采用值 | 解算公式 / 来源 |
|---|---|---|
| 车体长、宽、连结面距、轨距 | 先头 19.570 / 中间 19.500 m；2.950 m；20.000 m；1.067 m | [日文维基](https://ja.wikipedia.org/wiki/JR%E8%A5%BF%E6%97%A5%E6%9C%AC323%E7%B3%BB%E9%9B%BB%E8%BB%8A)、JR 西日本技术杂志《技の泉》36 号 |
| 门中心距 | `-7.06 / 0.00 / +7.06 m`（3 门，宽 1.30 m） | `side_m322_5.jpg` 与对侧 `side_m323_4.jpg` 平面 4 点单应性校正（100 px/m）：实测 `-7.08, 0.00, +7.18 m` 与间距 `6.99/6.99/13.97 m`，均值 `7.060 m`，与 221/223/225 系统一 3 门节距一致 |
| 侧窗开孔 | 端窗 `1.04 m`；门间 `0.86 / 2.10 / 0.86 m`（中梃 `0.12 m`）；`y=1.94..2.99 m`, `R=0.095 m` | `side_m322_5.jpg` 上部平直侧壁单应性校正，误差 ±0.03 m |
| 侧面腰线与门旁色块 | 橙细线 `1.67..1.73`、深棕 `1.73..1.80`、橙/女性专用玫粉块 `1.93..2.95 m` | `side_m322_5.jpg` 与 `side_m322_7.jpg` 单应性校正，误差 ±0.03 m |
| 侧面全彩 LED | `160×32`（`0.96×0.192 m`，外框 `1.01×0.218 m`，`X=+3.55, Y=3.255 m`） | `side_led_1.jpg` FFT 亚像素点距拟合：`p_x=7.65–7.73 px`, `p_y=7.66–7.82 px`（方点误差 <2%，模型 0.00%）；内口 `1284×260 px`（`W/H=4.938`），边框 `1299×276 px`（`W/H=4.708`） |
| 前脸与灯组 | 橙拱顶 + 深灰面罩 + 连续三色腰线；泪滴灯框 `\|z\|=0.65..1.18 m`, `y=1.43..1.71 m` | `front_ls01.jpg`（EXIF Orientation=8，正置 `3456×4608`）：`hx=1027.46 px/m`（2.950 m 宽）、`vy=1123.64 px/m`（3.680 m 高），偏航/俯仰差 8.94%；结合 LS02/LS20/LS21 局部放大 |
| 前方向幕 | 种别 `0.66×0.44 m`、行先 `0.56×0.37 m`（均 `96×64`, `1.50:1`） | `front_ls01.jpg` 实测 `W/H≈1.53`，确切点阵数未能逐点辨识，采用 `96×64` 保持汉字与长音符清晰 |
| 转向架与车底 | WDT63C / WTR246H·I（`13.8 m` 中心距、`2.1 m` 轴距、`0.86 m` 轮径），0.5M，**无蛇行减振器** | 维基与《技の泉》；车底箱体按侧面单应性布置，无正车底实拍 |
| 客室地板高 | `1.13 m` | `common/saloon_moulded.py` 模板常量（比官方 `1.120 m` 高 10 mm） |
| 受电弓接触高 | `5.15 m`（推定），折叠备弓 `≤4.085 m` | 维基与 `roof_ls08/ls13/ls20` 斜俯视对照 |

### 2.3 不锈钢与清漆规则核查（`INBOX.md`）

- 属「不锈钢车带涂装前脸」，**未写** `"steel": false`；全车保留并使用无清漆 `brushed` 与 `dull`。
- 涂装前脸材质均标 `"paint": true` 且仅用于 `cab_front_assembly`（`lead`、`lead-rear`）：`front_orange`（0.92/0.06）、`front_mask`（0.88/0.08）、`front_silver`（0.90/0.06，`metallic=0.52`）、`front_brown`（0.88/0.07）。侧面腰带为无清漆 `stripe_*`。

### 2.4 方向幕与商业标识排除（`displays.json`）

- `series` 字段严格等于目录名 `"323"`。
- 真实运行列车：大阪环状线外环平日 **普通 `1428`**（`Local / 大阪環状線 / Ōsaka Loop Line`，`O11 大阪` 12:19 1 号站台发 → `O10 天満` 12:22 → `京橋` 12:27 → `鶴橋` 12:35 → `天王寺` 12:41，[JR おでかけネット](https://timetable.jr-odekake.net/line-timetable/2863)）。
- 已知局限与 `notPhotographed`：
  - 前方向幕确切点阵数未拍清（模型 `96×64`, `1.50:1`）。
  - 侧面外环 `京橋・鶴橋方面` / `For Kyōbashi・Tsuruhashi` 帧按实拍内环三帧版式复刻。
  - 门上 LCD 中/韩/英页及停靠大阪时的外环顶栏未拍到；官方翻页秒数未知（实拍 EXIF `17:50:46/:49/:52` 约 3 s，按非官方保持 `seconds: null`）。
  - 静态 GLB 的 `side_led.png` 共享显示默认车号 `1`（同 `225-100` 做法），运行时按编组 `position` 绑定 `1–8`；端壁 `lcd_loop` 默认高亮 `1号車`。
- **商业标识排除**：全车无 JR 标、无大阪环状线圆点环商标、无第三方商业广告（`lcd_ad` 与车内海报均为原创画面）。

### 2.5 实拍 / 模型 / 结论对照与审片轮次

经三轮严格目视复审（两路 QA 子代理分别核对 19 张与 9 张 40 采样 Cycles 图）：
- **首轮发现并修复**：深灰 `front_mask` 遮挡泪滴灯组上半部（补开 `lamp_holes`）、红尾灯重叠中间 7-LED 灯环（`u_t0=0.665` 分离并加棱镜竖筋）、前窗 `大阪環状線` 屏突出胶圈（缩小内退）、贯通门腰线被外橙面覆盖（补开 `door_hole`）、雨刷切挡 `LS21`/`Mc 32x-21`（外移至 `±1.06`）、驾驶室右侧 TIMS 屏悬空（补实心斜向底座）、优先席坐垫误用 `pad_dark`（改 `moquette_priority`）、客室中立柱穿坐垫（前弯避让至底座法兰）、8 号车靠腰垫偏宽方硬（改圆头胶囊并收进隔板 `z=1.00..1.30`）、受电弓阻尼推杆悬空与孤立绝缘子缺底座/接线（新增 `roof_hv_details`）、门楣竖条硬切（改 18 阶平滑红→橙渐变）、4 号车洋红偏暗绯红且边距偏窄（调冷玫粉 `#b8265c` 并加宽外边距）。
- **二轮/三轮复审确认**：弧形橙色扶手同步外扩绕开加宽白色隔板（`08`/`09`/`21`/`33` 表面洁净无穿模）；`30-panto.png` 高压线精确接入避雷器顶帽。`31-panto-twin.png` 复审疑似避雷器悬空线头经导出 GLB 顶点坐标实测证伪为白底 `WAU708B` 空调正后方遮挡造成的视角错觉（`arrester` 顶部 `y=4.06`，`cast` 接线帽 `x=[5.72,5.78], z=[0.45,0.51], y=[4.06,4.10]`，`rubber` 缆线 `x=[5.74,6.33], z=[0.47,0.53], y=[3.78,4.09]`）。

| 部位 | 实拍 | 模型（代表图） | 结论 |
|---|---|---|---|
| 前脸与车顶罩 | 橙色拱框、深灰面罩、银/棕/橙连续腰线、圆润银 `hood`、裙板与电连 | `01-front` `02-quarter` `04-front-detail` `05-roof` `12-crew-door`：腰线跨贯通门连贯、金属银质感正常、电连/软管齐全、`hood` 法线朝向正确 | 一致（裙板外廓与拱顶略偏平直，非阻塞） |
| 三联泪滴灯组 | 外侧棱镜红尾灯、中间 7-LED 冷白圆灯、内下 7-LED 暖琥珀圆灯 | `75-lamps-head` `76-lamps-tail` `77-lamp-close` `78-lamp-close-rear`：三灯完整分离无遮挡，前/尾态切换正确，外覆透明罩 | 一致（尾灯暗色竖筋端点略平，非阻塞） |
| 前方向幕与雨刷 | 种别 `O 普通 Local`，司机侧前窗内 `大阪環状線`，4 支雨刷避开铭牌 | `70-sign-front` `01-front` `32-lead-rear-quarter`：双屏清晰无镜像，行先屏内退至胶圈后，`LS21`/`Mc 32x-21` 清晰 | 一致 |
| 侧面、门、贴花 | 3 门圆角窗、19 道门楣竖条、拉丝不锈钢无清漆 | `03-side` `10-doors-closed` `11-doors-open` `20-mid-side`：19 道 `8+3+8` 平滑渐变，开关门无穿模，车号与轮椅/优先席贴花清晰 | 一致（窗上门楣下高光反差略硬，非阻塞） |
| 4 号车女性专用车 | 冷玫粉块、`女性専用車 / Women Only`、暖色灯 | `22-women-side` `23-women-detail`：6 块色相与留边协调，透过窗可见暖色调照明反差 | 一致 |
| 侧面全彩 LED | 160×32 方点、红底 `O`/`Local`、右端车号 | `71-sign-side`：文字/长音符锐利，比例准确无截断无镜像 | 一致（静态共享车号 `1`，运行时绑定） |
| 门上双联 16:9 LCD | 深灰外壳、左路线信息、右宣传页 | `72-screens-door`：16:9 比例正确，左屏 `O11→O06` 与顶栏无重叠，右屏原创礼仪页圆环不压字 | 一致 |
| 驾驶室 | 双横屏、右侧斜置 TIMS、双横手柄 | `07-cab`：双横屏清晰正向，斜置 TIMS 有贴台实心底座不悬空，手柄带凹槽底座 | 一致（审片取景含约 18% 左柱遮挡，非阻塞） |
| 客室、座椅与 8 号车 | 绿色 3+4+3（8 号车 4+4+胶囊靠腰垫）、圆形橙吊环、优先席花色坐垫 | `08-saloon` `09-seats` `21-mid-end` `33-car8-saloon`：白色隔板洁净无扶手穿切，中立柱避开坐垫落地法兰，优先席坐垫贴图一致，胶囊靠腰垫收进白板内，吊环光滑 | 一致（3+4+3 中间深色小隔板略去，单车端门透外部灰地属棚拍正常） |
| 转向架与车底 | WDT63C/WTR246H，无蛇行减振器 | `06-underside`：构架/轴箱/一系减振/空气弹簧/轮心齐全，确认无蛇行减振器 | 一致 |
| 受电弓与车顶高压 | 双 `WAU708B` + `WPS28E`（膝部外向 1 号车）+ 避雷器/绝缘子 | `30-panto` `31-panto-twin` `60-consist`：升弓朝向与 2 号车折叠备弓高度正确，阻尼推杆连下臂、小绝缘子带底座、高压线接避雷器顶帽 | 一致（`31` 视角错觉已实测证伪） |
| 商业标识红线 | 无 JR 标 / 圆点环 / 第三方广告 | 全部 28 张复核无 JR 标、无大阪环状线圆点环、无第三方商标 | 通过 |

### 2.6 验证命令与实际退出码

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `common/build.py --series 323`（Blender 5.3.1，6 车） | 0 | 6/6 构建导出成功 |
| `common/audit.py --series 323`（6 车） | 0 | 6/6 `AUDIT OK`（宽 `2.9499 m`、长 `19.5701` / `19.5000 m`，每车 12 门扇扫掠、1 走道盒、7–8 玻璃射线） |
| `common/review.py --samples 40 --scale 1`（三轮累计覆盖 28 张） | 0 | 首轮 28 张（12m13s），二轮 26 张（2m48s），三轮 6 张（42s），均释放 `.blender-render.lock` |
| `common/pack.py --version 2026.12.27-1 --commit 831de55c... --manifest .../p4-fleet-d1.ts` | 0 | 6 个 GLB 打包至 `E:\Workteree\SENKIRO-packs\p4-fleet\jr-west-323\2026.12.27-1\` |
| `node tools/fleet-lod/build.ts --series jr-west-323 --version 2026.12.27-1` | 0 | 12 个 LOD GLB（`mid`/`far`）写入 `p4-fleet-lod\jr-west-323\2026.12.27-1\` 并刷新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（6 个打包原车 GLB） | 0 | **6/6 `err=0 warn=0 hint=0`** |
| Khronos `gltf-validator@2.0.0-dev.3.10`（12 个 LOD GLB，附测） | 1（warn） | 6 个 `far.glb` 均 `err=0 warn=0`；6 个 `mid.glb` 均 `err=0`，含既有 `fleet-lod` 输出的 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` 警告 |
| `npx biome check --write`（`p4-fleet-{d1,,lod}.ts` 与 `323/{displays,spec,shots}.json`） | 0 | 纯格式规范化，零语义改动 |
| `npx vitest run`（`packages/rail-3d-assets`，设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 0 | **14/14 文件，291/291 用例全过，0 跳过**（含 `p4-fleet-spec.test.ts` 33、`p4-fleet-glb.test.ts` 51、`p4-fleet-lod.test.ts` 83） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | 0 | 1,650 文件 Biome 通过；28/28 包 typecheck 通过 |
| `pnpm build` | 0 | 28/28 包构建通过（12.496s） |

- **注**：`323/{displays,spec,shots}.json` 是在 `831de55c` 打包后按 Biome 规则做纯空白/尾零格式化（`0.50→0.5`、`1.80→1.8`），零语义与几何改动。
- **未验证项**：浏览器运行时实机加载本批 GLB/LOD、帧率与显存实测、`side_led` 运行时车号动态替换（本单不修改运行时代码）。

---

## 3. 横滨高速铁道 Y500 系（港未来线 / 东急东横线直通，Y512F 编成，8 辆）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `gm/p4-d1-y500`
- **Source Commit (packed `builtFrom.commit`)**: `68de4b56bb3ce7c5ce0ceee5d375f05fce6ae5d4`
- **Pack Version**: `2026.12.27-1`
- **Model Used**: Gemini

### 3.1 Owned Paths Check（`yokohama-y500`）

改动全部限定在派单写区内：

- `packages/rail-3d-assets/blender-src/p4-fleet/y500/**`
- `packages/rail-3d-assets/src/manifests/p4-fleet-d1.ts`（在 `// new series go above` 上方追加 `yokohama-y500` 段，保留既有 `jr-west-323` 段未动；未改 `p4-fleet.ts`）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅经新版 `node tools/fleet-lod/build.ts --series yokohama-y500 --version 2026.12.27-1` 追加 `yokohama-y500` 段）
- `docs/dispatch/reports/p4-fleet-batch-3-d1.md`（追加本章节，保留既有 `jr-west-323` 章节未动）
- **未改动**：`common/` 已有文件、`v3-*`、`tests/p4-fleet-{spec,glb,lod}.test.ts`、`tools/fleet-lod/rules.ts`、`packages/rolling-stock/**`、`pnpm-lock.yaml`、根目录配置。
- **未入库**：无 `.glb` / `.png` / `.jpg` 或参考照片进入 Git。

### 3.2 交付的 GLB、LOD 包与并排拼图

- 原车包目录：`E:\Workteree\SENKIRO-packs\p4-fleet\yokohama-y500\2026.12.27-1\`（附 `pack-index.json`）
- LOD 包目录：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\yokohama-y500\2026.12.27-1\`（附 `pack-index.json`）
- **5 组左实车右模型并排拼图（`lanes/README.md` §6 必交）**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-y500\y500-side-by-side.jpg`（1,089,034 字节；覆盖正面 `Y511 vs 01-front`、四分之三 `Y502 vs 02-quarter`、侧面 `Y504 vs 03-side`、灯组 `Y511 vs 76-lamps-tail`、客室 `interior_b vs 08-saloon`）
- 审片图目录：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-y500\plates\`（27 张，40 采样全尺寸 Cycles）
- 贴图与图板：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-y500\{tex\,framesheet.png}`
- 参考照片（仅本机对照观察）：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-y500\refs\`（`side_y504.jpg`、`front_y511.jpg` 全分辨率 + `quarter_y507.jpg`、`quarter_y502.jpg`、`side_led_2024.jpg`、`panto_roof.jpg`、`interior_b.jpg`、`lcd_inside_2026.jpg`、`lcd_dual.jpg`、`door_kurumaisu.jpg` 1280px 缩略图）

#### 编组映射（1 号车朝涩谷/和光市方向 `+X`）

| 号车 | 车号 | GLB | 车长 (m) | 车宽 (m) | 最高点 (m) | 三角面 (`near`) | 字节 (`near`) | SHA-256 (`near`) | 说明 |
|---:|---|---|---:|---:|---:|---:|---:|---|---|
| 1 | クハY512 | `lead.glb` | 19.7000 | 2.7779 | 3.94 | 339,189 | 21,248,960 | `efaccaab57f57e2fe936b192c8cf6980ea54cab4c0a8d458ca2c191c051fe5af` | 先头车、4 门、48 座、TS-1020A、无受电弓 |
| 2 | デハY542 | `mid-siv-wc.glb` | 19.5000 | 2.7779 | 4.02 | 333,150 | 20,733,436 | `d44a2a797d45b5b41697bd1cb82f2b782e71e98457b982d072f72301697405c1` | 中间动力车、SIV/轮椅位（51 座）、弱冷房车贴纸 |
| 3 | デハY552 | `mid-panto.glb` | 19.5000 | 2.7779 | 5.15 | 349,662 | 20,799,156 | `cb8a537a846bba98e39e0ec8645c56cb429887bf0cf6e15b7fc3bee9cad1f198` | 中间动力车、单臂受电弓（`turn: true`，膝部朝 `-X`） |
| 4 | サハY562 | `mid-cp.glb` | 19.5000 | 2.7779 | 4.02 | 330,970 | 20,712,036 | `ba4b35fac1c45314743ab9d8bc9bc7805312ea5e166c9bc14be298a3d20a2938` | 拖车、`-X` 端素不锈钢无波浪彩带（对 5 号车） |
| 5 | サハY572 | `mid-cp.glb` | 19.5000 | 2.7779 | 4.02 | — | — | 同 4 号车 | 运行时复用 `mid-cp.glb` 绕 Y 转 180°，保 4–5 号车连结处为素不锈钢 |
| 6 | デハY582 | `mid-siv.glb` | 19.5000 | 2.7779 | 4.02 | 335,890 | 20,733,724 | `0a00dfb8d1f019bef0d00cf11628cdedfb56d7ada78f8567d1585ca078df0468` | 中间动力车、SIV、54 座 |
| 7 | デハY592 | `mid-panto-wc.glb` | 19.5000 | 2.7779 | 5.15 | 346,918 | 20,798,832 | `5ae0aa3f633bb1918d83fcd7f605d6347cb5d0295546bdfeb9cfe20535a6a304` | 中间动力车、单臂受电弓（膝部朝 `+X`）、轮椅位（51 座） |
| 8 | クハY502 | `lead-rear.glb` | 19.7000 | 2.7779 | 3.94 | 339,189 | 21,248,956 | `c7e7864c72a2ed25260f0de4d569306d613986b8f920d0e8f958b108e1836501` | 先头车（编组绕 Y 转 180°）、`Y502` 标识 |

> 注：受限于 `common/review.py` 无单车 Y 轴旋转参数，`60-consist.png` 中 5 号车槽位暂放 `mid-siv`（故该图 4–5 号车连结处呈半素半彩带）；实际编组清单与运行时由 5 号车复用 `mid-cp.glb` 绕 Y 轴转 180° 实现双侧素不锈钢。

#### LOD 缩减结果（`2026.12.27-1`，使用同步后新版 `tools/fleet-lod/build.ts`）

| 车体 | `near` 三角面 / 字节 | `mid` 三角面 / 字节 | `far` 三角面 / 字节 |
|---|---:|---:|---:|
| `lead` | 339,189 / 21,248,960 | 40,494 / 1,392,736 | 17,651 / 220,352 |
| `mid-siv-wc` | 333,150 / 20,733,436 | 36,097 / 1,227,688 | 14,964 / 179,728 |
| `mid-panto` | 349,662 / 20,799,156 | 37,973 / 1,246,460 | 15,324 / 184,776 |
| `mid-cp` | 330,970 / 20,712,036 | 34,611 / 1,219,316 | 14,465 / 173,020 |
| `mid-siv` | 335,890 / 20,733,724 | 36,205 / 1,228,708 | 14,956 / 179,628 |
| `mid-panto-wc` | 346,918 / 20,798,832 | 37,864 / 1,245,460 | 15,337 / 184,964 |
| `lead-rear` | 339,189 / 21,248,956 | 40,494 / 1,392,736 | 17,651 / 220,352 |

### 3.3 尺寸与照片解算依据

| 项目 | 采用值 | 解算依据 / 来源 |
|---|---|---|
| 车体长、宽、连结面距、轨距、地板高 | 先头 `19.700` / 中间 `19.500 m`；宽 `2.778 m`（模板 `inset: 0.086 m`）；连结距 `20.200 / 20.000 m`；轨距 `1.067 m`；地板 `1.130 m` | [日文维基 Y500](https://ja.wikipedia.org/wiki/%E6%A8%AA%E6%B5%9C%E9%AB%98%E9%80%9F%E9%89%84%E9%81%93Y500%E7%B3%BB%E9%9B%BB%E8%BB%8A)、日本地下铁协会资料 |
| 侧视图比例标定 | `hx = 86.85 px/m`（`1711 px / 19.70 m`），`vy = 87.0 px/m`（门高 `164 px / 1.88 m`），长宽比误差 `0.17%` | `side_y504.jpg`（`1970×630 px`），后端 `x=1812`、鼻尖 `x=101`、轨面 `y=540 px` |
| 门中心距（4 门，宽 `1.30 m`） | 节距 `4.85 m`；中间车 `[-7.275, -2.425, +2.425, +7.275] m`；先头车 `+0.15 m` 移至 `[-7.125, -2.275, +2.575, +7.425] m` | `side_y504.jpg` 实测门中心 `321 / 739 / 1161 / 1585 px`（间距 `418/422/424 px`） |
| 侧窗与腰/肩带 | 主窗 `1.93×0.98 m`、端窗 `0.90×0.98 m`（`y=1.93..2.91, R=0.085 m`）；腰折线 `1.83 m`；冰蓝幕板 `3.07..3.33 m`；深靛肩线 `3.33..3.55 m` | `side_y504.jpg`；端窗避让门袋（中间车 `±9.12 m`、先头车 `-9.05 m`） |
| 侧面双联全彩 LED | 方点 `4.8 mm`；左 `side_type` `64×32`（`0.3072×0.1536 m`），右 `side_dest` `96×32`（`0.4608×0.1536 m`），间距 `0.19 m`，`y=3.21 m` | `fleet-east.md` §4.8（`Y500_full_color_LED.jpg`）及 `side_y504.jpg` |
| 前脸面罩与灯组 | 拱形金属蓝 FRP `#7294d0`（`maskHalf=1.275 m`）+ 偏左大窗贯通门（2019+）；紧凑圆角 `3×2` 上前照灯（`w=0.135, h=0.115 m, \|z\|=1.03, y=3.17 m`）；纯水平 6 格红尾缝（`z=0.72..1.24, y=1.40, halfH=0.036 m`）；一体式后掠蓝色排障裙板（车钩下方横梁贯通至 `y=0.24..0.44`） | `front_y511.jpg`、`quarter_y507.jpg`、`quarter_y502.jpg` |
| 转向架与车底 | TS-1019A / TS-1020A（中心距 `13.80 m`、轴距 `2.10 m`、轮径 `0.86 m`），**无蛇行减振器**（仅留安装座）；先头车床下箱体按 `side_y504.jpg` 比例定位 | 日文维基、`side_y504.jpg`（`1192 px / 13.80 m = 86.38 px/m`）；无正车底实拍 |
| 车顶与受电弓 | 单台居中 `5.04 m` 银色空调（`y=3.58..4.02 m`）；3/7 号车自建全铝单臂受电弓（锚固作动杆、平顶白避雷器、中性灰 `jbox` 双接线盒、母线卡箍延至 `x=±9.732 m`），接触高 `5.15 m` | `side_y504.jpg`、`panto_roof.jpg` |

### 3.4 不锈钢与清漆规则核查（`INBOX.md`）

- 属「不锈钢车带涂装前脸」，**未写** `"steel": false`；全车 7 个 GLB 均保留并使用无清漆 `mat_v3_brushed` 与 `mat_v3_dull`。
- 涂装前脸 FRP 材质均标 `"paint": true` 且仅用于带 `cab_front_assembly` 的 `lead`、`lead-rear`：`mat_v3_front_blue`（0.94）、`mat_v3_front_navy`（0.92）、`mat_v3_front_mask`（0.92）、`mat_v3_front_skirt`（0.90）；车窗玻璃 `mat_v3_train_glass`（0.78）。
- LOD 信号白名单命中：`lead` / `lead-rear` 命中 **7** 项（`decals, head, tail, destination, side_dest, front_type, side_type`）；5 节中间车均命中 **3** 项（`decals, side_dest, side_type`）。

### 3.5 方向幕与商业标识排除（`displays.json`）

- `series` 字段严格等于目录名 `"y500"`。
- 真实运行列车：横滨站平日 `10:12` 发 **各停 `Local` → 元町・中華街**（`MM01 横浜` → `MM02 新高島` → `MM03 みなとみらい` → `MM04 馬車道` → `MM05 日本大通り` → `MM06 元町・中華街`，[官方时刻表 PDF](https://www.mm21railway.co.jp/station/timestable/yokohama/pdf/yokohama_timeschedule.pdf)）。
- 已知局限与 `notPhotographed`：
  - 官方站台 PDF 未公布运番，前面左屏运番格留空（`number: "null"`）。
  - Y511–Y515F 改全彩后的英文前方向幕帧、侧面英文交替帧与 `MM01 横浜` 停站实拍门顶 LCD 未拍到（门顶双屏按 `TY01` 顶栏与 `TY16` 横向路线条组合）。
  - 官方翻页停留秒数未知，保持 `seconds: null`。
- **商业标识排除**：全车无圆形「M」港未来徽标（前贯通门及侧面）、无东急/TOQ Vision 商标、无横滨 DeNA BayStars 头牌、无 2024 侧面吉祥物叠图、无第三方商业广告（门顶左屏与车内海报均为原创礼仪/港湾主题画面）。

### 3.6 实拍 / 模型 / 结论对照与审片轮次

经三轮预览目视复核 + 终版 40 采样核验（两路 QA 子代理分别核对外饰与客室/受电弓/方向幕）：
- **首轮发现并修复**：门顶双联 LCD 被斜顶裁切且左右对调、弧面广告撞上 LCD、内门黄条装在外侧而非中缝、受电弓作动杆悬空且材质偏黑、端门未喷涂波浪、波浪带镜像呈 V 型、前脸偏方平且裙板有凸台方块、右雨刷镜像倾斜、尾灯下缘角部穿模、`75/76` 裁掉上前照灯。
- **二轮发现并修复**：定位 `common/kit.py:292` `inset` 在 `|z|=1.10 m` 处折弯导致门顶黑框遮挡双屏上半及 19 孔扬声器孔（整体移入 `|z|<=1.095 m` 彻底消除）；前方向幕 `lift` 调至 `+0.0065 m` 避开前弧面遮挡「中」字；删除尾灯下方直杆消除两枚角部三角穿模；恢复 `plan` 最大 X `9.9406 m` 守住 `19.7000 m` 审计精度。
- **三轮并排定形与终版收口**：对照 `quarter_y507.jpg`、`quarter_y502.jpg`、`interior_b.jpg` 将断开的双竖板裙板重做为**一体式后掠蓝色排障裙板**（车钩下方横梁贯通），上灯组改为紧凑 `3×2` 暗烟熏圆角椭圆，尾灯改纯水平 6 格红缝并增设下部深蓝唇边，放大加粗 `8 CARS` 铭牌并移至右前窗居中，重绘无缺口圆头流线波浪彩带，受电弓接线盒改中性灰 `jbox` 并延母线至 `x=±9.732 m`，拉直增高客室薰衣草灰隔板并微亮浆果玫红坐垫。

| 部位 | 实拍 | 模型（代表图 / 并排拼图） | 结论 |
|---|---|---|---|
| 前脸与一体式下裙 | 拱形金属蓝 FRP 面罩、窄蓝柱、全宽海军蓝+白→金渐变黄条、一体式后掠蓝色排障裙板（车钩下贯通）、居中 `8 CARS` | `01-front` `02-quarter` `04-front-detail` `y500-side-by-side`：轮廓、面罩穹顶、裙板横梁与梯形车钩口、`8 CARS` 均贴合实车，两支雨刷平行左倾 `\` | 一致 |
| 紧凑灯组与前方向幕 | 上角紧凑 `3×2` 暗烟熏圆角前照灯、下外缘纯水平细长 6 格红尾缝、全彩 `各停 Local` / `元町・中華街` | `70-sign-front` `75-lamps-head` `76-lamps-tail` `77-lamp-close` `78-lamp-close-rear`：全字无裁切、无穿模楔块、前/尾点灯状态切换正确 | 一致（`77` 右缝旁有约 4 mm 侧颊折线端帽，180 mm 特写可见，非阻塞） |
| 侧面波浪彩带、门与轮椅标 | 深靛肩线贯通全车、圆头蓝色→黄色流线波浪（4–5 号车无）、乘务员门喷涂、素不锈钢客门、四边白框蓝轮椅条 | `03-side` `10-doors-closed` `11-doors-open` `12-crew-door` `20-mid-side` `22-wc-side` `23-wc-detail`：无 V 型镜像、肩线连贯、门体开关无穿模、车号（`Y512/Y542/Y562/Y502`）与轮椅标清晰 | 一致（棚拍暗色沥青地面反射使下部 `brushed` 钢面略显偏暗，属 Cycles 物理反射正常表现） |
| 侧面双联 LED | 独立双窗 `64×32` `各停 LOCAL` + `96×32` `元町・中華街` | `71-sign-side`：点阵锐利无镜像、无吉祥物 | 一致（竖框微弱弧面高光来自冻结的 `common/trim.py` `side_sign` 法线；英文为 `Local`，非阻塞） |
| 门顶双联 LCD 与扬声器 | 乳白外凸罩内左广告/右路线 16:9 双屏 + 中央 19 孔圆形扬声器网罩 | `72-screens-door` `08-saloon`：双屏 100% 全幅无遮挡、19 孔网罩居中清晰、内门中缝纯黄竖条准确 | 一致 |
| 客室、座椅与端墙 | 浆果玫红普通席、端席蓝色优先席、薰衣草灰斜角隔板、白三角吊环、炭灰地垫 | `08-saloon` `09-seats` `21-mid-end`：色彩/比例/隔板/吊环/端墙顶角封口一致，弧面广告均在窗上 | 一致（行李架上撑杆端法兰受冻结的 `common/saloon_moulded.py` 模板限制） |
| 驾驶室 | 0–120 km/h 圆表、双屏、主控手柄、黄色 `8 両` 牌 | `07-cab`：无隔墙遮挡，仪表与 `8 両` 正向清晰，右雨刷连杆接回下缘 | 一致 |
| 转向架、受电弓与车顶 | TS-1019A/TS-1020A 无蛇行减振器；居中单空调；全铝单臂受电弓、平顶避雷器、双灰接线盒与母线 | `05-roof` `06-underside` `30-panto` `31-panto-wc`：无蛇行减振器、作动杆锚固下臂、受电弓膝部外向、`jbox` 中性灰 | 一致（母线于 `x=±9.732 m` 弯入端顶留足 `19.500 m` 车长通过 `audit.py`） |
| 商业标识红线 | 无 `M` 徽标 / 东急 / BayStars / 商业广告 / 吉祥物 | 全部 27 张 40 采样审片图及 5 组并排拼图复核无商业商标 | 通过 |

### 3.7 验证命令与实际退出码（`yokohama-y500`）

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `pwsh -NoProfile -File y500/art.ps1 -OutputDir <ev>\tex` | 0 | 全部 21 张贴图生成（含紧凑 `3×2` 灯组、19 孔网罩、四边白框轮椅条、圆头波浪彩带、白→金前腰带、加粗 `8 CARS`） |
| `common/build.py --series y500`（Blender 5.3.1，7 车） | 0 | 7/7 构建导出成功 |
| `common/audit.py --series y500`（7 车） | 0 | **7/7 `AUDIT OK`**（宽均为 `2.7779 m`；长 `19.7000 m` 先头 / `19.5000 m` 中间；每车 16 门扇扫掠、1 走道盒、4–5 玻璃射线、接触高 `5.15 m`） |
| `common/review.py --samples 40 --scale 1`（27 张） | 0 | 耗时 `171s`，渲染锁用后即删；生成 5 组并排拼图 `y500-side-by-side.jpg` |
| `common/pack.py --version 2026.12.27-1 --commit 68de4b56... --manifest .../p4-fleet-d1.ts` | 0 | 7 个原车 GLB 打包至 `E:\Workteree\SENKIRO-packs\p4-fleet\yokohama-y500\2026.12.27-1\` |
| `node tools/fleet-lod/build.ts --series yokohama-y500 --version 2026.12.27-1` | 0 | 14 个 LOD GLB（`mid`/`far`）写入 `p4-fleet-lod\yokohama-y500\2026.12.27-1\` 并更新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（7 个打包原车 GLB） | 0 | **7/7 `err=0 warn=0 hint=0`** |
| Khronos `gltf-validator@2.0.0-dev.3.10`（14 个 LOD GLB，附测） | 1（warn） | 7 个 `far.glb` 均 `err=0 warn=0`；7 个 `mid.glb` 均 `err=0`，含既有 `fleet-lod` 输出的 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` 警告（21–22 条/文件） |
| `npx vitest run`（`packages/rail-3d-assets`，设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 0 | **14/14 文件，450/450 用例全过，0 跳过**（含 `p4-fleet-spec.test.ts` 58、`p4-fleet-glb.test.ts` 100、`p4-fleet-lod.test.ts` 168） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | 0 | 1,691 文件 Biome 0 错 0 警；28/28 包 typecheck 通过（17.03s） |
| `pnpm build` | 0 | 28/28 包构建通过（29.181s） |

- **未验证项**：浏览器运行时实机加载本车 GLB/LOD、帧率与显存实测、车内端墙运行编组号动态绑定、`60-consist.png` 中 5 号车绕 Y 轴 180° 旋转（因 `review.py` 不支持单车旋转）；上述运行时项未在本单修改代码范围内验证。

---

## 4. JR 西日本 323 系外观返修验收（`2026.12.27-4`，Claude 总主控 21:05 退回项）

- **依据**：`E:\Workteree\SENKIRO-evidence\2026-12-27\coord-review\323-sheet.jpg`、`front_ls01.jpg`（EXIF 正置）、`quarter_ls21.jpg`、`side_m322_5.jpg`、`interior_car8.jpg`、`interior_m322_2.jpg`
- **源提交**：`dcfa4999`（`section_loft.py` 弧面车头重构）+ `b6731d72`（正反向矢量修复、眉额加宽、尾灯内收）
- **未改动 `common/`**：`common/section_loft.py` 原样调用，仅在 `323/parts.py` 子类 `Nose323(Loft)` 中叠加纵向倾角/拱额/腰腹微凸（`max X = 9.8200 m → 19.5700 m`）并做 float32 / `remove_doubles` 兼容的自定义解析法线映射。

### 4.1 仓外产出与代表图

- 原车包：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-west-323\2026.12.27-4\`（附 `pack-index.json`；保留旧版 `-1` 与中断试打包 `-2` 未删除）
- LOD 包：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-west-323\2026.12.27-4\`（附 `pack-index.json`；保留既有 `-1/-2/-3`）
- **5 对实车-模型并排拼图（`lanes/README.md` §6）**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323-rework\323-side-by-side.jpg`（左实车、右模型：正面、四分之三、侧面、灯组、客室）
- 审片图（28 张，40 采样）：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323-rework\plates\`（代表图：`01-front.png`、`02-quarter.png`、`20-mid-side.png`、`77-lamp-close.png`、`76-lamps-tail.png`、`33-car8-saloon.png`）

#### `2026.12.27-4` 哈希与 LOD 缩减

| 车体 | `near` 三角面 / 字节 | `near` SHA-256 | `mid` 三角面 / 字节 | `far` 三角面 / 字节 |
|---|---:|---|---:|---:|
| `lead` | 429,421 / 21,590,412 | `ea7f827f99c47fb2701ad48c9cb2824e4a33d2d5d41c01032b017e77bd7b9c87` | 53,591 / 1,600,956 | 26,498 / 338,936 |
| `mid-pantograph-spare` | 421,280 / 21,110,188 | `a387579d4af47a0c71cd66c53be27012295f537ff4474ebdfce96e5f2361b142` | 50,232 / 1,435,784 | 23,140 / 283,908 |
| `mid` | 393,808 / 20,922,620 | `c46556e0e6385aad4cbcfe8d3bf6d95e4cb3eb004b86b9cb157671aee592cafd` | 44,803 / 1,398,536 | 20,955 / 268,308 |
| `mid-women` | 393,832 / 20,925,648 | `de63233e6d0706af475c7acbd60669086c6e9dbf75c65604cc5c69984966d5e2` | 44,826 / 1,400,628 | 20,979 / 269,600 |
| `mid-pantograph` | 407,544 / 21,024,436 | `8017b3bc2c88cb15c72cc620ead0a88ae8beb2609f8d608c9942a30a936ba8c2` | 47,400 / 1,418,900 | 22,001 / 276,592 |
| `lead-rear` | 441,909 / 21,627,400 | `4081f2119b314abe9e6e22a5cf7356bfa92228deb4eeb93f9e9f90194e58cae2` | 55,823 / 1,616,912 | 27,567 / 346,832 |

### 4.2 5 项返修与 5 组并排拼图对照

| 返修项 | 实拍（`323-side-by-side.jpg` 左） | 返修模型（`323-side-by-side.jpg` 右） | 结论 |
|---|---|---|---|
| 1. 弧面车头（`section_loft.py`） | `front_ls01` / `quarter_ls21`：横纵双曲复合弧面，金属银肩顺滑回包至侧壁 | `01-front` / `02-quarter`：`Nose323(Loft)` 双首站平切衔接车身，拱额/风挡微倾/腰腹饱满，自定义法线高光顺滑无折痕；先头前柱 `9.14..9.40` 改回无清漆不锈钢 | 通过 |
| 2. 黑色面罩大圆弧 + 连贯橙色弧线 | 顶角大圆弧深灰面罩（非直角），外包亮橙色弧线并从斜灯上方横贯贯通门；下部棕+橙双细线连续回包 | `R≈0.40 m` 大圆弧深灰面罩 + 宽段平眉（`z≤0.86`），外包连贯橙色弧线与下部棕+橙双细线无缝接至侧腰线；首轮镜像的 `O 普通`、`大阪環状線`、`LS21`、`Mc 32x-21` 已翻正 | 通过 |
| 3. 斜置泪滴三联灯组 | ~19° 斜置杏仁黑框贴合曲面，外红尾灯 + 中/内下双 7-LED | `77-lamp-close` / `76-lamps-tail`：贴合 `Loft` 曲面法线，红尾灯楔形已内收进黑框，双 7-LED 分离清晰，前/尾态切换正确 | 通过（红尾灯外缘比实拍略尖窄，`76` 极近景可见橙弧斜段极细接缝波纹，正常视距不可见） |
| 4. 不锈钢色整件下裙 | 包裹式金属不锈钢色整件下裙（非浅灰方块），顶部阴影暗槽与齐平检修缝 | `cab_chin` 采用 `front_skirt`（`"paint": true`, `#b0b5ba`, `metallic=0.84`），沿 `Loft` 保险杠下沿包覆至转向架侧，带暗缝阴影槽、齐平缝线与角螺栓点，收紧 `notchHalfW=0.59` 并配电连/软管/`21` | 通过 |
| 5. 客室立柱颜色 | `interior_car8`：暖金黄色弧形扶手与立柱，暖琥珀金圆吊环+绿卡套 | `33-car8-saloon`：`handrail_orange` → `#ebc026`，`strap_orange` → `#e4a628`，新增绿色卡套 `strap_collar`（`#246c3e`） | 通过 |

- 商业标识红线复核：全车无 JR 标、无大阪环状线圆点环商标、无第三方广告。

### 4.3 返修验证与实际退出码

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `common/build.py --series 323`（6 车） | 0 | 6/6 构建导出成功（`lead` 6.5s） |
| `common/audit.py --series 323`（6 车） | 0 | 6/6 `AUDIT OK`（`lead` / `lead-rear` `width 2.9499 / length 19.5699`，其余 `19.5000`） |
| `common/review.py --samples 40 --scale 1`（全部 28 张） | 0 | 3m46s 含重建+审计+28 张+并排拼图，已释放 `.blender-render.lock` |
| `make_side_by_side.ps1` | 0 | 生成 `323-side-by-side.jpg`（2276×3112） |
| `common/pack.py --version 2026.12.27-4 --commit b6731d72... --manifest .../p4-fleet-d1.ts` | 0 | 6 个 GLB 打包至 `p4-fleet\jr-west-323\2026.12.27-4\` |
| `node tools/fleet-lod/build.ts --series jr-west-323 --version 2026.12.27-4` | 0 | 新规则重出 12 个 LOD GLB 并刷新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（6 个打包原车 GLB） | 0 | **6/6 `err=0 warn=0 hint=0`** |
| `npx vitest run`（`packages/rail-3d-assets`，设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 0 | **14/14 文件，421/421 用例全过，0 失败 0 跳过**（`spec` 53、`glb` 91、`lod` 153） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | 0 | 1,688 文件 Biome 通过；28/28 包 typecheck 通过 |
| `pnpm build` | 0 | 28/28 包构建通过（20.401s） |

- **未验证项**：浏览器运行时实机加载本批 `2026.12.27-4` GLB/LOD、真机帧率与显存实测、`side_led` 运行时车号绑定。

## 5. JR 西日本 323 系独立复核精修（`2026.12.27-5`，5 项 P0/P1 全清）

- **源提交**：`7bbb80d0070a8c03293a73f909a2ad335e511408`
- **原车包**：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-west-323\2026.12.27-5\`
- **LOD 包**：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-west-323\2026.12.27-5\`
- **5 对并排拼图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323-rework\323-side-by-side.jpg`（2276×3112）
- **代表图**：`01-front.png`、`02-quarter.png`、`20-mid-side.png`、`77-lamp-close.png`、`76-lamps-tail.png`、`33-car8-saloon.png`（`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323-rework\plates\`）

### 5.1 逐项销账

| 级别 / 打回项 | 修复做法 | 复核结论 |
|---|---|---|
| **P0 #1** 波浪折痕 + 中轴 V 缝 + 门窗底 V 折与扶手穿模 | 将 `_pw_smooth` 与 `_RAKE_PTS` 换为单条单调平滑余弦曲线（`steps=24, across=9`）；`Loft` 双前站 `u=5,6` 锁同 `x=9.800` 并在 `normal()` 置中轴 `n.z=0`；贯通门与门窗胶圈改跨中轴连续闭环；踏板缩至 `0.56 m` 前移；左下银扶手移至 `(0.275, 1.72)` 远离窗框 | **已清零**（`76-lamps-tail.png` 极近景色带顺滑、中轴零 V 缝、窗底平直、扶手与踏板洁净） |
| **P0 #2** 下裙方钝浅灰、未呈不锈钢整件 | 去掉 `front_skirt` 清漆，改用无清漆拉丝不锈钢 `brushed`（`face_out(st, s)` 对齐外法线）；高度收至 `0.16..0.96 m`、下缘内收且外角微扬、顶暗缝收紧至 `3 cm`、车钩凹腔加深至 `0.36 m` | **已清零**（`01-front.png`、`02-quarter.png` 光泽与侧身不锈钢统一、贴合腹底） |
| **P0 #3** 灯组倾角过陡、厚黑罩与小红尾灯 | 倾角从 `20°` 调柔至 **`11.5°`**（`z=0.62..1.16, y=1.57..1.68`）；外壳做薄贴面（`+0.007 m`）并加细银框 `inox`；外侧红尾灯按杏仁内轮廓铺满（`tail` `#a81018`），去掉粗黑竖筋 | **已清零**（`77-lamp-close.png`、`76-lamps-tail.png` 与实拍高度一致） |
| **P0 #4** 黑面罩上角偏窄直立 | `_MASK_Z_OUT` 扩至 `1.345`、`_ORG_Z_OUT` 扩至 `1.408`，平眉延至 `z=0.90`，风挡扩至 `z∈[0.47, 1.24]`，铭牌外移至 `±1.10`；严守零环状线点圆徽标红线 | **已清零**（`01-front.png`、`02-quarter.png` 宽肩圆弧贴合实拍） |
| **P1 #5** 额顶硬棱 + 8 号车前景门袖仕切り缺失 + 远端窗框 | `_rake_dx` 改为单条平滑 $C^2$ 穹顶曲线（`length=19.5700 m` 零误差）；`33-car8-saloon` 机位退回 1 号门中线（`x=6.85, lens=18`）完整纳入前景 1 号门两侧白色袖仕切り与绿色胶囊靠腰垫；新增 `saloon_gangway_win_trim` 补远端贯通门窗框与玻璃 | **已清零**（`01`/`02` 穹顶顺滑；`33-car8-saloon.png` 前景/中门袖仕切り及远端窗框齐全） |

### 5.2 `2026.12.27-5` 哈希与 LOD

| 车体 | `near` 三角面 / 字节 | `near` SHA-256 | `mid` 三角面 / 字节 | `far` 三角面 / 字节 |
|---|---:|---|---:|---:|
| `lead` | 455,528 / 21,659,952 | `85733ad9b4cc8d5c75357e57a303d50d051e32963ee4b30552a87244a5167487` | 53,655 / 1,599,036 | 26,372 / 336,924 |
| `mid-pantograph-spare` | 421,280 / 21,110,188 | `a387579d4af47a0c71cd66c53be27012295f537ff4474ebdfce96e5f2361b142` | 50,232 / 1,435,784 | 23,140 / 283,908 |
| `mid` | 393,808 / 20,922,620 | `c46556e0e6385aad4cbcfe8d3bf6d95e4cb3eb004b86b9cb157671aee592cafd` | 44,803 / 1,398,536 | 20,955 / 268,308 |
| `mid-women` | 393,832 / 20,925,648 | `de63233e6d0706af475c7acbd60669086c6e9dbf75c65604cc5c69984966d5e2` | 44,826 / 1,400,628 | 20,979 / 269,600 |
| `mid-pantograph` | 407,544 / 21,024,436 | `8017b3bc2c88cb15c72cc620ead0a88ae8beb2609f8d608c9942a30a936ba8c2` | 47,400 / 1,418,900 | 22,001 / 276,592 |
| `lead-rear` | 468,016 / 21,696,940 | `26ec20ac85fe01b16ff914237a0032d26544cd792b87ade118a68358c774e783` | 55,887 / 1,614,988 | 27,441 / 344,820 |

### 5.3 `2026.12.27-5` 验证与实际退出码

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `common/build.py --series 323`（6 车） | 0 | 6/6 构建成功（`lead` 7.7s） |
| `common/audit.py --series 323`（6 车） | 0 | 6/6 `AUDIT OK`（`lead` / `lead-rear` `width 2.9499 / length 19.5700`，其余 `19.5000`） |
| `common/review.py --samples 40 --scale 1`（全部 28 张） | 0 | 3m48s 含构建/审计/校验/28 张/并排拼图，已释放 `.blender-render.lock` |
| `make_side_by_side.ps1` | 0 | 生成 `323-side-by-side.jpg`（2276×3112） |
| `common/pack.py --version 2026.12.27-5 --commit 7bbb80d0...` | 0 | 6 个 GLB 打包至 `p4-fleet\jr-west-323\2026.12.27-5\` |
| `node tools/fleet-lod/build.ts --series jr-west-323 --version 2026.12.27-5` | 0 | 新规则重出 12 个 LOD GLB 并刷新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（6 个打包原车 GLB） | 0 | **6/6 `err=0 warn=0 hint=0`** |
| `npx vitest run`（`packages/rail-3d-assets`，设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 0 | **14/14 文件，421/421 用例全过，0 失败 0 跳过**（`spec` 53、`glb` 91、`lod` 153） |
| `pnpm check` | 0 | 1,688 文件 Biome 通过；28/28 包 typecheck 通过 |
| `pnpm build` | 0 | 28/28 包构建通过（4.941s） |

- **未验证项**：浏览器运行时实机加载 `2026.12.27-5` GLB/LOD、真机帧率与显存实测、`side_led` 运行时车号绑定。

---

## 6. 横滨高速铁道 Y500 系外观返修第 2 轮（`2026.12.29-1`，总控复核返修验收）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `gm/p4-d1-y500`
- **Source Commit (`builtFrom.commit`)**: `8427237e1033e3e109395c56ba1b7f7c8ebd8901`（干净起点 `07d50250`）
- **Pack Version**: 原车 `2026.12.29-1` / 分级 `2026.12.29-1`（仓外新增目录，保留既有 `2026.12.27-1` 未动）
- **Model Used**: Gemini

### 6.1 Owned Paths Check（Y500 R2）

本轮返修全部严格限定在派单写区内：

- `packages/rail-3d-assets/blender-src/p4-fleet/y500/{parts.py,art.ps1,spec.json}`
- `packages/rail-3d-assets/src/manifests/p4-fleet-d1.ts`（仅更新 `yokohama-y500` 段，保留 `jr-west-323` 未动）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅更新 `yokohama-y500` 段，保留他车条目未动）
- `docs/dispatch/reports/p4-fleet-batch-3-d1.md`（追加本节）
- **未改动**：`p4-fleet/common/` 已有文件、`tools/fleet-lod/**`、其他车系、`apps/web/**`、契约、依赖与锁文件。
- **未入库**：无 `.glb` / `.png` / `.jpg`、参考照片或本机个人目录路径进入 Git。

### 6.2 仓外交付产物与实拍并排图

- 原车包目录：`E:\Workteree\SENKIRO-packs\p4-fleet\yokohama-y500\2026.12.29-1\`（7 节 GLB + `pack-index.json`）
- LOD 包目录：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\yokohama-y500\2026.12.29-1\`（14 节 `mid`/`far` GLB + `pack-index.json`）
- **终审 6 组左实右模并排图（40 采样）**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-y500-rework-r2\y500-r2-side-by-side.jpg`（2128×3446，1,413,653 字节；覆盖正面 `Y511 vs 01-front`、四分之三 `Y502 vs 02-quarter`、正侧面 `Y504 vs 03-side`、尾灯 `Y507 vs 76-lamps-tail`、4×2 头灯 `Y511 vs 75-lamps-head`、客室 `interior_b vs 08-saloon`）
- 里程碑 1 车头定形并排图（20 采样）：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-y500-rework-r2\y500-m1-sbs.jpg`
- 40 采样全套 27 张终审图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-y500-rework-r2\plates-40\`（代表图：`01-front.png`、`02-quarter.png`、`03-side.png`、`08-saloon.png`、`11-doors-open.png`、`20-mid-side.png`、`60-consist.png`、`75-lamps-head.png`、`76-lamps-tail.png`）
- 贴图、图板与米网格标定图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-y500-rework-r2\{tex\,framesheet.png,y504-grid.png}`

### 6.3 核心返修实测依据与对照结论

| 返修目标 | 实拍标定依据（`Y511` / `Y507` / `Y502` / `Y504`） | 模型实现与代表图结论 |
|---|---|---|
| **1. 前脸圆角、顶部弧拱与肩部后收** | `quarter_y507.jpg`（`493 px / 2.778 m = 177.5 px/m`）：金属天蓝 FRP 额头高 `47 px ≈ 0.265 m`，外角饱满圆弧平滑落入侧壁；`side_y504.jpg`（`hx=86.85 px/m, vy=87.0 px/m`）：FRP 竖缝在 `X≈9.52 m`（车体端 `9.48 m`），额头自 `Y=3.05 m` 向车顶平滑后收约 `0.34 m`，下巴 `Y=1.045..1.60 m` 轻度内收 `0.064 m`，最前端 `Y=1.60 m` 处 `X=9.9500 m`。 | 废除旧版竖直挤压方盒外框，在 `y500/parts.py` 子类化只读 `common/section_loft.Loft` 构造 `NoseY500(Loft)` 复合曲面 FRP 罩；同步柔化 `spec.json` 车体屋檐（`wall[1]=3.46`，4 段 `eave` 弧入 `crown=3.64`，严守宽 `2.7779 m`）；`u=0,1` 锁平切无缝衔接 `body_shell`，`u=2..4` 平面平滑收肩（`side_s: 1.000→0.938→0.794→0.552`，`roof_s: 1.000→0.82→0.64→0.44`）配 `eave_drop` 与 `loft.emit` 解析顶点法线。亮黑三窗面罩（`|z|<=1.235 m`）内退 `9 mm` 配橡胶收口，上角大圆弧 `R_z=0.435 / R_y=0.340 m` 同心紧贴蓝色额头，下角紧收 `0.045 m` 紧贴钴蓝→白金渐变腰带并去除了旧版底边伪绘深蓝条；`Y512`/`Y502` 与 `8 CARS` 改 6 段曲面贴合前窗；头灯恢复上外角紧凑 `4×2` 圆角胶囊 LED。`01-front` / `02-quarter` / `75-lamps-head` / `76-lamps-tail` / `60-consist` 复核轮廓圆润、零折面、零底角缝隙。 |
| **2. 侧面波浪涂装与门窗交点** | `y504-grid.png` 逐点米网格标定：深钴蓝至窗底（`Y≈1.91 m`）→ 腰线银白雾（`Y≈1.78 m`）→ 下缘暖柠檬黄（`Y=1.04..1.60 m`）；车头波浪全覆乘务员门 `[8.71..9.33]`，门前银 V 缺口尖 `(8.44, 2.24)`，第 1 波峰跨 1 号门楣 `X=7.46..6.84` 且下缘黄波扫过 1 号客门门扇下部，第 2 大波峰 `(5.92..5.70, 3.33)` 跨 1 号窗前缘、第 3 副波峰 `(4.76, 3.23)` 略低于 `3.33 m` 露出浅蓝幕板，窗下双圆黄波谷 `(5.84, 1.34)` 与 `(4.86, 1.50)`，窗后细波尾收于 `(3.55, 2.87)` 避开 2 号门；连结端斜波跨越端窗并延续至邻车端，4–5 号车连结处无波浪。 | `spec.json` 车头波浪面板由 `x0=4.45` 扩至 `x0=3.35 m`；`art.ps1` 按真实米坐标重绘 `Panel A`（车头 S 波浪含上部淡蓝水波光晕）、`Panel B_R`（后端）与 `Panel B_L`（前端），双侧保持一致斜向（`dX/dY<0`）；`parts.py` 新增 `_door1_wave_overlay` 为 `door_L1/R1_a/b` 叠加随门移动且严守既有 AABB 的贴面（`|z|=1.3676 m`）。`03-side`、`11-doors-open`、`20-mid-side`、`60-consist` 复核波浪与门窗交点贴合 `Y504`、开关门无穿模、4 号车 `-X` 端保持素不锈钢、全程零「M」社徽/东急标/商业广告。 |
| **3. 保留优点与商业标识红线** | 2.778 m 宽、2019+ 偏左大窗贯通门、不对称钴蓝+白金腰带、4×2 圆角胶囊头灯、水平 6 格红尾灯、无清漆拉丝/喷砂不锈钢车体 + 清漆金属蓝 FRP 前脸、单臂铝色受电弓与钴蓝车顶、莓紫客室与薰衣草灰隔板。 | `08-saloon`、`11-doors-open`、`20-mid-side`、`60-consist` 及 `y500-r2-side-by-side.jpg` 6 组并排图全部复核保持完好，零商业商标。 |

### 6.4 `2026.12.29-1` 全编组哈希与 LOD 缩减

| 号车 | 车号 | 车体 | `near` 三角面 / 字节 | `near` SHA-256 | `mid` 三角面 / 字节 | `far` 三角面 / 字节 |
|---:|---|---|---:|---|---:|---:|
| 1 | クハY512 | `lead` | 403,301 / 21,235,864 | `192b2afb308db53069ff7b55a038a5177bb3d717af9e6820850e36fbf2540c36` | 41,338 / 1,409,012 | 18,094 / 226,584 |
| 2 | デハY542 | `mid-siv-wc` | 333,158 / 20,742,132 | `3a30c262fca1972caafeb85643fa1bd556a0a76e12ccfe49a23b175f31c7177a` | 36,134 / 1,235,544 | 14,983 / 183,444 |
| 3 | デハY552 | `mid-panto` | 349,670 / 20,807,848 | `50cd37191957964dc21435bd79e64baeb1661becb5e1205a5a63f556dda455da` | 38,000 / 1,254,240 | 15,343 / 188,440 |
| 4 | サハY562 | `mid-cp` | 330,978 / 20,720,716 | `c3568ac18db515d6658a431d3965eb48b74c445fc4bf9a8b515b1558673a46b1` | 34,647 / 1,227,160 | 14,482 / 176,716 |
| 5 | サハY572 | `mid-cp`（复用绕 Y 转 180°） | — | 同 4 号车 | — | — |
| 6 | デハY582 | `mid-siv` | 335,898 / 20,742,420 | `cb56dd16067101491fb7a0179b105c4536a4b9b1b860e8ea523768f38e442e69` | 36,242 / 1,236,564 | 14,975 / 183,340 |
| 7 | デハY592 | `mid-panto-wc` | 346,926 / 20,807,520 | `463d8300e2647b67f4bcd4ba0ec4b34a022fff1de09a2f2d8efb1cfefc6da02d` | 37,892 / 1,253,288 | 15,349 / 188,544 |
| 8 | クハY502 | `lead-rear` | 403,301 / 21,235,868 | `a3d7e37369df7a2252f485e136e645b991fe8026268e4c2ea30d44dc11c15065` | 41,338 / 1,409,012 | 18,094 / 226,580 |

### 6.5 `2026.12.29-1` 验证命令、实际退出码与跳过数

| 命令 | 退出码 | 跳过数 | 结果 |
|---|---:|---:|---|
| `pwsh -NoProfile -File y500/art.ps1 -OutputDir ...\tex`（及 `-FrameSheet ...\framesheet.png`） | 0 | 0 | 全套贴图与图板生成 |
| `common/build.py --series y500`（Blender 5.3.1，7 车） | 0 | 0 | 7/7 构建导出成功 |
| `common/audit.py --series y500`（7 车） | 0 | 0 | **7/7 `AUDIT OK`**（宽 `2.7779 m`；先头长 `19.7000 m` / 中间长 `19.5000 m`；每车 16 门扇扫掠、1 走道盒、4–5 玻璃射线、接触高 `5.15 m`） |
| `common/pack.py --version 2026.12.29-1 --commit 8427237e... --manifest .../p4-fleet-d1.ts` | 0 | 0 | 7 个原车 GLB 写入 `p4-fleet\yokohama-y500\2026.12.29-1\` 并刷新 `p4-fleet-d1.ts` 对应段 |
| `node tools/fleet-lod/build.ts --series yokohama-y500 --version 2026.12.29-1` | 0 | 0 | 14 个 LOD GLB 写入 `p4-fleet-lod\yokohama-y500\2026.12.29-1\` 并刷新 `p4-fleet-lod.ts` 对应段 |
| `node tools/fleet-lod/build.ts --series yokohama-y500 --version 2026.12.29-1 --check` | 0 | 0 | **7/7 `SAME`**（字节级复现一致） |
| Khronos `gltf-validator@2.0.0-dev.3.10`（7 个原车 GLB） | 0 | 0 | **7/7 `err=0 warn=0 hint=0`** |
| Khronos `gltf-validator@2.0.0-dev.3.10`（14 个 LOD GLB） | 1（warn） | 0 | **7/7 `far.glb` 均 `err=0 warn=0 hint=0`**；**7/7 `mid.glb` 均 `err=0`**，含既有冻结 `tools/fleet-lod` 输出的 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` 警告（21–22 条/文件，与 R1 一致，本单禁改分级工具） |
| `common/review.py --samples 40 --scale 1`（全套 27 张） | 0 | 0 | 耗时 `159.2s`，取放 `E:\Workteree\.blender-render.lock` 合规；生成 `y500-r2-side-by-side.jpg`（2128×3446） |
| `npx vitest run`（`packages/rail-3d-assets`，设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 0 | **0** | **14/14 文件，519/519 用例全过，0 跳过**（含 `p4-fleet-spec.test.ts` 73、`p4-fleet-glb.test.ts` 132、`p4-fleet-lod.test.ts` 190） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | 0 | 0 | 1,795 文件 Biome 0 错 0 警；28/28 包 typecheck 通过 |
| `pnpm build` | 0 | 0 | 28/28 包构建通过（`15.994s`） |

### 6.6 仓内引用旧版 `yokohama-y500` 接线盘点（未跨区修改，供总控转 Codex 接入横滨）

| 路径 | 引用方式与版本说明 | 建议动作 |
|---|---|---|
| `packages/rail-3d-assets/src/manifests/p4-fleet-d1.ts`（L580–L1263） | 本单已更新至 `2026.12.29-1` | 随本单合入 |
| `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（L2823–L3099） | 本单已更新至 `2026.12.29-1` | 随本单合入 |
| `apps/web/tests/journey-vehicles/vehicle-views.test.tsx`（L70） | `TRANSLATED` 显式锁定 `'yokohama-y500': '2026.12.27-1'` | 需由具备 `apps/web` 写区的线在合入新包后同步改为 `'2026.12.29-1'` |
| `apps/web/src/features/vehicles/fleet-estimates.ts`（L469） | 按 `spec.json` `estimated[]` 原文键映射译文（本单保留原键值未改，零断键） | 无需改动（若需补充 R2 曲面/波浪说明可由网页线补译） |
| `apps/web/src/features/vehicles/fleet-models.ts`（L681） | 按 pack ID `'yokohama-y500'` 自动读取清单最新版 | 无需改版本号 |
| `packages/rolling-stock/src/{catalog.ts,seat-layout/data/yokohama-y500.ts,seat-layout/index.ts}` 与 `tests/seat-layout-data.test.ts` | 静态席位与车型目录，不绑定包版本 | 无需改动 |

- **未核实 / 未运行项**：浏览器运行时实机加载 `2026.12.29-1` 原车与 LOD 包、真机帧率与显存实测、`apps/web` 端 `vehicle-views.test.tsx` 与 e2e（因本单严禁修改 `apps/web`）、`60-consist.png` 中 5 号车绕 Y 轴 180° 旋转（`common/review.py` 不支持单车旋转）。

---

## 7. JR 东海 315 系（中央本线，C6 编成，8 辆 0 番台）

- **Status**: `READY_FOR_MERGE`（M1 定形与 M2 40-spp 终审 5 组并排图均经主控目视放行）
- **Branch**: `gm/p4-d1-315`
- **Source Commit (`builtFrom.commit`)**: `d77cdda925db9aafa258014632d1a077cdd6948d`（干净起点 `b67a34a8`，合入 `integration/phase-4-gemini` `f21b1a23`）
- **Pack Version**: 原车 `2026.12.29-1` / 分级 `2026.12.29-1`
- **Model Used**: Gemini

### 7.1 Owned Paths Check（`jr-central-315`）

改动全部严格限定在派单写区内：

- `packages/rail-3d-assets/blender-src/p4-fleet/315/{spec.json,parts.py,bogie_315.py,cab_315.py,displays.json,art.ps1,shots.json}`
- `packages/rail-3d-assets/src/manifests/p4-fleet-d1.ts`（在 `// new series go above` 上方追加 `jr-central-315` 段，保留既有 `jr-west-323` 与 `yokohama-y500` 段未动）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅经 `node tools/fleet-lod/build.ts --series jr-central-315 --version 2026.12.29-1` 追加 `jr-central-315` 段）
- `docs/dispatch/reports/p4-fleet-batch-3-d1.md`（追加本章节，保留前 6 节未动）
- **未改动**：`p4-fleet/common/` 已有文件、`tools/fleet-lod/**`、其他车系、`apps/web/**`（含 `fleet-estimates.ts`）、契约、依赖与锁文件。
- **未入库**：无 `.glb` / `.png` / `.jpg`、参考照片或本机个人目录路径进入 Git。

### 7.2 仓外交付产物与实拍并排图

- 原车包目录：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-central-315\2026.12.29-1\`（5 节唯一车体 GLB + `pack-index.json`）
- LOD 包目录：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-central-315\2026.12.29-1\`（10 节 `mid`/`far` GLB + `pack-index.json`）
- **终审 5 组左实右模并排图（40 采样）**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-315\315-side-by-side.jpg`（1,261,618 字节；覆盖正面 `C6 vs 01-front`、四分之三 `Kuha314-4 vs 02-quarter`、正侧面 `Moha315-508 vs 20-mid-side`、头尾灯 `C5/C4 vs 75-lamps-head & 76-lamps-tail`、客室与驾驶室 `Kuha315-3041 / Kuha314-4 vs 08-saloon & 07-cab`）
- 里程碑 1 车头定形并排图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-315\315-m1-sbs.jpg`
- 40 采样全套 25 张终审图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-315\plates-40\`（代表图：`01-front.png`、`02-quarter.png`、`03-side.png`、`07-cab.png`、`08-saloon.png`、`11-doors-open.png`、`20-mid-side.png`、`30-panto.png`、`31-lead-rear.png`、`32-toilet-end.png`、`60-consist.png`、`70-sign-front.png`、`71-sign-side.png`、`72-screens-door.png`、`75-lamps-head.png`、`76-lamps-tail.png`）
- 贴图与图板：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-315\{tex\,framesheet.png}`
- 参考照片（仅本机对照观察）：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-315\refs\`（15 张 Wikimedia Commons 实拍）

#### 编组映射（1 号车朝名古屋方向 `+X`，8 辆 0 番台 C6 编成）

| 号车 | 车号 | 车体 GLB | 车长 (m) | 车宽 (m) | 最高点 (m) | 三角面 (`near`) | 字节 (`near`) | `near` SHA-256 | `mid` 三角面 / 字节 | `far` 三角面 / 字节 | 说明 |
|---:|---|---|---:|---:|---:|---:|---:|---|---:|---:|---|
| 1 | クハ314-6 | `lead.glb` | 19.6700 | 2.9499 | 3.972 | 422,668 | 20,741,416 | `94ccd5dc30d78524f294519f95bd546401aef6c6b6cbe070e25f92c839454483` | 48,123 / 1,476,496 | 23,761 / 319,108 | Tc' 先头车、无障碍卫生间（L 侧实体无窗）+ R 侧轮椅位、44 座、蓝牌 `1` |
| 2 | モハ315-506 | `mid-panto.glb` | 19.6000 | 2.9501 | 5.150 | 374,736 | 20,613,984 | `78acf57e88ff972b2039916357adfbb2a7479c2845175f1ea9c0f18027b06d50` | 44,629 / 1,308,708 | 21,052 / 234,008 | M2 动力车、C-DT69、单臂受电弓、`弱冷房車` 贴纸、蓝牌 `2` |
| 3 | モハ315-6 | `mid-panto-m1.glb` | 19.6000 | 2.9501 | 5.150 | 374,736 | 20,613,984 | `1fb20e3e0b29687648dd2a66ce668dcef80efe962af4b4fa2e653ca077fbef97` | 44,629 / 1,308,704 | 21,052 / 234,012 | M1 动力车、C-DT69、单臂受电弓、标准空调、蓝牌 `3`（6/7 号车复用） |
| 4 | サハ315-506 | `mid.glb` | 19.6000 | 2.9501 | 3.972 | 357,152 | 20,508,692 | `610ab9222e2c53fa6f449d1425fb1c20fbfc78b5f9fe734df5e1b5c805bc34bc` | 40,551 / 1,281,040 | 19,453 / 219,772 | T2 拖车、C-TR257、无受电弓、蓝牌 `4`（5 号车复用） |
| 5 | サハ315-6 | `mid.glb` | 19.6000 | 2.9501 | 3.972 | — | — | 同 4 号车 | — | — | 运行时复用 `mid.glb` |
| 6 | モハ315-506 | `mid-panto-m1.glb` | 19.6000 | 2.9501 | 5.150 | — | — | 同 3 号车 | — | — | 运行时复用 `mid-panto-m1.glb` |
| 7 | モハ315-6 | `mid-panto-m1.glb` | 19.6000 | 2.9501 | 5.150 | — | — | 同 3 号车 | — | — | 运行时复用 `mid-panto-m1.glb` |
| 8 | クハ315-6 | `lead-rear.glb` | 19.6700 | 2.9499 | 3.972 | 425,962 | 20,965,752 | `e9197654e5eab85760d8f67803f8276698caefb8523e728357ff5af14d44013c` | 48,810 / 1,569,836 | 24,147 / 321,352 | Tc 尾端先头车（编组绕 Y 转 180°）、无卫生间、端席优先席 + 轮椅位、双侧端窗、蓝牌 `8` |

### 7.3 尺寸、实拍像素标定与不锈钢/清漆核查

- **官方尺寸**：连结面距 `20,100 mm`、转向架中心距 `13,800 mm`（`±6.90 m`）、固定轴距 `2,100 mm`、轨距 `1,067 mm`、车顶高 `3,630 mm`、车体宽 `2,950 mm`（平直不锈钢壁；含雨槽/把手最大宽 `2,978 mm`）、车体长由国土交通省悬出距推算为先头 `19,670 mm` / 中间 `19,600 mm`、3 门节距 `[-6.70, 0.00, +6.70] m`（开口 `1,300 mm`）、扉间三连窗 `800 + 1,600 + 800 mm`（中梃 `310 mm`，`y=1.960..2.850 m`）。客室地板高采用 `common/saloon_moulded.py` 常量 `1.13 m`（比官方 `1,140 mm` 低 `10 mm`，已于 `spec.json` `estimated` 如实说明）。
- **前脸实拍标定与 M2 精修**：基于 `Series315_C6.jpg`（`hx=516.6 px/m, vy=525.0 px/m`，纵横比差 `1.6%`）及 `JR_Central_315_C5-C4_20220313.jpg`、`JR_C315_01_Kuha314-4_20220313.jpg`，子类化 `common/section_loft.Loft` 构造 `Nose315` 暖白珠光 FRP 复合弧面车头。按 M1 放行意见完成 2 处精修并直入 M2：（1）移除车头下缘深色横带，改由连续 `front_white` 曲面自然过渡至灰排障裙板上沿；（2）校准前脸三条橙带（宽带 `1.797..1.915 m`、`118 mm`；中带 `1.733..1.771 m`；底带 `1.685..1.709 m`）与长圆灯框（`|z|=0.740..1.162 m, y=1.617..1.813 m`，外侧圆白 LED 前照灯 + 内侧水平暗红/鲜红矩阵尾灯）的咬合比例，与 `C5/C6` 对齐。
- **不锈钢与清漆规则核查**：属「不锈钢车带涂装前脸」，`audit` 未写 `steel: false`；全车 5 个 GLB 均保留无清漆 `brushed` 与 `dull`。仅前脸涂装 FRP/裙板材质标 `"paint": true` 且清漆在 `0.85–1.0`（`front_white` `0.92`、`front_orange` `0.92`、`front_black` `0.90`、`front_skirt` `0.86`）；侧带 `stripe_orange`、`film_white` 为无清漆贴膜。
- **方向幕与商业标识红线**：`displays.json` `series: "315"`，默认真实列车为 JR 东海 2026-03 时刻表平日名古屋 `09:23` 8 番线发 **快速 `Rapid` → 中津川 `Nakatsugawa`**（前 `80×32` 双屏、侧 `176×32` 精准 `5.50:1` 方点屏、门上 `1280×720` LCD）；全车零 JR 标、零公司徽标、零第三方商业广告。

### 7.4 验证命令、实际退出码与跳过数（`jr-central-315`）

| 命令 | 退出码 | 跳过数 | 结果 |
|---|---:|---:|---|
| `pwsh -NoProfile -File 315/art.ps1 -OutputDir ...\tex`（及 `-FrameSheet ...\framesheet.png`） | 0 | 0 | 全套贴图（含 `クハ314-6` / `モハ315-506` / `モハ315-6` / `サハ315-506` / `クハ315-6`、蓝牌 `1/2/3/4/8`、三角纹座椅与地板、原创海报）与图板生成 |
| `common/build.py --series 315`（Blender 5.3.1，5 车） | 0 | 0 | 5/5 构建导出成功 |
| `common/audit.py --series 315`（5 车） | 0 | 0 | **5/5 `AUDIT OK`**（`lead` / `lead-rear` `width 2.9499 / length 19.6700`，其余 `width 2.9501 / length 19.6000`；每车 12 门扇扫掠、1 走道盒、6–8 玻璃射线、接触高 `5.15 m`） |
| `common/review.py --samples 40 --scale 1`（全套 25 张） | 0 | 0 | 耗时 `377.2s`，合规取放 `E:\Workteree\.blender-render.lock`；合成 5 组终审并排拼图 `315-side-by-side.jpg`（1,261,618 字节） |
| `common/pack.py --version 2026.12.29-1 --commit d77cdda9... --manifest .../p4-fleet-d1.ts` | 0 | 0 | 5 个原车 GLB 写入 `p4-fleet\jr-central-315\2026.12.29-1\` 并追加 `p4-fleet-d1.ts` 对应段 |
| `node tools/fleet-lod/build.ts --series jr-central-315 --version 2026.12.29-1` | 0 | 0 | 10 个 LOD GLB 写入 `p4-fleet-lod\jr-central-315\2026.12.29-1\` 并追加 `p4-fleet-lod.ts` 对应段 |
| `node tools/fleet-lod/build.ts --series jr-central-315 --version 2026.12.29-1 --check` | 0 | 0 | **5/5 `SAME`**（字节级复现一致） |
| Khronos `gltf-validator@2.0.0-dev.3.10`（5 个打包原车 GLB） | 0 | 0 | **5/5 `err=0 warn=0 hint=0`** |
| Khronos `gltf-validator@2.0.0-dev.3.10`（10 个 LOD GLB，附测） | 0（原包口径） | 0 | **5/5 `far.glb` 均 `err=0 warn=0 hint=0`**；**5/5 `mid.glb` 均 `err=0`**，含既有冻结 `tools/fleet-lod` 输出的 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` 警告（16–18 条/文件） |
| `npx vitest run --maxWorkers=2`（`packages/rail-3d-assets`，设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 0 | **0** | **14/14 文件，542/542 用例全过，0 跳过**（含 `p4-fleet-spec.test.ts` 78、`p4-fleet-glb.test.ts` 139、`p4-fleet-lod.test.ts` 201） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | 0 | 0 | 1,798 文件 Biome 0 错 0 警；28/28 包 typecheck 通过 |
| `pnpm build` | 0 | 0 | 28/28 包构建通过（`19.87s`） |

- **未核实 / 未运行项**：浏览器运行时实机加载 `jr-central-315` `2026.12.29-1` 原车与 LOD 包、真机帧率与显存实测、`side_led` 运行时车号动态替换、`apps/web` 接线与译文表登记（本单严禁修改 `apps/web` 与 `fleet-estimates.ts`）。

## 8. 东京地铁 17000 系（有乐町线・副都心线，17105F 编成，10 辆）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `gm/p4-d1-metro-17000`
- **Source Commit (`builtFrom.commit`)**: `0829b28c5bb7779bd7a2e39ddf49603bbb8407f2`（里程碑 1 提交 `90ee8cce`，合并同步 `integration/phase-4-gemini` `69a24d5e`）
- **Pack Version**: 原车 `2026.12.29-1` / 分级 `2026.12.29-1`
- **Series ID**: `tokyo-metro-17000`（与 `packages/rolling-stock/src/seat-layout/data/tokyo-metro-17000.ts` `metro-17000-10car` 严格一致）
- **Model Used**: Gemini

### 8.1 Owned Paths Check（`tokyo-metro-17000`）

改动全部严格限定在派单写区内：

- `packages/rail-3d-assets/blender-src/p4-fleet/metro-17000/{art.ps1,displays.json,parts.py,shots.json,spec.json}`
- `packages/rail-3d-assets/src/manifests/p4-fleet-d1.ts`（追加 `tokyo-metro-17000` 段，保留既有 `jr-west-323` 与 `yokohama-y500` 段未动）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅经 `tools/fleet-lod/build.ts --series tokyo-metro-17000 --version 2026.12.29-1` 追加 `tokyo-metro-17000` 段）
- `docs/dispatch/reports/p4-fleet-batch-3-d1.md`（追加本章节）
- **未改动**：`p4-fleet/common/` 已有文件、`tools/fleet-lod/**`、`apps/web/src/features/vehicles/fleet-estimates.ts`、其他车系、契约、依赖与锁文件。
- **未入库**：无 `.glb` / `.png` / `.jpg`、参考照片或本机用户目录路径进入 Git。

### 8.2 仓外交付产物与实拍并排图

- 原车包目录：`E:\Workteree\SENKIRO-packs\p4-fleet\tokyo-metro-17000\2026.12.29-1\`（5 节 GLB + `pack-index.json`）
- LOD 包目录：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\tokyo-metro-17000\2026.12.29-1\`（10 节 `mid`/`far` GLB + `pack-index.json`）
- **终审 5 组左实右模并排图（40 采样）**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-17000\metro-17000-side-by-side.jpg`（2400×3238，1,269.9 KB；覆盖正面 `17101 vs 01-front`、四分之三 `17105F vs 02-quarter`、先头/中间正侧面 `17103/17303 vs 03-side/20-mid-side`、头/尾灯组 `49° 椭圆灯框 vs 77/78`、客室 `inside.jpg vs 08-saloon`）
- 里程碑 1 车头定形并排图（20 采样，主控复核通过）：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-17000\metro-17000-m1-sbs.jpg`
- 40 采样全套 25 张终审图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-17000\plates-40\`（含 `01-front`、`02-quarter`、`03-side`、`07-cab`、`08-saloon`、`11-doors-open`、`20-mid-side`、`30-panto`、`31-panto-rear`、`32-lead-rear-quarter`、`60-consist`、`70-sign-front`、`71-sign-side`、`72-screens-door`、`75-78` 灯组）
- 贴图与图板：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-17000\{art\,frame-sheet.png}`

### 8.3 10 辆编组映射（17105F，1 号车朝新木场 / 元町・中华街方向 `+X`）与 LOD 缩减

| 号车 | 车号 | 车体 GLB | 车长 / 宽 / 最高点 (m) | `near` 三角面 / 字节 | `near` SHA-256 | `mid` 三角面 / 字节 | `far` 三角面 / 字节 | 说明 |
|---:|---|---|---|---:|---|---:|---:|---|
| 1 | `17105` | `lead.glb` | 20.005 / 2.800 / 4.022 | 473,296 / 21,274,988 | `828787212610f5e432f73b50b6d917ae134bf5fe604c8b507c1bfdb35bbb86ea` | 53,320 / 1,694,556 | 25,246 / 334,892 | Tc1 先头车、4 门、FS781 摇枕台车、复合曲面车头 |
| 2 | `17205` | `mid-panto.glb` | 19.500 / 2.800 / 5.150 | 403,538 / 20,731,764 | `0642be466d1dc55a6ca248fb60e5be0053656b59e5dbd094225980bc43ecead3` | 46,687 / 1,278,928 | 20,835 / 224,900 | M1 动力车、`+X` 端 PT7174-B 单臂弓 + 避雷器 + 双接线盒 |
| 3 | `17305` | `mid.glb` | 19.500 / 2.800 / 4.022 | 388,710 / 20,631,496 | `574f9259c7cfb162f74ce6a62d67c4093d31841d417598cc27c5924e3a1b2f59` | 44,364 / 1,258,748 | 20,268 / 219,756 | M2/T 无弓中间车（5、6、8 号车复用） |
| 4 | `17405` | `mid-panto.glb`（复用） | 19.500 / 2.800 / 5.150 | — | 同 2 号车 | — | — | M1 动力车，复用 `mid-panto.glb` |
| 5–6, 8 | `17505/17605/17805` | `mid.glb`（复用） | 19.500 / 2.800 / 4.022 | — | 同 3 号车 | — | — | 无弓中间车，复用 `mid.glb` |
| 7, 9 | `17705/17905` | `mid-panto-rear.glb` | 19.500 / 2.800 / 5.150 | 403,538 / 20,731,812 | `d55a5a447e5ae69b50919cc7f599a8db281147b106ce447f5a716016e7927cd3` | 46,667 / 1,278,888 | 20,842 / 224,880 | M1 动力车、`-X` 端反向 PT7174-B 单臂弓（7 号车复用） |
| 10 | `17005` | `lead-rear.glb` | 20.005 / 2.800 / 4.022 | 473,296 / 21,274,988 | `5b13a65ee315bfb3a60d7c54a6f83107e4e8ad2f9a0bc440c7d7ac7ed084dcca` | 53,320 / 1,694,556 | 25,246 / 334,896 | Tc2 尾端先头车（编组绕 Y 转 180°）、`17005` 车号贴花 |

### 8.4 材质清漆核查与 40 采样实拍对照

- **裸金属与清漆三分类合规**：车体保留无清漆拉丝/喷砂金属（`brushed`、`dull`，未写 `"steel": false`）；前脸涂装材质（`front_silver`、`front_brown`、`front_yellow`、`front_white`、`front_mask`）均标 `"paint": true`、clearcoat `0.90–0.94` / roughness `0.05–0.06` 且仅用于 `lead`/`lead-rear` 的 `cab_front_assembly`；侧面色带为无清漆 `stripe_*`。
- **实拍 / 模型 / 结论对照**：
  - **正面与四分之三（`01-front` / `02-quarter` / `32-lead-rear-quarter`）**：`Nose17000(Loft)` 复合曲面额顶与 ~19° 上风挡平滑过渡至车顶（车长精准 `20.0050 m`），暖茶 `#cb5c2a` + 细白 + 金黄 `#edb91c` U 型色带、非对称 3 片风挡与贯通门竖缝、单斜雨刷、凹腔柴田车钩与连续银色包覆下裙均与 `17101`/`17105F` 实拍高度一致。
  - **49° 斜置椭圆复古灯组（`75-78`）**：按 M1 放行意见将椭圆灯眶倾角由 35.5° 调陡至 49.3°（长短轴比 1.28:1）并改为贴合 Loft 曲面的双环深黑底碗彻底消除底漆透色；外大内小双圆 LED 头灯与下缘弧形红尾灯切换清晰。
  - **正侧面与开门（`03-side` / `20-mid-side` / `11-doors-open`）**：先头 4.82 m / 中间 4.87 m 4 门节距、门间双窗与端窗、门处断开的腰带、FS781 摇枕台车、居中 5.20 m 空调及全套开关门扫掠均无穿模。
  - **客室、驾驶室、受电弓与屏幕（`08-saloon` / `07-cab` / `30-panto` / `71-sign-side` / `72-screens-door` / `60-consist`）**：亮金黄靠背 + 深炭灰坐垫 + 深石板灰地板 + 磨砂白隔板 + 深红三角吊环贴合 `inside.jpg`；驾驶室双屏与主控台清晰无遮挡；PT7174-B 单臂受电弓（接触高 `5.15 m`）配白避雷器与双灰接线盒贴合 `panto_17202.jpg`；`160×32` 侧面全彩 LED（`各駅停車 LOCAL | Y24 | 新木場 SHIN-KIBA`）与门顶双联 16:9 LCD（左原创礼仪页 + 右 `Y21 月島 Tsukishima`）锐利正向。
  - **商业标识红线**：全车 25 张 40-spp 终审图及 5 组并排图复核确认零东京地铁心形「M」标、零第三方商业广告。

### 8.5 验证命令、实际退出码与跳过数（`tokyo-metro-17000`）

| 命令 | 退出码 | 跳过数 | 结果 |
|---|---:|---:|---|
| `pwsh -NoProfile -File metro-17000/art.ps1 -OutputDir <ev>\art`（及 `-FrameSheet`） | 0 | 0 | 全部贴图与图板生成 |
| `common/build.py --series metro-17000`（Blender 5.3.1，5 车） | 0 | 0 | **5/5 构建导出成功** |
| `common/audit.py --series metro-17000`（5 车） | 0 | 0 | **5/5 `AUDIT OK`**（宽 `2.7999–2.8000 m`，先头长 `20.0050 m` / 中间长 `19.5000 m`，每车 16 门扇扫掠、1 走道盒、7–8 玻璃射线、接触高 `5.150 m`） |
| `common/review.py --samples 40 --scale 1`（全套 25 张） | 0 | 0 | 耗时 `159.4s`，原子取放 `E:\Workteree\.blender-render.lock`；合成 `metro-17000-side-by-side.jpg`（2400×3238） |
| `common/pack.py --version 2026.12.29-1 --commit 0829b28c... --manifest .../p4-fleet-d1.ts` | 0 | 0 | 5 个原车 GLB 写入 `p4-fleet\tokyo-metro-17000\2026.12.29-1\` 并刷新 `p4-fleet-d1.ts` |
| `node tools/fleet-lod/build.ts --series tokyo-metro-17000 --version 2026.12.29-1` | 0 | 0 | 10 个 LOD GLB 写入 `p4-fleet-lod\tokyo-metro-17000\2026.12.29-1\` 并刷新 `p4-fleet-lod.ts` |
| `node tools/fleet-lod/build.ts --series tokyo-metro-17000 --version 2026.12.29-1 --check` | 0 | 0 | **5/5 `SAME`**（字节级复现一致） |
| Khronos `gltf-validator@2.0.0-dev.3.10`（5 个打包原车 GLB） | 0 | 0 | **5/5 `errors=0 warnings=0 hints=0`** |
| `npx vitest run --maxWorkers=2`（`packages/rail-3d-assets`，设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 0 | **0** | **14/14 文件，542/542 用例全过，0 跳过**（含 `p4-fleet-spec.test.ts` 78、`p4-fleet-glb.test.ts` 139、`p4-fleet-lod.test.ts` 201） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | 0 | 0 | 1,801 文件 Biome 0 错 0 警；28/28 包 typecheck 通过（`23.37s`） |

- **未运行 / 未核实项**：`pnpm build`（本单按主控收官指令跑 `vitest` + `pnpm check`）、浏览器运行时实机加载本批 `2026.12.29-1` 原车与 LOD 包、真机帧率与显存实测、`apps/web` 端接线与 `fleet-estimates.ts` 译文登记（本单严禁修改 `apps/web`）。

## 9. 东京地铁 18000 系（半藏门线，18101F 编成，10 辆固定编组）

- **Status**: `READY_FOR_MERGE`（M1 定形并排图已过主控目视放行，M2 全编组 40-spp 终审 5 组并排图、LOD、`vitest` 与 `pnpm check` 全绿）
- **Branch**: `gm/p4-d1-metro-18000`
- **Source Commit (`builtFrom.commit`)**: `8ec1a7feff72028822d359a1b60e6b39ce785fc8`（干净起点 `51468e93`，合入 `integration/phase-4-gemini` `23aaaa32`）
- **Pack Version**: 原车 `2026.12.29-1` / 分级 `2026.12.29-1`
- **Model Used**: Gemini

### 9.1 Owned Paths Check（`tokyo-metro-18000`）

改动全部严格限定在派单写区及主控 M2 授权范围内：

- `packages/rail-3d-assets/blender-src/p4-fleet/metro-18000/{art.ps1,bogie_18000.py,cab_desk.py,displays.json,parts.py,shots.json,spec.json}`
- `packages/rail-3d-assets/src/manifests/p4-fleet-d1.ts`（在 `// new series go above` 上方追加 `tokyo-metro-18000` 段，保留既有 `jr-west-323`、`yokohama-y500` 与 `jr-central-315` 段未动）
- `packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（仅经 `node tools/fleet-lod/build.ts --series tokyo-metro-18000 --version 2026.12.29-1` 追加 `tokyo-metro-18000` 段）
- `docs/dispatch/reports/p4-fleet-batch-3-d1.md`（追加本章节，保留前 7 节未动）
- **未改动**：`p4-fleet/common/` 已有文件、`tools/fleet-lod/**`、其他车系、`apps/web/**`（含 `fleet-estimates.ts`）、契约、依赖与 `pnpm-lock.yaml`。
- **未入库**：无 `.glb` / `.png` / `.jpg`、参考照片或本机个人目录路径进入 Git。

### 9.2 仓外交付产物与实拍并排图

- 原车包目录：`E:\Workteree\SENKIRO-packs\p4-fleet\tokyo-metro-18000\2026.12.29-1\`（5 节唯一车体 GLB + `pack-index.json`）
- LOD 包目录：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\tokyo-metro-18000\2026.12.29-1\`（10 节 `mid`/`far` GLB + `pack-index.json`）
- **终审 5 组左实右模并排图（40 采样）**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-18000\metro-18000-side-by-side.jpg`（1,232,549 字节；覆盖正正面 `18001 vs 01-front`、四分之三 `18007F vs 02-quarter`、先头+中间受电弓正侧面 `18001/18201 vs 03-side & 20-mid-side`、头尾灯近景 `18101/18112 vs 77-lamp-close & 78-lamp-close-rear`、客室与门上双 LCD/驾驶室 `commons_inside & commons_lcd vs 08-saloon & 72-screens-door & 07-cab`）
- 里程碑 1 车头定形并排图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-18000\metro-18000-m1-sbs.jpg`
- 40 采样全套 21 张终审图：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-18000\plates-40\`（含 `01-front`、`02-quarter`、`03-side`、`04-front-detail`、`05-roof`、`06-underside`、`07-cab`、`08-saloon`、`11-doors-open`、`20-mid-side`、`21-mid-plain-side`、`22-weakac-side`、`30-panto`、`31-lead-rear`、`70-sign-front`、`71-sign-side`、`72-screens-door`、`75-lamps-head`、`76-lamps-tail`、`77-lamp-close`、`78-lamp-close-rear`）
- 贴图与图板：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-18000\{art\,framesheet.png}`
- 参考照片（仅本机对照观察）：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-fleet-metro-18000\refs\`（18 张实拍）

#### 编组映射（1 号车 `18101` 朝涩谷/中央林间方向 `+X`，10 辆固定编组 `18101F`）

| 号车 | 车号 | 车体 GLB | 车长 (m) | 车宽 (m) | 最高点 (m) | 三角面 (`near`) | 字节 (`near`) | `near` SHA-256 | `mid` 三角面 / 字节 | `far` 三角面 / 字节 | 说明 |
|---:|---|---|---:|---:|---:|---:|---:|---|---:|---:|---|
| 1 | 18101 | `lead.glb` | 20.0047 | 2.7800 | 4.036 | 399,870 | 21,181,716 | `8d6bcffc0d299c927a79b2bc373814c87e28d6b13011b8305febb06a4e6965af` | 40,607 / 1,495,700 | 18,080 / 256,988 | CT1 先头车、45 座 + 端位自由空间、前脸银字 `18101`、牌号 `1`、无受电弓 |
| 2 | 18201 | `mid-panto.glb` | 19.5000 | 2.7800 | 4.920 | 343,322 | 20,683,248 | `10b1026e3fbf97053c15cdcaa1fcea709b16763b83f273b7d497c9fa25ffeecc` | 37,129 / 1,294,808 | 15,123 / 191,616 | M1 动力车、51 座 + 自由空间、裸铝单臂受电弓、FS-781 动力台车、牌号 `2`（4/7 号车复用） |
| 3 | 18301 | `mid.glb` | 19.5000 | 2.7800 | 4.036 | 327,926 | 20,609,020 | `2238bfefc9527f5e5df03eb7e6a27b01eea62d100a87043184180074130e8be9` | 33,938 / 1,267,016 | 14,206 / 178,460 | M2/T 无弓中间车、51 座 + 自由空间、牌号 `3`（5/6/8 号车复用） |
| 4 | 18401 | `mid-panto.glb` | 19.5000 | 2.7800 | 4.920 | — | — | 同 2 号车 | — | — | 运行时复用 `mid-panto.glb`（带受电弓） |
| 5 | 18501 | `mid.glb` | 19.5000 | 2.7800 | 4.036 | — | — | 同 3 号车 | — | — | 运行时复用 `mid.glb` |
| 6 | 18601 | `mid.glb` | 19.5000 | 2.7800 | 4.036 | — | — | 同 3 号车 | — | — | 运行时复用 `mid.glb` |
| 7 | 18701 | `mid-panto.glb` | 19.5000 | 2.7800 | 4.920 | — | — | 同 2 号车 | — | — | 运行时复用 `mid-panto.glb`（带受电弓） |
| 8 | 18801 | `mid.glb` | 19.5000 | 2.7800 | 4.036 | — | — | 同 3 号车 | — | — | 运行时复用 `mid.glb` |
| 9 | 18901 | `mid-panto-weakac.glb` | 19.5000 | 2.7800 | 4.920 | 343,330 | 20,683,376 | `913acac1ca7c1cf910d8575876d3ba4d37c5428ff5022b00c69dfe1c11cfdaf3` | 37,137 / 1,294,928 | 15,131 / 191,724 | M1 动力车、51 座 + 自由空间、单臂受电弓 + 双侧 `弱冷房車` 贴纸、牌号 `9` |
| 10 | 18001 | `lead-rear.glb` | 20.0047 | 2.7800 | 4.036 | 399,870 | 21,181,716 | `02a1f927ffaa714959f9317cc4aabb4fa07f91e6fb3f816bca4a6fc56000b822` | 40,607 / 1,495,700 | 18,080 / 256,992 | CT2 尾端先头车（编组绕 Y 转 180°）、45 座 + 自由空间、前脸银字 `18001`、牌号 `10` |

### 9.3 尺寸、实拍像素标定与裸金属/清漆核查

- **官方尺寸与编组**：车体长先头 `20,005 mm` / 中间 `19,500 mm`（连结面距 `20,470 / 20,000 mm`），车体宽 `2,780 mm`，屋顶高 `3,635 mm`，空调顶 `4,022 mm`（天线顶 `4,036 mm`），轨距 `1,067 mm`，每侧 4 对开客室门（门宽 `1.30 m`，节距 `4.74 m`：`[-7.11, -2.37, +2.37, +7.11] m`，由正侧实拍 `railfile_18201a.jpg` `60.1 px/m` 与 `railfile_18001a.jpg` `57.7 px/m` 解算）。客室座椅按官方先头 45 席 / 中间 51 席与车端自由空间布置，紫色渐变绒面、紫蓝优先席、淡紫玻璃袖隔板、紫色吊环与紫色点纹地板对齐 `commons_inside.jpg`。
- **前脸与灯组实拍标定**：基于正前 `resp_front_1640269.jpg`（`100.0 px/m`, `y_rail=412`）、日光四分之三 `commons_18007_qtr.jpg`、头灯 `commons_18101_front.jpg` 与尾灯 `tail_18112.jpg`，子类化 `common/section_loft.Loft` 构造 `Nose18000`：浅紫 U 形面罩、偏左贯通门（右缝压中心线 `z=0.00 m`）、三段紫前围（浅紫 / 中紫带银字车号 / 深皇家紫）、上斜锐角熏黑灯腔（上侧 4 粒矩形阶梯白光 LED 头灯；尾灯模式中下斜红条 + 底缘 6 粒弧排红点）、银色脸颊与突出银唇、一体式银色 U 形裙板与柴田密接钩。M2 复查 `71-sign-side.png` 捕获并修复侧面 LED 外框共面遮挡（`case[2] 1.4765 → 1.4750`, `z 1.4785 → 1.4780`），全套重导并通过审计验证。
- **裸金属与清漆三分类核查**：属「无清漆裸金属车体 + 涂装前脸面罩」，`audit` 未写 `steel: false`；全车 5 个 GLB 均保留无清漆 `brushed` 与 `dull`。涂装前脸与裙板材质均标 `"paint": true` 且清漆在 `0.85–1.0`（`front_lavender` `0.92`、`front_purple_mid` `0.92`、`front_purple_deep` `0.94`、`front_silver` `0.92`、`front_skirt` `0.88`、`front_mask` `0.94`）；侧面双色腰带 `stripe_purple` / `stripe_pale` 为无清漆贴膜。
- **方向幕与商业标识红线**：`displays.json` `series: "metro-18000"`，默认一致列车为半藏门线·田园都市线平日 `73S` **急行 `Express` `[DT27]` 中央林間**（渋谷 `DT01` `20:33` 発 → 次駅 三軒茶屋 `DT03`，前运行号 `48×32`、前/侧方向幕 `160×32` 精准 `5.00:1` 方点、门上双联 `1280×720` LCD）；全车零东京地铁心形「M」标、零商业广告（左 LCD 与客室海报均为原创礼仪宣传画）。

### 9.4 验证命令、实际退出码与跳过数（`tokyo-metro-18000`）

| 命令 | 退出码 | 跳过数 | 结果 |
|---|---:|---:|---|
| `pwsh -NoProfile -File metro-18000/art.ps1 -OutputDir ...\art`（及 `-FrameSheet ...\framesheet.png`） | 0 | 0 | 20 张原创贴图（含 `18101..18001` 车号、牌号 `1–10`、`弱冷房車`、乘务员室斜切腰带、紫渐变座椅、双 LCD 与原创海报）与图板生成 |
| `common/build.py --series metro-18000`（Blender 5.3.1，5 车） | 0 | 0 | 5/5 构建导出成功 |
| `common/audit.py --series metro-18000`（5 车） | 0 | 0 | **5/5 `AUDIT OK`**（`lead`/`lead-rear` `width 2.7800 / length 20.0047`，其余 `width 2.7800 / length 19.5000`；每车 16 门扇扫掠、1 走道盒、4–5 玻璃射线、接触高 `4.9200 m`） |
| `common/review.py --samples 40 --scale 1`（全套 21 张 + `sideSign` 修复重渲 5 张） | 0 | 0 | 全套 `120.0s` + 修复重渲 `40.7s`，均核对 `.full-test.lock` 与内存并原子取放 `E:\Workteree\.blender-render.lock`；合成 5 组终审并排图 `metro-18000-side-by-side.jpg`（1,232,549 字节） |
| `common/pack.py --version 2026.12.29-1 --commit 8ec1a7fe... --manifest .../p4-fleet-d1.ts` | 0 | 0 | 5 个原车 GLB 写入 `p4-fleet\tokyo-metro-18000\2026.12.29-1\` 并追加 `p4-fleet-d1.ts` 对应段 |
| `node tools/fleet-lod/build.ts --series tokyo-metro-18000 --version 2026.12.29-1` | 0 | 0 | 10 个 LOD GLB 写入 `p4-fleet-lod\tokyo-metro-18000\2026.12.29-1\` 并追加 `p4-fleet-lod.ts` 对应段 |
| `node tools/fleet-lod/build.ts --series tokyo-metro-18000 --version 2026.12.29-1 --check` | 0 | 0 | **5/5 `SAME`**（字节级复现一致） |
| Khronos `gltf-validator`（5 个打包原车 GLB） | 0 | 0 | **5/5 `err=0 warn=0 hint=0`** |
| Khronos `gltf-validator`（10 个打包 LOD GLB，附测） | 0（原包口径） | 0 | **5/5 `far.glb` 均 `err=0 warn=0 hint=0`**；**5/5 `mid.glb` 均 `err=0`**，含既有冻结 `tools/fleet-lod` 输出的 `MESH_PRIMITIVE_GENERATED_TANGENT_SPACE` 警告（20–22 条/文件） |
| `npx vitest run --maxWorkers=2`（`packages/rail-3d-assets`，设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 0 | **0** | **14/14 文件，608/608 用例全过，0 跳过**（含 `p4-fleet-spec.test.ts` 93、`p4-fleet-glb.test.ts` 159、`p4-fleet-lod.test.ts` 232） |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | 0 | 0 | **1,810 文件 Biome 0 错 0 警（812ms）；28/28 包 typecheck 通过（14.08s）** |

- **未核实 / 未运行项**：`pnpm build`（本单按主控收尾指令执行 `vitest` + `pnpm check`，未跑全仓 `pnpm build`）、浏览器运行时实机加载 `tokyo-metro-18000` `2026.12.29-1` 原车与 LOD 包、真机帧率与显存实测、`apps/web` 接线与 `fleet-estimates.ts` 译文表登记（本单严禁修改 `apps/web` 与 `fleet-estimates.ts`）。
