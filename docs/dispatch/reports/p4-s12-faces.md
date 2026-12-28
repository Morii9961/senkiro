# P4-S12-B 报告（纪念车票的契约和九张样票）

日期 2026-12-28。分支 `claude/p4-s12-faces-d170b3`，已合入总线 `28848c35`。没有合并回总线，没有推送。

## 1. 现在到哪一步

有实票照片的十张里做完九张，剩手写补充券。

| 序号 | 票 | 版式文件（`packages/ticket-museum/src/print/`） |
|---|---|---|
| 1–3 | JR 长距离乘车券、环形乘车券、指定席券 | `jr-mars.ts` |
| 4 | 小田急特急券 | `odakyu.ts` |
| 5 | JR 特急券（サンライズ出雲） | `jr-mars.ts` |
| 6 | 箱根フリーパス | `hakone.ts` |
| 7 | しなの鉄道乗車券 | `shinano.ts` |
| 8 | 東武自动售票机小票（57.5 × 30 mm） | `tobu.ts` |
| 9 | 北海道＆東日本パス | `jr-pass.ts` |

- 图在 `E:\Workteree\SENKIRO-evidence\2026-12-28\P4-S12-B\`：`0-overview-nine.png` 是九张总览，`1-…` 到 `9-…` 是单张并排图（左实物、右我们画的）。照片上有个人行程，图只放在仓库外面。
- 网页、导出图、打印在同一文件夹的 `screens\`，旧公司样式在 `old-styles\`。带水印的旧图留在两个名字里有「带水印旧版」的文件夹。
- 网页入口：纪念票收藏册里的「版式样票」。

**从哪接着做**：手写补充券（照片 `jr-east-hojuken.jpg`）。它是明朝体印刷表格，加铅笔手写字，现有点阵字形用不上。要先定两件事：手写字用哪种许可允许的字体，票的实际尺寸是多少（未记录）。印刷部分可以用仓库已有的 Shippori Mincho（SIL OFL）。新票种先在 `printed-face.ts` 的 `PRINTED_LAYOUT_FIELDS` 登记，再加版式文件和样票。

## 2. 红线按 Morii 的话改过

Morii 2026-12-28 原话：

> 各种SAMPLE和乘车不可太扎眼了，直接去掉吧，JR乘车券的背景就还是改成JR吧，然后在发行站那块都写成SENKIRO纪念馆这样，字体要车票上一致的。其他私铁的你就写在左下角或右下角，主要原则就是与票面和谐，不突兀。

这段话取代派单书 §4 红线 1（水印），以及红线 2「不画公司标志」里对 JR 底纹大字的限制。其余红线没有变。

- 票面上的 SAMPLE 和「乗車不可」全部去掉，屏幕、导出、打印都一样。
- JR 票的底纹大字改成灰色「JR」。位置、大小、深浅照实票照片量，字形是自己画的笔画，没有取用标志文件。
- 每张票都写「SENKIRO記念館」。JR、しなの、東武写在发行处，小田急和箱根写在右下角原来写售票站的位置，用这张票自己的字和墨色。
- 旧的公司样式、旧模板和海报也去掉了水印，换成右下角同样的小字。票高因此恢复成实票比例，导出图比以前矮。
- 导出前的安全检查改为找「SENKIRO記念館」，找不到、太小或超出票面就拒绝导出。
- 用例逐张、逐项把数据改成缺失，确认这行字都在票面内。原来断言 SAMPLE 可见的用例都改成了断言这行字。
- `COMMEMORATIVE_WATERMARK` 常量、存档字段和 `local-db` 没有动，旧票照常打开。

## 3. 字体来源和许可

- 汉字、假名和小田急的拉丁字母，由仓库已有的 `@fontsource/noto-sans-jp`（Noto Sans JP，SIL Open Font License 1.1）转成点阵。许可证全文在 `packages/ticket-museum/src/print/OFL-1.1.txt`。
- JR 票的数字和字母、小田急的数字是我们自己画的笔画（生成脚本里的 `PEN`）。
- 没有加入新字体，也没有用真实车票的字形文件。
- 生成脚本是 `packages/ticket-museum/scripts/build-print-glyphs.py`，加 `--check` 可以核对生成结果有没有过期。需要 Pillow、numpy、fontTools。
- 票面文字存成点阵，画成 SVG 路径，所以屏幕、导出图和打印出来的字一样，不依赖对方装了什么字体。两份字形打开样票时才下载，压缩后约 225 KB 和 191 KB。
- 字形里没有的字，改用普通字体显示。

## 4. 改了什么

| 部分 | 内容 |
|---|---|
| 契约 `journey.ts` | 只增加。这一轮新加票种 `private-fare`、`private-free-pass`、`jr-free-pass`，四个版式编号，字段 `validityDays`、`connectionYen`、`rebooked`、`product`、`coverage`、`remarks`。`connectionYen` 是给手写补充券留的，现在没有版式用它 |
| 票面 `ticket-museum/src/print/` | 六个版式文件，九张样票，校验和字段表 |
| 写死的有效期 | 删掉 `STYLED_VALIDITY_LINES`，旧的公司样式票面不再印没有依据的有效期 |
| 网页 | 「版式样票」一页：九张票、字段表（没有数据的写「未记录」）、导出 PNG 和 SVG、打印 |
| 打印 | 只印票，宽 130 mm，比真票大 |

写区之外改了一个文件：`apps/web/src/i18n/messages.ts` 的三行。原文说票上带 SAMPLE 水印，改完就不对了。

校验会拒绝：主号不全是 0 的票号、发行处最后一行不是「SENKIRO記念館」、含 1–9 的机器编号、任何条码字段，以及没有实物依据的票种和版式组合。有效期的两项数据缺一项就整行不印。

## 5. 和实物不一样的地方

有意不同：

- 地纹是自己画的，放大后写的是 SENKIRO。
- 日期、票号、发行处、席位和机器编号是虚构的；列车号写 0。站名和票价照实票。
- 没有画打孔、途中下车章和手写字。
- 箱根フリーパス右上的鸟是公司的卡通形象，没有画。

因为不知道含义而没有画，等查清再补：

- 箱根フリーパス上方两角的「2／ロ」「2／船」，右下的黑圆点和反白的 IC。
- 東武小票的「省略」方框和圆章。右边竖排的时刻也没有画，因为没有对应的数据字段。
- 北海道＆東日本パス右上的「213 -06」，サンライズ特急券「乗変」下面的四位数。

精度：

- 東武的照片只有 270 × 360 像素，位置误差约 0.5 mm，小字是按能辨认的部分读的。
- 北海道＆東日本パス和しなの的照片有透视和弯曲，拉正后右侧可能差 1–2 mm。
- 新画的五张里，箱根、しなの、北海道三张的票高按 57.5 mm 画，東武按 57.5 × 30 mm 画，没有量过实物。
- **未核实**：小田急特急券下半部被另一张票挡住。料金、发行日和发行处按 Wikimedia Commons 一张 2007 年公有领域照片（`Private railway Limited express tickets.jpg`）的位置画，现在的票可能不同。之前画得偏高约 12%，已改正。

## 6. 查实和没查实的

- 标题下那排方块和点是幹在识别记号，标记东京到博多之间走新干线还是在来线，依据是 S12-C 的资料。印它的时候不画标题下划线，两者不同时出现，和「C制」无关；现金、刷卡与有无记号的四种组合都有用例。资料里还有「□」表示在来线，现在的 `markRow` 只有方块和点，画不了，接规则时要补。
- 一个字、三个字、四个字的 JR 站名怎么排：没有照片。
- JR 票只有一天有效时写「当日限り有効」：没有照片。東武小票有。
- 票面右侧「C02」这类编号的含义：未查到。

## 7. Contract Requests

1. **保存新票面**：现在样票只能看、导出、打印，不能存进收藏。`local-db/src/ddl.ts` 用 `MUSEUM_FARE_PRODUCT_KINDS` 生成 SQL 检查，恢复备份时又比较建表语句；直接加长这个清单，旧数据库和旧备份会打不开。需要一次 local-db 版本升级，同时改 `local-db/src/backup.ts` 和 `contracts/src/guards.ts` 的字段清单。这些不在本单写区。
2. **接票价规则**：字段已经和 P4-S12-A 的 `ticketFactsOf`（`claude/p4-s12-rules-a17f6f`，`7386c347`，报告 §2.6）核对过，对应关系见下。这次没有合并那个分支，也没有接线。

| 规则给的 | 票面字段 | 说明 |
|---|---|---|
| `origin`、`destination` 的 `name` | `origin.name`、`destination.name` | 直接用印刷名 |
| `zoneTag` | `areaMark` | 黑底白字的一个字由版式层决定。照片只证实东京都区内是「区」 |
| `via` 的 `lineName` | `via` | 「中央東」这类缩写由版式层处理，每段最多 8 个字，最多 12 段 |
| `usesShinkansen` | `shinkansenSection` | 直接对应 |
| `validFrom`、`validUntil` | `validFrom`、`validTo` | 都含当天。`validityDays` 只有しなの鉄道的票印（「から1日間有効」），JR 票不印 |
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

## 8. 其他说明

- v1.1 的自由席特急券旧样式还印着写死的使用条件。派单只要求去掉 `STYLED_VALIDITY_LINES`，所以没有动。
- 字体子集单独一笔提交（`6aa63452`），合并时请重新生成。
- `TicketSpecimen.tsx` 给每份票面单独编 SVG id，否则打印时地纹会消失。

## 9. 检查

代码到 `0f9a1ec0`。`0f9a1ec0` 只改了用例，`pnpm check` 和 `pnpm build` 在它之前跑，之后重跑了 Biome 和表里的 Chromium 用例。

| 检查 | 退出码 | 结果 |
|---|---|---|
| `pnpm check` | 0 | 28 个任务通过 |
| `pnpm build` | 0 | 通过 |
| `fonts:check` | 0 | 通过 |
| `ticket-museum` 单元测试 | 0 | 118 条通过（补下划线用例后重跑） |
| `contracts` 单元测试 | 0 | 269 条通过 |
| `local-db` 单元测试 | 0 | 64 条通过 |
| 网页 `tests/tickets-museum` | 0 | 26 条通过 |
| 字形脚本 `--check` | 0 | 没有过期 |
| Chromium：`museum-face`、`p35v2-tickets`、`exit-gate-3.spec` 第一次 | **1** | 12 条通过，2 条失败，2 条跳过。失败的两条写死了带水印时的导出图高度 |
| Chromium：`p35v2-tickets`，改完高度后重跑 | 0 | 8 条全部通过，包括之前跳过的两条截图用例 |
| Chromium：`samples-capture.mjs` 第一次 | **1** | 脚本把所有票都当成 85 mm，東武小票尺寸不符 |
| Chromium：`samples-capture.mjs`，改完后重跑 | 0 | 九张票的屏幕、导出、打印都生成 |

未跑：网页全部单元测试（上一轮 472 条通过，这一轮只跑了票券部分）、整仓 `pnpm test`、`exit-gate-3-data`、Firefox、WebKit、真打印机、手机真机。旧脚本 `tests/tickets-museum/e2e-and-capture.mjs` 这一轮改了水印断言但没有重跑；上一轮它停在第 175 行，退出码 1，因为 `95a3c8d2` 起车站编号改成了折叠显示，不是本单改的。
