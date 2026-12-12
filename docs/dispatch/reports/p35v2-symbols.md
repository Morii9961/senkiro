# Dispatch Report — P3.5-W3-S1（官方线路记号与站号规格、授权调研）

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35v2-symbols`
- **Base Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（集成线 `integration/phase-3.5` 开工时 HEAD；派单写的 `a43f756` 是其祖先，之后只有 `docs/` 提交）
- **Head Commit**: `d3ffab3149853ef19dfb913118d89cd7d712b6a4`（调研文档与 JSON 提交；本报告所在提交为其后一笔）
- **Model Used**: `claude-haiku-5-5`（Claude Haiku 5.5），与派单一致

## 1. 总控需裁定的问题与推荐做法

以下事项需总控在合入前或 W4-S2 第二段开工前决定。D1–D5 已于 2026-12-12 定案，这里只说执行中新出现的问题。

**Q1 线路色号与形状：官方文字规定未取得。**
- 事实：JR 西日本路线图页与站号路网图 PDF 都是图片或压缩流，文字提取失败；京阪、近铁页面文字中无色号；所有读到的页面都没有形状规定。
- 推荐：第二段只对本单已核字母的线路做记号替换（见 `docs/mvp-revision-data/round-2/line-symbols.md` 第 3.1 节）；其余仍用文字。色号由 Morii 在浏览器打开 `https://www.westjr.co.jp/global/en/howto/howtosign/ubn.pdf` 与 `https://www.westjr.co.jp/global/en/timetable/pdf/ubn_en.pdf` 截图，或总控另派一个能看图的窗口取色。
- 理由：字母已有原文依据，颜色没有，只换字母对用户不会造成误导；颜色若按数据包的 `color` 直接用，可能与官方不符。
- 风险：若第二段不等色号就上色，地图上会出现「字母对、颜色不对」的记号。

**Q2 东京 Metro 商标规约：全文未读到。**
- 事实：规约 PDF `https://www.tokyometro.jp/support/trademark/pdf/kiyaku.pdf` 与索引页两次均返回 HTTP 403（2026-12-12）。未重试、未换址、未访问其他链接。
- 推荐：Morii 在浏览器打开这两页，把规约原文或要点发给总控，再由总控决定是否用东京 Metro 图形。取得前，东京 Metro 一律用文字（与第一轮台账一致）。
- 风险：不读全文就用图形，可能超出许可的范围。

**Q3 其他外部标志的授权：沿用第一轮结论，本单未重核。**
- 推荐：W4-S2 第二段对所有运营商标志仍用文字；线路记号只在授权结论为「仅参考、署名待批复」或更宽的情况下，才由总控逐家确认后启用。本单未发现任何运营商明确允许使用图形。

**Q4 数据层的两处疑点（只报告，不改代码）。**
- 关西 `kintetsu-kyoto` 与 `kintetsu-kashihara` 的 `stationCodePrefix` 同为 `B`。**已更正：** 近铁官方驿站页 `index.html?route=b`（2026-12-12 逐字）的区段标题为「B.京都線・橿原線」，即官方实际编号，数据无误。
- 关东预览 `toei-asakusa` 的字母 `A`。**未能证实：** 都营官方站页读取返回空正文（JS 渲染）；第三方站与 OSM 一致（A、A01 西馬込），但非官方来源。维持「第三方一致、官方未核」，不据此改数据。
- 推荐：W4-S2 映射时以 JSON 的 `official.letterStatus` 与 manifest 的 `verified` 为准，未核的回退为文字，不在数据层改。

## 补查：官方素材下载清单（2026-12-12）

- 产出：`docs/mvp-revision-data/round-2/official-assets-manifest.json`，18 家运营商、103 条线路，只记网址。
- 逐字核实的文件：Commons `Osaka_Metro_Midosuji_line_symbol.svg`（SVG，224×224，268 bytes；来源 Own work，作者 TilmannR，许可证区块未逐字核，摘要称公有领域）。
- 有线路图标文件页或官方页原文的线路：仅 3 条（御堂筋线，近铁 B 线两条）。其余为「未找到」或「文件名由检索得到、未打开」。
- JR 西日本的线路记号与站号徽标在同一 PDF（`ubn.pdf`）中，未拆出独立 SVG。
- 都营官方站页读取失败（空正文），都营站号未能由官方证实。
- 东京 Metro 与都营的 PDF 只在第一轮台账中记载，本单未能读取。

**Q5 站号：大部分站点无站号，本单不做推测补全。**
- 关西 `stationCode` 878 个字段中 835 个为 null；关东预览 482 个中 318 个为 null。数据里无序号字段，推不出来。
- 推荐：W4-S2 对 null 站号不显示站号徽标，只显示站名（与派单「没有的信息不显示」一致）。

## 2. Owned Paths Check

- 改动只在 `ownedPaths` 之内：`YES`
- `git diff --name-only 5094a31...HEAD`（调研提交）：
  - `docs/mvp-revision-data/round-2/line-symbols.md`
  - `docs/mvp-revision-data/round-2/line-symbols.json`
- 本报告文件：`docs/dispatch/reports/p35v2-symbols.md`（同样在 ownedPaths 内）
- 未改代码、未改依赖、未改 `pnpm-lock.yaml`。`pnpm install --frozen-lockfile` 未更新锁文件（见第 3 节）。

## 3. Milestones Completed

- [x] M1：开工核对与挂载。路径、分支、HEAD（`5094a31`）、干净状态已核，记录基线；目录已存在，未重新挂出。
- [x] M2：盘点与官方核对。数据中 23 家运营商（有线路的 18 家）、103 条线路（关西 63、关东预览 40）；官方字母与站号范围已核（见 `line-symbols.md` 第 3、4 节）；东京 Metro 条款与 JR 西日本 PDF 读取失败，已记录。
- [x] M3：文档与 JSON 提交（`d3ffab3`），本报告提交。

## 4. Verification Results (Real Runs Only)

命令首跑与复跑分开记录。`pnpm check` 两次都由 turbo 缓存回放（`14 cached, 14 total`，`FULL TURBO`），缓存的任务日志路径指向其他工作树（`E:\Workteree\SENKIRO\p35v2-ticket-research`），这是缓存回放的结果，不代表本工作树重新跑了 typecheck。`biome check` 是 `check` 脚本的第一步，`&&` 链能进入 turbo 即说明 biome 通过。

**`pnpm install --frozen-lockfile`**
- 首跑：输出末尾为 `Done in 5.6s`。该次的退出码记录为 `EXIT=0`，但那是管道中 `tail` 的退出码，不是 pnpm 的，因此视为未准确记录。
- 复跑：`PNPM_INSTALL_EXIT=0`，输出 `Already up to date`，`Done in 436ms`。这是 pnpm 自身的退出码。日志：`C:/Users/Morii/AppData/Local/Temp/install-rerun.log`。

**`pnpm check`**
- 首跑（编辑前）：`CHECK_FIRST_EXIT=0`，`Tasks: 14 successful, 14 total`，`Cached: 14 cached`，`Time: 302ms`。日志：`C:/Users/Morii/AppData/Local/Temp/check-first.log`。
- 复跑（文档与 JSON 提交后）：`CHECK_RERUN_EXIT=0`，`Tasks: 14 successful, 14 total`，`Cached: 14 cached`，`Time: 70ms`。日志：`C:/Users/Morii/AppData/Local/Temp/claude/s/596429697336/scratchpad/check-rerun.log`。

**JSON 生成**
- 从数据源生成 `line-symbols.json`：`GEN_EXIT=0`（重跑修正了 kanto 解析范围后），`lines: 103 operators: 18`。
- 运营商与线路计数校验：`operators with lines: 18`，无线路的 4 家为 mir、tokyo-monorail、twr、yurikamome。

**未跑的检查**
- 测试、E2E：派单明确不需要。
- 界面实拍：本单不改界面，无需实拍。

## 5. Contract Requests (if any)

- None。本单未改契约、未改根依赖、未改共享包。

## 6. Open-Source & Honesty Self-Check

- [x] 无 API key、token、`.env` 或 `data/raw/` 被提交。
- [x] 没有补造站号、色号或授权结论。读不到的写「未找到」，并列出找过的地方（见 `line-symbols.md` 第 6 节）。
- [x] 东京 Metro 规约全文未读到，已明确写为未知，未用第一轮结论代替全文。
- [x] 官方原图文件未下载；东京 Metro 商标页未下载任何文件。
- [x] 所有事实附来源链接、定位与访问日期。来源仅为检索摘要的，已标注「未打开原文」。

## 7. Resume Instructions

不适用（本单为 `READY_FOR_MERGE`，无 `PAUSED_QUOTA`）。
