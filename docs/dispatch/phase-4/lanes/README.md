# Phase 4 · 三主控并行规则

2026-12-26 起，Claude、Gemini、Codex 三个主控同时推进 Phase 4。本文定分工、写区、分支与汇合办法；[Phase 4 README](../README.md) §3、§4、§7 的共同规则照旧有效，与本文冲突时以本文为准。

## 1. 分工

| 主控 | 负责 | 单号 | 集成分支与工作树 |
|---|---|---|---|
| **Claude**（P4-Coord，总汇合） | 六城实景接线、225 系与 E259、网页端、修补、神户与函馆城市包、总集成线、看板与指令盘、Phase 4 收官 | `P4-FIX1`、`P4-S6-B`、`P4-S5-C3`、`P4-S6-H`、`P4-EXIT` | `integration/phase-4`<br>`E:\SENKIRO\worktrees\integration-phase-4` |
| **Gemini**（P4-GM-Coord） | 17 款车批产，近铁 80000 的席位数据订正 | `P4-S5-D1`、`P4-S5-D2`、`P4-S5-D3` | `integration/phase-4-gemini`<br>`E:\SENKIRO\worktrees\integration-phase-4-gemini` |
| **Codex**（P4-CX-Coord，GPT-6.3 Astra，2026-12-26 至 12-27） | 自由曲面车头、全景车头与走行装置 | `P4-S5-C2`、`P4-S5-E1`、`P4-S5-E2`、`P4-S5-E3` | `integration/phase-4-codex`<br>`E:\SENKIRO\worktrees\integration-phase-4-codex` |

车系归属，一款车只属于一条线：

| 线 | 车系 |
|---|---|
| Claude | 225 系 100 番台、E259 |
| Gemini D1 | 323、Y500、E233-3000、315、东京地铁 17000、18000、东急 2020 |
| Gemini D2 | 阪急 2300（含 9300 的 PRiVACE 车 2359）、京阪 8000、阪神 1000、281、名铁 2000 |
| Gemini D3 | E353、大阪地铁 400、丸之内 2000、733-3000、函馆 9600 |
| Codex | N700S、E5/H5、近铁 80000、小田急 70000；另做 E235-1000 的转向架与车底设备 |

## 2. 每个主控都全权自托管

1. 自己写或补派单书，自己开施工会话，每单一个独立会话和一棵独立工作树。
2. 施工会话完工后，由它主动向**自己的**主控汇报，不等人来问，也不经 Morii 转贴。
3. 主控收到汇报就复核；合格即 `--no-ff` 合入**自己的**集成分支并推送，不合格发回原会话。
4. 前置、额度和内存都满足时，立刻放行下一单，不逐单请示。
5. 主控不写业务代码，只写文档、处理机械冲突、管理工作树、跑验证。
6. 只有四类事请示 Morii：外观终审、重大契约决定、要花钱或要账号的事、额度将尽。

## 3. 分支与汇合

- 三条集成分支从 `integration/phase-4` 的同一提交切出。Gemini 与 Codex **不合入、不推送** `integration/phase-4`，任何人不碰 `main` 和 `integration/phase-3.5*`。
- 施工分支从本线的集成分支切出：Gemini 用 `gm/p4-<短名>`，Codex 用 `cx/p4-<短名>`；工作树一律建在 `E:\Workteree\SENKIRO\`，建好就 `git worktree lock`。**不要**让应用把工作树自动建到 C 盘，C 盘空间不够。
- 开新单前，先把 `origin/integration/phase-4` 用 `--no-ff` 合进本线，拿到别人已汇合的成果。
- 一批做完，主控在本线的 `STATUS.md` 写「待汇合」并推送。Claude 主控复核后合进 `integration/phase-4`，再在同一文件对应的 `INBOX.md` 回话。
- 纯合并提交不带署名。每笔实做提交只带一行实际执行者的署名，见[交接总规程](../../HANDOFF_PROTOCOL.md) §2 第 5 条。

## 4. 写区

| 路径 | 谁能改 |
|---|---|
| `packages/world-3d-*`、`packages/city-3d-*`、`packages/station-3d`、`packages/data-*`、`packages/contracts`、`apps/**` | 只有 Claude |
| `packages/rail-3d-assets/blender-src/p4-fleet/<车系>/**` | 拥有该车系的那条线；`hankyu-9300/` 归 D2，`e235-1000/` 归 Codex |
| `…/p4-fleet/common/` **已有文件** | 冻结。只有 Codex 的 `P4-S5-E3` 能改 `underframe.py`，且只能加默认关闭的参数 |
| `…/p4-fleet/common/` **新文件** | 都可以加；取名前先看另两条线有没有同名文件 |
| `packages/rail-3d-assets/src/manifests/p4-fleet.ts` | Claude。另两条线各写自己的清单文件（Gemini 用 `p4-fleet-d1.ts`、`-d2.ts`、`-d3.ts`，Codex 用 `p4-fleet-cx.ts`），在 `p4-fleet.ts` 里只加导入与展开各一行；Codex 另可改 `jr-east-e235-1000` 一段 |
| `packages/rail-3d-assets/tests/p4-fleet-{spec,glb}.test.ts` | 只有 `P4-S5-C3`。别的单要加检查，新建 `p4-fleet-<车系>.test.ts` |
| `packages/rolling-stock/src/seat-layout/data/kintetsu-80000.ts` 及其测试 | Gemini D2 |
| `docs/dispatch/phase-4/lanes/<本线>/STATUS.md`、本线各单的报告与派单书 | 本线主控与施工会话 |
| Phase 4 的 `README.md`、`board.json`、`BOARD.md`、`lanes/README.md`、`lanes/*/INBOX.md`、指令盘 | 只有 Claude |
| `pnpm-lock.yaml`、根目录配置、`v3-*`、`docs/dispatch/phase-3.5/**` | 谁都不改；确有需要写进 `STATUS.md` 的「请求」 |

`p4-fleet/` 下的每个车系目录，提交时必须带完整的 `spec.json`，否则遍历目录的测试会失败。

## 5. 共用一台机器

1. **显卡只有一块**。Cycles 渲染前取 `E:\Workteree\.blender-render.lock`（目录锁），写 `owner.txt`：线名、单号、开始时间。一次占锁不超过 15 分钟，渲完就删。不改别人的锁；锁还在而连续 10 分钟没有 `blender` 进程的，可以接管并在报告里记一笔。
2. **内存**。提交上限 36.7 GB，三个桌面应用都开着时余量只有约 10 GB。每条线同时最多 1 个 Blender 进程、2 至 3 个施工会话。启动前查 `(Get-CimInstance Win32_OperatingSystem).FreeVirtualMemory/1MB`：Blender 要 7 以上，全量测试要 8 以上，不够就先做别的。
3. **全量测试**先取 `E:\Workteree\.full-test.lock`，跑完就删。
4. **不占 C 盘**。临时渲染、贴图和下载放 `E:\Workteree\SENKIRO-evidence\<日期>\<单号>\`，GLB 放 `E:\Workteree\SENKIRO-packs\`，都不进 Git。
5. 只停自己启动的程序。不删别人的文件、分支、工作树或会话，不用裸 `git stash`。
6. Morii 说「安静点」时，立刻停掉渲染、编译和全量测试，只做资料与文档。

## 6. 验收底线

一单要合入本线，这些都要实跑，报告写真实退出码：

- `pnpm check`、`pnpm build`。
- 设好 `SENKIRO_PACKS_DIR=E:\Workteree\SENKIRO-packs`，在 `packages/rail-3d-assets` 里直接跑 `npx vitest run`。经 `turbo` 或根目录 `pnpm test` 跑时读不到这个变量，GLB 用例会全部**跳过**，不能算通过。
- 改到 `apps/web`、`station-3d` 或 `world-3d-*` 的，跑 Chromium **全部** e2e，不能只跑相关的几条。
- 车模：`audit.py`、`gltf-validator` 0 错 0 警；四角度审片图对照实拍逐条写「实拍 / 模型 / 结论」。
- 没跑的写「未运行」，看不出来的写「未核实」，不写「全绿」。

## 7. 汇报格式

每条线只维护一份 `lanes/<本线>/STATUS.md`，每次合入、受阻或额度将尽时更新并推送：

```md
# <线名> 状态 · <YYYY-MM-DD HH:mm>
本线 HEAD：<sha>；已并入 integration/phase-4：<sha>
| 单号 | 状态 | 会话 | 分支 HEAD | 合入本线 | 检查结果 | 未核实 |
## 待汇合
<本批合并提交、要点、代表图路径（每款最多 4 张）>
## 请求
<契约、共用文件、需要 Morii 决定的事>
## 下一步
```
