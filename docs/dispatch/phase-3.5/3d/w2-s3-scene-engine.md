# P3.5-3D-W2-S3 · WebGL2 列车场景引擎、四时段光照与流式调度

| 正式单号 | 波次 | 执行模型 | 工作树 / 分支 | 放行前提 |
|---|---|---|---|---|
| `P3.5-3D-W2-S3` | Wave 2（核心渲染引擎） | **Gemini 4 Neon** | `E:\Workteree\SENKIRO\p35-3d-scene-engine` / `feat/p35-3d-scene-engine` | **终版已合入 `b847d45`（候选 `091038f`，Wave 2 全波收官）** |

**来由**　[技术预研](technical-research.md) §3.1、§3.3.7、§4、§6、§10.2–§10.3 规划了一套独立懒加载的 Three.js `0.187.0` WebGL2 列车场景运行时。它必须将流式解码放在独立 Worker（绝不与关西 Route Worker 竞争）、实现四时段真实日轨与蓝调光比、支撑「前望 + 固定侧窗简化客舱 + 站台侧」三机位无缝切换、并在丢上下文/缺扩展/退场时完整释放全部 GPU 资源。

**要做的事（M1 / M2 / M3 原子里程碑）**
- **M1 · 独立流式调度器、解码 Worker 与 GPU 生命周期管理**
  1. 新建 `packages/rail-3d-scene`（仅在懒加载路径引入 `three@0.187.0`，对外暴露薄控制接口）：
     - 实现前向视锥 + 速度×预取秒数 + 制动区预取调度器（含后方滞回卸载与请求世代号过期丢弃）；
     - 独立 Web Worker 解码分块几何与 Draco 车模，使用 Transferable ArrayBuffer 转交主线程分帧上传；
     - 完整回收器：退出或 `dispose()` 时取消全部在途任务，彻底释放纹理、几何、材质、RenderTarget、TimerQuery 与 DOM 事件，支撑 10 次进出显存回落平稳无泄漏；
     - WebGL2 能力检测（缺 BPTC/RGTC 自动走低分通用贴图）、`webglcontextlost` / `webglcontextrestored` 优雅退回事件上报。
- **M2 · 四时段线性光照、天空/IBL、阴影与入棚曝光过渡**
  1. 实现按经纬度、日期与 JST 计算真实太阳方位/高度的天文日轨模块，内置四时段预设验证点（`2026-10-15` 新宿：正午 / 落日 `+2°` / 蓝调 `-5°` / 夜景 `-15°`），分档更新 PMREM 环境反射，严防天空太阳方向与主光阴影相反。
  2. 实现聚焦列车与站台近区的定向光近阴影（太阳变化超阈值才刷新静态部分，先解决车体漂浮）、高度编码街灯照地图（压制高架上下层串光）、进雨棚与下穿大ガード时的平滑曝光补偿（固定上下限，确保站名牌与车窗外地标清晰不过曝），以及三档画质切换（`compat` 兼容档 / `default` 默认档 / `high` 高档）。
- **M3 · E235 编组渲染、三机位状态机与确定性回归注入接口**
  1. 装配 `W1-S3`（E235 精模与单窗段客舱）+ `W2-S1`（程序化铁路/站场）+ `W2-S2`（程序化街区/着色器）：车外机位不加载客舱，仅在切换至「固定侧窗机位」时挂载单窗段简化客舱并正确处理窗玻璃透明排序；车门开合严格受 `@senkiro/rail-3d-core` `doorSyncAllowed` 闸控，绝不无依据同步开门。
  2. 实现平滑机位控制：**固定前望（Forward）**、**固定侧窗简化客舱（Side Window）**、**到站站台侧观察（Platform Side）** 与 **高空总览检查位（K0）**；切换机位绝不重启列车时钟或重抽随机种子；不做自由飞行或驾驶操作。
  3. 暴露纯只读/测试专用确定性注入钩子（锁定脚本时刻 `t`、太阳时段、随机种子、相机预设与分辨率，返回 draw calls / triangles / CPU backing bytes / GPU timer query 分位统计），直接供 `W3-S2` 执行 K0–K5 四时段回归。

**ownedPaths**
- `packages/rail-3d-scene/**`（不含 `scripts/profile-3d.mjs` 与 `scripts/shots-3d.mjs`，留给 `W3-S2`）
- 报告：`docs/dispatch/reports/p35-3d-scene-engine.md`

严禁修改 `apps/web/src/workers/route.worker.ts` 或 `@senkiro/station-3d`。

**验收**
- 根目录 `pnpm check`、`pnpm --filter @senkiro/rail-3d-scene test`、`pnpm build` 退出 0。
- 单测覆盖：请求世代丢弃、10 次 mount/dispose 资源清零计数、四时段太阳高度/方位数值核对、切机位时钟连续性、缺失 WebGL2/资源 404 降级回退。

## Wave 0 + W1-S1 / W1-S3 裁定细项（总控 2026-12-13 冻结）

1. **两段式并行推进**：本轮（第一段）基于已合入的 `@senkiro/rail-3d-core`（`176b280`）与 `@senkiro/rail-3d-assets` E235 套件（`953d62c`），完整落地 **M1**（独立解码 Worker + 前向视锥/速度/制动区流送调度 + 请求世代号丢弃 + 10 次 mount/dispose 零泄漏 GPU 回收 + WebGL2 能力检测/上下文丢失优雅回退）、**M2**（`2026-10-15` 新宿四时段天文日轨、AgX 线性 PBR、PMREM IBL、近阴影、高度编码街灯照地防串光、入棚曝光钳位 `[0.88, 1.38]`、三档画质）以及 **M3 核心**（E235 11 节实车装配 + 单窗段客舱按需加载 + 三机位与 `K0` 状态机 + 确定性测试注入钩子 + 面向 `W2-S1`/`W2-S2` 的可插拔程序化铁路/街区装配接口与灰模占位夹具）；`W2-S1`/`W2-S2` 合入后再无缝接实景模块完成终装。
2. **严守 E235 R1 资产装配契约（`packages/rail-3d-assets/src/manifests/e235.ts`）**：
   - 单车原点在车钩中点轨顶（`+X` 前、`+Y` 上、`+Z` 右），内环 11→1 编组，1 号车绕 Y 轴旋转 `π` 且门侧跟随换向；
   - 10 号车须取中间车 `scenes[1]` 的 `side_car10` 替换默认 `side_standard`，且 LOD0 两侧 D1 四扇门闭合位各减 `0.69 m`；按 `e235Formation` 控制 3/6/9 号车 `pantograph_main`、6 号车 `pantograph_reserve` 与首尾头尾灯；
   - 车门平移严格按 `父坐标 position.x + extras.slideX * openRatio` 且默认受 `doorSyncAllowed === false`（`D3D-1`）闸控；
   - 切入 `side_window` 时按需挂载单份 `e235-cabin-bay.glb`，隐藏宿主 `mat_e235_glass_ext`，对 `cabin_glass_inner_L/R`（`mat_cabin_glass_inner`, `opacity: 0.14`）设置 `depthWrite: false`、`depthTest: true`、`renderOrder: 10`，提供左右窗单键切换（默认左窗/新宿 14 番线站台侧）；
   - WebGL2 侧对重复材质与部件做好合批/实例化，使全通道默认档满足 `draw calls ≤ 400`、`可见三角形 ≤ 100 万`。
3. **锁文件与依赖规约**：新建 `packages/rail-3d-scene/package.json` 复用锁文件既有依赖版本（`three@0.187.0`、`@senkiro/contracts`、`@senkiro/rail-3d-core`、`@senkiro/rail-3d-assets`），不新增外部 npm 包、**不要改动根 `pnpm-lock.yaml`**（由主控在集成合入时统一刷新并复跑冻结安装）。

## 独立窗口启动词（总控定稿 · 2026-12-13 第一段并行放行）

```text
你负责 SENKIRO Phase 3.5 3D 并行线核心引擎任务 P3.5-3D-W2-S3「WebGL2 列车场景引擎、四时段光照与流式调度」，执行模型 Gemini 4 Neon。在 E:\Workteree\SENKIRO\p35-3d-scene-engine 打开独立窗口，分支 feat/p35-3d-scene-engine。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5-3d" worktree add "E:\Workteree\SENKIRO\p35-3d-scene-engine" feat/p35-3d-scene-engine 自行挂出。严禁在 E:\SENKIRO（main 检出）或 E:\SENKIRO\worktrees\integration-phase-3.5（功能线集成树）中写入，也不得修改 apps/web/src/workers/route.worker.ts 或 @senkiro/station-3d。本线集成目标为 integration/phase-3.5-3d。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w2-s3-scene-engine.md 全文（含「Wave 0 + W1-S1 / W1-S3 裁定细项」）、README.md、technical-research.md（§3.1、§3.3.7、§4、§6、§10.2–§10.3）、docs/3d-research/visual-lighting-camera-spec.md、packages/rail-3d-core/src/index.ts、packages/rail-3d-assets/src/manifests/e235.ts 与 docs/dispatch/HANDOFF_PROTOCOL.md。
按 M1/M2/M3（第一段：消费真实 @senkiro/rail-3d-core 与 E235 精模，为尚未合入的 W2-S1/W2-S2 铁路与街区模块预留清晰适配器与灰模夹具）推进，只改 ownedPaths 内文件；生产后端锁定 Three 0.187.0 WebGL2（复用锁文件既有依赖，不改根 pnpm-lock.yaml），解码 Worker 彻底独立于 Route Worker，绝不做自由飞行或驾驶操作，门联动严守 doorSyncAllowed 闸控，切客舱时隐藏 mat_e235_glass_ext 并对 cabin_glass_inner_* 设 depthWrite: false / renderOrder: 10，曝光钳位 [0.88, 1.38]。每完成一里程碑跑本包单测并在绿灯下 commit。
署名：每笔提交正文后空一行，只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>，不加其他执行者的行；每次提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后跑根目录 pnpm check、pnpm --filter @senkiro/rail-3d-scene test 与 pnpm build，提交 docs/dispatch/reports/p35-3d-scene-engine.md，标题及回执标注 P3.5-3D-W2-S3，回交 READY_FOR_MERGE（或第一段检查点）、完整 HEAD、命令及退出码。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 第一段验收与合入记录（总控 2026-12-13）

- **合入提交**：`8a167efcf773efdfd832d58727f6386a2f161c6d`（纯 `--no-ff`，零多余 trailer），第一段候选 `HEAD`：`40e09a51f31291e04e44d508d799db5653410ab3`，基线 `a445b72511a1dbaaeec1f38354e28e4265fe6a42`。
- **合规核验**：全部 4 笔提交（M1 `4697cb2` / M2 `44917bd` / M3 `6f9109a` / Report `40e09a5`）均仅含 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`；26 个新增文件 100% 落于 `ownedPaths`，未改动根 `pnpm-lock.yaml`、`apps/web/src/workers/route.worker.ts` 或 `@senkiro/station-3d`，零新增外部 npm 依赖。
- **集成线独立复跑**：主控刷新根 `pnpm-lock.yaml`（20 workspace projects，0 downloads）后实测 `pnpm install --frozen-lockfile --ignore-scripts`（0）、`pnpm check`（19/19，0）、`pnpm --filter @senkiro/rail-3d-scene test`（3 文件 14/14，0）、`pnpm --filter @senkiro/rail-3d-core test`（24/24，0）、`pnpm --filter @senkiro/rail-3d-assets test`（9/9，0）、`pnpm build`（19/19，0，`@senkiro/web` 入口 `191.05 KiB gzip` < 200 KiB）。
- **第二段终装前提**：保留原工作树 `E:\Workteree\SENKIRO\p35-3d-scene-engine` 待命；待 `W2-S1` 与 `W2-S2` 全部合入 `integration/phase-3.5-3d` 后，再下发第二段续做词把实景铁路/街区适配器接入默认装配并补齐联调单测，完成本单闭环。

---

## 第二段终装放行（总控 2026-12-14，`W2-S1` + `W2-S2` 已合入）

`W2-S1`（`68a2d27`，含 `createProceduralRailWorldAdapter` 与 `buildProceduralRailCorridorAssembly`）与 `W2-S2`（`76ec67e`，含 `createSharedCityMaterialLibrary`、`buildProceduralCityChunk`、`buildCorridorCityWorkingSet` 与线性 PBR 着色器四时段 uniform 绑定）均已合入 `integration/phase-3.5-3d`。现放行 **`P3.5-3D-W2-S3` 第二段终装**（与 `W1-S4 R1` 写区 100% 互斥并行）：

1. **接入实景适配器取代灰模默认占位**：
   - 在原工作树 `E:\Workteree\SENKIRO\p35-3d-scene-engine`（`feat/p35-3d-scene-engine`）先 `git merge integration/phase-3.5-3d`（纯合并提交不加共同作者行）同步 `W2-S1`/`W2-S2` 与 `@senkiro/data-tokyo-3d`；
   - 可在 `packages/rail-3d-scene/package.json` 补充 `"@senkiro/data-tokyo-3d": "workspace:*"`（零外部 npm 下载，并保持不修改根 `pnpm-lock.yaml` 或仅干净重锁）；
   - 将 `@senkiro/rail-3d-assets` 的 `createProceduralRailWorldAdapter()` 与基于 `SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK` + `buildProceduralCityChunk` / `createSharedCityMaterialLibrary` 的实景 `ProceduralCityAdapter` 接入 `packages/rail-3d-scene` 默认实景构造路径（`sourceKind: 'procedural_real'`，保留灰模作为测试/显式回退选项）；
   - 将 `W2-S1` 导出的 20 个站台/桥下灯斑光源与 `W2-S2` 导出的 `StreetLampLightRecord[]` 接入 `HeightEncodedLamplightMap`，将 `SceneLightingRig` 四时段太阳高度角与灯斑图 uniform 双向联动至 `W2-S2` 的 `mat_city_*` 着色器；
   - 支持按需异步加载真实 `W1-S3` E235 6 件 GLB 与 `W1-S4` 走廊站场/桥构 GLB（通过 `corridorHeroAssets` 清单动态解析，后续 `W1-S4 R1` 更新高精 GLB 后零代码改动自动生效），同时保持 Node 单测环境下零网络、确定性离线可测。
2. **联调预算与单测闭环**：
   - 新增第二段实景联调单测，实测新大久保→新宿实景总装（铁路 + 站台 + 28 块程序街区 + E235 编组）全通道 Draw Calls `≤ 400`、可见三角形 `≤ 1,000,000`、四时段 `uWindowEmissive`/`uLampGroundGain`/高度编码照地联动正确、10× `mount()`/`dispose()` 含实景资产后 GPU 资源计数精确归零、以及缺资产 404/无 WebGL2 优雅降级不崩。
   - 严禁触碰 `packages/rail-3d-assets/**`（归 `W1-S4 R1`）、`apps/web/src/workers/route.worker.ts` 或 `@senkiro/station-3d`。

### 原窗口续做启动词（第二段实景总装 · 总控定稿 2026-12-14）

```text
P3.5-3D-W2-S3 第一段（8a167ef）验收通过，且上游 W2-S1（程序化铁路/站场，68a2d27）与 W2-S2（程序化东京街区与着色器，76ec67e）均已合入 integration/phase-3.5-3d。现在放行【P3.5-3D-W2-S3 第二段终装】（执行模型 Gemini 4 Neon），在原工作树 E:\Workteree\SENKIRO\p35-3d-scene-engine（分支 feat/p35-3d-scene-engine）继续完成实景总装：
1. 先核对工作树干净，执行 git merge integration/phase-3.5-3d（纯合并提交不加共同作者行）并 pnpm install --frozen-lockfile --ignore-scripts；如需在 packages/rail-3d-scene/package.json 补充 "@senkiro/data-tokyo-3d": "workspace:*"，仅新增该工作区依赖（零外部 npm 下载，本地可用 pnpm install --no-lockfile --prefer-offline 链接，不改根 pnpm-lock.yaml）。严禁触碰 packages/rail-3d-assets/**、apps/web/src/workers/route.worker.ts、@senkiro/station-3d、E:\SENKIRO 或 E:\SENKIRO\worktrees\integration-phase-3.5。
2. 详读集成树 E:\SENKIRO\worktrees\integration-phase-3.5-3d 下 docs/dispatch/phase-3.5/3d/w2-s3-scene-engine.md 末节「第二段终装放行」，以及 packages/rail-3d-assets/src/index.ts（含 rail / station / city / shaders / corridorHeroAssets）与 packages/data-tokyo-3d/src/index.ts。
3. 完成实景总装：
   - 接入 W2-S1 createProceduralRailWorldAdapter() 与基于 W2-S2 buildProceduralCityChunk + SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK 的实景 ProceduralCityAdapter，作为默认实景通道（sourceKind: 'procedural_real'，保留灰模作回退/测试夹具）；
   - 将 W2-S1（20 个站台/桥下光源）与 W2-S2（StreetLampLightRecord[]）合流输入 HeightEncodedLamplightMap，并把 SceneLightingRig 的四时段太阳高度/天空/灯斑图 uniform 实时同步到 W2-S2 材质库；
   - 按 corridorHeroAssets 与 e235Assets 清单对接 GLB 懒加载与实例装配（保持动态读清单，兼容 W1-S4 R1 升级后的高精 GLB）。
4. 补齐实景联调单测：核验全走廊实景总装 Draw Calls ≤ 400、三角形 ≤ 1,000,000、四时段光照与防串光联动、10× mount/dispose 含实景资源全清零、以及 404/无 WebGL2 优雅降级。跑通根目录 pnpm check、pnpm --filter @senkiro/rail-3d-scene test 与 pnpm build。
署名：你的新提交正文后空一行只加 Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>（纯 merge integration/phase-3.5-3d 提交不加共同作者行）；每次提交后用 git log -1 --format=%(trailers) 核对。完成后更新 docs/dispatch/reports/p35-3d-scene-engine.md 为终版 READY_FOR_MERGE，回交完整 HEAD、命令退出码与实景总装 Draw Calls / 三角形 / 资源回收实测表。合并和推送由主控 P3.5-3D-Coord 负责。
```

## 终版验收与合入记录（总控 2026-12-14）

- **合入提交**：`b847d45284a147ef6941b9ade58f64ac000e7e76`（纯 `--no-ff`，零多余 trailer），终版候选 `HEAD`：`091038f83a19e3d1f77923bcf5d9fe2551c7afa5`（含主控复跑退回后补齐的 20 s 10× 实景压测超时上限，零循环或断言削弱）。
- **合规核验**：全部新提交均仅含 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`；11 个改动文件 100% 落于 `ownedPaths` 内，`packages/rail-3d-assets/**`、`route.worker.ts`、`@senkiro/station-3d` 零改动，零新增外部 npm 依赖。
- **实景总装指标**：默认实景 `sourceKind: 'procedural_real'` 接入 `W2-S1` 铁路/双站台 + `W2-S2` 28 块街区 + E235 逐车距离 LOD + 141 个合流高度编码灯斑光源 + 动态清单 GLB 懒加载（兼容 `W1-S4 R1`）；四机位全通道 Draw Calls `192–306`（≤ 400）、可见三角形 `210,805–214,353`（≤ 1,000,000）、曝光 `[1.120, 1.188] ⊂ [0.88, 1.38]`、10× 实景 `mount()`/`dispose()` 后 7 项 GPU 资源计数全部精确归 `0`。
- **集成线独立复跑**：主控刷新根 `pnpm-lock.yaml`（20 workspace projects，0 downloads）后实测 `pnpm install --frozen-lockfile --ignore-scripts`（0）、`pnpm check`（19/19，0）、`pnpm --filter @senkiro/rail-3d-scene test`（4 文件 18/18，0）、`pnpm --filter @senkiro/rail-3d-assets test`（4 文件 51/51，0）、`pnpm build`（19/19，0，`@senkiro/web` 入口 `191.05 KiB gzip` < 200 KiB）。至此 **Wave 2（3/3）全波收官**，下游 `P3.5-3D-W3-S1` 随即建树放行（与 `W1-S4 R1` 写区互斥并行）；`W3-S2` 待 `W1-S4 R1` 与 `W3-S1` 均合入后放行以确保 K0–K5 实拍覆盖最终高精站台。
- **R1 实拍反馈定点修复（`692cb31`，候选 `725f168`，2026-12-14）**：`FORWARD_CAMERA_LOCAL_X` 前移至 `10.22 m` 彻底消除车头自遮挡；`rail_hero_instanced_portal` 替换为中空门型拱架且真 GLB 挂载后自动隐藏代理；新增 4 盏零阴影站台雨棚冷白补光（`#EBF3FF`，`night 72 / blue_hour 42 / sunset 14 / noon 0`，严守 `[0.88, 1.38]` 曝光钳位）；场景单测 20/20 + `bundle.spec.ts` 8/8 全过。
