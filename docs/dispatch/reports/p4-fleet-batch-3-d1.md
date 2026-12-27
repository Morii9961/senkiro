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

## 3. 外观返修验收（`2026.12.27-4`，Claude 总主控 21:05 退回项）

- **依据**：`E:\Workteree\SENKIRO-evidence\2026-12-27\coord-review\323-sheet.jpg`、`front_ls01.jpg`（EXIF 正置）、`quarter_ls21.jpg`、`side_m322_5.jpg`、`interior_car8.jpg`、`interior_m322_2.jpg`
- **源提交**：`dcfa4999`（`section_loft.py` 弧面车头重构）+ `b6731d72`（正反向矢量修复、眉额加宽、尾灯内收）
- **未改动 `common/`**：`common/section_loft.py` 原样调用，仅在 `323/parts.py` 子类 `Nose323(Loft)` 中叠加纵向倾角/拱额/腰腹微凸（`max X = 9.8200 m → 19.5700 m`）并做 float32 / `remove_doubles` 兼容的自定义解析法线映射。

### 3.1 仓外产出与代表图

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

### 3.2 5 项返修与 5 组并排拼图对照

| 返修项 | 实拍（`323-side-by-side.jpg` 左） | 返修模型（`323-side-by-side.jpg` 右） | 结论 |
|---|---|---|---|
| 1. 弧面车头（`section_loft.py`） | `front_ls01` / `quarter_ls21`：横纵双曲复合弧面，金属银肩顺滑回包至侧壁 | `01-front` / `02-quarter`：`Nose323(Loft)` 双首站平切衔接车身，拱额/风挡微倾/腰腹饱满，自定义法线高光顺滑无折痕；先头前柱 `9.14..9.40` 改回无清漆不锈钢 | 通过 |
| 2. 黑色面罩大圆弧 + 连贯橙色弧线 | 顶角大圆弧深灰面罩（非直角），外包亮橙色弧线并从斜灯上方横贯贯通门；下部棕+橙双细线连续回包 | `R≈0.40 m` 大圆弧深灰面罩 + 宽段平眉（`z≤0.86`），外包连贯橙色弧线与下部棕+橙双细线无缝接至侧腰线；首轮镜像的 `O 普通`、`大阪環状線`、`LS21`、`Mc 32x-21` 已翻正 | 通过 |
| 3. 斜置泪滴三联灯组 | ~19° 斜置杏仁黑框贴合曲面，外红尾灯 + 中/内下双 7-LED | `77-lamp-close` / `76-lamps-tail`：贴合 `Loft` 曲面法线，红尾灯楔形已内收进黑框，双 7-LED 分离清晰，前/尾态切换正确 | 通过（红尾灯外缘比实拍略尖窄，`76` 极近景可见橙弧斜段极细接缝波纹，正常视距不可见） |
| 4. 不锈钢色整件下裙 | 包裹式金属不锈钢色整件下裙（非浅灰方块），顶部阴影暗槽与齐平检修缝 | `cab_chin` 采用 `front_skirt`（`"paint": true`, `#b0b5ba`, `metallic=0.84`），沿 `Loft` 保险杠下沿包覆至转向架侧，带暗缝阴影槽、齐平缝线与角螺栓点，收紧 `notchHalfW=0.59` 并配电连/软管/`21` | 通过 |
| 5. 客室立柱颜色 | `interior_car8`：暖金黄色弧形扶手与立柱，暖琥珀金圆吊环+绿卡套 | `33-car8-saloon`：`handrail_orange` → `#ebc026`，`strap_orange` → `#e4a628`，新增绿色卡套 `strap_collar`（`#246c3e`） | 通过 |

- 商业标识红线复核：全车无 JR 标、无大阪环状线圆点环商标、无第三方广告。

### 3.3 返修验证与实际退出码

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

## 4. 独立复核打回精修（`2026.12.27-5`，5 项 P0/P1 全清）

- **源提交**：`7bbb80d0070a8c03293a73f909a2ad335e511408`
- **原车包**：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-west-323\2026.12.27-5\`
- **LOD 包**：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-west-323\2026.12.27-5\`
- **5 对并排拼图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323-rework\323-side-by-side.jpg`（2276×3112）
- **代表图**：`01-front.png`、`02-quarter.png`、`20-mid-side.png`、`77-lamp-close.png`、`76-lamps-tail.png`、`33-car8-saloon.png`（`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323-rework\plates\`）

### 4.1 逐项销账

| 级别 / 打回项 | 修复做法 | 复核结论 |
|---|---|---|
| **P0 #1** 波浪折痕 + 中轴 V 缝 + 门窗底 V 折与扶手穿模 | 将 `_pw_smooth` 与 `_RAKE_PTS` 换为单条单调平滑余弦曲线（`steps=24, across=9`）；`Loft` 双前站 `u=5,6` 锁同 `x=9.800` 并在 `normal()` 置中轴 `n.z=0`；贯通门与门窗胶圈改跨中轴连续闭环；踏板缩至 `0.56 m` 前移；左下银扶手移至 `(0.275, 1.72)` 远离窗框 | **已清零**（`76-lamps-tail.png` 极近景色带顺滑、中轴零 V 缝、窗底平直、扶手与踏板洁净） |
| **P0 #2** 下裙方钝浅灰、未呈不锈钢整件 | 去掉 `front_skirt` 清漆，改用无清漆拉丝不锈钢 `brushed`（`face_out(st, s)` 对齐外法线）；高度收至 `0.16..0.96 m`、下缘内收且外角微扬、顶暗缝收紧至 `3 cm`、车钩凹腔加深至 `0.36 m` | **已清零**（`01-front.png`、`02-quarter.png` 光泽与侧身不锈钢统一、贴合腹底） |
| **P0 #3** 灯组倾角过陡、厚黑罩与小红尾灯 | 倾角从 `20°` 调柔至 **`11.5°`**（`z=0.62..1.16, y=1.57..1.68`）；外壳做薄贴面（`+0.007 m`）并加细银框 `inox`；外侧红尾灯按杏仁内轮廓铺满（`tail` `#a81018`），去掉粗黑竖筋 | **已清零**（`77-lamp-close.png`、`76-lamps-tail.png` 与实拍高度一致） |
| **P0 #4** 黑面罩上角偏窄直立 | `_MASK_Z_OUT` 扩至 `1.345`、`_ORG_Z_OUT` 扩至 `1.408`，平眉延至 `z=0.90`，风挡扩至 `z∈[0.47, 1.24]`，铭牌外移至 `±1.10`；严守零环状线点圆徽标红线 | **已清零**（`01-front.png`、`02-quarter.png` 宽肩圆弧贴合实拍） |
| **P1 #5** 额顶硬棱 + 8 号车前景门袖仕切り缺失 + 远端窗框 | `_rake_dx` 改为单条平滑 $C^2$ 穹顶曲线（`length=19.5700 m` 零误差）；`33-car8-saloon` 机位退回 1 号门中线（`x=6.85, lens=18`）完整纳入前景 1 号门两侧白色袖仕切り与绿色胶囊靠腰垫；新增 `saloon_gangway_win_trim` 补远端贯通门窗框与玻璃 | **已清零**（`01`/`02` 穹顶顺滑；`33-car8-saloon.png` 前景/中门袖仕切り及远端窗框齐全） |

### 4.2 `2026.12.27-5` 哈希与 LOD

| 车体 | `near` 三角面 / 字节 | `near` SHA-256 | `mid` 三角面 / 字节 | `far` 三角面 / 字节 |
|---|---:|---|---:|---:|
| `lead` | 455,528 / 21,659,952 | `85733ad9b4cc8d5c75357e57a303d50d051e32963ee4b30552a87244a5167487` | 53,655 / 1,599,036 | 26,372 / 336,924 |
| `mid-pantograph-spare` | 421,280 / 21,110,188 | `a387579d4af47a0c71cd66c53be27012295f537ff4474ebdfce96e5f2361b142` | 50,232 / 1,435,784 | 23,140 / 283,908 |
| `mid` | 393,808 / 20,922,620 | `c46556e0e6385aad4cbcfe8d3bf6d95e4cb3eb004b86b9cb157671aee592cafd` | 44,803 / 1,398,536 | 20,955 / 268,308 |
| `mid-women` | 393,832 / 20,925,648 | `de63233e6d0706af475c7acbd60669086c6e9dbf75c65604cc5c69984966d5e2` | 44,826 / 1,400,628 | 20,979 / 269,600 |
| `mid-pantograph` | 407,544 / 21,024,436 | `8017b3bc2c88cb15c72cc620ead0a88ae8beb2609f8d608c9942a30a936ba8c2` | 47,400 / 1,418,900 | 22,001 / 276,592 |
| `lead-rear` | 468,016 / 21,696,940 | `26ec20ac85fe01b16ff914237a0032d26544cd792b87ade118a68358c774e783` | 55,887 / 1,614,988 | 27,441 / 344,820 |

### 4.3 `2026.12.27-5` 验证与实际退出码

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
