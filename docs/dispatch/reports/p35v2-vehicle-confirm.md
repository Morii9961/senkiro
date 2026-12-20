# P3.5-R2 E7 · 车型确认与来源说明

- **状态** `READY_FOR_MERGE`
- **分支** `feat/p35v2-vehicle-confirm`
- **工作树** `E:\Workteree\p35v2-vehicle-confirm\SENKIRO`
- **开工基线** `3fb17abe1d8c66b3bea62fc56b1db1a10cd7fdac`
- **验收代码** `19fd13775c3b8535b76a37b833cad489ba16e3c9`
- **执行模型** Codex GPT-6，按派单使用 Sol
- **本机证据** [E7 证据目录](E:/Workteree/SENKIRO-evidence/2026-12-17/p35v2-vehicle-confirm/)

## 1. 改动与反例

| 提交 | 改动 |
| --- | --- |
| `efbc0fd0c64bb208652e7b68e73851e0a05405ab` | 车型详情按线路证据分组，选择从空占位开始。点击确认才写入记录，既有绑定只在对应车型中提供解除。 |
| `126a3382a86b30ee0b665e2833848cb6d3cabdc1` | 外运营方直通例外核对乘车线路与对端配属线，避免同公司其他车型沿用运用范围。 |
| `19fd13775c3b8535b76a37b833cad489ba16e3c9` | 三语呈现来源标题和使用说明，可展开核对出处原文、署名和原许可。 |

- 基线单测与端口 `27731` 的 Chromium 生产预览均复现问题。用真实录入分别保存 JR 西大路 → 桂川及京阪淀屋桥 → 北滨后，京阪 8000 详情默认选中了 JR。失败 trace 的可访问性树和基线截图都记录了所选 JR 项。
- 修复后京阪 8000 可以显式选择京阪本线乘车。无关 JR 和早于已知投运日期的记录不可选。已有另一车型的记录由该车型持有。已有 8000 历史确认仍可选择并解除，即使按现有数据该记录不会成为新候选。定点单测验证解除和撤销后两条历史记录的值，浏览器定点验证正常确认、离开并返回详情、显式解除。
- 车型配属线是候选证据，缺线路资料或已登记的直通条件不足以判定车型时仍可由用户核实后确认。总控初审发现京阪公司参与的东西线直通只接京津线，8000 的本线、鸭东线并无该配属交集。新增红灯复现后，8000 不再列出该东西线记录。阪神难波线与近铁难波线有明确的直通关系，近铁 80000 的配属包含近铁难波线，因此阪神难波线记录进入资料不足组，未被当作该车型的直通证据。以同一目录条目模拟配属列表缺失时也保留人工复核入口。
- 官方出处标题按界面语言呈现，运营方和官方原题保留原文，署名、许可原文和链接来自既有 `SourceRecord`。原出处和原网站使用条款分别可达，模型许可名 `AGPL-3.0-only`、`MIT`、`CC BY 4.0` 保留。照片署名与许可路径没有变动。三语测试逐一检查链接和展开后的原文。
- 初版中文译题用「车辆介绍」，字体检查发现唯一缺字 `U+7ECD 绍`。按总控裁定改用同义的「车辆简介」，仍可展开官方原始标题。最终只读字体检查覆盖 1,809 个 CJK 码位，缺字为零。

## 2. 写区核验

- `apps/web/src/features/vehicles/RideVehicleConfirmation.tsx`
- `apps/web/src/features/vehicles/VehicleDetailPanel.tsx`
- `apps/web/src/features/vehicles/VehicleSources.tsx`
- `apps/web/src/features/vehicles/vehicles-messages.ts`
- `apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx`
- `apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx`
- `apps/web/tests/e2e/p35v2-vehicles.spec.ts`
- `apps/web/tests/e2e/exit-gate-3.spec.ts`。总控追加批准仅在 `formal rolling stock renders three detail levels and assigns one confirmed series` 内先按站名查到唯一 JR 西大路 → 桂川选项，再核对并选择实际记录值。保留旧用例的 3D、实乘与计数断言及既有设置。
- `docs/dispatch/reports/p35v2-vehicle-confirm.md`

## 3. 实际验证

| 命令或实跑 | 退出 | 结果与证据 |
| --- | --- | --- |
| `pnpm install --frozen-lockfile` | 0 | 在指定任务树成功，冻结锁文件。默认沙箱首跑被工作树写权限拦下，获准在任务树写入后完成。 |
| `pnpm --filter @senkiro/web test tests/journey-vehicles/vehicles-catalog.test.tsx -t 'E7 vehicle detail'` | 1 | 基线期望排除的 JR 选项实际存在。证据 `01-baseline-unit.log`。 |
| `pnpm --filter @senkiro/web build` 与 Chromium 初始 E7 定点，端口 `27731` | 0、1 | 基线生产构建成功，浏览器预期空占位但实际默认上一条 JR，证据 `02-baseline-build.log`、`03-baseline-confirm.log` 与 trace。 |
| `pnpm --filter @senkiro/web test tests/mvpr-vehicles/vehicles-mvpr.test.tsx -t 'E7 official facts'` | 1 | 三语原页面均缺少对应说明，证据 `04-baseline-sources-unit.log`。 |
| `pnpm --filter @senkiro/web test tests/journey-vehicles/vehicles-catalog.test.tsx -t 'assigned line at a known through boundary'` | 1 | 初版把东西线归入京阪 8000 的资料不足组，证据 `12-baseline-through-unit.log`。 |
| `pnpm --filter @senkiro/web test tests/journey-vehicles/vehicles-catalog.test.tsx tests/mvpr-vehicles/vehicles-mvpr.test.tsx` | 0 | 最终 2 文件 13/13，证据 `26-final-unit.log`。 |
| `pnpm exec biome check --error-on-warnings` 加车型目录及上述四份定点测试路径 | 0 | 12 个文件，证据 `29-final-biome.log`。同义替换后的首次检查受 Windows 换行格式影响，用 Biome 格式化三个涉改文件后通过，日志 `24-final-biome.log`、`28-final-normalize.log`。 |
| `pnpm --filter @senkiro/web typecheck` | 0 | 最终通过，证据 `30-final-typecheck.log`。早期测试曾传入不支持的 `exact` 选项，保留失败 `06-confirm-typecheck.log` 和修复后 `10-confirm-typecheck.log`。 |
| `pnpm --filter @senkiro/web fonts:check` | 0 | 9 个子集，1,809 码位覆盖 100%，证据 `23-final-fonts.log`。初版失败详见 `19-fonts-check-utf8.log`。 |
| `pnpm --filter @senkiro/web build` | 0 | 最终 Vite 生产构建，证据 `27-final-build.log`。 |
| Playwright 定点，端口 `27734` | 0 | 同义替换前 10/10，116.291 秒，证据 `22-browser.json` 和 `22-browser.log`。端口 `27733` 的清单列出四项目 10 条。该次执行的 PowerShell reporter 参数拆词，退出 1，未开始跑用例。保留 `21-browser.log`。 |
| Playwright 最终定点，端口 `27735` | 0 | 10/10，Chromium 3、Chromium Software 3、Firefox 2、WebKit 2。176.958 秒，失败、跳过、flaky 均为 0，保留 10 份 trace。 `31-final-browser.json`、`31-final-browser.log`、`31-final-browser-artifacts/`。 |
| Chromium 生产实拍，端口 `27732` 与 `27736` | 0 | 原版与修复版使用同一京阪 8000 详情、两条记录、三语、两主题和 1440×900 / 390×844 机位，文件编号一致。 |

在任务树 `apps/web` 用 PowerShell 设置 `SENKIRO_E2E_PORT`。Playwright 运行命令为 `pnpm exec playwright test p35v2-vehicles.spec.ts exit-gate-3.spec.ts --grep 'E7|formal rolling stock renders three detail levels and assigns one confirmed series' '--reporter=list,json' --trace on`，证据由 `--output` 及 `PLAYWRIGHT_JSON_OUTPUT_FILE` 写到本机报告目录。按原项目配置单 worker、原超时和零重试。旧 JR 225 用例的原标签仅适用于 Chromium 与 Chromium Software。

逐张打开了三套同机位截图及手机补拍。基线中默认选中 JR，确认按钮可点。最终三语均显示空占位与禁用的确认按钮，下拉数据仅有京阪候选。来源标题、当地语言说明、展开的原文与署名可读。两主题各有手机末尾滚动图，展示同机位视口下方的完整模型许可。三套取景索引记录了视口和当时呈现的选项，未发现横向溢出。截图使用 Windows Chromium 视口模拟。

- 基线 12 张及 [索引](E:/Workteree/SENKIRO-evidence/2026-12-17/p35v2-vehicle-confirm/shots/baseline/index.json)。
- 同义替换前候选 12 张及 [索引](E:/Workteree/SENKIRO-evidence/2026-12-17/p35v2-vehicle-confirm/shots/candidate/index.json)。基线截图首启缺 Chromium headless shell，改用本机 Playwright 项目同一可执行文件后通过，日志 `07-baseline-shots.log`、`08-baseline-shots.log`。
- 最终 12 张同机位和 4 张日语、英语手机许可补拍及 [索引](E:/Workteree/SENKIRO-evidence/2026-12-17/p35v2-vehicle-confirm/shots/candidate-final/index.json)。中文手机 [深色补拍](E:/Workteree/SENKIRO-evidence/2026-12-17/p35v2-vehicle-confirm/shots/candidate-final-zh-sources/zh-CN-dark-phone.png) 与 [浅色完整复拍](E:/Workteree/SENKIRO-evidence/2026-12-17/p35v2-vehicle-confirm/shots/candidate-final-zh-light-source/zh-CN-light-phone.png)。浅色首张补拍未卷到底，保留在原目录。复拍日志 `32-final-shots.log`、`33-zh-final-sources-shots.log`、`34-zh-light-final-sources.log`。

## 4. 契约与边界

- 无契约请求。未改目录事实数据、依赖、锁文件、Playwright 配置、字体或存储契约。仅运行工作树内的包命令，未使用共享 Turbo 缓存。
- UI 验证以本地浏览器中的两条测试乘车为例。未做全量测试、非 Windows、线上、手机真机、其他 GPU 或人工签收。未对任意实际车次的编组作新的确认。
- 各代码提交共同作者 trailer 均仅含 Codex，报告单独提交。未合并、未推送或发布。
