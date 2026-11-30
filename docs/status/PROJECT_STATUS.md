# SENKIRO 项目状态

快照时间：2026-11-30T17:20:00+08:00 · 协议 1.1 · 项目 ID `senkiro.main` · 报告：Claude（`P1-Coord` 总控调度，接替 Gemini）

代码基线：`main@0f7b764`（Exit Gate 0 合入点）→ `integration/phase-1@30a63d9`。阶段：**Phase 1 Wave 2 收尾**（`phase_1_wave_2_merging`）。整体进度不估算。

**Wave 1 三路已全部核验并以 `--no-ff` 合入 `integration/phase-1`。** `P1-S3` 第二轮交付被 Morii 判为不合格；Opus 会话审查后写出第三轮指南与统一风格定稿，Sol 第三轮交付后又经验收修复，主控于 `8d94f82` 合入。主控在合入点清缓存复跑：Biome 324 文件 0 错 0 警，10 个项目 typecheck / build 全部通过，全仓 486/486 单测，Playwright 20/20（硬件 GPU）。Wave 2 的 `P1-S4`（三枢纽站内事实核查、R1 乘客命名、3D/2D 收尾打磨）已于 `30a63d9` 合入：主控核对三站 `SkId` 与公开接口零变化，复跑 Biome 326 文件 0 错 0 警、全仓 503/503 单测、Playwright 20/20。`P1-W2`（收官接线、防误并说明三语、Exit Gate 1 多浏览器 E2E）已提交 M0–M2，正在写交接报告。

## 里程碑

| ID | 事项 | 状态 | 证据 | 人工验收 |
| --- | --- | --- | --- | --- |
| `project_setup` | 立项与 Master Plan v1.0（Gate 0 D-01～D-05 决策锁定） | 完成 | 仓库证据（`main@e3cba60`） | 不需要 |
| `lab_a_archive` | Lab A 归档：`lab/a-tokyo-atlas-fare@9790e55` | 完成 | 仓库证据 + 自报告 | 已收口归档 |
| `lab_b_archive` | Lab B 归档：`lab/b-umeda-3d@b2ed773` | 完成 | 仓库证据 + 自报告（保留 `umeda-*` 未动） | 已收口归档 |
| `lab_c_archive` | Lab C 归档：`lab/c-shinjuku-3d@19b2daa` | 完成 | 仓库证据 + 自报告 | 已收口归档 |
| `lab_scores` | 三原型归档评审（`docs/lab-reports/scores.md`） | 完成 | 仓库证据 | 不需要 |
| `exit_gate_0` | Exit Gate 0：Phase 0 全部五分支合入 `main@0f7b764`（307/307 单测 + 10/10 E2E） | 完成 | 主控复跑验证 | 已验收 |
| `p1_coord_spec_dispatch` | Phase 1 Wave 0 (`P1-Coord`)：冻结关西 ID / PMTiles / 许可规范并发布 Wave 1/2 派单体系 | 完成 | `docs/02-phase1-atlas-spec.md` + `docs/dispatch/phase-1/README.md` | 不需要 |
| `p1_s1_data_kansai` | Wave 1 (`P1-S1`)：`data-pipeline` + `data-kansai`（8 社 + `.pmtiles` + 关东预览） | 完成（`0f1e70e`） | 主控复跑 384/384 + 数据重建逐字节一致；[报告](../dispatch/reports/p1-s1-data-kansai.md) | 已验收（数据导出抽查） |
| `p1_s2_atlas_ui` | Wave 1 (`P1-S2`)：`SENKIRO Atlas` MapLibre UI + `ui-kit/base.css` 与 Web 修复 | 完成（`82ea02a`） | 主控复跑 364/364 + 20/20 E2E；[报告](../dispatch/reports/p1-s2-atlas-ui.md) | 已验收（E2E 截图目视） |
| `p1_s3_station_kyoto` | Wave 1 (`P1-S3`)：京都四社复合体 3D/2D 数据包 + Worker/Engine 加固 + 统一风格 | **完成**（`8d94f82`） | 主控复跑 486/486 + 20/20 E2E；[报告](../dispatch/reports/p1-s3-station-kyoto.md)；[第三轮指南](../dispatch/phase-1/p1-s3-sol-round3-guide.md)；[风格定稿](../design/station-style-v1.md) | Morii 退回第二轮；第三轮经 Opus 验收与主控截图目视 |
| `p1_w2_exit_gate_1` | Wave 2 (`P1-W2`)：跨包接线、京都激活、防误并说明三语与 Exit Gate 1 多浏览器 E2E | 进行中（M0–M2 已提交） | [p1-w2-exit-gate-brief.md](../dispatch/phase-1/p1-w2-exit-gate-brief.md) | 待验收 |
| `p1_s4_station_polish` | Wave 2 (`P1-S4`)：三枢纽站内事实核查、R1 乘客命名、`isKyoto` 收口与 3D/2D 收尾 | **完成**（`30a63d9`） | 主控复跑 503/503 + 20/20 E2E，`SkId` 与接口零变化；[报告](../dispatch/reports/p1-s4-station-polish.md) | 已验收（截图目视） |

## 下一步

1. `P1-W2` 交付后，主控核验合入，在合入点复跑全仓检查与 Exit Gate 1 全部 E2E（含 Firefox / WebKit / 软件渲染）。
2. Exit Gate 1 五项全部满足后，主控以 `--no-ff` 把 `integration/phase-1` 合并进 `main` 并推送，随后进入 Phase 2 Wave 0（冻结 `RouteQuery / RouteItinerary / FareBreakdown` 契约）。
3. `P1-S4` 留下的未核实事实（近铁降车站台朝向、地下东口梯道、部分站台门投用日、梅田 / 新宿逐条核查）列入后续 `[REP-01]` 数据任务。

## 依据与验证范围

- 本轮在 `integration/phase-1@30a63d9` 实跑：`pnpm install --offline --frozen-lockfile`、`pnpm check --force`、`pnpm build --force`、`pnpm test --force`（503/503）、`pnpm --filter @senkiro/web test:e2e`（20/20，Chromium 硬件 GPU，端口 27429），加载合入前后的 `@senkiro/data-stations` 比对三站 `SkId` 集合，并目视 `P1-S4` 的 `m4-after` 截图。
- 未覆盖：京都在 Web 生产页的接入与真实瓦片 / 地图点击 / 跨标签页 / Firefox / WebKit / 软件渲染（属 `P1-W2`，待其合入后复跑）。
- 证据路径见 [project-status.json](./project-status.json) 与 [Phase 1 README §5](../dispatch/phase-1/README.md)。
