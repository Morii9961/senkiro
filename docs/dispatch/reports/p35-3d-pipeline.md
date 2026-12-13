# Dispatch Report — P3.5-3D-W1-S2

- **Work Order**: `P3.5-3D-W1-S2`（PLATEAU/GSI 离线空间编译器、共面贴地与走廊分块产线）
- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3d-pipeline`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3d-pipeline`
- **Integration Target**: `integration/phase-3.5-3d`
- **Original Base Commit (M1)**: `a9ec15f43d00b0bc7ac72353a558a14bb52d9889`
- **Merged Integration Commit (M2/M3 Base)**: `0e09554fa245c3f6f4c879c2946ddd434273b22a`（纯合并提交 `8bc4e7386f1daf7e28b91d24320fe54e4e30b613`，无共同作者行）
- **Milestone Commits**:
  - **M1**: `ec861a4c8d2a4f1aa2ee3011e70ae0857f67761b`（报告检查点 `839fd7cc6ab96c7ecfe7e6a17f9696c66d4c9b11`）
  - **M2**: `c944790bb0d1c4d98a3e671d84a7716d92c98ef8`
  - **M3**: `ca0e685ee2a74437846bc9a569136fb3cc81aea7`
- **Model Used**: `Gemini 4 Neon`

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`（`packages/rail-3d-pipeline/**`、`packages/data-tokyo-3d/**`、`docs/dispatch/reports/p35-3d-pipeline.md`）+ `HANDOFF_PROTOCOL.md` §2.1 允许的根 `pnpm-lock.yaml`（仅登记新 workspace importer，零修改根 `package.json`、零新增外部 npm 依赖）：`YES`
- `git diff --name-only integration/phase-3.5-3d...HEAD` 完整清单：
  - `docs/dispatch/reports/p35-3d-pipeline.md`
  - `packages/rail-3d-pipeline/**`（24 个文件：包配置、离线 CLI、授权门禁、3D Tiles 1.0/1.1 解析与墙面剥离、PNG/GSI DEM5A-10B、三区去重、BuildKey、M2 共面贴地/净空冲突/R-tree/分块编译器与 4 套单测）
  - `packages/data-tokyo-3d/**`（46 个文件：包配置、浏览器安全类型与查询接口、5 组合成压力夹具、离线编译脚本、28 块内容寻址 `256 m` 分块 JSON + `manifest.json` + `rtree.json` + `conflicts.json` + 浏览器安全分片编译模块与 M3 验收单测）
  - `pnpm-lock.yaml`（经 `pnpm install --lockfile-only --ignore-scripts && pnpm install --frozen-lockfile --ignore-scripts` 干净重锁，零新下载外部依赖）

---

## 2. Milestones Completed

- [x] **M1（`ec861a4`）**：`packages/rail-3d-pipeline` 离线包骨架、授权与 ODbL 硬门禁（`src/license-gate.ts`）、3D Tiles 1.0 (`.b3dm`) / 1.1 (`.glb`) 双轨解析器（兼容 Draco / WebP / `EXT_mesh_features` / `EXT_structural_metadata` / `FeatureTable.RTC_CENTER` + `CESIUM_RTC.center`）、Q3 斜拍墙面图集剥离（`src/tiles3d/*`）、`13104+13113+13114` 三区 `gml:id` 去重（`src/dedup.ts`）、GSI `dem5a_png` (`0x800000` NA) 回退 `dem_png` (DEM10B) 与独立 `waterSurfaceMask`（`src/png.ts` / `src/gsi-dem.ts`）及确定性 `BuildKey`（`src/build-key.ts`）。
- [x] **M2（`c944790`）**：
  - 坐标层正式接入 `@senkiro/rail-3d-core`（`src/coords.ts`：`TOKYO_CORRIDOR_FRAME` EPSG:6677 Zone IX 五阶 Krüger 双精度投影、`heightKind` 单次扣 `N` 防重扣守卫、`128 / 256 / 512 m` `tile-local Float32` 量化与反解）。
  - 走廊轨道北端起步缓冲（`src/corridor-envelope.ts`）：在 `CP-02`（新大久保站台中心）北侧预留 **`240 m`（硬门禁 ≥ `220 m`）** 平顺切向缓冲，完整容纳 11 辆 `220 m` E235-000 编组起步，且 `railTopElevationM` 严格保留 `null`。
  - 同三角面共面贴地切分、建筑坡面裙边与下穿切洞（`src/drape.ts`）：道路/人行道/路缘/轨床/水域/广场按优先级直接切入共享地表三角网，以精确重心高程插值消除双层共面 Z-fighting；建筑按基底最低点生成向下裙边而不削平坡面；大ガード与第一大久保下穿口生成地形切洞与遮挡壳边界循环。
  - 铁路净空避让与 `conflicts.json`（`src/clearance.ts`）：程序化建筑与树木自动避让铁路包络；可信原始地物重叠或侵入包络时**绝不篡改真实地理坐标**（`coordinatesMutatedCount: 0`），输出结构化冲突记录转人工核查。
  - 走廊分块与空间索引（`src/rtree.ts`、`src/corridor-compiler.ts`）：支持 `128 / 256 / 512 m` 基准开关（默认 `256 m`）、STR 确定性 2D R-tree、内容寻址 SHA-256 分块与只读 `manifest.json`（含归因清单、工具链与转换版本、回滚指针 `rollbackPointer` 与跨块接缝自测 `measureCrossChunkSeamErrorM`）。
- [x] **M3（`ca0e685`）**：
  - 新建 `packages/data-tokyo-3d`（`@senkiro/data-tokyo-3d`，`tsconfig.build.json` 设 `"types": []`，运行时导出 100% 浏览器安全、零 Node 依赖，绝不拉入 `@senkiro/rail-3d-pipeline`）。
  - 清晰分标签存放两套资产：
    1. **合成压力夹具**（`src/fixtures.ts`，`assetTag: 'synthetic-stress-fixture'`，`dataNature: 'synthetic'`，`requiresSyntheticDisclosure === true`）：覆盖坡面贴地与裙边、大ガード桥下切洞、路缘与 DEM5A `0x800000` 水域回退 DEM10B、`169° / 180°` 异常折返拓扑负例（由 `@senkiro/rail-3d-core` 抛出 `TOPOLOGY_HAIRPIN_REVERSAL` 拦截）、`2×2` `256 m` 跨块接缝（`≤ 0.02 m`）。
    2. **新大久保→新宿首发精简编译包**（`assets/shin-okubo-shinjuku/` + `src/corridor-pack.ts`，`assetTag: 'corridor-compiled-pack'`，`dataNature: 'derived'`）：经 `enforceLicenseGate` 核权，覆盖 `x ∈ [-512, 512]`、`z ∈ [-1024, 768]`（含 `CP-02` 北延 `240 m` 缓冲至新宿南口甲州街道）共 **28 块 `256 m` 分块**。

---

## 3. 实测体积、耗时、冲突与归因核对摘要

### 3.1 新大久保→新宿走廊编译包实测（`pnpm --filter @senkiro/data-tokyo-3d compile:corridor`）

| 指标 | 实测值 | 门槛 / 备注 |
|---|---|---|
| 分块规格与数量 | `256 m` × **28 块**（`4 × 7` 网格） | 支持 `128 / 256 / 512 m` 基准开关 |
| 单块平均字节数（规范 JSON） | **29,327 B**（28.6 KiB） | 远低于 256 m 预算上限 |
| 单块最大字节数（规范 JSON） | **137,388 B**（134.2 KiB） | 含新宿站/大ガード稠密切分区域 |
| 走廊分块总交付体积（规范 JSON） | **821,143 B**（801.9 KiB / 0.78 MiB） | 磁盘格式化后 28 块合计 `1,115,813 B`，含 `manifest/rtree/conflicts` 总计 `1,151,216 B`（1.10 MiB） |
| CPU 编译耗时 | **366.86 ms** | 单次冷启动全走廊编译 |
| 峰值 RSS 内存 | **122,732,544 B**（117.0 MiB） | Node 24 进程 `process.memoryUsage().rss` |
| 贴地重心残差（`maxDrapeResidualM`） | **`0 m`**（单测门槛 `< 1e-5 m`） | 4,701 个共面三角面，2 处下穿切洞（第一大久保 + 新宿大ガード） |
| 跨块共边高程差（`maxCrossChunkSeamErrorM`） | **`0 m`**（硬红线 `≤ 0.02 m`） | 世界格点对齐 + `@senkiro/rail-3d-core` tile-local Float32 |
| `CP-02` 北端编组起步缓冲 | **`240.0 m`**（硬要求 `≥ 220 m`） | 完整容纳 11 辆 `220 m` E235-000 编组 |
| 同源重复编译确定性 | **逐字节一致** | `manifestSha256 = 3ff3defa2e9c85f06666db574373b759b5ab5f3519ed22e2f47a7a42872bc6b1`、`buildKey = 2248d0ebb83b5bd37127600d77aa5674eb1d28e493e2ad3f79a2d87b46538f26` |

### 3.2 冲突清单摘要（`assets/shin-okubo-shinjuku/conflicts.json`）

- 首发新大久保→新宿编译包：
  - `avoidedProceduralCount`: **`2`**（自动避让侵入铁路包络的程序化建筑 `proc:infill-clearance-avoided` 与程序化树木 `tree:rail-clearance-avoided`）
  - `totalConflicts`: **`0`**（经核对的可信地物在首发走廊包内无未决冲突；高架跨路桥 `brid:13104:shinjuku-ogard` 与 `brid:13113:koshu-kaido-south` 显式标记 `isIntentionalGradeSeparation: true`）
  - `coordinatesMutatedCount`: **`0`**（绝不为掩盖穿模改动地理坐标）
- 冲突审查机制单测验证（`packages/rail-3d-pipeline/tests/m2-compiler.test.ts`）：已验证可信 PLATEAU 建筑侵入铁路包络（`rail_envelope_intrusion`）与两栋可信建筑互叠（`trusted_feature_overlap`）时均原样保留坐标并写入 `conflicts.json`。

### 3.3 归因清单与授权核对（`assets/shin-okubo-shinjuku/manifest.json`）

- 已核准输入源：**12 项**（`13104` 新宿区 5 项、`13113` 渋谷区 2 项、`13114` 中野区 1 项、GSI `dem5a_png` / `dem_png` 2 项、KSJ `N02-24` 1 项、SENKIRO 原创程序资产 1 项），`isOdbl: false` 比例 **100%**，`forbiddenSources` 命中 **0**。
- 归因文案（7 条全量写入只读 `manifest.json`）：
  1. `出典：3D都市モデル（Project PLATEAU）新宿区（2025年度）（国土交通省・新宿区）を加工して作成`
  2. `出典：3D都市モデル（Project PLATEAU）渋谷区（2025年度）（国土交通省・渋谷区）を加工して作成`
  3. `出典：3D都市モデル（Project PLATEAU）中野区（2025年度）（国土交通省・中野区）を加工して作成`
  4. `出典：国土地理院 地理院タイル（標高タイル・基盤地図情報数値標高モデル DEM5A）（https://maps.gsi.go.jp/development/ichiran.html）を加工して作成`
  5. `出典：国土地理院 地理院タイル（標高タイル・基盤地図情報数値標高モデル DEM10B）（https://maps.gsi.go.jp/development/ichiran.html）を加工して作成`
  6. `出典：国土数値情報（鉄道データ N02-24）（国土交通省）を加工して作成`
  7. `SENKIRO Project Original Procedural Assets (AGPL-3.0-only)`

---

## 4. Verification Results (Real Runs Only)

全部命令均在 `E:\Workteree\SENKIRO\p35-3d-pipeline`（`feat/p35-3d-pipeline`）真实执行：

| 命令 | 退出码 | 实测摘要 |
|---|---:|---|
| `pnpm install --lockfile-only --ignore-scripts && pnpm install --frozen-lockfile --ignore-scripts` | `0` | 18 workspace projects 锁文件重锁并校验一致，零新增外部下载 |
| `pnpm --filter @senkiro/data-tokyo-3d compile:corridor` | `0` | 生成 28 块 `256 m` 分块、`manifest.json`、`rtree.json`、`conflicts.json` 及浏览器安全编译模块 |
| `pnpm check`（根目录 `biome check --error-on-warnings . && turbo run typecheck`） | `0` | 758 files checked（0 errors, 0 warnings）；17/17 packages typechecked |
| `pnpm --filter @senkiro/rail-3d-pipeline test` | `0` | 4 test files passed, **19/19 tests passed** |
| `pnpm --filter @senkiro/data-tokyo-3d test` | `0` | 1 test file passed, **8/8 tests passed**（含两次独立重编译逐字节一致、跨块接缝 `≤ 0.02 m`、5 组压力夹具与缺授权硬拦截） |
| `pnpm build`（根目录全仓构建） | `0` | **17/17 packages built**（含 `@senkiro/web` Vite 生产构建，`index` gzip `197.53 KiB < 200 KiB` 未受影响） |

- **未执行项说明**：`pnpm test:e2e`（浏览器 Playwright 回归，本单未修改 `apps/web` 与任何前端页面，交由 W3/W4 联调与终验覆盖）。

---

## 5. Contract Requests

- **None**。本单未改动 `packages/contracts`、`packages/rail-3d-core`、根 `package.json` 或任何既有包源码，亦未新增任何外部 npm 依赖。

---

## 6. Open-Source & Honesty Self-Check

- [x] 零 API Key、Token、`.env`、GB 级原始 CityGML/3D Tiles 原料或外部受限二进制（TKY1 / FGB / Xbot.glb）入库
- [x] 未在 `E:\SENKIRO`（`main`）或 `E:\SENKIRO\worktrees\integration-phase-3.5` 写入任何文件
- [x] 合成压力夹具（`dataNature: 'synthetic'`）与编译走廊包（`dataNature: 'derived'`）严格分标签隔离；`railTopElevationM` 全程保持 `null`，未伪造实测轨顶
- [x] 全部提交署名经 `git log -1 --format=%(trailers)` 逐笔核对：所有自有提交仅含 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`；纯 merge 提交 `8bc4e73` 不含共同作者行
