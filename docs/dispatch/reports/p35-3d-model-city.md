# Dispatch Report — P3.5-3D-W2-S2

- **Work Order**: `P3.5-3D-W2-S2`（程序化东京街区 3D 建模与材质着色器：立面、窗光、屋顶与植被）
- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3d-model-city`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3d-model-city`
- **Integration Target**: `integration/phase-3.5-3d`
- **Base Commit**: `1fc190cd720f0b9cb5674f404275a22e451a6ac0`
- **Milestone Commits**:
  - **M1**: `6c255ecc6f3ecb3c1af2b8919655152ba4c4ff46`（分用途程序化建筑、共三角面贴地地表、下穿切洞壳与净空避让实例化道具）
  - **M2**: `476f7ca544b3b94b6f6548c3c655fbe0fcc448b8`（WebGL2 线性 PBR 立面视差/稳定夜窗、屋顶航拍降级与高度编码照地地表着色器）
  - **M3**: `0ee38772e26cb2939671ae268a884156770fa396`（显存预算门控、精确 `byteLength` 统计、统一 256 m 装配器、包入口导出与全量四症状单测）
- **Model Used**: `Gemini 4 Neon`

---

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`（`packages/rail-3d-assets/src/city/**`、`packages/rail-3d-assets/src/shaders/**`、`packages/rail-3d-assets/src/index.ts` 仅追加 `city`/`shaders` 导出、`packages/rail-3d-assets/tests/procedural-city.test.ts`、`docs/dispatch/reports/p35-3d-model-city.md`）+ 裁定细项第 3 条白名单允许的 `packages/rail-3d-assets/package.json`（仅补充既有工作区依赖 `@senkiro/contracts` / `@senkiro/data-tokyo-3d` / `@senkiro/rail-3d-core` 与锁文件既有 `three@0.187.0` / `@types/three@0.187.0`）与根 `pnpm-lock.yaml`：`YES`
- 严禁触碰路径核验：`blender-src/**`、`assets/glb/**`、`src/manifests/**`、`src/rail/**`、`src/station/**`、`tests/e235-glb.test.ts`、根 `package.json` 及 `E:\SENKIRO` / `E:\SENKIRO\worktrees\integration-phase-3.5` 均 **0 改动**。
- `git diff --name-only 1fc190cd720f0b9cb5674f404275a22e451a6ac0...HEAD` 完整文件清单：
  - `docs/dispatch/reports/p35-3d-model-city.md`
  - `packages/rail-3d-assets/package.json`
  - `packages/rail-3d-assets/src/city/budget.ts`
  - `packages/rail-3d-assets/src/city/building-builder.ts`
  - `packages/rail-3d-assets/src/city/chunk-assembler.ts`
  - `packages/rail-3d-assets/src/city/index.ts`
  - `packages/rail-3d-assets/src/city/procedural-textures.ts`
  - `packages/rail-3d-assets/src/city/props-builder.ts`
  - `packages/rail-3d-assets/src/city/seed.ts`
  - `packages/rail-3d-assets/src/city/surface-builder.ts`
  - `packages/rail-3d-assets/src/city/types.ts`
  - `packages/rail-3d-assets/src/index.ts`
  - `packages/rail-3d-assets/src/shaders/city-facade-shader.ts`
  - `packages/rail-3d-assets/src/shaders/city-roof-shader.ts`
  - `packages/rail-3d-assets/src/shaders/city-surface-shader.ts`
  - `packages/rail-3d-assets/src/shaders/glsl-validation.ts`
  - `packages/rail-3d-assets/src/shaders/index.ts`
  - `packages/rail-3d-assets/src/shaders/lighting-uniforms.ts`
  - `packages/rail-3d-assets/tests/procedural-city.test.ts`
  - `pnpm-lock.yaml`

---

## 2. Milestones Completed

- [x] **M1（`6c255ec`）· 分用途程序化建筑 3D 建模器、共三角面贴地地表与净空避让实例化道具**
  - 按 `QuantizedBuildingChunkRecord` 用途、层高与 `@senkiro/rail-3d-core` 空间坐标分为 5 类东京街区模板：`okubo_mixed`（大久保商住混建，3.0 m 层高 + LOD0 水平阳台）、`kabukicho_commercial`（歌舞伎町/站东商业楼，3.6 m 层高 + 雨庇与无商标竖向招牌槽位）、`nishi_shinjuku_skyscraper`（西新宿超高层，4.2 m 层高 + 水平铝板肋 + 屋顶停机坪/冷却塔）、`station_complex`（站场商住综合体，4.0 m 层高）与 `urban_bridge`（大ガード/甲州街道桥构，无住宅窗）。
  - 实现 LOD0（近走廊含阳台/雨庇/女儿墙/屋顶设备间与水箱）、LOD1（中景主体 + 女儿墙 + 主机房）、LOD2（远景天际线簇）三级几何退级，并直接消费 `skirtTriangles` 朝外修正防坡面浮空。
  - 直接消费 `W1-S2` 共三角面贴地 `QuantizedSurfaceTriangle`，按 7 类 `SurfaceClass` 1:1 互斥分桶（零双层共面叠加），生成跨 256 m 块连续世界米制 UV；同步将 `CutoutShellBoundary`（第一大久保 / 新宿大ガード下穿口）转入 tile-local 生成下沉挡墙与底板。
  - 实现无外链、无 DOM 依赖的 `THREE.DataTexture` 程序 PBR 纹理库（严格分离 `SRGBColorSpace` 底色图与 `NoColorSpace` 粗糙度/法线图），所有地表像素线性亮度严格 `≤ 0.82`。
  - 树木消费 `chunk.trees` 并叠加 `RailClearanceGuard`（3.5 m 轨床净空 + 水域/切洞/建筑足迹避让），行道灯杆与铁路边界围栏全部走 `InstancedMesh` 且经全量 28 块零侵入校验；同步导出 `StreetLampLightRecord[]` 供 `W2-S3` 高度编码灯斑图渲染。

- [x] **M2（`476f7ca`）· 立面窗格视差、稳定夜窗发光、屋顶混合与高度编码照地着色器**
  - 全部着色器基于 `Three 0.187.0` 线性 PBR `MeshStandardMaterial` + `onBeforeCompile`，严禁片元手写 `pow(c, 2.2)` 与提前 sRGB 编码；全部材质槽严格以 `mat_city_*` 命名（共 22 个规范槽位）。
  - 立面着色器实现米制模数网格（`floorHeightM × bayWidthM` 防拉伸）、单层房间深度视差（Interior Mapping）、确定性窗帘/百叶与玻璃粗糙度掩膜、菲涅耳天空反射，以及由太阳高度角 `uWindowEmissive` 与不可变建筑/楼层/开间种子驱动的分批夜窗点亮系统（切镜绝不重抽）。
  - 屋顶着色器支持授权航拍贴图按距离平滑混合（默认档 `600 m` / 高档 `900 m`），在缺图、`null`、404 加载失败或 `compat` 档下零报错无缝回退程序防水卷材 + 女儿墙边缘 AO 材质。
  - 地表与立面共享高度编码街灯照地采样函数（`mask = 1 - smoothstep(1.5 m, 3.5 m, |y_frag - y_lamp|)`），确保大ガード桥下青梅街道（`31.5 m TP`）与上方山手线桥面（`37.7 m TP`，`Δy = 6.2 m`）零上下层串光；并加入远距高频纹理衰减抑制摩尔纹。

- [x] **M3（`0ee3877`）· 显存预算门控、统一装配布块与四症状对照单测**
  - 实现基于唯一 backing `ArrayBuffer` 去重的 `computeGeometryByteLength`、`computeInstancedMeshByteLength`、`computeTextureByteLength`（含 mipmap `× 4/3`）及 900 m 工作集（39 块）预算汇总器。
  - 实现按距离、屏占比与画质档位驱动的 `selectCityChunkLodAndTexturePolicy`（含 `1.3×` 退档滞回）。
  - 提供 `createSharedCityMaterialLibrary`、`buildProceduralCityChunk` 与 `buildCorridorCityWorkingSet` 统一装配入口供 `W2-S3` / `W3-S2` 直接消费，并在 `packages/rail-3d-assets/src/index.ts` 追加 `city` 与 `shaders` 导出。
  - 在 `packages/rail-3d-assets/tests/procedural-city.test.ts` 完成 14 项单测，覆盖着色器源码合法性、稳定种子确定性、无 NaN/越界 UV、净空避让零侵入、缺图/404/`compat` 降级、900 m 显存门控与旧 Lab A 四症状回归守卫。

---

## 3. 单块 256 m 实测统计（面数 / 实例化 Draw Call / 显存 `byteLength`）

以下数据来自对 `@senkiro/data-tokyo-3d` 全部 **28 块 `256 m × 256 m` 新大久保→新宿实编译走廊分块**（`SHIN_OKUBO_SHINJUKU_CORRIDOR_PACK`）运行 `buildCorridorCityWorkingSet` 的真实测量：

### 3.1 三档画质工作集汇总与 900 m（39 块）外推预算

| 指标 | `compat`（LOD1 · 64²） | `default`（LOD0 · 128²） | `high`（LOD0 · 256²） | 技术预研 §3.4 / §10.3 上限 |
|---|---:|---:|---:|---|
| 实测 28 块平均三角面数 / 块 | **370** | **507** | **507** | 主视图总计 `≤ 1,000,000` |
| 实测单块峰值三角面数 | **1,082** | **1,531** | **1,531** | — |
| 实测 28 块平均 Draw Call / 块 | **5.46** | **5.89** | **5.89** | 默认全通道 `≤ 400` |
| 实测单块峰值 Draw Call | **15** | **17** | **17** | 含地表+切洞+建筑+实例化道具 |
| 实测单块平均几何+实例 `byteLength` | **27,570 B** (26.9 KiB) | **39,543 B** (38.6 KiB) | **39,543 B** (38.6 KiB) | — |
| 实测单块峰值几何+实例 `byteLength` | **98,488 B** (96.2 KiB) | **124,260 B** (121.3 KiB) | **124,260 B** (121.3 KiB) | — |
| 共享程序 PBR 纹理库 GPU 估算（24 张含 mip） | **524,304 B** (0.50 MiB) | **2,097,168 B** (2.00 MiB) | **8,388,624 B** (8.00 MiB) | GPU 纹理 `≤ 256 MiB` |
| 28 块实测 CPU 活跃缓冲总计 | **1,296,260 B** (1.24 MiB) | **3,204,380 B** (3.06 MiB) | **9,495,836 B** (9.06 MiB) | CPU 活跃缓冲 `≤ 384 MiB` |
| 900 m 视域（39 块）几何外推 | **1,075,230 B** (1.03 MiB) | **1,542,177 B** (1.47 MiB) | **1,542,177 B** (1.47 MiB) | GPU 几何 `≤ 96 MiB` |
| 900 m 视域（39 块）几何+共享纹理总估算 | **1,599,534 B** (1.53 MiB) | **3,639,345 B** (3.47 MiB) | **9,930,801 B** (9.47 MiB) | 场景总预算 `≤ 512 MiB`（`withinBudget: true`） |

### 3.2 典型高密度 `256 m` 走廊分块明细（`default` 档 · LOD0）

| 分块 ID（位置特征） | 总三角面（地表 / 切洞 / 建筑 / 道具实例） | Draw Call（地表 / 切洞 / 建筑 / 实例化道具） | 道具实例数 | 几何缓冲 `byteLength` | 实例缓冲 `byteLength` | 分块合计 `byteLength` |
|---|---:|---:|---:|---:|---:|---:|
| `chunk_256_-1_-3`（新大久保西侧商住） | **1,531** (`529 / 0 / 510 / 492`) | **13** (`5 / 0 / 5 / 3`) | 31 | 122,276 B | 1,984 B | **124,260 B** |
| `chunk_256_-1_0`（新宿大ガード+思出横丁） | **1,345** (`415 / 10 / 312 / 608`) | **17** (`5 / 1 / 6 / 5`) | 34 | 98,764 B | 2,176 B | **100,940 B** |
| `chunk_256_0_-1`（歌舞伎町塔+西武新宿） | **1,327** (`295 / 0 / 708 / 324`) | **11** (`4 / 0 / 5 / 2`) | 18 | 109,940 B | 1,152 B | **111,092 B** |
| `chunk_256_-1_-1`（第一大久保下穿口） | **1,202** (`712 / 10 / 0 / 480`) | **9** (`5 / 1 / 0 / 3`) | 30 | 98,048 B | 1,920 B | **99,968 B** |
| `chunk_256_0_0`（歌舞伎町程序补建+行道树） | **909** (`175 / 0 / 270 / 464`) | **13** (`4 / 0 / 5 / 4`) | 22 | 60,772 B | 1,408 B | **62,180 B** |
| `chunk_256_0_-3`（新大久保东侧商业） | **863** (`245 / 0 / 294 / 324`) | **11** (`4 / 0 / 5 / 2`) | 18 | 63,212 B | 1,152 B | **64,364 B** |

---

## 4. 着色器核心参数表（`mat_city_*` · WebGL2 线性 PBR）

### 4.1 街区建筑立面参数表（`city-facade-shader.ts`）

| 材质槽 | 街区原型 | 层高模数 / 开间模数 | 窗洞宽/高比 | 墙面基色 / 窗框 (sRGB) | 墙面/玻璃粗糙度 | 金属度 | 夜窗活跃偏置 | LOD0 立体构件 |
|---|---|---:|---:|---|---:|---:|---:|---|
| `mat_city_facade_okubo_mixed` | 大久保商住混建 | `3.0 m × 2.4 m` | `0.54 × 0.56` | `#A89F94` / `#5C5852` | `0.86 / 0.14` | `0.04` | `0.42` | 水平阳台板 + 栏板 |
| `mat_city_facade_kabukicho_commercial` | 歌舞伎町/站东商业 | `3.6 m × 2.4 m` | `0.68 × 0.58` | `#6F7278` / `#383C44` | `0.72 / 0.11` | `0.14` | `0.85` | 首层雨庇 + 无商标竖向招牌槽位 |
| `mat_city_facade_nishi_shinjuku_skyscraper` | 西新宿超高层 | `4.2 m × 3.2 m` | `0.78 × 0.66` | `#7C8694` / `#9AA4B0` | `0.44 / 0.08` | `0.42` | `0.72` | 水平铝板肋 + 屋顶停机坪/冷却塔 |
| `mat_city_facade_station_complex` | 站场综合体/百货 | `4.0 m × 3.0 m` | `0.64 × 0.60` | `#9C9890` / `#4D5159` | `0.68 / 0.12` | `0.18` | `0.88` | 商业裙楼雨庇 + 竖向导视鳍片 |
| `mat_city_bridge_deck` | 跨线桥/钢桥构 | `4.0 m × 4.0 m` | `0.00 × 0.00` | `#565C63` / `#3B4047` | `0.78 / 0.78` | `0.32` | `0.00` | 桥面梁板（无建筑窗） |

### 4.2 四时段太阳高度驱动 Uniform 与屋顶/照地参数（`lighting-uniforms.ts` / `city-roof-shader.ts` / `city-surface-shader.ts`）

| 参数 / Uniform | `noon` 正午 (`+45.15°`) | `sunset` 落日 (`+2.00°`) | `blue_hour` 蓝调 (`-5.00°`) | `night` 夜景 (`-29.86°`) | 备注 |
|---|---:|---:|---:|---:|---|
| `uWindowEmissive` | `0.00` | `0.18` | `0.78` | `1.00` | 太阳高度角平滑驱动，切镜种子不变 |
| `uLampGroundGain` | `0.00` | `0.12` | `0.72` | `1.00` | `compat` 档自动归 `0` |
| `uSkyTopColor` / `uSkyHorizonColor` | `#235FA8` / `#CFE0F0` | `#1C3D7A` / `#F5924C` | `#0B1E4A` / `#4B587A` | `#050B18` / `#14233C` | 驱动玻璃与水面菲涅耳反射 |
| `uAerialMaxDistM`（屋顶航拍混合） | `compat: 0 m` / `default: 600 m` / `high: 900 m`（退档滞回 `1.3×`） | 同左 | 同左 | 同左 | 缺图/404 自动归 `uHasAerialRoofMap = 0` |
| `sampleHeightEncodedLampRadiance` | `mask = 1 - smoothstep(1.5, 3.5, |y_frag - y_lamp|)` | 同左 | 同左 | 同左 | 大ガード桥面 `37.7 m` vs 青梅街道 `31.5 m` 串光为 `0.0` |

---

## 5. 旧 Lab A 四症状解决对照表

| 旧 Lab A 症状 | 历史根因（`W0-S3` §3 / 技术预研 §3.5） | 本单 `P3.5-3D-W2-S2` 工程解决机制 | 自动化验收证据（`tests/procedural-city.test.ts`） |
|---|---|---|---|
| **1. 白地表** | `groundShader.ts` 乘 `1.12 + 0.025` 抬亮；未覆盖地类退回浅灰/纯白底色；缺少低饱和写实地表纹理 | 7 类 `SurfaceClass` 全部绑定低饱和写实反照率（沥青 `#2B3038`、人行道 `#6B6E70`、道砟 `#544F4B`、兜底地表 `#5A5D60` + 边坡绿带）与高粗糙度（`0.76–0.94`）；程序 `DataTexture` 严守 `SRGBColorSpace` / `NoColorSpace` 分离，片元严格钳位线性亮度 `≤ 0.82` 且零常数加亮偏置 | 逐像素验证全部 8 组程序纹理：高光纯白像素（RGB `> 235`）占比 `0%`（远低于 `< 0.5%` 门槛），单像素线性亮度 100% `≤ 0.82` |
| **2. 单调立面** | 大范围重复 `512²` 图块按楼高拉伸，缺乏分区形态与日间窗格深度 | 5 类东京街区差异化原型 + 逐顶点 `aBuildingMeta` 承载稳定建筑种子与米制层高/开间模数；着色器实现零拉伸米制窗格、单层房间深度视差、窗帘/百叶与玻璃粗糙度掩膜；LOD0 附加阳台、商业雨庇/竖向招牌槽、超高层铝板肋与屋顶女儿墙/水箱/停机坪 | 28 块实数据检出全部 5 类原型，LOD0 > LOD1 >= LOD2 三角递增，重复构建与换机位输出逐位一致，GLSL 校验通过 |
| **3. 地面闪烁（Z-fighting / 摩尔纹）** | 多层平面按 `1–3 cm` 高差硬叠依赖 `polygonOffset`；远距高频纹理缺滤波衰减 | 直接消费 `W1-S2` 共三角面贴地网格并按 `SurfaceClass` 1:1 互斥分桶，**彻底消灭双层共面叠加**；跨 256 m 块采用世界连续米制 UV；全部地表纹理开启完整 Mipmap + Anisotropy（`4`/`8`）并在片元 `120–420 m` 平滑衰减高频微纹理对比 | 28 块全量校验输出地表三角面总数 === 输入 `chunk.surfaceTriangles.length`（零重复叠面）；相邻分块 `chunk_256_-1_-3` / `chunk_256_0_-3` 接缝 `U` 坐标误差 `0` |
| **4. 蓝调偏弱** | 固定绑定夏至钟点（`17:25` / `18:25`），10 月东京 `17:27`（`-5°`）仍输出橙色落日，且路灯仅点精灵不照地 | 彻底废除固定钟点因子，由真实太阳高度角 `sunAltitudeDeg` 连续驱动 `uWindowEmissive`（`0.00 / 0.18 / 0.78 / 1.00`）、`uLampGroundGain`（`0.00 / 0.12 / 0.72 / 1.00`）与冷靛蓝天顶（`#0B1E4A`）；夜窗按建筑/楼层稳定种子分批点亮（2700–4200 K 暖白）并接入高度编码街灯照地防高架串光 | 验证 `2026-10-15` 四时段精准数值曲线、蓝调冷天/暖窗分离、大ガード上下层 `Δy = 6.2 m` 照地掩膜严格归 `0` |

---

## 6. Verification Results (Real Runs Only)

全部命令均在 `E:\Workteree\SENKIRO\p35-3d-model-city`（`feat/p35-3d-model-city`）真实执行：

| 命令 | 退出码 | 实测摘要 |
|---|---:|---|
| `pnpm install --frozen-lockfile` | `0` | 开工基线依赖安装通过（19 workspace projects，零新增下载） |
| `pnpm install --lockfile-only --ignore-scripts && pnpm install --frozen-lockfile --ignore-scripts` | `0` | 补充既有工作区依赖及锁文件既有 `three@0.187.0` / `@types/three@0.187.0` 后干净重锁，`downloaded 0` |
| `pnpm check`（根目录 `biome check --error-on-warnings . && turbo run typecheck`） | `0` | `781 files checked`（0 errors, 0 warnings）；`18/18` packages typechecked（含 `@senkiro/rail-3d-assets`） |
| `pnpm --filter @senkiro/rail-3d-assets test` | `0` | `2 test files passed`, **`23/23` tests passed**（既有 `tests/e235-glb.test.ts` 9 项全绿 + 新增 `tests/procedural-city.test.ts` 14 项全绿） |
| `pnpm build`（根目录 `turbo run build`） | `0` | **`18/18` packages built**（含 `@senkiro/rail-3d-assets` `tsc -p tsconfig.build.json` 与 `@senkiro/web` Vite 构建，`index` gzip `197.53 kB` 未受影响） |

- **未执行项说明**：`pnpm test:e2e`（浏览器 Playwright 回归，本单未改动 `apps/web` 前端页面，待 `W2-S3` / `W3-S2` 渲染接入后做 K0–K5 四时段实拍回归）。

---

## 7. Contract Requests

- **None**。本单未改动 `packages/contracts`、`packages/rail-3d-core`、`packages/data-tokyo-3d`、根 `package.json` 或任何其他包源码。

---

## 8. Open-Source & Honesty Self-Check

- [x] 零 API Key、Token、`.env`、外部样本 A/B/E 的受限贴图或代码入库（全部几何、程序纹理与 GLSL 着色器均原创实现，遵循 AGPL-3.0-only）
- [x] 严守隔离边界：未在 `E:\SENKIRO`（`main`）或 `E:\SENKIRO\worktrees\integration-phase-3.5` 写入任何文件，未触碰 `blender-src/**`、`assets/glb/**`、`src/manifests/**`、`src/rail/**`、`src/station/**` 或 `tests/e235-glb.test.ts`
- [x] 所有数据指标均为本工作树实测输出，未虚构未运行的测试或渲染截图
- [x] 全部提交经 `git log -1 --format=%(trailers)` 逐笔核对，仅含 `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
