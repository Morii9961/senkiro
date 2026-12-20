# P3.5-W5-S1 · 线路记号与站号徽标接线

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W5-S1 | 第二轮第 2 条（官方徽标）全链落地 | Claude Opus 5.5 | `E:\Workteree\SENKIRO\p35v2-symbols-wire` / `feat/p35v2-symbols-wire` |

**来由**　W4-S2 第二段已把 75 个官方 / Commons 线路记号和 `LineSymbol`、`StationNumberBadge` 两个 ui-kit 组件做好，但只接在 Atlas。Route、Journey 和车型详情仍用旧的色块 `LineBadge`，Atlas 面板的“数据状态”区也还没有素材署名。

**现状（总控 2026-12-14 实读，集成线 `dc3a10d`）**
- 来源表 `apps/web/src/features/atlas/official-symbols.ts`（官方 / Commons / 回退三类），组件 `packages/ui-kit/src/components/{LineSymbol,StationNumberBadge}.tsx`，素材 `apps/web/public/official-symbols/`（文件逐字节入库，不得改动）。
- 仍用 `LineBadge` 或自己画线路色的地方：`features/route/{ItineraryCard,ItineraryDetail,AreaComparison,PlacePicker}.tsx`、`features/journey/{JourneyTimeline,ManualRideComposer}.tsx`、`features/atlas/journey/AtlasJourneyEvidenceCard.tsx`、`features/vehicles/VehicleDetailPanel.tsx`。
- Atlas “数据状态”区在 `apps/web/src/modules/AtlasModule.tsx` 第 169–172 行附近。

**要做的事**
1. 上述各处凡是显示一条线路的位置，改用 `LineSymbol`（按 `official-symbols.ts` 取官方 → Commons → 回退）；有站号的车站旁加 `StationNumberBadge`，没有站号的不显示徽标，不再出现“?”。
2. 回退线路保持现有色块样式，与 Atlas 一致。
3. Atlas “数据状态”区补上 CC BY / BY-SA 素材的署名（与条目底部、地图出典控件同一份数据），三语文案。
4. 来源表若需要给 Route、Journey 用而移出 `features/atlas/`，可以挪到 `apps/web/src/features/official-symbols/`，原路径保留再导出；先在报告里说明。
5. 东京 Metro 文件标注 trademarked，Morii 已裁定直接用（见 `w4-s2-atlas.md`）。

**ownedPaths**
- `apps/web/src/features/route/{ItineraryCard,ItineraryDetail,AreaComparison,PlacePicker}.tsx` 及同目录对应 `*.module.css`
- `apps/web/src/features/journey/{JourneyTimeline,ManualRideComposer}.tsx` 及对应 css
- `apps/web/src/features/atlas/journey/AtlasJourneyEvidenceCard.tsx`
- `apps/web/src/features/vehicles/VehicleDetailPanel.tsx`
- `apps/web/src/features/atlas/official-symbols.ts`、`official-symbol-images.ts`，可新建 `apps/web/src/features/official-symbols/**`
- `apps/web/src/modules/AtlasModule.tsx` 只改“数据状态”区
- `packages/ui-kit/src/components/{LineSymbol,StationNumberBadge}.*`
- 文案：各 feature 自己的 `*-messages.ts` 里新增署名与替代文本
- 单测：新建 `apps/web/tests/p35v2-symbols-wire.test.tsx`；已有 `route-*`、`atlas*` 单测只允许为组件替换改断言，不删行为断言
- E2E：新建 `apps/web/tests/e2e/p35v2-symbols-wire.spec.ts`
- 报告：`docs/dispatch/reports/p35v2-symbols-wire.md`

不改：`apps/web/src/shell/**`、`app/**`、`JourneyModule.tsx`（W4-S1 / W5-S3）、`features/atlas/journey/` 下除证据卡以外的足迹文件（W5-S3）、`playwright.config.ts` 与 `bundle.spec.ts`（W5-S2）、`public/official-symbols/` 下的素材文件。写区外改动一律先停下请示。字形：新文案跑 `fonts:check`；缺字要 `fonts:subset` 时先请示（字体目录归 W5-S4 统一重生成）。

**验收**
- 单测：每类位置（方案卡、费用树、时间线、录入、证据卡、车型详情）取官方、Commons、回退各一条线路断言；无站号不出徽标；署名数据一致。
- 实拍：Route 方案卡与费用树、Journey 时间线与录入、车型详情、Atlas 数据状态区，深浅 × 1440×900 / 390×844，逐张看过。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；四配置全量 E2E 一次。首跑与复跑分开记录。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮 P3.5-W5-S1「线路记号与站号徽标接线」，执行模型 Claude Opus 5.5。在 E:\Workteree\SENKIRO\p35v2-symbols-wire 工作，分支 feat/p35v2-symbols-wire。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-symbols-wire" feat/p35v2-symbols-wire 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w5-s1-symbols-wire.md 全文、同目录 README.md 与 w4-s2-atlas.md、docs/dispatch/reports/p35v2-atlas.md 第 7 节、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖时，先停下用 SendMessage 报总控（P3.5-Coord 会话）。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；界面改动在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-symbols-wire.md，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测（SendMessage 给总控）。合并和推送由总控负责。
```

## 请示批复（总控 2026-12-14）

1. 写区追加 `apps/web/src/features/journey/{ride-entry-composer,ride-entry-leg}.tsx` 中显示线路名的几处：只换成 `LineSymbol`，不动逻辑、`data-*`、ARIA 名称和已有文案。Journey 默认的“新增乘车”走 W4-S4 的这两个组件，`ManualRideComposer` 现在只用于编辑和 Route 草稿复核。改 `mvpr-journey/**` 或 `exit-gate-3*` 的断言先请示。
2. `FareTree.tsx` 本身不显示线路，“费用树”一处以 `ItineraryDetail` 的乘车段（同一展开区）为准。
3. 来源表不挪目录；共享组件与三语文案放在新建的 `apps/web/src/features/official-symbols/`。

## 验收：合入（总控 2026-12-14）

回交 `5c44302` READY_FOR_MERGE（`get_session` 核为 `claude-opus-5-5`；3 笔提交只署 Opus）。19 个文件都在写区内；`AtlasModule.tsx` 只加数据状态区的署名一节，`LineSymbol` 只加可选 `lineId`（输出 `data-line-id`），素材目录无改动，已有单测一条未改。上面第 1 条批复排在队列里，执行者没读到，`ride-entry-{composer,leg}.tsx` 未改，转 W5-S4。合入为 `3fcd223`。门禁：根目录 install、check、test（Web 318 条，ui-kit 38 条）、build 退出 0；WebKit `exit-gate-3.spec.ts:92` `--repeat-each=10` 10/10（执行者分支的那次失败来自基线早于 W4-S1 R1）；四配置全量 E2E 首跑 198 过、2 跳过（17.3 分钟）。

### 补交：新版录入接入记号（总控 2026-12-14）

执行者随后读到第 1 条批复，补交 `b6d5d36`（`ride-entry-composer.tsx` 候选经由、`ride-entry-leg.tsx` 分段标题改用记号；原线名保留为视觉隐藏文本、记号区 `aria-hidden`，可访问名不变；`journey.module.css` 的 `.entryPathChoice span` 收窄为 `.entryPathChoice > span`）与报告 `b3439fb`，2 笔只署 Opus，6 个文件都在批复范围内。录入一项因此不再转 W5-S4。

补交合入为 `bbb1ee5`。门禁：根目录 install、check、test（Web 320 条）、build 退出 0；WebKit `exit-gate-3.spec.ts:92` `--repeat-each=10` 10/10；四配置全量 E2E 首跑 200 过、2 跳过（24.7 分钟）。
