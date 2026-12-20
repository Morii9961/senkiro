# Dispatch Report — P3.5-3D-V2-W2-S2 · 涩谷八公口与十字路口

## R2 · 2026-12-20

- **Status**: `READY_FOR_MERGE` · 本地资产与回读审片完毕。Morii 视觉验收、主控集成和运行时叠景核看待办。下方 R1、首轮记录均为历史状态。
- **Branch**: `feat/p35-3dv2-hero-shibuya` · **Worktree**: `E:\Workteree\SENKIRO\p35-3dv2-hero-shibuya`
- **Base Commit**: `cd7fc07ca278cae7bd2c6fbf62ee648f9eab9d10`。开工清洁 HEAD `338bdbc83c81f33d2192379ccf7542d66371e1f7`，仅同步基线至 `27d6082112bec25341795997ba23c367891d944c`，无共同作者行。
- **Head Commit**: `af03adfc452a8ea1c1b77955bd0393869f403d00`（M3，随后仅提交本报告，含报告的最终 SHA 见回交消息）。
- **Model Used**: Codex（GPT-6）。非合并提交逐笔核验 Git trailers，仅 Codex。未向集成线合并、未推送。

### 1. Owned Paths Check

YES。与 `cd7fc07...HEAD` 的差异包含首轮和 R1 的离线文件。以下为完整清单，R2 独立增量可用 `git diff --name-status 27d6082...HEAD` 复核。未改包入口、共享清单、场景、Web、新宿、锁文件或主检出。

<details>
<summary>git diff --name-only cd7fc07...HEAD</summary>

```text
docs/dispatch/reports/p35-3dv2-hero-shibuya.md
packages/rail-3d-assets/assets/glb/v2-hero-shibuya/shibuya-hero.glb
packages/rail-3d-assets/blender-src/v2-hero-shibuya/ODbL.md
packages/rail-3d-assets/blender-src/v2-hero-shibuya/P3.5-3D-V2-W2-S2.md
packages/rail-3d-assets/blender-src/v2-hero-shibuya/R1.md
packages/rail-3d-assets/blender-src/v2-hero-shibuya/R2.md
packages/rail-3d-assets/blender-src/v2-hero-shibuya/aerial.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/anchors.odbl.json
packages/rail-3d-assets/blender-src/v2-hero-shibuya/bake.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/before-near.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/before-reverse.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/check_r1.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/gate.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/generate.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/generate_r1.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/generate_r2.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/near.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/perimeter.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/aerial.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/gate.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/near.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/perimeter.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/reverse.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/shibuya.blend
packages/rail-3d-assets/blender-src/v2-hero-shibuya/review.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/review_r2.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/shibuya.blend
packages/rail-3d-assets/blender-src/v2-hero-shibuya/ways.odbl.json
packages/rail-3d-assets/src/manifests/v2-hero-shibuya.ts
packages/rail-3d-assets/tests/v2-hero-shibuya.test.ts
```

</details>

### 2. Milestones Completed

- [x] M1 `762139602ffad20c9963a792f747d89bd0d0b701`。隔离 ODbL 数据，新增离线图集、场景和细部生成，沿用 R1 地标轮廓。八公像按 SB-02 定位。QFRONT 曲面分 24 段，单独的 `QFRONT_media_6500K` 贴图自发光槽强度 2.1，暖光橱窗独立。色温为配色目标。
- [x] M2 `5f487f65203d6c88022aab5f3c1368ea862ac413`。移除旧两份 GLB，生产目录仅 `shibuya-hero.glb`，2,592,452 B，余量 28,988 B。304,070 三角面、39 网格、54 节点、47 材质、4 内嵌图。Draco L8/Q16 由生成器指定。清单与单测核验挂点、坐标、体积、压缩与门禁字段。
- [x] M3。格式化两份 ODbL 文件并与 R1 原始 JSON 做深比较。新增[独立审片脚本和复现说明](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/R2.md)，完成以下实跑。

### 3. Verification Results

|实际命令或步骤|退出码|核验内容|
|---|---:|---|
| `git merge --no-edit integration/phase-3.5-3d`、`pnpm install --frozen-lockfile --ignore-scripts` |0、0|安装有 pipeline CLI 在构建前尚不存在的 bin 警告，锁文件未改|
|离线贴图烘焙、Blender 5.3.1 导出并清空后回读|0、0|初版超预算退出 1，优化贴图后最终导出通过。核对所有 primitive 的 Draco、三角面回读、贴图打包、挂点位移、无外链 URI、无 scale/matrix|
|Blender 5.3.1 独立进程 `review_r2.py`|0|12 张 1600 × 1000 PNG，Cycles。从生产 GLB 导入，不替换材质|
|Khronos `gltf-validator@2.0.0-dev.3.10` validateBytes|0|0 errors，0 warnings。310 infos 中 308 条 UNUSED_OBJECT、1 条 IMAGE_NPOT_DIMENSIONS、1 条 UNSUPPORTED_EXTENSION。校验器不解码 Draco，几何由 Blender 独立回读|
| `pnpm --filter @senkiro/rail-3d-assets test` |0|M1 90/90。M2 渲染同时进行时 `procedural-city.test.ts:59` 超时退出 1，渲染结束原命令重跑 8 文件 93/93，未调超时|
| `pnpm --filter @senkiro/rail-3d-assets typecheck` |0|资产包类型检查|
| `pnpm check` |0|首次因两份 ODbL JSON 格式退出 1。格式化后与 R1 深比较一致，复跑 通过，20/20 类型检查任务，0 缓存命中|
| `pnpm build` |0|20/20 构建任务，0 缓存命中|

全程独立 `TURBO_CACHE_DIR=E:\Workteree\SENKIRO\p35-3dv2-hero-shibuya\.turbo\p35-3dv2-hero-shibuya-cache`。仓外证据目录为 `E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-hero-shibuya\`，含命令日志、`khronos.json` 和下列终版审片。未做实机帧率或 Web 接线验收。

|逐张目视核看|结果|
|---|---|
|near.png|五岔中心望曲面屏，城市剪影、上屏和透视暖窗可分辨|
|reverse.png|南横道、桥下通路、树列、门头与施工边线可见|
|gate.png|检票机列、悬吊导视、熄屏 ATOS 与售票机可见。初版偏暗，补灯后复核|
|perimeter.png|金属肋、窗带、道玄坂字样及完整几何冠标可见|
|aerial.png|五组横道、停止线、车道箭头、树冠与屋顶机组可见|
|dusk_night.png|太阳强度为零，暗天空下主屏、时刻天气、暖窗仍独立可见|
|hachiko.png|青铜坐姿、双耳、项圈、尾部和石座铭牌可见|
|entrance.png|「渋谷駅 ハチ公口 / Shibuya Sta. Hachiko Exit」日英可读，顶棚桁架、导向带可见|
|magnet.png|东北角两面灯箱、屋顶灯牌、明暗玻璃分层可见|
|signal.png|横臂遮阳罩、透光灯镜、行人图标及分段灯条可见|
|yamanote.png|箱梁边缘、铆钉、轨枕、双轨、门架及接触线可见|
|ginza.png|拱棚、钢梁、双轨及橙色护罩第三轨可见|

### 4. Contract Requests

无。SB-01 固定在 EPSG:6677 (−12027.085, −37766.120)，地面 TP 15.2 m，GLB 东、上、南为正方向，单位米。300 m 盒中心为局部 (86.836, 0, 61.801)，西界 X=−63.164。109 圆筒中心约 X=−132.1，保留原位西延街景和 7 m 透明渐隐边。未改运行时裁剪盒，实际 PLATEAU 底图在西延段可能叠楼，须在接线阶段复核。图集部分重复、远景立面简化，未复原人车流或实地广告。

### 5. Open-Source & Honesty Self-Check

- [x] R2 未提交凭证、受限原片、第三方品牌图标、字体文件、原始瓦片、仓外审片图或依赖。© OpenStreetMap contributors, ODbL 1.0，见[离线数据与归因](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/ODbL.md)及 R1 的 PLATEAU 2025 加工依据。
- [x] W2-S3 对齐轨距、线间距及供电方式。8 / 15 m 仅为构图高度。`railTopElevationM: null, stop: null, doorAlignment: null, doorSyncAllowed: false`。未推断运营事实。
- [x] 活动图形、天气时刻、信号灯与检票状态均为静态示意。无虚构票价或有效票券。未验证运行时 Bloom、实时 ATOS 或联动。

## R1 · P3.5-3D-V2-W2-S2 · 2026-12-19

- **Status**: `BLOCKED` · M1–M3 本地完成，首轮视觉不通过。R1 待 Morii 核看及主控 W1 放行，未合并、未推送。
- **Branch**: `feat/p35-3dv2-hero-shibuya` · **Worktree**: `E:\Workteree\SENKIRO\p35-3dv2-hero-shibuya`
- **Base Commit**: `a8ae7835e186ce2db3b7968757203ff1a83b0f94` · **Head Commit**: `14d2af081694b72525d93a87c1160dbc72be6d76`（M3 资产，随后仅本回执）
- **Model Used**: Codex GPT-6.3 Astra High（本地会话元数据 gpt-6.3-astra / high）
- **ownedPaths**: `packages/rail-3d-assets/blender-src/v2-hero-shibuya/**`、`packages/rail-3d-assets/assets/glb/v2-hero-shibuya/**`、`docs/dispatch/reports/p35-3dv2-hero-shibuya.md`。YES。各提交 `git diff --cached --check`、`git log -1 "--format=%(trailers)"` 与 `git diff --name-only a8ae783...HEAD` 退出 0。
- [先看首轮与 R1 对照](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/R1.md#同机位回读审片) · [R1 过程与复核](#r1-m3--glb-与审片) · Contract Requests 无。

<details>
<summary>R1 文件清单</summary>

```text
docs/dispatch/reports/p35-3dv2-hero-shibuya.md
packages/rail-3d-assets/assets/glb/v2-hero-shibuya/r1/shibuya.glb
packages/rail-3d-assets/blender-src/v2-hero-shibuya/R1.md
packages/rail-3d-assets/blender-src/v2-hero-shibuya/before-near.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/before-reverse.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/check_r1.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/generate_r1.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/aerial.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/gate.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/near.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/perimeter.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/reverse.png
packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/shibuya.blend
packages/rail-3d-assets/blender-src/v2-hero-shibuya/review.py
packages/rail-3d-assets/blender-src/v2-hero-shibuya/ways.json
```

</details>

## 首轮记录（历史，R1 续记在后）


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

---

## P3.5-3D-V2-W2-S2 · 视觉返工 R1（以下接续，首轮视觉未通过）

2026-12-19 19:52 UTC+8 恢复。原树、分支、ownedPaths 和 Model Used 同上，R1 Base / 恢复 HEAD 为 `a8ae7835e186ce2db3b7968757203ff1a83b0f94`。未发现其他占用或索引锁。首轮 815d895 保留。Status: BLOCKED，等视觉复核及 W1 放行。

M1 已保留 review.py 与 before-near.png、before-reverse.png。已看 WALK IN TOKYO ch [8 月 (6) 00:00](https://www.youtube.com/watch?v=nlLQsZhQTfM&t=0s) 及 [8 月 (5) 29:22](https://www.youtube.com/watch?v=6W1QgnSr1iI&t=1762s)，正反向均在 2026 年 8 月下旬。脚本从 815d895 回读旧 GLB。恢复前进程的退出码不可取，勿重复覆盖。待保全证据、核对图像，再做 M2 几何、M3 重导与回读。风险包括站前改道、未知标高、网络资料易变。只链接外部影像。Contract Requests 无。

### R1 M1 · 资料与对照

[实拍时间、许可、地图和 PLATEAU 批次](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/R1.md)。已目检两张首轮图。首次 Node 直接载入 Draco 失败（1），用本机 Three.js 自带解码器按 CommonJS 读取两块 LOD1，内存换算完成（PowerShell 内联 python -X utf8 -，0）。无新增依赖。下一步按 ways.json 建路口，保留审片脚本。

### R1 M2 · 初次几何候选

M1 `66c91fc9e4b1241809313d37cc5dcbbf6ab42e15`。单独入口 `generate_r1.py`，首轮 generate.py、blend、GLB、图均原样保留。重建道路和岛端、站口及北向闸机、QFRONT 双屏、109、周边街墙、桥洞和施工层。Blender 5.3.1 已导出新 GLB 并打印 READBACK OK，审片尚在进行。下列命令在源码目录打开保存后的工程，退出 0，OPEN_OK 39 25。下一步检查五张回读图、修可见问题，再记录最终 M3 候选。

```powershell
& $bl -b --factory-startup -t 2 r1/shibuya.blend --python-exit-code 1 --python-expr "import bpy; d=bpy.data; assert not d.libraries and not any(i.source=='FILE' and not i.packed_file for i in d.images); assert bpy.context.scene.unit_settings.system=='METRIC'; assert not any(m.validate(verbose=True) for m in d.meshes); print('OPEN_OK',len(d.objects),len(d.meshes))"
```

### R1 M3 · GLB 与审片

M2 `715382eb02b06aca5a18d27a42e57bf2858b3391`。初次五帧审片后补齐广场接缝、站口板缝和检修门、街角檐下层次、信号横臂和远处街墙，修正起重机支撑、109 圆筒底部穿插。最终 [工程](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/shibuya.blend) 与 [独立 GLB](../../../packages/rail-3d-assets/assets/glb/v2-hero-shibuya/r1/shibuya.glb) 分别放在原目录下的 r1 子目录，保留初版入口。首轮图只读旧 815d895 生成，R1 图来自重新导入的 Draco 文件。

|位置|首轮|R1|实拍|可见差异与局限|
|---|---|---|---|---|
|A 八公广场朝西北|[首轮](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/before-near.png)|[R1](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/near.png)|[00:00](https://www.youtube.com/watch?v=nlLQsZhQTfM&t=0s)|独立宽盒改为折面屏壳、双屏与右侧退面，补中央街入口及左邻弧屏。前景横杆遮上屏一角，广告留空，底层窗格仍规整。|
|B 西南角朝东偏南|[首轮](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/before-reverse.png)|[R1](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/reverse.png)|[29:22](https://www.youtube.com/watch?v=6W1QgnSr1iI&t=1762s)|规则十字改为偏斜南横道，右侧隔离带，左侧低桥洞，蓝黄围面下为站口，闸机转入内部。塔楼比例、树冠和工地仅近似。|

[广场至入口](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/gate.png) · [西望 109](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/perimeter.png) · [路口俯视](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/r1/aerial.png) · [来源、许可与时间戳](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/R1.md)

2026-12-19 补看 [涩谷区观光协会 Instagram](https://www.instagram.com/play_shibuya/) 公开网格和 [12 月 3 日冬季灯饰帖封面](https://www.instagram.com/play_shibuya/p/Dge-QLxHOpw/)。不是同月画面，出现登录提示即止。没有提取或转存。JR [混杂提示](https://www.jreast.co.jp/estation/stations/pdf/202502_808_notice.pdf) 只说明分流，不能用来量测站口。

#### 实跑记录

工作树内 `packages/rail-3d-assets/blender-src/v2-hero-shibuya` 目录，Blender 路径同首轮。按执行顺序记录。复跑会改写对应轮次出图，已留存时无需重跑。

```powershell
& $bl -b --factory-startup -t 2 --python-exit-code 1 -P review.py
python -m json.tool ways.json | Out-Null
& $bl -b --factory-startup -t 2 --python-exit-code 1 -P generate_r1.py
$expr = Get-Content -Raw -Encoding UTF8 check_r1.py
& $bl -b --factory-startup -t 2 --python-exit-code 1 --python-expr $expr
```

- review.py 退出码在中断时丢失，两张 1280 × 800 首轮图均已读取核看。JSON 检查实际从仓根传完整相对路径，0。
- generate_r1.py 初次 0，修正后二次运行已输出 READBACK OK。M2 所列打开命令再次执行为 0，OPEN_OK 41 27。27 网格，41 节点含 14 个断开挂点，22 材质，0 图片，115,342 三角面，711,624 B。Draco L8/Q16，未引用外部资源。旧 2.5 MiB 限额只供局部检查。
- 另用 Blender 直接读最终 GLB，内联 `$expr` 原文存 [check_r1.py](../../../packages/rail-3d-assets/blender-src/v2-hero-shibuya/check_r1.py)，退出 0，CHECK_OK。模型南、北、西、东、对角端点距离分别约 28.59、14.98、17.75、16.36、31.92 m，条纹投影两端对称误差 < 1 cm。上下两块有效面回读尺寸与标称相差 < 5 mm。阈值只验导出一致性，非实景精度。

最终生成进程退出 0，PROOFS OK R1。两次均用 Cycles CPU、2 线程、4 samples、5 张 1280 × 800 图。已核看 A/B、站口、109、俯视。109 底部穿插已修，外围街道远端仍空。

#### 许可、差距与恢复

- 本地原创网格及盲道、街具、树木，无密钥、外部贴图、视频帧或原瓦片。© OpenStreetMap contributors，ODbL 1.0。出典：3D都市モデル（Project PLATEAU）渋谷区（2025年度）（国土交通省・渋谷区）を加工して作成。登记和加工方法见 R1.md。未安装软件，未重置额度。
- 视觉待 Morii。实景机位、树冠、建筑背面、路面坡度、工地与桥面标高均未实测。地面仍平，远楼窗带重复，店招与屏幕无广告内容，缺人车，八公像仅基座。JR、银座桥面的 8、15 m 是构图值，车门同步关闭。模型不证明 2026 年 8 月具体交通管制或可通行性。
- 未接 W1、共享件、运行时、动态屏、AO/KTX2、实机帧率或 Web 入口。未跑全仓构建、测试、Khronos 独立验证或人工验收。此轮用户入口为独立 Blender 工程及导出 GLB。
- Contract Requests 无。恢复时在本树核对 `git status -sb` 与下述 M3 候选，先打开 R1.md 和 r1/shibuya.blend 复核 A/B。收到视觉意见后只续原单。W1 和主控未放行前保持独立，不动集成树、看板或共享文件。署名规则同首轮。
