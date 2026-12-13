# DESIGN.md — 选定的设计

状态：定稿（Phase 3.5 收敛）　　选定日期：2026-12-07　　来源方向：**01 展台与展签（壳、朱印、方印、两行起终点） × 03 纸质时刻表（白纸、明朝站名、Archivo 窄体数字、零卡片横线行表、50 格刻度、「※」注记） + D3b 鉄紺·克制深色**

## 1. 概念

- **一句话世界观**：展厅里的时刻表（Exhibition Timetable）——一张铺满日本铁道线网的展台，靠左立着一根零圆角全高展签柱，柱内展开的是白纸黑墨（夜间为低饱和鉄紺墨夜）、2px/1px 墨线与窄体大数字排布的时刻表行表。
- **它不是什么**：不是圆角卡片 + 柔和阴影的通用地图后台；不是高饱和深蓝/赛博发光夜色；不是满屏无呼吸的密排印刷品；不是带花哨主题皮肤的硬券游乐场。
- **换牌测试通过的证据**：
  1. 左缘贴边、零圆角零阴影的 1px 墨线全高展签柱，以及顶部两行发丝线起终点行；
  2. Route 方案零卡片列排：`Archivo` 70% 窄体大数字（`46` / `410`）与小号中文单位分离、2px 主横线 + 1px 次横线 + 4px 左侧官方线路色条；
  3. 仅用于 3 处的朱印（当前模块 2px 下划线、每屏唯一主操作、`未詳` 方形诚实性印章）与 Journey 双口径 50 格刻度行。

## 2. 颜色（只写角色和具体值）

| 角色 | 浅色 `light`（主 · 03 时刻表白纸） | 深色 `dark`（D3b · 鉄紺 · 克制 S≈14%） | 用在哪 |
| --- | --- | --- | --- |
| 地图画布 `canvas` | `#EEECE4` | `#101216` | MapLibre 矢量底板背景与全屏画布 |
| 展签柱 / 面板 `surface` | `#FFFEF8` | `#171A20` | CommandDock、左模块抽屉、右 Hub 抽屉 |
| 抬升 `surface-raised` | `#FFFFFF` | `#20242B` | 选中按钮、弹出列表、表单激活态 |
| 凹槽 `surface-sunken` | `#F1EFE6` | `#0C0E11` | 输入槽、折叠提示区、页脚衬底 |
| 主文字 `text` | `#141414` | `#F2F0EB` | 正文、站名、招牌数字、按钮主文 |
| 次文字 `text-muted` | `#4B4943` | `#A7ADB7` | 副标题、说明、时刻次要信息 |
| 辅文字 `text-subtle` | `#66635B` | `#89909B` | 标签、页脚出处、注记 |
| 次线 `hairline` | `#CFCBBE` | `#292E37` | 1px 行间横线与列间次线 |
| 强线 `hairline-strong` | `#9F9B8D` | `#4E5562` | 控件边线、刻度外框 |
| 主墨线 `rule` | `#141414` | `#E3E5EA` | 柱子右缘 1px 压条、2px 表头主横线、刻度实心格 |
| 唯一强调：朱印 `seal` | `#B23A26`（配白字 `#FFFFFF`） | `#EE6852`（配深字 `#101216`） | **只给 3 处**：当前模块 2px 下划线、每屏唯一主操作、`未詳` 印章与选中条 |
| 焦点环 `focus` | `2px solid #141414` + `2px offset` | `2px solid #F2F0EB` + `2px offset` | 键盘焦点环（不与朱印混用） |
| 诚实性：未详 / 合成 / 确认 | `#54514B` / `#5F5440` / `#2F4D3D` | `#C4BFB5` / `#D2C3A0` / `#A9C4B2` | 配合方形印章边框、斜线底纹与文字，颜色不是唯一线索 |
| 官方线路色 | 数据源原色（不改） | 数据源原色（不改） | 仅用于地图线路、4px 左侧细条、站号徽章 |

- **明暗模式**：双极性均独立调色。浅色取 03 白纸黑墨以保白昼高对比；深色取 D3b 低饱和鉄紺（HSL H≈220°、S≈14%），兼顾东方蓝染墨夜气质与冻结的 `station-3d` 深色沙盘（`#262B33`）衔接。
- **对比度实测**：
  - 浅色：`#141414` on `#FFFEF8` ≈ `18.3:1`（AAA）；`#4B4943` on `#FFFEF8` ≈ `8.8:1`（AAA）；`#FFFFFF` on `#B23A26` ≈ `5.9:1`（AA）。
  - 深色：`#F2F0EB` on `#171A20` ≈ `15.5:1`（AAA）；`#A7ADB7` on `#171A20` ≈ `7.6:1`（AAA）；`#101216` on `#EE6852` ≈ `6.4:1`（AA）。

## 3. 字体

| 角色 | 字体 | 授权（已核实） | 字重 / 宽度 | 加载方式 |
| --- | --- | --- | --- | --- |
| 招牌数字（Route / Journey / Tickets） | `Archivo Variable` (`@fontsource-variable/archivo`) | SIL OFL-1.1 | `wght 500–800`，`font-stretch: 70%` | 入口静态 CSS（`wdth.css`） |
| 拉丁正文与控件 | `Hanken Grotesk Variable` (`@fontsource-variable/hanken-grotesk`) | SIL OFL-1.1 | `wght 300–600` | 入口静态 CSS（`wght.css`） |
| 站名 / 模块大标题（中文） | `Noto Serif SC` (`@fontsource/noto-serif-sc`) | SIL OFL-1.1 | `600` / `900`（渲染 `700`） | 异步分包 `fonts-cjk.ts`（`unicode-range`） |
| 站名 / 模块大标题（日文 `:lang(ja)`） | `Shippori Mincho` (`@fontsource/shippori-mincho`) | SIL OFL-1.1 | `600` / `800` | 异步分包 `fonts-cjk.ts`（`unicode-range`） |
| 中文 / 日文正文 | `Noto Sans SC` / `Noto Sans JP` (`@fontsource/noto-sans-{sc,jp}`) | SIL OFL-1.1 | `300` / `400` / `500` | 异步分包 `fonts-cjk.ts`（`unicode-range`） |

- **字号阶梯（px）**：`11`（注记与编码）· `12`（表格次文）· `13`（次级正文）· `15`（主正文）· `20`（站名/小节题）· `28`（抽屉大题）· `38.4`（`2.4rem` Route 对比行数字）· `76`（`4.75rem` Journey 制霸率 / Route 详情总价 / Tickets 试算总额；与正文比 `5.07× ≥ 3`）。
- **行高**：正文 `1.7`（`--sk-leading-body`），大标题 `1.1–1.35`，招牌数字 `0.95–1.0`；禁用合成斜体/粗体（`font-synthesis: none`）。
- **数字对齐**：全局启用 `font-variant-numeric: tabular-nums lining-nums`，无等宽字体；Route 方案耗时与票价通过 `<Figures />` 分离阿拉伯数字与中文单位。

## 4. 形状、材质、间距

- **间距单位与阶梯**：4px 基数 / 8px 节奏（`4 / 8 / 12 / 16 / 20 / 24 / 28 / 32 px`），展签柱桌面内边距 `28px`（`--sk-column-pad: 1.75rem`），手机 `20px`。
- **圆角**：**`0`**（全站包括 `ui-kit`、`apps/web` 与 `station-3d` 按钮/面板外壳均为 `0px` 直角）。
- **线与边框**：`1px` 发丝线（`--sk-hairline`）分项，`2px` 主墨线（`--sk-rule`）作表头与关键分组，`4px` 左侧色条（`--sk-strip`）承载官方线路色；输入格采用底线式时刻表填写格（`border-bottom: 1px solid var(--sk-color-rule)`）。
- **材质**：白纸黑墨印刷页 / 鉄紺夜行墨纸；无毛玻璃、无渐变底、无纹理贴图。
- **阴影**：`none`（`--sk-shadow-float: none`），层级仅靠 1px 墨线、明度一级差与留白表达。

## 5. 布局

- **半屏与全屏（P3.5-W4-S1，第二轮反馈第 3 条）**：每个模块都有两种窗格，由 URL 参数 `pane=half|full` 决定，写进历史记录，前进后退可还原；通过 Dock 换模块时丢弃 `pane`，回到该模块的默认值；Journey 页签之间沿用当前所在的窗格（不因换页签而挂载或卸载地图），只有进入足迹时按其默认打开全屏。默认值（裁定 D5）：Atlas、Route、Journey、Profile 为半屏，足迹大地图（`view=footprint`）为全屏。外壳同时标 `data-pane`（`half` / `full`）与 `data-layout`（`map` / `page`）。
  - **切换按钮**：半屏时在展签抽屉头部行的右上角、关闭按钮左侧；整页时在页头右上角。按钮文字写去向（“全屏”/“半屏”），与其他展签控件一样为 1px 墨线零圆角方框。切到抽屉后焦点回到切换按钮；切到整页后焦点落在页标题，与进入任何整页一致。
  - **切换不重挂模块**：模块只渲染一次，经由一个独立宿主节点在抽屉与整页的插槽之间移动（`display: contents`，不添盒子），所以输入的文字、选中的地点与车站条目在切换后保留。
- **双模式结构骨架（Phase 3.5 收敛，P3.5-W4-S1 起按窗格取用）**：
  - **地图模式（`[data-layout="map"]`：所有模块的半屏、Atlas 的全屏与站内 Hub）**：全屏 MapLibre 线网底板 + 贴左缘全高一体化展签柱（`CommandDock` 居顶、模块面板无缝紧接其下同宽展开）+ 右侧全高贴边 `HubPanel` 3D/2D 抽屉。半屏时 Route、Journey（含全部页签）的整根柱加宽到 Gemini 的宽列 `--sk-column-wide`（`min(47.5rem, 100vw - 22.5rem)`，1440 下 `760px`），Atlas、Profile 保持 `400px`；宽屏 Route 换乘向导打开时仍以向导规则为准。
  - **Atlas 全屏（Morii 定为方案 A）**：地图铺满屏幕，展签柱（Dock、抽屉与枢纽快速入口）收起，`[data-column="folded"]` 时 `--sk-dock-width` 归零，所有以柱宽定位的元素贴到屏幕边。柱外侧有一枚“展开侧栏 / 收起侧栏”按钮（`[data-column-toggle]`），展开后柱叠在地图上，条目、检索文字原样保留；每次进入 Atlas 全屏都从收起开始。地图不卸载，镜位不变。
  - **整页模式（`[data-layout="page"]`：Route、Journey、Profile 的全屏）**：主地图卸载；桌面端为全高贴边双栏印刷页——左侧粘性全高展签导航柱（`--sk-page-rail-width: clamp(18rem, 24vw, 22rem)`，右侧 `1px solid --sk-color-rule` 通高竖线压条，消除 Dock 下方空白）+ 右侧连续无外框零卡片纸面（`max-width: 64rem`，`--sk-color-accent` 指向主墨色以约束朱印仅用于三处，`2px solid --sk-color-rule` 页头底线与明朝 `var(--sk-font-serif)` 标题）。
- **列宽与对齐线**：
  - 地图模式窄柱（Atlas、Profile 半屏）：`400px`（`25rem`）；
  - 地图模式宽柱（Route、Journey 半屏）：`--sk-column-wide`，1440 下 `760px`；
  - 整页模式左轨：`clamp(18rem, 24vw, 22rem)`（`288px–352px`），右页正文最大 `64rem`，单列与多列方案卡片采用 `auto-fit` 铺满表宽；
  - 宽屏叠加 Route 换乘向导（`min-width: 88rem` 且 `data-route-guide="open"`）：右侧给 Hub 留 `min(52rem, calc(100vw - 38rem))`，`[data-layout="page"]` 右侧留出等宽内边距避免遮挡；
  - 首页闭合态（Atlas 首页未开面板）：保留 `01` 标准两行发丝线起终点 Dock，下方展示无框枢纽快速入口展牌，右下保留线网就绪微字；地图版权 `ⓘ` 按钮固定于地图**右上角**（CSS 纯样式 `26×26px` 零圆角方框 + 居中衬线斜体 `i`，暗色随 `--sk-color-surface` 自适应，不使用 `invert` 滤镜）。
- **宽度档位**：
  - `1440px`：地图模式下左全高柱（`400px`）+ 地图 + 右全高 Hub（`512–896px`）；整页模式下左全高轨（`345px`）+ 右展签正文纸面（无外框）。
  - `820px`：地图模式右 Hub 自适应收缩；整页模式左轨收缩至 `clamp(18rem, 24vw, 22rem)`，右页流式排布。
  - `390px`（手机）：
    - 顶部 Dock 贴顶全宽且紧凑化（`出发`/`到达` 折叠为单行两列 + 横向可滑文字导航，总高约 `160–170px`）；
    - Atlas 站条目 Bottom Sheet 限制初始高度为 `min(50dvh, calc(100dvh - var(--sk-dock-bottom) - 10rem))`，保证上方留出约 `235–260px` 可视地图与右上角 `ⓘ` 方框，同时首屏可见 F3「跳到车站操作」按钮与站名/运营商/站号开头；
    - 整页模式下 Dock 转为静态顶栏，Journey 四页签保持单行横向可滑不折行。
    - 半屏是地图上的底部抽屉（高度沿用上条与 Route `72dvh` 的规则），切换按钮在抽屉头部行、关闭按钮左侧；Atlas 全屏收起时顶栏与抽屉一并收起，“展开侧栏”按钮在左上角，展开后移到顶栏下方。

## 6. 招牌时刻（每页最多一个）

- **Route 对比页**：零卡片时刻表列排——2px 主墨线顶边、1px 列隔线、`Archivo 70% / 500` 38.4px 耗时与票价大数字同基线两端对齐，下方 4px 官方线路色条。
- **Journey 制霸页**：顶行 `Archivo 70% / 500` 76px 区间制霸率（如 `4.2%`）紧跟 `38 / 908` 与「未完乘」，下方贯穿一行 **50 格时刻表刻度条**。
- **Tickets 试算页**：宽柱布局下 `76px` `Archivo 70% / 500` 试算总额与下方细横线运价拆解树。

## 7. 动效

- **性格**：克制、精准，像展台抽屉滑轨到位。
- **时长与缓动**：`--sk-duration-fast: 120ms`，`--sk-duration-base: 200ms`，`--sk-ease-out: cubic-bezier(0.2, 0.7, 0.2, 1)`。
- **只动哪些东西**：柱宽变化（`width`）、MapLibre 署名左偏移（`left`）、展开箭头旋转（`transform`）。
- **`prefers-reduced-motion: reduce`**：两档时长全部归 `0ms`。

## 8. 数据可视语言

- **刻度行（Journey 双口径）**：50 格 1px 细竖线组成的 8px 高刻度条（CSS 纯线性渐变，不引图表库），已乘格用 `--sk-color-rule` 实心填墨，末尾直接标数字与口径。
- **线路标识**：4px 左侧实色条（官方线路色），绝不铺满大面积卡片底色。
- **诚实性状态**：`未詳`（朱印描边方框 + 文字）、`合成`（墨线框 + 斜线底纹 + 文字）、`確認`（墨实心底 + 反白字）；页脚说明、缺价与异站提醒前加 `※` 注记符号。

## 9. 文案声线

- **声线**：展签与时刻表凡例口吻——简短、中性、不讲工程内部术语（移除 `Phase 2` 与 `MapLibre / PMTiles` 工程前缀）。
- **示例**：页脚出处「非官方铁路资料 · 数据出处见各条目」；地图就绪「线网已就绪」；折叠存储诊断「本地数据库」（默认收起）。

## 10. 禁区（SENKIRO 专属）

- 不得改动数据层、`packages/*` 业务/路由/运价/SQLite 引擎、URL 参数契约、Zustand store 语义。
- 不得增删或破坏任何 `data-*` 属性与 ARIA role/name（含 `LocalDbStatusProbe` 必须保留 `data-slot="local-db-status-probe"` 仅作默认折叠）。
- 不得修改官方线路色、`@senkiro/ticket-museum` 纪念票票面与「SAMPLE · 記念用 · 乗車不可」防冒充水印。
- 不得修改 `@senkiro/station-3d` 的 3D 场景、材质、相机、几何与已冻结的 Station Style v1 模型桌面色。

## 11. 依据

- **看过的参考与影响**：Phase 3.5 两轮 7 方向（`01`–`07`）实机对比页（`.design/review/index.html`）与 `08-fusion-lab` 实时融合试衣间实测——确认了 `01` 全高展签柱在三语与手机端的稳定性、`03` 零卡片横线行表与 50 格刻度的日本铁道辨识度，以及 `D3b` 低饱和鉄紺（S≈14%）在深色模式下对官方线路色通透度与 3D 沙盘桌面衔接的平衡。
- **最终截图与验证记录**：`.design/shots/final/`（26 机位 × 浅/深共 52 张）与 `.design/directions/final/REPORT.md`。
