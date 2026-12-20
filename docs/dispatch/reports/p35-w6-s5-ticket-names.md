# Dispatch Report — P3.5-W6-S5 单段票详情先显示站名

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-w6-s5-ticket-names`
- **Integration Target**: `integration/phase-3.5`
- **Base Commit**: `75e8da35ae7dc0c1d08c92c72af3018a2802c739`
- **Code Commit**: `95a3c8d2378fcacbb857be3dd34af5269dff611d`
- **Head Commit**: 代码基线 `95a3c8d2378fcacbb857be3dd34af5269dff611d`（本报告提交后的完整分支 HEAD 以最终回交信息为准）
- **Model Used**: `Gemini 4 Neon`

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only 75e8da35ae7dc0c1d08c92c72af3018a2802c739...HEAD`（含本报告提交）：
  - `apps/web/src/features/tickets-museum/TicketMuseum.tsx`
  - `apps/web/src/features/tickets-museum/face-messages.ts`
  - `apps/web/src/features/tickets-museum/museum.module.css`
  - `apps/web/tests/tickets-museum/ticket-museum.test.tsx`
  - `apps/web/tests/e2e/p35v2-tickets.spec.ts`
  - `docs/dispatch/reports/p35-w6-s5-ticket-names.md`
- 只读约束遵守情况：未写入主检出 `E:\SENKIRO` 或任何 3D 集成树；未修改 `apps/web/src/assets/fonts/**`、共享契约、`package.json` 或 `pnpm-lock.yaml`。

## 2. Milestones Completed

- [x] **M1（基线核对与依赖准备）**：
  - 核对独立工作树 `E:\Workteree\SENKIRO\p35-w6-s5-ticket-names`、分支 `feat/p35-w6-s5-ticket-names`、基线 `75e8da35ae7dc0c1d08c92c72af3018a2802c739` 与干净工作区。
  - 执行 `pnpm install --frozen-lockfile --ignore-scripts`，复用 207 个工作区依赖，退出码 `0`。
  - 溯源 `[data-actual-stations]`（`TicketMuseum.tsx`）、既有 `stationLabel` 注入点（`WebJourneyViews.tsx`）与 `W6-S4` 连络票覆盖快照（`ConnectionTicket.tsx` / `detailCoverage`），明确区分实乘站、票面印字与跨段连络覆盖。
- [x] **M2（单段票详情站名优先与折叠核对区）**：
  - 在 `TicketMuseum.tsx` 新增 `resolveReadableStationName` 纯函数：优先调用既有 `stationLabel` 解析可读站名；当 `stationLabel` 缺失、返回空白或回退返回 `sk:station:...` 原始 ID 时返回 `null`，绝不编造站名或用票面区间冒充实乘站。
  - 默认可见区只显示可读站名（缺名时显示三语 honest 提示 `actualStationNameUnavailable`），默认不暴露 `sk:station:` 字符串。
  - 新增可键盘操作（`button[aria-expanded]` + `aria-controls` + `Enter`/`Space` + `:focus-visible`）的折叠核对区，展开后以 `<dl>` + `<code>` 精确展示起点与终点原始 `sk:station:...` ID，切换车票、保存或返回收藏册时自动收起。
  - 在 `face-messages.ts` 补全中/日/英三语文案，选用现有 CJK 字体子集内字符（`fonts:check` 0 缺字）。
  - 在 `museum.module.css` 补充 `.stationIdDisclosure`、`.stationIdToggle`、`.stationIdPanel`、`.stationIdRow`、`.stationIdCode` 样式，遵循明暗主题令牌与 `overflow-wrap: anywhere`。
  - 完整保留 W6-S4 连络票覆盖快照（`detailCoverage !== undefined`）、脱离快照、历史票、票面 SVG 渲染、水印、条码禁用、SVG/PNG 导出与海报语义不变。
- [x] **M3（单测、跨浏览器回归与同机位实拍）**：
  - `ticket-museum.test.tsx` 扩展至 15 项单测：覆盖多联车票切换、第 86 条市内制度（`大阪市内` 与实乘站分离 + 键盘 `Enter`/`Space` 展开与收起 + SVG 导出前后核对）、三语缺名与部分缺名回退、脱离快照（`rideId: null`）、历史旧版 v1 票及 W6-S4 两段连络票保护。
  - `p35v2-tickets.spec.ts` 在真实 Chromium / Chromium-Software / Firefox / WebKit 上验证单段 JR West 详情默认显示可读站名无 `sk:station:`、键盘 `Enter`/`Space` 展开双 ID 与收起、导出 2× PNG（1720×1006）与 SVG 前后站名/缺值/水印保持，以及 W6-S4 连络票无单段核对区侵入。

## 3. Verification Results (Real Runs Only)

> 所有命令均在 `E:\Workteree\SENKIRO\p35-w6-s5-ticket-names`（或同目录 `apps\web`）内运行；Turbo 缓存显式设定为 `$env:TURBO_CACHE_DIR = "E:\Workteree\SENKIRO\p35-w6-s5-ticket-names\.turbo\p35-w6-s5-ticket-names-cache"`。

| 检查项 | 命令 | 退出码 | 结果摘要（最终代码基线 `95a3c8d`） |
|---|---|---|---|
| 冻结安装 | `pnpm install --frozen-lockfile --ignore-scripts` | `0` | 207 包复用，耗时 11.7s，锁文件未改 |
| 字体缺字核对 | `pnpm --filter @senkiro/web run fonts:check` | `0` | `fonts:check OK (9 subsets, 1809 CJK codepoints covered 100%)` |
| 根目录检查 | `pnpm check` | `0` | Biome check（702 文件，0 错误/警告）+ Turbo `typecheck`（15/15 包成功，3.781s） |
| 定点单测 | `pnpm --filter @senkiro/web exec vitest run tests/tickets-museum/ticket-museum.test.tsx` | `0` | 1 文件 15 项测试全通过（1.65s / 692ms） |
| 生产构建 | `pnpm exec vite build`（`apps\web`） | `0` | 740 模块打包完成，耗时 1.22s |
| 定点 E2E（全配置） | `$env:SENKIRO_E2E_PORT="27810"; pnpm exec playwright test tests/e2e/p35v2-tickets.spec.ts` | `0` | 22 项收集：20 passed，2 skipped（仅既有 `SENKIRO_TICKET_SHOTS` 明暗按需图集），耗时 2.4m（Chromium 6/6 + 2 skip、Chromium-Software 2/2、Firefox 6/6、WebKit 6/6） |
| 同机位实拍 | `$env:SENKIRO_E2E_PORT="27811"; $env:SENKIRO_W6_S5_SHOTS="E:\Workteree\SENKIRO-evidence\2026-12-18\p35-w6-s5-ticket-names"; pnpm exec playwright test tests/e2e/p35v2-tickets.spec.ts --project=chromium` | `0` | Chromium 6 passed + 2 skipped，耗时 31.8s；输出 18 张截图与 `INDEX.md`，全部 `scrollWidth == viewportWidth`、控制台错误 0 |

### 历史首跑记录

- 初次运行 `pnpm check` 退出 `1`（仅 Biome format 对 3 个新建/修改文件的换行风格提示）；执行定向 `biome format --write` 仅格式化白名单 5 个文件后，`pnpm check`、`vitest` 与 `vite build` 全部通过（退出 `0`）。
- 首轮复拍（`task-93`）时，`1440×900` 默认态将页面滚动回顶部导致实乘站区域落于 900px 视口以下；随后调整 `p35v2-tickets.spec.ts` 将 `[data-actual-stations]` 统一滚入视口并重新完成全套构建、复拍（`task-127`）与全配置 E2E（`task-137`）。

### 仓库外截图索引与核看结论

- 索引文件：`E:\Workteree\SENKIRO-evidence\2026-12-18\p35-w6-s5-ticket-names\INDEX.md`
- 核看方式：在 Chromium 生产预览（`127.0.0.1:27811`，`?module=journey&...&view=museum&pane=full`）实拍共 **18** 张截图，执行者（Gemini 4 Neon）已逐张实际打开核看：
  - `zh-CN` 单段详情（1440×900 与 390×844，明暗双主题，默认折叠 + 键盘展开，共 8 张）：`16-museum-detail-zh-CN-{1440,390}-{light,dark}.png` 与 `16-museum-detail-zh-CN-{1440,390}-{light,dark}-expanded.png`
  - `ja` 单段详情（1440×900 浅色 + 390×844 深色，默认折叠 + 键盘展开，共 4 张）：`16-museum-detail-ja-1440-light{,-expanded}.png`、`16-museum-detail-ja-390-dark{,-expanded}.png`
  - `en` 单段详情（1440×900 浅色 + 390×844 深色，默认折叠 + 键盘展开，共 4 张）：`16-museum-detail-en-1440-light{,-expanded}.png`、`16-museum-detail-en-390-dark{,-expanded}.png`
  - W6-S4 连络票保护对照（`zh-CN` 1440×900 浅色 + 390×844 深色，共 2 张）：`16-museum-detail-connection-zh-CN-1440-light.png`、`16-museum-detail-connection-zh-CN-390-dark.png`
- 核看结果：所有 18 张均无横向溢出（`scrollWidth` 分别为 1440 / 390）、控制台/页面错误数为 0、无缺字豆腐块；默认态均仅展示可读站名（无 `sk:station:`），焦点外框清晰，展开态双原始 `sk:station:` ID 换行完整；连络票详情完整保留两段覆盖列表且无单段核对区按钮。

### 未测边界

- 本次仅运行定点单测（`ticket-museum.test.tsx`）与定点 Playwright E2E（`p35v2-tickets.spec.ts`），未跑全仓 15 包 `pnpm test` 或其他模块全量 Playwright E2E（由集成门禁统一覆盖）。
- 浏览器验证环境为 Windows 11 桌面端 `vite preview`（Chromium、Chromium-Software、Firefox、WebKit）；WebKit 在无持久 OPFS 环境下按既有 `checkTicketAlbum` 规则跳过跨 reload 子步骤，同会话内继续核验详情、站名/ID 披露及导出；真机触屏、非 Windows 平台、线上部署与 Morii 人工签收不在本次单点验证范围内。
- 仓库外证据目录中的截图与 `INDEX.md` 不纳入 Git 跟踪。

## 4. Contract Requests

- None.

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns fall back to honest trilingual notice without guessing
- [x] Synthetic data / non-valid tickets explicitly guarded (`SAMPLE · 記念用 · 乗車不可` watermark and `allowsBarcode: false` preserved)
