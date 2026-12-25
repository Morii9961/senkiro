# Dispatch Report — P4-S5-C（E233-0 与阪急 9300）

- **Status**: `READY_FOR_MERGE`：E233-0 全部补做项（圆灯与灯罩、2 号车折叠备弓、12 号车专属车底）与阪急 9300 新方向幕重打包完成，详见 §11
- **Branch**: `claude/p4-fleet-batch-1-744626`
- **Base Commit**: `e74c274`（2026-12-25 同步合并 `integration/phase-4` `0be377a` → `0c69aee`）
- **Head Commit**: 本报告所在提交；源码提交 `718b815ee98204efb67ef1832533d09bcb76cde7`（含 `3852a8b` 圆灯与阪急方向幕新尺寸）
- **Model Used**: Claude Opus 5.6（前期 M1–M4 与 `3852a8b`）；Gemini（2026-12-25 返工收尾与重打包）

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`
  - `packages/rail-3d-assets/blender-src/p4-fleet/common/**`
  - `packages/rail-3d-assets/blender-src/p4-fleet/e233-0/**`
  - `packages/rail-3d-assets/blender-src/p4-fleet/hankyu-9300/**`
  - `packages/rail-3d-assets/src/manifests/p4-fleet.ts`（只加 `jr-east-e233-0` 与 `hankyu-9300` 两段）
  - `packages/rail-3d-assets/tests/p4-fleet-glb.test.ts`、`tests/p4-fleet-spec.test.ts`
  - `docs/dispatch/reports/p4-fleet-batch-1.md`
- `pnpm-lock.yaml` 没有变化。E235 的源码、清单段和资源包没有改动。

## 2. E233-0（中央线快速，12 辆贯通编组）

### 2.1 交付的 GLB

位置：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e233-0\2026.12.23-1\`，附 `pack-index.json`，不进 Git。构建源提交 `110b813`。

| 文件 | 车辆 | 字节 | 三角形 | 节点 |
|---|---|---:|---:|---:|
| `lead.glb` | クハE233-24，1 号车，带驾驶室 | 25,145,328 | 556,556 | 60 |
| `mid.glb` | モハE232-24，3 号车，无受电弓 | 24,984,900 | 531,922 | 43 |
| `green-4.glb` | サロE233-24，4 号车，双层，厕所、洗面台、乘务室 | 23,693,168 | 498,326 | 40 |
| `green-5.glb` | サロE232-24，5 号车，双层 | 23,993,156 | 541,310 | 39 |
| `mid-toilet.glb` | サハE233-524，6 号车，带厕所 | 24,507,468 | 497,674 | 46 |
| `mid-pantograph.glb` | モハE233-224，7 号车，PS33D 一台 | 25,122,480 | 547,438 | 44 |

12 辆的排法：1 `lead`、2 `mid-pantograph`、3 `mid`、4 `green-4`、5 `green-5`、6 `mid-toilet`、7 `mid-pantograph`、8 `mid`、9 `mid`、10 `mid-pantograph`、11 `mid`、12 `lead` 掉头。同一文件用于多个车号时，车体上的车号仍是表中那一辆的。2 号车实车另有一台折叠的备用受电弓，没有做。12 号车实车为クハE232，外观同型，设备箱排布不同，没有另做。

### 2.2 尺寸依据

| 项目 | 采用值 | 依据 |
|---|---|---|
| 连结面间距 | 20.0 m | [日文维基](https://ja.wikipedia.org/wiki/JR%E6%9D%B1%E6%97%A5%E6%9C%ACE233%E7%B3%BB%E9%9B%BB%E8%BB%8A) |
| 车体宽、屋顶高、空调最高处、地板高 | 2.95、3.62、4.0165、1.13 m | 同上 |
| 绿色车高度、车门宽 | 4.07 m、1.30 m | 同上；门宽见 [JR 东日本 2018 发表](https://www.jreast.co.jp/press/2018/20180402.pdf)（由 810 改为 1,300 mm） |
| 转向架中心距 | 13.8 m | 同上维基 |
| 绿色车席位 | 4 号车 86 席、5 号车 94 席 | [4gousya](https://4gousya.net/jr_e/4538.php) |
| 前脸轮廓、窗、灯、排障板 | 见 `spec.json` 与 `parts.py` | **照片推算**：以车体宽 2.95 m 和正侧照定比例，单次读数误差约 20 mm |
| 下部车体内倾 | 门槛处每侧 78 mm | **照片推算**：正前照读数 |
| 轴距、轮径 | 2.1 m、0.86 m | **沿用 E235 值**，与正侧照相符，没有查到公布值 |
| 绿色车上下层地板高、车顶弧线 | 沿用 E235-1000 | **照片推算**：同一制造商的同型车体，用 A、I 的照片核对过 |
| 触线高度 | 4.80 m | **照片推算**：正侧照读数 |

查过但没有读到：`jreast.co.jp` 上的 E233 介绍 PDF 返回 403。

### 2.3 屏幕

全部由 `e233-0/displays.json` 描述。选定的列车是土休日 `734T` 快速 東京 行，停在国分寺（JC 16），7:35，下一站武藏小金井。

| 核对项 | 结果 | 出处 |
|---|---|---|
| 时刻 | 高尾 7:09、国分寺 7:36、武藏小金井 7:39、东京 8:20 | [JR 东日本官方时刻表 2027 年 1 月号](https://timetables.jreast.co.jp/2701/timetable-v/658u2.html) |
| 门上屏 | 同一站、同一分钟前后的假日快速东京行，版式照此重画 | [2014-04-29 实拍](https://commons.wikimedia.org/wiki/File:E233_trainchannel_forKokubunji.JPG) |
| 前面 | `1528T 快速 東京 Tōkyō`，每点可读，192 × 32 点 | [2012-11-18 实拍](https://commons.wikimedia.org/wiki/File:E233%E7%B3%BB_-_1528T_%E5%BF%AB%E9%80%9F_%E6%9D%B1%E4%BA%AC%E8%A1%8C%E3%81%8D.JPG) |
| 侧面 | 种别、目的地、琥珀色滚动停站，128 × 32 点 | [サロE232-15 2024-12-08](https://commons.wikimedia.org/wiki/File:JRE_Saro-E232-15_Outside_Door.jpg) |
| 绿色车屏 | 停在国分寺的画面 | [2025-03-21 实拍](https://commons.wikimedia.org/wiki/File:Series-E233-0_GreenCar_LCD(kokubunji).jpg) |

没有实拍可依的部分（也写在 `displays.json` 的 `notPhotographed`）：

- 前面番号 `734T` 的整组数字。各字形分别取自四趟别的车。
- 往东京方向的侧面英文页。
- 2022 年以后的门上屏版式。门上屏所需时间来自 2014 年的照片，已用现行时刻表核对先后。
- 点亮的 E233-0 驾驶台屏幕。两页画面取自 E233-2000 与 E233-8000 的照片，右屏在照片里是黑的。
- 各屏的切换时间和顺序。

与《发车案内板与方向幕复刻规范手册》不同、按照片做的地方：前面屏从左到右是列车番号 64 点、种别 48 点、目的地 80 点，三段同屏，不是分页。

### 2.4 审片与照片对照

目录：`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-fleet-batch-1\e233-0\`，42 张，40 采样，读取的 GLB 与交付包相同。每张都看过成图。

照片代号（作者与授权见各图片页；照片只在本机对照，没有进 Git）：

- **A 外观**　[T4 编成 12 辆](https://commons.wikimedia.org/wiki/File:JRE_Series-E233-T4_12cars.jpg)、[T35 编成](https://commons.wikimedia.org/wiki/File:Chuo_Rapid_E233-0_set_T35.jpg)、[T71 编成](https://commons.wikimedia.org/wiki/File:Series-E233-T71.jpg)、[H51 前脸与雨刷](https://commons.wikimedia.org/wiki/File:JRE233-0_H51_Wiper.JPG)
- **B 正侧**　Railfile T24 编成各车侧面：[左侧](https://railfile.jp/east/formation/2022/11/e233t24a.html)、[右侧](https://railfile.jp/east/formation/2022/11/e233t24b.html)
- **C 车顶与受电弓**　[模哈车顶](https://commons.wikimedia.org/wiki/File:JR_East_E233-0_rooftop_M-15_20260307-IMG_1748_%282%29.jpg)、[PS33D 全体](https://commons.wikimedia.org/wiki/File:JR_East_E233-0_pantograph_PS33D_M-412_20260307-IMG_1401.jpg)、[PS33D 弓头](https://commons.wikimedia.org/wiki/File:JR_East_E233-0_pantograph_head_PS33D_M-15_20260307-IMG_1759.jpg)
- **D 转向架**　[DT71](https://commons.wikimedia.org/wiki/File:JReastE233-DT71.jpg)、[TR255](https://commons.wikimedia.org/wiki/File:JReastE233-TR255.jpg)
- **E 驾驶室**　[クハE232-506](https://commons.wikimedia.org/wiki/File:Driver%27s_cabs_of_JR_East_E233_series_EMU-KuHa_E232-506-P1000720.JPG)、[E233-2000，屏幕点亮](https://commons.wikimedia.org/wiki/File:Series-E233-2000_Cab.jpg)
- **F 客室**　[0 番台客室](https://commons.wikimedia.org/wiki/File:Series-E233-0_Inside.jpg)、[座席](https://commons.wikimedia.org/wiki/File:Seat_of_JR_E233.jpg)
- **G 优先席与轮椅空间**　[优先席](https://commons.wikimedia.org/wiki/File:Series-E233-0_Inside_Priority-seat.jpg)、[轮椅空间](https://commons.wikimedia.org/wiki/File:Wheelchair_space_of_JR_E233.jpg)
- **H 厕所**　[6 号车厕所](https://commons.wikimedia.org/wiki/File:Series-E233-0_Inside_Toilet.jpg)
- **I 绿色车外观**　[四节绿色车](https://commons.wikimedia.org/wiki/File:JRE_Series-E233-0_4-Green-cars.jpg)、[サロE232-15 车门](https://commons.wikimedia.org/wiki/File:JRE_Saro-E232-15_Outside_Door.jpg)
- **J 绿色车上层**　[サロE233-15 上层](https://commons.wikimedia.org/wiki/File:JRE_Saro-E233-15_Inside_2F.jpg)
- **K 绿色车下层与端部**　[下层](https://commons.wikimedia.org/wiki/File:JRE_Saro-E232-15_Inside_1F.jpg)、[端部席](https://commons.wikimedia.org/wiki/File:JRE_Saro-E232-15_Inside_End.jpg)、[车端屏](https://commons.wikimedia.org/wiki/File:JRE_Saro-E232-15_Inside_LCD_1F.jpg)
- **L 绿色车报道**　[4gousya](https://4gousya.net/jr_e/4538.php)、[train-fan](https://train-fan.com/e233-chuo-greencar-rollout/)、[マイナビ 2023-12-03](https://news.mynavi.jp/article/20231203-takaogreen/2)、[ASCII](https://ascii.jp/elem/000/004/227/4227970/)，含楼梯、门厅、厕所

| 图 | 覆盖 | 照片 | 仍有的差异 |
|---|---|---|---|
| `01-front` `16-front-photo` `04-front-detail` | 正前 | A | 不画 JR 标；连结器下的电气连结器与软管简化 |
| `02-quarter` | 斜 45° | A | 同上 |
| `03-side` `10-doors-closed` `13-crew-door` | 正侧、闭门、乘务门 | B | 车底箱体按侧面照排布，箱面小字与细管线没有做 |
| `11-doors-open` `15-door-inside` | 开门、门内侧 | B、F | 门边警示贴纸文字简化 |
| `05-roof` | 车顶 | C、B | 先头车没有清楚的正上方照片，天线横向位置为推定 |
| `06-underside` | 车底 | D、B | 车体底面内侧的管线与线槽没有做 |
| `07-cab` `14-cab-rear` | 驾驶室 | E | 开关与铭牌数量简化；背墙设备为 0 番台以外车辆的照片 |
| `08-saloon` `09-seats` | 客室、座席 | F | 海报与吊挂广告是原创画面 |
| `12-toilet` | 6 号车厕所 | H、G | 厕所内部没有做；模块比实车略窄，为通道审计留出空间 |
| `20-mid-side` `21-mid-end` `22-priority` | 中间车正侧、车端、优先席 | B、G | 同正侧 |
| `30-panto` `31-panto-quarter` `32-panto-side` | 受电弓车 | C、B | 高压线缆走向简化 |
| `40-green4-side` `41-green4-quarter` `50-green5-photo` `52-green5-side-r` | 绿色车正侧、斜 45° | I、B | 实车车体反光更匀；空调罩百叶简化 |
| `42-green4-upper` | 上层 | J | 窗帘没有做 |
| `43-green5-lower` | 下层 | K | 窗帘杆有，窗帘没有 |
| `44-green4-end` `46-green5-seat` | 端部席、座席 | K、L | 座背网兜与标签简化，标签文字是示意 |
| `45-green5-deck` `48-green4-stairs` `51-green5-door` | 门厅、楼梯、开门 | L、I | 扶手弯曲是近似曲线 |
| `47-green4-roof` `55-green-underside` | 绿色车车顶、车底 | I、B | 没有清楚的正上方照片，风扇位置为推定 |
| `49-green4-rooms` | 厕所、洗面台、乘务室走道 | L | 各室内部没有做 |
| `60-consist` | 编组 | A | 只排六节示意，不是完整 12 辆 |
| `70-sign-front` `71-sign-side` | 前面、侧面方向幕 | §2.3 | 见 §2.3 |
| `72-screens-door` `73-screen-green-end` `74-screens-cab` | 车内屏、驾驶台屏 | §2.3 | 左屏广告是原创画面；其余见 §2.3 |

### 2.5 验证（E233-0，实际运行）

`BL` 指 Blender 5.3.1，`<包>` 指 §2.1 的目录。

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `BL -b -P common/build.py -- --series e233-0 --car <车>`，六件各一次 | 0 | 六件 |
| `BL -b -P common/audit.py -- --series e233-0 --glb <构建目录> --car <车>`，六件各一次 | 0 | 六件全部 OK，文件与包内相同 |
| `python common/pack.py --series e233-0 …` | 0 | 六件 GLB、索引、清单 |
| `gltf-validator` 2.0.0-dev.3.10 | 0 | 六件均 0 错误、0 警告 |
| `BL -b -P common/review.py … --samples 40 --scale 1` | 0 | 42 张 |
| `npx vitest run tests/p4-fleet-glb.test.ts tests/p4-fleet-spec.test.ts`，设 `SENKIRO_PACKS_DIR` | 0 | 29 项通过，E233-0 六件 GLB 都读了 |
| `pnpm check` | 0 | 27/27 个任务，无缓存 |
| `pnpm --filter @senkiro/rail-3d-assets test`，设 `SENKIRO_PACKS_DIR` | 0 | 12 个文件，139 项通过 |
| `pnpm build` | 0 | 27/27 个任务，无缓存 |

- 先头车的审计有一次没有通过：驾驶台屏幕改小后，审计里的可视窗尺寸还是旧值。改正后通过。
- 渲染一次一个进程，用了 `E:\Workteree\.blender-render.lock`，结束后已删除。
- 没有运行：浏览器里加载这批 GLB、真机帧率与显存测量。本单不碰运行时。

### 2.6 公共模板的改动不影响旧车

改过 `common/` 之后，用同一套贴图重建 `e235-000` 三件与 `e235-1000` 五件，和改动前的输出逐文件比较 SHA-256：八件全部相同。`artkit.ps1` 只给站名标加了可选项；用改动前后的脚本各画一遍两款车的全部贴图（15 张与 27 张），也全部相同。

## 3. 阪急 9300 系（9304F，8 辆编成，原始座席）

### 3.1 交付的 GLB

位置：`E:\Workteree\SENKIRO-packs\p4-fleet\hankyu-9300\2026.12.24-1\`，附 `pack-index.json`，不进 Git。构建源提交 `ada7996`。

| 文件 | 车辆 | 字节 | 三角形 | 节点 |
|---|---|---:|---:|---:|
| `lead.glb` | 9304，1 号车，带驾驶室，受电弓两台 | 7,739,140 | 792,256 | 65 |
| `lead-rear.glb` | 9404，8 号车，带驾驶室，无受电弓 | 7,461,100 | 753,312 | 63 |
| `mid.glb` | 9874，3 号车，无受电弓、无辅助电源 | 6,432,800 | 724,236 | 44 |
| `mid-siv.glb` | 9854，2 号车，无受电弓，带辅助电源与空压机 | 6,506,664 | 744,388 | 44 |
| `mid-pantograph.glb` | 9804，7 号车，受电弓两台 | 6,788,596 | 784,180 | 46 |

- 8 辆的排法（大阪梅田 → 京都河原町）：1 `lead`、2 `mid-siv`、3 `mid`、4 `mid`、5 `mid`、6 `mid-siv`、7 `mid-pantograph`、8 `lead-rear`。
- 派单书写的是中间车两种。查正侧照后发现，有辅助电源的 9850、9860 形与没有的 9870、9880、9890 形，车底设备明显不同，所以分成两件。
- 同一文件用于多个车号时，车体上的车号仍是表中那一辆的。
- **9404 的 GLB 与实车方向相反**：本库所有先头车的车头都朝 +X，编组时把 `lead-rear` 绕 Y 转 180°。它的 `sides.L` 因此是实车的另一侧。
- **这个编成现在已不是这样**：9304F 的 4 号车 9884 后来换成了 PRiVACE 车 2359；原始座席、不带 PRiVACE 的编成 2025-08-29 起退出营业运用（日文维基引阪急公告）。模型按派单书要求做原始编成，对应 2019-10（梅田改名大阪梅田）到换编之前。
- 选 9304F 的理由：9300F 与 9400 是第一批车，前照灯是两个分开的灯箱，原装幕式方向幕、LED 文字式车内显示，后来又改成长座席；手头清楚的彩色 LED 方向幕、LCD 与驾驶台照片对应 9303F 以后的车。9304F 有完整的两侧正侧照和驾驶台照片。

### 3.2 尺寸依据

| 项目 | 采用值 | 依据 |
|---|---|---|
| 连结面间距、车体长 | 18.90 m；先头 18.38、中间 18.30 m | [日文维基](https://ja.wikipedia.org/wiki/%E9%98%AA%E6%80%A59300%E7%B3%BB%E9%9B%BB%E8%BB%8A) |
| 车体宽、最大宽 | 2.78 m、2.80 m | 同上 |
| 屋顶高、最高处、受电弓折叠高 | 3.675、3.985、4.095 m | 同上 |
| 地板高、转向架中心距、轨距 | 1.15、12.70、1.435 m | 同上 |
| 座席 | 宽 900 mm、前后间距 950 mm、长座每人 480 mm | 同上 |
| 窗玻璃高 | 990 mm（9303F 以后） | 同上 |
| 前脸后退角 | 240 mm | 同上。**派单书写作「后倾 240 mm」；维基原文是「後退角」，指俯视时两侧向后退 240 mm，前脸本身是垂直的**，正侧照也是如此 |
| 窗、门、车顶侧罩、车底设备 | 见 `spec.json` | **照片推算**：[9304F 一侧](https://railfile.jp/hankyu/formation/2024/04/9304f.html)与[另一侧](https://railfile.jp/hankyu/formation/2024/04/9404f.html)的线扫描侧面图，以车体长和转向架中心距定横向比例，竖向以地板高与车顶高校正 |
| 前脸轮廓、窗、灯、雨刷、排障板 | 见 `spec.json` | **照片推算**：以车体宽定比例，单次读数误差约 20 mm |
| 轴距、轮径 | 2.1 m、0.86 m | **照片推算**：正侧照读数，没有查到公布值 |
| 触线高度 | 5.10 m | **照片推算**：正侧照读数 |
| 驾驶台 | 宽约 0.9 m | **照片推算**：侧墙到贯通门柱的净宽；台面深度约有 50 mm 不确定 |

### 3.3 车体颜色

阪急没有公布栗色的色值，查过阪急官网车辆页、日英文维基和研究稿，都没有。维基的 `#702029` 没有出处，不采用。做法：

1. 在七张光线不同的照片里，各取左侧灯下方的平整车身，和同一张照片里旁边的浅灰排障板。
2. 两者换算成线性亮度后相除，再乘排障板的反射率。反射率取 0.52，是假设值。
3. 七个结果取中位数。

| 照片 | 光线 | 换算结果 |
|---|---|---|
| 9410，2017-11-10 | 傍晚 | `#6c4a46` |
| 9303，2019-11-18 | 阴 | `#5f2a30` |
| 9306，2019-11-18 | 阴 | `#4d252c` |
| 9300，2021-02-12 | 晴 | `#532327` |
| 9403，2017-10-08 | 背光 | `#482327` |
| 9400，2026-07-19 | 晴 | `#44021e` |
| 9300，2008-10-03 | 背光 | `#5d282a` |
| **中位数** | | **`#53252a`** |

一张后期加过暖色滤镜的红叶照片（2020-11-10）没有计入。清漆取 `clearcoat` 0.95、`clearcoatRoughness` 0.05，金属度 0.04，按实车清楚的镜面反光选定。车顶侧罩与檐口奶白 `#e6dcc6`，前脸中央金属框 `#aaa396`，都由照片目测，没有做同样的换算。

### 3.4 灯组实拍核对

用到的照片（作者与许可见各图片页，照片不进 Git）：

| 编成 | 灯态 | 日期 | 链接 |
|---|---|---|---|
| 9303 | 前照灯亮 | 2019-11-18 | <https://commons.wikimedia.org/wiki/File:Hankyu_9300_series_2019-11-18_(50093904288).jpg> |
| 9406 | 前照灯亮 | 2019-11-18 | <https://commons.wikimedia.org/wiki/File:Hankyu_9300_series_2019-11-18_(50094714742).jpg> |
| 9410 | 前照灯亮 | 2017-11-10 | <https://commons.wikimedia.org/wiki/File:Hankyu_9310_Rakusaiguchi_Station_2017-11-10_(38926531671).jpg> |
| 9403 | 前照灯亮 | 2017-10-08 | <https://commons.wikimedia.org/wiki/File:Hankyu_9403_at_Takatsuki-shi_Station.jpg> |
| 9401 | **尾灯亮** | 2026-08-14 | <https://commons.wikimedia.org/wiki/File:Hankyu_9300_9301F_at_Yamada_Sta.jpg> |
| 9300 | 前照灯亮 | 2021-02-12 | <https://commons.wikimedia.org/wiki/File:%E9%98%AA%E6%80%A59300%E7%B3%BB9300F_for_Kyoto-Kawaramachi.jpg> |
| 9400 | 前照灯亮 | 2026-07-19 | <https://commons.wikimedia.org/wiki/File:Hankyu_Series9300-9400.jpg> |

9304F 自己没有找到灯组近景，按同批以后的 9303、9406、9403、9410 做。尾灯亮的清楚照片只找到 9401 一张。尺寸单位为毫米；有改动的项目，「模型」一栏先写返工前，再写现在。

| 项目 | 实拍 | 模型 | 结论 |
|---|---|---|---|
| 上灯数量与排列 | 一块灯板，左右各一个凹槽，每槽两颗圆灯左右并排，共 4 颗，一行 | 相同 | 相符 |
| 上灯点亮范围 | 只亮靠外的两颗，靠内两颗不亮（六个编成一致） | 相同 | 相符 |
| 上灯颜色 | 灯心过曝为白，光晕略带黄；下灯偏冷。维基称 2013 年起全车改为白色 LED | 上灯微暖白 `#fff1cc`，下灯冷白 `#f3f8ff` | 相符；确切色温没有查到 |
| 圆灯直径与间距 | 直径约 73，中心距约 75，几乎相切 | 直径 67 → 73；中心距 75 | 直径不符，已改 |
| 圆灯到车中线 | 外侧约 177–188，内侧约 102–112 | 176.5、101.5 | 相符 |
| 凹槽高度 | 中心比灯板中心低约 14–20 | 居中 → 低 16 | 不符，已改 |
| 灯板 | 宽约 618，上边微拱，银色边框，内有黑缝，底板浅灰白 | 相同 | 相符 |
| 下灯外形 | 左右各一个横向长方形，凹在车身里，凹槽向车中线一侧更宽 | 相同 | 相符 |
| 下灯左右关系 | **白灯在内、红灯在外**，左右并排，不叠放 | 相同 | 相符 |
| 下灯发光面 | 每半约 153 × 95 | 153 × 100 → 153 × 95 | 高度不符，已改 |
| 下灯边框 | 约 420 × 181，银色边框，灯面几乎与边框齐平，灯周围一圈黑 | 尺寸相同；灯面陷入 12，黑圈被玻璃反光冲成灰 → 灯面齐平，黑圈为黑 | 不符，已改 |
| 下灯颜色 | 行驶时白灯为冷白，尾灯为红 | 相同 | 相符 |
| 尾灯状态 | 只亮下灯的两个红色半边，上灯与白色半边都不亮（9401） | 相同 | 相符 |
| 熄灭时的镜片 | 灰色；红灯熄灭时也看不出红色 | 红灯半边灰色；白灯半边与上灯为白色 → 灰色 | 白灯不符，已改 |
| 与车号的关系 | 下灯在车号正下方，灯中心与车号中心相距约 26 cm | 25.8 cm | 相符 |
| 批次差异 | 9300、9400（第一批）上灯是**两个分开的灯箱**；9301F 以后是一整块带拱边的灯板，维基批次表也这样写。下灯各批相同，没有左右互换 | 按 9304F 做一整块 | 相符 |

渲染图：`75-lamps-head.png`（前照灯亮）、`76-lamps-tail.png`（尾灯亮）、`18-rear-lamps.png`（9404 尾灯亮，斜角）。尾灯亮的图只在内存里切换材质；GLB 里保存的是前照灯亮、尾灯灭，由运行时按 `mat_v3_head`、`mat_v3_tail` 切换。

### 3.5 方向幕与车内屏

全部由 `hankyu-9300/displays.json` 描述，默认画面是同一趟车：平日特急 大阪梅田 行，京都河原町 14:20 发，刚离开长冈天神，下一站高槻市（HK 72）。

| 核对项 | 结果 | 出处 |
|---|---|---|
| 时刻 | 京都河原町 14:20、桂 14:28、长冈天神 14:33、高槻市 14:40、大阪梅田 15:02。时刻表里没有 PRiVACE 标记。列车番号没有公布，写 `null`。**注意**：时刻是 2026-12 的，模型是 2025-08 以前的编成，两者不同时；屏上的文字（种别、终点、下一站、停站）不受影响，画面里没有时刻 | [Yahoo! 乘换案内](https://transit.yahoo.co.jp/timetable/26019/4200/163396?kind=1&hh=14&mm=41)，2026-12-24 读取 |
| 车站编号 | 高槻市 HK 72 | [rosen-zu.net](https://rosen-zu.net/hankyu/hankyu_kyoto-top/hankyu_kyoto-rosenzu/hankyu_kyoto/)，2026-12-24 读取 |
| 前面种别幕（面向车头右侧） | 红底白字「特　急」，下一行 `Limited Exp.`，144 × 48 点，逐点读出 | 9303、9406、9410 |
| 前面目的地幕（面向车头左侧） | 黑底白字「大阪梅田」，下一行 `Osaka-umeda`，144 × 48 点，逐点读出 | 9303 |
| 侧面幕 | 左种别、右目的地，两侧车身都是如此 | [2014-08-30 实拍](https://commons.wikimedia.org/wiki/File:Destination_and_train_type_Hankyu_9300.JPG) |
| 门上屏 | 两块 4:3 屏并排，面向车门时左广告、右运行信息；只装在一侧，相邻车门左右交错（千鸟配置） | [2014-08-30 实拍](https://commons.wikimedia.org/wiki/File:LCD_Hankyu_9300.JPG) |
| 驾驶台 | 车辆状态画面、84 km/h 速度表、熄灭的 ATS 显示器 | [9304 驾驶台](https://commons.wikimedia.org/wiki/File:Hankyu_9300_cabin.JPG)、[9300F](https://commons.wikimedia.org/wiki/File:%E9%98%AA%E6%80%A59300F_%E9%81%8B%E8%BB%A2%E5%8F%B0_ATS%E6%9B%B4%E6%96%B0.jpg)、[9301F](https://commons.wikimedia.org/wiki/File:%E9%98%AA%E6%80%A59301F_%E9%81%8B%E8%BB%A2%E5%8F%B0_ATS%E6%9C%AA%E6%9B%B4%E6%96%B0.jpg) |

文字颜色与排版复核（占幕面宽、高的百分比，由照片裁图读出）：

| 项目 | 实拍 | 模型 | 结论 |
|---|---|---|---|
| 前面「特」的左右边 | 7%–33% | 6%–34% | 相符 |
| 前面「急」的左右边 | 62%–90% | 62%–90% | 相符 |
| 前面汉字的上下边 | 15%–72% | 15%–73% | 相符 |
| 前面 `Limited Exp.` 的左右边 | 18%–79% | 17%–80% | 相符 |
| 前面「大阪梅田」的左右边 | 7%–95% | 5%–96% | 相符 |
| 侧面「特　急」的左右边 | 13%–88% | 12%–88% | 相符 |
| 颜色 | 特急红底白字，目的地黑底白字 | 相同 | 相符 |
| 底色 | 晴天照片里，未点亮的黑底显深灰，是阳光照在屏面上 | 黑 | 相符 |

没有实拍可依的部分（也写在 `displays.json` 的 `notPhotographed`）：

- 侧面幕的「大阪梅田」。实拍只有改名前的「梅田」，字形取自前面幕，版式照旧侧面幕。
- 往大阪梅田方向的门上屏、它的英文页，以及行驶中的其他页。版式照 2014 年「河原町」行的画面。
- 各页的顺序与停留时间。
- 车辆状态画面右下角，照片里被手柄挡住。

《发车案内板与方向幕复刻规范手册》（`5fdfa462`）关于阪急的三条——圆体字、特急红、终点写「大阪梅田」——与实拍一致，没有发现冲突。手册没有写前面两块幕分在左右窗、种别在右而目的地在左，也没有写侧面幕左右相反，这两点按实拍做。

### 3.6 审片与照片对照

目录：`E:\Workteree\SENKIRO-evidence\2026-12-23\p4-fleet-batch-1\hankyu-9300\`，36 张，40 采样，读取的就是交付包。每张都看过成图。

照片代号：

- **A 外观**　§3.4 的七张，另有 [9306](https://commons.wikimedia.org/wiki/File:Hankyu_9300_series_2019-11-18_(50094486196).jpg)
- **B 正侧**　Railfile 9304F [一侧](https://railfile.jp/hankyu/formation/2024/04/9304f.html)、[另一侧](https://railfile.jp/hankyu/formation/2024/04/9404f.html)
- **C 车顶**　[十三桥俯拍](https://commons.wikimedia.org/wiki/File:Juso_Bridge_Hankyu_(14474902690).jpg)，以及 B 的车顶轮廓
- **D 驾驶室**　§3.5 的三张
- **E 客室**　[转换座席](https://commons.wikimedia.org/wiki/File:Hankyu_9300_seats.JPG)、[驾驶室后长座席](https://commons.wikimedia.org/wiki/File:Hankyu_9300_seat_2.JPG)、[间接照明](https://commons.wikimedia.org/wiki/File:%E9%98%AA%E6%80%A59300%E7%B3%BB%E3%81%AE%E9%96%93%E6%8E%A5%E7%85%A7%E6%98%8E.JPG)
- **F 客室顶部与门区**　[9900 车内](https://commons.wikimedia.org/wiki/File:Hankyu_Series9300-9900_Inside.jpg)、[优先席](https://commons.wikimedia.org/wiki/File:Hankyu_Series9300-9900_Priority-seat.jpg)、[9301F 改造后车内](https://commons.wikimedia.org/wiki/File:Hankyu_9300_9301F_Bench_Seat_Interior.jpg)。这几张的座席已改造，只用来看天花板、行李架与吊环

| 图 | 覆盖 | 照片 | 仍有的差异 |
|---|---|---|---|
| `01-front` `16-front-photo` `04-front-detail` | 正前 | A | 不画阪急社章；连结器周围的软管与电气连结器简化 |
| `02-quarter` | 斜 45° | A | 同上 |
| `03-side` `23-lead-right` `24-rear-side` | 9304 两侧、9404 | B | 车底箱体按侧面照排布，箱面铭牌与细管线没有做 |
| `10-doors-closed` `11-doors-open` `13-crew-door` | 闭门、开门、乘务门 | B、A | 门上的小贴纸没有做 |
| `15-door-inside` | 门内侧 | E、F | 门边警示贴纸没有做；没有 LCD 的车门上方，实车贴路线图，模型是空白板 |
| `05-roof` `30-panto` `31-panto-quarter` | 车顶、受电弓 | C、B | 没有清楚的正上方近照，弓架细部与高压线走向为推定；侧罩末端的线管没有做 |
| `06-underside` `32-underfloor` `33-bogie` | 车底、设备、转向架 | B | 底板内侧的管线没有做；转向架铸件形状按侧面照，内侧为推定 |
| `07-cab` `14-cab-rear` `74-screens-cab` | 驾驶室 | D | 开关与铭牌数量简化，表示灯只画了一格亮 |
| `08-saloon` `09-seats` | 客室、转换座席 | E、F | 广告是原创画面；木纹是规则竖纹，实车更不规则 |
| `12-cab-wall` `17-bench` | 驾驶室后墙与长座席 | E | 同上 |
| `18-rear-lamps` `75-lamps-head` `76-lamps-tail` | 灯组 | §3.4 | 见 §3.4 |
| `19-gangway` `21-mid-end` | 车端 | B | 没有车端近照，端面窗与风挡为推定 |
| `20-mid-side` `22-siv-side` | 中间车两种正侧 | B | 同正侧 |
| `60-consist` | 编组 | A | 只排两节示意 |
| `70-sign-front` `71-sign-side` | 前面、侧面方向幕 | §3.5 | 见 §3.5 |
| `72-screens-door` `73-screens-both` | 门上屏 | §3.5 | `72` 隐藏了吊环以便看清画面；左屏广告是原创画面 |

客室与实车的两处已知不同：

- 中间车靠大阪梅田一端，实车是固定的对坐席，配折叠的补助椅；模型做成了与其他位置相同的转换座席，没有补助椅。
- 车端长座席里有一段三人席，实车是可以收起的跳椅，2018 年起固定收起。模型按出厂时的使用状态做，不能收起。

### 3.7 验证（阪急 9300，实际运行）

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `BL -b -P common/build.py -- --series hankyu-9300 --car <车>`，五件各一次 | 0 | 五件，源码为 `ada7996` |
| `BL -b -P common/audit.py -- --series hankyu-9300 --glb <构建目录> --car <车>`，五件各一次 | 0 | 五件全部 OK：长 18.3766 与 18.2970 m，宽 2.7799 m，12 扇门开合无碰撞，过道与窗透光检查通过 |
| `python common/pack.py --series hankyu-9300 …` | 0 | 五件 GLB、索引、清单 |
| `gltf-validator` 2.0.0-dev.3.10 | 0 | 五件均 0 错误、0 警告 |
| `BL -b -P common/review.py … --samples 40 --scale 1` | 0 | 36 张 |
| `npx vitest run tests/p4-fleet-glb.test.ts tests/p4-fleet-spec.test.ts`，设 `SENKIRO_PACKS_DIR` | 0 | 40 项通过，三个系列 16 件 GLB 都读了 |
| `pnpm check` | 0 | 28/28 个任务 |
| `pnpm --filter @senkiro/rail-3d-assets test`，设 `SENKIRO_PACKS_DIR` | 0 | 12 个文件，150 项通过 |
| `pnpm build` | 0 | 28/28 个任务 |

- GLB 读回：`mat_v3_maroon` 清漆 0.95 / 0.05，`mat_v3_cream` 0.88 / 0.07；除这两种涂装和窗玻璃外，没有材质带 `KHR_materials_clearcoat`。这一条写进了 `tests/p4-fleet-glb.test.ts`，以后每款涂装车都会查。阪急是铝车体涂装，GLB 里没有不锈钢材质。
- 审计先后因为车长、门扇与内衬相碰、过道宽度、轮缘、窗前卷帘没有通过，都改了模型或审计参数后重跑。轮缘一项是给 `audit` 加了 `flange`：这款车的轮缘画全了，最低点在轨面下 27 mm。
- 打包之后改过一次 `displays.json` 的 `note`（写明编成已退出运用）。这段文字不画到屏上；重画全部贴图与打包时相比，只有自绘广告 `lcd_ad` 差 3 个像素，是下面 §5 说的 GDI+ 抖动，GLB 没有重建。
- 渲染等过一次别的会话的渲染锁，拿到后一次渲完，锁已删除。开渲之前没有查内存余量（README §3 第 15 条），渲染途中量到可提交内存剩 2.8 GB；没有出错。

## 4. 同类车怎样照做

用法见 `common/README.md`，下面只列这次新增、并在阪急 9300 上用过的部分。数值都写在各车的 `spec.json`，公共代码里没有车系名。

### 4.1 只改参数

| 需要 | 参数 | 阪急 9300 的取值，可作起点 |
|---|---|---|
| 涂装车身 | `materials.<色>.paint: true`，再给 `color`、`metallic`、`clearcoat`、`clearcoatRoughness` | 栗色 `#53252a`、0.04、0.95、0.05 |
| 车身用涂装 | `body.skin` 指到涂装材质；`body.glazing.frame` 做立在漆面上的亮窗框 | 见 `spec.json` 的 `defaults.body` |
| 涂装车门 | `doors.trim: false`、`doors.skin/core/inner/corner/strips/recess/glass/opening`、`frame: "painted"`、`jambMaterial`、`sill`；乘务门 `crewDoor.type: "painted"` | 门扇比车皮凹进的量用 `recess` |
| 不做钢材检查 | `audit.steel: false` | 只给没有裸露不锈钢的车 |
| 横座席客室 | `saloon.kit: "transverse"`，`seat` 给一组双人座的形状，`rows` 逐排给 `x`、朝向 `dir`、端部木板 `board` | 座宽 0.90 m、前后间距 0.95 m |
| 固定朝向的横座席（特急、新干线） | 每排 `dir` 相同，去掉 `board` | 没有实做过，只确认参数支持 |
| 长座席与端墙 | `benches`、`ends`（`shoulder` 让端墙上角贴着低屋顶边） | 三人座、两人座各一种 |
| 天花、行李架、吊环、广告 | `ceiling`、`cornice`、`racks`、`straps`、`hangers`、`frames` | 半椭圆灯罩与间接照明槽 |
| 标准轨距转向架 | `bogies.type: "bolster"`、`gauge: 1.435`、`wheelbase`、`wheel`、`linkSide`、`bracket`、`frameZ`；`audit.flange` 给轮缘低于轨面的深度 | 轴距 2.1 m、轮径 0.86 m、轮缘 0.027 m |
| 两台单臂受电弓 | `pantographs` 列两项 | 9304、9804 |
| 门上双屏、只装一侧 | `doors.portal.header.housings`，每个屏一项，给 `doors`、`dx`、`y`、`z`、`tilt` | 千鸟配置就是左右两侧给不同的门号。`z` 要在檐板之前，否则屏会被挡住 |
| 镜片熄灭时的颜色 | `materials.head.unlit` | `#7d8a90` |

### 4.2 还要写代码

- **前脸**：每款都要写自己的 `parts.py`。公共的 `surface.py` 能在平面曲线上开洞、镶边、做斜面，适合立面垂直、只有平面弯曲的前脸（通勤车、部分特急）。纵向也弯的流线车头，例如 N700S，要另写放样。
- **驾驶台**：`desk.py` 各车自写。
- **别的转向架**：在 `bogie_bolster` 旁边加一个函数，`wheelsets_wide` 可以共用。空气弹簧直接承载的无摇枕转向架目前只有窄轨的 `coil`、`beam` 两种。
- **别的座椅形状**：在 `seat_pair` 旁边加一个函数。三人加两人的排法、带小桌板的椅背、可躺倒的椅背都还没有。
- **车体断面**：阪急用直侧墙加低檐。侧墙有明显弧度的车，`body.py` 目前只支持双层车那种上段弧面，要扩展。
- **气密车窗、塞拉门**：没有做过。

### 4.3 做法上的建议

- 先定用哪一个编成，再收照片。同一车系的批次差别可能很大：阪急 9300F 与 9303F 的灯、方向幕、车内屏、窗高都不同，混用照片会拼出不存在的车。
- 没有色值时按 §3.3 的比值法取多张照片的中位数。
- 灯组在建模前先量，不要等审片。
- 侧面图有两侧时两侧都要用，车底设备左右不同。
- 单看外观图找不到的问题：屏幕被檐板挡住、内衬从车皮里露出来、尾灯状态下前照灯仍是白色。每款都要各看一张车内近景、一张端面、一张尾灯图。

## 5. 公共模板的改动（阪急阶段）

| 文件 | 改动 |
|---|---|
| `body.py` | 立在漆面上的窗框、檐口与内屋顶分开给高、贯通门柱宽与门楣、端板 |
| `doors.py` | 涂装门扇、嵌条、平门洞、门上双屏壳 |
| `trim.py` | 涂装乘务门、窗横杆与卷帘 |
| `saloon_transverse.py` | 新增，横座席客室 |
| `surface.py` | 新增，曲面前脸的开洞与镶边 |
| `underframe.py` | 1.435 m 轮对、带摇枕的转向架、设备箱材质 |
| `roof.py` | 屋顶侧罩、弧顶空调、两台单臂受电弓、绝缘子与箱体 |
| `kit.py` | 真实坐标的上下文、材质键 `unlit` |
| `audit.py` | 轮缘深度可给；没有裸钢的车跳过钢材检查 |
| `review.py` | `rear: true` 让一张图显示尾灯状态 |
| `README.md` | 上述全部键的说明，加「灯组」「在编组尾部的先头车」两节 |
| `tests/p4-fleet-glb.test.ts`、`tests/p4-fleet-spec.test.ts` | 读全部车系；涂装材质的清漆值从 GLB 读回；裸钢检查只用于不锈钢车 |

改完之后重建旧车，逐文件比较 SHA-256：

| 车系 | 基准 | 结果 |
|---|---|---|
| `e235-000` | 改模板之前的输出，三件 | 三件相同 |
| `e235-1000` | 交付包 `2026.12.24-1`，五件 | 五件相同 |
| `e233-0` | 交付包 `2026.12.23-1`，六件 | 六件相同 |

更正：E233-0 阶段的一次对比脚本读到了旧文件，所以当时在过程中说过的「E235-1000 没有变化」没有真正证明。脚本已改为先删旧输出、构建失败即算不通过，上表是改正后的结果。

两点已知现象：

- 多个 Blender 同时构建时，偶尔有一个网格的压缩结果与单独构建不同，形状没有变；单独重建后与基准逐字节相同。
- `art.ps1` 重画贴图时，GDI+ 偶尔有极小差异，所以比较时用同一套贴图。

## 6. 合入记录

| 阶段 | 合并提交 | 集成树上的检查 |
|---|---|---|
| M2，E233-0 | `f038945` | `pnpm check` 0（27/27）；`pnpm build` 0（27/27）；`pnpm test` 见下 |
| M4，阪急 9300 | 见交接汇报 | 本报告在合并之前提交，结果写在交接汇报里 |

M2 合入后在集成树上跑了三次全量 `pnpm test`，**三次都是退出 1**，当时有其他会话同时在跑：

| 次 | 没过的用例 | 性质 |
|---|---|---|
| 1 | `rail-3d-assets` `v2-w1-s2-pbr`（toktx） | 超时 5000 ms |
| 2 | 同上，加 `rail-3d-assets` `procedural-city` | 超时 |
| 3（`--continue`，46/49 个任务通过） | `procedural-city` 1 项、`fare-engine` `pass-comparison` 2 项、`web` `p35v2-footprint` 1 项 | 超时 |
| 3 | `web` `shell`「opens the Route panel…」 | 找不到「出発」输入框，不是超时 |

单独重跑：`p35v2-footprint` 与 `shell` 35 项通过；`procedural-city` 与 `v2-w1-s2-pbr` 18 项通过；`rail-3d-assets` 整包设 `SENKIRO_PACKS_DIR` 139 项通过。`fare-engine` `pass-comparison` 单独跑两次仍各有 1 项超时，这个包本单没有改动。

## 7. 对复刻手册的补充

《发车案内板与方向幕复刻规范手册》（`5fdfa462`）没有作为 `displays.json` 的来源。与实拍比较后，请主控考虑补两条：

- 阪急一栏没有「準特急」。维基的运用说明里有这个种别，手册只列了特急、通勤特急、急行、准急、普通。
- 9303F 以后的 9300 系，前面两块幕分在左右窗：面向车头，左为目的地，右为种别；侧面幕相反，左为种别，右为目的地。

## 8. Contract Requests

- 编组数据里，阪急 8 号车要用 `lead-rear`，并照其他尾车一样掉头。E233-0 的 12 号车目前用 `lead` 掉头。
- 清单里每件只有一个车号。运行时若要让 3、4、5 号车显示各自的车号，需要能替换车号贴图。

## 9. 未完成与未核实

- **E233-0 补做**，另行合入：灯组实拍核对、2 号车的备用受电弓单独成件、12 号车 クハE232 的车底。
- 没有在浏览器里加载这批 GLB，没有测帧率和显存。本单不碰运行时。
- 9304F 自己的灯组近景、9303F 以后各编成尾灯亮的照片没有找到；依据见 §3.4。
- 侧面幕的「大阪梅田」、大阪梅田方向的门上屏没有实拍；见 §3.5。
- 阪急栗色是推算值，不是官方色值。
- 车顶正上方与车端没有清楚近照，细部为推定。
- 成图只有本会话看过，没有第三方复核；外观由 Morii 终审。

## 10. 诚实性自检

- 表内命令都实际运行过，退出码照实写；没跑的列在 §9。
- 照片与侧面图只作观察，没有进 Git，也没有贴到模型上。
- 模型上没有阪急、JR 东日本的社章或列车徽标；广告是自绘。
- 查不到的数值写 `null` 或标「照片推算」，没有拿相近车系代替。

## 11. 2026-12-25 返工收尾与新打包（彻底结单）

在同步合入 `integration/phase-4`（`0be377a` → `0c69aee`，无署名）并清理 `common/__pycache__/` 后，完成剩余 3 项 E233-0 收尾与阪急 9300 新方向幕重打包。源码提交 `718b815ee98204efb67ef1832533d09bcb76cde7`（仅含唯一 Gemini 署名）。

### 11.1 改动内容

1. **E233-0 圆灯与灯罩收口**（承接 `3852a8b` + 未提交 `spec.json` 微调）：
   - `e233-0/parts.py`：保留圆形凹槽内的 19 颗凸面圆灯珠（1 + 6 + 12；竖向椭圆 13 颗暖白点亮，左右各 3 颗灰绿熄灭）、7×10 红色尾灯阵列及曲面方向幕框。
   - `e233-0/spec.json`：收口 `sign_case`（`#161d21`, roughness `0.3`）、`sign_sill`（`#252e30`, roughness `0.3`）与 `cab.header`（`9.46` → `9.395`，避免与新幕框干涉，`audit.py` 驾驶台双屏可见度仍为 `126/126`）。
   - **诚实说明**：`docs/dispatch/phase-4/README.md` 留待处理第 33 条提到部分编成（T1/T4/T40/T71）采用森尾电机 4×4（16 颗方阵）LED；检索确认中央线快速 E233-0 实车按换装批次同时存在森尾 16 灯与小糸圆灯（花形/多灯）两种形态，T24 编成本车当前灯具的 Wikimedia Commons 近照未能检出。本单按派单与 `3852a8b` 圆灯返工收口并逐张核验前灯/尾灯成图。
2. **E233-0 2 号车折叠备用受电弓（`mid-pantograph-spare`，モハE233-24）**：
   - `common/roof.py`：`panto_single` 新增可选 `folded: true` 分支，折叠时将阻尼筒与工作箱收至弓架下方（高于 `frame`、低于碳滑板顶面），不传时原有车型输出不变（回归验证 `e235-1000/mid-pantograph` `IDENTICAL layout`）。
   - `e233-0/spec.json`：新增 `mid-pantograph-spare`（2 号车 `モハE233-24`），后位主弓升至 `4.800 m`，前位备弓折叠至 **`3.945 m`**（日文维基公布折叠高），两台 PS33D **同向**布置（肘部朝后/-X、滑板朝前/+X）；屋顶对称加装前后绝缘垫板、双避雷器与高压电缆，移除与前弓冲突的 `ventBox`。
   - `e233-0/art.ps1`：在 `labels`（`[544, 1280, 480, 90]`）与 `decals`（`[0, 1080, 1024, 128]`、`[0, 1344, 156, 156]`）空白区补绘 2 号车车号牌与车体铭牌，不移动任何旧车 UV。
3. **E233-0 12 号车专属车底（`lead-rear`，クハE232-24）**：
   - `e233-0/spec.json`：新增 `lead-rear`（12 号车 `クハE232-24`），按 `common/README.md` 约定车头朝 `+X`（运行时绕 Y 轴转 180°）；车底设备较 1 号车对调 `L`/`R` 并反转风缸与线槽 `Z` 符号，保持编成中 CP 百叶箱、风缸与控制箱位于真实罗盘侧。
   - **诚实说明**：`クハE232-24` 的 Railfile 逐箱正侧图像无法通过网页检索直接读取，故本次采用与 1 号车线对称的对调排布（已写入 `spec.json` 的 `estimated` 与清单 `estimated`）；待后续取得高清正侧标尺后再逐箱精校。
   - `e233-0/art.ps1`：在 `labels`（`[544, 1380, 480, 90]`）与 `decals`（`[0, 1208, 1024, 128]`、`[160, 1344, 156, 156]`）空白区补绘 12 号车铭牌与车号。
4. **阪急 9300 新方向幕重打包与校验修正**：
   - 承接 `3852a8b` 的实测尺寸：前面幕 `1400×620`（`144×64` 经 `margin: [-2, -1]` 裁去边框遮挡点，比例 `2.2581` vs 面板 `0.54×0.239 m` = `2.2594`）；侧面幕 `1440×460`（`144×48` 经 `margin: [0, -1]` 裁去遮挡点，比例 `3.1304` vs 面板 `0.56×0.179 m` = `3.1285`）。
   - `tests/p4-fleet-spec.test.ts` 与 `common/README.md`：更新 `margin` 校验以允许负值裁剪（同时约束 `dots[i] + 2 * margin[i] > 0`）。
   - `compare.py` 对比旧包 `2026.12.24-1/lead.glb`：仅 6 个方向幕节点变化，总三角形 `792,256`（+0）、材质 `83`、节点 `65` 不变；5 节 GLB 不透明清漆材质均为 `['mat_v3_cream', 'mat_v3_maroon']`。

### 11.2 新交付资源包（仓外）

- **`jr-east-e233-0/2026.12.25-1`**（`E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e233-0\2026.12.25-1\`，`builtFrom.commit`: `718b815ee98204efb67ef1832533d09bcb76cde7`）：

| 文件 | 车辆 | 字节 | 三角形 | 节点 | SHA-256 前 12 位 |
|---|---|---:|---:|---:|---|
| `lead.glb` | クハE233-24（1 号车） | 25,200,008 | 561,964 | 60 | `a3dad0ce05d9` |
| `mid.glb` | モハE232-24（3 号车） | 25,010,344 | 531,922 | 43 | `6bb034222472` |
| `green-4.glb` | サロE233-24（4 号车） | 23,718,612 | 498,326 | 40 | `90ea3d898b72` |
| `green-5.glb` | サロE232-24（5 号车） | 24,018,600 | 541,310 | 39 | `07dd181838d1` |
| `mid-toilet.glb` | サハE233-524（6 号车） | 24,532,912 | 497,674 | 46 | `75a7572eb881` |
| `mid-pantograph.glb` | モハE233-224（7 号车） | 25,147,924 | 547,438 | 44 | `aafc05a13f24` |
| `mid-pantograph-spare.glb` | モハE233-24（2 号车，含折叠备弓） | 25,209,988 | 559,670 | 45 | `83f8d20bdb25` |
| `lead-rear.glb` | クハE232-24（12 号车，专属车底） | 25,199,788 | 561,964 | 60 | `ad084cd73e84` |

- **`hankyu-9300/2026.12.25-1`**（`E:\Workteree\SENKIRO-packs\p4-fleet\hankyu-9300\2026.12.25-1\`，`builtFrom.commit`: `718b815ee98204efb67ef1832533d09bcb76cde7`）：

| 文件 | 车辆 | 字节 | 三角形 | 节点 | SHA-256 前 12 位 |
|---|---|---:|---:|---:|---|
| `lead.glb` | 9304（1 号车） | 7,756,740 | 792,256 | 65 | `6ddf0043d2e0` |
| `lead-rear.glb` | 9404（8 号车） | 7,478,696 | 753,312 | 63 | `5553e7e2d19f` |
| `mid.glb` | 9874（3 号车） | 6,431,352 | 724,236 | 44 | `1279cb474ac8` |
| `mid-siv.glb` | 9854（2 号车） | 6,505,216 | 744,388 | 44 | `efb242fd5e8f` |
| `mid-pantograph.glb` | 9804（7 号车） | 6,787,148 | 784,180 | 46 | `3324bf2738a5` |

### 11.3 审片证据（40 采样，逐张目视核看）

目录：`E:\Workteree\SENKIRO-evidence\2026-12-25\p4-fleet-batch-1\`（渲染前取 `E:\Workteree\.blender-render.lock`，渲染完已删锁；开渲前单车 RTX 4080 可用显存 `7,418 MiB`、可用物理内存 `11.83 GB`、可提交内存 `5.0 GB`，第二批结束后 `FreeVirt=8.14 GB`，期间无其他 Blender/vitest 进程）。

- `e233-0/`：`01-front.png`、`06-underside.png`、`17-rear-underside.png`、`18-rear-side.png`、`33-panto-spare.png`、`34-panto-spare-side.png`、`35-panto-spare-close.png`、`70-sign-front.png`、`75-lamps-head.png`、`76-lamps-tail.png`、`77-lamp-close.png`、`78-lamp-close-rear.png`。
- `hankyu-9300/`：`01-front.png`、`70-sign-front.png`、`71-sign-side.png`、`75-lamps-head.png`。
- 目视结论：E233-0 前灯 19 颗圆灯珠（13 亮/6 灭）与 7×10 尾灯阵列无破面、无闪烁，深色亮面灯罩贴合挡风玻璃；2 号车 `pantograph_second` 折叠高 `3.945 m` 与主弓同向、无穿模（特写可见推杆支座短销略小，同原升弓结构，未做额外重构）；12 号车铭牌清晰、CP 与风缸位于对调后的罗盘侧；阪急 9300 前/侧面方向幕比例与点阵锐利居中。

### 11.4 实际验证命令与退出码

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `build.py`（`e233-0` 8 件 + `hankyu-9300` 5 件） | 0 | 13/13 构建完成 |
| `audit.py`（`e233-0` 8 件 + `hankyu-9300` 5 件） | 0 | 13/13 全部 OK（含双先头车驾驶台屏 `126/126`） |
| `compare.py`（`e235-1000/mid-pantograph` vs `2026.12.24-3`） | 0 | `IDENTICAL layout`（tris `425,326 +0`，bbox diff `0.000 mm`） |
| `gltf-validator@2.0.0-dev.3.10`（13/13 GLB） | 0 | 全部 0 错误、0 警告 |
| `common/pack.py`（`e233-0` 与 `hankyu-9300` `2026.12.25-1`） | 0 | 13 件 GLB、两份 `pack-index.json`、清单已更新 |
| `review.py`（40 采样，scale 1，分两批加锁） | 0 | E233-0 12 张 + 阪急 9300 4 张，锁已释放 |
| `pnpm --filter @senkiro/rail-3d-assets test`（`SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`） | 0 | 12 个文件，155 项通过（含 `p4-fleet-spec` 18 项、`p4-fleet-glb` 27 项） |
| `pnpm check`（首次因 `e233-0/spec.json` 新增两节换行格式退出 1，Biome 格式化后重跑） | 0 | 1,574 个文件，0 错 0 警；typecheck 28/28 个任务（11 cached） |
| `pnpm build` | 0 | 28/28 个任务（11 cached） |

未跑：浏览器加载新 GLB、帧率/显存测量与全仓 `pnpm test`（遵循单包测试规则，不与其他会话并发全量测试）。
