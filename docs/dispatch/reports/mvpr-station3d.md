# P3.5-W0-S3 · 梅田站内 3D 帧率与全屏

- **Status**: READY_FOR_MERGE
- **Branch**: feat/mvpr-station3d
- **开工 HEAD**: 2168ab48d7e0751b732c22e29a4a9779a6d8e9ee。核对路径为 E:\Workteree\SENKIRO\mvpr-station3d，工作树干净。
- **集成目标**: integration/phase-3.5，开工时为 7b0fd93a1920b8036079df5ee4711b0559e08507。
- **发布对照**: origin/main@65507f8196b01f964b47c08c6d624cb306d9d7ae。与开工 HEAD 的 Git 差异全部位于 docs，应用及其依赖的源码相同。
- **实现提交**: 3067f2826f3627ae33e715159659ab95cb7c6c22。
- **接续基线**: 2026-12-05 在干净的 b5a9604a077fc503d5799e249c9fbf89eb34141e 接续。上轮因 5 小时额度达到 93% 暂停。
- **执行**: Sol。证据根目录为 E:\Workteree\SENKIRO\mvpr-station3d\artifacts\mvpr-station3d，Git 已忽略。

## S0 · 固定场景和原始数据

Windows、Playwright Chromium 156、1440×900、浅色、DPR 1、减少动态效果。硬件模式由 WebGL 的实际渲染器标明，ANGLE / Direct3D11 / NVIDIA GeForce RTX 4080 Laptop GPU。主样本通过正式 Web 梅田侧栏打开，物理画布 826×557，全部六层展开、无选中地点和预填路线，从默认镜位以同一时钟函数连续拖动 10 秒。每轮重新进入、预热 1 秒、交互 10 秒、停稳后静置 10 秒，再切楼层和切换平面图后重开 3D。独立预览用生产构建和 640 px 的外部容器，与正式预览分别比较。主性能采样后的 Escape 修正处理键盘弹窗优先级，射线命中、相机路径和测点逻辑保持一致。

每行是一轮，帧间隔以相邻 Three.js draw 完成后的时间戳差计算。FPS 为 10 秒窗口内完成的绘制数除以 10，非屏幕呈现频率。以下三轮均为 4 draw calls、34,584 triangles，静止区间零帧。原始 JSON 含每次输入及帧时间戳、相机、画布、Three.js renderer.info、控制台与 GPU。侧栏主样本为旋转，独立与跨站补测包含固定时点缩放。

| 实际渲染 | 构建 | 轮次 | p50 / p95（ms） | FPS | 首次显示 / 切层 / 3D 重开（ms） |
|---|---|---:|---:|---:|---:|
| RTX 4080 | 改前 | 1 最差 | 456.620 / 547.125 | 2.3 | 1429 / 140 / 290 |
| RTX 4080 | 改前 | 2 | 432.400 / 471.175 | 2.5 | 2289 / 92 / 235 |
| RTX 4080 | 改前 | 3 中位 | 435.430 / 519.060 | 2.4 | 2348 / 93 / 242 |
| RTX 4080 | 改后 | 1 | 8.275 / 16.145 | 110.7 | 1195 / 47 / 88 |
| RTX 4080 | 改后 | 2 中位 | 12.280 / 24.545 | 77.5 | 1046 / 107 / 242 |
| RTX 4080 | 改后 | 3 最差 | 15.775 / 26.920 | 62.0 | 1434 / 107 / 233 |
| SwiftShader | 改前 | 1 中位 | 580.595 / 658.985 | 1.9 | 1619 / 166 / 1119 |
| SwiftShader | 改前 | 2 最差 | 555.020 / 664.525 | 1.9 | 3017 / 127 / 502 |
| SwiftShader | 改前 | 3 | 561.115 / 647.665 | 1.9 | 3464 / 127 / 421 |
| SwiftShader | 改后 | 1 中位 | 137.845 / 235.545 | 7.5 | 1307 / 165 / 1140 |
| SwiftShader | 改后 | 2 最差 | 143.415 / 236.345 | 7.3 | 2242 / 150 / 414 |
| SwiftShader | 改后 | 3 | 133.905 / 229.210 | 7.5 | 2356 / 142 / 414 |

中位与最差按每轮 p95 排序取原行。Morii 的约 20 FPS 是试用观察，同机脚本改前侧栏实测 2.3–2.5 FPS。RTX 4080 三轮均达到 p50 ≤25 ms、p95 ≤40 ms，最差 p95 从 547.125 降到 26.920 ms。SwiftShader 使用 Vulkan Subzero、相同画布大小，帧时仍显著超过硬件参考线。其改后最差一轮标签阶段墙钟 p95 约 226 ms，渲染提交 p95 约 0.85 ms。标签阶段包含浏览器布局与软渲染期间的调度等待，当前证据无法把剩余时间精确分摊给两者。接续时在同侧栏关闭标签做一轮隔离，p50 / p95 为 116.905 / 137.360 ms，标签阶段 p95 约 0.010 ms。移除标签后仍存在软渲染与浏览器调度开销，已实证全屏可手动切平面图，Esc 复原侧栏 3D 与镜位。原始样本见 profile-swiftshader-no-labels/software/web/umeda/samples.json。禁用 WebGL 时京都三轮 674 / 460 / 447 ms 自动显示 2D，仍可全屏、可退出，无 3D 帧时。

原始证据位于 before/normal/web/umeda、after/normal/web/umeda、before/software/web/umeda、after/software/web/umeda、after/no-webgl/web/kyoto。每组有 samples.json，硬件主样本第 1 轮另有 performance.trace.json。profile-no-labels 下单轮标签隔离对照保留原始帧，after-performance 为全屏接入前的优化候选。初次打包包含 Vite 大块提示，生产构建退出码为 0。

### 旋转与缩放的三站对照

硬件、主题、DPR 与主样本一致。每轮用定时拖动轨迹插入四次交替缩放，原始输入按浏览器回调节拍重采样。每个前后机位校验初始相机的方向、目标、跨度和缩放，保留原始帧数、切楼层与重开 3D 耗时。30 轮静置均为 0 帧。

| 场景 | 画布 / 楼层 / calls 与面数 | 第 1、2、3 轮 p50 / p95（ms） | 中位轮 | 最差轮 |
|---|---:|---|---:|---:|
| 梅田 独立 改前 | 606×557 / 6 / 4/34,584 | 82.300 / 99.200；84.700 / 103.800；90.000 / 103.700 | 90.000 / 103.700 | 84.700 / 103.800 |
| 梅田 独立 改后 | 606×557 / 6 / 4/34,584 | 8.300 / 16.900；8.300 / 16.000；8.300 / 14.500 | 8.300 / 16.000 | 8.300 / 16.900 |
| 京都 正式侧栏 改前 | 826×557 / 5 / 4/93,948 | 248.615 / 289.705；247.915 / 291.800；245.950 / 292.560 | 247.915 / 291.800 | 245.950 / 292.560 |
| 京都 正式侧栏 改后 | 826×557 / 5 / 4/93,948 | 8.490 / 16.090；8.425 / 15.835；8.540 / 16.565 | 8.490 / 16.090 | 8.540 / 16.565 |
| 京都 独立 改前 | 606×557 / 5 / 4/93,948 | 1255.700 / 1501.400；1287.200 / 1343.300；1155.400 / 1299.900 | 1287.200 / 1343.300 | 1255.700 / 1501.400 |
| 京都 独立 改后 | 606×557 / 5 / 4/93,948 | 12.900 / 29.700；16.400 / 33.200；15.400 / 32.800 | 15.400 / 32.800 | 16.400 / 33.200 |
| 新宿 正式侧栏 改前 | 826×557 / 10 / 4/133,380 | 220.235 / 254.185；207.370 / 240.195；200.950 / 244.740 | 200.950 / 244.740 | 220.235 / 254.185 |
| 新宿 正式侧栏 改后 | 826×557 / 10 / 4/133,380 | 8.610 / 16.480；8.505 / 16.235；8.500 / 16.445 | 8.500 / 16.445 | 8.610 / 16.480 |
| 新宿 独立 改前 | 606×557 / 10 / 4/133,380 | 932.300 / 1220.900；921.100 / 1237.200；968.000 / 1203.700 | 932.300 / 1220.900 | 921.100 / 1237.200 |
| 新宿 独立 改后 | 606×557 / 10 / 4/133,380 | 15.500 / 47.300；19.900 / 52.200；20.700 / 50.800 | 20.700 / 50.800 | 19.900 / 52.200 |

新宿独立的 3 轮超过硬件参考线。p50 为 15.5、19.9、20.7 ms，p95 为 47.3、52.2、50.8 ms。标签阶段 p95 为 42.5、47.3、46.0 ms，Three.js 提交 p95 为 0.6、0.7、0.8 ms，剩余耗时主要集中在本机位的楼层标签几何与避让。

原始数据位于 {before,after}/normal/{web,standalone}/<hub>/samples.json，首帧实拍同目录。此处的“重开 3D”由平面图卸载 renderer 后返回 3D。正式侧栏另实测用宿主关闭按钮卸载，再经 Atlas 枢纽快速入口重开；每站每构建三轮，共 18 次，均断言旧 controller 已释放、重开只有一张画布。三轮重开耗时（ms）为 umeda before 246/264/269，kyoto before 624/759/2697，shinjuku before 638/995/2603，umeda after 169/165/161，kyoto after 174/182/151，shinjuku after 204/166/159。原始数据与断言在 resume-checks.json。

## S1 · 瓶颈和改动

1. 楼层徽标与引线的避让评分是主开销。改前硬件三轮标签阶段 p95 约 466–541 ms，Three.js render 提交约 0.76–1.53 ms。浏览器首轮 trace 的最重动画回调约 551 ms，单次 Layout 最长约 1.95 ms。临时旁路标签后，撤开标签阶段的同镜位单轮 p50 / p95 为 8.355 / 16.560 ms，绘制数与面数同主样本。
2. 每帧预先计算每块楼板的投影边界。按原候选顺序剪去最低分已输给当前最优的方案，并让引线只在必要时进入点与多边形测试。保留原计分、遮挡检查、并列优先级及最终标签摆放，全程保持原有 DPR 上限和模型复杂度。台阶、闸口、线路、选中、换乘路由和命中沿用原逻辑。
3. 改前 Three.js 已批处理，墙钟中提交绘制明显低于标签。幕后的正式主图仍挂载，空闲无站内帧。现有 trace 未单独量化地图 GPU 占用。CPU 提交时间与 GPU 执行分别计量，此处保存前者。
4. 画质沿用物理 DPR 至多 2、标签细节随镜头缩放，以及 WebGL 2 初始化失败自动转入 2D。软渲染保持同一画质逻辑，用户可从侧栏或全屏手动选平面图。

## S2–S3 · 连续操作与生命周期

全屏由同一 explorer 的原生模态顶层覆盖应用视口，触发按钮为「全屏探索车站」和「退出全屏」。沿用同一画布，屏外地图和抽屉不能抢焦点。全屏内切楼层、改变选中或查看方式使用局部状态。返回恢复原楼层、展开状态、选择和查看方式，原相机方向、目标、投影跨度与缩放按 1e-8 容差验收。Esc 先退出最上面的来源弹窗，再退出站内全屏，最后由宿主处理站内预览返回。横竖屏的窄屏测试用 390×844 与 844×390 的 Chromium 触控模拟。

正式硬件 Chromium 已验证梅田同枢纽的预览 → 全屏 → 旋转 → 1F → Esc → 原镜位与入口焦点。另验证真实 Route 从新大阪经梅田到京都河原町的 11 步预填，Esc 后 URL 全等，关掉预览后回同一 plan。五轮 B1F → 全屏旋转 → 1F → 返回 B1F 始终同一 controller、单一画布、3 个 geometry、1 个 texture，canvas 和 window 监听器清单稳定。关闭后 controller disposed、无挂起帧且计数不变。

## S4 · 截图和逐机位观察

已打开硬件桌面、窄屏与京都无 WebGL 的浅深图册，原图按下表保留。图 05 原反馈也已打开核对。路径均相对证据根目录。

| 机位 | 证据文件前缀，均有 light 与 dark | 浅色观察 | 深色观察 |
|---|---|---|---|
| 梅田桌面侧栏 | screens/{before,after}/normal/01-umeda-side | 初始镜位与楼层徽标一致，入口可见 | 浅色结构在深背景上可辨，入口清楚 |
| 梅田同镜位全屏 | screens/after/normal/02-umeda-full-matched | 与侧栏相机四参数一致，画板增大，图例和退出可见 | 楼板、上下层和原站名可读 |
| 梅田展开旋转 | screens/{before,after}/normal/03-umeda-{side,full}-exploded | 旋转后六枚楼层徽标可辨，楼梯和闸口保留 | 明暗对比足够，全屏右上可退出 |
| 梅田单层 | screens/{before,after}/normal/04-umeda-{side,full}-one-floor | 选中 1F，对应楼板及设施标签可读 | 1F 白色选中，站厅及换乘廊分开 |
| 新宿 | screens/{before,after}/normal/05-shinjuku-{side,full} | 楼层栏、图例和退出排布正常 | 高密度站中心标签仍密集，暗底结构清楚 |
| 京都 2D | screens/{before,after}/no-webgl/06-kyoto-2d，及 after/no-webgl/06b-kyoto-full-2d | 3D 禁用，1F 平面站台编号和全屏图例可见 | 选中层可辨，线路块及图例保留 |
| 梅田真实预填 | screens/{before,after}/normal/07-umeda-{side,full}-route | 红线、起终点与步骤可读 | 红线及浅色描边跨层可辨 |
| 梅田桌面退出 | screens/after/normal/08-umeda-desktop-restored | 入口出现键盘焦点圈，镜位回原值 | 入口焦点圈和全楼层恢复 |
| 390×844 预览及退出 | screens/{before,after}/normal/09-umeda-mobile-side，及 after/normal/11-umeda-mobile-restored | 底部抽屉回到原位，侧栏画布下半部仍需滚动查看 | 标题和操作清楚，画布的滚动边界同浅色 |
| 390×844 全屏 | screens/after/normal/10-umeda-mobile-full | 楼层按钮换行无横溢，图例和缩放可用 | 工具栏、楼层标与退出可见 |
| 844×390 横屏 | screens/after/normal/12-umeda-mobile-landscape-full | 首屏同时见退出、楼层、模型和图例 | 按钮未截断，楼层与模型主体清晰 |

首拍保存在 screens/first-pass-normal，来源弹窗 Esc 优先级修正后完成同机位复拍。SwiftShader 复拍位于 screens/after/software。逐张核阅了 20 张深浅原图，另补拍两张手动进入 2D 的 13-umeda-full-plan。脚本记录五轮生命周期、0 个 pageerror，控制台 7 条 MapLibre 样式加载警告。

| SwiftShader 机位编号 | 浅色观察 | 深色观察 |
|---|---|---|
| 01 侧栏 | 层标、东北侧站台与入口可辨 | 站台和浅色通道边缘清楚 |
| 02 同镜位全屏 | 图例、缩放、退出按钮可见 | 六层徽标与站名有对比 |
| 03 展开旋转 | 楼梯、闸口与两片下层区可区分 | 旋转后楼层标未被按钮覆盖 |
| 04 单层 | 1F 选中，站厅和设施标签可见 | 1F 状态与设施边界清楚 |
| 05 新宿 | 图例与退出正常，中心站名较密 | 深底仍可辨轨道和构筑物 |
| 08 Esc 返回 | 入口焦点圈可见，恢复全楼层 | 焦点圈与背景反差清晰 |
| 09/11 窄屏进入前、退出后 | 原底部抽屉与入口返回，侧栏模型需向下滚动 | 抽屉、标题和楼层按钮可辨 |
| 10 390×844 全屏 | 换行后完整容纳楼层和 3D/2D 工具 | 层标、图例和退出可见 |
| 12 844×390 横屏全屏 | 退出、工具栏与模型同屏 | 模型和控件在短边内清楚 |
| 13 全屏手动切图 | 站厅与闸机内外标注可读，平面图按钮为按下 | 平面设施与对照图例清楚 |

## S5 · 命令、写区和交接

- pnpm --filter @senkiro/station-3d check、typecheck、test --maxWorkers=2、build 分别退出 0。19 个测试文件、139 项通过。来源弹窗原测试首次退出 1，原选择器命中了新增全屏容器，已按来源对话框准确定位并复跑。
- pnpm --filter @senkiro/web test tests/slots-integration.test.tsx tests/shell.test.tsx tests/route-results.test.tsx --maxWorkers=2 退出 0，3 文件、49 项。jsdom 输出 scrollTo 未实现提示。
- pnpm --filter @senkiro/web exec biome check --write --unsafe tests/mvpr-station3d 退出 0，只格式化新验收脚本。pnpm --filter @senkiro/web build 退出 0。
- 端口 27539 供最终 Web，27540 使用基线生产资源，27541/27542 供改前/改后独立生产预览，从本树根以 node apps/web/tests/mvpr-station3d/measure.mjs <before|after> <normal|software|no-webgl> <port> [hub] [web|standalone] 采样。独立生产预览由 apps/web 下的 node tests/mvpr-station3d/standalone.mjs <before|after> <port> [base] 启动。三轮硬件、三轮 SwiftShader 改前/后及无 WebGL 主采样均退出 0。可选 SENKIRO_TRACE=1 保存首轮 trace，SENKIRO_ZOOM=1 添加四次交替缩放。
- 生产截图与生命周期自检在 apps/web 下用 node tests/mvpr-station3d/verify.mjs <before|after> <normal|software|no-webgl> <port>。硬件改后、硬件改前、禁用 WebGL 改后、禁用 WebGL 改前、SwiftShader 改后五项均退出 0。SwiftShader 截图跳过真实 Route，真实 Route 在硬件专项已测。
- 独立京都补测首次进程中改前与改后均退出 1，窄容器楼层菜单重选了当前“全部楼层”。修正脚本后两组各三轮均退出 0，首次参考图存 kyoto-compact-first-attempt。独立新宿两组各退出 0。
- 京都、新宿正式侧栏四组均保存三轮完整样本，接续的 JSON 校验退出 0，采样进程的独立退出码未写入留存日志。node artifacts/mvpr-station3d/resume-checks.mjs 退出 0，补验 Atlas 实际关窗重开和 SwiftShader 手动平面图。
- node apps/web/tests/mvpr-station3d/measure.mjs profile-swiftshader-no-labels software 27539 退出 0，使用 SENKIRO_PROFILE=no-labels、SENKIRO_RUNS=1、SENKIRO_IDLE_MS=0。接续修订后，pnpm --filter @senkiro/web exec biome check --error-on-warnings tests/mvpr-station3d 退出 0。
- 未测系统级独占全屏、实体手机与 Expo WebView。全屏使用应用视口，未申请 Fullscreen API 权限。浏览器控制台 warning 与 pageerror 分别保存在 observations.json，正式 Web 可观察到地图加载期间样式重建的既有 warning。
- 差异仅位于 packages/station-3d/**、apps/web/tests/mvpr-station3d/** 和本报告。数据、图像、trace、临时构建和浏览器原始日志均在忽略目录。

### W2 接线

Atlas 沿既有 complex → hub，Route 沿既有 plan → hub、hubFrom、hubTo 把真实枢纽及起终点交给同一 stationExplorer slot，继续传 level、selection、stepFree 及其回调。输出是同一个可全屏 explorer 和恢复后的抽屉。全屏局部楼层、选择、镜位不需要新增 URL 字段或共享属性。W2 保持宿主的深链与回退责任，Esc 第一次退出全屏，宿主关闭按钮才清掉 hub 相关字段并保留 plan。反例包括 Route 的非法或异站起终点要保留既有 ignored 提示，并且无 WebGL 的京都仍回到原 2D 预览。菜单型宿主若注册 window 捕获键盘，应保持顶层模态优先处理。合并和推送归总控。
