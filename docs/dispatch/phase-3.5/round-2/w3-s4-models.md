# P3.5-W3-S4 · Blender 建模管线与参考资料调研

| 正式单号 | 对应反馈 | 执行模型 | 工作树 / 分支 |
|---|---|---|---|
| P3.5-W3-S4 | 第二轮第 8 条 | Claude Haiku 5.5 | `E:\Workteree\SENKIRO\p35v2-model-research` / `feat/p35v2-model-research` |

**来由**　Morii 认为列车模型太粗，问要不要引入 Blender。现在的模型是代码里用几何体拼出来的。本单查清用 Blender 脚本化建模、导出到网页的整条管线和参考资料来源，供 W4-S7 第二段试点，并给出 D3 的推荐。本机目前没有安装 Blender。

**现状（总控 2026-12-12 实读，集成线 `a43f756`，即 `main@a489c20` 的代码）**
- 模型由 `packages/rolling-stock/src/builders/`（`primitives.ts`、`faces.ts`）在运行时用 three.js 几何体生成，`glb-cache.ts` 负责缓存与检查 glb。主力六系为 JR 西日本 223、225、281，京阪 8000，近铁 80000，新干线 N700S。
- 车型详情有实拍图（Commons，CC 许可）和官方规格来源登记。

**要做的事**
1. Blender 的当前 LTS 版本、Windows 安装方式（含 winget）、命令行无界面运行与 Python（bpy）脚本建模的做法；用脚本从尺寸参数生成车体、车窗、车头曲面能做到什么精度。
2. glTF 导出设置、网格压缩（meshopt、Draco）与 three.js 的加载支持，每个模型合理的体积和面数预算，以及按需加载的做法。
3. 参考资料：各车型官方尺寸与图纸来源、Commons 等可用照片的授权；明确哪些只能参考、不能入库。
4. 备选：现成的 CC 授权模型能否使用（授权、质量、署名）。
5. 第一节写明对 D3 的推荐、试点选哪一系，以及第二段的分步计划。

**ownedPaths**
- 调研产出：`docs/mvp-revision-data/round-2/vehicle-models.md`（可附同名 `.json` 数据表）
- 报告：`docs/dispatch/reports/p35v2-model-research.md`

写区外的文件一律先停下请示。现状和派单不符时先报总控。

**验收**
- 每条事实附来源链接、页码或定位、访问日期；没有找到的写明“未找到”和找过的地方，不用推测补空。
- 报告第一节给出总控需要裁定的问题和推荐做法，每个推荐写明理由和风险。
- 只写文档，不改任何代码；`pnpm check` 退出 0 即可，不需要跑测试和 E2E。

## 独立窗口启动词（总控定稿）

```text
你负责 SENKIRO Phase 3.5 第二轮修订单 P3.5-W3-S4「Blender 建模管线与参考资料调研」，执行模型 Claude Haiku 5.5。在 E:\Workteree\SENKIRO\p35v2-model-research 打开独立窗口，分支 feat/p35v2-model-research。请用简体中文。先核对路径、分支、HEAD 与干净状态，记录开工基线，再 pnpm install --frozen-lockfile。若目录不存在，执行 git -C "E:\SENKIRO\worktrees\integration-phase-3.5" worktree add "E:\Workteree\SENKIRO\p35v2-model-research" feat/p35v2-model-research 自行挂出。不要在 E:\SENKIRO（main 检出，含 Morii 的未跟踪文件）里写入。集成目标为 integration/phase-3.5。
先读集成树 E:\SENKIRO\worktrees\integration-phase-3.5 下 docs/dispatch/phase-3.5/round-2/w3-s4-models.md 全文、同目录 README.md、docs/dispatch/mvp-revision/original-round-2.md（Morii 原话）与 docs/dispatch/HANDOFF_PROTOCOL.md。
按派单「要做的事」推进，只改 ownedPaths 内的文件；写区外改动、现状与派单不符、需要新增依赖或改契约时，先停下报总控。验收按派单逐条做，命令首跑与复跑分开记录，不放宽超时和断言；涉及界面的改动要在 PowerShell 里实拍并打开每张核看。
署名：每笔提交正文后空一行，只加 Co-Authored-By: Claude Haiku 5.5 <noreply@anthropic.com>，不加其他执行者的行；若实际执行模型与派单不同，按实际执行者署名并在报告写明。提交后用 git log -1 --format=%(trailers) 核对。
五小时额度近 95% 时停在干净提交点并写 PAUSED_QUOTA。完成后提交 docs/dispatch/reports/p35v2-model-research.md，标题及回执标注 P3.5-W3-S4，回交 READY_FOR_MERGE、完整 HEAD、命令及退出码、已测与未测。合并和推送由总控负责。
```

## 验收与裁定（总控 2026-12-12）

候选头 `0e7e4e7`，只署 Haiku，只改三份文档，合入集成线。用 bpy 5.0.0 做了最小建模与 GLB、Draco 导出试验。裁定：
1. Q1：不另装 5.2 LTS，用 Morii 已装的 Blender 5.3.1（`E:\Program Files\Blender Foundation\Blender 5.3\blender.exe`）。
2. Q2：第一版用 Draco；Meshopt 待 W4-S7 用本机 5.3.1 复核后再定。
3. Q3：试点车型京阪 8000 系（有官方尺寸）。
4. Q4：照片只作参考，不入库、不描线。
5. Q5：缺官方值的尺寸先用二手来源，在模型元数据和报告里标“近似（二手来源）”，不阻塞；Morii 有官方数据册时再补。
