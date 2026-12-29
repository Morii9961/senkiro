# 派单书 · Codex 重工程四单（P4-S5-C2、E1、E2、E3）

- **主控**：P4-CX-Coord（Codex），分工与写区见[三主控并行规则](lanes/README.md)
- **模型**：`gpt-6.3-astra`；C2、E1、E2 用 `xhigh`，E3 用 `high` 起，卡住再升
- **署名行**：`Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`
- **节奏**：5 小时额度窗口一重置就续工，不等第二天。12-27 收工时统一汇报一次，之后继续做

| 单号 | 内容 | 目录 | 分支 | 报告 |
|---|---|---|---|---|
| **P4-S5-C2** | N700S（16 辆），接手 `974c6d3` | `n700s/` | `cx/p4-n700s` | `docs/dispatch/reports/p4-fleet-n700s.md` |
| **P4-S5-E3** | E235-1000 的转向架与车底设备，做成可复用部件 | `common/` 新文件、`underframe.py`、`e235-1000/` | `cx/p4-running-gear` | `docs/dispatch/reports/p4-running-gear.md` |
| **P4-S5-E1**（单线程） | E5 与 H5（各 10 辆） | `e5-h5/` | `cx/p4-e5-h5` | `docs/dispatch/reports/p4-fleet-e5-h5.md` |
| **P4-S5-E2**（转 Claude） | 近铁 80000「ひのとり」、小田急 70000 GSE | `kintetsu-80000/`、`odakyu-70000/` | `claude/p4-panorama-*` | `docs/dispatch/reports/p4-fleet-panorama.md` |

**2026-12-27 21:20 起**：E1 由 Codex 的 Astra 单线程做，以[新派单书](astra-e5-h5.md)为准；C2 与 E2 归 Claude 线，模型 Opus 5.6 · XHigh，署名行 `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`，自己检查后 `--no-ff` 合入 `integration/phase-4`，不推送，用 `SendMessage` 向 Claude 主控汇报。E3 已收工。上面的模型、署名、节奏只说明旧提交的来历。

**顺序**：先开 C2 与 E3，两单互不相干。C2 的车头曲面工具定型后开 E1、E2。C2 的车头是第一优先。这四单轮不到显卡或内存时，做[计算与数据六单](codex-compute.md)。

## 1. 先读

- [三主控并行规则](lanes/README.md) 全文；[README](README.md) §3、§4、§7.1、§7.5
- `packages/rail-3d-assets/blender-src/p4-fleet/common/README.md`，以及 [E235-1000 报告](../reports/p4-fleet-e235-1000.md) §10（屏面比例）、§12（外观对照怎么写）
- [电子屏手册](../../3d-research/jp-led-signage-reference.md) §0、§7，C2 加读 §6；[分级标准](../../architecture/3d-tiering-standard.md) §3
- 共同交付要求与 N700S 的内容清单：[s5-c2-c3-fleet-batch-2.md](s5-c2-c3-fleet-batch-2.md) §2「共同部分」与「P4-S5-C2」、§3。那份派单书里的模型、署名、合并方式对 C2 不再适用，以本书为准

| 车 | 资料 |
|---|---|
| N700S | [首批资料](research/fleet-batch-1.md) §3，[补充资料](research/fleet-east.md) §1 |
| E5/H5 | [补充资料](research/fleet-east.md) §7，[缺口补齐](research/fleet-d-gaps.md) §4 |
| 近铁 80000 | [关西资料](research/fleet-west.md) §3，[缺口补齐](research/fleet-d-gaps.md) §3.1 |
| 小田急 70000 | [补充资料](research/fleet-east.md) §12，[缺口补齐](research/fleet-d-gaps.md) §3.7 |

## 2. P4-S5-C2 · N700S

**12 月 29 日返修开工。** 本次用 6.3 Astra 高档。从本机 `c6bde956` 干净树同步总控派单提交。按下方返修清单改原车，取代旧单仅写分级的限制。写区为 `packages/rail-3d-assets` 下的 `blender-src/p4-fleet/n700s/`、`src/manifests/p4-fleet-cx.ts` 和 `src/manifests/p4-fleet-lod.ts` 的本车段，以及本单报告。共用件和其他车不动。

先用 40 样本交量产车同角度车头对照图和差异判断。明显偏差仍在就继续修，不先全列出包。核查端门、裙板及客室。通过自查后才在仓外新版本重出 16 辆、审计、校验并重建 32 件分级。不能核实的细节列明，外观留待终审。证据只增不改。

**12 月 28 日复核退回。** 本机 `cx/p4-n700s` 的 `c6bde956` 只保留作对照。报告 §14 和并排图目录 `E:\Workteree\SENKIRO-evidence\2026-12-28\P4-S5-C2` 均在本机。以下是返修要求，等单独派工再动原车。

- 先按 25、26 的目标编组对齐视点。恢复前窗上方白边、驾驶室两侧内收和灯座上方的肩棱。24 是试验车正面，只辅助判断灰裙上缘走势。27 对照灯罩内端、反光杯深度，28 同曝光核对尾灯。
- 11 排查单车与连挂状态下端门透出背景的原因。16 的裙板开口和 30 的驾驶台须先找量产车依据。29 的头枕套与行李架要与实拍复看。不得照抄试验车细节。
- 先交同角度车头并排图。原车换版后重新生成整列分级，用新目录保留两版证据。旧分级清单不得单独合入。

**2026-12-28 续单。** 原始十六辆已合入。只用已锁定的 `E:\Workteree\SENKIRO\cx-n700s`（`cx/p4-n700s`）。先看[报告 §13](../reports/p4-fleet-n700s.md)，确认工作树干净，用 `git merge --no-ff integration/phase-4` 同步。只在本机提交，不推送、不自行合入集成分支。以下历史意见用于复查。

1. 单独读全量测试锁。计时段不启动重任务。按[共用规则 §5](lanes/README.md)检查内存、轮用渲染锁，每批不超过 15 分钟。证据另建新目录，不改旧证据。
2. 按 40 样本审片，至少交 12 组左实车、右模型的同机位对照。覆盖正前、斜前、侧面、灯组、客室、驾驶室与车顶过渡。逐组写明实拍来源、差异与结论，无法核对处写「未核实」。外观有明显差异先回报。
3. 旧隔离副本的 `lod.log` 在读取 Git 提交号时失败。仓外 `2026.12.27-1` 目录有 32 个分级文件，缺索引。保留旧目录。在同步后的 `packages/rail-3d-assets` 下设置 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`，运行 `node tools/fleet-lod/build.ts --series jr-central-n700s --version <未占用的新版本> --jobs 2`。再加 `--check` 复核。确认 16 辆各有中、远两级，索引、清单与原车源版本匹配。
4. 本次写区仅为 `src/manifests/p4-fleet-lod.ts` 的 N700S 段和本单报告。分级工具已交付，允许登记这一段。其他车、共用件、网页与线路配置不动。按共用规则做带包测试、检查和构建，附退出码、并排图路径和终审图。完成后回报总控，等待复核。

**Claude 主控看图后认定要重做的**（图在 `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-n700s\`）：

1. 鼻端在四个角度里都收成针尖。实车是宽扁的鼻子，俯视轮廓前缘圆钝，两侧各有一道棱。
2. 正面下部有一条 V 形深折，实拍没有。
3. 前窗、侧窗和座舱窗边缘有白色三角碎面。
4. 俯视图里，车头与车身的车顶接缝呈锯齿状，两种颜色的边界是阶梯形。
5. 条纹反射图在前照灯和座舱周围有鼓包，乘务门处断开。

**里程碑**

- **M1 车头**：重做曲面，出正前、正侧、斜 45°、俯视和条纹反射五张，与同机位实拍逐条对照。鼻长、座舱位置等没有来源的尺寸，按照片推算并写算法。做完把代表图路径写进 `STATUS.md` 请 Morii 过目，**不停下等**，接着做 M2。
- **M2 编成**：两端先头车、普通车、绿色车、受电弓车、11 号车；转向架、裙板、外风挡、受电弓与遮音板。
- **M3 室内与屏幕**：座席、行李架、通过台、`displays.json`（默认列车见补充资料 §1.6）。
- **M4 出包**：`2026.12.27-1`，清单写进 `p4-fleet-cx.ts`，审计、校验、报告。

车头曲面做成通用工具放进 `common/` 新文件（截面、棱线、开窗、分件缝都由参数给），E1 直接用。文件里不出现车型名。

## 3. P4-S5-E3 · 转向架与车底设备

E235-1000 外观清点剩下的两项（对照表 `E:\Workteree\SENKIRO-evidence\2026-12-25\p4-fleet-e235-1000-exterior\对照表.md` 的 A21、A22）：

- **A21 转向架**：实车侧梁厚，盖住车轮上半，整体近黑；模型侧梁细，车轮和亮轮缘外露。
- **A22 车底**：实车先头车后端是箱体，9 号车是圆头风缸和螺栓密布的大箱，各箱大小不一；模型多为同一样式的箱门。

要求：

1. 做成参数化部件，侧梁轮廓、轴箱、弹簧、牵引装置、轮径、轴距、箱体尺寸与面板样式都能逐车给值，供三条线的通勤车共用。优先写新文件；非改 `underframe.py` 不可时，只加默认关闭的参数。
2. E235-1000 五件重出新版本，清单只改 `p4-fleet.ts` 里 `jr-east-e235-1000` 一段。
3. 用 `common/compare.py --strict` 证明 E233-0 与阪急 9300 逐字节不变。
4. 在 `common/README.md` 末尾加一节用法，并在 `STATUS.md` 写明可用的提交，好让 Gemini 线同步。

## 4. P4-S5-E1 · E5 与 H5

> 本节由[新派单书](astra-e5-h5.md)取代。

- 一套车体与车头，E5 和 H5 用配色与内装参数区分，差别见补充资料 §7.1。侧面的列车图案属于标识，不画。
- 转向架复用 C2 的高速台车参数，尺寸按 E5 的来源。
- GranClass、绿色车、普通车三种客室都要做。

## 5. P4-S5-E2 · 近铁 80000 与小田急 70000

> 归 Claude 线，2026-12-27 开工，不等 C2。
> - **写区**：`packages/rail-3d-assets/blender-src/p4-fleet/{kintetsu-80000,odakyu-70000}/**`；清单新建 `src/manifests/p4-fleet-panorama.ts`，在 `p4-fleet.ts` 里只加导入与展开各一行；测试新建 `tests/p4-fleet-panorama.test.ts`；报告 `docs/dispatch/reports/p4-fleet-panorama.md`。`common/` 已有文件不改，缺能力时在自己目录里写模块；可以只读参考 `cx/p4-n700s` 的车头曲面工具。
> - **顺序**：先近铁 80000，出包、合入、汇报一次，再做小田急 70000。每款做完前脸先交代表图给主控转 Morii，不停下等。
> - **灯组逐颗核对**：前照灯点亮、尾灯点亮的正面照各至少两张，数清再建。
> - 出包后用 `node tools/fleet-lod/build.ts` 补分级包，用法见 `packages/rail-3d-assets/tools/fleet-lod/README.md`；分级清单 `p4-fleet-lod.ts` 归 P4-S5-F，等它收工后再改。

- 重点是大块曲面前窗、展望席和前面的弧形包边。玻璃要有厚度与边框，从车内往外看也成立。
- 近铁 80000 的 `サ80300`（41 席）单独一件。席位数据文件由 Gemini 的 P4-S5-G 改，模型按同一份资料做，对不上写进「请求」。
- 小田急 70000 的默认列车按缺口补齐 §3.7 里固定用 GSE 的车次选。

## 6. 完成标准

1. 每款能拼出整列车，报告附「车号 → GLB」对照表。
2. `lanes/README.md` §6 的验收底线全部实跑并写退出码。
3. 每款审片图不少于 12 张，逐条写「实拍 / 模型 / 结论」。查不到实拍的写「未核实」。
4. 灯组、方向幕、涂装按该编成的现状；不出现公司标志、社章、列车徽标。
5. GLB 放 `E:\Workteree\SENKIRO-packs\p4-fleet\<车系>\<版本>\`，带 `pack-index.json`，不进 Git。
