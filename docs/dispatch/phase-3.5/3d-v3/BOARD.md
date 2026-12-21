# Phase 3.5-R3 · SENKIRO 3D V3 进度看板（多城市通用 1:1 真实世界重建）

更新时间：2026-12-21 · 集成线：`integration/phase-3.5-3d`（树 `E:\SENKIRO\worktrees\integration-phase-3.5-3d`） · 主控：**P3.5-3D-Coord**（Gemini 4 Neon）

**总览**：共 7 单（4 波 Swarm，彻底推翻 V1/V2 假兜底，落地多城市通用 MIT `jeantimex/tokyo` 编译管线 + 真 PBR/HDRI + 室内视差 + SSR + 6 方向 3D GI 探针 + 丝滑 6 视角 + Astra 一体化车模） · **已验收合入 1/7（`V3-W0` `66bf5f8`）** · **当前 Wave 1 四线满编并行（`W1-S1` Opus XHigh + `W1-S2` Neon High + `W1-S3` Opus XHigh + `W1-S4 R1` Astra High 返工）**

| 波次 | 单号 | 内容 | 指定模型 | 署名行 | 工作树 | 状态 | 下一步 |
|---|---|---|---|---|---|---|---|
| V3-W0 | [P3.5-3D-V3-W0](v3-w0-foundation.md) | 多城市通用 19 带空间契约（`@senkiro/city-3d-core`）+ 真拍 Poly Haven PBR/HDRI 落盘硬校验（`@senkiro/world-3d-assets`） | **Claude Opus 5.5 (XHigh)** | Claude Opus 5.5 | `p35-3dv3-foundation` | **已验收合入 (`66bf5f8`)** | 19 带误差 <0.15 mm + 10 套真 PBR/3 张真 HDR 落盘（98+64 全绿） |
| V3-W1 | [P3.5-3D-V3-W1-S1](v3-w1-s1-city-compiler.md) | 多城市离线 3D 城市编译器（PLATEAU CityGML + OSM 道路/斑马线/铁道/树/路灯/水体 + GSI 5m DEM + 航拍图集 → 256 m 瓦片 + Worker 流式）+ `tokyo-yamanote-west` 首个包 | **Claude Opus 5.5 (XHigh)** | Claude Opus 5.5 | `p35-3dv3-city-compiler` | **已建树放行 · 立即开窗** | 粘贴启动词开 Opus 5.5 XHigh 窗口，与 S2/S3/S4 R1 四线并行 |
| V3-W1 | [P3.5-3D-V3-W1-S2](v3-w1-s2-renderer.md) | 真光影与写实材质引擎（10 套真 PBR `DataArrayTexture` + 室内视差/窗帘 + 玻璃/水面 SSR + 双层街灯图 + 物理大气 + `N8AO` + `SMAA` + `built-surface` 微倒角/AO + 非对称曝光 + 6 方向 3D GI 探针与 `CubeCamera` 反射） | **Gemini 4 Neon (High)** | Gemini | `p35-3dv3-renderer` | **已建树放行 · 立即开窗** | 粘贴启动词开 Gemini 4 Neon High 窗口，与 S1/S3/S4 R1 四线并行 |
| V3-W1 | [P3.5-3D-V3-W1-S3](v3-w1-s3-motion.md) | 丝滑 6 视角自由相机与铁道物理（`2 m Float64` ±34 m 高斯平滑 + 抛物线竖曲线 + ±2.06° 离心倾角 + 3 谐波微震 + 防穿模 360° 跟车/可转头乘车落座 + 连续扫掠轨道/道砟/接触网 + `rail-v4` 阳光遮蔽） | **Claude Opus 5.5 (XHigh)** | Claude Opus 5.5 | `p35-3dv3-motion` | **已建树放行 · 立即开窗** | 粘贴启动词开 Opus 5.5 XHigh 窗口，与 S1/S2/S4 R1 四线并行 |
| V3-W1 | [P3.5-3D-V3-W1-S4](v3-w1-s4-fleet-station.md) | **Blender 5.3.1 一体化高精整车与通用站台**：E235-000 外观/透光玻璃/可逛客室/双 MFD 驾驶室/动画车门一体 + 日本通用模块化高精站台（融合 21 件动态微件） | **Codex GPT-6.3 Astra (High)** | Codex | `p35-3dv3-fleet-station` | **R1 返工中（退回精修）** | 按 Morii 实车比例意见 + 16 图审计清单返工车头宽体扁长风挡/方向幕/涂装/排障器/主控手柄与隔墙 |
| V3-W2 | `P3.5-3D-V3-W2-S1` | 垂直实景切片总装（新宿↔原宿↔涩谷 1:1 真东京 + 6 视角 + 24h 天光 + 足迹光带 + 站内 3D 联动）+ 本机 Chrome DevTools 硬件加速亲审 | **Claude Opus 5.5 (XHigh) + Gemini 4 Neon (High)** | 按实 | `p35-3dv3-vertical-slice` | 待 `V3-W1` 四线合齐 | 四线合齐即装出首个 1:1 垂直实景切片请 Morii 本机 Chrome 亲审 |
| V3-W3 | `P3.5-3D-V3-W3` | 扩编全东京都心 7 区 + 大阪/札幌多城配置干跑验证 + 60fps 审片录屏 + 全仓 Exit Gate 终签 → 合入 `main` | **Claude Opus 5.5 (XHigh) + Gemini 4 Neon (High)** | 按实 | `p35-3dv3-exit` | 待 `V3-W2-S1` 亲审通过 | 亲审通过后扩编全城并正式发布 `main` |
