# Dispatch Report — P4-S8（车型页展示真车模）

- **Status**: `IN_PROGRESS`
- **Branch**: `claude/p4-vehicle-gallery-cb8a99`（基线 `653dd85`）
- **Model Used**: Claude Opus 5.6
- **日期**: 2026-12-27

## 1. 结论

- 五款有车模的车（E235-1000、E233-0、阪急 9300、225 系 100 番台、E259）在车型页可以看外观、客室、驾驶室，按真实编组逐节切换。
- 有席位图数据的车多一个「席位图」。五款里只有 225 系有；另外六款没有车模但有席位图的车也接上了。
- 取不到车模时退回原来的参数化车体，附一句说明。
- 目录加了四条，总数 18 → 22。

## 2. 改动范围

| 位置 | 内容 |
|---|---|
| `packages/rolling-stock/src/pack-stage/**` | 展示台：布光、三种视角、下载与校验、释放显存。只收地址和清单数据 |
| `packages/rolling-stock/src/catalog.ts` | E235-1000、E233-0、E233-3000、E259 四条 |
| `apps/web/src/features/vehicles/**` | `VehicleViews.tsx`（四个视图与编组条）、`fleet-models.ts`（编组、机位）、`fleet-estimates.ts`（清单 `estimated` 的中日文）、`fleet-messages.ts` |
| `apps/web/src/features/journey/WebJourneyViews.tsx` | 传入资源包地址 |
| 测试 | `pack-stage*.test.*`、`vehicle-views.test.tsx`、`p4-vehicle-gallery.spec.ts` |

**比派单多动的文件**

1. `packages/rolling-stock/scripts/copy-styles.mjs`：加一行，否则打包后的 `pack-stage` 缺样式表。
2. `apps/web/tests/e2e/p35v2-vehicles.spec.ts` 与 `exit-gate-3.spec.ts`：这两处测的是 225 系的参数化车体。本机有资源包时页面会改放真车模，所以先把资源包请求挡掉再测，断言没有改。挡法在新文件 `tests/e2e/pack-models.ts`。

## 3. 编组与车模的对应

| 车 | 编组 | 车模数 / 节数 | 页面上写明的差别 |
|---|---|---|---|
| E235-1000 | F-01，11 节 | 5 / 11 | 3 号车实车有 2 台受电弓，车模 1 台；6 号车的无障碍厕所没有画；11 号车实车没有厕所，车模有 |
| E233-0 | T24，12 节 | 8 / 12 | 9 号车车种不同，借 3 号车的车模 |
| 阪急 9300 | 9304F，8 节 | 5 / 8 | 2025-08-29 起实车 4 号车换成 PRiVACE 2359，这里是更换前的编成 |
| 225 系 100 番台 | I12，8 节 | 5 / 8 | 写明是 100 番台，0 番台没有车模 |
| E259 | Ne003，6 节 | 5 / 6 | 4 号车与 2 号车同型 |

同型的车共用一个车模，车身上的车号是原来那一节的，页面上写了这一点。

E233-3000 只有目录条目，车模还没有出包。出包之后在 `fleet-models.ts` 加一段编组即可。

E233-0 的 1 号车在东京一侧：依据是绿色车厢为「东京方起第 4、5 节」且编号为 4、5 号车，没有找到直接写明 1 号车方位的官方页面。

## 4. 225 系号车方向的出入

网页按「1 号车在姬路一侧」编号，与席位图一致，也与 [JR 西日本的说明](https://www.westjr.co.jp/company/action/service/voice/2025/1023.html) 一致。车模清单的 `position` 与报告 `p4-fleet-batch-2.md` 写的是反方向（1 号车在敦贺一侧），驾驶台监视器与车侧显示里的号车也按反方向画。本单不改车模，留给车模单处理。

## 5. 目录里查不到的

- E233-0、E233-3000、E259 的车体长：官方与铁道资料里没有找到，写 `null`。车模用的长度是连结面长减车钩推出来的，没有写进目录。
- E233-3000 的开始运营日：资料有 2007 年 12 月与 2008-03-10 两种说法，写 `null`。
- JR 东日本主站拒绝自动读取（403），E233 两条改用 JR 东日本自家的 JREメディア 页面，已打开核对；E235-1000 与 E259 的主站链接是研究报告里记的，本单没有重新打开（未核实）。

