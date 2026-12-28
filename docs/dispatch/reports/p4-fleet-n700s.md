# P4-S5-C2 · N700S J27 交接报告

- 施工分支 `cx/p4-n700s`，基点 `7f6e920`（继承 `974c6d3`，已合 `f9ee2d5`）。本报告随实做提交，精确 HEAD 由交接消息给出。Codex。
- 2026-12-28 状态见 §14。整列分级验证通过，外观未通过，暂勿合入。
- 首轮状态 PAUSED_QUOTA，实拍观察日 2026-12-26。证据根目录 `E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S5-C2\`。GLB 暂存 `E:\Workteree\SENKIRO-packs\.P4-S5-C2\`。

## 1. 写区

本次相对基点仅涉及 `packages/rail-3d-assets/blender-src/p4-fleet/` 下的 `n700s/`、`common/section_loft.py`、`common/high_speed_bogie.py` 及本报告。新模块名已查其他线。继承的测试差异由主控处理。未编辑冻结文件。

## 2. 里程碑

M1 改用双向三次 B 样条。横截面 18 个控制点，纵向 13 站。鼻端最后两个控制截面同 X，切向转向横向。棱线由肩部控制点间距和高度塑出。玻璃与周围漆面在同一组曲面参数处切分，法线取曲面偏导，分件线沿曲面走。白漆、蓝漆清漆系数 0.94，粗糙度 0.055，按反光观感估计。无社章、列车徽标或公司标志。

### 实拍依据和尺度

照片仅供目视，版权均归原作者。采用 JR 东海 0 番台 J27，16 辆、11 号车六处轮椅位。其他编成照片仅作同型细节交叉比对，未知处不视为 J27 直接证据。

- [J27 编成及检修照片](https://2nd-train.net/formations/data/id/8813/)（2nd-train，N7XKRS，2026-05-25 检修出场，原作者保留权利，`J27-0.jpg`），[在籍记录](https://4gousya.net/line/tec/3304.php?f=J27)和[逐车车号](https://raillab.jp/series/5060/carsets/yard/ooi-tokyokoban)只取事实。J27 头灯亮，左右肩各一尖叶形罩，宽端横排两个圆灯。前脸无行先屏。
- [东京 22 前照](https://commons.wikimedia.org/wiki/File:Shinkansen_platform_at_Tokyo_Station_22.jpg)与[东京 30 尾灯](https://commons.wikimedia.org/wiki/File:Shinkansen_platform_at_Tokyo_Station_30.jpg)，Syced，CC0，2022-01-16，编成 null。两单元同罩，白色略暖，尾灯红。[Impress 出厂报道](https://travel.watch.impress.co.jp/docs/news/1237392.html) 015、016，J1，媒体版权，仅观察，每个单元为六颗白灯环绕一颗中央红灯。J27 逐颗点亮及尾灯实拍未核实。
- [J35 品川](https://commons.wikimedia.org/wiki/File:N700S_J35_leaving_Shinagawa_(20230801164218).jpg)，N509FZ，CC BY-SA 4.0，2023-08-01。按 [日本车辆](https://www.n-sharyo.co.jp/business/tetsudo/pages/jrcn700s.htm) 与 [JR 东海](https://railway.jr-central.co.jp/train/shinkansen/n700s/) 先头 27.35 m、中间 25 m、宽 3.36 m、高 3.6 m 取尺度，厂家资料只取事实。1280 宽照片中鼻尖 x≈65，风挡中心 x≈1214，投影约 42 px/m。前窗前缘 x≈232，灯中心 x≈133，乘务门中心 x≈430，故距鼻尖约 4.0、1.62、8.69 m。乘务门前约 0.4 m 取车头拼接处，即鼻段约 8.3 m，模型 8.275 m。座舱玻璃前缘约 5.2 m，较照片向后约 1.2 m，俯斜透视及中心和侧面视差未校正。台车中心距原始值 null。图上前后悬按裙罩开口及相邻窗距估约 6.3、3.7 m，先头车 27.35 − 6.275 − 3.7 = 17.375 m，中间车两端均按 3.7 m 推算 17.6 m，轨旁遮挡下无法逐轴核实。
- [J30](https://commons.wikimedia.org/wiki/File:JR_Series-N700S-J30_Nozomi-4.jpg)，MaedaAkihiko，CC BY-SA 4.0，2022-09-29，核对蓝带分叉、乘务门及台车遮蔽。[J2 高机位](https://commons.wikimedia.org/wiki/File:Series-N700S-J2.jpg)，MaedaAkihiko，CC BY-SA 4.0，核对车顶及鼻部俯斜轮廓。[マイナビ](https://news.mynavi.jp/article/20180310-n700s/) 065、014、073 为 2018-03-10 确认试验车，仅作正面和驾驶台、台车对照，版权归媒体。J27 正交俯视图、量产驾驶室和条纹实拍均未核实。

### E1 复用

`from section_loft import Loft`，传入升序 `[(x, [(z, y), ...]), ...]`，各截面点数相同。起始两行同轮廓，末端两行同 X，最后一行收于中心。用 `skin((batch, material), [(u0, u1, limits, finish), ...])`，其中 `limits(u)` 返回自冠向底的 v 区间，finish 是另一批次与材质或 None 开孔。不同区间不可重叠。用 `emit(batch, name)` 输出曲面，用 `seam` 在单独批次画缝。全部在 `kit.plain()` 内。高速台车在车型 parts 导入 `from high_speed_bogie import high_speed_bogie` 后注册 `underframe.BOGIES["shinkansen"] = high_speed_bogie`。显式给 centers、wheelbase、wheel、gauge、frameZ、motors、wheelMaterial 及 bogie、bogie_light 材质，轴距、轮径与中心距按本车来源重填。

## 3. 验证记录

- `pnpm install --frozen-lockfile --prefer-offline --ignore-scripts` 退出 0。车型 art.ps1 退出 0。
- 资产包目录直接 `npx vitest run --maxWorkers=2`，已设 SENKIRO_PACKS_DIR，初次退出 0，13 文件 174 项。此时尚未登记 N700S。纯 Python 截面计算退出 0，仅检查坐标与区间。
- 内存不足时锁脚本退出 74，未启动 Blender，释放自有锁。

## 4. 契约

无需扩宽原测试边界。默认 rear 取族内最小值 −13.675，1 号车显式值相同，中间车使用 −12.5。

## 5. 来源与诚实检查

实拍未入库，未引入凭证。外观终审待 Morii。照片无法确定的尺寸均为建模估计。

## 6. 续做

第一窗口 13:51 已用 87%，Blender 启动余量 5.91 GiB。源码检查点 `6775356`，提交前第二次带包 vitest 亦为 13 文件 174 项、退出 0。合并前请主控排除继承的两处测试改动。当前尚未完成 M1 图像验收，不作为可合入整车。

1. `E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S5-C2\bl.ps1` 是本单的串行启动脚本，在本施工树设置 TEMP、TMP 为证据根目录。调用 `pwsh -NoProfile -File "$ev\bl.ps1" build lead-1 review1`，相同参数换成 audit，最后调用 `pwsh -NoProfile -File "$ev\bl.ps1" m1 "" review1 40`。逐次检查退出码，73 锁忙，74 内存不足。脚本内有 Codex、全局渲染锁及内存检查。材质已在 `art\`。构建、审计和五图先前均因余量不足未启动。先核查鼻端和白灰界、灯圈遮挡、座舱位置与开窗、乘务门蓝带及车顶反射。实拍在证据根，文件名 J27-0、J27-3、J35、J2、J30、head、tail、fac016、cab065，扩展名 jpg。逐图写实拍 / 模型 / 结论，发五图路径给主控。
2. M2 尚未出整编。按 `packages/rolling-stock/src/seat-layout/data/n700s.ts` 及 [JR 东海座席图](https://railway.jr-central.co.jp/train/shinkansen/n700s/seat.html) 对照。7 号车 6–10 排去 B，8/9/10 号均一对客门，11 号 11–13 排去 CDE，留 AB，56 实座和 6 轮椅位，16 号旋转放置后注意反向的座次和设施。5、12 号有弓，车号 745-327、745-627。外风挡和车体端部间距须防重叠。已查阅的台车、受电弓、内装和屏幕照片也在证据目录。
3. M3 尚未复核默认帧。旧 end_led 固定 1 号车字样，须逐车出图，默认列车 11A，侧面优先采用有实拍的次站帧，防止自由席误写指定席。旧稿中屏幕像素、时刻与未拍到的英文页仍须复核。M4 尚未出包，无清单。pnpm check、pnpm build、GLB audit、gltf-validator、每款 12 张和最终带包 vitest 均未运行。

## 7. 第二窗口 M2 编成

按新版 lanes §5，仓外脚本已取消旧锁与 7 GiB 限制，只在 Cycles 时取全局锁。两项内存余量分别扣 5% 总量后再判断。下表为实际 spec 的目标映射，出包前不表示 GLB 已生成。依据 [JR 东海座席图](https://railway.jr-central.co.jp/train/shinkansen/n700s/seat.html)、本仓 `n700s.ts` 及 §2 J27 车号，2026-12-26 复查，官方及编组网站仅取事实。

| 号车 | 车号 | GLB | 排数 | 区别 |
|---:|---|---|---:|---|
| 1 | 743-27 | lead-1.glb | 13 | 博多向、洗面 |
| 2 | 747-27 | ordinary-2.glb | 20 | 普通 |
| 3 | 746-527 | ordinary-3.glb | 17 | 洗面、设备 |
| 4 | 745-27 | ordinary-4.glb | 20 | 普通 |
| 5 | 745-327 | pantograph-5.glb | 18 | 弓、遮音板、洗面 |
| 6 | 746-27 | ordinary-6.glb | 20 | 普通 |
| 7 | 747-427 | ordinary-7.glb | 15 | 6–10 排缺 B，按席图 70 座 |
| 8 | 735-27 | green-8.glb | 17 | 绿色，东京端客门 |
| 9 | 736-27 | green-9.glb | 16 | 绿色、洗面 |
| 10 | 737-27 | green-10.glb | 17 | 绿色，博多端客门 |
| 11 | 746-727 | accessible-11.glb | 13 | 扩宽门、轮椅位、多功能区 |
| 12 | 745-627 | pantograph-12.glb | 20 | 反向弓及遮音板 |
| 13 | 745-527 | ordinary-13.glb | 18 | 洗面 |
| 14 | 746-227 | ordinary-14.glb | 20 | 普通 |
| 15 | 747-527 | ordinary-15.glb | 16 | 洗面、设备 |
| 16 | 744-27 | lead-16.glb | 15 | 东京端，放置旋转 180° |

车长、定距、轮径和窗距见 §2，7 号车 75 的旧定员表与 70 实座不同。11 号车用六轮椅位版。为容纳公用折棚、连结器，暂按每端 0.25 m 增加模型拼接间距，非实车车钩间距。遮音板、车顶电缆、洗面及服务区隔断位置为示意。M2 已跑轻量本包数据检查（原 rear 界、所有窗与门扫掠 X 范围、排数、车号、弓车、Python 语法），退出 0。Biome format 退出 0。内存不足，重型检查另记。

## 8. 第二窗口 M3 与长度订正

§6 为第一窗口历史停点，§7 表中映射仍有效，§7 的临时间距已撤销。本次生成 16 份舱内端屏（逐车号），移除无图的英文端屏、虚构的驾驶台遥测，仪表暗屏按マイナビ 014。两端均有端门，16 号车横向翻转座席，7 号减 B，11 号留 AB 及六个空位。无障碍设备为示意。

[日本车辆](https://www.n-sharyo.co.jp/business/tetsudo/pages/jrcn700s.htm)以车体長列 27350/25000，未明说连结面。[量产 0 番台技术说明](https://jrrollingstock.travel.coocan.jp/Shinkansen/N700S-0~jp.html)明确给出车身净长 27100/24500，台车中心距 17500，座距 1023/1040/1160，窗宽 500/640，门宽 710，11 号后门 1010 mm（2026-12-26 查阅，二手事实，作者保留版权）。J27 车号 743-27 至 744-27 属东海量产 0 番台，非试验车或其他公司番台。采用上述净长，各连结端折棚伸出 0.25 m，净长总和 397.20 加 15 × 0.50 得 404.70 m，等于 2 × 27.35 + 14 × 25。中心距来自本型资料，取代 §2 照片估算，端部绝对位置仍推算。**未通过** 11 号前门，冻结 doors 与 audit 共用单宽，暂同后门 1010，已报主控。乘务区塞拉门运动、售货准备室附加门亦未复原。

[J27 俯斜](https://2nd-train.net/files/topics/2022/04/19/ad5468aee9f92fa4917da4ad915e1168597499ff_z.jpg) 2nd-train 2022-04-19 路径，摄影日未核实，版权归拍摄者，J27-4.jpg 仅核横向比例。J27 严格正侧未找到。按 J35 代理尺度调整控制站，模型前缘距鼻尖约 4.45 m，仍有约 0.45 m 估计差。

[JR 西日本班次页](https://timetable.jr-odekake.net/train-timetable/3431?date=20261226) 仅取事实，2026-12-26 的 11A 为 N700S，全席指定，07:33 东京出发后往品川，实际车组是否 J27 未核实。侧屏参照 Commons SN-Nagoya-station-platform-[004](https://commons.wikimedia.org/wiki/File:SN-Nagoya-station-platform-004.jpg)、[008](https://commons.wikimedia.org/wiki/File:SN-Nagoya-station-platform-008.jpg)、[012](https://commons.wikimedia.org/wiki/File:SN-Nagoya-station-platform-012.jpg)，HQA02330，CC BY-SA 4.0，查阅 2026-12-26。008 外框约 145×43，发光约 135×38，比例 3.37/3.55，模型 0.81×0.24、0.735×0.21，3.375/3.50。沿用 168×48 方点近似，单点及独立透视校正未核实。端屏按 032 使用实拍滚动的开头片段。时间和班次来自时刻表，实拍非该班次。

### 验证

轻量 16 车校验、17 屏数据及总长检查、art.ps1 16 张端屏、Biome format 重跑、1 号 build 和 audit、m1c 五张 4 采样、资产包直跑 npx vitest run --maxWorkers=2（174/174）均退出 0。Biome 首次文件映射诊断 1224，已重跑。vitest 尚未纳入本车 GLB。

| 实拍 | 模型 m1c | 结论 |
|---|---|---|
| J27-0 钝鼻，灰白分界平缓 | 01 已宽扁，边界上拱 | 上拱需修 |
| J35 长鼻，座舱约距尖端 4 m | 02 前缘约 4.45 m，侧窗无白三角 | 纵距仍推算 |
| 东京 22 双圆灯及深色前窗 | 03 可见双灯和连续包边，灯下沿部分遮挡 | 调高灯心 |
| J27-4 弧形轮廓 | 04 无阶梯屋面，玻璃连贯 | 无同机位垂直照片 |
| 无条纹实拍 | 05 肩部条纹仍有回绕、门边仍有变化 | 不能判为终审通过 |

## 9. 第二窗口实际停点 PAUSED_QUOTA · 3e5fcbd

16 辆均导出，分批 build 退出 0。全编 audit 退出 1，ordinary-2 walk 0 与 saloon_seats 扶手 Z=-0.0999 相交。已调灰白分界、灯圈及侧窗，两先头重建、40 样本 m1d 五图、两端 audit 分别退出 0。m1d 目录在证据根下，同名 m1-01 至 m1-05，未及复看片。M3 提交前带包 vitest 174/174 退出 0。工作脚本 bl.ps1 现仅渲染锁，自动检查新版双余量。

下窗口先复看 m1d，对照 J27-4，再调座椅扶手净空，重建并整编 audit。11 号门宽未通过，待主控契约。shots.json 其余审片、validator、出包清单、含新包 vitest、pnpm check/build 未跑。

## 10. 第三窗口停点（2026-12-26，基于 9ee571c，未完工）

复看 E:\Workteree\SENKIRO-evidence\2026-12-26\P4-S5-C2\m1d\ 下 01–05 原图。正面两组灯芯可辨，侧面及斜前客门白板截断蓝带，尚需闭门实拍确认。俯视肩部台阶及斜前高光中断仍在，斑马纹只覆盖鼻部，不能据此认定两侧法线连续。下一步对齐车顶断面和法线、同机位复拍。

依 INBOX 18:20 在共用四文件接入 doors.perDoor，空项继承，11 号车 x=8.95 为 710 mm、x=-9.25 为 1010 mm，同步侧墙开口。三人座向外移 5 mm，审计净空不变。证据同上级目录，bl.ps1 已采用含 grow 余量。build 和 audit 指定 ordinary-2,accessible-11 均退出 0（fix1-build.log、fix1-audit.log）。本包设 SENKIRO_PACKS_DIR 后 npx vitest run --maxWorkers=2 退出 0，13 文件 188 项，无跳过，尚未登记本车包。旧车贴图两件退出 0，回归构建与逐字节比对收尾时仍在运行，见 reg-e233-0-build.log、reg-hankyu-9300-build.log 和线程回报。下一步先核对两件 mid.glb 与各自 2026.12.25-1，未核定前不算通过。再重建整编、审计、补齐审片与实拍对照、验证 GLB、出包登记及终验，尚未执行本版 pnpm check/build。

## 11. 第四窗口停点（2026-12-27，9bc1139 之后，未完工）

本轮证据根 E:\Workteree\SENKIRO-evidence\2026-12-27\P4-S5-C2\。依据 INBOX 18:20 特许，上一笔共用改动仅 doors.py、audit.py、trim.py 的门框取值及 README.md 的 doors 行，补充 §1 的旧范围。依据 23:15 答复，同机 Blender 5.3.1 以 git archive 提取 9ee571c 原基线到证据目录 base，对比 9bc1139 施工树和 2026.12.25-1 正式 mid.glb。直接比较完整字节，不截断管道。结果见 reg.log、results.log 和 compare.log。

- E233-0 上轮重新绘制 labels.png、decals.png、speed.png 分别为 233241、208843、87119 字节，旧包为 233240、208854、87121。将旧包内 PNG 按 image.name 原样解到 art-e233-0，基线与施工版各重建退出 0，三份 25010344 字节完全一致。未改旧车或替换发布物。
- 阪急 9300 基线重建退出 0，施工版使用上轮 9bc1139 对应源码生成的 reg-hankyu-9300（12 月 26 日 results.log，退出 0），本轮复比这两件与正式文件均为 6431352 字节且逐字节一致。再次启动 fixed-hankyu-9300 时遇 FIX1 timing run 返回 75，未启动。两款车原基线和逐门施工版均已有相同结果。
- 车顶改用鼻段首截面沿车长延伸，法线沿用同一偏导。v=9 处高度 (3.40+4×3.25+2.56)/6=3.16 m，半宽 1.68 m。双蓝带直接画在移动门扇上，按侧墙同一高度 1.64–1.74、1.80–2.04 m。lead-1 build、m1e 五图各退出 0。以下均已逐张复看，8 样本 55% 预审，实拍链接、日期、许可见 §2、§8，12 月 27 日复核。

| 实拍 | 模型（m1e 目录） | 结论 |
|---|---|---|
| J27-0 钝圆下缘，双灯 | 01 正前双灯可辨、分色近水平 | 同类轮廓，非严格同机位 |
| J35 闭门照片 x=456–486 及 1175–1202 两条蓝带横贯，J27-0 斜视门区亦连续 | 02 两门均有蓝带 | 已消除白板缺口，J27 精确带宽未核实 |
| J27-0 肩部反光连贯 | 03 斜视高光延入客室 | m1d 肩部断裂已消除 |
| J27-4 车顶过渡平滑 | 04 俯视未见原横缝台阶 | 无垂直俯拍实证 |
| 无实拍条纹测试 | 05 条纹越过车头与车顶交界，窗灯附近有弯曲 | 检查接缝用，曲面精度未核实 |

本包设 SENKIRO_PACKS_DIR 后 npx vitest run --maxWorkers=2 退出 0，13 文件 188/188，未登记 N700S。整编 build 空车号参数 fleet27 遇 FIX1 计时锁返回 75，未启动。下一步待锁释放后用本轮 bl.ps1 build "" fleet27、audit "" fleet27、m1 "" m1f 40、review "" review 40。当前暂存 GLB 仅 lead-1 是本轮版。证据目录安装 gltf-validator 2.0.0-dev.3.10 退出 0，node validate.cjs 待整编重建后运行。整编审片、出包、清单接入、pnpm check/build 和带新包测试仍待完成。

## 12. 12 月 27 日下午停点（基于 75fde77c）

本轮只更新报告，未更动车模、共用件或任何清单。复核 INBOX 10:12、10:05 与 lanes §5 后，单独读锁为 P4-S5-H 非计时段。自动审批担心干扰计时，拒绝合并执行「扩大计时检查并启动建模」，该操作没有退出码。随后单独加严仓外 bl.ps1 的禁启条件（退出 0），首行任意 timing run 或存在全测锁目录均不启动。后者是本次保守选择。单独读锁未见 owner.txt 后，启动前又出现 P4-S11 全测锁，build "" fleet27 返回 75，Blender 没有启动。最后复查已换成 P4-S5-H，未动他人锁。

单文件 gltf-validator 2.0.0-dev.3.10 读取 §11 的 lead-1.glb，退出 0，0 错误、0 警告、224 信息。证据 E:\Workteree\SENKIRO-evidence\2026-12-27\P4-S5-C2\lead-precheck.json。尚无新整编验证，§11 五图仍为最近预审图。

接续顺序同 §11。每次重任务先单独读锁，首行带 timing run 时不启动，60 分钟内不接管。主控确认本车出包后用 tools/fleet-lod/build.ts 生成中远两级及独立清单片段交 Claude。工具默认会写受限的 p4-fleet-lod.ts，应在证据目录使用隔离副本，只交付 jr-central-n700s 片段，原施工树的分级总清单不动。原始模型清单使用 p4-fleet-cx.ts，p4-fleet.ts 仅导入和展开。未出包，未运行分级、整编 audit、40 样本终审、全车 validator、pnpm check、pnpm build 或新包 vitest。

## 13. 收线交接 · 2026-12-27 晚，整编已出包，未终验，勿合入

主控树 INBOX 工作副本只到 10:12，从 8bf33b13 读取 16:05 答复。Claude 已认可 m1e 肩线和门带。整编生成基线 fefdec1c6cc1425e41dca947ba682a448749e711，按 §7 的 16 车映射交付 E:\Workteree\SENKIRO-packs\p4-fleet\jr-central-n700s\2026.12.27-1\，含 pack-index.json。只新增 p4-fleet-cx.ts 并在原始车清单导入与展开。证据根 E:\Workteree\SENKIRO-evidence\2026-12-27\P4-S5-C2\。

- bl.ps1 build "" fleet27、audit "" fleet27 各退出 0，16 BUILT、16 AUDIT OK，见 fleet27-build.log、fleet27-audit.log。node validate.cjs 退出 0，16 件每件 0 错误 0 警告，见 validator.log。common/pack.py 与清单格式化均成功，见 pack.log。pnpm check 退出 0，28/28，见 check.log。
- 本包设置 SENKIRO_PACKS_DIR 后 npx vitest run --maxWorkers=2 --reporter=verbose 首次退出 1，缺少总线新增依赖。pnpm install --frozen-lockfile --prefer-offline --ignore-scripts 退出 0，重跑退出 1，287/288，无跳过。N700S 的 18 项 GLB 检查均通过。唯一失败是 E235-1000 分级源版本 2026.12.26-1 与原车 2026.12.27-1 不符（vitest-final.log），由 Claude 线处理，未改其他线清单。
- 40 样本 review 因全测锁退出 75，随后独立读锁确认 S11 要求暂不启动 Blender。未运行 40 样本终审、未完成至少 12 张逐图对照。pnpm build 启动申请遇主控收线指令，自动审批拒绝，未启动，无退出码。下一步补审片、pnpm build、分级核对及带包测试。
- 分级仅在证据根 isolated 副本运行原工具 build.ts --series jr-central-n700s --version 2026.12.27-1 --jobs 2。先核实 lod.log 及 p4-fleet-lod 下的 pack-index.json，完成后取 isolated\packages\rail-3d-assets\src\manifests\p4-fleet-lod.ts 独立片段交 Claude，不写仓内总清单。
收线提交时 lod.log 已记录 4 辆，尚未确认最终退出码。

## 14. 2026-12-28 续单 · 分级已生成，外观未通过，暂勿合入

从干净的 `8704d28f` 同步 `ce89dcde`，合并提交 `f49559c5`。只登记 N700S 分级并更新本报告。原车沿用 §7 映射，原车和共用工具未改。正面肩线、灯罩和灰裙分界仍有明显差异，已报总控。建议先复核 24、25、27，再决定是否另派原车返修。若换原车，须用新版本重做分级。

### 14.1 证据与机位

- 证据根 `E:\Workteree\SENKIRO-evidence\2026-12-28\P4-S5-C2\`。先看 `review-board.jpg`。单组见 `pair-NN.jpg`，左实拍、右成品。分组总览 `nosePairs.jpg`、`carsAPairs.jpg`、`carsBPairs.jpg`、`carsCPairs.jpg`。原图和拼图仅在本机。
- 从原车包回读。Blender 5.3.1、Cycles GPU、每张 40 样本。四批分别取放渲染锁，每批限时 865 秒。原片在 `nose40\m1-01…05`、`carsA40\06…14`、`carsB40\15…23`、`carsC40\24…33`（PNG）。各批退出 0，见 `results.log` 和各批日志。Blender 提示部分节点接口将在 6.0 移除。
- 01–23 用仓内机位。24–33 在证据目录用 `match\shots.json` 补拍，按照片估计视点，未标定镜头。30 同 12 隐藏驾驶席并将曝光提高 5 档。08、28 用审片脚本切尾灯。未改原车材质文件。图像只等比排版。实拍沿用 12 月 26 日同单目录，来源见 §2、§8 及[首批资料 §3](../phase-4/research/fleet-batch-1.md)。不同车号、试验车只对照可见形状。编成和机位不相同时不据图推定尺寸。

### 14.2 逐组复看

| 图号 | 实拍及来源 | 模型 | 结论 |
|---|---|---|---|
| 01 正前 | マイナビ 065，试验车肩部向内急收 | 车肩顺直，灯罩窄，灰白界中间微凸 | 未见旧版深 V 折，肩线仍不符 |
| 02 正侧 | Commons J35 品川，蓝带分叉，圆角小窗 | 分叉与客门双带连续，轮组暴露较多 | 侧面布局接近，照片有俯角和遮挡，悬长未核实 |
| 03 斜前 | 本机 new.jpg（日本车辆厂区，发布来源未核实），低视点，鼻端宽圆 | 对侧高机位，鼻尖已圆钝，灯罩拉得很长 | 仅核大轮廓，斜前另见 25、33 |
| 04 俯视 | 2nd-train J27-4，浅灰顶面在驾驶窗后结束 | 顶面灰区末端有折线，鼻端两角圆钝 | 未见明显阶梯，严格正俯实拍未核实 |
| 06 俯斜 | 2nd-train J27-4，灯后有两条向窗边汇聚的棱 | 近景被裁切，灯后白面起伏很弱 | 本张不能判完整过渡，补看 26 |
| 07 前照 | Impress 016，J1 双圆透镜 | 从另一侧看，两组白灯围红心，罩体暗灰 | 单元数量相符，灯罩另见 27 |
| 08 尾灯 | Commons 东京站 30，红光铺开 | 16 号车只见小红点，机位相反 | 红灯位置可见，补看 28 |
| 09 客门 | Commons 名古屋 012，15 号车开门，窗上方有侧屏 | 1 号车闭门，号牌、禁烟标记和侧屏可辨 | 车端方向不同，关门后的条带衔接未核实 |
| 10 普通席 | Commons 743-27 Inside，面向蓝色椅面 | 从背后见白灰背板、蓝边、两道顶灯 | 只能核对纵向布局，补看 29 |
| 11 通过台 | Commons 743-27 Deck，窄窗端门和长扶手 | 两侧有扶手，端部可见棚拍背景 | 单车画面与照片差异明显，整列运行时门状态未核实 |
| 12 驾驶台 | マイナビ 014，试验车显示器与手柄可见 | 默认曝光下仪表几乎全黑 | 不足以核对面板，补看 30 |
| 13 绿色车 | Commons 8 号车，暖光、棕椅 | 座背视角，灯带偏直，通道暗 | 配色接近，补看 31 |
| 14 轮椅位 | Commons Wheelchair space，过道留空，可见单支脚 | 11 号车留空处有浅色地块，座下为宽支座 | 空位可见，支撑形状有差异，净尺寸未核实 |
| 15 受电弓 | Commons Mipsparc 夜间俯视，黄弓角向下弯 | 5 号车斜俯视，黄弓角、单臂和遮音板可见 | 大形相近，底座管线和弓高未核实 |
| 16 台车 | マイナビ 073，试验车裙板在轮间上凹，能看到横向构件 | 2 号车裙板下缘较平，遮住轮间构件 | 遮挡差异明显，量产 J27 同部位未核实 |
| 18 侧屏 | Commons 名古屋 008，黄色车次栏、黑底两行 | 黄色 11、白色博多、黄绿色次站品川 | 分区相近，非同一列车，点阵与该班画面未核实 |
| 19 端屏 | マイナビ 032，试验车上排号车车次，下排橙色停站 | 两行颜色分区可见，屏下透出背景 | 屏布局接近，端门与滚动时序未核实 |
| 22 尾车侧面 | Commons J35 先头侧照，车窗沿蓝带排布 | 16 号车首尾门间一列小窗，蓝带连续 | 异车对照，尾车专属细节未核实 |
| 24 正前补拍 | マイナビ 065，灰裙上缘中央低，两侧灯下肩台明显 | 上缘接近平直，中间稍高。座舱两侧缺少内收，灯罩扁长 | 更换焦距后仍可见，外观未通过 |
| 25 J27 斜前 | 2nd-train J27-0，N7XKRS，前窗上方留白，肩棱延至灯旁 | 驾驶窗贴近顶边，鼻部到车肩过渡较平，灯罩尖长 | 同编成也见差异，焦距与距离未核实 |
| 26 车顶过渡 | 2nd-train J27-4，窗侧短圆，肩棱向外展开 | 灰区无明显锯齿，侧窗向后伸得更长，肩棱浅 | 顶面接缝改善，窗形和肩部待复核 |
| 27 灯组补拍 | Impress 016，同侧灯罩内端钝，圆灯有多层反光杯 | 每圈六白点，内端收成尖角，宽端也偏薄 | 灯芯排列相符，灯罩轮廓和深度感不符 |
| 28 尾灯补拍 | Commons 东京站 30，同侧灯罩红光显著 | 灰罩内仅两枚小红点 | 视觉偏弱，曝光不同，光强和 J27 尾灯未核实 |
| 29 普通席补拍 | Commons 743-27 Inside，白布垂落，顶侧有分段弧面 | 蓝椅 2+3，头枕套厚且平，行李架与灯带通直 | 排布配色接近，布面与顶棚简化明显 |
| 30 驾驶台补拍 | マイナビ 014，包围式台面，开关、话机和手柄分区清楚 | 三块暗屏一字排开，侧台空，手柄简化 | 与试验车差异大，量产 J27 操纵台未核实 |
| 31 绿色车补拍 | Commons Zeraneko，8 号车两侧拱形灯光，深棕 2+2 | 深棕 2+2、暖光、白头枕，窗上方缺少逐段弧光 | 布局相近，灯带和椅背偏直 |
| 32 俯侧补拍 | Commons J35 品川，鼻端长缓，窗下双带延伸 | 前窗黑区较窄，乘务门旁蓝色分叉明显 | 轮廓趋势相近，严格正侧 J27 未核实 |
| 33 斜前补拍 | Commons Mitsuki-2368 J1，灯座外鼓，前窗周边白边宽 | 模型偏侧，前窗上缘接近顶线，灯座几乎齐平 | 仍见肩部差异，不能据机位差推算偏差量 |

另看 05 条纹图。反射越过车顶接缝，前窗和灯旁有回绕。未见成片白色三角碎面，窗角白色高光成因、曲面连续性未核实。`supplement.jpg` 另收 17 中间车整侧、20 普通座近景、21 一二号车连接处和 23 十二号车弓罩。可见连续双带、厚方头枕、浅灰外风挡、单臂弓。四个机位无同位置实拍，未核实，不计入 28 组。

### 14.3 整列分级和验证

- 原车 `p4-fleet/jr-central-n700s/2026.12.27-1`。新包 `E:\Workteree\SENKIRO-packs\p4-fleet-lod\jr-central-n700s\2026.12.28-1\`。旧分级目录 `2026.12.27-1` 缺索引，保留不用。
- 在本工作树的 `packages/rail-3d-assets` 内设 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`。运行 `node tools/fleet-lod/build.ts --series jr-central-n700s --version 2026.12.28-1 --jobs 2`，再加 `--check`。两次退出 0，16 LOD、16 SAME，见 `lod.log`、`lod-check.log`。
- 另用 Node 对照原车和分级的清单、两份 pack-index.json 及目录，退出 0。16 个车键一致，每车一中一远，32 个分级文件无重名。索引文件名、字节数、摘要字段与清单一致，实物长度匹配。sourceVersion 和 builtFrom.pack 均指向原车版本，builtFrom.commit 为 `f49559c51a2f6640f1d6634c8e41132a68796a7d`。近、中、远整列分别为 48,043,492、10,595,044、3,657,084 字节。
- 原车 `audit.py` 退出 0，16 辆 OK，见 `fleet-audit.log`。原车 `gltf-validator` 退出 0，16 辆各 0 错误、0 警告，见 `validator.log`。分级另由带包用例检查。
- 工作树根目录 `pnpm check`、`pnpm build` 各退出 0，各 28/28，其中各 22 项命中缓存，见 `check.log`、`build.log`。
- 同一资产包目录和环境下直接跑 `npx vitest run --maxWorkers=2 --reporter=verbose`。首轮退出 1，550/552，`procedural-city.test.ts` 和 `v2-w1-s2-pbr.test.ts` 各一项超过 5000 ms。待本单渲染、分级和构建结束，原参数复跑退出 0，14 文件、552/552，无跳过。N700S 原车 18 项、分级 33 项均通过。见 `vitest.log`、`vitest-final.log`。首轮超时根因未核实。
- 无网页或运行时改动。Chromium 端到端测试、根目录全量测试、动态行车和分级切换审片未运行。Morii 视觉验收未完成。未推送，未合入集成分支。
