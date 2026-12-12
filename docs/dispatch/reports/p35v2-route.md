# P3.5-W4-S3 · 路线规划与票价一体化

| 项目 | 记录 |
| --- | --- |
| 状态 | `READY_FOR_MERGE` |
| 工作树 | `E:\Workteree\SENKIRO\p35v2-route` |
| 分支与集成目标 | `feat/p35v2-route` → `integration/phase-3.5` |
| 开工基线 | `5094a31345b80da6f20d49b4f75fd256abc85523`，开工工作区干净 |
| 开工时集成线 | `7a0b50d731eb70109c06da45284cb3ac1498c211`，相对开工基线为文档更新 |
| 实现与测试提交 | `b8c560bb95c1ef0c5425ffe3ffb66852e22efd65`，本报告另行提交 |
| Model Used | Codex（当前会话可见 GPT-6 标识）。派单指定 Sol，请 Morii 在窗口的模型选择处核对具体档位。 |

## 1. 交付与验收条目

| 条目 | 落地与验收 |
| --- | --- |
| 路线和票价一体化 | 保留一套起点、终点和日期输入。默认路线方案显示计价总额与适用票种，详情通过 `FareTree` 展示费用分项、规则条文及官方来源。座席变更继续联动方案卡与费用树。 |
| 只查普通运价 | 同一表单的查询选项复用起终点与日期。按具体车站查询，保留 IC 与纸票同价合并、异价切换、证据出处和服务不可用提示。从方案详情跳入时以方案实际乘降站报价，切回路线时恢复原方案及其链接。 |
| 三语原因 | 五种未计价状态 `NOT_APPLICABLE`、`MISSING_DATA`、`UNSUPPORTED`、`STALE_RULE`、`ERROR` 均有中、日、英说明及可采取的操作。`statusReason` 原样置于其下，由原状态决定是否显示金额。 |
| 地区切换 | 清除与当前地区不符的端点及过期方案，提示重新选择。切换过程和未知地点提示均隐藏内部 ID。 |
| 旧入口 | `module=tickets` 和 `/tickets` 保留起终点、日期并直接进入普通运价，标记 `data-legacy-fares` 位于统一视图。`/fares` 保留起终点并进入统一 Route，可在同一表单选择普通运价。S1 原导航单测通过。 |
| 视觉 | 复用 Route 现有样式与 UI Kit 的分段选择。W5 视觉观察见实拍一节。 |

## 2. 写区与署名

`git diff --name-only --no-renames 5094a31345b80da6f20d49b4f75fd256abc85523...HEAD` 涵盖以下派单写区：

- `apps/web/src/features/route/` 下的 `FareTree.tsx`、`ItineraryCard.tsx`、`ItineraryDetail.tsx`、`PlacePicker.tsx`、`RoutePlanner.tsx`、`RouteResults.tsx`、`route-messages.ts`、`route.module.css`
- `apps/web/src/features/tickets-calc/TicketsCalculator.tsx` 更名为 `apps/web/src/features/tickets-calc/OrdinaryFareResults.tsx`
- `apps/web/src/modules/RoutePage.tsx`
- `apps/web/tests/route-planner.test.tsx`、`apps/web/tests/route-results.test.tsx`
- `apps/web/tests/e2e/route.spec.ts`、`apps/web/tests/e2e/exit-gate-2.spec.ts`、`apps/web/tests/e2e/p35v2-route.spec.ts`
- `docs/dispatch/reports/p35v2-route.md`

每笔提交的共同作者行使用 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`，以 `git log -1 --format=%(trailers)` 核对。

## 3. 验证结果

以下命令均在独立 worktree 的 PowerShell 中执行。Turbo 对输入一致的包使用工作树共享缓存，Web 变更包实际执行。沿用项目现有浏览器配置、断言与超时。

| 命令 | 首跑 | 复跑 |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | `0`，15 个 workspace | 未复跑 |
| 定向单测（见下文） | `1`，56 通过；地区测试用了 fixture 没有的站 | `0`，改用 fixture 中有记录的车站，4 文件 57 项通过 |
| `pnpm check` | `1`，可选属性的精确类型报错 | `0`；最终代码复验 `0`，14/14 |
| `pnpm test` | `0`，27/27，Web 256 项 | 最终代码 `0`，27/27，Web 256 项 |
| `pnpm build` | `0`，14/14 | 修正类型后 `0`；最终代码 `0`，14/14，Vite 提示既有大块体积 |
| 四配置定向 E2E | `0`，11 项 | 包含在全量复跑 |
| 四配置全量 E2E | 启动尝试 `1`，Vite preview 被实拍作业占用，未执行用例。preview 退出后首轮完整执行 `1`，160 通过；唯一失败是新增文案中的「尝」未被已有字体子集覆盖 | `0`，161 项通过（Chromium 87 / Chromium 软件渲染 14 / Firefox 30 / WebKit 30）；改用等义常用字，字体和断言沿用现状 |
| Chromium 实拍测试 | `1`，5 通过；机场示例 4 次均返回 `NO_ROUTE`，与首跑实拍脚本的出方案预期不符 | `0`，13 项通过，输出 14 张图；按已核实的路网结果记录机场示例，另用两条已计价路线验证费用树 |

```powershell
pnpm --filter @senkiro/web exec vitest run tests/route-planner.test.tsx tests/route-results.test.tsx tests/route-client.test.ts tests/mvpr-exit/navigation.test.tsx

$env:SENKIRO_E2E_PORT = '27543'
pnpm --filter @senkiro/web exec playwright test --project chromium --project chromium-software --project firefox --project webkit --grep 'shared fields|old Tickets link quotes|old /(tickets|fares) address|clears Kansai endpoints'

$env:SENKIRO_E2E_PORT = '27545'
pnpm --filter @senkiro/web exec playwright test --project chromium --project chromium-software --project firefox --project webkit

$env:SENKIRO_E2E_PORT = '27544'
$env:SENKIRO_P35V2_ROUTE_SHOTS = 'C:\Users\Morii\.codex\visualizations\2026\12\12\01a269c8-1b3f-7070-901e-932d763eda96\p35v2-route'
pnpm --filter @senkiro/web exec playwright test p35v2-route.spec.ts --project chromium --grep 'capture' --output playwright-report/p35v2-route-capture-final
```

实拍首跑使用同一端口和目录，过滤表达式为 `^capture| capture`，Playwright 输出目录为 `playwright-report/p35v2-route-capture`。定向 E2E 在四配置中均覆盖同一输入出方案与票价、展开费用拆解、旧 Tickets 链接回填。Chromium 另测两个路径别名和切换关东清空端点。

## 4. 实拍与数据边界

15 张 Chromium 实拍均逐张打开核看。其中 14 张由实拍套件生成，另 1 张用 PowerShell 将 Playwright 脚本传给 `node --input-type=module -`，连到最终生产预览的 27545 端口，核对 `UNSUPPORTED`、简中说明和完全一致的原文后截图，退出 `0`。

| 路线 | 核看内容 | 机位与主题 |
| --- | --- | --- |
| 琵琶湖滨大津 → 関西空港 | 无方案提示、原站名与出行条件 | [1440×900 浅](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/biwako-airport-1440x900-light.png) · [1440×900 深](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/biwako-airport-1440x900-dark.png) · [390×844 浅](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/biwako-airport-390x844-light.png) · [390×844 深](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/biwako-airport-390x844-dark.png) |
| 淀屋桥 → 祇园四条 | 490 日元，同价与京阪官方规则 | [1440×900 浅](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/yodoyabashi-gion-1440x900-light.png) · [1440×900 深](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/yodoyabashi-gion-1440x900-dark.png) · [390×844 浅](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/yodoyabashi-gion-390x844-light.png) · [390×844 深](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/yodoyabashi-gion-390x844-dark.png) |
| 三条京阪 → 琵琶湖滨大津 | 470 日元，京都市营地铁 210 日元和京阪 260 日元 | [1440×900 浅](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/sanjo-biwako-1440x900-light.png) · [1440×900 深](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/sanjo-biwako-1440x900-dark.png) · [390×844 浅](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/sanjo-biwako-390x844-light.png) · [390×844 深](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/sanjo-biwako-390x844-dark.png) |

另外核看 [旧链接进入普通运价](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/ordinary-fare-1440x900-light.png)、[关东切区清空端点](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/cleared-endpoints-390x844-dark.png)、[机场站对的三语机制与原文层级（简中实拍）](C:/Users/Morii/.codex/visualizations/2026/12/12/01a269c8-1b3f-7070-901e-932d763eda96/p35v2-route/biwako-airport-unpriced-1440x900-dark.png)。

W5 视觉观察：390×844 下全展开的跨运营商长条文使原有双栏规则区出现较大留白，第二运营商分项需继续滚动。

琵琶湖滨大津 → 関西空港按 2026-12-05 试查，12:00 发车、08:00、10:00、14:00 及不限时均返回 `NO_ROUTE`。当前 Haruka 班距资料的收录段止于京都与新大阪。机场样例验收限于真实的无方案状态，该站对的路线总价和拆解无可验收样本。淀屋桥 → 祇园四条、三条京阪 → 琵琶湖滨大津用于核看可计价的方案与拆解。

## 5. 契约与开源核对

依赖、共享契约、运价规则、路网与时刻数据沿用开工基线。未将密钥、本地配置、原始资料或生成的截图加入 Git。细分原因码按两问批复留作后续事项。
