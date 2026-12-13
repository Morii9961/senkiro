# Dispatch Report — P3.5-3D-W0-S3

- **Session / Dispatch ID**: `P3.5-3D-W0-S3`（E235-000 尺寸门表、四时段光照与双机位美术尺度调研）
- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3d-visual-research`
- **Integration Target**: `integration/phase-3.5-3d`
- **Base Commit**: `4042a8c847213aedf91d4279aaa614df9a8e5959`
- **Content Head Commit (M3)**: `501c2583ee4c2f7244bf42a7a43ea9d1ff142d77`（本报告提交后的最终完整 HEAD 见主控回执）
- **Model Used**: `Gemini 4 Neon`（与派单一致）

---

## 1. 需总控裁定的 `D3D-2` 细项与 Astra / Gemini 资产交接契约表

### 1.1 `D3D-2` 首发机位组合细项（提请 P3.5-3D-Coord / Morii 拍板锁定）

| 细项编号 | 事项 | 建议锁定方案 | 影响下游 |
|---|---|---|---|
| **D3D-2a** | 首发双固定行车机位 + 到站站台观察 | 锁定 **固定前望视角 (`forward`)**（原型与兼容档基线，标签「前望视角」，严禁标驾驶室视角）+ **固定侧窗简化客舱视角 (`side_window`)**（单节标准中间车中央 7.2 m 窗段，仅切入时加载 `e235-cabin-bay.glb`）+ 到站后 **站台侧观察 (`platform_side`)**。完整驾驶室仪表操作、自由飞行漫游与 11 节可行走车厢移出当前范围 | `W1-S3` / `W2-S3` / `W3-S1` / `W3-S2` |
| **D3D-2b** | 固定侧窗朝向（左站台 vs 右西新宿） | 新大久保→新宿内环南行时，**左侧（东）**看歌舞伎町/大ガード东侧并**正对新宿 14 番线到站站台**，**右侧（西）**看新大久保发车站台与**西新宿摩天楼群**。建议 `e235-cabin-bay.glb` 两侧对称建模，默认朝**左窗（14 番线站台侧）**，并在展签 HUD 仅提供「左窗 / 右窗」单键切换（不开放自由旋转） | `W1-S3` / `W2-S3` / `W3-S1` |
| **D3D-2c** | 客舱透明排序与曝光上限 | 切入 `side_window` 时隐藏该节车外部玻璃 `mat_e235_glass_ext`，仅绘制单层 `cabin_glass_inner_*`（`opacity: 0.14`, `depthWrite: false`, `renderOrder: 10`）；采用确定性弧长遮蔽系数驱动入棚/过桥平滑曝光，硬钳位 **`toneMappingExposure ∈ [0.88, 1.38]`**（禁止画面直方图自动曝光导致回归闪烁） | `W1-S3` / `W2-S3` / `W3-S2` |
| **D3D-2d** | 新宿 14 番线屏蔽门与门联动闸控（联动 `D3D-1`） | 源码实证 `packages/data-stations/src/shinjuku-places.ts:1444–1449` 记录新宿 14 番线在 2026-03 时点 **`platformDoors.status: 'none'`**（预计 2028 年度末安装）；且本单 E235 逐车门中心偏移尚属 `approximate`。建议明确锁定：首版新宿 14 番线**不摆放未证实的屏蔽门**，`W1-S4` 产出的屏蔽门单元 GLB 仅在 `W0-S2` 独立核实安装且门表对齐 `≤ 150 mm` 的站台按需启用 | `W1-S1` / `W1-S4` / `W2-S1` / `W2-S3` |

### 1.2 Codex GPT-6.3 Astra（精模）↔ Gemini 4 Neon（程序化）资产交接契约表

| 维度 | Codex GPT-6.3 Astra (`W1-S3` / `W1-S4`) | Gemini 4 Neon (`W2-S1` / `W2-S2` / `W2-S3`) | 强制接口不变量 |
|---|---|---|---|
| **车辆与客舱** | `W1-S3` 用 Blender 5.3.1 产出 `e235-{lead,mid}-lod{0,1}.glb`、`e235-consist-lod2.glb`、`e235-cabin-bay.glb` + `manifests/e235.ts` | `W2-S3` 经独立 Worker 解码加载，按 `e235-dimensions.json`（转向架中心距 `13,800 mm`、内环 11→1 号车序列）驱动 11 节编组 | 必须保留 `door_L1_a/b..door_R4_a/b`、`bogie_front/rear`、`pantograph_main/reserve`、`hvac_au737_center`（单台居中）精确节点名；Draco L8/Q16；单件 `≤ 400 KB`、套件 `≤ 1.5 MiB` |
| **站场精模与桥构** | `W1-S4` 用 Blender 5.3.1 产出新宿 14 番线雨棚桁架、站名牌/番线标、家具/楼梯护栏、可动式屏蔽门单门单元、**大ガード钢桥主梁与桥墩**、门型电柱架与信号机 GLB + `manifests/corridor-hero.ts` | `W2-S1` 沿 `@senkiro/rail-3d-core` 弧长帧实例化装配全部精模、校验柱牌视距无遮挡、向站牌 `[0,1]^2` UV 槽动态注入隔离于色调映射的清晰 Canvas 文字 | 单件 `≤ 250 KB`、套件 `≤ 1.5 MiB`；站台构件原点 = 站台面 `Y=0`；桥构/轨旁原点 = 轨顶 `Y=0`（桥墩下延留 `-8 m` 埋深） |
| **连续铁路与站台底盘** | 不建 | `W2-S1` 沿双精度弧长帧扫掠道床/路堤/1,067 mm 钢轨/实例化轨枕/接触网/高架护栏/并行背景股道，及三档站台主体、防滑边沿、2 m 铺装、盲道带 | 跨块共用端环顶点与米制 `V = s`；严禁改动 `@senkiro/station-3d` 既有模型 |
| **东京街区与着色器** | 不建 | `W2-S2` 消费 `W1-S2` 256 m 共三角面贴地地表，生成分用途程序化街区（大久保商住/歌舞伎町/西新宿超高层）、米制立面窗格视差、稳定种子夜窗发光、高度编码照地着色器与铁路净空避让树木灯杆 | 严禁双层近共面叠放；缺航片无缝退回程序底色（低饱和禁白地表）；暴露精确 CPU `byteLength` 监控 |
| **坐标系、材质槽与 HUD** | GLB 统一 `1 unit = 1 m`、glTF Y-Up 右手系、`scale=[1,1,1]`；材质槽前缀 `mat_e235_*` / `mat_cabin_*` / `mat_stn_*` / `mat_bridge_*` | 世界系 `+X 东 / +Y 上 / +Z 南`；材质槽前缀 `mat_rail_*` / `mat_city_*`；`W3-S1` 展签 HUD 严守 `DESIGN.md`（`0px` 圆角、零阴影、无毛玻璃、4px 官方绿条 `#9ACD32` 隔离于 AgX 色调映射） | 所有 GLB 配套 Manifest 记录 `boundingBoxM`、`anchorOrigin`、`materialSlots`、`requiredNodes`、`triangles`、`bytes`、`license: 'original'` |

---

## 2. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: **`YES`**
- Zero modifications to `E:\SENKIRO`, `E:\SENKIRO\worktrees\integration-phase-3.5`, `E:\SENKIRO\worktrees\integration-phase-3.5-3d`, `labs/`, or `feat/p35v2-vehicles`.
- Output of `git diff --name-only 4042a8c847213aedf91d4279aaa614df9a8e5959...HEAD`（含本报告后共 4 项）：
  - `docs/3d-research/e235-dimensions.json`
  - `docs/3d-research/e235-spec-and-doors.md`
  - `docs/3d-research/visual-lighting-camera-spec.md`
  - `docs/dispatch/reports/p35-3d-visual-research.md`

---

## 3. Milestones Completed

- [x] **M1（commit `e55f1c6`）**：核对 JR 东日本 E235-000 11 辆编组（6M5T）逐车工程尺寸、内环 11→1 号车朝向、受电弓（3/6/9 号车 1/2/1 基）、单台居中 AU737 空调、10 号车（`サハE235-4600/500`）异端门位与双小窗、转向架中心距 `13,800 mm`（取代 `0.348×L`）、每侧 4 门偏移与推拉行程；只读复盘 `feat/p35v2-vehicles@0a9595c` Blender 5.3.1 管线与 `lab/a-tokyo-atlas-fare@35a8590` 旧 E235 GLB 缺陷；产出 `docs/3d-research/e235-spec-and-doors.md` 与 `docs/3d-research/e235-dimensions.json`。
- [x] **M2（commit `5a96bd3`）**：基于 NOAA/Meeus 天文算法实算 `2026-10-15` 新宿（`35.6909°N, 139.7003°E`, `Asia/Tokyo`）四时段太阳高度/方位/JST 时刻与方向向量（正午 `12:00:00` `+45.15°`、落日 `16:52:07` `+2.00°`、蓝调 `17:27:03` `-5.00°`、夜景 `19:30:00` `-29.86°`），制定线性 PBR/AgX 色调映射、三档画质、太阳与分档 PMREM 对齐、高度编码街灯防跨层串光与入棚平滑曝光 `[0.88, 1.38]` 规约，并将旧 Lab A 四症状分诊落为可执行验收表。
- [x] **M3（commit `501c258`）**：落地 `D3D-2` 双固定机位与站台侧观察精确参数、`K0–K5` 六个回归检查点（含 `K2` 30 帧慢移闪烁差分、`K4` 双图、`K5` 站内 1F→B1F→Atlas 链路）、三档站台模板规范、Astra 精模 vs Gemini 程序化资产交接契约及 `DESIGN.md` 零圆角展签 HUD 叠加规范，定稿 `docs/3d-research/visual-lighting-camera-spec.md`。

---

## 4. Verification Results (Real Runs Only)

| 检查命令 | 退出码 | 结果摘要 |
|---|---:|---|
| `git -C E:\Workteree\SENKIRO\p35-3d-visual-research status -sb && rev-parse HEAD` | `0` | 开工基线干净，`feat/p35-3d-visual-research` @ `4042a8c847213aedf91d4279aaa614df9a8e5959` |
| `pnpm install --frozen-lockfile` | `0` | 15 workspace projects，207 packages，4.2 s 完成 |
| 只读 `git show` 检视 `0a9595c`（`train_mesh.py`/`fleet.py`/`fleet.json`/`vehicle-detail.ts`/`jr-west-223.glb`）与 `35a8590`（`groundShader.ts`/`buildingLightingShader.ts`/`skyEnvironment.ts`/`cityTerrainGenerator.ts`/`surfaceTextures.ts`/`streetLights.ts`/`e235Builder.ts`/`specs.ts`/3 个 E235 GLB 头） | `0` | 全程只读无分支切换；确认 `jr-west-223.glb` 单节点 Draco 工艺与旧 Lab A E235 编组朝向/空调/受电弓/蓝调钟点偏差 |
| Node JSON 解析与几何不变量校验（`docs/3d-research/e235-dimensions.json`） | `0` | 11 节编组、`totalCouplerLengthMm = 220000`、`bodyEndToEndLengthMm = 219640`、`bogieCenterDistanceMm = 13800`、6 项 LOD 最大体积和 `1,264,640 B ≤ 1,572,864 B` 预算 |
| Node NOAA/Meeus 日轨实算（`2026-10-15` 新宿 `Asia/Tokyo`） | `0` | 得出四时段精确 JST、几何/表观太阳高度、方位角及 `X东/Y上/Z南` 单位方向向量 |
| `pnpm check`（`biome check --error-on-warnings . && turbo run typecheck`） | `0` | Biome 检查 662 files 无告警；Turbo 14/14 packages typecheck 全通过 |
| 每笔提交后 `git log -1 --format=%(trailers)` | `0` | M1/M2/M3 与报告提交均仅含单一 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>` |

- **Unrun checks**: 本单为纯文档调研（零源码/依赖改动），按工程原则未跑 `pnpm build` / `pnpm test` / `pnpm test:e2e`。

---

## 5. Contract Requests (if any)

- **None（无需阻断性契约/根依赖变更）**。
- 顺带记录供主控后续排期参考（本单严守 `ownedPaths` 未碰代码）：`packages/rolling-stock/src/catalog.ts:553–615` 现有归档条目 `sk:vehicle:jp:jr-east-e235-0` 仅存 `bodyLengthMm: 19570`、未区分先头/中间车与车钩距 `20,000 mm`，且旧 Lab A 存在内环号车朝向与受电弓号车颠倒；3D 线在 `W1-S1` / `W1-S3` 直接消费本单 `docs/3d-research/e235-dimensions.json` 即可，不侵入功能线 `packages/rolling-stock/**`。

---

## 6. Open-Source & Honesty Self-Check（已核与未核边界）

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No copyrighted operator images, trademarks, or restricted third-party assets committed
- [x] No fabricated station/fare/schedule facts; every `e235-dimensions.json` parameter explicitly tagged `official` or `approximate`
- [x] Synthetic demonstration script & non-verified stop/door closeups explicitly guarded by `D3D-1` / `D3D-2`

### 已核边界
1. **官方一次规格已核**：E235-000 轨距 1,067 mm、车钩距 20,000 mm、先头车体 19,570 mm / 中间车体 19,500 mm、车宽 2,950 mm、屋顶高 3,620 mm、地板高 1,130 mm、转向架中心距 13,800 mm（DT80/TR264，轴距 2,100 mm，轮径 860 mm）、每侧 4 门 1,300 mm 净开度、单人座宽 460 mm、AU737 集中式冷房 1 基/车、6M5T 11 辆编组（3/6/9 号车受电弓 1/2/1 基；内环 11 号车 `クハE235-0` 先头、1 号车 `クハE234-0` 尾车）。
2. **源码实证已核**：`shinjuku-places.ts` 新宿 14 番线为 `z+` 且 `platformDoors.status = 'none'`；`station-3d/presentation.ts` 新宿 `elevationScale = 0.55`、`north = 'left'`；`feat/p35v2-vehicles@0a9595c` Blender 5.3.1 Draco 导出工艺与 `lab/a-tokyo-atlas-fare@35a8590` 四症状对应源码行。
3. **数值与天文计算已核**：`2026-10-15` 新宿 `Asia/Tokyo` 四时段日轨角与方向向量；11 辆编组总长与 LOD 体积预算自洽。

### 未核边界（需下游/独立核验）
1. **毫米级正式形式图未获取**：逐车 4 门纵向中心偏移（`4,940 mm` 标准门心距、先头车与 10 号车 `~690 mm` 端门内缩）、侧窗具体宽/高尺寸、空调顶高 `4,036 mm` 与受电弓折叠高 `3,950 mm` 均标 `approximate`；严禁仅凭该近似表解锁「真实进站同步开门特写」。
2. **站台停车标与实测屏蔽门坐标不在本单范围**：新大久保与新宿 14 番线实测停车位、轨高及屏蔽门坐标归 `P3.5-3D-W0-S2` 独立核查。
3. **实机渲染视觉与帧时未实测**：四时段参数、AgX 色调映射与 `K0–K5` 闪烁差分均为设计基线，须在 `W2-S3` 与 `W3-S2` 上机实拍验证。
