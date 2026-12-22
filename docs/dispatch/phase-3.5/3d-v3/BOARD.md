# Phase 3.5-R3 · SENKIRO 3D V3 进度看板（多城市通用 1:1 真实世界重建）

更新时间：2026-12-22 · 集成线：`integration/phase-3.5-3d`（树 `E:\SENKIRO\worktrees\integration-phase-3.5-3d`） · 主控：**P3.5-3D-Coord**（Gemini 4 Neon）

**总览**：共 7 单（4 波 Swarm） · **Wave 0 + Wave 1 已全部封板 5/7（`V3-W0` + `W1-S1` + `W1-S2` + `W1-S3` + `W1-S4 R2 黄金标杆`）** · **当前推进：`V3-W2-S1` 垂直实景切片总装（Opus 5.6 XHigh）；`P4-Coord` 已携 R2 黄金标杆并行起飞**

| 波次 | 单号 | 内容 | 指定模型 | 署名行 | 工作树 | 状态 | 下一步 |
|---|---|---|---|---|---|---|---|
| V3-W0 | [P3.5-3D-V3-W0](v3-w0-foundation.md) | 多城市通用 19 带空间契约（`@senkiro/city-3d-core`）+ 真拍 Poly Haven PBR/HDRI 落盘硬校验（`@senkiro/world-3d-assets`） | **Claude Opus 5.5 (XHigh)** | Claude Opus 5.5 | `p35-3dv3-foundation` | **已验收合入 (`66bf5f8`)** | 19 带误差 <0.15 mm + 10 套真 PBR/3 张真 HDR 落盘（98+64 全绿） |
| V3-W1 | [P3.5-3D-V3-W1-S1](v3-w1-s1-city-compiler.md) | 多城市离线 3D 城市编译器（PLATEAU CityGML + OSM 道路/斑马线/铁道/树/路灯/水体 + GSI 5m DEM + 航拍图集 → 256 m 瓦片 + Worker 流式）+ `tokyo-yamanote-west` 首个包 | **Claude Opus 5.5 → 5.6 (XHigh)** | Claude Opus 5.6 | `p35-3dv3-city-compiler` | **已验收合入 (`044c156`)** | 53 瓦片/5,040 栋实测建筑/85 接缝 0 m/166 单测全绿 + 浏览器 Worker 实测 0 错 |
| V3-W1 | [P3.5-3D-V3-W1-S2](v3-w1-s2-renderer.md) | 真光影与写实材质引擎（10 套真 PBR `DataArrayTexture` + 室内视差/窗帘 + 玻璃/水面 SSR + 双层街灯图 + 物理大气 + `N8AO` + `SMAA` + `built-surface` 微倒角/AO + 非对称曝光 + 6 方向 3D GI 探针与 `CubeCamera` 反射） | **Gemini 4 Neon (High)** | Gemini | `p35-3dv3-renderer` | **已验收合入 (`847ef11`)** | 17/17 实跑全绿，零程序噪点兜底、城市无关静态扫描通过 |
| V3-W1 | [P3.5-3D-V3-W1-S3](v3-w1-s3-motion.md) | 丝滑 6 视角自由相机与铁道物理（`2 m Float64` ±34 m 高斯平滑 + 抛物线竖曲线 + ±2.06° 离心倾角 + 3 谐波微震 + 防穿模 360° 跟车/可转头乘车落座 + 连续扫掠轨道/道砟/接触网 + `rail-v4` 阳光遮蔽） | **Claude Opus 5.5 (XHigh)** | Claude Opus 5.5 | `p35-3dv3-motion` | **已验收合入 (`f1962ef`)** | 64/64 实跑全绿，零漂移 11 节刚体 + 6 视角弹簧切换 + `rail-v4` 遮蔽 |
| V3-W1 | [P3.5-3D-V3-W1-S4](v3-w1-s4-fleet-station.md) | **Blender 5.3.1 一体化高精整车与通用站台**：E235-000 外观/透光玻璃/可逛客室/双 MFD 驾驶室/动画车门一体 + 日本通用模块化高精站台（融合 21 件动态微件） | **Codex GPT-6.3 Astra (High)** | Codex | `p35-3dv3-fleet-station` | **R2 已验收合入 (`a228690`) · P4 黄金标杆** | 19 图独立实车核验 `PASS_GOLD_BENCHMARK`，2048² 双质感不锈钢 + 全外装细节，已同步解锁 P4 全车系建模 |
| V3-W2 | [P3.5-3D-V3-W2-S1](v3-w2-s1-vertical-slice.md) | 垂直实景切片总装（新宿↔原宿↔涩谷 1:1 真东京 + 6 视角 + 24h 天光 + 足迹光带 + 站内 3D 联动）+ 本机 Chrome DevTools 硬件加速亲审 | **Claude Opus 5.6 (XHigh)** | Claude Opus 5.6 | `p35-3dv3-vertical-slice` | **已建树放行 · 立即开窗** | 总装全部 Wave 1 引擎与 53 瓦片/真 PBR-HDRI/Draco 零 404，完成首个 1:1 垂直实景切片请 Morii 本机 Chrome 亲审 |
| V3-W3 | [P3.5-3D-V3-W3](v3-w3-exit-polish.md) | 5 项光影/站台半光倒影/三段式案内板/清漆/运动模糊精修 + 东京都心 7 区仓外扩编 + 大阪/札幌多城实证 + 60fps 录屏与 Exit Gate 终签 | **Claude Opus 5.6 (XHigh) + Gemini 4 Neon (High)** | 按实 | `p35-3dv3-exit` | 待 `V3-W2-S1` 亲审通过 | 亲审通过后执行 5 项质感精修、扩编全城并正式发布 `main` |
