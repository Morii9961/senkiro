# Dispatch Report — P3.5-W3-S2 · 各公司真实乘车券版式调研

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35v2-ticket-research`
- **Base Commit**: `5094a31` (`integration/phase-3.5` 开工时 HEAD)
- **Head Commit**: `b364eaf` (调研文档提交 `docs(p35v2): add P3.5-W3-S2 real ticket layout research`)。本报告提交后，分支 HEAD 为报告提交，完整 SHA 见回执。
- **Model Used**: `Claude Haiku 5.5`（与派单一致，无偏差）

## 0. 开工基线与派单偏差

- 工作树 `E:\Workteree\SENKIRO\p35v2-ticket-research` 已存在，分支 `feat/p35v2-ticket-research`，开工时 HEAD `5094a31`，工作树干净。
- 派单写集成线为 `a43f756`（即 `main@a489c20` 的代码）。实际集成线 HEAD 为 `5094a31`，在 `a489c20` 之上只增加了文档提交。`a489c20..5094a31` 之间没有代码改动，因此基线代码与派单一致，只是 SHA 标注不同。此项不阻塞，仅作记录。
- 派单中的 `docs/mvp-revision-data/round-2/` 目录原不存在，已在 ownedPaths 内新建。

## 1. 总控需要裁定的问题（含推荐做法）

1. **纪念票“真实版式”能做到什么程度？**
   - 推荐：只对已开原页核实尺寸与字段的运营方（JR 西日本、京阪、阪神、Osaka Metro）做近似版式；其余运营方（阪急、近铁、南海、京都市营、东京 Metro、都营、东急、京王、小田急、关东私铁）在尺寸与底纹未核实前，一律退回“通用原创样式”并标注“版式为原创”。
   - 理由：本轮大多数运营方的尺寸、底纹、颜色均未找到一手资料，凭印象仿制会引入错误事实。
   - 风险：多数公司仍是通用样式，与 Morii 的“各家真实版式”要求有差距。
2. **是否补查 JR 东日本、小田急、东京 Metro 的一手规则？**
   - 推荐：请 Morii 人工下载上述规则 PDF 或页面，放入项目外的证据目录，由下一轮调研读取。
   - 理由：本轮 JR 东日本规则页返回 HTTP 403，小田急规则 PDF 超过 10 MB 抓取上限，自动抓取无法完成。
   - 风险：需要 Morii 手动操作；在补查前，东日本与小田急的版式只能保持“未找到”。
3. **D2 防伪要素如何处理？**
   - 推荐：按 `docs/mvp-revision-data/round-2/real-tickets.md` 第 6 节执行：不画条码、二维码、磁条；券番用虚构编号并保留“SAMPLE”水印；不用官方商标图形，公司名只用文字。
   - 理由：与派单 D2 的裁定一致。
   - 风险：纪念票的“真实感”会降低，但这是 D2 已裁定的边界。
4. **2027 年 QR 改版要不要反映在纪念票上？**
   - 推荐：纪念票只做磁气券时代的版式，不做 2027 年之后的新 QR 版，避免与实际发行混淆。
   - 理由：E3–E6 显示东日本、京成、京滨急行、东武、北总等七家将于 2027 年春改 QR，但新券的版式细节未核实。
   - 风险：若 Morii 希望体现新版，需要另开一单，并且需要先取得新版的一手版式。
5. **“按线路自动匹配公司样式”的范围？**
   - 推荐：只对有证据的运营方启用自动匹配；连络券、直通区段、关东预览区统一退回通用样式，并在纪念票上标注。
   - 理由：连络券和直通区段的版式在本轮全部未找到。
   - 风险：跨公司的乘车记录看起来会比较单调，这是有意为之的保守处理。

## 2. Owned Paths Check

- 本次修改严格落在 ownedPaths 内：`YES`
- `git diff --name-only 5094a31...HEAD`（报告提交前）：
  - `docs/mvp-revision-data/round-2/real-tickets.md`
- 报告提交后，本报告 `docs/dispatch/reports/p35v2-ticket-research.md` 也在 ownedPaths 内。
- 没有修改任何代码，没有改动 `packages/`、`apps/`、根 `package.json` 或锁文件。

## 3. Milestones Completed

- [x] M1：开工基线核对、`pnpm install --frozen-lockfile`
- [x] M2：读完派单、README、Morii 原话、HANDOFF_PROTOCOL，核对现有第一轮 `tickets.md`
- [x] M3：逐家调研与证据索引，写入 `docs/mvp-revision-data/round-2/real-tickets.md`，未找到项逐条写明找过的地方
- [x] M4：`pnpm check` 首跑与复跑，以及强制 typecheck
- [x] M5：写本报告，提交并核对 trailers
- [ ] 未做：派单中“涉及界面的改动要在 PowerShell 里实拍”。本单只改文档，没有界面改动，不适用。

## 4. Verification Results (Real Runs Only)

命令及退出码如下。首跑与复跑分开记录。

| 步骤 | 命令 | 退出码 | 摘要 |
| --- | --- | --- | --- |
| 环境 | `node -v`、`pnpm -v` | — | `v24.15.0`、`10.33.0` |
| 安装 | `pnpm install --frozen-lockfile` | `0` | 锁文件未变，安装 207 个包 |
| 首跑 | `pnpm check` | `0` | biome 检查 639 个文件无问题；turbo typecheck 14 个任务全部成功，但全部为**缓存命中**（`FULL TURBO`，回放的是共享缓存里其他工作树的日志） |
| 复跑 | `pnpm check` | `0` | 14 个任务全部成功，同样为缓存命中（240 ms） |
| 强制 | `pnpm exec turbo run typecheck --force` | `0` | 14 个任务全部真实执行（0 cached），耗时 11.2 s，全部通过 |
| 署名 | `git log -1 --format=%(trailers)` | — | `Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>` |

- 首跑的 `pnpm check` 因为共享缓存，没有真正执行 typecheck。因此补跑了强制 typecheck，以提供真实执行的证据。
- 派单要求“不放宽超时和断言”。本次没有修改任何超时或断言。

**未跑的检查**
- 没有跑单测与 E2E：派单写明“只写文档，不需要跑测试和 E2E”。
- 没有 PowerShell 实拍：本单无界面改动。
- 没有目视核对参考图：本轮没有可直接看图的途径，参考图仅列链接，见调研文档第 7 节。

## 5. Contract Requests (if any)

- None。没有需要升级的契约，也没有根依赖变动。

## 6. Open-Source & Honesty Self-Check

- [x] 没有 API 密钥、token、`.env` 或 `data/raw/` 被提交
- [x] 没有补造车站、票价、时刻表事实；未找到的项全部写“未找到”，并列出找过的地方
- [x] 本单只写文档，没有引入任何可用于仿造有效票的内容
- [x] 所有参考图只列链接，未下载、未入库、未描摹；授权沿用第一轮结论，本轮新增来源按“仅参考”处理
- [x] 两份规则原文读取失败（JR 东日本页 403、小田急 PDF 超限）已如实记录，没有用记忆补写

## 7. 已测与未测

- **已测**：依赖安装；`pnpm check`（首跑与复跑，均退出 0）；强制 typecheck（退出 0，14 个任务真实执行）；提交的署名行。
- **未测**：单测、E2E、界面实拍、参考图目视核对，以及 JR 东日本、小田急、东京 Metro 的一手规则核对。

## 8. Resume Instructions

不适用（状态为 `READY_FOR_MERGE`）。
