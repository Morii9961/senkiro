# 第二段状态：PAUSED_QUOTA（2026-12-12 23:55 +08:00，5 小时额度 99%）

- 第一段检查点 `dcad4ce` 不变（READY_FOR_MERGE，见下文原报告）。第二段从 `dcad4ce` 继续，本笔是未完成的中间提交，**不可合入**。
- 已完成：`packages/data-japan/`（包骨架、出典与八地方/47 府县表、构建脚本 `scripts/build-japan.ts`、包内单测、`SOURCES.md`）；`packages/data-pipeline/src/ksj-national-reader.ts`（新文件：N02 全国线形读取、N03 分县 GeoJSON 读取与共享边融合）；足迹改为 全国→八地方→都道府县、全国灰色底图与“未收录”区域卡、出典区；web 单测与 E2E 已按新层级改写。总控批准的 `apps/web/package.json` 一行与 lockfile 两处变更已做，`pnpm install --frozen-lockfile` 退出 0。
- 未完成：`src/raw-archives.ts` 与 `src/generated/national.ts` 仍是占位，`tiles/japan-national.pmtiles` 未生成，因此包内单测与足迹单测目前会失败；未跑任何验收命令。
- 阻塞：N03-2026 分县包下载极慢（nlftp 只给一条连接，约 30 KB/s）。已下 02（青森），其余在后台按 03→47→01 顺序断点续传到 `E:\Workteree\SENKIRO-raw\n03`（脚本 scratchpad `download-n03.ps1`，日志 `download-n03.log`）。N02-25 已在 `E:\Workteree\SENKIRO-raw\n02`（SHA-256 `AAF76AF133B2E771E538FABC4646D2E443DC1D5A67B221382A28D744E706CC9F`）。
- 恢复步骤：① 等 47 个 N03 包齐全（若后台中断，重跑下载脚本，已完成的会跳过）；② 生成 `src/raw-archives.ts`（48 项：文件、官方 URL、字节数、SHA-256；N02 URL `https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-25/N02-25_GML.zip` 需先核对页面上的实际链接）；③ `pnpm --filter @senkiro/data-japan run data:build`；④ 跑包内单测、足迹单测与 Chromium E2E、根目录 check/test/build、四配置全量；⑤ 实拍（全国 / 八地方之一 / 都道府县之一 / 未收录说明，深浅 × 1440×900 与 390×844）；⑥ 报告改 READY_FOR_MERGE 并向总控汇报。
- 另记：本窗口曾因 PowerShell `[IO.File]` 相对路径误写主检出 `E:\SENKIRO\apps\web\package.json`，已立即用 `git checkout --` 还原，主检出现状只有 Morii 原有的两个未跟踪文件。

---

# Dispatch Report — P3.5-W4-S5 全屏足迹大地图与分层完成度（第一段检查点）

- **Status**: `READY_FOR_MERGE`（第一段检查点；第二段等 W3-S3 与续做词）
- **Branch**: `feat/p35v2-footprint`
- **Base Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（开工时与 `integration/phase-3.5` 同一提交，工作区干净）
- **Head Commit**: 本报告所在提交（`git log -1 feat/p35v2-footprint`）；验收所用代码为 `7b37115`
- **Model Used**: Claude Opus 5.5（与派单一致；每笔提交只带 `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`，已逐笔用 `git log -1 --format=%(trailers)` 核对）

## 1. Owned Paths Check

`git diff --name-only 5094a31...HEAD`：

| 文件 | 依据 |
|---|---|
| `apps/web/src/features/atlas/journey/{FootprintAtlas.tsx, FootprintMapView.tsx, footprint-debug.ts, footprint-messages.ts, footprint-scopes.ts, footprint-style.ts, footprint.module.css}`（新） | ownedPaths |
| `apps/web/src/features/journey/WebJourneyViews.tsx` | ownedPaths |
| `apps/web/tests/e2e/p35v2-footprint.spec.ts`（新） | ownedPaths |
| `apps/web/tests/p35v2-footprint.test.tsx`（新） | 批复第 4 条批准 |
| `apps/web/tests/e2e/exit-gate-3.spec.ts` | 批复第 1 条：删去第 61–62 行（市区町村步骤）；连带删去因此不再使用的 `atlas` 导入（同文件第 16 行，否则 typecheck 不过） |
| `apps/web/tests/e2e/bundle.spec.ts` | 批复第 3 条：只改正向对照，把地图懒加载块（Atlas 与新增的 FootprintMapView）连同它们 import 的分块一起检查。MapLibre 与 pmtiles 现在合并在两者共用的 vendor 分块 `esm-*.js` 里 |
| `apps/web/src/assets/fonts/**`（11 个文件） | 批复第 3 条：只放 `pnpm --filter @senkiro/web run fonts:subset` 的生成结果 |
| `docs/dispatch/reports/p35v2-footprint.md` | 报告 |

没有改动契约、数据包、依赖、`playwright.config.ts` 或 lockfile。

## 2. Milestones

- [x] M1 第一段功能（`a298074`）
  1. 足迹改为全屏 MapLibre 大地图：`position: fixed` 覆盖视口，关西正式目录与关东预览目录画在同一张图上。W4-S1 的半屏/全屏参数到位前先按全屏实现。
  2. 只保留按线路点亮：界面去掉“按公司 / 市区町村”两种模式。`AtlasJourneyPanel` 及其模式代码原样保留。
  3. 地区跳转：快捷按钮“全国 / 关西 / 关东”；分层列表每一行（关西 7 府县、关东 7 都县）点击即跳转，同时把该行滚进视野。跳转范围是近似视野（0.05° 取整），界面注明“不是行政边界”，不参与任何计数。
  4. 分层完成度：全国 → 地方 → 都道府县，每层显示区段完乘与已知营业里程。全国只计入已收录车站数据的关西与关东（D4 默认）。府县归属只按车站的市区町村代码判定；歧义站若候选同属一府县，则取该府县。跨府县区段两侧都计；两端都无归属的区段只计入地方合计，界面注明数量。关东车站没有市区町村数据，所以关东 7 都县显示“未收录”、不出数字；关东地方合计为 0 / 503（目前只能记录关西乘车，界面已注明）。
  5. 核对证据面板改为浮层：桌面在地图右上，手机在底部，可关闭；沿用 `AtlasJourneyEvidenceCard`。
  6. 记录按钮与 Journey 分区链接移入全屏顶栏。全屏时用 CSS 隐藏被覆盖的页面分区链接（批复已接受，W5 接线 S1 模式参数时替换为正式做法）。
  7. E2E 种数据接缝：只有测试在页面加载前设置 `__SENKIRO_FOOTPRINT_DEBUG__`，才会挂出 `__SENKIRO_FOOTPRINT_SEED__`（走 `confirmRides`）与地图实例（批复已接受）。
- [x] M2 按批复处理写区外项目（`e030123` 用例、`e1afb89` 字体）
- [x] M3 实拍复核修正（`7b37115`）：跳转时面板随之滚动；手机端顶栏较高，地图留白相应加大；手机端缩放与署名控件移到顶栏下方，不再压住底部面板；顶栏与面板改为不透明，地图文字不再透出。
- [ ] 第二段（等 W3-S3 与续做词）

## 3. Verification Results (Real Runs Only)

首跑与复跑分开列。scratchpad 日志在本机 `C:\Users\Morii\AppData\Local\Temp\claude\s\227324037642\scratchpad\`。

| 命令（仓库根，除注明外） | HEAD | 退出码 | 摘要 |
|---|---|---|---|
| `pnpm install --frozen-lockfile` | 5094a31 | 0 | 开工安装 |
| `pnpm install --frozen-lockfile` | e030123 前 | 0 | 续做时发现根 `node_modules` 已被清掉，重装 |
| `pnpm --filter @senkiro/web run fonts:subset` | e030123 | 0 | 9 个 woff2，2.56 MiB，覆盖 1799 个 CJK 字符与 94 个其他非 ASCII 字符 |
| `pnpm check` 首跑 | e1afb89 | **1** | `@senkiro/web#typecheck`：`tests/p35v2-footprint.test.tsx:86` 的类型断言（TS2352）。修正为 `af1a558` |
| `pnpm test` 首跑 | e1afb89 | 0 | 14 个包，1159 项 |
| `pnpm build` 首跑 | e1afb89 | 0 | |
| `pnpm check` 复跑 | af1a558 | 0 | |
| `pnpm test` 复跑 | af1a558 | 0 | 1159 项 |
| `pnpm build` 复跑 | af1a558 | 0 | |
| `vitest run tests/p35v2-footprint.test.tsx`（apps/web） | 7b37115 | 0 | 8/8 |
| `playwright test tests/e2e/p35v2-footprint.spec.ts --project=chromium`（apps/web，端口 27532） | af1a558 | 0 | 2/2，9.0 s（批复第 2 条：本单新用例只需 Chromium） |
| `pnpm run test:e2e`（apps/web，端口 27532，**四配置全量**）首跑 | 7b37115 | 0 | **155 passed / 0 failed / 0 flaky**，16.1 min；chromium、chromium-software、firefox、webkit 四个项目都运行 |
| `pnpm check` 终跑 | 7b37115 | 0 | 最后一次源码修改之后重跑 |
| `pnpm test` 终跑 | 7b37115 | 0 | 1159 项 |
| `pnpm build` 终跑 | 7b37115 | 0 | |

补充说明：
- 续做前本机 `%LOCALAPPDATA%\ms-playwright` 已被清空（只剩 `.links`）。我按锁定的 Playwright 1.64.1 在终端执行 `pnpm -C …\apps\web exec playwright install firefox webkit`，装上 firefox-1555 与 webkit-2370。chromium 两个项目照配置回落到系统 Chrome。
- 上一轮（PAUSED_QUOTA 时）chromium 失败的 `bundle.spec.ts:295`、`bundle.spec.ts:460`、`exit-gate-3.spec.ts:41`，按批复处理后在四配置全量里全部通过。

**实拍**（Playwright + 生产构建 `vite preview`，深浅两套主题 × 1440×900 与 390×844 × 全国 / 关西 / 关东 / 大阪府，共 16 张，用 E2E 接缝种 5 条乘车，共 43 个点亮区段）：
存放在 `E:\Workteree\SENKIRO-evidence\2026-12-12\p35v2-footprint\{desktop,mobile}-{dark,light}-{japan,kansai,kanto,osaka}.png`，最终版 16 张都打开看过。看到的情况：
- 全国视角只有关西、关东两个收录框（虚线框带地区名），框外暂无底图，留待第二段。
- 关西、大阪府视角能看到点亮的御堂筋线、JR 京都线、阪急神户线、环状线、奈良线。
- 关东视角全为未乘区段，7 都县显示“未收录”。
- 数字：全国 43 / 1411、关西 43 / 908、大阪府 29 / 393、关东 0 / 503。
- 第一轮实拍发现三处问题（手机控件压住面板、关西名字被顶栏遮住、地图文字透过面板），已在 `7b37115` 修正并重拍。

**未测**：第二段（全国底图）；W4-S1 半屏模式下的足迹（W5 接线）；本单新用例在 firefox、webkit、chromium-software 上的运行（`playwright.config.ts` 归 W5，批复第 2 条）。

## 4. Contract Requests

无。第一段的四项请示已由总控批复（见派单末节「第一段请示批复」），并已按批复执行。

## 5. Open-Source & Honesty Self-Check

- [x] 没有提交密钥、token、`.env`、`data/raw/`
- [x] 没有编造车站、票价、时刻：府县归属只来自已有的市区町村代码，查不到就显示“未收录”或计入“未归属”；跳转框标明是近似视野
- [x] E2E 种数据接缝要先显式设置调试全局才会挂出，正常页面没有

## 6. Resume Instructions（第二段）

等总控发第二段续做词（W3-S3 调研 + D4）。届时在本工作树上：按裁定补全国底图与铁道线形（只用于显示，未收录地区显示为灰色），把 `FootprintMapView` 的底图源从两区 pmtiles 扩展到全国；必要时新建数据包，并说明数据管线改动。分层与计数逻辑（`footprint-scopes.ts`）不需要改动。
