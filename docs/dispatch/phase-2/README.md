# Phase 2 执行总览与派单作战图（`SENKIRO Route` + `Tickets Core`）

> **阶段目标**：零商业 API 下跑通关西多社门到门方案比较（四种排序）、直通分段计费、可展开的费用拆解树和方案卡 → 站内 3D/2D 换乘导览一键跳转。  
> **集成基线分支**：`integration/phase-2`（基于 `origin/main@cca0715`），主控工作树 `E:\SENKIRO\worktrees\integration-phase-2`  
> **技术规范**：[docs/03-phase2-route-fare-spec.md](../../03-phase2-route-fare-spec.md)（契约增补登记于 [01-domain-contract §7.3](../../01-domain-contract-v1.0.md)）  
> **交接总规程**：[HANDOFF_PROTOCOL.md](../HANDOFF_PROTOCOL.md)  
> **总控交接（2026-12-01）**：Claude 周额度将尽，`P2-Coord` 交给 Gemini，启动提示词见 [P2-COORD-HANDOFF-GEMINI.md](./P2-COORD-HANDOFF-GEMINI.md)。

---

## 1. 依赖拓扑

> **当前进度（2026-11-30 · `76fd655`）**：`P2-W0` 已合入（全仓 619/619），**Wave 1 四路全部开工**（Morii 同意提前并行）：`P2-D1` M1 营业キロ进行中；`P2-S1` 契约请求已裁定（§6.3），继续 M1；`P2-S2`、`P2-S3` 工作树已由主控建好。`P2-S2` 的端到端对账在 `P2-D1` M1 合入后再跑。

```mermaid
flowchart LR
    Coord["P2-Coord（已发布）<br/>规范 + 派单书"] --> W0["Wave 0 · P2-W0<br/>feat/p2-w0-contracts"]
    Coord --> D1["Wave 0→1 · P2-D1<br/>feat/p2-d1-kansai-data<br/>M1 营业キロ 先行合入"]
    W0 --> S1["Wave 1 · P2-S1<br/>feat/p2-route-engine"]
    W0 --> S2["Wave 1 · P2-S2<br/>feat/p2-kansai-fares"]
    W0 --> S3["Wave 1 · P2-S3<br/>feat/p2-route-ui"]
    W0 -.M2 起 merge.-> D1
    D1 -.M1 合入后端到端对账.-> S2
    S1 --> W2["Wave 2 · P2-W2<br/>feat/p2-w2-exit-gate"]
    S2 --> W2
    S3 --> W2
    D1 --> W2
    W2 --> Exit2["主控复跑 + Exit Gate 2 合并进 main"]
```

**增量合入约定**：`P2-D1` 在 M1（营业キロ）完成、包级测试全绿后先报 `READY_FOR_MERGE (M1)`，主控先合这一段，`P2-S2` 再 `git merge integration/phase-2` 跑端到端对账。其余单元按交接规程整体合入。

---

## 2. 派单索引与 `ownedPaths` 零重叠矩阵

| 波次 | Session | 指定模型（2026-11-30 定） | 分支（Base: `integration/phase-2`） | 建议工作树 | 独占路径 `ownedPaths` | 状态 | 派单书 |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Wave 0 | **P2-Coord** | Claude（主控） | `integration/phase-2` | `E:\SENKIRO\worktrees\integration-phase-2` | `docs/**` | ✅ 已发布 | [规范](../../03-phase2-route-fare-spec.md) |
| Wave 0 | **P2-W0** | GPT / Codex | `feat/p2-w0-contracts` | `E:\Workteree\SENKIRO\p2-w0-contracts` | `packages/contracts/**`；`packages/station-3d/package.json`；`packages/station-3d/src/route-core.ts`；`packages/station-3d/tests/route-core.test.ts`；`docs/dispatch/reports/p2-w0-contracts.md` | ✅ 已合并验收（`76fd655`，全仓 619/619） | [brief](./p2-w0-contracts-brief.md) · [报告](../reports/p2-w0-contracts.md) |
| Wave 0→1 | **P2-D1** `[REP-02]` | GPT / Codex（开启网页搜索） | `feat/p2-d1-kansai-data` | `E:\Workteree\SENKIRO\p2-d1-kansai-data` | `packages/data-kansai/**`；`packages/data-pipeline/**`；`pnpm-lock.yaml`（仅自身依赖变化）；`docs/dispatch/reports/p2-d1-kansai-data.md` | ✅ 已合并验收（M1 `3a58591`、M2/M3 `d163027`、M3.1 `0d15691`，全仓 940/940） | [brief](./p2-d1-kansai-data-brief.md) · [报告](../reports/p2-d1-kansai-data.md) |
| Wave 1 | **P2-S1** | GPT / Codex | `feat/p2-route-engine` | `E:\Workteree\SENKIRO\p2-route-engine` | `packages/route-engine/**`（新包）；`pnpm-lock.yaml`（仅新包依赖）；`docs/dispatch/reports/p2-s1-route-engine.md` | ✅ 已合并验收（`ca83558`；M4 直通边界交接已合入 `9976cce`，全仓 920/920） | [brief](./p2-s1-route-engine-brief.md) · [报告](../reports/p2-s1-route-engine.md) |
| Wave 1 | **P2-S2** `[REP-03]` | GPT / Codex | `feat/p2-kansai-fares` | `E:\Workteree\SENKIRO\p2-kansai-fares` | `packages/fare-engine/**`；`docs/dispatch/reports/p2-s2-kansai-fares.md`；CR-01 特批：`packages/contracts/src/fare.ts`、`packages/contracts/src/route-worker.ts`、`packages/contracts/tests/surcharge-tiers.test.ts`（仅限 §6.5 范围） | ✅ 已合并验收（`19e738e`；Osaka Metro 兜底补丁已合入 `cb88a69`，全仓 921/921） | [brief](./p2-s2-kansai-fares-brief.md) · [报告](../reports/p2-s2-kansai-fares.md) |
| Wave 1 | **P2-S3** | Claude | `feat/p2-route-ui` | `E:\Workteree\SENKIRO\p2-route-ui` | `apps/web/**`（Worker 入口文件除外，见 brief）；`packages/ui-kit/**`；`packages/station-3d/**`（`package.json` 与 `src/route-core.ts` 除外）；`pnpm-lock.yaml`（仅自身依赖）；`docs/dispatch/reports/p2-s3-route-ui.md` | ✅ 已合并验收（`bd9526c`，全仓 738/738 + E2E 91/91） | [brief](./p2-s3-route-ui-brief.md) · [报告](../reports/p2-s3-route-ui.md) |
| Wave 2 | **P2-W2** | GPT / Codex（2026-12-02 重置后改派） | `feat/p2-w2-exit-gate` | `E:\Workteree\SENKIRO\p2-w2-exit-gate` | `apps/web/**`；`packages/local-db/**`（仅 §3 第 1 项）；Wave 1 各包的缺陷修复须主控逐项特批；`pnpm-lock.yaml`；`docs/dispatch/reports/p2-w2-exit-gate.md` | ✅ 已合并验收（`6734e52`，全仓 947/947 + 四浏览器 E2E 126/126） | [brief](./p2-w2-exit-gate-brief.md) · [报告](../reports/p2-w2-exit-gate.md) |
| 支线（不阻断 Gate 2） | **OPS-VIZ** | GPT / Codex | `feat/ops-workflow-atlas` | `E:\Workteree\SENKIRO\ops-workflow-atlas` | `docs/status/workflow-atlas.html`；`docs/status/workflow-atlas/**`；`docs/dispatch/reports/ops-workflow-atlas.md`（不改 `PROJECT_STATUS.md` / `project-status.json` / `dashboard.html`） | ✅ 已合并验收（R2 `b6a2259`，离线 `file://` 零碰撞 / 356 Git 对象零漂移） | [brief](./ops-workflow-atlas-brief.md) · [报告](../reports/ops-workflow-atlas.md) · [指令盤](../../status/workflow-atlas.html) |

> **模型安排（2026-11-30）**：Gemini 本周已无额度，Phase 2 不派 Gemini。Codex 承担 `P2-W0`、`P2-D1`、`P2-S1`、`P2-S2`，同一时间最多开两个 Codex 窗口：Wave 0 为 `P2-W0` + `P2-D1`；`P2-W0` 合入后开 `P2-S1`（`P2-D1` 继续）；`P2-D1` 交付后再开 `P2-S2`（若 Codex 余量充足可提前并行）。Claude 承担 `P2-S3`、`P2-W2` 与主控，`P2-S3` 在 `P2-W0` 合入后即开。

> **零重叠核验**：Wave 1 四路（`P2-D1` / `P2-S1` / `P2-S2` / `P2-S3`）的包路径互不相交。`P2-W0` 与 `P2-S3` 都碰 `packages/station-3d`，但 `P2-W0` 只改 `package.json` 出口与新增 `src/route-core.ts`，且在 Wave 1 开始前合入；`P2-S3` 不得改这两个文件。`pnpm-lock.yaml` 按总规程处理，汇合冲突由主控 `pnpm install --lockfile-only` 消解。`P2-S1` 读取 `@senkiro/data-kansai` 与 `@senkiro/data-stations` 只作开发依赖（画像生成器与测试），不改它们。

---

## 3. Phase 1 遗留事项（[Phase 1 README §5.8 / §5.4](../phase-1/README.md)）分拣落位

| 来源 | 事项 | 归属路径 | 接单 |
| --- | --- | --- | --- |
| §5.8-1 | 第二个标签页回退内存时 SAH-pool 安装器在控制台打印 `NoModificationAllowedError`；预期的占用冲突应静默该日志，E2E 去掉对应放行 | `packages/local-db/**` + `apps/web/tests/e2e/**` | **`P2-W2`** |
| §5.8-2 | 关东 `trackGraph.sources` 带 Lab A 合成运价来源，出现在地图归属文字里；从地图数据源拆出 | `packages/data-kansai/**` | **`P2-D1`** |
| §5.8-3 | 新宿站内数据按运行系统列线路，Atlas 靠 `hub-lines` 别名表；将来在 `data-stations` 同时登记所属线路 | `packages/data-stations/**` | 后续 `[REP-01]`（Phase 2 不派；`P2-S1` 画像生成器只读使用 `hub-lines`） |
| §5.8-4 | 地图版面：梅田一带站名拥挤、归属文字条被「Hub quick entry」卡片遮挡、英文 z15.5 京都站名与枢纽标签贴近 | `apps/web/**` | **`P2-S3`**（M3 收尾项） |
| §5.8-6 / §5.4 | `data-pipeline` 写死本机原始数据路径 `E:/SENKIRO/.local-raw-backup/...` | `packages/data-pipeline/**` | **`P2-D1`** |
| §5.8-6 / §5.4 | 关西站名三语只覆盖 878 站中的 54 站 | `packages/data-kansai/**` | **`P2-D1`**（覆盖集站点优先，M3） |
| §5.8-6 / §5.6 | 京都未核实事实、梅田 / 新宿逐条事实核查 | `packages/data-stations/**` | 后续 `[REP-01]`，Phase 2 不阻断 |
| 开局发现 | `packs/kansai` 占位包 `operatorScopes` 含 `nankai`、缺 `jr-central` / `kyoto-subway` | `packages/fare-engine/**` | **`P2-S2`** |
| 开局发现 | `RouteModule` 把 `from` / `to` 存成自由文本 | `apps/web/**` | **`P2-S3`** |

---

## 4. Exit Gate 2 验收标准

见规范 [§8](../../03-phase2-route-fare-spec.md)（八项）。主控在 `P2-W2` 合入后清缓存复跑全仓、基准与四种浏览器配置的 E2E，逐项判定后以 `--no-ff` 合并进 `main`（经 `git commit-tree`，见交接书 §5）。

---

## 5. 创建工作树命令（Morii 在 PowerShell 执行）

现在可以建的两个：

```powershell
git -C "E:\SENKIRO" fetch origin
```

```powershell
git -C "E:\SENKIRO" worktree add -b feat/p2-w0-contracts "E:\Workteree\SENKIRO\p2-w0-contracts" origin/integration/phase-2
```

```powershell
git -C "E:\SENKIRO" worktree add -b feat/p2-d1-kansai-data "E:\Workteree\SENKIRO\p2-d1-kansai-data" origin/integration/phase-2
```

`P2-W0` 合入后再建（主控会提醒先 `fetch`）：

```powershell
git -C "E:\SENKIRO" worktree add -b feat/p2-route-engine "E:\Workteree\SENKIRO\p2-route-engine" origin/integration/phase-2
```

```powershell
git -C "E:\SENKIRO" worktree add -b feat/p2-kansai-fares "E:\Workteree\SENKIRO\p2-kansai-fares" origin/integration/phase-2
```

```powershell
git -C "E:\SENKIRO" worktree add -b feat/p2-route-ui "E:\Workteree\SENKIRO\p2-route-ui" origin/integration/phase-2
```

每个工作树建好后先执行 `pnpm install --offline --frozen-lockfile`（离线失败再去掉 `--offline`）。

---

## 6. 合入记录

### 6.1 `P2-W0` 合入核验（2026-11-30 · 主控 Claude）

- 合入点 `76fd655`（`--no-ff`，来源 `feat/p2-w0-contracts@692b970`，基于 `a4cf86c`）。4 个提交均带项目署名行；21 个改动路径全部落在 `ownedPaths`，无二进制、无锁文件与依赖变化。
- 主控逐文件对照规范 §2：`route.ts`、`route-worker.ts`、方案运价、`ServiceFrequency`、`HubTransferProfile`、URL 八参数的字段名、可选性与联合成员一致；`walkingMinutes` 类型锁为 `null`；Worker 解析器对畸形输入返回 `null` 不抛异常；`@senkiro/station-3d/route` 只再导出纯函数，单测递归扫描导入图不含 `react` / `three`。`assertHonestFareQuote` 从 `guards.ts` 移到 `fare.ts` 并原名再导出（避免循环导入），公开 API 不变。`parseLegacyLabId` 改为先查别名表，保住 Lab 三段式 `area` → `place` 的旧映射，处理正确。
- 主控在合入点 `TURBO_FORCE=true` 复跑：Biome 346 文件 0 错 0 警，10 个项目 typecheck / build 通过，全仓 **619/619**（`contracts` 161、`station-3d` 133，其余与基线相同）。本单元不涉及界面，未跑 E2E。
- 合入时发现、已写进 Wave 1 派单书补充说明的两点：
  1. `assertHonestItineraryFare` 要求非 `OK` 方案的状态等于第一个非 `OK` 组件的状态。方案级拒绝（例如必选特急券未选）必须表现为一个未计价组件（`createUnpricedFareQuote`），不能所有组件都 `OK` 而方案标 `UNSUPPORTED`。→ `P2-S2`。
  2. `RouteItinerary.stepFree` 只统计换乘，零换乘方案按定义为 `true`；起终站进出站是否无台阶并未核实。界面文案应为「换乘无台阶」，不得写成「全程无台阶」。→ `P2-S3`（`P2-S1` 照规范输出即可）。

### 6.2 `P2-D1` M0 来源清单审核（2026-11-30 · 主控 Claude）

- 来源提交 `feat/p2-d1-kansai-data@8a1b595`（只改报告）。盘点 27 条线路、最低范围 356 个区段（营业キロ 0 / 356），每格写明「已读」或「缺」，70 条候选 `SourceRecord`，京都市营地铁 ODPT GTFS 按基本许可判为不可再分发、不导入。质量合格，**确认放行 M1**。
- 主控裁定与规范增补（已写入规范 §4.2 第 6–9 条与 §4.3「主控裁定」）：官方检索结果算一手；允许从官方时刻表人工整理代表列车的停站偏移与参考站发车间隔带（只存分钟数）；京都—新大阪新幹線用在来线营业キロ（JR 东海规则第 16 条）；开放许可数据集按实际许可登记；覆盖集加入近铁大阪线大阪上本町—布施；はるか只建京都—新大阪；中央线不含夢洲延伸；阪急梅田—十三不改线路归属；Osaka Metro 运价计算キロ在沿线累加一致时可用；M1 允许经批准的残留 `null` 清单。

### 6.3 `P2-S1` 契约请求裁定：逐班运行日（2026-11-30 · 主控 Claude）

- 来源 `feat/p2-route-engine@ca2e63e`（`BLOCKED`，只改报告）。请求：`Trip.calendarId` 没有到实际运营日期的映射，逐班模式无法判定查询日哪些班次运行。请求成立。
- **裁定：Phase 2 不改契约。** 仓库里没有逐班数据（D2-02），逐班模式只服务夹具与本地层。`route-engine` 的 `RouteNetworkInput` 增加可选 `resolveServiceDay(calendarId, date) => boolean | null`，未提供或返回 `false` / `null` 的班次一律不当作运行；同一模式查询日无可用逐班数据时退回 `frequency`。已写入规范 §3.1。正式日历契约等有可再分发的逐班数据时再冻结。
- `P2-S1` 报告中的内阁府祝日许可核查（公共データ利用規約 1.0，可商用、可再分发、需署名）确认无误，按其写法登记 `sk:source:jp:cao-syukujitsu`。

### 6.4 环境更正：Playwright Chromium（2026-11-30 · Phase 1 总控来信，主控核实）

- Phase 1 README §5.8 第 5 项、§5.9 与 Phase 2 交接书 §5 写的「Playwright Chromium 1248 / 1254 已重装完成」**不成立**。Phase 1 总控的重装从 `worktrees/integration-phase-1` 运行，中途该工作树被 Phase 2 主控注销并删除 `node_modules`，安装程序找不到 `playwright-core` 以 exit 1 失败，随后清掉了 `chromium-1254` 与 headless shell。
- 主控 2026-11-30 21:10 核实 `%LOCALAPPDATA%\ms-playwright`：`chromium-1248`、`firefox-1555`、`webkit-2370`、`ffmpeg-1013`、`winldd-1007` 为 `INSTALLATION_COMPLETE`；**缺 `chromium_headless_shell-1248`**；无 `chromium-1254`。工作区 Playwright 为 **1.64.1**，只需要 `chromium-1248` + `chromium_headless_shell-1248`，不需要 1254。
- 处理：Phase 1 总控正在后台从本工作树执行 `pnpm --filter @senkiro/web exec playwright install chromium`（只写浏览器缓存），完成后由其告知 Morii。在 headless shell 补齐前，`P2-S3` / `P2-W2` 若跑 E2E 失败于缺少浏览器，先检查 `chromium_headless_shell-1248` 是否已装好，不要自行删除缓存目录。
- 教训：删除工作树或其 `node_modules` 之前，先确认没有别的会话正从该工作树运行命令。

### 6.5 `P2-S2` 契约请求 CR-01 裁定：ひのとり座席档位（2026-11-30 · 主控 Claude）

- 来源 `feat/p2-kansai-fares@cdebe79`（`BLOCKED`，只改报告）。请求成立：近铁官方价表把ひのとり特别车辆费分为レギュラー与プレミアム两档，现有 `SurchargeType` 只有一个 `'hinotori'`，同一输入对应两种金额。
- **裁定**：`SurchargeType` 增加 `'hinotori_regular'`、`'hinotori_premium'`，保留 `'hinotori'` 但规则包对其返回 `UNSUPPORTED`；`required` 每组「恰好选一项」，缺选或同组多选均 `UNSUPPORTED`。详见规范 §2.2「CR-01 增补」与契约 §7.3。
- **实现方式（主控特批）**：由 `P2-S2` 先交一个只含契约的提交，范围限 `packages/contracts/src/fare.ts`（联合成员与注释）、`packages/contracts/src/route-worker.ts`（附加费枚举）、新建 `packages/contracts/tests/surcharge-tiers.test.ts`；全仓 `pnpm check && pnpm test` 通过后报 `READY_FOR_MERGE (CR-01)`，主控先合这一段，再由其他单元按需 `git merge integration/phase-2`。
- 影响：`P2-D1` M2 写ひのとり `fareProducts` 时用新成员；`P2-S3` 的附加费文案映射不得穷举，需有原值兜底；`P2-S1` 只透传，不受影响。

### 6.6 `P2-S1`、`P2-D1` M1、`P2-S2` CR-01 合入核验（2026-11-30 · 主控 Claude）

依次 `--no-ff` 合入，三条分支互不改同一文件，合入后统一复跑。

- **`P2-S1`** → `ca83558`（来源 `feat/p2-route-engine@38d5851`）。29 个文件：`packages/route-engine/**`、报告与 `pnpm-lock.yaml`（只新增本包条目：运行时只依赖 `@senkiro/contracts`，`data-kansai` / `data-stations` / `station-3d` 只作开发依赖）。抽查：画像生成脚本只经 `@senkiro/station-3d/route` 使用站内寻路；换乘预留数值与规范 §3.4 一致（3 / 3+2g+2l / 6 / 10 / 12，relaxed ×1.5 向上取整）；`frequency` 段的 `tripId` / `trainNumber` / 时刻恒为 `null`；`walkingMinutes: null`；`resolveServiceDay` 只有返回 `true` 才算运行。生成物 `src/generated/hub-transfers.ts` 约 445 KB（570 条画像），属规范 §3.6 约定的入库生成物，只会进入 Worker 块。
- **`P2-D1` M1** → `3a58591`（来源 `feat/p2-d1-kansai-data@97421f4`）。覆盖集 359 个区段填 315 个，JR 西日本相邻站对取自官网「マイ・ダイヤ」逐条查询（规范 §4.2 第 6 条）；京都两线按 CC BY 4.0 如实登记。**残留 `null` 清单 44 个区段经主控批准**：Osaka Metro 谷町线、四つ橋线、堺筋线的官方运价计算キロ逐段累加与公布营业キロ不符（28.3 / 28.1、11.8 / 11.4、8.1 / 8.5 km），单测按区段 ID 锁定该清单。
- **`P2-S2` CR-01** → `c9f4f67`（来源 `feat/p2-kansai-fares@6b2fb2a`）。只改特批的 `fare.ts`、`route-worker.ts` 与新测试文件：增加 `hinotori_regular`、`hinotori_premium`，保留 `hinotori`。
- 主控在 `c9f4f67` 以 `TURBO_FORCE=true` 复跑：Biome 376 文件 0 错 0 警，**11 个项目** typecheck / build 通过，全仓 **692/692**（`contracts` 167、`data-kansai` 48、`route-engine` 40，其余同前）；`data:build` 重跑后 `git status` 无变化；`route-engine` 基准（864 站合成网络）索引构建 46.8 ms，单站查询 p95 1.37 ms，商圈查询 p95 12.28 ms，达到 §3.5。真实数据路由与浏览器 Worker 待 `P2-D1` M2 与 `P2-W2`。
- **给 `P2-S2` 的提示（Osaka Metro）**：Osaka Metro 按运价计算キロ站对表计价，而上述 44 个区段的 `operatingKm` 为 `null`。运价包应直接使用官方别表 2 的站对运价计算キロ（经 `pricingUnits` 提供距离），可在 `fare-engine` 内调整引擎，使提供 `pricingUnits` 的规则包不再要求每条腿都有 `operatingKm`；任何拿不到站对值的组合仍须返回非 `OK`。

### 6.7 `P2-S3` 合入核验（2026-12-01 · 主控 Claude）

- 合入点 `bd9526c`（`--no-ff`，来源 `feat/p2-route-ui@6f68461`）。40 个文件全部落在 `ownedPaths`；未创建 `apps/web/src/workers/**`，未改 `station-3d` 的 `package.json` 与 `src/route-core.ts`；无二进制、无依赖与锁文件变化；截图留在工作树的已忽略目录，未入库。
- 抽查：界面文案只用「换乘无台阶 / 换乘无台阶信息未核实 / 换乘有台阶」，没有「全程无台阶」；换乘预留三语均写「估算，非实测步行时间」；演示数据经 `window.__SENKIRO_ROUTE_PREVIEW__` 注入后才懒加载 `preview-port.ts`，报价标 `isSyntheticTariff: true` 与「演示数据」；`<StationExplorer />` 只新增可选 `routeFromId` / `routeToId` 与 `data-route-prefill`，未删任何 `data-*` / ARIA；附加费文案经 `surchargeLabel()` 读取，非穷举并有原值兜底。
- 主控目视自检截图：方案对比（演示数据横幅醒目，时长「约 N 分（每 M 分一班）」）、梅田站内导览（打开即显示预填路线与连续红线）。
- 主控在 `bd9526c` 以 `TURBO_FORCE=true` 复跑：Biome 399 文件 0 错 0 警，11 个项目 typecheck / build 通过，全仓 **738/738**（`web` 161、`station-3d` 139）；Playwright **91/91**（4.6 分钟，端口 27433；Chromium 硬件 GPU、SwiftShader、Firefox、WebKit 四种配置），入口块 179.6 kB gzip（`P2-S3` 自报，预算 200 kB）。
- 移交事项：
  1. **→ `P2-S2`**：界面从方案运价的附加费组件反推当前座席选择，所以每个已选附加产品必须是独立的 `kind: 'surcharge'` 组件，且其 `quote.request.surchargeType` 等于该产品（规范 §5.4 第 2 条已要求「每个成员一个组件」）。
  2. **→ `P2-W2`**：商圈目录不在 Worker 协议里，Web 端经主线程 `loadAreas` 读取，接线时取 `kansaiRouteNetwork.areas`；Worker 接线示例见 `P2-S3` 报告 §5.1；页脚仍写「Phase 1 预览：票价、时刻与运行情报尚未接入」，接入真实 Worker 后须改为如实描述（运价与时刻已接入、时刻为发车间隔估算）。

### 6.8 `P2-S2` 合入核验（2026-12-01 · 主控 Claude）

- 合入点 `19e738e`（`--no-ff`，来源 `feat/p2-kansai-fares@ccd14e2`）。3 个里程碑提交均带署名行；18 个文件全部落在 `packages/fare-engine/**` 与报告内，无二进制与依赖变化。
- 抽查：黄金用例集中在 `tests/golden/kansai/cases.ts`，每组用例绑定运营商官方运賃表 / 料金页 URL 与取得日期；引擎只对声明 `pricingDistance: 'station_pair'` 的规则包（Osaka Metro）放宽「每条腿须有营业キロ」检查，JR 等其他包仍按轨道营业キロ并在缺失时 `MISSING_DATA`；单位距离为 0 时引擎拒绝报价。
- 主控在 `19e738e` 以 `TURBO_FORCE=true` 复跑：Biome 413 文件 0 错 0 警，11 个项目 typecheck / build 通过，全仓 **913/913**（`fare-engine` 220，含真实关西数据 110 例有价与 22 例未计价对账）。本单元不改界面，未跑 E2E。
- **补丁（不阻断合入，交 `P2-S2` 追加一个提交）**：`packs/kansai/private.ts` 的 Osaka Metro `pricingUnits` 在站对表查不到时用 `billedPath.totalOperatingKm` 兜底。Osaka Metro 按运价计算キロ计价，站对缺失时不得改用轨道营业キロ，应返回空单位（引擎随即 `MISSING_DATA`），并补一个单测覆盖「站对缺失但轨道营业キロ存在」的组合。
- Morii 抽查 10 例的清单见 `docs/dispatch/reports/p2-s2-kansai-fares.md`（Exit Gate 2 第 4 项）。

### 6.9 `P2-D1` M2 阻塞裁定：直通边界的两个车站实体（2026-12-01 · 主控 Claude）

- 来源 `feat/p2-d1-kansai-data@ec32124`（`BLOCKED`）。M2 已登记 82 个单向服务模式、31 条 `ServiceFrequency`、3 个商圈（ひのとり用 CR-01 两档），另有 51 个服务方向的发车间隔待核实。阻塞点：四组直通的边界站各有两个车站实体，轨道区段在两者之间断开，`route-engine` 只沿区段寻路，无法让直通模式跨过边界。
- **裁定：由 `route-engine` 按规则识别「边界交接」，不新增轨道区段、不新增数据字段、不改契约**（规则见规范 §3.1）。`P2-D1` 把直通模式的停站写成两个边界实体相邻、`StopOffset` 相等，并把数据包测试「相邻停站都有区段路径」按同一规则放宽，仅限这四处。
- **`route-engine` 改动交 `P2-S1` 追加 M4**（Codex，原工作树 `E:\Workteree\SENKIRO\p2-route-engine`）：先 `git merge origin/integration/phase-2`，在网络构建中实现边界交接规则与单测（合规交接、同复合体但非直通边界、不同复合体三类），报 `READY_FOR_MERGE (M4)`。
- `P2-D1` 继续 M2 剩余数据（51 个服务方向能核实多少做多少，核实不了的不建 `HeadwayBand`）与 M3。

### 6.10 `P2-S1` M4 合入核验（2026-12-01 · 主控 Gemini）

- 合入点 `9976cce`（`--no-ff`，来源 `feat/p2-route-engine@94729f8`，基于 `5cbb642`）。2 个提交（`0757160`、`94729f8`）均带项目署名行；10 个改动路径全部落在 `packages/route-engine/**` 与 `docs/dispatch/reports/p2-s1-route-engine.md` 内，无二进制、无依赖与锁文件变化。
- 抽查：`src/ride-path.ts` 与 `src/network.ts` 在构建期区分 `disconnected` 与 `ambiguous`，仅当相邻两站无区段路径、同属已登记 `StationComplex`、`ThroughService.boundaryStationId` 为其中之一、两站运营商不同且均在 `ThroughService.operatorIds` 内时才识别为边界交接，不满足全部条件的无路径模式在构建期直接拒绝；`src/search.ts` 的 `rodeTrack` 守卫拦截仅跨越零区段边界缺口的纯交接；`src/itinerary.ts` 在正反向均保留两侧停站实体、实际 `segmentIds`、`throughServiceId` 与按乘车顺序排列的 `operatorIds`，单侧乘车不误标跨社直通；`tests/{plan,phase2-smoke}.test.ts` 覆盖合规正反向交接（`maxTransfers: 0`）、同复合体非直通边界（含普通 `Interchange` 1 次换乘回归）、不同复合体 / 未登记复合体，以及四组关西双站实体直通冒烟；全部为合成夹具，`walkingMinutes` 恒为 `null`，`frequency` 段无时刻无列车番号。
- 主控在 `9976cce` 以 `TURBO_FORCE=true` 复跑：Biome 413 文件 0 错 0 警，11 个项目 typecheck / build 通过，全仓 **920/920**（`route-engine` 由 40 增至 47，其余各包同前）；`route-engine` 基准（864 站合成网络，13th Gen Intel Core i9-13900HX）实测索引构建 38.18 ms、单站查询 p95 1.25 ms、商圈查询 p95 10.82 ms，均满足 §3.5。本轮不改界面，未跑 E2E。
- 移交事项：`P2-D1` 可在工作树执行 `git fetch origin && git merge origin/integration/phase-2` 获取 M4 边界交接支持后继续 M2 / M3。

### 6.11 `P2-S2` Osaka Metro 兜底补丁合入核验与 `P2-W2` 模型变更（2026-12-01 · 主控 Gemini）

- 合入点 `cb88a69`（`--no-ff`，来源 `feat/p2-kansai-fares@4cf980d`）。补丁与交接提交均带项目署名行；全部 3 个改动路径（`packages/fare-engine/src/packs/kansai/private.ts`、`packages/fare-engine/tests/kansai-operators.test.ts`、`docs/dispatch/reports/p2-s2-kansai-fares.md`）严格落在 `ownedPaths` 内，无二进制、无依赖与锁文件变化。
- 抽查：`packs/kansai/private.ts` 在 `isMetro` 且 `metroFareDistance(origin, destination)` 未命中时直接返回 `[]`，移除 `billedPath.totalOperatingKm ?? 0` 兜底；已核实站对继续按别表 2 运价计算キロ与 `metro-fare-zone:` 计价（不影响 44 个营业キロ留空区段）；`kansai-operators.test.ts` 新增夹具测试覆盖「站对表缺失但轨道 `operatingKm = 2.5`」，直接断言 `pricingUnits` 返回 `[]` 且 `calculateFareQuote` 返回 `MISSING_DATA`、`totalAmountYen: null`、`breakdown: []` 并过 `assertHonestFareQuote`。
- 主控在 `cb88a69` 以 `TURBO_FORCE=true` 复跑：Biome 413 文件 0 错 0 警，11 个项目 typecheck / build 通过，全仓 **921/921**（`fare-engine` 由 220 增至 221，其余各包同前）。本轮不改界面，未跑 E2E。
- 模型变更（2026-12-01 Morii 决定）：Codex 与 Claude 额度已尽，`P2-W2` 改由 **Gemini** 执行；待 `P2-D1` M2 / M3 合入后补齐细化指南并启动 Wave 2。

### 6.12 `P2-D1` M2/M3 合入核验、M3.1 联调补丁裁定与 `P2-W2` 改派 Codex（2026-12-02 · 主控 Gemini）

- 合入点 `d163027`（`--no-ff`，来源 `feat/p2-d1-kansai-data@c8e3596`）。全部非 merge 提交均带项目署名行；全部 15 个改动路径严格落在 `packages/data-kansai/**`、`packages/data-pipeline/**` 与 `docs/dispatch/reports/p2-d1-kansai-data.md` 内，无二进制、无依赖与 `pnpm-lock.yaml` 变化。
- 抽查：73 条 `ServiceFrequency` 全部通过 `assertServiceFrequency`；四组跨社直通边界两个车站实体相邻且 `StopOffset` 严格相等，`kansai-route.test.ts` 仅对这四处批准边界放宽物理区段路径检查；`kansaiRouteAreas` 三商圈与规范 §4.4 完全一致、`nearby` 具三语 `accessNote` 且不含步行时间；ひのとり 双向使用 `[['kintetsu_limited_express'], ['hinotori_regular', 'hinotori_premium']]`；`@senkiro/data-kansai/route` 保持与 Atlas 入口隔离；25 个缺一手连续班距的方向诚实未建 `HeadwayBand`；覆盖集 310 站补齐官方三语，缺一手证据字段如实留 `null`（Osaka Metro 61 站 `ja_kana`、阪神 38 站 `ja_kana`、阪神 HS13 鳴尾・武庫川女子大前 `zh`）；关东地图已拆出 `sk:source:kanto:synthetic-fare-tariff`；`ksj-reader.ts` 改为相对路径 `data/raw` 与 `SENKIRO_RAW_DIR` 解析。
- 主控在 `d163027` 以 `TURBO_FORCE=true` 复跑：Biome 421 文件 0 错 0 警，11 个项目 typecheck / build 通过（`index-*.js` 185.72 kB gzip，`@senkiro/data-kansai/route` 未打入 Atlas 块），全仓 **932/932**（86 个测试文件，`data-kansai` 58/58、`data-pipeline` 9/9）；设置 `SENKIRO_RAW_DIR=E:\SENKIRO\.local-raw-backup\a-tokyo-atlas-fare\raw` 重跑 `pnpm --filter @senkiro/data-kansai data:build` 退出 0 且 `git status` 无变化（16 项既有生成物逐字节不变）。本轮未改界面，未跑 E2E。
- **主控真实数据联调探针截获两项 Exit Gate 2 前置缺口（派 `P2-D1` 追加 M3.1 补丁后再开 `P2-W2`）**：
  1. **单行时刻停站 `[null, N]` 口径不一致**：`route-frequencies.ts` 中 `keihan-limited-express-{forward,reverse}`、`keihan-nakanoshima-local-{forward,reverse}` 与 `kintetsu-hinotori-forward` 把官方时刻表只印单行时刻的常规客运停靠站（如京阪特急 淀屋橋→**祇園四条** 等）录成 `[null, N]`，使 `route-engine` 禁止在这些站下车（`osaka-umeda` → `kyoto-shijo` 看不到京阪直达）。须按客运同分钟到发统一改为单数字 `N`（直通裁剪起点边界的 `[null, 0]` 保持不变）。
  2. **东海道新干线京都—新大阪缺 `ServiceFrequency`**：JR 东海 6 个方向频率数为 0，而 `(jr-west-shinosaka, jr-west-kyoto)` 上 はるか（27 分、每 30 分一班、需特急券）被新快速（24 分、每 15 分一班、免附加费）在 §3.2 帕累托上严格支配淘汰，导致真实查询 `osaka-umeda` → `kyoto-station` / `kyoto-shijo` 既无新干线也无 はるか（阻断 Exit Gate 2 第 2、4 项）。须从 JR 东海公开英文时刻表 PDF（`global.jr-central.co.jp/en/info/timetable/`）与 JR 西日本新大阪/京都时刻表（`jr-odekake.net`）核实 `jr-central-{nozomi,hikari,kodama}-{forward,reverse}`（至少覆实测可用类别双向）的日间标准所要时分与间隔带，登记 `ServiceFrequency` 并在单测断言 `osaka-umeda` → `kyoto-shijo` 与 `→ kyoto-station`（`maxItineraries: 12`）均同时出现 **JR 新快速、阪急、京阪、东海道新干线** 四类方案。
- **调度安排变更（2026-12-02）**：Codex 周额度已重置，`P2-D1` M3.1 补丁与收官单元 `P2-W2` 均指派给 **GPT / Codex**；主控已将 [p2-w2-exit-gate-brief.md](./p2-w2-exit-gate-brief.md) 扩充为含 S0–S5 分步流程、已知问题与深浅色 20 张截图硬门槛的细化指南，待 M3.1 合入后立即开 `P2-W2`。

### 6.13 `P2-D1` M3.1 联调补丁合入核验与黄金运价独立抽查（2026-12-02 · 主控 Gemini）

- 合入点 `0d15691`（`--no-ff`，来源 `feat/p2-d1-kansai-data@1aca694`，基于 `74f93bf`）。提交带项目署名行；全部 4 个改动路径（`packages/data-kansai/src/kansai/route-frequencies.ts`、`packages/data-kansai/src/kansai/route-sources.ts`、`packages/data-kansai/tests/kansai-route.test.ts`、`docs/dispatch/reports/p2-d1-kansai-data.md`）严格落在 `ownedPaths` 内，无二进制、无依赖与 `pnpm-lock.yaml` 变化。
- 抽查：
  1. `route-frequencies.ts` 对五个指定模式（`keihan-limited-express-{forward,reverse}` 各 4 处、`keihan-nakanoshima-local-{forward,reverse}` 31+30 处、`kintetsu-hinotori-forward` 大阪上本町 1 处）共 **70 个**常规中间停靠站将单行 `[null, N]` 归一化为同分钟到发 `N`（保留四组跨社直通裁剪起跑边界的 `[null, 0]` 与ひのとり顺向鶴橋的 `null` 到达偏移）；
  2. 新增 **6 条**东海道新干线京都↔新大阪 `ServiceFrequency`（`jr-central-{nozomi,hikari,kodama}-{forward,reverse}`，全网 `ServiceFrequency` 由 73 增至 **79** 条），基于 JR 西日本站时刻表 2026-12-03/04 平日与 05/06 土休日四日样本及 12 月 5 日代表列车（新增 14 条 `jr-odekake.net` `SourceRecord`，取得日 `2026-12-02`，`redistributionAllowed: 'no'`），仅填充已核实的 11:00–15:00 `HeadwayBand`，未核实时段保持无班距、零几点几分与零列车番号；
  3. `kansai-route.test.ts` 新增 8 项回归用例全部过 `assertServiceFrequency` 与常规中间站可上下车断言。
- 主控在 `0d15691` 以 `TURBO_FORCE=true` 复跑：Biome 421 文件 0 错 0 警，11 个项目 typecheck / build 通过（`apps/web/dist/assets/index-io9lAsN2.js` 579.86 kB / 185.72 kB gzip），全仓 **940/940**（86 个测试文件，`data-kansai` 66/66、`data-pipeline` 9/9）；设置 `SENKIRO_RAW_DIR=E:\SENKIRO\.local-raw-backup\a-tokyo-atlas-fare\raw` 重跑 `pnpm --filter @senkiro/data-kansai data:build` 退出 0 且 `git status` 无变化（16 项既有生成物逐字节不变）。本轮不改界面，未跑 E2E。
- 主控实跑真实数据 4 类方案探针（`2026-12-05 12:00` `ordinary_paper` `maxItineraries: 12`）：
  - `osaka-umeda` → `kyoto-shijo`：返回 `OK` / 12 条方案（JR 新快速 4、阪急 5、京阪 3、东海道新干线 1，含京阪淀屋橋 → 祇園四条 0 换乘直达 `54` 分 / `OK` ¥490 与新干线联程 ¥1,950）；
  - `osaka-umeda` → `kyoto-station`：返回 `OK` / 12 条方案（JR 新快速 7、阪急 1、京阪 1、东海道新干线 4，含のぞみ新大阪 → 京都直达 `17.5` 分 / `OK` ¥1,450）。
- **黄金运价独立抽查（Exit Gate 2 第 4 项）**：经 Morii 确认授权，由跨模型独立主控 `P2-Coord`（Gemini，独立于 `P2-S2` 实现模型 Codex）对照各社公开运賃・料金资料逐笔复核 [p2-s2-kansai-fares.md](../reports/p2-s2-kansai-fares.md) 黄金清单中 12 条代表用例：`jr-specific-01` ¥580、`hankyu-07` ¥410、`seat-privace-01` ¥500、`keihan-08` ¥490、`seat-premium-01` ¥500、`hanshin-08` ¥330、`kintetsu-08` ¥680 + `seat-kintetsu-01` ¥520、`osaka-metro-05` ¥290、`kyoto-subway-07` ¥260、`through-takeda-07` ¥430、`seat-shinkansen-01` ¥870、`seat-a-01` ¥840，**12/12 与官方公示金额一致**。
- 移交事项：Phase 2 Wave 0 + Wave 1 全部 **6 / 7 单元**收口完毕，收官单元 **`P2-W2`** 前置条件已全部解除，可按 [p2-w2-exit-gate-brief.md](./p2-w2-exit-gate-brief.md) 立即建工作树并启动 Codex。

### 6.14 `OPS-VIZ` 総合指令盤（Round 2）合入核验（2026-12-02 · 主控 Gemini）

- 合入点 `b6a2259`（`--no-ff`，来源 `feat/ops-workflow-atlas@a1eaca4`，已同步合并 `integration/phase-2@a87e51e`）。4 个非 merge 提交（`c6ed810`、`c0cce14`、`d31c661`、`a1eaca4`）均带项目署名行；全部 10 个改动路径严格落在 `docs/status/workflow-atlas.html`、`docs/status/workflow-atlas/**` 与 `docs/dispatch/reports/ops-workflow-atlas.md` 内（与正在进行的 `P2-W2` 路径 100% 正交，零合并冲突），无二进制、无新增依赖与 `pnpm-lock.yaml` 变化，11 张截图留存于 Git 忽略目录 `apps/web/playwright-report/ops-viz/`。
- Round 2 审查亮点（主控逐张目视复核 11 张深浅色桌面/窄屏截图）：`Lab A/B/C` 对位归入 `W1 / 01–03` 股道并经跨区渡线直连 `P0-S1/S2/S3`（SVG 逻辑高度 `479 → 364`，1440×900 首屏直接露出下方遥测区）、波次阶梯发车分岔与 45° CTC 圆角渡线带底色防遮挡遮罩、双轨 `集成线` 配备 `Exit Gate 0 / 1 / 2` 信号灯柱与闭塞铭牌、顶栏六项全局数码读数、`ダイヤ図和纸浅色` 明朝/宋体混排与主副双级刻线、遥测滑块 `▶ 自动回放`（220ms/步，支持 `prefers-reduced-motion`）、小鼠标/键盘悬浮信号牌、7 位短 SHA 胶囊 + 剪贴板一键复制（保留 `data-sha` 40 位原值）、纵向停站里程碑时间轴，以及「連動鎖閉表」一键跳转回运行图与页脚三入口。
- 主控在 `b6a2259` 实跑复核：
  - `node docs/status/workflow-atlas/build-atlas.mjs --check` 退出 0：核验 22 单元、**356 个 Git 对象**、**44 份归档文档**、11 包、940 Vitest、91 E2E，双产物零漂移；
  - `node docs/status/workflow-atlas/verify-ui.mjs` 退出 0：Chromium `file://` 离线零 `console.error` / `pageerror`、零 HTTP(S) 请求，双主题双视口 22 个列车标签及附加标签零碰撞、4 抽屉 / 1 道岔 / 剪贴板 / 定时与减弱动态回放 / 4 锁闭切面全过并产出 11 张截图；
  - `TURBO_FORCE=true` `pnpm check`（Biome 421 文件 0 错 0 警 + 11/11 typecheck）与 `pnpm build`（11/11）通过；`TURBO_FORCE=true pnpm exec turbo run test --concurrency=2` 19/19 任务 **940/940** 通过（首次默认并发运行因 `P2-W2` 同时占机导致 `station-3d` `floor-column.test.ts` 5000ms 超时偶发波动，限流 `--concurrency=2` 全绿）。

### 6.15 `P2-W2` 合入核验（2026-12-02 · 主控 Gemini）

- 合入点 `6734e52`（`--no-ff`，来源 `feat/p2-w2-exit-gate@ae2ec36`，基于 `a87e51e`）。8 个非 merge 提交（`dba13b7`..`ae2ec36`，含按规程 95% 配额暂停节点 `ebeb571`）均带项目署名行；全部 27 个改动路径严格落在 `ownedPaths` 内（`apps/web/**`、`packages/local-db/**`、`pnpm-lock.yaml` 只增 3 个内部工作区包 link、`docs/dispatch/reports/p2-w2-exit-gate.md`），与同期 `OPS-VIZ` 改动路径 100% 零交集，无二进制与外部依赖新增，24 张深浅色截图保留于忽略目录。
- 抽查：
  1. `apps/web/src/workers/route.worker.ts` 仅在 `region === 'kansai'` 时懒加载 `@senkiro/data-kansai` 与 `@senkiro/data-kansai/route`，注入 `calculateItineraryFare` / `calculateFareQuote` 且不引入任何演示夹具；`apps/web/src/slots/registry.ts` 保持 `lazyPreviewRouteService() ?? publishedRouteService` 优先序并以 `() => import('@senkiro/data-kansai/route').then((m) => m.kansaiRouteNetwork.areas)` 供给商圈目录；
  2. `apps/web/src/features/route/route-query.ts` 对商圈端点设 `maxItineraries: 12`（其余保持 `8`）；`AreaComparison.tsx` 在真实数据商圈结果上并排呈现 JR 新快速 / 阪急 / 京阪 / 东海道新干线四类代表实际起终站、耗时、班距与费用；`AppShell` / `RouteResults` 宽屏支持方案与站内导览左右分栏；
  3. `apps/web/src/features/route/ride-draft.ts` 纯函数 `itineraryToRideDrafts` 无随机性与时间戳、空区段按 `'missing-segments'` 诚实跳过、换乘方案分腿票价留空 `null`；
  4. `packages/local-db/src/sqlite.worker.ts` 仅在 `installOpfsSAHPoolVfs` 执行期间局部过滤 `senkiro-journey-sahpool:` 的 `'pool-busy'` 预期占用日志并 `finally` 还原 `console.error`，同步移除了 `exit-gate-1.spec.ts` 第 654 行的对应控制台豁免。
- 主控在 `6734e52` 以 `TURBO_FORCE=true` 清缓存实跑全量验证：
  - `pnpm check`：Biome **429 文件 0 错 0 警**，**11/11** `typecheck`（0 缓存）；
  - `pnpm build`：**11/11** 构建通过（`dist/assets/index-8rmTEeKW.js` 580.78 kB / **186.12 kB gzip**，Playwright `bundle.spec.ts` 实测入口 + 静态依赖 **180.0 kB gzip**）；
  - `VITEST_MAX_WORKERS=1 pnpm exec turbo run test --concurrency=2`：**21/21** 任务（0 缓存），88 个测试文件 / **947/947** 通过（`@senkiro/web` 167、`@senkiro/local-db` 30、`@senkiro/route-engine` 47、`@senkiro/fare-engine` 221、`@senkiro/data-kansai` 66、`@senkiro/station-3d` 139 等）；
  - `pnpm --filter @senkiro/route-engine bench`（i9-13900HX，864 站合成网络）：索引构建 **63.86 ms**（< 500）、单站 p95 **2.40 ms**（< 25）、商圈 p95 **57.21 ms**（< 100）；
  - `SENKIRO_RAW_DIR=E:\SENKIRO\.local-raw-backup\a-tokyo-atlas-fare\raw pnpm --filter @senkiro/data-kansai data:build`：退出 0 且 `git status --short` 无变化（16 项产物零漂移）；
  - `SENKIRO_E2E_PORT=27435 pnpm --filter @senkiro/web test:e2e`：11.2 分钟退出 0，四项目 **126/126** 全绿（`chromium` 63、`chromium-software` 9、`firefox` 27、`webkit` 27，含 Exit Gate 2 **34/34**），24 张深浅色截图逐张目视复核通过。

### 6.16 Exit Gate 2 逐项判定（规范 §8 八项全通过）

| 规范 §8 标准 | 判定与主控复核证据 |
| --- | --- |
| 1 · 全仓工程与编译 | **✅ 通过** — `TURBO_FORCE=true` Biome 429 文件 0 错 0 警，11/11 `typecheck` / `build`，Vitest 947/947，`@senkiro/route-engine` 纳入 Turborepo。 |
| 2 · 多社商圈路由、防走错提示、四排序与性能 | **✅ 通过** — `osaka-umeda` → `kyoto-shijo` / `kyoto-station` 真实数据各返回 12 条且同屏呈现 JR 新快速 / 阪急 / 京阪 / 东海道新干线四类方案与 `endpoint-differs` 提示；4 种排序全过；`bench` 63.86 / 2.40 / 57.21 ms。 |
| 3 · 四组直通与可展开费用拆解树 | **✅ 通过** — 阪急↔堺筋线（¥530）、近铁↔乌丸线（¥760）、京阪京津↔东西线（¥470）、阪神↔近铁（¥700）各 0 换乘单段跨社，拆解树分段明晰、展开见条文号/官方链接/生效期。 |
| 4 · 黄金运价、独立抽查与座席切换 | **✅ 通过** — 132 例黄金对账（110 `OK` + 22 拒绝）全过；跨模型主控（Gemini）独立复核 12 例与官方金额 12/12 一致（§6.13）；京阪 Premium Car（490↔990）与新干线纸票自由↔指定席（1450↔3080）切换重算全过；Tickets 实站报价通过。 |
| 5 · 梅田 / 京都站内 3D/2D 跳转 | **✅ 通过** — 梅田（JR 7·8 → 阪急 1 号，标准模式）与京都（JR 4·5 → 乌丸线 1·2 号，无台阶 `step_free` 模式）在硬件 GPU 与 SwiftShader 均一键预填打开 `<StationExplorer />` 并闭环返回保留 `plan`。 |
| 6 · 诚实性铁律 | **✅ 通过** — 无 `\d{1,2}:\d{2}` 钟点时刻、换乘预留标「估算」、未核实班距标未知、新干线 IC 返回 `UNSUPPORTED`、阪神快速急行复线歧义返回 `MISSING_DATA` 且无金额、关东规划诚实提示不支持、双标签页 OPFS 回退控制台零红字报错。 |
| 7 · 四浏览器 E2E 与分包预算 | **✅ 通过** — `chromium` 63 / `chromium-software` 9 / `firefox` 27 / `webkit` 27 合计 126/126；入口 + 静态依赖 **180.0 kB gzip**（≤ 200 kB），路由/运价/路由数据隔离在 Worker 与懒加载块内。 |
| 8 · Phase 3 乘车记录衔接纯函数 | **✅ 通过** — `itineraryToRideDrafts` 在真实路线与运价引擎输出上通过单段、多段换乘与空区段跳过（`'missing-segments'`）3 项单测，无落库无随机性。 |

### 6.17 Phase 2 结项与移交 Phase 3 及以后的事项

1. **`LocalDb` 探针合成行排除防线（转 Phase 3 `P3-S1` 硬门槛）**：`apps/web/src/slots/adapters/local-db-probe.tsx` 写入真实 `ride_records` 表的探针自检行带 `provenance.dataNature = 'synthetic'`；Phase 3 `packages/journey-store` 四维统计 SQL **必须默认排除合成行**，并在规范 `04` 与 `P3-S1` 派单书列为必测反例。
2. **Osaka Metro 44 段 `operatingKm: null` 完乘统计口径（转 `04-phase3-journey-ticket-spec.md`）**：继续严禁编造假营业キロ，须在规范中区分「已乘区段数占比」与「已知营业キロ完成率（分母仅统计 `operatingKm !== null` 区段）」。
3. **非阻塞存量待办（后续独立单元按需安排）**：Phase 1 §5.8-3/6 遗留的 `[REP-01]` 新宿登记线路收敛 `hub-lines`、三枢纽逐条事实核查与关西非覆盖集站点三语；默认分支 GitHub 提示的 2 个 Dependabot 依赖告警。
4. **`OPS-VIZ` 顺手更新**：后续在 `docs/status/workflow-atlas/atlas-sources.mjs` 中补入 `P2-W2`（`6734e52`）与 `Exit Gate 2 → main` SHA，即可在运行图上点亮 Phase 2 全部 7 车与第三盏绿灯。
5. **工作树与交接**：Phase 2 已合入工作树保留在本地，待征得 Morii 同意后再清理；Phase 3 总控交接书已发布于 [docs/dispatch/phase-3/P3-COORD-HANDOFF.md](../phase-3/P3-COORD-HANDOFF.md)。
