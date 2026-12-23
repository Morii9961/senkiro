# Phase 4 看板

> 由 `render-board.mjs` 从 `board.json` 生成，不要手改本文件。

更新时间：2026-12-23 11:00 · 集成线：`integration/phase-4` · 主控：P4-Coord (Claude Opus 5.6)

共 19 单：等前置 8 · 已合入 11

## W0 · 契约与调研

| 单号 | 内容 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|
| [P4-W0-S1](w0-s1-contracts.md) | 冻结同步、通票与长距离运价、仓外资源包三组契约 | Opus 5.6 · XHigh | `feat/p4-w0-contracts` | 无 | 已合入 `3e02cf8` |  |
| [P4-W0-R1](w0-r1-fleet-research.md) | 首批六款车型的实车照片、尺寸与席位来源 | Sonnet 5.6 · High | `feat/p4-w0-fleet-research` | 无 | 已合入 `aeb6308` |  |
| [P4-W0-R2](w0-r2-fare-research.md) | 都区市内、途中下车、分割票条文与 8 款通票官方条款 | Sonnet 5.6 · High | `feat/p4-w0-fare-research` | 无 | 已合入 `c238932` |  |
| [P4-W0-R3](w0-r3-city-research.md) | 重点城市 PLATEAU、GTFS/ODPT 许可与站内图来源 | Sonnet 5.6 · High | `feat/p4-w0-city-research` | 无 | 已合入 `108c3c2` |  |

## W1 · 首批并行

| 单号 | 内容 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|
| [P4-S1](s1-japan-tiles.md) | 全国车站、市区町村与线路属性，PMTiles 管线，时刻表适配器 | Opus 5.6 · High | `feat/p4-japan-pmtiles` | 无 | 已合入 `fe71cff` |  |
| [P4-S2](s2-sync-backend.md) | Hono + Drizzle + Better Auth 后端与 HLC 幂等同步 | Opus 5.6 · XHigh | `feat/p4-hono-sync` | P4-W0-S1 | 已合入 `7884756` |  |
| [P4-S3](s3-pass-longfare.md) | 都区市内、途中下车、分割票核验与 8 款通票回本引擎 | Opus 5.6 · XHigh | `feat/p4-pass-longfare` | P4-W0-S1、P4-W0-R2 | 已合入 `b0e98b2` |  |
| [P4-S5-A](s5-a-e235-1000.md) | 抽取 R2 工艺模板，交付 E235-1000 | Opus 5.6 · High | `feat/p4-fleet-e235-1000` | 无 | 已合入 `7ce67e9` | 外观待 Morii 终审 |
| [P4-S5-B](s5-b-seat-layout.md) | 2D 席位布局数据与 SVG | Opus 5.6 · High | `feat/p4-seat-layout` | 无 | 已合入 `7cd30ca` |  |
| [P4-S6-A](s6-a-yokohama.md) | 横滨六社复合体站内 3D 数据包 | Opus 5.6 · XHigh | `feat/p4-hub-yokohama` | 无 | 已合入 `c893d31` |  |
| [P4-S6-C](s6-c-city-packs.md) | 京都、横滨、名古屋与大阪难波的 CityPackConfig | Opus 5.6 · High | `claude/p4-city-packs-c1bdd7` | P4-W0-R3 | 已合入 `fd4f517` | 神户、函馆没有 PLATEAU 数据，合流后另开一单 |

## W2 · 界面、实景与批产

| 单号 | 内容 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|
| P4-S4 | 通票地图、回本工作台、账户同步界面，行李与通票优先路线 | Opus 5.6 · High | `feat/p4-pass-profile-ui` | P4-S2、P4-S3、P3.5-3D-V3 | 等前置 |  |
| P4-S6-B | 重点城市 3D 瓦片编译与实景接入 | Opus 5.6 · High | `feat/p4-city-tiles` | P4-S6-C、P4-S6-E、P3.5-3D-V3 | 等前置 | 地下站场使用 S6-E 套件（README §7.2）；横滨不能用 --scope bbox（README §6 遗留 13） |
| P4-S6-D | 名古屋、三宫、札幌、函馆、大手町、难波站内 3D | Opus 5.6 · XHigh | `feat/p4-hubs-national` | P4-S6-A、P4-W0-R3 | 等前置 |  |
| P4-S6-E | 日本地下站台通用高精套件 | Opus 5.6 · High | `feat/p4-underground-platform` | P4-S5-A、P3.5-3D-V3 | 等前置 | 按 README §7.2 制作；开工前先给资源包契约补站台套件类别 |
| P4-S5-C | 各类车系首款标杆与同族批产 | Opus 5.6 · XHigh | `feat/p4-fleet-batch-1` | P4-S5-A、P4-W0-R1 | 等前置 | 等 E235-1000 外观终审；涂装车系启用清漆分支（README §7.1） |
| P4-S7 | 各社风格的三段式站台案内板与动态设施 | Opus 5.6 · High | `feat/p4-station-systems` | P3.5-3D-V3 | 等前置 | 在 V3-W3 首版总成上换肤（README §7.3） |

## W3 · 收尾与出口验收

| 单号 | 内容 | 模型 | 分支 | 前置 | 状态 | 备注 |
|---|---|---|---|---|---|---|
| P4-S5-D | 剩余车系批产 | Opus 5.6 · High | `feat/p4-fleet-batch-2` | P4-S5-C | 等前置 | 同 S5-C，按 README §7.1 |
| P4-EXIT | 全国制霸统计、全栈联调与 Exit Gate 4 | Opus 5.6 · XHigh | `feat/p4-exit` | P4-W2 | 等前置 |  |
