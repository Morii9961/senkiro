# 派单书 · P3.5-3D-V2-W2-S3（Blender 5.3.1 铁路构件 / 站台活微件与棚下管线 / 车辆军团升级）

- **单号**：`P3.5-3D-V2-W2-S3`
- **所属波次**：SENKIRO 3D v2 · Wave 2（Blender 5.3.1 共享件与车队军团，**零 Codex 消耗**）
- **指定执行模型**：**Gemini 4 Neon**（使用本机 `E:\Program Files\Blender Foundation\Blender 5.3\blender.exe`）
- **署名行（唯一允许，正文后空一行）**：
  `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已含 Wave 0 + Wave 1 全部合流，含 `W1-S2` 的 4 档 ATOS LED 点阵 Shader 与 CC0 PBR 管线）
- **Target Branch / Worktree**：`feat/p35-3dv2-blender-rail-fleet` · `E:\Workteree\SENKIRO\p35-3dv2-blender-rail-fleet`
- **交接报告**：`docs/dispatch/reports/p35-3dv2-blender-rail-fleet.md`

---

## 1. 目标与核心规格（落实 README §1.5 与 W2-S1/S2 置换清单）

彻底消除站台与铁路走廊的“塑料干净感”，用 **Blender 5.3.1**（`bpy` 可复现脚本 + Draco L8/Q16 导出 + 逐件回读与渲染核看）产出全东京走廊与新宿/涩谷双英雄景箱共用的**高精写实共享件库 + E235 客舱精修 + 多车系沙盘编组**：

1. **站台动态运行微件与棚下工业管线套件（直接对接 `W2-S1` 新宿与 `W2-S2` 涩谷置换清单）**：
   - **4 档多规格 ATOS 发车案内板实体载体**（配套 `W1-S2` `atos-led-shader.ts` 的 4 种真实硬件黑边留白与内凹有效发光面，严禁写死静态发车文字）：
     - `atos-16-3color.glb`（宽黑玻厚筐体 + `ATOS_window_off` 独立可替换材质槽 + 吊管 `Service_yoke`）
     - `atos-16-full.glb`（紧凑筐体 + 独立发光面槽）
     - `atos-24-full.glb`（新宿/涩谷主力高精双面/单面筐体 + 独立发光面槽）
     - `atos-fpd-lcd.glb`（新型拉伸宽屏 LCD 筐体 + 独立发光面槽）
   - **动态运行小件（全带独立枢轴或发光面槽，绝不做静态摆设）**：
     - `timing-display.glb`：**`出発時機表示器`**（吊管 + U 型支架 `Timing_bracket` + 斜角防眩遮阳檐 + 底部双电缆接头 + `1#下SG2` 风格资产标贴 + `timing_window_off` 独立橙色 `16×16` 点阵槽）；
     - `station-clock.glb`：**真实走针站台方钟**（独立空枢轴 `clock_hour` / `clock_minute` / `clock_second` 绕本地旋转轴归零，淘汰 10:10 静态贴图）；
     - `signal-mast.glb` & `conductor-repeater.glb`：**出发信号机**（独立 `signal_lamp_red` / `signal_lamp_green` 自发光槽）与**菱形车掌用表示器（`下非K2（車掌用）` / 复示器）**；
   - **棚下管线与柱身活细节套件**：
     - `cable-rack.glb`（镀锌梯式 **电缆桥架 `ケーブルラック`** 2 m 标准拼接段 + 成束黑色线缆 + `rack_end` 锚点）；
     - `telespi-box.glb`（柱身 **`テレスピ` 对讲电话箱**，带百叶孔、U 型金属软管、接线盒与原创无版权风险日式安全告示贴纸 `張り紙`）；
     - `stop-button.glb`（`STOP / 非常停止ボタン` 警示牌与紧急按钮盒）；
     - `vending-machine.glb`（带内部自发光槽的日式无品牌站台自动贩卖机）与 `trash-bins.glb`（站台分类垃圾箱双联组）；
     - `street-mast.glb` & `luminaire.glb`（对接涩谷 `street_mast_*` / `gate_lamp` 与新宿 `luminaire` / `lamp_socket` 挂点）；
   - **高架结构共享截面（对接涩谷 `Yamanote` / `Ginza` 置换挂点）**：
     - `viaduct-yamanote.glb`（JR 山手线双线混凝土箱梁 + 隔音墙 + 防护栏 + 接触网门架底座标准段）；
     - `viaduct-ginza.glb`（东京 Metro 银座线高架钢梁/混凝土桥梁标准段）。
2. **E235-000 单窗段客舱精修 & 多车系沙盘编组（严禁改动 `packages/rolling-stock/**` 的 P4-S5 路径）**：
   - `e235-cabin-bay-v2.glb`：在 v1 `e235-cabin-bay.glb` 基础上升级 **双排嵌入式 LED 顶灯带、金属网状行李架、拉丝竖杆扶手、精细座垫/靠背/吊环与两个独立可绑定动态材质槽的门上双 LCD（`lcd_door_left` / `lcd_door_right`）**，单件 `≤ 250 KB` Draco L8/Q16；
   - `e235-bogie-detail.glb`：精细化转向架（轮对、刹车盘、空气弹簧、轴箱）用于近景车底增强；
   - `e233-0-consist.glb`：**中央快速线 E233-0 系**（橘红色朱色 1 号腰带 + 银色不锈钢车体 + 特征车头与受电弓，供东京沙盘多车运行消费，`≤ 180 KB` Draco L8/Q16）；
   - `n700s-sandbox-consist.glb`：**东海道新干线 N700S**（流线型 Supreme 翼形车头 + 蓝双带，供东京站/品川段远景沙盘运行消费，`≤ 150 KB` Draco L8/Q16）。
3. **统一清单与自动化回读验证**：
   - 在 `packages/rail-3d-assets/src/manifests/v2-shared-fleet.ts` 导出强类型资产清单 `v2SharedFixtureAssets` & `v2FleetConsistAssets`（记录每个 GLB 的相对路径、精确字节数、三角面数、动态材质槽名/枢轴名、锚点原点约定及置换键映射）；
   - 所有 GLB 必须满足：**1 unit = 1 m、glTF 2.0 Y-Up、零非均匀缩放、Draco L8/Q16、无外链 URI/外部贴图、零第三方商标/未授权原图、单件体积严格受控（全套 20 件总计 `≤ 2.5 MiB`）**；
   - 每个资产均须用 Blender 5.3.1 独立回读验证并渲染审片图保存至仓外证据目录 `E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-blender-rail-fleet\`（逐张打开目视核看，**截图与大体积 `.blend` 不进运行包，仅可复现 `.py` 生成脚本与 Draco `.glb` 入库**——如需保留 `.blend` 仅存轻量化 `blender-src/v2-shared/` 且严控体积）。

### 严格隔离边界（与 `W3-S1` 并行零冲突）
- **严禁修改** `packages/rail-3d-assets/src/index.ts`、`packages/rail-3d-assets/src/{rail,station,city,shaders,materials-v2}/**`、`packages/rail-3d-assets/assets/glb/{corridor-hero,e235}/**`、`packages/rail-3d-scene/**`、`packages/rail-3d-core/**`、`packages/rolling-stock/**`、`apps/web/**`；
- **严禁**改动 `E:\SENKIRO`、`integration-phase-3.5` 或 7 棵未合入的 Astra 先行树；不合并、不推送。

---

## 2. `ownedPaths`（独占写区）

- `packages/rail-3d-assets/blender-src/v2-shared/**`（新建：可复现 Blender 5.3.1 `bpy` 生成与回读脚本）
- `packages/rail-3d-assets/assets/glb/v2-shared/**`（新建：全套 Draco L8/Q16 GLB 资产）
- `packages/rail-3d-assets/src/manifests/v2-shared-fleet.ts`（新建：强类型共享件与多车系编组清单）
- `packages/rail-3d-assets/tests/v2-w2-s3-*.test.ts`（新建：GLB 2.0 头、Draco 扩展、零外链、体积预算、动态材质槽/枢轴节点名断言单测）
- `packages/rail-3d-assets/package.json`（仅允许新增 `./v2-shared` subpath export；不新增外部 npm 依赖）
- `docs/dispatch/reports/p35-3dv2-blender-rail-fleet.md`（标准交接报告，含每件三角面/字节表与仓外审片图索引）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 站台动态运行微件（4 档 ATOS 载体 / 出发时机 / 走针站钟 / 信号机与复示器）**：
  - 编写可复现 `bpy` 脚本生成并 Draco 导出 8 件动态运行载体 GLB，验证独立发光面槽与归零枢轴，回读渲染核看后提交 M1。
- **M2 · 棚下工业管线（电缆桥架 / テレスピ / 非常停止 / 贩卖机 / 垃圾箱 / 灯杆）与山手/银座高架截面**：
  - 生成并 Draco 导出 8 件棚下/街景/高架共享件，验证与 `W2-S1/S2` 置换锚点对齐，回读渲染核看后提交 M2。
- **M3 · E235 客舱 V2 精修 + 精细转向架 + E233-0 & N700S 编组、清单单测与交接**：
  - 生成并导出 4 件车辆 GLB，完成 `v2-shared-fleet.ts` 与 `v2-w2-s3-*.test.ts`；
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/rail-3d-assets test`、`pnpm build`；提交报告 `docs/dispatch/reports/p35-3dv2-blender-rail-fleet.md` 并回交 `READY_FOR_MERGE`。
