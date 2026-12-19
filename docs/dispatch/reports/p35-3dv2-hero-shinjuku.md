# Dispatch Report — P3.5-3D-V2-W2-S1 · 新宿大ガード与 14 番线

## R1 · 原单续作（以下首轮回执保留为历史记录，首轮视觉未通过）

- **Status**: `BLOCKED`，独立返修中，W1、接口和人工验收未放行。
- **Branch**: `feat/p35-3dv2-hero-shinjuku`，专属树 `E:\Workteree\SENKIRO\p35-3dv2-hero-shinjuku`
- **Base Commit**: `4d1f806fd30b54a52cb32b61e2df8b28755b8186`
- **Head Commit**: 开工时同 Base，尚无 R1 模型候选。
- **Model Used**: Codex GPT-6.3 Astra High（会话 turn_context 记录 gpt-6.3-astra / high）。
- **ownedPaths**: `packages/rail-3d-assets/{blender-src,assets/glb}/v2-hero-shinjuku/**` 与本报告。保留首轮提交和署名。

### M1 · 可恢复证据

开工时树干净。19:50 后恢复核对 HEAD 未变，仅 before 下三张本会话旧帧未提交，未发现并发写入。Blender 5.3.1 -b --factory-startup -t 4 从首轮 GLB 回读，复用 generate.py 的 Cycles 设置，三帧退出 0。眼点、目标均为本地 GLB 米，镜头单位 mm。仅做方向及形态对照，无相机标定。

```python
    ("walk",(11,1.72,-17.4),(-15,1.65,-17.7),23),
    ("arcade",(-22.0,1.73,16.75),(-26,2.45,20.2),20),
    ("west",(-55,1.7,-4),(-15,4,0),28),
```

- [旅行記 03:19](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=199s) 2025-12-06 发布，拍摄日未知。西行，车道在左，黑色竖栏、方灯、横向深色梁、右侧白色分板、路中白绿围挡。施工外观限当帧，永久结构未明。[03:49](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=229s) 出口栏杆截止、红褐路缘带及宽斑马线。
- 同片 [05:09](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=309s) 街角低棚、后排高楼。[05:24](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=324s) 面西偏南，左侧绿色入口牌退入连棚，侧柱和节庆灯串。[05:34](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=334s) 巷内球灯、突出灯箱和右侧机柜。[05:44](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=344s) 一侧开放柜台。未复制广告、店名和临时装饰。
- [ちょっと道草 04:57](https://www.youtube.com/watch?v=3mo3HNfN3d8&t=297s) 作者标注 2024-12，13/14 站台楼梯口，黄绿两列间可见双坡顶、浅色交叉撑、纵管与双侧灯列。不能由此定位 CP-08 或推出当前门位。
- [新宿区 2024-11](https://www.city.shinjuku.lg.jp/whatsnew/pub/2024/1120-01.html) 记录西侧铁路旁墙绘修复，不复制作品；[散歩の達人 2025-03 第 1 问](https://san-tatsu.jp/articles/386495/) 记载合计十车道。Instagram 检索未获可看现场贴，未绕过登录。旧片 yMXk15vw-xk 不作现状证据。无外部原图入库。
- 恢复点：保留 before 三帧，核对西立面后改本箱几何，另存 R1 输出，再回读审片。未证实高程与运行字段保持 anchors.json 原值，W1 前不动集成、共享件和接口。

### M1 · 白天交叉核查

- [第 1 问现场照](https://san-tatsu.jp/assets/uploads/2025/02/28132713/1740716823-00369eeaffdc72e4daecaa48a9577f1f-750x500.jpg)（2025-03 刊发，拍摄日未标明）已看。由西向东，绿梁分段，两个内支座前缘有黄黑斜纹，左端浅色短跨，防护栏、接触网桁架、背景棕色格窗塔楼。与[桥梁档案](https://warpal.sakura.ne.jp/yamanote/09juku/2oume.htm)三跨描述相符。档案全景为 2009-11，北至南 15.64、15.30、18.00 m，北步道约 4 m，九线。只参考结构比例，施工期与现状不能等同。
- [新宿区修复前照片](https://www.city.shinjuku.lg.jp/content/000411496.jpg) 已看，侧路墙顶有外挑托架，非正面车道。地图全景初次返回无影像。三张旧渲染已查看，west 是首轮单孔，walk 在旧边界外，arcade 眼点被旧墙遮住。后两张只用于暴露旧布局错误，另保留首轮 near、lane、aerial、platform 原视角。
- M1 输出为本报告和 `before/{west,walk,arcade}.png`。图像均为自有模型渲染。后续成果隔离在各自目录的 r1 子目录。

### M2 · 独立返修

- M1 `c35f1588c8c3bd3ebf46e909ac7f4cb603c68d70`。R1 仅在两处 r1 子目录另存，首轮脚本、四图、GLB、Blender 和 anchors.json 保留。模型入口为 [r1/shinjuku.blend](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/shinjuku.blend) 与 [r1/shinjuku.glb](../../../packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/r1/shinjuku.glb)。
- 实看[警视厅交通调查第 217 页，No.6012，2024-11-12](https://www.keishicho.metro.tokyo.lg.jp/about_mpd/jokyo_tokei/tokei_jokyo/ryo.files/02_kousatenkubu.pdf#page=217) 西交叉口东臂 D。图示北向上，由北往南的车道组合为 3 / 2 / 2 / 3，分隔依次 1.2 / 0.6 / 1.0，外侧空间 8.6 / 4.2。按图中数值建西口断面，暂以平行等宽向内延伸。该横断面不证明桥下各处线形、现行管制或车流。仅模拟东臂与过街，未建完整四向路口。
- 取消旧 16 m 单孔和挡道侧块，重建错斜三跨、两内墩列、北侧短跨、垫座、腹板横肋、斜撑、护栏和上方九组轨线示意。以车道隔离带为主，模型按道路法向分界 Z = −21.5 / −6.1 / 7.8 / 25.52，不能当作历史跨径复测。偏斜取自 SJ-06→07 巷道趋势，桥宽、纵坡、构件尺寸、接触网和竖向均为示意；未把临时围挡固化为永久墩。CP-06 仍只是旧水平参考，不强制吸附。
- 横丁入口较 SJ-06 向南退约 5 m，处在标注的 8 m 水平不确定范围内。连棚、柱列、机柜、门楣、悬灯和柜台按观察分层，楼群为视线遮挡示意，不是 PLATEAU 或真实店铺复刻。站台沿用三跨 v1 canopy，增设交叉撑、吊管与卡箍，未擅改母件屋面坡向或把旧画面当作当前站台门证据。
- Blender 5.3.1 低分辨率试导出与回读 7 帧退出 0，观察后修复招牌朝向、棚柱遮挡，新增步道灯与表面颗粒。正式导出已通过脚本 AUDIT；独立 Blender 打开返回 BLEND_OK 32 13 8，核对米制、无外链库、内嵌图、关键网格、三棚、17 空挂点、水平锚点、运行禁用项。下一步收齐 R1 正式帧回读和审片结果，不用重做旧帧。

## 以下为首轮存档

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
