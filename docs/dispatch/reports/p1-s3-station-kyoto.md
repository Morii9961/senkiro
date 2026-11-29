# Dispatch Report — P1-S3 京都站第三轮

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p1-station-kyoto`
- **Base Commit**: `e8664862f19c11f03d92af032faec7f3dd144468`，通过 `b807abc` 合入。
- **Head Commit**: 本报告所在的三站补充提交。京都 R9 为 `0070fb2`。
- **Model Used**: Codex (GPT-6)
- **范围**: 京都四社的数据包、独立预览与共用渲染组件。按用户后续要求补充梅田调整和新宿 Lab C 样式迁移。

## 1. Owned Paths Check

`git diff --name-only origin/integration/phase-1...HEAD` 全部落在授权路径。截图与审片图在 Git 忽略的 `artifacts/p1-s3-shots/`。Git 跟踪的 PNG 为 0。

<details>
<summary>变更文件</summary>

```text
docs/dispatch/reports/p1-s3-station-kyoto.md
packages/data-stations/package.json
packages/data-stations/src/index.ts
packages/data-stations/src/kyoto.ts
packages/data-stations/src/kyoto/index.ts
packages/data-stations/src/kyoto/jr-central.ts
packages/data-stations/src/kyoto/jr-west.ts
packages/data-stations/src/kyoto/kintetsu.ts
packages/data-stations/src/kyoto/levels.ts
packages/data-stations/src/kyoto/model.ts
packages/data-stations/src/kyoto/public-bus.ts
packages/data-stations/src/kyoto/sources.ts
packages/data-stations/src/kyoto/subway.ts
packages/data-stations/src/kyoto/unconfirmed.ts
packages/data-stations/src/umeda.ts
packages/data-stations/tests/kyoto.test.ts
packages/fare-engine/src/pack.ts
packages/fare-engine/src/route.ts
packages/fare-engine/tests/pipeline.test.ts
packages/local-db/src/driver.ts
packages/local-db/src/index.ts
packages/local-db/src/opfs-fallback.ts
packages/local-db/src/sqlite.worker.ts
packages/local-db/src/web-protocol.ts
packages/local-db/src/web.ts
packages/local-db/tests/web-persistence.test.ts
packages/station-3d/package.json
packages/station-3d/preview/index.html
packages/station-3d/preview/main.tsx
packages/station-3d/scripts/copy-styles.mjs
packages/station-3d/scripts/preview.mjs
packages/station-3d/scripts/shot-metrics.mjs
packages/station-3d/scripts/shots.mjs
packages/station-3d/src/i18n.ts
packages/station-3d/src/plan2d/PlacesList.tsx
packages/station-3d/src/plan2d/PlanPanel.tsx
packages/station-3d/src/plan2d/StationPlan2D.tsx
packages/station-3d/src/plan2d/layout.ts
packages/station-3d/src/plan2d/symbols.tsx
packages/station-3d/src/planGeometry.ts
packages/station-3d/src/scene/StationSceneController.ts
packages/station-3d/src/scene/arch/context.ts
packages/station-3d/src/scene/arch/fittings.ts
packages/station-3d/src/scene/arch/gates.ts
packages/station-3d/src/scene/arch/platforms.ts
packages/station-3d/src/scene/arch/slabs.ts
packages/station-3d/src/scene/arch/vertical.ts
packages/station-3d/src/scene/arch/walls.ts
packages/station-3d/src/scene/camera.ts
packages/station-3d/src/scene/edges.ts
packages/station-3d/src/scene/geometry.ts
packages/station-3d/src/scene/labelModel.ts
packages/station-3d/src/scene/labels.ts
packages/station-3d/src/scene/materials.ts
packages/station-3d/src/scene/route3d.ts
packages/station-3d/src/scene/shape.ts
packages/station-3d/src/theme.ts
packages/station-3d/src/ui/CanvasOverlay.tsx
packages/station-3d/src/ui/RoutePanel.tsx
packages/station-3d/src/ui/RoutePicker.tsx
packages/station-3d/src/ui/StationDetails.tsx
packages/station-3d/src/ui/StationExplorer.module.css
packages/station-3d/src/ui/StationExplorer.module.css.d.ts
packages/station-3d/src/ui/StationExplorer.tsx
packages/station-3d/src/ui/StepBar.tsx
packages/station-3d/src/ui/Toolbar.tsx
packages/station-3d/tests/architecture.test.ts
packages/station-3d/tests/camera.test.ts
packages/station-3d/tests/explorer-controlled.test.tsx
packages/station-3d/tests/explorer.test.tsx
packages/station-3d/tests/kyoto-render.test.tsx
packages/station-3d/tests/labels.test.ts
packages/station-3d/tests/plan2d.test.tsx
packages/station-3d/tests/scene.test.ts
packages/station-3d/tests/theme.test.ts
```

</details>

## 2. Milestones Completed

| 步骤 | 状态 | 提交 | 检查与前后证据 |
| --- | --- | --- | --- |
| R0 工装与同步 | 完成 | `60e2b58` | 离线冻结安装与同步基线的全仓检查通过，基线单测 423 项。`r3-00-before` 保存京都 22 个用例。 |
| R1 命名 | 完成 | `167e8a1` | 更新京都旅客番线名称。用 `r3-00-before` 与 `r3-02-before` 对照。梅田的英文夹层名称在三站补充阶段纳入。 |
| R2 相机 | 完成 | `7c0ee8c` | `station-3d` 测试 72 项。正交入框、固定角度及比例分档。`r3-02-before` → `r3-02-after`。 |
| R3 材质 | 完成 | `4a7033a` | 包检查、构建、测试 74 项。浅暖材质、拼缝、描边和接地阴影。`r3-02-after` → `r3-03-kyoto-after`。 |
| R4 建筑剖切 | 完成 | `2fbb6b9` | 包检查、构建、测试 73 项。单层去掉其他层的填充，按规则绘制开口和设施。`r3-03-kyoto-after` → `r3-04-kyoto-after`。 |
| R5 路线与选中 | 完成 | `da7c2e7` | 包检查、构建、测试 75 项。路线白边、箭头、端点圆盘、逐段聚焦与选中混色。`r3-04-kyoto-after` → `r3-05-kyoto-after`。 |
| R6 3D 标签 | 完成 | `bcef03a` | 包检查、构建、测试 77 项。三语首屏与缩放标签。`r3-05-kyoto-after` → `r3-06-kyoto-after`。 |
| R7 2D 平面 | 完成 | `c051803` | 包检查、构建、测试 78 项。图标、番线胶囊、点位钳制和完整名称。`r3-06-kyoto-after` → `r3-07-kyoto-after`。 |
| R8 导视界面 | 完成 | `295b660` | 包检查、类型检查、构建、测试 80 项。在 1200／896／512 px 复拍。`r3-07-kyoto-after` → `r3-08-kyoto-after`。 |
| R9 京都交付 | 完成 | `0070fb2` | 修正共用地图的罗盘标识，使每张平面图仅有一个舞台罗盘。全仓检查、构建、测试与 E2E 通过。`r3-08-kyoto-after` → `r3-final`。 |

包检查、类型检查、构建及单测分别通过 `pnpm --filter @senkiro/station-3d check`、`typecheck`、`build`、`test` 执行。截图目录记录每个里程碑用于对照的实际画面。

### 数据与路线

京都模型包含 4 座车站、5 层、5 个付费域、130 个地点和 194 条连接，包络 111 × 76 示意单位。验证器零错误，同层矩形零重叠，三语地点和连接分别无重名。17 个站台与 7 个入口在常规和默认无台阶模式下，各 552/552 有序点对可达。逐边检查道路隔离、付费域边界及跨层仅用已核实电梯。严格筛选已核实无台阶连接时，23 个端点间 506/506 可达。涉及 34 番的 46 个有序点对依赖状态为 `null` 的通道。

### 官方资料与建模取舍

- JR 西日本构内图将地下东口标 B2F，无障碍表标地下 1 层。示意轴将其归并在 B1F。地下中央大厅按公共区域建模，资料未证实另有 JR 地下中央票闸。 [JR 西日本构内图](https://eki.jr-odekake.net/premises?id=0610116) · [JR 西日本无障碍信息](https://eki.jr-odekake.net/barrierfree?id=0610116) · [京都站大楼出入口](https://www.kyoto-station-building.co.jp/directions/)
- 新干线八条和八条东票闸位于 1F，中央和东换乘闸位于 2F。11–12 番的八条侧电梯直连 1F 与 3F，13–14 番电梯从 2F 上站台。路线通过两处已核实的 JR 跨社换乘闸，其他跨社换乘经过公共区。 [JR 东海构内图](https://railway.jr-central.co.jp/station-guide/shinkansen/kyoto/map.html) · [JR 东海无障碍信息](https://railway.jr-central.co.jp/station-guide/shinkansen/kyoto/barrier-free.html)
- JR 西日本 34 番保留下客用途与已核实的通道连接，通道的无台阶状态为 `null`。8 番为贯通股道，9 番为头端股道，两者共用站台。当前站台级 `terminus` 用于 10 番和其他独立头端站台。近铁 1–4 番均建模为头端。 [JR 西日本番线与设施](https://eki.jr-odekake.net/premises?id=0610116) · [近铁京都站构内图](https://www.kintetsu.co.jp/soukatsu/kounai/kyoto.html)
- 站台门仅记录已核实的 JR 西日本 2–5 番、新干线 11–14 番与地铁 K11 两侧。示意范围排除了 4F–11F、大阶段与百货卖场。 [JR 西日本站台门资料](https://www.westjr.co.jp/company/action/service/barrierfree/pdf/260624_press_tetsudoubarrier-free.pdf) · [JR 东海站台门资料](https://jr-central.co.jp/news/release/_pdf/000028623.pdf) · [京都市交通局站台门资料](https://www.city.kyoto.lg.jp/kotsu/page/0000219240.html)

## 3. Verification Results (Real Runs Only)

| 命令 | 实际结果 |
| --- | --- |
| `pnpm install --offline --frozen-lockfile` | 同步集成线后退出 0。 |
| `pnpm check` | 退出 0。Biome 检查 315 文件，类型检查 10/10 任务。 |
| `pnpm build` | 退出 0。构建 10/10 任务。 |
| `pnpm test` | 退出 0。17/17 任务，10 个包合计 445 项通过。Turbo 命中 13 个任务缓存。京都数据包 16 项含京都 8 项，`station-3d` 80 项。 |
| `pnpm test:e2e` | 退出 0，20/20 通过。首次失败为共用地图的罗盘定位匹配 4 个面板标记，移到独立舞台罗盘后单项与全量均复测通过。 |
| `pnpm --filter @senkiro/station-3d shots -- --tag r3-final` | 退出 0。京都 22 张截图、0 项失败。Chrome 159.0.8154.33，ANGLE D3D11，NVIDIA GeForce RTX 4080 Laptop GPU，硬件 WebGL2。 |
| 独立预览补验 | 电梯第 2 步显示 B2F → B1F，第 3 步回到 B1F。512 px 楼层菜单可切至 B1F，来源弹窗可滚动，横向溢出 0 px，Escape 关闭。 |

### M1–M13 京都指标

正式验收位于 `artifacts/p1-s3-shots/r3-final/metrics.json`。M3 和 M8 由 `camera.test.ts` 与 `architecture.test.ts` 断言。

| 指标 | 改前 | 最终 | 结果 |
| --- | --- | --- | --- |
| M1 首屏取景 | 浅 70.5% × 64.9%，深 70.4% × 64.3% | 浅 87.4% × 56.9%，深 87.4% × 57.0%。嵌入 896 px 为 87.5% × 67.5%，512 px 为 87.4% × 37.5%。 | 通过 |
| M2 模型 L* 中位／5% 分位 | 浅 59／34，深 23／16 | 浅 78／42，深 78／41 | 通过 |
| M3 展开楼层投影间距 | 未量化 | 比例 1.6／1／0.75 时为 11.77%／7.35%／5.52%，各自门槛 11%／7%／5% | 通过 |
| M4 首屏标签 | 24 个，缺 4 个车站标识 | 12 个，四座车站齐全 | 通过 |
| M5 标签面积与碰撞 | 最大 60.53%，13 张超限或有交叠 | 最大 15.35%，交叠 0 | 通过 |
| M6 省略号截断 | 单图最多 3 处 | 0 | 通过 |
| M7 平面设施字母标记 | 单图最多 25 个 | 0 | 通过 |
| M8 其他层楼板填充 | α = 0.16 | 0 个非活动楼层楼板，α = 0 | 通过 |
| M9 首屏绘制调用 | 3 | 4，路线最高 9 | 通过 |
| M10 横向溢出 | 0 px | 0 px（1200／896／512 px） | 通过 |
| M11 按下态最小对比度 | 5.42:1 | 14.35:1 | 通过 |
| M12 同点材质色相差 | 151.42°、1.42°、0.54° | 2.83°、4.75°、3.80° | 通过 |
| M13 页面异常与控制台错误 | 0 | 0 | 通过 |

最终 WebGL 样本的绘制调用／三角形数：全景 4／93,948，B1F 剖切 4／12,168，路线总览 9／97,868，路线同层聚焦 7／12,744，站台选中 5／94,080。补拍的电梯聚焦画面在 `artifacts/p1-s3-shots/kyoto-dark-3d-elevator-step.png`。固定无台阶路线走 B2F → B1F → 1F → 2F → 3F，共 17 步、4 次换层、2 次过闸、4 次使用电梯。

### 截图审片

逐张对照 `r3-00-before`、`r3-final` 和 `ref/`。表内省略共同的 `kyoto-` 和 `.png`。同机位按工装的宽度、主题、切层和交互复现。相机本身按 R2 更新。第一次最终矩阵通过自动门槛，第二次在罗盘修正后正式归档。并排审片图在 `r3-review/`。

| 截图 | 改前图 | 参考 | C1–C10 | 对照记录 | 最终拍摄轮次 |
| --- | --- | --- | --- | --- | --- |
| light-3d-home | 同名 | lab-c/c-light-overview.png | C1–C6 通过 | 首屏完整入框，浅暖楼板和线路色区分清楚。 | 2 |
| dark-3d-home | 同名 | lab-c/c-dark-overview.png | C1–C6、C10 通过 | 深色下保留浅色材质，四个站名与五个楼层标识可读。 | 2 |
| dark-3d-stacked | 同名 | sol-r2-live/r2-kyoto-zh-dark-overview.png | C1、C2、C6 通过 | 收拢后楼板按常规层距显示，保留完整取景。 | 2 |
| dark-3d-orbit | 同名 | sol-r2-live/r2-kyoto-zh-dark-low-angle-rotated.png | C3、C6 通过 | 低角度可辨五层，双切换前后的镜头方向通过断言。 | 2 |
| dark-3d-near | 同名 | lab-b/b-light-floor-2f.png | C4–C6 通过 | 建筑细部清楚，放大后切换至番线和设施标签。 | 2 |
| dark-3d-floor | 同名 | lab-c/c-dark-b1f.png | C1、C4、C6 通过 | B1F 与参考图一样突出当前层，其他层的楼板填充为 0。 | 2 |
| light-3d-route | 同名 | lab-c/c-dark-route.png | C4、C7 通过 | 浅色朱红路线连通五层，起终点与步骤条可读。 | 2 |
| dark-3d-route | 同名 | lab-c/c-dark-route.png | C7、C10 通过 | 深色下白边维持路线辨识度，沿线外的构件降对比。 | 2 |
| dark-3d-route-step | 同名 | lab-c/c-dark-route.png | C6、C7 通过 | 第 3 步在同层，显示 B1F。另拍跨层第 2 步。 | 2 |
| dark-3d-select | 同名 | lab-b/b-light-select-detail.png | C6、C9 通过 | 8·9 番站台与蓝色混合，旁边显示详情和路线操作。 | 2 |
| light-2d-1f | 同名 | lab-c/c-light-2d.png | C8 通过 | 1F 为单面板，双轨与番线胶囊分明。 | 2 |
| dark-2d-1f | 同名 | lab-c/c-dark-2d.png | C8、C10 通过 | 深色下设施图标与楼板有对比，页脚是两句说明。 | 2 |
| dark-2d-b1f | 同名 | lab-c/c-dark-2d.png | C8 通过 | Porta、JR 地下东口与地铁公共通道保持相对关系。 | 2 |
| dark-2d-route | 同名 | lab-b/b-light-2d-route-panel.png | C7、C8 通过 | B2F 起点胶囊入框、路线有白边与图例。 | 2 |
| dark-embed-896 | 同名 | sol-r2-live/r2-kyoto-zh-dark-3d-narrow.png | C1、C9 通过 | 画布占满容器，路线与详情移入下方。 | 2 |
| dark-embed-512 | 同名 | lab-b/b-light-narrow-390.png | C1、C9 通过 | 模型按长轴完整入框，楼层改用下拉。 | 2 |
| light-2d-2f | 同名 | lab-c/c-light-2d.png | C8 通过 | 标题缩写为首站加总数，完整站名可读取。 | 2 |
| dark-2d-3f | 同名 | lab-c/c-dark-2d.png | C8 通过 | 11·12 与 13·14 番同栏显示，比例上限保留。 | 2 |
| ja-3d-home | 同名 | lab-c/c-dark-overview.png | C4、C5 通过 | 日文站名、楼层和出入口可读。 | 2 |
| en-3d-home | 同名 | lab-b/b-dark-home.png | C4、C5 通过 | 英文较长站名换行，未截断。 | 2 |
| dark-sources-dialog | 同名 | 改前弹窗 | C9 通过 | 有遮罩及不透明背景，内容可滚动，Escape 关闭。 | 2 |
| light-embed-512 | 同名 | lab-b/b-light-narrow-390.png | C1、C9 通过 | 浅色窄窗保持完整取景，导视栏堆叠。 | 2 |

### 假设与取舍

- 按用户确认保留 27.7° 俯仰、24.6° 方位和完整取景。按站点和宽高比为短轴占比与层间距设最低值。京都的三个测试宽高比由 `camera.test.ts` 固定。
- 窄画布优先放完整模型，低优先级标签随可用面积减少。512 px 下的画布和导视分栏规则可独立从 CSS 容器查询调整。
- 京都旋转后的 B2F 平面图北针指右，方向来自 `planNorth` 和实际旋转，保留数据给出的朝向。
- 剖切保留当前层的垂直设施落点，并隐藏其他层楼板。双层聚焦只保留起止层，在同层步骤只保留一层。
- R8 截图取景初测纳入了新画布浮层。截图工装改为暂时隐藏浮层再采样，保留含浮层的完整交付图。京都阶段核验 22 张。三站补充阶段复拍完整矩阵。

### 未做事项

- 京都通过独立预览验收。生产 Web 仍显示京都建设中入口，接入属于 `apps/web` 的后续任务。 [京都预览](http://127.0.0.1:27531/kyoto/)
- 铁路设施形状、距离、时间与实时电梯状态未现场测量。距离和步行时间继续保留 `null`。

### 梅田与新宿补充验收

- 新宿迁入 Lab C 的取景方向（极角 1.1、方位角 −0.36 弧度）、层高比例 0.55、默认展开比例和付费区材质。站名锚点采用 Lab C 的站属区域几何中心及最高层，首屏恢复全部 10 座车站标识。相机仍使用共享正交取景与既有交互。
- 梅田使用 Lab B 的相机方向及 5／9 的常规和展开层距。统一深浅付费区色相，英文夹层使用 M2F。B1F 虚线标出已核实的闸外通路，如 Whity、Diamor 和北新地一带。虚线表达连通关系，走向为示意，沿用原路由图。
- 两座 Lab 只通过 Git 只读命令取得参考。仓库实际改动位于 `feat/p1-station-kyoto` 的授权路径。两站前后都在同一独立预览工装拍摄。

| 车站 | 硬件 WebGL2 截图 | 深色首屏取景 | 深色 L* 中位／5% 分位 | 首屏标签 | 单层／全景／路线绘制调用 |
| --- | ---: | --- | --- | --- | --- |
| 京都 | 22 | 87.4% × 57.0% | 78／41 | 12，覆盖 4 站 | 4／4／9 |
| 梅田 | 16 | 88.0% × 76.6% | 74／37 | 16，覆盖 7 站 | 3／4／9 |
| 新宿 | 16 | 87.7% × 54.4% | 71／41 | 18，覆盖 10 站 | 4／4／9 |

- `pnpm --filter @senkiro/station-3d shots -- --hub=all --tag r3-all-first` 退出 0，54 张、0 项失败。改前图在 `r3-umeda-before` 和 `r3-shinjuku-before`。Lab 参考图分别使用 `ref/lab-b`、`ref/lab-c`，两站 32 张最终图已逐张检查，审片总览在 `r3-all-first/{umeda,shinjuku}-review.png`。
- M3 按两座 Lab 的取景与层距复测。比例 1.6／1／0.75 时，梅田的最小投影间距为 4.18%／2.93%／2.20%，新宿为 2.28%／1.42%／1.07%。新宿以 Lab C 的紧凑层叠还原为准。M8 实查两站 B1F，梅田 22 块、新宿 111 块可见楼板均属于活动层。
- 梅田全景 33,996、路线 35,732 三角形。新宿全景 100,860、路线 101,996 三角形。两站的最大标签覆盖率分别为 15.29% 和 15.72%，零交叠。新宿深色 L* 中位数由 60 升至 71，同机位材质最大色相差为 5.12°。
- 本次 `pnpm check`（315 文件、10 个类型检查任务）、`pnpm build`（10 个任务）、`pnpm test`（446 项、17 个任务）、`pnpm test:e2e`（20/20）均通过。 [梅田预览](http://127.0.0.1:27531/umeda/) · [新宿预览](http://127.0.0.1:27531/shinjuku/)

## 4. Contract Requests (if any)

当前合并无需契约变更。若后续要为 8·9 番共用站台表达仅 9 番的车挡，需要股道级 `terminus`。

## 5. Open-Source & Honesty Self-Check

- [x] 交付路径内无密钥、`.env`、运营商地图资产或截图。
- [x] 官方资料只用于核对站内事实。来源和官方外链由 `SourceRecord` 和 `StationExternalLink` 指向原发布者。
- [x] 未确认的连接或设施状态记录在 `unconfirmed.ts` 或保留 `null`。道路未加入寻路，跨运营商付费区经过合法闸口。
- [x] 计价拒绝回归验证畸形拒绝对象返回 `ERROR`，计价回调未执行。
