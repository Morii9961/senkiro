# P3.5-W5-S2 · E2E 统一与稳定性交接

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35v2-e2e-unify`
- **Base Commit**: `a6c7867a3291bafbfdd9fa66bc1d4124e3b4b2af`
- **Head Commit**: `29109d68658fa2e10a65742c0d4717e683907f8e`（最终候选代码，报告另行提交）
- **Worktree**: `E:\Workteree\SENKIRO\p35v2-e2e-unify`
- **Model Used**: `Codex Sol`（Morii 确认窗口标识，会话侧显示基于 GPT-6 的 Codex）

开工 HEAD 为 `3df1e0ccbde68024ca3601489c6e1f30a012021c`，分支与路径匹配，工作树干净。确认 W5-S1 `bbb1ee5`、W5-S3 `cee6b14` 已在远端跟踪集成线后，快进到上述基线，再冻结锁文件安装。

## 1. 首次写区与阻塞项

Git 文件改动都在 ownedPaths。范围为 `apps/web/playwright.config.ts`、`apps/web/tests/e2e/exit-gate-1.spec.ts`、派单补充的八份 p35v2 测试、`p35v2-e2e-unify.spec.ts`、`DrawerPanel.tsx`、`DrawerPanel.module.css` 和本报告。

从任务工作树执行根目录检查时，Turbo 仍将共享缓存写到 `E:\SENKIRO\.turbo\cache`。核到了本次 Web 类型检查和单测的缓存键 `7aecacf7cbd09820`、`bd32f13ffeee03f3`。发现写入超出任务边界后先回报。Morii 发出续做指令后，使用已有生产构建，直接执行 Playwright，避免再次触发 Turbo 共享缓存写入。

恢复后的完整轮次仍有一条 WebKit Route 兼容入口超时。它和首跑的阪急 Route 启动超时均未在带 trace 的定点复跑中重现，尚未定位全量运行中的触发条件。已按派单的异常回报边界停止。

## 2. 已完成的改动

- 扩大 Playwright 匹配范围，八份 p35v2 spec 均覆盖 Firefox 和 WebKit，地图、3D、票面 PNG 用例同时进入 Chromium 软件渲染项目。三条刷新后仍须保留票夹的用例新增 `@opfs` 标签。在首轮中，Gate 3 日志确认本机 WebKit 使用内存回退，仍在 WebKit 运行票面匹配用例。三条持久化断言继续覆盖 Chromium 和 Firefox，PNG 用例也继续覆盖软件渲染。
- 京都 Hub 的用例可在 Atlas 初始化结束前切换文档。旧页在导航期间新建的 MapLibre blob worker 可能被 WebKit 拒绝，浏览器日志由 Playwright 上报为 `pageerror`。本次令 WebKit 在同组 Hub 测试的跨文档跳转和 reload 前等待旧页地图完成初始渲染，或进入无 WebGL 回退。保留原错误断言和过滤规则。本地自然跑未重复观察到旧现象，机制依据仓库先前 blob 复现及上游同类 XHR 分析。见 [既有 A6 排查](mvpr-stability.md) 和 [Playwright #43120](https://github.com/microsoft/playwright/issues/43120)。
- Firefox 指定用例基线和最终候选各十次均未复现原协议错误，原生 fixture 保持失败传播。同一关闭路径的 Windows 性能问题已有 Firefox r1548 上游更新，具体协议错误仍未与该问题建立同源证据。见 [Playwright #42641](https://github.com/microsoft/playwright/issues/42641) 和 [#42747](https://github.com/microsoft/playwright/pull/42747)。
- WebKit 基线实测鼠标打开 Route 后，自动聚焦的关闭按钮命中 `:focus-visible`。DrawerPanel 保留 Radix 自动聚焦，按打开前的输入方式隐藏指针的初始描边，按键或失焦解除该样式。键盘打开显示描边。

## 3. 实际验证

PowerShell 使用 `SENKIRO_E2E_PORT`。下表的 `PW` 为 `pnpm --filter @senkiro/web exec playwright test`。

| 阶段 | 命令 | 退出码和结果 |
| --- | --- | --- |
| 开工 | `git merge origin/integration/phase-3.5`、`pnpm install --frozen-lockfile` | 均为 0 |
| 基线 | `pnpm build`、`PW bundle.spec.ts --project=chromium` | 均为 0，包体 8/8，端口 27652 |
| 基线 | `PW exit-gate-1.spec.ts --project=webkit --grep 'Kyoto: 4-station complex' --repeat-each=20 --trace=retain-on-failure` | 0，20/20，端口 27652 |
| 基线 | `PW exit-gate-1.spec.ts:166 --project=firefox --repeat-each=10 --trace=retain-on-failure` | 0，10/10，端口 27652 |
| 初版候选 | `pnpm check`、`pnpm test`、`pnpm build` | 均为 0 |
| 初版候选 | `PW p35v2-e2e-unify.spec.ts bundle.spec.ts` | 0，6 条焦点和 8 条包体共 14/14，端口 27653 |
| 初版候选 | `pnpm --filter @senkiro/web exec node --input-type=module`，从标准输入执行冷加载测量 | 0，六款各一次，端口 27653 |
| 全量首跑 | `PW '--reporter=list,json' "--output=$taskOutput"` | 1，292 通过、2 跳过、4 失败，端口 27654 |
| 定点复跑 | `PW p35v2-symbols-wire.spec.ts --project=webkit --grep 'Commons HK mark' --repeat-each=5 --trace=retain-on-failure` | 0，5/5，端口 27655 |
| 最终候选 | `PW exit-gate-1.spec.ts --project=webkit --grep 'Kyoto: 4-station complex' --repeat-each=20` | 0，20/20，端口 27655 |
| 最终候选 | `PW exit-gate-1.spec.ts:166 --project=firefox --repeat-each=10` | 0，10/10，端口 27655 |
| 最终候选 | `pnpm check`、`pnpm test`、`pnpm build` | 均为 0 |
| 全量复跑 | `PW '--reporter=list,json' "--output=$taskOutput"` | 外层进程退出 1073807364，WebKit 尾段输出 0ms 中断失败，未生成最终 JSON，端口 27656 |
| 恢复后的全量 | `PW '--reporter=list,json' "--output=$taskOutput"` | 1，292 通过、2 跳过、1 失败，端口 27660，用时 25.1 分钟 |
| 恢复后的定点排查 | `PW p35v2-route.spec.ts p35v2-symbols-wire.spec.ts --project=webkit --grep 'old /tickets address\|Commons HK mark' --repeat-each=4 --trace=on '--reporter=list,json' "--output=$taskOutput"` | 0，两条各 4/4，共 8/8，端口 27662 |
| 后续一轮 | 同一全量命令 | 因上一轮退出 1，未启动，预定端口 27661 |

首跑的四项失败均在 WebKit。三条票夹断言在 reload 后找不到票，另一条阪急线标用例在 Route 加载阶段超过了原有 45 秒等待时间。阪急用例定点复跑 5/5，后续全量中断前也通过。恢复后完整轮次的唯一失败是 WebKit `p35v2-route.spec.ts:20` 旧 `/tickets` 跳转。页面规范化地址、端点和普通运价选项的可见性断言已执行，随后 `toBeChecked()` 等待耗尽原有 90 秒整项时限，未执行 410 元票价断言。定点 trace 只能说明两条路径在独立运行时成功，无法确认两次全量超时同源。未改变业务断言、超时和重试设置。另有四次诊断调用退出 1，分别是 Vite 预览锁、普通沙箱的浏览器盘点 JSON 解析、PowerShell 拆分根脚本 reporter 参数，以及共用预览的临时 A/B 探测等待元素超时，均不计入全量轮次。

| 项目 | 集成基线收集 | 全量首跑 | 恢复后的完整轮次 |
| --- | ---: | ---: | ---: |
| chromium | 125 | 127（125 通过，2 条按需票面截图跳过） | 127（125 通过，2 跳过） |
| chromium-software | 15 | 29（29 通过） | 29（29 通过） |
| firefox | 31 | 71（71 通过） | 71（71 通过） |
| webkit | 31 | 71（67 通过，4 失败） | 68（67 通过，1 失败） |

`dc3a10d` 到集成基线期间，附加项目的 Playwright 配置与相关门禁 spec 无差异。首跑完整 JSON 在 `%TEMP%\senkiro-w5-s2-full-1.json`，中断轮证据目录是 `%TEMP%\senkiro-w5-s2-full-2`。恢复后完整 JSON 和日志为 `%TEMP%\senkiro-w5-s2-full-4.json`、`%TEMP%\senkiro-w5-s2-full-4.log`，定点 trace 在 `%TEMP%\senkiro-w5-s2-route-traces`。

### 生产包预算

入口静态 JS 为 196.7 KiB gzip，上限 200 KiB。入口 CSS 和 CJK 延迟 CSS 分别为 9.9、6.2 KiB gzip。WOFF2 为 16 个、2.84 MiB，上限 24 个、4 MiB，WOFF 为 0 个。Atlas 关西（含共享数据）、关东分块分别为 201.8、122.9 KiB gzip，AtlasMapView 为 7.4 KiB gzip。Vite 日志中 FootprintMapView 为 3.68 kB gzip，地图共享 vendor 为 280.67 kB gzip，Route/Fare Worker 原始大小为 553.23 kB。现有隔离断言通过。

### 六款车型冷加载

本机 Chrome 159.0.8154.59、RTX 4080 Laptop GPU、生产预览。每辆新建浏览器上下文，从车型目录点击进入，确认 GLB 和 Draco WASM 均通过 HTTP 传输。以完成绘制后的精模三角数首次反映到 DOM 为计时终点，包含该次 DOM 更新。未设置时限。

| 车系 ID 后缀 | GLB 字节 | 点击到首帧 ms | GLB 请求到首帧 ms |
| --- | ---: | ---: | ---: |
| jr-west-223 | 144,868 | 913 | 373 |
| jr-west-225 | 145,520 | 825 | 249 |
| jr-west-281 | 116,764 | 754 | 216 |
| keihan-8000 | 161,684 | 922 | 375 |
| kintetsu-80000 | 124,796 | 906 | 360 |
| shinkansen-n700s | 104,884 | 786 | 240 |

## 4. 契约、自查与恢复

- 无接口或依赖变更。提交范围内无密钥、`.env`、`data/raw/` 或新的数据事实。保留纪念票防误用行为。
- 待验收为最终候选的两轮完整四项目 E2E。未执行真实手机、线上网络、其他 GPU 冷加载或按需票面截图。
- 恢复后先用 `--project=webkit --trace=retain-on-failure` 按原 WebKit 用例顺序保留 Route 偶发证据，记录导航、模块加载和断言耗时。若需改写区外的应用或共享测试代码，先由总控裁定。修复后继续执行两轮完整四配置验收。若需重跑根目录命令，先把 Turbo 缓存定向到任务工作树或临时目录并验证生效。

## 5. 续做批复执行记录（2026-12-14）

续做前在指定任务工作树实读总控批复，分支为 `feat/p35v2-e2e-unify`，HEAD 为 `e6631c92102102e7958983aaa4c5d8ea5987978a`，工作树干净，生产 `dist/index.html` 存在。续做代码提交为 `5ffc0617bf58f892dbc08568c0c9e1886f9172bd`，只改 Playwright 配置和票券 spec。原候选及此前首跑、中断、复跑记录保留如上。

### WebKit 原序诊断

复用原生产构建和原配置，在 PowerShell 确认空闲端口 27664，设置 `SENKIRO_E2E_PORT` 后执行 `PW --project=webkit --trace=retain-on-failure '--reporter=list,json' "--output=$taskOutput"`。退出 `1`，收集 68、通过 67、跳过 0、失败 1，墙钟 18.1 分钟。第 55 条旧 `/tickets` 通过，第 59 条阪急线标失败，之后的用例由新 worker 继续并全部通过。

按 WebKit 项目内序号对照各轮。表中秒数为 JSON 记录的测试耗时之和或单测耗时，包含 Playwright 对该测试记录的阶段。

| 轮次 | 第 1–41 条 | 第 42–54 条布局 | 第 55 条旧地址 | 第 59 条阪急线标 |
| --- | ---: | ---: | --- | --- |
| 首次四配置 | 383.9 s | 106.0 s，单项 7.1–9.6 s | 7.8 s 通过 | 50.9 s 失败，worker 3，Route 结果等待超时 |
| 之前恢复后的四配置 | 395.0 s | 121.1 s，单项 7.5–16.9 s | 95.0 s 失败，worker 3，90 s 整项超时 | 9.8 s 通过，worker 4 |
| 本次 WebKit 原序 | 638.3 s | 206.0 s，单项 10.7–20.8 s | 11.3 s 通过，worker 0 | 30.4 s 失败，worker 0，前 58 条共 891.2 s |

第 59 条失败 trace 的时间以第二次导航起点为零。首次阪急导航 8.696 s，Route 结果等待 2.319 s。第二次新干线导航 0.105 s，结果等待 17.608 s。新文档的 RoutePage 模块约在 +0.192 s 开始请求，HTTP 200 耗时 1.3 ms。Route Worker 脚本约在 +0.663 s 开始请求，HTTP 304 耗时 4.4 ms。约 +15.909 s 出现 `WebGL: context lost.` 控制台错误，约 +15.912 s 才发起 Worker 的区域图和路线数据请求，两个请求均在约 11 ms 内响应。阪急文档在切换前的快照已显示底图就绪。第二个文档先显示底图加载，随后显示就绪。两段业务断言本次均执行到末尾，`afterEach` 的控制台错误断言失败。trace 的浏览器日志没有画布来源信息。

这次捕获了同一长序列位置上的 WebGL 丢失和并行加载停顿，仍无法证明两次历史超时与本次失败同源。Windows 导航相关的类似 WebKit 报告有先例，本次 trace 也不足以确认同一引擎缺陷。见 [WebKit #300457](https://bugs.webkit.org/show_bug.cgi?id=300457)。

- 日志及 JSON：`%TEMP%\senkiro-w5-s2-webkit-sequence.log`、`%TEMP%\senkiro-w5-s2-webkit-sequence.json`。
- 失败 trace：`%TEMP%\senkiro-w5-s2-webkit-sequence\p35v2-symbols-wire-Route-C-ab4e2-ip-for-the-Shinkansen-cross-webkit\trace.zip`。
- 页面和断言快照位于同目录 `error-context.md`。

### 按当前上下文验证票夹

移除项目级 `@opfs` 排除，三条原覆盖进入 WebKit。用现有 `[data-journey-mode]` 读取活动页面的存储模式，恢复票券用例读取恢复目标页面。只有实际浏览器为 WebKit 且属性明确为 `memory-fallback` 时，才单列跳过跨刷新步骤并在 JSON 标出原因。同一页面内仍重新打开收藏册，检查同样的票面属性，再执行导出或恢复预览验证。OPFS 和其他模式保留原 reload 与断言，未知模式不会跳过。原有超时、重试与顺序均保留。

| 命令或阶段 | 退出码和证据 |
| --- | --- |
| `pnpm exec biome check --error-on-warnings apps/web/playwright.config.ts apps/web/tests/e2e/p35v2-tickets.spec.ts` | 首跑 1，只有两处折行格式差异。运行 `pnpm exec biome format --write apps/web/tests/e2e/p35v2-tickets.spec.ts` 后复跑退出 0 |
| `git diff --check` | 0 |
| `PW p35v2-tickets.spec.ts --trace=retain-on-failure '--reporter=list,json' "--output=$taskOutput"`，端口 27665 | 0，13 通过、2 跳过、0 失败，3.3 分钟。JSON 为 `%TEMP%\senkiro-w5-s2-tickets-capability.json` |
| `PW --list --reporter=json` | 0，最终候选四项目 298 条。Chromium 127、软件渲染 29、Firefox 71、WebKit 71 |

| 票券定点项目 | 收集 | 通过 | 跳过用例与原因 | 失败 |
| --- | ---: | ---: | --- | ---: |
| chromium | 6 | 4 | 2，未启用按需票面截图 | 0 |
| chromium-software | 1 | 1 | 0 | 0 |
| firefox | 4 | 4 | 0 | 0 |
| webkit | 4 | 4 | 0。三条跨刷新步骤按实测内存回退单列跳过，其余步骤通过 | 0 |

### 尚待总控裁定

本次只运行浏览器诊断与定点验证，未运行 Turbo 或清理任何共享缓存。历史 `pnpm check`、`pnpm test`、`pnpm build` 退出 0 的记录仍属前一候选。若继续到根目录验收，需先以隔离路径只读预演核实 Turbo 缓存，再运行根命令。

原序 WebKit 仍失败，最终候选的两轮四配置验收未启动，状态为 `BLOCKED`。没有对应用代码或共享辅助文件写入。本次最小追加请求仅供诊断，为 `apps/web/src/features/atlas/AtlasMapView.tsx` 与 `apps/web/src/workers/route.worker.ts`。前者标记各文档画布的创建、释放与上下文丢失，后者标记 Worker 开始处理初始化、数据导入与发出 ready 的时间，区分浏览器调度、画布切换和 Route 启动停顿。需要批准后执行，诊断文件范围外的修复仍须先报。真实设备、线上网络、其他 GPU 冷加载及按需票面截图未测。

## 6. 第二次批复执行记录（2026-12-14 至 15）

从干净的 `6a3ca50a8338cc4d865a40b94df08a4a42564309` 续做。保留票夹覆盖现有实现，只在批准的 AtlasMapView 和 Route Worker 两处加临时观察。Atlas 日志用 `performance.timeOrigin` 标识文档，画布用文档标识和实例序号区分，日志同时带创建时和事件当时的 URL。Worker 记录从模块主体开始到首次回复的阶段，彼此用 `performance.timeOrigin + performance.now()` 对齐。画布事件监听为被动观察。原测试顺序、超时、重试、控制台错误断言和 Worker 协议保留。

| 阶段 | 命令与端口 | 实际结果 |
| --- | --- | --- |
| 探针版构建 | 在 `apps/web` 用 `pnpm exec vite build` | 退出 `0`，在 AtlasMapView 和 route.worker 两个 JS 分块确认探针标记 |
| 诊断首跑 | `PW --project=webkit --trace=on '--reporter=list,json' "--output=$testOutput"`，端口 27666 | 收集 71。日志到第 53 条中断，52 通过、1 失败。没有最终 JSON 或可靠的进程退出码 |
| 原序完整复跑 | 同一命令，复用探针构建，端口 27667 | 退出 `1`，收集 71、通过 70、跳过 0、失败 1，10.3 分钟。保留 71 份 trace，含正常对照 |
| 撤除探针 | `git diff --exit-code 6a3ca50a8338cc4d865a40b94df08a4a42564309 -- apps/web/src/features/atlas/AtlasMapView.tsx apps/web/src/workers/route.worker.ts` | 退出 `0`，两文件零差异 |
| 无探针构建 | 在 `apps/web` 用 `pnpm exec vite build` | 退出 `0`。随后在构建 JS 中搜索 `[w5-s2-probe]`，退出 `1`，无命中 |

### 两处失败与正常对照

**中断轮第 52 条，桌面 Atlas 与 Route 切换用例。** 总耗时 57.5 秒，第一步导航 8.673 秒。尚未打开 Route，原有 45 秒地图 `ready` 断言失败，快照保持 `loading`，本次 trace 中断言动作记录 48.034 秒。地图构造探针前后相隔 93 ms；约 0.28 秒后（按 trace 单调时钟）记录到轨道和底图各一个 `Range: bytes=0-16383` 请求。两个请求的 trace 均无 HTTP 响应和结束时序（status/time 为 -1）。没有观察到地图 `load`、画布丢失或恢复，也没有 Route Worker 启动。相邻正常布局用例第 50 条的两种 PMTiles 请求都返回 206，地图构造后约 1.45 秒触发 `load`。浏览器侧证据无法区分 Vite 未发送响应、传输延迟与 WebKit 未处理响应。

**完整复跑第 54 条，Atlas 窄屏折叠与展开。** 总耗时 22.306 秒。以该用例导航开始为零，地图构造发生在 +5.980 至 +5.999 秒。展开按钮在动作中已定位，等待可见、启用且稳定耗时 15.464 秒。+21.503 秒浏览器报 `WebGL: context lost.`，+21.505 秒抛出 `Could not compile fragment shader: null`。+21.527 秒同一 Atlas 画布 `1797291396978:1` 记录到 `webglcontextlost`，+21.801 秒记录到 `webglcontextrestored`。探针自身时钟上的丢失至恢复是 276 ms。本用例只有一次跨文档导航，故可确认这次是当前 Atlas 页的同一画布。它的 PMTiles 有 52 条 206 响应，未见与第 52 条相同的未完成初始请求。按钮动作随后完成，原 `afterEach` 控制台和页面错误断言失败。

**复跑第 55 条旧 `/tickets` 与第 59 条阪急线标。** 第 54 条失败后更换了 Playwright worker。第 55 条在 worker 1 通过（6.918 秒），普通运价选中态断言 43 ms，Route Worker 从模块主体到首次 `ready` 约 180 ms。第 59 条也在 worker 1 通过（7.832 秒）。其第一次导航 5.576 秒，阪急文档标识为 `1797291448350`，旧地图已 `load`，切走时观察到 `pagehide` 且 `persisted=false`，没有观察到这个旧文档的 React 清理或 `map.remove`。新干线文档标识为 `1797291454973`。相对第二次导航起点，新页约 +0.430 秒开始构造地图，+0.444 秒发起 Worker 脚本请求并在 3.1 ms 后收到 304，+0.522 秒记录到 Worker 模块主体、首次 `init` 和动态导入开始，+0.669 秒收到 Worker 的首次回复日志，+0.812 秒记录到新地图 `load`。两页的画布 ID 不同，本次均未观察到画布丢失或恢复。worker 更换后的通过样本可用于时序对照。

本次确认了同一页 Atlas 画布丢失、着色器异常和恢复的顺序。第 52 条 Range 等待和第 54 条 WebGL 丢失的直接表现不同。之前第 59 条新干线页出现的 WebGL 日志和 Worker 取数间隔，以及两次历史 Route 超时，仍缺乏带身份的复现，不能确认它们同源，也不能把这次第 54 条归到旧页的卸载过程。

### 证据与待裁定方案

- 中断轮日志为 `%TEMP%\senkiro-w5-s2-webkit-probed.log`，失败 trace 为 `%TEMP%\senkiro-w5-s2-webkit-probed\p35v2-layout-Atlas-full-th-6c048-d-Back-returns-cross-render-webkit\trace.zip`。
- 完整复跑日志及 JSON 为 `%TEMP%\senkiro-w5-s2-webkit-probed-replay.log`、`%TEMP%\senkiro-w5-s2-webkit-probed-replay.json`，第 54 条失败 trace 为 `%TEMP%\senkiro-w5-s2-webkit-probed-replay\p35v2-layout-narrow-screen-ef494--and-brings-them-back-cross-webkit\trace.zip`。同层各用例目录保留完整通过样本。
- 探针构建日志为 `%TEMP%\senkiro-w5-s2-webkit-probed-build.log`，净版构建日志为 `%TEMP%\senkiro-w5-s2-webkit-probed-replay-clean-build.log`。

**最小修复方案，待总控裁定。** 已安装的 MapLibre 5.24.1 在 `src/webgl/program.ts` 创建 shader 后检查 `isContextLost()`，之后的片元着色器编译失败分支直接抛错。先验证丢失发生在创建检查和编译结果之间的情形。若复现，只在片元着色器的编译失败分支复查实测的 `isContextLost()`，丢失时走现有 `failedToCreate` 与上下文恢复流程。非丢失的 shader 编译错误和浏览器 `WebGL: context lost.` 原日志均继续报告。若需要本仓持久化该依赖补丁，追加写区为 `pnpm-workspace.yaml`、`pnpm-lock.yaml` 和一份 MapLibre 5.24.1 的 pnpm patch，回归测试沿用本单已拥有的新 E2E 文件。该修复只处理伴随的未捕获异常，原生上下文丢失和 Route 超时仍需独立诊断。见 [pnpm 补丁登记方式](https://pnpm.io/cli/patch)。

对第 52 条，先在现有预览流程比对两路 Range 的请求抵达和响应 `finish/close`。若需增加观测，最小临时写区是 `apps/web/vite.config.ts`，适用于 `/tiles/` 和 `/assets/` 两条路径。收到服务端证据再定位 Vite 或浏览器端，当前证据不足以裁定改动服务逻辑。

状态维持 `BLOCKED`。两处探针均已撤除且未提交，未改票夹或应用行为。Turbo 未执行，main 检出和共享缓存未操作。诊断轮不计入验收，最终候选两轮四配置尚未开始。

## 7. 第三次批复执行记录（2026-12-15）

从干净 `2fd9581c0a2b2624db3eaf691e5f2972f57f3e49` 续做。原报告和证据保留。本次只在 Vite 配置和既有 `p35v2-e2e-unify.spec.ts` 内做临时实验。保持原 WebKit 长序列、原有错误断言、超时和重试。隔离 A/B 单独运行两个新增诊断样本，不计入验收。

### 原版预览的双路 Range 对照

预览观测中间件注册在 `senkiroTiles()` 前，记录请求编号、到达、Range、HTTP 状态、Content-Range、`finish`、`close` 和是否提前关闭。沿用原版生产 `dist`、响应和缓存配置。端口 27668 执行 `PW --project=webkit --trace=on '--reporter=list,json' "--output=$testOutput"`。首跑退出 `1`，71 项收集、70 通过、0 跳过、1 失败，耗时 10.7 分钟。

观测首跑共记录 2,185 条 PMTiles 请求到达、2,163 条 HTTP 206 响应完成、2,185 条 close，其中 22 条为提前关闭。正常 206 样本覆盖两路，`/tiles/` 935 条，`/assets/` 1,228 条。数量是这一轮的服务端事件，不能把 22 条提前关闭归到本次失败。

唯一失败为 WebKit 第 52 条桌面 Atlas 与 Route 切换用例（worker 0，53.648 秒）。页面第一次导航 5.448 秒，随后 `data-map-status` 卡在 loading，原 45 秒断言失败。trace 中断言动作耗时 48.025 秒。Route 尚未打开。按 URL、Range、起始时间和相邻请求对齐，这个用例仅有以下两条 PMTiles 请求，未见替代匹配。

| 路径 | 浏览器开始（epoch ms） | 服务端请求编号 | 到达 → finish → close（epoch ms） | 服务端结果 | 浏览器 trace |
| --- | ---: | --- | --- | --- | --- |
| `/tiles/kansai-rail.pmtiles` | 1797302366585 | `29132:1759` | 1797302366586 → 1797302366586 → 1797302366586 | 206，`bytes 0-16383/2418343`，正常关闭 | Range `bytes=0-16383`，status/time 为 -1 |
| `/assets/kansai-basemap.odbl-BePdAZcp.pmtiles` | 1797302366586 | `29132:1760` | 1797302366586 → 1797302366587 → 1797302366587 | 206，`bytes 0-16383/12155300`，正常关闭 | 同 Range，status/time 为 -1 |

两条均为**服务端已结束、浏览器 trace 未记录完成**的情形。时钟分辨率为毫秒，服务端耗时约 0–1 ms。Node 响应 `finish` 不能证明 WebKit 已收到。现有证据把缺口定位在 Node 响应结束之后至浏览器记录响应之间，无法区分传输、WebKit 网络进程处理或追踪事件本身。第 54、55、59 条在 worker 1 通过，用时 6.9、6.6、7.7 秒。上一轮第 54 条的上下文丢失和旧 Route 超时没有在本轮原序复现。

证据为 `%TEMP%\senkiro-w5-s2-preview-observe-range.jsonl`、同前缀 `.log` 与 `.json`，失败 trace 位于 `%TEMP%\senkiro-w5-s2-preview-observe\p35v2-layout-Atlas-full-th-6c048-d-Back-returns-cross-render-webkit\trace.zip`。原版长序列这一轮没有再复跑。

### MapLibre 发布入口的受控 A/B

Vite 构建插件使用了实际 ID `maplibre-gl@5.24.1/.../dist/maplibre-gl.js`。两臂各唯一命中同一片元编译失败分支。A 记录实测 `isContextLost()` 后沿用抛错。B 只在该值为真时复用 `failedToCreate`。显式环境变量分别选 A/B。生成产物及运行分支日志都验得臂标记，只有 B 可命中保护分支标记。

| 臂 | 命令与端口 | 构建及 E2E |
| --- | --- | --- |
| A | `pnpm exec vite build --configLoader native`，再运行 `PW p35v2-e2e-unify.spec.ts --project=webkit --grep '@shader-diagnostic' --trace=on '--reporter=list,json' "--output=$testOutput"`，27669 | 构建 0，`assets/esm-DTMiGzmz.js`。E2E 0，2/2，18.3 秒 |
| B | 同一命令，27670 | 构建 0，`assets/esm-b6V4lJQa.js`。E2E 0，2/2，16.3 秒 |

| 受控样本 | A 原失败分支 | B 条件保护 |
| --- | --- | --- |
| 实际 WebGL 上下文丢失 | `WEBGL_lose_context` 在目标 shader 编译后触发丢失，失败分支读到 true。页面抛 `Could not compile fragment shader: null`。画布恢复后再次绘制并达到 loaded | 同样读到 true，实际命中保护分支，页面没有该 shader 异常。画布恢复后再次绘制并达到 loaded |
| 上下文存活，真实 GLSL 编译失败 | 同样编译故意无效的 GLSL，失败分支读到 false，抛有原生语法诊断的错误 | 读到 false，保护分支未执行，抛同类有诊断的错误 |

WebKit 报告的渲染器为 Apple GPU。A、B 的受控丢失均记录到画布丢失和恢复事件。四条受控 trace 中均未出现自然故障中的原生 `WebGL: context lost.` 控制台日志。本实验未注入或过滤该日志，原有门禁保持原状。受控证据支持 B 消除**已发生上下文丢失时的伴随异常**，不支持 B 能预防原生丢失或长序列停顿，也不能据此确认历史两次 Route 超时同源。证据为 `%TEMP%\senkiro-w5-s2-shader-ab-A*`、同前缀 `-B*` 的构建、测试、JSON 和 trace。

### 净版与待裁定

Vite 配置和测试文件对起点执行 `git diff --exit-code` 退出 0。随后净版 `pnpm exec vite build --configLoader native` 退出 0，搜索诊断标记退出 1（无命中）。净版构建日志为 `%TEMP%\senkiro-w5-s2-shader-ab-clean-build.log`。本次未改依赖发布文件、共享 store、workspace 或锁文件，也未运行 Turbo。原 Playwright 预览入口使用 Vite 默认配置加载器，运行期间 Vite 在任务树 `apps/web/node_modules/.vite-temp` 自动生成并清理临时配置，结束后核对该目录为空。A/B 构建和净版构建均使用 native loader 避免该类构建临时配置。见 [Vite 配置加载器说明](https://vite.dev/config/#debugging-the-config-file-in-vs-code)。

最小正式候选方案仍待裁定。若只处理 MapLibre 伴随异常，可移植 B 在**发布入口**确认有效的单点保护并保留普通错误和原生丢失日志。作为依赖补丁落地需另批 `pnpm-workspace.yaml`、`pnpm-lock.yaml` 和 MapLibre 5.24.1 patch 文件。该措施不能解除门禁。优先沿原序采集 WebKit 对这两条 Range 的 response/finished/failed 协议事件，并与已有服务端编号和时间对齐。若需要改变预览配置加载方式以避免工具临时配置，先裁定该运行器范围。仅在确认传输或浏览器端缺口后选择修复，无证据支持现在改 PMTiles 服务逻辑。维持 `BLOCKED`，诊断未计入正式验收，最终候选两轮四配置尚未启动。

## 8. 第四次批复执行记录（2026-12-15）

从干净的 `cabe3d1431e42e6616655a2b52180169354b34e5` 续做。在 PowerShell 中沿用既有净版 `dist` 和原 `vite preview` 命令。两处临时观测只记录事件。预览中间件记录两路 Range 到达、状态、完成和关闭。布局用例第 51–54 条记录 WebKit 协议、Playwright 请求状态、页面资源完成、地图 load/error，以及 1 秒页面定时器、单个在途动画帧和 2 秒测试端计时与独立页面求值。以 URL、Range、请求标识和 epoch 毫秒对齐各层，按 `performance.timeOrigin` 区分文档。未改变服务响应、断言、超时、重试或执行顺序。

| 阶段 | PowerShell 命令 | 退出码及结果 |
| --- | --- | --- |
| 同步观测 | `$env:SENKIRO_E2E_PORT='27671'`，`PW --project=webkit --trace=retain-on-failure '--reporter=list,json' "--output=$testOutput"` | `1`。71 项原序，70 通过，0 跳过，1 失败。622.121 秒 |
| 撤除观测 | `git diff --exit-code cabe3d1431e42e6616655a2b52180169354b34e5 -- apps/web/vite.config.ts apps/web/tests/e2e/p35v2-layout.spec.ts apps/web/src/features/atlas/AtlasMapView.tsx` | `0`。继续使用第三次批复留下的净版产物。此轮 Vite 观测只用于预览，未以临时配置构建 |
| 净版原序复跑 | `$env:SENKIRO_E2E_PORT='27672'`，其余 Playwright 参数同上 | `1`。71 项原序，70 通过，0 跳过，1 失败。637.758 秒 |

`PW` 为 `pnpm --filter @senkiro/web exec playwright test`。同步观测时，各进程单独保留 `pw:protocol` 原始日志。净版复跑使用原配置，没有页面或服务探针，也未开启额外协议日志。

### 第 52 条和相邻通过样本

第 51、52、53、54 条在 worker 0 均通过，分别约 12.3、12.4、11.6、12.0 秒。四条对应的 PMTiles 请求数是 15、27、10、15，均在服务端以 206 完成，均有 WebKit `responseReceived/loadingFinished`、Playwright `response/requestfinished` 和页面资源完成记录。地图均记录到 `load`。

第 52 条本轮新文档的 `timeOrigin` 为 1797308606988。以测试端观测开始的 epoch 1797308606982 为零点，6 次独立测试端计时继续推进，间隔 2.007–2.009 秒。一次跨导航阶段的页面求值耗时 4.418 秒，其余 3 次分别耗时 3、14、10 ms。新文档在 +5.581、+8.402、+9.412、+10.422、+11.480 秒记录页面定时器，在 +8.413、+11.271、+11.482 秒记录动画帧。地图在 +9.412 秒被观察为 loading，在 +11.838 秒触发 `load`，用例通过。该轮第 52 条未出现历史故障，以上仅能校验正常样本中的观测链，无法补证两次历史失败的 42.9 秒和 44.6 秒空档。

| 第 52 条初始 Range `bytes=0-16383` | Vite 到达 → finish → close（epoch ms） | WebKit 协议及 Playwright（相对测试起点） |
| --- | --- | --- |
| `/tiles/kansai-rail.pmtiles` | `19196:1645`，1797308618255 → 1797308618255 → 1797308618255，206 | `page-1148:188.114`，+11.272 秒发出，+11.292 秒响应，+11.293 秒完成。Playwright +11.293 秒记录响应和完成 |
| `/assets/kansai-basemap.odbl-BePdAZcp.pmtiles` | `19196:1646`，1797308618255 → 1797308618256 → 1797308618256，206 | `page-1148:188.115`，+11.273 秒发出，+11.293 秒响应并完成。Playwright 同刻记录响应和完成 |

### 第 56 条故障时序

第 55 条旧 `/tickets` 在 worker 0 通过（6.679 秒）。第 56 条旧 `/fares` 同在 worker 0，导航 5.595 秒后，普通运价单选项可见性断言触发原 15 秒超时，动作实际耗时 18.074 秒，整项 23.948 秒。失败快照仍显示 Route 加载提示，底图也在 loading。之后 worker 1 接手，第 59 条阪急记号通过（7.792 秒）。

以旧 `/fares` 首个导航请求的协议采集时间 1797308649729 为零点。导航提交后目标为 `page-1233`，AtlasMapView 和 RoutePage 脚本均在约 +5.688 秒被浏览器协议记录为完成。目标页 +5.952 秒还能回答 Runtime 调用，+5.988 秒记录重建样式警告，+5.990 秒请求 Route Worker 脚本。脚本 +5.997 秒有 200 响应和数据事件，至目标销毁未见完成事件。两路初始 Range 的原始协议请求均于 +6.030 秒被采集。

| 第 56 条初始 Range `bytes=0-16383` | Vite 到达 → finish → close（epoch ms） | WebKit 原始协议 |
| --- | --- | --- |
| `/tiles/kansai-rail.pmtiles` | `19196:1712`，1797308655755 → 1797308655756 → 1797308655756，206，`bytes 0-16383/2418343` | `page-1233:202.281`。收到 requestWillBeSent，目标销毁前未见 responseReceived、loadingFinished 或 loadingFailed |
| `/assets/kansai-basemap.odbl-BePdAZcp.pmtiles` | `19196:1713`，1797308655756 → 1797308655757 → 1797308655757，206，`bytes 0-16383/12155300` | `page-1233:202.282`。收到 requestWillBeSent，同样未见后续三类事件 |

两个请求在失败 trace 内均为 status/time `-1`。测试端在 +6.055 秒发送 `Runtime.callFunctionOn`，再于 +20.749 秒独立发送 trace 快照求值 `Runtime.evaluate`。外层 `Target.sendMessageToTarget` 在 1 ms 和 5 ms 后分别确认，两条均未捕捉到目标层回复。从 +6.030 秒的第二条瓦片请求到 +23.819 秒的目标销毁，约 17.789 秒没有来自该目标的新协议事件。测试侧和外层协议仍能下发并确认命令，目标层同时缺少 Runtime 回复、瓦片及 Worker 网络完成。第 56 条不在布局探针的写区内，缺该页面的独立心跳、资源完成与地图事件，因而无法在 WebKit 目标、WebContent 调度、网络进程或协议传递之间继续归因。服务端正常结束只证明 Node 响应生命周期结束。此次证据支持同时调查页面响应和网络事件停顿，无法把缺口认定为丢包、单路 Range 服务异常或页面线程挂死。

### 净版第 57 条复现首屏停顿

净版第 52、54、55、56 条在 worker 0 通过，分别为 7.687、6.653、6.688、6.767 秒。第 57 条在同一 worker 失败（53.843 秒），原 45 秒 Route 结果可见性断言在浏览器 trace 中耗时约 45.002 秒，测试端等待步骤耗时 48.008 秒。尚未执行切换到关东的操作。快照中的 Route 和 Atlas 都停在加载状态。第 59 条已由 worker 1 执行，通过（7.743 秒）。

相对第 57 条导航开始，约 +5.67 秒请求 AtlasMapView、RoutePage，两模块均返回 200。约 +6.010 秒出现样式仍在加载时重建样式的警告，+6.013 秒请求 Route Worker 脚本，脚本 200。约 +6.050 秒发出两条 `bytes=0-16383`，trace 同样未记录响应或失败，status/time 为 `-1`。从样式警告到浏览器侧断言返回约 44.604 秒，至测试端步骤返回约 47.609 秒。该轮没有同步探针，无法据此补证页面计时、动画帧或服务端完成。它独立复现了首屏阶段 Route 与地图同时未就绪，和同步轮第 56 条的共同表现足以触发条件性样式对照。

### 首次 `setStyle` 单变量诊断

只临时改 `AtlasMapView.tsx`。探针保存构造器实际收到的地图实例、样式对象和语言。在该实例首次样式 effect 检查严格相等，并记录该文档的 `timeOrigin`、构造器返回及 effect 时间。A 原样执行 `setStyle`，B 只在首次调用实测全部匹配时省略一次调用，地图实例不同或样式、语言不同仍走原逻辑，后续更新也走原逻辑。每臂用 `pnpm exec vite build --configLoader native` 构建，运行原序 71 项，保留失败 trace 和原协议事件。

实验启动首试在 27673 上未收集任何用例。A 构建退出 `0`，Playwright 启动退出 `1`，Windows Node ESM 要求 `--import` 使用 `file:` URI（`ERR_UNSUPPORTED_ESM_URL_SCHEME`）。随后撤除探针，三文件对起点 diff 退出 `0`，净版重建退出 `0`。保留 `%TEMP%\senkiro-w5-s2-initial-style-A.log`、`-A-build.log`、`-clean-build.log`，复跑使用独立前缀，先用 `node --import=<文件 URI> --version` 核对启动参数，退出 `0`。

| 实验复跑 | PowerShell 命令 | 退出码及结果 |
| --- | --- | --- |
| A 原样调用 | `pnpm exec vite build --configLoader native`，端口 27673，`PW --project=webkit --trace=retain-on-failure '--reporter=list,json' "--output=$testOutput"` | 构建 `0`，产物 `AtlasMapView-C7RsyYIf.js`。E2E `1`，71 项，70 通过，0 跳过，1 失败，631.136 秒 |
| B 精确省略首次重复调用 | 同上，端口 27674 | 构建 `0`，产物 `AtlasMapView-DjzYtExM.js`。E2E `1`，71 项，70 通过，0 跳过，1 失败，603.699 秒。第 56 条整项 24.014 秒 |
| 撤除探针并重建净版 | 三文件对起点 `git diff --exit-code`，`pnpm exec vite build --configLoader native`，生成 JS 中查找实验标记 | diff `0`，构建 `0`，标记搜索 `1`（无命中） |

A 臂原始协议共记录 85 次同实例、同初始样式对象和语言的首次 effect。全部保留调用并记录返回。第 52、57 条原序通过，目标中的首次调用均约 1 ms 返回。第 60 条车辆详情在 worker 0 失败（53.910 秒），原 45 秒线标可见性断言超时，快照底图仍是 loading。以该用例本身的起点计，目标 `page-1319` 在 +6.269 秒进入首次 effect，原 `setStyle` 约 1 ms 返回。+6.318 秒两路首个 `bytes=0-16383` 发出，原始请求 `222.287`、`222.288` 均无响应或完成/失败记录。+50.836 秒发出的 Runtime 求值无目标回复。这一页的同步 `setStyle` 已实际返回，后续异步影响仍需由 B 臂对照。

B 臂第 56 条旧 `/fares` 再次在普通运价可见性断言失败。发生故障的文档 `timeOrigin=1797310784123` 在 epoch 1797310790196 明确记录 `sameInstance=true`、`sameStyle=true`、`sameLanguage=true` 与 `skipped=true`。约 3 ms 后请求 Route Worker 脚本，脚本 200。约 38 ms 后发出两路初始 `bytes=0-16383`，trace 均无响应或失败记录，status/time 为 `-1`。故障页未出现样式重建警告。原协议的目标 `page-1233` 请求 `204.277`、`204.278` 均无 responseReceived、loadingFinished 或 loadingFailed。以该用例本身的起点计，+6.283 秒和 +20.957 秒发出的目标 Runtime 调用也未返回。B 臂协议确认 85 次严格等同的首次调用实际被跳过。第 52 条在 A、B 分别耗时 7.656、7.761 秒，均通过。

据此排除「执行首次重复 `setStyle` 是首屏停顿的必要条件」。A 的同步调用在失败页正常返回，B 在实际没有调用时仍复现同一 `/fares` 故障。现有证据不足以定位 WebKit 目标为何同时停止报告网络与 Runtime 事件。第 52 条在本次运行中均通过，两次历史长空档内页面计时是否持续仍未直接测到。

### 证据和后续条件

- 同步观测证据在 `%TEMP%\senkiro-w5-s2-webkit-sync.log`、`.json`、同前缀 `-range.jsonl`。WebKit 原始协议 `-protocol-23452.log` 与 `-protocol-34244.log` 仅本机留存。第 56 条失败 trace 为 `%TEMP%\senkiro-w5-s2-webkit-sync\p35v2-route-old-fares-addr-ae4d0-s-and-quotes-in-Route-cross-webkit\trace.zip`。
- 净版复跑命令、日志及 JSON 为 `%TEMP%\senkiro-w5-s2-webkit-clean-fourth.log`、同前缀 `.json`。第 57 条失败 trace 位于 `%TEMP%\senkiro-w5-s2-webkit-clean-fourth\p35v2-route-clears-Kansai--362aa-en-switching-to-Kanto-cross-webkit\trace.zip`。
- A、B 复跑日志、JSON、构建日志及提取的样式事件位于 `%TEMP%\senkiro-w5-s2-initial-style-replay-A*` 和 `%TEMP%\senkiro-w5-s2-initial-style-replay-B*`。同前缀的原协议仅本机留存。A 第 60 条 trace 为 `%TEMP%\senkiro-w5-s2-initial-style-replay-A\p35v2-symbols-wire-Vehicle-11045-ines-as-Commons-marks-cross-webkit\trace.zip`，B 第 56 条 trace 为 `%TEMP%\senkiro-w5-s2-initial-style-replay-B\p35v2-route-old-fares-addr-ae4d0-s-and-quotes-in-Route-cross-webkit\trace.zip`。最终净版构建和核对分别见 `%TEMP%\senkiro-w5-s2-initial-style-replay-clean-build.log` 与 `-clean.commands.log`。

状态维持 `BLOCKED`。净版原序失败，所以未启动正式两轮四配置验收，根目录 `pnpm check`、`pnpm test`、`pnpm build` 本轮也未执行。三处临时文件与起点零差异。最终只提交本报告，未调用 Turbo，未操作 main 检出或共享缓存。

目前没有证据支持正式应用修复。下次最小追加临时写区为 `apps/web/tests/e2e/p35v2-route.spec.ts`，将已校验的页面定时器、动画帧、独立页面求值和 Playwright 请求事件观测应用于第 55–57 条，和同轮 Vite Range 及原协议对齐。这样可直接观察已重复失败的旧 `/fares` 页，区分页面仍推进但请求未完成与整页目标停止响应，再据证据裁定最小修复。应用源码、依赖和 PMTiles 服务逻辑无追加写区请求。

## 9. 第五次批复执行记录（2026-12-15）

从干净的 `d5859bed69dfb7e04a305fa8dfd771dbb97a998f` 续做。两组均使用原 `vite preview` 命令和同一份净版产物。观测范围为第 51–60 条，按报告标题、worker 和文档 `performance.timeOrigin` 对齐。每个文档记录 1 秒页面定时器、单个在途动画帧、本地心跳计数与保留窗口、地图 load/error、WebGL 生命周期事件和资源完成。测试端每 2 秒独立记录，最多保留一个未完成的页面求值。Playwright 网络事件、Vite Range 到达/finish/close 与 WebKit 原协议按 URL、Range、标识和时间对应。只读 Windows 进程树采样定位到原协议的浏览器启动 PID，以约 5–6 秒间隔记录 CPU 累计时间、私有内存、句柄及子进程数。

| 阶段 | PowerShell 命令 | 退出码与结果 |
| --- | --- | --- |
| 两组清单 | `PW --project=webkit --list --reporter=json`，短序列再加十个精确标题组成的 `--grep` | 两次 `0`。完整清单 71 项，短序列是完整清单第 51–60 条，十个标题及相对顺序逐一一致 |
| 原序完整轮 | `$env:SENKIRO_E2E_PORT='27675'`，`PW --project=webkit --trace=retain-on-failure '--reporter=list,json' "--output=$testOutput"` | `0`。71 项通过，0 跳过，0 失败，619.288 秒。第 56 条有 WebGL 丢失和绘制回调停顿 |
| 新进程短对照 | 端口 27676。原测试参数，另加经清单验证的 `--grep` | `0`。10 项通过，0 跳过，0 失败，96.904 秒 |
| 复原 | 对五个临时文件执行 `git diff --exit-code d5859bed69dfb7e04a305fa8dfd771dbb97a998f -- <五个文件>` | `0`。诊断未参与构建，净版 `dist/index.html` 的 SHA-256 前后一致 |

`PW` 为 `pnpm --filter @senkiro/web exec playwright test`。两个命令分别启动 Playwright。完整轮用原配置单 worker 按原序运行，发生失败时由 Playwright 自身处理后续用例。短序列独立运行，不计入正式验收。

### 页面、网络和进程时序

| 对照 | Playwright worker / Node PID / 浏览器 PID | 原第 56 条开始时的浏览器进程年龄 | 第 56 条耗时与表现 |
| --- | --- | ---: | --- |
| 完整原序 | 0 / 15004 / 11608 | 448.929 秒 | 23.791 秒，通过。同一文档 WebGL 上下文丢失、恢复，动画帧间隔 15.039 秒 |
| 独立短序列 | 0 / 9940 / 40556 | 42.931 秒 | 11.265 秒，通过。两路初始 Range 完成，记录地图 load，动画帧最大观测间隔 2.906 秒，无上下文丢失 |

两组目标标题和原序一致，实跑时第 51–60 条的观测都已挂载。完整轮前 55 条用例耗时合计 448.268 秒。完整轮协议有 72 次创建、72 次删除上下文命令，目标创建、销毁均为 144 次。短序列对应 10/10、20/20。没有观察到上下文或目标请求成批未配对，数量本身无法证明底层资源都已释放。

**完整轮第 56 条。** 下列时间以测试探针启动 epoch 1797313770597 为零点。提交文档的 `timeOrigin` 为 1797313770603，WebKit 目标为 `page-1233`。

| 相对时间 | 同轮证据 |
| --- | --- |
| +8.429 秒 | 该文档最后一次丢失前的动画帧回调 |
| +8.878 至 +8.946 秒 | Route Worker 脚本、路线及区域数据模块请求返回并完成。Worker 脚本为 200 |
| +9.168 秒 | 可见文档记录 `webglcontextlost`，地图仍 loading，原生控制台同段报告 `WebGL: context lost.` |
| +9.183 秒 | Windows 记录新 `WebKitGPUProcess` PID 31988 启动，约邻接丢失事件 15 ms。独立采样在 +7.473 秒最后见旧 GPU PID 35400，在 +13.168 秒首次见新 PID |
| +9.429 至 +22.600 秒 | 同一文档的计时器持续推进，约 1 秒一次。丢失后的七次测试端求值均有目标协议回复，并返回累计计数，往返 5–11 ms |
| +12.492 秒 | 文档收到 `webglcontextrestored` |
| +23.468 秒 | 在途动画帧回调恢复，距上一回调 15.039 秒，距恢复事件 10.976 秒。可见文档和地图状态仍分别为 visible 和 loading |

到第 56 条探针结束时，没有记录 PMTiles 请求、Vite Range 到达或地图 load。Route 断言原样通过。同一目标持续送达定时器控制台事件，按页面时间与采集端接收时间对齐，中位差 3 ms，最大 26 ms。这一窗口内页面 JS 与目标协议都在推进，排除了本样本的整页停摆和目标协议整体停止交付，给出了绘制回调停顿的直接证据。与历史失败相比，该样本既没有两路初始 Range 已到服务端后悬空，也没有 Runtime 快照求值无回复。两种时序是否同源仍未知。

**进程与短对照。** 在覆盖上下文丢失的三个 OS 样本中，浏览器主进程 11608、网页进程 43972、网络进程 14228 均仍在，GPU PID 发生替换。旧 GPU 私有内存首次采样为 261 MiB，峰值 1565 MiB，最后 1564 MiB，句柄峰值 590。新 GPU 首次采样为 327 MiB。短序列只观测到 GPU PID 36976，私有内存从 261 MiB 升至峰值 468 MiB，句柄峰值 432。完整轮和短序列分别有 104、16 份进程样本，采样无错误。私有内存指标是 Windows 进程计数，无法据此判定显存耗尽、泄漏或退出原因。

短序列第 56 条观察到 15 条 PMTiles 请求，无悬空。首个 rail 请求为 `26.132`，Vite `33744:155`，到达、206 finish 及 close 同毫秒。首个 basemap 请求为 `26.133`，Vite `33744:156`，到达后约 1 ms 完成 206 并关闭。两条随后均有 WebKit responseReceived、loadingFinished 和 Playwright 响应/完成。短序列也有其他通过用例在探针停止前未发出 PMTiles，因此单凭没有 Range 请求无法判断故障。

### 结论与下一项判据

本次维持 `BLOCKED`。完整轮和短对照均为诊断运行。完整轮虽通过，仍捕获到自然发生的 WebGL 丢失和约 15 秒的绘制回调空档，上一轮无探针原序也已复现超时。本轮未再运行无探针 WebKit、根目录 `pnpm check`、`pnpm test`、`pnpm build` 或两轮四配置全量验收。诊断只改了已获批的三个 spec、`console-errors.ts` 与 `vite.config.ts`，撤除后五文件与起点零差异，原产物保留。

建议下一项实验增加独立于页面和 WebKit 目标协议的 GPU 子进程退出记录，无需追加仓库写区。只跟踪本次浏览器树中已确认 PID 的 `WebKitGPUProcess`，从启动起保留只读进程句柄，记录实际退出时间、退出状态、新 PID 创建时刻，再与现有页面和请求时钟对齐。若再次出现上下文丢失，并捕获 GPU 异常退出与新 PID 紧邻该事件，优先查 GPU 进程退出和恢复链。若历史形态的 Runtime 与两路 Range 同时沉默时 GPU PID 持续存活，则该形态无需 GPU 重启即可发生，应继续查 WebContent 与目标协议交付。若退出状态缺失或未复现，两类事件的因果关系仍待证。现阶段没有证据支持修改应用源码、依赖或 PMTiles 服务逻辑。

### 证据路径

- 两组命令及退出码为 `%TEMP%\senkiro-w5-s2-cross-sequence-commands.log`。完整轮、短对照分别使用同前缀 `-full`、`-short`，其 `-list.json`、`.log`、`.json`、`-processes.jsonl`、`-range.jsonl` 各自保留。原始 WebKit 协议 `-protocol-<PID>.log` 仅在本机保留。
- 两组均退出 0，所以没有新失败 trace。第 56 条的新异常见完整轮 `.log` 中 `"position":56`、原协议 worker 15004、`-processes.jsonl` 和 `-full-analysis.json`。短对照摘要在 `-short-analysis.json`。第四次净版第 57 条失败和 B 臂第 56 条失败 trace 保留于原目录，见上一节。

## 10. 第六次批复执行记录（2026-12-15）

从干净的 `db27265d42d2cd18100efd93285ce09880575f7d` 续做。执行窗口标识为 `gpt-6.2-sol`（Codex Sol）。沿用第五次临时观测、原 `vite preview` 和已有净版产物。只由 Playwright 本身管理 worker 与浏览器。本轮计划只跑一次 WebKit 原序，失败保留 trace。

| 阶段 | PowerShell 命令或核对 | 退出码及结果 |
| --- | --- | --- |
| 首次启动 | `PW --project=webkit --list --reporter=json`；启动只读采样器 | 清单 `0`，71 项。启动脚本 `1`，后台 job 未收到原生绑定源码路径，Playwright 原序未运行。恢复五文件的 diff `0`，净版索引校验一致 |
| 修正启动后的原序诊断 | 传入采样器源码的绝对路径，清单再次核验；`$env:SENKIRO_E2E_PORT='27677'`，`PW --project=webkit --trace=retain-on-failure '--reporter=list,json' "--output=$testOutput"` | 清单 `0`。实际单次运行已启动，日志可核对 9 项通过，随后中断。Playwright 最终退出码不可得 |
| 撤除探针 | 对五处授权临时文件执行 `git diff --exit-code db27265d42d2cd18100efd93285ce09880575f7d -- <五个文件>`，核对 dist 索引 SHA-256 | 探针比对后恢复，diff `0`，索引 SHA-256 与净版一致 |

`PW` 为 `pnpm --filter @senkiro/web exec playwright test`。旧启动证据保留在 `%TEMP%\senkiro-w5-s2-gpu-exit-sixth-full-sampler.log` 与同前缀命令日志。运行证据使用独立前缀 `%TEMP%\senkiro-w5-s2-gpu-exit-sixth-run-full`。

### 退出记录及页面时序

进程身份由本轮 `pw:browser` 的启动 PID、Node worker 父进程、浏览器创建时间与 GPU 的父 PID、进程名、PID 和创建时间交叉核验。只以 `PROCESS_QUERY_LIMITED_INFORMATION | SYNCHRONIZE` 持有 GPU 句柄。句柄进入退出状态后分别读取 Windows `GetProcessTimes` 的退出时间与 `GetExitCodeProcess` 的原始状态值。另记采样器观察时间、末次确认存活时间及 Playwright 开始关闭浏览器和收到退出状态的时刻。退出状态由句柄确认，采样延迟与 Windows 退出时刻单列。[GetProcessTimes](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getprocesstimes) · [GetExitCodeProcess](https://learn.microsoft.com/en-us/windows/win32/api/processthreadsapi/nf-processthreadsapi-getexitcodeprocess)

以下为北京时间（UTC+8）。唯一一次实际 Playwright 原序于 15:59:16.119 开始。浏览器主进程 37012 的 Windows 创建时刻为 15:59:18.310，Node worker 为 21888，Playwright 在 15:59:18.313 记录启动。GPU 进程 31180 经身份核验后，Windows 创建时刻为 15:59:21.564，采样器获知时刻是 15:59:21.975，发现延迟 411 ms。最后一次确认该 GPU 句柄仍存活是 16:00:38.642，距其创建 77.078 秒。原始目标协议在 16:00:40.375 留下最后一条普通回复，距命令开始 84.256 秒。

Playwright 文本只记录到第 9 条通过。会话运行期间中断，之后无法再连接原命令会话。原日志没有 Playwright 汇总、最终 JSON 或退出码，协议没有本轮浏览器正常关闭与退出的标记。GPU 侧车停在存活样本，缺少退出时间、退出码、替代 PID 和采样器结束记录。复核时四个已知 PID 和监听端口均已消失，无法由此倒推出各进程的退出时刻、状态或原因。第 51–60 条尚未到达，本轮没有可用于判断故障的成对页面和 GPU 退出数据。

### 结论与证据

状态维持 `BLOCKED`。本轮只证明启动后的 GPU 进程在已记录采样段内持续存活，对之后的状态结论为证据不足。未取得能归类为异常退出或正常退出的新证据，也未覆盖历史故障窗口。正式两轮四配置和根目录检查本轮未启动。

命令会话中断后，未启动第二次 WebKit 实际运行。确认任务进程已结束后，从起点和同一份脚本重建五处临时探针文本，逐项与工作树比对完全一致，再恢复这五处文件。工作树干净，原净版产物校验一致。本轮仅提交报告。若总控另批一次，建议先在独立于命令会话的本机后台运行器验证日志落盘、退出码写入和自动撤除，再以同一原序捕获 GPU 退出状态。有效结果要求覆盖第 51–60 条并写入完整退出记录。若在故障窗口确认同一 GPU 句柄始终存活，则从 WebContent 和目标协议交付继续定位。

- `%TEMP%\senkiro-w5-s2-gpu-exit-sixth-run-commands.log`、同轮 `-full.log`、`-full-range.jsonl`、`-full-gpu-exit.jsonl`。原始协议 `-full-protocol-<PID>.log` 仅本机留存。
- 本轮没有生成最终 JSON 或失败 trace。`%TEMP%\senkiro-w5-s2-gpu-exit-sixth-run-full-interruption-cleanup.log` 记录五处文件恢复、diff 退出 0 和净版索引 SHA-256。较早失败 trace 保留在原路径，见第 8 节。

## 11. 第七次批复执行记录（2026-12-15）

从干净的 `2f93bb7419770447b15df7fda57da7b3fd569565` 续做，状态维持 `BLOCKED`。先执行第七次批复规定的无浏览器后台预演。预演未能验证预期退出码和样本清理，因此本轮没有启动 WebKit。

| 阶段 | 操作 | 可核对的结果 |
| --- | --- | --- |
| 无浏览器预演启动 | PowerShell `w5-s2-seventh-launch.ps1 -Mode Preflight` 使用 `Start-Process -WindowStyle Hidden` | 启动命令于北京时间 16:14:10.864 写入进程标识并退出 `0`。后台运行器 PID 27620 随后独立记录了开始、错误和结束 |
| 核验启动已返回 | 独立 PowerShell 调用检查后台 PID 及其创建时间 | 核验退出 `1`。JSON 时间已转换成日期对象，校验将 UTC 时间字符串与该对象直接比较，误报进程身份不符。改用 UTC 时间刻度后，检查时该 PID 已自行结束，核验同样退出 `1` |
| 后台结果 | `runner-result.json`，北京时间 16:14:42.668 | 运行器落盘 `runnerExit=1`，原因是 30 秒内未收到核验放行标记。短任务未启动，`payloadExit` 与清理结果均为空。所需的已知退出码 `23` 和临时样本清理未验证 |
| 修正后的复验申请 | 准备使用 UTC 时间刻度核对和独立前缀，再执行无浏览器预演 | 自动审批拒绝启动，理由是前次预演失败后重复复验超出第七次补跑授权。这次调用没有创建进程或证据目录 |
| 净版核对 | 对五处授权观测文件执行 `git diff --exit-code 2f93bb7419770447b15df7fda57da7b3fd569565 -- <五个文件>` | 退出 `0`。工作树干净，`dist/index.html` 的 SHA-256 匹配既有净版 |

证据目录为 `%TEMP%\senkiro-w5-s2-seventh-preflight`，保留 `launcher.json`、`runner-events.jsonl`、`runner-result.json` 和启动标准输出、错误日志。后台进程已结束，端口 27678 无监听。此次预演未修改五处观测文件，旧证据均保留。没有第 51–60 条覆盖或新的 GPU 退出状态，不能判断故障是否复现。正式验收未启动。

如需继续，最小待批项是一次修正后的无浏览器预演。只有启动命令退出后仍能核对实际退出码 `23`、日志及样本清理，才具备补跑 WebKit 的前提。

## 12. 第八次批复执行记录（2026-12-15）

从干净的 `7d1d3c9f89bee4bb25c9658d1ef76a20bfaf8dcf` 续做。第八次批复记录了 Morii 对修正复验的授权。旧预演、上次中断和早期失败证据保留。使用相同净版产物与五处临时观测，补跑仍只执行 Playwright WebKit 原序 71 项。

### 无浏览器预演与单次补跑

| 阶段 | PowerShell 命令或核对 | 退出码及结果 |
| --- | --- | --- |
| 修正后的无浏览器预演 | `w5-s2-eighth-preflight.ps1` 在同一脚本启动独立隐藏后台进程，按 UTC 刻度核验存活 PID 创建时间，再放行短任务 | 启动命令 `0`，短任务及后台进程实际退出均为 `23`，核验脚本 `0`。预演任务只在启动命令退出后开始，日志落盘，临时样本清理，任务树干净 |
| 后台启动 | `w5-s2-eighth-launch.ps1 -Mode WebKit` | 启动命令 `0`，本轮独立后台运行器 PID 22368，端口 27679 |
| 单次原序诊断 | `PW --project=webkit --list --reporter=json`，再设置 `SENKIRO_E2E_PORT=27679` 并执行 `PW --project=webkit --trace=retain-on-failure '--reporter=list,json' "--output=$testOutput"` | 清单 `0`，Playwright `1`。71 条全执行，70 通过、0 跳过、1 失败，624.754 秒。后台运行器 `1`，采样器 `Completed` |
| 清理 | 五文件相对起点 `git diff --exit-code` 和既有 `dist/index.html` SHA-256 | diff `0`，净版索引 SHA-256 一致，工作树干净 |

`PW` 为 `pnpm --filter @senkiro/web exec playwright test`。预演核验观测到启动命令返回的北京时间为 17:43:25.753，短任务于 17:43:25.932 开始。实际补跑由不同的隐藏后台进程执行，测试退出码、采样器状态及清理结果分开记录。

### GPU 退出、页面与协议时序

| 北京时间 | 事件 |
| --- | --- |
| 17:43:51.002 | worker 0 的浏览器 PID 43496 创建，对应 Playwright worker 0、Node PID 31344 |
| 17:43:54.088 | GPU PID 22032 创建，17:43:54.911 被身份核验，发现延迟 823 ms |
| 17:51:16.219 | 历史第 56 条旧 `/fares` 开始。12.021 秒通过，有页面心跳、独立求值、地图 load 和 15 条 PMTiles 请求，无挂起。最长动画帧观测间隔 2.894 秒 |
| 17:53:08.357 | 第 67 条车辆图库开始，worker 0 |
| 17:53:22.127 至 17:53:22.164 | N700S 的 GLB 及 Draco wrapper、WASM 响应均为 200 |
| 约 17:53:22.147 | N700S 的 `HIGH · 21802△` 断言开始 |
| 17:53:22.614 | GPU PID 22032 实际退出，原始值为 `3221225477`，十六进制 `0xC0000005`。末次确认存活为 17:53:22.406，采样器 17:53:23.037 获知，延迟 423 ms |
| 17:53:37.252、17:53:37.257 | 同一目标 `page-1497` 分别记录 `WebGL: context lost.`。17:53:37.299 记录 `THREE.WebGLRenderer: Context Lost.` |
| 17:53:37.536 | Playwright 开始正常关闭旧浏览器，比 GPU 实际退出晚 14.922 秒；浏览器主进程 17:53:37.602 退出 `0` |
| 17:53:38.522 起 | Playwright 自身切换至 worker 1，启动浏览器 PID 22768。GPU PID 38988 创建于 17:53:41.383。随后第 68–71 条全部通过 |
| 17:54:13.322 | GPU PID 38988 退出 `0x00000000`，位于该浏览器开始关闭后 88 ms，采样器 17:54:13.727 获知 |

`0xC0000005` 对应 Windows `STATUS_ACCESS_VIOLATION`。PID 22032 的退出在浏览器开始正常关闭前发生，属于本轮捕捉到的独立 GPU 异常退出证据。原始进程时间与状态以侧车为准，派生 JSON 用于毫秒级对齐。[Microsoft NTSTATUS 状态值](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-erref/596a1078-e883-4972-9bbc-49e60bebca55)

第 51–60 条全部通过，在同一浏览器与同一已核验 GPU 句柄覆盖下运行。页面探针没有记录第 56 条旧现象中的上下文丢失或约 15 秒动画帧空档。原浏览器中只确认了 GPU PID 22032，第二个已确认 GPU PID 38988 属于 Playwright 随后启动的新浏览器。

第 67 条 29.169 秒失败，原 15 秒断言看到代表性静态 SVG，未得到 N700S 高 LOD。与已观测 GPU 退出相邻，GLB 和 Draco 网络请求已返回，trace 中两路 PMTiles 及后续请求均完成 206。可见上下文丢失的日志在 GPU 退出约 14.638 秒后才送达。第 67 条不在获批的页面心跳写区内，无法用这一延迟判断页面线程停了多久，也无法证明旧 Route 的 Range 与 Runtime 同时沉默和本次事件同因。

### 回交结论及本机证据

状态维持 `BLOCKED`。本轮支持优先调查 Windows WebKit GPU 异常退出及恢复。新浏览器关闭时退出 `0` 的样本同时验证了正常关闭和异常退出可以区分。当前证据还没有定位故障模块或调用栈，暂无依据修改应用、依赖、服务或验收门禁。

后台 PowerShell 对清单标准输出的非 ASCII 字符发生了编码转换，导致运行器的标题比较返回 `1`。Playwright 的 UTF-8 汇总和退出文件独立落盘。直接按其 71 个结果的开始时间排序，与第五次保存的 UTF-8 完整原序逐项核对一致。Playwright 本身因第 67 条失败退出 `1`。采样器正常完成，清理独立成功，五文件零差异，未启动另一轮。正式两轮四配置与根目录检查本轮未启动。

若另行批准，最小下一项是只读核对该 PID 和异常时刻附近已存在的 Windows 应用错误或 WER 事件，查找故障模块及异常偏移。与同一 PID、映像名和时钟匹配后，才用模块信息缩小 GPU 层排查范围。本轮未附加调试器、读取进程内存或改变系统配置。

- 预演核验为 `%TEMP%\senkiro-w5-s2-eighth-preflight\verified.json`。
- 补跑证据根目录为 `%TEMP%\senkiro-w5-s2-eighth-webkit`。保留 `webkit-exit.json`、`runner-result.json`、`sampler-state.json`、`probe-cleanup.json`、`independent-order-check.json`、`webkit-full.json`、`webkit-full-gpu-exit.jsonl`、`webkit-full-gpu-analysis.json` 和原始本机协议。第 67 条失败 trace 为 `webkit-full\p35v2-vehicles-gallery-loa-2e0d8-ected-high-LOD-cross-render-webkit\trace.zip`。

## 13. 第九次批复与正式验收（2026-12-15 至 16）

从干净的 `5ed3a0ffdc1d8089d80d2a820d34af32028895a8` 续做。本轮代码提交为 `a46a306d7c56b4459cf74257998f4559b8666b1b`（释放临时 WebGL 上下文）、`f0006fe8586a17ddf1de835de42c83d7d71e3bd3`（Windows 跨浏览器 spec 文件级隔离）、`ff49a90bbe2672c0ed89048f4a6b553fafe5478a`（Atlas 单用例冷缓存）及 `29109d68658fa2e10a65742c0d4717e683907f8e`（Windows Chromium 实跑保序）。阶段提交和最终候选已直接发给总控，逐笔核对了唯一的 Codex trailer。

### 临时上下文释放与原序故障

Atlas 和 Route 复用的 `hasWebGL()` 在单独的临时画布上创建探测上下文。修复在扩展可用时调用 `WEBGL_lose_context` 释放这个上下文，保留 WebGL 2 到 WebGL 1 的探测顺序、扩展缺失、无上下文及 SSR 路径。地图与车辆渲染器继续使用原有的清理逻辑。回归测试覆盖两种上下文的释放及无扩展、无上下文情形。[Khronos 扩展规范](https://registry.khronos.org/webgl/extensions/WEBGL_lose_context/)

仅含探测修复的 WebKit 原序单 worker 跑完 71 项，70 通过、1 失败。第 57 项清除 Kansai 端点测试在切区之前耗尽既有 Route 结果等待。下表使用北京时间。

| 时间 | 观测 |
| --- | --- |
| 12-15 21:35:05.353 | Route Worker 启动 |
| 21:35:05.471 / .472 | 两条初始 Range 请求发出。失败 trace 无响应状态及耗时 |
| 21:35:05.897 | 已核实为当前测试子进程的 WebKit GPU PID 39964 退出 `0xC0000005`，即 Windows 访问冲突 |
| 21:35:52.553 | 浏览器 PID 42340 开始正常关闭，比 GPU 退出晚 46.656 秒 |
| 第 58–71 项 | Playwright 在失败后的常规后续 worker 中依序执行，全部通过，含第 67 项车辆图库 |

本轮证据把 GPU 异常退出与测试关闭顺序区分开来。Range 请求只在 trace 端有发起记录，服务端响应完成时间无本轮数据。释放临时上下文修复了应用自身的生命周期问题，长序列的 GPU 异常仍可发生。异常的上游调用点或驱动原因未知。[Microsoft Windows 状态码说明](https://learn.microsoft.com/en-us/openspecs/windows_protocols/ms-erref/596a1078-e883-4972-9bbc-49e60bebca55)

### Windows 文件级隔离

三项小样本中，两条 Route 用例共用浏览器 PID `33080`，切到线标 spec 后打开 PID `6868`，两个 GPU 均退出 `0`。保持原序的完整诊断对照 71/71，12 份文件对应 12 个 WebKit 浏览器。每份文件内连续复用，12 个 GPU 均在对应浏览器开始正常关闭后 44–228 毫秒内退出 `0`。原生协议中未见 WebGL 上下文丢失。第 57 项通过（6.9 秒），第 67 项也通过。这两次对照使用相同生产产物和同一 worker 级文件选项，诊断证据保存在独立临时目录。[Playwright worker 级 fixture](https://playwright.dev/docs/test-fixtures#worker-scoped-fixtures)

正式实现由参与跨浏览器门禁的 12 份原 spec 直接调用 `testForSpecFile(import.meta.url)`。Windows 使用原文件 URL 作为 worker 级选项，非 Windows 返回 Playwright 原 fixture。总控批准在 Windows 上给这 12 份文件同时应用于四个项目，代价是跨文件增加浏览器启动和关闭。源码位置、GLB 资产的相对引用和用例内跨页会话沿用原文件。正式路径使用仓库内的原 spec 与共用 helper，生产构建不含任何诊断探针。四项目仍为单 worker、零重试，GPU、渲染、标签、断言和超时保持原设置。两份 native `--list` 的 298 项逐项目顺序、标题和预期状态一致。诊断对照使用的临时镜像只用于取证。

### 第一次四项目全量及补正

隔离接线版 `f0006fe` 四项目 298 项跑完。295 通过、2 条按需截图照常跳过、1 失败，耗时 1123.713 秒。Firefox 全局第 190 项 `p35v2-atlas.spec.ts:139` 的 HTTP 200 断言收到 304。同一文档的官方 Kintetsu SVG 在 08:01:36.708 作为 `<img>` 收到 200，带 `Cache-Control: no-cache` 与 ETag，同 URL 在 08:01:37.039 由页面内 fetch 得到 304。既有断言遍历该用例收到的官方 SVG 响应。Firefox 独立十次复验有四次在另一份重复使用的 Hanshin SVG 上同样收到 304。总控批准仅这一条用例在导航前注册透传路由，使用 Playwright 的页面冷缓存模式。请求照常由 Vite 真实响应，原有严格 200、图像解码和无障碍断言全部执行。修复后十次全过。十份 trace 中该 Kintetsu SVG 有 14 条已完成的 HTTP 200，另有一条尚无响应状态的请求。该条未计入 HTTP 200。[Playwright 页面路由的缓存行为](https://playwright.dev/docs/api/class-page#page-route)

该全量轮的 WebKit 原序 71/71。启动日志显示 12 个 WebKit 浏览器，原采样器成功核实 11 个 GPU，均在相应浏览器开始正常关闭后 52–248 毫秒退出 `0`。短生命周期浏览器 PID 13860 缺少 GPU 句柄证据。正式两轮的观察器先从启动日志限于 WebKit，再沿用进程名、父 PID 和创建时间核验，避免用存活时间消耗在其他浏览器的 CIM 查询上。仅记录当前测试树。

同一轮也发现 Chromium 的 Chromium 专用文件被 Playwright 自动归并到初始 worker，导致 `exit-gate-3-data`、`museum-face`、`route` 在第一个隔离文件前执行。其余三项目实跑顺序和四项目清单保持一致。总控批准这三份文件使用同一个文件级选项，独立提交 `29109d6`。前五份默认 spec 由初始 worker 复用，随后按原序执行各自文件 worker。对照原始清单和既有全量时间戳完成分析，全部配置跑在同一项目与单 worker 门禁设置下。

### 命令及退出码

`PW` 为 PowerShell 中的 `pnpm --filter @senkiro/web exec playwright test`。表内端口通过 `SENKIRO_E2E_PORT` 设置，预览使用原有 Vite 命令。根命令使用任务树内显式 `--cache-dir=E:\Workteree\SENKIRO\p35v2-e2e-unify\.turbo\p35v2-e2e-unify-ninth-cache`，并设置同值的 `TURBO_CACHE_DIR`。预演用 `--cache=local:r`，正式门禁用 `--cache=local:rw`，关闭远程缓存。[Turborepo cache-dir 选项](https://turborepo.dev/docs/reference/run#--cache-dir-path)

| 阶段 | 命令、退出码和结果 |
| --- | --- |
| 净版独立图库，27680 | `PW p35v2-vehicles.spec.ts:39 --project=webkit --trace=on`，退出 `0`，1/1，用例 37.9 秒，约 43.8 秒总耗时 |
| 修复前生命周期回归 | `pnpm --filter @senkiro/web exec vitest run tests/mvpr-map/atlas-camera.test.tsx -t 'WebGL capability probe'`，退出 `1`，两条释放回归按预期失败，两条回退测试通过，10 条非目标用例未运行 |
| 修复后 Atlas 单测 | 同一 Vitest 命令省略标题过滤，退出 `0`，14/14 |
| Web 类型检查 | `pnpm --filter @senkiro/web typecheck` 首次退出 `1`，两个既有测试替身类型标注过窄。修正替身后复跑退出 `0`，正式隔离接线后再查退出 `0` |
| Web 初次生产构建 | 在 `apps/web` 执行 `pnpm exec vite build --configLoader native`，退出 `0` |
| 候选车辆文件，27681 | `PW p35v2-vehicles.spec.ts --project=webkit --trace=retain-on-failure`，退出 `0`，5/5 |
| 探测修复版 WebKit 原序，27682 | `PW --project=webkit --trace=retain-on-failure --reporter=list,json --output=<本轮 pw>`，清单退出 `0`，实跑退出 `1`，70 通过、1 失败，1138.175 秒，保留 trace |
| Windows WebKit 隔离小样本，27686 | 同一测试命令追加临时对照 `--config` 和原序第 55、56、58 条标题过滤，清单与实跑均退出 `0`，3/3，31.010 秒 |
| Windows WebKit 隔离原序对照，27685 | 同一测试命令只追加临时对照 `--config`，清单与实跑均退出 `0`，71/71，590.685 秒 |
| 正式四配置清单 | `PW --list --reporter=json`。第一次默认沙箱缺少本机浏览器，只收集 156 项，未用于对照。原工作树本机环境前后清单各退出 `0`，127 / 29 / 71 / 71 共 298 项。清单比对退出 `0` |
| 根目录缓存预演 | `pnpm exec turbo run typecheck test build --dry=json --verbosity=3 --cache-dir=<本单绝对路径> --cache=local:r`，退出 `0`，日志确认独立路径 |
| 根目录检查 | `pnpm exec biome check --error-on-warnings .` 退出 `0`（695 文件）。`pnpm exec turbo run typecheck --cache-dir=<本单绝对路径> --cache=local:rw` 退出 `0`（15/15 任务）。与根 `pnpm check` 等价 |
| 根目录测试 | `pnpm exec turbo run test --cache-dir=<本单绝对路径> --cache=local:rw` 退出 `0`，29/29 任务，Web 包 324 测试通过 |
| 根目录构建 | `pnpm exec turbo run build --cache-dir=<本单绝对路径> --cache=local:rw` 退出 `0`，15/15 任务。独立缓存共 135 个文件 |
| 隔离接线版四配置首次全量，27683 | 清单退出 `0`，实跑退出 `1`，295 通过、2 跳过、1 失败，1123.713 秒。保留 Firefox 失败 trace |
| Firefox SVG 定点修复前后，27691 / 27692 | `PW p35v2-atlas.spec.ts --project=firefox --grep "a station with a verified number shows the official symbol beside its title" --repeat-each=10 --trace=on --reporter=list,json --output=<本轮 pw>`。原实现退出 `1`，6/10（四次 304），34.024 秒。冷缓存版退出 `0`，10/10，34.155 秒 |
| 最终候选根门禁复跑 | 同一独立路径，重新核对缓存只读预演退出 `0`。Biome、类型检查、测试、构建均退出 `0`，各 695 文件、15/15、29/29、15/15。类型检查和单测重新执行 Web 包，构建从本单缓存恢复相同产物。独立缓存增至 141 个文件 |
| 最终候选四配置第一轮，27689 | 清单、全量及证据核对均退出 `0`，296 通过、2 条按需截图跳过，0 失败、0 flaky，1105.150 秒 |
| 最终候选四配置第二轮，27690 | 清单、全量及证据核对均退出 `0`，296 通过、2 条按需截图跳过，0 失败、0 flaky，1106.347 秒 |
| 验收定点 | `PW exit-gate-1.spec.ts --grep "Kyoto: 4-station complex" --project=webkit --repeat-each=20 --trace=retain-on-failure --reporter=list,json --output=<本轮 webkit>`，27687，退出 `0`，20/20，211.037 秒。 `PW exit-gate-1.spec.ts:169 --project=firefox --repeat-each=10 --trace=retain-on-failure --reporter=list,json --output=<本轮 firefox>`，27688，退出 `0`，10/10，37.515 秒。行号从原派单的 166 移至 169，标题和断言相同 |

正式全量均使用 `PW --trace=retain-on-failure --reporter=list,json --output=<本轮 pw>`，没有项目或用例过滤。两轮使用同一最终候选提交及同一生产构建。

### 实际 worker 分组与本机证据

两轮的四项目清单及实际起始时间顺序均与隔离前清单一致。两轮生产 `dist/index.html` SHA-256 同为 `A3506B7596145BD78FA6EDE42CBCDFB9FA5FB31941FF698450BB9B362ED12327`。每轮单 worker 串行，以下 worker 数为整轮先后启动的数量。跨 worker 间隔是前一用例结束到下一用例开始的间隔，在项目内汇总，含关闭、启动和调度，记录为本机实测。之前的单进程轮发生过超时和异常退出，没有可等价比较的全绿基线来单独量化净增耗时。

| 项目 | 集成基线收集 | 最终第一轮 | 最终第二轮 | Windows worker 分组（两轮一致） | 第一轮 / 第二轮跨 worker 间隔 |
| --- | ---: | --- | --- | --- | ---: |
| chromium | 125 | 127（125 过、2 跳过） | 127（125 过、2 跳过） | 16 个，前五份文件共用初始 worker，后 15 份各一个 | 10.474 / 9.149 秒 |
| chromium-software | 15 | 29/29 | 29/29 | 9 个，匹配文件各一个 | 4.978 / 4.881 秒 |
| firefox | 31 | 71/71 | 71/71 | 12 个，匹配文件各一个 | 7.911 / 8.411 秒 |
| webkit | 31 | 71/71 | 71/71 | 12 个，匹配文件各一个浏览器，文件内复用 | 5.405 / 5.464 秒 |

两轮合计项目内跨 worker 间隔分别为 28.768 秒与 27.905 秒。原生协议分别确认 12 个 WebKit 浏览器启动，Windows 只读进程证据分别核实 12 个 GPU，全部退出 `0`。两轮均未出现早于正常关闭的 GPU 退出。第一轮 GPU 退出晚于开始正常关闭 53–231 毫秒，第二轮为 43–249 毫秒。两轮原生协议均未见 WebGL 上下文丢失或着色器编译失败。

- 原序失败证据在 `%TEMP%\senkiro-w5-s2-ninth-webkit`。第 57 项的 trace 为 `pw\p35v2-route-clears-Kansai--362aa-en-switching-to-Kanto-cross-webkit\trace.zip`。同目录含 `pw.json`、`pw-gpu-exit.jsonl` 及原始协议日志。
- 隔离小样本和完整对照分别在 `%TEMP%\senkiro-w5-s2-ninth-isolationsmoke`、`%TEMP%\senkiro-w5-s2-ninth-isolation`。根门禁命令、预演和任务输出在 `%TEMP%\senkiro-w5-s2-ninth-root`。
- 隔离接线版的失败全量在 `%TEMP%\senkiro-w5-s2-ninth-formal1`，Firefox 失败 trace 为 `pw\p35v2-atlas-a-station-with-d583d-mbol-beside-its-title-cross-firefox\trace.zip`。Firefox 定点前后对照分别在 `%TEMP%\senkiro-w5-s2-ninth-firefox-svg-before` 与 `%TEMP%\senkiro-w5-s2-ninth-firefox-svg-after`。最终根门禁日志在 `%TEMP%\senkiro-w5-s2-ninth-root-final`，最终定点门禁在 `%TEMP%\senkiro-w5-s2-ninth-targeted`。
- 最终候选两轮证据在任务树的忽略目录 `.turbo/p35v2-w5-s2-evidence/senkiro-w5-s2-ninth-formalrepair1` 和 `.turbo/p35v2-w5-s2-evidence/senkiro-w5-s2-ninth-formalrepair2`，保留逐项 JSON、失败时的 trace、原生协议日志及 GPU 退出记录，附 `verification.json` 和 `verification-summary.json`。
- 长时间共用单个 Windows WebKit 浏览器进程仍可能发生 GPU 异常退出。验证覆盖本机生产预览上的四项目门禁和上述针对性路径。真实设备、线上网络、其他 GPU 冷加载、原有按需票面截图以及非 Windows 的进程分组未实跑。包体和六款冷加载数据见第 3 节。历次失败、中断和复跑记录见前文。
