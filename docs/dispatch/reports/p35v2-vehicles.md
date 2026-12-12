# P3.5-W4-S7 · 去掉特征表与 Blender 精模 · 开工检查点

- **Status**: `BLOCKED`（2026-12-12，按 Morii 回复，由总控先改旧单测，本单停在改码前）
- **Branch**: `feat/p35v2-vehicles` → `integration/phase-3.5`
- **Worktree**: `E:\Workteree\SENKIRO\p35v2-vehicles`
- **Base Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（开工干净）
- **Head Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（提交本报告前，无代码变更）
- **Model Used**: Codex（会话标识为 GPT-6，无法独立确认派单中的 GPT-6.3 Astra 子版本）

## 1. Owned Paths Check

仅提交 `docs/dispatch/reports/p35v2-vehicles.md`。提交报告前 `git diff --name-only 5094a31345b80da6f20d49b4f75fd256abc85523...HEAD` 为空。未改主检出、集成树、旧单测或车辆代码。

## 2. Milestones Completed

- [x] 在独立工作树核对路径、分支、HEAD 和干净状态。已读集成树 `6a58be05b4d7ea07b803afd3932004466c8a138d` 的派单、总览、反馈原文和交接规程，已冻结安装。
- [ ] 第一段待总控处理写区外单测。`apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx` 第 93、147–149 行要求六系均有 6 行特征，和删除整节冲突。第 151–155 行的 223/225 对照表断言仍应保留。以上为代码核读结果。
- [ ] 第二段未开工。D3 已批准，待总控核读 W3-S4 并发续做指令。

## 3. Verification Results (Real Runs Only)

- 首跑 `git rev-parse --show-toplevel --abbrev-ref HEAD`、`git rev-parse HEAD`、`git --no-optional-locks status --porcelain=v1 -b -uall` 均退出 0。安装后复核 HEAD 与状态均退出 0，工作树干净。
- 首跑 `pnpm install --frozen-lockfile` 退出 0，pnpm 10.33.0，复用 207 个包，无复跑。`code --new-window "E:\Workteree\SENKIRO\p35v2-vehicles"` 退出 0。另一次只读检索与窗口标题查询的组合命令退出 1，已返回冲突断言，未取得窗口标题。
- 未跑单测、实拍、根目录 check/test/build、四配置 E2E 或 Blender 验证。尚无验收结论。

## 4. Contract Requests

无契约或依赖申请。旧单测由总控先改，本单未获该文件写权。

## 5. Open-Source & Honesty Self-Check

仅交接文档，无密钥、原始数据、模型资产或业务事实变更。

## 6. Resume Instructions

等总控提供单测修订及同步指令。恢复后先核对工作树与修订内容，再删车型详情特征表，将嵌在其中的快速辨认对照表独立保留给 223 和 225 系。完成单测和 PowerShell 实拍并逐张核看后，停在第一段检查点回报。第二段按总控续做词执行。
