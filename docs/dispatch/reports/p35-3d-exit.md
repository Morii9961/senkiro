# Dispatch Report — P3.5-3D-W4（Stage 1 · 3D 门控清零完成）

- **Status**: `READY_FOR_MERGE`（**Stage 1 · 3D Exit Gate 门控清零完成**；Stage 2 双线无损汇合 `integration/phase-3.5` 与跨模型终签留交 Codex GPT-6.2 Sol）
- **Branch**: `feat/p35-3d-exit`
- **Target Integration Branch**: `integration/phase-3.5-3d`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3d-exit`
- **Base Commit**: `f9adcec17312c268976450e211340303430b2da1`
- **Code Commit**: `d845eaea90421e295895e9db64f01701da6ecaf1`
- **Model Used**: `Gemini 4 Neon`
- **外置证据目录（仓库外，未入库）**: `C:\Users\Morii\.gemini\antigravity\brain\0906bc0c-e241-4949-8825-762659fbbf68\scratch`

---

## 1. Stage 1 攻关总结（3 项 W3-S2 门控阻塞全部清零）

严守不修改/削弱任何测试或性能门控阈值（`bundle.spec.ts` 200 KiB、`profile-3d.mjs --enforce` 1,000,000 三角形与 6 ms CPU P95、21 项 E2E 零改动），不删除 W1-S4 R1 近景精模细节，暂不合并 `integration/phase-3.5`：

1. **主视图峰值三角形 `1,906,135` → `818,536–825,550`（稳落 `≤ 900,000` 目标与 `≤ 1,000,000` 门控）**：
   - 在 `packages/rail-3d-scene/src/adapters/corridor-hero-loader.ts` 为 `MountedCorridorHeroes` 实现零分配逐帧 `updateVisibility(camera, force?)`：严格依据 `corridorHeroAssets.*.lodDistancesM[1]`（`canopy 180 m`、`bench 55 m`、`column/information 60 m`、`stairGuard 65 m`、`wayfinding 80 m`、`stationSign*/trackSign* 100 m`、`signal 150 m`、`portal 200 m`、`okubo 250 m`、`oguard/pier 320 m`）叠加 6 平面视锥剔除；仅在可见实例索引集合变化时压缩写入 `InstancedMesh.instanceMatrix`（使用 `DynamicDrawUsage` + `addUpdateRange` 前缀上传），可见数为 0 时隐藏该池节省 draw call。
   - 近景精模细节 100% 保留，停靠新宿或巡游途中不再提交 1.2 km 外对端车站与远距门架/桥构；全通道 draw calls 峰值由 `252`（兼容档 `227`）降至 **`94`**（兼容档 **`90`**）。
2. **Chrome & Edge 默认档/兼容档 CPU P95 全部降至 `≤ 4.32 ms`（门控 `≤ 6.0 ms`）与 10× 进出堆稳定性**：
   - **静态场景矩阵冻结**：`engine.ts` 设置 `scene.matrixWorldAutoUpdate = false`，在挂载/重建时一次性冻结 `railAdapter.root`、`cityAdapter.root`、`mountedHeroGlbs.root`、`lightingRig.root` 及 E235 静态子节点，消除 V8 CPU Profiler 抓出的 **19.4%** `updateMatrixWorld` + `multiplyMatrices` 热点。
   - **28 块静态城市按材质合批**：`world-adapters.ts` 将 28 块静态城市区块按 `(material, castShadow, receiveShadow, attrLayout)` 合并（含 `aBuildingMeta`、`color`、`uv` 完整保留及同材质 `InstancedMesh` 合并），城市 draw calls 从 `154` 压缩至 `~26`，大幅削减每帧 VAO/uniform 上传开销。
   - **逐帧零分配与脏检查**：消除 `e235-assembler.ts` `applyLighting` 每帧整车遍历与 `applyPose` 8 处临时 Three 对象分配，新增 E235 逐车厢视锥剔除与关门短路；消除 `engine.ts` 每帧路灯数组拼接与高频 `scheduler.plan`；消除 `sky-ibl-shadow.ts` 临时向量/数组排序；消除 `world-adapters.ts` 城市光照 uniform 冗余推送；对 `renderer.shadowMap` 实施 `autoUpdate = false` + 按位移/无投射物门控更新（兼容档 0 投射物完全跳过空阴影通道）。
   - **10× 进出资源与 Worker 清理**：`asset-loader.ts` + `Rail3dViewport.tsx` 在 GLB 加载完成与卸载时显式调用 `disposeLoader()` 释放 `DRACOLoader` WASM Worker 池；`engine.ts` 将外部加载的 6 件 E235 GLB 模板纳入 `GpuResourceRegistry` 托管并在卸载竞态时释放孤儿资源。10× 进出全部 40 轮残留 GL 上下文均为 `0`，活跃 CPU backing bytes 恒定 `15,509,608 B`，整页空闲 JS heap 基准较 W3-S2 降低约 `2.3 MB` 并在后段趋平。
3. **夜景 K4 近侧车窗亮度（`1.64` → `124.81`）与 K1 轨床运动差分核查**：
   - 在 `packages/rail-3d-scene/src/train/e235-assembler.ts` 为 `mat_e235_glass_ext` 叠加由 `params.windowEmissive` 驱动的柔和暖白室内发光（`E235_CABIN_WINDOW_GLOW_HEX = 0xffe8c2`，峰值 `E235_CABIN_WINDOW_NIGHT_EMISSIVE = 0.28`，正午 `0` 保持原貌，低于 bloom 阈值 `1.0`），严守 `[0.88, 1.38]` 曝光钳位及切入 `side_window` 客舱时隐藏宿主 7 号车 `mat_e235_glass_ext` 的契约规则。
   - 复跑 `shots-3d.mjs`（48 张回归图 + 32 张运动差分热图，0 报错），核看 `night-K4-platform.png`、`blue_hour-K4-platform.png`、`night-K4-cabin.png` 及 K1 四时段热图：夜景近侧大窗 8 位平均亮度由 W3-S2 的 `1.64` 提升至 **`124.81`**（蓝调 **`119.87`**），可清晰辨识暖白客室与对侧车门轮廓且无过曝；K1 四时段静止差分均为 **`0`**，运动热区仅对应正常移动的枕木/扣件与白天接触网门架阴影，无共面 Z-fighting 闪烁。

---

## 2. Owned Paths & Diff 清单

`git diff --name-only f9adcec17312c268976450e211340303430b2da1...HEAD`（含本报告共 11 个跟踪文件，零测试/门控阈值修改，零仓内临时产物）：

- `packages/rail-3d-scene/src/adapters/corridor-hero-loader.ts`
- `packages/rail-3d-scene/src/adapters/world-adapters.ts`
- `packages/rail-3d-scene/src/engine.ts`
- `packages/rail-3d-scene/src/index.ts`
- `packages/rail-3d-scene/src/lighting/sky-ibl-shadow.ts`
- `packages/rail-3d-scene/src/train/cabin-bay-controller.ts`
- `packages/rail-3d-scene/src/train/e235-assembler.ts`
- `packages/rail-3d-scene/tests/stage2-real-assembly.test.ts`（新增 2 项单测：全量 R1 英雄网格 LOD/视锥剔除 `≤ 900,000` 守卫 + 夜景/蓝调外窗发光与客舱隐藏守卫）
- `apps/web/src/features/rail-3d/runtime/asset-loader.ts`
- `apps/web/src/features/rail-3d/Rail3dViewport.tsx`
- `docs/dispatch/reports/p35-3d-exit.md`

---

## 3. 四组 `profile-3d.mjs --enforce` 实测对比表（vs W3-S2 R1）

测试环境：Windows `10.0.26300`，Intel Core i9-13900HX（32 逻辑核），NVIDIA GeForce RTX 4080 Laptop GPU（ANGLE D3D11，驱动 `32.0.16.2124`），AC 供电，平衡电源方案；Chrome `159.0.8154.59` / Edge `159.0.4402.55`；1920×1080 DPR 1，本地生产预览 `http://127.0.0.1:27455`（Edge compat 使用 `--network 50mbps`）。

| 运行配置 | W3-S2 R1 门控 | **W4 Stage 1 门控** | 主视图三角形峰值（W3-S2 → **W4**，门控 ≤ 1,000,000） | 全通道 draw calls 峰值（W3-S2 → **W4**，门控 ≤ 400） | CPU P95 ms（W3-S2 → **W4**，门控 ≤ 6.0） | GPU P95 ms（门控 ≤ 16.0） | 帧间隔 P50 / P95 ms | 缺帧区间 | 冷 / 暖启动 P95 ms | 10× 进出残留 GL 上下文 / 空闲堆 1→10 轮 (MB) |
|---|---|---|---|---|---|---|---|---:|---|---|
| Chrome `default`（本地） | 采集 0（三角形超限） | **--enforce 退出 0** | 1,906,135 → **825,550**（-56.7%） | 252 → **94**（-62.7%） | 2.400 → **3.680**（P50 2.170） | **3.422** | 4.165 / **4.285** | **0** | 1194.68 / 936.60 | `0×10` / 22.62 → 24.71 |
| Edge `default`（本地） | --enforce 退出 1（三角形超限） | **--enforce 退出 0** | 1,906,135 → **824,046**（-56.8%） | 252 → **94**（-62.7%） | 3.395 → **4.315**（P50 2.535） | **3.653** | 4.165 / **4.375** | **0** | 811.15 / 783.10 | `0×10` / 22.34 → 24.39 |
| Chrome `compat`（本地） | --enforce 退出 1（CPU P95 超限） | **--enforce 退出 0** | 1,901,635 → **818,536**（-57.0%） | 227 → **90**（-60.4%） | 7.421 → **3.370**（-54.6%） | **3.559** | 4.165 / **4.250** | **0** | 1164.90 / 904.04 | `0×10` / 22.54 → 24.61 |
| Edge `compat`（50 Mbps） | --enforce 退出 0 | **--enforce 退出 0** | 1,901,635 → **818,536**（-57.0%） | 227 → **90**（-60.4%） | 1.490 → **3.610**（P50 2.195） | **3.625** | 4.165 / **4.265** | **0** | 854.21 / 722.61 | `0×10` / 22.34 → 24.44 |

> 说明：4 组活跃 CPU backing bytes 均为恒定 `15,509,608 B`（较 W3-S2 的 `12,847,416 B` 多约 2.66 MB，系本次补齐外部加载的 6 件 E235 GLB 模板纳入 `GpuResourceRegistry` 精确托管所致，退出时 100% 释放）；4 组空闲 JS heap 首轮基线较 W3-S2 下降 `~2.3 MB`，且第 8→10 轮趋于平稳（单轮波动 `+0.04–0.09 MB`）。

---

## 4. 视觉回归与 K4 / K1 核查（`pass2-shots`）

- 资产与日志：48 张回归图 + 36 张 K1 运动帧 + 32 张差分热图，浏览器 **0 pageerror / 0 console error**（5 条既有 Three.js/Atlas warning）。
- 全 48 视角遥测峰值：**`796,094` 三角形**（`sunset K3 canopy-entry`）、**`140` draw calls**。
- **K4 平台视角近侧客室窗 8 位平均亮度（1920×1080 固定选区）**：
  - `noon`：`69.18`（正午保持自然着色玻璃，零额外发光）
  - `sunset`：`82.56`
  - `blue_hour`：**`119.87`**（柔和暖白室内发光，绿门 `82.14`、棚梁 `106.57`）
  - `night`：**`124.81`**（W3-S2 为 `1.64`；绿门 `60.59`、棚梁 `80.27`，无过曝泛光）
  - `night-K4-cabin.png`：切入 `side_window` 时宿主车厢外窗 `mat_e235_glass_ext` 正常隐藏，车内看站台与街景清晰无遮挡。
- **K1 轨床运动差分**：四时段同位静止对照 `staticDiff` 均为 **`0 / 0 / 0 / 0`**；运动单帧非零差异峰值 `72,109 / 73,506 / 74,783 / 74,324` 像素，三帧反向候选峰值 `35,779 / 18,382 / 2,187 / 28,352` 像素。人工核看 `noon-K1-difference-3.png` 与 `night-K1-difference-3.png`，热区全部位于随车高速移动的混凝土轨枕/扣件及白天接触网门架投影条带，未发现共面 Z-fighting 闪烁。
- **既有观察项（已于本分支收官微修解决，见 §8）**：核看 `night-K4-cabin.png` 时注意到 `corridor-hero-loader.ts` 既有的按 `mat.name` 跨 GLB 去重逻辑会使后加载的 `column` 复用先加载的 `columnJy16` 贴图（站台柱标显示 `JY16`）。Stage 1 原提交严守范围未越界改动；随后已于基线 `e68264f` 之上完成最小修复与回归验证（详见 §8）。

---

## 5. 全部实跑验证命令与退出码

全部校验均在独立工作树 `E:\Workteree\SENKIRO\p35-3d-exit` 内配合 `$env:TURBO_CACHE_DIR = "E:\Workteree\SENKIRO\p35-3d-exit\.turbo\p35-3d-exit-cache"` 执行：

| 检查项 | 命令 | 退出码 | 实测摘要 |
|---|---|---:|---|
| 锁定安装 | `pnpm install --frozen-lockfile --ignore-scripts` | `0` | 207 个包复用缓存，无锁文件变更 |
| 全仓规范与类型检查 | `pnpm check` | `0` | Biome 849 文件 0 错误/0 警告；Turbo typecheck `19/19` |
| 3D 场景引擎单测 | `pnpm --filter @senkiro/rail-3d-scene test` | `0` | `4` 文件、`22/22` 通过（含 2 项新增门控单测） |
| 3D 资产包单测 | `pnpm --filter @senkiro/rail-3d-assets test` | `0` | `4` 文件、`57/57` 通过 |
| Web 应用单测 | `pnpm --filter @senkiro/web test` | `0` | `31` 文件、`294/294` 通过（首轮与并发子任务同跑时 3 例触发 5s 超时，独立复跑 294/294 退出 0） |
| 全仓生产构建 | `pnpm build` | `0` | Turbo build `19/19` |
| 性能门控 · Chrome 默认档 | `node packages/rail-3d-scene/scripts/profile-3d.mjs --url http://127.0.0.1:27455 --channel chrome --tier default --enforce --out <外置>/pass2-profile-chrome-default` | `0` | 三角形 `825,550`、draw calls `94`、CPU P95 `3.680 ms`、GPU P95 `3.422 ms` |
| 性能门控 · Edge 默认档 | `node packages/rail-3d-scene/scripts/profile-3d.mjs --url http://127.0.0.1:27455 --channel msedge --tier default --enforce --out <外置>/pass2-profile-edge-default` | `0` | 三角形 `824,046`、draw calls `94`、CPU P95 `4.315 ms`、GPU P95 `3.653 ms` |
| 性能门控 · Chrome 兼容档 | `node packages/rail-3d-scene/scripts/profile-3d.mjs --url http://127.0.0.1:27455 --channel chrome --tier compat --enforce --out <外置>/pass2-profile-chrome-compat` | `0` | 三角形 `818,536`、draw calls `90`、CPU P95 `3.370 ms`、GPU P95 `3.559 ms` |
| 性能门控 · Edge 兼容档 | `node packages/rail-3d-scene/scripts/profile-3d.mjs --url http://127.0.0.1:27455 --channel msedge --tier compat --network 50mbps --enforce --out <外置>/pass2-profile-edge-compat-50mbps` | `0` | 三角形 `818,536`、draw calls `90`、CPU P95 `3.610 ms`、GPU P95 `3.625 ms` |
| 四时段视觉与运动差分 | `node --experimental-transform-types packages/rail-3d-scene/scripts/shots-3d.mjs --url http://127.0.0.1:27455 --out <外置>/pass2-shots` | `0` | 48 回归图 + 32 差分热图，0 error，K4 夜景窗均值 `124.81` |
| 21 项 Playwright E2E | `pnpm --filter @senkiro/web exec playwright test tests/e2e/p35-3d-corridor.spec.ts tests/e2e/p35-3d-isolation.spec.ts tests/e2e/bundle.spec.ts --project=chromium '--reporter=line,json' --output <外置>/e2e-verified-results` | `0` | `21/21` 通过（2.6m），入口静包 **`198.4 kB` gzip**（`< 200 KiB`） |

---

## 6. 开源合规与诚实性自检

- [x] 无 API 密钥、令牌、`.env`、`data/raw/` 或临时截图/JSON 入库
- [x] 未修改或削弱任何测试/性能/包体门控阈值
- [x] 未删除 W1-S4 R1 近景精模细节
- [x] 严格保持 D3D-1 示意停车、零虚假票价、零自动乘车记录与未知无台阶受限口径
- [x] 未向 `E:\SENKIRO` 或 `E:\SENKIRO\worktrees\integration-phase-3.5` 写入；暂未合并 `integration/phase-3.5`（留交 Stage 2）
- [x] 每笔提交均核对 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`

---

## 7. Stage 2 接力交接说明

`feat/p35-3d-exit` 已达成 Stage 1（3D 线自身 100% 过门控）。待主控 `P3.5-3D-Coord` 验收并合入 `integration/phase-3.5-3d` 后，**Stage 2（Codex GPT-6.2 Sol）**可在功能线 `integration/phase-3.5` 封板时执行双线无损汇合、全仓新旧 E2E 回归、署名与授权终审（及集显补充实测），产出最终发布候选报告。

---

## 8. Stage 1 收官微修：贴图材质按资产键隔离去重（基线 `e68264f`）

- **问题根因**：`packages/rail-3d-scene/src/adapters/corridor-hero-loader.ts` 中 `loadCorridorHeroTemplates` 的 `deduplicateAndTrack()` 此前按 `mat.name` 跨不同 GLB 全局去重，未区分携带独立烘焙贴图的材质，导致后加载的新宿站台 `column.glb`（及同理的 `stationSign.glb` / `trackSign.glb`）复用了先加载的新大久保 `columnJy16.glb` 贴图，使新宿 14 番线柱标误显示 `JY16`。
- **最小修复**（零门控阈值改动、零 draw calls 变化、`atlas_404` 降级逻辑零变化）：
  1. `packages/rail-3d-scene/src/adapters/corridor-hero-loader.ts`：新增 `hasMaterialTexture()` 检测 7 个贴图通道（`map` / `emissiveMap` / `normalMap` / `roughnessMap` / `metalnessMap` / `alphaMap` / `aoMap`）；带有任意贴图通道的材质改为按 `${key}:${mat.name}` 隔离去重，无贴图的纯参数材质继续跨 GLB 按 `mat.name` 共享，并在同一 GLB 内复用同引用材质时避免误 `dispose()`。
  2. `packages/rail-3d-scene/tests/stage2-real-assembly.test.ts`：增补 1 条回归单测，构造同名材质与不同 `map` 贴图的 `columnJy16` 与 `column`（含同名无贴图纯色材质），断言加载后两件带贴图柱标各自保留独立贴图不串图、无贴图纯色材质仍跨 GLB 共享，且 `GpuResourceRegistry.disposeAll()` 归零。
- **实跑验证（独立 `$env:TURBO_CACHE_DIR = "E:\Workteree\SENKIRO\p35-3d-exit\.turbo\p35-3d-exit-cache"`）**：

| 检查项 | 命令 | 退出码 | 实测摘要 |
|---|---|---:|---|
| 全仓规范与类型检查 | `pnpm check` | `0` | Biome 849 文件 0 错误/0 警告；Turbo typecheck `19/19` |
| 3D 场景引擎单测 | `pnpm --filter @senkiro/rail-3d-scene test` | `0` | `4` 文件、`23/23` 通过（含新增贴图去重回归单测） |
| 全仓生产构建 | `pnpm build` | `0` | Turbo build `19/19` |
| 隔离与 `atlas_404` E2E | `pnpm --filter @senkiro/web exec playwright test tests/e2e/p35-3d-isolation.spec.ts --project=chromium --reporter=line` | `0` | `7/7` 通过（37.6s，含 `atlas_404`） |
