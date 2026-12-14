# P3.5-W5-S2 · E2E 统一与稳定性交接

- **Status**: `BLOCKED`
- **Branch**: `feat/p35v2-e2e-unify`
- **Base Commit**: `a6c7867a3291bafbfdd9fa66bc1d4124e3b4b2af`
- **Head Commit**: `dbee858fdaff6b2791b5428199896b83e2650863`（候选代码，报告另行提交）
- **Worktree**: `E:\Workteree\SENKIRO\p35v2-e2e-unify`
- **Model Used**: `Codex Sol`（Morii 确认窗口标识，会话侧显示基于 GPT-6 的 Codex）

开工 HEAD 为 `3df1e0ccbde68024ca3601489c6e1f30a012021c`，分支与路径匹配，工作树干净。确认 W5-S1 `bbb1ee5`、W5-S3 `cee6b14` 已在远端跟踪集成线后，快进到上述基线，再冻结锁文件安装。

## 1. 写区与阻塞项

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
