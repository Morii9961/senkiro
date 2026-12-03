# Dispatch Report — P3-W2

- **Status** `IN_PROGRESS`
- **Branch** `feat/p3-w2-exit-gate`
- **Base Commit** `de3e26df8fab19b7dfd6c6b2fbcc7fd44589b48b`
- **Head Commit** 见交接回复。
- **Model Used** Codex

## 1. Owned Paths Check

S0 仅新增本报告。指定工作树的初始状态干净。

## 2. Milestones Completed

- [x] S0 核对基线、三单祖先、正式生产构建与旧 Gate 选例。
- [ ] S1 正式 Web 接线。
- [ ] S2 真实 SQLite、下载、恢复、票面与海报。
- [ ] S3 四项目 Gate 3。
- [ ] S4 28 张固定机位及导出图目视复核。
- [ ] S5 工程回归与规范 §8 八项核验。

## 3. Verification Results

PowerShell 在指定工作树运行。`git status --short --branch` 显示 `## feat/p3-w2-exit-gate`，`git rev-parse HEAD` 为上述基线。对 `8a8341d`、`7c1718e`、`1155a52` 各运行 `git merge-base --is-ancestor <sha> HEAD`，均退出 0。

| S0 命令 | 退出码 | 实测 |
| --- | ---: | --- |
| `$env:TURBO_FORCE='true'; pnpm build` | 0 | 正式生产构建，14 包 |
| `pnpm exec playwright test --list --reporter=json`（`apps/web`） | 0 | 4 项目共 126 个基线用例，Gate 3 待新增 |
| `pnpm exec playwright test --project=chromium bundle.spec.ts`（`apps/web`，端口 27435） | 0 | 6/6；JS 入口连同静态依赖 180.0 KiB gzip（Vite 十进制输出 186.12 kB） |

| 项目 | 基线选例 | Gate 0 / 1 / 2 | 其他 |
| --- | --- | --- | --- |
| chromium | 默认 `*.spec.ts` 范围 | 13 / 22 / 12 | Atlas 4、Route 6、生产包 6 |
| chromium-software | `exit-gate-[12].spec.ts` + `@render` | 0 / 7 / 2 | 0 |
| firefox | `exit-gate-[12].spec.ts` + `@cross` | 0 / 17 / 10 | 0 |
| webkit | `exit-gate-[12].spec.ts` + `@cross` | 0 / 17 / 10 | 0 |

## 4. Contract Requests

暂无。

## 5. Open-Source & Honesty Self-Check

S0 只记录实测命令与选例清单。

## 6. Resume Instructions

从 S1 接入共用 SQLite、关西目录与正式路由。
