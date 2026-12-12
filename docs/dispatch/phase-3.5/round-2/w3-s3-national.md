# P3.5-W3-S3 · 全国铁道底图与分层区域数据调研

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W3-S3 | 第二轮第 6 条 | Claude Haiku 5.5 | `E:\Workteree\SENKIRO\p35v2-national-research` / `feat/p35v2-national-research` |

**来由**　Morii 要求足迹改成日本全境大地图，可跳关东、关西，完成度分全国、地方、都道府县等层级。现有数据只覆盖关西与关东预览。本单查清全国底图和行政区的数据来源、授权和体积，供 W4-S5 第二段实现，并给出 D4 的推荐。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- 关西线网来自国土数值情报 N02 与各社资料，管线在 `packages/data-pipeline`，原始数据放在 `SENKIRO_RAW_DIR` 指向的本地目录，产物是 PMTiles。
- 关西有站到市区町村的映射（`packages/data-kansai/src/municipalities/`，N03 与统计局资料）；关东为预览数据。

**要做的事**
1. 全国铁道线形的来源：国土数值情报 N02 全国版、OpenStreetMap 等，比较覆盖、精度、更新时间、授权条款（能否商用、署名要求）。
2. 行政区：N03 全国版或其他来源的都道府县、市区町村边界，以及八地方区分等上层划分的权威定义。
3. 估算全国线形和边界做成 PMTiles 后的体积，以及按缩放分级的做法。
4. 分层完成度怎么定义：全国 → 地方 → 都道府县 → 市区町村，各层的分母从哪来；关东预览数据缺哪些字段，能否计入完成度。
5. 第一节写明对 D4 的推荐，以及第二段实现需要的数据管线改动清单。

**ownedPaths**
- 调研产出：`docs/mvp-revision-data/round-2/national-map.md`（可附同名 `.json` 数据表）
- 报告：`docs/dispatch/reports/p35v2-national-research.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 每条事实附来源链接、页码或定位、访问日期；没有找到的写明“未找到”和找过的地方，不用推测补空。
- 报告第一节给出总控需要裁定的问题和推荐做法，每个推荐写明理由和风险。
- 只写文档，不改任何代码；`pnpm check` 退出 0 即可，不需要跑测试和 E2E。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W3-S3「全国铁道底图与分层区域数据调研」，执行模型 Claude Haiku 5.5。在 E:\Workteree\SENKIRO\p35v2-national-research 打开独立窗口，分支 feat/p35v2-national-research。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-national-research" feat/p35v2-national-research 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w3-s3-national.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-national-research.md，标题及回执标注 P3.5-W3-S3，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
