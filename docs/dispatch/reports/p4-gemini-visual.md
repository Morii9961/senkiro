# P4-Gemini-Visual · 跨线实车对照复核报告

> **重要声明：本报告仅作客观实拍对照复核，不构成外观终审通过。** 外观终审由 Morii 决定；本会话未修改任何车型源码、清单、测试或他人文档，仅新增本报告与仓外比对证据。

- **执行单号**：`P4-Gemini-Visual`
- **工作树与分支**：`E:\Workteree\SENKIRO\gm-visual-audit` · `gm/p4-visual-audit`
- **核查起点提交**：`b67a34a8`（已含 `origin/integration/phase-4` `0420effd` 合入基线 `7dae6261`）
- **仓外证据目录（只增不改）**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-gemini-visual\`
  - 已核验实拍本地缓存（仅作观察，不入 Git）：`...\refs\<series>\` 与 `...\refs\refs-meta.json`
  - 缺失视角补渲图（40 samples GPU Cycles）：`...\renders\<series>\`
  - 六张左实车右模型并排比对长图：`...\<series>-audit-sbs.jpg`

---

## 1. 复核范围与排除说明

按 [HANDOFF.md](../phase-4/lanes/gemini/HANDOFF.md) §5 第 3 项与 `b67a34a8` 总线清单（[p4-fleet.ts](../../../packages/rail-3d-assets/src/manifests/p4-fleet.ts)、[p4-fleet-d2.ts](../../../packages/rail-3d-assets/src/manifests/p4-fleet-d2.ts)、[p4-fleet-e233-3000.ts](../../../packages/rail-3d-assets/src/manifests/p4-fleet-e233-3000.ts)、[p4-fleet-lod.ts](../../../packages/rail-3d-assets/src/manifests/p4-fleet-lod.ts)），逐一核对**尚未通过 Morii 终审且当前无人正在返修的 6 款跨线已合入车型**：

| # | 车系 (`series`) | 清单原包版本 | LOD 版本 (`sourceVersion`) | 已有 / 补渲审片图来源 | 并排对比图 |
|---:|---|---|---|---|---|
| 1 | `jr-east-e235-1000` | `2026.12.27-1` | `2026.12.27-1` (`2026.12.27-1`) | 复用 `2026-12-26\P4-S5-E3\{plates,recheck}`；补渲 `04, 08, 40, 78` | [jr-east-e235-1000-audit-sbs.jpg](file:///E:/Workteree/SENKIRO-evidence/2026-12-29/p4-gemini-visual/jr-east-e235-1000-audit-sbs.jpg) |
| 2 | `jr-east-e233-0` | `2026.12.27-2` | `2026.12.27-3` (`2026.12.27-2`) | 复用 `2026-12-27\p4-fleet-e233-0-recheck\plates`；补渲 `75, 76` | [jr-east-e233-0-audit-sbs.jpg](file:///E:/Workteree/SENKIRO-evidence/2026-12-29/p4-gemini-visual/jr-east-e233-0-audit-sbs.jpg) |
| 3 | `jr-east-e233-3000` | `2026.12.27-1` | `2026.12.27-2` (`2026.12.27-1`) | 全部复用 `2026-12-26\p4-fleet-e233-3000\plates` | [jr-east-e233-3000-audit-sbs.jpg](file:///E:/Workteree/SENKIRO-evidence/2026-12-29/p4-gemini-visual/jr-east-e233-3000-audit-sbs.jpg) |
| 4 | `jr-west-225-100` | `2026.12.26-1` | `2026.12.27-1` (`2026.12.26-1`) | 全部复用 `2026-12-26\p4-fleet-225-100` | [jr-west-225-100-audit-sbs.jpg](file:///E:/Workteree/SENKIRO-evidence/2026-12-29/p4-gemini-visual/jr-west-225-100-audit-sbs.jpg) |
| 5 | `jr-east-e259` | `2026.12.26-1` | `2026.12.26-1` (`2026.12.26-1`) | 全部复用 `2026-12-26\p4-fleet-e259` | [jr-east-e259-audit-sbs.jpg](file:///E:/Workteree/SENKIRO-evidence/2026-12-29/p4-gemini-visual/jr-east-e259-audit-sbs.jpg) |
| 6 | `hankyu-9300` | `2026.12.27-7` | `2026.12.27-7` (`2026.12.27-7`) | 旧 5 节同 `2026.12.27-3`（复用 `2026-12-23`/`25` + 补渲 `02, 76`）；`2359` 复用 `2026-12-27\p4-fleet-hankyu-9300-privace-rework` | [hankyu-9300-audit-sbs.jpg](file:///E:/Workteree/SENKIRO-evidence/2026-12-29/p4-gemini-visual/hankyu-9300-audit-sbs.jpg) |

**排除车系说明**：
- `jr-central-n700s`：正在由 Codex 返修（`P4-S5-C2`），不纳本轮复核。
- `kintetsu-80000`、`odakyu-70000`：正在由 Claude 线返修/施工（`P4-S5-E2`），不纳本轮复核。
- Gemini 本线车（`jr-west-323`、`yokohama-y500`、`jr-east-e353`、`osaka-metro-400`、`keihan-8000`、`hanshin-1000`、`hankyu-2300` 及后续待建新车）不属跨线复核范围。

**缺陷分级标准**：
- **P0（建议返修）**：一眼明显的轮廓、车窗型式、面罩、下裙、灯组结构或涂装格局不符。
- **P1（中等偏差）**：中等色差、局部构件比例或结构型式偏差（如客室座椅色彩/顶棚材质、换装批次灯型差异、无障碍弧门简化）。
- **P2（轻微细节）**：近距可见的细部纹理、曝光反差、字体字距、简化管线与天线等次要差异；商用标识（JR 标、社章、N'EX、PRiVACE 字徽）依项目共同规则主动排除，不计缺陷。

---

## 2. 逐车实拍对照复核结果

### 2.1 `jr-east-e235-1000`（原包 `2026.12.27-1` · LOD `2026.12.27-1`）

- **并排对比图**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-gemini-visual\jr-east-e235-1000-audit-sbs.jpg`（7 组：正面、四分之三、先头侧面、绿色车侧面、灯组前脸细节、普通车客室、转向架）
- **实拍来源**：
  1. 正面：`File:E235系1000番台J-32編成.jpg` · 面デカ · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:E235%E7%B3%BB1000%E7%95%AA%E5%8F%B0J-32%E7%B7%A8%E6%88%90.jpg)）
  2. 四分之三：`File:JRE_Series-E235-1000_J12.jpg` · MaedaAkihiko · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_Series-E235-1000_J12.jpg)）
  3. 侧面（先头车 F-01）：RailFile `F-01` 海侧线扫描 · `observation only`（[RailFile](https://railfile.jp/east/formation/2020/08/e235-1000_f-01b.html)）
  4. 侧面（绿色车）：`File:サロE234形(サロE234-1020).jpg` · 荒川沖 · `CC BY 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:%E3%82%B5%E3%83%ADE234%E5%BD%A2(%E3%82%B5%E3%83%ADE234-1020).jpg)）
  5. 灯组/前脸：`File:Series_E235-1000_F-04_in_Tsudanuma_Station_04.jpg` · Wikimizuki · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Series_E235-1000_F-04_in_Tsudanuma_Station_04.jpg)）
  6. 客室：`File:JRE_Kuha-E235-1104_Inside.jpg` · MaedaAkihiko · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_Kuha-E235-1104_Inside.jpg)）
  7. 转向架：`File:台車.jpg` · Sakurayama 7 · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:%E5%8F%B0%E8%BB%8A.jpg)）

| 部位 | 实拍对照与模型现状 | 优先级 |
|---|---|---|
| 车头轮廓 / 面罩 / 渐变横幅 / 下裙 | 蓝色圆角外框、下角大圆弧与内收、88×16 方点奶油→蓝渐变、微笑凹槽、无螺栓圆角外缘排障器、双色连结器均与 J-32/J-12/F-04 高度吻合 | 相符（0 P0） |
| 窗型 / 门位 / 涂装色带 / 绿色车 | 驾驶室后乘务门→D1→单扇窄窗→D2→双连窗、横须贺两段双色带（门扇素不锈钢）、圆角亮银窗框、绿色车双层 5 窗配深灰斜切裙板与 AU742 空调与实拍吻合；`green-4` 上层青绿玻璃在棚光下略显偏亮绿 | **P2**（绿色车玻璃略偏亮绿） |
| 客室 | 蓝色几何纹长座、大块白色不透明模压袖仕切、弧形立柱与双层吊环结构吻合；但模型客室棚光偏暗灰（`exposure 0.7`）、中吊广告牌未做、门侧顶 LCD 安装倾角略陡 | **P1**（客室偏暗灰、缺中吊广告） |
| 转向架 | E3 补做的下沉侧梁、轴箱上盖、轴臂、弹簧与抗蛇行减振器轮廓和位置与 `台車.jpg` 一致；但模型转向架涂色偏炭黑（实车浅灰金属色调），掩盖了部分轮缘与轴端细节，内部制动盘与走线简化 | **P1**（转向架偏暗黑、细节简化） |
| 车顶天线 / 编成号 / 软管 / 商用标 | 圆盘天线略厚、`F-01` 字重略粗、连结器软管及支架盒偏方简；JR 标与官方绿色车四叶标已按规则排除（自绘四叶示意） | **P2** |
| 未核实项 | **尾灯亮态**：`e235-1000/shots.json` 无 `75/76` 镜头，本包 `2026.12.27-1` 未重渲尾灯（前期 `2026.12.24-2` 已验 24×48 点阵）；车顶正俯视、车底背侧箱体布置无正拍实图 | **未核实** |

---

### 2.2 `jr-east-e233-0`（原包 `2026.12.27-2` · LOD `2026.12.27-3`）

- **并排对比图**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-gemini-visual\jr-east-e233-0-audit-sbs.jpg`（7 组：正面、四分之三、先头侧面、绿色车侧面、前照灯、尾灯、客室）
- **实拍来源**：
  1. 正面：`File:E233-0_T71_Fomation.jpg` · しろかねたかなわ · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:E233-0_T71_Fomation.jpg)）
  2. 四分之三：`File:JRE_Series-E233-T4_12cars.jpg` · MaedaAkihiko · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_Series-E233-T4_12cars.jpg)）
  3. 侧面（先头车 T24）：RailFile `T24` 线扫描 · `observation only`（[RailFile](https://railfile.jp/east/formation/2022/11/e233t24a.html)）
  4. 侧面（绿色车）：`File:JRE_Series-E233-0_4-Green-cars.jpg` · MaedaAkihiko · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_Series-E233-0_4-Green-cars.jpg)）
  5. 前照灯：`File:Series-E233-T19.jpg` · MaedaAkihiko · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Series-E233-T19.jpg)）
  6. 尾灯：`File:JR_East_E233_Rapid.JPG` · TC411-507 · `CC BY 3.0`（[Commons](https://commons.wikimedia.org/wiki/File:JR_East_E233_Rapid.JPG)）
  7. 客室：`File:Series-E233-0_Inside.jpg` · MaedaAkihiko · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Series-E233-0_Inside.jpg)）

| 部位 | 实拍对照与模型现状 | 优先级 |
|---|---|---|
| 车头轮廓 / 面罩 / 下裙 / 保险杠 | 白色下部面罩、外包橙带、显示器顶缘抬高段、保险杠转角灯盒、三段排障器与左缺口/双横槽、锈褐夹板车钩均与 R3 核对后相符 | 相符（0 P0） |
| 窗型 / 色带 / 绿色车 | R3 已补全普通车门橙带、校正上部橙带与侧窗/门玻高度、驾驶室侧窗中竖框、绿色车双开门无橙带、光泽灰裙板与点亮侧屏，与 T24/T4/4-Green-cars 吻合 | 相符 |
| 灯组（前照灯批次差异） | `76-lamps-tail` 7×10 红色尾灯方阵位置与 `JR_East_E233_Rapid.JPG` 相符；前照灯模型用 19 颗花形圆灯（T34/T4 风格），而 `T71`/`T1` 等后期及换装车为 4×4 方阵 LED。因展示车 `T24` 无正面实拍，前灯型式对 `T24` 本车未核实 | **P1 / 未核实**（批次灯型待查证） |
| 客室 | R3 修正的连续高低吊环杆（门区高/座区低）、门区双横杆与7座中间横杆、折点座椅端板、灰白贯通门与宽黑框均吻合；模型光影较实拍偏暗偏暖黄 | **P2**（曝光偏暗；「弱冷房車」「女性専用車」贴纸与 JR 标未画） |
| 未核实项 | `T24` 本车前照灯近照、`734T` 完整原拍文字（多车拼合）、12 号车对称推定车底部分、9 号车共用 3 号车车底、车顶正俯视 | **未核实** |

---

### 2.3 `jr-east-e233-3000`（原包 `2026.12.27-1` · LOD `2026.12.27-2`）

- **并排对比图**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-gemini-visual\jr-east-e233-3000-audit-sbs.jpg`（8 组：正面、四分之三、先头侧面、绿色车侧面、前照灯、尾灯、半横座客室、长座客室）
- **实拍来源**：
  1. 正面：`File:Series-E233-3000-E11.jpg` · MaedaAkihiko · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Series-E233-3000-E11.jpg)）
  2. 四分之三：`File:JRE_E233-3000.jpg` · Keihin Kawasaki · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_E233-3000.jpg)）
  3. 侧面（先头车 U630）：RailFile `U630` 线扫描 · `observation only`（[RailFile](https://railfile.jp/east/formation/2020/12/e233_u630b.html)）
  4. 侧面（绿色车）：`File:Saro_E233-3005.JPG` · Toshinori baba · `CC BY-SA 3.0`（[Commons](https://commons.wikimedia.org/wiki/File:Saro_E233-3005.JPG)）
  5. 前照灯：`File:平塚駅に停車しているJR東日本e233系.jpg` · 延岡 · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:%E5%B9%B3%E5%A1%9A%E9%A7%85%E3%81%AB%E5%81%9C%E8%BB%8A%E3%81%97%E3%81%A6%E3%81%84%E3%82%8BJR%E6%9D%B1%E6%97%A5%E6%9C%ACe233%E7%B3%BB.jpg)）
  6. 尾灯：`File:JRUtsunomiya_Line_E233kei_3000bandai.JPG` · 銚電神 · `CC BY-SA 3.0`（[Commons](https://commons.wikimedia.org/wiki/File:JRUtsunomiya_Line_E233kei_3000bandai.JPG)）
  7. 客室（半横座）：`File:Series-E233-3000_Inside-Semicross.jpg` · MaedaAkihiko · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Series-E233-3000_Inside-Semicross.jpg)）
  8. 客室（长座）：`File:Series-E233-3000_Inside-Long.jpg` · MaedaAkihiko · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Series-E233-3000_Inside-Long.jpg)）

| 部位 | 实拍对照与模型现状 | 优先级 |
|---|---|---|
| 车头轮廓 / 面罩 / 湘南色带 / 下裙 | 白色下部面罩配绿橙双带、不锈钢防滑踏板保险杠、三段排障器、2548Y 运行番号、`普通 Local｜小金井 Koganei` 幕、3+7+3 LED 头灯与 12×16 尾灯均与实拍高度吻合 | 相符（0 P0） |
| 侧面窗高 / 门玻高 / 吊环杆（继承旧值） | `p4-fleet-e233-0-recheck.md` 已指出本车侧窗、门玻与吊环杆高度沿用 E233-0 R3 前旧值（可能偏 25–45 mm）；在 `23-cross.png` 并排中半横座靠背上缘相对大固定窗下缘亦略偏高 | **P1**（侧窗/门玻/吊环高度待对齐 R3 实测） |
| 客室细节与无障碍厕所弧门 | `23-cross` 半横座与 `08-saloon` 长座布局准确，但棚内照明显著暗于实车白光；1/10/11 号车无障碍厕所滑门实车外凸弧面，模型为平板门（`p4-fleet-e233-3000.md` 已记） | **P1**（厕所滑门平板化、客室偏暗） |
| 绿色车 | 双层绿车单开门（`~0.78 m` 推定）无色带、橙上绿下腰带及平屋部与 `Saro_E233-3005.JPG` 吻合良好 | 相符 |
| 未核实项 | 2548Y 侧屏「新宿経由」副标、U626 本车前灯近照、尾灯 12 列/前灯中列 7 颗计数、绿色车单开门官方宽、12/13 号车复用车号、JR 标排除 | **未核实 / P2** |

---

### 2.4 `jr-west-225-100`（原包 `2026.12.26-1` · LOD `2026.12.27-1`）

- **并排对比图**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-gemini-visual\jr-west-225-100-audit-sbs.jpg`（7 组：正面、四分之三、中间车侧面、前照灯+雾灯、尾灯特写、门旁补助椅、转换座与吊屏）
- **实拍来源**：
  1. 正面：`File:Series-225-100-I12-S.Rapid.jpg` · Himeji-Higashi11184 · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Series-225-100-I12-S.Rapid.jpg)）
  2. 四分之三：`File:JRW_Series_225-100_set_I8_at_Motomachi_station.jpg` · SNK5578 · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:JRW_Series_225-100_set_I8_at_Motomachi_station.jpg)）
  3. 侧面（中间车）：`File:JRW_Series_225-100_set_U6_M224115.jpg` · SNK5578 · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:JRW_Series_225-100_set_U6_M224115.jpg)）
  4. 前照灯+雾灯：`File:Series-225-100-U9-Local.jpg` · Himeji-Higashi11184 · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Series-225-100-U9-Local.jpg)）
  5. 尾灯特写：`File:HID_225-100.jpg` · 221tamtam · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:HID_225-100.jpg)）
  6. 客室补助椅：`File:JRW_Moha224-156_Inside.jpg` · MaedaAkihiko · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:JRW_Moha224-156_Inside.jpg)）
  7. 客室转换座与吊屏：`File:225-100_Inside_the_car.jpg` · 221tamtam · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:225-100_Inside_the_car.jpg)）

| 部位 | 实拍对照与模型现状 | 优先级 |
|---|---|---|
| 车头轮廓 / 面罩 / 转落防止幌 / 下裙 | 深灰弧缘面罩、香槟灰下部涂装、白/棕/蓝/卡其弧形腰线、贯通门两侧转落防止幌、排障裙与 `[A] 新快速｜姫路` 双幕均与 I12/I8 高度吻合 | 相符（0 P0） |
| 灯组（3 次车配置） | 叶形熏黑灯罩内「内侧橙色雾灯 + 中间分段白 LED 前照灯 + 外侧红色 LED 尾灯」与 `U9`、`HID_225-100` 吻合；灯罩内反光腔与内角圆度略平于特写照 | **P2**（灯罩内腔细节略平） |
| 侧面与涂装 | 3 扇双开门、小-大(多格)-小窗段、茶色窗带、腰线与两台 WAU708 空调及点亮侧屏均吻合；门皮与侧墙光泽反差略弱于实车 | **P2**（`mid.glb` 复用车号未逐节区分） |
| 客室与补助椅 | 2+2 转换横座、门旁折起补助椅、双联吊顶 WEST Vision 屏与橙吊环均到位；模型客室整体略暗，补助椅面板及黄色扶手转角略方硬凸出，双联吊屏罩略偏宽矮 | **P1**（客室曝光、补助椅与吊屏支架比例） |
| 前顶眉接缝 / 方向幕字距 / 商用标 | 车头银色顶眉与深灰面罩顶部接缝偏直硬，右侧「姫路」点阵偏大偏亮；JR 标排除 | **P2** |
| 未核实项 | **100 番台专用驾驶室**（无 100 番台实拍，按 225-0 制作，单元灯 1 段 vs 2 段差异未核实）；车顶正俯视、车底仰视及 L 侧车号牌/设备箱为推定 | **未核实** |

---

### 2.5 `jr-east-e259`（原包 `2026.12.26-1` · LOD `2026.12.26-1`）

- **并排对比图**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-gemini-visual\jr-east-e259-audit-sbs.jpg`（7 组：正面、四分之三、长编组侧面、前照灯、尾灯、普通车客室、绿色车客室）
- **实拍来源**：
  1. 正面：`File:JRE_E259_between_Sakura_and_Monoi_2024-09-22_2.jpg` · jason199567 · `CC BY-SA 2.0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_E259_between_Sakura_and_Monoi_2024-09-22_2.jpg)）
  2. 四分之三：`File:JRE_Series-E259R-Ne003.jpg` · MaedaAkihiko · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_Series-E259R-Ne003.jpg)）
  3. 侧面：`File:JRE_E259_between_Sakura_and_Monoi_2024-09-22.jpg` · jason199567 · `CC BY-SA 2.0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_E259_between_Sakura_and_Monoi_2024-09-22.jpg)）
  4. 前照灯：`File:E259系_Ne001編成(新塗装)6両によるしおさい1号銚子行。小岩駅にて.jpg` · Cookie0829 · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:E259%E7%B3%BB_Ne001%E7%B7%A8%E6%88%90(%E6%96%B0%E5%A1%97%E8%A3%85)6%E4%B8%A1%E3%81%AB%E3%82%88%E3%82%8B%E3%81%97%E3%81%8A%E3%81%95%E3%81%841%E5%8F%B7%E9%8A%9A%E5%AD%90%E8%A1%8C%E3%80%82%E5%B0%8F%E5%B2%A9%E9%A7%85%E3%81%AB%E3%81%A6.jpg)）
  5. 尾灯：`File:Narita_Express_at_Shibuya_station,_heading_towards_Shinjuku.jpg` · Syced · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:Narita_Express_at_Shibuya_station,_heading_towards_Shinjuku.jpg)）
  6. 客室（普通车）：`File:JRE_Kuha-E258-15_Inside.jpg` · MaedaAkihiko · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_Kuha-E258-15_Inside.jpg)）
  7. 客室（绿色车）：`File:JRE_Kuro-E259-15_Inside.jpg` · MaedaAkihiko · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:JRE_Kuro-E259-15_Inside.jpg)）

| 部位 | 实拍对照与模型现状 | 优先级 |
|---|---|---|
| 车头轮廓 / 2023 新涂装 / 侧窗带 | 高运转台弧面、银灰中央贯通门罩、极地白车身、连续黑色窗带（无发灰）、红色车顶斜接、白色裙板翼角与底空调均与 Ne003 高度一致；正视车顶白拱略显高窄，驾驶室侧银肩偏哑光灰 | **P2**（`SERIES E259`、N'EX、JR 标按规则排除） |
| 客室普通车（头枕翼色块） | 格纹座布、方格地板与行李架吻合；但模型将座椅上端头枕两侧整个翼块做成大面积亮橙红，实车 `Kuha-E258-15` 为深灰格纹高背仅外缘细红边、中央配红头枕巾，模型红区比例偏大 | **P1**（普通车座椅头枕翼红区过大） |
| 客室绿色车（天花板材质） | 实车 `Kuro-E259-15` 仅端墙为暖黄木纹、行李架上方弧形天花板为浅灰白；模型将整片弧形天花板做成木纹棕，且黑皮面缺褶皱、红头枕翼包覆偏宽 | **P1**（绿色车弧形天花板误用木纹） |
| 灯组（中排灯数核对差异） | 竖长五边形黑框与底部双方形红尾灯位置一致；但调研稿 [fleet-east.md](../phase-4/research/fleet-east.md) §3.8 记中排为「左右并排 2 颗圆灯」，而模型做成「中 1 颗大圆灯」（新涂装近距图光晕重，难分辨中排具体颗数） | **P1 / 未核实**（中排灯单元数待近拍核实） |
| 未核实项 | **驾驶室**（无实拍，按百科文字推定，且报告记右屏 4–6 号车数字略错位）、新涂装 `kuha` 正侧窗带（由定员推算）、新涂装尾灯亮起亮度 | **未核实** |

---

### 2.6 `hankyu-9300`（原包 `2026.12.27-7` · LOD `2026.12.27-7`）

- **并排对比图**：`E:\Workteree\SENKIRO-evidence\2026-12-29\p4-gemini-visual\hankyu-9300-audit-sbs.jpg`（8 组：正面、四分之三、先头侧面、前照灯、尾灯、普通半横座客室、4 号车 PRiVACE `2359` 外观、PRiVACE 客室）
- **实拍来源**：
  1. 正面：`File:Hankyu_9310_Rakusaiguchi_Station_2017-11-10_(38926531671).jpg` · oonnuuoo · `CC BY 2.0`（[Commons](https://commons.wikimedia.org/wiki/File:Hankyu_9310_Rakusaiguchi_Station_2017-11-10_(38926531671).jpg)）
  2. 四分之三：`File:Hankyu_9403_at_Takatsuki-shi_Station.jpg` · KishujiRapid · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Hankyu_9403_at_Takatsuki-shi_Station.jpg)）
  3. 侧面（9304F）：RailFile `9304F` 线扫描 · `observation only`（[RailFile](https://railfile.jp/hankyu/formation/2024/04/9304f.html)）
  4. 前照灯：`File:Hankyu_9300_series_2019-11-18_(50094714742).jpg` · Cheng-en Cheng · `CC BY-SA 2.0`（[Commons](https://commons.wikimedia.org/wiki/File:Hankyu_9300_series_2019-11-18_(50094714742).jpg)）
  5. 尾灯：`File:Hankyu_9300_9301F_at_Yamada_Sta.jpg` · にぶさま · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Hankyu_9300_9301F_at_Yamada_Sta.jpg)）
  6. 客室（半横座）：`File:Hankyu_9300_seats.JPG` · Hahifuheho · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:Hankyu_9300_seats.JPG)）
  7. PRiVACE 外观（2351）：`File:Hankyu_2300_2301F_2351_OutView.jpg` · にぶさま · `CC BY-SA 4.0`（[Commons](https://commons.wikimedia.org/wiki/File:Hankyu_2300_2301F_2351_OutView.jpg)）
  8. PRiVACE 客室（2352）：`File:Hankyu_Series2300-2352_Inside.jpg` · MaedaAkihiko · `CC0`（[Commons](https://commons.wikimedia.org/wiki/File:Hankyu_Series2300-2352_Inside.jpg)）

| 部位 | 实拍对照与模型现状 | 优先级 |
|---|---|---|
| 旧 5 节车头轮廓 / 灯组 / 侧窗 | 240 mm 后退角、象牙白屋顶侧罩、三联窗白胶条、上双槽 4 圆灯（外 2 亮）、下矩形白/红灯位置、连续侧窗与 3 门布局均与实拍一致；金属框 `#aaa396` 略偏暖灰哑光、与奶油额缘间栗色缝略宽、下裙中缺口略宽 | **P2**（阪急社章按规则排除） |
| 编成涂装色差（旧 5 节 vs `2359`） | 冻结旧 5 节（沿用 `2026.12.27-3`）为 `#53252a`，`2359` 返工版为深酒红 `#3e141f`，同列连挂下存在轻微栗色明暗/冷暖差 | **P1**（同列栗色跨包微差） |
| 普通客室（半横座） | 实车 `Hankyu_9300_seats.JPG` 墨绿座椅在白头巾下有深黑/炭灰横向嵌条，模型靠背通体绿色；木纹壁板为规则竖条纹、吊环支架轻微穿灯罩 | **P1**（靠背上缘嵌条色差） / **P2**（木纹与支架） |
| 4 号车 PRiVACE `2359`（`2026.12.27-7`） | 7+7 圆角小窗、中央菱形玻璃双门与贯通门扇金线、浅木白客室、深咖啡胡桃木整壳全包（零扶手穿出外墙）、橄榄绿包耳高背椅均与实拍吻合；余留 P2：木壳无纹理、头枕顶绿缘略高、背面角度扶手尖端微露、外屏沿用 `4 号車` 而非实车 `10011 号` 格式 | **P2** |
| 未核实项 | 车顶正俯视近照、转向架内侧、侧面幕「大阪梅田」实拍（按「梅田」版式+前面字形合成）、9304F 本车灯组近照 | **未核实** |

---

## 3. 优先级汇总与整改建议

本轮 6 款跨线车型均**未检出 P0 级（轮廓/面罩/窗型/灯位/车门数明显不符）阻塞缺陷**；各车 P1 / P2 建议如下，供 Codex 总控与 Morii 终审参考：

1. **建议安排或并在后续迭代处理的 P1 项（按视觉显眼度排序）**：
   - `jr-east-e259`：普通车头枕两侧翼块红区过大（改深灰格纹 + 细红边）、绿色车弧形天花板误用木纹（改浅灰白仅保留端墙木纹）、核实前灯中排究竟 1 大圆还是 2 并排圆。
   - `jr-east-e233-3000`：侧窗/门玻/吊环高度对齐 `E233-0-recheck`（R3）新实测值、1/10/11 号车无障碍厕所滑门改外凸弧面、提升客室渲染参考亮度。
   - `hankyu-9300`：若解除旧 5 节冻结，建议统一将普通 5 节栗色对齐 `2359` / `2300` 的 `#3e141f` 并补全普通客室座椅上缘深黑嵌条。
   - `jr-east-e235-1000`：微调转向架灰阶避免过黑掩盖轮缘与轴箱、增补 F-01–F-13 客室中吊广告/提亮客室参考曝光。
   - `jr-west-225-100`：圆润化补助椅面板与黄色扶手转角、微调吊顶双联 LCD 支架比例并提亮客室曝光。
   - `jr-east-e233-0`：若对标现行 4×4 LED 换装编成需补查 `T24` 实拍以确认圆灯/方阵批次。

---

## 4. 命令、检查与诚实性记录

| 检查 / 命令 | 退出码 | 结果 |
|---|---:|---|
| 缺失角度补渲 `render_missing.ps1`（Blender 5.3.1 `--samples 40 --scale 1`，取 `E:\Workteree\.blender-render.lock`，耗时 56s 后删锁 `LOCK_RELEASED`） | `0` | 8 张：`e235-1000` (`04, 08, 40, 78`)、`e233-0` (`75, 76`)、`hankyu-9300` (`02, 76`) |
| 实拍拉取 `fetch_refs.py` + `fetch_railfile.py` + `make_sbs_{1..5}.ps1` | `0` | 6 份左实车右模型 `*-audit-sbs.jpg` 全部生成并通过 `read_file` 逐张细看；仅 `e259` 候补链接 `20250914-P1072809.jpg` API 缺失（未用，改用已核验 `Sakura-Monoi` 图） |
| `git diff --check` | `0` | 仅新增 `docs/dispatch/reports/p4-gemini-visual.md`，无空白符错误、无个人路径、无二进制文件 |
| `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts` | `0` | 在隔离工作树离线还原 `node_modules`（280 包；锁文件无变化） |
| `pnpm check` | `0` | `biome check --error-on-warnings .`（1795 文件 0 错 0 警）+ `turbo run typecheck`（28/28 包通过，5 项缓存，13.839s） |
