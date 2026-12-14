# P3.5-W5-S2 · E2E 统一与稳定性

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W5-S2 | 第二轮验收前置：全浏览器覆盖与已知偶发问题 | Codex Sol | `E:\Workteree\SENKIRO\p35v2-e2e-unify` / `feat/p35v2-e2e-unify` |

**来由**　W4 各单新建的 `p35v2-*.spec.ts` 只在 chromium 上跑（`playwright.config.ts` 的 firefox / webkit / chromium-software 只匹配 `exit-gate-[123]` 并按 `@cross`、`@render` 过滤）。另有几项各单推给 W5 的稳定性与小问题。

**现状（总控 2026-12-14 实读，集成线 `dc3a10d`）**
- `apps/web/playwright.config.ts` 第 49 行 `EXIT_GATES = /exit-gate-[123]\.spec\.ts$/`，跨浏览器项目用 `testMatch: EXIT_GATES` + `grep: /@cross/`，软件渲染用 `grep: /@render/`。
- 已知偶发：WebKit `exit-gate-1.spec.ts` 京都 Hub「pageerror: … due to access control checks」（blob URL，W4-S3 合入时 A/B 判为与 S3 无关，约 1/5）；Firefox `exit-gate-1.spec.ts:166` 结束时 `browserContext.close: Protocol error (Browser.removeBrowserContext)`（定点重复 5 次全过）。
- ui-kit `DrawerPanel` 打开时把焦点移到关闭按钮，鼠标打开也显示焦点框（W4-S1 观察到 Route、Journey 半屏都会看到）。
- 车型精模（W4-S7）未测逐车冷加载计时。

**要做的事**
1. 跨浏览器覆盖：让 `p35v2-{atlas,entry,route,tickets,vehicles,symbols-wire}.spec.ts` 中适合跨浏览器的用例在 firefox、webkit 上运行，涉及渲染的在 chromium-software 上运行。做法自定（扩大 `testMatch` 并给用例加 `@cross` / `@render` 标签，或其他）；只改标签和必要的等待，不改用例要验证的行为。`p35v2-layout.spec.ts`（W4-S1 R1 中）和 `p35v2-footprint.spec.ts`（W5-S3）不在本单，留给那两单自己加标签；`p35v2-symbols-wire.spec.ts` 等 W5-S1 合入后再加。
2. WebKit 京都 Hub blob 偶发：找根因（测试还是应用），修好；`--repeat-each=20` 全过。若根因在 `features/station-3d` 等应用代码里，先报总控再改。
3. Firefox 关闭上下文的协议错误：查是否为 Playwright / Firefox 已知问题；若只能在 fixture 层面兜住，写明依据，不吞掉测试本身的失败。
4. `DrawerPanel` 焦点框：保留“打开时焦点移入”的可访问性行为，只让指针打开时不显示焦点框（例如 `:focus-visible`），键盘打开照旧显示。
5. `bundle.spec.ts`：核对 W4 各单之后入口与懒加载分块的预算仍然成立，数字写进报告；超预算先请示。
6. 车型冷加载计时：生产构建下六款车各测一次冷加载（GLB + Draco 解码到首帧），写进报告，不设门槛。

**ownedPaths**
- `apps/web/playwright.config.ts`、`apps/web/tests/e2e/bundle.spec.ts`、`apps/web/tests/e2e/console-errors.ts`
- `apps/web/tests/e2e/exit-gate-1.spec.ts`（只为第 2、3 条）
- `apps/web/tests/e2e/p35v2-{atlas,entry,route,tickets,vehicles}.spec.ts`（只加标签和必要的等待）
- `packages/ui-kit/src/components/DrawerPanel.*` 与 `packages/ui-kit/tests/` 中对应单测
- 新建 `apps/web/tests/e2e/p35v2-e2e-unify.spec.ts`（若需要）
- 报告：`docs/dispatch/reports/p35v2-e2e-unify.md`

写区外改动一律先停下请示。

**验收**
- WebKit `exit-gate-1.spec.ts` 京都 Hub 用例 `--repeat-each=20` 全过；Firefox `exit-gate-1.spec.ts:166` `--repeat-each=10` 全过。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；四配置全量 E2E 两轮，报告列出每个项目的用例数（应比 `dc3a10d` 时多出 firefox / webkit / software 上的 p35v2 用例）。
- 首跑与复跑分开记录；不放宽超时和断言。

## 独立窗口启动词（总控定稿，Morii 转贴给 Codex）

```text
你负责 SENKIRO Phase 3.5 第二轮 P3.5-W5-S2「E2E 统一与稳定性」，执行模型 Codex Sol（若窗口不是 Sol，先停下告诉 Morii）。在 E:\Workteree\SENKIRO\p35v2-e2e-unify 工作，分支 feat/p35v2-e2e-unify。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-e2e-unify" feat/p35v2-e2e-unify 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w5-s2-e2e-unify.md 全文、同目录 README.md 与 docs/dispatch/HANDOFF_PROTOCOL.md。
只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖时，先停下回报。Playwright 在 PowerShell 里跑，用 SENKIRO_E2E_PORT 指定一个空闲端口。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行。提交后用 git log -1 --format=%(trailers) 核对。报告 Model Used 写实际看到的模型标识。
完成后提交 docs/dispatch/reports/p35v2-e2e-unify.md，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 开工补充（总控 2026-12-14）

W5-S1（`bbb1ee5`）、W5-S3（`cee6b14`）已合入。开工时先 `git merge origin/integration/phase-3.5` 再安装依赖。第 1 条跨浏览器覆盖的范围扩大为 `p35v2-{atlas,entry,route,tickets,vehicles,symbols-wire,layout,footprint}.spec.ts`，这八份都可以加 `@cross` / `@render` 标签和必要的等待，不改它们要验证的行为。Morii 转贴的启动词已含这一补充。
