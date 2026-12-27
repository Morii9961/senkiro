# P4-S5-E3 · E235-1000 转向架与车底设备

- 分支 `cx/p4-running-gear`，起点 `f9ee2d53bd2041d5c147b0743587dede1ad34899`，执行者 Codex。最终报告提交号由主控登记。
- 共享部件 `578ff783f34dd392c36797d892490a15f620ab08`，F-01 参数与机位 `a9e81ab73be68119dba4564cfba6fa6f54a9a2a1`。
- 证据根目录 `E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S5-E3\`，下文图片和日志均相对此目录。照片只作观察。

## 1. 写区

仅改 `packages/rail-3d-assets/blender-src/p4-fleet/` 下的 `common/{running_gear.py,running-gear.md,underframe.py}`、`e235-1000/{spec.json,shots.json}`，以及本报告和出包时的 `src/manifests/p4-fleet.ts` 中 `jr-east-e235-1000` 段。已查 Claude、Gemini 集成树的 common 目录，未见同名文件。按 lanes §4 冻结 README，英文用法与可直接复制的 JSON 见 [running-gear.md](../../../packages/rail-3d-assets/blender-src/p4-fleet/common/running-gear.md)。未修改 STATUS、测试、锁文件或运行时。

## 2. 里程碑和编成

A21 通过 `bogies.sideFrame` 选择有下沉梁心、宽轴箱上盖、轴臂、弹簧、牵引杆和抗蛇行减振器的侧梁，轮对绕独立轴心旋转。轮距按 gauge 横向放置，轮径控制轴高。A22 通过 `cabinets.L/R` 的对象项指定不等宽面板、通风片、横带或螺栓盖，圆头风缸复用原有 tank 的材质参数。旧数组和不含 sideFrame 的车仍走原函数。

### 2.1 实拍与比例

2026-12-26 查阅。先看 F-01 海侧两半正侧对照图上排，提取 1、9、10、4、5 号车的车底局部 `side-{lead,mid,mid-pantograph,green-4,green-5}-{1,2}.png`。旧对照图在 `E:\Workteree\SENKIRO-evidence\2026-12-25\p4-fleet-e235-1000-exterior\`，下排是上一轮模型，未作实拍。另复看既有灯组对照和下列原图。

| 来源 | 编成、日期、许可 | 用途 |
|---|---|---|
| [RailFile 海侧](https://railfile.jp/east/formation/2020/08/e235-1000_f-01b.html) | F-01，2020-08-19 试运转，© RailFile.jp，仅观察 | 正侧外形、编组、分段和比例 |
| [MaedaAkihiko](https://commons.wikimedia.org/wiki/File:SeriesE235-1000-F01.jpg) | F-01，2021-03-04，CC BY-SA 4.0 | 斜前、白灯在两外侧、下部暗色 |
| [しろかねたかなわ](https://commons.wikimedia.org/wiki/File:E235-1000-backface.jpg) | F-01，2020-06-08，CC0 | 红灯各一块，位于前照灯内侧、幕的左右两端 |

- 以原侧图约 59.5 px/m、局部图放大约两倍作初值。在 1260 px 宽的 `side-mid-1.png` 中，轴心约在 x=300、554，轮顶到底约 104 px。按原参数轴距 2.10 m、直径 0.86 m 交叉换算得横纵均约 121 px/m。轴距、轮径和普通车中心距 13.8 m 沿用，未获得本番台工程图。绿色车中心距 14.15 m 沿用正侧推算。精度受暗部轮缘与比例基准影响，读数约 ±2–5 px，不能视为制造尺寸。
- 以轨顶 y≈178 为零，高度按 (178−y)/121 估算，梁端 y≈74–104，厚度约 0.25 m，模型肩部至轴位 0.21 m，外端另有减振筒。轴心外盖半径约 16–18 px，取 0.146 m。风缸 x≈778–951、y≈67–129，推得约 1.43 × 0.51 m，模型长 1.42 m、直径 0.498 m。以近侧转向架中点 x≈427、车体坐标 +6.9 m 为锚，风缸中心为 6.9−(865−427)/121≈3.28 m，模型为 3.31 m。先头车后端两级箱体外廓约 120 px，模型总跨约 1.03 m。尺寸按可见轮廓取整，并给相邻设备留空。
- 正侧图缺少深度。背侧延用原布置并局部镜像，牵引装置、箱体深度、螺栓数量、管线和隐藏的电机均为示意。近黑色按钢面与轮缘的相对明度选，真实色号为 `null`。不复制铭牌文字、商标、社章或徽标。2026 年实际检修后的布置未核实。
- 灯组维持 [原报告 §9–11](p4-fleet-e235-1000.md) 的每侧 4×4、白灯亮上两行、尾灯 24×48、正面 336×48、侧面 128×32。车身蓝米色带、1427S 普通横須賀行默认屏与内装未改。原图用于比对灯位，不据此改车次。未复核当天运行分配。

### 2.2 F-01 基本编成

+X 朝久里浜。受本单五件约束，以下是拼列映射，代表车号、座席和设备不会随复用自动替换。

| 号 | 实车 | GLB | 范围 |
|---|---|---|---|
| 1 | クハE234-1001 | lead.glb | 原型 |
| 2 | モハE234-1301 | mid.glb | 借用 9 |
| 3 | モハE235-1301 | mid-pantograph.glb | 借用 10 |
| 4 | サロE234-1001 | green-4.glb | 原型 |
| 5 | サロE235-1001 | green-5.glb | 原型 |
| 6 | モハE234-1201 | mid.glb | 借用 9 |
| 7 | モハE235-1201 | mid-pantograph.glb | 借用 10 |
| 8 | サハE235-1001 | mid.glb | 仅占位，拖车与 9 号电动车驱动不同 |
| 9 | モハE234-1001 | mid.glb | 原型 |
| 10 | モハE235-1001 | mid-pantograph.glb | 原型 |
| 11 | クハE235-1001 | lead.glb | 转 180°，端部设施沿用 1 号 |

### 2.3 间隙修正与固定贴图输入

`1bf4c8beb6ac05c62ff603cd00313618da43dbcd` 修正两辆绿色车端部设备箱，增加默认关闭的风缸弯管。9 号车正侧图中主风缸两端各有一根管线向上接入底板，按约 17 px 换算，弯管向外 0.14 m。小风缸左端参考 `side-mid-2.png`，取 0.12 m。较短风缸的轴心抬高 20 mm，让吊带和 Y=0.894 m 处车底搭接。弯管背面和接头尺寸未核实。

- 修正前 4、5 号车后端大箱靠车轮一端 X=−8.535 m，轮对后缘 −7.075−1.05−0.43=−8.555 m，纵向重叠 20 mm。箱心由 −8.86 移至 −8.93 m，箱轮纵向相隔 50 mm，相邻小箱净距 45 mm。见 `preflight.log` 与 `clearance.log`。只比较静止包络，未核实曲线偏转。
- `fixed_inputs.py` 逐个 GLB 只读取 PNG。如果同系列同名 PNG 字节不同则停止。分别取阪急 9300、E233-0 的 2026.12.25-1 和 E235-1000 的 2026.12.26-1。输入保留在 `fixed-<车系>`，保留新生成的 `art-<车系>` 作对照。不读取旧网格作为建模输入。
- `pixels.log` 逐图解码差异为阪急 poster2 / lcd_ad 各 24 / 3 像素，E233 labels / decals / speed 各 2 / 120 / 8 像素，E235 labels / ad2 / ad3 / ad1 / lcd_ad / lcd_promo 各 10 / 7 / 7 / 14 / 7 / 7 像素。与旧报告记录的文字抗锯齿波动相似，具体成因未核实。复现要求固定 PNG，无法保证重跑 GDI+ 贴图脚本也逐字节相同。

## 3. 验证记录

| 范围 | 退出码 | 结果 |
|---|---:|---|
| 首窗口 pnpm install --frozen-lockfile --prefer-offline --ignore-scripts、三款 art.ps1、两份 Python AST、Biome format | 0 | 安装时 city compiler 尚未构建，有 bin 警告 |
| 首窗口 npx vitest run --maxWorkers=2，包内直跑且设 SENKIRO_PACKS_DIR | 0 | 13 文件 169 项，0 跳过，读的是旧版包 |
| 首窗口 pnpm check、pnpm build | 0 | 各 28/28，均早于 1bf4c8b 及新清单 |
| 首窗口启动检查、等待 | 70、71 | 旧规则余量不足，未启动 Blender。旧 7 GB 与线内锁已从脚本移除 |
| 第二窗口 fixed_inputs.py、pixels.ps1、preflight.py | 0 | 分别固定 20、32、31 张 PNG，像素差异及几何修正见 §2.3 |
| 第二窗口 dimensions.py | 0 | 5 款参数 × 2 组轮径、轴距、轨距，检查七个节点、轮对父级、轴心、踏面和构形参数。增加弯管后有一次退出 1，仓外检查器漏掉 rounded 参数默认值，补齐后通过 |
| 第二窗口 trace.py | 0 | 与 f9ee2d5 比较 13 件默认路径，传给 Batch 及圆角函数的调用和参数完全相同。通过记录器检查，未运行 Blender 几何生成，不能代替 GLB 严格回归 |
| 第二窗口 Blender 启动检查、后台 12 次采样 | 70、71 | 提交余量不足，未启动。见 resource.log |

### 3.1 终验与出包

12 月 27 日证据在 `E:\Workteree\SENKIRO-evidence\2026-12-27\P4-S5-E3\`。包 `E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e235-1000\2026.12.27-1\` 含 pack-index.json，源 8699ee3，清单 6e5651c。

- 12 月 26 日五件 build、audit、14 张 GPU review、间隙回读各 0。4、5 号车两侧分别为 50.01、50.10 mm。资源前检曾退出 70，释放后重试。9、10 号车背侧线端穿出，换新面板，参数检查、两件重建和六张复拍各 0。
- 终版 audit.py、unchanged.py、gltf-validator、pack.py、Biome format 各 0。五件均 0 错 0 警，旧纹理和非目标网格 Draco 数据一致。pnpm check 0，28/28。pnpm build 0，28/28。包目录 npx vitest run --maxWorkers=2 --reporter=verbose 退出 0，13 文件 183/183，新包用例未跳过。
- 12 月 26 日 strict.log 两系列构建均 0。阪急 lead、lead-rear、mid、mid-siv、mid-pantograph 和 E233 lead、lead-rear、mid、mid-pantograph、mid-pantograph-spare、mid-toilet、green-4 逐件 strict 0、filecmp True。E233 green-5 对历史包 strict 0、filecmp False，整批判失败。
- 12 月 27 日从原包提交 718b815 的 common 和 e233-0 取源码，与当前源码在同机 Blender 5.3.1 用相同固定 PNG 各重建 green-5，均 0。两次复建与上轮施工产物三者逐字节一致，filecmp 0、strict 0。历史包 24,018,600 字节、541310 三角、39 节点、40 材质、15 张 PNG 全相同。唯一差异为 saloon_ceiling 第四个 primitive 的 mat_v3_alloy。decoded.log 解码 0，位置、法线、UV、索引完全相同，102144 个切线分量仅下标 86225 相差 0.00048840046。原基线独立重现，具体成因未核实。补充旧车双审计遇 FIX1 timing 锁，前检 72 未启动。历史包仍只 12/13 字节相同。

### 3.2 40 采样审片

12 月 26 日 plates，82–85、88–89 取 recheck。来源见 §2.1。

| 图 | 实拍 | 模型 | 结论 |
|---|---|---|---|
|01|白灯在外|幕两侧白灯|相符|
|02|蓝框下接黑裙板|黑裙板接深色台车|相符|
|03|先头后端为箱体|高低箱|背侧细节未核实|
|05|侧图可见天线|圆盘与细柱|俯视未核实|
|80|车端大小箱|已去圆筒|类型相符|
|81|多宽度箱和浅色盖|分段盖板|铭牌省略|
|82|厚梁遮轮|梁端宽、轮缘暗|相符|
|83|圆头缸及密排螺栓|弯管、双带、周边螺栓|数量未核实|
|84|小缸和竖格栅|分离布置|背侧线头已消除|
|85|两个浅箱|一对浅色横带箱|相符|
|86|斜裙旁暗轮|车端大箱留隙|静态相符|
|87|端部低设备|低吊箱和小箱|管路简化|
|88|斜视台车偏暗|可辨轴箱、减振筒|纵深未核实|
|89|无同机位实拍|低位见轴臂和连杆|未核实|


## 4. 协调

无契约变更。共享代码以 578ff78 为底，1bf4c8b 补充风缸接管并修正车型参数。由主控复核后协调同步。未合并或推送。

## 5. 开源与诚实性

仓外证据、纹理、照片与 GLB 未入库。无密钥或虚构运营数据。实拍推算和五件复用限制见 §2。

## 6. 复现与接续

在本单工作树启动 PowerShell 7，所有中间 GLB 留在 packs 下的独立目录。下列本机脚本仅在证据目录中，`blender.ps1` 按 2026-12-26 新版 lanes §5 仅为 Cycles 原子创建全局渲染锁并写 owner。所有 Blender 进程启动前检查提交与物理余量，分别扣去各自总量的 5%，提交余量加上新版 §5 的 $grow，至少 4.0 / 2.3 GB，850 秒超时，finally 核对 owner 后释放。内存不足返回 70，锁忙或非零退出时停止本批，勿占锁等待。重新启动时只执行未完成段。仓外脚本缺失时按 [common 使用说明](../../../packages/rail-3d-assets/blender-src/p4-fleet/common/README.md) 运行相同入口，仍须按 lanes 与 Codex 线规则取锁和检查内存。

```powershell
$w='E:\Workteree\SENKIRO\cx-running-gear'
Set-Location -LiteralPath $w
$a="$w\packages\rail-3d-assets"
$b="$a\blender-src\p4-fleet"
$e='E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S5-E3'
$packs=$env:SENKIRO_PACKS_DIR='E:\Workteree\SENKIRO-packs'
$g="$packs\P4-S5-E3"
$env:TEMP=$env:TMP=$e
$env:TURBO_CACHE_DIR="$w\.turbo\cache"
$env:npm_config_cache="$e\npm"
$env:PYTHONUTF8='1'
$env:PYTHONDONTWRITEBYTECODE='1'
$ErrorActionPreference='Stop'
$PSNativeCommandUseErrorActionPreference=$true
# 从原包仅提取 PNG，复核同车系各 GLB 的同名输入一致
py -3.12 "$e\fixed_inputs.py" $packs $e
foreach($s in 'e235-1000','hankyu-9300','e233-0'){
  if(!(Test-Path "$e\fixed-$s")){throw "Missing reference textures for $s"}
  & "E:\Workteree\SENKIRO-evidence\2026-12-27\P4-S5-E3\blender.ps1" $s build "build-$s"
  if($LASTEXITCODE){throw "build $s $LASTEXITCODE"}
}
& "E:\Workteree\SENKIRO-evidence\2026-12-27\P4-S5-E3\blender.ps1" e235-1000 audit audit
if($LASTEXITCODE){throw "audit $LASTEXITCODE"}
& "E:\Workteree\SENKIRO-evidence\2026-12-27\P4-S5-E3\blender.ps1" e235-1000 review plates @('--only','01-front','02-quarter','03-side','05-roof','8')
if($LASTEXITCODE){throw "review $LASTEXITCODE"}
py -3.12 "$e\compare_all.py" $packs $g "$b\common\compare.py"
node "$e\validation\validate.cjs" "$g\e235-1000"
# 复核图像、源码提交和版本号。保留已有版本。
$v='2026.12.27-1'
if(Test-Path "$packs\p4-fleet\jr-east-e235-1000\$v"){throw 'Choose a new version for a rebuild'}
$sha=git log -1 --format=%H -- "$b\common" "$b\e235-1000"
py -3.12 "$b\common\pack.py" --series "$b\e235-1000" --glb "$g\e235-1000" --out "$packs\p4-fleet" --version $v --commit $sha --manifest "$a\src\manifests\p4-fleet.ts"
pnpm exec biome format --write "$a\src\manifests\p4-fleet.ts"
# 执行大型任务之前均按 lanes §5 复核实际可用提交和物理内存
pnpm check
pnpm build
Push-Location -LiteralPath $a
try { npx vitest run --maxWorkers=2 } finally { Pop-Location }
```

`compare_all.py` 枚举 2026.12.25-1 两个旧包全部 5 + 8 件，对每件先调用 `common/compare.py --strict`，再用 Python `filecmp.cmp(..., shallow=False)` 检查文件内容。保留不同的样件和日志，勿仅以布局判定文件相同。
