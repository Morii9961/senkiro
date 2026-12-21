# Dispatch Report — P3.5-3D-V3-W1-S4

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3dv3-fleet-station`
- **Base Commit**: `eced5e05e83e0f1d45b1de09c75f45714d534b81`
- **Head Commit**: `4a1fe755acd64cd3a8b4ff0b5aecfb1765f3c486`（资产与验证脚本，报告单独提交）
- **Model Used**: Codex（GPT-6），Blender 5.3.1 Windows Release `6dba84d904e6`
- 工作树 `E:\Workteree\SENKIRO\p35-3dv3-fleet-station`。开工时分支、基线与目录匹配，工作区干净。未合并、未推送。

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- `git diff --name-only eced5e05e83e0f1d45b1de09c75f45714d534b81...HEAD` 至 M3 的输出如下。报告提交仅增加 `docs/dispatch/reports/p35-3dv3-fleet-station.md`。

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
packages/rail-3d-assets/src/manifests/v3-fleet-station.ts
packages/rail-3d-assets/tests/v3-fleet-station.test.ts
```

## 2. Milestones Completed

- [x] M1 `9ab36a855b28ffe22a0096dc6068ee175d35a469`。三件一体化整车、原创图形、独立回读与门叶行程检查。包原有 102 项测试通过。
- [x] M2 `3e185d231e8aaf85a9aa999a874aac0275808472`。三件标准跨、W2-S3 装配检查、强类型清单和 Vitest。斜撑端收回 24 m 边界，楼梯入口两侧分列支柱。包类型检查、109 项测试通过。
- [x] M3 `4a1fe755acd64cd3a8b4ff0b5aecfb1765f3c486`。按审片补吊环横杆连接、弹簧座、减振器安装销、贯通端支座和设备散热片，调整主控手柄与屏幕视线。侧显和乘务门压条嵌回 2.95 m 宽度内，重跑回读、审片与交付验证。

| GLB | bytes | 三角形 | 基准 |
| --- | ---: | ---: | --- |
| e235-v3-lead | 2596352 | 264198 | 轨顶，车体 19.57 m，鼻端 +X |
| e235-v3-mid | 2502136 | 272772 | 轨顶，车体 19.50 m，弓顶 5.18 m |
| e235-v3-car10 | 2458920 | 267892 | 轨顶，+X 端两扇窄窗 |
| jp-platform-bay-v3 | 2033384 | 349736 | 站台面，12 × 7.2 m |
| jp-platform-stair-escalator-v3 | 1872760 | 325454 | 站台面，12 × 7.2 m |
| jp-viaduct-truss-v3 | 198928 | 35184 | 轨顶，24 m |

六件合计 11,662,480 B，每件均小于 16 MiB。三角形数为导出后各 mesh primitive 的索引数除以三。全套右手米制，+X 前进，+Y 向上，+Z 向右。

### 运行时接入

- `src/manifests/v3-fleet-station.ts` 导出 `v3Cars`、`v3StationModules`、`v3DoorNodes`、`v3SharedMounts` 等。保留现有包入口，未接入 Web。按 20 m 车钩节距组车，1 号车绕 Y 旋转 π，转向架局部 X 为 ±6.9 m。门位取自 [仓库 E235 规格 §3](../../3d-research/e235-spec-and-doors.md)，1 位门从 +7.41 m 内移至 +6.72 m，适用于先头车及 10 号车。门位是代表性几何，真实站门同步仍需独立停车标与站门实测数据。
- 每车 16 扇独立门叶。保存初始 `x0`，用 `x0 + extras.strokeX * t*t*(3-2*t)` 驱动，`t` 在 0 到 1 之间，a/b 分别为 +0.65 / −0.65 m。GLB 未烘焙时间线，门窗、胶边和金属叶共用父变换。消费端按 `extras.castShadow` 为不透明子网格开启投影，透明材质 `mat_v3_train_glass` 使用单层双面 BLEND，避免在阴影通道画实心玻璃。
- 客室地板 Y=1.13，座距 0.46 m。落座示例眼点 (−0.218, 2.297, 1.024)，驾驶室 (8.437, 2.631, −0.483)。`cab_master_controller` 绕局部 Z 旋转。双 MFD、门上双 LCD、行先显示均有 UV。示意表盘为 DEMO，行先为试运行。
- 标准跨两侧均保留站台边缘。四种 ATOS 互斥，共用 `socket_atos`。时钟、时刻显示、复示器、桥架、通话器、急停、售货机、垃圾桶有各自挂点。信号机装在高架。站名、柱牌、长椅挂点留给运行时。W2-S3 其余 8 件含地面灯杆、灯头、两种高架、独立客室、转向架和两件整列车，依原锚面使用，避免把整列车或第二座桥叠进站台。
- 楼梯井底 `socket_station_explorer` 为 (−4.164, −3.84, 0)。站内切换、碰撞控制、轨道与连续接触线由下游装配。盲道凸点采用 5 mm 高、12/22 mm 顶底直径、60 mm 点距及 75 mm 条距，参考[国交省 JIS T 9251 形状图](https://www.mlit.go.jp/common/001461610.pdf#page=64)。通用模组不代表任何一站的施工图或无障碍验收。

## 3. Verification Results (Real Runs Only)

本机未将 Blender 加入 PATH，用完整路径执行 `--version`。预挂树初始无 node_modules，`pnpm install --offline --frozen-lockfile --ignore-scripts` 退出 0，依赖全部离线复用。首次安装提示 rail-3d-pipeline 的 dist/cli 尚未生成，未变更锁文件。

- Blender 独立进程 `audit.py` 退出 0。解码车体长 19.569982 / 19.5 / 19.5 m，宽 2.950000 / 2.950049 / 2.949998 m。车长按地板以上的鼻端计算，前钩面 X=10 m。48 扇门叶整段行程包围盒与固定三角形包围盒无交叠，中线 0.64 m 宽通道检查通过。各车横向射线分别只命中两侧各一片玻璃，轮底与弓顶通过高度检查。
- `audit_station.py` 退出 0。解码跨长 12 / 12 / 24 m。逐件导入 13 个 W2-S3 GLB，装到指定挂点，用三角网格 BVH 与站台或高架相交检测。检测时沿安装面法向外移 1 mm 排除接触面，未发现相交。图 14 为原坐标装配，含一款 ATOS。清单与测试覆盖全部 21 个旧键和原锚面。
- Khronos `gltf-validator@2.0.0-dev.3.10` 退出 0，6/6 各 0 错、0 警。信息项含 UNSUPPORTED_EXTENSION、UNUSED_OBJECT、NODE_EMPTY、IMAGE_NPOT_DIMENSIONS。校验器不解码 Draco，实际几何另由 Blender 验证。导出固定 L8/Q16，Vitest 校对场景参数、每个 primitive 的扩展与 DRACO 数据头。压缩等级取自导出器，未声称能由位流反推。
- `pnpm check` 退出 0，Biome 及 20/20 类型检查任务通过（最终复跑命中 17 项缓存）。`pnpm --filter @senkiro/rail-3d-assets test` 退出 0，10 文件 109 项通过。`pnpm build` 退出 0，20/20 任务通过（最终复跑命中 17 项缓存）。Vite 提示部分分块经 minify 后仍超过 1800 kB。与审片并行的一次复跑中，既有 `procedural-city.test.ts:59` 超过 5 s（108/109），保留 `test.log`。渲染后用同一命令单独复跑，未改超时配置，见 `test-final.log`、`build-final.log`、`check.log`、`validator.log`。
- 未执行浏览器实机帧率、StationExplorer 联动或真实站台开门验收。未改运行时，整车和站台为原创代表造型，设备位置与驾驶台布局未按厂方 CAD 实测复核。未代替 Morii 签署审美验收。

### 审片与复现

证据目录 `E:\Workteree\SENKIRO-evidence\2026-12-21\p35-3dv3-fleet-station\`。独立 Blender 5.3.1 进程从交付 GLB 导入，Cycles GPU，1600 × 1000，40 samples，关闭自适应采样。使用中性棚拍地面和灯光，保留资产材质。16 张 PNG 已逐张目视核看。

| 文件编号 | 观察 |
| --- | --- |
| 01-quarter、02-front | 斜视可读侧面行先、点阵和设备分区，正视可见双雨刷、灯组、车钩与排障器。 |
| 03-through、05-seated | 窗外可透视灰座和绿背，坐姿可见弯扶手、行李架、吊环、灯带和中吊海报。 |
| 04-cab、16-controller | 驾驶位两块仪表可辨，近侧手柄在画面左缘。补充斜视展示主控旋转 23° 后的位置。 |
| 15-partial、06-open | 同机位半开、全开。门叶与玻璃同步移入门袋，净口无残片。 |
| 07-bogie、11-pantograph、12-offset | 分别核看弹簧安装座和轮对、弓头滑板、10 号车异端门与双小窗。 |
| 08-platform、13-canopy、14-fixtures | 空跨可见排水与盲道细部，棚下可见桥架、双管灯、喇叭和铆接柱。装配图可见时钟、ATOS 空屏与柱挂件。 |
| 09-stair、10-viaduct | 导视与楼梯入口无遮挡，扶梯梳齿和楼梯止滑条可分辨。高架可见两侧管槽、隔音墙和门架。 |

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

无需恢复。交由主控核验分支与仓外审片。
