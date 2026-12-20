# Dispatch Report — P3.5-3D-V2-W2-S1 · 新宿大ガード与 14 番线

## R2 · P3.5-3D-V2-W2-S1 · 新宿大ガード、思い出横丁与 14 番线

- **Status**: `READY_FOR_MERGE`（离线资产与接线约定，待主控合入、运行时联调和 Morii 验收）
- **Branch**: `feat/p35-3dv2-hero-shinjuku`
- **Worktree**: `E:\Workteree\SENKIRO\p35-3dv2-hero-shinjuku`
- **Base Commit**: `cd7fc07ca278cae7bd2c6fbf62ee648f9eab9d10`
- **Head Commit**: `ce37218dd84a236aa356600f4ae56dfa189e5b80`（M3 资产候选。随后一笔仅更新本报告，交接回复给出报告提交的完整 HEAD。）
- **Model Used**: Codex（本窗口）。保留首轮和 R1 的作者、尾注与历史。

[生产 GLB](../../../packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/shinjuku-hero.glb) · [清单](../../../packages/rail-3d-assets/src/manifests/v2-hero-shinjuku.ts) · [资产测试](../../../packages/rail-3d-assets/tests/v2-hero-shinjuku.test.ts) · [离线锚点](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/anchors.odbl.json) · [独立回读](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r2/review.py)

### 1. Owned Paths Check

YES。开工时工作树干净，原 HEAD 为 `ec9df24c4b71ed70bd45f9d9fdd97d655d6d9eaa`。先读交接规程并从基线读取派单书，随后以 `git merge --no-edit integration/phase-3.5-3d` 同步。纯合并 `5b965fb9dfa7f2dbb09505a257dafa660b0155f1` 无尾注。没有向集成线合并或推送。

以下为 `git diff --name-only cd7fc07...HEAD`，含首轮和 R1 遗留的可编辑模型与审片图。R2 以合并点为起点，另删除生产目录的 `shinjuku.glb` 和 `r1/shinjuku.glb`。历史版本可从 `ec9df24` 取回。

```text
docs/dispatch/reports/p35-3dv2-hero-shinjuku.md
packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/shinjuku-hero.glb
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/P3.5-3D-V2-W2-S1.md
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/aerial.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/anchors.odbl.json
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/before/arcade.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/before/walk.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/before/west.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/generate.py
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/lane.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/near.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/platform.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/aerial.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/arcade.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/generate.py
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/inside.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/lane.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/near.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/platform.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/shinjuku.blend
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/walk.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/west.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r2/generate.py
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r2/lettering.py
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r2/review.py
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/shinjuku.blend
packages/rail-3d-assets/src/manifests/v2-hero-shinjuku.ts
packages/rail-3d-assets/tests/v2-hero-shinjuku.test.ts
```

### 2. Milestones Completed

- [x] M1 · `c52d7884e7b5e497d2c38fc8b66a09504bd2dceb`。隔离 ODbL 表。重做立面、招牌、灯头、通道照明、桥台收边与站台挂件。首轮和 R1 脚本改读新文件名，旧版再生成仅写离线目录。
- [x] M2 · `efafe988c5e318d93fd1438d981dc024cbf264ac`。只保留单一生产 GLB，新增强类型清单与 5 项 Vitest 用例。
- [x] M3 · `ce37218dd84a236aa356600f4ae56dfa189e5b80`。独立解码、审片。首版鸟瞰左侧沥青有共面黑斑，改成每个街角一块连续路面，重新导出并更新清单、回读八图。格式化锚点文件，Node 深比较确认与 `ec9df24` 原 JSON 等值。非合并提交均按笔核对 Codex 唯一尾注。

#### 四项审计与接线边界

1. 杉木格栅带自生成色纹与粗糙度贴图，卷帘有逐条金属折片。手排日文菜单、巷口牌、桥栏双语标识与屋顶图案，无店铺标志。贩卖机有瓶身、选择键和出货口。弯臂灯杆配罩壳、下照透镜和挡片，横丁纸灯与通道、站台荧光按约 2700 K / 5000 K 的相对观感调色，未做光度或色温实测。
2. 去掉外围米色整板与占位远楼，保留临街转角、两端道床、挡墙和路面。桥台与连棚分别补地面、墙面及顶板。SJ-08 即局部零点，EPSG:6677 东 −12078.538 m、北 −33985.805 m，地面 TP 31.4 m。右手米制 X 东、Y 上、Z 南。`shinjuku` 300 × 300 m 裁剪盒中心在局部 X 3.304、Z 99.964 m。回读断言各网格世界包围盒角点落入该范围。
3. 直接使用仓内 W2-S3 的 `atos-24-full`、`timing-display` 和 `station-clock`。两面 `ATOS_window_off` 使用 `24dot-fullcolor`，单面 `timing_window_off` 保持暗屏。回读检查 UV 四角覆盖 [0,1]。`clock_hour`、`clock_minute`、`clock_second` 为三个独立指针网格，零旋转朝十二点，局部 Z 轴、顺时针符号 −1。空挂点为 `Service_yoke`、`Timing_bracket`、`rack_end`、`luminaire`、`lamp_socket`。前两者已配套同名后缀 `_steel` 支架，接线时避免重复叠挂。
4. Draco L8/Q16，2,411,408 B，上限 2,621,440 B，余量 210,032 B。30 网格、40 节点、53 材质、21 张嵌入图，独立 275,890 三角面、含实例 310,202。无外链 URI、动画、节点矩阵或缩放。仅在源码目录保存 ODbL 参考表。

### 3. Verification Results

仓外证据位于 `E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-hero-shinjuku\`。仅无前缀的以下八张 PNG 为最终生产文件回读。其余 `preview-*`、预导出 GLB、`plates.png` 及日志为过程材料。

| 机位 | 逐张目视记录 |
| --- | --- |
| aerial.png | 桥面两端与道床连续，屋顶两幅画面可辨，左侧沥青黑斑已消失。 |
| arcade.png | 绿牌、手排菜单、木格栅与金属卷帘分层，弯臂路灯有独立灯头。 |
| inside.png | 提灯骨架、竖牌与贩卖机瓶排可见，巷内暖光与冷色货架分离。 |
| platform.png | 14 号牌、方钟与暗屏同框，时机显示器已避开遮挡柱。 |
| west.png | 三跨、两道内墩、护栏标牌和接触网可辨，十条道路车道保持开放。 |
| walk.png | 冷白灯槽有格栅分隔，可见步道铺装、盲道和灯杆轮廓。 |
| near.png | 斜梁、桥台、护栏与横丁连棚同框，入口可辨。 |
| seam.png | 从桥下沿人行道看向横丁，墙面、棚底与步道交接处未见漏天缝。 |

| 实跑项目 | 退出码 | 结果 |
| --- | ---: | --- |
| 基线合并、`pnpm install --frozen-lockfile --ignore-scripts` | 0 / 0 | 安装提示此时尚未生成 pipeline 的 `dist/cli.js`，未改锁文件。 |
| 字牌生成、Blender 5.3.1 导出及独立回读 | 0 / 0 / 0 | Cycles CPU，1280 × 800，6 samples。检查实际解码顶点、UV、零旋转、原点、包围盒和嵌入图。 |
| Khronos `gltf-validator@2.0.0-dev.3.10` | 0 | 0 错误、0 警告。213 条信息涉及 UNSUPPORTED_EXTENSION、UNUSED_OBJECT、IMAGE_NPOT_DIMENSIONS。Draco 解码另由 Blender 验证。 |
| `pnpm check` | 0 | Biome 通过，20/20 typecheck 通过。 |
| `pnpm --filter @senkiro/rail-3d-assets test` | 0 | `VITEST_MAX_WORKERS=1`，8 文件 95/95，默认超时不变。 |
| `pnpm build` | 0 | 20/20 构建通过。Web dist 仅一个新宿 GLB（2,411,408 B），无独立 anchors.odbl 文件。Vite 提示部分压缩后的代码块超过 1,800 kB。 |

过程记录。首次试导出因脚本声明重复退出 1，已修复。新增测试首次 Biome 局部校验退出 1，改为检查索引并补齐代码块后退出 0。M1 包测 90/90。M2 渲染期间两次默认并发包测退出 1（94/95 及 93/95），既有城市几何和 KTX2 脚本用例触发 5 秒超时。单 worker 下 M2 与最终 M3 均通过。首次全仓 `pnpm check` 因改名后 JSON 格式退出 1，按 Biome 格式化后复验通过。日志以 `final-*.log` 为准。

在本工作树根目录复现。字牌脚本使用本机 Python 3.10、Pillow 12 与 Noto Sans JP、Noto Serif JP 可变字体。只嵌入栅格化字牌，未分发字体或引入工程依赖。

```powershell
$env:TURBO_CACHE_DIR = 'E:\Workteree\SENKIRO\p35-3dv2-hero-shinjuku\.turbo\p35-3dv2-hero-shinjuku-cache'
$env:VITEST_MAX_WORKERS = '1'
$src = 'packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r2'
$out = 'E:\Workteree\SENKIRO-evidence\2026-12-20\p35-3dv2-hero-shinjuku'
$bl = 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& 'C:/Users/Morii/AppData/Local/Programs/Python/Python310/python.exe' "$src/lettering.py" "$out/plates.png"
& $bl -b --factory-startup -t 8 --python-exit-code 1 -P "$src/generate.py" -- $out
& $bl -b --factory-startup -t 8 --python-exit-code 1 -P "$src/review.py" -- $out
npm exec --yes --ignore-scripts --package=gltf-validator@2.0.0-dev.3.10 -- node -e "const v=require(require.resolve('gltf-validator',{paths:process.env.PATH.split(';')})),fs=require('fs');v.validateBytes(new Uint8Array(fs.readFileSync('packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/shinjuku-hero.glb')),{maxIssues:2000}).then(({issues:i})=>{console.log(v.version(),i.numErrors,i.numWarnings,i.numInfos,i.numHints,[...new Set(i.messages.map(m=>m.code))]);console.log(i.messages.filter(m=>m.severity<2).slice(0,5));if(i.numErrors||i.numWarnings)process.exitCode=1})"
pnpm check
pnpm --filter @senkiro/rail-3d-assets test
pnpm build
```

### 4. Contract Requests

无。未改共享清单、包导出、场景层、Web、涩谷、根配置或锁文件。由 W3-S2 负责接线。

### 5. Open-Source & Honesty Self-Check

- [x] 离线来源表保留 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0 和原始来源说明。未将表或 OSM 对象 ID 打入 GLB。未提交外部原图、商标、密钥或原始数据。
- [x] `railTopElevationM: null`、`stop: null`、`doorAlignment: null`、`doorSyncAllowed: false`。14 番线为独立示意段，未补造中间轨迹、门位或时刻。
- [x] 八图为离线审片。场景外沿、巷尾和站台远景仍可见独立模型边界。未在真实 PLATEAU 城市层中验证遮挡与接缝，未测 WebGL2、N8AO、HDR Bloom、动态走针、实机性能或人工验收。

---

以下为首轮与 R1 的历史回执，状态、文件路径和复现方法以各自当时的提交为准。R2 以本文顶部为准。

## R1 · 原单续作（以下首轮回执保留为历史记录，首轮视觉未通过）

- **Status**: `BLOCKED`，独立 R1 已出图，W1、接口和人工验收未放行。
- **Branch**: `feat/p35-3dv2-hero-shinjuku`，专属树 `E:\Workteree\SENKIRO\p35-3dv2-hero-shinjuku`
- **Base Commit**: `4d1f806fd30b54a52cb32b61e2df8b28755b8186`
- **Head Commit**: `6a3462beb33b27ccab9363fe6c66a6e7dfed5b89`（R1 模型和八张图，独立回执另交）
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
- 同片 [05:09](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=309s) 街角低棚、后排高楼。[05:24](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=324s) 面西偏南，左侧绿色入口牌退入连棚，侧柱和节庆灯串。[05:34](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=334s) 巷内球灯、突出灯箱和右侧机柜。[05:44](https://www.youtube.com/watch?v=Yb0WJ_zk4Gk&t=344s) 一侧开放柜台。未复制广告、店名和季节花饰。
- [ちょっと道草 04:57](https://www.youtube.com/watch?v=3mo3HNfN3d8&t=297s) 作者标注 2024-12，13/14 站台楼梯口，黄绿两列间可见双坡顶、浅色交叉撑、纵管与双侧灯列。不能由此定位 CP-08 或推出当前门位。
- [新宿区 2024-11](https://www.city.shinjuku.lg.jp/whatsnew/pub/2024/1120-01.html) 记录西侧铁路旁墙绘修复，不复制作品；[散歩の達人 2025-03 第 1 问](https://san-tatsu.jp/articles/386495/) 记载合计十车道。Instagram 检索未获可看现场贴，未绕过登录。旧片 yMXk15vw-xk 不作现状证据。无外部原图入库。
- 恢复点：保留 before 三帧，核对西立面后改本箱几何，另存 R1 输出，再回读审片。未证实高程与运行字段保持 anchors.json 原值，W1 前不动集成、共享件和接口。

### M1 · 白天交叉核查

- [第 1 问现场照](https://san-tatsu.jp/assets/uploads/2025/02/28132713/1740716823-00369eeaffdc72e4daecaa48a9577f1f-750x500.jpg)（2025-03 刊发，拍摄日未标明）已看。由西向东，绿梁分段，两个内支座前缘有黄黑斜纹，左端浅色短跨，防护栏、接触网桁架、背景棕色格窗塔楼。与[桥梁档案](https://warpal.sakura.ne.jp/yamanote/09juku/2oume.htm)三跨描述相符。档案全景为 2009-11，北至南 15.64、15.30、18.00 m，北步道约 4 m，九线。只参考结构比例，施工期与现状不能等同。
- [新宿区修复前照片](https://www.city.shinjuku.lg.jp/content/000411496.jpg) 已看，侧路墙顶有外挑托架，非正面车道。地图全景初次返回无影像。三张旧渲染已查看，west 是首轮单孔，walk 在旧边界外，arcade 眼点被旧墙遮住。后两张只用于暴露旧布局错误，另保留首轮 near、lane、aerial、platform 原视角。
- M1 输出为本报告和 `before/{west,walk,arcade}.png`。图像均为自有模型渲染。后续成果隔离在各自目录的 r1 子目录。

### M2 · 独立返修

- M1 `c35f1588c8c3bd3ebf46e909ac7f4cb603c68d70`。R1 仅在两处 r1 子目录另存，首轮脚本、四图、GLB、Blender 和 anchors.json 保留。模型入口为 [r1/shinjuku.blend](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/shinjuku.blend) 与 `ec9df24:packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/r1/shinjuku.glb`。
- 实看[警视厅交通调查第 217 页，No.6012，2024-11-12](https://www.keishicho.metro.tokyo.lg.jp/about_mpd/jokyo_tokei/tokei_jokyo/ryo.files/02_kousatenkubu.pdf#page=217) 西交叉口东臂 D。图示北向上，由北往南的车道组合为 3 / 2 / 2 / 3，分隔依次 1.2 / 0.6 / 1.0，外侧空间 8.6 / 4.2。按图中数值建西口断面，暂以平行等宽向内延伸。该横断面不证明桥下各处线形、现行管制或车流。仅模拟东臂与过街，未建完整四向路口。
- 取消旧 16 m 单孔和挡道侧块，重建错斜三跨、两内墩列、北侧短跨、垫座、腹板横肋、斜撑、护栏和上方九组轨线示意。以车道隔离带为主，模型按道路法向分界 Z = −21.5 / −6.1 / 7.8 / 25.52，不能当作历史跨径复测。偏斜取自 SJ-06→07 巷道趋势，桥宽、纵坡、构件尺寸、接触网和竖向均为示意；未把临时围挡固化为永久墩。CP-06 仍只是旧水平参考，不强制吸附。
- 横丁入口较 SJ-06 向南退约 5 m，处在标注的 8 m 水平不确定范围内。连棚、柱列、机柜、门楣、悬灯和柜台按观察分层，楼群为视线遮挡示意，不是 PLATEAU 或真实店铺复刻。站台沿用三跨 v1 canopy，增设交叉撑、吊管与卡箍，未擅改母件屋面坡向或把旧画面当作当前站台门证据。
- Blender 5.3.1 低分辨率试导出与回读 7 帧退出 0，观察后修复招牌朝向、棚柱遮挡，新增步道灯与表面颗粒。正式导出已通过脚本 AUDIT；独立 Blender 打开返回 BLEND_OK 32 13 8，核对米制、无外链库、内嵌图、关键网格、三棚、17 空挂点、水平锚点、运行禁用项。下一步收齐 R1 正式帧回读和审片结果，不用重做旧帧。

### M3 · 实拍复核及同机位交付

M2 `acd97050faf4e54ed6842b53311b934708260367`。后续按下列图片补了门楣钢架、外露机箱、楼上窗带和屋顶广告框，错开巷内相邻店面、柜台、灯箱和凳子。模型只表现构造和空间关系。

- [日本駅巡り紀行，2026-02-28 取材](https://www.ekimeguri.com/lines/private-kanto/toei-oedo/1.html) 的 [D4 西侧看桥](https://www.ekimeguri.com/lines/private-kanto/toei-oedo/1/10.jpg) 与 2025 日景相互印证。可见绿梁、两道内支撑、浅色北端、棕色塔楼、弧形屏和右侧绿牌。该画面记录西口施工期，不能证明年底围挡状态。
- [私的 街づくり，2025-04 实地访问](https://ameblo.jp/kobaden-shoutengai/entry-12914544942.html) 的[对街全景](https://stat.ameba.jp/user_images/20250704/22/kobaden-shoutengai/30/65/j/o1024076815628580936.jpg?caw=800)与[仲通り北口](https://stat.ameba.jp/user_images/20250704/22/kobaden-shoutengai/94/ac/j/o1024076815628580942.jpg?caw=800) 均已看。桥在左，连棚下开小口，临街楼体高出低棚，右侧配电箱、深色牌框和下挂点灯。与夜行 05:24 对照，春季花饰和冬季灯饰不同。保留灯串作样件，未建全长三条街。
- [Instagram 账户页](https://www.instagram.com/omoide_yokocho_official/) 未获得可核对的公开贴画面，[Google 街景尝试](https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=35.69357,139.69929&heading=90&pitch=3&fov=80) 返回无街景图像。未绕登录或验证，二者不计作视觉证据。2025-12 的站台复拍未成功加载，不据此声称完成现状核验。

相机、焦距、日光、分辨率与色调设置前后一致。以模型机位作对照，实景仅提供视向及物件关系。前三对新机位直接回读 Base GLB 留底，另四对沿用首轮原图。详见[脚本的 shots](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/generate.py)。

|机位与观察点|首轮|R1|
|---|---|---|
|west · 西向东看三跨、分隔带与中央墩|![首轮](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/before/west.png)|![R1](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/west.png)|
|walk · 03:19 向西，旧场景边界之外 → 栏杆内侧通路|![首轮](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/before/walk.png)|![R1](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/walk.png)|
|arcade · 05:24 斜看绿牌，旧墙内 → 连棚下入口|![首轮](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/before/arcade.png)|![R1](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/arcade.png)|
|near · 旧街角，宽度与梁底|![首轮](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/near.png)|![R1](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/near.png)|
|lane · 旧巷口，比较沿街退界|![首轮](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/lane.png)|![R1](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/lane.png)|
|platform · 14 番线暗屏与上方斜撑，结构变化局部|![首轮](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/platform.png)|![R1](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/platform.png)|
|aerial · 桥梁斜交与街道断面|![首轮](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/aerial.png)|![R1](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/aerial.png)|
|inside · 05:34 巷内柜台和吊灯|新增观察位|![巷内](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/inside.png)|

### Verification Results · 仅列实际执行

在本树 `packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1` 运行。全帧重生成会更新 r1 下的 Blender、GLB 及八图，不触碰首轮文件。

```powershell
$bl = 'E:\Program Files\Blender Foundation\Blender 5.3\blender.exe'
& $bl -b --factory-startup -t 5 --python-exit-code 1 -P generate.py
```

- 上述正式八帧通过。门头及巷内补正后经 Blender --python-expr 在内存跳过未受影响的 walk、platform，重新生成模型和余下六图。两次均退出 0，Cycles CPU 1280×800、6 samples。walk 和 platform 来自 M2 全帧导出，不声称是最后一次导出的像素级对照。
- 最终 GLB 2,309,552 B，13 网格，32 节点，17 挂点，35 材质，8 张内嵌贴图，独立 277,982 三角面，含实例 312,294。Draco L8/Q16，核对 GLB 头、长度、无外部 URI、无动画和节点缩放、关键材质、图像、空挂点及 0.1 mm 内的坐标序列化误差；2,621,440 B 仅为旧单箱参考上限。
- 最终文件用两个独立 Blender 5.3.1 后台进程各两线程回读，--python-exit-code 1 --python-expr 均退出 0。BLEND_OK 32 13 8。GLB_CLEAR 32，场景 ray_cast 沿十条车道中心在 0.55 / 2 / 3.75 m 三层探测 X = −40 至 37；步道 Z = −17.4、21.88，0.48 与 1.7 m 两层；横丁中线与横向 ±0.39 m 从 Z = 21.14 到 24.35 再顺巷到 50.35，0.55 与 1.65 m 两层。共 46 条无命中。仅为抽样几何检查，无碰撞体、无实测净空承诺。
- 局限仍包括平坦路面、街景边缘截断、远楼和广告简化、商铺仍有重复、未模拟人车。未运行 Khronos、全仓测试、实机性能、站城联动、自由相机、60fps 录屏或人工验收。W1 的 KTX2/AO、地形与运行状态尚未接入。

### Contract Requests / 许可 / 恢复

无接口变更。未入库外部照片、视频、地图截图、商标图案、密钥或原始数据。观察资料仅作形态参考，版权属原权利人。R1 自制网格、字形与颗粒纹理，沿用仓内 v1 雨棚。继承 anchors.json 中 © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright)，ODbL 1.0 及衍生数据库同许可要求。未作时刻、门位或真实高程推断。

恢复先查本单分支、工作区及候选祖先。由主控和 Morii 对照上图验收，W1 基线明确后再按授权核对坐标、高程、材质和共享件。原文件路径仍指向首轮，审片请打开 r1。不得自行接线、合并、推送或改看板。后续接手窗口 Codex GPT-6.3 Astra High，提交仅用 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`。

### Owned Paths Check · YES

M1、M2、M3 及独立回执均为本地提交，未合并或推送。八图均核对 1280×800，R1 本地链接存在。每笔检查 git diff --cached --check 和提交尾注。以下为 git diff --name-only 4d1f806...6a3462b，独立回执仅更新同一报告。

```text
docs/dispatch/reports/p35-3dv2-hero-shinjuku.md
packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/r1/shinjuku.glb
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/before/arcade.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/before/walk.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/before/west.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/aerial.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/arcade.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/generate.py
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/inside.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/lane.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/near.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/platform.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/shinjuku.blend
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/walk.png
packages/rail-3d-assets/blender-src/v2-hero-shinjuku/r1/west.png
```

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

[派单草案](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/P3.5-3D-V2-W2-S1.md) · [本地证据](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/anchors.odbl.json) · [Blender](../../../packages/rail-3d-assets/blender-src/v2-hero-shinjuku/shinjuku.blend) · `ec9df24:packages/rail-3d-assets/assets/glb/v2-hero-shinjuku/shinjuku.glb`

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
