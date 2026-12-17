# P3.5 E4 / E10 · Atlas 标签与手机抽屉 · 执行报告

| 项 | 值 |
|---|---|
| 执行者 | Claude Opus 5.5（初次复现与来源核对），Codex Sol（修复与验收） |
| 工作树 / 分支 | `E:\Workteree\SENKIRO\p35v2-atlas-legibility` / `feat/p35v2-atlas-legibility` |
| 基线 | `f6caca360859ea10d4bcaeb49dfc059caf34c50a`（含 `2860249`） |
| 状态 | **READY_FOR_MERGE** |

工作树开工时并不存在，我从集成线头 `f6caca3` 用 `git worktree add -b feat/p35v2-atlas-legibility` 新建，已用冻结锁文件装好依赖。

## 1. 复现（依据 W5-S4 基线截图 `E:\Workteree\SENKIRO-evidence\2026-12-16\p35v2-exit\shots\`）

- **E4**　`02-atlas-kanto-zh-CN-1440-light.png`：z≈10.6 时，“押上駅複合体（都営・京成・メトロ・東武）”和“上野・京成上野複合体（異名同一複合体）”各折成两行，压在周边站点的圆点上；“東京駅複合体”“品川駅複合体”带内部用语；关东用“池袋駅”，枢纽却是“新宿站”，駅/站混用。390 宽的远景只有枢纽名，没有问题。
- **E10**　`04-atlas-shinsaibashi-zh-CN-390-light.png`：选中点和“心斋桥”站名落在底部抽屉上沿（约 y=420，抽屉从约 y=425 开始），被盖住一半。

## 2. 来源核对

### 2.1 短名

- 生产环境走 PMTiles（`kansaiAtlasBundle.pmtilesUrl = '/tiles/kansai-rail.pmtiles'`，关东为 `/tiles/kanto-rail.pmtiles`）。瓦片的 `station_complexes` 只有 `label_*`、`op*_*`、`hub_key`、`station_count`，**没有短名字段**。`atlas-geojson.ts` 加属性只影响无瓦片的回退路径，所以短名必须由样式表达式按 `id` 注入（`['match', ['get','id'], …]`）。
- 契约 `StationComplex` 也没有短名字段，`apps/web` 里没有现成的短名工具。
- 数据现状（已全量打印两地区复合体及成员站名核对）：
  - 关西 16 个复合体的 `names` 都是干净的地名（“大阪・梅田”“四条・烏丸”“京都”），zh/en 齐全，直接使用即可。
  - 关东复合体 `zh` 全部为 `null`。`ja` 多为“X駅”，其中 7 个带内部用语：`東京駅複合体`、`品川駅複合体`、`小田原駅複合体`、`熱海駅複合体（JR会社境界）`、`上野・京成上野複合体（異名同一複合体）`、`溜池山王・国会議事堂前複合体（異名改札内連絡）`、`押上駅複合体（都営・京成・メトロ・東武）`，另有 3 个带“（…境界）”（綾瀬、代々木上原、泉岳寺）。en 同理（“… Station Complex (…)”）。部分 `tokyo-metro-*` 复合体的 en 为 `null`。
- 拟定规则（只从现有名称推导，不编新名）：依次去掉末尾全角“（…）”或半角“ (…)”，再去掉“複合体”/“ Complex”，再去掉末尾“駅”/“站”/“ Station”（余下至少 1 字）。结果：押上、上野・京成上野、溜池山王・国会議事堂前、熱海、綾瀬、池袋、新宿；关西名称不变。地图上的复合体标签和枢纽标签都用短名，完整名称仍只在详情里显示，复合体、成员站和换乘关系都不变。

### 2.2 遮挡区域（抽屉尺寸）

- 抽屉是 `@senkiro/ui-kit` 的 `DrawerPanel`（Radix Dialog）。手机（<768px）上是底部抽屉，高度由内容决定，上限为 `--sk-sheet-max-height`（Atlas 为 `min(50dvh, 100dvh - dock - 10rem)`，见 `AppShell.module.css`）。桌面上是左栏，宽 `--sk-dock-width`。抽屉没有拖拽，“升降”只指开合和内容高度变化。
- 外壳没有把抽屉尺寸传给地图，但不需要改外壳也拿得到可用尺寸：从地图容器所在的外壳根节点（`closest('[data-pane]')`）读三类元素的 `getBoundingClientRect()`：`[role="dialog"][data-side]`（DrawerPanel 自带属性）、`section[data-layout]:not([hidden])`（CommandDock）、`[data-hub-quick-entry]`。**结论：现有 DOM 已提供可用的抽屉尺寸，无需改外壳**（这些选择器只读，不改其文件）。

## 3. 实施方案（未执行，供续作）

1. `atlas-geojson.ts`：导出 `complexShortLabels(index)`，按 §2.1 规则生成 `{ [complexId]: {zh, ja, en} }`。GeoJSON 回退路径也写入同一结果。
2. `atlas-style.ts`：
   - `AtlasStyleOptions` 增加 `complexShortLabels`，复合体/枢纽标签的 `labelExpression` 改为按 `id` 匹配的短名，没有短名时回落到原名。
   - 新增圆点占位层：在 `rail_stations` 上加 symbol 层，`text-field '●'`、`text-opacity 0`、`text-allow-overlap true`、`text-ignore-placement false`，minzoom 和过滤条件与 `sk-station-r{1,2,3}` 一致，放在复合体和车站标签层之上，让标签避开圆点（沿用 `sk-hub-badge-text` 已有的占位做法）。占位框边长约 8px，小于车站标签的径向偏移，免得挤掉站点自己的标签。
   - 新增 `sk-station-selected-label`：不设 minzoom，允许重叠且最先放置；普通站名层排除选中站，避免重复标签。这样选中站的名字在任何缩放级别下都可见。
3. `AtlasMapView.tsx`：
   - `occlusionInsets()`：遮挡矩形若贴某条边且横跨 60% 以上，就计入该边的内边距；角落小框按“遮挡面积较小的一边”计入。
   - 选中站的可见性改为：`bounds.contains` 且 z≥13，并且 `map.project(target)` 落在扣除内边距和约 32px 余量后的区域内，也不在任何遮挡矩形中。不可见时用 `easeTo({center, zoom, offset})`，按内边距算偏移。**不能用 `padding`**，否则它会持续留在相机状态里，让 `getCenter()` 和镜位记忆错位。选中线路时，`fitBounds` 的 padding 加上内边距（fitBounds 不会持续保留 padding）。
   - 用户镜位保护：显示选中目标后记下“待护目标”；一旦用户触发带 `originalEvent` 的 `movestart`，或者选中项被清空，就丢弃它。在外壳根节点上用 MutationObserver（只看 childList）和遮挡元素的 ResizeObserver 监听，经 rAF 节流；只有“待护目标”还在且已被遮住时才补移一次。半屏和整页切换（地图常驻）、抽屉开合、返回、重新选择同一站，都不会覆盖用户移动过的镜位。
4. `AtlasMapLayer.tsx`：预计不需要改，留作必要时把短名传进来。
5. 测试：在 `p35v2-atlas.test.tsx` 测短名规则（关东 10 例加关西不变）、样式中的 match 和占位层；在 `atlas-camera.test.tsx` 给 mock 加 `project`，测“被抽屉遮住时带 offset 的 easeTo”“用户移动后，抽屉尺寸变化不再补移”“mock 没有 project 时保持原行为”；在 `p35v2-atlas.spec.ts` 用 Chromium 测 390×844 心斋桥选中点位于抽屉上方，以及关东 z10.6 的上野、押上标签框不压圆点（用 `queryRenderedFeatures` 和 `project` 判断）。
6. 实拍：1440×900 和 390×844，明暗两套主题，关东和关西各拍远（区域默认镜位）、中（z12.5）、近（z15）三档，再加心斋桥选中、抽屉开合、整页切换后各一张。证据放仓库外 `E:\Workteree\SENKIRO-evidence\<日期>\p35v2-atlas-legibility\`。回归跑 `atlas-camera.spec.ts` 和 `p35v2-atlas.spec.ts` 四项目，在 PowerShell 下指定独立的 `SENKIRO_E2E_PORT`。

## 4. Claude Opus 5.5 初次交接时的遗留

Claude Opus 5.5 因周额度用到 96% 暂停，交接状态为 `PAUSED_QUOTA`。接手前尚未修改代码，也未运行单测、E2E 或新实拍。

## 5. Codex Sol 接手与实现

Morii 指定 Codex Sol 继续 E4 和 E10。接手时工作树干净，HEAD 为 `39622ded56958e11e622d6eefecc3547a9d76e53`。该提交和 Claude Opus 5.5 的复现、来源核对及署名保留。实施候选为 `f3037e11057ad1afb29cf1f9c1f03351d5ef8e5e`。

- E4　从关东索引的现有地名派生地图短标，按复合体 ID 应用到 PMTiles 和 GeoJSON 共用样式。上野与京成上野的两处地名都保留，押上显示地名。远景为可见站点圆圈预留碰撞空间，允许关东复合体标签选择斜向位置。详情仍读原始全名，复合体成员、换乘关系和站号来源沿用既有数据。关西沿用既有的复合体文字和放置规则。
- E10　从 Atlas 外壳的本地地图层读取实际底部抽屉的上沿和顶部 dock 的下沿。新选中的站若被挡，用当前动画的一次性偏移构图。可用范围变化后，仅在仍由自动定位接管时补移。用户拖动后保留镜位，同站重选和返回沿用既有选择及相机记忆。选中站有独立的站名层，也保留已核实站号的渲染条件。

## 6. 验证记录

| 命令或观测 | 结果 |
| --- | --- |
| `node .\\node_modules\\@biomejs\\biome\\bin\\biome check --write @files`，六个代码和测试文件 | 退出 0。 |
| `pnpm --filter @senkiro/web typecheck` | 退出 0。 |
| `pnpm --filter @senkiro/web exec vitest run tests/atlas.test.tsx tests/p35v2-atlas.test.tsx tests/mvpr-map/atlas-camera.test.tsx` | 退出 0，3 份文件共 71 项。包含 GeoJSON 与 PMTiles 样式共用、完整地名、抽屉尺寸变化和用户镜位接管。 |
| `pnpm --filter @senkiro/web build` | 生产构建退出 0。 |
| `pnpm exec playwright test p35v2-atlas.spec.ts --project chromium --grep 'Kanto overview\|phone sheet' "--reporter=list,json" --trace retain-on-failure --output <evidence>` | 端口 27704，退出 0，两项通过，19.3 秒。 |
| `pnpm exec playwright test p35v2-atlas.spec.ts atlas-camera.spec.ts atlas-camera-reselect.spec.ts "--reporter=list,json" --trace retain-on-failure --output <evidence>` | PowerShell 端口 27705。退出 0，246.119 秒。Chromium 11，Chromium Software 4，Firefox 6，WebKit 6，共 27 项通过，0 跳过、0 失败、0 flaky。 |
| `node capture-atlas.cjs <evidence-root> after-stable` | 生产预览端口 27709，退出 0，34 张 PNG。 |
| `node capture-atlas.cjs <evidence-root> fallback` | 生产预览端口 27708，退出 0。两地区各一张回退远景。 |
| `node capture-atlas.cjs <evidence-root> mobile-kanto-middle` | 生产预览端口 27710，退出 0，两种主题各一张。 |
| `git diff --check` | 退出 0。 |

配置保持原有超时和重试。新增浏览器用例同时要求上野与押上进入已绘制标签，核查站点圆心周边无这两条标签的碰撞框，并打开上野详情核对全名。手机用例核对抽屉间距、真实鼠标拖动、半屏与整页切换、返回、关闭后再点同一圆点和相机 padding 全零。既有用例继续核实 A01 线路记号及无号码站的诚实显示。首次定点只因 PowerShell 拆开 reporter 参数而退出 1，未收集用例。第一次类型检查的 effect 返回类型和样式表达式元组错误已修正，首次 Biome 命令的数组传参错误也保留日志。

## 7. 实拍核看

仓外根目录为 `E:\Workteree\SENKIRO-evidence\2026-12-16\p35v2-atlas-legibility\`。Playwright 原始结果为 `playwright-final.json` 和 `playwright-final.log`，定点及构建日志在同级。实拍使用生产预览，Chromium 的设备像素比为 1，Windows ANGLE 使用 NVIDIA GeForce RTX 4080 Laptop GPU。

- `before/` 的同机位原图记录关东两处内部长名和手机遮挡。手机站点的投影圆心与抽屉同时在 y=422。
- `probe/` 保存第一次短标和碰撞调整的反例。押上露出，但上野被碰撞检测隐藏。`probe2/` 保留增加斜向候选后的同机位复拍，两处都出现且没有覆盖圆点。
- 逐张核看 `after-stable/` 的 34 张图。桌面关东远景两处短标与圆点分离，关西远景保留大阪・梅田和京都枢纽。两地区中景可读线路标记，近景可读押上 A-20 与关西大阪难波 A01。390 宽关东的默认远景沿用缩放阈值，显示新宿枢纽。z12.5 中景原图中上野左贴画面边缘，`mobile-kanto-middle/` 的 2 张补拍以 z12 同时完整呈现上野与押上。
- 手机心斋桥最终圆心约为 y=296，抽屉上沿仍在 y=422。地图站名在圆点上方。打开、全屏折叠、重新展开、返回和关闭均在两种主题实拍。`after-stable/observations.json` 记录每张图的镜位、图层、抽屉上沿和全零 padding。
- 逐张核看 `fallback/` 两张远景。同一生产包在浏览器中只将两地区数据模块的 `pmtilesUrl` 置空以进入真实 GeoJSON 路径，轨道数据和样式代码来自生产构建。关东两处短标可见且远离站点圆心，关西远景保留大阪・梅田和京都。

第一轮截图中的中近景有标签淡入，原帧保留在 `after/`。尝试等下一次地图 `idle` 的补拍卡在第二帧，只关闭了确认属于该采集的 Chromium 实例，退出 1，留下 `after-settled/` 和原始日志。最终矩阵保留生产淡入设置，在默认淡入时长后补拍。

## 8. 核对边界

修改为三个 Atlas 源码文件、三份指定测试和本报告，全部位于派单写区。契约申请无。站名沿用关东既有索引，未添加未核实站号、站点或换乘。截图为 Windows 浏览器视口实拍，未测手机真机、其他硬件 GPU、非 Windows、线上部署或 Morii 人工签收。本单只提交 `feat/p35v2-atlas-legibility`，未合并、推送或发布。

## 9. E10 WebKit 手势稳定性补修

2026-12-16，集成树 `da81cdb` 的四项目原序第 276 项失败。关闭抽屉重选前，心斋桥圆心 y 为 989.529，超出 844 高的视口。此前拖动后、再次展开和返回时的镜位断言均通过。原始结果见集成树 `docs/status/playwright-report/coord-atlas-a7b6abe/playwright.log` 第 569 行。

项目锁定的 MapLibre GL JS 5.24.1 在 `src/ui/handler_inertia.ts` 保留最近 160ms 的输入采样。鼠标松开时，若窗口内少于两条有效采样，地图不追加惯性动画。原手势从 y=280 拖到 y=497 后立即松手。A 组第 3 次结束 y 为 784.616，镜位在返回时仍保持一致。点击该坐标命中了收起抽屉后露出的枢纽快速入口，错误快照显示实际开启了京都。

补修提交 `f3e8d08883fc339c42a8fc185ceaa2ffab2f0161` 只动 `apps/web/tests/e2e/p35v2-atlas.spec.ts`。鼠标按原坐标和 25 步拖动，确认地图已经移动完 217px 后保持按住 250ms，再松手并复核终点。250ms 是手势结束前的停留，覆盖 MapLibre 的采样窗口。应用代码、惯性设置、用例超时、重试和原有断言均未修改。

| 组别 | 日期 / PowerShell 端口 | 实际结果 | 纵向位移 | 拖动结束和历史返回 y |
| --- | --- | --- | --- | --- |
| A 原手势 / WebKit ×10 | 2026-12-16 / 27711 | 9 通过、1 失败，退出 1，266.214 秒 | 217.000–488.616px | 513.000–784.616px |
| B 停住后松手 / WebKit ×10 | 2026-12-16 / 27712 | 10 通过，退出 0，246.500 秒 | 217.000px | 513.000px |
| 四项目定点 | 2026-12-17 / 27713 | Chromium、软件渲染 Chromium、Firefox、WebKit 各 1 项通过，退出 0，36.600 秒 | 217.000px | 513.000px |

A、B 从 `apps/web` 执行 `pnpm exec playwright test p35v2-atlas.spec.ts --project=webkit --grep 'phone sheet leaves Shinsaibashi' --repeat-each=10 "--reporter=list,json" --trace=on --output <本组证据目录>`。四项目定点移去 `--project` 和 `--repeat-each`，其余参数相同。2026-12-17 执行 `pnpm --filter @senkiro/web typecheck`、`node ..\\..\\node_modules\\@biomejs\\biome\\bin\\biome check tests/e2e/p35v2-atlas.spec.ts` 和 `git diff --check`，均退出 0。

证据在原实拍根下的 `e10-gesture-stability/`。原始日志、JSON、退出码、逐次 trace、投影提取及 A 组错误快照均保留。A、B 使用昨晚的同一生产构建，12 月 17 日沿用已落盘的 B 组，对照未重跑。B 和四项目定点均无跳过、失败或 flaky。四项目定点也沿用同一构建，已核对入口 HTML 和 AtlasMapView 产物。此补修仅复验 Windows 定点，集成树四项目原序由总控另行验收。
