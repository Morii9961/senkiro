# P3.5-W4-S7 · 去掉特征表；Blender 精模

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W4-S7 | 第二轮第 8 条 | Codex GPT-6.3 Astra | `E:\Workteree\SENKIRO\p35v2-vehicles` / `feat/p35v2-vehicles` |

**来由**　Morii 认为列车模型太粗糙，问要不要引入 Blender；车型详情里的“外观判别特征表”没什么意义。

**分段**　第一段（删特征表）立即开工；第二段（Blender 精模）等 W3-S4 调研与裁定 D3。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- 模型由 `packages/rolling-stock/src/builders/` 在运行时用 three.js 几何体生成。
- 车型详情的“外观判别特征表”在 `apps/web/src/features/vehicles/`（文案在 `vehicles-messages.ts`），下面还有“223 系 vs 225 系快速辨认要点”。
- 本机没有 Blender。

**要做的事**
**第一段（立即开工）**
1. 删掉车型详情里的“外观判别特征表”整节（相关数据可保留）。“快速辨认要点”对照表保留。
2. 做完第一段停在检查点回报，等 W3-S4 调研与裁定 D3。

**第二段（等 W3-S4 与 D3）**
3. Blender 由总控另开的 Claude Haiku 5.5 小会话预先安装（Morii 2026-12-12 批准）。第二段开工时先运行 `blender --version` 核对；若未装好，本单可自行用 `winget install BlenderFoundation.Blender` 安装当前 LTS。报告记下版本和安装路径；仓库与平时构建不依赖 Blender。然后按裁定的管线，用 Blender 脚本先给一系（试点车型在续做词里定）建模并导出压缩后的 glb，按需加载；与现有程序化模型并排对比，回报总控和 Morii 看效果。
4. 试点通过后再做其余主力车型。没有 WebGL 时的回退保留。

**ownedPaths**
- `packages/rolling-stock/**`、`apps/web/src/features/vehicles/**`
- 第二段：模型源脚本与 glb 资产目录（路径在续做词里定）
- 新建 `p35v2-vehicles.spec.ts`
- 报告：`docs/dispatch/reports/p35v2-vehicles.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 第一段：单测与实拍确认特征表已去掉、其余内容不变。
- 第二段：模型体积与面数在预算内，按需加载；试点车型改前改后对比图，深浅各一张。
- 根目录 `pnpm check`、`pnpm test`、`pnpm build` 退出 0；全量 E2E 四配置一次。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W4-S7「去掉特征表；Blender 精模」，执行模型 Codex GPT-6.3 Astra。在 E:\Workteree\SENKIRO\p35v2-vehicles 打开独立窗口，分支 feat/p35v2-vehicles。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-vehicles" feat/p35v2-vehicles 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w4-s7-vehicles.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-vehicles.md，标题及回执标注 P3.5-W4-S7，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 单测写区补充（总控 2026-12-12）

派单原写区漏列了 `apps/web/tests/` 下的单测，补上：本单可改 `apps/web/tests/` 中的 `journey-vehicles/vehicles-catalog.test.tsx`、`mvpr-vehicles/**`。迁移测试时原有行为断言不删，改不了的先报总控。其他单测文件归别的单，需要改先请示。

## 单测批复（总控 2026-12-12）

执行者停在开工检查点（提交 `4cb2989`，只含报告），请示 `apps/web/tests/mvpr-vehicles/vehicles-mvpr.test.tsx` 第 93、147–149 行：它们要求六个车系都有 6 行特征，与删除特征表冲突。这个文件已在本单的“单测写区补充”里，直接批：
1. 把要求六系各有 6 行特征的断言改为“车型详情里没有外观判别特征表”，这是本单的需求本身，不算放宽。
2. 第 151–155 行 223 与 225 的快速辨认对照断言保留；对照表从特征表里独立出来，只在 223、225 上显示。
3. 同文件其他断言不动。

回执说实际模型标识为 GPT-6，无法确认 Astra 子版本：署名照常用 Codex 那一行，报告的 Model Used 写实际看到的标识。

### 原窗口续做启动词（单测批复）

```text
P3.5-W4-S7 单测请示已批，见集成树 docs/dispatch/phase-3.5/round-2/w4-s7-vehicles.md 末节「单测批复」。apps/web/tests/mvpr-vehicles/** 已划入本单写区：把 vehicles-mvpr.test.tsx 第 93、147–149 行要求六系各有 6 行特征的断言改为“车型详情里没有外观判别特征表”；第 151–155 行 223 与 225 快速辨认对照的断言保留，对照表独立出来只在 223、225 上显示；其他断言不动。
继续第一段：删掉特征表整节、独立保留对照表，跑单测、根目录 pnpm check / test / build、四配置全量 E2E，PowerShell 实拍车型详情深浅各一张并逐张看过。做完第一段提交并回报，停在检查点，等总控按 W3-S4 调研发第二段续做词（Blender 由另一个会话安装，第二段开工时先 blender --version 核对）。
署名照常每笔只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，报告 Model Used 写你实际看到的模型标识。合并和推送由总控负责。
```

## Blender 已就绪（总控 2026-12-12）

Morii 手动安装了 Blender 5.3.1（非 LTS，比原定 4.5 LTS 新），总控接受。路径 `E:\Program Files\Blender Foundation\Blender 5.3\blender.exe`，不在 PATH 里，脚本里用完整路径调用。已核对 `--version` 与 `--background --python-expr` 下的 `bpy` 都能用（退出码 0）。

## 第二段要求（总控 2026-12-12，据 W3-S4 调研与裁定）

W3-S4 已合入（`docs/mvp-revision-data/round-2/vehicle-models.md`）。第二段：用本机 Blender 5.3.1 的 bpy 脚本先做京阪 8000 系试点，导出 Draco 压缩的 glb，按需加载，与现有程序化模型并排对比回报；缺官方值的尺寸用二手来源并标“近似”；照片只作参考。Meshopt 用 5.3.1 复核后再决定是否采用。试点通过后再做其余主力车型。
