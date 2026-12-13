# P3.5-3D-W1-S2 · PLATEAU/GSI 离线空间编译器、共面贴地与走廊分块产线

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W1-S2` | Wave 1（空间产线） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-pipeline` / `feat/p35-3d-pipeline` | **第一段（M1）已放行（2026-12-13）**；第二段（M2/M3）等 `W1-S1` 合入后接 `@senkiro/rail-3d-core` 续做 |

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
