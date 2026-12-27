# 派单书 · P4-S5-D 十六款车系批产（D1 / D2 / D3 三路并行）

> **2026-12-26 18:25 再修订**：`jr-east-e233-3000` 转给 Claude 线的 [P4-S5-H](s5-h-e233-3000.md)，D1 不再做，下文其余不变。

> **2026-12-26 修订**：本单归 Gemini 主控，见[三主控并行规则](lanes/README.md)。E5/H5、近铁 80000、小田急 70000 移交 Codex（[派单书](s5-e-codex-heavy.md)），因此由 20 款减为 17 款；近铁 80000 的席位数据订正改由 [P4-S5-G](s5-g-seat-layouts.md) 做，D2 不再做。内存规则改为用到 95% 为止，见并行规则 §5，下文的旧数字作废。施工分支从 `integration/phase-4-gemini` 切出，由 Gemini 主控复核后合入本线。

本单拆成三路，各写各的目录，互不冲突：

| 子单号 | 负责车系（含目录） | 模型 | 报告 |
|---|---|---|---|
| **P4-S5-D1**（Tier 1 都市主力 · 7 款） | `jr-west-323` (`323/`)、`yokohama-y500` (`y500/`)、`jr-east-e233-3000` (`e233-3000/`)、`jr-central-315` (`315/`)、`tokyo-metro-17000` (`metro-17000/`)、`tokyo-metro-18000` (`metro-18000/`)、`tokyu-2020` (`tokyu-2020/`) | Gemini 4 Neon · High | `docs/dispatch/reports/p4-fleet-batch-3-d1.md` |
| **P4-S5-D2**（Tier 2 关西与中京 · 5 款 + PRiVACE） | `hankyu-2300` (`hankyu-2300/`；另在 `hankyu-9300/` 补 PRiVACE 4 号车 `2359`)、`keihan-8000` (`keihan-8000/`)、`hanshin-1000` (`hanshin-1000/`，双涂装默认朱红 Re Vermilion)、`jr-west-281` (`jr-west-281/`)、`meitetsu-2000` (`meitetsu-2000/`)；只改数据：`packages/rolling-stock/src/seat-layout/data/kintetsu-80000.ts` 补 `サ80300` 41 席 | Gemini 4 Neon · High | `docs/dispatch/reports/p4-fleet-batch-3-d2.md` |
| **P4-S5-D3**（特急/地铁/北海道 · 5 款） | `jr-east-e353` (`e353/`)、`osaka-metro-400` (`osaka-metro-400/`)、`tokyo-metro-2000` (`metro-2000/`)、`jr-hokkaido-733-3000` (`733-3000/`)、`hakodate-9600` (`hakodate-9600/`) | Gemini 4 Neon · High | `docs/dispatch/reports/p4-fleet-batch-3-d3.md` |

---

## 1. 必读依据（开工前通读）

- `docs/dispatch/phase-4/README.md` §3、§4、§7.1、§7.5
- `packages/rail-3d-assets/blender-src/p4-fleet/common/README.md`
- **全量实拍与参数依据（全部已核验 HTTP 200）**：
  - `docs/dispatch/phase-4/research/fleet-east.md`
  - `docs/dispatch/phase-4/research/fleet-west.md`
  - **`docs/dispatch/phase-4/research/fleet-d-gaps.md`**（P4-W0-R7 刚合入的 133 条实拍/官方 PDF 缺口补齐！）
- `docs/3d-research/jp-led-signage-reference.md` §0、§7

---

## 2. 共同铁律

1. **严格复用 `p4-fleet/common/`，禁止并行修改 `common/` 既有文件**：各子单只在各自车型目录 `<series>/` 内编写 `spec.json` / `parts.py` / `art.ps1` / `displays.json` / `shots.json`，**绝对不要改 `common/*.py` 既有函数**（确有新能力需写各自目录内模块），确保 D1/D2/D3 彼此 100% 零冲突！
2. **清单分文件或末尾追加**：为防止 `src/manifests/p4-fleet.ts` 冲突，各子单在 `packages/rail-3d-assets/src/manifests/` 下新建独立子清单文件（`p4-fleet-d1.ts` / `p4-fleet-d2.ts` / `p4-fleet-d3.ts`），并在 `p4-fleet.ts` 汇总导入（合并时主控一键合并导出行）。
3. **写实质感标准（README §7.1）**：
   - 不锈钢车（`323`、`y500`、`e233-3000`、`315`、`metro-17000/18000`、`tokyu-2020`、`hanshin-1000` 不锈钢体、`733-3000`）：2048² 拉丝 + 喷砂不锈钢，**不加清漆**。
   - 涂装/金属漆车（`hankyu-2300`、`keihan-8000`、`jr-west-281`、`meitetsu-2000`、`e353`、`osaka-metro-400`、`metro-2000`、`hakodate-9600`）：导出 `KHR_materials_clearcoat`（`0.85–1.0`，`clearcoatRoughness 0.05–0.10`）。
   - **严禁商业商标、社章、JR 标、列车徽标**；禁止抄袭 `e235-000` 旧灯组；查不到的驾驶室（`jr-west-281`、`733-3000`、`hakodate-9600`）按 `fleet-d-gaps.md` **不做驾驶室**并在报告诚实注明！
   - 阪神 1000 系做橙色与朱红（Re Vermilion）双涂装可切，**默认朱红**。
   - 近铁 80000 系（D2，只改席位数据，不建模）修复 `packages/rolling-stock/src/seat-layout/data/kintetsu-80000.ts` 补齐 `サ80300`（41 席）并跑通 `@senkiro/rolling-stock test`。
4. **仓外封包与渲染锁**：
   - GLB 全部导出（Draco L8/Q16）至 `E:\Workteree\SENKIRO-packs\p4-fleet\<series>\2026.12.26-1\` + `pack-index.json`，**绝不将 `.glb` 提交进 Git**。
   - 每次调用 Blender 渲染前必须获取目录锁 `New-Item -ItemType Directory E:\Workteree\.blender-render.lock`（被占用则轮询等待，切勿删别人的锁！），并核验 `FreeVirtualMemory >= 6.5 GB`，每款渲完立即释放锁！
   - 审片图（40 samples）输出至 `E:\Workteree\SENKIRO-evidence\2026-12-26\p4-fleet-<series>\` 并逐张目视自检。
5. **验收与提交**：
   - 每完成 1–2 款车即原子提交一次，每笔提交仅含唯一署名行：
     `Co-authored-by: gemini-code-assist[bot] <176961590+gemini-code-assist[bot]@users.noreply.github.com>`
   - 全套通过 `audit.py`、`gltf-validator`（0 错 0 警）、`$env:SENKIRO_PACKS_DIR='E:\Workteree\SENKIRO-packs'; pnpm --filter @senkiro/rail-3d-assets test -- --maxWorkers=2`、`pnpm check`、`pnpm build`；写完对应交接报告（`Status: READY_FOR_MERGE`，附每款代表图路径与编组映射表），**绝不自合并或推送**！
