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
  .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
const link = (path, label) => '<a href="../../' + escape(path) + '">' + escape(label) + ' ↗</a>';
const crewVar = (model) => model ? 'var(--' + model.toLowerCase() + ')' : 'var(--quiet)';
const crewStyle = (model) => 'style="--crew:' + crewVar(model) + '"';
const stateNames = {
  archived: '原型已归档', published: '主控已交付', merged: '已合入验收',
  partial: '已分段合入', waiting: '等待前置', 'coord-running': '主控接力中',
};
const blockDefs = [
  { id: 'Lab', title: '先行原型', note: '東京 / 梅田 / 新宿', width: 156 },
  ...data.phases.map((phase, i) => ({
    ...phase, title: 'PHASE 0' + i, note: phase.title, width: [232, 255, 327][i],
  })),
  { id: 'future', title: 'PHASE 03–06', note: '远景预留 · 蓝图', width: 139 },
];
const tracks = [
  ['coord', '主控', 89], ['merge', '集成线', 119], ['contract', '契约 W0', 159],
  ['parallel-1', 'W1 / 01', 202], ['parallel-2', 'W1 / 02', 245],
  ['parallel-3', 'W1 / 03', 288], ['parallel-4', '并行 / 04', 331],
  ['exit', '收官 W2', 374], ['lab', 'Lab 试验道', 444],
];
const trackY = new Map(tracks.map(([id, , y]) => [id, y]));
const highlights = {
  'P1-S3': [['R2 抑止', 'rescue'], ['R3 救援', 'open']],
  'P2-S2': [['CR-01 特批', '']],
  'P2-D1': [['M1 先行', ''], ['M2/M3', 'open']],
  'P2-W2': [['等待 M3.1', '']],
};
const searchable = new Map(data.units.map((unit) => [unit.id, JSON.stringify(unit).toLowerCase()]));
const matches = (unit) => (!state.model || (state.model === 'relay' ? unit.crew.length > 1 :
  unit.crew.includes(state.model) || unit.nextCrew === state.model))
  && (!state.pkg || unit.touched.includes(state.pkg) || unit.packages.includes(state.pkg))
  && (!state.query || searchable.get(unit.id).includes(state.query));
const filtersActive = () => Boolean(state.model || state.pkg || state.query);
const wasReached = (unit) => {
  if (unit.phase === 'Lab') return true;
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

$('#gates').innerHTML = data.phases.map((phase, index) =>
  '<div class="gate ' + (phase.gate ? '' : 'waiting') + '"><i aria-hidden="true"></i><span>GATE '
  + index + ' · ' + (phase.gate ? '通过' : '等待') + '</span></div>').join('');
$('#snapshot').textContent = data.snapshot.at.slice(0, 10) + ' / ' + short(data.snapshot.hash);
$('#packages').insertAdjacentHTML('beforeend', data.packages.map((pkg) =>
  '<option value="' + escape(pkg.id) + '">' + escape(pkg.id) + '</option>').join(''));

function line(x, y, endX, endY, css) {
  return '<line x1="' + x + '" y1="' + y + '" x2="' + endX + '" y2="' + endY + '" class="' + css + '"/>';
}
function text(x, y, css, value) {
  return '<text x="' + x + '" y="' + y + '" class="' + css + '">' + escape(value) + '</text>';
}
function rect(x, y, width, height, css) {
  return '<rect x="' + x + '" y="' + y + '" width="' + width + '" height="' + height + '" class="' + css + '"/>';
}
function curve(css, path) {
  return '<path class="' + css + '" d="' + path + '"/>';
}
function circle(x, y, radius, css, title = '') {
  return '<circle cx="' + x + '" cy="' + y + '" r="' + radius + '" class="' + css + '">'
    + (title ? '<title>' + escape(title) + '</title>' : '') + '</circle>';
}

const axis = 95;
const compactDiagram = window.matchMedia('(max-width: 570px)');
const yFor = (y) => compactDiagram.matches ? Math.round(62 + (y - 62) * .82) : y;
let logicalWidth = 0;
function layoutBlocks() {
  let x = axis;
  return blockDefs.filter((block) => state.phase === 'all' || state.phase === block.id).map((block) => {
    const width = state.phase === 'all' ? block.width : Math.max(block.width, 326);
    const result = { ...block, x, width };
    x += width;
    return result;
  });
}

function chartWidth() {
  const visible = scroll.clientWidth;
  const single = state.phase !== 'all';
  const base = single ? Math.min(visible, Math.max(550, logicalWidth)) : Math.max(visible, logicalWidth);
  const target = Math.round((single ? Math.max(base, logicalWidth) : base) * state.zoom);
  scroll.querySelector('svg').style.width = target + 'px';
}

function renderGrid(blocks, chartHeight) {
  const grid = [rect(0, 0, axis, chartHeight, 'svg-axis')];
  grid.push(text(13, 36, 'svg-track-label', '股道 / TRACK'));
  for (const [id, label, row] of tracks) {
    const y = yFor(row);
    grid.push(text(13, y + 4, 'svg-track-label', label));
    if (id !== 'merge') grid.push(line(0, y + 10, axis, y + 10, 'svg-row'));
  }
  for (const [index, block] of blocks.entries()) {
    const { x, width } = block;
    grid.push(rect(x, 0, width, chartHeight, 'svg-phase' + (index % 2 ? ' alt' : '')));
    for (let offset = 17; offset < width; offset += 18) {
      grid.push(line(x + offset, 61, x + offset, chartHeight, 'svg-grid'));
    }
    for (const [id, , row] of tracks) {
      const y = yFor(row);
      if (id !== 'merge' && id !== 'lab') grid.push(line(x, y + 10, x + width, y + 10, 'svg-row'));
    }
    grid.push(line(x, 0, x, chartHeight, 'svg-boundary'), line(x, 61, x + width, 61, 'svg-boundary'));
    grid.push(text(x + 13, 28, 'svg-phase-label', block.title));
    grid.push(text(x + 13, 46, 'svg-phase-note', block.note));
    if (block.id === 'Lab' || block.id === 'future') {
      grid.push(line(x + 8, yFor(119), x + width - 8, yFor(119), 'svg-future-line'));
    } else {
      grid.push(line(x, yFor(119), x + width, yFor(119), 'svg-base'));
    }
  }
  return grid.join('');
}

function blockTrains(block) {
  const units = data.units.filter((unit) => unit.phase === block.id);
  const merges = units.flatMap((unit) => unit.merges).sort((a, b) =>
    timelineIndex.get(a.hash) - timelineIndex.get(b.hash));
  const turnX = new Map(merges.map((merge, i) => [
    merge.hash, Math.round(block.x + 99 + i * (block.width - 115) / Math.max(1, merges.length - 1)),
  ]));
  return units.map((unit, i) => {
    const y = yFor(unit.phase === 'Lab' ? 407 + i * 28 : trackY.get(unit.lane));
    const turns = unit.merges.map((merge) => ({ ...merge, x: turnX.get(merge.hash) }));
    const end = turns.at(-1)?.x ?? block.x + block.width - 17;
    const start = Math.min(end - 70, block.x + (unit.lane === 'exit' ? 63 : 17));
    return { unit, start, end, y, turns, block };
  });
}

function renderSwitches(train) {
  const { unit, start, end, y, turns } = train;
  const trunk = yFor(119);
  const visibility = visualState(unit);
  return turns.map((merge) => {
    const reachedEnd = unit.nextCrew ? start + (end - start) * unit.crew.length / (unit.crew.length + 1) : end;
    const origin = Math.min(reachedEnd, Math.max(start + 14, merge.x - 19));
    const path = 'M ' + origin + ' ' + y + ' C ' + (origin + 16) + ' ' + y
      + ' ' + (merge.x - 13) + ' ' + trunk + ' ' + merge.x + ' ' + trunk;
    const timing = state.cursor < timelineIndex.get(merge.hash) ? ' replay-off' : '';
    const signal = merge.label.includes('CR-01') ? ' grant' : merge.kind === 'gate' ? ' gate' : '';
    const name = unit.id + ' · ' + merge.label + ' · ' + short(merge.hash);
    return {
      bend: '<g class="svg-turn ' + visibility + timing + '" ' + crewStyle(unit.crew.at(-1)) + '>'
        + curve('svg-switch', path) + '</g>',
      point: '<g class="svg-merge ' + visibility + timing + '" role="button" tabindex="0" data-unit="' + unit.id
        + '" data-merge="' + merge.hash + '" aria-label="' + escape(name) + '"><title>' + escape(name) + '</title>'
        + circle(merge.x, trunk, 8, 'svg-hit') + '<rect x="' + (merge.x - 3.2) + '" y="' + (trunk - 3.2) + '" width="6.4" height="6.4" class="svg-merge-dot'
        + signal + '" transform="rotate(45 ' + merge.x + ' ' + trunk + ')"/></g>',
    };
  });
}

function trainPoints(train) {
  const { unit, start, end, y } = train;
  const span = end - start;
  const models = [...unit.crew, ...(unit.nextCrew ? [unit.nextCrew] : [])];
  if (!models.length) models.push(null);
  const waiting = unit.state === 'waiting';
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
  const labelX = block.x + 14;
  const caption = unit.phase === 'Lab' ? short(unit.archive) : unit.lane === 'coord'
    ? (unit.state === 'coord-running' ? '接力中' : '已发布') : '';
  const labels = highlights[unit.id] ?? [];
  const eventX = labelX + (unit.id === 'P1-S3' ? 61 : 68);
  return '<g class="svg-unit ' + visualState(unit) + '" role="button" tabindex="0" data-unit="' + unit.id
    + '" aria-label="' + escape(unit.id + ' · ' + unit.title) + '" ' + crewStyle(unit.crew.at(-1)) + '>'
    + '<title>' + escape(unit.title) + '</title>'
    + rect(labelX - 4, y - 24, Math.max(end - labelX + 9, 77), 29, 'svg-hit')
    + text(labelX, y - 10, 'svg-unit-label', unit.id)
    + (caption ? text(labelX + (unit.phase === 'Lab' ? 57 : 80), y - 10, 'svg-caption', caption) : '')
    + labels.map(([label, cls], i) => text(eventX + i * 61, y - 10, 'svg-event-label ' + cls, label)).join('')
    + trainPoints(train) + '</g>';
}

function migrationCurves(trains) {
  const tracks = new Map(trains.map((train) => [train.unit.id, train]));
  return trains.filter((train) => train.unit.migrate).flatMap((train) => train.unit.migrate.map((id) => {
    const b = tracks.get(id);
    if (!b) return '';
    const x = train.end;
    return '<g><title>' + escape(train.unit.id + ' → ' + id) + '</title>'
      + curve('svg-lab-link', 'M ' + x + ' ' + train.y + ' C ' + (x + 23) + ' ' + train.y
      + ' ' + (b.start - 9) + ' ' + b.y + ' ' + b.start + ' ' + b.y) + '</g>';
  })).join('');
}

function futureRail(block) {
  const x = block.x + 14;
  const end = block.x + block.width - 14;
  const y = 202;
  return data.forward.roadmap.map((item, index) =>
    text(x, yFor(y + 42 * index) - 9, 'svg-track-label', item.id + ' · 计划')
    + line(x, yFor(y + 42 * index), end, yFor(y + 42 * index), 'svg-future-line')).join('');
}

function renderDiagram() {
  const chartHeight = yFor(479);
  const blocks = layoutBlocks();
  const last = blocks.at(-1);
  logicalWidth = last.x + last.width;
  const trains = blocks.flatMap(blockTrains);
  const turnouts = trains.flatMap(renderSwitches);
  const future = blocks.find((block) => block.id === 'future');
  scroll.innerHTML = '<svg viewBox="0 0 ' + logicalWidth + ' ' + chartHeight
    + '" xmlns="http://www.w3.org/2000/svg" aria-label="全周期多轨列车运行图">'
    + renderGrid(blocks, chartHeight) + migrationCurves(trains) + turnouts.map((turn) => turn.bend).join('')
    + trains.map(renderTrain).join('') + turnouts.map((turn) => turn.point).join('')
    + (future ? futureRail(future) : '') + '</svg>';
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

function evidenceList(items) {
  return '<ul class="detail-list">' + items.map(({ text, path, date }) => '<li>'
    + (date ? '<small class="mono">' + escape(date) + '</small>' : '') + md(text)
    + ' <small>' + link(path, '来源') + '</small></li>').join('') + '</ul>';
}
function detailSection(title, html) {
  return '<section><h3>' + title + '</h3>' + html + '</section>';
}
const fullHash = (hash) => '<code data-sha="' + escape(hash) + '">' + escape(hash) + '</code>';
const field = (label, html) => '<dt>' + label + '</dt><dd>' + html + '</dd>';
function valueOrEmpty(value) {
  return value ? '<code>' + escape(value) + '</code>' : '归档未记载';
}
function openDrawer(unit, selectedMerge) {
  const models = unit.crew.map((model) => '<span class="tag" ' + crewStyle(model) + '>' + model + '</span>');
  if (unit.nextCrew) models.push('<span class="tag" ' + crewStyle(unit.nextCrew) + '>' + unit.nextCrew + ' · 改派</span>');
  const intro = '<div class="drawer-meta"><span class="tag ' + unit.state + '">' + stateNames[unit.state] + '</span>'
    + '<span>' + md(unit.wave) + '</span></div><h2 id="drawer-title">' + escape(unit.id)
    + '</h2><p class="detail-subtitle">' + escape(unit.title) + '</p>'
    + '<div class="detail-crew">' + (models.length ? models.join('<span aria-hidden="true">→</span>') : '归档未标明执乘模型') + '</div>'
    + (unit.relay ? '<p>' + escape(unit.relay) + '</p>' : '');
  const { files, insertions, deletions } = unit.shortstat;
  const stat = unit.commits.length
    ? '<code>' + files + ' 文件次　+' + insertions.toLocaleString('zh-CN') + '　−' + deletions.toLocaleString('zh-CN') + '</code>'
    : '暂无提交';
  const route = '<dl class="route-fields">'
    + field('分支', valueOrEmpty(unit.branch))
    + field(unit.state === 'waiting' ? '拟用工作树' : '工作树', valueOrEmpty(unit.worktree))
    + field('开工基准', unit.base ? fullHash(unit.base) : '待前置合入')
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
  const milestones = unit.milestones.length ? detailSection('停站里程碑', '<ul class="detail-list">'
    + unit.milestones.map((stage) => '<li><strong class="mono">' + stage.id + '</strong> '
      + (stage.recorded ? '' : '<span class="tag waiting">计划</span> ')
      + md(stage.label) + stage.hashes.map(fullHash).join('') + '</li>').join('') + '</ul>') : '';
  const permissions = unit.owned.length ? detailSection('独占路径与依赖',
    '<ul class="detail-list">' + (unit.phase0Details?.length ? unit.phase0Details : unit.owned).map((item) => '<li>' + md(item) + '</li>').join('') + '</ul>'
    + (unit.readOnly?.length ? '<p>只读依赖　<code>' + escape(unit.readOnly.join(' · ')) + '</code></p>' : '')) : '';
  const history = detailSection('Git 提交 · ' + unit.commits.length,
    unit.commits.length ? '<ol class="commit-list detail-list" aria-label="Git 提交列表">'
      + [...unit.commits].reverse().sort((a, b) => Date.parse(b.date) - Date.parse(a.date)).map((entry) => '<li data-commit="' + entry.hash + '"><div>'
        + escape(entry.subject) + '</div>' + fullHash(entry.hash)
        + '<small class="mono">' + escape(entry.date) + ' · ' + escape(entry.author)
        + (entry.shortstat ? ' · ' + entry.shortstat.files + ' 文件 +' + entry.shortstat.insertions
          + ' −' + entry.shortstat.deletions : ' · merge') + '</small></li>').join('') + '</ol>'
      : '<p>等待启动，暂无 Git 提交。</p>');
  const labStats = unit.metrics ? '<p class="counts">Vitest ' + unit.metrics.unit + ' · Playwright '
    + unit.metrics.e2e.join('/') + '</p><small>' + unit.metrics.kind + '</small>' : '';
  const archive = detailSection('归档索引', '<nav>' + unit.links.map(({ path, label }) => link(path, label)).join('') + '</nav>');
  $('#drawer-content').innerHTML = intro + detailSection('行路档案', route) + mergeSection + milestones
    + (unit.decisions.length ? detailSection('调度裁定与移交', evidenceList(unit.decisions)) : '')
    + permissions + (unit.evidence.length ? detailSection('测试与核验记录', labStats + evidenceList(unit.evidence)) : '')
    + archive + history;
  if (!drawer.open) drawer.showModal();
  drawer.scrollTop = 0;
}

function activateTrain(element) {
  const trigger = element.closest('[data-unit]');
  if (trigger) openDrawer(byId.get(trigger.dataset.unit), trigger.dataset.merge);
}
scroll.addEventListener('click', (event) => activateTrain(event.target));
scroll.addEventListener('keydown', (event) => {
  if ((event.key === 'Enter' || event.key === ' ') && event.target.closest('[data-unit]')) {
    event.preventDefault();
    activateTrain(event.target);
  }
});
$('#drawer-close').addEventListener('click', () => drawer.close());
drawer.addEventListener('click', (event) => {
  if (event.target === drawer && event.clientX < drawer.getBoundingClientRect().left) drawer.close();
});
renderDiagram();
