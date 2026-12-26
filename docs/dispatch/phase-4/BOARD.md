# Phase 4 看板

> 由 `render-board.mjs` 从 `board.json` 生成，不要手改本文件。

更新时间：2026-12-26 00:08 · 集成线：`integration/phase-4` · 主控：P4-Coord (Gemini 4 Neon · Takeover)

共 33 单：等前置 2 · 进行中 3 · 已合入 28

## W0 · 契约与调研

| 单号 | 内容 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|
| [P4-W0-S1](w0-s1-contracts.md) | 冻结同步、通票与长距离运价、仓外资源包三组契约 | Opus 5.6 · XHigh | `feat/p4-w0-contracts` | 无 | 已合入 `3e02cf8` |  |
| [P4-W0-R1](w0-r1-fleet-research.md) | 首批六款车型的实车照片、尺寸与席位来源 | Sonnet 5.6 · High | `feat/p4-w0-fleet-research` | 无 | 已合入 `aeb6308` |  |
| [P4-W0-R2](w0-r2-fare-research.md) | 都区市内、途中下车、分割票条文与 8 款通票官方条款 | Sonnet 5.6 · High | `feat/p4-w0-fare-research` | 无 | 已合入 `c238932` |  |
| [P4-W0-R3](w0-r3-city-research.md) | 重点城市 PLATEAU、GTFS/ODPT 许可与站内图来源 | Sonnet 5.6 · High | `feat/p4-w0-city-research` | 无 | 已合入 `108c3c2` |  |
| [P4-W0-R4](w0-r4-r5-fleet-research.md) | 首批照片缺口、关东与新干线车系实车资料 | Sonnet 5.6 · High | `claude/p4-w0-fleet-east-8da35c` | 无 | 已合入 `7ca3067` | 四批资料全部合入；仍缺的照片见报告 §6 |
| [P4-W0-R5](w0-r4-r5-fleet-research.md) | 关西、中京与北海道车系实车资料 | Sonnet 5.6 · High | `claude/p4-w0-fleet-west-d7c61a` | 无 | 已合入 `1a9c913` |  |
| [P4-W0-R6](w0-r6-hub-research.md) | 涩谷、池袋、品川、博多站内图来源 | Sonnet 5.6 · High | `claude/p4-w0-hubs-tier0-1f9d13` | 无 | 已合入 `bf1d822` | 四站都没有可用的开放室内数据；建议一站一单 |

## W1 · 首批并行

| 单号 | 内容 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|
| [P4-S1](s1-japan-tiles.md) | 全国车站、市区町村与线路属性，PMTiles 管线，时刻表适配器 | Opus 5.6 · High | `feat/p4-japan-pmtiles` | 无 | 已合入 `fe71cff` |  |
| [P4-S2](s2-sync-backend.md) | Hono + Drizzle + Better Auth 后端与 HLC 幂等同步 | Opus 5.6 · XHigh | `feat/p4-hono-sync` | P4-W0-S1 | 已合入 `7884756` |  |
| [P4-S3](s3-pass-longfare.md) | 都区市内、途中下车、分割票核验与 8 款通票回本引擎 | Opus 5.6 · XHigh | `feat/p4-pass-longfare` | P4-W0-S1、P4-W0-R2 | 已合入 `b0e98b2` |  |
| [P4-S5-A](s5-a-e235-1000.md) | 抽取 R2 工艺模板，交付 E235-1000 | Opus 5.6 · High | `feat/p4-fleet-e235-1000` | 无 | 已合入 `7ce67e9` | E235-1000 外观 2026-12-23 由 Morii 通过；方向幕另开 P4-S5-A-R1 返修 |
| [P4-S5-B](s5-b-seat-layout.md) | 2D 席位布局数据与 SVG | Opus 5.6 · High | `feat/p4-seat-layout` | 无 | 已合入 `7cd30ca` |  |
| [P4-S6-A](s6-a-yokohama.md) | 横滨六社复合体站内 3D 数据包 | Opus 5.6 · XHigh | `feat/p4-hub-yokohama` | 无 | 已合入 `c893d31` |  |
| [P4-S6-C](s6-c-city-packs.md) | 京都、横滨、名古屋与大阪难波的 CityPackConfig | Opus 5.6 · High | `claude/p4-city-packs-c1bdd7` | P4-W0-R3 | 已合入 `fd4f517` | 神户、函馆没有 PLATEAU 数据，合流后另开一单 |

## W2 · 枢纽与首批车系

| 单号 | 内容 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|
| [P4-S5-A-R1](s5-a-r1-displays.md) | E235-1000 方向幕与车内屏按实车重做 | Opus 5.6 · High | `feat/p4-fleet-e235-1000` | P4-S5-A | 已合入 `dbbdd94` | 灯组与前面、侧面方向幕比例都已改；侧面外框圆角等余下不符正在逐项清点 |
| [P4-S6-D1](s6-d-hubs.md) | 名古屋、札幌（含大通）站内 3D | Opus 5.6 · High | `claude/p4-hubs-nagoya-sapporo-f01682` | P4-S6-A、P4-W0-R3 | 已合入 `e18cfdc` | 札幌按 2026-10-21 的施工期案内图；出口之间的地面道路没有资料，不相连 |
| [P4-S6-D2](s6-d-hubs.md) | 难波、三宫站内 3D | Opus 5.6 · High | `claude/p4-hubs-namba-sannomiya-733871` | P4-S6-A、P4-W0-R3 | 已合入 `22ea288` | JR 三ノ宮按 2025-12-31 的图，车站仍在施工 |
| [P4-S6-D3](s6-d-hubs.md) | 东京・大手町站内 3D | Opus 5.6 · XHigh | `claude/p4-hub-tokyo-dc7c29` | P4-S6-A、P4-W0-R3 | 已合入 `d31ab5c` | 四条地面人行道为推定；不少路段有无台阶没有资料，界面标「未核实」 |
| [P4-S5-C](s5-c-fleet-batch-1.md) | E233-0 与阪急 9300 两类标杆车 | Opus 5.6 · XHigh | `claude/p4-fleet-batch-1-744626` | P4-S5-A、P4-W0-R1 | 已合入 `13e8322` | E233-0（8 件 GLB：圆灯罩、2 号车折叠备弓、12 号车专属车底）与阪急 9300（5 件 GLB：精准裁边方向幕）2026.12.25-1 重打包全绿，13/13 gltf-validator 0 错 0 警 |
| [P4-S4](s4-pass-profile-ui.md) | 通票地图、回本工作台、账户同步界面，行李与通票优先路线 | Opus 5.6 · High | `claude/p4-pass-profile-ui-2a5664` | P4-S2、P4-S3 | 已合入 `feb4fe2` | 截图已交 Morii 终审；GitHub、Google 真实登录与实体通行密钥没有验证；选站候选的返修已合入 |

## W3 · 合流后：界面、实景与批产

| 单号 | 内容 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|
| [P4-S6-B1](s6-b1-city-tiles.md) | 城市编译器加固与六城瓦片编译 | Opus 5.6 · High | `claude/p4-city-tiles-build-a20817` | P4-S6-C、P3.5-3D-V3 | 已合入 `0663785` | 六城走廊瓦片（京都/横滨/名古屋/大阪难波/大阪梅田/札幌）全部落盘核验，山手环/大阪环全环干跑报告收官；Gemini Mega-Swarm 接力完成并合入 |
| [P4-S6-B](s6-b-city-tiles.md) | 重点城市实景接入：六城瓦片、地下站台、列车与案内板 | Gemini 4 Neon · High | `feat/p4-city-tiles` | P4-S6-B1、P4-S6-E、P4-S7、P3.5-3D-V3 | 进行中 | 四大前置全部合入，派单书已定稿，独立 Neon High 会话启动施工 |
| [P4-S6-F](s6-f-hubs-wiring.md) | 十处枢纽接入网页，站内 3D 与实景站台互跳 | Opus 5.6 · High | `claude/p4-hubs-wiring-4e5756` | P4-S6-A、P4-S6-D1、P4-S6-D2、P4-S6-D3、P4-S6-G1、P4-S6-G2、P4-S6-G3、P4-S6-G4、P3.5-3D-V3 | 已合入 `a755b0f` | 十三枢纽通用数据驱动 3D 互跳桥接 HubWorldBridge 收官（替代写死 ShinjukuTrackBridge），定位并缓解 Win11+Node24 Maglev 0xC0000409；首包 186.91 KiB < 200 KiB |
| [P4-S6-E](s6-e-underground-platform.md) | 日本地下站台通用高精套件 | Opus 5.6 · High | `claude/p4-underground-platform-f5eb1d` | P4-S5-A、P3.5-3D-V3 | 已合入 `d317dd5` | 21 件地下站台 GLB（57.37 MiB / 1.82M tris）与 99 条连续曲线扫掠截面全部出包核验，5 视角 Cycles 审片与 21/21 gltf-validator 0 错 0 警，解锁 P4-S6-B |
| [P4-S5-C2](s5-c2-c3-fleet-batch-2.md) | N700S | Opus 5.6 · XHigh | `claude/p4-fleet-n700s-48fa45` | P4-S5-C、P4-S5-A-R1、P4-W0-R4 | 进行中 | 自由曲面车头，第一台新干线；车头四角度先给 Morii 过目 |
| [P4-S5-C3](s5-c2-c3-fleet-batch-2.md) | 225 系 100 番台与 E259 | Opus 5.6 · High | `claude/p4-fleet-batch-2-aefb12` | P4-S5-C、P4-S5-A-R1、P4-W0-R4 | 进行中 | 225 系做完先合入一次；与 S5-C2 并行，common/ 按派单书 §4 错开 |
| [P4-S7](s7-station-systems.md) | 各社风格的三段式站台案内板与动态设施 | Opus 5.6 · High | `claude/p4-station-systems-d71d48` | P3.5-3D-V3 | 已合入 `8ca81b7` | M1–M6 完整收官：12 社发车案内板、17 社駅名標、16 社悬吊导视牌、动态设施接口与 V3-W4 JR 东日本迁入全绿（295/295 单测通过） |

## W4 · 其余枢纽、批产与出口

| 单号 | 内容 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|
| [P4-S6-G1](s6-g-hubs.md) | 博多站内 3D | Opus 5.6 · High | `claude/p4-hub-hakata-a4432f` | P4-S6-D1、P4-W0-R6 | 已合入 `41c94f9` | 七处地铁出口「只走电梯」到不了；JR 九州网站拒绝访问，事实取自同日资料单 |
| [P4-S6-G2](s6-g-hubs.md) | 品川站内 3D | Opus 5.6 · High | `claude/p4-hub-shinagawa-86bf6a` | P4-S6-D1、P4-W0-R6 | 已合入 `88c8361` | 京急单独成文件，可整体替换；新干线与京急之间照官方图经过 JR 东日本改札内 |
| [P4-S6-G3](s6-g-hubs.md) | 池袋站内 3D | Opus 5.6 · High | `claude/p4-hub-ikebukuro-d13e31` | P4-S6-D1、P4-W0-R6 | 已合入 `0766178` | 只走电梯时三个出口借道西武或东武付费区，照官方无障碍路线建，测试逐个点名 |
| [P4-S6-G4](s6-g-hubs.md) | 涩谷站内 3D | Opus 5.6 · XHigh | `claude/p4-hub-shibuya-aee380` | P4-S6-D1、P4-W0-R6 | 已合入 `69dd2a1` | B2F 与 B3F 之间的坡道和动く歩道缺契约类型，没有建模；公共录入工具的两个转出文件已删除 |
| P4-S5-D | 剩余车系批产 | Opus 5.6 · High | `claude/p4-fleet-batch-3` | P4-S5-C2、P4-S5-C3、P4-W0-R4、P4-W0-R5 | 等前置 | 同 S5-C，按 README §7.1；先读电子屏手册（README §7.5） |
| P4-EXIT | 全国制霸统计、全栈联调与 Exit Gate 4 | Opus 5.6 · XHigh | `feat/p4-exit` | P4-W2、P4-W3、P4-S5-D、P4-S6-G1、P4-S6-G2、P4-S6-G3、P4-S6-G4 | 等前置 |  |
