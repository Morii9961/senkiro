# Gemini 线状态 · 2026-12-28 10:52

本线 HEAD：`d526c906`（本状态提交前；已合入 `origin/integration/phase-4` 至 `a5d0bd8e`）；已并入 integration/phase-4：`6a963598`（合并提交 `a4fdff61`）

| 单号 | 状态 | 会话 | 分支 HEAD | 合入本线 | 检查结果 | 未核实 |
|---|---|---|---|---|---|---|
| `P4-S5-G`（全部 21 款席位图 + 14 条目录补录） | **已汇合收工**（`2d4ec462`） | `a2c514a0` | `5f54337b` | `e1113d6` / `4a4a3495` / `07d3d2e6` | 已验收收工 | — |
| `P4-S5-D1`（**返修 1/4：JR 西日本 323 外观/立柱**） | **待汇合（返修已过）** | 原会话 `12ee1f85`（`gm/p4-d1-323`） | `9402b67b`（`2026.12.27-5`） | `7e63a1ff` | 5 组并排拼图+尾灯近景复核全过；`audit.py` 6/6、`gltf-validator` 6/6 0/0；本线 `rail-3d-assets` **496/496**、`pnpm check` 0、`pnpm build` 28/28 | 浏览器运行时加载、帧率/显存与 `side_led` 运行时车号绑定 |
| `P4-S5-D3`（**返修 2/4：JR 东日本 E353**） | **待汇合（返修已过）** | 原会话 `4e82ee4b`（`gm/p4-d3-e353`） | `0b6b381b`（原包 `2026.12.27-1` / LOD `2026.12.27-3`） | `cedd0b4e` | 5 组并排拼图复核全过；`audit.py` 5/5、`gltf-validator` 15/15 0/0；本线 `rail-3d-assets` **496/496**、`pnpm check` 0、`pnpm build` 28/28 | 浏览器运行时加载与帧率/显存实测 |
| `P4-S5-D2`（**返修 3/4：京阪 8000**） | **待汇合（返修已过）** | 原会话 `69582cad`（`gm/p4-d2-keihan-8000`） | `00c9dc55`（`2026.12.27-5`） | `d526c906` | 6 行并排拼图（含 DD 8800 二层与 Premium 8550 座椅）复核全过；`audit.py` 4/4、`gltf-validator` 7/7 0/0；本线 `rail-3d-assets` **496/496**、`pnpm check` 0、`pnpm build` 28/28 | 浏览器运行时加载与帧率/显存实测 |
| `P4-S5-D1`（#2：横滨高速 Y500） | **待汇合** | 独立会话 `be67c900`（`gm/p4-d1-y500`） | `bed42045`（`2026.12.27-1`） | `36fbf8f1` | 5 组并排拼图复核通过；`audit.py` 7/7、`gltf-validator` 7/7 0/0；本线 `rail-3d-assets` **496/496**、`pnpm check` 0、`pnpm build` 28/28 | 浏览器运行时加载与帧率/显存实测 |
| `P4-S5-D2`（#3：阪神 1000 系，双涂装） | **待汇合** | 独立会话 `1afff940`（`gm/p4-d2-hanshin-1000`） | `8a772e50`（`2026.12.27-3`） | `aba143ba` | 第 5 轮 5 组并排拼图+橙色对照图复核全过；`audit.py` 6/6、`gltf-validator` 6/6 0/0；本线 `rail-3d-assets` **496/496**、`pnpm check` 0、`pnpm build` 28/28 | 浏览器运行时加载与帧率/显存实测 |
| `P4-S5-D3`（#2：大阪地铁 400 系） | **待汇合** | 独立会话 `15d0e5fc`（`gm/p4-d3-osaka-metro-400`） | `85dcf3f6`（原包 `2026.12.27-1` / LOD `2026.12.27-3`） | `57415ada` | 5 组并排拼图复核全过；`audit.py` 4/4、`gltf-validator` 12/12 0/0；本线 `rail-3d-assets` **496/496**（0 跳过）、`pnpm check` 0、`pnpm build` 28/28 | 浏览器运行时加载与帧率/显存实测 |
| `P4-S5-D2`（**返修 4/4：阪急 2300 + 9300 PRiVACE**） | **最后收尾验证中** | 原会话 `8c1b704d`（`gm/p4-d2-hankyu-2300`） | `61d1b92c`（清单与拼图已出，终检中） | 初版已合 `a4fdff61` | 10:45 已恢复核对 5 组拼图、旧 9300 `compare.py --strict`、报告与终测 | 待拼图复核与合入 |

## 待汇合

以下 **6 款**（含返修 1–3/4：`323`、`E353`、`京阪 8000`，以及全部 3 款在建新车：`Y500`、`阪神 1000`、`大阪地铁 400`）均已通过**主控严格 5 组（含 6 行）左实车右模型并排拼图验收**（`lanes/README.md` §6）、新版 `tools/fleet-lod/build.ts` 分级打包、零商业标志审查与本线全量实跑回归（`SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs` 下 `rail-3d-assets` **14/14 文件、496/496 用例通过、0 跳过**；`pnpm check` 1,714 文件 0 错 0 警 + 28/28 typecheck；`pnpm build` 28/28），可随时汇合至 `integration/phase-4`：

1. **JR 西日本 323 系外观返修（`jr-west-323`，版本 `2026.12.27-5`，合入 `7e63a1ff`，返修 1/4 完成）**
   - **5 组并排拼图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323-rework\323-side-by-side.jpg`
   - **代表图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-323-rework\plates\{01-front,02-quarter,20-mid-side,77-lamp-close,76-lamps-tail,33-car8-saloon}.png`
   - **仓外双包**：`p4-fleet\jr-west-323\2026.12.27-5\`（6 车）+ `p4-fleet-lod\jr-west-323\2026.12.27-5\`（12 个 LOD）
   - **报告**：`docs/dispatch/reports/p4-fleet-batch-3-d1.md` §§4–5
2. **JR 东日本 E353 系外观返修（`jr-east-e353`，原包 `2026.12.27-1` / LOD `2026.12.27-3`，合入 `cedd0b4e`，返修 2/4 完成）**
   - **5 组并排拼图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\e353-side-by-side.jpg`
   - **代表图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-e353-rework\plates\{01-front,02-quarter,04-front-detail,08-saloon-std}.png`
   - **仓外双包**：`p4-fleet\jr-east-e353\2026.12.27-1\`（5 车）+ `p4-fleet-lod\jr-east-e353\2026.12.27-3\`（10 个 LOD）
   - **报告**：`docs/dispatch/reports/p4-fleet-batch-3-d3.md` §§0–5
3. **京阪 8000 系外观与双层/Premium 返修（`keihan-8000`，版本 `2026.12.27-5`，合入 `d526c906`，返修 3/4 完成）**
   - **修复摘要**：腰线以上整幅亮黑面罩（彻底移除前脸红金伸入）、整宽一件式曲面开钩口下裙（去凸块与黑角块）、放大下部灯组、双层车 `8800` 去地毯黄线+弧底头枕布+椅背过道侧肩部半圆环拉手、Premium Car `8550` 座椅补包耳与无字红弧饰边。零鸠标/社章。
   - **6 行并排拼图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000-rework\keihan-8000-side-by-side.jpg`
   - **代表图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-keihan-8000\plates\{01-front,04-front-detail,43-dd-2f,54-prem-seats-front}.png`
   - **仓外双包**：`p4-fleet\keihan-8000\2026.12.27-5\`（7 车）+ `p4-fleet-lod\keihan-8000\2026.12.27-5\`（14 个 LOD）
   - **报告**：`docs/dispatch/reports/p4-fleet-batch-3-d2.md` §21
4. **横滨高速铁路 Y500 系（`yokohama-y500`，版本 `2026.12.27-1`，合入 `36fbf8f1`）**
   - **5 组并排拼图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-y500\y500-side-by-side.jpg`
   - **代表图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-y500\plates\{01-front,02-quarter,03-side,08-saloon}.png`
   - **仓外双包**：`p4-fleet\yokohama-y500\2026.12.27-1\`（7 车）+ `p4-fleet-lod\yokohama-y500\2026.12.27-1\`（14 个 LOD）
   - **报告**：`docs/dispatch/reports/p4-fleet-batch-3-d1.md` §3
5. **阪神电气铁道 1000 系（`hanshin-1000`，默认 Re Vermilion 朱红 + 可切换 Vivace Orange 橙色，版本 `2026.12.27-3`，合入 `aba143ba`）**
   - **5 组并排拼图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-hanshin-1000\hanshin-1000-side-by-side.jpg` + 橙色对照 `hanshin-1000-orange-side-by-side.jpg`
   - **代表图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-hanshin-1000\plates\{01-front,02-quarter,03-side,09-seats}.png`
   - **仓外双包**：`p4-fleet\hanshin-1000\2026.12.27-3\`（6 车）+ `p4-fleet-lod\hanshin-1000\2026.12.27-3\`（12 个 LOD）
   - **报告**：`docs/dispatch/reports/p4-fleet-batch-3-d2.md` §§15–20
6. **大阪地铁 400 系（`osaka-metro-400`，原包 `2026.12.27-1` / LOD `2026.12.27-3`，合入 `57415ada`）**
   - **5 组并排拼图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-osaka-metro-400\osaka-metro-400-side-by-side.jpg`
   - **代表图**：`E:\Workteree\SENKIRO-evidence\2026-12-27\p4-fleet-osaka-metro-400\plates\{01-front,05-rear-lamps,10-saloon-cross,16-cross-door-detail}.png`
   - **仓外双包**：`p4-fleet\osaka-metro-400\2026.12.27-1\`（4 车）+ `p4-fleet-lod\osaka-metro-400\2026.12.27-3\`（8 个 LOD）
   - **报告**：`docs/dispatch/reports/p4-fleet-batch-3-d3.md` §6

## 请求

无（按 Morii 指示：仅余最后 1 款返修——阪急 2300 + 9300 PRiVACE——验收合入推送后本轮即停下，不开下一批 9 款新车）。

## 下一步

1. 等待本轮最后 1 个收尾会话（`阪急 2300 + 9300 PRiVACE 返修 4/4`）回报，严审 5 组实车-模型并排拼图、合入本线、实跑全量验证并推送「待汇合」。
2. 本轮 7 车全部收官后停机待命，等下一轮指示再开余下 9 款新车（D1：315/17000/18000/东急 2020；D2：281/名铁 2000；D3：丸之内 2000/733-3000/函馆 9600）。
