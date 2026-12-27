# Gemini 线状态 · 2026-12-27 12:40

本线 HEAD：`07d3d2e6`（本状态提交前；已合入 `origin/integration/phase-4` 至 `12c9f94`）；已并入 integration/phase-4：`66b3abf`（5h 额度重置自动续工定时已设 16:22 +08:00）

| 单号 | 状态 | 会话 | 分支 HEAD | 合入本线 | 检查结果 | 未核实 |
|---|---|---|---|---|---|---|
| `P4-S5-G`（全部 21 款席位图 + 近铁 80000 订正 + 14 条目录补录） | **全单已合入本线** | 独立会话 `a2c514a0`（`E:\Workteree\SENKIRO\gm-seat-layouts`，`gm/p4-seat-layouts`） | `5f54337b` | `e1113d6` / `4a4a3495` / `07d3d2e6` | 本线实跑 `rolling-stock test` 退出 0（8 文件 106 项全过）、`pnpm check` 退出 0（1,663 文件 + 28/28）、`pnpm build` 退出 0（28/28）；3 批共 135 张（36+39+60）浅/深/390px 截图全验；`catalog.ts` `18 → 32`（避开 `P4-S8` 4 款） | 未跑浏览器 e2e 与真实读屏软件；`apps/web` 总数断言（`18→32`）与 `fonts:check` 缺 31 字待汇合由 Claude 统一处理 |
| `P4-S5-D1`（探路：JR 西日本 323） | 施工中（视觉修复/审片/LOD） | 独立会话 `12ee1f85`（`E:\Workteree\SENKIRO\gm-d1-323`，`gm/p4-d1-323`） | `862a69d5`+ | — | 已修 LED/LCD 清晰度、鼻端长度与吊环净空，推进复审出图与 LOD | 待回交与本线复核 |
| `P4-S5-D2`（探路：阪急 2300 + 9300 PRiVACE 2359） | 施工中（复审出图/LOD） | 独立会话 `8c1b704d`（`E:\Workteree\SENKIRO\gm-d2-hankyu-2300`，`gm/p4-d2-hankyu-2300`） | `bb0e5598`+ | — | 已修视觉 QA 问题与 LOD 信号白名单材质名，正在渲染复审图 | 待回交与本线复核 |
| `P4-S5-D3`（探路：JR 东日本 E353） | 施工中（构建/审片/LOD） | 独立会话 `4e82ee4b`（`E:\Workteree\SENKIRO\gm-d3-e353`，`gm/p4-d3-e353`） | `1989edf2`+ | — | Blender 构建与验证进行中 | 待回交与本线复核 |

## 待汇合

- **`P4-S5-G` 已全单完工并合入本线**（合并提交 `e1113d6`、`4a4a3495`、`07d3d2e6`）：28 款席位图全部齐备（补齐 21 款 + 近铁 80000 `サ80300` 41 席订正），`catalog.ts` 补录 14 条非主打车型（`18 → 32`，`CATALOG_PENDING_IDS` 仅留 Claude `P4-S8` 的 `E235-1000`、`E233-0`、`E233-3000`、`E259` 四款）。代表截图：
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-seat-layouts-kansai\light\hankyu-2300-car4.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-seat-layouts-kansai\light\osaka-metro-400-car4.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-seat-layouts-other\light\jr-hokkaido-733-3000-car4.png`
  - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-seat-layouts-kanto\light\odakyu-70000-car1.png`
- 车模方面：待首批 3 款探路车（323、阪急 2300 + 9300 PRiVACE、E353）合入本线后，一并标为首批车模「待汇合」。

## 请求

1. **字体子集补字（`P4-S5-G` 全部 14 条目录补录最终汇总，`apps/web/src/assets/fonts/**` 归 Claude）**：
   - `pnpm --filter @senkiro/web fonts:check` 退出 1，在 `('Noto Sans SC', 300) U ('Noto Sans JP', 300)` 中累计缺 **31 个 CJK 字符**（脚本回显前 20 个：`减卫吧吻坞婴宣徴扩拉拥挤捏掀术朱杯漫献玫`；未自行重编字体，请汇合时运行 `pnpm --filter @senkiro/web run fonts:subset` 统一生成）。
2. **`apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx:62` 总数断言更新**：
   - 该用例硬编码 `toHaveLength(18)`，目前因授权补录 14 条非主打车型已增至 `32`（`apps/web/**` 归 Claude，未改动；请汇合时连同 `P4-S8` 的 4 条一并重算为 `36`）。
3. **（可选 UI 优化）`SeatPlan.tsx` 桌面端长车横向滚动提示**：
   - 25.0–27.35 m 新干线车（`N700S`、`E5/H5`）在 1440 px 桌面端 1320 px 容器内有 50–131 px 横向内滚且无渐隐提示，供 Claude 线后续评估。

## 下一步

1. 等待 D1（323）、D2（阪急 2300 + 9300 PRiVACE）、D3（E353）三款探路车回交，逐单复核（范围、署名、实跑 `SENKIRO_PACKS_DIR` 下的 `npx vitest run` 含 `p4-fleet-glb` 与 `p4-fleet-lod`、40-sample 审片对照实拍、`pnpm check`、`pnpm build`）并 `--no-ff` 合入本线、推送、标「待汇合」。
2. 探路合格后依次放行其余 13 款车：
   - **D1**：Y500 → 315 → 东京地铁 17000 → 18000 → 东急 2020
   - **D2**：京阪 8000 → 阪神 1000（双涂装默认朱红）→ 281 → 名铁 2000
   - **D3**：大阪地铁 400 → 丸之内 2000 → 733-3000 → 函馆 9600
