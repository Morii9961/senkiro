# P3.5 E4 / E10 · Atlas 标签与手机抽屉 · 执行报告（中止交接）

| 项 | 值 |
|---|---|
| 执行模型 | Claude Opus 5.5（`claude-opus-5-5`） |
| 工作树 / 分支 | `E:\Workteree\SENKIRO\p35v2-atlas-legibility` / `feat/p35v2-atlas-legibility` |
| 基线 | `f6caca360859ea10d4bcaeb49dfc059caf34c50a`（含 `2860249`） |
| 状态 | **PAUSED_QUOTA**：每周额度用到 96%，只完成了复现与来源核对，**没有改动代码** |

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

## 4. 未完成

代码、单测、E2E、实拍都还没做。本报告是唯一一笔提交。
