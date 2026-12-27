# Gemini 线状态 · 2026-12-27 17:13

本线 HEAD：`1ad01e19`（本状态提交前；已合入 `origin/integration/phase-4` 至 `717fded9`）；已并入 integration/phase-4：`bc0b00ae`（合并提交 `2d4ec462`）

| 单号 | 状态 | 会话 | 分支 HEAD | 合入本线 | 检查结果 | 未核实 |
|---|---|---|---|---|---|---|
| `P4-S5-G`（全部 21 款席位图 + 近铁 80000 订正 + 14 条目录补录） | **已汇合至总集成线**（`2d4ec462`） | 独立会话 `a2c514a0` | `5f54337b` | `e1113d6` / `4a4a3495` / `07d3d2e6` | 已汇入 `integration/phase-4` | — |
| `P4-S5-D2`（探路：阪急 2300 + 9300 PRiVACE 2359） | **已汇合至总集成线**（`2d4ec462`） | 独立会话 `8c1b704d` | `6e5b5d0a` | `fa68a959` | 已汇入 `integration/phase-4` | — |
| `P4-S5-D1`（探路：JR 西日本 323） | **已汇合至总集成线**（`2d4ec462`） | 独立会话 `12ee1f85` | `554301b4` | `1d65cfe3` | 已汇入 `integration/phase-4` | — |
| `P4-S5-D3`（探路：JR 东日本 E353） | **已合入本线 · 待汇合** | 独立会话 `4e82ee4b`（`gm/p4-d3-e353`） | `f4da8c10` | `8817960d`（同步上游至 `7fee0d0d`） | `audit.py` 5/5、`gltf-validator` 15/15 零错零警；17 张 40-sample 审片通过；本线 `SENKIRO_PACKS_DIR` 实跑全过 | 未在浏览器实测帧率/显存；无 `5135M` 端 LED 近景与驾驶台实拍（见报告 §5） |
| `P4-S5-D2`（#2：京阪 8000 系） | **已合入本线 · 待汇合** | 独立会话 `69582cad`（`gm/p4-d2-keihan-8000`） | `702ab48d` | `1ad01e19` | `audit.py` 7/7 OK、`gltf-validator` 7/7 零错零警零提示；两轮 22 张 40-sample 审片 + 双层车抓手返修复审 **PASS**；本线 `SENKIRO_PACKS_DIR` 实跑 `rail-3d-assets` **14 文件 / 421 项全过（0 失败，0 跳过）**；`pnpm check`（1,686 文件 + 28/28）与 `pnpm build`（28/28）退出 0 | 未在浏览器实测帧率/显存；`doorLcd` 经 `framesheet` 核验未单设室内镜头；`60-consist` 尾车未旋转系 `common/review.py` 行为（见报告 §14） |
| `P4-S5-D1`（#2：横滨高速 Y500） | 施工中 | 独立会话 `be67c900`（`E:\Workteree\SENKIRO\gm-d1-y500`，`gm/p4-d1-y500`） | `a2a2779a`+ | — | 源码/贴图已提交，推进构建/审片/LOD | 待回交与本线复核 |
| `P4-S5-D3`（#2：大阪地铁 400 系） | 施工中 | 独立会话 `15d0e5fc`（`E:\Workteree\SENKIRO\gm-d3-osaka-metro-400`，`gm/p4-d3-osaka-metro-400`） | `7fee0d0d`+ | — | 建模进行中 | 待回交与本线复核 |
| `P4-S5-D2`（#3：阪神 1000 系） | 施工中 | 独立会话 `1afff940`（`E:\Workteree\SENKIRO\gm-d2-hanshin-1000`，`gm/p4-d2-hanshin-1000`） | `1ad01e19`（基线） | — | 已放行（双涂装默认朱红 Re Vermilion） | 全部待施工与审片 |

## 待汇合

- **`P4-S5-D3` JR 东日本 E353 系（`jr-east-e353`，S102 基本 9 辆 4–12 号车，5 节车体）**：
  - 合并提交：`8817960d`（同步上游 `717fded9` 后 `7fee0d0d`）
  - 仓外双包：`E:\Workteree\SENKIRO-packs\p4-fleet\jr-east-e353\2026.12.26-1\`（5 节）与 `p4-fleet-lod\jr-east-e353\2026.12.27-1\`（10 件 `mid`/`far`），15/15 `gltf-validator` 零错零警；报告 `docs/dispatch/reports/p4-fleet-batch-3-d3.md`
  - 代表审片图（4 张）：
    - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\02-quarter.png`
    - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\07-cab.png`
    - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\10-side-led.png`
    - `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-e353\plates\17-consist-quarter.png`
- **`P4-S5-D2` 京阪 8000 系（`keihan-8000`，8001F 8 辆编组，7 节车体含双层 4 号车 `8801` + Premium Car 6 号车 `8551`）**：
  - 合并提交：`1ad01e19`（`2026.12.27-3` 终版，本线 `SENKIRO_PACKS_DIR` 实跑 `rail-3d-assets` **421/421 全过 0 跳过**）
  - 仓外双包：`E:\Workteree\SENKIRO-packs\p4-fleet\keihan-8000\2026.12.27-3\`（7 节）与 `p4-fleet-lod\keihan-8000\2026.12.27-3\`（14 件 `mid`/`far`），7/7 原车 `gltf-validator` 零错零警零提示；报告 `docs/dispatch/reports/p4-fleet-batch-3-d2.md` §8–§14
  - 要点：全涂装标准轨（`audit.steel: false`、`gauge: 1.435`、优雅红/优雅黄/金带）、空心 `戸袋窓` 内藏单开门全扫掠净空、双层车橄榄金新月弧与镂空顶罩 2F 照明、Premium Car 45° 金菱格单开门与 2+1 座席、无京阪社章/鸠标/Premium Car 徽标
  - 代表审片图（4 张）：
    - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000\plates\01-front.png`
    - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000\plates\40-dd-side.png`
    - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000\plates\43-dd-2f.png`
    - `E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000\plates\51-prem-door.png`

## 请求

无。

## 下一步

1. 3 路独立车模会话持续并行推进：D1 #2（Y500）、D2 #3（阪神 1000）、D3 #2（大阪地铁 400）；每款复核通过后立即合入本线、写入「待汇合」推送并放行同路下一款。
2. 其余车系队列（共 16 款，已完工 **4/16**：2 款已汇合总线 + 2 款 E353/京阪 8000 待汇合；施工中 3 款；待开 9 款）：
   - **D1**：~~323~~ → Y500（施工中）→ 315 → 东京地铁 17000 → 18000 → 东急 2020
   - **D2**：~~阪急 2300 + 9300 PRiVACE~~ → ~~京阪 8000~~（待汇合）→ 阪神 1000（施工中，双涂装默认朱红）→ 281 → 名铁 2000
   - **D3**：~~E353~~（待汇合）→ 大阪地铁 400（施工中）→ 丸之内 2000 → 733-3000 → 函馆 9600
