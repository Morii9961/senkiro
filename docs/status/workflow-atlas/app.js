'use strict';

const $ = (selector) => document.querySelector(selector);
const data = JSON.parse($('#atlas-data').textContent);
const byId = new Map(data.units.map((unit) => [unit.id, unit]));
const state = { phase: 'all', model: '', pkg: '', query: '', zoom: 1, cursor: data.timeline.length - 1 };
const scroll = $('#board-scroll');
const drawer = $('#drawer');
const timelineIndex = new Map(data.timeline.map((event, i) => [event.hash, i]));
const escape = (value) => String(value ?? '').replace(/[&<>"']/g, (char) =>
  ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const short = (hash) => hash?.slice(0, 7) ?? '—';
const md = (text) => escape(text).replace(/\x60([^\x60]+)\x60/g, '<code class="inline-code">$1</code>')
  .replace(/\*\*((?:<code class="inline-code">[^<]*<\/code>|[^*\n]|\*(?!\*))*)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
const link = (path, label) => '<a href="../../' + escape(path) + '">' + escape(label) + ' ↗</a>';
const crewVar = (model) => model ? 'var(--' + model.toLowerCase() + ')' : 'var(--quiet)';
const crewStyle = (model) => 'style="--crew:' + crewVar(model) + '"';
const stateNames = {
  archived: '原型已归档', published: '主控已交付', merged: '已合入', not_opened: '未开窗',
  partial: '已分段合入', waiting: '等待前置', running: '施工中', ready: '前置齐备 · 待发车', 'coord-running': '主控接力中',
};
const blockDefs = [
  { id: 'Lab', title: '先行原型', note: '東京 / 梅田 / 新宿', width: 142 },
  ...data.phases.map((phase, i) => ({
    ...phase, title: phase.label ?? ('PHASE ' + phase.id.slice(1).padStart(2, '0')), note: phase.title,
    width: [269, 281, 385, 300, 430, 1080, 2560, 2570][i] ?? 320,
  })),
  { id: 'future', title: 'PHASE 05–06', note: '远景预留 · 蓝图', width: 145 },
];
// Rounds drawn by dispatch wave: wave id -> offset from the block's left edge.
const waveOffsets = {
  'P3.5-R2': { W3: 28, W4: 215, W5: 530, W6: 740 },
  'P3.5-R3': { 'V1-W0': 28, 'V1-W1': 190, 'V1-W2': 390, 'V1-W34': 595, 'V2-W0': 785, 'V2-W1': 965, 'V2-W2': 1215, 'V2-W34': 1405, 'V3-W0': 1615, 'V3-W1': 1835, 'V3-W23': 2095, 'V3-W4': 2320 },
  P4: { 'P4-W0': 28, 'P4-W1': 290, 'P4-W2': 640, 'P4-W3': 960, 'P4-W4': 1300, 'P4-W5': 1620, 'P4-W6': 1940, 'P4-W7': 2260 },
};
const tracks = [
  ['coord', '主控', 77], ['merge', '集成线', 107], ['contract', '契约 / 取证', 146],
  ['parallel-1', '并行 / 01', 185], ['parallel-2', '并行 / 02', 224],
  ['parallel-3', '并行 / 03', 263], ['parallel-4', '并行 / 04', 302],
  ['parallel-5', '并行 / 05', 341], ['parallel-6', '并行 / 06', 380], ['parallel-7', '并行 / 07', 419],
  ['exit', '收官验收', 459],
];
const trackY = new Map(tracks.map(([id, , y]) => [id, y]));
// Units dispatched after their wave merged: drawn late on a shared lane, outside the wave's turnouts.
// Value: how far left of the block's right edge the unit starts (its merge turns 24px later).
const lateUnits = new Map([
  ['P1-S4', 102], ['P3.5-F1', 102], ['P3.5-F2', 102], ['P3.5-F3', 102], ['P3.5-UI', 102],
  ['P3.5-R2', 102], ['P3.5-R1', 102], ['P3.5-R3', 102], ['P3.5-R5', 102], ['P3.5-R4', 190], ['P3.5-R6', 190],
]);
const highlights = {
  'P1-S3': [['R2 抑止', 'rescue'], ['R3 救援', 'open']],
  'P2-S2': [['CR-01 特批', '']],
  'P2-D1': [['M1 先行', ''], ['M3.1 验收', 'open']],
};
const searchable = new Map(data.units.map((unit) => [unit.id, JSON.stringify(unit).toLowerCase()]));
const matches = (unit) => (!state.model || (state.model === 'relay' ? unit.crew.length > 1 :
  unit.crew.includes(state.model) || unit.nextCrew === state.model))
  && (!state.pkg || unit.touched.includes(state.pkg) || unit.packages.includes(state.pkg))
  && (!state.query || searchable.get(unit.id).includes(state.query));
const filtersActive = () => Boolean(state.model || state.pkg || state.query);
const wasReached = (unit) => {
  if (unit.phase === 'Lab') return true;
  if (unit.state === 'running') return state.cursor === data.timeline.length - 1;
  if (unit.lane === 'coord') return (timelineIndex.get(unit.starts) ?? Infinity) <= state.cursor;
  return unit.merges.some((merge) => timelineIndex.get(merge.hash) <= state.cursor);
};
const visualState = (unit) => [
  matches(unit) ? (filtersActive() ? 'is-match' : '') : 'is-muted',
  wasReached(unit) ? '' : 'is-future',
  state.cursor < data.timeline.length - 1 && !wasReached(unit) ? 'replay-off' : '',
].join(' ');

function theme(light) {
  document.documentElement.dataset.theme = light ? 'light' : 'dark';
  const button = $('#theme');
  button.setAttribute('aria-pressed', String(light));
  button.lastElementChild.textContent = light ? '指令盘深色' : '和纸浅色';
}
let rememberedTheme;
try { rememberedTheme = localStorage.getItem('senkiro-ops-theme'); } catch {}
theme(rememberedTheme === 'light');
$('#theme').addEventListener('click', () => {
  const light = document.documentElement.dataset.theme !== 'light';
  theme(light);
  try { localStorage.setItem('senkiro-ops-theme', light ? 'light' : 'dark'); } catch {}
});

$('#gates').innerHTML = data.phases.map((phase) => {
  const tag = phase.id === 'P3.5' ? 'GATE 3.5-R1' : phase.id === 'P3.5-R2' ? 'R2 封板' : phase.id === 'P3.5-R3' ? 'R3 3D' : 'GATE ' + phase.id.slice(1);
  const st = phase.gate ? '通过' : ['P3.5-R3', 'P4'].includes(phase.id) ? '推进中' : '待验收';
  return '<div class="gate ' + (phase.gate ? '' : 'waiting') + '"><i aria-hidden="true"></i><span>' + tag + ' · ' + st + '</span></div>';
}).join('');
$('#snapshot').textContent = data.snapshot.at.slice(0, 10) + ' / ' + short(data.snapshot.hash);

function renderDispatch() {
  const rows = data.units.filter((u) => u.dispatch);
  const waves = rows.filter((u) => /^W[345]$/.test(u.wave));
  const wave6 = rows.filter((u) => u.wave === 'W6');
  const button = (unit, id) => {
    const status = unit.state === 'waiting' ? '待冻结' : stateNames[unit.state];
    const detail = unit.merges.length ? unit.merges.map((m) => m.label).join(' · ') : unit.dispatch.next;
    return '<button type="button" class="dispatch-row ' + unit.state + '" data-dispatch="' + escape(id)
      + '" data-target="' + escape(unit.id) + '" title="' + escape(detail) + '"><b class="mono">' + escape(id)
      + '</b><span>' + escape(unit.title) + '</span><small>' + status + '</small></button>';
  };
  const recent = data.timeline.findLast((event) => event.validation?.e2e).validation;
  $('#dispatch-summary').textContent = data.snapshot.at.slice(0, 10) + ' · 最近集成复验 ' + short(recent.hash)
    + '　单测 ' + recent.unit + ' 通过　四配置 ' + recent.e2e[0] + ' 通过、' + recent.skipped + ' 按需跳过';
  $('#dispatch-counts').textContent = 'Wave 6（R2 收尾）已封板 ' + wave6.filter((u) => u.merges.length).length + '/' + wave6.length
    + ' · R3 3D v2 Wave 0（2/2）& Wave 1（3/3）已全部合入，Wave 2 前置已齐';
  $('#dispatch-items').innerHTML = wave6.map((u) => button(u, u.dispatch.role)).join('');
  $('#wave-summary').textContent = 'W3–W5 · ' + waves.length + ' 单已合入　查看调研、实施与验收记录';
  $('#wave-items').innerHTML = ['W3', 'W4', 'W5'].map((wave) => '<div class="dispatch-grid">'
    + waves.filter((u) => u.wave === wave).map((u) => button(u, u.dispatch.role)).join('') + '</div>').join('');
  $('#environment').textContent = data.environment;
  $('#current-dispatch').addEventListener('click', (event) => {
    const target = event.target.closest('[data-dispatch]');
    if (target) openDrawer(byId.get(target.dataset.target));
  });
}
renderDispatch();

function dispatchLabel(unit) {
  if (unit.phase === 'P4' && unit.state === 'coord-running' && data.phaseFour.paused) return '已暂停';
  const status = unit.p4Dispatch?.status;
  if (status === 'returned') return '退回返修';
  if (status === 'review') return '待验收';
  if (status === 'in_progress' && data.phaseFour.paused) return '未完成';
  return stateNames[unit.state];
}

function renderPhaseFour() {
  const rows = data.units.filter((unit) => unit.p4Dispatch);
  const names = { 'P4-W0': 'Wave 0 · 契约与调研', 'P4-W1': 'Wave 1 · 首批并行', 'P4-W2': 'Wave 2 · 枢纽与首批车系', 'P4-W3': 'Wave 3 · 合流后：界面、实景与批产', 'P4-W4': 'Wave 4 · 其余枢纽、资料与修补', 'P4-W5': 'Wave 5 · 三主控并行', 'P4-W6': 'Wave 6 · 计算与数据', 'P4-W7': 'Wave 7 · 车票、上线与出口' };
  const counts = new Map();
  for (const unit of rows) {
    const label = dispatchLabel(unit);
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  $('#phase4-state').textContent = data.phaseFour.paused ? '自动补位已暂停' : '推进中';
  $('#phase4-summary').textContent = '看板更新 ' + data.phaseFour.updatedAt.slice(0, 16).replace('T', ' ')
    + '　共 ' + rows.length + ' 单　' + [...counts].map(([label, n]) => label + ' ' + n).join('　');
  const wave = (id) => '<div class="phase4-wave"><h3>' + names[id] + '</h3><div class="dispatch-grid">'
    + rows.filter((unit) => unit.wave === id).map((unit) => '<button type="button" class="dispatch-row ' + unit.state
      + '" data-phase4="' + escape(unit.id) + '" title="' + escape(unit.p4Dispatch.executor) + '"><b class="mono">'
      + escape(unit.p4Dispatch.role) + '</b><span>' + escape(unit.title) + '</span><small>' + dispatchLabel(unit)
      + (unit.state === 'merged' ? '' : ' · ' + escape(unit.p4Dispatch.lane)) + '</small></button>').join('') + '</div></div>';
  $('#phase4-items').innerHTML = wave('P4-W0') + wave('P4-W1');
  $('#phase4-later').innerHTML = wave('P4-W2') + wave('P4-W3') + wave('P4-W4') + wave('P4-W5') + wave('P4-W6') + wave('P4-W7');
  $('#phase4-dispatch').addEventListener('click', (event) => {
    const target = event.target.closest('[data-phase4]');
    if (target) openDrawer(byId.get(target.dataset.phase4));
  });
}
renderPhaseFour();
$('#packages').insertAdjacentHTML('beforeend', data.packages.map((pkg) =>
  '<option value="' + escape(pkg.id) + '">' + escape(pkg.id) + '</option>').join(''));

function line(x, y, endX, endY, css) {
  return '<line x1="' + x + '" y1="' + y + '" x2="' + endX + '" y2="' + endY + '" class="' + css + '"/>';
}
function text(x, y, css, value) {
  return '<text x="' + x + '" y="' + y + '" class="' + css + '">' + escape(value) + '</text>';
}
function rect(x, y, width, height, css, radius = 0) {
  return '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" rx="' + radius + '" class="' + css + '"/>';
}
function curve(css, path) {
  return '<path class="' + css + '" d="' + path + '"/>';
}
function circle(x, y, radius, css, title = '') {
  return '<circle cx="' + x + '" cy="' + y + '" r="' + radius + '" class="' + css + '">'
    + (title ? '<title>' + escape(title) + '</title>' : '') + '</circle>';
}


const axis = 92;
const compactDiagram = window.matchMedia('(max-width: 570px)');
const yFor = (y) => compactDiagram.matches ? Math.round(55 + (y - 55) * .84) : y;
let logicalWidth = 0;
function layoutBlocks() {
  let x = axis;
  return blockDefs.filter((block) => state.phase === 'all' || state.phase === block.id).map((block) => {
    const width = state.phase === 'all' ? block.width : Math.max(block.width, 320);
    const result = { ...block, x, width };
    x += width;
    return result;
  });
}

function chartWidth() {
  const svg = scroll.querySelector('svg');
  if (!svg || scroll.clientWidth === 0) return;
  const base = state.phase === 'all' ? Math.max(scroll.clientWidth, logicalWidth) : logicalWidth;
  svg.style.width = Math.round(base * state.zoom) + 'px';
}

function renderGrid(blocks, chartHeight) {
  const grid = [rect(0, 0, axis, chartHeight, 'svg-axis')];
  grid.push(text(12, 27, 'svg-track-label', '股道 / TRACK'));
  for (const [, label, row] of tracks) {
    const y = yFor(row);
    grid.push(text(12, y + 4, 'svg-track-label', label), line(0, y + 10, axis, y + 10, 'svg-row'));
  }
  for (const [index, block] of blocks.entries()) {
    const { x, width } = block;
    grid.push(rect(x, 0, width, chartHeight, 'svg-phase' + (index % 2 ? ' alt' : '')));
    for (let offset = 12; offset < width; offset += 12) {
      grid.push(line(x + offset, 53, x + offset, chartHeight, offset % 48 ? 'svg-grid minor' : 'svg-grid major'));
    }
    for (const [, , row] of tracks) {
      const y = yFor(row);
      grid.push(line(x, y + 10, x + width, y + 10, 'svg-row'));
    }
    grid.push(line(x, 0, x, chartHeight, 'svg-boundary'), line(x, 53, x + width, 53, 'svg-boundary'));
    grid.push(text(x + 13, 24, 'svg-phase-label', block.title));
    grid.push(text(x + 13, 42, 'svg-phase-note', block.note));
    if (block.id !== 'Lab') {
      for (const offset of [-2.4, 2.4]) {
        const y = yFor(trackY.get('merge')) + offset;
        grid.push(line(x, y, x + width, y, block.id === 'future' ? 'svg-future-line' : 'svg-base'));
      }
    }
  }
  return grid.join('');
}

function blockTrains(block) {
  const units = data.units.filter((unit) => unit.phase === block.id);
  const offsets = waveOffsets[block.id];
  if (offsets) {
    // Group by dispatch wave. Within each wave the switches follow integration order.
    return units.map((unit) => {
      const start = block.x + (offsets[unit.wave] ?? 16);
      const arrivals = units.filter((u) => u.wave === unit.wave).flatMap((u) => u.merges)
        .sort((a, b) => timelineIndex.get(a.hash) - timelineIndex.get(b.hash));
      const turns = unit.merges.map((merge) => ({ ...merge, x: start + 100 + arrivals.indexOf(merge) * 15 }));
      return { unit, start, end: turns.at(-1)?.x ?? start + 115, y: yFor(trackY.get(unit.lane)), turns, block };
    });
  }
  const waveOne = units.filter(({ lane, id }) => lane.startsWith('parallel-') && !lateUnits.has(id));
  const arrivals = waveOne.flatMap((unit) => unit.merges).sort((a, b) =>
    timelineIndex.get(a.hash) - timelineIndex.get(b.hash));
  const firstTurn = block.id === 'P1' ? 104 : 144;
  const lastTurn = block.width - (block.id === 'P1' ? 118 : block.id === 'P2' ? 104 : 89);
  const turnX = new Map(arrivals.map((merge, i) => [
    merge.hash, Math.round(block.x + firstTurn + i * (lastTurn - firstTurn) / Math.max(1, arrivals.length - 1)),
  ]));
  return units.map((unit, index) => {
    const lab = unit.phase === 'Lab';
    const wave = Number(unit.lane.at(-1)) || 1;
    const offset = lateUnits.has(unit.id) ? block.width - lateUnits.get(unit.id) : lab || unit.lane === 'coord' ? 15 : unit.lane === 'contract' ? 43
      : unit.lane === 'exit' ? block.width - (block.id === 'P1' ? 67 : block.id === 'P2' ? 90 : unit.merges.length ? 76 : 150)
      : unit.id === 'P2-D1' ? 54
      : (block.id === 'P1' ? 51 : 103) + (wave - 1) * 7;
    const y = yFor(trackY.get(lab ? 'parallel-' + (index + 1) : unit.lane));
    const turns = unit.merges.map((merge, i) => {
      const x = turnX.get(merge.hash) ?? (block.x + (lateUnits.has(unit.id) ? block.width - lateUnits.get(unit.id) + 24 : unit.lane === 'contract' ? 94
        : merge.hash === block.gate ? block.width - 24
        : merge.kind === 'gate' ? block.width - 8 : block.width - 48 + i * 12));
      return { ...merge, x };
    });
    const start = block.x + offset;
    const end = turns.at(-1)?.x ?? block.x + (unit.lane === 'coord' ? 93 : block.width - 15);
    return { unit, start, end, y, turns, block };
  });
}

function ctcPath(x, y, endX, endY) {
  if (y === endY) return 'M ' + x + ' ' + y + ' H ' + endX;
  const turn = Math.sign(endX - x);
  const rise = Math.sign(endY - y);
  const height = Math.abs(endY - y);
  const span = Math.abs(endX - x);
  const diagonal = Math.min(height, Math.max(0, span - 10));
  const lead = (span - diagonal) / 2;
  const bend = diagonal / 2;
  const elbowX = x + turn * (lead + bend);
  const points = [
    [x, y], [x + turn * lead, y], [elbowX, y + rise * bend],
    [elbowX, endY - rise * bend], [endX - turn * lead, endY], [endX, endY],
  ].filter(([px, py], index, vertices) => index === 0 || px !== vertices[index - 1][0] || py !== vertices[index - 1][1]);
  let path = 'M ' + points[0].join(' ');
  function trim(point, toward) {
    const dx = toward[0] - point[0];
    const dy = toward[1] - point[1];
    const length = Math.hypot(dx, dy);
    const ratio = Math.min(4, length / 3) / length;
    return [point[0] + dx * ratio, point[1] + dy * ratio].join(' ');
  }
  for (let i = 1; i < points.length - 1; i++) {
    path += ' L ' + trim(points[i], points[i - 1]) + ' Q ' + points[i].join(' ') + ' ' + trim(points[i], points[i + 1]);
  }
  return path + ' L ' + points.at(-1).join(' ');
}

const bridge = (path, css) => curve('svg-halo', path) + curve(css, path);

function gateSignal(block, x, y, reached) {
  const no = block.id.slice(1);
  const label = block.id === 'P3.5' ? 'GATE 3.5-R1' : block.id === 'P3.5-R2' ? 'R2 已封板' : block.id === 'P3.5-R3' ? 'R3 推进中' : 'EXIT GATE ' + no;
  return '<g class="svg-gate ' + (reached ? 'is-open' : 'is-hold') + '" aria-label="' + label
    + (reached ? ' 已通过' : ' 待验收') + '">'
    + line(x, y - 23, x, y + 5, 'svg-signal-mast')
    + rect(x - 5, y - 29, 10, 19, 'svg-signal-head', 4)
    + circle(x, y - 24, 2.6, 'svg-signal-green') + circle(x, y - 15, 2.6, 'svg-signal-amber')
    + rect(x - 78, y - 25, 68, 15, 'svg-gate-plate', 2)
    + text(x - 73, y - 14, 'svg-gate-label', label) + '</g>';
}

function renderSwitches(train) {
  const { unit, start, end, y, turns, block } = train;
  const trunk = yFor(trackY.get('merge'));
  const visibility = visualState(unit);
  return turns.map((merge) => {
    const origin = Math.min(end, Math.max(start, merge.x - Math.min(66, (y - trunk) * .7)));
    const path = ctcPath(origin, y, merge.x, trunk);
    const unreached = state.cursor < timelineIndex.get(merge.hash);
    const timing = unreached ? ' replay-off' : '';
    const grant = merge.label.includes('CR-01') ? ' grant' : '';
    const name = unit.id + ' · ' + merge.label + ' · ' + short(merge.hash);
    return {
      bend: '<g class="svg-turn ' + visibility + timing + '" ' + crewStyle(unit.crew.at(-1)) + '>'
        + bridge(path, 'svg-switch') + '</g>',
      point: '<g class="svg-merge ' + visibility + timing + '" role="button" tabindex="0" data-unit="' + unit.id
        + '" data-merge="' + merge.hash + '" aria-label="' + escape(name) + '">'
        + circle(merge.x, trunk, 8, 'svg-hit') + (merge.hash === block.gate ? gateSignal(block, merge.x, trunk, !unreached)
          : '<rect x="' + (merge.x - 3.3) + '" y="' + (trunk - 3.3) + '" width="6.6" height="6.6" class="svg-merge-dot'
            + grant + '" transform="rotate(45 ' + merge.x + ' ' + trunk + ')"/>') + '</g>',
    };
  });
}

function departurePaths(trains, block) {
  if (!block.id.startsWith('P')) return '';
  const local = trains.filter((train) => train.block === block);
  const coord = local.find(({ unit }) => unit.lane === 'coord');
  const contract = local.find(({ unit }) => unit.lane === 'contract');
  const trunk = yFor(trackY.get('merge'));
  return local.filter(({ unit }) => unit.lane !== 'coord').map((train) => {
    if (waveOffsets[block.id]) {
      if (!train.turns.length) return '';
      return '<g class="svg-feeder ' + visualState(train.unit) + '">'
        + bridge(ctcPath(train.start - 20, trunk, train.start, train.y), 'svg-feeder-line') + '</g>';
    }
    const early = train.unit.id === 'P2-D1' || train === contract;
    const afterWave = train.unit.lane === 'exit' || lateUnits.has(train.unit.id);
    const dispatchX = afterWave ? train.start - 12 : early || !contract ? coord.start + 10 : contract.end;
    const dispatchY = afterWave || (!early && contract) ? trunk : coord.y;
    return '<g class="svg-feeder ' + visualState(train.unit) + '">'
      + bridge(ctcPath(dispatchX, dispatchY, train.start, train.y), 'svg-feeder-line') + '</g>';
  }).join('');
}
function trainPoints(train) {
  const { unit, start, end, y } = train;
  const span = end - start;
  const models = [...unit.crew, ...(unit.nextCrew ? [unit.nextCrew] : [])];
  if (!models.length) models.push(null);
  const waiting = ['waiting', 'ready', 'not_opened'].includes(unit.state);
  const segments = models.map((model, index) => {
    const a = start + span * index / models.length;
    const b = start + span * (index + 1) / models.length;
    const planned = waiting || (unit.nextCrew && index === models.length - 1);
    return '<g ' + crewStyle(model) + '>' + line(a, y, b, y, 'svg-route' + (planned ? ' planned' : '')) + '</g>';
  });
  if (unit.id === 'P1-S3') {
    const a = start + span * .22;
    const b = start + span * .48;
    segments.push(curve('svg-route alert', 'M ' + a + ' ' + y + ' l 5 4 5 -8 5 4 L ' + b + ' ' + y));
    segments.push(curve('svg-route open', 'M ' + b + ' ' + y + ' H ' + end));
  }
  const stops = unit.milestones.map((stage, i) => {
    const x = start + 7 + (span - 14) * i / Math.max(unit.milestones.length - 1, 1);
    const label = stage.id + ' · ' + (stage.label || '里程碑') + (stage.recorded ? '' : ' · 计划');
    return circle(x, y, 2.9, 'svg-point' + (stage.recorded ? ' verified' : ''), label);
  });
  const relay = models.slice(1).map((model, i) => {
    const x = start + span * (i + 1) / models.length;
    return '<g><title>' + escape(models[i] + ' → ' + model + (i + 1 === models.length - 1 && unit.nextCrew ? '（改派）' : ''))
      + '</title><path class="svg-relay" fill="' + crewVar(models[i]) + '" d="M ' + x + ' ' + (y - 5)
      + ' a 5 5 0 0 0 0 10 Z"/><path class="svg-relay" fill="' + crewVar(model) + '" d="M '
      + x + ' ' + (y - 5) + ' a 5 5 0 0 1 0 10 Z"/></g>';
  });
  return segments.join('') + stops.join('') + relay.join('');
}

function renderTrain(train) {
  const { unit, start, end, y, block } = train;
  const labelX = start;
  const caption = unit.phase === 'P4' && (unit.state === 'running' || unit.state === 'coord-running') ? dispatchLabel(unit) : unit.phase === 'Lab' ? short(unit.archive) : unit.lane === 'coord'
    ? (unit.state === 'coord-running' ? '推进中' : unit.phase === 'P3.5-R2' ? '已封板' : '已发布') : { ready: '待发车', running: '施工中' }[unit.state] ?? '';
  const live = ['ready', 'running'].includes(unit.state);
  const labels = highlights[unit.id] ?? [];
  const eventX = labelX + 61;
  return '<g class="svg-unit ' + visualState(unit) + '" role="button" tabindex="0" data-unit="' + unit.id
    + '" aria-label="' + escape(unit.id + ' · ' + unit.title) + '" ' + crewStyle(unit.crew.at(-1)) + '>'
    + rect(labelX - 5, y - 25, Math.min(block.x + block.width - labelX + 2, Math.max(end - labelX + 10, 62)), 32, 'svg-hit', 6)
    + text(labelX, y - 10, 'svg-unit-label', unit.id)
    + (caption ? text(labelX + (unit.phase === 'Lab' ? 57 : live ? 55 : 81)
      + Math.max(0, unit.id.length - (live ? 5 : 8)) * 10, y - 10, 'svg-caption', caption) : '')
    + labels.map(([label, cls], i) => text(eventX + i * 61, y - 10, 'svg-event-label ' + cls, label)).join('')
    + trainPoints(train) + '</g>';
}


function migrationCurves(trains) {
  const byUnit = new Map(trains.map((train) => [train.unit.id, train]));
  return ['Lab A', 'Lab B', 'Lab C'].map((id, i) => {
    const a = byUnit.get(id);
    const b = byUnit.get('P0-S' + (i + 1));
    if (!a || !b || !a.unit.migrate.includes(b.unit.id)) return '';
    const split = a.block.x + a.block.width;
    const path = 'M ' + a.end + ' ' + a.y + ' H ' + (split - 5) + ' l 5 -5 h 9 l 5 5 H ' + b.start;
    return '<g class="svg-migration" data-from="' + id + '" data-to="' + b.unit.id + '"><title>'
      + escape(id + ' → ' + b.unit.id) + '</title>' + bridge(path, 'svg-lab-link') + '</g>';
  }).join('');
}
function futureRail(block) {
  const x = block.x + 14;
  const end = block.x + block.width - 14;
  const y = 185;
  return data.forward.roadmap.map((item, index) =>
    text(x, yFor(y + 39 * index) - 9, 'svg-track-label', item.id + ' · 计划')
    + line(x, yFor(y + 39 * index), end, yFor(y + 39 * index), 'svg-future-line')).join('');
}

function renderDiagram() {
  hideTrainTooltip();
  const chartHeight = yFor(481);
  const blocks = layoutBlocks();
  const last = blocks.at(-1);
  logicalWidth = last.x + last.width;
  const trains = blocks.flatMap(blockTrains);
  const turnouts = trains.flatMap(renderSwitches);
  const future = blocks.find((block) => block.id === 'future');
  scroll.innerHTML = '<svg viewBox="0 0 ' + logicalWidth + ' ' + chartHeight
    + '" xmlns="http://www.w3.org/2000/svg" aria-label="全周期多轨列车运行图">'
    + '<defs><mask id="switch-clearance" maskUnits="userSpaceOnUse" width="' + logicalWidth
    + '" height="' + chartHeight + '"><rect width="' + logicalWidth + '" height="' + chartHeight
    + '" fill="white"/></mask></defs>'
    + renderGrid(blocks, chartHeight) + '<g mask="url(#switch-clearance)">'
    + blocks.map((block) => departurePaths(trains, block)).join('') + migrationCurves(trains)
    + turnouts.map((turn) => turn.bend).join('') + '</g>'
    + trains.map(renderTrain).join('') + turnouts.map((turn) => turn.point).join('')
    + blocks.filter((block) => /^P\d/.test(block.id) && !block.gate)
      .map((block) => gateSignal(block, block.x + block.width - 24, yFor(trackY.get('merge')), false)).join('')
    + (future ? futureRail(future) : '') + '</svg>';
  // Size the chart first: Chromium measures SVG text at the rendered scale.
  chartWidth();
  const clearance = scroll.querySelector('#switch-clearance');
  for (const item of scroll.querySelectorAll('.svg-unit-label, .svg-caption, .svg-event-label')) {
    const box = item.getBBox();
    const cutout = document.createElementNS(scroll.querySelector('svg').namespaceURI, 'rect');
    for (const [name, value] of Object.entries({
      x: box.x - 3, y: box.y - 1, width: box.width + 6, height: box.height + 2, fill: 'black',
    })) cutout.setAttribute(name, value);
    clearance.append(cutout);
  }
  const count = trains.filter(({ unit }) => matches(unit)).length;
  $('#result').textContent = state.phase === 'future' ? '路线图 · 待开通'
    : count + ' / ' + trains.length + ' 个单元' + (filtersActive() ? '符合筛选' : ' · 点选查看列車行路カード');
  const roadmap = $('#roadmap');
  roadmap.hidden = state.phase !== 'future';
  if (!roadmap.hidden) roadmap.innerHTML = '<h3>后续开通计划</h3><ul>'
    + [...data.forward.roadmap.map((item) => ({ ...item, text: item.id + ' · ' + item.title })), ...data.forward.hooks]
      .map((item) => '<li>' + escape(item.text) + ' ' + link(item.path, '归档') + '</li>').join('') + '</ul>';
  chartWidth();
}

let rerenderLinkedViews = () => {};
function selectPackage(value) {
  state.pkg = value;
  $('#packages').value = value;
  renderDiagram();
  rerenderLinkedViews();
}

$('#phases').addEventListener('click', (event) => {
  const button = event.target.closest('[data-phase]');
  if (!button) return;
  state.phase = button.dataset.phase;
  for (const option of $('#phases').children) option.setAttribute('aria-pressed', String(option === button));
  renderDiagram();
  scroll.scrollLeft = 0;
});
$('#crew').addEventListener('change', (event) => {
  state.model = event.target.value;
  renderDiagram();
});
$('#packages').addEventListener('change', (event) => selectPackage(event.target.value));
$('#search').addEventListener('input', (event) => {
  state.query = event.target.value.trim().toLowerCase();
  renderDiagram();
});
function zoom(delta) {
  state.zoom = Math.max(.8, Math.min(1.6, Number((state.zoom + delta).toFixed(1))));
  $('#zoom-value').textContent = Math.round(state.zoom * 100) + '%';
  $('#zoom-out').disabled = state.zoom <= .8;
  $('#zoom-in').disabled = state.zoom >= 1.6;
  chartWidth();
}
$('#zoom-out').addEventListener('click', () => zoom(-.2));
$('#zoom-in').addEventListener('click', () => zoom(.2));
window.addEventListener('resize', chartWidth);
compactDiagram.addEventListener('change', renderDiagram);


const fullHash = (hash) => '<span class="sha-chip"><code data-sha="' + escape(hash) + '" title="'
  + escape(hash) + '">' + short(hash) + '</code><button type="button" data-copy-sha="' + escape(hash)
  + '" aria-label="复制完整 SHA ' + short(hash) + '">复制</button></span>';
const drawerMd = (value) => md(value).replace(/<code class="inline-code">[0-9a-f]{40}<\/code>|\b[0-9a-f]{40}\b/g,
  (token) => fullHash(token.match(/[0-9a-f]{40}/)[0]));

function evidenceList(items) {
  return '<ul class="detail-list">' + items.map(({ text, path, date }) => '<li>'
    + (date ? '<small class="mono">' + escape(date) + '</small>' : '') + drawerMd(text)
    + ' <small>' + link(path, '来源') + '</small></li>').join('') + '</ul>';
}
function detailSection(title, html) {
  return '<section><h3>' + title + '</h3>' + html + '</section>';
}
const field = (label, html) => '<dt>' + label + '</dt><dd>' + html + '</dd>';
function valueOrEmpty(value) {
  return value ? '<code>' + escape(value) + '</code>' : '归档未记载';
}
function openDrawer(unit, selectedMerge) {
  const models = unit.crew.map((model) => '<span class="tag" ' + crewStyle(model) + '>' + model + '</span>');
  if (unit.nextCrew) models.push('<span class="tag" ' + crewStyle(unit.nextCrew) + '>' + unit.nextCrew + (unit.crew.length ? ' · 改派' : ' · 计划') + '</span>');
  const intro = '<div class="drawer-meta"><span class="tag ' + unit.state + '">' + dispatchLabel(unit) + '</span>'
    + '<span>' + drawerMd(unit.wave === 'queue' ? '余项派单' : unit.wave) + '</span></div><h2 id="drawer-title">' + escape(unit.id)
    + '</h2><p class="detail-subtitle">' + escape(unit.title) + '</p>'
    + '<div class="detail-crew">' + (unit.dispatch ?? unit.p4Dispatch ? escape((unit.dispatch ?? unit.p4Dispatch).executor) : models.length ? models.join('<span aria-hidden="true">→</span>') : '归档未标明执乘模型') + '</div>'
    + (unit.dispatch && unit.merges.length && unit.dispatch.next && !unit.dispatch.next.startsWith('无')
      ? '<p>后续　' + escape(unit.dispatch.next) + '</p>' : '')
    + (unit.relay ? '<p>' + drawerMd(unit.relay) + '</p>' : '');
  const { files, insertions, deletions } = unit.shortstat;
  const stat = unit.commits.length
    ? '<code>' + files + ' 文件次　+' + insertions.toLocaleString('zh-CN') + '　−' + deletions.toLocaleString('zh-CN') + '</code>'
    : '暂无提交';
  const route = '<dl class="route-fields">'
    + field('分支', valueOrEmpty(unit.branch))
    + field(['waiting', 'not_opened'].includes(unit.state) ? '拟用工作树' : '工作树', valueOrEmpty(unit.worktree))
    + field('开工基准', unit.base ? fullHash(unit.base) : unit.dispatch ? '开窗时核对集成线' : '待前置合入')
    + (unit.declaredBase && unit.declaredBase !== unit.base ? field('交接基准', fullHash(unit.declaredBase)) : '')
    + (unit.archive ? field('冻结基线', fullHash(unit.archive)) : '')
    + field('Git shortstat', stat) + '</dl>'
    + (unit.commits.length ? '<p><small>按非合并提交累加，同一文件可计多次。'
      + (unit.phase === 'Lab' ? '仅统计原型目录。' : '') + '</small></p>' : '');
  const stages = [...unit.merges, ...(unit.signals ?? [])].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  const mergeSection = stages.length ? detailSection('调度信号与合入', '<ul class="detail-list">'
    + stages.map((merge) => '<li><strong class="' + (selectedMerge === merge.hash ? 'selected' : '') + '">'
      + escape(merge.label) + '</strong>' + fullHash(merge.hash)
      + (merge.kind ? '<small>次父 · ' + fullHash(merge.parents[1]) + '</small>' : '')
      + '<small class="mono">' + escape(merge.date) + '</small></li>').join('') + '</ul>') : '';
  const milestones = unit.milestones.length ? detailSection('停站里程碑', '<ol class="station-timeline">'
    + unit.milestones.map((stage) => '<li><strong class="mono">' + stage.id + '</strong> '
      + (stage.recorded ? '' : '<span class="tag waiting">计划</span> ')
      + drawerMd(stage.label) + '<div class="station-shas">' + stage.hashes.map(fullHash).join('') + '</div></li>').join('') + '</ol>') : '';
  const permissions = unit.owned.length ? detailSection('独占路径与依赖',
    '<ul class="detail-list">' + (unit.phase0Details?.length ? unit.phase0Details : unit.owned).map((item) => '<li>' + drawerMd(item) + '</li>').join('') + '</ul>'
    + (unit.readOnly?.length ? '<p>只读依赖　<code>' + escape(unit.readOnly.join(' · ')) + '</code></p>' : '')) : '';
  const history = detailSection('Git 提交 · ' + unit.commits.length,
    unit.commits.length ? '<ol class="commit-list detail-list" aria-label="Git 提交列表">'
      + [...unit.commits].reverse().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map((entry) => '<li data-commit="' + entry.hash + '"><div>'
        + escape(entry.subject) + '</div>' + fullHash(entry.hash)
        + '<small class="mono">' + escape(entry.date) + ' · ' + escape(entry.author)
        + (entry.shortstat ? ' · ' + entry.shortstat.files + ' 文件 +' + entry.shortstat.insertions
          + ' −' + entry.shortstat.deletions : ' · merge') + '</small></li>').join('') + '</ol>'
      : '<p>' + (unit.state === 'running' ? dispatchLabel(unit) + '，合入后列出提交。' : '等待启动，暂无 Git 提交。') + '</p>');
  const labStats = unit.metrics ? '<p class="counts">Vitest ' + unit.metrics.unit + ' · Playwright '
    + unit.metrics.e2e.join('/') + '</p><small>' + unit.metrics.kind + '</small>' : '';
  const archive = detailSection('归档索引', '<nav>' + unit.links.map(({ path, label }) => link(path, label)).join('') + '</nav>');
  $('#drawer-content').innerHTML = intro + detailSection('行路档案', route) + mergeSection + milestones
    + (unit.decisions.length ? detailSection('调度裁定与移交', evidenceList(unit.decisions)) : '')
    + permissions + (unit.evidence.length ? detailSection('测试与核验记录', labStats + evidenceList(unit.evidence)) : '')
    + archive + history;
  hideTrainTooltip();
  $('#copy-status').textContent = '';
  if (!drawer.open) drawer.showModal();
  drawer.scrollTop = 0;
}


const tooltip = $('#train-tooltip');
let tipTarget = null;
function hideTrainTooltip() {
  tipTarget?.removeAttribute('aria-describedby');
  tipTarget = null;
  tooltip.hidden = true;
}
function showTrainTooltip(trigger) {
  if (!trigger || tipTarget === trigger || drawer.open) return;
  hideTrainTooltip();
  const unit = byId.get(trigger.dataset.unit);
  const latestMerge = unit.merges.at(-1);
  const selected = unit.merges.find(({ hash }) => hash === trigger.dataset.merge);
  const crew = [...unit.crew, ...(unit.nextCrew ? [unit.nextCrew + (unit.crew.length ? '（改派）' : '（计划）')] : [])].join(' → ');
  const { insertions, deletions } = unit.shortstat;
  tooltip.innerHTML = '<strong>' + escape(unit.id + ' · ' + unit.title) + '</strong>'
    + '<p>' + escape(unit.phase === 'Lab' ? '先行原型' : unit.phase) + ' / ' + md(unit.wave === 'queue' ? stateNames[unit.state] : unit.wave) + '</p>'
    + '<p>' + escape(unit.dispatch?.executor || crew || '归档未注明执乘模型') + '</p>'
    + '<div class="tip-stat"><span>+' + insertions.toLocaleString('zh-CN') + ' / −'
    + deletions.toLocaleString('zh-CN') + '</span><span>最近合入 <code>' + short(latestMerge?.hash) + '</code></span></div>'
    + (selected ? '<p>' + escape(selected.label) + ' · <code>' + short(selected.hash) + '</code></p>' : '')
    + '<small>点击打开行路卡 · Enter</small>';
  tooltip.hidden = false;
  tipTarget = trigger;
  trigger.setAttribute('aria-describedby', tooltip.id);
  const frame = tooltip.parentElement.getBoundingClientRect();
  const anchor = trigger.querySelector('.svg-hit').getBoundingClientRect();
  const width = tooltip.offsetWidth;
  const height = tooltip.offsetHeight;
  const clamp = (value, limit) => Math.max(7, Math.min(value, limit - 7));
  const labels = [...scroll.querySelectorAll('.svg-unit-label, .svg-caption, .svg-event-label')]
    .map((label) => label.getBoundingClientRect());
  const candidates = [
    [anchor.left, anchor.bottom + 7], [anchor.left, anchor.top - height - 7],
    [anchor.right + 7, anchor.top - height / 2], [anchor.left - width - 7, anchor.top - height / 2],
  ].map(([x, y]) => {
    const left = clamp(x - frame.left, frame.width - width);
    const top = clamp(y - frame.top, frame.height - height);
    const overlaps = (rect) => left + frame.left < rect.right && left + frame.left + width > rect.left
      && top + frame.top < rect.bottom && top + frame.top + height > rect.top;
    return { left, top, collisions: labels.filter(overlaps).length + (overlaps(anchor) ? labels.length : 0) };
  });
  const { left, top } = candidates.sort((a, b) => a.collisions - b.collisions)[0];
  tooltip.style.left = left + 'px';
  tooltip.style.top = top + 'px';
}
const trainTrigger = (target) => target instanceof Element ? target.closest('[data-unit]') : null;
scroll.addEventListener('pointerover', (event) => {
  if (event.pointerType !== 'touch') showTrainTooltip(trainTrigger(event.target));
});
scroll.addEventListener('pointerout', (event) => {
  if (tipTarget && trainTrigger(event.relatedTarget) !== tipTarget) hideTrainTooltip();
});
scroll.addEventListener('focusin', (event) => showTrainTooltip(trainTrigger(event.target)));
scroll.addEventListener('focusout', hideTrainTooltip);
scroll.addEventListener('scroll', hideTrainTooltip, { passive: true });
window.addEventListener('resize', hideTrainTooltip);

function activateTrain(element) {
  const trigger = element.closest('[data-unit]');
  if (trigger) openDrawer(byId.get(trigger.dataset.unit), trigger.dataset.merge);
}
scroll.addEventListener('click', (event) => activateTrain(event.target));
scroll.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') hideTrainTooltip();
  if ((event.key === 'Enter' || event.key === ' ') && event.target.closest('[data-unit]')) {
    event.preventDefault();
    activateTrain(event.target);
  }
});

drawer.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-copy-sha]');
  if (!button) return;
  const { copySha } = button.dataset;
  let copied = false;
  try {
    await navigator.clipboard.writeText(copySha);
    copied = true;
  } catch {
    const buffer = document.createElement('textarea');
    buffer.value = copySha;
    buffer.className = 'copy-buffer';
    buffer.readOnly = true;
    drawer.append(buffer);
    buffer.select();
    try { copied = document.execCommand('copy'); } catch {}
    buffer.remove();
    button.focus({ preventScroll: true });
  }
  button.textContent = copied ? '已复制' : '复制失败';
  button.classList.toggle('copied', copied);
  $('#copy-status').textContent = copied ? '已复制完整 SHA ' + short(copySha) : '剪贴板暂不可用';
});

$('#drawer-close').addEventListener('click', () => drawer.close());
drawer.addEventListener('click', (event) => {
  if (event.target === drawer && event.clientX < drawer.getBoundingClientRect().left) drawer.close();
});
renderDiagram();
