# 派单书 · P4-S6-G（博多、品川、池袋、涩谷站内 3D 数据包）

本书供四张单共用，一站一单，每单一个会话，只做自己那一行。拆法来自 [P4-W0-R6 的建议](research/hubs-tier0.md) §6：四站番线数都超过横滨，不合并。

| 单号 | 枢纽与目录 | 模型 | 报告 | 资料 |
|---|---|---|---|---|
| **P4-S6-G1** | 博多 `hakata` | Opus 5.6 · High | `docs/dispatch/reports/p4-hub-hakata.md` | §4，最全 |
| **P4-S6-G2** | 品川 `shinagawa` | Opus 5.6 · High | `docs/dispatch/reports/p4-hub-shinagawa.md` | §3，够用 |
| **P4-S6-G3** | 池袋 `ikebukuro` | Opus 5.6 · High | `docs/dispatch/reports/p4-hub-ikebukuro.md` | §2，偏弱 |
| **P4-S6-G4** | 涩谷 `shibuya` | Opus 5.6 · XHigh | `docs/dispatch/reports/p4-hub-shibuya.md` | §1，图多但日期不一 |

- **署名行**：`Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`
- **分支 / 工作树**：以会话实际目录为准（桌面版创建）
- **先读**：
  - [README](README.md) §3
  - 技能 `transit-station-3d`
  - [S6-D 派单书](s6-d-hubs.md) §2、§4–§6：交付内容、改动边界、里程碑与验收**全部照用**，本书只写不同之处
  - [四站资料](research/hubs-tier0.md)里自己那一站，加 §5 使用条款
  - [名古屋、札幌报告](../reports/p4-hubs-nagoya-sapporo.md)全文；`packages/data-stations/src/nagoya/**` 与 `tests/nagoya.test.ts`（最新的结构样板）
  - [分级标准](../../architecture/3d-tiering-standard.md)
  - [电子屏手册](../../3d-research/jp-led-signage-reference.md)里自己那一站的运营者。站内数据包不画电子屏，只用它核对番线方向与站名，出处仍写官方构内图

## 1. 与 S6-D 不同的地方

1. **录入工具**直接引用 `src/hub-kit/hub-builder.ts`（博多单移过去的，用法见[博多报告](../reports/p4-hub-hakata.md)），不另写一份，也不改它的行为。缺能力就写进 `Contract Requests`。
2. **穷举用例**写显式 60 秒时限，不用默认的 5 秒。
3. **资料是 2026-12-23 查的**。开工先重开官方图，核对图上日期；和资料单不同的，以新图为准并记下。
4. **ODPT 的站内数据不能用**：许可只限参赛作品，2027-03-12 终止，且要注册。不注册、不下载。
5. 截图放 `E:\Workteree\SENKIRO-evidence\<开工日期>\p4-hub-<hub>\`，汇报里写明 3D 首页的路径。
6. 跑全量 `pnpm test` 前按 README §3 第 14 条取锁。
7. **第三家公司付费区**：默认不许穿过。只有官方图把站内换乘路线连续画出、两端闸机都存在时才照实建，在测试里写成点名的例外，并在汇报里写明。先例见[品川报告](../reports/p4-hub-shinagawa.md)「寻路穷举」。
8. **收尾**：池袋、涩谷两单里最后合入的一单，删掉 `nagoya/hub-builder.ts` 与 `namba/hub-model.ts` 两个转出文件；先确认没有引用，再单独提交。

## 2. 各站要点

### 博多（G1）

- JR 九州在来线、JR 西日本与 JR 九州新干线、福冈市地铁机场线与七隈线。
- 「中央口」与「中央改札口」是两处，ID 与译名要能区分。中2F 通路有两种叫法，选一种并在备注写另一种。
- **附加任务**：
  - 给 `tests/namba.test.ts`、`tests/sannomiya.test.ts`、`tests/kyoto.test.ts`、`tests/yokohama.test.ts` 的穷举用例补 60 秒时限，只改时限。
  - 把 `nagoya/hub-builder.ts`、`namba/hub-model.ts` 与 `tokyo/model.ts` 里的通用部分移到公共目录 `src/hub-kit/`，改好各站的引用。作用重复的函数能安全合并才合并。单独提交；移动前后各站导出的数据必须逐项相同，用测试或脚本证明。旧路径先各留一行转出，品川、池袋、涩谷都合入后再删，免得并行的单编译失败。

### 品川（G2）

- JR 东日本、东海道新干线、京急。
- 结构平，难点是番线多。北コンコース没有电梯，南北两处改札内不相通，照实建。
- 京急在做地面化工程，按现状的高架建。京急部分单独成文件，以后可以整体替换。2026-09-12 切换仮下り線只有媒体转述，开工时找京急原公告核对。
- 京急没有公开层号，写 `null` 并说明模型怎样放。

### 池袋（G3）

- JR 东日本、东京 Metro 三线、东武、西武。
- 开工先重开东武的页面与图：现有的是没有日期的简图。图上的番线数不等于股道数，两者分开写。
- 西武只有一部电梯，走不通的无台阶路线如实标出。
- JR 站台层号是从版面读出的，找第二个来源核对；找不到就登记为未确认。

### 涩谷（G4）

- JR 东日本、东京 Metro 三线、东急、京王。
- 垂直关系最复杂，从 4F 到 B5F。先把统一楼层表做完并自查一遍，再录连接。
- 四家的图日期相差约 14 个月，JR 仍在施工，2026 年度内还有新设施启用。每条事实写对应的图日期；互相矛盾时以较新的为准并登记。
- 两处「ハチ公改札」属于不同运营商，名称前要带运营商。

## 3. ownedPaths

- `packages/data-stations/src/<hub>/**`、`packages/data-stations/src/<hub>.ts`
- `packages/data-stations/tests/<hub>.test.ts`
- `packages/data-stations/src/index.ts`、`packages/data-stations/package.json`（只加自己的登记项）
- 自己的报告
- 最后合入的一单：上述两个转出文件（只删除）
- 只限 G1，附加任务涉及的文件：上述四个测试文件，`src/hub-kit/**`，以及各站指向这两个工具的引用行

四单会同时改登记行。合入前先把最新的 `integration/phase-4` 合进自己的分支，登记行两边都保留，重跑测试后再合入。
