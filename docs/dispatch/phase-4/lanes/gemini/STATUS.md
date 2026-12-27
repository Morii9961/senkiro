# Gemini 线状态 · 2026-12-27 12:24

本线 HEAD：`4a4a3495`（本状态提交前；已合入 `origin/integration/phase-4` 至 `12c9f94`）；已并入 integration/phase-4：`66b3abf`

| 单号 | 状态 | 会话 | 分支 HEAD | 合入本线 | 检查结果 | 未核实 |
|---|---|---|---|---|---|---|
| `P4-S5-D1`（探路：JR 西日本 323） | 施工中（构建/审片/LOD） | 独立会话 `12ee1f85`（`E:\Workteree\SENKIRO\gm-d1-323`，`gm/p4-d1-323`） | `f8f292d`+ | — | 静音锁已于 12:02 解除，已放行 Blender/LOD/验证 | 待回交与本线复核 |
| `P4-S5-D2`（探路：阪急 2300 + 9300 PRiVACE 2359） | 施工中（修命名/审片/LOD） | 独立会话 `8c1b704d`（`E:\Workteree\SENKIRO\gm-d2-hankyu-2300`，`gm/p4-d2-hankyu-2300`） | `97a9b92`+ | — | `hankyu-9300` 已过 `audit`/`compare`/`gltf-validator`/`glb` 7/7；已指导统一复用 LOD 信号白名单材质名并放行 40-sample 审片与 LOD | 待回交与本线复核 |
| `P4-S5-D3`（探路：JR 东日本 E353） | 施工中（构建/审片/LOD） | 独立会话 `4e82ee4b`（`E:\Workteree\SENKIRO\gm-d3-e353`，`gm/p4-d3-e353`） | `1989edf`+ | — | 12:02 已自动唤醒启动 Blender | 待回交与本线复核 |
| `P4-S5-G`（Batch 1：关西 5 款 + 近铁 80000 订正） | 已合入本线 | 独立会话 `a2c514a0`（`gm/p4-seat-layouts`） | `79c1dca` | `e1113d6` | 本线 `rolling-stock test`（77 项）、`pnpm check`、`pnpm build` 退出 0；36 张截图已验 | 未跑浏览器 e2e 与真实读屏软件 |
| `P4-S5-G`（Batch 2：其他 5 款 + `catalog.ts` 8 条补录） | 已合入本线 | 续用独立会话 `a2c514a0`（`gm/p4-seat-layouts`） | `37b9c59f` | `4a4a3495` | 本线实跑 `rolling-stock test` 退出 0（8 文件 88 项）、`pnpm check` 退出 0（1,651 文件 + 28/28）、`pnpm build` 退出 0（28/28）；39 张浅/深/390px 截图已验；`web test` 除硬编码 `18→26` 外通过；`fonts:check` 缺 24 字（见请求） | 未跑浏览器 e2e 与真实读屏软件；`apps/web` 总数断言与字体子集待汇合时由 Claude 统一处理 |
| `P4-S5-G`（Batch 3：关东 11 款 + 其余非 P4-S8 目录补录） | 施工中 | 续用独立会话 `a2c514a0`（`gm/p4-seat-layouts`） | `37b9c59f`（基线） | — | 待回交 | 全部待施工与截图自检 |

## 待汇合

暂未达 3 款车模汇合门槛（本线已合入 `P4-S5-G` Batch 1 `e1113d6` 与 Batch 2 `4a4a3495`，累计完成 10 款新席位图 + 近铁 80000 `サ80300` 订正 + 8 条 `catalog.ts` 目录补录）。待首批 3 款探路车（323、阪急 2300 + 9300 PRiVACE、E353）合入本线后，一并登记「待汇合」。

## 请求

1. **字体子集补字（来自 `P4-S5-G` Batch 2 目录补录，`apps/web/src/assets/fonts/**` 归 Claude）**：
   - `pnpm --filter @senkiro/web fonts:check` 退出 1，在 `('Noto Sans SC', 300) U ('Noto Sans JP', 300)` 中缺以下 24 个 CJK 字符（未自行重编字体，Batch 3 完工后会汇总最终缺字列表）：
     `减卫吧坞婴宣扩拉拥挤掀术朱杯玫紧臆誌銘钩`
2. **`apps/web/tests/journey-vehicles/vehicles-catalog.test.tsx:62` 总数断言更新**：
   - 该用例硬编码 `toHaveLength(18)`，因授权在 `catalog.ts` 补录 8 条非主打车型已增至 `26`（`apps/web/**` 为 Claude 写区未改动；待 `P4-S5-G` Batch 3 与 Claude `P4-S8` 的 4 条全部到位后汇合时统一重算）。
3. **（可选 UI 优化）`SeatPlan.tsx` 桌面端长车横向滚动提示**：
   - 25.0–27.35 m 新干线车（`N700S`、`E5/H5`）在 1440 px 桌面端 1320 px 容器内有 50–131 px 横向内滚且无渐隐提示，供 Claude 线后续评估。

## 下一步

1. 等待 D1（323）、D2（阪急 2300 + 9300 PRiVACE）、D3（E353）三款探路车与 `P4-S5-G` Batch 3（关东 11 款，收官单）回交，复核合入并推送。
2. 三款探路车合入本线后立即登记「待汇合」供 Claude 线总汇合，并依次放行其余 13 款车：
   - **D1**：Y500 → 315 → 东京地铁 17000 → 18000 → 东急 2020
   - **D2**：京阪 8000 → 阪神 1000（双涂装默认朱红）→ 281 → 名铁 2000
   - **D3**：大阪地铁 400 → 丸之内 2000 → 733-3000 → 函馆 9600
