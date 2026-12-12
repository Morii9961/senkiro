# P3.5-W4-S7 · 去掉特征表与 Blender 精模 · 第一段检查点

- **Status**: `CHECKPOINT`（第一段验收通过，按要求停在此处，整单待第二段）
- **Branch**: `feat/p35v2-vehicles` → `integration/phase-3.5`
- **Worktree**: `E:\Workteree\SENKIRO\p35v2-vehicles`
- **Base Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（开工干净）
- **Head Commit**: `110075a6105378bfa82ec0da19a16a1d0d4dcdca`（第一段代码与单测，随后仅更新本报告）
- **Model Used**: Codex（会话可见 GPT-6，未独立确认 GPT-6.3 Astra 子版本）

## 1. Owned Paths Check

YES。集成树 `w4-s7-vehicles.md` 末节已批准迁移六系特征表断言。相对开工基线，`git diff --name-only 5094a31345b80da6f20d49b4f75fd256abc85523...HEAD` 仅列出以下五个文件。

- `apps/web/src/features/vehicles/VehicleDetailPanel.tsx`
- `apps/web/src/features/vehicles/vehicles-messages.ts`
- `apps/web/src/features/vehicles/vehicles.module.css`
- `apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx`
- `docs/dispatch/reports/p35v2-vehicles.md`

## 2. Milestones Completed

- [x] 开工时核对工作树、分支、HEAD 和干净状态，读集成树派单、总览、原话和交接规程，完成冻结安装。旧测试冲突在 `4cb2989a60f1b57911b1a6a79ab160b4c6158623` 记录。收到单测批复后从该干净提交续做。
- [x] 删除详情特征表及其专用样式、中日英文文案。保留底层数据和列表辨认提示。223、225 系独立显示原快速辨认对照，其他车系不显示。
- [x] 单测仅改第 93 行用例名及原 147–149 行，逐系检查表容器、特征行和标题均不存在。原 151–155 行条件断言、其余断言和超时未改。
- [ ] 第二段尚未开始。未变更模型、加载管线、依赖或 WebGL 回退。

## 3. Verification Results (Real Runs Only)

### 首跑

| 命令或操作 | 退出码 | 结果 |
| --- | --- | --- |
| `git rev-parse --show-toplevel --abbrev-ref HEAD`、`git rev-parse HEAD`、`git --no-optional-locks status --porcelain=v1 -b -uall` | 各 0 | 基线如上 |
| `pnpm install --frozen-lockfile` | 0 | 复用 207 个包，无锁文件变化 |
| `code --new-window "E:\Workteree\SENKIRO\p35v2-vehicles"` | 0 | 启动命令成功。另一次只读检索与窗口标题查询组合命令退出 1，未取得标题 |
| `pnpm --filter @senkiro/web exec vitest run tests/mvpr-vehicles/vehicles-mvpr.test.tsx tests/journey-vehicles/vehicles-catalog.test.tsx` | 0 | 两文件，7/7 |
| `pnpm check` | 0 | Biome 639 个文件，类型检查 14/14，13 项缓存 |
| `pnpm test` | 0 | 27/27 个任务，26 项缓存。含缓存合计 1,151 项单测通过，其中 Web 本次执行 250/250 |
| `pnpm build` | 0 | 14/14，13 项缓存。Web 有分块大小提示，未改阈值 |
| PowerShell 在 `apps/web` 通过 `node --input-type=module` 调用 Vite preview 与 Playwright Chromium | 0 | 生产构建，127.0.0.1 端口 27587，1440 × 1000，两张均已打开核看 |
| `$env:SENKIRO_E2E_PORT='27577'` 后 `pnpm --filter @senkiro/web exec playwright test` | 0 | 完整四配置一次，153/153，17.1 分钟。Chromium 83，Chromium 软件渲染 12，Firefox 29，WebKit 29 |
| `git diff --cached --check`、`git log -1 --format="%(trailers)"` | 各 0 | 代码提交仅一行 Codex 共同作者 |

### 复跑

安装后及续做前复核 HEAD、分支和状态均退出 0。专项单测、根目录三项、实拍与全量 E2E 均无复跑。

### 实拍核读

本地证据在工作树 `apps/web/playwright-report/p35v2-vehicles/`，按仓库规则忽略，未提交图片。两页照片均加载成功，无页面异常，详情横向溢出 0 px。

- `225-light.png` 浅色，照片署名后独立显示 223 与 225 系三行对照，随后为规格、线路和实乘确认。
- `281-dark.png` 深色，照片署名后直接显示规格、线路和实乘确认，无特征表和快速辨认对照。

## 4. Contract Requests

无。旧单测写区已批复，未新增依赖或修改契约。

## 5. Open-Source & Honesty Self-Check

未提交密钥、原始数据、截图或第三方资产。未改变车辆事实、许可署名或票据逻辑。

## 6. Resume Instructions

等总控发第二段续做词后，先用 PowerShell 运行 `& 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe' --version`。总控记录为 5.3.1，本段未调用 Blender。按 W3-S4 调研与续做词确认资产写区、京阪 8000 系试点及预算，试点对比获批后再扩展。未合并或推送。
