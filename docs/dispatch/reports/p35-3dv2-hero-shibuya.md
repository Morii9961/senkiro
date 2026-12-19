# Dispatch Report — P3.5-3D-V2-W2-S2 · 涩谷八公口与十字路口

- **Status**: `BLOCKED`（首轮建模已交，待 W1 合入及主控放行）
- **Branch**: `feat/p35-3dv2-hero-shibuya`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3dv2-hero-shibuya`
- **Base Commit**: `9b91950eaa8cd55c852d06b17c867fb1edd89100`（integration/phase-3.5-3d，开工及切树前干净）
- **Head Commit**: `815d895e84bfa5b1a866c9ae6779b9870aeec825`（M3 模型候选，本报告单独提交）
- **Model Used**: GPT-6.3 Astra High（本会话元数据 gpt-6.3-astra / high）

## 1. Owned Paths Check

YES。按授权先在会话私有目录制作并验证，再迁入独立工作树。旧轮已中断，两次确认后才写 Git。派单草案随模型源码保存，未改动主控目录或看板。以下为 `git diff --name-only 9b91950eaa8cd55c852d06b17c867fb1edd89100...HEAD` 在 M3 的输出，本报告仅新增 `docs/dispatch/reports/p35-3dv2-hero-shibuya.md`。

```text
packages/rail-3d-assets/assets/glb/v2-hero-shibuya/shibuya.glb
packages/rail-3d-assets/blender-src/v2-hero-shibuya/P3.5-3D-V2-W2-S2.md
packages/rail-3d-assets/blender-src/v2-hero-shibuya/aerial.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/anchors.json
packages/rail-3d-assets/blender-src/v2-hero-shibuya/gate.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/generate.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/near.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/perimeter.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/shibuya.blend
```

## 2. Milestones Completed

- [x] M1 · `e8f9dab5670e06fb269a42570b537f0176cf7bac` · 核对 SB-01–09，保留 109 和银座线东侧高架为外围参考。区分建筑中心、闸口、站台派生点与结构层号。
- [x] M2 · `e925bfaa8ec02f545b335bd7595815aafca5ebe2` · 制作八公口檐口、闸机组、广场与五道斑马线。按山手线、银座线分层示意，制作 QFRONT 与 109 轮廓。
- [x] M3 · `815d895e84bfa5b1a866c9ae6779b9870aeec825` · 检查独立高架截面、灯具与材质槽，回读路口、八公口、外围轮廓和鸟瞰。

[派单草案](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/P3.5-3D-V2-W2-S2.md) · [本地证据](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/anchors.json) · [Blender](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/shibuya.blend) · [GLB](../../../packages/rail-3d-assets/assets/glb/v2-hero-shibuya/shibuya.glb)

[近景](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/near.png) · [八公口](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/gate.png) · [109](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/perimeter.png) · [鸟瞰](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/aerial.png)

### 坐标与证据

只读 feat/p35-3dv2-sources @ d07b7469994d9dd260d22bedf8ea0764ae125e4b 中 docs/3d-research/v2-hero-anchors-and-corridors.json。未合入。以 SB-01 作局部原点，EPSG:6677 为 IX。GLB 米制右手系 X 东、Y 上、Z 南，X = ΔeastM、Z = −ΔnorthM。Blender 为东、北、上。地面 groundElevationTpM 未用于模型高度。没有现场实测，来源精度为台账估算。

|本地类别|证据与限制|
|---|---|
|水平位置|所用点保留 ID、偏移与不确定度。节点 Y=0 只标识水平投影。|
|结构|模型内安装基准，高度仅供构图。|
|设备|节点与网格对应，connected=false。|
|运行|无可靠定位，railTopElevationM、platformDepthM、stop、doorAlignment 均为 null。doorSyncAllowed=false，既有折返中心线未用于建模。|

SB-01 取路口 way 中心，SB-02 只示基座，SB-03 八公口的挑檐、拉杆、灯槽、闸机为细部样段。SB-04 为派生点。SB-05→04 与 SB-06→07 仅作山手及银座方向，桥面局部 8/15 m、柱距和站棚包络均为构图值，非层号换算或真实交叉关系。SB-08（109）与 SB-07 是建议框外参考，109 保留外围圆筒轮廓。SB-09 立面朝路口，屏幕熄灭。无品牌贴图。站台缺乏独立 ATOS、时机显示器定位，未强置。修正斜向条纹重叠，鸟瞰含外围轮廓。局部路面截断，尚无完整站城或地形。

P3.5-3D-V2-W2-S3 置换清单（Gemini 负责共享件）· Yamanote、Ginza → 高架截面及墩梁。street_mast_*、lamp_socket、gate_lamp、rack_end → 灯杆、灯具与梯架。 不提交共享库、车辆或运行代码。

## 3. Verification Results (Real Runs Only)

Blender --version 返回 5.3.1。私有站点目录执行下列命令，最终退出码 0。正式树重生成时从该站源码目录运行，去掉末尾的 `--` 和其后的私有阶段包路径参数。重生成会重写本单模型和审片图。

```powershell
$bl = 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $bl -b --factory-startup -t 8 --python-exit-code 1 -P generate.py -- 'E:\SENKIRO\worktrees\integration-phase-3.5-3d\packages\rail-3d-assets'
& $bl -b --factory-startup 'shibuya.blend' --python-exit-code 1 --python-expr "import bpy; d=bpy.data; assert not d.libraries and all(i.packed_file and i.size[0] for i in d.images if i.source=='FILE'); assert bpy.context.scene.unit_settings.system=='METRIC'; print('OPEN_OK',len(d.objects),len(d.meshes))"
```

- 从脚本反复生成。核对 GLB 2.0 头、长度、Draco L8/Q16、三角面、关键材质、无外部 URI、无动画、无节点缩放、锚点导出与回读坐标误差小于 0.1 mm（仅序列化误差）。Blender 回读后核对实例三角面总量，Cycles CPU 6 samples 实渲四帧 1280×800。无外部库或丢图。
- 153,964 B，19 网格、33 节点、14 空挂点、16 材质、0 图片，23,345 三角面。 以旧套件 2,621,440 B 作为本轮单箱检查上限，非 V2 正式预算。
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
