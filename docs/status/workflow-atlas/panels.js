const modes = { write: '独占', read: '只读', grant: '特批' };
let sliceIndex = data.matrix.length - 1;
const keypad = $('#matrix-slices');
const replay = $('#replay');
replay.max = String(data.timeline.length - 1);
replay.value = String(state.cursor);

function markCurrent(parent, attribute, value) {
  for (const item of parent.querySelectorAll('button')) {
    item.setAttribute(attribute, String(item === value));
  }
}
function switchView(view) {
  const button = $('#views').querySelector('[data-view="' + view + '"]');
  markCurrent($('#views'), 'aria-current', button);
  for (const name of ['diagram', 'matrix', 'protocol']) {
    $('#' + name + '-view').hidden = name !== view;
  }
  if (view === 'diagram') renderDiagram();
  else stopReplay();
}
$('#views').addEventListener('click', (event) => {
  const button = event.target.closest('[data-view]');
  if (button) switchView(button.dataset.view);
});
keypad.innerHTML = data.matrix.map((slice, i) => '<button type="button" data-slice="' + i + '">'
  + slice.id + '</button>').join('');
keypad.addEventListener('click', (event) => {
  const button = event.target.closest('[data-slice]');
  if (!button) return;
  sliceIndex = Number(button.dataset.slice);
  renderMatrix();
});
$('#matrix-table').addEventListener('click', (event) => {
  const button = event.target.closest('button');
  if (button?.dataset.package) {
    selectPackage(state.pkg === button.dataset.package ? '' : button.dataset.package);
    $('#matrix-table').querySelector('[data-package="' + button.dataset.package + '"]').focus();
  }
  if (button?.dataset.unit) openDrawer(byId.get(button.dataset.unit));
});
$('#show-package').addEventListener('click', () => {
  switchView('diagram');
  if (state.phase !== 'all') $('#phases [data-phase="all"]').click();
  scroll.querySelector('.svg-unit.is-match')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  $('#packages').focus({ preventScroll: true });
});
$('#clear-package').addEventListener('click', () => selectPackage(''));

function renderMatrix() {
  const slice = data.matrix[sliceIndex];
  markCurrent(keypad, 'aria-pressed', keypad.children[sliceIndex]);
  const selected = (pkg) => pkg === state.pkg ? ' data-marked="true"' : '';
  $('#matrix-table').innerHTML = '<table><caption class="visually-hidden">' + slice.id + ' 包级锁闭权限</caption>'
    + '<thead><tr><th scope="col">工作树单元</th>'
    + data.packages.map((pkg) => '<th scope="col"' + selected(pkg.id) + '><button type="button" data-package="'
      + pkg.id + '" aria-pressed="' + String(pkg.id === state.pkg) + '">' + pkg.id + '</button></th>').join('')
    + '</tr></thead><tbody>' + slice.rows.map(({ id, cells }) => '<tr><th scope="row"><button type="button" data-unit="'
      + id + '">' + id + '</button></th>' + data.packages.map((pkg) => {
      const mode = cells[pkg.id];
      return '<td' + selected(pkg.id) + ' class="lock-' + (mode ?? 'none') + '">'
        + (mode ? '<span>' + modes[mode] + '</span>' : '<span aria-label="无授权">–</span>') + '</td>';
    }).join('') + '</tr>').join('') + '</tbody></table>';
  const special = slice.rows.filter((row) => Object.values(row.cells).includes('grant')).map(({ id }) => {
    const item = byId.get(id);
    return '<p><strong>' + id + ' 特批范围</strong>　' + md(item.owned.join(' ')) + '</p>';
  }).join('');
  $('#clear-package').hidden = !state.pkg;
  $('#show-package').hidden = !state.pkg;
  $('#matrix-note').innerHTML = '<div class="lock-legend"><span class="lock-write">独占读写</span>'
    + '<span class="lock-read">只读开发依赖</span><span class="lock-grant">单文件特批</span></div>'
    + '<p>' + (state.pkg ? '当前追踪 <code>' + state.pkg + '</code> · 运行图已同步高亮。' : '点击包名联动运行图，点击工作树单元查看授权明细。')
    + ' ' + link(slice.path, '调度矩阵原文') + '</p>' + special
    + '<p>锁文件按总规程处理。各单元的精确排除路径与文件例外见行路卡。</p>';
}
rerenderLinkedViews = renderMatrix;
renderMatrix();

const validations = new Map();
const latest = [];
let lastValidation = null;
let lastBrowser = null;
for (const [index, event] of data.timeline.entries()) {
  if (event.validation) {
    lastValidation = event.validation;
    validations.set(index, event.validation);
    if (lastValidation.e2e) lastBrowser = lastValidation;
  }
  latest.push({ validation: lastValidation, browser: lastBrowser });
}

const replayLast = Number(replay.max);
const chart = { left: 51, right: 961, top: 14, bottom: 145, height: 218, width: 1000 };
const chartTopValue = Math.ceil(latest.at(-1).validation.unit / 200) * 200;
const X = (eventIndex) => chart.left + eventIndex / replayLast * (chart.right - chart.left);
const Y = (total) => chart.bottom - total / chartTopValue * (chart.bottom - chart.top);
const labelPair = (pair) => pair ? pair.join('/') : '—';
let trajectory = 'M ' + X(0) + ' ' + Y(0);
let previousBrowserCount = 0;
const browserJumps = [];
for (const [index, point] of validations) {
  trajectory += ' H ' + X(index) + ' V ' + Y(point.unit);
  if (point.e2e && point.e2e[0] > previousBrowserCount) {
    browserJumps.push({ index, label: labelPair(point.e2e) });
    previousBrowserCount = point.e2e[0];
  }
}
trajectory += ' H ' + X(replayLast);
const boardGeometry = Array.from({ length: chartTopValue / 200 + 1 }, (_, i) => i * 200).map((value) =>
  text(10, Y(value) + 4, 'svg-track-label', value) + line(chart.left, Y(value), chart.right, Y(value), 'svg-grid')).join('');
const phaseTicks = data.phases.map(({ id }) => id).map((phase) => {
  const index = data.timeline.findIndex((event) => event.phase === phase);
  return line(X(index), chart.top, X(index), chart.bottom + 10, 'svg-boundary')
    + text(X(index) + 4, chart.bottom + 17, 'svg-track-label', phase);
}).join('');
// Each badge stays attached to its event by the hash in its title. Stagger dense milestones.
const e2eStrip = browserJumps.map(({ index, label }, i) =>
  '<g class="e2e-badge" transform="translate(' + (chart.left + 16 + i * (chart.right - chart.left - 16) / Math.max(1, browserJumps.length - 1))
  + ' ' + (179 + i % 2 * 19) + ')"><title>' + short(data.timeline[index].hash) + ' · Playwright ' + label + '</title>'
  + '<rect x="-24" y="-10" width="48" height="17" rx="3"/>'
  + text(0, 2, 'e2e-label', label) + '</g>').join('');

function renderTelemetry() {
  const current = data.timeline[state.cursor];
  const { validation, browser } = latest[state.cursor];
  const count = validation?.unit ?? 0;
  const scope = browser ? '最近一次运行 · ' + short(browser.hash) : '暂无执行记录';
  $('#replay-metrics').innerHTML = '<div><b data-metric="vitest">' + count + '</b><span>Vitest</span></div>'
    + '<div title="' + scope + '"><b data-metric="e2e">' + labelPair(browser?.e2e) + '</b><span>Playwright · '
    + (browser?.skipped ? browser.skipped + ' 项按需跳过' : '最近一次') + '</span></div>'
    + '<div><b data-metric="packages">' + current.workspaces.length + '</b><span>工作区包</span></div>';
  $('#telemetry-chart').innerHTML = '<svg viewBox="0 0 ' + chart.width + ' ' + chart.height
    + '" xmlns="http://www.w3.org/2000/svg" aria-label="Vitest 单测阶梯图和 Playwright 跃升节点">'
    + '<defs><clipPath id="replay-clip"><rect x="0" y="0" width="' + (X(state.cursor) + 1) + '" height="' + chart.height
    + '"/></clipPath></defs>' + boardGeometry + phaseTicks
    + curve('history-track', trajectory) + '<g clip-path="url(#replay-clip)">'
    + curve('history-track current', trajectory) + '</g>'
    + line(X(state.cursor), chart.top, X(state.cursor), chart.bottom + 3, 'history-cursor')
    + Array.from(validations, ([index, point]) => '<g class="history-point" data-replay-index="' + index
      + '" role="button" tabindex="0" aria-label="' + point.unit + ' Vitest · ' + short(point.hash) + '">'
      + circle(X(index), Y(point.unit), 8, 'svg-hit') + circle(X(index), Y(point.unit), 3.1, 'history-dot')
      + '<title>' + escape(point.unit + ' · ' + short(point.hash) + (point.e2e ? ' / E2E ' + labelPair(point.e2e) : '')) + '</title></g>').join('')
    + circle(X(state.cursor), Y(count), 5, 'history-current') + text(11, 182, 'svg-track-label', 'E2E') + e2eStrip + '</svg>';
  $('#replay-label').innerHTML = '<span><code>' + short(current.hash) + '</code> ' + escape(current.unitId ?? '')
    + ' · ' + escape(current.label) + '</span><span class="mono">' + escape(current.date.slice(0, 10)) + '</span>';
  replay.setAttribute('aria-valuetext', (current.unitId ?? '基线') + ' · ' + count + ' 项 Vitest · '
    + current.workspaces.length + ' 个包');
  $('#replay-prev').disabled = state.cursor === 0;
  $('#replay-next').disabled = state.cursor === replayLast;
  $('#replay-packages').innerHTML = current.workspaces.length ? current.workspaces.map((pkg) =>
    '<button type="button" data-package="' + pkg + '" aria-pressed="' + (state.pkg === pkg) + '">' + pkg + '</button>').join('')
    : '<span>Monorepo 工作区尚未建立</span>';
}
function setReplay(index) {
  state.cursor = index;
  replay.value = String(index);
  renderTelemetry();
  renderDiagram();
}

const autoplay = $('#replay-auto');
const reducedReplay = window.matchMedia('(prefers-reduced-motion: reduce)');
let replayTimer = null;
function stopReplay() {
  if (replayTimer !== null) window.clearInterval(replayTimer);
  replayTimer = null;
  autoplay.textContent = '▶ 自动回放';
  autoplay.setAttribute('aria-pressed', 'false');
}
autoplay.addEventListener('click', () => {
  if (replayTimer !== null) {
    stopReplay();
    return;
  }
  if (reducedReplay.matches) {
    setReplay(replayLast);
    return;
  }
  if (state.cursor === replayLast) setReplay(0);
  autoplay.textContent = '⏸ 暂停';
  autoplay.setAttribute('aria-pressed', 'true');
  replayTimer = window.setInterval(() => {
    setReplay(state.cursor + 1);
    if (state.cursor === replayLast) stopReplay();
  }, 220);
});
reducedReplay.addEventListener('change', (event) => {
  if (event.matches && replayTimer !== null) {
    stopReplay();
    setReplay(replayLast);
  }
});
function scrubTo(index) {
  stopReplay();
  setReplay(index);
}

replay.addEventListener('input', () => scrubTo(Number(replay.value)));
$('#replay-prev').addEventListener('click', () => scrubTo(state.cursor - 1));
$('#replay-next').addEventListener('click', () => scrubTo(state.cursor + 1));
function chartSelection(event) {
  const point = event.target.closest('[data-replay-index]');
  if (!point) return;
  scrubTo(Number(point.dataset.replayIndex));
  if (event.type === 'keydown') {
    const replacement = $('#telemetry-chart').querySelector('[data-replay-index="' + point.dataset.replayIndex + '"]');
    replacement.focus();
  }
}
$('#telemetry-chart').addEventListener('click', chartSelection);
$('#telemetry-chart').addEventListener('keydown', (event) => {
  if (event.key !== 'Enter' && event.key !== ' ') return;
  event.preventDefault();
  chartSelection(event);
});
$('#replay-packages').addEventListener('click', (event) => {
  const button = event.target.closest('[data-package]');
  if (button) selectPackage(state.pkg === button.dataset.package ? '' : button.dataset.package);
});
rerenderLinkedViews = () => {
  renderMatrix();
  for (const button of $('#replay-packages').querySelectorAll('button')) {
    button.setAttribute('aria-pressed', String(button.dataset.package === state.pkg));
  }
};
renderTelemetry();

const { commits, merges, relays, parallelMean, parallelPeak } = data.kpis;

$('#global-metrics').innerHTML = [
  ['单元', data.units.length], ['独立提交', commits], ['合入道岔', merges], ['跨模接力', relays],
  ['Vitest', latest.at(-1).validation.unit], ['最近 E2E', labelPair(latest.at(-1).browser?.e2e)],
].map(([label, value]) => '<div><span>' + label + '</span><b>' + value + '</b></div>').join('');

const statistic = (label, value, scope) =>
  '<div><span>' + label + '</span><b class="mono">' + value + '</b><small>' + scope + '</small></div>';
$('#protocol-health').textContent = data.snapshot.summary;
$('#protocol-stats').innerHTML = [
  statistic('累计独立提交', commits, '原型目录与 ' + data.units.length + ' 单元 · 去重非合并提交'),
  statistic('集成合入道岔', merges, '集成线、主线验收与收尾'),
  statistic('跨模型接力', relays, '已记载且已执行的模型转换'),
  statistic('平均 / 峰值并行路数', parallelMean + ' / ' + parallelPeak, '四个锁闭切面的派单路数'),
  statistic('全仓单测', latest.at(-1).validation.unit, '主控最近一次复跑'),
  statistic('最近 Playwright', labelPair(latest.at(-1).browser.e2e), '浏览器复跑 · ' + short(latest.at(-1).browser.hash)),
].join('');
$('#protocol-rules').innerHTML = data.rules.map((rule) => '<li>' + md(rule.text) + '</li>').join('');
$('#protocol-source').innerHTML = link(data.rules[0].path, '交接总规程及 95% 停机流程') + ' · ' + link(data.snapshot.path, '项目状态');
