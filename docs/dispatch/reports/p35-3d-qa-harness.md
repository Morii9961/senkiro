# 交接报告 — P3.5-3D-W3-S2 · 3D 巡游、性能门控与故障隔离

| 项目 | 值 |
|---|---|
| Status | **READY_FOR_MERGE**（QA 基建） |
| Branch | feat/p35-3d-qa-harness |
| Target Integration Branch | integration/phase-3.5-3d |
| Model Used | GPT-6.2 Sol（Codex 会话标识 gpt-6.2-sol） |
| 开工与功能分支基线 | 71dd332fd946548896799e8396e972f709b906c8 |
| R1 实测产品版本 | b19d5b4b4c694bbde344468e6eb3690310c428a1（含 c2e6307、692cb31） |
| 开工与恢复 | 2026-12-14 12:34 CST 核对独立工作树、分支、HEAD 和干净状态。五小时额度到 98% 时于 e129f5a32e6f6cf766a2ea82da0e8d05005cd935 停机。15:59 CST 额度刷新后恢复。 |
| M1 | 1193a8540b815548aa796d401a8442c9e228dfc1、346b47d3deabf2d7d685153b5d2f2d75ff75c074 |
| M2 | a6d8b8cc86970876e08ec45c31bb1ab08fbe5812 |
| M3 / 报告前代码 HEAD | 6a57e30c9139b78bfe5ef0a63aec14b337666bee |
| 工作树 | E:/Workteree/SENKIRO/p35-3d-qa-harness |
| 外置证据根目录 | C:/Users/Morii/.codex/visualizations/2026/12/14/01a272d4-aa49-7a71-9ad8-a37e700aace5 |

QA 脚本、浏览器用例及包体守卫达到合入条件。最新 R1 复拍确认 K1 前望遮挡解除，K4 夜景局部可辨，近侧车窗细节仍偏暗。发布验收保留默认档三角形超限、Chrome 兼容档 CPU P95 超限、集显缺测与堆走势复核。

## 1. Owned Paths

`git diff --name-only 71dd332fd946548896799e8396e972f709b906c8...HEAD` 共五个跟踪文件。

- `packages/rail-3d-scene/scripts/shots-3d.mjs`
- `packages/rail-3d-scene/scripts/profile-3d.mjs`
- `apps/web/tests/e2e/p35-3d-corridor.spec.ts`
- `apps/web/tests/e2e/p35-3d-isolation.spec.ts`
- `docs/dispatch/reports/p35-3d-qa-harness.md`

R1 在 E:/Workteree/SENKIRO/_qa-scratch/p35-3d-r1-final 重现：从 b19d5b4 导出源码并叠加上述四个已提交 QA 文件，与上游新增路径无交集。功能分支保留原提交历史，集成线的合并与推送由主控执行。Windows tar 首次因路径解包退出 1，ZIP 导出成功。

前两次根校验触发 Turbo 默认共享缓存，在主检出 `E:/SENKIRO/.turbo/cache` 留下被 Git 忽略的缓存，属于开工隔离疏漏。随后以工作树内单独缓存目录复跑，19 个包先全部实跑，最后 E2E 夹具修正后再次执行，Web 实跑，其余 18 项使用该独立缓存。R1 暂存快照另以自己的缓存目录重新实跑 19/19。产品源码、锁文件和包体守卫均无跟踪变更。PNG、热图、JSON 和暂存草稿均保存在仓库外。每笔任务提交均逐笔核对 Codex trailer。

## 2. 实跑命令与退出码

| 检查 | 命令与实跑 |
|---|---|
| 锁定安装 | `pnpm install --frozen-lockfile --ignore-scripts` 首跑默认沙箱 EPERM，获准后 0。复用已缓存的 207 个包。 |
| 生产构建 | `pnpm --filter @senkiro/web build` → 0。 |
| 生产预览 | 在 `apps/web` 运行 `pnpm exec vite preview --host 127.0.0.1 --port 27435 --strictPort`，两轮均启动成功。 |
| M1 首跑 | `node packages/rail-3d-scene/scripts/shots-3d.mjs --out <外置目录>` 首跑在 K5 楼层选择器阻塞后中止 1。第二轮拍完后读取响应体阻塞，中止 1。修复后 `shots-final` → 0，共 40 张回归图。后续发现首版热图对裁剪图二次裁剪，首版热图已退出验收依据。 |
| M1 最终复跑 | `node --experimental-transform-types packages/rail-3d-scene/scripts/shots-3d.mjs --out <新外置目录>`。运动正对照未成立的两轮各 1。改用可见轨床并修复裁剪后，`shots-review` → 0，共 48 张回归图及 32 张热图。 |
| M2 Chrome 默认 | `node packages/rail-3d-scene/scripts/profile-3d.mjs --channel chrome --tier default --out <新外置目录>`。首跑 `profile-chrome-first`、复跑 `profile-chrome-default` 均 0，采集结果保留预算超限记录。 |
| M2 Edge 默认 | 同一脚本参数 `--channel msedge --tier default --enforce --out <新外置目录>` → 1，`profile-edge-default` 结果完整。默认档三角形门控触发。 |
| M2 Edge 兼容 | 同一脚本参数 `--channel msedge --tier compat --network 50mbps --enforce --out <新外置目录>` → 1，`profile-edge-compat-50mbps` 结果完整。CPU P95 门控触发。 |
| M2 Chrome 兼容 | 同一脚本参数 `--channel chrome --tier compat --enforce --out <新外置目录>` → 1，`profile-chrome-compat` 结果完整。CPU P95 门控触发。 |
| 根校验 | `pnpm check` 首跑新增测试 TypeScript 错误 → 1，修复后 → 0。最终以 `$env:TURBO_CACHE_DIR = Join-Path (Get-Location) '.turbo/p35-3d-qa-cache'` 后执行 `pnpm check` → 0，Biome 849 文件、Turbo 19/19 实跑。 |
| E2E 首跑及收窄 | 最初预览锁冲突 → 1，随后模糊文件筛选误选较宽范围并中止 → 1。改为三个明确路径后，首轮 8 项包体通过、3 项定位器失败后停止 → 1。修复定位器的完整轮次 14 项通过、7 项在故障注入前因日记空表单断言失败 → 1。 |
| E2E 隔离复跑 | 同一个 Playwright 命令只选 `tests/e2e/p35-3d-isolation.spec.ts` → 0（6 通过、1 图集跳过）。换成真实 GLB 图集的外链 404 夹具后加 `--grep atlas_404` → 0（1 通过）。 |
| E2E 最终 | 下列精确命令。无引号的逗号报告器参数在 PowerShell 中被展开，首次启动 → 1。修正引号后发现关东票价断言留下的普通运价模式，切回规划并复跑 → 0（21/21，2.5 分钟）。 |

```powershell
$env:SENKIRO_E2E_PORT = '27446'
$evidence = '<外置证据根目录>'
$env:PLAYWRIGHT_JSON_OUTPUT_FILE = Join-Path $evidence 'e2e-verified.json'
pnpm --filter @senkiro/web exec playwright test tests/e2e/p35-3d-corridor.spec.ts tests/e2e/p35-3d-isolation.spec.ts tests/e2e/bundle.spec.ts --project=chromium '--reporter=line,json' --output (Join-Path $evidence 'e2e-verified-results')
```

R1 快照再次执行锁定安装、Web 构建、独立缓存根校验和 21 项 E2E，退出码均为 0。E2E 使用端口 27447，报告保存在 `r1-e2e-verified.json`。Playwright 自启预览前须停掉同目录的拍摄预览。

R1 拍摄和性能采样使用 `http://127.0.0.1:27448` 的生产预览，以下命令在隔离快照根目录运行。各 `--out` 指向新的外置子目录。

| R1 命令 | 退出码 |
|---|---:|
| `node --experimental-transform-types packages/rail-3d-scene/scripts/shots-3d.mjs --url http://127.0.0.1:27448 --out <外置>/r1-shots` | 0 |
| `node packages/rail-3d-scene/scripts/profile-3d.mjs --url http://127.0.0.1:27448 --channel chrome --tier default --out <外置>/r1-profile-chrome-default` | 0 |
| 同一性能脚本，`--channel msedge --tier default --enforce --out <外置>/r1-profile-edge-default` | 1 |
| 同一性能脚本，`--channel chrome --tier compat --enforce --out <外置>/r1-profile-chrome-compat` | 1 |
| 同一性能脚本，`--channel msedge --tier compat --network 50mbps --enforce --out <外置>/r1-profile-edge-compat-50mbps` | 0 |

## 3. M1 · R1 终拍与逐帧核看

`r1-shots/shots.json` 索引 24 组、48 张回归图、36 张运动原图、32 张热图和 50 项资产 SHA-256。记录了 JY16 专用柱标、站牌和番线牌 GLB 请求。1920×1080、DPR 1、种子 20261015，界面固定英文浅色。浏览器 0 个 pageerror、0 个 console error；4 次 Three.js 阴影枚举自动替换及 1 次 Atlas 样式重建警告。

| 2026-10-15 时段 | JST | 太阳高度 / 方位 | 12 张核看索引 | 8 张差分热图索引 |
|---|---|---|---|---|
| 正午 | 12:00:00 +09:00 | +45.145° / 191.595° | r1-shots/review-noon.png | r1-shots/motion-review-noon.png |
| 落日 | 16:52:07 +09:00 | +2.000° / 257.966° | r1-shots/review-sunset.png | r1-shots/motion-review-sunset.png |
| 蓝调 | 17:27:03 +09:00 | −5.000° / 263.031° | r1-shots/review-blue_hour.png | r1-shots/motion-review-blue_hour.png |
| 夜景 | 18:16:23 +09:00 | −15.002° / 270.130° | r1-shots/review-night.png | r1-shots/motion-review-night.png |

- **K0** 可辨线路与列车，夜景地表细节有限。
- **K1** 四时段的 8 s 前望均复核通过。基线遮住轨道远处的中心暗块消失，远处轨道和接触网门架可连续追踪。
- **K2** 弧长 825 m，四轮可辨侧窗框与窗外立面，蓝调和夜景可见亮窗。
- **K3** 入棚前 120 m、入棚点、停车前 120 m 与原 K3 四帧均已核看。前三项弧长约 1074.10、1194.07、1290.03 m，原 K3 为 1335.55 m。入棚处可见完整雨棚及柱列，前望主视线畅通。
- **K4** 四轮均有停稳 2 s 的车内及站台双帧，示意停车口径保留。夜景遥测显示 4 盏补光、峰值 72 cd。棚梁与绿色车门轮廓可辨，近侧窗仍暗。同屏固定选区的 8 位亮度均值从首版到 R1：棚梁 1.09 → 35.62，绿门 3.23 → 19.33，近侧车窗 0.25 → 1.64。该车窗选区抽样均低于 16，夜景细节可读性仍需复核。
- **K5** 四轮均核看新宿 1F、B1F 和返回 Atlas 三态，楼层切换与番线回退另由 E2E 量化。

K1 地面序列以 16 ms 步长沿同轨移动 1.651 m。四时段同位静止对照均为零差异，运动单帧非零差异峰值依次为 72,105、73,505、74,780、74,331 像素。以 18 级亮度为阈值，三帧反向变化的候选峰值依次为 35,777、18,380、2,187、28,352。热区主要随枕木与轨边移动，正午与落日的右侧条带也有候选。目视尚未确认共面闪烁，当前取样不足以裁定全走廊零闪烁。首版核看证据保留在 `shots-review/`，两轮均未自动录为视觉基准。

## 4. M2 · R1 原始性能

Windows 内核 10.0.26300，i9-13900HX（32 逻辑核），RTX 4080 Laptop GPU，驱动 32.0.16.2124，ANGLE D3D11，AC 供电、Windows 平衡电源方案。Chrome 159.0.8154.59，Edge 159.0.4402.55。1920×1080、DPR 1。Edge 兼容档为 CDP 50 Mbps 双向、40 ms 延迟，其余用本地生产预览。硬件覆盖一台独显机。

五轮冷启动均在隔离上下文清浏览器缓存；暖轮复用同一上下文。时间以点击到首次实际 WebGL 提交计，模型完整就绪时间另存于原始 JSON。启动和进出循环均走产品常规入口；画质在连续采样前设定并核验。

| R1 运行 | 冷首绘五轮 ms | 冷 P95 ms | 暖首绘五轮 ms | 暖 P95 ms | 暖轮 HTTP 304 数 |
|---|---|---:|---|---:|---|
| Chrome 默认档（本地） | 479.22 / 503.39 / 466.96 / 460.12 / 452.37 | 498.552 | 438.61 / 435.88 / 440.25 / 421.77 / 422.85 | 439.926 | 33/33/33/33/33 |
| Edge 默认档（本地） | 546.84 / 488.09 / 456.20 / 471.78 / 470.27 | 535.090 | 422.69 / 419.70 / 425.23 / 422.73 / 432.02 | 430.663 | 33/33/33/32/33 |
| Chrome 兼容档（本地） | 512.76 / 481.97 / 475.12 / 475.43 / 473.92 | 506.603 | 444.68 / 442.58 / 425.98 / 450.47 / 434.66 | 449.311 | 32/33/32/32/33 |
| Edge 兼容档（限速） | 511.66 / 489.67 / 464.81 / 464.25 / 476.59 | 507.261 | 438.02 / 438.76 / 426.93 / 415.47 / 418.74 | 438.611 | 32/32/32/32/32 |

预热 10 s 后从 K0 连续采样。帧间隔用发生实际绘制的相邻 rAF 时间戳计算经验分位。CPU 行为同一采样窗口的更新及提交，GPU 行为真实 WebGL2 timer query。四轮 GPU 查询均有效且全部回收。脚本在不支持或 disjoint 时显式输出 `null`。

| R1 运行 | 指标 | 样本数 | P50 ms | P95 ms | P99 ms | 最长 ms |
|---|---|---:|---:|---:|---:|---:|
| Chrome 默认档（本地） | 帧间隔 | 14386 | 4.165 | 4.220 | 4.255 | 12.560 |
| Chrome 默认档（本地） | CPU 更新及提交 | 14387 | 1.170 | 2.400 | 3.805 | 13.515 |
| Chrome 默认档（本地） | GPU timer query | 14387 | 2.775 | 3.318 | 3.549 | 5.199 |
| Edge 默认档（本地） | 帧间隔 | 14398 | 4.165 | 4.225 | 4.270 | 16.495 |
| Edge 默认档（本地） | CPU 更新及提交 | 14399 | 1.375 | 3.395 | 4.100 | 15.210 |
| Edge 默认档（本地） | GPU timer query | 14399 | 2.693 | 3.275 | 3.467 | 5.346 |
| Chrome 兼容档（本地） | 帧间隔 | 13398 | 4.170 | 8.280 | 8.740 | 12.950 |
| Chrome 兼容档（本地） | CPU 更新及提交 | 13399 | 1.220 | 7.421 | 8.815 | 10.890 |
| Chrome 兼容档（本地） | GPU timer query | 13399 | 2.800 | 4.276 | 5.704 | 14.086 |
| Edge 兼容档（限速） | 帧间隔 | 14401 | 4.165 | 4.220 | 4.260 | 4.790 |
| Edge 兼容档（限速） | CPU 更新及提交 | 14402 | 1.100 | 1.490 | 1.885 | 4.590 |
| Edge 兼容档（限速） | GPU timer query | 14402 | 2.848 | 3.397 | 3.622 | 4.092 |

| R1 运行 | 实采跨度 | 缺帧区间数 | 全通道 draw calls 峰值 | 主视图 / 全通道三角形峰值 | 引擎 CPU P95 ms | 门控 |
|---|---:|---:|---:|---:|---:|---|
| Chrome 默认档（本地） | 60.003 s | 0 | 252 | 1,906,135 / 1,906,135 | 2.362 | 采集模式 0，三角形超限 |
| Edge 默认档（本地） | 60.003 s | 0 | 252 | 1,906,135 / 1,906,135 | 3.362 | 严格模式 1，三角形超限 |
| Chrome 兼容档（本地） | 60.003 s | 0 | 227 | 1,901,635 / 1,901,635 | 7.352 | 严格模式 1，CPU P95 超限 |
| Edge 兼容档（限速） | 60.003 s | 0 | 227 | 1,901,635 / 1,901,635 | 1.475 | 严格模式 0 |

主视图取默认帧缓冲的实际三角形提交并计入实例数。默认档两浏览器峰值均为 1,906,135，相对基线的 1,864,187 增加 41,948，超过 100 万预算；全通道调用量仍低于 400。Chrome 兼容档 CPU P95 为 7.421 ms，超过 6 ms。Edge 兼容档本轮为 1.490 ms，严格门控退出 0。其修补前限速轮次曾测得 7.020 ms。各轮帧间隔门槛均通过。缺帧区间阈值为默认档 25 ms、兼容档 50 ms，区间数组保留于原始数据。

| R1 运行 | 十次退出后保留的走廊 GL 上下文 | 活跃 CPU backing B 范围 | 活跃估算 GPU B 范围 | 整页空闲 JS heap 第 1 → 第 10 轮（MB） |
|---|---|---:|---:|---:|
| Chrome 默认档（本地） | 0/0/0/0/0/0/0/0/0/0 | 12,847,416–12,847,416 | 62,914,436–63,263,874 | 24.80 → 26.96 |
| Edge 默认档（本地） | 0/0/0/0/0/0/0/0/0/0 | 12,847,416–12,847,416 | 62,914,436–63,263,874 | 24.62 → 26.68 |
| Chrome 兼容档（本地） | 0/0/0/0/0/0/0/0/0/0 | 12,847,416–12,847,416 | 62,914,436–62,914,436 | 24.83 → 26.90 |
| Edge 兼容档（限速） | 0/0/0/0/0/0/0/0/0/0 | 12,847,416–12,847,416 | 62,914,436–63,263,874 | 23.14 → 25.37 |

每轮退出后经 GC 回落情况见原始 JSON。整页 JS heap 首尾差单列，持续增长与实际驱动显存仍待专门复核。R1 全部原始数据在四个 `r1-profile-*/profile.json`。修补前的首跑与四套对照保留在五个 `profile-*/profile.json`；其中兼容档 CPU P95 为 Chrome 6.850 ms、Edge 7.020 ms。

## 5. M3 · 状态、故障隔离与包体

R1 共通过 21 项（6 项状态、7 项故障、8 项包体），跳过 0、重试通过 0，退出 0。20 次往返（4×5）均恢复到 14 番线，Atlas 最大中心偏差 0 CSS px，最大缩放差 0。语言及主题切换和深链接/前进后退通过。入口守卫输出 198.4 kB gzip，阈值维持 200 KiB。点击退出至 Atlas 入口可见的七次实测为 48.6–80.9 ms。修补前同样 21 项通过，原始附件在 `e2e-verified.json`。

在同一浏览器文档中比较故障前后真实关西 Worker 的完整方案、替代运价和普通报价，逐字段对比时移除请求 ID 与 `computeMs`。每个故障另验证关东路径及普通运价均不可报价，Journey 保持零记录与零草稿腿，新宿 JR 东口的未知无台阶证据仍显示为受限。离线用例保持实际断网直到业务复核结束，覆盖已有页面和已初始化的本地数据。

| 故障 | 触发证据与预期降级 | 结果 | 退出至 Atlas 可用入口 ms |
|---|---|---|---:|
| 坏瓦片 | 浏览器内启用现有 bad_tile 故障状态，安全停止渲染 | 通过 | 48.6 |
| 图集 404 | 真实站牌 GLB 的 track_canvas 转为外链，收到 404，场景画布仍可用 | 通过 | 77.6 |
| 缺车模 | E235 头车 GLB 返回 404，切至参数化车体 | 通过 | 74.7 |
| 版本不兼容 | 深链接 sceneVersion 不匹配，显示降级界面 | 通过 | 71.8 |
| 禁用 WebGL2 | 仅阻止走廊画布获取 WebGL2，显示降级界面 | 通过 | 60.2 |
| 强制 context lost | 真实 WEBGL_lose_context，显示降级界面 | 通过 | 80.9 |
| 离线 | 首个真实 GLB 请求触发断网，23 次资源请求被拦截，切至参数化车体 | 通过 | 55.3 |

坏瓦片用例在测试浏览器内设置产品已有的坏瓦片值，覆盖运行时隔离与返回行为。图集用例外置生产 Track 14 站牌 GLB 原有的 `track_canvas`，让真实加载器收到 HTTP 404；生产建筑立面使用本地程序化 DataTexture，当前不存在可注入的建筑图集 HTTP 路径。测试响应替换均局限于 Playwright，未改产品及构建文件。

## 6. 后续归属

合并与推送交由 P3.5-3D-Coord。W4 继续核查夜景车窗和地面可读性、轨床条带的差分候选、Chrome 兼容档 CPU 开销、默认档几何提交量、整页堆走势，并补充集显实测。产品场景继续标示示意停车，关东票价与未知无台阶状态仍沿用既有诚实口径。
