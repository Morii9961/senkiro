# P3.5-W0-S2 · 票样、照片与官方图标来源交接

- **Status** `READY_FOR_MERGE`
- **工作树** `E:\Workteree\SENKIRO\mvpr-references`
- **Branch** `feat/mvpr-references` → `integration/phase-3.5`
- **开工基线** `2168ab48d7e0751b732c22e29a4a9779a6d8e9ee`，开工时工作树干净。读派单时集成树为 `7b0fd93a1920b8036079df5ee4711b0559e08507`。
- **Head Commit** `7174e74a9c9c9068ca33019581773e58a05b849d`，台账提交。包含本报告的后续交接提交用 `git log -1 --format=%H -- docs/dispatch/reports/mvpr-references.md` 定位。
- **Model Used** Terra 负责票样、照片和官方素材的来源初核，主会话完成 JR 规则、图面复核、整合及提交。查阅日 2026-12-04。

## 交付范围

改动仅五份 Markdown，均在 ownedPaths。来源文件、实拍和核验图留在忽略目录，报告内以链接追溯。

| 步骤 | 可复核交付 |
| --- | --- |
| S0 / S1 | [八社票种与票面证据](../../mvp-revision-data/references/tickets.md)按目录顺序列八社，区分实物、运营方图式、说明与未知。原图 12 为项目预览，13 为普通券局部与自由席特急券，14 为范围外的关东指定席券。 |
| S2 | [JR 规则与正反例](../../mvp-revision-data/references/jr-rules.md)，用现行第 86、154、156、157、187 条及例外区分区域标签和近郊区间计价。 |
| S3 | [六个主打车系及逐图许可](../../mvp-revision-data/references/vehicles.md)，包括东海道 J1。提供图源、作者、许可、归属和替代。 |
| S4 | [官方线路符号、站号和标志台账](../../mvp-revision-data/references/official-assets.md)，含近铁大阪难波 A01 的中性文字回退。票样研究另将图 13 下券登记为仅参考，落定为 W1-S4 自绘纪念票。 |
| S5 | 逐图查看原图 12、13、14、16 和六张列车实拍。渲染并打开 JR 第 86 条区域图、JR 西、京阪、阪神和 Osaka Metro 的选定票式、Smart EX 第 1 页及关西、都营选定路线图。已记录数据、视觉和许可的局限。 |

## 交给 W1 五单

| 收件单 | 输入 → 产出 | 反例 |
| --- | --- | --- |
| W1-S1 地图 | ICON-KNT-01、ICON-HSN-01，加 W0-S1 规范 ID → 大阪难波一个可操作复合体，成员显示各自厂牌文字和 A01／HS-41，缺图或许可时用自有中性标签。 | 阪神成员显示 A01，或直接提取近铁路网图中的牌图。 |
| W1-S2 规划与票价 | JR-86-APPLY、JR-86-MISSING、JR-NEAR-APPLY、JR-NEAR-LIMIT 与 TKT-JRC-EX → 分开计算基本运价和实际适用附加项，输出来源及缺项；一体商品按商品价处理。 | 因同名站或未证距离套用大阪市内，或在 Smart EX 一体价上再加同一特急费。 |
| W1-S3 乘车录入 | W1-S2 的带来源报价及 W1-S5 的车型候选 → 用户确认每腿实付和实际车型，保留实际端点、经由及未知金额。 | 用图 13 的 ¥1,200 自动作为当前实付，或用照片出现在图鉴推出用户乘过该车。 |
| W1-S4 纪念票 | TKT-KHN-BASE、TKT-LOCAL-13B 和 JR-86-MISSING → 区分普通与自由席信息，已证区段和券种进入自绘纪念券，区域标签只用于符合条件的记录。预览与导出保留永久水印。 | 遮挡的普通券字段从下券补齐，或把区内一日有效当作大阪市内票面。 |
| W1-S5 车型 | VEH 六条、稳定车型 ID 与 W0-S1 服务事实 → 详情用同型实拍、拍摄年份、作者及许可；模型视角可按观察要点对照。 | 把东海道 J1 换作 H 编组，或把京阪 2017 年照片当成现行 Premium Car 编成证据。 |

## 总控抽验

- 普通券 TKT-KHN-BASE，京阪第 87 条 PDF 第 5 页左上。中书岛与示意金额档可读，目的地站未知。
- 附加券 TKT-LOCAL-13B，原图 13 下层。京都→天王寺，自由席，¥1,200 为该张历史金额。该图仅参考，回退为独立绘制模板。
- JR-86-MISSING，JR 西天王寺在区内，但远端中心站里程或计价径路缺失。回显实际站，区域标签及未证金额留空。
- 六车以 [实拍台账](../../mvp-revision-data/references/vehicles.md)中对应行逐一对照。V4、U3、281 白蓝历史外观、京阪 8054、HINOTORI 鸟标、N700S J1 均从照片复核。

## 运行与限制

| 实际检查 | 退出码与结果 |
| --- | --- |
| `git rev-parse --show-toplevel`、`git branch --show-current`、`git rev-parse HEAD`、`git --no-optional-locks status --porcelain=v1 -b` | 显式核查均为 0，路径、分支、完整 SHA 正确，开工及台账提交后干净。默认沙箱内曾有状态核查 128，获准后重查。 |
| `pdftoppm -f <始页> -l <末页> -png <PDF> <输出前缀>` | 所运行的页面批次均退出 0，选定页面视觉复核。部分 PDF 渲染提示缺少 Symbol/ArialUnicode，涉及记录的关键字段仍可读。 |
| `python -X utf8 E:\SENKIRO\worktrees\mvpr-s2-visual-check\check-references.py E:\Workteree\SENKIRO\mvpr-references` | 1。本地相对链接和抽验条目通过，HTTP 首轮 87/96。东京 Metro 六个 URL 命令行返回 403，检索器已读相应原页文字，原编号图图面未核。281 文件复探 429，先前下载原图成功并已目检。京都旧议事资料 404，换成当期官方 FAQ，独立 HEAD 检查 HTTP 200，退出 0。 |
| `git diff --cached --check`、`git diff --cached --name-status`、`git diff --cached --numstat`、本地 `git commit` | 0，暂存差异均为本单 Markdown，台账提交附完整署名。 |

JR 近郊区间已按第 156 条线段清单、第 157 条注释和 12 月指南正文核查。指南第 47 页的单独页面图尝试直接读取时返回 404，未作图面目检。

未执行应用全量构建、单测、E2E、真实售票或正式页面导出。缺失的普通券和附加券完整实物、部分票面发行时期及关西官方标志授权保持未知，按台账的文字或自绘回退使用。六张实拍以未裁切原图选定，适配后的产品图和署名待 W1 验收。

## Contract Requests

当前交付无需修改共享契约。后续如 Route 需向 Journey 或 Museum 传递区域判定，提请总控确认实际站点 ID、展示标签、区间类型、适用状态、证据日期与来源，以及 `null` 和旧记录的语义。区域展示标签不得覆盖实际站点 ID。合并及推送由总控执行。
