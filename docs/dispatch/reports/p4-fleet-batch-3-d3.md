# P4-S5-D3 交付与验收报告（先发探路车：`jr-east-e353`）

- Status: `READY_FOR_MERGE`
- 分支：`gm/p4-d3-e353`（基线 `66b3abf`，已合并 `integration/phase-4-gemini` `dd6a6072` 至 `212a4a34`）
- 封包源提交 SHA（`builtFrom.commit`）：`74663eae1c3b6f28700f1aa7623936eea7f40389`
- 写区：`packages/rail-3d-assets/blender-src/p4-fleet/e353/**`、`packages/rail-3d-assets/src/manifests/p4-fleet-d3.ts`、`packages/rail-3d-assets/src/manifests/p4-fleet.ts`（仅引入并展开 `p4FleetD3`）、`packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts`（追加 `jr-east-e353` 分级清单）、`docs/dispatch/reports/p4-fleet-batch-3-d3.md`

---

## 1. JR 东日本 E353 系（`jr-east-e353`）

中央本线特急「あずさ / かいじ」9 辆基本编组 `S102`（4–12 号车），整车涂装铝合金车体（`audit.steel: false`），窄轨 `1,067 mm`，无商业商标、JR 标、社章或 E353 车头徽标。

### 1.1 车型、文件与分级（LOD）映射

| 文件 | 编组代表车号 | 车位 | 车长 (m) | 门位 / 滑动方向 | 原包 `near` | 中景 `mid` | 远景 `far` | 关键特征 |
| --- | --- | --- | ---: | --- | --- | --- | --- | --- |
| `lead.glb` | クハE352-2 | 12 | 21.4300 | `x=7.0` 单开 / `-1`；乘务员门 `x=8.22` | 248,880 tri / 3,138,004 B | 31,329 tri / 528,712 B | 12,267 tri / 153,708 B | 高驾驶室流线前脸（`+X` 方向，车鼻高 `4.045 m`）、竖排 5 单元 LED 前照灯（减光亮顶 3 段）+ 3 块红色尾灯眉、高地板驾驶台（`y=2.48 m`）与正向双 MFD 屏 |
| `mid.glb` | サハE353-2 | 8 | 20.5000 | `x=-7.8` 单开 / `+1` | 239,826 tri / 2,952,068 B | 28,287 tri / 480,460 B | 10,084 tri / 124,004 B | 拖车，含车端洗手间隔断，8 扇黑框连续侧窗，普通车 2+2 横排座席（座距 `0.96 m`） |
| `mid-pantograph.glb` | モハE353-2 | 10 | 20.5000 | `x=-9.6` 单开 / `+1` | 256,022 tri / 3,022,872 B | 31,256 tri / 502,072 B | 11,016 tri / 133,216 B | 动力车（带电机转向架），单台 PS39 升弓（`x=7.6`，接触网高 `5.10 m`） |
| `mid-pantograph-twin.glb` | モハE353-502 | 5 | 20.5000 | `x=-9.6` 单开 / `+1` | 266,834 tri / 3,070,080 B | 32,686 tri / 513,828 B | 11,265 tri / 135,172 B | 动力车，双 PS39：主升弓 `x=7.6`（`5.10 m`）+ 备用折弓 `x=-8.0`（`turn: true`，折叠高 `3.950 m`） |
| `green.glb` | サロE353-2 | 9 | 20.5000 | `x=-6.4` 单开 / `-1` | 167,202 tri / 2,269,152 B | 23,980 tri / 559,580 B | 9,055 tri / 119,616 B | 绿色车厢，暗红织物 2+2 座席（座距 `1.16 m`）、粉红头枕套、深红通道地毯与门框、宽哑光红顶带、车端厕所区 |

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
| 紫带 / 连续黑窗带 / 裙板底 | — | `3.168–3.456 m` / `1.678–2.558 m`（取 `1.69–2.56 m`） / `0.799 m` | RailFile `S102` |
| 侧面 LED 外框 / 点阵 | — | 外框 `0.574 × 0.162 m`（比例 `3.54`，实拍 `3.532–3.591`）；FFT 节距 `12.03 px` X / `11.82 px` Y → `128 × 32`；有效屏面 `0.520 × 0.130 m`（比例 `4.000:1`，方点误差 `0.0%`） | `led_kaiji35.jpg`、`led_matsumoto.jpg`、`rf_car8_t_e353-2.jpg` |
| 先头车客窗数量 | — | `7` 扇连续客窗（经 `rf_car12_tc_e352-2.jpg` 逐扇核实） | `rf_car12_tc_e352-2.jpg` |
| 升弓接触高 | `null` | `5.10 m`（JR 东日本直流标准架线高） | `estimated` |

### 1.3 涂装采样与清漆

无官方公开 Munsell / sRGB 色值。以相邻阿尔卑斯白（假定反射率 `0.88`）对 4 张 RailFile `S102` 正侧图做归一化采样并取中位数：

- 阿尔卑斯白 `alpin_white`：`#e4e7eb`（`paint: true`, `clearcoat: 0.95`, `clearcoatRoughness: 0.06`）
- 梓紫 `azusa_violet`：原始归一化读数 `#4c60ac`、`#4c61b0`、`#5b71c7`、`#4d60aa`（中位数 `#5060b8`）；实拍审片发现上斜缘清漆受天光反射偏浅灰紫，导出着色器压暗至 **`#243288`**（`paint: true`, `metallic: 0.16`, `roughness: 0.36`, `clearcoat: 0.86`, `clearcoatRoughness: 0.09`），已同步写入 `spec.json` 的 `provenance.paint` 与 `estimated`
- 前脸暗枪灰面罩 `mask_paint`：`#222730`（`paint: true`, `clearcoat: 0.96`, `clearcoatRoughness: 0.05`）
- 连续黑窗带 `band_black`：`#101418`（`paint: true`, `clearcoat: 0.92`, `clearcoatRoughness: 0.06`）
- 高驾驶室顶罩 `cab_grey`：`#3e444c`（`paint: true`, `clearcoat: 0.88`, `clearcoatRoughness: 0.07`）
- 每节车 `audit.steel: false`，GLB 与 LOD 中均无 `brushed`、`dull` 裸不锈钢材质。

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

## 2. 审片迭代与三栏对照核对（40 samples 全尺寸 17 张）

经 2 轮 10-sample 预览修复（消除 `cab_interior` 穿模侧耳与 A 柱缝隙、移除客门及 9 号窄窗穿线、修补门顶白边与连续紫带/下裙、增补乘务门暗窗、将窗带端头改为平滑半椭圆、内收尾灯眉并压暗未亮前照灯 `unlit` 至 `#181e24`、改进普通/绿车客室顶带与过道斑马纹、调整 `07-cab` / `09-doors-open` / `14-twin-panto-roof` / `17-consist-quarter` 机位）及 1 轮 40-sample 复渲（修复 `cab_mfd_left/right` 水平镜像并加 `-0.39` 倾角暗色背板防止从前挡透出），全部 17 张终版审片图获只读审片子代理 `APPROVED`（且 `07-cab.png` 经主会话亲眼核实）。

| 检查项 | 实拍 | 模型 | 结论 |
| --- | --- | --- | --- |
| 前照灯 / 尾灯（`01`/`04`/`11`） | 竖排 5 单元 LED（减光亮顶 3 段，下 2 段灭）；上部 3 块红色尾灯 | 减光亮顶 3 段、下 2 段暗透（`#181e24`），尾灯红条贴齐镀铬灯框上沿无外悬翼耳，车头中线法线平滑无接缝 | 通过（尾灯外贴感略强于实拍深烟熏灯壳，非阻断） |
| 涂装、清漆与窗带端头（`02`/`03`/`05`/`12`/`13`/`15`） | 阿尔卑斯白 + 梓紫斜切与上缘带 + 光亮清漆；黑窗带端头呈平滑圆弧锥 | 斜视紫色饱满、清漆光泽自然；全车门顶与裙板紫白连续封闭；圆角椭圆端头整洁干净 | 通过（正交侧视 `03`/`12`/`13`/`15` 上缘斜坡受天光反射仍略偏浅灰紫，非阻断） |
| 侧面 LED 屏面比例与点阵（`09`/`10`） | 约 3.55:1 圆角黑框，`12 特急 かいじ 35号 / 指定席 甲 府` | `10-side-led.png` 正向锐利、点阵配色与汉字极度吻合，有效区 `4.000:1` 方点误差 `0.0%`；`09` 完整不裁切 | 通过 |
| 客门、乘务门与贴花（`02`/`03`/`09`/`15`） | 单开密贴门无黑腰线贯穿；乘务门带竖窗；9 号窄窗无中挺 | 全部客门与 9 号窄窗无穿线，`lead` 前白板干净无多余腰线；乘务门含框暗窗；`12`/`10`/`9`/`8`/`5` 车号、禁烟与四叶草清晰 | 通过（`09` 按 `review.py` 双侧同时开门可见对侧天空） |
| 单弓 / 双弓与车顶（`05`/`13`/`14`） | 10 号单弓升起，5 号双弓（右升左折），流线空调罩带斜锥端 | `13`/`14` 双弓（主升 `+7.6`、备折 `-8.0`）完整入画、绝缘子落地清晰；空调格栅锐利 | 通过（空调端头较实拍略圆钝，缺高压走线细件） |
| 车底设备与转向架（`06`） | 棕灰设备箱与轴梁式转向架 | 轴箱螺栓、抗蛇行减振器、闸盘与箱体扣件细腻且接地阴影扎实 | 通过（各车车底设备箱共用同一排布） |
| 高地板驾驶室（`07`） | 正向仪表屏、操作台、主控手柄（无 Commons 实拍，按文字报道） | 双 MFD 面向驾驶员正向锐利（`速度 / ATC 110 km/h`、`編成モニタ 9両 4-12`），前挡外部 `01`/`02`/`04`/`11` 零透字 | 通过（台面按钮与手柄细节较简） |
| 普通 / 绿色车厢客室（`08`/`16`） | 普通：黑白斑马纹过道+银顶带+蓝座；绿车：红顶带+红门+红毯+酒红座 | `08` 斑马纹过道/宽银顶带/蓝条纹座整洁；`16` 宽哑光红顶带/深红门框/红地毯/暗酒红椅背辨识度高 | 通过（`16` 端门芯板偏灰） |
| 4 车编组间距（`17`） | 紧致连接带褶皱幌 | 全 4 节（`12+8+5双弓+9绿车`）完整入画，左缘车头留白充足，连结间距合理 | 通过 |

---

## 3. 仓外产出与代表审片图路径

- 原始 GLB 包（5 节 + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e353\2026.12.26-1\`
- 分级 LOD 包（10 个 `.mid`/`.far.glb` + `pack-index.json`）：`E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-east-e353\2026.12.27-1\`
- 40 samples 审片图目录：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\`（全部 17 张 `01-front.png`–`17-consist-quarter.png`）
- 代表审片图（4 张）：
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\02-quarter.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\07-cab.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\10-side-led.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\17-consist-quarter.png`

---

## 4. 验收命令与真实退出码

| 命令 | 退出码 | 结果摘要 |
| --- | ---: | --- |
| `common/build.py --series e353`（全部 5 节，终版 `lead` 于 `74663eae` 前重建） | `0` | 5 节均写出；合并 `212a4a34` 未改动 `e353/` 源码或 `audit.py` |
| `common/audit.py --series e353`（全部 5 节） | `0` | `lead`：`2.9200 / 21.4300`（38 meshes）；`mid`/`panto`/`twin`/`green`：`2.9201 / 20.5000`（29/29/30/29 meshes），门扫掠、通道净空、玻璃射线、接触高 `5.1000` 与 `steel: false` 全过 |
| `common/review.py --series e353 --samples 40 --scale 1`（17 张全量 + 5 张 MFD 修复复渲） | `0` | GPU 完成并放锁，经审片子代理 `APPROVED`（`07-cab.png` 亲眼核实） |
| `common/pack.py --series e353 --version 2026.12.26-1 --commit 74663eae1c3b6f28700f1aa7623936eea7f40389` | `0` | 写入 `p4-fleet/jr-east-e353/2026.12.26-1/` 并更新 `p4-fleet-d3.ts` |
| `node tools/fleet-lod/build.ts --series jr-east-e353 --version 2026.12.27-1 --jobs 2` | `0` | 生成 10 个 `.mid`/`.far.glb` 与 `pack-index.json`，更新 `p4-fleet-lod.ts` |
| Khronos `gltf-validator@2.0.0-dev.3.10`（5 个原包 GLB + 10 个 LOD GLB） | `0` | 全部 15 个 `.glb` 均为 **`0 err / 0 warn / 0 hint`** |
| `npx vitest run`（`packages/rail-3d-assets`，合并 `212a4a34` **前**，`SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | `0` | 14 文件 / 288 用例全过、0 跳过（`p4-fleet-spec` 33/33、`p4-fleet-glb` 50/50、`p4-fleet-lod` 81/81） |
| `npx vitest run`（`packages/rail-3d-assets`，合并 `212a4a34` **后**，`SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | `1` | 13 文件通过、**362/363 通过**；**`jr-east-e353` 全部用例（spec + 5 GLB + 11 LOD）100% 通过无跳过**。唯一失败项为上游合并带入的无关车型 **`jr-east-e235-1000 belongs to the train of the manifest`**（`p4-fleet.ts` 中 `version: '2026.12.27-1'`，而 `p4-fleet-lod.ts` 中 `sourceVersion: '2026.12.26-1'`），按写区边界未擅自修改 |
| `pnpm check`（合并 `212a4a34` 后，`biome check --error-on-warnings . && turbo run typecheck`） | `0` | 1,683 文件格式/Lint 0 错 0 警，28/28 包 typecheck 全过 |
| `pnpm build`（合并 `212a4a34` 后） | `0` | 28/28 包构建全过 |

---

## 5. 已知非阻断瑕疵与未验证项

- **未验证项**：浏览器实机加载、帧率、显存占用未运行验证；`5135M` 车内车端 LED 近景实拍及驾驶台实拍不可得，详见 `displays.json` `notPhotographed` 与 `spec.json` `estimated`。
- **上游既有冲突（未动）**：合并 `212a4a34` 后，`jr-east-e235-1000` 在 `p4-fleet.ts`（`2026.12.27-1`）与 `p4-fleet-lod.ts`（`2026.12.26-1`）的 `sourceVersion` 不一致，导致 `p4-fleet-lod.test.ts` 中 1 条非本单用例失败，需由总线/E235-1000 侧同步。
- **审片记录的非阻断细项**：正交侧视上缘斜坡紫色反射偏浅；前脸棚拍矩形光斑及 `01-front.png` 顶挡内部柔光反光片；尾灯偏外贴感；空调罩端头偏圆钝及缺车顶高压走线；各车车底箱体共用同一排布；`16-green-saloon.png` 端门芯板偏灰；无轨道道床场景地面。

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
