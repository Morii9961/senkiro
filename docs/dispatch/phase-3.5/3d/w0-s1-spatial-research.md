# P3.5-3D-W0-S1 · 数据源授权、PLATEAU/GSI 空间基准与样本片勘测

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 集成目标 |
|---|---|---|---|---|
| `P3.5-3D-W0-S1` | Wave 0（立项前调研） | **Gemini 4 Hydrogen** | `E:\Workteree\SENKIRO\p35-3d-spatial-research` / `feat/p35-3d-spatial-research` | `integration/phase-3.5-3d` |

**来由**　[技术预研](technical-research.md) §2.5、§3.2、§3.4、§8、§9 指出：开工离线空间编译器与城市流送前，必须先固化「源与授权清单」「双精度空间参考框架（CRS/高程/大地水准面）」「新大久保→新宿加视距缓冲的 PLATEAU/GSI 样本覆盖与体积实测」「WebGL2 压缩纹理回退矩阵」。任何未核实权利的外部资产（特别是外部样本 E 代码/角色、A 项目媒体、B 派生 ODbL 库）严禁混入产品线。

**现状（基线 `integration/phase-3.5-3d@a938370`）**
- `packages/contracts/src/base.ts` 已定义 `SourceRecord`、`Provenance`、`DataNature`、`LicensePermission`。
- 技术预研 §2.5 已初查 2025 年新宿 `13104`、涩谷 `13113` 的 `bldg_lod1`/`lod2`/`lod2_no_texture` 与 `ubld_lod1`/`lod4`，且指出新大久保北端 `35.70011` 略超 B 演示新宿块北界 `35.7000`，视距缓冲须自行扩边。
- 尚未核验单区 3D Tiles 1.0 vs 1.1 容器差异、逐建筑 LOD2 缺图/年代与 GSI DEM5A/10B 空值边界。

**要做的事（按 M1 / M2 / M3 里程碑推进，每完成一档绿灯 commit）**
- **M1 · 来源与授权总台账**
  1. 逐项核查并登记新大久保 (`35.7013, 139.7003`) → 新宿 (`35.68976, 139.7005`) 走廊及 ±900 m 视距缓冲所需的公开地理与纹理来源：PLATEAU 2025（新宿 `13104`、涩谷 `13113` 及北侧视距涉及的邻区，分 `bldg`/`brid`/`tran`/`ubld`/`veg`/`frn`）、GSI DEM5A/DEM10B 与正射/瓦片条款、OSM（仅限隔离的 ODbL 边界说明）、国土数值情报 N02、KTX2/Basis/Draco 运行时库与 CC0 通用材质来源。
  2. 每项按 `SourceRecord` 字段要求记录：资产 ID、权利人、原始 URL、获取日期、资料年度与 `registration_year`、3D Tiles 版本（1.0 / 1.1）、许可文本版本、商用/再分发/ShareAlike 标志、标准署名文案、加工说明、撤回路径。明确划出禁用清单（A 媒体条款、B 的 ODbL 派生库、E 无许可代码/角色/FGB）。
  3. 产出 `docs/3d-research/spatial-license-registry.md` 与机器可读的 `docs/3d-research/spatial-sources.json`。
- **M2 · 双精度空间参考框架与转换规范**
  1. 明确东京走廊采用的统一工程基准：水平 CRS（评估日本平面直角坐标 IX 系，核实 JGD2011 / JGD2024 成果历元与 EPSG 编码）、垂直基准（Tokyo Peil / TP 版本）、大地水准面模型（GSIGEO2011 / JPGEO2024 现状）与 `H = h - N` 换算防重扣不变量。
  2. 定义客户端局部右手米制系（`X` 东、`Y` 上 TP、`Z` 南）原点、256 m 瓦片分块与 `tile-local Float32` 量化规范，给出双精度往返误差 `≤ 0.01 m`、跨块共边 `≤ 0.02 m`、远距离换原点阈值（~8 km）的数学规格，以及 3D Tiles 地心矩阵 / GSI DEM / 建筑地坪 / 桥面 / 轨顶 / 站台面分栏存储规则。
  3. 产出 `docs/3d-research/spatial-frame-spec.md`。
- **M3 · 样本片覆盖、体积与图形设备回退矩阵**
  1. 对新大久保→新宿走廊（含新大久保北侧、歌舞伎町/西武新宿侧、大ガード、西新宿高楼群天际线）做只读目录/样本片抽查：确认 1.0/1.1 tileset 根包围盒、LOD2 缺失纹理比例、单块 256 m 原料与交付体积预估，并验证单区增量编译的目录哈希快照方案。
  2. 整理桌面 WebGL2 能力与纹理压缩降级矩阵（BPTC/RGTC/EXT_color_buffer_float/disjoint_timer_query 缺失时的 Basis/KTX2 与 RGBA8 回退），在报告第一节列出需总控与 Morii 裁定的 `Q1–Q5` 问题与推荐方案。

**ownedPaths（严禁越界）**
- `docs/3d-research/spatial-license-registry.md`
- `docs/3d-research/spatial-frame-spec.md`
- `docs/3d-research/spatial-sources.json`
- `docs/dispatch/reports/p35-3d-spatial-research.md`

纯调研文档，不改任何业务代码、测试、脚本或依赖。写区外改动一律先停下请示。

**验收**
- 每条外部事实附原始 URL、定位与访问日期；无法核实的写明「未核实」与查过的位置，不凭推测补空。
- 报告第一节明确给出供 `W1-S1`（核心空间框架）与 `W1-S2`（离线编译器）直接消费的 `Q1–Q5` 裁定建议、理由与风险。
- 根目录 `pnpm check` 退出 0；JSON 语法有效；无密钥、无原始大数据入库。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 3D 并行线调研单 P3.5-3D-W0-S1「数据源授权、PLATEAU/GSI 空间基准与样本片勘测」，执行模型 Gemini 4 Hydrogen。在 E:\Workteree\SENKIRO\p35-3d-spatial-research 打开独立窗口，分支 feat/p35-3d-spatial-research。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-spatial-research" feat/p35-3d-spatial-research 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）里写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w0-s1-spatial-research.md 全文、同目录 README.md、technical-research.md（重点 §2.5、§3.2–§3.4、§8、§9、§10.1）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单 M1/M2/M3 推进，只改 ownedPaths 内的 4 个文件；纯调研不写应用代码、不增依赖；写区外改动或现状与派单不符时先停下报总控。每完成一个里程碑立即绿灯 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；报告 Model Used 写 Gemini 4 Hydrogen（若实际执行模型与派单不同，按实际执行者署名并在报告写明）。每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35-3d-spatial-research.md，标题及回执标注 P3.5-3D-W0-S1，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、Q1–Q5 裁定建议、已核与未核边界。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 验收与裁定（主控 P3.5-3D-Coord · 2026-12-13）

- **候选与合并**：候选 `64b6790929c0a3b71941714cfdeb725ea22681d3`（base `4042a8c`），已以纯 `--no-ff` 合入 `integration/phase-3.5-3d`（合并提交 `0be0a52`）。3 笔提交（`c6e0520`、`88ecd09`、`64b6790`）均仅含单一 Gemini 共同作者行，与 `Model Used: Gemini 4 Hydrogen` 一致；4 个产出文件 100% 落于 `ownedPaths`，`git diff --check`、`merge-tree`、`spatial-sources.json`（22 条 sources / 4 条 forbiddenSources）与原窗口 `pnpm check`（662 文件 / 14 包）全部通过。**至此 Wave 0 三单全部验收合入（3/3，零 Codex 额度消耗）。**
- **Q1–Q5 正式裁定（全数采纳并冻结至 `W1-S1` / `W1-S2` / `W2`）**：
  1. **`Q1`（垂直基准与防重扣）**：工程唯一渲染高度锁定 **Tokyo Peil（TP）正高 `H`**；`SpatialFrameSpec` 强制携带 `heightKind`（`ellipsoidal_h` / `orthometric_tp` / `unknown`）与 `geoidModelApplied`；仅对椭球高源（如 PLATEAU 3D Tiles）执行一次 `H = h - N`（默认 `GSIGEO2011`，契约保留 `JPGEO2024` 切换枚举），严禁对 GSI DEM 再扣 `N`。
  2. **`Q2`（3D Tiles 1.0/1.1 双轨解析）**：严禁按年份或目录 `format_version` 分流，`W1-S2` 按 `tileset.json` `asset.version` 与叶子扩展名（`.b3dm` / `.glb`）双轨解码；同时支持 `KHR_draco_mesh_compression`、`EXT_texture_webp`、`EXT_mesh_features` / `EXT_structural_metadata`，并兼容 `FeatureTable.RTC_CENTER` 与 `extensions.CESIUM_RTC.center`（Float64 叠加 `root.transform`）。
  3. **`Q3`（混合立面与纹理瘦身）**：鉴于新大久保北侧 LOD2 缺图率 `100%`、稠密商区斜拍 WebP 单块达 `625 KB`，`W1-S2` 取 `bldg_lod2` / `bldg_lod2_no_texture` 轮廓与屋顶形体并剥离全量斜拍墙面图集，建筑立面统一交 `W2-S2` 米制程序化立面与夜窗视差着色器接管。
  4. **`Q4`（三区缓冲与 DEM 空值修补）**：±900 m 走廊裁剪覆盖 **`13104`（新宿）+ `13113`（渋谷）+ `13114`（中野）** 并按 `gml:id` 去重；地形优先 `dem5a_png`，`0x800000 (NA)` 像素由 `dem_png` (DEM10B) 插补并单建 `waterSurfaceMask`，严禁置 `0 m`。
  5. **`Q5`（WebGL2 / Basis 降级）**：禁用无 Basis 的裸 BC5/BC7 KTX2；共享纹理统一 KTX2 + Basis Universal（颜色 `ETC1S`、数据 `UASTC`）；缺 `bptc`/`rgtc` 切 `compat` 低分通道（≤512² RGBA8/程序材质）；缺 `EXT_color_buffer_float` 退 LDR；缺 `EXT_disjoint_timer_query_webgl2` 或 `disjoint` 记 `null`。
- **放行动作**：**正式放行 `P3.5-3D-W1-S1`（Codex GPT-6.2 Sol · 全量推进）** 与 **`P3.5-3D-W1-S2` 第一段 M1（Gemini 4 Neon · 授权门禁 + 双容器解析 + DEM 空值修补，做完 M1 停在检查点等 `W1-S1` 合入）**。
