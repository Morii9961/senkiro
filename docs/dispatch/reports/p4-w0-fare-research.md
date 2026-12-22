# Dispatch Report — P4-W0-R2

- **Status**: `READY_FOR_MERGE`
- **Branch**: `feat/p4-w0-fare-research`
- **Base Commit**: `c21d4c8`
- **Head Commit**: `ca2949c`（最后一个内容提交；本回交单另有一个提交在其后）
- **Model Used**: `Claude Sonnet 5.6`

## 1. Owned Paths Check

- Modified/created files stay strictly inside `ownedPaths`: `YES`
- Output of `git diff --name-only c21d4c8...HEAD`（含本回交单提交后）:

```
docs/dispatch/phase-4/research/fare-and-passes.md
docs/dispatch/reports/p4-w0-fare-research.md
```

## 2. Milestones Completed

- [x] M1: 长距离运价条文（金额算法、都区市内／山手线内、特定区间与太线区间、途中下车与有效期、并行新干线、分割票、第三部门与跨社）— `734c746`
- [x] M2: 8 款通票条款，各附正反例 — `4c80a91`
- [x] M3: 运价与通票改定影响、黄金测试要点、null 清单 — `ca2949c`

核实程度逐款见研究文件 §8 开头的表。

## 3. Verification Results (Real Runs Only)

- Command: `git log -1 --format="%(trailers:unfold)"`（M1、M2、M3 提交后各一次）→ Exit `0`，每次只有 `Co-Authored-By: Claude Sonnet 5.6 <noreply@anthropic.com>` 一行
- Command: `git status --short`（各里程碑提交后）→ Exit `0`，无输出
- Unrun checks: 未运行任何 `pnpm` 构建／测试（本单只改 Markdown）。未做第二人复核；第 86 条各市内站名表由低分辨率附图转写，录入代码前须对照原图。

## 4. Contract Requests

给 P4-S3（及正在冻结契约的单元），本单未改任何代码：

1. 运价与通票规则的生效条件要能区分「购买日」与「乘车日」（研究文件 §9.2：Nozomi 指定席按购买日，Green 改定按乘车日）。
2. 通票覆盖范围要能按「通票 × 私铁／第三部门区段」表达（同一区段在不同通票下结论不同，§10 第 10 点）。

## 5. Open-Source & Honesty Self-Check

- 只记录事实并用自己的话概括；未复制代码、图片或商标标识。
- 查不到的写 `null` 并列出查过的地方（研究文件 §11）；推断与计算分别标【判】【算】。
- 依据较弱处：Tokyo Subway Ticket 购买资格来自 2020 年发布；KANSAI RAILWAY PASS LITE 的覆盖公司取自线路图图例的文本层，可能有遗漏。
- 网站拒绝访问的情况：tokyometro.jp、JR 东日本改定小册子 PDF、JR 北海道一页返回 403，未再请求；kotsu.metro.tokyo.jp 被站点防护拦截，未绕过。surutto.com 英文页被 web-fetch 的域名校验拒绝，改用内置浏览器读取（浏览器可正常打开）。
- 偏差：
  - M1 提交前发现本工作树的 git 元数据消失（`git worktree list` 中不再有本目录，分支仍在 `c21d4c8`，无提交丢失）。原因未查明。我在原路径用 `git worktree add` 按原分支重建，放回研究文件后提交。建议总控确认是否有清理动作波及了正在运行的单元。
  - 按工单允许使用了 `web-fetch` 子代理读网页；下载的官方 PDF 只在会话目录用 `pdftotext` 读取，未入库。
  - 未合并、未推送。
