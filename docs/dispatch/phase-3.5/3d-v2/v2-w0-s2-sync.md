# 派单书 · P3.5-3D-V2-W0-S2（双线合流 + `decode.worker.ts` 生产 MIME 根除 + 字体重建）

- **单号**：`P3.5-3D-V2-W0-S2`
- **所属波次**：SENKIRO 3D v2 · Wave 0（双线汇合与工程基线加固）
- **指定执行模型**：**Claude Opus 5.5**
- **署名行（唯一允许，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`
  > 若窗口实际模型非 Opus 5.5，请先停下向总控报备；严禁保留或混入 Gemini / Codex 署名行。纯 `--no-ff` 合并 `integration/phase-3.5` 的那笔合并提交若带实质冲突解决，须按实际执行者署名（或由主控在交接时核对）；**严禁改写上游历史提交**。
- **Base Branch**：`integration/phase-3.5-3d`（含 3D v1 全部资产与 `P3.5-3D-V2-W0-S1` @ `e4f6513`，切树基线见 `git rev-parse HEAD`）
- **Target Branch / Worktree**：`feat/p35-3dv2-sync` · `E:\Workteree\SENKIRO\p35-3dv2-sync`
- **待汇入功能线**：`integration/phase-3.5`（Wave 6 7/7 已封板 @ `f21f2726c17c9fb7806887530362846b18c657af`，15 包 1,291 单测全绿）
- **交接报告**：`docs/dispatch/reports/p35-3dv2-sync.md`

---

## 1. 目标与边界

本单打通 **SENKIRO 3D v2 工程起跑线**，一次性完成 4 件事，为下游 `V2-W1-S1 / S2 / S3` 并行开工扫清全部障碍：

1. **双线干净合流（`integration/phase-3.5` → `feat/p35-3dv2-sync`）**：
   - 将已封板的功能线 `integration/phase-3.5`（含 Wave 6 全部 7 单：Route 溯源、关东标签/手机抽屉、实乘车型与三语许可、跨段连络纪念票、单段票可读站名、车辆筛选范围、英日文控件与 200% 缩放）完整合入 3D 集成线基线。
   - **主控预演冲突清单（`git merge-tree` 实测）**：
     - 唯一源码冲突：`apps/web/src/shell/AppShell.tsx`（保留功能线 Wave 6 全部行为，同时完整保留 3D v1 的懒加载 `rail-3d` 槽位与新宿 14 番线双向切换状态机，绝不丢弃任一方特性）；
     - 字体二进制冲突：`apps/web/src/assets/fonts/*`（11 个子集 `.woff2` + `fonts-cjk.css` + `manifest.json`）→ 合并代码后用脚本统一重跑 `fonts:build` 与 `fonts:check` 覆写；
     - 状态文档冲突：`docs/status/{PROJECT_STATUS.md,dashboard.html,project-status.json,workflow-atlas.html,workflow-atlas/atlas-data.json,workflow-atlas/template.html}` → 以封板的 `integration/phase-3.5` 为底，保留 `integration/phase-3.5-3d` 在 `project-status.json` 新增的 3D v2 / Phase 4 裁定条目（`p35_3d_v2_reset`、`station_live_props_and_led_matrix_2026_12_18`、`phase_4_vehicle_interiors`），不触碰 7 棵未合入的 Astra 先行分支；
     - 根 `pnpm-lock.yaml`：合并后以 `pnpm install --lockfile-only --ignore-scripts` 与 `pnpm install --frozen-lockfile --ignore-scripts` 核验干净重锁（不引入任何多余外部依赖）。
2. **根除 `decode.worker.ts` 生产 MIME 报错（`video/mp2t`）**：
   - **已定位根因**：`packages/rail-3d-scene/src/worker/decode-client.ts:23` 使用 `new URL('./decode.worker.ts', import.meta.url)`，在 Vite 8 生产构建时该 `.ts` 文件被原样拷出为 `dist/assets/decode.worker-<hash>.ts` 而未编译为 `.js`，导致 `vite preview` 下服务器以 `video/mp2t` MIME 响应、`new Worker(...)` 报错触发 3D 降级面板。
   - **修复要求**：改为浏览器生产构建会稳定编译为 `.js` 的合法 Worker 加载方式（例如由 `packages/rail-3d-scene` 提供可由 Vite 打包的 JS Worker 入口或由 `apps/web` 通过标准 `?worker` / 预编译 JS 注入，同时保持 `packages/rail-3d-scene` 独立单元测试与 `apps/web` `< 200 KiB gzip` 入口预算零退化）。
   - **硬验收标准**：执行 `pnpm build` 后，`apps/web/dist/assets/` 内 **0 个 `.ts` 文件**；在 `vite preview` 真机打开新大久保 → 新宿 3D 走廊时，Worker 响应 `Content-Type` 为 JavaScript，控制台/页面报错为 **0**，不再误触发降级回退。
3. **双线合并后 CJK 字体子集重建与缺字零容忍**：
   - 执行 `pnpm --filter @senkiro/web fonts:build`（若已有全覆盖则核实）与 `pnpm --filter @senkiro/web fonts:check`，确保功能线 Wave 6 + 3D 走廊 + 归因抽屉全部中日英字符 **100% 覆盖、0 缺字**，且 `bundle.spec.ts` 字体体积与 0 `.woff` 门禁全绿。
4. **入口首包 `< 200 KiB gzip` 与全仓静态/单测/关键 E2E 回归守卫**：
   - 确保 `apps/web` 首包（入口 + 静态 chunk）继续严格 `< 200 KiB gzip`，入口零 `three` / `MapLibre` / `pmtiles` 泄漏。

### 严格禁止事项（Out of Scope）
- **严禁**改动 `E:\SENKIRO`（`main` 只读检出）、`E:\SENKIRO\worktrees\integration-phase-3.5` 或 7 棵未合入的 Astra 先行工作树；
- **严禁**改动 `packages/rolling-stock` 模型或合入任何未放行的 `feat/p35-3dv2-hero-*` / `feat/p4-s5-preflight-*` 分支；
- **严禁**提前实现 `V2-W1`（PLATEAU 3D Tiles 流式、N8AO/Bloom、自由相机）——本单只做双线合流 + Worker 生产 MIME 根除 + 字体/锁文件/回归护栏；
- **严禁**放宽既有超时、断言或 `< 200 KiB` 预算阈值；
- 完成后**不合并回 `integration/phase-3.5-3d`，不推送远端**。

---

## 2. `ownedPaths`（独占写区）

本单因含正式双线 `git merge integration/phase-3.5`，合并引入的功能线提交保留其原路径；合并后的实质修改严格限定在以下范围内：

- `apps/web/src/shell/AppShell.tsx`（仅解决双线合并冲突）
- `apps/web/src/assets/fonts/**`（字体子集重建产物）
- `packages/rail-3d-scene/src/worker/**`、`packages/rail-3d-scene/package.json`、`packages/rail-3d-scene/tsconfig*.json`（根除 `decode.worker.ts` 生产 `.ts` 输出）
- `packages/rail-3d-scene/tests/**`（Worker 回归单测）
- `apps/web/src/features/rail-3d/**`（仅在需要为 Worker 注入提供 Vite `?worker` 桥接时最小改动）
- `apps/web/tests/e2e/p35-3d-corridor.spec.ts`、`apps/web/tests/e2e/p35-3d-isolation.spec.ts`（补充生产预览下 Worker 零 MIME 报错/非 `.ts` 断言）
- `pnpm-lock.yaml`（合并后锁文件一致性刷新）
- `docs/status/project-status.json`（仅在合并冲突中保留 3D v2 裁定条目）
- `docs/dispatch/reports/p35-3dv2-sync.md`（标准交接报告）

若发现必须改动 `ownedPaths` 以外的文件，停下并在报告 `## Contract Requests` 中向总控请示。

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · 双线合流与冲突消解**：
  1. 核对工作树路径 `E:\Workteree\SENKIRO\p35-3dv2-sync`、分支 `feat/p35-3dv2-sync`、基线 SHA 与干净状态；设置本树独立缓存 `$env:TURBO_CACHE_DIR = "$PWD\.turbo\p35-3dv2-sync-cache"`；
  2. 执行 `git merge --no-ff integration/phase-3.5`，按 §1 精确解决 `AppShell.tsx`、`docs/status/*` 与 `pnpm-lock.yaml` 冲突，重跑 `fonts:build` & `fonts:check` 覆盖字体冲突；
  3. 跑通 `pnpm install --frozen-lockfile --ignore-scripts` 与 `pnpm check` 后提交 M1。
- **M2 · 根除 `decode.worker.ts` 生产 MIME 报错**：
  1. 修复 `packages/rail-3d-scene` / `apps/web` 的 Worker 打包方式，保证 `pnpm build` 后 `apps/web/dist/assets/` 内零 `.ts` 产物；
  2. 补齐单测 + 生产预览 E2E 断言（确认 Worker 实际走独立线程解码成功、MIME 非 `video/mp2t`、控制台/页面错误为 0）；
  3. 跑通 `pnpm check`、`pnpm --filter @senkiro/rail-3d-scene test`、`pnpm build` 后提交 M2。
- **M3 · 双线融合全量回归与交接**：
  1. 全仓 19 包 `pnpm check`、`pnpm test`、`pnpm build`；
  2. 在 `apps/web`（独立 `$env:SENKIRO_E2E_PORT = '27830'`）跑通 `bundle.spec.ts`、`p35-3d-corridor.spec.ts`、`p35-3d-isolation.spec.ts`，以及功能线 Wave 6 核心回归 `p35v2-tickets.spec.ts`、`p35v2-vehicles.spec.ts`、`p35v2-footprint.spec.ts`、`p35v2-entry.spec.ts`（至少 `--project=chromium` 全绿，并将实际运行配置与未跑配置如实写入报告）；
  3. 核对 `dist/assets/*.ts` 数量为 `0`、入口静包 `< 200 KiB gzip`、`fonts:check` 100%、每笔非历史提交仅含单一 Claude Opus 5.5 署名；
  4. 写入 `docs/dispatch/reports/p35-3dv2-sync.md` 并回交 `READY_FOR_MERGE`（不合并、不推送）。
