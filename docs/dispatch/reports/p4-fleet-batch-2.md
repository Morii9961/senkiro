# Dispatch Report — P4-S5-C3（JR 西日本 225 系 100 番台、JR 东日本 E259）

- **Status**: 225 系 100 番台、E259 都已完工；回归样本 `e235-000/` 的灯组已同步（§4）
- **Branch**: `claude/p4-fleet-batch-2-aefb12`
- **Model Used**: Claude Opus 5.6。接手前 `225-100/` 与 `e259/` 的初稿由 Gemini 做成，本单按照片逐项重核；225 系的车头、车内、车顶与规格全部重写。
- **清漆检查**：接手前的用例会放过没有清漆的涂装，已用小分支 `feat/p4-fleet-lacquer-check` 单独修好（实做 `e03a319`，合并 `3d62e0c`）。

## 1. Owned Paths Check

- 改动全部在派单书 §5 列出的目录内：`YES`
  - `packages/rail-3d-assets/blender-src/p4-fleet/225-100/**`、`…/e259/**`
  - `packages/rail-3d-assets/blender-src/p4-fleet/common/saloon_convertible.py`、`…/saloon_reclining.py`（新文件；`common/` 已有文件没有改）
  - `packages/rail-3d-assets/blender-src/p4-fleet/e235-000/**`（主控另派的灯组同步）
  - `packages/rail-3d-assets/src/manifests/p4-fleet.ts`（只加本单车型的段落）
  - `packages/rail-3d-assets/tests/p4-fleet-spec.test.ts`（规格用例按 `build.py` 的规则合并 `defaults`、`groups`、`cars`）
  - `packages/rail-3d-assets/tests/p4-fleet-glb.test.ts`（窗玻璃透明度：规格表写了就按规格表核对，限 0.41–0.75；没写仍是 0.41）
  - `docs/dispatch/reports/p4-fleet-batch-2.md`
- `pnpm-lock.yaml` 没有变化。GLB、渲染图、照片都不在 Git 里。

## 2. JR 西日本 225 系 100 番台（I12 编成，8 辆，3 次车）

### 2.1 交付的 GLB

位置：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-west-225-100\2026.12.26-1\`，附 `pack-index.json`。字节数、散列、三角形数与节点名在 `src/manifests/p4-fleet.ts`。

车号 → GLB（1 号车在敦贺、长滨一侧，8 号车在姬路、播州赤穗一侧）：

| 号车 | 车号 | GLB | 说明 |
|---:|---|---|---|
| 1 | クモハ225-109 | `lead-rear.glb` | 带驾驶室，受电弓一台在连接端；编组时绕 Y 转 180° |
| 2 | モハ224-121 | `mid.glb` | 无受电弓 |
| 3 | モハ224-122 | `mid.glb` | 同上 |
| 4 | モハ225-613 | `mid-panto.glb` | 受电弓一台 |
| 5 | モハ224-123 | `mid.glb` | 无受电弓 |
| 6 | モハ224-124 | `mid.glb` | 同上 |
| 7 | モハ225-414 | `mid-2panto.glb` | 受电弓两台，其中一台折叠 |
| 8 | クモハ224-109 | `lead.glb` | 带驾驶室、厕所、轮椅位；朝姬路 |

- 同一 GLB 用于多个号车时，车体上的车号仍是表中第一辆的。
- 选 I12 的理由：3 次车（川崎重工，2020-10-13 出场）的 8 辆编成，前照灯为 LED，正面、两侧和车内都有照片。
- 700 番台 A シート车不做，按派单书。

### 2.2 尺寸依据

| 项目 | 采用值 | 依据 |
|---|---|---|
| 连结面间距 | 20.0 m | [日文维基](https://ja.wikipedia.org/wiki/JR%E8%A5%BF%E6%97%A5%E6%9C%AC225%E7%B3%BB%E9%9B%BB%E8%BB%8A)（修订 111802312） |
| 车体长、宽 | 先头 19.570、中间 19.500 m；2.950 m | 同上 |
| 地板高、受电弓折叠高 | 1.120 m；不高于 4.085 m | 同上 |
| 编组与车号 | §2.1 | [4gousya](https://4gousya.net/jr_w/6425.php)、[jrrollingstock](https://jrrollingstock.travel.coocan.jp/Urban/225-100~jp.html)、[I12 出场](https://railf.jp/news/2020/10/14/201500.html) |
| 前脸轮廓、灯组、幌、裙板 | 见 `spec.json`、`front.py` | **照片推算**，约 ±20 mm |
| 侧面下部内收 | 门槛处每侧 90 mm | **照片推算** |
| 接触线高 | 4.80 m | **推定** |

### 2.3 灯组、屏幕、涂装逐项对照

| 部位 | 实拍 | 模型 | 结论 |
|---|---|---|---|
| 灯组形状 | 每侧一只斜置的叶形黑框灯罩，外端高、内端低 | 同 | 一致 |
| 灯组内容 | 内侧一只橙色雾灯，中间一只白色 LED 前照灯，两只都是圆灯；外侧一块红色尾灯 | 同；前照灯内有分格的 LED 透镜 | 一致。初稿把两只圆灯都做成前照灯，已改 |
| 尾灯点亮 | 外侧红块亮，两只圆灯灭 | 同（`76-lamps-tail`） | 一致 |
| 种别屏 | 中央贯通门上方，黑底，`A` 蓝底白字加蓝字「新快速」，下行 Special Rapid Service | 同 | 一致 |
| 行先屏 | 照片右侧前窗内上方，黑底暖白字「姫 路 / Himeji」 | 同；平屏沿弧窗两端的弦摆放 | 一致 |
| 侧面屏 | 每侧一块，种别、行先、号车同屏，点阵可数 | 同，已点亮 | 一致。初稿没有点亮，已改 |
| 前脸 | 深灰面罩只占窗区与贯通门上部，下缘呈弧形；下部为香槟灰涂装 | 同 | 一致 |
| 腰线 | 从上到下白、棕、蓝、卡其；绕过车头时下弯 | 同 | 一致 |
| 侧面 | 拉丝不锈钢，窗间棕色贴膜，门外框突出，门槛下黄线 | 同；不锈钢不加清漆，车头涂装 `paint: true` | 一致 |
| 贯通门两侧 | 灰色转落防止幌 | 同 | 一致 |

屏幕内容来自一趟真实列车：新快速 3431M 姬路行（大阪 10:15、尼崎 10:21、神户 10:41、姬路 11:18，[JR 西日本时刻表](https://timetable.jr-odekake.net/train-timetable/64141?date=20261224)）。车内海报与 LCD 右屏是原创画面。

### 2.4 审片与照片对照

目录：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-225-100\`，29 张，40 采样，每张看过成图。渲染之后只把一个节点从 `saloon_lcd_mounts` 改名为 `saloon_screen_mounts`，几何与材质没有变，所以图没有重渲。

照片代号（只在本机对照，不进 Git）：

- **A 正前与斜 45°**　[I12 新快速](https://commons.wikimedia.org/wiki/File:Series-225-100-I12-S.Rapid.jpg)、[U9 雾灯与 LED 前照灯](https://commons.wikimedia.org/wiki/File:Series-225-100-U9-Local.jpg)、[蓝字新快速](https://commons.wikimedia.org/wiki/File:225-100_S.Rapid.jpg)、[灯组近景](https://commons.wikimedia.org/wiki/File:HID_225-100.jpg)
- **B 正侧与尾灯**　[U6 编成各车](https://commons.wikimedia.org/wiki/File:JRW_Series_225-100_set_U6_M224115.jpg)、[I12 与 U7 连挂](http://tetsusha.blog.jp/archives/25400728.html)
- **C 侧屏**　[kansai-jruser](https://kansai-jruser.com/archives/himeji-special-rapid-for-kyoto.html)、[seventhheaven1992](https://ameblo.jp/seventhheaven1992/entry-12210995521.html)
- **D 车内**　[モハ224-156](https://commons.wikimedia.org/wiki/File:JRW_Moha224-156_Inside.jpg)、[车内双联 LCD](https://commons.wikimedia.org/wiki/File:225-100_Inside_the_car.jpg)，以及 C 的第二页
- **E 驾驶室**　225 系 0 番台驾驶台（A 的灯组近景同一作者）

| 图 | 覆盖 | 照片 | 仍有的差异 |
|---|---|---|---|
| `01-front` `04-front-detail` | 正前 | A | 不画 JR 标；连结器旁软管简化 |
| `02-quarter` | 斜 45° | A | 同上 |
| `03-side` `15-lead-rear-side` `20-mid-side` `32-panto-2-side` | 正侧 | B | 车底箱体按侧面照排布，箱面小字没有做；L 侧车号牌由 R 侧推出，**推定** |
| `10-doors-closed` `11-doors-open` `16-saloon-door` | 开关门、门内侧 | B、C | 门边警示贴纸文字简化 |
| `13-crew-door` | 乘务门、幌 | A、B | — |
| `05-roof` `30-panto-1` `33-panto-spare` | 车顶、受电弓 | B | 没有正上方照片，小件横向位置为**推定** |
| `06-underside` | 车底 | B | 没有车底照片；底板下的管线没有做 |
| `07-cab` `74-screens-cab` | 驾驶室 | E | 100 番台没有清楚的驾驶台照片，按 0 番台做，**推定** |
| `08-saloon` `09-seats` `12-aux-seats` | 客室、转换座椅、门旁固定座与补助椅 | D | 吊挂广告是原创画面 |
| `14-toilet` | 厕所与轮椅位 | D | 厕所内部没有做 |
| `21-mid-end` | 车端 | B | 高压线缆与车端软管简化 |
| `60-consist` | 编组 | A、B | 只排三节示意 |
| `70-sign-front` `71-sign-side` | 方向幕近景 | A、C | 侧屏的号车固定为 8，运行时按 `position` 换 |
| `72-screens-ceiling` | 车内屏 | D | 屏数与位置（每节五组）由两张照片推出，**推定** |
| `75-lamps-head` `76-lamps-tail` `77-lamp-close` | 前照灯亮、尾灯亮 | A、B | — |

本款没有绿色车。

### 2.5 验证（225 系，实际运行）

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `common/build.py --series 225-100`，五种车 | 0 | 节点改名后重建，五节都写出 |
| `common/audit.py --series 225-100` | 0 | 5/5 OK；每节 12 处门扇扫掠、1 处走道盒、10 条玻璃射线 |
| `gltf-validator` 2.0.0-dev.3.10 | 0 | 5 个 GLB 都是 0 错 0 警 |
| `common/review.py … --samples 40 --scale 1` | 0 | 29 张 |
| `npx vitest run`（`rail-3d-assets`，设 `SENKIRO_PACKS_DIR`） | 0 | 13 个文件，183 条全过 |
| `pnpm check` | 0 | 28 项全过，无缓存 |
| `pnpm build` | 0 | 28 项全过，无缓存 |

- 没有运行：浏览器里加载这批 GLB、真机帧率与显存测量。本单不碰运行时。

### 2.6 新增公共能力：`common/saloon_convertible.py`

近郊车的转换座椅客室，`"kit": "convertible"`。座椅本体、地板、海报、嵌条沿用 `saloon_transverse`，键见 `common/README.md`；另加下面的键。长度单位米，`y` 从地板算，`z` 从车体中线算。

| 键 | 含义 |
|---|---|
| `rows[]` | `x` 座位中心，`dir` 乘客朝向，`sides`（默认 `LR`），`board` 门侧固定座后带隔板，`priority` 写哪一侧用优先席绒布 |
| `priorityCloth` | 优先席材质 |
| `armPanel` | 走道侧模塑扶手板：`profile` 侧面轮廓、`t` 厚、`ribs` 底部格栅 `[x0, x1, y, 条数]` |
| `backRail` | 椅背走道角的拉手：`path` 折线、`r` |
| `screen` | 门侧隔板：`at` 与座位中心距离、`t`、`w`、`bottom`、`top`、`kick`、`steel`、`frame`、`cloth`；`fold` 为嵌在隔板里的补助椅，`plate` 为标签，`rail` 为顶部横杆 |
| `rack`、`racks` | 圆管行李架截面；`racks` 每项 `[x0, x1, 侧]` |
| `straps` | 吊环横杆：`y`、`z`、`pitch`、`drop`、`ring`、`spans` |
| `ceiling` | 弧形侧顶 `vault`、接缝 `joint`、风道 `y`/`half`、裸灯管 `tubes`、隔栅 `slats` |
| `twins` | 横跨走道的双联屏：`x[]`、`w`、`h`、`top`、`lean`、`screen` 单屏宽高、`materials` 左右材质 |
| `wallGrabs` | 门旁弧形拉手：`x` 每项 `[x, 弯向]`、`y`、`r` |
| `endDoors[]` | 车端墙与钢制拉门：`end`、`depth`、`half`、`doorTop`、`top`、`window`；门节点 `gangway_door_*` 带 `slideZ` |

节点：`saloon_seats`、`luggage_racks`、`tsurikawa`、`saloon_ceiling`、`saloon_floor`、`saloon_fittings`、`saloon_screen_mounts`、`saloon_lcd_left`、`saloon_lcd_right`、`saloon_end_*`、`gangway_door_*`。屏面以外的节点不要用 `saloon_lcd_` 开头，GLB 用例要求这类节点带贴图坐标。

## 3. JR 东日本 E259（Ne003 编成，6 辆，2023 年新涂装）

### 3.1 交付的 GLB

位置：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e259\2026.12.26-1\`，附 `pack-index.json`。

车号 → GLB（1 号车在东京一侧，6 号车在成田机场、铫子一侧）：

| 号车 | 车号 | GLB | 定员 | 说明 |
|---:|---|---|---:|---|
| 1 | クハE258-3 | `kuha.glb` | 40 | 带驾驶室，两处车门；自身车头朝 +X，编组时绕 Y 转 180° |
| 2 | モハE258-3 | `moha258.glb` | 56 | 无受电弓 |
| 3 | モハE259-3 | `moha259.glb` | 56 | 受电弓一台 |
| 4 | モハE258-503 | `moha258.glb` | 56 | 与 2 号车共用 |
| 5 | モハE259-503 | `moha259-500.glb` | 54 | 受电弓两台，其中一台折叠备用；轮椅席 |
| 6 | クロE259-3 | `kuro.glb` | 28 | 绿色车，带驾驶室，一处车门；朝铫子 |

- 逐节判断的结果：2、4 号车外形与座席数相同，共用一件；其余四节各一件。4 号车用共用件时，车体和车内的车号仍写モハE258-3。
- 侧屏与车内屏上的号车没有烘焙进贴图，因为一件 GLB 要供两节车使用。位置和字色写在 `displays.json` 的 `bind.carNumber`，由运行时补画。
- 「SERIES E259」、N'EX 标识、JR 标、枕巾上的徽标都**没有画**，枕巾与贯通门罩是素面。

### 3.2 尺寸依据

| 项目 | 采用值 | 依据 |
|---|---|---|
| 全长（连结面间） | 先头 21.430、中间 20.500 m | [日文维基](https://ja.wikipedia.org/wiki/JR%E6%9D%B1%E6%97%A5%E6%9C%ACE259%E7%B3%BB%E9%9B%BB%E8%BB%8A) |
| 车体宽 | 2.946 m（最大宽 2.976 m 含突出物） | 同上 |
| 屋顶高、地板高 | 3.655、1.140 m | 同上 |
| 最大高 | 先头 4.0525、中间 4.025 m；先头驾驶室顶做到 4.05 m | 同上 |
| 天花高、屏处净高 | 2.305、2.030 m | 同上 |
| 车门、客室端门 | 单开 0.935 m；双开 1.100 m | 同上 |
| 受电弓折叠高 | 3.980 m | 同上 |
| 座距 | 普通车 1.020、绿色车 1.160 m | 日文维基与 JR 东日本；英文维基写 1.030，未采用 |
| 车体（不含车钩）长 | 先头 20.920、中间 20.000 m | **照片推算** |
| 车头曲面、灯组、窗、裙板 | 见 `spec.json`、`front.py` | **照片推算**，约 ±30 mm |
| 转向架中心距、轴距、轮径 | 13.8、2.1、0.86 m | 查不到公布值，**推定** |
| 座椅宽、扶手宽 | 普通 0.45、绿色 0.46 m；走道净宽不小于 0.54 m | **推定** |
| 接触线高 | 4.80 m | **推定** |

车头是用照片反求相机后量出来的。反求结果比公布全长长约 90 mm，所以 x = 9 m 以前的纵深统一乘 0.955，让连结面落在 21.430 m；横向与高度没有缩放。

### 3.3 灯组、屏幕、涂装逐项对照

| 部位 | 实拍 | 模型 | 结论 |
|---|---|---|---|
| 灯组形状 | 每侧一只竖长的五边形灯罩，上窄下宽、外角偏下，黑边 | 同 | 一致 |
| 前照灯 | 灯罩内上方一只小圆灯、中部一只大圆灯，亮时大灯偏暖白 | 同 | 一致 |
| 尾灯 | 灯罩底部两块方形红灯，熄灭时为暗红 | 同；亮、灭各有一张图（`76-lamps-tail`、`75-lamps-head`） | 数量、位置一致；新涂装编成尾灯点亮的近景没有找到，亮度为**推定** |
| 前面方向幕 | 没有 | 没有加 | 一致 |
| 侧面屏 | 黑窗带内，每侧一块全彩 LED；上行「特急」红、「しおさい」绿、「指定席」绿底白字；下行号车蓝、「銚子」白 | 128×32 点，内容与颜色同；号车留给运行时 | 一致 |
| 车内屏 | 走道上方双联 17 英寸 LCD，左为列车信息，右为案内 | 同；左右两屏的排版为原创 | 位置、形状一致 |
| 车身 | 白色，窗带黑色连续，屋顶红色 | 同 | 一致 |
| 肩部 | 先头车驾驶室两侧为银色，斜线与红色屋顶相接 | 同 | 一致 |
| 正面 | 贯通门罩为银灰（新涂装），两扇，中缝可见 | 同，无文字 | 除不画的文字外一致 |
| 驾驶室 | 白色拱柱、黑色三角侧窗、深色圆顶 | 同 | 一致 |
| 裙板 | 白色护板、深灰下缘、两侧白色尖角 | 同 | 一致 |
| 绿色车后端 | 旧涂装照片中车尾有一小窗 | 同；新涂装下该段的灰面按照片做 | 一致 |

默认画面是一趟真实列车：特急しおさい 3 号 銚子行 4003M（東京 10:10 发，錦糸町 10:16、千葉 10:39、銚子 12:00 到，[JR 东日本时刻表](https://www.jreast-timetable.jp/2701/train/035/038151.html)）。

### 3.4 审片与照片对照

目录：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e259\`，30 张，40 采样，每张看过成图。

照片代号（只在本机对照，不进 Git）：

- **A 正前与斜 45°**　[Ne003 新涂装](https://commons.wikimedia.org/wiki/File:JRE_Series-E259R-Ne003.jpg)、[佐仓—物井](https://commons.wikimedia.org/wiki/File:JRE_E259_between_Sakura_and_Monoi_2024-09-22.jpg)
- **B 侧面**　Commons 的 KuroE259-1、MohaE259-1、MohaE258-1（旧涂装，用来量窗、门、车底箱），见[分类页](https://commons.wikimedia.org/wiki/Category:JR_East_E259)
- **C 侧屏与车内屏**　[pass-case](https://pass-case.com/area/kanto/chiba/p-15735)
- **D 车内**　[クハE258-15 客室](https://commons.wikimedia.org/wiki/File:JRE_Kuha-E258-15_Inside.jpg)、[出入台](https://commons.wikimedia.org/wiki/File:JRE_Kuha-E258-15_Deck.jpg)、[クロE259-15](https://commons.wikimedia.org/wiki/File:JRE_Kuro-E259-15_Inside.jpg)、[行李架](https://commons.wikimedia.org/wiki/File:JREast-E259_inside_trunk_space.jpg)
- **E 车底**　[DT77](https://commons.wikimedia.org/wiki/File:JR-EastE259-DT77.jpg)、[TR262A](https://commons.wikimedia.org/wiki/File:Truck_TR262A_TscE259.jpg)

| 图 | 覆盖 | 照片 | 仍有的差异 |
|---|---|---|---|
| `01-front` `04-front-detail` | 正前 | A | 不画文字与标识；编成号没有印；电气连结器旁软管简化 |
| `02-quarter` | 斜 45° | A | 同上 |
| `03-side` `20-mid-side` `32-panto-2-side` | 正侧 | B | 车底箱面小字没有做；L 侧车底沿用 R 侧排布，**推定** |
| `15-kuha-side` | 1 号车正侧 | — | 没有正侧照片，窗带长度由定员与门数推出，**推定** |
| `10-doors-closed` `11-doors-open` | 开关门 | B、D | 门边警示贴纸没有做 |
| `13-crew-door` | 乘务门 | B | — |
| `05-roof` `30-panto-1` `33-panto-spare` | 车顶、受电弓 | A、B | 没有近距离俯视照片，小件横向位置为**推定** |
| `06-underside` | 车底 | B、E | 没有车底仰视照片；底板下的管线没有做 |
| `07-cab` `74-screens-cab` | 驾驶室 | 无 | **没有找到照片，整个驾驶台为推定**：双 LCD、左手单手柄按文字资料；屏幕画面为原创，右屏 4–6 号车的数字与色块略有错位 |
| `08-saloon` `09-seats` | 普通车客室、座椅 | D | 枕巾无徽标；椅背网兜简化 |
| `17-green-saloon` `18-green-seats` | 绿色车客室、座椅 | D | 皮面没有做褶皱；实车头枕翼更外张 |
| `12-deck` `14-luggage` | 出入台、行李架 | D | AED 柜与案内图没有印文字；厕所、多功能室只做外墙与门 |
| `34-wheelchair` | 5 号车轮椅席 | D | 地面轮椅标没有做 |
| `21-mid-end` | 车端 | A | 高压线缆与软管简化 |
| `60-consist` | 编组 | A | 只排三节示意 |
| `71-sign-side` | 侧屏近景 | C | 号车由运行时补画 |
| `72-screens-ceiling` | 车内屏近景 | C、D | 屏组数量与间距为**推定** |
| `75-lamps-head` `76-lamps-tail` `77-lamp-close` | 前照灯亮、尾灯亮 | A | 见 §3.3 |

### 3.5 验证（E259，实际运行）

| 命令 | 退出码 | 结果 |
|---|---:|---|
| `common/build.py --series e259`，五种车 | 0 | 五节都写出，48.2 万至 65.6 万三角形 |
| `common/audit.py --series e259` | 0 | 5/5 OK；车宽 2.946 m，车长 20.920、20.000 m；门扇扫掠、走道盒、玻璃射线都过，两节先头车的驾驶台双屏各 63/63 点可见 |
| `gltf-validator` 2.0.0-dev.3.10 | 0 | 5 个 GLB 都是 0 错 0 警 |
| `common/review.py … --samples 40 --scale 1` | 0 | 30 张 |
| `npx vitest run`（`rail-3d-assets`，设 `SENKIRO_PACKS_DIR`） | 0 | 13 个文件，195 条全过 |
| `pnpm check` | 0 | 28 项全过（23 项缓存） |
| `pnpm build` | 0 | 28 项全过（23 项缓存） |

- 窗带发灰的问题在第一轮 40 采样图上发现，改材质后重建了五节，看得到窗带的 13 张图已重渲；其余 17 张没有因此重渲。
- 审片时发现车内屏少了横芝、八日市場、飯岡三站，初稿抄下的中途时刻也多数不对。2026-12-26 重新读官网时刻表，按 12 个停车站和到达时刻改正，重建五节，重渲看得到车内屏的 6 张图。上表是改正后的结果。
- 225 系的 3431M 也重新对过官网：屏上画出的时刻都对；`displays.json` 里芦屋、加古川两站各差一分钟，已改，这两站不在贴图上，GLB 没有重建。
- 先头车近景里能看到的窗带很少，`04-front-detail`、`01-front` 不受影响。
- 没有运行：浏览器里加载这批 GLB、真机帧率与显存测量。本单不碰运行时。

### 3.6 新增公共能力：`common/saloon_reclining.py`

特急车的回转躺椅客室，`"kit": "reclining"`。一对座椅只建一次，再按排盖章。长度单位米，高度从地板算。

| 键 | 含义 |
|---|---|
| `zone` | 客室段 `[x0, x1]`：天花、行李架、护墙板与暖气罩的范围 |
| `floorY`、`wallZ` | 地板高（轨面起）、内墙位置 |
| `windowPitch` | 白色模塑窗框的宽度。窗格标 `moulded` 才配窗框，按每框窗格数成组 |
| `seat` | `w`、`gap`、`arm`、`wallGap` 座宽、中缝、扶手宽、离墙；`cloth`、`plain`、`wing`、`cover` 椅面、素布、头枕翼、枕巾材质；`uv`；`leather` 改为皮面缝线；`handle` 走道侧提手材质 |
| `rows[]` | `x`、`dir`、`sides`；`single` 为单人座，两侧都带头枕翼 |
| `wood`、`carpet`、`carpetUv`、`blind`、`trimColour` | 护墙板、地毯、窗帘盒、天花弧面材质 |
| `partitions[]` | 客室端墙：`x`、`face` 朝向、`half`、`top`、`wood`、`plate` 车号牌贴图；门节点 `saloon_door_*` 带 `slideZ` |
| `decks[]` | 出入台 `from`、`to`：条纹地板、金属天花与筒灯 |
| `storage[]` | 三层行李架 `from`、`to`、`side`，带密码锁与螺旋绳 |
| `blocks[]` | 走道旁的房间与柜体：`kind` 可为 `toilet`、`accessible`、`urinal`、`basin`、`room`、`aed`、`cabinet`，只做外墙与门 |
| `endDoors[]` | 车端墙与带细长窗的双开门：`-1` 后端、`1` 前端；门节点 `gangway_door_*` 带 `slideZ` |
| `twins` | 双联吊屏，与 `saloon_convertible` 相同 |

节点：`saloon_seats`、`luggage_racks`、`luggage_storage`、`saloon_ceiling`、`saloon_floor`、`saloon_deck`、`saloon_fittings`、`saloon_partition_*`、`saloon_door_*`、`saloon_end_*`、`gangway_door_*`、`saloon_screen_mounts`、`saloon_lcd_left`、`saloon_lcd_right`。

## 4. 回归样本 `e235-000/` 的灯组同步

- 按 3D 线 V3-W4-S1（`e2b8945`）改 `parts.py` 与 `art.ps1`：内侧竖条红色尾灯，外侧 2×2 圆形前照灯；同一提交里的前面、侧面方向幕底图一并同步。
- 三节重建后用 `compare.py --strict` 与 `assets/glb/v3-fleet/` 的三件对比，退出 0：节点名、三角形数、材质名、包围盒完全一致（最大差 0.000 mm），`audit.py` 3/3 通过。
- 文件字节不同：公共代码后来改过圆柱的平滑边与 `labels` 贴图，部分节点的顶点数因此不同。V3 资产本身没有动。
- `common/README.md` 第 9 行仍写着「不要复制 `e235-000` 的灯组」。`common/` 已有文件冻结，本单没有改，留给主控。

## 5. 合入记录

| 内容 | 合并提交 | 集成树复跑 |
|---|---|---|
| 225 系 100 番台 | `85b8324` | 单包 vitest 183 条、`check`、`build` 都是 0；全量 `test` 第一次因内存不足退出 1，重跑 55/55 退出 0 |
| E259、`e235-000` 灯组 | `a3ceb94` | 单包 vitest 195 条、`check`、`build` 都是 0；全量 `test` 55/55 退出 0（51 项缓存） |
