# SENKIRO — 3D 系统深度技术预研与产品架构规划

2026-12-13 · Windows 桌面 Web · 技术决策稿 · 不改变 Phase 3.5 排期

**建议把 3D 做成日本铁路探索、换乘和旅行记录的另一种观察方式。** 地图负责找到对象，列车视角解释区间与城市的关系，重点车站剖切帮助判断下车后往哪走，票价和行程继续由各自的业务引擎回答。首次交付以一段约一公里的连续体验检验这些关系。

**本轮入选的是新大久保 JY16 → 新宿 JY17，山手线内环，目标 14 番线。** 上一轮选择代代木有充足的站台证据，但其进站折线有约 169° 的折返。本轮比较相邻段后，新大久保方向同样能用 E235 和已有新宿模型，中心线却平顺得多。它获得了优先查证和制作原型的资格，尚未通过方向轨迹、轨高和停车位置验收。

**资金与工程投入次序**　先验证可行轨迹与站台、再让站外与站内双向可达、再做可辨认的街区及光照，最后评估局部精模和内饰。保留现有 Atlas 和 Station Style v1，采用独立懒加载的 Three.js WebGL2 列车场景。城市数据可用标准 3D Tiles，铁路几何和运行单独存储。第一版没有驾驶操作、自由走动或全城精模。

## 阅读口径与证据边界

- 【源码已证实】包括本地文件、固定提交中的代码与数据声明。代码中的自述精度不等同于独立测量。
- 【运行验证】指下文有环境、输入和结果的实际检查，包括只读解析、公开服务清单和隔离模块测试。清单可达、应用就绪、持续帧性能分别判定。
- 【主资料】指运营商、数据发布方和技术标准。在线目录记录的是查阅时版本，非冻结源码。
- 【推断】包括建议、架构、经验预算、算术外推和未实装的验收门槛。所有路线图和矩阵的处置栏均属此类。
- 【待验证】包括没有获得许可、没有实际加载或未与现场核对的内容。报告不含第三方代码、模型、截图、密钥或原始数据库。本文自身离线可读，链接用于追溯。

### 固定版本索引

|代号|外部项目及固定提交|包版本与 Three 依赖|构建前提、代码许可|
|---|---|---|---|
|A|[oneplus7profan-jpg/tokyo-subway-simulator](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/tree/be49cd7e4594af7cb030ff44ded49802a2fedd07) · `be49cd7e4594af7cb030ff44ded49802a2fedd07`|1.1.0 · ^0.187.0|[脚本](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/package.json)、[说明](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/README.md)、[MIT](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/LICENSE)|
|B|[jeantimex/tokyo](https://github.com/jeantimex/tokyo/tree/1984760653e4800adeadcb3505b1e92347415dc3) · `1984760653e4800adeadcb3505b1e92347415dc3`|0.1.0 · ^0.186.1|[脚本](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/package.json)、[说明](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/README.md)、[MIT](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/LICENSE)|
|C|[norio/tokyo-platform](https://github.com/norio/tokyo-platform/tree/77e10dba6e52ea762614c1d0130e032cb2667e5c) · `77e10dba6e52ea762614c1d0130e032cb2667e5c`|1.0.0 · 0.187.0|[脚本](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/package.json)、[说明](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/README.md)、[MIT](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/LICENSE)|
|D|[nagix/mini-tokyo-3d](https://github.com/nagix/mini-tokyo-3d/tree/02b1338b7bc84f9dd089110b2ea2a418034a9aea) · `02b1338b7bc84f9dd089110b2ea2a418034a9aea`|4.1.0 · ^0.183.2|[脚本](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/package.json)、[说明](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/README.md)、[MIT](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/LICENSE)|
|E|[satoshi7190/three-plateau-tps](https://github.com/satoshi7190/three-plateau-tps/tree/869f53ecd5291af15084861d641f1da69d99ab0d) · `869f53ecd5291af15084861d641f1da69d99ab0d`|0.0.0 · ^0.170.0|[脚本](https://github.com/satoshi7190/three-plateau-tps/blob/869f53ecd5291af15084861d641f1da69d99ab0d/package.json)、[说明](https://github.com/satoshi7190/three-plateau-tps/blob/869f53ecd5291af15084861d641f1da69d99ab0d/README.md)、未核准代码许可|

以下 A–E 的文件链接均定位到表中的提交。在线演示可独立更新，运行观察不能反向证明部署与源码逐字相同。仅在隔离目录运行外部模块和验证程序，不把任何外部工程脚本接入 SENKIRO。

## 1　现有系统与真正的缺口

【运行验证】主机 `EnouiaSys`，工作树 `E:\SENKIRO\worktrees\integration-phase-3.5`，分支 `integration/phase-3.5`。开工 HEAD `a9383702c5145aeac6987ae971fff9b1b9416427`，工作区干净。与前次审查相同，复用其接线证据，本次重点重算候选几何与核查二进制资产。未使用远端 main 替代。沿用原 Work 会话，没有主动切换模型，执行环境没有独立暴露具体型号。

### 1.1 功能及联动清单

【源码已证实】路径以工作树为根，表中 Web 路径省略 `apps/web/src/`。必要联动指发布闭环所需，后续列是可选扩展。

|功能|已接线与证据|必要联动|后续或边界|
|---|---|---|---|
|2D Atlas|`slots/adapters/atlas-data-source.ts` 按区载入，`features/atlas/AtlasMapView.tsx:199–220` 使用 MapLibre 并限制俯仰。关东预览有 PMTiles|保留 2D，站点详情只展示有场景的区间入口|3D 总览只在覆盖范围内启用|
|线路、站点、复合站|`features/atlas/AtlasEncyclopedia.tsx:658–706` 按 station、complex、line 解析。`AtlasMapLayer.tsx:86–95` 选枢纽会清 station|保存起点，在列车上下文另存到站目标。使用 ID 加方向|`packages/data-kansai/src/hub-lines.ts:21–46` 多个服务可指向同一注册线路，不可反查唯一列车|
|车型|`features/vehicles/VehicleGallery.tsx:28,123–159` 懒加载及归档筛选，`features/journey/WebJourneyViews.tsx` 载入展示台|车型卡可标注本次是代表车型，缺模能继续|按已授权车次资料确认实际车系|
|运行|`packages/contracts/src/service.ts` 定义频率、Trip、StopTime、运营状态。`packages/data-kansai/src/route.ts:10–17` 关西 trips 和 stopTimes 为空|展示脚本与已核验运行事实分离|获许可再加逐班回放或实时观测|
|换乘|`features/route/RouteResults.tsx:246–254` 传 hubFrom、hubTo、stepFree，`packages/route-engine/src/generated/hub-transfers.ts` 已有离线摘要|站台跳转现有路径查询，保留有无台阶状态|由换乘反查哪段列车视角，按覆盖限制|
|票价、行程|`slots/registry.ts:61–85`、`workers/route.worker.ts:23–53`、`packages/route-engine/src/plan.ts:68–94` 正式求解和计价仅关西|3D 不调用虚构东京票价。资产失败不能影响关西报价|关东业务另获验证后才展示真实行程联动|
|乘车记录|`features/route/RouteResults.tsx` 的 recordRide，`features/journey/web-journey-session.ts` 的车辆候选|观看演示绝不自动记乘车、票券或足迹|用户已有记录可显式打开示意重放，未知车次保留 unknown|
|出口、站内导航|`slots/adapters/station-explorer.tsx:16–18,65–108` 梅田、京都、新宿，`packages/station-3d/src/ui/StationExplorer.tsx:252–285,574–618` 选层、寻路、平面图|到站选择楼层和 place，出口只有经核实的锚点才跳回街区|局部地下街和多出口切换，禁止凭几何相邻自动连通|
|探索、相机|`features/atlas/atlas-store.ts:13–65`、`AtlasMapView.tsx:322–347,398–412` 暂存分区中心、缩放和选择，相同对象返回可跳过自动定位|进入、暂停、定点观察、站内、返回，保持地图上下文|固定反向观察，不引入自由飞行|
|UI 导航|`packages/contracts/src/app-search-params.ts:34–54`、`app/search.ts:54–58`、`shell/HubPanel.tsx:55–96` 维护区域、枢纽与选择。现有 Journey view 有区域限制|新场景状态经显式校验，不能把东京列车塞入关西 Journey 的 view|URL 分享只带公共 ID、场景版本、观察点，私有记录不随链接外发|

【源码已证实】`packages/contracts/src/track.ts` 的 TrackSegment 是二维中心线，营业里程独立。TrackVerticalLayer 通过 segment ID 侧接。`contracts/src/station.ts` 的 StationPlace 可包含多条 PlatformTrack，StationLink 独立记录方向、连接可信度和无障碍信息。现有模型未提供校准的三维行车轨迹。`DESIGN.md:31,63,106–107` 冻结线路色用途、站内几何、相机和材质。Atlas 山手线 `#9ACD32` 与站图近似色 `#7fb62e` 分别保留，见 `kanto-meta.ts:363–395` 与 `packages/data-stations/src/shinjuku.ts:382–406`。UI 的色标置于场景色调映射之外。

### 1.2 已存的 LAB 能力与车辆

【源码已证实】本地历史对象通过 git show、ls-tree 检查，无分支切换。LAB A `35a8590` 的 `labs/a-tokyo-atlas-fare/src/simulation/trackSpline3D.ts`、`routeBuilder.ts`、`simulationEngine.ts`、`three/camera/cameraModeStateMachine.ts` 有弧长采样、双轨偏移、模拟和跟车。其 mockAdapter 使用旧 ID。LAB B `b2ed773` 的 `labs/b-umeda-3d/src/trains/trackPaths.ts:57` 及 `simulate.ts:136–168` 从站内模型生成列车位置。LAB C `19b2daa` 的 `labs/c-shinjuku-3d/src/trains/trackGeometry.ts:38–76`、`simulate.ts:114,282,321` 有站台边缘和按时间采样，含 40 秒进站、30 秒假设停站等显示常量。三者作为既往设计证据，未发现对应运行系统接入当前集成树。

当前 `packages/rolling-stock/src/catalog.ts:553–615` 的 `sk:vehicle:jp:jr-east-e235-0` 为非主推档案，11 辆选项、车体长 19,570 mm、宽 2,950 mm、每侧 4 门。assignedLineIds 为空。`builders/index.ts:716–800` 走通用车体，`glb-cache.ts:558–590` 生成缓存。档案、生成能力和真实列车逐车门位应分别验收。

【运行验证】车辆工作树 `E:\Workteree\SENKIRO\p35v2-vehicles`，本地 `feat/p35v2-vehicles` 为 `0a9595c4e77d3b1f8e2c8dcf6804d924d0a4d5b3`，检查时干净。分支的 `packages/rolling-stock/src/scene/vehicle-detail.ts:5–33` 使用单 Worker 的 Draco 解码器，`RollingStockSceneController.loadDetail` 在高档替换生成网格。以下直接解析 Git 中 GLB 的 JSON 块，按索引或顶点 accessor 数除 3，按 mesh 定义计数，未计节点重复实例、实际渲染多通道及裁剪。

|GLB 位置与车系|字节|估计三角形|primitive / 节点|
|---|---:|---:|---:|
|车辆分支 `packages/rolling-stock/assets/models/jr-west-223.glb`|144,868|22,052|15 / 1|
|同目录 jr-west-225|145,520|21,860|16 / 1|
|jr-west-281|116,764|17,620|12 / 1|
|keihan-8000|161,684|25,124|15 / 1|
|kintetsu-80000|124,796|26,336|13 / 1|
|shinkansen-n700s|104,884|21,802|12 / 1|
|LAB A `src/three/rollingstock/assets/jr-east-e235-0-consist.glb`|427,720|5,168|218 / 381|
|同处 E235 lead|148,036|1,756|76 / 130|
|同处 E235 mid|137,060|1,680|68 / 123|

九个样本的纹理与动画数组数量均为 0。六个在制模型未包含 E235，也没有独立车门节点层级。旧 E235 编组有 53 个节点名匹配 door、seat、interior、cab、handle 任一关键词，不能证明门可以正确开合或存在可用客舱。当前主工作树 git ls-files 未发现已跟踪 GLB/glTF。**近景未验收。** 缺少照片、材质、门轴、车钩间距、内外遮挡和运行画面对照，不能仅凭三角面数判定质量。

## 2　从外部源码到可重复的验证

### 2.1 A · 方向路径、车辆与站台

【源码已证实】[Vite 构建](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/scripts/build.mjs#L5-L18)将浏览器和服务端分开，复制许可。[Line、Journey、Vehicle](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/lines.ts#L4-L19) 描述线路、站序和旅程。[Game](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/game.ts#L55-L102) 选方向后构造 Course、Simulation、RailWorld，再按时间推进。[RailWorld](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/world.ts#L250-L295) 按可见位置组织车站和各节车体，每辆取一次 coach 姿态。

|核验项|实际路径和限制|
|---|---|
|数据血缘|[数据格式](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/public/data/README.md#L5-L24)、[地理说明](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/public/licenses/data.md#L28-L44) 把 2025 国土数值铁路平面资料、营业里程、OSM 方向轨迹和 GSI DEM10B 地表分开。资料称 2026-12-10 关东摘取构成 28 条方向路径。对向可见轨有简化偏移，部分道岔简化，深度含推估，不能视为全线双轨测量。|
|方向与采样|[Course](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/course.ts#L9-L105) 按方向选 tracks 中独立数组，path 带累计距离，zones 记录隧道和限速，profile 记录纵断。按 2 m 水平里程插值，前后各延 500 m。对 X/Z 取 h=-17…17、权重 exp(-h²/61) 的 35 点归一化卷积，覆盖约 ±34 m。源码注释称站台加强，但这段循环没有按站台改变核，不能据此认定有停车硬约束。平滑会移动控制点，平滑后的里程也需复核。|
|坡度与刚体|[coach、platformEdge、frame](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/course.ts#L106-L164) 用车长 ×0.348 的前后两个偏移点连弦，近似转向架中心，按弦算偏航和俯仰。曲率取航向差与距离比，坡度为高度中心差分。车体端部外扫与中段内切会影响站台间隙，源码沿区间扫描净空。这一固定比例不能套给所有车型。|
|轨道、隧道与站台|[Batch.sweep 和实例](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/geometry.ts#L91-L129) 将断面沿曲线扫掠，UV 依米制尺度。[trackSection](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/way.ts#L269-L303) 按隧道、桥与站区分段，[站台](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/station.ts#L125-L148) 分别生成边沿、铺装、触觉带。建议共用采样帧，接缝共用端环。|
|门的共同参照|[车辆规格](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/train/fleet.ts#L30-L37) 生成门中心数组和门宽，[车侧](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/train/shell.ts#L252-L274) 与 [站台门](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/station.ts#L230-L258) 同源，站台门另留余量。其端车和中间车共用门距属于简化。SENKIRO 应保留逐车门表及独立的真实站台门表，只有对准后才联动。|
|街区|[Skyline](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/cityscape.ts#L10-L97) 按 176 m 分桶，实例矩阵提取尺寸后按模数组合 UV，使用种子与发光贴图；[批次加载](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/cityscape.ts#L140-L202) 与 [岸线实例化](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/riverside.ts#L120-L185) 控制局部复杂度。建筑多为 OSM 轮廓的矩形近似，176 m 是项目选择，非通用标准。|
|运营真实性|[observations、makeLive](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/server/live.mjs#L20-L112) 处理都营 ODPT 区间、延误、观测历史和重复站序，站间进度是插值。[时刻表和统计回退](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/server/timetable.mjs#L154-L244) 区分 timetable 和 pattern，注册凭证条件下可取 Metro 时刻表。[说明](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/public/licenses/live.md#L7-L27) 明确统计模式中的编号、出发时刻与位置含合成。不能移植为 JR 东日本实时源。|

【运行验证】仅在隔离目录取固定提交的 TS 模块，由 Node 原生类型剥离执行。为语言初始化提供空 location.search。采用 M 的 getTrainSpec，虚构直线 (0,0) → (0,-350) → (0,-700)，里程 0/350/700 m，纵断两端高 0/4 m、平段各 100 m，限速参数 70，accel=3、brake=3.5，ride 模式，不接观测。使用原 [Simulation.step](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/simulation.ts#L152-L186)，每次输入 1/f 秒至结束。其每帧切为 ceil(dt×60) 子步，并非恒定步长累加器。

|输入频率|40 秒位置 m|出发 s|到达事件 s|修正前误差 m|开门完成 s|
|---|---:|---:|---:|---:|---:|
|30 Hz|344.133591|9.5333|72.5333|-0.059868|75.3000|
|60 Hz，两次一致|344.133591|9.5333|72.5333|-0.059868|75.3000|
|120 Hz|344.361818|9.5167|72.5250|-0.059074|75.2833|

车体中心在 s=350 时 y≈2.0 m，pitch≈0.009302 rad。所有终点回置 700 m，40 秒位置最大差约 0.228 m。终点相同并不能证明回放一致。以上频率是数值积分输入，未测渲染帧率。未构建完整游戏或接入 ODPT。复验全项目可用 Node 24、锁文件安装后运行 npm test、npm run build，再在本地运行浏览器用例，跳过密钥和真实服务用例。

### 2.2 B · 东京离线生产与运行时

【源码已证实】[区域配置](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/config.mjs#L7-L47) 是七个局部区域。[获取器](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/fetch.mjs#L1-L83) 下载 CityGML 的建筑、道路、桥、城市设施和植被，OSM 拓扑、GSI 地形及影像分层获取。[DEM](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/terrain.mjs#L9-L25) 用 5A，缺失退到 10B。[投影](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/shared/geo.js#L6-L21) 用局部等距圆柱近似及 256 m 方块，不宜把这个局部比例延展到整个都市圈。

- [编译入口](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/compile.mjs#L100-L150) 生成全区共享高程网格并解析地物。[实际调用](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/compile.mjs#L225-L310) 先调用 [profileRoads](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/roadprofile.mjs#L1-L52)，再调用 [profileRailways](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/rails.mjs#L1-L26) 和 [splitOutlineRoads](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/roadsplit.mjs)。道路轮廓与 OSM 中心线用于划分车行与人行区域。道路高架按 layer 映射 7/11/15.5/20 m、坡度参数 0.06，铁路示例有 6.2/12 m 和桥面约束。这些是渲染启发式，不构成铁路事实。
- [输出](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/compile.mjs#L510-L582) 包含 manifest、Float32 地形、路网 JSON、铁路 JSON、结构对象、分块网格及图集。[TKY1 v7](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/shared/tileformat.js#L23-L32) 使用魔数和格式号，[解码器](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/shared/tileformat.js#L130-L155) 拒绝不匹配版本。它是专用语义二进制，不能直接交给 3D Tiles 加载器。
- [应用入口](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/main.js#L90-L135) 创建 Streamer、环境和大气，[调度](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/streamer.js#L12-L120) 使用 2–4 Worker，最多两倍并行任务。入口默认约 900 m，类自身默认 1100 m，卸载滞回 250 m。屋顶与墙面高清纹理阈值分别 600/900 m，退档有 1.3 倍滞回。[Worker](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/tileWorker.js#L1-L54) 解码、网格化并转交缓冲。
- [道路网格](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/meshing.js#L118-L180) 调用 [createDraper](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/drape.js#L21-L80)，道路和标线按同一网格及对角线切分，路缘线也分割。5 m 是高程采样输入，256/ceil(256/5)≈4.923 m 是该贴地算法对齐边界的步长。两者不应混为一谈。
- [照片打包](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/photos.mjs#L1-L20) 将真实航拍屋顶、墙面分别存成最高 2048、1024 图集，另有 512 远景。斜拍墙面在近处容易拉花，[着色器](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/materials.js#L205-L340) 生成窗格、房间视差、窗帘、夜窗发光与玻璃掩膜。这能表达建筑尺度，无法确认某一家店的真实外观。
- [每帧调用](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/main.js#L500-L531) 更新场景、日光、街灯、镜面和后处理。[灯光](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/lamplight.js#L1-L32) 按焦点附近俯视图绘制灯斑并编码高度，降低上下层串光。[日月光](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/environment.js#L112-L147) 与 [大气](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/atmosphere.js#L1-L25) 组合物理天空、云、N8AO、辉光和色调映射。[玻璃和水面 SSR](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/reflections.js#L1-L47) 依赖屏幕深度，离屏退到环境反射。[水面镜像](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/mirror.js#L1-L55) 用半宽高二次绘制，遮挡、离屏与额外绘制成本不同。

【运行验证】实际读取[部署区域清单](https://jeantimex.github.io/tokyo/tiles/areas.json)和各区 manifest，格式均为 7。以下是包围矩形面积，不是逐地物精确覆盖，可能存在空地或重叠。

|区块|矩形 km²|瓦片|建筑记录|道具记录|
|---|---:|---:|---:|---:|
|Tokyo|9.416|180|12,934|31,273|
|Shiba|9.419|180|14,753|30,289|
|Shibuya|9.419|168|18,955|28,504|
|Shinjuku|9.415|168|21,576|30,084|
|Chiyoda|9.414|168|27,697|32,792|
|Chuo|9.419|163|5,722|16,005|
|Fujinomiya|9.469|180|19,129|12,287|

东京六块矩形合计约 56.50 km²，第七块在富士宫。演示并未连续覆盖东京都市圈。[新宿 manifest](https://jeantimex.github.io/tokyo/tiles/shinjuku/manifest.json) 原点 139.7005, 35.6896，X 东、Y 为 TP 高度、Z 南。高程网格 679×555×4 = 1,507,380 字节，极值 15.98 至 45.61 m。168 项 bytes 合计 19,512,317，单块 2,564–561,987，平均约 116 KB。不含所有贴图及辅助文件。[中心块](https://jeantimex.github.io/tokyo/tiles/shinjuku/t_0_0.bin) 实取 223,164 字节，用对应版本 decodeTile 解出 (0,0)、60 建筑、95 道具、60 标牌，与清单吻合。

【运行验证】执行 [原测试](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/tests/tileformat.test.mjs#L1-L52)，编码回读和 JIS 网格两项通过，缺全套涩谷编译结果，原测试明确跳过该分支。另以合成地表 h=0.4sin(x/7)+0.02z+0.3cos(z/5)，三顶点 (229,39)、(285,43)、(248,75)，比较顶点高程均值与重心贴地高程。原单面错差 0.41734 m，调用原 drape.triangle 产生 139 面，各重心最大残差 2.78×10⁻¹⁵ m。证明同网格插值在该样例一致，也揭示网格增长成本。未证明所有实景标线都无闪烁。

【源码已证实】[运行与发布说明](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/README.md#L109-L175) 给出东京、芝、涩谷、富士宫原始量约 3.6、3.0、1.3、0.2 GB，七区部署约 650 MB，编译数据不在源仓库。未拉整套原图或运行发布命令。需要全编译时先限定单区和数据许可，再运行其纹理获取、fetch --area、compile --area、test、dev。编译脚本的 4096 MiB 用于 Node 堆上限，不代表实际总内存。

### 2.3 C · 高圆寺站局部渲染

【源码已证实】[入口](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/main.ts#L30-L120) 要求 WebGL2、浮点颜色缓冲；[纹理路径](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/ktx.ts#L9-L44) 还检查 BPTC 和 RGTC，KTX2 携带 Zstd 压缩的 BC5/BC6H/BC7 原生块。该路径并不自动兼容所有 WebGL2 设备。[buildModel](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/model.ts#L15-L45) 依次构建对侧、站台、棚、轨道、周边和设备。[几何与材质基元](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/parts.ts#L15-L87) 提供板、杆、球、油漆、文字与障碍；[触觉铺装、标线、楼梯口](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/deck.ts#L12-L120)、[支柱、灯具、梁与线缆](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/canopy.ts#L18-L145)、[展板、座椅和小物](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/station.ts#L18-L190)、[周边楼房和阳台](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/city.ts#L66-L164) 是可借鉴的细节层次，不提供新宿站真实尺寸。

**实际照明路径**

1. [太阳方向和全景](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/daylight.ts#L3-L29) 为两个世界分别设定光向、光色，用 GLSL 配准 HDR 全景。它们是固定的不同场景，不是一套从早到晚的连续天文模型。
2. [烘焙入口](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/scripts/bake.mjs#L5-L20) 在回环地址启动 Vite，经 Playwright Chrome 执行 [MeshBVH 与 GLSL](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/scripts/bake.ts#L1-L61)，用 SAH 构建求交数据。[路径积分](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/scripts/bake.ts#L86-L115) 遍历 bounce 0…2，可额外向太阳做遮挡测试，天空、材质与发光共同贡献。[六向余弦权重](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/scripts/bake.ts#L129-L153) 积分后写入半浮点体积。
3. [运行时探针](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/materials.ts#L11-L50) 以 Data3DTexture 采样。[光源与反射](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/illumination.ts#L85-L133) 将定向光 PCF 阴影限制到站台附近，宽度 min(8192,设备上限)、高度一半，关闭自动更新。384 面宽的 CubeCamera 采集进入 PMREM 环境预滤波，为金属和玻璃提供间接镜面响应。它不等于实时全站光追。
4. [合批](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/batch.ts#L79-L116) 自动保留实例和多材质，兼容的不透明油漆走顶点色。[可见性](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/visibility.ts#L87-L158) 按长条站台组织分区并针对镜像裁剪。[启动让帧](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/startup.ts) 与 [prepare 与多通道](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/optics.ts#L275-L357) 预编译、分配和绘制。[AO 和光束采样](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/optics.ts#L33-L84) 结合深度与阴影，[HDR 合成](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/optics.ts#L192-L237) 含多级模糊、高光肩部、暗角、颗粒和色彩转换。对导航场景可去掉大部分镜头特效。
5. [截图](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/scripts/capture.mjs#L15-L45) 使用 1920×1080、页面就绪和鼠标锁定，另有 MediaRecorder、FFmpeg 转码。[测量](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/scripts/profile.mjs#L45-L144) 在测试服务注入时间和相机，统计启动、几何/贴图估算、绘制通道、计时查询和 disjoint。截图脚本有真实时间和输入，做像素回归还需额外锁时钟、随机种子、DPR 与相机。

**探针成本按源码重算**　32×12×224 = 86,016 个位置，间距 0.5 m。按单元计覆盖约 16×6×112 m，首末采样中心的跨度各少 0.5 m。384 条初始射线/点，共 33,030,144 条/状态，两个状态 66,060,288 条。每条还有可能继续反弹和投阴影，不能把初始射线数称为总求交次数。384 行一批，224 批。六方向×RGBA×半浮点 2 字节，每点 48 字节，192×12×224 纹理为 4,128,768 B = 3.9375 MiB，双状态 7.875 MiB，不含 CPU 副本、BVH、阴影和 HDR 中间目标。若三轴间距改为 1 m，在同体积约为 1/8，约 0.492 MiB/状态。探针 0.5 m 扩展到 1 km²、高 6 m，仅原始数据就约 2.304 GB/状态。只在室内小范围考虑。

**版本沿革**　【源码已证实】读取公开历史六条提交，并与[初版 7616dbe](https://github.com/norio/tokyo-platform/tree/7616dbe768b974862e32bafe83554400d68a728b) 对比。初版已有两时代、相同 daylight 配置、384 采样、CubeCamera 和压缩格式检查。[Pages 发布](https://github.com/norio/tokyo-platform/commit/bfe16ea5815f1e28127f73c0afaafb768f8945d9) 后新增[准备阶段响应改进](https://github.com/norio/tokyo-platform/commit/b764eb62b0f65b3ab913b84262916b5ec29c6fd2)、[2126 默认 SSR 与 F 键反射控制](https://github.com/norio/tokyo-platform/commit/99a356090359f29777f5b8be160411e91b79b841)、[加载提示和返回提示](https://github.com/norio/tokyo-platform/commit/e556ebd6031a556d79fca4d164dd7bf0af62a995)、[MIT 与素材清单](https://github.com/norio/tokyo-platform/commit/77e10dba6e52ea762614c1d0130e032cb2667e5c)。不能从“默认 SSR”推论所有反射是在这一版才开发。

### 2.4 D 与 E · 运营、跟随、地下空间

【源码已证实】D Mini Tokyo 3D 的 [静态载入](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/src/loader.js#L54-L85) 接收压缩的铁路、站点、要素、方向、车型、运营方和按日历选择的时刻表。[动态适配器](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/src/loader.js#L115-L178) 兼容 ODPT 原始与规范化结构。[默认轮询](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/src/configs.js#L45-L57) 的 60 s 与 15 s 是程序节奏，不能视作实际数据刷新保证。[trainStart、trainRepeat](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/src/map.js#L1571-L1725) 以时刻范围启动、衔接后继时刻表并转交跟随标志，[实时刷新](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/src/map.js#L2706-L2760) 更新线路状态、活动和候备车。[跟随朝向](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/src/map.js#L1490-L1535)、[trackObject](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/src/map.js#L3435-L3485) 可借鉴“选择对象与观察方式分离”。地图图标更新并不能满足实车车门对齐。[数据构建](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/README.md#L84-L110) 需数据和地图凭证，[构建入口](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/scripts/build-data.mjs) 有独立数据管线。未申请、读取账户凭证或验证实时服务。后续用合成乱序、过期、分支和改号夹具先核验，再接许可数据。

【源码已证实】E 的 [来源说明](https://github.com/satoshi7190/three-plateau-tps/blob/869f53ecd5291af15084861d641f1da69d99ab0d/README.md#L23-L38) 列出新宿区 2023 PLATEAU、GSI 轨道及道路中心线、适用 2018 年 3 月版的 R1 步行网络，QGIS 转 FlatGeobuf。[先载 FloorSurface 和角色](https://github.com/satoshi7190/three-plateau-tps/blob/869f53ecd5291af15084861d641f1da69d99ab0d/src/main.ts#L154-L229)，以向下射线找可站表面，[随后载入](https://github.com/satoshi7190/three-plateau-tps/blob/869f53ecd5291af15084861d641f1da69d99ab0d/src/main.ts#L255-L270) 室内设施、门窗、墙、闭合面、四个建筑网格、三个桥网格和三条线层。[FGB 解析](https://github.com/satoshi7190/three-plateau-tps/blob/869f53ecd5291af15084861d641f1da69d99ab0d/src/world/plateauGeometryLoader.ts#L21-L55) 读取流式要素。步行、轨道、道路线的调用分别传入 40、60、50 的 height，不能当作实测轨高。它证明可以对局部地下街进行分面交互，不证明所有 JR 站台、闸口、楼梯和真实换乘路径都已配准。根 LICENSE、LICENSE.md、LICENSE.txt 查询均未找到，package.json 无 license。代码与 Xbot.glb 权利均未核准。只参考行为，另从授权原始数据重建必须部分，未运行或复制其实现和角色。

### 2.5 官方数据与图形接口

【主资料】[PLATEAU 配信服务](https://docs.plateauview.mlit.go.jp/datasets/3d-tiles/) 说明 CityGML 转为 3D Tiles 和 MVT，传统为 1.0，2025 年度后部分数据采用 1.1。要覆盖两种容器，不能把年份当格式判断。[目录接口](https://docs.plateauview.mlit.go.jp/api/rest/operations/datacatalogplateau-datasets/) 区分 year、registration_year、地物类型、规格和 URL。按编译快照记录目录 JSON 哈希与获取日期。

【运行验证，沿用上一轮同机实取】2025 年新宿 13104、涩谷 13113 各有 bldg_lod1、bldg_lod2、bldg_lod2_no_texture、ubld_lod1、ubld_lod4。[新宿地下街 LOD4 索引](https://assets.cms.plateau.reearth.io/assets/7d/d6f2c5-80ca-4c58-ac34-a67de3786d04/13104_shinjuku-ku_pref_2025_citygml_1_op_ubld_3dtiles_lod4/tileset.json) 与 [LOD1](https://assets.cms.plateau.reearth.io/assets/e0/cde421-8b25-40de-9924-4e7d944f58cf/13104_shinjuku-ku_pref_2025_citygml_1_op_ubld_3dtiles_lod1/tileset.json) 的根区域约东经 139.69803–139.70362、北纬 35.69070–35.69501。项目 JR 新宿站点中心 35.68976 在其南侧。该包围盒说明覆盖有限，无法据此确定每个出口连通。新大久保北端 35.70011 还略超 B 演示新宿块北界约 35.7000，视距所需区域必须自行扩边。尚未逐建筑核对纹理与地表年份。

|选项|解决的问题|建议|
|---|---|---|
|[OGC 3D Tiles](https://www.ogc.org/standards/3DTiles/) 与 [CesiumJS](https://cesium.com/learn/cesiumjs/ref-doc/Cesium3DTileset.html)|地理层次、包围体、细化误差、缓存、地球坐标|城市跨区基线和对照查看器。先用样本测 1.0/1.1、元数据、坐标和合批。不为一个车窗常驻第二套地球引擎|
|[MapLibre 自定义层](https://maplibre.org/maplibre-gl-js/docs/API/interfaces/CustomLayerInterface/)|共享地图相机、GL 状态和深度|可选城市总览覆盖。地图 maxPitch=0、近裁剪和地下隐藏需求造成局限，列车和舱内使用独立相机|
|[glTF 2.0 / GLB](https://www.khronos.org/gltf/)、[GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html)|资源容器、节点、动画、PBR、Meshopt 或 Draco|优先用于车型、站台组件和小型地标。选择一种几何编码做解码时间/体积 A/B。GLB 自身不提供城市空间检索|
|[KTX2Loader](https://threejs.org/docs/pages/KTX2Loader.html)|按设备转码压缩纹理|共享纹理集用 Basis/KTX2 或已验证的桌面原生格式，保留小尺寸通用贴图。不能假设 BC6H 一定可用|
|自定义版本化二进制|站距、轨迹、索引、标注与高重复程序构件|只为稳定的铁路专用记录或实测瓶颈开发。先用可读清单与 TypedArray，避免自造第二套通用 3D 标准|
|[Three WebGPURenderer](https://threejs.org/docs/pages/WebGPURenderer.html)|WebGPU 和 WebGL2 后端|实验档，官方提供 WebGL2 后端回退。现有 GLSL 注入、深度纹理和特效不能据此推定兼容。生产基线仍为现有 Three 0.187.0 WebGLRenderer|

【待验证】用同一个裁剪街块、列车、透明车窗和雨棚，分别运行 WebGLRenderer、WebGPURenderer 原生后端及 forceWebGL。记录浏览器和依赖锁版本，比较深度方向、色域、阴影、拾取、丢设备、纹理转码、首帧编译及帧时间。新着色器需独立实现或改用可移植节点材质。任何后端不满足就退回 WebGL2，再失败则切 2D。上述官方文档是查阅日资料，未对 Cesium 或 WebGPU 宣称完成版本实装。

## 3　面向未来的统一架构

【推断】一个站点可以有多个服务，一个登记区间可以对应多条物理轨道，一座岛式站台也可以有两个番线。用稳定 ID 和带版本的映射串联这些关系。渲染引擎、数据格式、模拟时间和业务事实各自演进。

~~~text
运营商/许可时刻表 → 领域适配器 → Track / Service / Station / Fare → Route Worker → 路线、票价、记录
                                   │只读身份与来源               │只读换乘摘要
PLATEAU、GSI、许可轨迹、原创建模 → 来源登记 → 空间编译器 ←───────────┘
                                      │ 坐标与高程转换、拓扑、冲突检查、质量门
                                      ├ 城市层级 / 地形 / 3D Tiles / 图集
                                      ├ 方向轨道 / 纵断 / 站台锚点与站内映射
                                      └ 车辆 / 站台组件 / 光照派生物 / 版本清单
                                                ↓ 哈希、权限、缓存和分块
Atlas URL + 返回快照 → 场景控制器 → 流式调度 → 解码 Worker → 分帧上传 → WebGL2 场景
                          │                运行时钟 → 位姿/车门 → 相机、拾取与光照
                          └ 站台映射 → 既有 StationExplorer / 2D → 恢复 Atlas
~~~

上图中的换乘摘要只支持查找和跳转，禁止将渲染网格、脚本到发、屏幕量距或 LOD 简化结果反写到运营和票价数据库。City 导览、列车回放、站内导航的资源和异常边界分开。在线路业务之外设只读场景覆盖表，允许业务版本先行更新、场景因映射过期暂时下架。

### 3.1 四个观察尺度

|尺度|输入、空间与主要模块|输出与换景条件|资源策略|
|---|---|---|---|
|城市|区域、线路与复合站 ID、地理包围体、时刻、地形与建筑简模|城市关系、线路走向、选择和已覆盖区间|建筑簇、简化水岸和树冠。远处退到地形和天际线|
|街区|方向轨迹、里程窗口、局部投影、建筑/道路/桥/植被|连续列车姿态、地表关系、站场接近事件|按前向视锥和停车点预取，纹理与网格分别换档|
|站台|站台边缘、轨面、番线、编组、门表和 station place 映射|在站台侧观察列车、下车接点、站内选层与换乘|仅制作可见范围。站内切入后城市场景休眠或释放|
|车内|同一刚体姿态、窗框与视点基准、灯光及门相位|固定前望、固定侧窗、下车按钮|单节可见窗段，近裁剪独立控制。车外机位不加载隐藏客舱|

### 3.2 共享契约与坐标

|拟建契约|关键字段与不变量|
|---|---|
|来源与观察量|沿用 `packages/contracts/src/base.ts:4–38` 的 SourceRecord、Provenance、DataNature。每项含值或 null、来源、日期、适用范围、采集方式、误差、置信度及再分发权限。地物存在已证实不代表位置精确|
|空间框架|frameId、horizontalCRS、verticalDatum、epoch、geoidModel、unit、axis、origin、transformVersion、控制点与残差。高程未知保留 null|
|物理轨道|physicalTrackId、direction、orderedSegmentRefs、switchRoute、里程区间、平纵断、bank、结构物类别、有效期和质量标记。与线路及车次多对多|
|停车锚点|stationId、complexId、levelId、placeId、trackNumber、physicalTrackId、停止参考类型和 s、站台有效边界、轨顶和站台面、开门侧、门位、编组适用性、证据|
|运行对象|runId、serviceDate、servicePatternId、可空 tripId、ordered calls、throughServiceId、观测时间、时刻精度、时间依据、显示脚本版本、车辆版本。轨迹里程独立于营业里程|
|场景资源|tileId、包围体、几何误差、依赖项、内容哈希、压缩/解压预算、父级、许可引用、接口版与兼容业务版|
|观察状态|originSelection、activeObject、cameraPreset、s 或脚本 t、hub/level/place/trackNumber、返回快照、语言主题、动效与画质偏好。渲染对象句柄不能作为业务 ID|

**投影与高度。** Atlas 沿用 WGS84 [经度,纬度]。各源先按其真实 CRS、轴序、日期和垂直元数据读入，在双精度下转换到统一工程基准。东京可评估日本平面直角坐标 IX 系，具体 JGD 版本、成果历元与转换网格须先核查。以工程确认的正高基准为准，记录 TP 的版本；若输入为椭球高 h，按同一椭球、历元和大地水准面模型换算 H=h−N，禁止对已有正高再扣 N。3D Tiles 的地心变换、包围体高度、GSI 地表值、建筑地坪、桥面、轨顶、站台面、站内示意层高分别保存，任何一项都不能替代另一项。

客户端用局部东、上、南即 X、Y、Z 米制右手系。单区间可用固定原点，CPU 保持 double，GPU 上传 tile-local Float32。以精度需要触发换原点，例如局部坐标达到 8 km 左右时 float32 间距已接近毫米，几百公里会到厘米级。以验证误差和最长视距决定分块，短站段不持续漂移。在帧边界整体更新相机、车体、拾取、天空和阴影矩阵，保留双精度 s 与运行时间。长距离用分区切平面或地心坐标变换，不能把平面近似无界外推。

### 3.3 城市生产链与更新

1. **源登记。** 按市区、网格、年度、地物、规格和权利拉清单，保存来源对象到输出片的依赖图。先取走廊加视距缓冲，分别核对建筑、桥、道路、地下街、植被、水域和城市设施。LOD2 有纹理版仅代表选项存在，逐栋检查 UV、缺图、分辨率、年代及权利。未覆盖处用 LOD1 和自制程序材质，地标要有独立出处。
2. **共同地表。** GSI DEM 先处理空值、海岸、河面、水域和分辨率边界，跨块留一圈共享采样。水面按河段或水体建立独立基面，桥孔与岸线单独切边，海边不把所有缺值置零。公园、绿带、路面、道床依覆盖掩膜去重，树木避开轨道、架空线、桥下与建筑。建筑基底贴地并修正裙边，不允许整个坡面被最大建筑削平。
3. **道路与结构。** 优先用可核准的 PLATEAU 面与桥，OSM 只在许可边界内补拓扑与标签。根据连通图处理坡道和桥头，再分割道路、人行道、标线与路缘。按同一三角面插值，主地面不叠两层近共面几何。隧道口、地下开口和高架桥下按可见性切洞，必要时加近景遮挡壳。路网、铁路和水系交叉只生成空间检查，不推断换乘。
4. **铁路与车站。** 以核实的线路、站台和轨面控制点约束纵断。为结构交叠、隧道口、曲线净空和停车区域生成审查清单。程序建筑和树木先避让已确认的铁路净空；若两项都是可信原始地物，冲突转人工核查。不能为消除穿模而改动真实地理数据。
5. **分块与索引。** 256 m 作为首轮对照，试 128/256/512 m。远景用层次包围体与屏幕误差，近景按固定格索引；静态地物用 R-tree 包围盒，轨道按区间和 s 二分，近场精确拾取和碰撞才用 BVH。跨块使用同一顶点归属、边界哈希和共用控制点。重复柱、窗与轨枕分材质实例化，能动的门和需拾取的目标保留可映射身份。
6. **增量构建。** 源哈希、工具链、坐标转换、样式和许可版本共同决定产物键。只重编受影响片及邻接边界、跨界道路和父 LOD。流水线依次检查格式、单位、面朝向、无穷值、纹理、碰撞、来源、误差和预算。分发先上传内容寻址资源，最后切只读 manifest 指针，保留旧指针回滚。缓存拒绝未知版本和坏校验，不混用旧车门表和新停车点。
7. **运行时。** 以速度×预取秒数加制动区及视距决定前向窗口，倒退/换侧重新评分，保留小范围后方滞回。HTTP 内容哈希缓存与可撤销本地 LRU 分开。独立解码 Worker、可转移缓冲、主线程分帧上传，按请求世代丢弃过期结果。默认保住跟车和站台，依次舍弃镜面、远景高清、云和非必要散物。离开时取消任务、回收纹理、几何、渲染目标、计时查询及事件。禁止和路线 Worker 竞争长队列。

### 3.4 数据、编译、部署与终端成本

【推断】不定义唯一的“东京都市圈”行政面积。以下以 50、1,000 和 10,000 km² 三个规划面积演算，最后一档是扩容压力测试，不能当官方面积。B 的七区 650 MB / 65.97 km²≈9.85 MB/km²，混有共享文件、富士宫背景和不同密度。新宿单独二进制约 2.07 MB/km²，尚缺图集。原始整区数据约 0.02–0.38 GB/km²，取 0.05–0.40 GB/km² 规划城市；交付密度取 5–20 MB/km²。此处用十进制 GB/TB。

|规划覆盖|256 m 方块理论下限，忽略边缘|原料|单版交付|单版临时空间，按原料 2–4 倍|编译 CPU 情景|
|---|---:|---:|---:|---:|---:|
|50 km² 多段走廊|≈763|2.5–20 GB|0.25–1 GB|5–80 GB|5–50 核分|
|1,000 km² 密集区|≈15,259|50–400 GB|5–20 GB|0.1–1.6 TB|100–1,000 核分|
|10,000 km² 压力档|≈152,588|0.5–4 TB|50–200 GB|1–16 TB|1,000–10,000 核分|

编译假设每 10 km² 需 1–10 核分，未计网络、额外摄影测量、重烘焙与人工配准。8 个有效核、利用率 70% 时最大档墙钟约 3–30 小时。先对住宅、站场、高楼、水岸各抽一块实测 CPU、I/O、峰值 RSS、纹理转码和缓存命中再外推。双版本常驻最坏约 100–400 GB，可通过内容去重降低。若每月一万次访问、每次新增 15–60 MB，出口约 150–600 GB/月。费用按对象存储单价×常驻量、CDN 单价×出口、请求费和构建费分算。未选择厂商或报价。

浏览器只对当前工作集负责。900 m 圆形视域约 39 个 256 m 方块，按新宿均值约 4.5 MB 主二进制。若每片都保留 2048²+1024² 两张 RGBA8、含 mip 的图集，理论约 26.7 MiB/片，39 片约 1 GiB。按 8 bit/像素块压缩仍约 260 MiB。因此按距离和屏占比开高分图，精细建筑只保留少数。此估算也未含路网、解码副本、后处理与阴影，不能用网络文件大小估显存。

### 3.5 旧 LAB A 的四种症状如何分诊

【源码已证实】旧分支 `labs/a-tokyo-atlas-fare/src/three/` 已有地表噪声、分层偏移、灯点和蓝调变量。【推断】下表是验证假设，未现场复现旧版，不能说根因已查明。

|症状与代码|定位试验|有条件的替换|
|---|---|---|
|白地表 · `materials/groundShader.ts:45,125`、`city/surfaceTextures.ts`|输出未照明底色、地类掩膜和深度，关雾/曝光，统计空白像素和加载失败|先补缺地类、同源地表和低档基色，后补影像。若只有点亮后发白，改颜色空间和高光肩部|
|单调立面 · `materials/buildingLightingShader.ts:37–45`|同机位分别关闭纹理、窗格、距离衰减，核对宽高与窗频|按用途、楼层、街道朝向和米制模数组合，地标局部修正，远处混合真实照片|
|地面闪烁 · `generators/cityTerrainGenerator.ts:12,80–82`|逐层关闭路面/线/透明层，检查共面、near/far、区块缝、远处纹理闪烁|共三角面切分、重复面移除、贴花掩膜、合理 near/far 与 mip；polygonOffset 仅最后微调|
|蓝调弱 · `environment/skyEnvironment.ts:17`、`city/streetLights.ts:34–36`|分别拍天空、反照率、发光、照地和最终合成，锁曝光比较日落前后|从固定钟点因子迁移到太阳高度与天空亮度，控制冷天光、暖地面、窗灯和局部曝光，先修光比再加 Bloom|

## 4　光照、材质与美术尺度

【推断】以可识别的城市轮廓、正确空间层次、清晰站名和稳定光照为首要收益。统一线性光照流程，颜色贴图标 sRGB，法线、遮蔽与粗糙度按数据读入，合成后只做一次显示转换。亮暗主题只改变界面和既有站内主题。天气与太阳不改变线路标识色。

|技术|东京街区|重点站台与站内|车辆和固定客舱|取舍|
|---|---|---|---|---|
|PBR 与纹理|米制可重复粗糙度、少量照片屋顶、分用途立面|近处用材质区分混凝土、胶条、釉面、触觉带。冻结剖切不改材质|不锈钢分粗糙度、玻璃有厚度提示、门窗胶条与塑料|高收益。先查法线、尺度、纹理锐度和摩尔纹，再增面|
|天空、日轨与 IBL|按经纬度、日期、JST 计算太阳位置，天空 LUT 或低成本渐变配同向太阳。环境预滤波按时间分档|站外光随世界，棚内加固定灯带与冷天光。地下口做亮度过渡|沿轨采样室外环境，舱内灯按场景状态独立|固定 HDRI 适合基准图；动态场景用分档 PMREM，严防天空太阳与阴影相反|
|阴影|聚焦镜头附近和列车，远处用低频遮蔽；太阳变化到阈值才刷新静态阴影|烘焙静态 AO，列车单独投动态近影|近景接触阴影或简化遮罩，远车免投|优先解决车体漂浮。单 2048² 32 位深度约 16 MiB，8192×4096 约 128 MiB，未计临时附件|
|GI、探针与 lightmap|大范围只用天空漫反射、色调和少量 AO|固定墙体可烘焙低频 lightmap，运动物体用稀疏探针，局部才试 0.5 m|单节可共享静态局部遮蔽，窗口采所在位置天光|推荐先烘静态可见性和灯具贡献，太阳直射运行时算。双状态只混合间接项，避免双重直射和两套阴影鬼影|
|夜窗和照地|带稳定建筑种子的窗组发光，街灯俯视图带高度或按桥层分图|只保留关键灯具、出口与信息面板，文字不能过曝|灯具发光加少量面光近似。动态屏不伪造真实班次|单纯 emissive 未必照亮邻面。避免每窗一盏动态灯和全域泛光|
|反射与水|玻璃先用天空、粗糙度和视差，河面用波纹与菲涅耳，高档仅一片主水域镜面|抛光地坪局部环境贴图，雨天再试 SSR|窗内反射用单次预滤波或近似遮罩，保持看得清站名|避免车内多层透明重叠。SSR 有屏外缺失，平面镜需额外绘制，仅高档启用|
|曝光、雾云与天气|日落暖直射、蓝调冷天空与早亮灯，夜间保留轮廓。远处低频雾，云优先低成本层|进棚和隧道口按时间平滑调曝光，固定上下限|窗外和车内共同曝光，局部补偿有上限|高光肩部与暗部细节先行。体积云、体积光、雨滴、景深和胶片颗粒延后，不遮导向信息|

**档位。** 兼容档限制 DPR、无 SSR/平面镜/体积云、简化天空与阴影，缺压缩扩展退到通用低分图。默认档启用单组近阴影、分时天空、地面受光、真实屋顶和局部 AO。高档增加局部探针、动态投影、少量反射与近景组件。实验档才比较 WebGPU、体积云和多通道动态 GI。站台静态烘焙修改棚顶或灯具后要重烘相关区块，缓存键应含几何、灯具、材料、光照版本与采样配置。C 的固定双世界不能直接当日夜插值样板。

## 5　轨道、运动与车门

### 5.1 候选区间的重新排序

【运行验证】只读解析 `packages/data-kansai/src/kanto-preview/generated/kanto-segments-1.ts` 及 `kanto-vertical-odbl.ts`。用局部比例经度 90,400 m/°、纬度 110,965 m/°，累加平面段长；过滤小于 0.1 m 的向量，角度取相邻向量叉积与点积的 atan2 绝对值。仅作异常筛查。中心线反向可用于初查，不能替代方向独立股道。

|顺位与候选|源行、点数、折线约长、最大转角|视景、车辆及换乘|阻塞与降级|
|---|---|---|---|
|1 新大久保→新宿 内环 14|379 起，原记录方向相反。13 点，1165 m，12°。营业 1.3 km|E235、新宿 13/14 岛台、北通道。可验证地面与桥下/站场的城市关系，居住和商业街区转入大站|verticalClass unknown，order=1，elevationM=null。没有证据判定完整高架形态。需补单向轨、控制点、门侧和北端街景。可先做示意过渡|
|2 代代木→新宿 外环 15|337 起，11 点，1199 m，169°。营业 0.7 km|E235、15/16 岛台和北通道，覆盖两区，便于验证南口复杂结构|unknown，order=-1，高程空。末端越过站点约 212 m 回折。先查站内折线拼接和方向，再决定是否替换首选|
|3 新宿三丁目→新宿 丸之内线|7892 起，反向初查，4 点，281 m，9°，营业里程空|地下连续、换乘和剖切价值高，适合隧道曝光与站内图验证。无完整街景窗外收益|underground，order=-2，高程空，四点无法证明曲率。须另查实际隧道、终点番线、车型与门位。可做独立地下模板|
|备选 原宿→代代木|293 起，13 点，1316 m，9°，营业 1.5 km|地表街景与 E235 有价值|没有同等现成代代木重点枢纽闭环，适合后续扩展|

同次抽查新宿—中野 `:3944` 有 53 点、约 5371 m、177°，提示需要批量检查站中心拼接。**三段主候选均缺实测轨高。** 没有候选凭本表自动成为工程级轨道。若南段先取得可信实轨和停车证据，允许重排。仅凭地表图层丰富或层级数值不能提高真实性评级。

【主资料】[JR 东日本新大久保山手线内环](https://timetables.jreast.co.jp/2612/timetable/tt0857/0857020.html) 指向新宿、涩谷。[新宿站图及番线](https://www.jreast.co.jp/estation/stations/866.html) 列 14 为内环、15 为外环、13 为中央总武各站停车。[代代木外环](https://timetables.jreast.co.jp/2612/timetable/tt1654/1654030.html) 可作反例核验。以上证据确定常规方向与番线，不支持特定车次的临时改线、实际停车标与车门间隙。

### 5.2 首选对象和停车门槛

|对象|试验采用的现有 ID|
|---|---|
|起点和终点|`sk:station:kanto:jr-east-shin-okubo` → `sk:station:kanto:jr-east-shinjuku`|
|线路|`sk:line:kanto:jr-east-yamanote`|
|引用的登记区间|`sk:segment:kanto:jr-east-yamanote--jr-east-shinjuku--jr-east-shin-okubo`，引用方向 reverse|
|代表车型|`sk:vehicle:jp:jr-east-e235-0`，展示选择，不断言实际当天车辆|
|枢纽、楼层|`sk:complex:kanto:shinjuku`、`sk:level:shinjuku:jr-east-shinjuku-1f`|
|站台和番线|`sk:place:shinjuku:jr-east-shinjuku-13-14`，番线字符串 `14`，本地站内模型边 `z+`|
|换乘参考|`sk:place:shinjuku:jr-b1f-north-concourse`，经站内图搜索，不能把楼梯当无障碍路线|

站点见 `kanto-stations.ts:266–329`，站台见 `packages/data-stations/src/shinjuku-places.ts:1361–1452`，平台通向北侧楼梯的连接见 `shinjuku-links.ts:4897–4902`。z+ 是站内平面边的标识，转换到车体左右前需要核验世界航向和列车前进方向。严禁把站台中心 anchor 当停车里程。

### 5.3 轨迹编译与置信度

1. 先区分注册线路、服务模式、方向物理路径和站场股道。按运营图、许可测绘、合法现场观测和方向标注分级。有轨道交叉不一定有道岔。道岔记录入口、出口、可选路径、路向和有效期。首段仅制作已核准的一条进路，其他股道做背景。
2. 清重复点、识别折返、倒序、长跳、不同轨误拼和跨区断边。将大转角与短距离折返标为复核，先查分支选择和站内投影，不能用高斯滤波抹掉 169° 的错误拓扑。临时平行偏移仅远景使用，站场、隧道和停车段禁止用统一偏移生成另一方向。
3. 每个控制点记录轨顶、桥面、道路或地表的类型及垂直基准。已确认站台、隧道口和桥头固定，未知处仅做带约束的展示纵断。对轨顶至底部结构、桥下净空、隧道盖土、邻线间距、建筑交叠做截面和扫掠检查。缺可靠高度则标为推定，不能据 DEM 直接贴轨。
4. 在确定平纵曲线后重新积算 s，比较原始里程和营业里程，生成单调里程映射。普通段先试 2 m 间距，站场按弦高误差自适应细分。平滑不跨道岔和硬控制点。用连续切向、稳定上向和可核验超高求车体姿态，缺超高则不虚构精确倾角。按真实车辆转向架距求弦，逐车计算端部外扫、联结器间隙及车尾余量。
5. 停车点必须声明参考为列车前端、编组中心或具体车门，并有车向、节数与有效期。按逐车长度、联结间距和门偏移推算门中心，投影到真实站台边缘，再和独立的站台门开口表逐一匹配。未证实装有屏蔽门时不展示其确定状态。门侧不明、开口不匹配或模型过期则停在远景，提供“查看站台示意”，禁用同步开门特写。

### 5.4 运行时钟、直通与状态恢复

**运行**建议以脚本时间查单调分段 s(t)，停车平台段速度为零，门相位使用明确时间边界。若必须积分，固定整数 tick 加累积余量，渲染插值，支持检查点 seek、暂停、后台冻结和减弱动效。切换相机不能重启列车或重新抽样随机数。日照取独立场景时间，允许用户在同一停车时刻对比昼夜。

|显示标签|允许使用|缺失处理|
|---|---|---|
|实时观测，位置插值|有许可的列车、观测时刻、站或区间和官方延误。显示来源、时延、适用范围|乱序丢弃、过期撤销实时标识，停止推演或显式切时刻表。禁止外推进未知道岔|
|时刻表推算|同一服务日、运营商日历、到发和停靠序列，包括 24:xx 跨午夜|分钟级时间不能当秒精度；缺到达则停时标推估|
|演示或统计模拟|有说明的班距、区间脚本、代表车系、合成停时|不显示虚构真实车次、运行正常、延误、报价或个人乘车事实。首版默认此档|

直通使用稳定 runId 加有序 legs，各段保留运营商、物理轨、服务模式和可空 tripId。用 throughServiceId、服务日、交接站、停靠序号及后继声明确认承接。改号不必换车，换乘必须切换运行对象，分拆、并结和重复站名没有唯一后继就停在边界让用户选择。实名运行、合成脚本各自命名空间，近似渲染无权补全领域数据。

**站内与返回。** 新宿 `shinjuku.ts:976–1004,2583–2594` 北向 x-，1F=0 属示意值。梅田 `umeda.ts:14680–14689` 北向 z-。`packages/station-3d/src/scene/presentation.ts:55–71` 新宿高度显示比例 0.55，展开步距 6，默认紧凑；梅田展开步距 4。外部编制站外世界到站台、出口的锚点对照，至少取三个分布良好的非共线平面控制点，另用独立检查点验残差。层高单独测。若示意图存在局部拉伸，按锚点分段映射或只做语义切换，禁止全站强制刚性拟合。

到站先在站外真实尺度的可见片段给出站台侧观察，用户确认后淡切到现有 `hub=shinjuku`、level、selection，额外保存 trackNumber=14，避免把 13/14 整座岛台当一条轨。换乘继续调用现有 findStationRoute，楼层切换和无障碍状态原样保留。反向从站内看列车只能在匹配锚点时打开相同脚本时刻的固定站台镜头，出站时经已核验出口锚点回到街面。无出口坐标只显示站内信息。地下街只作为局部空间和路径证据之一，不由几何接触推算是否可通行。

模板站以通过、停靠、层级和换乘四项职责分级。通过站只有轮廓与线路识别，普通停靠站补雨棚、边缘、标识和上下车点，重点站才有明确换乘路径、楼层、闸口和少数易错出口。新宿与梅田保留已有模型，不要求同精度。站内相机 captureView/restoreView 位于 `StationSceneController.ts:401–407`，只恢复该模型自身。返回 Atlas 另存完整 URL、地图中心与缩放、运营商筛选、父复合站和焦点。后退、Esc、关闭和异常走同一恢复路径。深链接无快照时回到合法站点，不承诺刷新后恢复内存相机。

## 6　车辆近景与乘客体验

【推断】车辆资产分成系列规格、车型差异、编组实例与观察用局部内饰四层。车长、车体长、车钩中心距、转向架距、地板离轨面、门轴与门中心各自有来源，不能用 19.57×11 直接定义停止参考。外观以车头轮廓、窗门节奏、车灯、方向显示和涂装为验收对象。无证据时标代表车型，缺少的车次配属不做猜测。

|选择|旅客价值|资产、性能与维护|结论|
|---|---|---|---|
|无内饰固定前望|最清楚看到弯道、桥下和实站进路，易复核空间|一个相机，固定高度和视场。记作前望，避免暗示驾驶员真实眼位|原型与兼容档|
|固定驾驶室前望，不操作|有车头身份感，但挡风框或设备会遮挡|需逐系列核对前窗、仪表外形和授权。只做可见框与遮檐，仪表不提供模拟操作|后续，看资料成本|
|固定侧窗与简化客舱|最接近乘客寻找地标和确认站台的方式|单段窗框、内衬、门边立柱、局部座椅和扶手，复用材质与灯带。增加透明排序、舱内外曝光测试|首发推荐配前望，两种固定机位|
|完整可行走车厢|适合独立车辆展览，首段换乘增益小|需完整内衬、连接通道、座席、碰撞、广告、门、连续反射、无障碍和全车型回归|本产品当前不做|

同系列共用参数化门窗模块、座椅排、扶手和吊环实例、灯具壳、屏幕网格及材质槽。头尾车、普通中间车、特殊车厢和改造批次不得用同一个阵列盲替。站名屏只显示有出处的线路、方向和演示标签，商标广告优先省略。门网格与车体拆分、转轴和推拉方向单测。外部远档合并为低模和烘焙窗，街区中档实例化重复车厢，站台近档只载入视锥内车门/转向架，车内只绘制可见窗段，遮挡后立即降档。禁止 11 份客舱和朝内朝外两套透明玻璃常驻。

**验收取景。** 对每种外形分别留 1.5 m 门窗、5 m 车头斜视、20 m 站台全景和 100 m 远景，核对实车公开尺寸或获许可的正投影和照片。灰模检查尺度、轴向、法线、轮轨接触、耦合间隙、门扫掠；材质检查日夜反射、视角变化、玻璃排序、纹理 mip、颜色与窗内穿帮。使用 glTF 校验、资源统计和固定图像回归。现有六个分支模型和 LAB A 三个 E235 仅通过本轮文件结构读取，无一在本轮取得该验收。

## 7　技术吸纳矩阵

【推断】优先级按基础→体验→增强→实验排序。复杂度低为单模块，中为编译与运行协作，高为跨域配准、授权或渲染管线。直接复用仅指现有自有接口或明确标准，不代表已复制外部资产。A–E 的版本与许可见开头和第 8 节。

|层级|来源、能力与本地现状|处置与价值|权利、成本、依赖及复杂度|验收动作|
|---|---|---|---|---|
|基础|本地 atlas-store、HubPanel，已有状态|直接复用选择与返回，新增脚本快照|自有代码，需路由兼容，中|关闭/后退/失败恢复同一站和镜头|
|基础|A [方向与姿态](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/course.ts#L52-L115)，当前只有 2D 线|重写弧长与车体姿态，避免错误轨迹|MIT 方法、方向原料另核，固定控制点，高|曲线扫掠、过站、反向及折返拒绝|
|基础|A [停站](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/simulation.ts#L152-L182)、D [直通](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/src/map.js#L1616-L1665)，当前无运行时|重写可定位时钟、稳定 runId|MIT、真实时刻无默认授权，中|30/60/120 Hz 与 seek 得到同一结果|
|基础|B [离线编译](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/compile.mjs#L225-L310)，本地已有 2D pipeline|适配多源生产，区间化输出|PLATEAU/GSI/OSM 分开审，CPU 与存储高|跨片接缝、增量重建、哈希回滚|
|基础|B [共面切分](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/drape.js)、[纵断](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/roadprofile.mjs)，LAB A 用固定层级|适配地表，重写真实高架约束|拓扑与高程证据，高。切面会增三角形|坡面、桥下和路缘三种夹具|
|基础|B [工作线程](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/tileWorker.js)、[卸载](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/streamer.js)，现有 Route Worker 与地图分离|适配独立队列和流送|MIT，解码峰值、过期任务，中|快速往返 10 次，缓存稳定、报价不阻塞|
|基础|本地 StationExplorer 与 [地下分层](https://github.com/satoshi7190/three-plateau-tps/blob/869f53ecd5291af15084861d641f1da69d99ab0d/src/main.ts#L255-L270)，已有站内图|直接复用站内 UI，重写世界锚点|E 代码未核权，避免复刻；控制点和拓扑，高|14/13 分离、出口双向与无障碍反例|
|体验|A [断面](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/way.ts#L269-L303) 与 [米制 UV](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/geometry.ts#L91-L129)，现有示意站台|独立实现轨床、站台边与隧道口|原创建模，需轨迹与净空，中|跨块端环连续、无 UV 跳变|
|体验|A [门表](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/train/fleet.ts#L30-L37)、[乘客区](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/train/interior.ts)，本地参数体|适配可见窗段与逐车门位|代码与媒体分权，透明层开销，中|同里程切视角，错门数据禁开门|
|体验|B [照片](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/tools/pipeline/photos.mjs)、A [窗光](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/cityscape.ts#L71-L96)、[岸线调用](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/rivers.ts#L160-L175)|适配远照片近程序化与水岸模板|不取 A 图片，B 派生库另审。纹理高，中|近窗可读、远景无闪变、缺图降级|
|体验|C [基元](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/parts.ts)、[雨棚](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/canopy.ts)、[合批](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/batch.ts)|重写站外模板，保持原站内|MIT 思路、自制原件，依赖站台锚点，中|控制绘制调用，柱牌无遮挡|
|体验|B [天空](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/environment.js)、[灯斑](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/lamplight.js)，旧 LAB 有蓝调变量|适配日轨、分层地灯与稳定窗光|天空资源需逐项核权，中|四时段同机位及桥面串光对照|
|体验|C [分通道测量](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/scripts/profile.mjs)、[截图](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/scripts/capture.mjs)，本地已有 shots|复用本地脚本框架，适配测试注入|浏览器及 GPU 版本固定，中|保存相机、时钟、哈希、分位数与差异图|
|增强|C [体积探针](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/scripts/bake.ts#L129-L153)、[PMREM](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/illumination.ts)|暂缓到站台 AO 仍不足时，小范围试验|依赖烘焙机、位置和光源，重烘成本高|单档/双档/无探针盲测与显存比|
|增强|D [动态接入](https://github.com/nagix/mini-tokyo-3d/blob/02b1338b7bc84f9dd089110b2ea2a418034a9aea/src/loader.js#L121-L178)、A [估算分级](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/server/live.mjs)|适配来源标记，暂缓真实网络接入|数据合同、缓存时限、停运策略，高|断网和错序不造运营事实|
|实验|B [SSR](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/reflections.js)、[水面镜](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/src/world/mirror.js)、C [局部反射](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/water.ts)|按单水面和遮挡收益决定是否启用|二次绘制、深度与反射缓存，高|远景玻璃和车内反射无文字丢失|
|实验|WebGPU、全城 Cesium、B 自定义全量格式|保留比较基准，暂缓替换|后端改写、双资源驻留、版本迁移，高|同片对照，出现错误可完全退回|
|不做|驾驶评分、自由步行、全车厢碰撞、全城人工复制、E 角色|不采用，无法帮助首要换乘任务|权限、维护与回归面积过大|产品范围审查无驾驶、无开放漫游|

## 8　授权、风险与降级

【主资料】[PLATEAU FAQ](https://www.mlit.go.jp/plateau/faq/) 与[政策](https://www.mlit.go.jp/plateau/site-policy/)说明，城市模型版权归相应地方公共团体，适用开放条件允许商用。核对具体条目和例外，按适用 PDL 1.0、CC BY 4.0 或其他获准路径记录出典、URL、加工者及改动，不能暗示官方为改造结果背书。[国土地理院规则](https://www.gsi.go.jp/kikakuchousei/kikakuchousei40182.html) 要求相应的出典与加工说明，测量成果、第三方影像与个别瓦片另查适用要求。[OSM 版权页](https://www.openstreetmap.org/copyright) 规定归因与 ODbL 条件。区分制成作品与派生数据库，物理分库存放有助管理但不自动免除义务。[ODPT](https://www.odpt.org/) 逐项核验数据集条款、登记、用途、缓存、更新、再分发和显示要求。以下为工程发布门槛，并非对所有资源的法律授权结论。

|对象|可接受做法|禁止或等待确认|
|---|---|---|
|代码|A–D 的锁定提交有 MIT。将来若纳入代码实质部分，附版权和许可，并复核依赖|[A 媒体条款](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/ASSETS.md) 明示独立产品不可据代码许可直接复用其项目媒体。E 未核实许可，不搬代码、角色或打包 FGB|
|原始地理和运营资料|按源保留许可快照、修订日期、边界、商业及分发授权。公开站图可用于事实核对|不整图复制运营商导视、不从公开浏览推导批量再分发权。不拿旧 LAB 私有时刻表上线|
|派生数据|保留地物来源到瓦片、简化网格、纹理图集、烘焙贴图与截图的血缘。离线包和 UI 均含归因|[B 明确称编译区域是 ODbL 派生库](https://github.com/jeantimex/tokyo/blob/1984760653e4800adeadcb3505b1e92347415dc3/README.md#L170-L177)。不能混入主路网再按 MIT 发布；外部数据不明则只留占位|
|美术和声音|原创建模、经核权照片，逐项记录。不默认加载商标、广告和受限音频|[C 的 CC0 清单](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/CREDITS.md) 仅覆盖所列素材，不能扩展到所有素材和运营商品牌|

**发布决策**　每个输出含资产 ID、权利人、原始 URL、获得日期、年度、许可文本版本、商业/再分发标志、署名文案、加工说明、哈希、审核日期和撤回路径。任一必要输入无法确认时移除对应资源，不能以“仅展示”绕过。入口页提供当前区间来源与精度清单。

**故障隔离。** 建筑图集 404 → 自制无纹理或简化立面；车模损坏 → 参数车体或无舱前望；轨道、停车、车型版本不兼容 → 禁止精确回放，仍能看站图；番线歧义 → 枢纽概览；无障碍证据不足 → 保留未知；WebGL2 不可用或上下文丢失 → 站内 2D 和非地图站点列表；网络错误 → 可用的本地业务照常工作。区域不受支持继续按既有规则提示。不要让任意 3D 导入、资源 Promise、显存回收或远端授权服务成为 route、fare、quote 的前置依赖。

## 9　实施顺序、原型与可交付切片

【推断】以下顺序供未来立项，不分配 Phase 3.5 人力、迭代或日期。本轮仅做技术预研。

|阶段|可并行任务包|依赖与退出条件|
|---|---|---|
|0 立项前|源与授权清单、方向证据表、车辆比例核对、站台链接表、样本片数据量、图形设备矩阵|可继续只读与隔离验证。许可、控制点和可接受的示意边界未定前不承诺真实进站|
|1 空间验证|空间坐标和编译规范；轨道与脚本纯函数；一片地表与桥；站内状态映射夹具|冻结最小身份和垂直基准，收集方向、独立检查点、目标站台证据。未立项只做外部沙盒|
|2 体验骨架|方向轨迹、简模编组、机位与返回；来源和失败路径；近站区块预取|通过数值与跨视图测试后再接产品。相机站台映射优先于精模|
|3 可交付切片|外观、局部窗框、站场雨棚和 14 番线；四时段光照；固定相机与性能回归|计划、许可和真实性门槛明确后才开工。设置覆盖开关，一段失效可独立撤下|
|4 扩容|复核代代木进站几何，接反方向与 15 番线；丸之内线地下模板；用梅田验证跨区域坐标与显示比例|第二个区间不修改核心契约，新增成本主要是数据核验和局部资产。未达标则不全城铺开|

**验证原型 P。** 未来隔离沙盒只取新大久保南行进新宿的一段地表、一个结构物交叉和一处站台边。允许灰模或人工构造的高架、隧道口压力夹具，但与实景样本分标签。实现一条有 s 的轨迹、两个车体、固定前望和侧窗、一个站台选择及返回快照。要求跨帧率可重复、180° 异常夹具拒绝、轨道与桥体不穿插、跨片无闪烁、门位不可信时不联动。先用自生成数据和许可样本验证算法。本轮实际做了其中的模块实验，未制作或宣称已有完整 P。

**垂直切片 V。** 从 2D Atlas 选新大久保，看到常规内环方向、可展示区间和资料精度。用户主动进入后，载入邻近街区、正确侧的代表 E235、前望与固定车窗。沿已查证的南行进路连续进入新宿，靠近时预取站台，停车后可从站台侧看车。确认进入现有 1F 13/14 岛台，保持 14 号番线上下文，查看通向 B1F 北侧大厅的站内指引，原路或直接返回 Atlas。另可从站内反向进入同一停车时刻。若仍缺真实停车证据，只允许内部示意原型或明确降级入口，不能验收为真实停车切片。

**自动化产物。** 每轮编译保存原始目录版本、归一化空间表、方向轨、LOD、纹理尺寸和哈希、未解决冲突和归因清单。模型生产由参数表与源模型生成不同档 GLB，检查轴向、材质槽、门枢轴、三角形、贴图和动画索引。渲染回归保存镜头 JSON、事件时刻、太阳角度、随机种子、GPU 标识、丢包和缺图日志、定点截图、帧统计与差异区域。许可或锚点过期属于阻止该段发布的错误，其他地点仍能独立发布。美术差异由人工查看，不能自动把新截图接受为正确结果。

## 10　验收协议

所有数字均为【推断·建议预算】，只有第 1、2、5、11 节明确标【运行验证】的观察是本次检查结果。

### 10.1 地理、轨道与业务

|测试|建议门槛与失败动作|
|---|---|
|投影与高程|全区多个控制点，报告平面及高程 RMS、P95 与最大差。双精度投影往返数值误差 ≤0.01 m；跨块共边 ≤0.02 m。单独对外部留出检查点验街区平面 P95 ≤2 m，关键站台近景建议横向 ≤0.20 m、高程 ≤0.10 m。资料若精度不足，改标示意而非放宽证据口径|
|路线与结构|按桥头、隧道口、道岔、雨棚、站牌和实景地标留至少 5 个方向控制点。运营方站图核番线，授权正射图或现场资料核相对方位，现场或可信测量核高程。逐帧检查逆行、穿桥、漂浮、站台侧错误，任一关键错误阻止该段真实发布|
|位置与停车|30/60/120 Hz、抖动、暂停、跳时、后台恢复在同 t 的 s 差 ≤0.01 m。重复停车差 ≤0.10 m。真实停车参照与可比资料建议纵向偏差 ≤0.30 m，且门中心对独立门表差 ≤0.15 m、门洞重叠满足实际可用宽度。不同编组逐门验，不能用程序自己的中心表自证准确|
|状态联动|20 次站外与站内切换，站台与番线不串，恢复原实体、筛选和焦点。中心偏差 ≤1 个 CSS 像素、缩放差 ≤0.01。深链接和返回栈无死循环，切换语言、亮暗主题后同一位置不丢|
|业务隔离|坏瓦片、慢网、缺模、错误版本、无 WebGL2、丢上下文、无时刻表分别注入。关西同一查询的路线与报价业务字段一致，忽略耗时和请求 ID；关东不越权显示票价。不能生成乘车记录，也不能把未知 stepFree 显示为已确认|

这些是画面和交互的质量阈值，不是铁路施工、列车控制或安全判据。视觉连续性只说明模型内部一致，真实误差必须按独立资料和来源不确定度报告。

### 10.2 固定时间与相机巡游

用固定日期和地点快照，例如 2026-10-15、新宿站附近、Asia/Tokyo，记录实际求出的太阳高度、方位和当地时间。白天取当地正午，落日取傍晚太阳高度约 +2°，蓝调取 −5°，夜景取 −15° 以下。使用同一运行脚本单独重播四轮，不通过加速列车时间模拟太阳运动。

|镜头|定位|关注点|
|---|---|---|
|K0|起点上空固定俯视与朝向|地表空白、道路、水绿、站名、城市阴影|
|K1|起步后第一个控制点的前望|车窗边、双轨、轨枕和桥下层次|
|K2|弧长 50% 的固定侧窗|地标顺序、窗框视差、立面和玻璃、地面闪烁|
|K3|停车点前约 120 m 及入棚点|预取、阴影、灯带、曝光过渡和站台边|
|K4|停稳后 2 s，车内和站台侧各一帧|14 番线、车门与站台间隙、字牌和玻璃|
|K5|切到既有 1F，再到 B1F，最后返回 Atlas|选择、楼层、北向、无障碍提示、布局和返回相机|

初始 6 个检查点×4 时段至少 24 组，K4/K5 另存分视图。每组锁分辨率、DPR、视场、同版资源、光照、随机种子、时钟，关闭动态分辨率和随机颗粒，等关键瓦片与字体就绪后截图。地面闪烁需同轨缓慢移动的逐帧差分，静止图不足。对同 GPU、同版本做像素差异，跨设备用边缘与语义区域核对。站内冻结风格只按其原有主题检查。

### 10.3 性能与成本验收

- Chrome 和 Edge，1920×1080、DPR 1，记录 OS、CPU、独显/集显、驱动、浏览器、实际 GL 后端与供电模式。至少一台主流集显与一台独显。每模式冷启动 5 次、暖启动 5 次，预热 10 s 后按同一脚本连续采样至少 60 s，分别报告中位数、P95、P99、最长停顿和缺帧区间。冷启动清独立测试上下文缓存，暖启动复用内容缓存。固定网络例如 50 Mbps、40 ms RTT；另列本地静态资源以隔离网络。
- 默认档目标 P50 ≤16.7 ms、P95 ≤22 ms，兼容档 P50 ≤33.3 ms、P95 ≤40 ms。默认全通道调用建议 ≤400，主视图可见三角形 ≤100 万，计入阴影与反射的提交量另报。默认 GPU 计时 P95 先按 16 ms，CPU 主线程更新 P95 ≤6 ms，两者可能重叠。GPU 查询不可用或 disjoint 时标空。不能用 1000/平均帧率替代分位统计。
- 建议关键首包新增 ≤10 MiB，交互到可看低档画面冷 P95 ≤5 s、暖 ≤1.5 s。切站内已预取时 ≤0.8 s、返回地图可交互 ≤0.5 s。失败后立即可退出。`apps/web/tests/e2e/bundle.spec.ts:275–322` 已守入口 gzip <200 KiB 和引擎懒加载，继续守住，第三方重包不得进入初始路径。
- 场景新增 CPU 活跃缓冲和解码副本建议 ≤384 MiB，GPU 纹理 ≤256 MiB、几何 ≤96 MiB、渲染目标与阴影 ≤128 MiB，总计预留至 512 MiB，按设备降档。用 TypedArray 唯一 backing buffer 求 CPU 几何量；GPU 按实际压缩块、mip、层、面、MSAA、解析目标和深度估计，renderer.info.memory 仅对象数量。浏览器进程、系统 GPU 专用内存前后差和 GPU 抓帧可交叉估计，不等于精确逐场景显存。10 次进入退出后空闲资源应回到稳定平台，无持续增长。
- 参考本地 `apps/web/tests/e2e/atlas-camera.spec.ts`、`atlas-camera-reselect.spec.ts`、`packages/station-3d/scripts/shots.mjs` 的已有测试，额外覆盖场景版本不兼容、选择变更、门侧未知和离线失败。性能回归须保留每条原始帧数据和设备信息。

## 11　验证记录、剩余风险与决策

【运行验证】本轮在 SENKIRO 之外的独立临时目录进行。主机 EnouiaSys，Node 24.15.0、npm 11.12.1，隔离安装 Playwright Core 1.65.2，关闭安装脚本。使用全新无头 Chrome 159.0.8154.59，1280×720、DPR 1。浏览器报告 ANGLE / NVIDIA GeForce RTX 4080 Laptop GPU / D3D11，WebGL2、EXT_color_buffer_float、BPTC、RGTC 和 EXT_disjoint_timer_query_webgl2 均可用。此检测不代表低端设备。没有读取个人浏览器会话或 ODPT 凭证。

|验证对象|通过的部分|未通过或未执行的部分|
|---|---|---|
|A|固定提交模块直接执行，700 m 脚本数值试验，结果见 2.1。[Rivers](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/src/scene/rivers.ts#L160-L175) 实际接入 riverside。[平面层](https://github.com/oneplus7profan-jpg/tokyo-subway-simulator/blob/be49cd7e4594af7cb030ff44ded49802a2fedd07/public/data/README.md#L20-L24) 还引用都营 ODPT 线路资料，须与 OSM 方向库分开|未运行全游戏、真实位置接口或整城资产。验证部件不需要整库媒体|
|B|七份清单、中心瓦片实解、原测试两项和合成坡面比较。实取[部署页](https://jeantimex.github.io/tokyo/?area=shinjuku&radius=340&time=18.5&ortho=0)，加载参数限制范围，关闭地表航片|首轮约 100.6 s 后仍显示 textures，完成请求累计约 9.16 MB；第二轮并行空缓存导航 70 s 内未到 DOMContentLoaded。无完整加载性能。多 GB 原料及缺全区编译数据使本轮不宜重建全城|
|C|[部署页](https://norio.github.io/tokyo-platform/) 与两个探针资源 HEAD 可达，状态 200。首轮约 84.7 s 仍加载，第二次延长观察|第二轮约 365 s 累计网络事件约 52.65 MB，rusty_metal_04.ktx2 发生 ERR_HTTP2_PROTOCOL_ERROR，页面提示无法加载。并非 WebGL 能力检查未过。FFmpeg 在当前命令搜索路径未找到，未录制、烘焙或复现完整 profile|
|D、E|源码、构建入口、输入、许可和交互审查|D 的完整数据准备存在凭证前提，E 无明确复用许可。均未本地完整运行。E 可用新取得的授权 FGB 小样自建只读查看器，分层计算包围盒并与控制点校核|

上述现场毫秒与传输量都是单次网络观察，两轮统计分别取 CDP loadingFinished 与 dataReceived，不能彼此相减、当作完整资源包或产品冷暖性能。应用的就绪依据分别是 B 的加载状态与界面标记、C 的 [body.ready](https://github.com/norio/tokyo-platform/blob/77e10dba6e52ea762614c1d0130e032cb2667e5c/src/ui.ts#L85-L88)。未进入场景的测试绝不计算稳定帧率。

**C 的单独恢复试验成功。** 仅对隔离无头 Chrome 禁用 HTTP/2 后重新载入。约 266.9 s 检测到 help ready，画布宽 1280，CDP dataReceived 的 encodedDataLength 累计 57,882,556 字节，未记录失败请求。以约 5 s 间隔轮询，因此时刻含轮询误差。此后采 120 个 requestAnimationFrame 回调间隔，按升序第 60/114 个值分别为 4.3/8.5 ms，最大 15.6 ms。**这是帮助界面就绪后的短样本，未点击进入或执行巡游，既不是 GPU 耗时，也不是运动性能。** 不据此建议用户全局禁用 HTTP/2。它提示首屏强依赖大纹理时，单资源失败会使整个体验不可用，应独立提供低分替代、局部重试和退出通道。

【待验证】C 的完整复验可按锁定源码用 Node 24、Chrome 和项目锁文件，在独立目录先执行 build，再启动 preview，核对 body.ready、交互激活和首帧，然后用 profile 在测试服务做分通道检查；需要视频时补齐独立 FFmpeg。只有更改静态站台几何或光源时才需要 bake 和 bake --future。B 在网络稳定环境使用同一新宿 URL，等待加载层消失、记录入镜瓦片数和首帧，再离线复验有许可的单区编译包。A–E 均未执行部署、远端写入或完整源码全量构建。

### 仍需决策的两点

1. 是否接受站台与线路经核实、停车位置仍为示意的有限公开演示。建议可做内部验证，公开“真实进站”必须具备方向股道和停车证据。纯示意如要公开应单独标注，并禁用无依据的门位特写。
2. 是否将固定侧窗列为首发。建议保留前望和一处乘客侧窗，把完整驾驶室与可走客舱移出当前范围。优先投入轨迹、站台辨识和真实街区。

**结束复核。** EnouiaSys 上主工作树仍为 `integration/phase-3.5`、`a9383702c5145aeac6987ae971fff9b1b9416427`，porcelain 含未追踪检查无输出。车辆工作树仍为 `0a9595c4e77d3b1f8e2c8dcf6804d924d0a4d5b3`，无未提交修改。未切分支、修改 SENKIRO 源码或资产、提交、推送或调整排期。首选区间与方案均是本次预研判断，当前项目未开始实施这些功能。
