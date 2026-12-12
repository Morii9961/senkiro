# P3.5-W4-S4 · 乘车录入重做交接报告

- **Status** · `READY_FOR_MERGE`
- **Model Used** · Codex GPT-6
- **Branch** · `feat/p35v2-entry`
- **Worktree** · `E:\Workteree\SENKIRO\p35v2-entry`
- **集成目标** · `integration/phase-3.5`
- **Base Commit** · `5094a31345b80da6f20d49b4f75fd256abc85523`
- **Head Commit** · 最近的应用代码提交 `e007bdc75902ad5d592b17e5d9fe952748d58796`。包含本报告的完整 HEAD 见回执。

## 1. 开工基线和写入范围

首轮开工确认路径和分支匹配，功能树和集成树均在基线 SHA，工作树干净。已读派单、第二轮总览、反馈原文和交接规程。基线与 `a489c20` 在 `apps/web` 和 `packages` 下无差异。锁定安装覆盖 15 个工作区项目。首轮阻塞报告提交为 `b564d0a909cf40ef2493808192abc09c90fc9d9e`。收到扩写批复后从该提交继续。

`git diff --name-only 5094a31345b80da6f20d49b4f75fd256abc85523...HEAD` 的下列路径均在原派单或后续批复内。

- `apps/web/src/features/journey/JourneyWorkspace.tsx`
- `apps/web/src/features/journey/ride-entry-candidates.ts`
- `apps/web/src/features/journey/ride-entry-composer.tsx`
- `apps/web/src/features/journey/ride-entry-copy.ts`
- `apps/web/src/features/journey/ride-entry-endpoints.tsx`
- `apps/web/src/features/journey/ride-entry-leg.tsx`
- `apps/web/src/features/journey/ride-entry-review.ts`
- `apps/web/src/features/journey/ride-entry-track-candidate.ts`
- `apps/web/tests/e2e/exit-gate-3-cases.ts`
- `apps/web/tests/e2e/exit-gate-3.spec.ts`
- `apps/web/tests/e2e/p35v2-entry.spec.ts`
- `apps/web/tests/journey-vehicles/journey-flow.test.tsx`（第二次批复，仅迁移原第 657 行断言）
- `apps/web/tests/mvpr-journey/capture-mixed-dates.mjs`
- `apps/web/tests/mvpr-journey/ride-entry-candidates.test.ts`
- `apps/web/tests/mvpr-journey/ride-entry.test.tsx`
- `docs/dispatch/reports/p35v2-entry.md`

## 2. 完成内容

- 手动录入先选上下车站与日期，可填写出发时间和环线经由站。站点搜索保留原有语种、别名与同名站区分。地图选点复用 Route 的候选面板和地图组件。
- 通过 Route 查询候选，筛掉缺少可保存区段或带合成数据的结果。候选以换乘次数排序，同组再比较覆盖线路与耗时，同一环线保留方向不同的区间。同线候选也用已收录区段保留环线的两个方向。当 Route 与同线查询均无可保存候选时，以已收录的物理区段和换乘关系补一个经路，明确标记「班次未核实」。出发时间用于查询，乘车记录仍按既有契约逐段保留日期。
- 手动候选审核页展示各段线路、上下车站和换乘站。可在相同上下车站之间换选可达线路，每段独立设置日期、服务、实付与车型。多段和去返沿用既有原子保存接口与重试键。
- Atlas 上车站预填打开起终点步骤。Route 草稿直接打开分段审核，沿用既有审核器的报价确认、缺段补录、合成草稿禁存和原有证据。已有记录的编辑、保存回调及取消交互保留原流程。
- 沿用既有样式和组件。实拍后的修正只调整候选展示时机和折叠状态下的换乘摘要。暂无需交 W5 新做的视觉。

## 3. 验证记录

| 命令 | 轮次 | 退出码与实际结果 |
| --- | --- | --- |
| `git rev-parse --show-toplevel`、`git branch --show-current`、`git rev-parse HEAD`、`git status --porcelain=v1` | 开工 | `0`，核对路径、分支、基线与干净状态 |
| `pnpm install --frozen-lockfile` | 首跑 | `0`，锁文件无需更新 |
| `pnpm --filter @senkiro/web typecheck` | 首跑 | `0`，核对录入实现初版类型 |
| `pnpm --filter @senkiro/web exec vitest run tests/mvpr-journey/ride-entry.test.tsx` | 首跑 | `0`，原有录入 9 条通过 |
| `pnpm --filter @senkiro/web exec vitest run tests/mvpr-journey tests/mvpr-exit/ride-entry-wiring.test.ts tests/ride-draft.test.ts` | 首跑 | `1`，无报价提供方时空值保护缺失，新测试遗漏站内换乘配置 |
| 同一组定向 Vitest | 复跑 1 | `1`，新预填测试夹具把未定义的 `drafts` 带入三处已有测试 |
| 同一组定向 Vitest | 复跑 2 | `0`，4 个文件共 22 条通过，包含候选筛选排序、真实换乘、两种预填、保存方向和证据一致性 |
| `pnpm check` | 首跑 | `1`，发现报价空值类型、截图滚动参数类型和测试换乘配置问题 |
| `pnpm check` | 复跑 1 | `1`，发现 Route 预填测试的变量作用域和来源备注类型问题 |
| `pnpm check` | 复跑 2 | `0`，14 项通过 |
| `pnpm check` | 实拍修正后复跑 | `0`，14 项通过 |
| `pnpm build` | 首跑 | `0`，14 项通过 |
| `pnpm build` | 复跑 1 | `0`，14 项通过，包含线网补选 |
| `pnpm build` | 实拍修正后复跑 | `0`，14 项通过 |
| `pnpm test` | 首跑 | `1`，Web 253 条通过，唯一失败是写区外 [journey-flow.test.tsx](../../../apps/web/tests/journey-vehicles/journey-flow.test.tsx#L657) 仍要求「线路或服务」首步。保留该文件原样，按 Morii 裁定由总控处理 |
| `pnpm test` | 第二次批复后首跑 | `1`，工作树缺少 Turbo 启动器，单测未启动 |
| `pnpm install --frozen-lockfile` | 恢复依赖 | `0`，复用锁定依赖并恢复 Turbo |
| `pnpm test` | 恢复依赖后复跑 | `0`，27 个任务全绿，Web 24 个文件共 254 条通过 |
| `pnpm --filter @senkiro/web exec playwright test tests/e2e/exit-gate-3.spec.ts tests/e2e/p35v2-entry.spec.ts --grep 'endpoint entry changes\|picked on the Route map'` | 定向首跑 | `1`，地图实点通过。四配置都写入了两条记录，测试误将日期分组标题当成记录正文 |
| 同一组 Playwright，筛选增加 `capture (kyoto\|yodoyabashi)`，设置 `SENKIRO_ENTRY_CAPTURE_DIR` | 定向复跑 | `0`，四配置跨日改线、Chromium 地图实点和八张首轮实拍共 13 条通过 |
| `pnpm --filter @senkiro/web exec playwright test tests/e2e/p35v2-entry.spec.ts --project chromium --grep '^capture'` | 最终实拍首跑 | `1`，标题锚定未匹配 Playwright 完整标题 |
| `pnpm --filter @senkiro/web exec playwright test tests/e2e/p35v2-entry.spec.ts --project chromium --grep 'capture (kyoto\|yodoyabashi)'` | 最终实拍复跑 | `0`，八张实拍通过并逐张打开核看 |
| `pnpm --filter @senkiro/web exec playwright test --output <证据目录>/full-e2e-results` | 四配置全量首跑 | `0`，158 条通过，耗时 17.5 分钟。Chromium 85、Chromium 软件渲染 13、Firefox 30、WebKit 30 |

PowerShell 使用 `PLAYWRIGHT_BROWSERS_PATH=C:\Users\Morii\AppData\Local\ms-playwright`，实拍使用本机预览端口 `27444`，全量使用 `27449`。Playwright 维持仓库配置的超时、断言等待、重试数和工作进程。根检查、构建、单测和全量 E2E 的日志在证据目录中。

四配置跨日测试使用发布数据的大国町 → 本町 → 宇宙广场。选中四桥线和中央线组合，首段换为御堂筋线，独立设置 30000 系，次段改为翌日，确认后分别核对两日的线路与车型。地图实点用京都站和发布的 Atlas 瓦片。全量浏览器验收中 Chromium 与 Firefox 的 Journey 用例验证了 OPFS，WebKit 走已配置的内存回退。淀屋桥 → 关西机场的实拍验证已收录区段和换乘，未将其当作当前班次证明。

## 4. 实拍

证据目录为 `C:\Users\Morii\.codex\visualizations\2026\12\12\01a268c7-05eb-7363-9884-91c01ca9b05e\p35v2-entry`。最终八张均在 PowerShell 启动的生产预览中生成，已逐张打开并读取 PNG 尺寸。桌面图可看到起终点、候选和全部分段标题。移动图从候选滚动到第一段，下方各段由页面继续滚动查看。

| 路线 | 1440 × 900 浅色 | 1440 × 900 深色 | 390 × 844 浅色 | 390 × 844 深色 |
| --- | --- | --- | --- | --- |
| 京都 → 大阪 | `kyoto-osaka-1440x900-light.png` | `kyoto-osaka-1440x900-dark.png` | `kyoto-osaka-390x844-light.png` | `kyoto-osaka-390x844-dark.png` |
| 淀屋桥 → 关西机场 | `yodoyabashi-kix-1440x900-light.png` | `yodoyabashi-kix-1440x900-dark.png` | `yodoyabashi-kix-390x844-light.png` | `yodoyabashi-kix-390x844-dark.png` |

## 5. 契约及开源自查

依赖与存储契约沿用仓库现有实现。提交不含密钥、环境文件、受限原始数据或实拍文件。线网补选由发布区段及换乘关系产生，班次与直通未核实。测试写入使用本地隔离数据环境。

## 6. 回交总控

第二次批复后已迁移 `journey-flow.test.tsx` 原第 657 行断言，验证切回手动录入时上车站和下车站均为空，根目录 `pnpm test` 已全绿。与 W4-S5 的合并冲突由总控处理。

物理手机真机和部署环境未测。合并后的集成分支仍由总控复验。已对开工报告、录入实现和实拍修正逐笔运行 `git log -1 --format=%(trailers)`，退出 `0`，均为唯一 Codex 共同作者行。
