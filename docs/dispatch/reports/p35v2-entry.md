# P3.5-W4-S4 · 乘车录入重做交接报告

- **Status**：`BLOCKED`
- **Branch**：`feat/p35v2-entry`
- **Base Commit**：`5094a31345b80da6f20d49b4f75fd256abc85523`
- **Head Commit**：代码基线为上述完整 SHA。回执另附本报告提交的完整 HEAD。
- **Model Used**：Codex（会话环境标识 GPT-6，未提供可核验的 Sol 档位标识）
- **工作树**：`E:\Workteree\SENKIRO\p35v2-entry`
- **集成目标**：`integration/phase-3.5`

## 1. 写入范围

本次仅提交 `docs/dispatch/reports/p35v2-entry.md`，属于派单写区。

## 2. 开工基线与阻塞

- 开工时工作树已存在，路径与分支符合派单。功能分支和集成分支均在 `5094a31345b80da6f20d49b4f75fd256abc85523`，开工状态干净。已将该工作树附加到当前 Codex 会话。
- 已读完整派单、第二轮总览、Morii 的第二轮反馈原文与交接规程。基线与反馈体验版 `a489c20` 在 `apps/web` 和 `packages` 下无差异。
- [JourneyWorkspace.tsx](../../../apps/web/src/features/journey/JourneyWorkspace.tsx#L156) 仅在没有 Route 草稿时渲染 `RideEntryComposer`。[有 Route 草稿时](../../../apps/web/src/features/journey/JourneyWorkspace.tsx#L209)，它将完整分段交给 `ManualRideComposer`。要让 Route 草稿进入重做后的同一录入流程，并直接打开第 3 步，需要修改写区外的 `JourneyWorkspace.tsx` 做最小接线。
- [现有录入单测](../../../apps/web/tests/mvpr-journey/ride-entry.test.tsx#L225) 明确查找并操作首步「线路或服务」。派单要求删除该首步并通过根目录单测。需授权修改该单测文件以迁移交互，继续验证环线、同名站及其余原有行为，并补充本单所需的单测。派单列出的 E2E 文件属于写区。

## 3. 验证记录

| 轮次 | 命令 | 结果 |
| --- | --- | --- |
| 首跑 | `git rev-parse --show-toplevel`、`git branch --show-current`、`git rev-parse HEAD`、`git status --porcelain=v1` | 退出 `0`，确认路径、分支、HEAD 和干净状态 |
| 首跑 | `pnpm install --frozen-lockfile` | 退出 `0`，覆盖 15 个工作区项目，锁文件无需更新 |
| 首跑 | `git diff --name-only a489c20 HEAD -- apps/web packages` | 退出 `0`，无输出 |
| 首跑 | PowerShell 批量源码定位 | 退出 `1`，命令使用了 PowerShell 不支持的花括号文件路径语法，源码定位未执行 |
| 复跑 | PowerShell 显式传入两个选点组件路径，执行源码定位及 `git status --porcelain=v1` | 退出 `0`，核对了入口分流、原测试和 Route 选点组件位置，安装后工作树仍干净 |
| 首跑 | `git diff --cached --check` | 退出 `2`，报告末尾多出空行 |
| 复跑 | `git diff --cached --check` | 退出 `0`，已修正报告末尾空行 |

未运行候选筛选与排序、分段、两类预填或保存一致性单测，未运行 `pnpm check`、`pnpm test`、`pnpm build` 和 E2E 四配置，也未实拍。当前只完成开工检查与只读接线核对。

## 4. Contract Requests

目前申请扩写两个列明的源码和测试文件。现有 Route 草稿与乘车写入契约可用于接线，未申请新增依赖或更改存储契约。

## 5. 开源与真实性自查

本次仅提交文档。未引入数据、素材或密钥。

## 6. 恢复指令

总控授权 `apps/web/src/features/journey/JourneyWorkspace.tsx` 和 `apps/web/tests/mvpr-journey/ride-entry.test.tsx` 后，从本报告提交继续。沿用 Route 的站点选取、既有分段及保存接口。迁移原有单测交互，按原派单完整验证并逐张核看实拍，更新此报告后回交。
