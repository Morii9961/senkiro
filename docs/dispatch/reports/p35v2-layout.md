# Dispatch Report — P3.5-W4-S1 · 半屏 / 全屏布局统一（Opus 重做）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35v2-layout`
- **Base Commit**: `98f41c2`（重做开工时的 `origin/integration/phase-3.5`）
- **Head Commit**: `092a0b6`（最后一笔代码提交）。报告提交后，分支 HEAD 就是报告提交，完整 SHA 见回执。
- **Model Used**: `Claude Opus 5.5`（`claude-opus-5-5`），与派单一致

## 0. 本单为 Opus 重做，Haiku 版本已作废

- 本窗口此前运行的是 Claude Haiku 5.5，与派单指定的模型不符。按 Morii 指示（总控 2026-12-12「打回重做」），Haiku 的全部工作作废：提交 `6988c82`、`7967e57`、`5a5d61a`、`65761c8`，以及工作区里当时未提交的改动。
- 总控把这些工作备份为分支 `backup/p35v2-layout-haiku` 和 `E:\Workteree\SENKIRO-evidence\2026-12-12\w4-s1-haiku\uncommitted.patch`。重置前我核对过：备份分支指向 `65761c8`，补丁与当时的工作区差异逐字节一致。这两份备份只留作追溯，本单没有 cherry-pick 或照抄其中的代码、测试或报告。
- 重做步骤：停掉旧的 E2E 和监视进程，然后执行 `git fetch origin`、`git reset --hard origin/integration/phase-3.5`（= `98f41c2`）、`git clean -fd apps docs`、`pnpm install --frozen-lockfile`（退出码 0）。工作树干净。
- 之后重读了派单（包括后续各节）、README、`original-round-2.md`、HANDOFF_PROTOCOL、DESIGN.md、`p3.5-ui-merge.md` §1 和 `f70c6db` 的 Gemini 版 `AppShell.module.css`。之前的结论都重新核对过，没有直接沿用。
- 产品裁定照旧执行：Profile 默认半屏；Atlas 的全屏用方案 A（地图铺满，左栏收起，可以再展开）；Route、Journey、Profile 的全屏是整页。
- 本单 4 笔代码提交和这笔报告提交，都只署 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`。每笔都用 `git log -1 --format=%(trailers)` 核对过。

## 1. Owned Paths Check

- 改动全部在 ownedPaths 内（包括「单测写区补充」）：`YES`
- `git diff --name-only 98f41c2...HEAD`（不含本报告）：
  - `DESIGN.md`（只改 §5 布局一节）
  - `docs/design-decisions.md`
  - `apps/web/src/app/search.ts`
  - `apps/web/src/shell/AppShell.tsx`、`AppShell.module.css`、`CommandDock.tsx`、`CommandDock.module.css`、`ModulePage.tsx`、`ModulePage.module.css`
  - `apps/web/src/shell/PaneToggle.tsx`、`PaneToggle.module.css`（新文件）
  - `apps/web/src/modules/JourneyModule.tsx`（只改页签链接和文档注释，属于布局外壳）
  - `apps/web/src/i18n/messages.ts`（只加按钮文案：`shell.paneFull`、`paneHalf`、`columnShow`、`columnHide`，中日英三语）
  - `apps/web/tests/e2e/p35v2-layout.spec.ts`（新文件）、`atlas-camera.spec.ts`、`atlas-camera-reselect.spec.ts`
  - `apps/web/tests/shell.test.tsx`、`search.test.ts`、`mvpr-exit/navigation.test.tsx`、`mvpr-map/atlas-camera.test.tsx`
- 契约没动：`pane` 和 `view`、`vehicle` 一样，只存在于 web 端的 `WebSearchParams`。`packages/contracts` 的 `parseAppSearchParams` 原样不变，仍会丢掉未知键。
- 没加依赖，根 `package.json` 和锁文件都没改。ui-kit 的 `DrawerPanel` 只读了，没有改。
- 没有在 `E:\SENKIRO`（main 检出）里写任何东西。
- **集成线已继续前进**：现在 `origin/integration/phase-3.5` 是 `a938370`，比本单基线多 56 笔提交（W4-S3 等）。两边改动的文件没有交集，`git merge-tree --write-tree HEAD origin/integration/phase-3.5` 也没有冲突。本单没有合并集成线，合并留给总控。

## 2. Milestones Completed

- [x] M1：备份核对、重置到 `98f41c2`、安装、记录新基线
- [x] M2：`pane=half|full` 写进 URL（`apps/web/src/app/search.ts`）
  - `parseWebSearch` 只接受 `half` 或 `full`，其他值一律丢掉。`stringifySearch` 会把 `pane` 写回 URL。
  - 默认窗格（D5）：Atlas、Route、Journey 的实乘记录 / 纪念票 / 车辆页签、Profile 都是半屏；Journey 的足迹页签是全屏。实现在 `paneOf()`。
  - 切换模块时丢掉 `pane`，新模块回到自己的默认窗格（dock 的模块链接走 `parseAppSearchParams`，本来就会丢掉）。
  - Journey 内切换页签时保留当前窗格（`applySearchPatch`）；只有切到足迹页签时打开全屏。这样页签切换不会挂载、卸载地图，见 §3 的「WebKit 失败」一项。
- [x] M3：两种窗格的布局（`AppShell`）
  - 半屏：地图在后面，可见、可操作，模块放在 `DrawerPanel` 里。Atlas 和 Profile 的栏宽 400px（Gemini 栏）；Route 和 Journey 用 Gemini 的宽栏 `--sk-column-wide: min(47.5rem, calc(100vw - 22.5rem))`，1440 宽时是 760px。
  - 全屏：Route、Journey、Profile 是整页（`ModulePage`），地图卸载。Atlas 用方案 A：地图铺满，左栏收起（`data-column="folded"`，`--sk-dock-width: 0px`，dock 设为 `hidden`），左上角有「展开侧栏」按钮。展开后回到同一张地图，相机不变。
  - 模块的 React 子树挂在一个稳定的宿主节点上，用 `createPortal` 在抽屉和整页之间搬动。所以切换窗格不会重新挂载模块，表单内容、所选站点、搜索文字都会保留。
  - 属性：`data-layout` 的取值不变（`map` / `page`），新增 `data-pane`，Atlas 全屏时另加 `data-column`。
- [x] M4：右上角的切换按钮（`PaneToggle`）
  - 半屏时，按钮在抽屉标题栏的关闭按钮左边；全屏时在整页标题栏右侧。文案为「全屏 / 半屏」（日文「全画面 / サイド表示」，英文「Full screen / Side panel」）。
  - 焦点：在抽屉里切换后，焦点落到新的切换按钮上；切到整页后，焦点交给页面标题 h1，沿用原有的整页焦点规则。
  - 切换会写入历史记录，后退和前进都能恢复窗格。
- [x] M5：390×844 手机
  - 半屏是叠在地图上的底部面板，高度沿用 R3 的设定。全屏是整页。
  - Atlas 全屏收起时，顶栏和底部面板都收走，地图铺满。地图右上角的控件（ⓘ）随 `--sk-dock-bottom: 0` 回到顶部。
  - F3 的「跳到车站操作」保留。
- [x] M6：DESIGN.md §5 补了半屏与全屏的规则；`docs/design-decisions.md` 新增 2026-12-12 条目，替代 P3.5-R3 条目里「Route / Journey / Profile 一律整页」的部分。
- [x] M7：测试、全量门禁、四配置 E2E、实拍 60 张并逐张看过（见 §3、§4）

## 3. Verification Results (Real Runs Only)

首跑和复跑分开列。超时和断言都没有放宽。

| 步骤 | 命令 | 退出码 | 摘要 |
| --- | --- | --- | --- |
| 安装 | `pnpm install --frozen-lockfile` | `0` | 锁文件未变 |
| web 类型检查 | `pnpm --filter @senkiro/web typecheck` | `0` | — |
| web 单测首跑 | `pnpm --filter @senkiro/web test` | `1` | 4 个用例失败（shell、navigation、atlas-camera ×2），都断言 Route、Journey 打开后地图已卸载，而它们现在默认半屏 → 迁移方式见 §3.1 |
| web 单测复跑 1 | 同上 | `1` | 1 个用例失败：navigation 期望焦点在 h1，实际落在切换按钮 → 设计上改为整页不抢焦点（`focusOnArrival={false}`），焦点仍交给 h1 |
| web 单测复跑 2 | 同上 | `0` | 250 通过；加了 pane 单测后 254 通过；加了 Journey 页签规则后 255 通过 |
| dev E2E（chromium，3 个文件） | `SENKIRO_E2E_PORT=… pnpm exec playwright test p35v2-layout atlas-camera atlas-camera-reselect --project=chromium` | `1` → `0` | 首跑 17/18：「收起后保留 Atlas 搜索文字」失败，原因是挂载条件用了晚一帧的 slot 状态，模块被卸载了一帧 → 改为 `moduleMounted = fullPage \|\| panelOpen`。复跑 18/18 |
| 根门禁首跑（`25267c9`） | `pnpm check` / `pnpm test` / `pnpm build` | `0` / `0` / `0` | — |
| 全量 E2E 第 1 轮（`25267c9`） | `SENKIRO_E2E_PORT=27453 pnpm --filter @senkiro/web test:e2e` | `0` | 166 通过（chromium 96、chromium-software 12、firefox 29、webkit 29） |
| 实拍核看后修正 | — | — | 手机上 Atlas 全屏收起时，ⓘ 仍停在约 250px 处 → `b472761`：收起时 `--sk-dock-bottom` 归零，E2E 加了 y<40 的断言 |
| 根门禁复跑（`b472761`） | `pnpm check` / `pnpm test` / `pnpm build` | `0` / `0` / `0` | — |
| 全量 E2E 第 2 轮（`b472761`） | 同上 | `1` | 165 通过，1 失败：webkit `exit-gate-3`「mobile Atlas entry → reverse segment → save and collect」报 pageerror「ResizeObserver loop completed with undelivered notifications」（该用例断言零错误，没有放宽）。原因：Journey 页签在足迹（全屏）和其他页签（半屏）之间来回切，地图随之挂载又卸载 → `092a0b6`：页签切换时保留当前窗格 |
| WebKit 定点重跑（`092a0b6` 代码） | `playwright test exit-gate-3 --project=webkit -g mobile --repeat-each 5` | `0` | 5/5 通过，错误数 0 |
| 根门禁终跑（`092a0b6`） | `pnpm check` | `0` | biome 无错误，typecheck 14/14 |
| | `pnpm test` | `0` | 27/27 个任务；web 23 个文件 255 个用例全部通过 |
| | `pnpm build` | `0` | 14/14 |
| 全量 E2E 终跑（`092a0b6`） | `SENKIRO_E2E_PORT=27453 pnpm --filter @senkiro/web test:e2e` | `0` | **166 通过**，0 失败、0 flaky（chromium 96、chromium-software 12、firefox 29、webkit 29），用时 11.8 分钟。跑完后 27453 端口没有残留监听 |
| 实拍（`092a0b6` 构建） | PowerShell：`vite preview` + `node capture-opus.mjs` | `0` | 60 张，0 失败，0 页面错误，布局事实 0 处不符；60 张逐张打开看过，见 §4 |
| 署名 | `git log -1 --format=%(trailers)` | — | 每笔都只有 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>` |

说明：Playwright 自带的 Chromium 可执行文件在本机缺失，`playwright.config.ts` 按既有的查找顺序改用了系统 Chrome。没有下载任何东西。

### 3.1 改了哪些既有测试（原有断言都没删、没放宽）

- `apps/web/tests/shell.test.tsx` @239–243：模块循环里，非 Atlas 模块在 URL 断言之后点「全屏」，再等「半屏」按钮出现，后面的整页断言照旧。
- `apps/web/tests/mvpr-exit/navigation.test.tsx` @119–121：点 Journey 链接后切到全屏，再走原有的焦点和地图卸载断言。
- `apps/web/tests/mvpr-map/atlas-camera.test.tsx` @665–668 和 @724–727：Route 打开后切到全屏。因为切换窗格多写了一条历史记录，回退步数相应改为 @672 `back()` → `go(-2)`、@731 `go(-2)` → `go(-3)`。相机断言没动。
- `apps/web/tests/e2e/atlas-camera.spec.ts`、`atlas-camera-reselect.spec.ts`：进入 Route 后点 `[data-pane-toggle="full"]`，回退相应多一次 `goBack`。相机断言没动。
- `apps/web/tests/search.test.ts`：新增 `pane (P3.5-W4-S1)` 一组 5 个用例，覆盖解析、序列化、默认窗格、切换模块重置、Journey 页签规则。
- 改这三个单测之前，我先确认了确有必要：这三处断言的是「打开即整页、地图卸载」，在半屏默认下这个前提不再成立；切到全屏后，同一组断言照旧有效。

### 3.2 新增 E2E `p35v2-layout.spec.ts`（13 个用例，每个配置都跑）

- Route、Journey 实乘记录 / 纪念票 / 车辆、Profile 各 1 个用例（共 5 个）：默认半屏 → 切到全屏 → 切回半屏，检查焦点，后退和前进都能恢复窗格。
- Journey 足迹默认全屏，也能切到半屏；页签切换保持当前窗格；切到 Route 后回到 Route 的默认窗格。
- Route：切换窗格后，输入的文字和选中的地点都保留。
- Journey 车辆：切换窗格后，搜索文字保留。
- Atlas 全屏：收起、展开都在同一张地图上，相机和所选站点保留。
- Atlas：收起再展开后，搜索文字保留。
- Route 半屏开在地图旁边时，相机不变；后退能回来。
- 390 宽：半屏是底部面板，全屏是整页。
- 390 宽 Atlas 全屏：顶栏和面板收起后再展开；`.maplibregl-ctrl-top-right` 的 y<40；F3 的 `[data-station-actions-jump]` 可见。

### 3.3 已测与未测

- 已测：上表全部；中文界面的 60 张实拍；四个 Playwright 配置；后退和前进；焦点；表单与选中状态的保留；F3 和 R2 的相机恢复（由 `atlas-camera*.spec.ts` 和新用例覆盖）。
- 未测：
  - 日文、英文界面没有实拍（文案只做了单测级别的类型检查）。
  - 关东区域没有实拍。
  - 没有跑 mvpr 系列的截图脚本。
  - 键盘操作只覆盖了切换后的焦点，没有逐键走完整个流程。
  - 本分支和集成线新提交（`98f41c2..a938370`）合在一起之后的门禁没有跑，留给总控合并后跑。

## 4. 实拍（PowerShell，不入库）

- 目录：`C:\Users\Morii\AppData\Local\Temp\claude\s\009224857126\scratchpad\shots-opus\`（另有 `results.json` 记录每张图的布局事实）
- 命名规则：`<界面>-<窗格>[-unfolded]-<1440|390>-<dark|light>.png`
- 界面：`atlas`、`route`、`journey-log`、`journey-footprint`、`journey-museum`、`journey-vehicles`、`profile` × `half` / `full` × 1440×900 / 390×844 × 深色 / 浅色，共 56 张。另有 Atlas 全屏展开后的单拍 `atlas-full-unfolded-{1440,390}-{dark,light}.png` 4 张。合计 60 张。
- 60 张都在 `092a0b6` 的构建上拍摄，并逐张打开看过：
  - 半屏：抽屉宽 400 / 760 / 390（与设计一致），地图在后面可见。
  - 全屏：Route、Journey、Profile 都是整页且不挂地图；Atlas 是地图铺满、左栏收起，左上角是「展开侧栏」。
  - Atlas 全屏展开（`atlas-full-unfolded-*`）：左栏回来，右上角按钮为「半屏」，地图上有「收起侧栏」。
  - 手机上，Atlas 全屏收起时 ⓘ 在顶部；半屏时保留「跳到车站操作」。
  - 没有横向溢出，没有页面错误。
- 观察（不是本单引入的）：页面加载时，ui-kit 的 `DrawerPanel` 会自动把焦点给关闭按钮，显示出焦点框。以前只有 Atlas 和 Profile 开抽屉，现在 Route 和 Journey 半屏时也看得到。如果要改，需要动 ui-kit，不在本单写区内。

## 5. 提交

| SHA | 说明 |
| --- | --- |
| `913ec1155eff6c2bab4f6cfe34022c50dd7f90b3` | feat(shell): half and full panes for every module |
| `25267c915257eac77ce1985f9959695a11493e1e` | test(web): cover half and full panes, move full-page checks to the full pane |
| `b472761dc091de5cae898722f38673b008e4ad8b` | fix(shell): move phone map controls to the top when Atlas full folds the column |
| `092a0b6ad40d4ce27bc8b1c6723f068a733a3242` | fix(app): keep the current pane across Journey tabs |
| （本报告） | docs(dispatch): P3.5-W4-S1 report |

## 6. Contract Requests

- 无。

## 7. Open-Source & Honesty Self-Check

- [x] 没有提交 API key、token、`.env` 或 `data/raw/`
- [x] 没有编造车站、票价或时刻数据；本单不涉及数据
- [x] 截图没有入库
- [x] 上面的结果都来自真实运行。失败的首跑和复跑如实列出了

## 8. Resume Instructions

- 不适用（`READY_FOR_MERGE`）。
