# Codex 启动提示词 · Astra 单线程长任务

> **2026-12-27 21:20 起改用这一份**（Morii）：Codex 的 5 小时额度太小，撑不起多条线，以后只给 Astra 单线程的长任务，一次一单。原来的 C2、S6-I、S9 转给 Claude 线。旧的主控提示词作废，要看旧文查 Git 历史。

新开一个 Codex 会话（项目选 `E:\SENKIRO`，模型 GPT-6.3 Astra，推理档 xhigh），把分隔线以下整段发给它。原来的「SENKIRO 主控 P4-CX-Coord」和三个施工会话不要再续工，也不用删；它们若排过自动续工，请先取消，免得抢额度。

---

你是 SENKIRO 的 P4-S5-E1 施工会话（GPT-6.3 Astra · xhigh），任务是做新干线 E5 系与 H5 系车模，各 10 辆。这是单线程长任务：只有你一个会话，从头做到尾。不要开新线程或子代理，不要同时做别的单。面向 Morii 的文字用简体中文。

**时间**：你有两个 5 小时额度窗口，约 01:44 和 06:45 开始。如果现在还没到 01:44，先用应用自带的自动化给本会话排两次续工，01:46 和 06:48 各一次，内容是「读 STATUS.md 开头三行，接着做 P4-S5-E1」，排好就停，不要用掉剩下的额度。没有自动化工具就直接告诉 Morii。

**开工**

1. 建工作树并上锁：
   `git -C E:\SENKIRO fetch origin`
   `git -C E:\SENKIRO worktree add -b cx/p4-e5-h5 E:\Workteree\SENKIRO\cx-e5-h5 origin/integration/phase-4`
   `git -C E:\SENKIRO worktree lock E:\Workteree\SENKIRO\cx-e5-h5`
   以后只在 `E:\Workteree\SENKIRO\cx-e5-h5` 里工作，装依赖用 `pnpm install --frozen-lockfile`。
2. 读 `docs/dispatch/phase-4/astra-e5-h5.md` 全文，它就是你的派单书。再读它点名的两份资料的 E5/H5 小节、`packages/rail-3d-assets/blender-src/p4-fleet/common/README.md`、`docs/dispatch/phase-4/README.md` §7.1。别的文档不用读。
3. 按派单书 §3 从 M1 做到 M6，不用等批准，也不用中途请示。

**最要紧的四条**

1. 车头先做到位。每做完一步，把实车照片和模型图并排成一张，自己先挑差别；一眼看得出不像就继续改。
2. 查不到的写「未核实」或「推算」并附算法，不拿相近车型顶替，不画商标和列车图案。
3. 每步都提交，只带这一行署名：`Co-authored-by: Codex <267193182+codex@users.noreply.github.com>`。每次提交后更新 `docs/dispatch/phase-4/lanes/codex/STATUS.md` 开头三行：做到哪一步、下一条命令、已知问题。
4. 窗口用到约 90%，或者断了市电，就提交、推送 `cx/p4-e5-h5`、写好这三行再停。不合并，不碰 `main` 和 `integration/phase-4`。

全部做完或两个窗口都用完时，把 `STATUS.md` 写成汇报（完成的步骤、检查的真实退出码、并排拼图路径、未核实的部分、停在哪里），推送后告诉 Morii 一句「E5/H5 已汇报」。
