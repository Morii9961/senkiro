# Dispatch Report — P3.5-3D-W1-S3 · E235-000 车辆与单窗段客舱

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p35-3d-blender-e235` → `integration/phase-3.5-3d`，仅本地提交，由 P3.5-3D-Coord 核验、合并及推送。
- **Base Commit**: `06e76dd569ff3dc92ac4a671f2fb51e650980492`，开工时与 3D 集成树一致。工作树 `E:\Workteree\SENKIRO\p35-3d-blender-e235`，分支正确，`git status --porcelain=v1 -b` 仅有分支行。
- **Head Commit**: `dcedf2bdfec599c610a9323988672ee22f02e6a5`（本报告提交前的交付代码 HEAD，报告提交后的 SHA 见回执）。
- **Model Used**: Codex（会话可见 GPT-6）。派单标识为 Codex GPT-6.3 Astra，当前环境未显示该具体子型号，无法独立确认。

## 1. Owned Paths Check

YES。以 `git diff --name-only 06e76dd569ff3dc92ac4a671f2fb51e650980492...HEAD` 核对，以下为同目录逐项归组，另加本报告。未改 rolling-stock 源文件、功能线、主检出、根配置或锁文件。

- `packages/rail-3d-assets/` 下的 `package.json`、`tsconfig.json`、`tsconfig.build.json`、`vitest.config.ts`、`src/index.ts`、`src/manifests/e235.ts`、`tests/e235-glb.test.ts`。
- 同包 `blender-src/e235/` 下的 `geometry.py`、`exterior.py`、`cabin.py`、`distance.py`、`generate.py`、`review.py`。
- 同包 `assets/glb/e235/` 下六件 GLB，文件名见下表。
- `docs/dispatch/reports/p35-3d-blender-e235.md`。

## 2. Milestones Completed

- [x] M1 `57980051ed47dc5940f31bd181ce72aa9dae30c0` 建包及头、中车 LOD0，独立门叶与转向架，保留 10 号车替换面板。
- [x] M2 `b4bd524b59a977ce528ffb36e67de889b0e281d0` 独立客舱、LOD1 共享部件和 LOD2 全列。
- [x] M3 `dcedf2bdfec599c610a9323988672ee22f02e6a5` 发布清单与测试，回读后校正轮轨接触和横向包络，逐图检查。
- 每笔提交均运行 `git log -1 '--format=%(trailers)'`，只加 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`。

### 交付计量与节点

按每个节点引用的索引数除以 3 汇总，共享轮对、吊环和远景车体按出现次数计。中间车保守计入两套互斥侧墙及两弓。均为 glTF 2.0、Draco L8/Q16、米制 Y-Up、单位缩放。总计 **414,176 B / 1,572,864 B**，最大件 123,420 B。

| 文件 | 三角面 | 字节 / 冻结上限 | 节点数 | 节点自检通过项 |
|---|---:|---:|---:|---|
| e235-lead-lod0.glb | 18,978 | 123,420 / 368,640 | 33 | 16 门叶、双架四轮对、单台居中 AU737、驾驶室、灯组、前行先 UV、后幌 |
| e235-mid-lod0.glb | 17,862 | 117,364 / 327,680 | 32 | 16 门叶、双架四轮对、居中 AU737、双幌、主备弓、标准与 10 号侧墙 |
| e235-lead-lod1.glb | 3,536 | 22,696 / 122,880 | 2 | 根与 body_shell，固定闭门，烘入顶点色 |
| e235-mid-lod1.glb | 3,798 | 29,972 / 97,280 | 6 | 根、车体、两套互斥侧墙、独立主备弓，闭门 |
| e235-consist-lod2.glb | 5,454 | 32,524 / 81,920 | 12 | 根与 car_1 至 car_11，每车一个图元，单车最高 608 面 |
| e235-cabin-bay.glb | 10,620 | 88,200 / 266,240 | 29 | 双侧窗墙和单层内玻璃、8 内门叶、座椅扶手、10 个共网格吊环、灯带、双侧屏幕 UV |

### 尺寸和装配

尺寸与来源分级见 [W0-S3 JSON](../../3d-research/e235-dimensions.json) 和 [规格 §2–5](../../3d-research/e235-spec-and-doors.md)。头车体 19,570 mm、中间车体 19,500 mm，车钩距 20,000 mm，转向架中心距 13,800 mm、固定轴距 2,100 mm，轮径 860 mm，车宽 2,950 mm，地板和车顶分别距轨顶 1,130 和 3,620 mm。受电弓升起高度 5.18 m 为造型假定，接触线位置须由轨道系统匹配。

- 单车原点为车钩中心距中点的轨顶投影，+X 向前、+Z 向右。内环 11→1，1 号车绕 Y 轴旋转 π，门侧也须跟随换向。LOD2 整列原点在 6 号车中心，子节点按 20 m 节距放置，弯道上按车分别取姿态。
- 头车与 10 号车 D1–D4 局部门心为 [6720, 2470, -2470, -7410] mm，其余为 [7410, 2470, -2470, -7410] mm。左右各 `door_L1_a/b … door_L4_a/b`、`door_R1_a/b … door_R4_a/b`。以闭门时父坐标系 position.x 加 `extras.slideX × 开度`，a 为 +0.65、b 为 −0.65 m，勿沿旋转后的叶片自身轴移动。客舱仅有对应的 `cabin_door_{L,R}{2,3}_{a,b}`。
- LOD0/1 中间车默认场景含 `side_standard`。仅 10 号车取 scenes[1] 的 `side_car10` 替换该节点，LOD0 再将两侧 D1 的四扇门闭合位置各减 0.69 m。按 `e235Formation` 控制 `pantograph_main`（3/6/9）及 `pantograph_reserve`（6 折备），首尾切换头尾灯。LOD2 已按车号烘入。
- 标准中间车中央 X = ±3.60 m 暗端封口。仅固定侧窗时按需挂一份，隐藏宿主 `mat_e235_glass_ext`。内侧 `cabin_glass_inner_L/R` 用 `mat_cabin_glass_inner`，alpha 0.14。WebGL 端需按视觉规范关深度写入、保留深度测试并设 renderOrder 10。门表为近似值，不能据此开放实站同步开门。

## 3. Verification Results (Real Runs Only)

Windows Blender **5.3.1** Release，`blender-v5.3-release`，构建 2026-12-08 02:50:58，hash `6dba84d904e6`。在工作树根目录用 PowerShell 复现，以下各项终版退出码均为 0。

```powershell
pnpm install --frozen-lockfile
$blender = 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $blender --version
& $blender --background --factory-startup --python-exit-code 1 --python packages/rail-3d-assets/blender-src/e235/generate.py
& $blender --background --factory-startup --python-exit-code 1 --python packages/rail-3d-assets/blender-src/e235/review.py
pnpm --filter @senkiro/rail-3d-assets typecheck
pnpm --filter @senkiro/rail-3d-assets test
pnpm check
pnpm build
```

- 开工安装 pnpm 10.33.0，未新增依赖。日常构建直接消费已提交资产，无需 Blender。包内 8/8 通过，根 check 和 build 均 15/15，分别有 14 项 Turbo 缓存命中，新包均实际执行。
- Khronos Validator 临时运行退出 0。各件 0 error / 0 warning，信息级 UNSUPPORTED_EXTENSION 与 UNUSED_OBJECT，Draco 内容另由 Blender 实际解码。

```powershell
npm exec --yes --ignore-scripts --package=gltf-validator@2.0.0-dev.3.10 -- node -e "const v=require(require.resolve('gltf-validator',{paths:process.env.PATH.split(';')})),fs=require('fs'), dir='packages/rail-3d-assets/assets/glb/e235/'; for(const f of fs.readdirSync(dir)){v.validateBytes(new Uint8Array(fs.readFileSync(dir+f))).then(({issues:i})=>{console.log(f,i.numErrors,i.numWarnings,[...new Set(i.messages.map(m=>m.code))]); if(i.numErrors)process.exitCode=1})}"
```

- 另用 Blender `--python-expr` 在回读网格上对头车、标准中间车、10 号车和客舱的门叶做扫掠包围盒与固定面包围盒相交检查，接触容差 0.5 mm，退出 0。轮缘最低点在轨顶 0.2 mm 容差内。
- 迭代中首版中间车面数超限与首次轮轨断言各退出 1，已分别缩减细分、修正轮周采样。早期包类型检查因缺 Node 类型退出 1，采用仓库 Vitest 项目配置后通过。初图曾有背景挡车、备用面板隐藏、外玻璃遮挡，修正验收布景与导入装配后重新出图。

### 四机位与客舱核看

Blender Cycles / AgX，1920×1080，使用 JSON 的 V1–V5 原坐标、竖直 FOV 和示意验收场景。灰模为中灰 0.5 加线框，玻璃保留透明表现。已逐张打开 15 张图。自动审批因照片不入库要求拒绝了含图的提交，图像留在本机仓库外 `C:\Users\Morii\.codex\visualizations\2026\12\13\01a26e73-6f75-7482-8375-6433123004e1\e235-inspection`。复现脚本现默认写到系统临时目录下的 `senkiro-e235-inspection`，仅更改输出路径后未重复拍摄。

| 图名（各有 -grey.jpg / -material.jpg） | 核看结论与补拍 |
|---|---|
| V1 · 1.5 m | 双叶中心胶条连续，门玻璃边缘清楚。V1-open.jpg 外移补拍可见绿色点阵和两侧不等分窗，全开时门叶已收入户袋。 |
| V2 · 5 m | 圆角绿框从上部深浅像素过渡到下方亮绿，黑面罩、高位灯组、空白行先位、雨刷与车钩可辨。原机位下缘裁到排障器，轮轨另用解码顶点核验。 |
| V3 · 20 m | 10 号车居中，9、11 号车分列两端，单台空调与两枚窄窗清晰。V3-joint.jpg 近看 10/11 号连接，20 m 节距减去两端各 9.75 m 得 0.50 m 车体间隙，贯通幌连续。 |
| V4 · 100 m | V4-lod1.jpg 与 LOD2 同机位，门带和车窗节律一致，静帧无明显色跳。原机位看不全 220 m，V4-full.jpg 另拍全编组。 |
| V5 · 固定侧窗 | 默认左窗及 V5-right.jpg 右窗均可透过单层玻璃看到模拟站台。中挺偏心、吊环在视平线上方，窗框和内衬未见漏空。 |

## 4. Contract Requests

无新增契约请求。此单验证资产与静帧。原始 LOD0 与客舱为保留可动节点和 PBR 槽拆分了图元，规格中的合批后 draw call 目标仍需 W2-S3 在 WebGL2 合批并实测。未验证浏览器动态透明排序、运行中 LOD 跳变、四时段实景或站台联动。

## 5. Open-Source & Honesty Self-Check

- [x] 原创几何、程序化顶点色及占位屏，2026-12-13，按仓库 AGPL-3.0-only 发布。无受限照片、商标、广告、密钥、原始数据或外部模型。撤回可按清单移除 E235 资产及对应导出。
- [x] 功能线仅以 `git show feat/p35v2-vehicles:packages/rolling-stock/models-src/train_mesh.py` 查阅工艺。未引入外部代码和素材。
- [x] 验收轨道与站台仅为渲染夹具，不包含在 GLB 中。不虚构班次、实测站位、票价或乘车记录。
