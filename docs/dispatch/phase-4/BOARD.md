# Phase 4 看板

> 由 `render-board.mjs` 从 `board.json` 生成，不要手改本文件。

更新时间：2026-12-31 23:40 · 集成线：`integration/phase-4` · 主控：P4-Coord (Codex, 2026-12-28 起；此前 Claude Opus 5.6)

共 56 单：等前置 4 · 未完成 4 · 待验收 2 · 退回返修 1 · 已合入 45

## W0 · 契约与调研

| 单号 | 内容 | 主控 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|
| [P4-W0-S1](w0-s1-contracts.md) | 冻结同步、通票与长距离运价、仓外资源包三组契约 | Claude | Opus 5.6 · XHigh | `feat/p4-w0-contracts` | 无 | 已合入 `3e02cf8` |  |
| [P4-W0-R1](w0-r1-fleet-research.md) | 首批六款车型的实车照片、尺寸与席位来源 | Claude | Sonnet 5.6 · High | `feat/p4-w0-fleet-research` | 无 | 已合入 `aeb6308` |  |
| [P4-W0-R2](w0-r2-fare-research.md) | 都区市内、途中下车、分割票条文与 8 款通票官方条款 | Claude | Sonnet 5.6 · High | `feat/p4-w0-fare-research` | 无 | 已合入 `c238932` |  |
| [P4-W0-R3](w0-r3-city-research.md) | 重点城市 PLATEAU、GTFS/ODPT 许可与站内图来源 | Claude | Sonnet 5.6 · High | `feat/p4-w0-city-research` | 无 | 已合入 `108c3c2` |  |
| [P4-W0-R4](w0-r4-r5-fleet-research.md) | 首批照片缺口、关东与新干线车系实车资料 | Claude | Sonnet 5.6 · High | `claude/p4-w0-fleet-east-8da35c` | 无 | 已合入 `7ca3067` | 四批资料全部合入；仍缺的照片见报告 §6 |
| [P4-W0-R5](w0-r4-r5-fleet-research.md) | 关西、中京与北海道车系实车资料 | Claude | Sonnet 5.6 · High | `claude/p4-w0-fleet-west-d7c61a` | 无 | 已合入 `1a9c913` |  |
| [P4-W0-R6](w0-r6-hub-research.md) | 涩谷、池袋、品川、博多站内图来源 | Claude | Sonnet 5.6 · High | `claude/p4-w0-hubs-tier0-1f9d13` | 无 | 已合入 `bf1d822` | 四站都没有可用的开放室内数据；建议一站一单 |

## W1 · 首批并行

| 单号 | 内容 | 主控 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|
| [P4-S1](s1-japan-tiles.md) | 全国车站、市区町村与线路属性，PMTiles 管线，时刻表适配器 | Claude | Opus 5.6 · High | `feat/p4-japan-pmtiles` | 无 | 已合入 `fe71cff` |  |
| [P4-S2](s2-sync-backend.md) | Hono + Drizzle + Better Auth 后端与 HLC 幂等同步 | Claude | Opus 5.6 · XHigh | `feat/p4-hono-sync` | P4-W0-S1 | 已合入 `7884756` |  |
| [P4-S3](s3-pass-longfare.md) | 都区市内、途中下车、分割票核验与 8 款通票回本引擎 | Claude | Opus 5.6 · XHigh | `feat/p4-pass-longfare` | P4-W0-S1、P4-W0-R2 | 已合入 `b0e98b2` |  |
| [P4-S5-A](s5-a-e235-1000.md) | 抽取 R2 工艺模板，交付 E235-1000 | Claude | Opus 5.6 · High | `feat/p4-fleet-e235-1000` | 无 | 已合入 `7ce67e9` | E235-1000 外观 2026-12-23 由 Morii 通过；方向幕另开 P4-S5-A-R1 返修 |
| [P4-S5-B](s5-b-seat-layout.md) | 2D 席位布局数据与 SVG | Claude | Opus 5.6 · High | `feat/p4-seat-layout` | 无 | 已合入 `7cd30ca` |  |
| [P4-S6-A](s6-a-yokohama.md) | 横滨六社复合体站内 3D 数据包 | Claude | Opus 5.6 · XHigh | `feat/p4-hub-yokohama` | 无 | 已合入 `c893d31` |  |
| [P4-S6-C](s6-c-city-packs.md) | 京都、横滨、名古屋与大阪难波的 CityPackConfig | Claude | Opus 5.6 · High | `claude/p4-city-packs-c1bdd7` | P4-W0-R3 | 已合入 `fd4f517` | 神户、函馆没有 PLATEAU 数据，合流后另开一单 |

## W2 · 枢纽与首批车系

| 单号 | 内容 | 主控 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|
| [P4-S5-A-R1](s5-a-r1-displays.md) | E235-1000 方向幕与车内屏按实车重做 | Claude | Opus 5.6 + Gemini 4 Neon · High | `feat/p4-fleet-e235-1000` | P4-S5-A | 已合入 `a5ed8ee` | 方向幕、灯组与外观 20 项；现行包 2026.12.26-1；转向架与车底转 P4-S5-E3 |
| [P4-S6-D1](s6-d-hubs.md) | 名古屋、札幌（含大通）站内 3D | Claude | Opus 5.6 · High | `claude/p4-hubs-nagoya-sapporo-f01682` | P4-S6-A、P4-W0-R3 | 已合入 `e18cfdc` | 札幌按 2026-10-21 的施工期案内图；出口之间的地面道路没有资料，不相连 |
| [P4-S6-D2](s6-d-hubs.md) | 难波、三宫站内 3D | Claude | Opus 5.6 · High | `claude/p4-hubs-namba-sannomiya-733871` | P4-S6-A、P4-W0-R3 | 已合入 `22ea288` | JR 三ノ宮按 2025-12-31 的图，车站仍在施工 |
| [P4-S6-D3](s6-d-hubs.md) | 东京・大手町站内 3D | Claude | Opus 5.6 · XHigh | `claude/p4-hub-tokyo-dc7c29` | P4-S6-A、P4-W0-R3 | 已合入 `d31ab5c` | 四条地面人行道为推定；不少路段有无台阶没有资料，界面标「未核实」 |
| [P4-S5-C](s5-c-fleet-batch-1.md) | E233-0 与阪急 9300 两类标杆车 | Claude | Opus 5.6 + Gemini 4 Neon · XHigh | `claude/p4-fleet-batch-1-744626` | P4-S5-A、P4-W0-R1 | 已合入 `13e8322` | E233-0 圆灯组返工、备用弓与 12 号车车底；阪急 9300 侧面屏比例；两款均为 2026.12.25-1 |
| [P4-S5-R3](README.md) | E233-0 对照实拍复查 | Claude | Opus 5.6 · High | `claude/p4-fleet-e233-3000-b2d400` | P4-S5-C、P4-S5-H | 已合入 `85dbf39` | 三十余处按实拍改好，车模与分级都已换新包；待 Morii 终审 |
| [P4-S4](s4-pass-profile-ui.md) | 通票地图、回本工作台、账户同步界面，行李与通票优先路线 | Claude | Opus 5.6 · High | `claude/p4-pass-profile-ui-2a5664` | P4-S2、P4-S3 | 已合入 `feb4fe2` | 截图已交 Morii 终审；GitHub、Google 真实登录与实体通行密钥没有验证；选站候选的返修已合入 |

## W3 · 合流后：界面、实景与批产

| 单号 | 内容 | 主控 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|
| [P4-S6-B1](s6-b1-city-tiles.md) | 城市编译器加固与六城瓦片编译 | Claude | Opus 5.6 + Gemini 4 Neon · High | `claude/p4-city-tiles-build-a20817` | P4-S6-C、P3.5-3D-V3 | 已合入 `0663785` | 六城走廊瓦片全部编完，山手线与大阪环状线全环已干跑；前三城 Claude，后三城 Gemini |
| [P4-S6-B](s6-b-city-tiles.md) | 重点城市实景接入：六城瓦片、地下站台、列车与案内板 | Claude | Gemini 4 Neon + Opus 5.6 · XHigh | `claude/p4-city-tiles-wiring-1f5652` | P4-S6-B1、P4-S6-E、P4-S7、P3.5-3D-V3 | 已合入 `deb254e` | 六城八线可切换，3D 组 40 条全过，首包 188.9 KiB；五城线路待车模 |
| [P4-S6-F](s6-f-hubs-wiring.md) | 十处枢纽接入网页，站内 3D 与实景站台互跳 | Claude | Opus 5.6 + Gemini 4 Neon · High | `claude/p4-hubs-wiring-4e5756` | P4-S6-A、P4-S6-D1、P4-S6-D2、P4-S6-D3、P4-S6-G1、P4-S6-G2、P4-S6-G3、P4-S6-G4、P3.5-3D-V3 | 已合入 `a755b0f` | 十三座枢纽通用互跳；入口首包 187 KiB；关闭按钮被遮挡由 P4-FIX1 修 |
| [P4-S6-E](s6-e-underground-platform.md) | 日本地下站台通用高精套件 | Claude | Opus 5.6 + Gemini 4 Neon · High | `claude/p4-underground-platform-f5eb1d` | P4-S5-A、P3.5-3D-V3 | 已合入 `d317dd5` | 21 件地下站台模组与 99 条扫掠截面已出包 |
| [P4-S5-C2](s5-e-codex-heavy.md) | N700S | Codex | Codex GPT-6.3 Astra · High | `cx/p4-n700s` | P4-S5-C、P4-S5-A-R1、P4-W0-R4 | 待验收 `779ee9b` | 16 辆原车和 32 件分级模型已合入候选。尾灯偏弱，量产驾驶室和转向架细节未核实。外观待终审。 |
| [P4-S5-C3](s5-c2-c3-fleet-batch-2.md) | 225 系 100 番台与 E259 | Claude | Gemini 4 Neon + Opus 5.6 · High | `claude/p4-fleet-batch-2-aefb12` | P4-S5-C、P4-S5-A-R1、P4-W0-R4 | 已合入 `dd7cad5` | 225 系 100 番台与 E259 都已合入 |
| [P4-S7](s7-station-systems.md) | 各社风格的三段式站台案内板与动态设施 | Claude | Opus 5.6 + Gemini 4 Neon · High | `claude/p4-station-systems-d71d48` | P3.5-3D-V3 | 已合入 `8ca81b7` | 12 种发车标、17 种站名标、16 种导视牌、动态设施接口 |

## W4 · 其余枢纽、资料与修补

| 单号 | 内容 | 主控 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|
| [P4-S6-G1](s6-g-hubs.md) | 博多站内 3D | Claude | Opus 5.6 · High | `claude/p4-hub-hakata-a4432f` | P4-S6-D1、P4-W0-R6 | 已合入 `41c94f9` | 七处地铁出口「只走电梯」到不了；JR 九州网站拒绝访问，事实取自同日资料单 |
| [P4-S6-G2](s6-g-hubs.md) | 品川站内 3D | Claude | Opus 5.6 · High | `claude/p4-hub-shinagawa-86bf6a` | P4-S6-D1、P4-W0-R6 | 已合入 `88c8361` | 京急单独成文件，可整体替换；新干线与京急之间照官方图经过 JR 东日本改札内 |
| [P4-S6-G3](s6-g-hubs.md) | 池袋站内 3D | Claude | Opus 5.6 · High | `claude/p4-hub-ikebukuro-d13e31` | P4-S6-D1、P4-W0-R6 | 已合入 `0766178` | 只走电梯时三个出口借道西武或东武付费区，照官方无障碍路线建，测试逐个点名 |
| [P4-S6-G4](s6-g-hubs.md) | 涩谷站内 3D | Claude | Opus 5.6 · XHigh | `claude/p4-hub-shibuya-aee380` | P4-S6-D1、P4-W0-R6 | 已合入 `69dd2a1` | B2F 与 B3F 之间的坡道和动く歩道缺契约类型，没有建模；公共录入工具的两个转出文件已删除 |
| P4-W0-R7 | 二十款车的照片与参数缺口 | Gemini | Gemini Helium · High | `feat/p4-w0-fleet-d-gaps` | P4-W0-R4、P4-W0-R5 | 已合入 `95611ac` |  |
| [P4-FIX1](fix1-station-close.md) | 站内 3D 关闭按钮被遮挡与字体缺字 | Claude | Opus 5.6 · High | `claude/p4-fix1-station-close-6b0a87` | P4-S6-F、P4-S7 | 已合入 `2263630` | 3D 组 30 条全过后合入 |
| [P4-S6-H](codex-compute.md) | 神户与函馆城市包（没有 PLATEAU） | Codex | Codex GPT-6.3 Astra · High | `claude/p4-city-no-plateau` | P4-S6-I | 等前置 | 等 S6-I 的水面处理合入。神户 DSM 许可不明确就不用，改按 OSM 层数估高并标注 |

## W5 · 三主控并行

| 单号 | 内容 | 主控 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|
| [P4-S5-D1](s5-d-fleet-batch-3.md) | 323、Y500、315、17000、18000、东急 2020 | Gemini | Gemini 4 Neon · High | `gm/p4-d1-323` | P4-W0-R7 | 未完成 `b6129fb` | 323、Y500、315、17000、18000 已合入。Y500 中景有切线警告。东急 2020 只有首轮源文件。 |
| [P4-S5-D2](s5-d-fleet-batch-3.md) | 阪急 2300、京阪 8000、阪神 1000、281、名铁 2000 | Gemini | Gemini 4 Neon · High | `gm/p4-d2-hankyu-2300` | P4-W0-R7 | 待验收 `130e1a6` | 五款均已合入，待外观终审。阪神 1000 中景切线警告仍在，未放宽校验。 |
| [P4-S5-D3](s5-d-fleet-batch-3.md) | E353、大阪地铁 400、丸之内 2000、733、函馆 9600 | Gemini | Gemini 4 Neon · High | `gm/p4-d3-e353` | P4-W0-R7 | 未完成 `c431832` | E353、大阪地铁 400、丸之内线 2000、733 系 3000 番台已合入。函馆 9600 已修显示，仍为初稿。 |
| [P4-S5-E1](astra-e5-h5.md) | E5 与 H5 | Codex | Codex GPT-6.3 Astra · XHigh | `cx/p4-e5-h5` | P4-S5-C2 | 等前置 | 派单书已写好，没有开工 |
| [P4-S5-E2](s5-e-codex-heavy.md) | 近铁 80000 与小田急 70000 | Claude | Opus 5.6 · XHigh | `claude/p4-panorama-20856b` | P4-W0-R7 | 退回返修 | 近铁 80000 已看四组对照图，退回清理两份脚本及提交历史中的用户目录。小田急 70000 仅预检。 |
| [P4-S5-E3](s5-e-codex-heavy.md) | 通勤车转向架与车底设备部件 | Codex | Codex GPT-6.3 Astra · High | `cx/p4-running-gear` | P4-S5-A-R1 | 已合入 `67352ac` | E235-1000 换新包 2026.12.27-1，分级包已重出 |
| [P4-S5-G](s5-g-seat-layouts.md) | 其余 21 款车的席位图 | Gemini | Gemini 4 Neon · High | `gm/p4-seat-layouts` | P4-S5-B | 已合入 `2d4ec46` | 席位图共 28 款，目录 32 条 |

## W6 · 计算与数据

| 单号 | 内容 | 主控 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|
| [P4-S6-I](codex-compute.md) | 编译器分块流式化，两条全环 | Codex | Codex GPT-6.3 Astra · High | `cx/p4-city-loops` | P4-S6-B1 | 未完成 `0b90232` | 大阪站点和网页入口已合入。横滨岸缝已修，桥面和池岸未通过，未切包。山手全环未编。 |
| [P4-S9](codex-compute.md) | 真实时刻表进路线搜索 | Claude | Codex GPT-6.3 Astra · High | `cx/p4-timetables` | P4-S1 | 已合入 `50186e4` | 都营、神户、福冈、名古屋市营四家；网页接线归 P4-S13 |
| [P4-S10](codex-compute.md) | 全国 JR 营业公里 | Claude | Sonnet 5.6 · High | `claude/p4-operating-km-6cd3f6` | P4-S1、P4-S3 | 已合入 `3bc399f` | 没有现行且可再分发的站间营业公里，不录数据 |
| [P4-S5-F](codex-compute.md) | 车模细节分级与显存控制 | Claude | Opus 5.6 · High | `claude/p4-fleet-lod-0db41d` | P4-S5-C、P4-S5-A-R1 | 已合入 `48c9c42` | 十款都有分级包；整列帧时与显存待机器恢复后测 |
| [P4-S5-H](s5-h-e233-3000.md) | E233 系 3000 番台 | Claude | Opus 5.6 · High | `claude/p4-fleet-e233-3000-b2d400` | P4-S5-C、P4-W0-R7 | 已合入 `ada300f` | 十五辆编组、十三件车体 |
| [P4-S11](codex-compute.md) | 站内寻路：付费区规则与坡道 | Claude | Opus 5.6 · High | `claude/p4-hub-router-3b96fd` | P4-FIX1 | 已合入 `823eed3` | 新宿一般路线借道由 10,742 对降到 0；西口施工变更待录入 |
| [P4-S8](s8-vehicle-gallery.md) | 车型图鉴页接入新车模与展示台 | Claude | Opus 5.6 · High | `claude/p4-vehicle-gallery-cb8a99` | P4-S5-C、P4-S5-C3 | 已合入 `a828350` | 十四款车按车厢查看，支持席位图和缺包回退。车模外观另审。 |

## W7 · 车票、上线与出口

| 单号 | 内容 | 主控 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|---|
| [P4-S12-A](s12-tickets-remake.md) | 学割、环线票、料金表和近郊区间 | Claude | Opus 5.6 · High | `claude/p4-s12-rules-a17f6f` | 无 | 已合入 `9856e1e` | 只算票价和票面字段。接入票面另派。 |
| [P4-S12-B](s12-tickets-remake.md) | 车票契约与九张版式样票 | Claude | Opus 5.6 · High | `claude/p4-s12-faces-d170b3` | 无 | 已合入 `fc4042f` | 九张样票可查看、导出、打印，外观待终审。手写补充券留原分支，收藏与规则接线另派。 |
| [P4-S12-C](s12-tickets-remake.md) | 车票实物版式与资料来源 | Claude | Sonnet 5.6 · High | `claude/p4-s12-photos-25d6a1` | 无 | 已合入 `2294d05` | 只登记资料和来源。照片留在仓外。 |
| [P4-S13](ROADMAP.md) | 真实时刻表接进网页 | Claude | Opus 5.6 · High | `claude/p4-s13-timetables-cc8d49` | P4-S9 | 已合入 `ac6b6ed` | 都营与神户查直达车，福冈与名古屋查站点发车。关东换乘另排。 |
| [P4-S14](s14-osaka-trains.md) | 实景线路接上新车模 | Codex | Codex GPT-6.3 Astra · High | `cx/p4-s14` | P4-S5-D1、P4-S6-B | 未完成 `f541905` | 大阪子项已合入，保留梅田入口。全环 19 站双向已验。横滨等待水面和 Y500；难波千日前线不接中央线 400 系。 |
| [P4-S15](ROADMAP.md) | 资源包上线与更新 | Codex | Codex GPT-6.3 Astra · High | `cx/p4-s15` | P4-S6-B | 等前置 | 含四家时刻表包和 VITE_SENKIRO_PACKS_BASE_URL。需确认存储账号与费用。 |
| P4-EXIT | 全国制霸统计、全栈联调与 Exit Gate 4 | Codex | Codex GPT-6.3 Astra · XHigh | `feat/p4-exit` | P4-FIX1、P4-S6-B、P4-S6-H、P4-S5-C2、P4-S5-C3、P4-S5-D1、P4-S5-D2、P4-S5-D3、P4-S5-E1、P4-S5-E2、P4-S5-E3、P4-S5-G、P4-S5-H、P4-S6-I、P4-S9、P4-S10、P4-S5-F、P4-S11、P4-S8 | 等前置 |  |
