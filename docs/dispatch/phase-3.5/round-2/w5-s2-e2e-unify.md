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

## 首次回交与续做批复（总控 2026-12-14）

原窗口回交 `BLOCKED`，基线 `a6c7867`，候选 `dbee858`，报告 `e6631c92102102e7958983aaa4c5d8ea5987978a`。14 个 Git 文件均在补充后的写区内。总控复核两份 Playwright JSON 和失败日志。首跑 292 过、2 跳过、4 失败，复跑中断，恢复后 292 过、2 跳过、1 失败，下一轮未启动。定点 8/8 不计入全量。暂不合入，W5-S4 继续等待。

1. 批准原 Sol 窗口从该 HEAD 续做。先用已有生产构建，PowerShell 指定独立空闲端口，按原顺序运行完整 WebKit 项目并保留失败 trace。首跑第 59 条阪急记号等待 Route 结果超时，恢复后第 55 条旧 `/tickets` 在 `toBeChecked()` 处耗尽整项 90 秒。两轮各自都在 worker 3 运行到此处，两次失败是否同源待查。对照前序布局用例、导航、模块和 Worker 加载、页面错误及断言耗时。必要时按原顺序在四配置全量中取证。保留旧地址、选中态、410 日元票价及记号断言。不得延长超时、增加重试、改序或过滤失败用例。需要改应用或共享辅助文件先报总控。
2. 两轮 Gate 3 日志均记录本机 WebKit 为 `memory-fallback`。不接受按浏览器全局过滤 `@opfs`。仅追加授权在 `p35v2-tickets.spec.ts` 中按当前上下文实测存储模式区分覆盖。只有 WebKit 明确回退到内存时，才可将确需跨刷新持久化的检查单列并显式报告跳过原因。其他票面、导出和恢复预览检查仍执行，未知模式不得跳过。支持 OPFS 时保留所有原断言，其他项目覆盖不减。报告分列各项目收集、通过、跳过及原因、失败数。
3. 已记录 Turbo 写入 main 检出下的共享缓存。不得清理或继续写入该目录。重跑根命令前先将缓存定向到本单独立目录并用只读预演核实路径，无法确认时停在根命令之前回报。仅做浏览器诊断时不触发 Turbo。
4. 最终候选按原验收执行，四配置全量两轮均须通过，首跑、中断、复跑分别保留。若再阻塞，附失败 trace 路径、阶段耗时和所需最小写区。仅由总控合并和推送。

### 原窗口续做词（Morii 转贴）

```text
P3.5-W5-S2，Codex Sol 原窗口续做。核对 E:\Workteree\SENKIRO\p35v2-e2e-unify、feat/p35v2-e2e-unify、干净 HEAD e6631c92102102e7958983aaa4c5d8ea5987978a。先读 E:\SENKIRO\worktrees\integration-phase-3.5\docs\dispatch\phase-3.5\round-2\w5-s2-e2e-unify.md 末尾「首次回交与续做批复」，按四条执行，保留原报告记录。不改 main，不越界，不放宽断言、超时或重试。每笔新提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，逐笔核对 trailers。回交状态、完整 HEAD、报告路径、验证结果和未测项，由 Morii 转贴给总控。
```

## 第二次回交与临时诊断批复（总控 2026-12-14）

`6a3ca50a8338cc4d865a40b94df08a4a42564309` 回交 BLOCKED。新增 `5ffc061` 和 `6a3ca50` 仅改配置、票券 spec 和报告，均只署 Codex。总控核对两个 JSON 和失败 trace。原序 WebKit 运行的是调整前的 68 项，67 过、1 失败。调整后票券定点 13 过、2 条按需截图跳过，WebKit 4/4，三条内存回退仅跳过跨刷新步骤，接受此处理。新候选报告收集 298 项，两轮四配置尚未启动。维持阻塞，S4 等待。

第 55 条旧地址通过。第 59 条阪急记号用例的第二次导航进入新干线页面。Worker 脚本在 +0.663 秒发起请求，约 4.4 毫秒返回 304。trace 在 +0.786 至 +15.911 秒间没有新网络请求，+15.909 秒记录 `WebGL: context lost.`，随后请求区域数据。日志缺少画布来源，不能据此认定 WebGL 导致 Worker 延迟或解释历史超时。

### 原窗口诊断词（Morii 转贴）

```text
P3.5-W5-S2，Codex Sol 原窗口从 E:\Workteree\SENKIRO\p35v2-e2e-unify、feat/p35v2-e2e-unify、干净 HEAD 6a3ca50a8338cc4d865a40b94df08a4a42564309 续做。总控批准临时追加以下两处写区，仅限观察。

1. apps/web/src/features/atlas/AtlasMapView.tsx 记录文档与画布标识、地图构造前后、load、pagehide、清理和 map.remove 前后、webglcontextlost/restored。区分阪急旧页和新干线新页，未观察到清理时如实记录。不要更改事件默认行为、主动释放上下文或改变地图生命周期。
2. apps/web/src/workers/route.worker.ts 记录模块主体开始、首次收信、实际触发动态导入及完成、建网完成和首次回复。用可跨上下文对齐的时间戳（如 performance.timeOrigin + performance.now()），与导航和 trace 对照。不要改 Worker 协议或加载顺序。
3. 在本单 apps/web 用 pnpm exec vite build 重建诊断版，避开 Turbo。PowerShell 独立端口，按当前 71 项 WebKit 原序保留失败 trace 和阶段日志，对照两次导航及正常样本。保留控制台断言、超时、重试和用例顺序。不得屏蔽 WebGL 错误。诊断轮不计入正式验收。
4. 仅撤除自己加的诊断改动，核对两文件对起点零差异，再重建无探针产物。不得提交探针。保留原报告，补充时间线、证据路径、能确认和不能确认的结论。应用修复或扩大写区先回报最小方案，未获批不得实施。原写区内若已定位且仅需已批准的等待调整，按原门禁继续，根命令先核实 Turbo 隔离，最终候选仍需两轮四配置全量通过。不要动 main。
每笔新提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，逐笔核对 trailers。状态、完整 HEAD 和报告由 Morii 转贴给总控，不合并、不推送。
```

## 第三次回交与对照实验批复（总控 2026-12-15）

`2fd9581c0a2b2624db3eaf691e5f2972f57f3e49` 仅提交报告，只署 Codex。两处应用探针已撤除。总控核对首跑日志、复跑 JSON 和两份 trace，维持 BLOCKED。首跑至第 53 条中断（52 过、1 失败，无最终退出码），第 52 条两个初始 Range 请求均无响应记录。复跑退出 1（70/71），第 54 条的 52 个 PMTiles 请求全部返回 206，同一 Atlas 画布丢失上下文并在约 276 ms 后恢复，同时出现片元着色器异常。第 55、59 条已换 Playwright worker，仍不足以解释历史 Route 超时。正式两轮尚未开始。

**批准预览服务临时观测和隔离的着色器对照实验。暂不批准持久化依赖补丁。** 本仓从 `maplibre-gl` 导入，5.24.1 的入口为 `dist/maplibre-gl.js`。实读发布文件与 `src/webgl/program.ts` 均在创建片元着色器后检查上下文，编译失败处分支直接抛错。丢失事件出现时的状态不能证明编译失败分支当时已能读到丢失。即使消除伴随异常，原生控制台错误仍会触发门禁。

### 原窗口执行范围

1. **先观测原版。** 临时追加 `apps/web/vite.config.ts`，在预览服务处理请求前被动记录 `/tiles/` 和 `/assets/` 下 PMTiles 的请求标识、到达时间、Range、状态、Content-Range、finish、close 和是否提前断开。观测须先于 `senkiroTiles()` 的处理器，保持原响应、缓存、隔离头和服务逻辑。用原版净构建、独立端口、PowerShell 跑 WebKit 原序，核实两条路径的正常 206 样本，再对齐故障时序。区分未到达、到达未完成、服务端已结束而浏览器未记录三种情况。finish 不能证明浏览器已收到。未复现就注明证据边界。
2. **独立验证编译失败的分支。** 仅在本单 `apps/web/vite.config.ts` 的显式诊断构建和已有 `apps/web/tests/e2e/p35v2-e2e-unify.spec.ts` 内做临时 A/B。可在构建时对实际打包的 MapLibre 入口做内存变换，确认目标分支唯一命中和产物生效。对照原版与仅在片元编译失败且 `isContextLost()` 为真时复用 `failedToCreate` 的版本。用可控的丢失样本和未丢失的真实编译失败对照，核对恢复后可绘制、普通错误仍抛出、原生错误仍可见。区分受控样本与长序列自然复现。不要把模拟结果当作原故障的根因。
3. **保留主问题。** 对照失败前后的地图初始化、按钮等待与上下文丢失时序。优先找能避免原生丢失或长停顿的最小改动。不要过滤错误、禁用 WebGL、调整重试或超时、拆分 worker 或改序凑绿。禁止修改 `node_modules`、共享 store、`pnpm-workspace.yaml`、`pnpm-lock.yaml` 或写入依赖补丁。前次两处应用探针授权已结束。若需正式修复，另报证据、实际生效位置、最小写区和剩余风险。
4. **收尾。** 只撤除本次临时改动，确认两文件相对本次起点无差异，重建无诊断产物。保留报告历史，追加两路证据、首跑与复跑及退出码。诊断不计正式验收，仍需按原要求在最终候选完成两轮四配置。仅应用原已批准范围内且证据支持的修复。根命令先核实 Turbo 缓存隔离，勿动 main。

### 原窗口转贴词

```text
P3.5-W5-S2，Codex Sol 原窗口在 E:\Workteree\SENKIRO\p35v2-e2e-unify，feat/p35v2-e2e-unify，从干净 HEAD 2fd9581c0a2b2624db3eaf691e5f2972f57f3e49 续做。先读 E:\SENKIRO\worktrees\integration-phase-3.5\docs\dispatch\phase-3.5\round-2\w5-s2-e2e-unify.md 末尾「第三次回交与对照实验批复」。按四条执行，批准预览服务临时观测及隔离的 MapLibre 对照实验，暂不批持久化补丁。诊断不得入库。新提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，逐笔核对 trailers。状态、完整 HEAD、证据和报告由 Morii 转贴，不合并、不推送。
```

## 第四次回交与 WebKit 诊断批复（总控 2026-12-15）

`cabe3d1431e42e6616655a2b52180169354b34e5` 仅追加报告，署名 Codex，任务树干净。总控核对原序 JSON、服务端日志、失败 trace 和 A/B 日志。WebKit 70/71，第 52 条打开 Route 前地图仍在 loading。请求 29132:1759、29132:1760 在 0–1 ms 内均以 206 正常 finish/close，trace 中都缺响应记录。A/B 各 2/2，B 仅在受控丢失时避免伴随异常，未复现自然故障的原生错误。**本单不移植 B，不改依赖和锁文件，不改 PMTiles 服务逻辑。** Vite 在本单工作树自动生成且清理的临时配置可接受，保留原预览命令。

**补充观察。** 两次第 52 条失败从最后一条页面侧日志到断言返回，分别约 42.9 秒和 44.6 秒。最新一轮最后一条是 MapLibre 在样式尚未加载时重建样式的警告。71 份 trace 中有 64 份含该警告，通过的第 52 条样本也有。日志间隔不能证明页面卡死，警告也不能单独证明根因。

### 续做范围

1. **批准同步取证。** 临时写区为 `apps/web/vite.config.ts`（复用服务端观测）和 `apps/web/tests/e2e/p35v2-layout.spec.ts`（被动观测）。原版净构建、PowerShell 独立端口、WebKit 71 项原序。对齐同一轮的 URL、Range、请求标识与时间。保存服务端到达与 finish/close、WebKit 原始协议中实际可见的响应与完成或失败事件、Playwright 的 response/requestfinished/requestfailed、页面资源完成与地图 load/error。明确各层可见性，不能将 trace 缺记录直接判为丢包。协议日志仅本机留存，报告摘录相关时序。
2. **区分页面停顿和请求等待。** 在第 52 条及相邻对照加低频页面计时、动画帧与测试端独立计时，记录能否持续响应，结合地图事件和第 54、55、59 条的 worker 身份判断。用相同配置的正常样本校验观测有效。不拦截请求、不改缓存、不注入额外网络流量，不改顺序、超时、重试或断言。
3. **有条件的单变量对照。** 若证据指向初始化阶段停顿，准许在本单 `apps/web/src/features/atlas/AtlasMapView.tsx` 临时验证一项假设。构造器已传入 `latestStyle.current`，随后 effect 又调用 `setStyle`。实测确认同一实例、同一初始样式和语言后，才可单独对照省去这次重复调用的效果。保留所有后续真实更新，不改依赖、WebGL、画布销毁或恢复逻辑。若协议证据指向其他环节则跳过此实验。不能凭一次绿灯或警告消失认定修复，正式应用改动须另报。
4. **回交。** 撤除临时改动，核对上述文件与起点零差异，若改过构建输入则重建净版。保留各轮命令及退出码、正常与失败时序、能排除的原因和最小方案。若净版原序通过且未再发现需修复的问题，可直接按原门禁推进两轮四配置，不等下一次批复。诊断轮不计入验收。隔离 Turbo 缓存，勿动 main。维持 BLOCKED 直至满足验收条件。

### 原窗口转贴词（第四次）

```text
P3.5-W5-S2，Codex Sol 原窗口在 E:\Workteree\SENKIRO\p35v2-e2e-unify、feat/p35v2-e2e-unify，从干净 HEAD cabe3d1431e42e6616655a2b52180169354b34e5 续做。先读 E:\SENKIRO\worktrees\integration-phase-3.5\docs\dispatch\phase-3.5\round-2\w5-s2-e2e-unify.md 末尾「第四次回交与 WebKit 诊断批复」。不移植 B，保留原预览命令。按四条批复同步核对协议事件与页面响应，按证据决定是否做初始样式单变量对照。诊断不得入库。新提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，逐笔核对 trailers。经 Morii 转贴状态、完整 HEAD、报告与证据，不合并、不推送。
```

## 第五次回交与跨用例诊断批复（总控 2026-12-15）

`d5859bed69dfb7e04a305fa8dfd771dbb97a998f` 仅追加报告，署名 Codex，工作树干净。总控核对四份 JSON、失败 trace 和部分协议记录。同步观测、净版、样式 A、样式 B 均退出 1，各 70/71，分别在第 56、57、60、56 条失败。A 另有一次 ESM 启动失败，未收集用例。维持 BLOCKED，未合入，正式两轮未开始。

四轮均在 worker 0 失败，此前通过的测试耗时合计约 434–464 秒，失败后切到 worker 1。四份失败 trace 的末两路初始 PMTiles 请求均缺响应记录。A 的车辆详情也复现，B 在跳过首次重复样式调用后仍复现。结束首次样式实验，不改应用、依赖或瓦片服务逻辑。

同步轮及样式 B 轮在故障首个 Range 前，协议各有 56 条 createContext、55 条 deleteContext 命令和 112 次 targetCreated、111 次 targetDestroyed 事件。A 轮对应为 60/59 和 120/119。未见大量未配对的创建记录，不能由此断言底层资源已释放，也不能由换 worker 后通过断定进程泄漏。

### 原窗口续做范围

1. **批准 Route 观测，并覆盖相邻故障。** 本单临时写区为 `apps/web/tests/e2e/p35v2-{layout,route,symbols-wire}.spec.ts` 与 `apps/web/vite.config.ts`，限第 51–60 条对应场景和被动服务端日志。可在已有写区 `apps/web/tests/e2e/console-errors.ts` 共用观测函数，不改错误收集或过滤。按标题和文档标识挂载，跨导航重新识别。同步记录页面计时、动画帧、独立页面求值、测试端计时、地图事件和请求状态，对齐同轮 WebKit 协议与 Vite 时序。避免积压求值，清理监听。原始协议仅本机保留。
2. **两组对照。** 同一净版产物、相同观测和预览参数，PowerShell 独立端口。先跑 WebKit 71 项原序，保留失败 trace。另起独立 WebKit 进程，按原相对顺序单独运行对应第 51–60 条。核对两组标题、worker、浏览器 PID 和序号。短序列仅作对照，不能计入验收或拼接全量。不得在完整序列里主动回收浏览器、拆 worker、改序、跳过、延时、放宽超时或断言。
3. **区分页面响应与协议交付。** 页面心跳若只通过目标协议回传，缺记录不能证明页面停止。留意迟到事件、页面本地累计计数、目标销毁或崩溃。可低频只读采样本次 WebKit 进程树的 CPU 时间、私有内存、句柄和子进程数量，与测试端时钟对齐，不采集其他窗口。缺乏独立证据时写明仍无法区分的环节。
4. **按证据收尾。** 保留首跑、复跑与失败证据。若仍阻塞，回交最小修复方案或下一项能区分假设的实验及判据。撤除本次诊断，核对相对起点零差异。正式修复超原写区另报。净版原序通过且无待修问题时，可按原门禁继续根检查和两轮四配置全量，先核实 Turbo 缓存隔离。诊断均不计入验收，勿动 main。

### 原窗口转贴词（第五次）

```text
P3.5-W5-S2，Codex Sol 原窗口在 E:\Workteree\SENKIRO\p35v2-e2e-unify、feat/p35v2-e2e-unify，从干净 HEAD d5859bed69dfb7e04a305fa8dfd771dbb97a998f 续做。先读 E:\SENKIRO\worktrees\integration-phase-3.5\docs\dispatch\phase-3.5\round-2\w5-s2-e2e-unify.md 末尾「第五次回交与跨用例诊断批复」。批准 Route 与相邻第 51–60 条同步观测，完整原序和新进程短序列分开对照。结束首次 setStyle 实验，不改应用或依赖。严格按四条批复执行，诊断不得入库。每笔新提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，逐笔核对 trailers。经 Morii 转贴状态、完整 HEAD、报告与证据，不合并、不推送。
```

## 第六次批复与 GPU 进程退出取证（2026-12-15）

第五次诊断回交 `db27265d42d2cd18100efd93285ce09880575f7d`，仅更新报告 §9，署名 Codex，工作树干净。维持 BLOCKED。WebKit 原序 71/71、独立短序列 10/10，均退出 0，两轮四配置正式验收仍未开始。

总控核对两组摘要和进程采样。完整轮旧 `/fares` 的可见文档记录了上下文丢失与恢复，帧回调间隔 15.039 秒，丢失后的七次独立页面求值均有回复。新 GPU PID 31988 创建时间距页面记录丢失约 15 ms。旧 PID 35400 的退出时刻、状态均未知，末次私有内存 1564 MiB 不能证明泄漏。短序列未见替换。此次完整轮未发出初始 Range，不能与历史上两路请求已到达且 Runtime 同时沉默的故障合并归因。

### 取证范围与判断条件

1. 批准一次 WebKit 71 项原序诊断。沿用第五次批复的五处临时观测范围、同一净版产物、PowerShell 独立端口，不再重复短序列。只在本机临时目录记录证据，不新增仓库写区。不得改变应用、服务行为、依赖、用例顺序、断言、超时、重试或进程生命周期。
2. 只跟踪由本次 Playwright 启动且经父子关系、进程名、PID 和创建时间确认的 `WebKitGPUProcess`。允许持有仅供查询和等待退出的句柄，独立记录创建、实际退出时间、原始退出状态及替代进程的创建时间。区分退出时间与观察者获知时间，记录采样误差、浏览器或 worker 关闭时间。不能核实身份就不采集，结束即释放句柄。不得读取进程内存、附加调试器、提权或干预进程。
3. 与同轮文档、WebGL 丢失和恢复、帧回调、页面计时、Runtime、Range 事件对齐。若浏览器仍在运行且 GPU 异常退出紧邻丢失或停顿，优先查退出与恢复链。正常退出或仅见 PID 更换不足以认定崩溃。若同一 GPU 进程在历史型 Runtime 和两路 Range 同时沉默期间持续存活，则该样本无需 GPU 重启即可发生，转查 WebContent 与目标协议交付。两种现象分列，避免由时间邻接推断因果。
4. 本轮结束即撤除临时观测并核对零差异。报告补充命令、退出码、时间线和可验证的最小后续方案。未复现、退出码缺失或权限不足时如实回报，不为取得特定结果反复运行。诊断不计正式验收。若无待修问题可继续原定净版门禁，先核实 Turbo 缓存隔离。不得触碰 main。

### 原窗口续做词（第六次）

```text
P3.5-W5-S2，Codex Sol 原窗口从 E:\Workteree\SENKIRO\p35v2-e2e-unify、feat/p35v2-e2e-unify、干净 HEAD db27265d42d2cd18100efd93285ce09880575f7d 续做。先读 E:\SENKIRO\worktrees\integration-phase-3.5\docs\dispatch\phase-3.5\round-2\w5-s2-e2e-unify.md 末尾「第六次批复与 GPU 进程退出取证」。批准一次原序 WebKit 只读退出取证，沿用第五次临时写区，不增加仓库写区。仅跟踪本次测试树内核实身份的 WebKitGPUProcess，按批复区分异常退出、正常退出、持续存活和证据不足。撤除观测，补交时序、退出状态、完整 HEAD 与报告。诊断不计正式验收，不改应用、依赖、门禁或系统配置，不合并、不推送。每笔新提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，逐笔核对 trailers。
```

## 第七次批复与中断补跑（2026-12-15）

第六次回交 `2f93bb7419770447b15df7fda57da7b3fd569565` 仅更新报告 §10，署名 Codex，任务树干净。总控核对启动、进程、协议尾部和恢复日志。首次启动仅清单成功，采样器启动失败。修正后唯一一次实际运行记录到第 9 条通过，16:00:38.642 最后确认 GPU PID 31180 存活，16:00:40.375 最后一条协议回复。未到第 51–60 条，缺最终汇总、Playwright 退出码和 GPU 退出记录。按中断、证据不足登记，不能判断是否复现。五处探针已撤，维持 BLOCKED。

1. **先验证运行器。** 允许在本单临时目录用绝对路径运行一次性隐藏后台辅助进程。先用不启动浏览器、不改工作树的短任务，让启动命令先正常返回，再核对独立日志、已知非零退出码和临时样本清理。模拟启动命令结束不能保证强制中断时仍可恢复。运行器须有明确结束条件，不设常驻服务、计划任务或自动重试，不提权。预演失败先修复运行器，不能确认可靠落盘时停止并回报。
2. **仅补一次。** 确认旧任务已结束、工作树干净、证据前缀与空闲端口独立。按第六次范围执行 WebKit 71 项原序，沿用五处临时观测、单 worker 和原超时断言。按阶段及时落盘启动、进度、GPU 原始状态、替代进程、浏览器关闭、Playwright 真实退出码和清理结果。区分启动器、采样器与测试进程的状态。原窗口监看至结束，连接中断后先查原实例，禁止再启动第二轮。
3. **收尾与判据。** 仅在确认本轮任务已结束后撤除与本轮基线和探针内容完全匹配的临时改动。遇到其他改动保留并回报。核对五文件差异，保留全部旧证据。按第六次判据分别说明第 51–60 条覆盖、同一 GPU 是否持续存活、退出或替换与 WebGL、Runtime、Range 的时间关系。若再中断、退出码缺失或未复现，如实回交，不追加诊断。诊断不计入正式两轮，S4 继续等待。

### 原窗口续做词（第七次）

```text
P3.5-W5-S2，Codex Sol 原窗口在 E:\Workteree\SENKIRO\p35v2-e2e-unify、feat/p35v2-e2e-unify，从干净 HEAD 2f93bb7419770447b15df7fda57da7b3fd569565 续做。先读 E:\SENKIRO\worktrees\integration-phase-3.5\docs\dispatch\phase-3.5\round-2\w5-s2-e2e-unify.md 末尾「第七次批复与中断补跑」和第六次的只读取证边界。先用无浏览器的短任务验证运行器、日志、退出码与清理。通过后仅批准补跑一次原序 WebKit 71 项。不得循环补跑、改变门禁、扩大写区或干预进程。保留旧证据，恢复并核对探针后直接回交状态、完整 HEAD、报告和证据。每笔新提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，逐笔核对 trailers。不合并、不推送。
```

## 第七次回交与预演核对（2026-12-15）

`7d1d3c9f89bee4bb25c9658d1ef76a20bfaf8dcf` 仅追加报告 §11，署名 Codex，工作树干净。启动命令退出 0，运行器 PID 27620 在等待放行 30 秒后退出 1。总控核对 launcher.json、runner-events.jsonl 和 runner-result.json，`payloadExit` 与 `cleanup` 都为空。无浏览器短任务没有执行，预期退出码 23 和清理均未验证。WebKit 补跑尚未启动，无新增 GPU 证据，维持 BLOCKED。

对原始启动记录只读复核，PowerShell 将 `runnerCreation` 自动解析为 DateTime。将该对象转成普通字符串后与原 UTC 文本比较不相等，统一成 UTC 刻度后均为 `639329192508222002`。该结果仅解释时间表示差异，不能代替用仍存活的 PID 验证身份。自动审批拒绝修正后的再次预演，理由为前次失败后重复执行超出授权。

自动审批拒绝后，总控向 Morii 申请一次修正预演和有条件的 WebKit 补跑，批复如下。

## 第八次批复（2026-12-15）

Morii 已授权一次修正后的无浏览器预演。只有预演通过才可使用第七次批复尚未启动的那一次 WebKit 补跑。沿用第六、七次取证与清理边界，保留原证据，使用独立临时目录。预演和补跑均不计入正式验收。

```text
P3.5-W5-S2，Codex Sol 原窗口从 E:\Workteree\SENKIRO\p35v2-e2e-unify、feat/p35v2-e2e-unify、干净 HEAD 7d1d3c9f89bee4bb25c9658d1ef76a20bfaf8dcf 续做。Morii 已在总控会话对“是否允许 S2 原窗口修正后再执行一次无浏览器预演，通过后再补跑一次 WebKit？”答复“继续”。这是对上次自动审批拒绝后复验范围的明确授权。请现在执行一次修正后的无浏览器预演，通过后只补跑一次 WebKit 71 项原序诊断。先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5\docs\dispatch\phase-3.5\round-2\w5-s2-e2e-unify.md 末尾第八次批复。按 UTC 刻度核对存活 PID 的创建时间，核验与放行衔接在同一脚本中，避免把 30 秒窗口耗在两次人工或工具调用之间。保留身份核验，独立记录日志、短任务实际退出码 23 和样本清理，三者全部核实后才补跑。按第六、七次批复只读取证、监看至结束并撤除探针。若审批仍拒绝、预演未通过或补跑中断，停止并回交，不重试。每笔新提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，逐笔核对 trailers。直接回交状态、完整 HEAD、报告与证据。不合并、不推送。
```

## 第八次回交与退出证据复核（2026-12-15）

`5ed3a0ffdc1d8089d80d2a820d34af32028895a8` 仅追加报告 §12，署名 Codex，五处临时改动已撤，工作树干净。修正预演通过，短任务和后台运行器均按预期退出 23，清理成功。授权的一次补跑已用完，维持 BLOCKED，未合入。

- 原序 WebKit 用时 624.754 秒，退出 1，70 过、0 跳过、1 失败。第 51–60 条通过。清单有 14 个非 ASCII 标题转码异常，运行器另报 1。总控核对两份 JSON 的 71 个用例 ID、文件、行号和项目顺序均一致，原窗口与既有 UTF-8 清单的标题复核也一致。
- 第 67 条车辆图库等待 N700S 精模时仅见静态 SVG，GLB 和 Draco 请求均为 200。GPU PID 22032 于北京时间 17:53:22.614 以 `0xC0000005` 退出，比旧浏览器开始关闭早 14.922 秒。对照进程 PID 38988 在新浏览器开始关闭后以 0 退出。已确认本轮存在异常退出，不能认定 N700S 导致崩溃，也不能归因到历史 Route 停顿。
- 总控只读核对事发前 20 秒至后 4 分钟的 Windows Application Error、Windows Error Reporting 及可用的 WER 存档与队列，未找到匹配 WebKitGPUProcess 的记录。现有证据无法确认故障模块、异常偏移或调用栈。未读取转储或改变系统配置。

本轮不追加运行，不放宽精模和控制台断言。下一项建议在新进程中单独对照第 67 条并记录 GPU 生命周期，区分车辆连续切换触发与长序列累积影响。该实验尚未授权。正式两轮四配置和本轮根检查均未启动，W5-S4 继续等待。

## 第九次批复（2026-12-15）

Morii 要求继续修复。由原窗口在本单工作树实施。此前一次性预演和补跑已结案，本次批准修复所需的独立对照、回归和原门禁。保持测试覆盖，不能把 GPU 进程异常退出当作通过。写区按下列批复，其中 rolling-stock 的两个文件为 `packages/rolling-stock/src/scene/RollingStockSceneController.ts` 和 `packages/rolling-stock/src/ui/RollingStockStage.tsx`。

```text
P3.5-W5-S2 第九次批复。Morii 已指示“继续，赶快把这个问题修复了”。Codex Sol 原窗口立即进入修复和验证，不停在只提交诊断报告。E:\Workteree\SENKIRO\p35v2-e2e-unify，feat/p35v2-e2e-unify，核对干净 HEAD 5ed3a0ffdc1d8089d80d2a820d34af32028895a8。旧的一次性补跑已结束，此为新的修复任务，批准必要的针对性验证、WebKit 原序和正式验收。总控已核查对应 Application Error/WER，无匹配故障模块，无需重查。
1. 优先在净版独立新进程跑 WebKit p35v2-vehicles.spec.ts:39 原图库（第 67 条），同时利用上次长序列失败和早期短/长通过样本。根因优先查整个长序列共用的 WebGL 生命周期。总控发现 apps/web/src/features/atlas/AtlasMapLayer.tsx 的 hasWebGL 每次挂载创建真实临时上下文后未明确释放，MapLibre 随后再创建一个。验证这个可修的资源管理问题。还要留意文档关闭时清理、车型 dispose 与连续切换。不把未证实的推断当作根因。
2. 在原写区基础上批准有证据支持的最小正式修复及回归测试：apps/web/src/features/atlas/{AtlasMapLayer,AtlasMapView}.tsx，apps/web/tests/mvpr-map/atlas-camera.test.tsx 或新建 apps/web/tests/p35v2-webgl-lifecycle.test.tsx，packages/rolling-stock/src/scene/RollingStockSceneController.ts、src/ui/RollingStockStage.tsx 和该包对应 tests，apps/web/tests/e2e/p35v2-vehicles.spec.ts 仅补强覆盖。不要同时盲改多处。若选择释放临时 WebGL 探测上下文，保持不支持扩展、无 WebGL 和 SSR 路径，严禁释放活跃地图上下文。只针对已核实的行为。保留现有软件/无 WebGL 回退和精模、渲染、错误断言。
3. 针对性回归、重建生产版、原序 WebKit 71 项，保留只读 GPU 退出观测，防止绿灯隐藏异常退出。若实证仅 Windows WebKit 跨测试进程累积且应用最小修复未解决，允许诊断比较官方支持的 Windows WebKit 测试进程隔离，保持同一项目、全部原用例原序、等价配置、原超时断言及 GPU，不得为过关定点重启或重试。正式改变测试隔离策略前把对照、影响与具体方案直接报总控，其他写区和依赖同样先报。不得跳过、屏蔽错误、强制降级或拆分拼接全量。
4. 修复通过后直接跑原定根检查、测试、构建、四配置全量两轮，先把 Turbo 缓存明确隔离至本单并核对；若共享缓存有风险，直接在任务树用版本支持的显式独立 cache-dir 完成等价命令并记录。不动 main、不更改系统或第三方依赖。修复点提交后先直接发阶段进展给总控，随后继续验证，别等批复。首跑和复跑分记，完成后提交更新报告并直接回交。每笔新提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，核对 trailers。不合并、不推送。
```

## Windows WebKit 隔离批复（2026-12-16）

Sol 提交 `a46a306`，仅释放探测 WebGL 能力时创建的临时上下文。两条释放回归在修复前失败，修复后地图测试 14/14、WebKit 车辆定点 5/5。第九次原序 70/71，退出 1。第 57 条 Route 失败，GPU 39964 于北京时间 12 月 15 日 21:35:05.897 退出，状态 `0xC0000005`。浏览器 42340 于 21:35:52.553 才开始关闭。探测上下文修复仍不足以防止这次异常退出。

总控已直发以下条件。Sol 先通过小样本检验进程边界，再用相同产物对照，满足全部条件后直接进入正式修复和验收。

- 诊断对照仅针对 Windows WebKit。使用 Playwright 的 worker 级选项，按 spec 文件隔离。核对文件内复用进程、跨文件切换进程。
- 正式写区增列 `apps/web/tests/e2e/webkit-isolation.ts` 或一个同用途文件。允许 `apps/web/playwright.config.ts`、`apps/web/tests/e2e/exit-gate-[123].spec.ts` 及已匹配的 `p35v2-*.spec.ts` 做必要的 fixture 接线。
- 相同项目、单 worker、71 项原序全过，GPU 无异常退出，未见原生上下文丢失。保留跨页会话、渲染路径、断言和超时，不跳过、不重试、不按故障位置重启。核对四配置清单，按第九次批复跑根门禁和两轮全量。
- 如对照不通过、正式实现与对照不等价或需要扩大写区，先报总控。记录长时间共用同一浏览器进程的残余风险。

### 正式接线范围修订

本地 Playwright 在绑定项目前计算文件的 worker 分组。若只给 WebKit 分组，原方案需要在运行时派生测试副本、改写导入并联接资产和依赖目录。总控已同意直接使用原文件和共用 fixture。Windows 上参与这 12 份 spec 的四个项目均可按文件隔离，其他系统沿用原行为。四项目的覆盖范围、顺序、断言、超时、渲染和单用例内的会话语义不变。两轮全量核对实际分组、WebKit GPU 退出和耗时。正式实现不生成镜像。

### 隔离对照和正式候选

WebKit 对照原序 71/71，退出 0，耗时 590.685 秒。12 份文件分别使用 12 个浏览器进程，文件内复用。12 个 GPU 子进程均正常退出，未见原生上下文丢失。该对照不计入正式两轮。

Sol 提交 `f0006fe8586a17ddf1de835de42c83d7d71e3bd3`。12 份原 spec 直接接入 `apps/web/tests/e2e/windows-spec-isolation.ts`，在 Windows 以文件 URL 为 worker 级选项值。四项目清单 127 / 29 / 71 / 71，合计 298，标题及顺序不变。长时间复用单个 WebKit 进程时的异常退出原因仍未知。

## 线路图标用例批复（2026-12-16）

`f0006fe` 全量首轮第 190 条在 Firefox 失败。总控核对 trace，同页同一 `official-symbols/kintetsu/icon_line_a.svg` 先返回 200，随后缓存校验返回 304。原用例要求每个图标响应都是 200。

批准仅在 `apps/web/tests/e2e/p35v2-atlas.spec.ts` 的站号官方图标用例中，于导航前用 `page.route` 和 `route.continue()` 设置冷缓存条件。透传真实请求，不改请求、响应或 200、解码、可访问性等断言。原失败单列，Firefox 定点对照后，最终候选重跑根门禁及两轮四配置。

首轮实跑 295 通过、2 项按需截图跳过、1 项失败，退出 1。WebKit 71/71，12 个 worker 中有 11 个取得 GPU 句柄并记录正常退出，另一个短进程未取得句柄。

## Chromium 保序批复（2026-12-16）

首轮四项目收集顺序未变，Chromium 实跑时 Playwright 把 3 份共用初始 worker 的文件提前。批准 `apps/web/tests/e2e/{exit-gate-3-data,museum-face,route}.spec.ts` 仅接入同一 helper，独立提交。Windows 上合计 15 份文件使用文件级隔离，开头的 5 份仍共用原 worker。按两轮实际执行时间核对四项目顺序。

Sol 提交冷缓存修复 `ff49a90` 和保序修复 `29109d6`。Firefox 图标用例修复前 6/10，4 次因 304 失败。冷缓存验证 10/10，原有断言全部保留。10 份 trace 中近铁 SVG 已完成的 14 条响应均为 200，另有 1 条发出后无响应状态，不计为 200。最终候选 `29109d68658fa2e10a65742c0d4717e683907f8e`。

## 验收：合入（2026-12-16）

Codex Sol 回交 `5cf5e374095d19272648e750172ada1431178e97`，相对验收代码 `29109d6` 只改[交接报告第 13 节](../../reports/p35v2-e2e-unify.md#13-第九次批复与正式验收2026-12-15-至-16)。总控核对实际窗口、16 笔提交的唯一 Codex 署名和 22 个文件的写区。合并预检无冲突，纯合并提交 `f869acbcfd7db65174751ccac07ed189d35a0322` 与预检树相同，无共同作者行。

| 运行 | 端口 | Chromium | 软件渲染 | Firefox | WebKit | 退出码 | 用时 |
|---|---:|---|---|---|---|---:|---|
| 最终候选首轮 | 27689 | 125 过、2 跳过 | 29/29 | 71/71 | 71/71 | 0 | 1105.150 秒 |
| 最终候选复跑 | 27690 | 125 过、2 跳过 | 29/29 | 71/71 | 71/71 | 0 | 1106.347 秒 |
| 集成线独立验收 | 27452 | 125 过、2 跳过 | 29/29 | 71/71 | 71/71 | 0 | 17.5 分钟 |

两条跳过均为原有票面明暗主题按需截图。候选两轮逐项核对清单和实际开始时间，顺序一致，未重试。两轮共 24 个 WebKit GPU 进程均随关闭正常退出，协议未见上下文丢失。集成线复验未挂 GPU 采样器。最终候选的 WebKit 京都 Hub 20/20、Firefox 原第 166 行用例（现第 169 行）10/10。

集成线在 PowerShell 中运行冻结安装、Biome、Turbo typecheck / test / build、Web Vite 生产构建和 `pnpm exec playwright test --reporter=line`，全部退出 0。根脚本按等价子命令执行，Turbo 显式使用集成树 `.turbo/coord-w5-s2-29109d6` 和 `--cache=local:rw`。15 包 1,263 项 Vitest 全过。集成日志在本机集成树 `docs/status/playwright-report/coord-w5s2-29109d6/`。

长时间复用单个 Windows WebKit 进程的崩溃原因仍未知。未实测非 Windows 分组、真机、线上网络及其他 GPU 的冷加载。W5-S4 另做原话与实拍复核，并在自己的同一代码提交上连续跑三轮。
