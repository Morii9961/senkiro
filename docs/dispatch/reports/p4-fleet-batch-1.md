# Dispatch Report — P4-S5-C（E233-0 与阪急 9300）

- **Status**: `IN_PROGRESS`：E233-0（M2）完成，阪急 9300（M3、M4）进行中
- **Branch**: `claude/p4-fleet-batch-1-744626`
- **Base Commit**: `e74c274`
- **Head Commit**: 本报告所在提交；E233-0 模型源码截至 `110b813`，清单 `f0707ad`
- **Model Used**: Claude Opus 5.6

## 1. Owned Paths Check

- 改动全部在 `ownedPaths` 内：`YES`
  - `packages/rail-3d-assets/blender-src/p4-fleet/common/**`
  - `packages/rail-3d-assets/blender-src/p4-fleet/e233-0/**`
  - `packages/rail-3d-assets/src/manifests/p4-fleet.ts`（只加 `jr-east-e233-0` 一段）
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
