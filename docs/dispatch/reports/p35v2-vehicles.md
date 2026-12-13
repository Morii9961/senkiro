# P3.5-W4-S7 · 去掉特征表与 Blender 精模 · 六系回交

- **Status**: `READY_FOR_MERGE`（总控负责合并与推送）
- **Branch**: `feat/p35v2-vehicles` → `integration/phase-3.5`
- **Worktree**: `E:\Workteree\SENKIRO\p35v2-vehicles`
- **Base Commit**: `5094a31345b80da6f20d49b4f75fd256abc85523`（开工干净）
- **Head Commit**: `6a7d1c4a52207b97d7be2f34144521dd11c63a3f`（六系验收代码与资产，随后仅更新本报告）
- **Model Used**: Codex（会话可见 GPT-6，未独立确认 GPT-6.3 Astra 子版本）

## 1. Owned Paths Check

YES。集成树 `w4-s7-vehicles.md` 的「单测批复」和「试点通过，扩到全部主力车型」已分别批准迁移指定断言和单独新建专项 E2E。相对开工基线，`git diff --name-only 5094a31345b80da6f20d49b4f75fd256abc85523...HEAD` 共 20 个文件，均在写区内。

- `apps/web/src/features/vehicles/VehicleDetailPanel.tsx`
- `apps/web/src/features/vehicles/vehicles-messages.ts`
- `apps/web/src/features/vehicles/vehicles.module.css`
- `apps/web/tests/e2e/p35v2-vehicles.spec.ts`
- `apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx`
- `docs/dispatch/reports/p35v2-vehicles.md`
- `packages/rolling-stock/assets/models/jr-west-223.glb`
- `packages/rolling-stock/assets/models/jr-west-225.glb`
- `packages/rolling-stock/assets/models/jr-west-281.glb`
- `packages/rolling-stock/assets/models/keihan-8000.glb`
- `packages/rolling-stock/assets/models/kintetsu-80000.glb`
- `packages/rolling-stock/assets/models/shinkansen-n700s.glb`
- `packages/rolling-stock/models-src/fleet.json`
- `packages/rolling-stock/models-src/fleet.py`
- `packages/rolling-stock/models-src/keihan-8000.json`
- `packages/rolling-stock/models-src/keihan-8000.py`
- `packages/rolling-stock/models-src/train_mesh.py`
- `packages/rolling-stock/package.json`
- `packages/rolling-stock/src/scene/RollingStockSceneController.ts`
- `packages/rolling-stock/src/scene/vehicle-detail.ts`

## 2. Milestones Completed

- [x] 开工时核对工作树、分支、HEAD 和干净状态，读集成树派单、总览、原话和交接规程，完成冻结安装。旧测试冲突在 `4cb2989a60f1b57911b1a6a79ab160b4c6158623` 记录。收到单测批复后从该干净提交续做。
- [x] 删除详情特征表及其专用样式、中日英文文案。保留底层数据和列表辨认提示。223、225 系独立显示原快速辨认对照，其他车系不显示。
- [x] 单测仅改第 93 行用例名及原 147–149 行，逐系检查表容器、特征行和标题均不存在。原 151–155 行条件断言、其余断言和超时未改。
- [x] 第一段代码 `110075a6105378bfa82ec0da19a16a1d0d4dcdca`，第一段检查点 `c885925` 已收。
- [x] 第二段试点先做京阪 8000 系先头车，已导出、接入和实拍。
- [x] 试点代码 `a06b6b3dc33deb2e43ee84bc0f11f0901a2e7b11`，检查点 `91639788207b492912ce2af2224063cd0c0de0e3` 获 Morii 批准。从该干净提交续做，已覆盖主力目录全部六系，独立新建 Chromium 专项测试。

## 3. Verification Results (Real Runs Only)

### 第一段首跑

| 命令或操作 | 退出码 | 结果 |
| --- | --- | --- |
| `git rev-parse --show-toplevel --abbrev-ref HEAD`、`git rev-parse HEAD`、`git --no-optional-locks status --porcelain=v1 -b -uall` | 各 0 | 基线如上 |
| `pnpm install --frozen-lockfile` | 0 | 复用 207 个包，无锁文件变化 |
| `code --new-window "E:\Workteree\SENKIRO\p35v2-vehicles"` | 0 | 启动命令成功。另一次只读检索与窗口标题查询组合命令退出 1，未取得标题 |
| `pnpm --filter @senkiro/web exec vitest run tests/mvpr-vehicles/vehicles-mvpr.test.tsx tests/journey-vehicles/vehicles-catalog.test.tsx` | 0 | 两文件，7/7 |
| `pnpm check` | 0 | Biome 639 个文件，类型检查 14/14，13 项缓存 |
| `pnpm test` | 0 | 27/27 个任务，26 项缓存。含缓存合计 1,151 项单测通过，其中 Web 本次执行 250/250 |
| `pnpm build` | 0 | 14/14，13 项缓存。Web 有分块大小提示，未改阈值 |
| PowerShell 在 `apps/web` 通过 `node --input-type=module` 调用 Vite preview 与 Playwright Chromium | 0 | 生产构建，127.0.0.1 端口 27587，1440 × 1000，两张均已打开核看 |
| `$env:SENKIRO_E2E_PORT='27577'` 后 `pnpm --filter @senkiro/web exec playwright test` | 0 | 完整四配置一次，153/153，17.1 分钟。Chromium 83，Chromium 软件渲染 12，Firefox 29，WebKit 29 |
| `git diff --cached --check`、`git log -1 --format="%(trailers)"` | 各 0 | 代码提交仅一行 Codex 共同作者 |

### 第一段复跑

安装后及续做前复核 HEAD、分支和状态均退出 0。专项单测、根目录三项、实拍与全量 E2E 均无复跑。

### 第一段实拍核读

本地证据在工作树 `apps/web/playwright-report/p35v2-vehicles/`，按仓库规则忽略，未提交图片。两页照片均加载成功，无页面异常，详情横向溢出 0 px。

- `225-light.png` 浅色，照片署名后独立显示 223 与 225 系三行对照，随后为规格、线路和实乘确认。
- `281-dark.png` 深色，照片署名后直接显示规格、线路和实乘确认，无特征表和快速辨认对照。

### 第二段 · 京阪 8000 系试点

从 `c885925f58769a0ee0ec1dee9c416d48b0edbaac` 干净续做。开工核对路径、分支、HEAD、状态及下列 Blender 版本命令均退出 0。已读集成树派单与 W3-S4 调研。Blender 5.3.1（Windows，构建 6dba84d904e6），内置 Khronos glTF Blender I/O 5.3.43。重建时从独立工作树根目录执行以下 PowerShell 命令，日常开发和生产构建直接使用已提交的 GLB。

```powershell
$blender = 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $blender --version
& $blender --background --factory-startup --python-exit-code 1 --python packages/rolling-stock/models-src/keihan-8000.py
& $blender --background --factory-startup --python-exit-code 1 --python packages/rolling-stock/models-src/keihan-8000.py -- --meshopt-probe
```

#### 建模范围和依据

- 代表性单节先头车，未做内饰或整列编组。车头有弧形面罩、三片玻璃、雨刷、两组灯、分片裙板与车钩。侧面区分乘务门、两扇单开客门、固定窗及窗框。底部建转向架、轮对和设备箱，屋顶有空调、风扇和两组收折受电弓。方向幕为抽象点阵，中央标牌留空。
- [京阪官方资料](https://www.keihan.co.jp/traffic/railfan/vehicle/8000.html)的 2023 年 8 月最大外廓为 18,900 × 2,780 × 4,205 mm。脚本校验导出前外廓，GLB 位置访问器边界换算后相同。保留目录里未核实的车体长与屋顶高空值。
- [铁道 Hobidas 的 KW-88 资料](https://rail.hobidas.com/library/7512/)给出轨距 1,435 mm、轴距 2,100 mm、轮径 860 mm。[日文维基的车体说明](https://ja.wikipedia.org/wiki/京阪8000系電車#車体)给出单开客门宽 1,100 mm。参数表中分别标记「近似（二手）」，GLB extras 也有说明。其余局部比例和位置均为美术近似。
- 车号与双受电弓配置参考 [RailFile 8001 Mc](https://railfile.jp/keihan/car/2017/06/8001.html)。图鉴现有参考照 VEH-KEIHAN-8000-01 是 8054 号车，仅目视核对系列外观。没有描线、提取照片纹理或复制鸽形标，GLB 无图像、无纹理。脚本、参数整理与几何为本项目原创，随 rolling-stock 采用 AGPL-3.0-only。

#### 压缩和加载

| 同一最终几何 | GLB 字节 | 三角面 | 扩展 |
| --- | ---: | ---: | --- |
| Draco，级别 8，位置 16 位 | 161,684 | 25,124 | `KHR_draco_mesh_compression` |
| Meshopt，内置默认设置 | 662,832 | 25,124 | `EXT_meshopt_compression` |

5.3.1 的实际导出证明 Meshopt 可用。本次保留 Draco，成品小 501,148 字节，15 个图元均压缩，满足 W3-S4 的单车 1.5 MB 和 40,000 三角面建议预算。Meshopt 只在临时目录试导出，未测其浏览器解码速度。上述表格仅比较 GLB，本次浏览器另按需请求 Three.js 自带的解码脚本 58,456 字节及 WASM 192,420 字节，资源大小按解压后计。未引入外部 CDN。

试点阶段仅京阪 8000 详情的 WebGL 高精度档动态导入加载器。先显示原程序化模型（高精度 1,068 三角面），解码完成后替换。中远景沿用原模型，切回高精度复用已解码网格。离开车型或销毁控制器时释放资源，丢弃迟到的结果。解码结束后释放 worker。图鉴列表不请求试点资源。无 WebGL 时保留原 SVG。

#### 生产预览实拍与时间

PowerShell 启动 `apps/web` 内的 `node --input-type=module`，用 Vite preview（127.0.0.1 端口 27587）和 Playwright Chromium，每组用全新浏览器上下文，DPR 2，ANGLE D3D11 / RTX 4080 Laptop GPU。窄屏为桌面模拟视口。各一份冷上下文样本，使用本地服务器。首帧以渲染完成后的 HIGH 25124△ 统计文本第一次更新为准，包括加载、解码和渲染调度，不代表线上或手机实机性能。

| 机位与主题 | GLB 请求耗时 | GLB 请求起至首帧 | 加载器模块请求起至首帧 | 对照图 |
| --- | ---: | ---: | ---: | --- |
| 1440×900 浅色 | 3.66 ms | 111.38 ms | 166.22 ms | `compare-1440-light.png` |
| 1440×900 深色 | 2.36 ms | 62.78 ms | 86.61 ms | `compare-1440-dark.png` |
| 390×844 浅色 | 2.29 ms | 62.13 ms | 90.08 ms | `compare-390-light.png` |
| 390×844 深色 | 3.27 ms | 66.07 ms | 88.61 ms | `compare-390-dark.png` |

本机证据目录 `E:\Workteree\SENKIRO\p35v2-vehicles\apps\web\playwright-report\p35v2-vehicles\`。取相同车头预设，旧版通过仅拦截 GLB 返回 503 显示现有模型，新版正常加载。8 张原始视图、四组合成对照和排版调整版均已逐张核看。桌面并排显示全车和车头，窄屏上下展示全车、左右对比车头。灯组、前窗、车钩和车身窗框在两种主题下均可辨。原始计时见 `timings.json`。

#### 第二段首跑与复跑

- 上述两条 Blender 导出命令首跑各 0（首版 24,432 面，Draco 118,804 字节，Meshopt 345,996 字节）。首版实拍核看发现车号镜像，修正并调整细部与玻璃明暗后两条命令各复跑一次，均为 0，最终值见表。Node 读取 GLB 头、扩展、外廓、预算、图元与无贴图检查退出 0。
- `pnpm --filter @senkiro/rolling-stock typecheck` 首跑 0。`pnpm --filter @senkiro/web build` 首跑 0，资产调整后复跑 0。两次阶段预览截图检查均退出 0。
- 浏览器专项均由 PowerShell 内联脚本运行，首跑各 0。生产环境验证列表零请求、高低档切换只请求一次 GLB、切换车型、GLB 与 WASM 分别返回 503 时保留可交互模型、无 WebGL 时 SVG 且无试点资源请求。另测迟到的响应不覆盖已切换车型、损坏的 GLB 保留回退。开发预览验证 GLB、JS、WASM 各 200，显示 25,124 面。四组采集首跑 0，排版首跑 0，修正图版裁边后复跑 0，未重新采样计时。
- 自动审批拒绝了新建 `apps/web/tests/e2e/p35v2-vehicles.spec.ts` 与格式化的组合命令，理由是超出已批单测写区。该命令未执行。后续扩展阶段按新批复单独创建成功。上述浏览器专项独立于仓库全量 E2E。
- 根目录 `pnpm check` 首跑 0（Biome 641 个文件，类型检查 14/14，12 项缓存）。`pnpm test` 首跑 0（27/27，25 项缓存，含缓存共 1,151 项，本次执行车辆包 20 项和 Web 250 项）。`pnpm build` 首跑 0（14/14，12 项缓存，Web 分块体积提示）。未调整警告阈值。
- `$env:SENKIRO_E2E_PORT='27577'` 后运行 `pnpm --filter @senkiro/web exec playwright test`，首跑退出 0，153/153（Chromium 83、软件渲染 12、Firefox 29、WebKit 29），15.0 分钟，未复跑。四配置为仓库各自的默认用例集，试点专项只在 Chromium 运行。
- `git diff --cached --check` 与 `git log -1 --format="%(trailers)"` 均退出 0，试点代码提交仅 Codex 共同作者。

### 第二段 · 全部主力车型

#### 成品与尺寸依据

下表为单节先头车，三角面按 GLB 各图元索引数合计除以三，体积为文件字节数。尺寸单位为 mm，口径逐项列明。来源和近似说明随 `models-src/keihan-8000.json`、`models-src/fleet.json` 及 GLB extras 保存。

| 车型 | 三角面 | GLB 字节 | 建模尺寸与口径 | 来源 |
| --- | ---: | ---: | --- | --- |
| JR 西日本 223 系 | 22,052 | 144,868 | 19,670 × 2,950 × 3,640，车体长、宽、屋顶高 | [近似（二手）](https://ja.wikipedia.org/wiki/JR西日本223系電車) |
| JR 西日本 225 系 | 21,860 | 145,520 | 19,570 × 2,950 × 3,680，车体长、宽、屋顶高 | [近似（二手）](https://ja.wikipedia.org/wiki/JR西日本225系電車) |
| JR 西日本 281 系 | 17,620 | 116,764 | 20,740 × 2,915 × 3,550，先头车全长含车钩、车体宽、屋顶高 | [近似（二手）](https://ja.wikipedia.org/wiki/JR西日本281系電車) |
| 京阪 8000 系 | 25,124 | 161,684 | 18,900 × 2,780 × 4,205，最大外廓 | [京阪电铁](https://www.keihan.co.jp/traffic/railfan/vehicle/8000.html) |
| 近铁 80000 系 | 26,336 | 124,796 | 21,600 × 2,800 × 4,135，车体长、宽、无受电弓车高 | [近畿车辆「80000系」](https://www.kinkisharyo.co.jp/ourproducts/) |
| 新干线 N700S | 21,802 | 104,884 | 27,350 × 3,360 × 3,600，先头车车体长、宽、高 | [日本车辆制造](https://www.n-sharyo.co.jp/business/tetsudo/pages/jrcn700s.htm) |
| 合计 | 134,794 | 798,516 | 约 0.762 MiB | 单车最大 161,684 字节 |

近铁采用制造商公布的尺寸。三款 JR 西日本车型未核得同口径官方数据，已标「近似」。局部形状、窗位和设备布置为美术近似。照片只供目视参考，未描线或入库。各车共用 `train_mesh.py` 的网格、顶点色和导出逻辑，导出时检查单车 400,000 字节与合计 6 MiB 上限。京阪重新导出的 GLB 与试点一致。前述 Meshopt 命令为试点历史记录，新上限会拒绝当时的 662,832 字节探测结果。

图鉴列表不请求 GLB 或 Draco。六款详情均在高精度档按需加载所选模型，等待或失败期间保留可操作的程序化模型，中远景沿用原模型。回到高精度档复用已加载网格。切车后丢弃迟到的结果，无 WebGL 时使用原静态 SVG。

#### 扩展首跑

以下从工作树根目录运行。京阪沿用试点 Draco 命令，其余五车逐一导出，等价命令如下。

```powershell
$blender = 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
foreach ($slug in 'jr-west-223', 'jr-west-225', 'jr-west-281', 'kintetsu-80000', 'shinkansen-n700s') {
    & $blender --background --factory-startup --python-exit-code 1 --python packages/rolling-stock/models-src/fleet.py -- $slug
    if ($LASTEXITCODE) { throw "$slug failed ($LASTEXITCODE)" }
}
```

| 命令或操作 | 退出码 | 结果 |
| --- | --- | --- |
| 核对路径、分支、HEAD、干净状态及 `& $blender --version` | 各 0 | 试点检查点，Blender 5.3.1 |
| Blender 后台导出 | 六次各 0 | 281 系初版 17,452 面、115,948 字节，近铁 22,472 面、116,316 字节，N700S 23,898 面、110,136 字节。另三款数据同成品表 |
| PowerShell 内联 Node + Chromium 初稿实拍 | 0 | 新增五款各一张，逐张核看后修正三款 |
| Node 读取六份最终 GLB | 0 | 所有图元均用 Draco，无图像或纹理，预算合格 |
| `pnpm exec biome check --write packages/rolling-stock/src/scene/RollingStockSceneController.ts packages/rolling-stock/src/scene/vehicle-detail.ts` | 0 | 场景加载代码 |
| `pnpm exec biome check apps/web/tests/e2e/p35v2-vehicles.spec.ts` | 0 | 测试文件按批复单独写入，随后独立检查 |
| `pnpm --filter @senkiro/web build` | 0 | 专项预览构建 |
| `$env:SENKIRO_E2E_PORT='27577'` 后 `pnpm --filter @senkiro/web exec playwright test p35v2-vehicles.spec.ts` | 0 | Chromium 5/5 |
| `pnpm check` | 0 | Biome 643 个文件，类型检查 14/14，缓存 12 |
| `pnpm test` | 0 | 27/27，缓存 25。含缓存 1,151 项，实际执行车辆包 20 项、Web 250 项 |
| `pnpm build` | 0 | 14/14，缓存 12，Vite 分块大小提示，阈值未改 |
| PowerShell 在 `apps/web` 运行 `node --input-type=module`，生产预览实拍 | 0 | 16 张正式图，逐张核看 |
| `$env:SENKIRO_E2E_PORT='27577'` 后 `pnpm --filter @senkiro/web exec playwright test` | 未取得 | Codex Desktop 更新重启中断首跑。最后确认通过 145 项（88、12、29、16），无最终结果文件，不计为全量通过 |
| `git diff --cached --check` 和 `git log -1 --format="%(trailers)"` | 各 0 | 六系代码提交仅 Codex 共同作者 |

脚本初次组合写入时 Windows 报命令行过长（206，未启动进程），拆分写入成功。专项 E2E 文件由单次写文件操作创建。

#### 扩展复跑

- 初稿实拍后调整 281 系蓝色裙板、近铁前窗灯带、N700S 车门上缘和腰线。三款各复跑一次 Blender 导出，退出码均为 0，最终数据见成品表。
- 加强切车断言，等待被延迟的京阪响应、解码 worker 释放和后续渲染帧，再确认仍为近铁精模。加强后 Biome 报一处格式问题（组合命令总退出码 0，未单录该子命令退出码）。`pnpm exec biome format --write apps/web/tests/e2e/p35v2-vehicles.spec.ts` 退出 0。相同 Chromium 专项命令复跑 5/5，退出 0。
- 五项专项覆盖列表零请求、逐车高精度加载和远近切换复用，GLB 或解码器分别返回 503 仍可操作，迟到的京阪结果不能覆盖近铁，无 WebGL 时仅用 SVG。故障注入以京阪为样本。专项只在 Chromium 运行，其他三种配置按仓库默认范围执行。
- 六车总览图排版首跑与调整边距后复跑均退出 0。根目录三项均无复跑。
- 首跑中断后同一端口、同一代码运行 `pnpm --filter @senkiro/web exec playwright test`，退出 0，四配置全量 158/158（Chromium 88、软件渲染 12、Firefox 29、WebKit 29），12.3 分钟。保留 `full-e2e-rerun.log`，未放宽超时或断言。

#### 扩展实拍核读

本地证据目录为 `E:\Workteree\SENKIRO\p35v2-vehicles\apps\web\playwright-report\p35v2-vehicles\fleet\`。Vite 生产预览使用 127.0.0.1 端口 27587，Playwright Chromium，DPR 1。核对了各图车型、精模面数和画面边界，模型区域横向溢出 0 px。两种主题均能区分 223 与 225 的灯组、281 的蓝白车头、京阪的红黄涂装、近铁的前窗灯带和 N700S 的长鼻。

| 视口 | 车型 | 文件 | 核看 |
| --- | --- | --- | --- |
| 1440×900 | 全六款 | `final-<slug>-1440-{light,dark}.png` | 12/12 |
| 390×844 | JR 西日本 225 系、新干线 N700S | `final-<slug>-390-{light,dark}.png` | 4/4 |
| 浅色总览 | 全六款 | `fleet.png` | 已打开核看 |

## 4. Contract Requests

无。旧单测写区及专项 E2E 均已批复，没有新增依赖或修改契约。

## 5. Open-Source & Honesty Self-Check

模型几何与脚本为本项目原创，沿用 rolling-stock 的 AGPL-3.0-only。未提交密钥、原始照片、截图或第三方资产。包清单仅增加模型目录，未改图鉴事实、许可署名或票据逻辑。

## 6. Resume Instructions

交总控按 `integration/phase-3.5` 集成，未合并、未推送。窄屏使用桌面模拟，未测移动真机、线上网络或六款逐车冷加载计时。实拍聚焦模型区域，未重验外链照片。范围为主力六系代表性先头车，不含内饰、整列编组或其他车系。Morii 已审阅京阪试点，六系扩展待总控验收。
