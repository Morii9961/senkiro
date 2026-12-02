# Dispatch Report — P2-W0

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p2-w0-contracts`
- **Base Commit**: `a4cf86c2b427108e7d36660484e3fac6da29f2af`
- **Head Commit**: `ee857d679ba850b9f648ebe5b104c1c627a53f2d`（验收时的 M3 代码提交，本报告随后独立提交）
- **Model Used**: GPT-6（Codex）

## 1. Owned Paths Check

白名单校验通过。报告提交后的 `git diff --name-only integration/phase-2...HEAD` 共列出以下 21 个路径。

- `docs/dispatch/reports/p2-w0-contracts.md`
- `packages/contracts/src/app-search-params.ts`
- `packages/contracts/src/errors.ts`
- `packages/contracts/src/fare.ts`
- `packages/contracts/src/guards.ts`
- `packages/contracts/src/ids.ts`
- `packages/contracts/src/index.ts`
- `packages/contracts/src/route-worker.ts`
- `packages/contracts/src/route.ts`
- `packages/contracts/src/service.ts`
- `packages/contracts/src/station.ts`
- `packages/contracts/tests/app-search-params.test.ts`
- `packages/contracts/tests/ids.test.ts`
- `packages/contracts/tests/itinerary-fare.test.ts`
- `packages/contracts/tests/route-fixtures.ts`
- `packages/contracts/tests/route-worker.test.ts`
- `packages/contracts/tests/route.test.ts`
- `packages/contracts/tests/service-frequency.test.ts`
- `packages/station-3d/package.json`
- `packages/station-3d/src/route-core.ts`
- `packages/station-3d/tests/route-core.test.ts`

## 2. Milestones Completed

- [x] M1（`b123212`）新增 `area` 实体前缀、`a_seat` 和发车间隔契约。保留 Lab 三段式 `area` 转 `place` 的行为。守卫校验站序、偏移、间隔及来源。
- [x] M2（`8f8abc7`）交付路线、方案运价和枢纽换乘画像类型。守卫校验换乘汇总、逐腿时刻精度、组件报价、总额与费用拆解树。使用类型断言锁定 `walkingMinutes: null`。
- [x] M3（`ee857d6`）交付 Worker v1 Zod 解析、八项 URL 参数及站内纯路由子路径。Worker 对畸形消息返回 `null`，保留请求 ID 原值。子路径测试递归扫描字面量导入与再导出，并通过公开子路径在虚构站内夹具上寻路。

规范未指定排序、票种及换乘预留的默认值，实现采用 `fastest`、`ic_card` 和 `standard`。URL 继续分别回退无效参数，`from`、`to`、`stepFree` 沿用既有解析行为。

## 3. Verification Results (Real Runs Only)

| 阶段 | 实际命令 | 结果 |
| --- | --- | --- |
| 初始化 | `pnpm install --offline --frozen-lockfile` | 退出 0，从离线存储安装 199 个包。 |
| M1 | `pnpm --filter @senkiro/contracts check` | 退出 0，检查 28 个文件。 |
| M1 | `pnpm --filter @senkiro/contracts test` | 退出 0，95 项通过。 |
| M1 | `pnpm typecheck` | 退出 0，10 个包通过，`a_seat` 未触发穷举类型错误。 |
| M2 | `pnpm --filter @senkiro/contracts check` | 退出 0，检查 32 个文件。 |
| M2 | `pnpm --filter @senkiro/contracts typecheck` | 退出 0，`walkingMinutes` 的类型断言通过。 |
| M2 | `pnpm --filter @senkiro/contracts test` | 退出 0，116 项通过。 |
| M3 | `pnpm --filter @senkiro/contracts check` | 退出 0，检查 34 个文件。 |
| M3 | `pnpm --filter @senkiro/contracts typecheck` | 退出 0。 |
| M3 | `pnpm --filter @senkiro/contracts test` | 退出 0，161 项通过。 |
| M3 | `pnpm --filter @senkiro/station-3d typecheck` | 退出 0。首次运行因 TypeScript 7 缺少旧版 `preProcessFile` 导出失败，修正后通过。 |
| M3 | `pnpm --filter @senkiro/station-3d test` | 退出 0，133 项通过。首次运行有 1 项因导入扫描误匹配 URL 字符串失败，修正后通过。 |
| 全仓 | `pnpm check` | 退出 0，Biome 检查 346 个文件，10 个类型检查任务通过。 |
| 全仓 | `pnpm build` | 退出 0，10 个构建任务通过。另用 `Test-Path` 确认生成 `dist/route-core.d.ts` 和 `dist/route-core.js`。 |
| 全仓 | `pnpm test` | 退出 0，68 个测试文件、619 项通过，较 544 项基线增加 75 项。 |

全仓三条验收命令在 `TURBO_FORCE=true` 下运行，均为零缓存命中。

## Contract Requests

无。

## 5. Open-Source & Honesty Self-Check

- [x] 提交仅包含白名单中的契约、测试、包出口和本报告。依赖及锁文件无需变更。
- [x] 新增站点、时刻与日元金额均为注明用途的虚构测试夹具。未知信息使用 `null`。
- [x] 守卫拒绝非 `OK` 金额、发车间隔段的逐班信息与数字步行时间。复用现有虚构站内夹具。

## 6. Resume Instructions

主控可从本分支复核三个里程碑提交和白名单差异。
