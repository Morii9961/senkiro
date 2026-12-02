# Phase 1 执行总览与多工作树派单作战图（`SENKIRO Atlas`）

> **阶段目标**：筑牢京阪神 8 社空间数据脊梁与离线 `PMTiles` 矢量图鉴（含关东预览区切换）、落地京都站四社复合体 3D/2D 室内导航模型，打通「宏观线路地图 ↔ 梅田/京都/新宿 3D 枢纽」双向深链下钻，并顺手清零 Phase 0 `P0-W2` 移交的全部遗留修复。  
> **当前集成基线分支**：`integration/phase-1`（基于 `main@0f7b764`）  
> **技术规范与冻结 ID 注册表**：[docs/02-phase1-atlas-spec.md](../../02-phase1-atlas-spec.md)  
> **交接总规程**：[HANDOFF_PROTOCOL.md](../HANDOFF_PROTOCOL.md)

---

## 1. Wave 1（三路直发零冲突）→ Wave 2 依赖拓扑

> **当前进度（2026-11-30 · `ac29690`）**：Phase 1 全部 6 个单元已合入，**Exit Gate 1 通过**（判定见 §5.7），`integration/phase-1` 已以 `--no-ff` 合并进 `main` 并推送。下一步进入 Phase 2 Wave 0。

> **架构评估结论（跳过 `P1-W0`）**：`main@0f7b764` 上的 `@senkiro/contracts` v1.0（含 `P0-W2` 上提字段）与 `@senkiro/station-3d`（已含 `onNavigateExternalLine`）已完整覆盖 Phase 1 所需全部契约类型；跨包数据通过 `apps/web/src/slots/slots.tsx` 新增 `AtlasDataSourceSlot` 解耦。因此 **无需增开 `P1-W0` 代码波次**，Wave 1 三路工作树可直接基于 `integration/phase-1` 同时启动！

```mermaid
flowchart LR
    Coord1["P1-Coord (已完成)<br/>integration/phase-1<br/>冻结关西 ID / PMTiles / 许可矩阵"] --> S1["Wave 1 · P1-S1 (并行)<br/>feat/p1-data-kansai<br/>data-pipeline + data-kansai (.pmtiles + 关东预览)"]
    Coord1 --> S2["Wave 1 · P1-S2 (并行)<br/>feat/p1-atlas-ui<br/>MapLibre Atlas UI + base.css 与 Web 修复"]
    Coord1 --> S3["Wave 1 · P1-S3 (并行)<br/>feat/p1-station-kyoto<br/>京都四社 3D/2D + Worker/Engine 加固"]
    S1 --> W2["Wave 2 · P1-W2 (汇合后启动)<br/>feat/p1-w2-exit-gate<br/>槽位接线 + 公共瓦片装配 + Exit Gate 1 E2E"]
    S2 --> W2
    S3 --> W2
    S3 --> S4["Wave 2 · P1-S4 (并行)<br/>feat/p1-station-polish<br/>站内事实核查 + R1 命名 + 3D/2D 收尾"]
    W2 --> Exit1["主控复跑全仓 + Exit Gate 1 合并进 main"]
    S4 --> Exit1
```

---

## 2. Phase 1 派单索引与 `ownedPaths` 零重叠核验矩阵

| 波次 | Session | 推荐模型 | 分支（Base: `integration/phase-1`） | 建议工作树路径 | 独占路径 `ownedPaths` | 状态 | 派单书 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Wave 0** | **P1-Coord** | Gemini（主控） | `integration/phase-1` | `E:\SENKIRO\worktrees\integration-phase-1` | `docs/**`（仅文档与调度） | **✅ 已就绪** | [02-phase1-atlas-spec.md](../../02-phase1-atlas-spec.md) |
| **Wave 1** | **P1-S1** `[REP-02]` | Gemini | `feat/p1-data-kansai` | `E:\Workteree\SENKIRO\p1-data-kansai` | `packages/data-pipeline/**`, `packages/data-kansai/**`, `pnpm-lock.yaml`, `docs/dispatch/reports/p1-s1-data-kansai.md` | **✅ 已合并验收**（`0f1e70e`，全仓 `384/384` + E2E `20/20`） | [p1-s1-data-kansai-brief.md](./p1-s1-data-kansai-brief.md) · [报告](../reports/p1-s1-data-kansai.md) |
| **Wave 1** | **P1-S2** | Claude | `feat/p1-atlas-ui` | `E:\Workteree\SENKIRO\p1-atlas-ui` | `packages/ui-kit/**`, `apps/web/**`, `pnpm-lock.yaml`, `docs/dispatch/reports/p1-s2-atlas-ui.md` | **✅ 已合并验收**（`82ea02a`，全仓 `364/364` + E2E `20/20`） | [p1-s2-atlas-ui-brief.md](./p1-s2-atlas-ui-brief.md) · [报告](../reports/p1-s2-atlas-ui.md) |
| **Wave 1** | **P1-S3** `[REP-01]` | GPT / Codex | `feat/p1-station-kyoto` | `E:\Workteree\SENKIRO\p1-station-kyoto` | `packages/data-stations/**`, `packages/station-3d/**`, `packages/local-db/**`, `packages/fare-engine/**`, `docs/dispatch/reports/p1-s3-station-kyoto.md` | **✅ 已合并验收**（`8d94f82`，含第三轮验收修复；全仓 `486/486` + E2E `20/20`） | [p1-s3-station-kyoto-brief.md](./p1-s3-station-kyoto-brief.md) · [第三轮指南](./p1-s3-sol-round3-guide.md) · [报告](../reports/p1-s3-station-kyoto.md) |
| **Wave 2** | **P1-W2** | Claude | `feat/p1-w2-exit-gate` | `E:\Workteree\SENKIRO\p1-w2-exit-gate` | `apps/web/**`, `packages/data-kansai/**`, `packages/contracts/src/track.ts`（仅 M0 `reasonNames`，主控特批）, `packages/contracts/tests/station-complex-exclusion.test.ts`, `pnpm-lock.yaml`, `docs/dispatch/reports/p1-w2-exit-gate.md` | **✅ 已合并验收**（`ac29690`，全仓 `544/544` + E2E `85/85` 四种浏览器配置） | [p1-w2-exit-gate-brief.md](./p1-w2-exit-gate-brief.md) · [报告](../reports/p1-w2-exit-gate.md) |
| **Wave 2** | **P1-S4** `[REP-01]` | Claude（或 Codex） | `feat/p1-station-polish` | `E:\Workteree\SENKIRO\p1-station-polish` | `packages/data-stations/**`, `packages/station-3d/**`, `docs/dispatch/reports/p1-s4-station-polish.md` | **✅ 已合并验收**（`30a63d9`，全仓 `503/503` + E2E `20/20`） | [p1-s4-station-polish-brief.md](./p1-s4-station-polish-brief.md) · [报告](../reports/p1-s4-station-polish.md) |

> **零重叠核验**：Wave 2 两路中，`P1-W2` 独占 `apps/web/**`、`packages/data-kansai/**` 与契约一项字段，`P1-S4` 独占 `packages/data-stations/**`、`packages/station-3d/**`；`P1-S4` 不改 `SkId`、公开导出名、`<StationExplorer />` props 与 `data-*` / ARIA，保证 `P1-W2` 的接线与 E2E 不受影响。Wave 1 三路（`P1-S1` / `P1-S2` / `P1-S3`）各自独占完全不相交的 `packages/*`、`apps/*` 与 `reports/*` 路径（`pnpm-lock.yaml` 按总规程仅允许各自增删依赖时自动更新，若汇合时冲突由主控执行 `pnpm install --lockfile-only` 消解）。

---

## 3. `P0-W2` 验收遗留项（3 项必修 + 10 项小改进）分拣落位表

| 来源序号 | 事项摘要 | 归属路径 | Phase 1 接单人 |
| --- | --- | --- | --- |
| **必修 #1** | `@senkiro/ui-kit` 暴露 `./base.css` 并在 `apps/web/src/main.tsx` 显式导入 + E2E 断言 `margin: 0` 与 `border-box` | `packages/ui-kit/**` + `apps/web/**` | **`P1-S2`** |
| **必修 #2** | 窄屏 E2E（#7–#10）从根 `scrollWidth` 改为 `[role=dialog]` 等 `position: fixed` 元素级右边界断言 | `apps/web/tests/e2e/**` | **`P1-S2`** |
| **必修 #3** | `local-db` Worker 回传降级原因（`unsupported` / `pool-busy`），Web 三语文案准确区分“不支持”与“被其他标签页占用” | `packages/local-db/**`（Worker）+ `apps/web/**`（文案/展示） | **`P1-S3`（Worker）+ `P1-S2`（UI 文案）** |
| **小项 #1** | `packages/fare-engine/src/route.ts:81`：任意带 `status` 的拒绝对象必须 fail-closed 阻断计价 | `packages/fare-engine/**` | **`P1-S3`** |
| **小项 #2** | `packages/fare-engine/src/pack.ts:23`：更正 `@deprecated FareRoutingOptions` 形状变更注释或清理说明 | `packages/fare-engine/**` | **`P1-S3`** |
| **小项 #3** | `packages/station-3d/src/ui/StationExplorer.tsx:145`：外部切换楼层非空时同步重置 `explodedState` | `packages/station-3d/**` | **`P1-S3`** |
| **小项 #4** | `apps/web/src/slots/adapters/local-db-probe.tsx:208`：`readStatus` 异常捕获与写入/清空/导出失败时保留操作按钮 | `apps/web/**` | **`P1-S2`** |
| **小项 #5** | `apps/web/src/modules/JourneyModule.tsx` & `ProfileModule.tsx`：探针使用独立加载/报错文案，不沿用枢纽文案 | `apps/web/**` | **`P1-S2`** |
| **小项 #6** | `apps/web/tests/slots-integration.test.tsx:132`：修复可选链断言缺失元素仍通过的问题 | `apps/web/tests/**` | **`P1-S2`** |
| **小项 #7** | `apps/web/src/shell/HubPanel.tsx:43`：`SlotBoundary` 增加 `key={hub.id}` 防止错误状态跨枢纽残留 | `apps/web/src/shell/**` | **`P1-S2`** |
| **小项 #8** | `apps/web/vite.config.ts:27`：增加对主入口 chunk 体积的显式预算检查（防 `three`/`maplibre-gl` 意外打入主块） | `apps/web/**` | **`P1-S2`** |
| **小项 #9** | `apps/web/tests/e2e/exit-gate-0.spec.ts:210`：枢纽 chunk 零请求用例补齐正向对照断言 | `apps/web/tests/e2e/**` | **`P1-S2`** |
| **小项 #10** | `exit-gate-0.spec.ts` 三语刷新用例补全令牌 CSS 变量值与 URL 参数复核 | `apps/web/tests/e2e/**` | **`P1-S2`** |
| **P2 补充** | `apps/web` E2E 增测 Firefox、WebKit 与无 GPU 软件渲染降级路径 | `apps/web/tests/e2e/**` | **`P1-W2`（Exit Gate 1）** |

> 注：`LocalDb` 探针合成行（`dataNature === 'synthetic'`）排除测试保留移交 Phase 3 `P3-S1`。
>
> **进度（2026-11-28 · `82ea02a`）**：`P1-S2` 名下的必修 #1、#2、#3（Web 文案侧）与小项 #4–#10 已随 `feat/p1-atlas-ui` 合入。#3 的 Worker 侧仍由 `P1-S3` 交付；在此之前，旧驱动不回传原因时 Web 显示“存储层未报告回退原因”。

---

## 4. Exit Gate 1 验收标准（Phase 1 收官条件）

1. 全仓 `pnpm check && pnpm build && pnpm test` 全绿（`Biome 2.6.9` 0 错误 0 警告、`TS 7.0.2` 严格编译通过）。
2. 京阪神 8 社空间数据通过 `TrackGraphIndex.issues.length === 0` 与 `assertOdbLIsolation`；`kansai-rail.pmtiles`、`kanto-rail.pmtiles` 及物理隔离 `kanto-rail-vertical.odbl.pmtiles` 全部可由 `pmtiles` v4 读取验证。
3. 搜索「大阪」「梅田」「京都」「河原町」「祇園四条」准确区分全部独立站与复合体（`sk:complex:kansai:kyoto` 严格仅含 JR西日本 / JR東海 / 近鉄 / 地下鉄烏丸線 4 站，绝不混入河原町/祇園四条）。
4. 梅田 7 站、京都 4 社、新宿 10 站均可在浏览器内流畅运行命令式 3D / 2D 横向分栏图与无台阶寻路，并与 Atlas 宏观地图双向 URL 深链联动。
5. Playwright Exit Gate 1 E2E（含 Chromium + Firefox + WebKit + 软件渲染降级路径）全绿，主控以 `--no-ff` 合并 `integration/phase-1` 进 `main` 并推送远端。

---

## 5. Wave 1 合入记录与移交 `P1-W2` 的事项

### 5.1 `P1-S2` 合入核验（2026-11-28 · 主控 Claude）

- 合入点 `82ea02a`（`--no-ff`，来源 `feat/p1-atlas-ui@fe03b3d`，最后代码提交 `7dd4690`）。41 个改动文件全部落在 `ownedPaths`；无密钥、`.env`、`raw/`、`.zip`、`.pmtiles` 或图片入库；`apps/web` 未导入 `@senkiro/data-kansai` 与京都数据；除 `useAppSearch()` 自身实现外无裸 `useSearch()`。`pnpm-lock.yaml` 新增项仅为 `maplibre-gl@5.24.1`、`pmtiles@4.5.0` 及其纯 JS 依赖。
- 主控在合入点清缓存复跑：Biome 220 文件 0 错 0 警，8 个项目 typecheck / build 全部通过，全仓 **364/364** 单测（`ui-kit` 31、`web` 94，其余与基线相同），Playwright **20/20**（硬件 GPU：ANGLE / RTX 4080 Laptop D3D11）。生产入口 + 静态依赖 172.7 kB gzip（预算 200 kB）。
- 主控目视 E2E 截图：MapLibre 无字体 / 图标 / 底图服务器时离线绘出线、站、站号与 “3D” 徽章；预览夹具在地图状态栏与 Atlas 面板均标为合成数据；京都复合体条目醒目列出“不含（防误并）”。

### 5.2 `P1-S1` 合入核验（2026-11-28 · 主控 Claude）

- 合入点 `0f1e70e`（`--no-ff`，来源 `feat/p1-data-kansai@1eba383`）。50 个改动文件全部落在 `ownedPaths`；无密钥、`.env`、`raw/` 或 `.zip` 入库。入库的生成物为 `packages/data-kansai/src/**/generated/*.ts`（约 3.8 MB）与 `packages/data-kansai/tiles/*.pmtiles`（共 3.6 MB），属规范 §3.1 / 派单书 M2.4 约定的随包产物。`pnpm-lock.yaml` 新增仅 `geojson-vt@4.0.3`、`pmtiles@4.5.0` 与两个新包条目，与 `P1-S2` 的改动自动合并无冲突，并通过 `pnpm install --offline --frozen-lockfile`。
- 数据核对（主控直接加载 `@senkiro/data-kansai` 导出）：
  - `sk:complex:kansai:kyoto` 严格为 JR西日本 / JR東海 / 近鉄 / 烏丸線 4 站；`explicitlyExcluded` 覆盖京都河原町、祇園四条、烏丸、四条、七条。`osaka-umeda` 7 站 ID 与 `data-stations/umeda` 一致；`kanto:shinjuku` 10 站。16 个关西复合体与规范 §2.3 一一对应，5 组直通 ID 与边界站与 §2.4 一致；`takeda` 排除播但线竹田。
  - 诚实性：908 个区段 `operatingKm` 全为 `null`；32 个换乘 `walkingMinutes` 全为 `null`，6 个 `in_gate`（京都 JR西↔JR東海、新大阪 JR西↔JR東海、大阪難波 近鉄↔阪神、天神橋筋六丁目、竹田、御陵）其余 `out_of_gate`。878 站中仅 54 站带人工核对的简中 / 英文 / 假名，43 站带站号，其余为 `null`（界面回退日文原名）。
  - 许可：关西主图只引用 KSJ N02-24（CC BY 4.0 互换）、人工核对参照（CC0）与各社官网事实（`redistribution: no`，仅事实）；ODbL 仅出现在 `kantoVerticalLayer` 与 `kanto-rail-vertical.odbl.pmtiles`，两张主图均通过 `assertOdbLIsolation`。
- 主控在合入点清缓存复跑：Biome 265 文件 0 错 0 警，10 个项目 typecheck / build 全部通过，全仓 **384/384** 单测（新增 `data-pipeline` 8、`data-kansai` 12），Playwright **20/20**（硬件 GPU）。另以只读 KSJ 原包重跑 `pnpm --filter @senkiro/data-kansai data:build`，生成的 TS 与三个 `.pmtiles` 与入库版本**逐字节一致**（`git status` 无变化）。

### 5.3 移交 `P1-W2` 的接线与收尾事项

1. **正式数据源接线**：按 [p1-s2 报告 §6](../reports/p1-s2-atlas-ui.md) 在 `registry.ts` 挂 provider，`regions: ['kansai', 'kanto']`：关西懒加载 `@senkiro/data-kansai` 的 `kansaiAtlasBundle`，关东懒加载 `@senkiro/data-kansai/kanto-preview` 的 `kantoPreviewAtlasBundle`。两者的 `pmtilesUrl` / `verticalPmtilesUrl` 已写为 `/tiles/kansai-rail.pmtiles`、`/tiles/kanto-rail.pmtiles`、`/tiles/kanto-rail-vertical.odbl.pmtiles`，需把 `packages/data-kansai/tiles/*.pmtiles`（包导出 `./tiles/*.pmtiles`）复制或映射到 `apps/web` 的 `/tiles/`。接线后改写或删除 `atlas.spec.ts` 中“无数据源时不加载 MapLibre chunk”一条。
2. **预览注入口（已决定）**：`window.__SENKIRO_ATLAS_PREVIEW__` 保留为测试入口，注入时优先并继续标注预览；未注入时用正式 provider，生产页不出现预览标记。Exit Gate 1 的 E2E 必须跑真实数据。
3. **真实瓦片与地图点击**：补浏览器内加载真实 `kansai-rail.pmtiles` 的 E2E，以及地图画布点击拾取（徽章 → `hub + complex`，站 → `station`，线 → `line`）的端到端断言。Wave 1 只跑过内联 GeoJSON 路径，点击拾取只有单测。
4. **OPFS 回退原因**：`P1-S3` 合入后，把 `exit-gate-0.spec.ts` 内存回退用例从接受 `'unreported' | 'unsupported'` 收紧为只接受 `'unsupported'`，并完成双标签页 `pool-busy` E2E。
5. **地图字形抽查**：截图中简中站名 `京都站（JR西日本）` 的全角括号疑似未正确绘制（MapLibre 未设 `glyphs` 时由本地 TinySDF 绘字）。接入真实数据后在三语下各截一张图复核，必要时调整标签文本或字体栈。
6. **防误并说明三语化（已决定，2026-11-28 Morii 拍板）**：`P1-S1` 数据中的 `reason` 全部为简体中文。契约增补可选字段 `StationComplexExclusion.reasonNames?: LocalizedNames`，规格冻结于 [01-domain-contract §7.2](../../01-domain-contract-v1.0.md)；由 `P1-W2` M0 一并实现契约字段、`data-kansai` 三语数据与 Web 展示（`packages/contracts/src/track.ts` 经主控特批纳入 `P1-W2` 的 `ownedPaths`）。
7. **关东预览区单站“复合体”**：`kantoTrackGraph` 有 401 个复合体，其中 342 个只含 1 站（沿用 Lab A 结构）。Atlas 搜索会把这些普通站归入“车站复合体”分组。已决定在 `packages/data-kansai` 的关东迁移中只保留 ≥2 站的复合体（`P1-W2` M1 第 3 步）。
8. **两套搜索实现**：`@senkiro/data-kansai` 导出 `searchAtlasEntities`，`apps/web` 另有自己的 `features/atlas/atlas-index.ts`。`P1-W2` 以 Web 侧为准（已过防误并 E2E），并确认 Exit Gate 1 的五个搜索词在真实数据上同样区分正确。
9. **数据块体积**：`data-kansai` 生成源码约 3.8 MB。接线后必须留在懒加载 chunk，`bundle.spec.ts` 的 200 kB 入口预算会拦截误入主块。

### 5.4 不阻断、留给后续阶段的事项

- `packages/data-pipeline/src/ksj-reader.ts` 的 `DEFAULT_LOCAL_RAW_DIR` 写死本机路径 `E:/SENKIRO/.local-raw-backup/...`。`data:build` 不在 CI 中运行，暂不影响；Phase 2 起改为必须提供 `SENKIRO_RAW_DIR` 或使用仓库相对的 gitignored 默认目录。
- 关西 878 站中仅 54 站有核对过的简中 / 英文 / 假名站名，按 D-05 诚实回退日文。站名三语扩充随 `[REP-02]` 后续批次推进。

### 5.5 `P1-S3` 合入核验（2026-11-30 · 主控 Claude）

- 过程：第二轮交付（`f2511dc`）被 Morii 判为不合格，未合并。由 Opus 会话审查后写出[第三轮指南](./p1-s3-sol-round3-guide.md)与[统一风格定稿](../../design/station-style-v1.md)（规范 §6 v2）；Sol 第三轮交付 `bb118dd`；同一会话验收后，修复会话在 `claude/p1-s3-r3-review-fixes-9abc8a` 上补了 16 个修复提交（2D 按 `planNorth` 转向、梅田番线去重、楼层胶囊排序、新宿 2D 遮挡、Lab B 同层走道、2D 提示只显示一次、路线核心线宽 ≥3 px、详情卡换乘列表、新宿紧凑层叠）。经 Morii 同意，主控按顺序合入两条分支：指南 `f71c62e`（来源 `2f07c43`），代码 `8d94f82`（来源 `d2e1ac4`，已包含 `feat/p1-station-kyoto@bb118dd`，故不再单独合并该分支）。
- 边界：指南分支只改 4 个文档；代码分支 85 个文件全部落在 `P1-S3` 的 `ownedPaths` 内，无二进制、无 `pnpm-lock.yaml` / 根 `package.json` 改动。合并前用 `git merge-tree` 试算，两条均无冲突且彼此不改同一文件。
- 主控在 `8d94f82` 清缓存复跑：Biome 324 文件 0 错 0 警，10 个项目 typecheck / build 全部通过，全仓 **486/486** 单测（`station-3d` 121、`data-stations` 16、`local-db` 29、`fare-engine` 45），Playwright **20/20**（硬件 GPU）。复跑前删除了一个过期的 Vite 预览锁文件（11-28 主控自己的 E2E 遗留，记录的 PID 重启后被系统服务复用，导致预览服务器拒绝启动）。
- 主控目视修复会话的截图（京都深 / 浅色首屏、选路线、2D 1F，梅田、新宿首屏）：三站风格统一为正交轴测沙盘，深色界面下模型保持浅色，标签可读，连续朱红路线带步骤卡，2D 单面板北向朝上。遗留的小问题已写入 `P1-S4` 派单书 M4。
- 新宿「分层展开」层距：Morii 要求展开后约为原来的 2.5 倍。以紧凑层叠为基准放大 2.5 倍时，相邻层只差 3.3% 画面高度，低于 6% 下限，所以修复会话改为每层固定抬高 6 单位：约为 Lab C 原展开层距的 2.5 倍、紧凑层叠的 4.3 倍。主控接受这一取值；如需改基准，只改 `packages/station-3d/src/scene/presentation.ts` 的 `explode.step`。
- 移交事项：京都的 Web 生产入口仍是建设中，由 `P1-W2` M1 第 5 步接线；京都铁路事实逐条核查、梅田 / 新宿套用 R1 命名模板、`isKyoto` 迁入 `presentation.ts` 与审片遗留问题由 `P1-S4` 处理。

### 5.6 `P1-S4` 合入核验（2026-11-30 · 主控 Claude）

- 合入点 `30a63d9`（`--no-ff`，来源 `feat/p1-station-polish@16461b1`，基于 `d48eb36`）。22 个改动文件全部落在 `ownedPaths`，无二进制。
- 并行约束逐项核对：主控分别加载合入前后的 `@senkiro/data-stations`，三站全部 `SkId` 集合完全一致（京都 343、新宿 1257、梅田 412，增删均为 0），两个包的公开导出不变，`<StationExplorer />` 的 props 不变，没有删除任何 `data-*` / ARIA / `role` 属性；`StationExplorer.tsx` 中已不含任何枢纽 ID。
- 主控在合入点清缓存复跑：Biome 326 文件 0 错 0 警，10 个项目 typecheck / build 全部通过，全仓 **503/503** 单测（`station-3d` 131、`data-stations` 23），Playwright **20/20**（硬件 GPU；默认端口 27410 被 `P1-W2` 的预览服务器占用，改用 `SENKIRO_E2E_PORT=27429`，配置中 `reuseExistingServer: false` + `--strictPort` 保证不会误测别的构建）。
- 主控目视 `m4-after` 截图：新宿首屏 10 个楼层胶囊全部列出并贴在本层楼板外缘，京都新干线站名不再与胶囊重叠，1F / B1F 胶囊明显分开。
- **主控裁定**：楼层胶囊属于楼层轴，不计入首屏标签名额（已写入 `docs/design/station-style-v1.md` 标签预算一节）。新宿叠放态 B5F / B7F 引线 110–190 px、京都 3F 引线擦边约 16–40 px，均不压模型主体，接受。
- 数据：京都修正 2 处（新干线站台门来源、地铁站台 4 座扶梯改为单向上行），12 条连接降级为推定；降级后两种模式 552/552 仍全通，未补造连接。
- 未能核实、留给后续 `[REP-01]` 数据任务：近铁降车站台的朝向；JR 地下东口到 2–7 番是否另有直达梯道；新干线 13、14 番与 JR 西 3·4 番站台门的投用日；JR 东海构内图（图片）与无障碍页未能逐项读出；0 番、6·7 番的部分特急与支线服务未补；梅田、新宿尚未做逐条事实核查（本轮只改了命名）。

### 5.7 `P1-W2` 合入核验与 Exit Gate 1 判定（2026-11-30 · 主控 Claude）

- 合入点 `ac29690`（`--no-ff`，来源 `feat/p1-w2-exit-gate@611ccf5`，基于 `d48eb36`，与其后合入的 `P1-S4` 无冲突）。43 个改动文件全部落在 `ownedPaths`；契约只增加主控特批的 `StationComplexExclusion.reasonNames` 一个可选字段；锁文件只新增 `apps/web` → `@senkiro/data-kansai` 的 workspace 链接；`apps/web/public/` 下没有 `.pmtiles` 副本；唯一的二进制改动是删除单站复合体后重新生成的 `kanto-rail.pmtiles`。
- 主控在合入点清缓存复跑：Biome 337 文件 0 错 0 警，10 个项目 typecheck / build 全部通过，全仓 **544/544** 单测（`P1-W2` 自报 527 项 + `P1-S4` 新增 17 项）；`data:build` 重跑后 `git status` 无变化；Playwright **85/85**（7.1 分钟，端口 27429）：Chromium 硬件 GPU 44、Chromium SwiftShader 软件渲染 7（日志确认 `software: true`）、Firefox 17、WebKit 17；入口 + 静态依赖 173.5 kB gzip（预算 200 kB）。
- 主控目视本轮 E2E 截图：简中地图标签「京都站 (JR西日本)」括号完整；关西全网从真实 `kansai-rail.pmtiles` 渲染；京都 3D 枢纽在 Web 中以英文界面正常打开。

**Exit Gate 1 逐项判定：全部通过。**

| # | 条款 | 结论 | 证据 |
| --- | --- | --- | --- |
| 1 | 全仓 check / build / test 全绿 | ✅ | 主控复跑：Biome 337 文件 0 错 0 警，10 个项目，544/544 |
| 2 | `TrackGraphIndex.issues` 为 0、`assertOdbLIsolation` 通过、三个 `.pmtiles` 可由 `pmtiles` v4 读取 | ✅ | `data-kansai` 21 项单测；浏览器 E2E 实际以 `206` 读取瓦片并渲染 |
| 3 | 五个搜索词区分独立站与复合体，京都复合体严格 4 站 | ✅ | `exit-gate-1.spec.ts` 真实数据搜索用例 + Web 端真实数据单测 |
| 4 | 梅田 7 站、京都 4 社、新宿 10 站 3D/2D 与无台阶寻路，并与 Atlas 双向深链 | ✅ | `exit-gate-1.spec.ts` 三枢纽寻路与双向深链用例（四种浏览器配置） |
| 5 | Chromium + Firefox + WebKit + 软件渲染 E2E 全绿，`--no-ff` 合并进 `main` 并推送 | ✅ | 85/85；主控随后把 `integration/phase-1` 以 `--no-ff` 合并进 `main` 并推送 `origin/main` |

### 5.8 Phase 1 遗留、移交 Phase 2 及以后的事项

1. `packages/local-db`：第二个标签页回退内存时，SQLite WASM 的 SAH-pool 安装器在控制台打印 `NoModificationAllowedError`；回退原因已正确报为 `pool-busy`，E2E 只放行这一条消息。宜在预期的占用冲突上静默该日志。
2. 关东 `trackGraph.sources` 带有 Lab A 的合成运价来源（`SENKIRO Lab Synthetic Tariff (Demo Only — NOT official fares)`），会出现在地图归属文字里；宜从地图数据源中拆出。
3. 新宿站内数据按运行系统列线路，Atlas 依靠 `@senkiro/data-kansai/hub-lines` 别名表对应登记线路；将来可在 `data-stations` 同时登记所属登记线路。
4. 地图版面：默认缩放下梅田一带站名较挤；左下角归属文字条被「Hub quick entry」卡片遮住一部分；英文界面 z15.5 附近「Kyoto Station (JR West)」与枢纽标签「Kyoto」贴近。
5. Playwright 安装 Firefox / WebKit 时删除了其自带的旧版 Chromium。原记录称「已于 2026-11-30 由主控重装（`chromium-1248` / `chromium-1254` 及对应 headless shell 均为 `INSTALLATION_COMPLETE`）」，**有误**：重装失败，更正见 [Phase 2 README §6.4](../phase-2/README.md)。
6. 京都未核实事实、梅田 / 新宿逐条事实核查、关西站名三语覆盖（878 站中 54 站）、`data-pipeline` 写死本机原始数据路径：见 §5.4、§5.6，随后续 `[REP-01]` / `[REP-02]` 数据任务推进。

### 5.9 Phase 1 收尾清理与交接（2026-11-30 · 主控 Claude）

- 经 Morii 同意，删除已合入的 7 个工作树与对应本地分支（`feat/p1-atlas-ui`、`feat/p1-data-kansai`、`feat/p1-station-kyoto`、`claude/p1-s3-guide-r3-7e11d1`、`claude/p1-s3-r3-review-fixes-9abc8a`、`feat/p1-station-polish`、`feat/p1-w2-exit-gate`）。删除前逐个确认工作区干净、分支已完整并入 `integration/phase-1`、从未推送远端；分支用 `git branch -d` 安全删除。两个 S3 会话的工作树文件夹已注销但仍被会话占用，按 Morii 要求保留会话，文件夹暂不删除。
- 删除 Phase 0 残留：`p0-w0-contracts`（空目录）、`p0-w2-exit-gate`（43 个源文件与已合并提交 `46df3be` 逐字节一致，其余为构建产物与 `node_modules`）、`gate-*.log`。
- 重装 Playwright 自带 Chromium（见 §5.8 第 5 项；**实际未成功**，更正见 [Phase 2 README §6.4](../phase-2/README.md)）。
- Phase 2 总控交接书：[`docs/dispatch/phase-2/P2-COORD-HANDOFF.md`](../phase-2/P2-COORD-HANDOFF.md)。
