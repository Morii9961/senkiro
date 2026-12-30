# Phase 4 总控交接：Claude → Codex

写于 2026-12-28。Morii 决定把全权主控交给 Codex：Claude 的周额度只剩两成，要到 2027-01-02 13:00 才重置；Codex 的周额度 12 月 28 日早上刚重置。

启动时把 [COORD-START-PROMPT.md](COORD-START-PROMPT.md) 分隔线以下整段发给 Codex。本文是它要读的详细说明。

---

## 1. 接手时的样子

| 项 | 值 |
|---|---|
| 总线 | `integration/phase-4`，工作树 `E:\SENKIRO\worktrees\integration-phase-4` |
| 进度 | 54 单里合入 40 单，看 [board.json](board.json) 和 [BOARD.md](BOARD.md) |
| 三条线 | Gemini 与 Codex 的分支已全部并进总线；只有大阪全环还留在 `cx/p4-city-loops` |
| 远端 | `main`、`integration/phase-4`、`-gemini`、`-codex`、`lab/a`、`lab/b`、`lab/c`。`cx/*`、`gm/*`、`claude/*` 只在本机 |
| 本地 `lab/a` | 比远端多 42 笔，是 11 月的旧历史，内容已在 `main`，署名是改正前的双署名。**不要推送**，保持现状 |
| 往后做什么 | [ROADMAP.md](ROADMAP.md) |
| 遗留问题 | [README](README.md) §6，编号 1–56 |

**交接的分界点**：Codex 主控核对完现场，在 [lanes/codex/STATUS.md](lanes/codex/STATUS.md) 第一行写「已接任 · 日期时间」并推送。写之前，总线归 Claude；写之后，只有 Codex 主控能向 `integration/phase-4` 合并和推送，Claude 与 Gemini 的会话只交自己的分支。

## 2. 权限和红线

这些是 Morii 定的，换主控不变。

1. **主控不写业务代码**：只改 `docs/**` 和指令盘，处理机械冲突与锁文件，管理工作树、合并、推送、跑验证。业务代码交给施工线程。
2. **不动的地方**：`E:\SENKIRO`（`main` 所在，有两个没跟踪的文件，不要清）、`E:\SENKIRO\worktrees\integration-phase-3.5*`、`docs/dispatch/phase-3.5/**`、`v3-*` 车模与车站文件。`E:\Workteree\SENKIRO-evidence\` 只增不改。
3. **车模**：先找实车高清照片，1:1 复刻，不设体积上限，按需加载，入口首包不超过 200 KiB，不画商标。
4. **大文件不进 Git**：`.senk3d`、`.pmtiles`、GLB 放 `E:\Workteree\SENKIRO-packs\`。
5. **署名**：合并提交不带署名；每笔实做提交只带一行实际执行者的署名，合入前逐笔核对。Codex 用 `Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`。
6. **`main` 不合**，等 Morii 亲自看过再定。
7. **重置卡只由 Morii 按**。不注册账号，不填密码或密钥，对外请求不带 Morii 的姓名、邮箱和项目名。
8. **不删除、不归档任何会话**；不删分支，要删先问（三条 `lab/*` 一直保留）。不用裸 `git stash`。只停自己启动的程序。
9. **安静**：晚上不续跑，除非 Morii 当天说可以。Morii 说「安静点」就停掉渲染、编译和全量测试。

只有四类事请示 Morii：外观终审，重大契约决定，要花钱或要账号的事，额度将尽。其余自己定。

## 3. Codex 怎么做这个主控

2026 年 12 月 29 日 Morii 更新安排。**Codex 维持两个独立施工线程并行**，取代单线程和每天一两件的旧限制。见[滚动队列](lanes/codex/INBOX.md)。

- **主控线程**只协调。先交先审，按提交号核对，合并串行执行。复核、登记、推送和补位不等另一线程。
- **施工线程**一次一单，独立工作树。非调研单用 GPT-6.3 Astra 高档，直接向总控汇报。晚上不续跑。
- 窗口用到约 90% 就提交、推送、写好 `STATUS.md`，等下一个窗口在原线程继续。
- 2027-01-02 13:00 以前每天只做一两件。

**怎么指挥另外两家**：Codex 不能直接给 Claude 或 Gemini 的会话发消息，都靠文件。

| 对象 | 你写 | 对方写 | 谁去叫醒 |
|---|---|---|---|
| Gemini | `lanes/gemini/INBOX.md` | `lanes/gemini/STATUS.md` | Morii |
| Claude | `lanes/claude/INBOX.md` | `lanes/claude/STATUS.md` | Morii |

派给他们的单，把启动提示词写好放进收件箱，告诉 Morii 一句「把这段发给谁」。

**谁适合做什么**：美术、版式、车头外观优先给 Claude 或 Gemini，也可以由 Astra 做，但必须交并排图；算法、编译器、规则、数据适合 Codex；查资料用最便宜的模型。

## 4. 一单从头到尾

1. 开工前先把总线同步进施工分支。施工分支叫 `cx/p4-<短名>`，工作树建在 `E:\Workteree\SENKIRO\`，建好就 `git worktree lock`。
2. 派单书写清：要做什么、写区、不许动什么、步骤、验收、报告位置。能照抄的格式见 [s12-tickets-remake.md](s12-tickets-remake.md)。
3. 完工后主控复核：
   ```powershell
   git log <base>..HEAD --no-merges --format="%h %s%n%(trailers:unfold)"
   git diff --stat <base>..HEAD
   git diff --check <base>..HEAD
   ```
   看署名、写区、有没有大文件和依赖改动。
4. 看图。车模、车站、票面都看**实物与成品的并排图**，只看成品图不算。Claude 主控犯过这个错：只看模型图就写通过，第二天和实车一比，四款全要返修。
5. `git merge --no-ff`。`p4-fleet.ts` 常有导入行冲突，两边都留。
6. 跑检查（§5），登记（§6），推送（§7）。

## 5. 检查

```powershell
$env:SENKIRO_PACKS_DIR='E:\Workteree\SENKIRO-packs'
cd E:\SENKIRO\worktrees\integration-phase-4\packages\rail-3d-assets; npx vitest run
```

- 车模、实景用例必须在各自的包目录里直接跑，并设好上面的变量。从根目录跑会全部跳过，那不算通过。
- `pnpm check`、`pnpm build`、`pnpm --filter @senkiro/web fonts:check`。字体缺字时跑 `fonts:build`，只由主控做。
- 改到网页或 3D 的，从 PowerShell 跑 Chromium 全部用例。
- 几个包可以同时跑，每个限 2–4 个工作进程；五个包一起约 40 秒，`check` 约 50 秒，`build` 约 45 秒（2026-12-28 实测）。
- **换车模版本后，线路配置也要改**：`packages/world-3d-runtime/rail-alignments/` 和 `scripts/jobs/` 里写着车模版本，不改的话列车拿不到分级模型，`city-worlds.test.ts` 会报。12 月 28 日就碰上一次。
- 用例不过先看断言和代码，不要先怪机器慢。E233-0 那条就误判过一次（README §6 第 50 条）。真要怪机器，先跑 `E:\Workteree\SENKIRO-evidence\tools\machine-speed.ps1`，200 毫秒以内是正常速度。

**锁**：Blender 的 Cycles 渲染取 `E:\Workteree\.blender-render.lock`，全量测试取 `E:\Workteree\.full-test.lock`，规则见 [lanes/README.md](lanes/README.md) §5。内存可以用到 95%。

## 6. 登记与指令盘

1. 改 `board.json`：`status`、`head`（合并提交第二父的 7 位短号）、`merge`、`note`、`updated_at`，跑 `node docs/dispatch/phase-4/render-board.mjs`。
2. README §6 合并表加一行，写一段复核记录；有遗留就加编号。
3. `docs/status/workflow-atlas/atlas-sources.mjs` 的 `phaseFourMerges` 加合并短号。总线上每一个合并提交都要登记，而且只能登记一次，漏一个指令盘就建不出来。
4. **先提交上面这些**，再依次跑：
   ```powershell
   node docs/status/workflow-atlas/build-atlas.mjs
   node docs/status/workflow-atlas/build-atlas.mjs --check
   node docs/status/workflow-atlas/verify-ui.mjs
   ```
   指令盘读的是已提交的内容，顺序反了就是旧数据。`verify-ui` 会开浏览器，约 4–7 分钟，可以和 `--check` 同时跑，期间不要再提交。全部通过后提交 `docs/status/workflow-atlas.html` 与 `docs/status/workflow-atlas/atlas-data.json`。
5. 每个波次最多七条轨道，再多要加新波次：改 `app.js` 的偏移、名称和 `render-board.mjs` 的标题，照 `P4-W7` 的样子加。

不必每合一单就重建指令盘，一天一次就够。

## 7. 推送

```powershell
git -c http.postBuffer=52428800 -c http.version=HTTP/1.1 push origin integration/phase-4
git ls-remote origin refs/heads/integration/phase-4
```

两边提交号一致才算推上去。网络不好时会断，重试即可；多次不行请 Morii 换节点。仓库是公开的，提交前看一眼有没有个人信息和第三方照片。

## 8. 手上的单

按顺序做，前三件在 1 月 2 日前完成就很好。

| 顺序 | 单 | 现场 | 下一步 |
|---|---|---|---|
| 1 | **P4-S5-C2 N700S** | 十六辆已在总线，包 `jr-central-n700s\2026.12.27-1`，分支 `cx/p4-n700s` `8704d28f`，工作树 `cx-n700s` | 用 40 样本渲审片图，与实车并排至少 12 组；分级包原来只在隔离副本里跑了 4 辆，用 `tools/fleet-lod/build.ts` 重出并登记；出终审图 |
| 2 | **P4-S6-I 大阪全环** | 分支 `cx/p4-city-loops` `ee94ff35`；瓦片 `osaka-loop-line` 1,937 个文件、0.42 GB 已编 | 先查 `city-worlds.test.ts` 里为什么把大阪站附近认成天王寺，再改「登记几座城市」的用例。线形闭合的修正（`86ab6057`、`6e867cba`）还没进总线 |
| 3 | **P4-S6-I 横滨水面** | 编译器开关已在总线 | 重编横滨，和旧瓦片并排看水面与桥，再换版本 |
| 4 | **P4-S12 纪念车票** | [派单书](s12-tickets-remake.md)写好 | M1 资料可以先做，不吃机器；三张实票已和票价引擎对过，缺学割和环线票（§2.5）。做完四张样票先给 Morii 看 |
| 5 | **P4-S13 时刻表进网页** | 数据和查询已在总线，接线示例在[报告](../reports/p4-timetables.md)末尾 | 写派单书 |
| 6 | **P4-S14 实景接车** | 横滨、大阪各线没有车 | 等 Y500 返修；大阪可以先接 323 和 400 系 |
| 7 | **P4-S6-I 山手线全环** | 没编译。范围已定：千代田、中央、港、新宿、涩谷、文京、台东七区 | 编译量大，放额度宽裕的时候 |
| 8 | **P4-S5-E1 E5/H5** | [派单书](astra-e5-h5.md)写好 | 适合 Astra 的长任务，要连着两个窗口 |
| 9 | **P4-S6-H 神户、函馆** | 没有建筑数据 | 等横滨水面 |

**在 Claude 手里的两单**，都因额度中断，工作树里有没提交的文件，不要动它们：

| 单 | 工作树 | 状态 |
|---|---|---|
| P4-S8 图鉴页 | `p4-vehicle-gallery-cb8a99` | 只在本机分支提交，在该分支的 `lanes/claude/STATUS.md` 交付，由 Codex 总控复核合入 |
| P4-S5-E2 近铁 80000、小田急 | `p4-panorama-20856b`，`24686f7f`，7 个文件没提交 | 1 月 2 日 Claude 额度重置后继续 |

**在 Gemini 手里的**：E353、Y500、阪神 1000 各一轮返修，之后是九款新车，顺序写在它的 `STATUS.md`。它的周额度也只剩两成。

## 9. 等 Morii 的事

不要反复追问，一天最多提一次，有回复再改。

- 外观终审：E233-3000、E233-0、225 系、E259、京阪 8000、阪急 2300、大阪地铁 400、323。预览在临时报告页。
- 乘车券照片 12 月 28 日已收到八张，登记在派单书 §2.4、§2.5。还缺 GranClass 券和绿色车厢券，有的话请 Morii 补发。
- 要不要注册 ODPT 与 G 空間情報センター；要不要装 Docker；资源包放哪家存储、谁付费；要不要书面询问 JR 营业公里。
- 总线合进 `main` 的时间。
- 已经并完的 `integration/phase-4-gemini`、`integration/phase-4-codex` 两条远端分支要不要删。

## 10. 从没验证过的

写汇报时不要把这些说成通过：Firefox 与 WebKit、真机帧率与显存、对象存储、`docker compose up`、真实的第三方登录。2026-12-28 合并后也没有跑 Chromium 整套用例。

## 11. 机器

- 笔记本，风扇声大时 Morii 会叫停。用电池时速度不到一半，这时的耗时和超时都不作依据。
- 从 PowerShell 跑 Playwright；用 Git Bash 跑会出路径问题。
- 临时文件放 `E:`，C 盘空间少。
- Python：`C:\Users\Morii\AppData\Local\Programs\Python\Python310\python.exe`，带 PIL，可以拼对照图。
- 给八条实景线路拍照的脚本和图在 `E:\Workteree\SENKIRO-evidence\2026-12-28\report-cities\`。
