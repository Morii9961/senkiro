# Dispatch Report — p4-w0-fleet-research（P4-W0-R1）

- **Status**: `READY_FOR_MERGE`（六款都已写入；缺项见 §2，均在资料文档里写 `null` 或「缺」）
- **Branch**: `feat/p4-w0-fleet-research`
- **Base Commit**: `c21d4c8`
- **Head Commit**: 资料内容止于 `80c23f5`；本报告是其后的最后一次提交
- **Model Used**: Claude Sonnet 5.6

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`
- `git diff --name-only c21d4c8...HEAD`：
  - `docs/dispatch/phase-4/research/fleet-batch-1.md`
  - `docs/dispatch/reports/p4-w0-fleet-research.md`

## 2. Milestones Completed

- [x] M1：E235-1000（`5abf8a1`）
- [x] M2：225 系 100 番台（`a5150e6`）、N700S（`cc796ff`）
- [x] M3：E233-0 / 3000（`6e9d914`）、E259（`e02d29b`）、阪急 9300（`15fda69`）
- 自查订正 4 处说法（`80c23f5`）

| 车型 | 尺寸 | 照片缺口 |
|---|---|---|
| E235-1000 | 缺转向架中心距、轴距、轮径、门高 | 车底逐箱照 |
| 225-100 | 缺门宽、转向架中心距、轴距、轮径 | 车顶俯视、100 番台运转台 |
| N700S | 缺转向架中心距、地板高、门宽、鼻长 | **驾驶室**；正前只有链接级来源；车底全景 |
| E233-0 / 3000 | 缺车体长、普通车门宽、转向架中心距、轴距、轮径 | 车顶俯视、行先屏特写 |
| E259 | 缺转向架中心距、轴距、轮径 | **驾驶室**、车顶俯视、行先屏特写 |
| 阪急 9300 | 缺门宽、轴距、轮径（有转向架中心距） | 车顶俯视、转向架特写、贯通门特写 |

逐车的优先席平面图六款基本都没有取到。

**证据强度**

- 尺寸多数来自日、英文维基（部分转引杂志，原刊未读到）和爱好者站；厂家或运营商一手数值主要是 N700S（日本车辆、JR 东海）。
- N700S 绿色车座距 1160 mm 只见于搜索摘要，文档内标为未核实。
- 标 `[推]` 的是推算或推定（如按定员推排数、N700S 轨距、E235 先头车门距约 3.5 m）。
- 照片以缩略尺寸查看（浏览器内拼图或单张），没有逐张看原图。

**偏离与事故**

- 中途本工作树目录被清空并从 git 中注销（原因不明；本会话的命令记录里没有删除它的操作）。用 `git -C E:/Workteree/SENKIRO/p4-w0-contracts worktree add E:/Workteree/SENKIRO/p4-w0-fleet-research feat/p4-w0-fleet-research` 重建，丢失的未提交 E235 文稿重写。
- 曾在工作树根目录放临时拼图页 `_contact.html`，已删除，未入库。
- `jreast.co.jp` 的 PDF 返回 403、`j-trec` PDF 返回 404，改用其他来源。
- 派单要求照片「Commons 优先」；N700S 车头细节与转向架另用 Impress Watch 报道页，只记链接与观察，未下载。

## 3. Verification Results (Real Runs Only)

- `git diff --check c21d4c8 HEAD` → Exit `0`（订正与报告提交之后再次运行）
- 文档内 Commons 文件页链接存在性检查（Commons API，一次性脚本，仓外）→ Exit `0`，91 个链接，缺失 0。订正提交只改文字，未改链接。
- `git log -1 --format="%(trailers:unfold)"` 每次提交后运行，均只有一行署名。
- 未运行：`pnpm` 的任何安装、类型检查、测试、构建（本单只改文档）。
- 未检查：非 Commons 链接的可达性没有统一复查。

## 4. Contract Requests (if any)

- None。

**给建模与主控的提示（不需要改契约）**

- R2 模板把 4 门长座通勤车写死的部分，做 225、N700S、E259、阪急 9300 前需要先参数化：门数、座椅类型、车长、轨距、空调位置。
- E259 前面的「SERIES E259」字样、各车的公司标记属于商标图形，建模时是否出现由主控定。
- 仓库已有 `feat/p4-s5-preflight-e259` 预制分支（未合入），其中的客室样件可供 E259 参考。

## 5. Open-Source & Honesty Self-Check

- [x] No API keys, tokens, `.env` or `data/raw/` committed
- [x] No fabricated station/fare/schedule facts; unknowns use `null`
- [x] 照片未入库，只记页面网址、作者、许可

## 6. Resume Instructions

不适用。
