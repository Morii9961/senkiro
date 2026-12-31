// Renders BOARD.md from board.json. Run from the repository root:
//   node docs/dispatch/phase-4/render-board.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('./', import.meta.url);
const board = JSON.parse(readFileSync(new URL('board.json', dir), 'utf8'));
const labels = { planned: '等前置', in_progress: board.dispatch_paused ? '未完成' : '进行中', review: '待验收', returned: '退回返修', merged: '已合入' };
const waves = { 'P4-W0': '契约与调研', 'P4-W1': '首批并行', 'P4-W2': '枢纽与首批车系', 'P4-W3': '合流后：界面、实景与批产', 'P4-W4': '其余枢纽、资料与修补', 'P4-W5': '三主控并行', 'P4-W6': '计算与数据', 'P4-W7': '车票、上线与出口' };
const laneNames = { claude: 'Claude', gemini: 'Gemini', codex: 'Codex' };
const count = (status) => board.units.filter((unit) => unit.status === status).length;
const label = (unit) => {
  if (!labels[unit.status]) throw new Error(`Unknown status ${unit.status} on ${unit.id}`);
  return unit.merge ? `${labels[unit.status]} \`${unit.merge}\`` : labels[unit.status];
};
const lines = [
  '# Phase 4 看板',
  '',
  '> 由 `render-board.mjs` 从 `board.json` 生成，不要手改本文件。',
  '',
  `更新时间：${board.updated_at.slice(0, 16).replace('T', ' ')} · 集成线：\`${board.integration_branch}\` · 主控：${board.coordinator}`,
  '',
  `共 ${board.units.length} 单：${Object.keys(labels).filter(count).map((status) => `${labels[status]} ${count(status)}`).join(' · ')}`,
];
for (const [wave, title] of Object.entries(waves)) {
  lines.push('', `## ${wave.replace('P4-', '')} · ${title}`, '',
    '| 单号 | 内容 | 主控 | 模型 | 分支 | 前置 | 状态 | 备注 |', '|---|---|---|---|---|---|---|---|');
  for (const unit of board.units.filter((item) => item.wave === wave)) {
    const id = unit.brief ? `[${unit.id}](${unit.brief.split('/').pop()})` : unit.id;
    const effort = unit.effort === 'xhigh' ? 'XHigh' : 'High';
    lines.push(`| ${id} | ${unit.title} | ${laneNames[unit.lane]} | ${unit.executor.replaceAll('Claude ', '')} · ${effort} | \`${unit.branch}\` | ${unit.depends_on.join('、') || '无'} | ${label(unit)} | ${unit.note ?? ''} |`);
  }
}
writeFileSync(new URL('BOARD.md', dir), `${lines.join('\n')}\n`);
