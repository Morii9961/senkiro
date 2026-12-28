# P4-S12-B 报告（纪念车票的契约和四张样票）

日期 2026-12-28。分支 `claude/p4-s12-faces-d170b3`，从 `3d39ccf9` 起。没有合并，没有推送。

## 1. 现在到哪一步

四张样票做完，停下来等 Morii 看。看过之前不做其他票种。

- 并排图：`E:\Workteree\SENKIRO-evidence\2026-12-28\P4-S12-B\` 的 `0-overview.png`（总览）和 `1-…` 到 `4-…`（每张一幅，左实物、右我们画的）。照片上有个人行程，所以这些图只放在仓库外面。
- 网页、导出图、打印：同一文件夹的 `screens\`。
- 网页入口：纪念票收藏册里的「版式样票」。
- 接着做的话，从 `packages/ticket-museum/src/print/` 开始：新票种先在 `printed-face.ts` 的 `PRINTED_LAYOUT_FIELDS` 登记，再加版式文件。

## 2. 字体来源和许可

- 汉字、假名和小田急的拉丁字母，由仓库已有的 `@fontsource/noto-sans-jp`（Noto Sans JP，SIL Open Font License 1.1）转成点阵。许可证全文在 `packages/ticket-museum/src/print/OFL-1.1.txt`。
- JR 票的数字和字母、小田急的数字是我们自己画的笔画（生成脚本里的 `PEN`）。
- 没有加入新字体，也没有用真实车票的字形文件。
- 生成脚本是 `packages/ticket-museum/scripts/build-print-glyphs.py`，加 `--check` 可以核对生成结果有没有过期。需要 Pillow、numpy、fontTools。
- 票面文字存成点阵，画成 SVG 路径，所以屏幕、导出图和打印出来的字一样，不依赖对方装了什么字体。两份字形打开样票时才下载，压缩后约 222 KB 和 191 KB。
- 字形里没有的字，改用普通字体显示。

## 3. 改了什么

| 部分 | 内容 |
|---|---|
| 契约 `journey.ts` | 只增加：`PRINTED_TICKET_KINDS`、`PRINTED_TICKET_LAYOUT_IDS`、`PrintedTicketFace` 和相关类型。旧字段、旧票种清单没有动 |
| 票面 `ticket-museum/src/print/` | JR 85 mm 和小田急特急券两套版式，四张样票，校验和字段表 |
| 写死的有效期 | 删掉 `STYLED_VALIDITY_LINES`。旧的公司样式票面不再印「発売当日限り有効・下車前途無効」，字段表对应一行显示为未记录 |
| 网页 | 「版式样票」一页：四张票、字段表（没有数据的写「未记录」）、导出 PNG 和 SVG、打印 |
| 打印 | 以前没有打印功能，这次新加。只印票，宽 130 mm，比真票大一半，避免和真票混淆 |

校验会拒绝：可能是真的票号（主号必须全是 0）、不以「記念」开头的发行处、含 1–9 的机器编号、不一致的水印、任何条码字段，以及没有实物依据的票种和版式组合。

有效期只有起止两天都有记录时才印。中途下车一行按数据里的规则印；规则是「可以中途下车」时不印。

## 4. 和实物不一样的地方

有意不同：

- 实物上的 JR 灰色大字，换成了灰色的 SAMPLE。
- 地纹是自己画的：JR 用六角牌，小田急用波纹，放大后写的是 SENKIRO。
- 水印放在 JR 票中间的青绿色空白带，小田急放在照片里看不到的下部。
- 日期、票号、发行处、列车号、席位都是虚构的。
- 没有画打孔和手写字。

仍有的小差别：

- 四张照片的光线不同，纸色取了中间值，和单张照片比会偏绿或偏灰。
- 「を携帯して下さい」在实物上挤得更紧。
- 指定席券的照片右半边有弯曲，右侧文字的位置和照片相差约 1–2 mm，按另外两张 JR 票的网格画。

## 5. 没有查实的

- 环形票标题下「■■■■········」的含义。代码只按数据画，不解释。
- 标题下划线是否总和「C制」一起出现。手上三张票都是这样，代码也这样处理。
- 只有一天有效时写「当日限り有効」：手上没有这种票的照片，样票里没有用到。
- 一个字、三个字、四个字的 JR 站名怎么排。照片里只有两个字和五个字的。
- 小田急票 40 mm 以下的部分，照片里被另一张票挡住。票高按 57.5 mm 画。
- 小田急照片里车厢号和席位号被遮住，这两处数字的大小按同一张票的时刻推断。
- 票面右侧「C02」这类编号的含义。

## 6. Contract Requests

1. **保存新票面**：现在样票只能看、导出、打印，不能存进收藏。`local-db/src/ddl.ts` 用 `MUSEUM_FARE_PRODUCT_KINDS` 生成 SQL 检查，恢复备份时又比较建表语句；直接加长这个清单，旧数据库和旧备份会打不开。需要一次 local-db 版本升级，同时改 `local-db/src/backup.ts` 和 `contracts/src/guards.ts` 的字段清单。这些不在本单写区。
2. **接票价规则**：字段已经和 P4-S12-A 的 `ticketFactsOf`（`claude/p4-s12-rules-a17f6f`，`7386c347`，报告 §2.6）核对过，对应关系见下。这次没有合并那个分支，也没有接线。

| 规则给的 | 票面字段 | 说明 |
|---|---|---|
| `origin`、`destination` 的 `name` | `origin.name`、`destination.name` | 直接用印刷名 |
| `zoneTag` | `areaMark` | 黑底白字的一个字由版式层决定。照片只证实东京都区内是「区」 |
| `via` 的 `lineName` | `via` | 「中央東」这类缩写由版式层处理，每段最多 8 个字，最多 12 段 |
| `usesShinkansen` | `shinkansenSection` | 直接对应 |
| `validFrom`、`validUntil` | `validFrom`、`validTo` | 都含当天。`validityDays` 不印 |
| `stopover.allowed` 为真，`zonesWithoutStopover` 为空 | `allowed` | 不印这一行 |
| `stopover.allowed` 为真，`zonesWithoutStopover` 不为空 | `void-in-zone` | 印「券面表示の都区市内各駅下車前途無効」 |
| `stopover.allowed` 为假 | `void` | 印「下車前途無効」 |
| `total` | `amountYen` | 单张乘车券不要传 `charges`，否则总额会含特急料金。实物只印一个金额，所以没有分项字段 |
| `needsStudentCertificate` | `discount` | 真对应 `student`，假对应 `none` |
| `value` 为 `null` | `status: 'missing'` | 票面留空，字段表写「未记录」。英文原因不进票面 |
| `rules` | `sourceRef` | 填条文编号，不填网址，校验会拒绝网址 |

- 样票的有效天数（4 天、3 天）和票价（¥5,800、¥3,080）与规则那边用真票核对的结果一致。
- 站名前的「(関)」填在 `lineHint`，由版式层处理。线名缩写表和同名站表还没有做，接线时要补。
- 东京山手线内的票没有实物照片，不知道中途下车那行怎么写，所以这一行留空，字段表写「未记录」。

## 7. 其他说明

- v1.1 的自由席特急券旧样式（`render-face.ts` 里没有公司样式的那种）还印着写死的使用条件。派单只要求去掉 `STYLED_VALIDITY_LINES`，而且要保证旧票照原样打开，所以没有动。
- 字体子集单独一笔提交（`af4c1cfd`），合并时请重新生成。
- `TicketSpecimen.tsx` 现在给每份票面单独编 SVG id。原因是打印时隐藏的屏幕票和打印票同名，地纹会消失。旧票的显示也走这个组件。

## 8. 检查

在 `4b1d9599` 上运行。之后核对规则字段时又改了几行，重跑的项目写在表后。

| 检查 | 退出码 | 结果 |
|---|---|---|
| `ticket-museum` 单元测试 | 0 | 78 条通过 |
| `contracts` 单元测试 | 0 | 269 条通过 |
| `local-db` 单元测试（确认旧库、旧备份不受影响） | 0 | 64 条通过 |
| 网页全部单元测试 | 0 | 472 条通过 |
| `pnpm check` | 0 | 类型检查 28 个任务通过 |
| `pnpm build` | 0 | 28 个任务通过 |
| `pnpm --filter @senkiro/web fonts:check` | 0 | 9 份子集 |
| Chromium：`museum-face`、`p35v2-tickets`、`exit-gate-3.spec` | 0 | 14 条通过，2 条跳过（只在设了 `SENKIRO_TICKET_SHOTS` 时截图） |
| Chromium：新加的 `tests/tickets-museum/samples-capture.mjs` | 0 | 屏幕 16、导出 8、打印 4 |
| 字形脚本 `--check` | 0 | 生成结果没有过期 |
| 旧脚本 `tests/tickets-museum/e2e-and-capture.mjs` | **1** | 见下 |

旧脚本停在第 175 行：它要在收藏详情里直接看到车站编号，而 `95a3c8d2` 起车站编号改成折叠显示，脚本没有跟着改。本单没有改这部分页面，也没有修这个脚本。我是看代码和提交记录判断的，没有在改动之前的版本上重跑。它后面的步骤因此未跑。

核对规则字段后的改动：学割字段增加「无」；山手線内的中途下车一行留空；读屏标签改为票面上印的字，不再混入 `true`、`false`。重跑了 `pnpm check`（这一步在改读屏标签之前跑，之后只重跑了 `ticket-museum` 的类型检查和构建）、`contracts` 269 条、`ticket-museum` 84 条、网页票券部分 26 条和 `fonts:check`，退出码都是 0。四张票画出的图和之前导出的 SVG 逐字相同，所以没有重拍图。改动之后没有重跑 Chromium 用例和整站构建，当时有别的任务在做计时测试。

屏幕看了 375 px 和 1280 px，浅色、深色都看过。打印看的是 Chromium 生成的 PDF。

未跑：Firefox、WebKit、真打印机、手机真机、整仓 `pnpm test`、`exit-gate-3-data`。
