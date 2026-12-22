# Dispatch Report — P3.5-3D-V3-W1-S4

- **Status**: `READY_FOR_MERGE` (R2)
- **Branch**: `feat/p35-3dv3-fleet-station`
- **Base Commit**: `eced5e05e83e0f1d45b1de09c75f45714d534b81`
- **Head Commit**: `dbe4d437848cbf662e7b38fd2412adc51b40418b`（资产与验证脚本，报告单独提交）
- **Model Used**: Codex（GPT-6），Blender 5.3.1 Windows Release `6dba84d904e6`
- 工作树 `E:\Workteree\SENKIRO\p35-3dv3-fleet-station`。开工时分支、基线与目录匹配，工作区干净。未合并、未推送。

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only eced5e05e83e0f1d45b1de09c75f45714d534b81...HEAD` 至 R2 的累计资产路径如下，另含交接报告 `docs/dispatch/reports/p35-3dv3-fleet-station.md`。

```text
packages/rail-3d-assets/assets/glb/v3-fleet/e235-v3-car10.glb
packages/rail-3d-assets/assets/glb/v3-fleet/e235-v3-lead.glb
packages/rail-3d-assets/assets/glb/v3-fleet/e235-v3-mid.glb
packages/rail-3d-assets/assets/glb/v3-station/jp-platform-bay-v3.glb
packages/rail-3d-assets/assets/glb/v3-station/jp-platform-stair-escalator-v3.glb
packages/rail-3d-assets/assets/glb/v3-station/jp-viaduct-truss-v3.glb
packages/rail-3d-assets/blender-src/v3-fleet-station/art.ps1
packages/rail-3d-assets/blender-src/v3-fleet-station/audit.py
packages/rail-3d-assets/blender-src/v3-fleet-station/audit_station.py
packages/rail-3d-assets/blender-src/v3-fleet-station/fleet.py
packages/rail-3d-assets/blender-src/v3-fleet-station/kit.py
packages/rail-3d-assets/blender-src/v3-fleet-station/review.py
packages/rail-3d-assets/blender-src/v3-fleet-station/station.py
packages/rail-3d-assets/blender-src/v3-fleet-station/steel.py
packages/rail-3d-assets/blender-src/v3-fleet-station/trim.py
packages/rail-3d-assets/src/manifests/v3-fleet-station.ts
packages/rail-3d-assets/tests/v3-fleet-station.test.ts
```

## 2. Milestones Completed

- [x] M1 `9ab36a855b28ffe22a0096dc6068ee175d35a469`。三件一体化整车、原创图形、独立回读与门叶行程检查。包原有 102 项测试通过。
- [x] M2 `3e185d231e8aaf85a9aa999a874aac0275808472`。三件标准跨、W2-S3 装配检查、强类型清单和 Vitest。斜撑端收回 24 m 边界，楼梯入口两侧分列支柱。包类型检查、109 项测试通过。
- [x] M3 `4a1fe755acd64cd3a8b4ff0b5aecfb1765f3c486`。按审片补吊环横杆连接、弹簧座、减振器安装销、贯通端支座和设备散热片，调整主控手柄与屏幕视线。侧显和乘务门压条嵌回 2.95 m 宽度内，重跑回读、审片与交付验证。

- [x] R1 从首轮报告 `aa08d51b57fd5e33d7606ad1fa3eb9a886bafd11` 增量修订，保留 `REJECT_NEEDS_R1` 前的全部提交。六件重新导出，标准跨和高架与首轮二进制相同。首轮材质复审后进入 R2。
- [x] R2 从 `a710090cedf7981cb8dfd25f604a0f4ba68fcb59` 增量提交。保留全部历史、路径与锚点。三件整车重新导出，三件站台及高架 GLB 与该基线相同，六件全部回读并重拍。没有改动总装写区。

### R1 参考与修订

- 参考[东京综合车辆中心实拍](https://ntmuseum.blog.fc2.com/blog-entry-931.html)、[RailFile 先头车侧面](https://railfile.jp/east/car/2015/03/tc_e235-1.html)与仓库 `blender-src/e235/exterior.py` 第 215–324 行。按工单尺寸建立 2.95 × 2.66 m 外廓、R395 mm 肩角、2.89 × 2.526 m 前唇、2.728 × 2.323 m 内缘和 2.60 × 0.96 m 独立风挡。纯绿侧边每边 81 mm。黑绿点阵只铺在风挡下方。双低位刮片与正视右侧竖刷分节点，贯通深灰裙板按折线拆面，保留中间车钩和管线。
- 对照[侧显实拍](https://commons.wikimedia.org/wiki/File:Yamanote-line-e235-led.gif)，按工单选择 JY、山手線和英文的静态排版。前、侧屏分别生成 UV 点阵，每侧中央一块 630 mm 屏。135 mm 灯腔独立白光矩阵，红尾灯默认熄灭。门楣单独采样渐变，门扇下缘过渡到钢色，车檐恢复金属。单层侧窗加入绿膜与清漆反射。车下改为两侧错位、内收的检修柜、百叶和储气筒。AU737 罩体随车顶起拱，含格栅外包约 4.38 × 2.03 × 0.36 m。
- 对照[驾驶台照片](https://www.tetsudo.com/report/557/)和[客室端隔墙](https://tetsudoulab.com/e235-shanai/)。主控手柄移至独立低台，开关嵌装，隔墙补横梁、两侧展望玻璃和有窗推拉门。受电弓平衡杆改接外伸销轴。扶梯端部使用连续弧段和不锈钢入口护罩，踏面、踢面与前缘分色。
- 照片仅供目视参照，部分角度只取得预览分辨率，未把照片或厂标嵌入模型。方向幕内容按工单组合，实拍显示随运行状态变化。外形尺寸、门位和功能节点可复测。未获得全套制造图，未验证每处设备均与某一实车编组逐毫米一致。

### R2 不锈钢、玻璃与外装

- `steel.py` 原创生成两组 2048 × 2048 线性数据贴图。每组的 G/B 通道分别控制粗糙度与金属度，另有一张切线空间微法线图。拉丝方向沿车长，腰部拼缝下方采用微颗粒喷砂纹。高光和明暗随天空、地面、灯带及相机角度变化。窗带、门框与上檐采用拉丝面，腰板及下围采用较深的喷砂面，配焊缝、折边和导雨槽。
- 单层侧窗为 BLEND 深绿玻璃，Alpha 0.41、IOR 1.52、清漆权重 0.78。陶瓷釉黑边、铝中挺、密封条和金属压边均为几何。门叶的黑胶缝、压边及防夹提示与玻璃同动。初次检查发现中间车门压边与外胶条包围盒交叠约 0.002 mm。外胶条中心移到 |Z|=1.467 m，厚度改为 14 mm，名义滑动间隙 3.5 mm。保留原全程检测精度。
- 补两组倒 L 形天线、信号罩、检修步板、空调固定脚。钢顶向前罩背弧过渡，端部下梁收进绿色包角。每侧两组带镀铬边的红、琥珀色透镜。乘务门有竖扶手、脚踏凹槽、锁板、侧窗滑框及通风百叶。排障器补检修盖、紧固件、折边、制动软管塞门及电气连结器。
- 依据 [RailFile トウ01 侧面编成](https://railfile.jp/east/formation/2022/03/e235-01b.html)及[鉄道ファン编组记录](https://railf.jp/news/2015/03/24/090000.html)，三种示例标示分别为 11 号车 クハE235-1、9 号车 モハE235-1 和 10 号车 サハE235-4620。车号、门序、轮椅和婴儿车图例、优先席、弱冷房、紧急开门与防夹标示由 `art.ps1` 绘制。前面显示 `1021G`、`01`、JY、内回り及山手線双语名称。按工单制作静态展示，未核实某日车次与编成的实际对应关系。未复制第三方模型、贴图或商业标志。

| GLB | bytes | 三角形 | 基准 |
| --- | ---: | ---: | --- |
| e235-v3-lead | 20907732 | 386588 | 轨顶，车体 19.57 m，鼻端 +X |
| e235-v3-mid | 20241276 | 348156 | 轨顶，车体 19.50 m，弓顶 5.18 m |
| e235-v3-car10 | 20226848 | 345788 | 轨顶，+X 端两扇窄窗 |
| jp-platform-bay-v3 | 2033384 | 349736 | 站台面，12 × 7.2 m |
| jp-platform-stair-escalator-v3 | 2003020 | 348724 | 站台面，12 × 7.2 m |
| jp-viaduct-truss-v3 | 198928 | 35184 | 轨顶，24 m |

六件合计 65,611,188 B。`v3AssetProfile.maxBytes` 为 `null`，生成端与测试端均移除体积上限，保留 GLB 结构长度检查。三角形数为导出后各 mesh primitive 的索引数除以三。全套右手米制，+X 前进，+Y 向上，+Z 向右。

### 运行时接入

- 固定车体名义宽度 2.95 m。安装件单独计入净空。先头车外扶手最外侧 |Z|≈1.534 m，中间车与 10 号车透镜 |Z|≈1.486 m。总装请按实际附件外包检查站台门与沿线设备。在整列中复用同一模型时，号车、车号及服务显示会重复。运行时按车区分需由总装另行接入。

- `src/manifests/v3-fleet-station.ts` 导出 `v3Cars`、`v3StationModules`、`v3DoorNodes`、`v3SharedMounts` 等。保留现有包入口，未接入 Web。按 20 m 车钩节距组车，1 号车绕 Y 旋转 π，转向架局部 X 为 ±6.9 m。门位取自 [仓库 E235 规格 §3](../../3d-research/e235-spec-and-doors.md)，1 位门从 +7.41 m 内移至 +6.72 m，适用于先头车及 10 号车。门位是代表性几何，真实站门同步仍需独立停车标与站门实测数据。
- 每车 16 扇独立门叶。保存初始 `x0`，用 `x0 + extras.strokeX * t*t*(3-2*t)` 驱动，`t` 在 0 到 1 之间，a/b 分别为 +0.65 / −0.65 m。GLB 未烘焙时间线，门窗、胶边和金属叶共用父变换。消费端按 `extras.castShadow` 为不透明子网格开启投影，透明材质 `mat_v3_train_glass` 使用单层双面 BLEND，避免在阴影通道画实心玻璃。
- 客室地板 Y=1.13，座距 0.46 m。落座示例眼点 (−0.218, 2.297, 1.024)，驾驶室 (8.437, 2.631, −0.483)。`cab_master_controller` 绕局部 Z 旋转。双 MFD、门上双 LCD、行先显示均有 UV。示意表盘为 DEMO，前面行先为 JY 内回り 山手線 / YAMANOTE LINE，侧面节点 `sign_dest_side_L/R`。
- 标准跨两侧均保留站台边缘。四种 ATOS 互斥，共用 `socket_atos`。时钟、时刻显示、复示器、桥架、通话器、急停、售货机、垃圾桶有各自挂点。信号机装在高架。站名、柱牌、长椅挂点留给运行时。W2-S3 其余 8 件含地面灯杆、灯头、两种高架、独立客室、转向架和两件整列车，依原锚面使用，避免把整列车或第二座桥叠进站台。
- 楼梯井底 `socket_station_explorer` 为 (−4.164, −3.84, 0)。站内切换、碰撞控制、轨道与连续接触线由下游装配。盲道凸点采用 5 mm 高、12/22 mm 顶底直径、60 mm 点距及 75 mm 条距，参考[国交省 JIS T 9251 形状图](https://www.mlit.go.jp/common/001461610.pdf#page=64)。通用模组不代表任何一站的施工图或无障碍验收。

## 3. Verification Results (Real Runs Only)

本机未将 Blender 加入 PATH，用完整路径执行 `--version`。首轮预挂树初始无 node_modules，`pnpm install --offline --frozen-lockfile --ignore-scripts` 退出 0，依赖全部离线复用。首次安装提示 rail-3d-pipeline 的 dist/cli 尚未生成，未变更锁文件。

- 逐件与 `a710090` 的 GLB JSON 比较，六个原路径中节点数分别为 53、38、37、20、13、5。共 166 个节点，名称、平移、旋转、缩放、子节点和 extras 完全一致。三车嵌入的标贴图集均与最终 `labels.png` 字节一致。
- 逐车在 Blender 读回压缩 GLB 的四张钢材贴图。拉丝钢金属度 0.922，粗糙度 0.220–0.302。喷砂钢金属度 0.851，粗糙度 0.341–0.439。已查法线有变化且朝外。导出器提示合并纹理通道使用第一个采样器，两通道来自同一张图。Blender 初始化 HIP 库失败，渲染脚本选用了可用的 OptiX GPU。
- Blender 独立进程 `audit.py` 退出 0。解码车体长 19.569994 / 19.5 / 19.5 m，`body_shell` 宽均约 2.950010 m。车长按地板以上的鼻端计算，前钩面 X=10 m。48 扇门叶整段行程包围盒与固定三角形包围盒无交叠，中线 0.64 m 宽通道检查通过。各车横向射线分别只命中两侧各一片玻璃，轮底与弓顶通过高度检查。
- R1 初测发现两机位的左屏最下沿被台面遮住。台面和开关下移 43 mm 后，在 04 原位与 16 转柄 23° 两个眼点分别向左屏发射 9 × 7 条射线，含距离边缘 0.5 mm 的采样点。126 条首个命中对象均为 `cab_mfd_left`。
- `audit_station.py` 退出 0。解码跨长 12 / 12 / 24 m。逐件导入 13 个 W2-S3 GLB，装到指定挂点，用三角网格 BVH 与站台或高架相交检测。检测时沿安装面法向外移 1 mm 排除接触面，未发现相交。图 14 为原坐标装配，含一款 ATOS。清单与测试覆盖全部 21 个旧键和原锚面。
- Khronos `gltf-validator@2.0.0-dev.3.10` 退出 0，6/6 各 0 错、0 警。信息项含 UNSUPPORTED_EXTENSION、UNUSED_MESH_TANGENT、UNUSED_OBJECT、NODE_EMPTY、IMAGE_NPOT_DIMENSIONS。校验器不解码 Draco，实际几何另由 Blender 验证。导出固定 L8/Q16，Vitest 校对场景参数、每个 primitive 的扩展与 DRACO 数据头。压缩等级取自导出器，未声称能由位流反推。
- R2 最终 `pnpm check` 退出 0，Biome 与 20/20 类型检查任务通过。包测试 `pnpm --filter @senkiro/rail-3d-assets test` 退出 0，10 文件 110 项通过。断言覆盖 `maxBytes: null`、四张钢材数据贴图的分辨率、表面切线、玻璃 IOR 和清漆、随门贴花、风挡尺寸、三支雨刷、尾灯默认状态、单侧方向幕的位置和宽度，以及 AU737 外包尺寸。
- `pnpm build` 退出 0，20/20 任务通过。检查与构建各有 17 项命中缓存。Vite 提示有分块压缩后超过 1800 kB，并报告了插件耗时，未改 Web 分包配置。仓外日志为 `r2-validator.log`、`r2-check.log`、`r2-test.log` 和 `r2-build.log`。
- 未执行浏览器实机帧率、StationExplorer 联动或真实站台开门验收。未改运行时，整车和站台为原创代表造型，设备位置与驾驶台布局未按厂方 CAD 实测复核。未代替 Morii 签署审美验收。

### 审片与复现

R2 于本机 2026-12-22 更新原 18 张同名图并新增 19，沿用工单指定的 12 月 21 日目录。证据目录 `E:\Workteree\SENKIRO-evidence\2026-12-21\p35-3dv3-fleet-station\`。独立 Blender 5.3.1 进程从交付 GLB 导入，Cycles GPU，01–17 为 1600 × 1000，18 为 3840 × 1120，19 为 2560 × 1440，40 samples，关闭自适应采样。该基线不含 `day_puresky.hdr`，使用 Blender 多重散射物理天空、深灰粗糙地面与条形光源，保留导入的资产材质。19 张 PNG 已逐张目视核看。

| 文件编号 | 观察 |
| --- | --- |
| 01-quarter、02-front | 斜视可读侧面行先、点阵和设备分区，正视可见三支雨刷、灯组、车钩与排障器。 |
| 03-through、05-seated | 窗外可透视灰座和绿背，坐姿可见弯扶手、行李架、吊环、灯带、中吊海报和带玻璃的司机室隔墙。 |
| 04-cab、16-controller | 驾驶位两块仪表可辨，左屏下排完整，开关低于屏幕。斜视可见独立手柄台及旋转 23° 后的手柄。 |
| 15-partial、06-open | 同机位半开、全开。门叶与玻璃同步移入门袋，净口无残片。 |
| 07-bogie、11-pantograph、12-offset | 分别核看弹簧安装座和轮对、弓头滑板与外伸销轴、10 号车异端门与双小窗。 |
| 08-platform、13-canopy、14-fixtures | 空跨可见排水与盲道细部，棚下可见桥架、双管灯、喇叭和铆接柱。装配图可见时钟、ATOS 空屏与柱挂件。 |
| 09-stair、10-viaduct | 导视与楼梯入口无遮挡，左侧弧形扶手、入口护罩、扶梯梳齿和楼梯止滑条可分辨。高架可见两侧管槽、隔音墙和门架。 |
| 17-telephoto、18-side | 137 mm 正前观察窄框、风挡、点阵和前显，88 mm 正侧全车核对单块侧显、门位、车下设备和车顶空调。 |
| 19-hero-compare | 44 mm、眼高 2.44 m、车头右前 3/4 全车构图。可对比窗带高光、暗腰板、玻璃、裙板和顶缘。未取得 tokyo-subway-driver 原图相机参数，未做像素配准。 |

在本工作树根目录复现。重新生成会覆盖对应资产和同名仓外证据。

```powershell
$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv3-fleet-station\.turbo\p35-3dv3-fleet-station-cache'
$bl = 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
$src = 'packages/rail-3d-assets/blender-src/v3-fleet-station'
$out = 'E:\Workteree\SENKIRO-evidence\2026-12-21\p35-3dv3-fleet-station'
New-Item -ItemType Directory -Force -Path $out
& "$src/art.ps1" -OutputDir $out
foreach ($stage in 'fleet','station','audit','audit_station','review') {
  & $bl -b --factory-startup --python-exit-code 1 -P "$src/$stage.py" -- $out
  if ($LASTEXITCODE) { throw $stage }
}
npm exec --yes --ignore-scripts --package=gltf-validator@2.0.0-dev.3.10 -- node -e "const v=require(require.resolve('gltf-validator',{paths:process.env.PATH.split(';')})),fs=require('fs');(async()=>{console.log(v.version());for(const dir of ['v3-fleet','v3-station'])for(const f of fs.readdirSync('packages/rail-3d-assets/assets/glb/'+dir)){const {issues:i}=await v.validateBytes(new Uint8Array(fs.readFileSync('packages/rail-3d-assets/assets/glb/'+dir+'/'+f)),{maxIssues:2000});console.log(f,i.numErrors,i.numWarnings,i.numInfos,[...new Set(i.messages.map(m=>m.code))]);if(i.numErrors||i.numWarnings){console.log(i.messages.filter(m=>m.severity<2).slice(0,3));process.exitCode=1}}})()"
pnpm check
pnpm --filter @senkiro/rail-3d-assets test
pnpm build
```

## 4. Contract Requests (if any)

None。下游如需公开清单入口，由集成窗口统一处理。

## 5. Open-Source & Honesty Self-Check

- [x] 未提交 API 密钥、令牌、环境文件或 raw 数据。
- [x] 图形、网格与展览海报为原创，系统字体仅栅格化，未分发字体或第三方商业标志。
- [x] 未虚构车次、票价、车站或时刻。门位、设备和内饰为按仓库规格制作的代表模型。无票券生成。

## 6. Resume Instructions

从本报告提交继续，核对资产提交与 R2 仓外 19 张新图。优先比较 19 和 18 的不锈钢分区与原审片，核看 17 的下角、03 的玻璃、12 的标示、15 与 06 的门叶随动。保留 ATOS 空屏供运行时驱动。等待 Morii 复审，未授权合并或推送。
