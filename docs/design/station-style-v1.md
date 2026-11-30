# SENKIRO 枢纽室内 3D / 2D 风格定稿 v1（Station Style v1 ·「和纸沙盘 · 轴测」）

> **状态**：定稿 · 2026-11-29。取代 `docs/02-phase1-atlas-spec.md` §6 旧版（2026-11-28）中的全部视觉数值；§6 现为本文件的摘要。
> **适用**：`@senkiro/station-3d` 与 `@senkiro/data-stations` 中的梅田、京都、新宿，以及之后所有枢纽。
> **依据**：
> - Lab B `lab/b-umeda-3d@b2ed773` 的代码，以及发布截图（`labs/_worktrees/umeda-sol/labs/b-umeda-3d/shots/t23-desktop`、`t24-release`）；
> - Lab C `lab/c-shinjuku-3d@19b2daa` 的代码，以及 2026-11-29 在临时只读工作树里的实拍；
> - 第二轮交付 `feat/p1-station-kyoto@f2511dc` 的审查（30 张交付截图 + 实机预览）；
> - `transit-station-3d` 技能及其 references；`packages/ui-kit/src/styles/tokens.css`；`docs/brand-v1.0.md` §7。
>
> **用户拍板（Morii，2026-11-29）**：
> - **S-1** 3D 默认镜头用**正交轴测**（Lab B 做法）。
> - **S-2** 打开「全部楼层」时**默认分层展开**，三站统一；展开层距约为叠放时的 2.5 倍，可切回「按实际叠放」。
>
> 参考图本地副本（git 忽略，仅本机）：`E:\Workteree\SENKIRO\p1-s3-guide-r3-7e11d1\artifacts\style-refs\{lab-b,lab-c,sol-r2-live}\`。目录不在时按 §12.2 重新生成。

---

## 0. 一句话

一座浅色暖调的建筑剖切模型，放在随主题变化的桌面上，用约 28° 的正交轴测俯看。楼层默认拉开。颜色只用来区分五件事：闸外、各社闸内、站台、路线、选中。标签少而准。

## 1. 原则（冲突时按顺序取舍）

1. **诚实优先**。按规则生成的造型（墙、柱、闸机通道数、长椅、踏步数）要在代码注释和报告里写明「不代表实际」。不为了好看编造构件数量或位置。未核实的写 `null`。
2. **模型是主角**。画布里最显眼的是模型，标签和控件只做辅助。
3. **主题只换桌面和灯，不换模型**（出自 Lab C `sceneTheme.ts` 的注释）。深色模式下模型仍是浅色材质，只把明度降 4–5%。
4. **少即是准**。总览只标站名、番线和楼层，细节随缩放出现。
5. **以画面为准**。每项改动都要同机位拍改前、改后。测试全绿不等于做对（`transit-station-3d/references/plan-2d.md` 的教训）。

## 2. 取舍总表：从哪个 Lab 取了什么，为什么

| 维度 | 定稿 | 来源 | 理由与证据 |
| --- | --- | --- | --- |
| 投影 | 正交轴测 | Lab B `src/Scene.tsx` 约 L89（`OrthographicCamera`） | 用户拍板 S-1。远近等大，整站铺满画面，标签位置稳定 |
| 默认俯角 | 仰角 27.7°，相对规划南偏东 24.6° | Lab B `Scene.tsx` L194 `view = (53, 67, 116)`；Lab C `camera.ts` `HOME_POLAR = 1.1`（仰角约 27°） | 两个 Lab 都在 27–28°。Sol 第二轮约 47°（`scene/camera.ts` 的 `VIEW = (0.45, 1.17, 1)`），五层压成一张薄饼（实拍 `sol-r2-live/r2-kyoto-zh-dark-low-angle.png`） |
| 取景 | 投影外接框不超过画布宽 88%、高 84%，且至少一边 ≥ 80% | Lab C `camera.ts` `homePose` 的 fit 比例 `{ x: 0.9, y: 0.86 }` | Sol 实测：京都 67%，新宿只有 41.5%（`visual-metrics.json`） |
| 层叠 | 默认分层展开，展开层距 = 叠放层距 × 2.5 | 用户拍板 S-2；Lab C `prims.ts` 的 `EXPLODE_GAIN = 2.4` | 京都叠放时 B1F、B2F 被 1F 整片盖住；Sol 的「分层展开」按钮在默认俯角下几乎看不出变化 |
| 叠放层距 | 把各数据集的中位层高差归一为 5 个示意单位 | Lab B `Scene.tsx` `fit()` 中的 `order * 5` | Sol 用 4 单位加 47° 俯角，层间屏幕距离只占约 5% |
| 材质色 | Lab C 浅色调色板；深色主题只降明度 | Lab C `src/ui/theme.ts` 的 `PALETTES` | Sol 深色主题用 `#383f4a`、`#434d59` 等深灰材质，模型与 `#181c22` 背景糊成一片 |
| 闸内色 | 按运营商区分的粉彩（饱和度 25–55%，明度 78–85%） | Lab C `floorPaid` | 旧 §6 规定「饱和度 ≤ 22%」，各社分不出来 |
| 表面质感 | 一个材质，每个实例带 `finish` 属性（瓷砖、混凝土、道砟、盲道、玻璃、金属） | Lab B `src/surfaces.ts` 的 `architecturalMaterial()` | Sol 只有一种地板接缝，所有面一个样 |
| 明暗 | 着色器里按高度做 AO 渐变，加接地软阴影贴花；不用阴影贴图 | Lab B `surfaces.ts` 末行的 `vHeight` 渐变；Lab C `geometry.ts` 的 `shade` 与 `mergeDecals` | 分层展开后，实时阴影会把下层罩黑（`scene-3d.md` §1） |
| 描边 | 所有不透明构件画边线，合批一次绘制 | Lab C `src/ui/scene/geometry.ts`（`outline` 边线） | 轴测体块的轮廓靠描边才清楚；Sol 没有描边 |
| 构件 | Lab C 的规则构件，加 Lab B 的站台设施、楼梯、电梯、闸机造型 | Lab C `scene/arch/*`；Lab B `src/architecture.ts` | §6.2 逐项列出 |
| 单层视图 | 其余楼层只留极淡轮廓（填充 α ≤ 0.06，描边向背景混 70%） | Lab C `scene/arch/context.ts`（`ghost` 时 α ≤ 0.08） | Sol 的 0.16 实心幽灵楼板发灰发糊（实拍 `r2-kyoto-zh-dark-3d-3F.png`）；半透明大面片曾被用户否决（`scene-3d.md` §3） |
| 路线 | 白色描边 + 朱红带 + 白色箭头 | Lab C `scene/routeLine.ts` | 见 §7 |
| 选中 | 颜色向选中蓝混 55%，加背面描边；不整块涂色 | Lab C `context.ts`；Lab B `Scene.tsx` 的 `outlineMaterial` | Sol 把整条 8–9 番站台涂成纯琥珀色（`r2-kyoto-zh-dark-select.png`） |
| 3D 标签分级 | 按「相对首屏的缩放倍数」分级；首屏 ≤ 12 个 | Lab B `src/scene/labels/config.ts`（`Z1 = 1.12`、`Z2 = 1.8`） | Sol 按绝对「像素/单位」分级（`labels.ts` 的 `MID = 3.25`）。京都尺度小，首屏就进入中景，一次出现 24 个标签 |
| 标签样式 | 站名用无底框文字加光晕；番线用小胶囊加线路色点 | Lab C 实拍 `lab-c/c-light-overview.png` | Sol 每个标签都是带框长条，几乎盖满模型（`r2-kyoto-zh-dark-zoomed.png`） |
| 2D | Lab C 分栏规则 + 图形设施符号 + 番线胶囊 | Lab C `Plan2D.tsx`、`planLayout.ts`；Lab B `FloorPlan.tsx` | Sol 用字母 `S/E/L/SEL` 当设施符号，标签截断成「Cent…」 |
| 侧栏 | 路线面板照 Lab C `RoutePanel`；详情卡照 Lab B `DetailSheet` | Lab C `panels/RoutePanel.tsx`；Lab B `ui/panels/DetailSheet.tsx` | Sol 的起终点是 128 项平铺下拉，混有「梯道·下端」等非目的地 |
| 按下态 | 墨色实底反白；朱红只留给路线和焦点环 | Lab B、Lab C 的分段控件；`tokens.css` 注释（朱红仅用于 focus/active 标记）；brand §7「精密、克制」 | Sol 的楼层按钮是整颗朱红药丸，过响 |
| 布局 | 按容器宽度响应（container query） | — | Web 里 `<StationExplorer />` 嵌在 `HubPanel` 抽屉中，宽度只有 512–896 px（`apps/web/src/shell/HubPanel.module.css`）；Sol 只在 1440 px 独立页里截过图 |

---

## 3. 相机与层叠

### 3.1 投影与默认视角

- 使用 `OrthographicCamera`。视锥半高由取景函数算出，缩放靠 `camera.zoom`（Lab B 做法）。
- **默认方向**：从目标点指向相机的方向，水平分量取「规划南」并向「规划东」偏 24.6°，仰角 27.7°。这就是 Lab B `view = (53, 67, 116)` 在梅田 `planNorth: 'z-'` 下的方向。
- **主体横放**（与 2D 用同一个判定函数）：取总楼板面积最大的楼层（相同 `ordinal` 合并计算），对该层最大的连通块套用 2D 的主体横放规则（现有 `plan2d/layout.ts` 的 `rotated` 判定）：
  - 该块规划东西长：北朝屏幕上方，相机在南侧。京都 1F 属于这种。
  - 否则北朝屏幕左方：相机在西侧、远处为东，同样偏转 24.6°。这是 Lab C 新宿首屏的方向（`HOME_AZIMUTH = -0.36`，用户 2026-11-20 选定），也与第二轮新宿 2D 1F 的「← 北」一致。
  - 梅田按规则输出即可，在报告中记录结果。
- 实现为纯函数 `homePose(dataset, view, aspect)`，返回 `{ target, direction, zoom }`，可在 vitest 中断言。
- **取景**：分层展开后全部楼层的投影外接框外加 0.6 单位边距，必须满足 `宽占比 ≤ 0.88`、`高占比 ≤ 0.84`，且至少一边 ≥ 0.80。

### 3.2 控制

- 左键旋转，中键或右键平移，滚轮缩放，键盘 `+ / −` 缩放、方向键平移（Lab B `Scene.tsx` 约 L1500–1515）。
- 限制（照 Lab B）：`minZoom 0.55`、`maxZoom 5`、`minPolarAngle 0.15`、`maxPolarAngle 1.44`（弧度）；目标点限制在模型包围盒内（Lab C `targetLimits`）。
- **切楼层、切展开、切主题、选中对象时，不重置用户当前的方位角和俯仰角**，只平滑调整目标点和缩放，让新内容重新入框（Lab C `focusPose` 的做法：保持当前方位角）。只有「重置视角」回到默认视角。Sol 第二轮的 `setActiveLevel()`、`setExploded()` 都会调用 `resetView()`，必须去掉。
- 过渡动画 320 ms，缓动用 Lab C `easeInOut`；`prefers-reduced-motion: reduce` 时取 0。

### 3.3 显示层高

- **叠放**：`y = elevation × k`，其中 `k = 5 ÷（该数据集相邻 ordinal 间标高差的中位数）`。京都 4 → 5（`k = 1.25`），梅田 5 → 5（`k = 1`），新宿 4 → 5（`k = 1.25`）。数据里的 `elevation` 不改。
- **展开**：`y = elevation × k + ordinal × 7.5`。每层多出 7.5，层距变为 12.5，是叠放的 2.5 倍（S-2）。
- 「全部楼层」进入时默认展开。工具条开关「分层展开」默认处于按下状态，松开即按实际叠放。单层视图不展开，开关禁用。
- **首屏可读性硬指标**（纯函数可测）：默认视角、展开状态下，相邻两层楼板基准面中心的屏幕垂直距离 ≥ 画布高度的 9%。

## 4. 主题、灯光与渲染

| 项 | 浅色 | 深色 | 来源 |
| --- | --- | --- | --- |
| 场景背景（桌面） | `#ebe7dd`（= `--sk-color-surface-sunken` 浅色） | `#262b33`（= `--sk-color-surface` 深色，也是 Lab C 深色桌面） | Lab C `PALETTES.*.background` |
| 半球光 | 天 `#f3f6ff` / 地 `#c9bdad`，强度 1.6 | 天 `#ffffff` / 地 `#8f959e`，强度 1.45 | Lab B L104；Lab C 深色 ambient |
| 主光（方向光） | `#fff3dd`，2.0，位置 (−44, 98, 48)，`castShadow = false` | `#fff7ec`，2.1，同位置 | Lab B L105–107；Lab C key |
| 补光（方向光） | `#dce6f5`，0.35，位置 (60, 40, −70) | `#dce6f5`，0.4 | Lab C fill |
| Tone mapping | `NoToneMapping` | `NeutralToneMapping`，exposure 1.06 | Lab C `sceneTheme.ts` |

- 灯光强度是起始值（three 0.187，物理单位，与 Lab B 同为命令式 three）。按 §13 的亮度门槛微调，不要大改。
- `renderer.shadowMap.enabled = false`。不用全局半透明遮罩，也不用整体乘色压暗模型。
- 保持按需渲染：只有相机移动、状态变化或过渡动画时才出帧。

## 5. 色板（`packages/station-3d/src/theme.ts` 的场景部分）

### 5.1 通用材质（取自 Lab C `PALETTES`）

| 键 | 浅色 | 深色 | 用途 |
| --- | --- | --- | --- |
| `floorUnpaid` | `#e2d5b7` | `#d8cbac` | 闸外地面（暖沙色） |
| `floorPaidDefault` | `#ccd4dc` | `#bfc8d2` | 未列出运营商的闸内地面 |
| `wall` | `#f8f7f3` | `#edece7` | 矮墙、壁柱、门洞梁 |
| `platform` | `#c9ced5` | `#bcc2ca` | 站台面（站台不用运营商色） |
| `platformEdge` | `#f7f7f4` | `#f3f3ef` | 站台边缘白线 |
| `tactile` | `#e3c04b` | `#e2bd44` | 盲道黄带、梯段端部黄条 |
| `trackBed` | `#8f8b84` | `#7b7771` | 道床 |
| `rail` | `#4d535b` | `#40464e` | 钢轨 |
| `column` | `#eceae4` | `#e3e1db` | 站台柱 |
| `stairs` / `stairsSide` | `#c4c8ce` / `#8e96a0` | `#bbc0c7` / `#858d97` | 楼梯踏步 / 梯梁 |
| `escalator` / `escalatorSide` | `#474d55` / `#9fb6c6` | `#3d434b` / `#98b0c1` | 扶梯梯级 / 栏板 |
| `handrail` | `#22262b` | `#1b1f24` | 扶手 |
| `elevatorGlass`（α 0.35） / `elevatorFrame` | `#a9cfe6` / `#6c7681` | `#a4cde5` / `#646e79` | 电梯井 |
| `gateBody` | `#6a7480` | `#606a76` | 闸机机身 |
| `gate`（票闸扇叶） | `#18808a` | `#1f929c` | 普通检票口 |
| `gateTransfer`（换乘闸扇叶） | `#8250a0` | `#8d5aac` | 跨社换乘检票口 |
| `entrance` | `#c06a18` | `#d37a22` | 出入口门楣 |
| `roadway` | `#a49e91` | `#928c80` | 公交车道（= `trackBed` 向 `floorUnpaid` 混 25%） |
| `outline` | `#1d2733` | `#10141a` | 描边目标色（边线色 = 构件色向它混 30%） |
| `shadow`（贴花） | `#2a2f36`，强度 1 | `#0b0e12`，强度 1.45 | 接地软阴影 |
| `route` / `routeDim` / `routeHalo` | `#f0401c` / `#f3a08c` / `#ffffff` | `#ff5a30` / `#d99684` / `#ffffff` | 路线 |
| `selected` | `#0a58ff` | `#2f7bff` | 选中（与路线朱红明显区分） |

### 5.2 各社闸内色

关西各社是本稿新定的颜色，按 Lab C 的明度区间取色：同一枢纽内两两 CIE76 ΔE ≥ 12.7，与闸外沙色 ΔE ≥ 13.5，与站台色 ΔE ≥ 12.1。关东沿用 Lab C 原值（已经用户在新宿审过）。

| `operatorId` 尾段 | 浅色 | 深色 | 色相 |
| --- | --- | --- | --- |
| `jr-west` | `#b4cbe8` | `#a0bfe5` | 蓝 213° |
| `jr-central` | `#d6c8e6` | `#cab6e1` | 淡紫 268° |
| `kintetsu` | `#ebc4c8` | `#e7b1b6` | 玫瑰 354° |
| `kyoto-subway` | `#bcdcc8` | `#aad7bb` | 青绿 142° |
| `osaka-metro` | `#b3dbe0` | `#a0d5dc` | 青 187° |
| `hankyu` | `#dec2d4` | `#d8b1ca` | 藕紫 321° |
| `hanshin` | `#c6ddbd` | `#b8d8ab` | 草绿 103° |
| `keihan` | `#d4dcb0` | `#cdd89d` | 苔绿 71° |
| `jr-east` | `#bfd8cf` | `#b2cfc4` | Lab C |
| `keio` | `#d8c6de` | `#cfbad6` | Lab C |
| `odakyu` | `#c2d0ea` | `#b5c5e4` | Lab C |
| `tokyo-metro` | `#eac6c1` | `#e2b9b3` | Lab C |
| `toei` | `#cde1bd` | `#c0d8ae` | Lab C |
| `seibu` | `#bfe0e2` | `#b0d6d9` | Lab C |

- 闸内色**不是线路识别色**。线路识别色只出现在三处：站台标签的色点、2D 轨道细线、侧栏线路徽章（`tokens.css` 注释：线路色永远不做大面积表面色）。
- 付费区边界矮沿用该社闸内色加深 15%。

## 6. 几何与构件

### 6.1 尺度

| 项 | 数值 | 说明 |
| --- | --- | --- |
| 枢纽总包络 | 东西、南北各约 90–150 示意单位 | 梅田 118.7 × 112.5，新宿 148.6 × 166.3，京都 111 × 76 |
| 同站平行站台间距 | 2.5–4.5 单位，必须 < `DEFAULT_JOIN_GAP = 6` | 保证 2D 不碎裂 |
| 同 ordinal 零重叠 | 任意两个 `footprint` 矩形交集面积为 0 | 从数据上消灭 Z-fighting |
| `kind` 语义 | 只有 `concourse`、`passage`、`platform` 有楼板；`entrance`、`landing` 只是点位 | 沿用旧 §6.1 |
| 楼板顶 | 区域基准面 + 0.14 | Lab C `SLAB_TOP` |
| 站台顶 | 基准面 + 0.30 | Lab C `PLATFORM_TOP` |
| 楼板可见厚度 | 基准面以下 0.35（展开时露出的侧边带，AO 渐变 0.62 → 1） | Lab C `slabs.ts` 的 `shade: [0.62, 1]` |
| 矮墙 | 高 0.6，厚 0.12 | Lab C `WALL_HEIGHT = 0.6`（Sol 用 0.85，轴测下会挡住地面） |

### 6.2 构件规则（全部按规则生成，注释写明不代表实际）

| 构件 | 规则 | 来自数据的部分 | 迁移来源 |
| --- | --- | --- | --- |
| 楼板 | 区域矩形并集的外轮廓；侧面 AO | `footprint` | Lab C `scene/arch/slabs.ts` |
| 矮墙 | 沿区域边界；在相连区域、检票口、出入口处开口 | 连通关系 | Lab C `slabs.ts`（`outlineEdges`、`openAt`）；Sol `planGeometry.ts` 的 `deckWalls()` 算法可保留，只改尺寸 |
| 壁柱 | 只在墙线上：转角、开口两侧、长墙每 ≤ 5 单位一根；**不放在开阔地面** | — | Lab C `slabs.ts`（pilaster，AO 0.75 → 1） |
| 门洞梁 | 只在 0.4–3.2 单位的开口上方，搭在壁柱顶 | — | Lab C `slabs.ts`（lintel） |
| 付费区边界 | 贴地矮沿高 0.08，闸机处留口；站台不画 | 付费区 | Lab C `prims.ts` 的 `fare-edge` |
| 闸机 | 一律 4 通道 5 机身；扇叶色分票闸与换乘闸；仅出站的读卡区只在付费侧 | 位置、种类、方向 | Lab C `scene/arch/gates.ts`；Lab B `architecture.ts` 的 `gate()` |
| 站台 | 边缘白线和盲道黄带只画在有 `track.side` 的一侧；道床用道砟 finish，加两根钢轨 | `tracks[].side` | Lab C `scene/arch/platforms.ts` |
| 站台设施 | 每约 6 单位一组：长椅 + 无字番线牌柱；柱子只沿站台中线 | — | Lab B `architecture.ts` 的 `platformFittings()` |
| 楼梯 | 两段踏步 + 休息平台 + 梯梁与扶手；上层楼板沿梯段切口；开口三边护栏 | 两端位置 | Lab B `stairs()`、`deck()`；Lab C `vertical.ts` |
| 扶梯 | 斜面梯级前缘，栏板扶手在两端水平伸出；**不画方向箭头** | 两端位置 | Lab C `vertical.ts` |
| 电梯 | 玻璃井道，每个停靠层朝所在区域一面开门 | 停靠层 | Lab B `lift()`；Lab C `vertical.ts` |
| 出入口 | 门框加橙色门楣 | 位置 | Lab C `prims.ts` 的 `entrance` |
| 车挡 | 只在数据有 `terminus` 的站台端，与站台端齐平 | `terminus` | Lab C `platforms.ts` |
| 站台门 | 只在 `platformDoors.status === 'installed'` 的一侧；Phase 1 没有列车，画连续低矮门带，**不画假门单元** | `platformDoors` | Lab C `platforms.ts`（去掉门单元） |
| 公交车道 | `roadway` 只画不连；乘车位用出入口标记 | `fareZone` | Sol 第二轮已有 |
| 接地软阴影 | 闸机、电梯、楼梯脚下的贴花 | — | Lab C `geometry.ts` 的 `mergeDecals` |
| 描边 | 所有不透明构件的 12 条边，颜色为构件色向 `outline` 混 30%，一次绘制 | — | Lab C `geometry.ts` |

**绘制调用预算**：全景 ≤ 12 次（不透明实例、玻璃、描边、贴花、路线、路线描边各一次左右）。旧 §6 的「≤ 6 次」作废：它挤掉了描边和贴花，换来的画面更差。

### 6.3 禁令（与 §11 重复列出，便于验收）

楼层间辅助竖线；任何形式的半透明大面积楼板（单层视图的幽灵楼层填充 α > 0.06）；同层 `anchor → anchor` 悬空连线；扶梯方向箭头；模型范围外的轨道；开阔地面上的柱网；遮挡视线的屋盖（如 Lab B `osakaShed`、`terminalRoof`）与吊顶（Lab B `passengerCeiling`）；地下街装饰店面（Lab B `concourseWalls`）；Phase 1 的列车；按区域宽度推算闸机台数。

## 7. 路线与选中

- **路线点**：沿用 Sol 的 `buildRoutePoints()`（相邻区域走共用边中点，区域内走直角折线）。已有测试，保留。
- **渲染**（Lab C `routeLine.ts`）：
  - 带宽：总览 0.26，聚焦段 0.32，非聚焦段 0.16（用 `routeDim`）；厚度为带宽 × 0.6；
  - 抬高 = 楼板顶 + 0.30（Lab C `ROUTE_LIFT = SLAB_TOP + 0.3`）；
  - 外圈白色描边比带宽多 0.14；每约 4 单位一个白色箭头；
  - 起点和终点画圆盘，配 DOM 标签「出发 / 到达」；
  - `depthTest = false`，最后绘制。
- **路线激活时**，不在路线上的构件颜色向背景混 30%（Lab C `context.ts`）。
- **逐步聚焦**：
  - 相机飞到该段（Lab C `focusPose`：保持方位角，俯仰夹在 0.62–1.05 弧度，外接框占画布 50% × 42%）；
  - 只显示这一步起止的两层，其余楼层隐藏（Lab B `scene/view.ts` 的 `scenePlaceFilter`）；
  - 画布底部居中显示步骤条：上一步 ／「第 n / N 步 · 文字」／ 下一步（Lab C `step-nav`）。
- **选中**：颜色向 `selected` 混 55%（Lab C），加放大 1.03 倍的背面描边（Lab B `outlineMaterial`，`BackSide`）。不把整块构件替换成纯色。

## 8. 3D 标签

- DOM 叠层，`pointer-events: none`（已有）。
- **分级**按相对首屏的缩放倍数（Lab B `labels/config.ts`）：远景 < 1.12，中景 1.12–1.8，近景 ≥ 1.8。上调须超过阈值 × 1.12，下调须低于阈值 × 0.88。单层视图的门槛降一级。
- **内容**：
  - **远景（首屏）**：
    - 每个车站实体一个站名，13 px / 700，无底框，加 2 px 光晕（光晕色 = 场景背景色）；
    - 站名下一行最多 4 个线路胶囊，超出写「+n」（Lab B `lines` 变体）；
    - 每层左端一个楼层胶囊，如「B1F」，用 `--sk-color-sign` 底反白（Lab C 实拍）；
    - 主出入口排在远景末位：名称以「口」结尾的出入口（Lab C `isMainExitName`）。
  - **中景**：
    - 站台番线胶囊「1·2 ●●」，数字用等宽数字；连续 3 个以上番线写作「1–4」（Lab C `trackRange`）；
    - 换乘检票口；
    - 有名称的主要大厅和通道。
  - **近景**：普通检票口、编号出口、楼梯、扶梯、电梯（格式如「楼梯 2F–3F」「电梯 A」）。
  - **永远显示**：选中对象、路线起终点、当前步骤用到的设施（带朱红描边）。
- **预算**：
  - 首屏标签数：京都 ≤ 12，梅田 ≤ 16，新宿 ≤ 18；**楼层胶囊属于楼层轴，单独计算，不占这个名额**（主控 2026-11-30 裁定：否则新宿 10 站 + 10 层无法同时满足「每层一个胶囊」）；
  - 任何视图下，标签矩形面积之和 ≤ 模型外接框面积的 18%。
- **排版**：
  - 按优先级贪心避让；
  - 标签偏离锚点 12–48 px 时画 1 px 引线（Lab B `layout.ts` 的 `LEADER_THRESHOLD = 12`、`MAX_LEADER = 48`）；
  - 同义标签 240 px 内只留一个（Lab C `SAME_MEANING_PX`）；
  - 淡入 180 ms，减少动态效果时为 0。
- **样式**：
  - 番线胶囊：`--sk-color-surface-raised` 底，1 px `--sk-color-hairline-strong` 边，12 px / 600，线路色点 8 px；
  - 检票口：11 px 文字，票闸用 `gate` 色，换乘闸用 `gateTransfer` 色；
  - 出口：11 px，`entrance` 色；
  - 最大宽 220 px，可以换成两行；**3D 标签里不出现省略号**。

## 9. 2D 平面图

- 版式沿用 Lab C 定稿规则（`plan-2d.md` 全文，现有 `plan2d/layout.ts` 已实现大部分）：主体横放、指北针、分栏面板各自独立缩放平移、同层共用比例尺、单块小楼层比例封顶（`scaleCap`）。
- **设施符号**：取消 `S / E / L / SE / SEL` 字母，改用原创 SVG 图形，12 × 12：
  - 楼梯：三级台阶折线；
  - 扶梯：一条斜线，两端带平台；
  - 电梯：方框内上下两个三角；
  - 同一点有多种设施时并排，最多 3 个，再多写「+n」；
  - 舞台左下角有图例。
- **站台**：底色用 `platform`；沿 `track.side` 画两根 1.5 px 的线路色轨道细线（Lab C 2D）；站台中部放与 3D 相同的番线胶囊。
- **标签**：
  - 能完整放下才画；放不下先试 11 px 两行；仍放不下就不画，不截断；
  - 没画出的地点收进面板下方折叠的「本层地点」清单（Lab B `FloorPlan.tsx` 的「Places on this plan」）；
  - 悬停或键盘聚焦时显示完整名称；
  - **整个 2D 不得出现「…」截断**。
- **面板标题**：
  - 去重后的站名用「·」连接；
  - 超过 2 个站名时写「京都站（JR西日本）等 3 站」，完整列表放进 `title` 与 `aria-label`；
  - 同一车站有多个不连通块时，追加块内最大区域的名称，如「西武新宿站 · 北口」。
- **北针**：舞台左下罗盘（Lab C），面板标题栏写「↑ 北」或「← 北」。
- **路线**：颜色与 3D 相同，宽 3 px，外加 1.5 px 白描边；起终点画圆标并配「出发 / 到达」胶囊；楼层列表中路线经过的楼层带 6 px 朱红点（Lab C 楼层列表圆点、Lab B 的 ◆）。
- **页脚**只留两句：「分 N 栏显示，栏间距离与位置不按比例」「示意图，坐标非实测」。不得拼接步骤名、「未知」等调试串（Sol 第二轮页脚出现了「· 未知」和步骤文字）。
- **交互**：滚轮缩放、拖动平移、双击回到全图；面板标题下一行写这三句操作提示（Lab C）。

## 10. 界面（`<StationExplorer />` 外壳）

### 10.1 布局：按容器宽度响应

`<StationExplorer />` 根节点设 `container-type: inline-size`，用容器查询，**不用视口媒体查询**。原因是 Web 里它嵌在 512–896 px 宽的抽屉中，而视口本身很宽。

| 容器宽 | 布局 |
| --- | --- |
| ≥ 960 px | 左侧画布，右侧 360 px 侧栏（可收起，收起后画布占满） |
| 640–959 px | 画布在上，高 `min(62vh, 560px)`；侧栏移到画布下方，分「路线 / 详情」两个标签页 |
| < 640 px | 同上；工具条换成两行，楼层选择折叠为下拉（Lab C `FloorPicker.tsx`） |

任何宽度下都不允许出现横向滚动条。

### 10.2 画布内浮层（Lab B / Lab C）

| 位置 | 内容 |
| --- | --- |
| 左上 | 视图标签「轴测 · 全部楼层（展开）」或「轴测 · B1F」，11 px，`--sk-color-sign` 底（Lab B `AXON / 全階`） |
| 右下 | 缩放 `＋ / −` 与重置，32 px 方形按钮组 |
| 左下 | 图例：闸外、本站出现的各社闸内色块、站台、路线；11 px（Lab B 底栏图例） |
| 底部居中 | 有路线时显示逐步条（Lab C `step-nav`） |

### 10.3 工具条

- 左侧：楼层分段按钮「全部」加各层，自上而下排列（3F → B2F）。路线经过的楼层在右上角显示 6 px 朱红点。
- 右侧：「3D / 平面」分段；「分层展开」开关（`aria-pressed`）。
- 控件高 32 px（`--sk-control-height`），圆角 4 px（`--sk-radius-sm`），不用整颗药丸形。
- **状态**：
  - 按下：背景 `--sk-color-text`，文字 `--sk-color-text-inverse`（墨色反白）；
  - 悬停：背景 `--sk-color-surface-raised`，边 `--sk-color-hairline-strong`；
  - 焦点：2 px `--sk-color-focus` 外环，偏移 2 px；
  - 禁用：不透明度 0.45。
- 朱红不用于按下态。

### 10.4 侧栏：路线（结构照 Lab C `panels/RoutePanel.tsx`）

- **起点 / 终点**：
  - 原生 `<select>`，自定义外观：`appearance: none`，加自绘箭头；
  - 用 `<optgroup>` 按车站分组，组内按「站台 / 出入口 / 大厅与通道」排序；
  - **不列** `kind === 'landing'` 的地点（梯道上下端、电梯停靠点）；
  - 选项文字 ≤ 40 字：名称 · 楼层 · 线路简称；
  - 旁边放交换按钮 ⇅（Lab C）。
- **模式**：分段控件「标准 / 只走电梯」，替代复选框；对外 prop 仍是 `stepFree`。
- **概要**：
  - 楼层序列徽章，如「1F › B1F › 1F」；
  - 四格数据：段数、楼层变化、经过检票口、乘用升降设施（Lab C）；
  - 一行「距离 · 步行时间：未知（无实测数据）」。
- **逐段**：
  - 每段一个图标（出入口、楼梯、扶梯、电梯、检票口、步行），配动词短句和「1F → B1F」小字；
  - 当前步骤左侧显示 3 px 朱红条，点击即聚焦；
  - 未核实的段落标「未核实」徽章（ui-kit `UnknownValue` 的样式）。

### 10.5 侧栏：详情卡（结构照 Lab B `ui/panels/DetailSheet.tsx`）

- 标题用当前语言，副标题为日文原名。
- 徽章行：线路、楼层、闸内或闸外。
- 字段行：运营方、番线、方向、站台门（有来源才显示）、无障碍。
- 操作按钮：设为起点、设为终点、显示此层。
- 「查看来源」作为文字按钮放在卡片底部；官方页面链接折叠为「官方页面（n）」。
- 不显示内部 ID 和 schema 字段。

### 10.6 来源弹窗

保留第二轮的实现：遮罩、不透明背景、`Esc` 关闭，本轮审查合格。尺寸改为宽 `min(640px, 100% − 32px)`，最大高 80 vh，内部滚动。

### 10.7 字体与令牌

- 系统字体栈 `--sk-font-sans`。
- 字号：正文 13 px（`--sk-text-sm`），区块标题 15 px，面板标题 18 px，标签 11–13 px；数字用 `tabular-nums`。
- 间距只用 4 px 栅格令牌（`--sk-space-*`）。
- CSS Module 里为每个 `--sk-*` 写回退值，回退值与 `packages/ui-kit/src/styles/tokens.css` 完全一致（用测试对比）。

### 10.8 文案

- 楼层按钮使用 `level.names[locale]`。梅田「中2F」在 `en` 下写作「M2F」；数据改动属于 `data-stations`。
- 站台命名模板见第三轮指南 R1，三语统一。

## 11. 明确禁令（验收时逐条查）

1. 深色主题把模型材质调暗。只能换桌面和灯。
2. 单层或逐步聚焦时，用实心半透明楼板（填充 α > 0.06）表示其他楼层。
3. 把整块站台或大厅替换成纯色来表示选中或路线。
4. 同层大区域之间的 `anchor → anchor` 悬空线；楼层之间的辅助竖线。
5. 字母设施符号（`S / E / L / SEL`）；任何「…」截断的地名。
6. 切楼层、切展开时重置用户的镜头角度。
7. 按下态使用朱红实底；整颗药丸形按钮。
8. 实时阴影贴图；屋盖、吊顶、地下街装饰店面；Phase 1 列车；扶梯箭头；模型外轨道；开阔地面柱网。
9. 首屏出现番线以下级别的标签（检票口、楼梯等），除非是选中对象或路线节点。
10. 页脚、标题、侧栏出现调试字符串、内部 ID、schema 字段名。
11. 为凑「地点数」把梯道端点、电梯停靠点做成可选目的地。
12. 只在 1440 px 独立页截图。必须包含 896 px 与 512 px 两档嵌入宽度。

## 12. 参考图

### 12.1 对照表

| 场景 | 参考图（本地副本，git 忽略） | 对照要点 |
| --- | --- | --- |
| 浅色首屏 | `lab-b/b-light-home.png`；`lab-c/c-light-overview.png` | 模型铺满约 85–90%；浅暖材质；描边清楚；首屏标签只有站名与番线 |
| 深色首屏 | `lab-b/b-dark-home.png`；`lab-c/c-dark-overview.png` | 模型仍是浅色材质，只有桌面变深 |
| 单层 | `lab-b/b-light-floor-b1f.png`、`lab-b/b-light-floor-2f.png`；`lab-c/c-dark-b1f.png` | 其他楼层隐藏或只剩极淡轮廓；检票口、出口标签清楚 |
| 选中与详情卡 | `lab-b/b-light-select-detail.png` | 详情卡信息架构；选中构件着色与描边（本稿改为混色加描边，不整块涂色） |
| 路线 | `lab-c/c-dark-route.png` | 路线带、出发 / 到达标签、侧栏概要四格、逐段图标、底部步骤条 |
| 2D | `lab-c/c-dark-2d.png`、`lab-c/c-light-2d.png`；`lab-b/b-light-2d-route-panel.png` | 番线胶囊、轨道线路色细线、图形设施符号、罗盘、分栏标题 |
| 窄宽度 | `lab-b/b-light-narrow-390.png` | 窄屏下控件折叠、无横向溢出 |
| 第二轮现状（反例） | `sol-r2-live/*.png` | 改前对照：薄饼、深色糊、标签墙、幽灵板 |

### 12.2 参考图不在时如何重新生成

- **Lab B**：原图在 `E:\SENKIRO\labs\_worktrees\umeda-sol\labs\b-umeda-3d\shots\t23-desktop\` 与 `t24-release\`，只读复制即可。
- **Lab C**：
  1. `git worktree add --detach <临时目录> lab/c-shinjuku-3d`；
  2. 在 `<临时目录>/labs/c-shinjuku-3d` 下运行 `npm ci --prefer-offline --ignore-scripts`，再运行 `npx vite --port 5199 --strictPort`；
  3. 用 Playwright 打开 `http://127.0.0.1:5199/?theme=light&lang=zh&trains=off&motion=off`（以及 `theme=dark`），截图；
  4. 完成后 `git worktree remove --force <临时目录>`。
- 严禁切换分支，严禁修改 `labs/` 或 `labs/_worktrees/*`。

## 13. 可量化验收（截图工装必须自动计算）

| 编号 | 指标 | 门槛 | 测法 |
| --- | --- | --- | --- |
| M1 | 首屏模型占比 | `max(宽占比, 高占比) ∈ [0.80, 0.92]`，另一边 ≥ 0.45 | 隐藏 DOM 标签，统计与背景色 ΔE > 6 的像素外接框 |
| M2 | 模型亮度 | 两种主题下模型像素明度 L* 的中位数都在 [68, 88]，5% 分位 ≥ 35 | 同 M1 的像素集合 |
| M3 | 楼层分离 | 默认视角展开态下，相邻楼层屏幕间距 ≥ 画布高 9% | vitest 纯函数（`homePose` + 显示层高） |
| M4 | 首屏标签数 | 京都 ≤ 12，梅田 ≤ 16，新宿 ≤ 18；每个车站实体都有站名标签 | DOM 计数 |
| M5 | 标签覆盖 | 任何截图里标签面积之和 ≤ 模型外接框面积的 18%；标签两两零重叠 | DOM 矩形 |
| M6 | 截断 | 3D 与 2D 中，以「…」或「...」结尾的文本节点数为 0 | DOM 文本 |
| M7 | 字母符号 | 2D 中完整文本为 `S`、`E`、`L`、`SE`、`SL`、`EL` 或 `SEL` 的文本节点数为 0 | DOM 文本 |
| M8 | 幽灵填充 | 单层视图中，其他楼层的实例填充 α ≤ 0.06 | vitest 断言几何输出 |
| M9 | 绘制调用 | 全景 ≤ 12 次 | `renderer.info.render.calls` |
| M10 | 横向溢出 | 容器宽 1200、896、512 时，`scrollWidth ≤ clientWidth` | DOM |
| M11 | 按下态对比度 | 按下态文字与背景对比度 ≥ 4.5 : 1 | 读取计算样式 |
| M12 | 主题一致 | 同一机位深浅两图中，同一楼板像素色相差 ≤ 6° | 取 3 个固定屏幕点 |
| M13 | 控制台 | 页面错误与 `console.error` 为 0 | Playwright 监听 |

指标只是门槛，不能替代目视。每张截图仍须逐项目视检查，并与 §12 的参考图并排对照（第三轮指南 §7）。
