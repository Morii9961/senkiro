# Gemini 线状态 · 2026-12-27 12:50

本线 HEAD：`1d65cfe3`（本状态提交前；已合入 `origin/integration/phase-4` 至 `12c9f94`）；已并入 integration/phase-4：`66b3abf`（5h 额度重置自动续工定时已设 16:22 +08:00）

| 单号 | 状态 | 会话 | 分支 HEAD | 合入本线 | 检查结果 | 未核实 |
|---|---|---|---|---|---|---|
| `P4-S5-G`（全部 21 款席位图 + 近铁 80000 订正 + 14 条目录补录） | **全单已合入本线** | 独立会话 `a2c514a0`（`gm/p4-seat-layouts`） | `5f54337b` | `e1113d6` / `4a4a3495` / `07d3d2e6` | 本线实跑 `rolling-stock test` 退出 0（8 文件 106 项）、`pnpm check` 退出 0、`pnpm build` 退出 0；135 张截图全验；`catalog.ts` `18 → 32` | 未跑浏览器 e2e 与真实读屏；`apps/web` 总数断言与 `fonts:check` 缺 31 字待汇合由 Claude 统一处理 |
| `P4-S5-D2`（探路：阪急 2300 + 9300 PRiVACE 2359） | **已合入本线** | 独立会话 `8c1b704d`（`gm/p4-d2-hankyu-2300`） | `6e5b5d0a` | `fa68a959` | `audit.py` 退出 0、`compare.py --strict` 5/5 IDENTICAL、`gltf-validator` 12/12 0 错 0 警；两轮 40-sample 审片 0 P0/P1；本线 `SENKIRO_PACKS_DIR` 实跑全过 | 未在浏览器实测帧率与显存；`2300/08-saloon.png` 未第二轮复渲（详见报告 §7） |
| `P4-S5-D1`（探路：JR 西日本 323） | **已合入本线** | 独立会话 `12ee1f85`（`gm/p4-d1-323`） | `554301b4` | `1d65cfe3` | `audit.py` 6/6 OK、`gltf-validator` 原车 6/6 0 错 0 警；三轮 40-sample 审片（28 张）0 BLOCKER/MAJOR；本线 `SENKIRO_PACKS_DIR` 实跑 `rail-3d-assets` `npx vitest run` **14 文件 / 320 项全过（0 跳过）**；`pnpm check`（1,671 文件 + 28/28）与 `pnpm build`（28/28）退出 0 | 未在浏览器实测加载、帧率、显存及 `side_led` 运行时车号绑定；`mid` LOD 附测带既有 `fleet-lod` 的切线生成警告 |
| `P4-S5-D1`（#2：横滨高速 Y500） | 施工中 | 独立会话 `be67c900`（`E:\Workteree\SENKIRO\gm-d1-y500`，`gm/p4-d1-y500`） | `1d65cfe3`（基线） | — | 已放行 | 全部待施工与审片 |
| `P4-S5-D2`（#2：京阪 8000 系） | 施工中 | 独立会话 `69582cad`（`E:\Workteree\SENKIRO\gm-d2-keihan-8000`，`gm/p4-d2-keihan-8000`） | `fa68a959`（基线） | — | 已放行 | 全部待施工与审片 |
| `P4-S5-D3`（探路：JR 东日本 E353） | 施工中（构建/审片/LOD） | 独立会话 `4e82ee4b`（`E:\Workteree\SENKIRO\gm-d3-e353`，`gm/p4-d3-e353`） | `1989edf2`+ | — | Blender 构建与验证进行中 | 待回交与本线复核 |

## 待汇合

（当前已合入本线：`P4-S5-G` 全单 + 车模 2 款 `hankyu-2300` 含 `9300 PRiVACE`、`jr-west-323`；待 D3 探路车 `jr-east-e353` 合入凑满 3 款车模，即标「待汇合」）

- **`P4-S5-G`**（`e1113d6`、`4a4a3495`、`07d3d2e6`）：28 款席位图全齐 + 14 条非主打 `catalog.ts` 补录。代表图：
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-seat-layouts-kansai\light\hankyu-2300-car4.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-seat-layouts-kansai\light\osaka-metro-400-car4.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-seat-layouts-other\light\jr-hokkaido-733-3000-car4.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-seat-layouts-kanto\light\odakyu-70000-car1.png`
- **`P4-S5-D2` 阪急 2300 + 9300 PRiVACE `2359`**（`fa68a959`，`2026.12.27-3` GLB 与 LOD 双包）：
  - `hankyu-2300` 代表图：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-hankyu-2300\{01-front,07-cab,20-panto-side,42-privace-lcd}.png`
  - `hankyu-9300` PRiVACE 代表图：`E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-hankyu-9300-privace\{40-privace-side,41-privace-quarter,42-privace-door,43-privace-lcd}.png`
- **`P4-S5-D1` JR 西日本 323**（`1d65cfe3`，`2026.12.27-1` GLB 与 LOD 双包）：
  - 代表图：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323\plates\{01-front,02-quarter,22-women-side,75-lamps-head}.png`

## 请求

1. **字体子集补字（`P4-S5-G` 全部 14 条目录补录最终汇总，`apps/web/src/assets/fonts/**` 归 Claude）**：
   - `pnpm --filter @senkiro/web fonts:check` 退出 1，在 `('Noto Sans SC', 300) U ('Noto Sans JP', 300)` 中累计缺 **31 个 CJK 字符**（脚本回显前 20 个：`减卫吧吻坞婴宣徴扩拉拥挤捏掀术朱杯漫献玫`；未自行重编字体，请汇合时运行 `pnpm --filter @senkiro/web run fonts:subset` 统一生成）。
2. **`apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx:62` 总数断言更新**：
   - 该用例硬编码 `toHaveLength(18)`，目前因授权补录 14 条非主打车型已增至 `32`（`apps/web/**` 归 Claude，未改动；请汇合时连同 `P4-S8` 的 4 条一并重算为 `36`）。
3. **（可选 UI 优化）`SeatPlan.tsx` 桌面端长车横向滚动提示**：
   - 25.0–27.35 m 新干线车（`N700S`、`E5/H5`）在 1440 px 桌面端 1320 px 容器内有 50–131 px 横向内滚且无渐隐提示，供 Claude 线后续评估。

## 下一步

1. 等待 D3 探路（E353）回交复核合入，凑齐首批 3 款车模即整体标为「待汇合」并放行 D3 #2（大阪地铁 400）；同时等待 D1 #2（Y500）与 D2 #2（京阪 8000）回交。
2. 其余车系队列（共 16 款，已完成 2 款、施工中 3 款、待开 11 款）：
   - **D1**：~~323~~ → Y500（施工中）→ 315 → 东京地铁 17000 → 18000 → 东急 2020
   - **D2**：~~阪急 2300 + 9300 PRiVACE~~ → 京阪 8000（施工中）→ 阪神 1000（双涂装默认朱红）→ 281 → 名铁 2000
   - **D3**：E353（施工中）→ 大阪地铁 400 → 丸之内 2000 → 733-3000 → 函馆 9600
