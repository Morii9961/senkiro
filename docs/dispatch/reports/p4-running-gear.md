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

## 3. 阶段验证

PAUSED_QUOTA，2026-12-26 13:52，首窗口剩 8%。安装 `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts` 退出 0（city compiler 未构建时缺 bin 的警告）。三款 `art.ps1`、两份 Python AST 解析、Biome 格式化退出 0。已设 SENKIRO_PACKS_DIR，在本包直接执行 `npx vitest run --maxWorkers=2` 退出 0，13 文件、169 项通过，0 跳过。此时读的是 2026.12.26-1。Blender 前多次低于 7 GB，包装脚本返回 70，释放自有锁。后续 45 次轮询无启动窗口，外层等待退出 71，Blender 未运行。pnpm check、pnpm build 各退出 0，Turbo 均为 28/28，日志 pnpm-check.log、pnpm-build.log。尚未生成新包、修改清单或运行审计、审片、validator、strict 与二进制回归。下个窗口从 §6 构建开始，更新清单后重跑检查。

## 4. 协调

无契约变更。共享部件完成实测后由主控协调 Gemini 同步。未合并或推送。

## 5. 开源与诚实性

照片、纹理、证据和 GLB 不进 Git。无密钥、票据或虚构运营数据。照片推算与复用范围见 §2。

## 6. 复现与接续

在本单工作树启动 PowerShell 7，所有中间 GLB 留在 packs 下的独立目录。下列本机脚本仅在证据目录中，`blender.ps1` 在每个进程前按顺序原子创建 Codex 锁、渲染时的全局锁并写 owner，再查 7 GB，850 秒超时，finally 核对 owner 后释放。内存不足返回 70，锁忙或非零退出时停止本批，勿占锁等待。重新启动时只执行未完成段。仓外脚本缺失时按 [common 使用说明](../../../packages/rail-3d-assets/blender-src/p4-fleet/common/README.md) 运行相同入口，仍须按 lanes 与 Codex 线规则取锁和检查内存。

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
foreach($s in 'e235-1000','hankyu-9300','e233-0'){
  if(!(Test-Path "$e\art-$s")){pwsh -NoProfile -File "$b\$s\art.ps1" -OutputDir "$e\art-$s"}
  & "$e\blender.ps1" $s build "build-$s"
  if($LASTEXITCODE){throw "build $s $LASTEXITCODE"}
}
& "$e\blender.ps1" e235-1000 audit audit
if($LASTEXITCODE){throw "audit $LASTEXITCODE"}
& "$e\blender.ps1" e235-1000 review plates @('--only','01-front','02-quarter','03-side','05-roof','8')
if($LASTEXITCODE){throw "review $LASTEXITCODE"}
py -3.12 "$e\compare_all.py" $packs $g "$b\common\compare.py"
node "$e\validation\validate.cjs" "$g\e235-1000"
# 复核图像、源码提交和版本号。保留已有版本。
$v='2026.12.26-2'
if(Test-Path "$packs\p4-fleet\jr-east-e235-1000\$v"){throw 'Choose a new version for a rebuild'}
$sha=git log -1 --format=%H -- "$b\common" "$b\e235-1000"
py -3.12 "$b\common\pack.py" --series "$b\e235-1000" --glb "$g\e235-1000" --out "$packs\p4-fleet" --version $v --commit $sha --manifest "$a\src\manifests\p4-fleet.ts"
pnpm exec biome format --write "$a\src\manifests\p4-fleet.ts"
pnpm check
pnpm build
Push-Location -LiteralPath $a
try { npx vitest run --maxWorkers=2 } finally { Pop-Location }
```

`compare_all.py` 枚举 2026.12.25-1 两个旧包全部 5 + 8 件，对每件先调用 `common/compare.py --strict`，再用 Python `filecmp.cmp(..., shallow=False)` 检查文件内容。保留不同的样件和日志，勿仅以布局判定文件相同。
