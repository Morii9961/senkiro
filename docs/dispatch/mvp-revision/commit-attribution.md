# SENKIRO 提交归属核对 · 2026-12-05

[逐笔清单 CSV](commit-attribution.csv) · [调度与勘误](../phase-3.5/README.md#提交署名更正) · [现行署名规程](../HANDOFF_PROTOCOL.md)

## 已按 Morii 授权更新历史 · 2026-12-05

[完整新旧 SHA 对照](commit-sha-map.csv) 列出本次处理的全部 262 笔。下文与原核对 CSV 保留改写前的 SHA 和当时判定。读取旧报告、工作树内旧派单及实测证据时，先用对照表换算提交号。磁盘实物路径不改名。

- 移除 207 笔错误的 Gemini 署名，其中 70 笔补署 Codex。原核对的 205 笔外，新增两笔 Claude 暂停报告 11d6a50、db77b79。两笔的 Gemini 行位于正文与末尾署名之间，Git 只解析出 Claude。保留原有其他署名，包括纯合并上原有的其他署名。今后纯合并不另加共同作者。
- 保留 36 笔有 Gemini 贡献依据的记录。8 笔待核沿用原署名，其中 Gemini 主控任内 7 笔仍有 Gemini 行。后续只有 Gemini 实质参与的提交才加 Gemini。
- 另两笔是此前的规程与核对报告。262 笔中 257 笔 SHA 改变，逐笔验证树、作者、提交者、时间、父链顺序及非署名正文，原签名对象未变。文件内容相同，本次不重跑工程测试。
- 对三个远端分支指定原 SHA，以原子推送和逐支租约更新。main 为 a1a4eb6，integration/phase-3 为 065146c，integration/phase-3.5 为 50364e2，随后另提交本说明。12 个本地分支只更新引用，未检出或覆盖工作文件。Lab、历史 Claude、redesign 与标签保持原样。旧分支或其他克隆后续集成时仅迁移独有变更，避免合回旧祖先。
- 本机完整原历史备份在 E:/Workteree/SENKIRO-evidence/2026-12-05/credits-165330/before.bundle，已通过 git bundle verify。需复查时在独立目录读取备份。原提交仍可能通过旧引用或链接访问。

## 改写前的核对快照

本核对更正项目记录，保留 Git 主作者、提交者、原提交说明、SHA 和分支。范围为 main@65507f8 的 244 笔、集成线截至 5ca629e 额外的 11 笔及本地 3D 候选截至 05f6a0d 额外的 3 笔。纠正规程的 5d67b7d 已署 Codex，不在这 258 笔中。其他未合入分支不在范围内。

## 归属结果

| 范围 | Codex 内容 | Claude 内容 | Gemini 内容 | 纯合并 | 待核 | 合计 |
|---|---:|---:|---:|---:|---:|---:|
| main 全部 | 84 | 74 | 36 | 42 | 8 | 244 |
| 其中原署 Gemini | 84 | 73 | 36 | 34 | 7 | 234 |
| 集成新增 | 9 | 0 | 0 | 2 | 0 | 11 |
| 3D 本地新增 | 3 | 0 | 0 | 0 | 0 | 3 |

main 的 84 笔 Codex 内容有 26 笔已署 Codex、58 笔漏署。此前按署名统计的 28 笔还含两笔合并。74 笔 Claude 内容均已有 Claude 署名。Phase 3.5 的 12 笔内容全部漏署 Codex。按本次核对，main 中 191 笔、Phase 3.5 中 14 笔建议去掉固定 Gemini 署名。属于 Gemini 的工作保留其贡献记录，具体是否对应 GitHub 的 Code Assist bot 需另证，不能仅凭执行工具名绑定账号。

## Phase 3.5 的 14 笔

| 实际执行 | 原 SHA | 工作及依据 |
|---|---|---|
| Codex 上任总控 | 2168ab4、7b0fd93 | 原始反馈、派单、总控交接。对照两笔状态快照和上任窗口交接回执。 |
| Codex W0-S1 | eda674b | [事实台账交付](../reports/mvpr-facts.md)。Terra 独立复核两项，主窗口整理与提交。 |
| Codex W0-S2 | 7174e74、f3a46b0 | [素材核查与交付](../reports/mvpr-references.md)。Terra 初核，主窗口完成 JR 规则、图面复核与整合。 |
| Codex Sol W0-S3 | 3067f28、b5a9604、05f6a0d | 原报告列实现、暂停与续做节点。分支未合入，旧候选退回 R1。 |
| Codex 本任总控 | 626cc85、961f637、63efaea、5ca629e | 资料校正与放行、安装回执、3D 退回及看板、Claude 接班词。接班词由交出方写。 |
| Codex 操作，纯合并 | 9a9cec6、062cedd | 两份研究合入，无额外内容。共同作者归属留在原单。 |

## 历次换手依据

- [Phase 0](../phase-0/README.md)。主控快照由 Gemini 转为 Claude（3de7368）。S1 的 da56d34 和 S2 的 df77a7e 为 Claude 的暂停点，之后分别从 7827276、2f22d12 起由 Codex 接续。S3 由 Claude 续完。
- [Phase 1 §5.5](../phase-1/README.md)。京都站 Codex 交至 bb118dd。Claude 另写指南 2f07c43，复审分支从 2b28d34 到 d2e1ac4。按 Git 实际列出的 15 笔复审分支提交另计指南，避免把整条祖先链记给最后交付人。
- [Phase 2 §6](../phase-2/README.md)。主控 5cbb642 由 Claude 写给 Gemini。D1 的 6f21d3e、S1 的 0757160、S2 的 778a0b7 均由 Codex 写交接书，已核对原窗口回执。Gemini 接续 D1 的 b56f4fa、c8e3596，S1 的 94729f8，S2 的 4cf980d。D1 的 1aca694 再由 Codex 接回。OPS-VIZ 两轮内容为 Codex。W2 曾改派 Gemini，最后改回 Codex，暂停点 ebeb571 和最终报告 ae2ec36 均记 Codex。
- [Phase 3](../phase-3/README.md)。总控、W0、S1、W2 为 Codex。S2 改派 Gemini，S3 为另一 Gemini 窗口，含各自 R1。S3 报告未列模型，结合 38eb270 的改派、候选 SHA 和总控合入记录判断。

## 如何复查

CSV 每行保留完整原 SHA、父 SHA、标题、Git 解析出的共同作者名称、单号、执行者、证据及建议归属。原共同作者列省略邮箱，按 SHA 可回查原文。证据路径相对仓库根目录，普通路径以 5d67b7d 为准，带提交号的路径用 git show 读取。窗口回执以本机对应回交与仓内证据交叉核对。交付链按报告、换手点、分支独有提交和验收记录推定，表示该笔主要执行者，无法排除未记录的协作。合并行的执行者指分支操作方，GitHub 表示平台生成。

用 git log --merges --remerge-diff --name-only 重算 46 笔双亲合并，44 笔没有额外文件差异，建议不另列共同作者。以下 8 笔暂不调整。

| 原 SHA | 仍需核实 |
|---|---|
| 2e3a52b | 初始化仅有原 Claude 署名，未找到独立派单，无 Gemini 署名。 |
| b413683、e38d4a5、74f93bf、cc99033、169782a | 看板、站内风格与指令盘文档位于 Gemini 主控任期，缺逐笔执行回执。表中执行者为推定。 |
| d8f67cf、65a9af6 | Gemini 任内合并重算有 pnpm-lock.yaml 差异，无法仅凭差异认定有实质人工修改。 |

清单用于复核，不是改写指令。未生成替代提交或新 SHA，未变更 GitHub 旧提交页。若另行决定改写，须保留真实共同作者、核实账号与各分支依赖，验证新旧树和父链映射，再处理远端更新。
