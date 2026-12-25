# Phase 3.5-R3 · SENKIRO 3D V3 彻底推翻重做总架构（多城市通用 1:1 真实日本铁道世界）

| 项目 | 内容 |
|---|---|
| 重建动因 | 2026-12-21 Morii 实机亲审 V2 预览并对照全部 5 大参考标的（`tokyo-subway-sim-13r`、`AIjpn2027` 改版、`jeantimex/tokyo`、`norio/tokyo-platform`、`@Codex_jisen` / `BV11FUNztEHp`）后裁定：**彻底废弃 V1 老 13 假盒走廊、V2 死灰平板沙盘与一切程序噪点静默兜底**，在 `P3.5-R3` 下从地基推翻重铸 **SENKIRO 3D V3**。 |
| 核心体验定位 | **只有一个连续、1:1 真实尺度的日本都市与活铁道世界**（零切场景、零回退灰模）+ **6 种丝滑自由视角**：① 城市自由飞行/无级俯冲、② 360° 防穿模自由跟车、③ 驾驶室前面展望（自由转头 + 双 MFD）、④ 沉浸客室漫游/落座（1–11 车厢切换 + 360° 看窗外真东京）、⑤ 贴门车窗视角、⑥ 站台/街头 WASD 漫步 + 一键切入既有 `StationExplorer` 站内 3D。 |
| **多城市通用硬约束** | **东京仅为首个 MVP 城市包，整套编译器、坐标框架、着色器、材质库与运行时引擎必须 100% 城市无关**：原生支持 **日本平面直角坐标系 I–XIX 系（`EPSG:6669–6687`）** + 通用 `CityPackConfig` 清单；今天编 `tokyo-yamanote-west`（新宿↔原宿↔涩谷，Zone IX `EPSG:6677`），明天只需换配置文件即可零改代码编译 **大阪（Zone VI `EPSG:6674`）、札幌（Zone XII `EPSG:6680`）、京都、名古屋、福冈** 等全国 250+ PLATEAU 覆盖城市！ |
| 技术底座（选项 A + 真纹理/真光照） | ① **MIT `jeantimex/tokyo` 同源多城市离线编译器**：真拉公开 PLATEAU CityGML + OSM 道路/斑马线/路缘/铁道/行道树/路灯/水体 + GSI 5 m DEM + GSI 航拍高清屋顶/墙面图集 → 256 m 空间分块 + Worker 异步流式，道路/斑马线/铁道/街具 100% 真实贴地；<br>② **真拍纹理 + 真光照引擎（严禁静默退回数学噪点）**：Poly Haven CC0 10 套真拍 PBR + 3–4 时段真 `.hdr` 落盘硬校验 + **Ray-Boxed 室内房间视差/窗帘 Shader** + **玻璃/水面 SSR 反射** + **2048² 双层高度编码街灯图** + **`@takram/three-atmosphere` 真实物理大气** + **`N8AO` + `SMAA` + 抖动消色带** + **6 方向 3D 体积辐照度探针 GI（`Data3DTexture`）** + **站台实时 `CubeCamera → PMREM` 反射探针混合** + **`built-surface` 2.9 mm 微倒角/12 cm 墙脚 AO** + **log2 非对称人眼自动曝光**；<br>③ **丝滑铁道动力学 + 一体化车模**：`2 m Float64` ±34 m 高斯平滑轨迹 + 抛物线竖曲线 + ±2.06° 离心超高倾角 + 俯仰惯性 + 3 谐波悬架微震 + `rail-v4` 车厢阳光遮蔽着色器 + **Astra High 打造的 E235-000 外观/客室/驾驶室一体化可动画车模**。 |
| 集成线与保护边界 | 已封板的功能线 `integration/phase-3.5`（Wave 6 7/7）保持只读独立不受影响；V3 在 `integration/phase-3.5-3d`（`P3.5-R3`）继续推进并刷新 `workflow-atlas.html`，严守 `bundle.spec.ts` 入口 `< 200 KiB gzip`；**每波必须用本机 Chrome DevTools 硬件加速实机验证通过**。 |

[V3 进度看板](BOARD.md) · [V3-W0 筑基派单](v3-w0-foundation.md) · [W1-S1 编译器](v3-w1-s1-city-compiler.md) · [W1-S2 渲染器](v3-w1-s2-renderer.md) · [W1-S3 动力学](v3-w1-s3-motion.md) · [W1-S4 整车与站台](v3-w1-s4-fleet-station.md) · [W2-S1 垂直切片总装](v3-w2-s1-vertical-slice.md) · [W3 光影封神与终签](v3-w3-exit-polish.md) · [V2 归档看板](../3d-v2/BOARD.md) · [交接总规程](../../HANDOFF_PROTOCOL.md)

---

## 1. 四条不可妥协 V3 铁律

1. **彻底封杀静默假兜底**：任何真拍 PBR 贴图、真拍 `.hdr` 全景、Draco 解码器或城市编译瓦片缺失时，必须抛出显式诊断错误，**严禁静默退回程序数学噪点、手写渐变球或纯灰平地板**。
2. **100% 城市无关通用流水线**：编译器、空间坐标系（`EPSG:6669–6687` 19 带）、256 m 瓦片二进制格式、着色器、相机动力学、站台 GI 探针与渲染引擎里**严禁硬编码东京坐标、东京区号或东京线路判断**；一切城市差异收敛到 `CityPackConfig` 声明式配置。
3. **垂直实景切片先过眼，再铺全城**：先用整套真管线打透 **「新宿 ↔ 原宿 ↔ 涩谷」3.4 km 黄金走廊（`tokyo-yamanote-west`）**，通过本机 Chrome DevTools 硬件加速 60fps 亲审后，再一键扩编东京 7 区并演练大阪/札幌多城配置。
4. **三模型满编 Swarm 协同**：充分利用 **Claude Opus 5.5 (XHigh)**（架构/编译器/物理与自由相机）、**Codex GPT-6.3 Astra (High)**（Blender 5.3.1 一体化高精列车与模块化日本站台）、**Gemini 4 Neon (High)**（真 PBR/HDRI/室内视差/SSR/GI 探针/大气渲染引擎）。
5. **车辆模型 1:1 实拍复刻铁律（Morii 2026-12-21 / 2026-12-22 永久裁定）**：制作任何日本铁路车辆模型前，**必须主动搜索该车型的真实高清实拍照片**（正前、正侧、斜 45°、驾驶室、客室、车底转向架、车顶设备、前/侧方向幕实拍），按实车真实比例、车体断面圆角、**双质感不锈钢金属光泽渐变（拉丝/喷砂 PBR）**、屋顶天线/车侧表示灯/扶手/标贴等工业细节、灯组、涂装、排障器与**真实方向幕（行先表示器）全彩 LED 样式** 1:1 复刻；**单件体积取消人为上限（不限字节，模型大些无所谓，严禁为了省体积牺牲精细度、材质层次与真实感）**。

---

## 2. 四波七单 Swarm 总表（`P3.5-R3 · V3`）

| 波次 | 单号 | 内容 | 指定模型 | 工作树 / 分支 | 状态 |
|---|---|---|---|---|---|
| **V3-W0** | [P3.5-3D-V3-W0](v3-w0-foundation.md) | 多城市通用坐标与包契约（`@senkiro/city-3d-core`，日本 19 带）+ 真拍 Poly Haven PBR/HDRI 资产拉取压制与零噪点硬校验（`@senkiro/world-3d-assets`） | **Claude Opus 5.5 (XHigh)** | `p35-3dv3-foundation` / `feat/p35-3dv3-foundation` | **已验收合入 (`66bf5f8`)** |
| **V3-W1** | [P3.5-3D-V3-W1-S1](v3-w1-s1-city-compiler.md) | 多城市离线 3D 城市编译器（`@senkiro/city-3d-compiler`，MIT `jeantimex/tokyo` 同源：PLATEAU CityGML + OSM 道路/斑马线/铁道/树/路灯/水体 + GSI 5m DEM + 航拍图集 → 256 m 瓦片 + Worker 流式）并编出首个 `tokyo-yamanote-west` 包 | **Claude Opus 5.5 → 5.6 (XHigh)** | `p35-3dv3-city-compiler` / `feat/p35-3dv3-city-compiler` | **已验收合入 (`044c156`)** |
| **V3-W1** | [P3.5-3D-V3-W1-S2](v3-w1-s2-renderer.md) | 真光影与写实材质渲染引擎（`@senkiro/world-3d-renderer`：10 套真 PBR `DataArrayTexture` + Ray-Boxed 室内视差/窗帘 + 玻璃/水面 SSR + 双层街灯图 + 物理大气 + `N8AO` + `SMAA` + `built-surface` 微倒角/AO + 非对称自动曝光 + 6 方向 3D GI 探针与 `CubeCamera` 反射混合） | **Gemini 4 Neon (High)** | `p35-3dv3-renderer` / `feat/p35-3dv3-renderer` | **已验收合入 (`847ef11`)** |
| **V3-W1** | [P3.5-3D-V3-W1-S3](v3-w1-s3-motion.md) | 丝滑 6 视角自由相机与铁道物理内核（`@senkiro/world-3d-motion`：`2 m Float64` ±34 m 高斯平滑 + 抛物线竖曲线 + ±2.06° 离心超高倾角 + 3 谐波微震 + 6 视角含动态防穿模 360° 跟车与可自由转头乘车/落座 + 连续扫掠轨道/道砟/高架/接触网 + `rail-v4` 车厢阳光遮蔽） | **Claude Opus 5.5 (XHigh)** | `p35-3dv3-motion` / `feat/p35-3dv3-motion` | **已验收合入 (`f1962ef`)** |
| **V3-W1** | [P3.5-3D-V3-W1-S4](v3-w1-s4-fleet-station.md) | **Blender 5.3.1 一体化高精整车与多城通用站台套件**：E235-000 外观/透光玻璃/可逛可坐客室/双 MFD 驾驶室/动画车门一体化 + 日本高精模块化站台（兼容 21 件 `W2-S3` 动态 ATOS/走针钟/信号微件） | **Codex GPT-6.3 Astra (High)** | `p35-3dv3-fleet-station` / `feat/p35-3dv3-fleet-station` | **R2 已验收合入 (`a228690`) · 黄金标杆** |
| **V3-W2** | [P3.5-3D-V3-W2-S1](v3-w2-s1-vertical-slice.md) | 垂直实景切片总装（新宿↔原宿↔涩谷 1:1 真东京 + 6 视角 + 24h 天光 + 足迹光带 + 站内 3D 双向联动）+ 本机 Chrome DevTools 硬件加速 60fps 亲审 | **Claude Opus 5.6 (XHigh)** | `p35-3dv3-vertical-slice` / `feat/p35-3dv3-vertical-slice` | **R1 已验收合入 (`1778633`) · 预览就绪** |
| **V3-W3** | [P3.5-3D-V3-W3](v3-w3-exit-polish.md) | 实机 6 项精修（代々木建筑/1:1 真实 LED/正午蓝调真光影/新宿站内 3D 双向联动/站台半光倒影）+ 多城实证 + 4 时段审片 + 全仓 Exit Gate | **Claude Opus 5.6 (XHigh)** | `p35-3dv3-exit` / `feat/p35-3dv3-exit` | **已验收合入 (`1f3f7ec`)** |
| **V3-W4** | [P3.5-3D-V3-W4-S1](v3-w4-s1-e235-lights.md) | E235-000 前照灯/纵向竖条红尾灯 1:1 实拍重建与静态 GLB 方向幕校准 | **Gemini 4 Neon (High)** | `p35-3dv3-e235-lights` / `feat/p35-3dv3-e235-lights` | **已验收合入 (`666188f`)** |
| **V3-W4** | [P3.5-3D-V3-W4-S2](v3-w4-s2-platform-ssr-ux.md) | 连续曲线扫掠站台 + 统一地砖 + SSR 深度防鬼影 + JR 东日本 1:1 站牌/导视 + ATOS 去假词 + 楼梯两级提示与全屏站内 3D 过渡 | **Gemini 4 Neon (High)** | `p35-3dv3-platform-ssr-ux` / `feat/p35-3dv3-platform-ssr-ux` | **R2 已验收合入 (`0e6262c`) · 9/9 封板** |
