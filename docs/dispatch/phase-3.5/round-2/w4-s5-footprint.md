# P3.5-W4-S5 · 全屏足迹大地图与分层完成度

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W4-S5 | 第二轮第 6 条 | Claude Opus 5.5 | `E:\Workteree\SENKIRO\p35v2-footprint` / `feat/p35v2-footprint` |

**来由**　Morii 要求实乘足迹做成全屏大地图，只保留按线路点亮；大地图覆盖日本全境，加跳转到关东、关西的按钮；完成度要分层，比如全国 / 关东 / 东京都。

**分段**　第一段用现有关西、关东数据立即开工；第二段（全国底图）等 W3-S3 调研与裁定 D4。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- 足迹在 `apps/web/src/features/atlas/journey/`（`AtlasJourneyPanel.tsx`、`AtlasJourneyMap.tsx`、`atlas-journey-layers.ts`），嵌在 Journey 页里的小地图，有“按线路点亮 / 按公司点亮 / 市区町村边界”三种模式和“全关西目录”下拉。
- 完成度统计在 Journey 记录页（区段完乘、已知营业里程、实访车站、市区町村），只按关西算。
- 数据只有关西与关东预览；关西有站到市区町村的映射。

**要做的事**
**第一段（立即开工）**
1. 足迹改成全屏大地图（MapLibre），默认全屏（模式参数由 W4-S1 提供，本单先按全屏实现，W5 统一接线）。
2. 只保留按线路点亮，去掉按公司和市区町村模式的界面（数据与代码可保留）。
3. 加地区跳转：全国、关西、关东，以及各都府县。
4. 分层完成度：全国 → 地方（关西、关东）→ 都道府县，有数据的层级显示区段完乘与营业里程；没有数据的层级不显示数字。
5. 核对证据面板改为地图上的浮层。
6. 做完第一段停在检查点回报，等 W3-S3 调研与裁定 D4。

**第二段（等 W3-S3 与 D4）**
7. 按裁定补全国底图与铁道线形（只作显示，未收录地区灰色），必要时新建数据包，并说明数据管线改动。

**ownedPaths**
- `apps/web/src/features/atlas/journey/**`、`apps/web/src/features/journey/WebJourneyViews.tsx`
- 第二段：新建的全国底图数据包（路径在续做词里定）
- 新建 `p35v2-footprint.spec.ts`
- 报告：`docs/dispatch/reports/p35v2-footprint.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 单测：分层完成度的计算（全国、地方、都道府县）、地区跳转的范围。
- E2E：进入全屏足迹、跳转地区、点亮区段、查看证据浮层，四配置通过。
- 实拍：有若干条实乘记录时的全国、关西、关东、大阪府视角，1440×900 与 390×844、深浅各一张，逐张看过。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；全量 E2E 四配置一次。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W4-S5「全屏足迹大地图与分层完成度」，执行模型 Claude Opus 5.5。在 E:\Workteree\SENKIRO\p35v2-footprint 打开独立窗口，分支 feat/p35v2-footprint。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-footprint" feat/p35v2-footprint 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w4-s5-footprint.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-footprint.md，标题及回执标注 P3.5-W4-S5，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 单测写区补充（总控 2026-12-12）

派单原写区漏列了 `apps/web/tests/` 下的单测，补上：本单可改 `apps/web/tests/` 中的 `journey-vehicles/atlas-journey.test.tsx`、`journey-vehicles/journey-flow.test.tsx`。迁移测试时原有行为断言不删，改不了的先报总控。其他单测文件归别的单，需要改先请示。

## 第二段要求（总控 2026-12-12，据 W3-S3 调研与裁定）

W3-S3 已合入（`docs/mvp-revision-data/round-2/national-map.md`、`national-map.json`），Q1–Q5 的裁定见 [w3-s3-national.md](w3-s3-national.md#验收与裁定总控-2026-12-12)。第一段回交后，总控会据此发第二段续做词，要点先写在这里：
1. **新建数据包 `packages/data-japan/`**：全国铁道线形取 N02-25，全国都道府县边界取 N03-2026，都是 CC BY 4.0，产物与界面都要标出典。原始数据放 `SENKIRO_RAW_DIR`，不入库；构建脚本可复现。
2. **体积**：全国产物上限 25 MiB（本包自带测试），按缩放分级简化，尽量压到 15 MiB 左右；只在足迹大地图按需加载，不进 Atlas 首屏。
3. **显示**：全国线形作为灰色底图画在最下面；关西、关东的精细数据（仍是 N02-24）画在上面，点亮只发生在精细数据上。未收录地区灰色显示，点开说明“未收录”。
4. **分层**：全国 → 八地方（北海道、东北、关东、中部含北陆、近畿（关西）、中国、四国、九州·冲绳）→ 都道府县；完成度分母只算关西、关东（D4）。
5. **读取器**：用 N03 包内的 GeoJSON 或 Shapefile，配合现有 zip 读取与纯 TypeScript 解析；`packages/data-pipeline/src/` 下只能新增文件，改现有读取器或加依赖先请示。
6. **第二段写区**：`packages/data-japan/**`（新建）、`packages/data-pipeline/src/` 下新增的读取器文件，以及本单原写区。

## 第一段请示批复（总控 2026-12-12）

1. `exit-gate-3.spec.ts` 第 61–62 行（点“市区町村边界”）：本单可只改这两行，去掉该步骤，其余不动；W4-S4 也在改这个文件，合并冲突由总控解决。
2. `playwright.config.ts` 里其他三个配置只跑 `exit-gate-[123]`：W4 各单新增的 `p35v2-*.spec.ts` 在本单验收只需 Chromium，“四配置全量”指现有全套；把 `p35v2-*` 加进其他三个配置由 W5 统一做。
3. `bundle.spec.ts`：本单可只在引擎分块标记名单里加上新的地图懒加载分块。中日文字体子集覆盖失败是因为新文案用了子集外的字：请运行 `pnpm --filter @senkiro/web run fonts:subset` 重新生成，只提交 `apps/web/src/assets/fonts/**` 的生成结果；合并时若与他单冲突，由总控重新生成。
4. 新建 `apps/web/tests/p35v2-footprint.test.tsx` 批准。测试接缝与 CSS 隐藏重复链接的做法接受，W5 接上 S1 模式参数时改正式做法。
额度重置后继续，按派单完成验收，之后直接用 SendMessage 向总控会话汇报。

## 第二段请示批复（总控 2026-12-12）

执行者请示两处写区外改动，都批，走包边界，不用相对路径直接 import：
1. `apps/web/package.json` 的 dependencies 只加 `"@senkiro/data-japan": "workspace:*"` 一行。
2. `pnpm-lock.yaml` 随 `pnpm install` 更新，diff 只能是新增 `packages/data-japan` importer 和 `apps/web` 对它的 link；出现任何外部新包都先停下请示。改完再跑一次 `pnpm install --frozen-lockfile`，退出码须为 0。与其他单的 lockfile 冲突由总控合并时重新 install 解决。
N02-25 复用 W3-S3 已下载的 zip，N03-2026 的 47 个分县包由 Morii 同意下载，都放在 `SENKIRO_RAW_DIR` 下，不入库。构建脚本和包内出典文件要写明官方地址、版本和完整 SHA-256，脚本里校验哈希。

## 第一段验收：合入（总控 2026-12-12）

检查点 `dcad4ce`（Opus 窗口，7 笔提交只署 Opus）。核对：改动全在写区和第一段批复内，包括 `bundle.spec.ts` 的正向对照（原因是两张地图共用 vendor 分块）、`exit-gate-3.spec.ts` 删去的两行和随之不用的导入，以及重新生成的字体子集。与已合入的 W4-S4 无冲突，`exit-gate-3.spec.ts` 自动合并；S4 的新文案没有造成缺字。合并后根目录 install、check、test（Web 262 条）、build 退出 0；`vite build` 后四配置全量 E2E 首跑 160/160。第二段在同一分支继续。

## N03 下载过慢的备选来源（总控 2026-12-13）

执行者回报：国土数值信息站点只给一条连接，约 30 KB/s，47 个县包要好几个小时；额度暂停时只下完 02、03 两包。足迹图的分层只到都道府县，不需要 N03 的市区町村级细线。总控批准：断点续传实测后，若全部下完预计超过 2 小时，都道府县边界改用国土地理院「地球地図日本」行政界（1:100 万），核对许可后在 SOURCES.md 和包内标明出典，报告写明原因、实测吞吐、地址、版本和 SHA-256。全国铁道线形仍用 N02-25。这一条修订 W3-S3 Q2 的裁定，只适用于本单。

## 第二段验收：合入（总控 2026-12-13）

回交 `d485a18` READY_FOR_MERGE（Opus 窗口，第二段 5 笔提交只署 Opus）。N03 断点续传后约 600 KB/s，全部 47 个分县包下完，没有用到上面的备选来源。核对：改动都在写区和第二段批复内。新包 `packages/data-japan/**`（pmtiles 5,462,976 B，包内单测设 25 MiB 上限），新读取器 `packages/data-pipeline/src/ksj-national-reader.ts`（只新增文件），`apps/web/package.json` 只加 `@senkiro/data-japan` 一行，`pnpm-lock.yaml` +16 行，只有 apps/web 的 link 和新 importer 两处，无外部新包。与集成线无冲突。合入为 `8e7a8a6`。合并后根目录 install、check、test（Web 288 条，data-japan 8 条）、build 退出 0；`vite build` 后四配置全量 E2E 首跑 172 过、2 跳过（13.1 分钟）。

## 第三段批复：关东车站→都道府县（总控 2026-12-13）

关东 7 都县显示“未收录”的原因：关东预览目录 482 个车站的 `municipalityCode` 全为 null，也没有与关西对应的归属表，所以 `FootprintAtlas.tsx` 只给关西传了 `stationPrefecture`。这符合“查不到就不编”，但关东分层完成度因此出不了数字。批准执行者提出的补法：

1. 只补“车站→都道府县”，不补市区町村。数据只用已核哈希的 N03-2026 08–14 分县包，用全精度轮廓做点在多边形判断；离县界 50 m 以内记为歧义、输出 null，界面计入“未归属”并注明数量。
2. 写区：`packages/data-japan/scripts/build-japan.ts`、新文件 `packages/data-japan/src/generated/kanto-station-prefectures.ts`、`packages/data-japan/src/index.ts`、`packages/data-japan/tests/japan-national.test.ts`、`packages/data-japan/package.json`（devDependencies 只加 `"@senkiro/data-kansai": "workspace:*"`）、`pnpm-lock.yaml`（只多 data-japan importer 里这一个 link）、`apps/web/src/features/atlas/journey/FootprintAtlas.tsx`、`footprint-messages.ts`、`apps/web/tests/p35v2-footprint.test.tsx`、`apps/web/tests/e2e/p35v2-footprint.spec.ts` 和报告。
3. 在最新集成线上继续 `feat/p35v2-footprint`。验收：data:build 重跑、根目录 check/test/build、四配置全量 E2E、关东实拍（全国 / 关东 / 东京都 / 神奈川县，深浅 × 桌面 / 窄屏）；报告写明歧义站数和样例站（新宿 13、横浜 14、大宮 11、千葉 12）。

## 第三段验收：合入（总控 2026-12-13）

回交 `2c05558` READY_FOR_MERGE（Opus 窗口，第三段 2 笔提交只署 Opus）。关东预览目录 482 站中 478 站有都县归属（埼玉 11、千叶 6、东京 432、神奈川 29），县界 50 m 内的歧义站 0 个；熱海 ×2、函南、三島在静冈，输出 null，相关 3 个区段只计入地方合计。样例站：新宿 13、横浜 14、大宮 11；目录里没有“千葉”站，改用浦安、市川真间（12），接受。核对：11 个文件都在第三段批复内，`pnpm-lock.yaml` 只多 data-japan importer 里 `link:../data-kansai` 3 行。合入为 `8384902`。合并后根目录 install、check、test（Web 304 条，data-japan 11 条）、build 退出 0；`vite build` 后四配置全量 E2E 首跑 192 过、2 败、2 跳过。两个失败都不归本单：Firefox `exit-gate-1.spec.ts:166` 是关闭浏览器上下文时的协议错误，定点重复 5 次全过；WebKit `exit-gate-3.spec.ts:92` 的 ResizeObserver 错误经 A/B 确认由 W4-S1 引入（见 `w4-s1-layout.md`「R1 退回」）。
