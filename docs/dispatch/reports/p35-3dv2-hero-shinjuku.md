# Dispatch Report — P3.5-3D-V2-W2-S1 · 新宿大ガード与 14 番线

- **Status**: `BLOCKED`（首轮建模已交，待 W1 合入及主控放行）
- **Branch**: `feat/p35-3dv2-hero-shinjuku`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3dv2-hero-shinjuku`
- **Base Commit**: `9b91950eaa8cd55c852d06b17c867fb1edd89100`（integration/phase-3.5-3d，开工及切树前干净）
- **Head Commit**: `d131d2715491f5a47bf33c1d102af9bd080f803d`（M3 模型候选，本报告单独提交）
- **Model Used**: GPT-6.3 Astra High（本会话元数据 gpt-6.3-astra / high）

## 1. Owned Paths Check

YES。按授权先在会话私有目录制作并验证，再迁入独立工作树。旧轮已中断，两次确认后才写 Git。派单草案随模型源码保存，未改动主控目录或看板。以下为 `git diff --name-only 9b91950eaa8cd55c852d06b17c867fb1edd89100...HEAD` 在 M3 的输出，本报告仅新增 `docs/dispatch/reports/p35-3dv2-hero-shinjuku.md`。

```text
packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/shinjuku.glb
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/P3.5-3D-V2-W2-S1.md
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/aerial.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/anchors.json
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/generate.py
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/lane.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/near.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/platform.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/shinjuku.blend
```

## 2. Milestones Completed

- [x] M1 · `bffea1473dd45f38af0a0bfcdb6b804c251f960c` · 核对 SJ-06–10、CP-06/08，分开桥心与下穿口。核对 W1-S4 R1 的 16 m 板梁、±7.6 m 墩位、6 m 棚架和 3.42 m 吊高。
- [x] M2 · `df8fafd869c80b31e0b4b6e274c4c7d8accfe92d` · 用原有梁、墩、钢柱与棚架装配青梅街道下穿、横丁入口与 14 番线三跨。制作两行暗屏、方钟枢轴、时机显示器、梯架和灯具接口。
- [x] M3 · `d131d2715491f5a47bf33c1d102af9bd080f803d` · 检查三种 v1 模块实例、内嵌贴图、吊件与材质槽，回读街角、巷道、站台和鸟瞰。

[派单草案](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/P3.5-3D-V2-W2-S1.md) · [本地证据](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/anchors.json) · [Blender](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/shinjuku.blend) · [GLB](../../../packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/shinjuku.glb)

[近景](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/near.png) · [巷口](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/lane.png) · [站台](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/platform.png) · [鸟瞰](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/aerial.png)

### 坐标与证据

只读 feat/p35-3dv2-sources @ d07b7469994d9dd260d22bedf8ea0764ae125e4b 中 docs/3d-research/v2-hero-anchors-and-corridors.json。未合入。以 SJ-08 作局部原点，EPSG:6677 为 IX。GLB 米制右手系 X 东、Y 上、Z 南，X = ΔeastM、Z = −ΔnorthM。Blender 为东、北、上。地面 groundElevationTpM 未用于模型高度。没有现场实测，来源精度为台账估算。

|本地类别|证据与限制|
|---|---|
|水平位置|所用点保留 ID、偏移与不确定度。节点 Y=0 只标识水平投影。|
|结构|模型内安装基准，高度仅供构图。|
|设备|节点与网格对应，connected=false。|
|运行|无可靠定位，railTopElevationM、platformDepthM、stop、doorAlignment 均为 null。doorSyncAllowed=false，既有折返中心线未用于建模。|

SJ-08 桥心与 CP-06 下穿口相距约 16.1 m，二者均保留。SJ-09/10 只约束街道大致方向。横丁参照 SJ-06/07 北南端，巷口和店面非实测。大ガード使用 v1 的 16 m 跨、梁底 −1.2 m、墩心 ±7.6 m。七组横排、路面至梁底 4.5 m 仅为示意。CP-08 处独立站台样段 18 m，未补造中间线路。棚架每跨 6 m，吊件参考高 3.42 m。ATOS、timing 两类暗窗保留可替换槽 ATOS_window_off、timing_window_off。hour/minute/second 是沿 Z 轴的独立空枢轴，无静态时间、假发车信息或站台门。回读后已修正车道线重叠和副屏遮挡。仍有重复店面及断开的街景边界。

P3.5-3D-V2-W2-S3 置换清单（Gemini 负责共享件）· Service_yoke、Timing_bracket、rack_end、luminaire、lamp_socket → 吊架、时机显示器支架、梯架和灯具。钢构与桥墩沿用 v1。 不提交共享库、车辆或运行代码。

## 3. Verification Results (Real Runs Only)

Blender --version 返回 5.3.1。私有站点目录执行下列命令，最终退出码 0。正式树重生成时从该站源码目录运行，去掉末尾的 `--` 和其后的私有阶段包路径参数。重生成会重写本单模型和审片图。

```powershell
$bl = 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $bl -b --factory-startup -t 8 --python-exit-code 1 -P generate.py -- 'E:\SENKIRO\worktrees\integration-phase-3.5-3d\packages\rail-3d-assets'
& $bl -b --factory-startup 'shinjuku.blend' --python-exit-code 1 --python-expr "import bpy; d=bpy.data; assert not d.libraries and all(i.packed_file and i.size[0] for i in d.images if i.source=='FILE'); assert bpy.context.scene.unit_settings.system=='METRIC'; print('OPEN_OK',len(d.objects),len(d.meshes))"
```

- 从脚本反复生成。核对 GLB 2.0 头、长度、Draco L8/Q16、三角面、关键材质、无外部 URI、无动画、无节点缩放、锚点导出与回读坐标误差小于 0.1 mm（仅序列化误差）。Blender 回读后核对实例三角面总量，Cycles CPU 6 samples 实渲四帧 1280×800。无外部库或丢图。
- 589,472 B，9 网格、53 节点、17 空挂点、35 材质、6 内嵌图。独立 78,654 三角面，含实例 352,810。只读引入 oguard、pier、canopy，场景内共用网格，未另存三份原 GLB。首次系统缩略图写入失败，关闭文件预览后复跑正常。 以旧套件 2,621,440 B 作为本轮单箱检查上限，非 V2 正式预算。
- 已执行 git diff --cached --check 及每笔 git log -1 "--format=%(trailers)"。未执行 Khronos 独立验证、全仓测试、实机帧率/显存、60fps 录屏、运行接线或人工验收。

## 4. Contract Requests

无。局部类别和挂点名仅为交接约定，未冻结世界坐标或接口。

## 5. Open-Source & Honesty Self-Check

- [x] 无密钥、外部原图、运营商品牌图案或 raw 数据。水平点 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，保留 ODbL 1.0 署名和衍生数据库同许可义务，详见 anchors.json。
- [x] 对照同一 W0-S1 的 v2-pbr-hdri-manifest.json，Poly Haven CC0 的 asphalt_02、concrete_pavement、rusty_metal_02 及四时段 HDRI 仅作 W1 备选，未下载入库或复测链接。外部图片检索限流，未作新增实拍比对。
- [x] 全部屏面及设施仅为模型，未接实时数据或虚构测量、时刻与信号。

## 6. Resume Instructions

待主控明确 W1 三单合入及放行。接手窗口 Codex GPT-6.3 Astra 先在上述树核对干净状态与本报告的 M3 祖先，按主控提供的基线核对站城坐标、地形和高程，再替换 S3 共享件、对接 W1 材质和 KTX2/AO、运行挂点及自由相机。取得停车和门位证据前保持禁用。重新审片、测预算，交主控和 Morii 核看。不得自行合入、推送或改看板。新提交保留作者身份，正文空行后只加以下行。

Co-authored-by: Codex <267193182+codex@users.noreply.github.com>
