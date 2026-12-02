# OPS-VIZ 交接报告 · SENKIRO 総合指令盤

- **Status: READY_FOR_MERGE**
- **分支** `feat/ops-workflow-atlas`
- **工作树** `E:\Workteree\SENKIRO\ops-workflow-atlas`
- **派单与数据基准** `74f93bf485bc1e9bb3b605b897d3eeae0ec33432`，开工时指向 `origin/integration/phase-2`
- **交付入口** [workflow-atlas.html](../../status/workflow-atlas.html)，直接双击打开。页面内联样式、脚本和数据。归档链接使用仓库相对路径，随仓库目录打开时可访问。

## 交付与白名单

| 里程碑 | 提交 | 交付 |
| --- | --- | --- |
| M1 | `c6ed810` | 纯 Node 提取调度归档与 Git DAG，生成 `atlas-data.json` 并校验来源。 |
| M2 | `c0cce14` | CTC 深色和ダイヤ図和纸主题、SVG 股道与道岔、筛选搜索、缩放和行路卡。 |
| M3 | 本提交 | 按合入节点回放的测试遥测、四个锁闭切面、协同机制、视觉校验脚本和交接报告。 |

Git 变更范围为 `docs/status/workflow-atlas.html`、`docs/status/workflow-atlas/**` 和本报告。Playwright 使用工作树现有锁文件离线安装的应用依赖，截图目录由 Git 忽略。

## 数据口径与调度状态

- 22 个单元包含 3 个 Lab、6 个 Phase 0、6 个 Phase 1、7 个 Phase 2。Lab 使用归档基线和对应目录的 Git 历史。正式单元使用各阶段集成合并的第二父分支区间，主控文档提交按归档选择。校验覆盖 353 个 Git 对象和 44 份归档文档。
- 统计到 290 个去重的非合并提交、23 个正式集成与主线合入节点、9 次有执行记录的跨模型交接。平均 3 路、峰值 4 路取自四个锁闭切面的派单规模。Git shortstat 按非合并提交累加，Lab 限原型目录，同一文件可能在多个提交中计次。
- 历史回放有 42 个位置，包含工作区建立前基线、23 个合入节点和 18 个主控记录。11 个工作区包从各节点的 Git 树读取。包追踪根据实际改动路径与 Lab 迁移归档匹配，锁闭表另显示调度授权和只读依赖。
- Vitest 最高已核验点为 `P2-D1` M2/M3 的 `d163027`，全仓 `932/932`、Biome 421 文件。最近一次 Playwright 为 `P2-S3` 在 `bd9526c` 的 `91/91`。Lab 数字保留各自自报口径，Lab C 的浏览器记录为 `31/34`。原型自报未计入全仓阶梯曲线。
- `P2-D1` 展示 M1 `3a58591`、M2/M3 `d163027` 和待补丁的 M3.1。Gate 2 等待 `P2-D1` M3.1 合入后启动 `P2-W2`。Phase 3–6 显示规划和移交事项。Lab A 的归档未确定执乘模型，行路卡保留缺项。
- 运行图的闭塞宽度、停站间距与车长用于排版，横轴按阶段与交付顺序组织。准确时间和完整 SHA 可在行路卡的 Git 时间线查看。

## 实跑校验

### 数据提取与离线打包

- `node docs/status/workflow-atlas/build-atlas.mjs` 退出 0，生成 JSON 快照和单文件 HTML。
- `node docs/status/workflow-atlas/build-atlas.mjs --check` 退出 0。复核 Git 对象、文档链接、四个切面的写入唯一性、测试曲线和包数，并将两个产物与重算结果逐字节比较。
- `node --check docs/status/workflow-atlas/app.js` 和 `node --check docs/status/workflow-atlas/panels.js` 均退出 0。

### Playwright 离线视觉与交互

- `pnpm install --offline --frozen-lockfile` 退出 0，从现有缓存使用锁定依赖。
- `node docs/status/workflow-atlas/verify-ui.mjs` 退出 0。脚本从 `apps/web` 已安装的 Playwright 解析 Chromium，联网状态关闭并从 `file://` 打开页面。零 `console.error`、零 `pageerror`、零 HTTP(S) 请求。内联数据与 JSON 快照等值。
- 两种主题、两种视口均检查 22 个单元标签及附加状态标签的边界与碰撞。四张抽屉核对为 `Lab B`、`P0-S1`、`P1-S3`、`P2-S2`，逐条对照真实 SHA 和提交标题。另检查 `P2-D1` M1 道岔键盘操作、Esc 关闭、主题记忆、阶段和模型筛选、SHA 搜索、缩放、四个锁闭切面、包联动、五条铁律和回放滑块从末端拖至 0 后回到末端。
- 首轮检查发现主控标题与状态字样碰撞。调整标题间距并压缩窄屏股道后复拍，以下七张最终截图均逐张查看。

截图目录为 `apps/web/playwright-report/ops-viz/`。

| 截图 | 视口 | 目视复核 |
| --- | --- | --- |
| [desktop-dark.png](../../../apps/web/playwright-report/ops-viz/desktop-dark.png) | 1440×900 | 五段闭塞区间与轨位清晰，R2/R3、CR-01、分段合入与 Gate 2 等待信号可辨。 |
| [desktop-light.png](../../../apps/web/playwright-report/ops-viz/desktop-light.png) | 1440×900 | 和纸主题中排布与深色一致，股道、边界和特批文字保持对比。 |
| [desktop-drawer.png](../../../apps/web/playwright-report/ops-viz/desktop-drawer.png) | 1440×900 | P1-S3 行路卡的模型接力、基准 SHA、shortstat 和调度节点可读。 |
| [desktop-matrix.png](../../../apps/web/playwright-report/ops-viz/desktop-matrix.png) | 1440×900 | P2-W1 表格一次显示全部 11 列，fare-engine 追踪与只读、独占、特批的图例可辨。 |
| [desktop-telemetry.png](../../../apps/web/playwright-report/ops-viz/desktop-telemetry.png) | 1440×900 | 阶梯、四个 E2E 跃升徽章、末点统计、滑块与包标签均可读。 |
| [mobile-dark.png](../../../apps/web/playwright-report/ops-viz/mobile-dark.png) | 390×844 | 工具条有序换行，三条 Lab 标签进入首屏。运行图可横滑，页面本身无横向溢出。 |
| [mobile-light.png](../../../apps/web/playwright-report/ops-viz/mobile-light.png) | 390×844 | 和纸主题的控件仍可辨识，Lab SHA 和区间标签未重叠。 |

### 全仓工程检查

- `pnpm check` 退出 0。最终强制复跑使用 `TURBO_FORCE=true`，`TURBO_CACHE_DIR` 指向本工作树的 `node_modules/.cache/ops-viz-turbo`。Biome 检查 421 个文件，11 个包类型检查通过，0 个任务命中缓存。
- 本单元执行浏览器交互检查。页面里的既有 Vitest 与多浏览器 E2E 数字来自调度归档。

### Git 核对

- `git diff --cached --check` 检查各里程碑暂存内容。M3 提交前核对整个交付相对起点的路径与截图忽略状态。
- 三次里程碑提交均带项目规定的 `Co-authored-by`。分支供主控合入，未推送。
