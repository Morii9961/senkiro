# Dispatch Report — P3.5-W1-S5 · 车型识别与实拍图鉴（mvpr-vehicles）

- **Status**: `PAUSED_QUOTA`（Morii 2026-12-06 决定由 Gemini 4 Neon 接手，非额度耗尽）
- **Branch**: `feat/mvpr-vehicles`
- **Base Commit**: `a471ffe7352ff64664e348b0a02742cd4fa27baf`（W1 放行提交，署名改写前为 `626cc85`，两者文件树相同）
- **Last green commit**: `849fc8916846547a8c827d28e4a49ed715a85c7d`（S0 和 S3 的数据与车头部分）
- **Head Commit**: 本报告的提交，只改本文件
- **Model Used**: Claude Opus 5.5（至 849fc89）→ 接手：Gemini 4 Neon

## 0. 交接要点（接手者先读）

1. **历史已按署名改写。** 集成线 `4540739`、`fa5d5fc` 按实际贡献改写了提交署名，本分支随之改写：`626cc85→a471ffe`、`db77b79→256adde`，文件树逐一相同（`256adde^{tree}` = `db77b79^{tree}` = `1a44c4ae…`）。以现分支为准，不要合回旧 SHA。
2. **署名规则已变更。** 以集成树 `docs/dispatch/HANDOFF_PROTOCOL.md` §2 第 5 条为准：不再统一加署 `gemini-code-assist[bot]`，只列对本次提交有实质贡献的共同作者，每人一行，身份须经核实，不猜填。`849fc89` 原带旧的 Gemini 行，已在本地修正（文件树不变，`b5fee258…`），未推送。
3. **执行窗口由 Claude Opus 5.5 改为 Gemini 4 Neon** 是 Morii 的决定。派单表仍写 Claude Opus 5.5，派单在本单写区之外，由总控更新。

## 1. Owned Paths Check

- `git diff --name-only a471ffe...HEAD` 全部在 ownedPaths 内：`YES`
  - `apps/web/tests/mvpr-vehicles/capture.mjs`
  - `apps/web/tests/mvpr-vehicles/contact-sheet.ps1`
  - `docs/dispatch/reports/mvpr-vehicles.md`
  - `packages/rolling-stock/src/builders/faces.ts`
  - `packages/rolling-stock/src/builders/index.ts`
  - `packages/rolling-stock/src/catalog-entry.ts`
  - `packages/rolling-stock/src/catalog.ts`
  - `packages/rolling-stock/src/identification.ts`
  - `packages/rolling-stock/src/media.ts`
  - `packages/rolling-stock/src/service-candidates.ts`
- 未改根配置、`pnpm-lock.yaml` 和他人写区。仓库内无截图入库，截图全部在已忽略的 `apps/web/playwright-report/mvpr-vehicles/`。

## 2. Milestones

| 步骤 | 状态 | 内容与证据 |
| --- | --- | --- |
| 开工核对 | 完成 | 路径、分支、干净状态。离线冻结安装退出 0，零下载。 |
| S0 基线 | 完成 | `capture.mjs --tag s0-before` 拍了 24 张页面图和 12 张模型舞台图。基线问题：首页只有色条没有模型；223 与 225 模型几乎相同（均为 1212 面）；详情的 3D 在面板首屏以下。交互流程项在旧版因缺少 `data-vehicle-back` 中断，属预期。 |
| S0 判别表 | 完成（数据） | `src/identification.ts`：六系各 6 行（头型、驾驶窗、灯、色带、门窗、比例），每行标注 `modeled / approximate / not-modeled` 和依据（照片 ID 或来源 ID）。另有 `JR_223_225_CONTRAST` 三组对比和 `silhouette`（供无 WebGL 剪影用）。六张 Commons 照片都已逐张目视。 |
| S2 许可数据 | 完成（数据） | `src/media.ts`：W0-S2 六条 `VEH-*-01`，记录作者、许可（CC BY-SA 4.0 / CC BY 2.0）、署名原文、拍摄与上传日、匹配番台与涂装、图注、替代文字、「未裁切未调色」说明。显示用 Commons 960px 缩放版，原图不入库。 |
| 跨单交付 | 完成（数据） | `src/service-candidates.ts`：关空快速、纪州路快速 → 223 和 225；HARUKA → 281，271 只作为外部候选（series ID 为 null）；机场支线普通和直通快速候选为空，并标明证据缺失（A-U01）。`resolveVehicleChoices()` 把服务候选和手动检索分开返回，检索结果标 `manual-search`，`inServiceCandidates` 只在规则列出时为 true，因此 281 不会混进关空快速（A-X05）。 |
| S3 车头 | 部分完成 | `builders/faces.ts`：223 是浅灰平直前脸、三片窗、窗下两对横排圆灯，蓝褐线横贯前脸；225 是深灰面罩向中部下收、下部前凸、斜三角灯罩和银色角柱，色线只在前凸处；8000 是红色上缘、黑色窗罩、前下角方形灯（鸽标不复制），涂装改为红上黄下。281 改为深蓝顶盖、中央白色贯通门、分体深蓝裙板，并删除照片里没有的金线。 |
| S1 首页预览 | 未开始 | 见 §6。 |
| S2 详情 UI | 未开始 | 数据已就绪，UI 未接。 |
| S4 交互回归 | 未开始 | 见 §6。 |
| S5 逐图交接 | 未开始 | 工装已就绪。 |

**WIP 渲染观察**（`--tag wip-handoff`，1440×900 浅色）：223 与 225 的前脸已不同，但展示机位离车头太远，在缩略图尺寸下差异仍偏弱；8000 红上黄下已正确；281 的车顶空调罩被渲染成深蓝（原因：`livery.roof` 改成了深蓝，`addRoofEquipment` 使用 roof 材质）；80000 与 N700S 尚未改动。

## 3. Verification Results (Real Runs Only)

在 `849fc89` 文件树上运行：

- `pnpm install --offline --frozen-lockfile` → 退出 0（Lockfile up to date，零下载）
- `pnpm --filter @senkiro/rolling-stock check` → 首次退出 1（5 个文件格式问题）；执行 `biome check --write src` 后重跑退出 0
- `pnpm --filter @senkiro/rolling-stock typecheck` → 退出 0
- `pnpm --filter @senkiro/rolling-stock test` → 退出 0，4 个文件 11 项通过
- `pnpm --filter @senkiro/rolling-stock build` → 退出 0
- `pnpm exec biome check --error-on-warnings apps/web/tests/mvpr-vehicles` → `--write` 后退出 0
- `apps/web`：`pnpm exec vitest run tests/journey-vehicles` → 退出 0，3 个文件 14 项通过；`pnpm typecheck` → 退出 0
- `pnpm --filter @senkiro/web build` → 退出 0
- `node apps/web/tests/mvpr-vehicles/capture.mjs --tag s0-before` → 拍完 24 张后在交互流程项退出 1（旧版没有返回钩子，属预期）；`--only d-detail` 重跑退出 0
- `node apps/web/tests/mvpr-vehicles/capture.mjs --tag wip-handoff --only d-detail` → 退出 0

**未运行**：全仓 `pnpm check / build / test`、`pnpm --filter @senkiro/web test:e2e`、新数据模块的单元测试（尚未编写）、SwiftShader 组、窄屏交互、深浅成对的完整 S5 矩阵。

## 4. Contract Requests

- 暂无共享契约变更。
- 跨区说明（交 Exit / W2）：`apps/web/src/features/journey/WebJourneyViews.tsx` 不属本单，目前只向 `VehicleGallery` 传 `stageComponent`。计划给 `VehicleGallery` 增加可选的 `previewComponent`，缺省时由图鉴懒加载 `@senkiro/rolling-stock` 的预览组件，因此无需改他人文件。深链沿用 `/vehicles?vehicle=<series id>`。
- 交 W1-S3：从 `@senkiro/rolling-stock/catalog` 导入 `resolveVehicleChoices`、`SERVICE_CANDIDATE_RULES`、`searchRollingStock`。只共享现有车型目录 ID。现有 HARUKA 服务 ID 只覆盖京都—新大阪（A-X04），机场段服务 ID 为 null，由 W1-S2 落地。
- 反例：`resolveVehicleChoices({ serviceKey: 'jr-west:kanku-rapid', query: '281' })` 的 `candidates` 只有 223 和 225；281 只出现在 `searchResults` 中，且 `inServiceCandidates: false`。`serviceKey: 'jr-west:airport-local'` 的 `candidates` 为空，`evidenceGap` 非空。

## 5. Open-Source & Honesty Self-Check

- [x] 未提交密钥、`.env` 或 raw 数据；照片不入库，只链接 Commons
- [x] 未编造事实：未核实的门数和尺寸在判别表中标为 `approximate`，目录中的 null 保持不变
- [x] 不复制商标：京阪鸽标、近铁鸟标标为 `not-modeled`
- [x] 无合成票样

## 6. Resume Instructions（给 Gemini 4 Neon）

按顺序做，每步绿灯后提交一次：

1. **核对现场**：`git status --short` 应为空，HEAD 为本报告提交，其父提交为 `849fc89`；运行 `pnpm install --offline --frozen-lockfile`。
2. **S3 收尾**（`packages/rolling-stock/src/builders/**`、`catalog.ts`）：
   - 281 的 `livery.roof` 改回灰色，顶盖继续使用 `accentPrimary`，使空调罩不再是深蓝；
   - 为详情与预览加一个偏车头的斜前方机位（例如新增 `front` 预设），使 223/225 的前脸在缩略图尺寸下可辨；
   - 80000 的前灯改为细长灯条；N700S 可保持现状。
   - 在 `packages/rolling-stock/tests/` 补测试：223 与 225 构建结果的网格名集合不同（`Face223_*` 对比 `Face225_*`）；六系都有判别表且六行齐全；`media` 六条的许可字段齐全；服务候选边界按 §4 反例断言。
3. **S1 首页轻量预览**（`packages/rolling-stock/src/**`、`apps/web/src/features/vehicles/**`）：
   - 预览渲染器：模块级共用一个离屏 `WebGLRenderer`，按队列把每系渲染成图片（data URL 或 Blob URL）并按 `系列|主题|尺寸` 缓存；队列空闲后 `dispose()` 加 `forceContextLoss()` 释放；用 `IntersectionObserver` 只渲染接近视口的卡片；暴露存活上下文数等统计，供离屏释放的验证使用；
   - 无 WebGL 时显示按 `silhouette` 区分的静态剪影 SVG，卡片仍可点击；
   - `RollingStockStage` 的缺省 GLB 缓存改为模块级单例，让详情反复进出时缓存仍在；
   - 卡片加 `data-series-preview`，标题与模型一一对应。
4. **S2 详情 UI**：实拍图 `figure[data-vehicle-photo]` 配 `[data-photo-attribution]`（作者、平台、许可链接、文件页链接、匹配番台、修改说明），图注区分「3D 示意模型」和「实拍照片」；判别表；上一系/下一系按钮（`data-series-prev` / `data-series-next`）；返回按钮（`data-vehicle-back`）；返回后焦点回到原卡片并恢复滚动位置；打开详情时滚到详情顶部。三语文案写进 `vehicles-messages.ts`。
5. **图鉴检索**：搜索框加服务筛选，分别显示「服务候选 · 依据编号」和「手动检索 · 不在该服务候选内」，候选为空时显示证据缺失。浏览、预览和检索都不调用 `onAssignVehicle`；只有在详情里选定具体乘车记录并确认，才写入实乘。
6. **S4**：Web 测试放在 `apps/web/tests/mvpr-vehicles/*.test.tsx`（vitest 收录 `tests/**/*.test.{ts,tsx}`），覆盖：浏览不写实乘、焦点返回、署名渲染、无 WebGL 回退、窄屏不横溢。然后跑 `pnpm --filter @senkiro/rolling-stock check/typecheck/test/build`、`apps/web` 的 check、typecheck、test、build，以及全仓 `pnpm check && pnpm build && pnpm test` 和 `pnpm --filter @senkiro/web test:e2e`（端口冲突时设 `SENKIRO_E2E_PORT`）。
7. **S5**：先 `pnpm --filter @senkiro/web build`，再 `node apps/web/tests/mvpr-vehicles/capture.mjs --tag after`。矩阵为 1440×900 首页加六系详情、390×844 首页加 225 详情加无 WebGL 回退，均深浅成对；另含交互流程。用 `contact-sheet.ps1`（`-Out` 必须写绝对路径）拼图，逐张对照 `s0-before` 和原图 16；有问题的保留原图，同机位复拍，并核对 `checks.json` 的横溢、canvas 数、焦点和控制台错误。
8. **报告**：写清每张截图的观察、已测与未测，状态改为 `READY_FOR_MERGE`，回执带完整 HEAD、命令和退出码。合并与推送由总控负责。

## 7. Gemini 4 Neon 接手启动词

```text
你接手 SENKIRO Phase 3.5 的 P3.5-W1-S5「让六种车在图鉴首页就能辨认」。上一任是 Claude Opus 5.5，按 Morii 的决定由你接续。请用简体中文。工作树 E:\Workteree\SENKIRO\mvpr-vehicles，分支 feat/mvpr-vehicles，集成目标 integration/phase-3.5。
先核对路径、分支、HEAD 与干净状态：HEAD 应为交接报告的提交，其父提交为 849fc8916846547a8c827d28e4a49ed715a85c7d。然后运行 pnpm install --offline --frozen-lockfile。分支起点是 a471ffe（署名改写前为 626cc85，文件树相同），以现分支为准，不合回旧 SHA。
先读本树的 docs/dispatch/reports/mvpr-vehicles.md 全文，§0 与 §6 是你的任务清单。再读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下的 docs/dispatch/phase-3.5/p3.5-w1-s5-vehicles.md（ownedPaths、S0–S5、验收机位）、同目录 README.md、docs/dispatch/mvp-revision/{original.md,sources.md}、docs/dispatch/HANDOFF_PROTOCOL.md，以及本树的 docs/mvp-revision-data/references/vehicles.md 和 docs/mvp-revision-data/facts/airport.md。16 张原图在 E:\Workteree\SENKIRO-evidence\2026-12-04\originals，以图 16 为基线。复杂页面截图依 docs/dispatch/phase-1/p1-s3-sol-round3-guide.md 与 docs/dispatch/phase-2/p2-w2-exit-gate-brief.md。
已完成：六系判别表（identification.ts）、六张许可实拍数据（media.ts）、关西机场服务候选与手动检索（service-candidates.ts）、223/225/8000/281 的车头建模、生产构建截图工装（apps/web/tests/mvpr-vehicles/capture.mjs，基线为 s0-before）。
要做：S3 收尾（281 车顶色、偏车头机位、80000 灯条、补包内测试）；S1 首页轻量预览（共用一个离屏渲染器预渲染缩略图，空闲后释放上下文，无 WebGL 时显示静态剪影，GLB 缓存改为模块级单例）；S2 详情（实拍、出处与署名，区分模型图与实拍图，判别表，上一系/下一系，返回后焦点回原卡片）；图鉴检索要分清服务候选与主动搜索；S4 测试与全仓检查；S5 按派单在 PowerShell 逐机位实拍 1440×900 与 390×844，深浅成对，逐张打开观察，有问题保留原图、同机位复拍。
边界：只改 ownedPaths（packages/rolling-stock/**、apps/web/src/features/vehicles/**、apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx、apps/web/tests/mvpr-vehicles/**、docs/dispatch/reports/mvpr-vehicles.md）。不改根 package.json、lockfile 和他人写区；跨区需求写进报告的 Contract Requests 交总控。不编造铁路事实，未知的写 null；不复制运营商标识；照片只链接 Commons，并完整署名。浏览全图鉴不写实乘，只有关联到具体乘车记录并确认后才写入。截图只放在已忽略的 apps/web/playwright-report/mvpr-vehicles/。
署名：按集成树 HANDOFF_PROTOCOL.md §2 第 5 条，只列对本次提交有实质贡献的共同作者，每人一行，用你自己经核实的身份；无法确认就在报告里说明，不猜填，也不要再加 gemini-code-assist[bot] 的固定行。提交前核对实际差异，提交后检查实际记录。
每完成一步并且绿灯后提交一次。五小时额度近 95% 时停在干净的提交点，写 PAUSED_QUOTA 和恢复指令。完成后更新 docs/dispatch/reports/mvpr-vehicles.md，在标题和回执中标注 P3.5-W1-S5，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```
