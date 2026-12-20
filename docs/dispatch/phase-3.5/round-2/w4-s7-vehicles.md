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

## 第一段验收与第二段开工（总控 2026-12-12）

第一段检查点 `c885925` 收到：特征表、专用样式和三语文案已删，快速辨认对照表只在 223、225 系显示，只迁移了获批的断言；check、test、build 和四配置 E2E 153/153 首跑全过，两张实拍已核看。第一段随整单一起合入，现在不单独合。
报告写明窗口可见的模型标识是 GPT-6，未能确认 Astra。第二段是 3D 精模，派单指定 GPT-6.3 Astra：Morii 在窗口的模型选择处确认是 Astra 后，再贴下面的续做词。

### 原窗口续做启动词（第二段）
```text
P3.5-W4-S7 第一段检查点 c885925 已收，第二段开工，要求见集成树 docs/dispatch/phase-3.5/round-2/w4-s7-vehicles.md 的「Blender 已就绪」「第二段要求」两节和 docs/mvp-revision-data/round-2/vehicle-models.md。
1. 用 E:\Program Files\Blender Foundation\Blender 5.3\blender.exe（不在 PATH，用完整路径）的 bpy 脚本先做京阪 8000 系试点：导出 Draco 压缩的 glb，按需加载，加载失败时回退到现有程序化模型。
2. 缺官方值的尺寸用二手来源并在数据里标「近似」；照片只作参考，不入库、不描线。
3. Meshopt 用 5.3.1 复核后再决定是否采用，结论写进报告。
4. 新增依赖、改契约或写区外的文件先停下报总控。试点做完先停在检查点，与现有程序化模型并排实拍（深浅、1440×900 与 390×844）、写明 glb 体积和加载耗时后回交，等总控和 Morii 看过再做其余主力车型。
署名照常每笔只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，报告的 Model Used 写实际看到的模型标识。
```

## 试点通过，扩到全部主力车型（Morii 2026-12-13）

京阪 8000 系试点检查点 `9163978`：精模 25,124 面，Draco 压缩后 161,684 字节（约 158 KB），冷加载 87–166 ms，带按需加载、解码失败回退和无 WebGL 时的静态回退。四配置 E2E 153/153，对比实拍 4 张已核看。Morii 看过对比图后回复“通过，扩到全部”。
续做要求：
- 现有数据里的主力车型全部按试点的做法做 Blender 精模：脚本、Draco 压缩的 glb、按需加载、两种回退。尺寸有官方值用官方值，没有的标“近似”；照片只作参考。
- 单个 glb 不超过 400 KB；全部车型的 glb 合计超过 6 MiB 时先停下报总控。
- 补上试点没加的专项 E2E `apps/web/tests/e2e/p35v2-vehicles.spec.ts`（Chromium），覆盖按需加载、回退和切车保护。用单独的写文件操作，不和其他命令拼在一起。
- 验收：根目录 check、test、build 退出 0，四配置全量 E2E 一次；每个车型深浅两种主题各拍一张，1440×900 与 390×844 各抽两款，逐张看过；报告列出每款的面数、glb 体积和尺寸来源。

### 原窗口续做启动词（扩到全部车型）
```text
P3.5-W4-S7 京阪 8000 系试点 9163978 已通过（Morii：“通过，扩到全部”），见集成树 docs/dispatch/phase-3.5/round-2/w4-s7-vehicles.md 末节「试点通过，扩到全部主力车型」。
1. 现有数据中的全部主力车型按试点同一管线做 Blender 精模（E:\Program Files\Blender Foundation\Blender 5.3\blender.exe 的 bpy 脚本 → Draco glb → 按需加载，保留解码失败回退与无 WebGL 静态回退）；官方尺寸优先，二手尺寸标「近似」，照片只作参考不入库。
2. 单个 glb ≤ 400 KB；全部 glb 合计超过 6 MiB 先停下报总控。
3. 补新建 apps/web/tests/e2e/p35v2-vehicles.spec.ts（Chromium），覆盖按需加载、回退、切车保护；用单独的写文件操作创建，不要与其他命令组合。
4. 验收：根目录 pnpm check、pnpm test、pnpm build 退出 0，四配置全量 E2E 一次；每款深浅各拍一张、1440×900 与 390×844 各抽两款，逐张核看；报告列出每款面数、glb 体积和尺寸来源。新增依赖、改契约或写区外文件先请示。首跑与复跑分开记录。
署名照常每笔只加 Co-authored-by: Codex <267193182+codex@users.noreply.github.com>，报告 Model Used 写实际看到的模型标识。完成后提交报告，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 验收：合入（总控 2026-12-13）

回交 `0a9595c` READY_FOR_MERGE（Codex 窗口，模型由 Morii 确认；7 笔提交只署 Codex）。六款主力车型 Draco GLB 合计 798,516 B（单款最大 161,684 B），都在单款 400 KB、合计 6 MiB 的上限内；三款 JR 西日本车型尺寸标「近似（二手）」。核对：20 个文件都在写区和两次批复内，`packages/rolling-stock/package.json` 只在 `files` 里加了 `assets/models`，没有新依赖、没有改契约。与集成线（含 W4-S5 第二段）无冲突，合入为 `b229406`。合并后根目录 install、check、test（Web 288 条，rolling-stock 20 条）、build 退出 0；`vite build` 后四配置全量 E2E 首跑 177 过、2 跳过（18.7 分钟）。未测：移动真机与逐车冷加载计时，转 W5。
