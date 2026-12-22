# 派单书 · P3.5-3D-V3-W2-S1（垂直实景切片总装：新宿↔原宿↔涩谷 1:1 真东京 + 6 视角 + 24h 天光 + 足迹光带 + 站内联动）

- **单号**：`P3.5-3D-V3-W2-S1`（SENKIRO 3D V3 · Wave 2 垂直实景切片总装，与 `V3-W1-S4 R2` Astra 车模材质/细节精修 **100% 写区互斥并行**）
- **所属波次**：`P3.5-R3 · V3-W2`
- **指定执行模型**：**Claude Opus 5.6 (XHigh)**（若会话为 Opus 5.5 则按实际执行模型署名）
- **署名行（按实际执行模型唯一署名，正文后空一行）**：
  `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **Base Branch**：`integration/phase-3.5-3d`（已合齐 `V3-W0` + `W1-S1` 53 块实编瓦片 + `W1-S2` 真光影引擎 + `W1-S3` 6 视角与铁道物理 + `W1-S4 R1` 一体化车模与站台）
- **Target Branch / Worktree**：`feat/p35-3dv3-vertical-slice` · `E:\Workteree\SENKIRO\p35-3dv3-vertical-slice`
- **交接报告**：`docs/dispatch/reports/p35-3dv3-vertical-slice.md`

---

## 1. 总装目标：彻底终结 V1/V2 割裂感，交付首个 1:1 真东京活铁道垂直切片

Wave 0 + Wave 1 四大底座已经全部在 `integration/phase-3.5-3d` 合齐且全绿。本单负责将全部 5 个 V3 底座包（`@senkiro/city-3d-core`、`@senkiro/world-3d-assets`、`@senkiro/city-3d-compiler`、`@senkiro/world-3d-renderer`、`@senkiro/world-3d-motion`）与 `@senkiro/rail-3d-assets`（V3 一体化 E235-000 + 模块化站台高架 + W2-S3 21 件动态站台微件）总装为 **一个连续、1:1 真实尺度的多城市通用 3D 铁道世界引擎**，并干净替换 `apps/web` 的懒加载 `rail-3d` 槽位（彻底撤掉老 V1 13 假盒走廊与 V2 死灰平板沙盘入口，**绝不破坏既有 2D 功能线与 `< 200 KiB gzip` 首包预算**）：

1. **新建轻量总装运行时包 `packages/world-3d-runtime/`（包名 `@senkiro/world-3d-runtime`，100% 城市无关，接受任意 `CityPackConfig` + `packUrl`）**：
   - **真实瓦片流式 + 建筑/地面/街景装配**：
     - 通过 `@senkiro/city-3d-compiler/streaming`（`CityTileStreamManager` + Web Worker）加载实编瓦片包（首包 `tokyo-yamanote-west`：53 块 256 m 瓦片、5,040 栋实测 PLATEAU 建筑、零接缝 5 m 地形、共面贴地道路/斑马线/路缘/水体/步道 `WALK`/铁道路基 `RAIL`、路灯/行道树/街具、6 方向 3D 体积 GI `gi-probes.bin` 与航拍图集 `r_{tx}_{ty}.jpg`）；
     - 注意对齐 `W1-S1` 契约说明：清单文件为 `pack-manifest.json`；`WALK`（步道，绑定 `pavers_tactile`）与 `RAIL`（路基，绑定 `gravel_ballast`）由 `decodeCompiledCityTile` 解码并独立着色，绝不与 `ROAD`（`asphalt_worn`）混用；
     - 建筑几何送入 `@senkiro/world-3d-renderer` 的单 Draw Call `CityBuildingMaterial`（6 套真拍 Poly Haven PBR `DataArrayTexture` + `0.2158605` 亮度直染 + `built-surface` 12 cm 墙脚 AO / 2.9 mm 微倒角 + 屋顶航拍混合 + `aFacade === 7` Ray-Boxed 室内房间视差与窗帘）；
   - **真光影、物理大气、双层街灯、6 方向 GI 与后处理**：
     - 启动时经 `openStrictAssetLibrary()` 真实加载落盘的 **10 套真 PBR（30 张 JPG）+ 3 张真 `.hdr`**（**零程序噪点静默兜底**，缺任何资产显式报错并展示清晰诊断，严禁画死灰假图）；
     - 串联物理 Rayleigh/Mie/Ozone 大气 + 3 时段真 `.hdr` PMREM + 2048² 双层高度编码街灯图（接入瓦片 `INST` 真实路灯与站台灯）+ 6 方向 `Data3DTexture` 体积 GI + 站台实时 `CubeCamera → PMREM` 反射混合 + `WorldPostFxPipeline`（`N8AO` + `SSR` + 克制 `HDR Bloom` + `SMAA` + `Dithering` + `AgX` + `0.365s/0.76s` 非对称自动曝光 + 60fps 自适应分辨率）；
   - **丝滑 6 视角、Float64 铁道动力学、一体化 E235 编组与活站台微件**：
     - 基于 `@senkiro/world-3d-motion` 对走廊控制点执行 `2 m Float64 ±34 m` 高斯平滑 + 抛物线竖曲线 + 连续扫掠轨道/枕木/道砟/接触网（绑定真 PBR 材质槽）+ `rail-v4` 车厢阳光遮蔽（经过雨棚/高架桥下平滑压暗阳光）；
     - 异步加载 `packages/rail-3d-assets` 的 **V3 一体化 E235-000 3 件 GLB（`e235-v3-lead / mid / car10`）** 组成 11 节编组（1 号车旋 π、转向架偏航与车轮滚动、16 扇独立门叶 `x0 + strokeX*t*t*(3-2*t)`、`doorSyncAllowed: false` 诚实保留、**实时驱动双 MFD `cab_mfd_left/right` 与客室 `saloon_lcd_left/right` Canvas 纹理**），兼容后续 `V3-W1-S4 R2` 同路径无缝替换；
     - 在新宿、代々木、原宿、涩谷站点锚点按 `TerrainField` 高程装配 **V3 模块化高精站台与楼梯扶梯（`jp-platform-bay-v3` / `jp-platform-stair-escalator-v3`）**，并在挂点挂接 `W2-S3` 动态微件（ATOS 多规格点阵 Shader 发车牌随列车运行状态实时联动、走针站台钟随 24h JST 时间同步、出发信号与复示器联动）；
     - 接入全部 **6 种丝滑自由视角**（`free_fly`、`chase_360` 动态防穿模跟车、`cab_look` 自由转头、`interior_roam` 1–11 车厢切换与落座、`door_window`、`platform_walk` 到达楼梯 `socket_station_explorer` 触发既有 `StationExplorer` 站内 3D）；
     - 接入本地 SQLite 实乘足迹，渲染 **实乘路线夜景发光光带**（不虚构乘车记录、不展示关东票价）；
     - 严格 10× 装卸 `GpuResourceRegistry` 归零释放（含 DRACOLoader Worker 池与 CityTile Worker 销毁）。
2. **`apps/web` 零圆角 Exhibition Timetable V3 控制舱与静态资产管线（零 404！零入口膨胀！）**：
   - **根治 V2 的 404 灾难**：在 `apps/web/vite.config.ts` 配置开发与生产构建静态资源复制/服务插件，确保以下 4 类懒加载二进制资产在 `vite dev` 与 `vite preview`（生产构建 `dist/`）下 **100% 200 OK、零 404**：
     1. `@senkiro/world-3d-assets/assets/**`（30 张真拍 PBR + 3 张真 `.hdr` + manifest）；
     2. `@senkiro/city-3d-compiler/packs/tokyo-yamanote-west/**`（53 块瓦片 + `pack-manifest.json`）；
     3. `@senkiro/rail-3d-assets/assets/glb/{v3-fleet,v3-station,v2-shared}/**`；
     4. Three.js 内置 **Draco WASM 解码器**（`three/examples/jsm/libs/draco/gltf/`，显式传 `setDecoderPath` 并实测 200 OK，绝不再出现 `new DRACOLoader()` 空路径 404！）。
   - **干净切换 `rail-3d` 懒加载入口**：
     - 保留 `React.lazy` 懒加载边界，**严守 `bundle.spec.ts` 入口首包 `< 200 KiB gzip`**（零 `three` / `world-3d-*` 泄漏到入口 chunk！）；
     - 升级 `apps/web` 的 3D 视口控制舱（遵循 `DESIGN.md` 零圆角 Exhibition Timetable 美学）：**单一连续 1:1 世界**（彻底移除老 V1「新大久保→新宿假走廊」切页按钮！）、**6 视角一键切换栏**（含车厢 1–11 选择/落座/左右窗与复位）、**走廊枢纽飞跃**（新宿 / 代々木 / 原宿 / 涩谷）、**24h 连续日照滑条 + 正午/落日/蓝调/夜景快捷档**、**实乘足迹夜景开关**、**运行倍率/暂停**、**画质档（兼容/默认/高档）**、**实况 ATOS 发车展签**、**完整出处与归因抽屉（PLATEAU / GSI / OSM / Poly Haven CC0）**、**一键切入站内 3D (`StationExplorer`) 与 Esc 零偏差返回 2D Atlas**；
     - 保留对外窗口调试/QA 钩子（`window.__SENKIRO_3D_V3_QA__`：查询已加载瓦片数、建筑数、FPS/帧时间、Draw Calls、三角面、当前视角、显存/GPU 对象数、404 计数 = 0）供主控用本机 Chrome DevTools 硬件亲审。
3. **端到端实机验证（必须真实跑通 WebGL2，零 404、零 console error、零回归）**：
   - 补齐 `@senkiro/world-3d-runtime` 单测与 `apps/web` Playwright E2E（验证 `bundle.spec.ts` `< 200 KiB`、3D 入口打开、53 块瓦片真实加载且 0 个 404、30 张 PBR + 3 张 `.hdr` + 3 件 E235 GLB + Draco 全部 200 OK、6 视角全部可切换、24h 日照切换、Esc 返回 2D Atlas 0 偏差、既有 `p35v2-*` 与关西核心 E2E 零回归）；
   - 启动 `vite preview` 用真浏览器抓取 **6 视角 × 多时段（正午/落日/夜景）** 实机截图至仓外 `E:\Workteree\SENKIRO-evidence\2026-12-22\p35-3dv3-vertical-slice\` 并逐张目视核看确认真实街景/真建筑/真玻璃视差/真光影彻底消灭死灰假模！

### 严格隔离与锁文件红线（与 `V3-W1-S4 R2` 100% 互斥）
- **严禁修改** `packages/rail-3d-assets/**`（`V3-W1-S4 R2` 正在并发精修 GLB 资产，本单只读消费既有路径 `v3-fleet/e235-v3-{lead,mid,car10}.glb` 与 `v3-station/jp-*.glb`）、根 `pnpm-lock.yaml`（本地执行 `pnpm install --no-lockfile --prefer-offline --ignore-scripts` 链接新包 `packages/world-3d-runtime`，合入时由主控统一重锁）、`E:\SENKIRO` 或集成树；不合并、不推送。
- 若改 `apps/web` 新增中文 UI 文案，务必顺手重跑 `pnpm --filter @senkiro/web fonts:subset`（若缺字）与 `pnpm --filter @senkiro/web fonts:check` 确保 0 缺字！

---

## 2. `ownedPaths`（独占写区）

- `packages/world-3d-runtime/**`（新建，包名 `@senkiro/world-3d-runtime`）
- `apps/web/vite.config.ts`
- `apps/web/package.json`（仅增 `@senkiro/world-3d-runtime`、`@senkiro/city-3d-core` 等既有工作区包，零新增外部 npm 依赖）
- `apps/web/src/modules/rail-3d/**`
- `apps/web/src/app/**`（仅最小接线 `rail-3d` 懒加载槽位与 `StationExplorer` 双向切换，不破坏 Wave 6 单实例宿主）
- `apps/web/public/fonts/**`（仅当 `fonts:check` 需要补子集时）
- `apps/web/tests/**`（新增/更新 V3 垂直切片组件测与 Playwright E2E，不削弱任何既有断言）
- `docs/dispatch/reports/p35-3dv3-vertical-slice.md`（标准交接报告）

---

## 3. 原子里程碑（M1 / M2 / M3）

- **M1 · `@senkiro/world-3d-runtime` 多城市通用总装运行时（瓦片流式 + 真光影/PBR/HDRI/GI/SSR + 6 视角/动力学/E235 11 节编组/动态 MFD-LCD-ATOS + 10× 零泄漏回收）**：跑通本包单测与纯浏览器构建后提交 M1。
- **M2 · `apps/web` V3 零圆角 6 视角控制舱 + 静态二进制/Draco 零 404 构建管线 + CJK 字体校验 + 实机 6 视角真图自检**：确保入口 `< 200 KiB gzip` 且零 404 后提交 M2。
- **M3 · 全仓校验、构建、E2E 与实机审片交接**：
  - 设置 `$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-vertical-slice\.turbo\p35-3dv3-vertical-slice-cache'`；
  - 跑通 `pnpm check`、`pnpm --filter @senkiro/world-3d-runtime test`、`pnpm --filter @senkiro/web fonts:check`、`pnpm build`、Playwright `bundle.spec.ts` + V3 垂直切片 E2E + 核心既有 E2E；
  - 交付仓外 6 视角×多时段实机截图与 `docs/dispatch/reports/p35-3dv3-vertical-slice.md`，回交 `READY_FOR_MERGE`。
