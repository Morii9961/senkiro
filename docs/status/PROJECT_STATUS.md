# SENKIRO 项目状态

快照时间：2026-11-30T18:50:00+08:00 · 协议 1.1 · 项目 ID `senkiro.main` · 报告：Claude（`P1-Coord` 总控调度，接替 Gemini）

代码基线：`integration/phase-1@ac29690` → 以 `--no-ff` 合并进 `main` 并推送 `origin/main`。阶段：**Phase 1 收官，Exit Gate 1 通过**（`phase_1_exit_gate_passed`）。整体进度不估算。

**Phase 1 全部 6 个单元已核验合入，Exit Gate 1 五项全部通过。** 最后合入的 `P1-W2` 完成了契约 §7.2 防误并说明三语、Atlas 接入 `@senkiro/data-kansai` 正式数据与 `.pmtiles` 瓦片、京都 3D 枢纽激活与 Exit Gate 1 多浏览器 E2E。主控在 `ac29690` 清缓存复跑：Biome 337 文件 0 错 0 警，10 个项目 typecheck / build 全部通过，全仓 544/544 单测，`data:build` 可复现，Playwright 85/85（Chromium 硬件 GPU 44、SwiftShader 软件渲染 7、Firefox 17、WebKit 17）。逐项判定见 [Phase 1 README §5.7](../dispatch/phase-1/README.md)。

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
| `p1_w2_exit_gate_1` | Wave 2 (`P1-W2`)：跨包接线、京都激活、防误并说明三语与 Exit Gate 1 多浏览器 E2E | **完成**（`ac29690`） | 主控复跑 544/544 + E2E 85/85；[报告](../dispatch/reports/p1-w2-exit-gate.md) | 已验收（截图目视） |
| `p1_s4_station_polish` | Wave 2 (`P1-S4`)：三枢纽站内事实核查、R1 乘客命名、`isKyoto` 收口与 3D/2D 收尾 | **完成**（`30a63d9`） | 主控复跑 503/503 + 20/20 E2E，`SkId` 与接口零变化；[报告](../dispatch/reports/p1-s4-station-polish.md) | 已验收（截图目视） |
| `exit_gate_1` | Exit Gate 1：Phase 1 全部单元合入，`integration/phase-1` 以 `--no-ff` 并入 `main` | **完成** | [README §5.7](../dispatch/phase-1/README.md) 逐项判定 | 已验收 |

## 下一步

1. **Phase 2 总控接手**：Morii 新开总控会话，粘贴 [`docs/dispatch/phase-2/P2-COORD-HANDOFF.md`](../dispatch/phase-2/P2-COORD-HANDOFF.md) 中的一键启动提示词。`P2-Coord` 基于 `origin/main` 挂载 `integration/phase-2`，冻结 `RouteQuery / RouteItinerary / FareBreakdown` 等契约与数据源许可矩阵，发布 `P2-W0`（契约代码）与 `P2-S1/S2/S3` 派单书。
2. Phase 1 遗留事项见 [README §5.8](../dispatch/phase-1/README.md)，由 `P2-Coord` 按归属并入 Phase 2 派单书或后续数据任务。
3. 收尾清理已完成（[README §5.9](../dispatch/phase-1/README.md)）：7 个已合入工作树与分支、Phase 0 残留已删除，Playwright Chromium 已重装；两个 S3 会话按 Morii 要求保留。

## 依据与验证范围

- 本轮在 `integration/phase-1@ac29690` 实跑：`pnpm install --offline --frozen-lockfile`、`pnpm check --force`、`pnpm build --force`、`pnpm test --force`（544/544）、`pnpm --filter @senkiro/data-kansai data:build`（输出与入库一致）、`pnpm --filter @senkiro/web test:e2e`（85/85，7.1 分钟，端口 27429），并目视简中地图字形、真实瓦片渲染与京都 Web 3D 截图。
- 证据路径见 [project-status.json](./project-status.json) 与 [Phase 1 README §5](../dispatch/phase-1/README.md)。
