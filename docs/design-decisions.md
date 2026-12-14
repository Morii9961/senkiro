# 设计决定记录

每做出一个具体的设计决定，在最上面加一条。已记录的决定直接沿用，不重新讨论。推翻旧决定时，新增一条并写明替代了哪一条，不要直接改旧条目。

条目格式：

```
## YYYY-MM-DD · 标题

- 决定：做了什么选择（具体值）。
- 理由：为什么，对应概念里的哪一句。
- 影响：涉及哪些页面、组件或 token。
- 依据：看过的参考、截图、自检记录（只写实际看过的）。
- 状态：试验 / 定稿 / 已被替代（替代者：…）
```

---

## 2026-12-14 · P3.5-W5-S3 足迹接入半屏 / 全屏（取代 P3.5-W4-S5 足迹的过渡全屏写法）

- **决定**：
  - 足迹不再用 `position: fixed` 占满视口，也不再隐藏 Journey 页签，改由外壳窗格决定尺寸：全屏为整页（地图铺满右页，取消 `64rem` 上限），半屏在 760px 宽列里。默认仍为全屏（D5）。
  - 只留一组页签：Journey 页签。足迹顶栏原有的分区链接只是为了代替被它盖住的页签（W4-S5 的注释原话），页签露出后去掉，以免同屏两组同名链接；页签的导航都走 `keepJourneyPane()`。
  - 足迹按自身宽度排版（容器查询，`48rem`），宽列和手机都用窄版（面板为地图底部抽屉）；脚本里的窄 / 宽判断也改为量足迹自身的盒子。地图要等量到盒子后才创建，初始取景按实际版式留边。
  - 全国瓦片从 zoom 3 起（`japan-national.pmtiles` 的 minzoom），窄框初始取景至少留 320px 高，抽屉打开时可能盖住南端。
- **理由**：派单 P3.5-W5-S3 第 1–4 条；W4-S5 的样式表开头注明“W5 replaces this with W4-S1's full/half mode”。
- **影响**：`features/atlas/journey/{FootprintAtlas.tsx,footprint.module.css}`、`shell/AppShell.module.css`（`--sk-footprint-height`、足迹整页宽度）；`data-footprint-fullscreen` 改名为 `data-footprint-screen`，新增 `data-footprint-layout`（`wide` / `narrow`）。
- **依据**：本单实拍 16 张（足迹整页 / 半屏 × 深浅 × 1440×900 / 390×844，及足迹 → 纪念票 → 足迹），见 `docs/dispatch/reports/p35v2-layout.md`「W5-S3」一节。
- **状态**：定稿（待总控验收）

## 2026-12-12 · P3.5-W4-S1 半屏 / 全屏两种窗格（取代 P3.5-R3 条目中“Route / Journey / Profile 一律整页”的部分）

- **决定**：
  - 每个模块都有半屏与全屏两种窗格，写进 URL 参数 `pane=half|full`（只在 web 层，不进共享契约）。默认值按裁定 D5：Atlas、Route、Journey、Profile 半屏，足迹大地图全屏。经 Dock 换模块时丢弃 `pane`；Journey 页签之间沿用当前所在的窗格，进入足迹时按其默认打开全屏。这样换页签不会反复挂载、卸载主地图（WebKit 手机实测反复挂载会触发 ResizeObserver 循环报错）。
  - 半屏：地图在后可见可操作，Route、Journey 的整根展签柱加宽到 Gemini 的 `--sk-column-wide`（1440 下 760px），Atlas、Profile 为 400px；手机上是地图上的底部抽屉。
  - 全屏：Route、Journey、Profile 为原整页（主图卸载）；Atlas 为方案 A，地图铺满、展签柱收起（`--sk-dock-width: 0px`），柱外侧按钮可再展开，每次进入都从收起开始。
  - 切换按钮放在抽屉头部行关闭按钮左侧，或整页页头右上角；文字写去向。
  - 模块经由独立宿主节点在两种窗格间移动，不重挂，表单文字与选中状态保留。
- **理由**：Morii 第二轮第 3 条要 Route、Journey 也有像 Atlas 那样的侧边版本并保留全屏按钮，Atlas 也要能切换；上一轮合并保留了整页而没有合入 Gemini 的宽列（`p3.5-ui-merge.md` B1）。Atlas 全屏的处理由 Morii 定为方案 A。
- **影响**：`apps/web/src/app/search.ts`（`pane`、`paneOf`、`isFullPage`）；`apps/web/src/shell/{AppShell,CommandDock,ModulePage,PaneToggle}`；`i18n/messages.ts` 四条按钮文案；外壳新增 `data-pane`、`data-column`，`data-layout` 取值不变（`map` / `page`）。
- **依据**：`git show f70c6db:apps/web/src/shell/AppShell.module.css`（宽列规则原文）；本单 E2E 与实拍，见 `docs/dispatch/reports/p35v2-layout.md`。
- **状态**：定稿（待总控验收）

## 2026-12-07 · P3.5-R3 整页布局、手机端 Atlas 高度分配与新界面 Exhibition Timetable 收尾

- **决定**：
  - **整页模式（B1）**：保留 P3.5 的 `[data-layout="page"]`（Route / Journey / Profile 主图卸载），将左栏收束为全高粘性展签轨（`clamp(18rem, 24vw, 22rem)`，`height: 100dvh`，`1px solid --sk-color-rule` 竖向压条），右侧取消外框卡片与视口外边距，直接铺陈连续 `--sk-color-surface` 纸面（`max-width: 64rem`）与 `2px` 页头主墨线，Route 单方案行表采用 `auto-fit` 铺满表宽。
  - **手机端 Atlas 条目（B2）**：390×844 下将顶部 Dock 的起终点入口改为单行两列、收紧内边距使 Dock 总高降至约 `165px`，同时将 Atlas 底部抽屉限制为 `min(50dvh, calc(100dvh - var(--sk-dock-bottom) - 10rem))`，确保首屏同时看见约 `235px` 地图与站点条目开头及 F3「跳到车站操作」按钮。
  - **标题字体与 P3.5 新界面（B3 / B4 / B6 / B7）**：统一 `ModulePage`、`AtlasEncyclopedia`、Footprint、票册、车型图鉴与空白状态标题为 `var(--sk-font-serif)` 700；全量清零残余圆角与嵌套框线，乘车录入空白输入补齐既有本地化占位符，票册与录入主操作统一为朱印 `--sk-color-seal`，禁态按钮改用高对比凹槽灰字，`<fieldset>` 标题横线移至 `<legend>` 自身顶缘避免穿字，`TicketsCalculator` 在 Route 内取消 `12rem` 右对齐限制改为左齐大数字；Journey 四页签保持单行发丝线文字页签并在窄屏横向可滑。
  - **版权框（B5）**：依总控裁定保留右上角位置，仅用 CSS 移除 `MapCanvas.module.css` 暗色 `invert(0.9)` 滤镜并改为 `26×26px` 零圆角主题自适应方框与居中衬线斜体 `i`。
  - **Hub 3D 视口裁切**：在 `StationExplorer.module.css` `@container (width < 960px)` 下将 `.viewport` 高度调为 `clamp(20rem, calc(100dvh - 24rem), 31rem)`，避免 1440×900 抽屉底部图例与缩放条被粘性页脚裁半。
- **理由**：在不改动任何 P3.5 业务逻辑、路由契约、文案、`data-*` 与 ARIA 名称的前提下，将合入后遗留的旧卡片/圆角/双套结构缝隙统一收敛至 `DESIGN.md` 定义的「展厅里的时刻表」单一语法。
- **影响**：`DESIGN.md`、`packages/ui-kit/src/components/DrawerPanel.module.css`、`packages/station-3d/src/ui/StationExplorer.module.css`、`apps/web/src/shell/{AppShell,CommandDock,ModulePage,MapCanvas}.module.css`、`apps/web/src/modules/modules.module.css`、`apps/web/src/features/{atlas,atlas/journey,journey,route,tickets-museum,vehicles}/*.module.css` 及纯表现 `ride-entry-{search,composer,leg}.tsx`、`apps/web/tests/e2e/phase35-ui.capture.ts`。
- **依据**：对比基线 `mvpr-ui-merge` 44 张实拍与本单生产构建实拍 `mvpr-exit/r3-refine/`（44 张，0 失败/0 报错/0 溢出）及重写后的 `phase35-r3/`（64 张，0 失败/0 报错/0 溢出）全部 108 张截图逐张目检确认。
- **状态**：定稿

## 2026-12-07 · 选定 01 展签 × 03 时刻表融合方案与 D3b 低饱和鉄紺深色

- **决定**：
  - 选定「**展厅里的时刻表**」融合方案作为 SENKIRO 唯一正式视觉语言：
    - 浅色底纸取 `03-jikokuhyo` 时刻表白纸（`#EEECE4` / `#FFFEF8` / `#141414`）+ `01-tenji` 唯一朱印（`#B23A26`）；
    - 深色配色取专门调校的 **D3b 鉄紺·克制（S≈14%）**（`#101216` / `#171A20` / `#20242B` / `#F2F0EB` / `#EE6852`）；
    - 骨架取 `01-tenji` 贴左缘全高一体化展签柱（400px / 760px，并将 Tickets 纳入宽柱）+ `01` 标准两行发丝线起终点 Dock；
    - 字体取 `Archivo Variable`（70% 窄体 · `500` 展签数字）+ `Noto Serif SC` / `:lang(ja)` `Shippori Mincho`（站名与模块大标题）+ `Hanken Grotesk Variable` + `Noto Sans SC / JP`（正文，CJK 异步分包）；
    - 内页与数据可视取 `03-jikokuhyo` 零卡片 2px/1px 横线行表、底线式输入格、`※` 注记与 50 格刻度行，叠加 `01-tenji` 方形诚实性印章（`未詳` / `合成` / `確認`），并同步清零 `station-3d` 按钮/面板外壳残余圆角。
  - **放弃的方向与原因**：
    - `02-shireisho`（指令所表示盘）：深色偏常规数据后台、浅色偏弱，且 IBM Plex 未完成安装；
    - `04-kouken`（硬券与日付印）：主题装饰感偏强，纪念票馆内壳面与票面色调抢戏；
    - `05-sokuryo`（测量图廓）：日常稳健但招牌节奏不如 01/03 利落；
    - `06-aoshashin`（青写真）：冷蓝晒画风偏强，与已冻结的暖和纸 3D 沙盘存在色温落差；
    - `07-shindai`（寝台夜行铭牌）：臙脂紫红与 16px 大圆角情绪鲜明，但高频比价时氛围偏重；
    - 放弃 `03-jikokuhyo` 的 56px 左侧竖排索引耳（避免英文旋转与手机地域多点一次）及青页蓝强调色（保留更具馆藏辨识度的朱印）；
    - 放弃 `01-tenji` 的 200 极细体大数字（改为 Archivo 500 窄体兼顾深色清晰度）与旧版偏橄榄褐深色（`#151412` / `#1B1C18` 在深色屏发浑且与 3D 沙盘色温冲突）。
- **理由**：兼得 `01` 外壳在三语、移动端与留白上的稳健克制，以及 `03` 在 Route 对比、Journey 制霸与站名印刷上的日本铁道工具骨相；同时 D3b 低饱和鉄紺在深色下既保留日本蓝染墨夜韵味，又与冻结的 `station-3d` 深色桌面（`#262B33`）自然衔接。
- **影响**：`DESIGN.md`、`packages/ui-kit`、`packages/station-3d/src/ui/StationExplorer.module.css`、`apps/web/src/{main,fonts-cjk,shell,modules,features}` 及外观断言测试。
- **依据**：Phase 3.5 并排对比页（`.design/review/index.html`，01–07 共 8 列 × 26 机位）、`01` / `03` 实机预览（27421 / 27423）以及 `08-fusion-lab`（27428）实时变量与 D1–D4 / D3a–D3c 饱和度对比体验，由 Morii 最终拍板确认。
- **状态**：定稿
