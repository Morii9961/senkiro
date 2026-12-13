# P3.5-3D-W1-S2 · PLATEAU/GSI 离线空间编译器、共面贴地与走廊分块产线

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W1-S2` | Wave 1（空间产线） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-pipeline` / `feat/p35-3d-pipeline` | **已合入 `c137a52`（终版候选 `46377af`）** |

**来由**　[技术预研](technical-research.md) §2.2、§2.5、§3.3–§3.4、§8 指出：新大久保→新宿走廊不能直接挪用 B 项目的私有 TKY1 派生库（ODbL 边界与北界覆盖不足），也不能把未切分的路面硬叠在地形上导致闪烁。本单建立 SENKIRO 自有的离线空间编译管线与新大久保→新宿增量分块数据包，供 `W2-S2`/`W2-S3` 消费。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 来源登记门禁与 PLATEAU/GSI 解析基座**
  1. 新建 `packages/rail-3d-pipeline`（纯离线 Node CLI，绝不进入 Web 静态包）：读取 `W0-S1` 的 `spatial-sources.json`，建立**授权门禁**——任一输入缺失权利人、许可版本、获取日期、归因文案或校验哈希时立即中止编译并报错；物理隔离 ODbL 派生数据与核心代码。
  2. 实现 PLATEAU 3D Tiles 1.0 / 1.1 清单与建筑/桥/道路要素提取器、GSI DEM5A/10B（缺失自动降级 10B）共享高程网格构建器（跨块保留 1 圈共享采样，严禁将缺值盲置 0），所有坐标统一经 `@senkiro/rail-3d-core` 双精度转换。
- **M2 · 共面贴地、铁路净空避让与 256 m 走廊分块**
  1. 实现同三角面贴地切分器（借鉴 B `drape.js` 原理、独立实现）：道路、人行道、路缘与地类掩膜共享地表三角网，消除双层近共面 Z-fighting；建筑基底贴地并生成裙边，不削平坡面；隧道口/大ガード高架下切口留出遮挡壳边界。
  2. 实现铁路净空避让与冲突审查清单生成器：程序化建筑与树木自动避让已确认的铁路包络；若两项可信原始地物发生几何交叠，输出 `conflicts.json` 转人工核查，严禁为消除穿模篡改真实地理坐标。
  3. 按 256 m（支持 128/256/512 m 基准开关）输出走廊分块（覆盖新大久保→新宿 + 视距缓冲）、R-tree 空间索引、内容寻址哈希与只读 `manifest.json`（含归因清单、工具链与转换版本、回滚指针）。
- **M3 · 增量构建、合成压力夹具与新大久保→新宿首发编译包**
  1. 新建 `packages/data-tokyo-3d`：包含两部分明确分标签的资产——(a) 供「验证原型 P」与单测离线零网络运行的**合成压力夹具**（坡面、桥下、路缘、180° 异常拓扑、跨块接缝）；(b) 新大久保→新宿走廊经核权编译后的精简清单与分块包（体积严控在预算内，禁止提交 GB 级原始原料）。
  2. 单测验证：两次同源编译哈希逐字节一致、跨块边界高程差 `≤ 0.02 m`、坡面/桥下/路缘贴地残差近零、缺失授权字段被硬门禁拦截。

**ownedPaths**
- `packages/rail-3d-pipeline/**`
- `packages/data-tokyo-3d/**`
- 报告：`docs/dispatch/reports/p35-3d-pipeline.md`

严禁将原始下载数据（CityGML ZIP / 大图包）或未核权外部 FGB/TKY1 提交入 Git。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/rail-3d-pipeline test`、`pnpm --filter @senkiro/data-tokyo-3d test`、`pnpm build` 退出 0。
- 报告实测并列出：单块平均/最大字节数、走廊总交付体积、CPU 编译耗时与峰值 RSS、冲突清单摘要、归因清单核对结果。

## Wave 0 裁定细项（总控 2026-12-13 冻结，分段推进）

**分段约定**：
- **第一段（M1，立即与 `W1-S1` 并行开工）**：建好 `packages/rail-3d-pipeline` 包骨架，落地 **授权硬门禁**（读 `docs/3d-research/spatial-sources.json`）、**PLATEAU 3D Tiles 1.0 `.b3dm` / 1.1 `.glb` 双轨解析器**（兼容 `KHR_draco_mesh_compression`、`EXT_texture_webp`、`EXT_mesh_features`/`EXT_structural_metadata`、`FeatureTable.RTC_CENTER` + `extensions.CESIUM_RTC.center`）、**GSI `dem5a_png` + `dem_png` (DEM10B) 空值修补与 `waterSurfaceMask`**、**三区（`13104+13113+13114`）`gml:id` 去重器**、**增量 `BuildKey` 哈希计算**，以及剥离斜拍墙面 WebP 图集的几何提取管线与单测夹具。第一段不引入 `@senkiro/rail-3d-core`（预留干净的坐标转换注入接口），做完 M1 绿灯 commit 并回报检查点。
- **第二段（M2/M3，等 `W1-S1` 合入后发续做词）**：`git merge integration/phase-3.5-3d` 接上正式 `@senkiro/rail-3d-core` 双精度投影与防重扣守卫，完成共三角面贴地切分、铁路净空避让、`conflicts.json`、256 m 走廊分块与 `packages/data-tokyo-3d` 合成压力夹具 + 精简首发走廊包。

## 独立窗口启动词（第一段 M1 · 总控定稿 2026-12-13 放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线任务 P3.5-3D-W1-S2「PLATEAU/GSI 离线空间编译器、共面贴地与走廊分块产线」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-pipeline 打开独立窗口，分支 feat/p35-3d-pipeline。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-pipeline" feat/p35-3d-pipeline 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w1-s2-spatial-pipeline.md 全文（含「Wave 0 裁定细项」）、README.md、docs/3d-research/spatial-license-registry.md、spatial-sources.json、spatial-frame-spec.md、docs/dispatch/reports/p35-3d-spatial-research.md（Q1–Q5 实测）与 docs/dispatch/HANDOFF_PROTOCOL.md。
本轮先做【第一段 M1】，做完停在检查点回报等 W1-S1 合入后再续做 M2/M3：
1. 新建 packages/rail-3d-pipeline 包骨架（纯离线 Node CLI，绝不进入 Web 静态包），实现授权门禁（缺失来源/许可/哈希硬中止，拦截 forbiddenSources 与 ODbL 混入）。
2. 按 Q2 实现 3D Tiles 1.0 (.b3dm) / 1.1 (.glb) 双轨解析器，兼容 Draco/WebP/EXT_mesh_features/EXT_structural_metadata 以及 FeatureTable.RTC_CENTER + extensions.CESIUM_RTC.center；按 Q3 剥离冗余斜拍墙面图集、保留建筑屋顶/轮廓与语义元数据。
3. 按 Q4 实现 13104+13113+13114 三区 gml:id 去重、GSI dem5a_png (0x800000 NA) 回退 dem_png (DEM10B) 插补与独立 waterSurfaceMask（严禁将 NA 置 0 m），以及确定性 BuildKey 增量哈希计算。
4. 预留与 @senkiro/rail-3d-core 解耦的坐标转换注入接口；用轻量合成/小样单测夹具验证全部解析与门禁，绝不提交原始大数据或外部受限二进制。若需新增包依赖请先停下报总控或在自有 package.json 规范声明。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时写 PAUSED_QUOTA。完成 M1 后跑根目录 pnpm check、本包 test 与 build，提交阶段报告 docs/dispatch/reports/p35-3d-pipeline.md（标 M1 检查点）并回报完整 HEAD 与退出码。合并和推送由主控 P3.5-3D-Coord 负责。
```

## M1 检查点验收与第二段（M2/M3）续做放行（主控 P3.5-3D-Coord · 2026-12-13）

- **M1 核验通过**：工作树干净，头 `839fd7cc6ab96c7ecfe7e6a17f9696c66d4c9b11`（M1 代码 `ec861a4` + 报告 `839fd7c`），两笔提交均仅含 Gemini 共同作者行，全部改动落于 `ownedPaths`（加允许的 `pnpm-lock.yaml`），零新增外部 npm 依赖，15/15 单测与 `cli.js gate` 均退出 0。M1 随整单一起合入，暂不单独合并。
- **第二段续做要求（`W1-S1` 已合入 `176b280` 且集成线根锁文件已刷新）**：
  1. 在原窗口执行 `git merge integration/phase-3.5-3d` 引入正式 `@senkiro/contracts`（`scene3d.ts`）与 `@senkiro/rail-3d-core`。若 `pnpm-lock.yaml` 出现合并冲突，用 `git checkout --ours pnpm-lock.yaml` 后在添加 `@senkiro/rail-3d-core` 依赖时运行 `pnpm install --lockfile-only --ignore-scripts` 与 `pnpm install --frozen-lockfile --ignore-scripts` 干净消解。
  2. 将 M1 预留的 `SpatialCoordinateTransformer` 接入正式 `@senkiro/rail-3d-core`（Zone IX `EPSG:6677` 双精度投影、`heightKind` 单次扣 `N` 防重扣守卫、256 m `tile-local Float32` 量化）；结合 `W1-S1` 提示，在新大久保 `CP-02` 北侧预留足够的走廊/轨道北延缓冲以容下 220 m 11 辆编组起步。
  3. 完成 **M2**：同三角面共面贴地切分器（道路/人行道/路缘/地类共享地表三角网，消除双层共面闪烁）、建筑基底贴地与裙边（不削平坡面）、大ガード高架下与地下开口切洞、铁路净空避让与 `conflicts.json` 审查清单、256 m（支持 128/256/512 m 开关）分块 + R-tree 空间索引 + 内容寻址 `manifest.json`。
  4. 完成 **M3**：新建 `packages/data-tokyo-3d`（明确分标签存放：a. 零网络离线运行的合成压力夹具——坡面/桥下/路缘/180° 异常拓扑/跨块接缝；b. 新大久保→新宿走廊经核权编译后的精简清单与分块包，体积严控预算内，**严禁提交 GB 级原始原料或受限外部二进制**）。验证同源重复编译逐字节一致、跨块共边高程差 `≤ 0.02 m`、授权缺项硬拦截。

### 原窗口续做启动词（第二段 M2/M3 · 总控定稿 2026-12-13）

```text
P3.5-3D-W1-S2 第一段 M1 检查点 839fd7c 已验收通过，且上游 P3.5-3D-W1-S1（@senkiro/rail-3d-core 与 scene3d 契约）已合入 integration/phase-3.5-3d（含最新 pnpm-lock.yaml）。现在放行【第二段 M2/M3】，详读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w1-s2-spatial-pipeline.md 末节「M1 检查点验收与第二段（M2/M3）续做放行」。
1. 在原工作树 E:\Workteree\SENKIRO\p35-3d-pipeline（分支 feat/p35-3d-pipeline）先执行 git merge integration/phase-3.5-3d；若 pnpm-lock.yaml 冲突，统一在新增 @senkiro/rail-3d-core 与 @senkiro/data-tokyo-3d 后通过 pnpm install --lockfile-only --ignore-scripts && pnpm install --frozen-lockfile --ignore-scripts 干净重锁（纯合并提交不加共同作者行）。
2. 将 M1 坐标转换接口正式对接 @senkiro/rail-3d-core（Zone IX 双精度投影、heightKind 防重扣、256 m tile-local Float32），并在新大久保 CP-02 北端留足 220 m 编组起步缓冲。
3. 完成 M2（共三角面贴地切分、建筑裙边、铁路净空避让与 conflicts.json、256 m 分块与 R-tree 索引及 manifest.json）与 M3（新建 packages/data-tokyo-3d，清晰分离合成压力夹具与新大久保→新宿精简走廊编译产物，严禁提交原始大数据或未核权二进制）。
4. 验收：根目录 pnpm check、pnpm --filter @senkiro/rail-3d-pipeline test、pnpm --filter @senkiro/data-tokyo-3d test、pnpm build 全部退出 0；验证重复编译逐字节一致与跨块共边 ≤ 0.02 m；每完成一里程碑绿灯 commit。
署名：你的新提交正文后空一行只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>（纯 merge integration/phase-3.5-3d 提交不加共同作者行）；每次提交后用 git log -1 --format=%(trailers) 核对。完成后更新 docs/dispatch/reports/p35-3d-pipeline.md 为 READY_FOR_MERGE，回交完整 HEAD、命令退出码、单块与走廊实测体积/编译耗时/冲突与归因清单摘要。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 终版验收与合入记录（总控 2026-12-13）

- **合入提交**：`c137a529a11df391613c517b277e89e58e15692d`（纯 `--no-ff`，零多余 trailer，并干净同步 19 个 workspace 项目的 `pnpm-lock.yaml`），终版候选 `HEAD`：`46377afe256347b9000aa1cbc85a1a2bb361dcff`。
- **合规核验**：全部 5 笔自有提交均仅含 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`，纯合并提交 `8bc4e73` 零 trailer；71 个新增文件 100% 位于 `ownedPaths`（`packages/rail-3d-pipeline/**`、`packages/data-tokyo-3d/**`、报告）加允许的根 `pnpm-lock.yaml`，零新增外部 npm 依赖、零 ODbL 或受限原始数据入库。
- **核心指标验收**：28 块 `256 m` 分块规范 JSON 总计 821,143 B（平均 29,327 B / 最大 137,388 B）、编译耗时 366.86 ms / 峰值 RSS 117.0 MiB；`maxDrapeResidualM = 0 m`、`maxCrossChunkSeamErrorM = 0 m`（≤ 0.02 m）、`CP-02` 北延起步缓冲 240.0 m（≥ 220 m）、`railTopElevationM: null`、`coordinatesMutatedCount: 0`、两次独立重编译逐字节一致。
- **集成线独立复跑**：`pnpm install --frozen-lockfile --ignore-scripts`（0）、`pnpm check`（18/18，0）、`pnpm --filter @senkiro/rail-3d-pipeline test`（4 文件 19/19，0）、`pnpm --filter @senkiro/data-tokyo-3d test`（1 文件 8/8，0）、`pnpm --filter @senkiro/rail-3d-assets test`（1 文件 9/9，0）、`pnpm build`（18/18，0，`@senkiro/web` 入口 `191.05 KiB gzip` < 200 KiB）。下游 `P3.5-3D-W2-S2` 随即建树放行。
