# 交接报告 · P2-W2 Exit Gate 2

- **Status** `PAUSED_QUOTA`
- **Branch** `feat/p2-w2-exit-gate`
- **Worktree** `E:\Workteree\SENKIRO\p2-w2-exit-gate`
- **Base Commit** `a87e51ef205fc3ea024d360cc9c58034d28ba286`，含 Wave 1 与 P2-D1 M3.1
- **Head Commit** 报告提交的父提交 `576520e` 是最新绿灯代码。用 `git rev-parse HEAD` 读取包含本报告的提交。
- **Model Used** Codex（GPT-6）
- **暂停时点** 2026-12-02，Codex 5 小时窗口实测已用 95%。

## 1. 独占路径核对

相对 `origin/integration/phase-2` 的变更全部位于 `ownedPaths`。

- `apps/web/package.json` 与 `pnpm-lock.yaml`。锁文件由离线安装生成，只有 Web 的三个 workspace link。
- `apps/web/src/features/route/{ride-draft,route-query}.ts`
- `apps/web/src/i18n/messages.ts`
- `apps/web/src/slots/registry.ts`
- `apps/web/src/workers/route.worker.ts`
- `apps/web/tests/{ride-draft.test.ts,route-planner.test.tsx,shell.test.tsx}`
- `apps/web/tests/e2e/{bundle,exit-gate-1,route}.spec.ts`
- `packages/local-db/src/sqlite.worker.ts` 与 `packages/local-db/tests/sqlite-worker-log.test.ts`
- `docs/dispatch/reports/p2-w2-exit-gate.md`

## 2. 里程碑

- [x] S0 `dba13b7`。核对基线并添加 `domain-core`、`fare-engine`、`route-engine` 工作区依赖。
- [x] S1 `14918c6`。生产 Worker 按需加载真实关西路由数据，缓存网络、图索引和运价上下文。Web 保留演示优先接缝，商圈上限 12，站点与复合体上限 8，页脚三语更新。原 Route E2E 中的「无演示时引擎未上线」用例改为断言生产 Worker 和真实方案。
- [x] S2 `576520e`。草稿沿用 `RideRecord` 载荷，保存时再分配 ID 与审计时间戳。空区段的乘车段返回 `missing-segments`，多乘车段的计划不分摊票价。SQLite 在初始化绑定日志时安装透传包装，仅在 Journey SAH 池安装期间拦截已分类的占用错误，随后在 `finally` 恢复 `console.error`。双标签页 E2E 已移除豁免。
- [ ] S3。生产 Chromium 探针通过，正式 E2E 草稿尝试已停止，草稿未进入提交。
- [ ] S4。深浅主题截图尚未采集或查阅。
- [ ] S5。最终强制复测、基准与四浏览器全套尚未运行。

## 3. 实际验证

| 步骤 | 执行命令与结果 |
| --- | --- |
| S0 | `git status --short --branch` 工作树初始干净。两次离线安装均退出 0，首次带 `--frozen-lockfile`，第二次生成所需的锁文件变化。 |
| S0 | `pnpm check` 退出 0，Biome 421 文件，11/11 类型检查任务。 `pnpm test` 退出 0，21/21 Turbo 任务，Web 161/161。有 Turbo 本地缓存命中。 |
| S1 | `pnpm --filter @senkiro/web check`、`typecheck`、`build`、`test` 均退出 0，Web 164/164。Vite 报入口 580.70 kB，gzip 186.08 kB。 |
| S1 | `pnpm --filter @senkiro/web exec playwright test tests/e2e/bundle.spec.ts tests/e2e/route.spec.ts` 12/12。实测入口及其静态依赖 179.9 KiB gzip，路由和运价引擎标记仅在 Worker，路由数据标记仅在懒加载块。 |
| S2 | `pnpm --filter @senkiro/local-db check` 与 `test` 退出 0，30/30。 `pnpm --filter @senkiro/web check`、`typecheck`、`test` 与 `build` 均退出 0，Web 167/167。 |
| S2 | `pnpm --filter @senkiro/web exec playwright test tests/e2e/exit-gate-1.spec.ts --grep 'a second tab'` 1/1。首标签保持 OPFS，次标签显示 `pool-busy` 回退，两者均无控制台错误。 |
| S3 探针 | `pnpm --filter @senkiro/web exec playwright test tests/e2e/exit-gate-2-probe.spec.ts --project chromium` 1/1。临时探针已移除。 |

### Exit Gate 2 分项证据

| 规范 §8 | 当前证据 |
| --- | --- |
| 1 · 全仓验证 | S0 全仓 `check` / `test` 通过。最终基于收尾代码的三项强制复测待 S5。 |
| 2 · 四类方案及排序 | Chromium 生产探针对四条商圈与京都站商圈分别返回 12 条，均观察到新快速、阪急、京阪与のぞみ。正式排序断言和引擎基准待继续。 |
| 3 · 直通与拆解 | 探针分别观察到北千里 → 天下茶屋 530 日元、国际会馆 → 新田边 760 日元、三条京阪 → 琵琶湖滨大津 470 日元、东花园 → 阪神尼崎 700 日元。各有一段乘车的双运营商方案，逐层规则断言待执行。 |
| 4 · 对账与座席 | 集成基线 README §6.13 记录了主控经授权独立抽查 12/12；本次未复算整套或验证真实座席切换。 |
| 5 · 导览 | 探针看到新大阪 → 阪急京都河原町方案的梅田导览入口，以及大阪 → 地铁四条方案的京都入口。真实预填、无台阶模式和关闭后的 `plan` 尚未通过正式 E2E。 |
| 6 · 诚实性 | 生产探针观察到纸票新干线 1,450 日元，同路线 IC 为 `UNSUPPORTED` 且无金额。真实区段歧义的 `MISSING_DATA` 由 S2 单测复现。其余浏览器断言待执行。 |
| 7 · 浏览器与预算 | S1 预算与隔离通过，S2 双标签 Chromium 通过。Exit Gate 2 的 Chromium、软件渲染 Chromium、Firefox、WebKit 总验收待 S3/S5。 |
| 8 · Phase 3 衔接 | S2 三例用真实 route-engine、关西路由数据与 fare-engine 通过，覆盖单段、换乘、近铁奈良 → 阪神尼崎快速急行的区段歧义。 |

## Contract Requests

无。

## 5. 开源与诚实性自检

本分支没有第三方依赖、原始取数文件、截图、压缩包或密钥。草稿复制真实区段，缺失区段跳过。测试夹具通过既有接缝标记为演示。探针和待续的 Exit Gate 2 测试直接访问生产构建。

## 6. 恢复指令

1. 在同一工作树确认 `git status --short --branch`。S0–S2 均在提交中。
2. 本机草稿保存在被忽略的 `apps/web/playwright-report/p2-w2-resume/`。用 `git apply apps/web/playwright-report/p2-w2-resume/playwright-config.patch` 恢复 Playwright 项目选择调整，将同目录的 `exit-gate-2-cases.ts` 与 `exit-gate-2.spec.ts` 复制到 `apps/web/tests/e2e/`。它们是未验证草稿。正式运行前用 `textContent()` 修正 Biome 的 `innerText()` 警告。
3. 先单跑生产 Chromium 的 Exit Gate 2。上次草稿运行在配额停机时终止，未得到通过结论。以真实数据中的站点 SkId 为准，北千里、天下茶屋、国际会馆、新田边、琵琶湖滨大津、东花园、阪神尼崎使用 `ksj` 编号，见草稿的 `throughCases`。
4. S3 通过四项目全套后提交。继续 S4 和 S5，逐张查阅指定目录的 24 张深浅截图，最后在 `TURBO_FORCE=true` 下完成复测并更新本报告。
