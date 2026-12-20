"""Render the Phase 3.5 round-2 session board into PROJECT_STATUS.md and dashboard.html
from docs/status/project-status.json (phase_3_5_round_2). Usage: r2_board.py <iso-snap> <human-snap> [--seed]"""
import io, json, re, sys
root = r"E:/SENKIRO/worktrees/integration-phase-3.5/"
SNAP, SNAP_HUMAN = sys.argv[1], sys.argv[2]
SEED = "--seed" in sys.argv
p = root + "docs/status/project-status.json"
d = json.load(io.open(p, encoding="utf-8"))
r2 = d["phase_3_5_round_2"]

if SEED:
    seed = {
        "P3.5-W3-S1": ("returned", "首轮回交 f038b8c；D1 改为直接用官方素材", "Morii 把补查启动词贴回窗口，执行者做官方素材下载清单"),
        "P3.5-W3-S2": ("returned", "首轮回交 7827c99；只核实四家", "Morii 把补查启动词贴回窗口，执行者改从 Commons、日文维基补查"),
        "P3.5-W3-S3": ("merged", "合入 0fe712e；Q1–Q5 已裁定", "无"),
        "P3.5-W3-S4": ("not_opened", "—", "Morii 开窗（启动词合集第 4 节）"),
        "P3.5-W4-S1": ("not_opened", "—", "Morii 开窗（第 5 节）"),
        "P3.5-W4-S2": ("not_opened", "—", "Morii 开窗（第 8 节），先做第一段"),
        "P3.5-W4-S3": ("not_opened", "—", "Morii 开窗（第 6 节）"),
        "P3.5-W4-S4": ("in_progress", "阻塞报告 b564d0a；写区已批复", "执行者按批复续做（Morii 贴批复启动词）"),
        "P3.5-W4-S5": ("not_opened", "—", "Morii 开窗（第 9 节），先做第一段"),
        "P3.5-W4-S6": ("waiting", "—", "等 W3-S2 补查回交，总控通知后开窗"),
        "P3.5-W4-S7": ("in_progress", "检查点 4cb2989；单测已批复", "执行者续做第一段（Morii 贴批复启动词）；第二段等 W3-S4 与 Blender"),
    }
    for u in r2["units"]:
        st, last, nxt = seed[u["id"]]
        u["window_state"], u["last_handback"], u["next_step"] = st, last, nxt
    r2["sessions"] = [
        {"id": "Blender 安装", "title": "安装 Blender 4.5 LTS", "executor": "Claude Haiku 5.5（总控小会话）",
         "window_state": "waiting", "last_handback": "winget 下载卡在 333–358 MB，已停止，未安装",
         "next_step": "Morii 手动安装后告诉总控，小会话只做核对"},
    ]
r2["board_updated_at"] = SNAP
io.open(p, "w", encoding="utf-8", newline="\n").write(json.dumps(d, ensure_ascii=False, indent=2) + "\n")

LABEL = {"merged": "已合入", "in_progress": "进行中", "returned": "退回补查", "blocked": "待总控批复",
         "ready": "待验收", "not_opened": "未开窗", "waiting": "等待中", "paused": "已暂停"}
CLS = {"merged": "ok", "in_progress": "pri", "returned": "warn", "blocked": "warn", "ready": "pri",
       "not_opened": "muted", "waiting": "muted", "paused": "warn"}
rows = r2["units"] + r2.get("sessions", [])
counts = {}
for u in r2["units"]:
    counts[u["window_state"]] = counts.get(u["window_state"], 0) + 1
order = ["merged", "ready", "in_progress", "blocked", "returned", "waiting", "not_opened"]
summary = " · ".join(f"{LABEL[k]} {counts[k]}" for k in order if counts.get(k))

def brief_link(u, base):
    b = u.get("brief")
    return f"[{u['id']}]({base}{b.split('docs/')[1]})" if b else u["id"]

# PROJECT_STATUS (markdown)
md_rows = "\n".join(
    f"| {brief_link(u, '../')} | {u['title']} | {u['executor']} | **{LABEL[u['window_state']]}** | {u['last_handback']} | {u['next_step']} |"
    for u in rows)
md = f"""<!-- R2-BOARD:BEGIN（由 project-status.json 生成，勿手改） -->
**第二轮会话状态**（更新于 {SNAP_HUMAN}）：共 {len(r2['units'])} 单 · {summary}

| 单号 / 会话 | 内容 | 执行模型 | 状态 | 最近一次回执 | 下一步 |
| --- | --- | --- | --- | --- | --- |
{md_rows}
<!-- R2-BOARD:END -->"""
s = io.open(root + "docs/status/PROJECT_STATUS.md", encoding="utf-8", newline="").read()
s = re.sub(r"快照 \d{4}-\d{2}-\d{2}T[0-9:]+\+08:00", "快照 " + SNAP, s, count=1)
if "<!-- R2-BOARD:BEGIN" in s:
    s = re.sub(r"<!-- R2-BOARD:BEGIN.*?<!-- R2-BOARD:END -->", lambda _m: md, s, flags=re.S)
else:
    a = s.index("| 第二轮单元 | 内容 | 执行模型 | 状态 |")
    b = s.index("\n\n", a)
    s = s[:a] + md + s[b:]
io.open(root + "docs/status/PROJECT_STATUS.md", "w", encoding="utf-8", newline="").write(s)
print("ok PROJECT_STATUS")

# dashboard (html): replace the round-2 table and add a top card
def h(u):
    b = u.get("brief")
    link = f'<a href="../{b.split("docs/")[1]}">{u["id"]}</a>' if b else u["id"]
    st = u["window_state"]
    return (f'          <tr><td>{link}</td><td>{u["title"]}</td><td>{u["executor"]}</td>'
            f'<td class="{CLS[st]}"><strong>{LABEL[st]}</strong></td><td>{u["last_handback"]}</td><td>{u["next_step"]}</td></tr>')
html_rows = "\n".join(h(u) for u in rows)
card = f"""<!-- R2-BOARD:BEGIN -->
    <section class="card" id="round2-sessions">
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
        <h2 style="margin:0;">Phase 3.5 第二轮 · 会话状态</h2>
        <span class="muted mono">更新于 {SNAP_HUMAN}</span>
      </div>
      <p><strong>共 {len(r2['units'])} 单 · {summary}</strong> · <a href="../dispatch/phase-3.5/round-2/README.md">计划</a> · <a href="../dispatch/phase-3.5/round-2/启动词合集.md">启动词合集</a> · <a href="../dispatch/mvp-revision/original-round-2.md">原话与原图</a></p>
      <table><thead><tr><th>单号 / 会话</th><th>内容</th><th>执行模型</th><th>状态</th><th>最近一次回执</th><th>下一步</th></tr></thead><tbody>
{html_rows}
      </tbody></table>
    </section>
    <!-- R2-BOARD:END -->"""
s = io.open(root + "docs/status/dashboard.html", encoding="utf-8", newline="").read()
s = re.sub(r"快照：\d{4}-\d{2}-\d{2} [0-9:]+ \+08:00", "快照：" + SNAP_HUMAN, s, count=1)
if "<!-- R2-BOARD:BEGIN -->" in s:
    s = re.sub(r"<!-- R2-BOARD:BEGIN -->.*?<!-- R2-BOARD:END -->", lambda _m: card, s, flags=re.S)
else:
    # drop the older inline round-2 block inside the Phase 3.5 section
    a = s.index("<p><strong>第二轮修订（2026-12-12 开局）</strong>")
    b = s.index('<p class="muted">第一轮：</p>', a)
    s = s[:a] + s[b + len('<p class="muted">第一轮：</p>'):].lstrip()
    # insert the card right after the first header section
    first_end = s.index("</section>") + len("</section>")
    s = s[:first_end] + "\n\n    " + card + s[first_end:]
merged = counts.get("merged", 0)
s = re.sub(r'<span class="mono pri">第二轮 \d+/11 · 进行中</span>', f'<span class="mono pri">第二轮 {merged}/11 · 进行中</span>', s, count=1)
io.open(root + "docs/status/dashboard.html", "w", encoding="utf-8", newline="").write(s)
print("ok dashboard", summary)
