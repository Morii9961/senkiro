import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { execFileSync } from 'node:child_process';
import {
  phaseFiles, labScores, statusFile, protocolFile, planFile, coordHandoff, labs, phases,
  validationPoints, matrixSlices, readOnly, sectionRefs, roundTwoMerges, roundTwoChecks,
  roundTwoEnd, roundThreeFork, roundThreeBoard, roundThreeDir, roundThreeV1Dir, roundThreeV1Units, roundThreeV2Merges,
  roundThreeV3Board, roundThreeV3Dir, roundThreeV3Merges, roundThreeEnd,
  phaseFourBoard, phaseFourDir, phaseFourFork, phaseFourMerges, phaseFourSyncs,
} from './atlas-sources.mjs';

const directory = import.meta.dirname;
const root = resolve(directory, '../../..');
const check = process.argv.includes('--check');
const git = (...args) => execFileSync('git', ['-c', 'core.quotePath=false', ...args], {
  cwd: root,
  encoding: 'utf8',
  maxBuffer: 16 * 1024 * 1024,
  env: { ...process.env, LC_ALL: 'C', GIT_OPTIONAL_LOCKS: '0' },
}).trim();

function requireFact(value, message) {
  if (!value) throw new Error(message);
  return value;
}

const revisions = new Map();
function sha(ref) {
  if (!revisions.has(ref)) revisions.set(ref, git('rev-parse', '--verify', ref + '^{commit}'));
  return revisions.get(ref);
}
const snapshot = sha(git('log', '-1', '--topo-order', '--format=%H', 'HEAD', '--',
  'docs/dispatch/phase-2/ops-workflow-atlas-brief.md', ...Object.values(phaseFiles), statusFile, roundThreeBoard, roundThreeV3Board, phaseFourBoard));
const docs = new Map();
function document(path) {
  if (!docs.has(path)) docs.set(path, git('show', snapshot + ':' + path).replaceAll('\r\n', '\n'));
  return docs.get(path);
}

const markdown = Object.fromEntries(Object.entries(phaseFiles).map(([phase, path]) => [phase, document(path)]));
const phaseKey = (id) => requireFact(id.match(/^P([\d.]+)-/)?.[1], 'Phase of ' + id);
const status = JSON.parse(document(statusFile));
const hashFormat = '%H%x1f%P%x1f%aI%x1f%an%x1f%s';
function commit(line) {
  const [hash, parents, date, author, subject] = line.split('\x1f');
  return { hash, parents: parents ? parents.split(' ') : [], date, author, subject };
}
// Resolve repeated abbreviated merge references against a single snapshot.
const known = new Map();
for (const line of git('log', '--format=' + hashFormat, snapshot).split('\n')) {
  const entry = commit(line);
  known.set(entry.hash, entry);
  const prefix = entry.hash.slice(0, 7);
  if (!revisions.has(prefix)) revisions.set(prefix, entry.hash);
  else if (revisions.get(prefix) !== entry.hash) revisions.set(prefix, null);
}
for (const [key, value] of revisions) if (!value) revisions.delete(key);
const show = (ref) => known.get(ref) ?? known.get(revisions.get(ref)) ?? commit(git('show', '-s', '--format=' + hashFormat, ref));

function linesOf(text) {
  return text.split('\n');
}

function section(text, heading) {
  const lines = linesOf(text);
  const start = lines.findIndex((line) => heading.test(line));
  requireFact(start >= 0, 'Missing source section ' + heading);
  const level = lines[start].match(/^#+/)[0].length;
  const next = lines.findIndex((line, index) => index > start && new RegExp('^#{1,' + level + '} ').test(line));
  return lines.slice(start + 1, next < 0 ? undefined : next).filter((line) => /^[-|]/.test(line));
}

const unique = (values) => [...new Set(values)];
const workspacePaths = (tree) => git('ls-tree', '-r', '--name-only', tree, '--', 'packages', 'apps')
  .split('\n').filter((path) => /^(packages|apps)\/[^/]+\/package\.json$/.test(path))
  .map((path) => path.replace(/\/package\.json$/, ''));
const packages = workspacePaths(snapshot).map((path) => ({ id: path.split('/')[1], path }));
const zero = { files: 0, insertions: 0, deletions: 0 };
const addStat = (totals, stat) => Object.fromEntries(Object.keys(zero).map((key) => [key, totals[key] + stat[key]]));
const touched = (paths) => packages.filter((pkg) => paths.some((path) => path.startsWith(pkg.path + '/'))).map((pkg) => pkg.id);

function stats(text) {
  return {
    files: Number(text.match(/(\d+) files? changed/)?.[1] ?? 0),
    insertions: Number(text.match(/(\d+) insertions?\(\+\)/)?.[1] ?? 0),
    deletions: Number(text.match(/(\d+) deletions?\(-\)/)?.[1] ?? 0),
  };
}

function history(args, path = '') {
  const scope = path ? ['--', path] : [];
  const log = git('log', '--topo-order', '--reverse', '--format=%x1e' + hashFormat,
    '--shortstat', ...args, ...scope);
  return log.split('\x1e').filter((part) => part.trim()).map((part) => {
    const [line, ...shortstat] = linesOf(part.trim());
    const entry = commit(line);
    return { ...entry, shortstat: entry.parents.length < 2 ? stats(shortstat.join('\n')) : null };
  });
}

const firstParent = (range) => git('log', '--first-parent', '--reverse', '--format=%H', range).split('\n');
const ancestry = new Set(firstParent(snapshot));
for (const phase of phases.filter((item) => item.gate)) {
  const gate = sha(phase.gate);
  requireFact(ancestry.has(gate), 'Exit gate must be on the snapshot first-parent chain: ' + phase.gate);
  for (const hash of firstParent(gate + '^1..' + gate + '^2')) ancestry.add(hash);
}
// Later releases of a closed phase (e.g. P3.5 follow-ups after its exit gate) are unit-level
// 'gate' merges into main; bring in the integration line each one published as well.
for (const ref of phases.flatMap(({ units }) => units.flatMap(([, , , , entries]) =>
  entries.filter(([, , kind]) => kind === 'gate').map(([gateRef]) => gateRef)))) {
  const gate = sha(ref);
  if (!ancestry.has(gate)) continue;
  for (const hash of firstParent(gate + '^1..' + gate + '^2')) ancestry.add(hash);
}
for (const hash of firstParent(sha('a489c20') + '..' + sha(roundTwoEnd))) ancestry.add(hash);
for (const hash of firstParent(sha(roundThreeFork) + '..' + sha(roundThreeEnd))) ancestry.add(hash);
const labRows = linesOf(document(labScores));

function labUnit(meta) {
  const row = requireFact(labRows.find((line) => line.startsWith('| **' + meta.id + '** |')), meta.id);
  const [, , , archive, title, evidence, migration] = row.split('|').map((cell) => cell.trim());
  const freeze = requireFact(archive.match(/\x60([0-9a-f]+)\x60/)?.[1], 'Lab archive SHA: ' + meta.id);
  const branch = 'lab/' + meta.folder;
  const branchHistory = git('log', '--format=%H', branch).split('\n');
  const tip = show(freeze);
  const commits = history(['--full-history', tip.hash], 'labs/' + meta.folder);
  const firstPathChange = requireFact(commits.find((entry) => entry.parents.length === 1), meta.id + ' history');
  const counts = [...evidence.matchAll(/(?:Vitest|Playwright)\s+\x60(\d+)\/(\d+)\x60/g)];
  const vitest = evidence.match(/Vitest\s+\x60(\d+)/)?.[1];
  const e2e = counts.find((entry) => entry[0].startsWith('Playwright'));
  const partialE2E = evidence.match(/E2E\s+\x60(\d+)\x60 项中 \x60(\d+)\x60/);
  return {
    id: meta.id, phase: 'Lab', lane: 'lab', wave: '原型归档', state: 'archived', title, branch,
    base: firstPathChange.parents[0], archive: tip.hash, starts: firstPathChange.hash,
    worktree: meta.worktree ?? null, crew: meta.crew, relay: meta.modelEvidence ?? null,
    merges: [], commits, shortstat: commits.reduce((sum, c) => addStat(sum, c.shortstat ?? zero), zero),
    touched: [], packages: unique([...migration.matchAll(/@senkiro\/([a-z-]+)/g)].map((match) => match[1])),
    migrate: meta.migrate, milestones: [], owned: [],
    decisions: [{ text: '迁移 → ' + migration, path: labScores }],
    metrics: { unit: Number(vitest), e2e: e2e ? [Number(e2e[1]), Number(e2e[2])] : [Number(partialE2E[2]), Number(partialE2E[1])], kind: '原型自报 · 归档未复跑' },
    evidence: [{ text: evidence, path: labScores }],
    links: [{ path: labScores, label: '原型评分与迁移归档' }],
  };
}

function repoLink(relative, phase) {
  return resolve(root, 'docs/dispatch/phase-' + phase, relative).slice(root.length + 1).replaceAll('\\', '/');
}

function dispatchRow(phase, id) {
  const line = linesOf(markdown[phase]).find((row) => row.startsWith('|') && row.includes('**' + id + '**'));
  if (!line) return null;
  const cells = line.split('|').slice(1, -1).map((cell) => cell.trim());
  const links = [...cells.at(-1).matchAll(/\[([^\]]+)\]\(([^)#]+)(?:#[^)]*)?\)/g)]
    .map((match) => ({ path: repoLink(match[2], phase), label: match[1] === 'brief' ? '派单书' : match[1] }));
  return phase === 0
    ? { branch: cells[4].match(/\x60([^\x60]+)\x60/)?.[1], owned: cells[5], wave: cells[0], links, status: cells[2] }
    : { branch: cells[3].match(/\x60([^\x60]+)\x60/)?.[1], worktree: cells[4].match(/\x60([^\x60]+)\x60/)?.[1], owned: cells[5], wave: cells[0], links, status: cells[6] };
}

function milestoneEvidence(brief, report, commits) {
  const stages = new Map();
  for (const [path, isReport] of [[brief, false], [report, true]]) {
    if (!path) continue;
    for (const line of linesOf(document(path))) {
      const item = line.match(isReport
        ? /^(?:#{2,4}\s+|\|\s*)\**(M[0-4](?:\.[0-9]+)?)(?![\d.])\b\s*([^|\n]*)/
        : /^(?:#{2,5}\s+|- \*\*|\*\*)\**(?:Milestone\s+|M)([0-4](?:\.[0-9]+)?)\b\s*([^|\n]*)/);
      if (!item) continue;
      const id = isReport ? item[1] : 'M' + item[1];
      const prior = stages.get(id);
      if (isReport && prior && /^\|\s*M[0-4]\s+/.test(line) && /首屏|中位|投影间距|首屏标签/.test(line)) continue;
      const hashes = [...line.matchAll(/\x60([0-9a-f]{7,40})\x60/g)].map((match) => match[1])
        .map((hash) => commits.find((entry) => entry.hash.startsWith(hash))?.hash).filter(Boolean);
      const label = item[2].replace(/^[\s：:·*]+|[\s*]+$/g, '');
      stages.set(id, {
        id, label: prior?.label || label, path: prior?.path ?? path,
        hashes: unique([...(prior?.hashes ?? []), ...hashes]), recorded: isReport || Boolean(prior?.recorded),
      });
    }
  }
  for (const entry of commits) {
    const match = entry.subject.match(/\bM[0-4](?:\.[0-9]+)?\b/);
    if (!match) continue;
    const id = match[0];
    const prior = stages.get(id) ?? { id, label: '', path: report ?? brief, hashes: [] };
    stages.set(id, { ...prior, hashes: unique([...prior.hashes, entry.hash]), recorded: true });
  }
  return [...stages.values()].sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }));
}

function phaseUnit(phase, entry, isClosed) {
  const [role, title, crew, lane, entries, meta = {}] = entry;
  const id = 'P' + phase + '-' + role;
  // Phase 4 keeps its dispatch metadata in board.json, not in README tables.
  const row = phase === '4' ? null : dispatchRow(phase, id);
  const links = [...(row?.links ?? []), ...(meta.extras ?? []).map(([path, label]) => ({ path, label }))];
  if (meta.brief) links.unshift({ path: meta.brief, label: '契约规范' });
  const phaseSource = phaseFiles[phase];
  links.push({ path: phaseSource, label: '阶段调度归档' });
  const sources = [...new Map(links.map((link) => [link.path, link])).values()];
  const report = links.find(({ path }) => path.startsWith('docs/dispatch/reports/'))?.path;
  const reportText = report ? document(report) : '';
  const brief = links[0]?.path;
  const branch = meta.branch ?? row?.branch ?? ('integration/phase-' + phase);

  const changes = [];
  const merges = entries.map(([ref, label, kind = 'unit']) => {
    const head = show(ref);
    requireFact(ancestry.has(head.hash) && head.parents.length === 2, 'Unverified integration merge ' + ref);
    const [left, right] = head.parents;
    if (kind === 'unit') {
      changes.push(...history([left + '..' + right]));
    }
    const packages = touched(git('diff', '--name-only', left, head.hash).split('\n'));
    return { ...head, kind, label, packages };
  });

  for (const ref of meta.coords ?? []) {
    const entry = show(ref);
    requireFact(ancestry.has(entry.hash), 'Unverified coordinator commit ' + ref);
    changes.push({ ...entry, shortstat: stats(git('show', '--format=', '--shortstat', entry.hash)) });
  }
  const commits = [...new Map(changes.map((item) => [item.hash, item])).values()];
  const initial = commits[0];
  const declaredBase = reportText.match(/^\s*-\s+\*\*Base Commit\*\*\s*[:：]?\s*\x60([0-9a-f]{7,40})\x60/m)?.[1];
  const base = meta.launch ? sha(meta.launch) : initial?.parents[0] ?? null;
  const worktree = meta.worktree ?? reportText.match(/E:\\Workteree\\SENKIRO\\[a-z0-9-]+/i)?.[0] ?? row?.worktree
    ?? (phase === 0 ? 'E:\\Workteree\\SENKIRO\\' + branch.split('/').at(-1) : null);
  const owned = row?.owned ? [row.owned] : ['docs/**'];
  const dispatchHeader = phase === 0 && role !== 'Coord' ? document(brief).split('\n---')[0] : '';
  const ownership = dispatchHeader.split(/\*\*独占路径[^\n]+\n/)[1] ?? '';
  const phase0Details = linesOf(ownership).filter((line) => /^> - /.test(line))
    .map((line) => line.slice(4).trim());
  const decisions = (meta.decisionIds ?? []).map((decisionId) => {
    const decision = requireFact(status.decisions.find((item) => item.id === decisionId), decisionId);
    return { text: decision.decision, date: decision.date, path: statusFile };
  });
  if (meta.decision) decisions.unshift({ text: meta.decision, path: phaseSource });
  for (const [phase, heading] of sectionRefs[id] ?? []) {
    for (const line of section(markdown[phase], heading).filter((line) =>
      /裁定|移交|退回|不阻断|特批|通过|前置缺口/.test(line) && line.length < 650).slice(0, 8)) {
      decisions.push({ text: line.replace(/^-\s*/, ''), path: phaseFiles[phase] });
    }
  }

  const verification = /^[-|]|\bChecked /;
  const metrics = /实跑|验证|全仓|passed|Playwright|Vitest|check|typecheck|tests? passed|单位测试|单测|gzip|Biome/;
  const evidence = linesOf(reportText).filter((line) => verification.test(line) && metrics.test(line) &&
    /(?:\d+[./]?\d*\s*(?:项|个|files|tests|k[Bb]|[分秒])|\d+\/\d+)/.test(line) && line.length < 520)
    .slice(0, 26).map((line) => ({ path: report, text: line.replace(/^-\s*/, '') }));
  const milestones = role === 'Coord' ? [] : milestoneEvidence(brief, report, commits);
  for (const [id, ref] of meta.milestoneRefs ?? []) {
    const verified = requireFact(commits.find((entry) => entry.hash.startsWith(ref)), ref);
    const stage = requireFact(milestones.find((stage) => stage.id === id), id);
    stage.hashes = unique([...stage.hashes, verified.hash]);
    stage.recorded = true;
  }
  if (id === 'P2-W2') {
    for (const line of linesOf(document(brief))) {
      const stage = line.match(/^- \*\*(S[0-5]) · ([^*]+)\*\*/);
      if (stage) milestones.push({ id: stage[1], label: stage[2], path: brief, hashes: [], recorded: false });
    }
  }
  const signals = (meta.signals ?? []).map(([ref, label]) => ({ ...show(ref), label }));
  const state = meta.state ?? (role === 'Coord' && isClosed ? 'published' : 'merged');
  return {
    id, phase: 'P' + phase, lane, wave: role === 'Coord' ? '主控' : row?.wave ?? role,
    state, title, branch, base, declaredBase: declaredBase ? sha(declaredBase) : null,
    worktree, crew, nextCrew: meta.nextCrew ?? null, relay: meta.relay ?? null,
    starts: meta.launch ? sha(meta.launch) : initial?.hash ?? null,
    merges, commits, signals, milestones,
    shortstat: commits.reduce((sum, c) => addStat(sum, c.shortstat ?? zero), zero),
    touched: unique(merges.filter((merge) => merge.kind === 'unit').flatMap((merge) => merge.packages)),
    packages: [], owned, phase0Details, readOnly: readOnly[id] ?? [],
    decisions, evidence, links: sources,
  };
}

const r2 = status.phase_3_5_round_2;
const r2Dir = 'docs/dispatch/phase-3.5/round-2/';
const r2Rows = [...r2.units, ...r2.sessions.filter((row) => row.brief)];
const r2EndHash = sha(roundTwoEnd);
function roundTwoUnits() {
  const range = 'a489c20..' + r2EndHash;
  const coord = phaseUnit('3.5', ['R2-Coord', '第二轮调度与封板', ['Claude', 'Codex', 'Gemini'], 'coord', [], {
    state: 'published', branch: 'integration/phase-3.5', worktree: 'E:/SENKIRO/worktrees/integration-phase-3.5',
    extras: ['README.md', 'COORD-HANDOFF.md', 'remaining-work.md', 'remaining-prompts.md'].map((file) => [r2Dir + file, file]),
  }]);
  coord.phase = 'P3.5-R2';
  coord.base = sha('a489c20');
  coord.wave = '主控';
  coord.commits = history(['--first-parent', '--no-merges', range]);
  coord.starts = coord.commits[0].hash;
  coord.shortstat = coord.commits.reduce((sum, c) => addStat(sum, c.shortstat), zero);
  const lanes = new Map();
  const rows = r2Rows.map((row) => {
    const role = row.id.replace('P3.5-', '');
    const entries = roundTwoMerges[role] ?? [];
    const done = row.window_state === 'merged';
    requireFact(done === Boolean(entries.length), 'Missing or premature R2 merge ' + role);
    const wave = role.startsWith('W') ? role.slice(0, 2) : 'W6';
    const index = (lanes.get(wave) ?? 0) + 1;
    lanes.set(wave, index);
    const lane = 'parallel-' + index;
    const brief = row.brief.split('#')[0];
    const slug = row.worktree?.split('/').at(-1) ?? brief.split('/').at(-1).slice(0, -3);
    const extras = wave === 'W6' && done
      ? [[brief, '批复与集成验收'], [row.report, '交接报告']]
      : [[brief, '派单书'], done ? ['docs/dispatch/reports/' + slug + '.md', '交接报告'] : [r2Dir + 'remaining-prompts.md', '启动词']];
    const crew = done ? row.executor.split(' → ').map((name) => name.split(' ')[0]) : [];
    const nextCrew = !done && row.executor ? row.executor.split(' ')[0] : null;
    const unit = phaseUnit('3.5', [role, row.title, crew, lane, entries, {
      state: row.window_state, nextCrew, extras, branch: row.branch ?? 'feat/' + slug,
      worktree: row.worktree ?? 'E:/Workteree/SENKIRO/' + slug,
    }]);
    if (row.head) requireFact(unit.merges.at(-1).parents[1].startsWith(row.head), 'Stale R2 head ' + role);
    unit.phase = coord.phase;
    unit.wave = wave;
    unit.dispatch = { role, executor: row.executor, summary: row.last_handback, next: row.next_step };
    unit.decisions.unshift({ text: row.last_handback, path: statusFile });
    unit.links.push({ path: r2Dir + 'README.md', label: '第二轮调度与批复' });
    unit.owned = ['范围见派单与追加批复，合入内容见下方提交记录'];
    if (wave === 'W6' && done && row.report) unit.milestones = milestoneEvidence(null, row.report, unit.commits);
    if (!done) {
      const section = requireFact(document(brief).split(/^## /m).find((s) => s.startsWith(role + ' ')), role);
      unit.links[0].path = row.brief;
      unit.owned = [requireFact(section.match(/\*\*ownedPaths\*\*\s*(.+)/)?.[1], role + ' ownedPaths')];
      unit.decisions.push({ text: row.next_step, path: row.brief });
      unit.milestones = [...section.matchAll(/^\d+\. \*\*(M\d)\*\*\s*(.+)/gm)].map(([, id, label]) =>
        ({ id, label, path: row.brief, hashes: [], recorded: false }));
    }
    return unit;
  });
  const refs = rows.flatMap((unit) => unit.merges.map((merge) => merge.hash)).sort();
  const actual = git('log', '--first-parent', '--merges', '--format=%H', range).split('\n').sort();
  requireFact(refs.join() === actual.join(), 'R2 first-parent merges do not match the dispatches');
  return [coord, ...rows];
}

const r3Board = JSON.parse(document(roundThreeBoard));
const r3V3Board = JSON.parse(document(roundThreeV3Board));
const r3ForkHash = sha(roundThreeFork);
const r3EndHash = sha(roundThreeEnd);
function roundThreeUnits() {
  const range = r3ForkHash + '..' + r3EndHash;
  const coord = phaseUnit('3.5', ['R3-Coord', '第三轮 · 3D v1/v2/v3 调度与验收', ['Gemini'], 'coord', [], {
    state: 'coord-running', branch: 'integration/phase-3.5-3d', worktree: 'E:/SENKIRO/worktrees/integration-phase-3.5-3d',
    extras: [
      [roundThreeV3Dir + 'README.md', '3D V3 多城重建总纲'],
      [roundThreeV3Dir + 'BOARD.md', '3D V3 看板'],
      [roundThreeDir + 'README.md', '3D v2 总计划'],
      [roundThreeDir + 'BOARD.md', '3D v2 看板'],
      [roundThreeV1Dir + 'README.md', '3D v1 归档'],
    ],
  }]);
  coord.phase = 'P3.5-R3';
  coord.base = r3ForkHash;
  coord.wave = '主控';
  coord.commits = history(['--first-parent', '--no-merges', range]);
  coord.starts = coord.commits[0]?.hash ?? snapshot;
  coord.shortstat = coord.commits.reduce((sum, c) => addStat(sum, c.shortstat), zero);

  const v1Rows = roundThreeV1Units.map(([role, wave, lane, title, crew, entries, report, branch]) => {
    const unit = phaseUnit('3.5', [role, title, crew, lane, entries, {
      state: 'merged', branch, worktree: 'E:/Workteree/SENKIRO/' + branch.replace('feat/', ''),
      extras: [[report, '交接报告'], [roundThreeV1Dir + 'README.md', '3D v1 总览']],
    }]);
    unit.phase = 'P3.5-R3';
    unit.wave = wave;
    unit.owned = ['3D v1 独立并行线资产与报告，详见交接报告'];
    unit.milestones = milestoneEvidence(null, report, unit.commits);
    return unit;
  });

  const v2Lanes = new Map();
  const v2Rows = r3Board.units.map((row) => {
    const role = row.id.replace('P3.5-', '');
    const entries = roundThreeV2Merges[row.id] ?? [];
    const done = row.status === 'merged';
    requireFact(done === Boolean(entries.length), 'Missing or premature R3 merge ' + row.id);
    const wave = row.wave === 'V2-W3' || row.wave === 'V2-W4' ? 'V2-W34' : row.wave;
    const laneIdx = (v2Lanes.get(wave) ?? 0) + 1;
    v2Lanes.set(wave, laneIdx);
    const lane = 'parallel-' + laneIdx;
    const stateMap = { merged: 'merged', released: 'ready', ready_to_dispatch: 'ready', planned: 'waiting', waiting_r2_freeze: 'waiting' };
    const state = stateMap[row.status] ?? 'waiting';
    const crewNames = row.executor.split(' + ').map((name) => name.split(' ')[0]);
    const crew = done ? crewNames : [];
    const nextCrew = !done ? crewNames[0] : null;
    const extras = [];
    if (row.brief) extras.push([row.brief, '派单书']);
    if (done && row.report) extras.push([row.report, '交接报告']);
    extras.push([roundThreeDir + 'README.md', '3D v2 总计划'], [roundThreeDir + 'BOARD.md', '3D v2 看板']);
    const unit = phaseUnit('3.5', [role, row.title, crew, lane, entries, {
      state, nextCrew, extras, branch: row.branch, worktree: row.worktree,
    }]);
    if (done && row.head) requireFact(unit.merges.at(-1).parents[1].startsWith(row.head.slice(0, 7)), 'Stale R3 head ' + row.id);
    unit.phase = 'P3.5-R3';
    unit.wave = wave;
    unit.r3Dispatch = { role: role.replace(/^3D-/, ''), executor: row.executor, status: row.status };
    if (done && row.report) unit.milestones = milestoneEvidence(null, row.report, unit.commits);
    if (!done && row.brief) {
      const briefDoc = document(row.brief);
      unit.milestones = [...briefDoc.matchAll(/^- \*\*(M\d) · ([^*]+)\*\*/gm)].map(([, id, label]) =>
        ({ id, label, path: row.brief, hashes: [], recorded: false }));
    }
    return unit;
  });

  const v3Lanes = new Map();
  const v3Rows = r3V3Board.units.map((row) => {
    const role = row.id.replace('P3.5-', '');
    const entries = roundThreeV3Merges[row.id] ?? [];
    const done = row.status === 'merged';
    requireFact(done === Boolean(entries.length), 'Missing or premature R3 V3 merge ' + row.id);
    const wave = row.wave === 'V3-W2' || row.wave === 'V3-W3' ? 'V3-W23' : row.wave;
    const laneIdx = (v3Lanes.get(wave) ?? 0) + 1;
    v3Lanes.set(wave, laneIdx);
    const lane = 'parallel-' + laneIdx;
    const stateMap = { merged: 'merged', released: 'ready', ready_to_dispatch: 'ready', planned: 'waiting', waiting_r2_freeze: 'waiting' };
    const state = stateMap[row.status] ?? 'waiting';
    const crewNames = row.executor.split(' + ').map((name) => name.split(' ')[0]);
    const crew = done ? crewNames : [];
    const nextCrew = !done ? crewNames[0] : null;
    const extras = [];
    if (row.brief) extras.push([row.brief, '派单书']);
    if (done && row.report) extras.push([row.report, '交接报告']);
    extras.push([roundThreeV3Dir + 'README.md', '3D V3 总纲'], [roundThreeV3Dir + 'BOARD.md', '3D V3 看板']);
    const unit = phaseUnit('3.5', [role, row.title, crew, lane, entries, {
      state, nextCrew, extras, branch: row.branch, worktree: row.worktree,
    }]);
    if (done && row.head) requireFact(unit.merges.at(-1).parents[1].startsWith(row.head.slice(0, 7)), 'Stale R3 V3 head ' + row.id);
    unit.phase = 'P3.5-R3';
    unit.wave = wave;
    unit.r3Dispatch = { role: role.replace(/^3D-/, ''), executor: row.executor, status: row.status };
    if (done && row.report) unit.milestones = milestoneEvidence(null, row.report, unit.commits);
    if (!done && row.brief) {
      const briefDoc = document(row.brief);
      unit.milestones = [...briefDoc.matchAll(/^- \*\*(M\d) · ([^*]+)\*\*/gm)].map(([, id, label]) =>
        ({ id, label, path: row.brief, hashes: [], recorded: false }));
    }
    return unit;
  });

  const refs = [...v1Rows, ...v2Rows, ...v3Rows].flatMap((unit) => unit.merges.map((merge) => merge.hash)).sort();
  const actual = git('log', '--first-parent', '--merges', '--format=%H', range).split('\n').filter(Boolean).sort();
  requireFact(refs.join() === actual.join(), 'R3 first-parent merges do not match the dispatches');
  return [coord, ...v1Rows, ...v2Rows, ...v3Rows];
}

const r3Units = roundThreeUnits();

const p4Board = JSON.parse(document(phaseFourBoard));
function phaseFourUnits() {
  const range = r3EndHash + '..' + snapshot;
  const coord = phaseUnit('4', ['Coord', 'Phase 4 自托管调度与验收', ['Claude', 'Codex'], 'coord', [], {
    state: 'coord-running', branch: p4Board.integration_branch, worktree: p4Board.integration_worktree,
    extras: [
      [phaseFourDir + 'BOARD.md', 'Phase 4 看板'],
      [phaseFourDir + 'COORD-HANDOFF-CODEX.md', '主控交接说明'],
    ],
  }]);
  coord.base = sha(phaseFourFork);
  coord.commits = history(['--first-parent', '--no-merges', range]);
  coord.starts = coord.commits[0]?.hash ?? snapshot;
  coord.shortstat = coord.commits.reduce((sum, c) => addStat(sum, c.shortstat), zero);

  const lanes = new Map();
  const states = { merged: 'merged', in_progress: 'running', review: 'running', returned: 'running', planned: 'waiting' };
  const rows = p4Board.units.map((row) => {
    const entries = phaseFourMerges[row.id] ?? [];
    const done = row.status === 'merged';
    const state = requireFact(states[row.status], 'Unknown Phase 4 status ' + row.id);
    requireFact(!done || entries.length, 'Missing Phase 4 merge ' + row.id);
    const index = (lanes.get(row.wave) ?? 0) + (row.track ? 0 : 1);
    lanes.set(row.wave, index);
    const started = done || state === 'running';
    const crew = row.executor.split(' + ').map((name) => name.split(' ')[0]);
    const extras = [];
    if (row.brief) extras.push([row.brief, '派单书']);
    if (done) extras.push([row.report, '交接报告']);
    extras.push([phaseFourDir + 'BOARD.md', 'Phase 4 看板']);
    const role = row.id.replace('P4-', '');
    const unit = phaseUnit('4', [role, row.title, started ? crew : [], row.track ?? 'parallel-' + index, entries, {
      state, nextCrew: started ? null : crew.at(-1), extras, branch: row.branch, worktree: row.worktree,
      launch: row.launch,
    }]);
    if (done) requireFact(unit.merges.at(-1).parents[1].startsWith(row.head.slice(0, 7)), 'Stale Phase 4 head ' + row.id);
    unit.wave = row.wave;
    unit.owned = row.owned_paths.length ? row.owned_paths.map((path) => '\x60' + path + '\x60') : ['派单时确定'];
    unit.p4Dispatch = { role, status: row.status, lane: { claude: 'Claude', gemini: 'Gemini', codex: 'Codex' }[row.lane], executor: row.executor + ' · ' + (row.effort === 'xhigh' ? 'XHigh' : 'High') };
    if (row.depends_on.length) unit.decisions.push({ text: '前置：' + row.depends_on.join('、'), path: phaseFourBoard });
    if (row.note) unit.decisions.push({ text: row.note, path: phaseFourBoard });
    return unit;
  });
  const refs = [...rows.flatMap((unit) => unit.merges.map((merge) => merge.hash)), ...phaseFourSyncs.map(sha)].sort();
  const actual = git('log', '--first-parent', '--merges', '--format=%H', range).split('\n').filter(Boolean).sort();
  requireFact(refs.join() === actual.join(), 'Phase 4 first-parent merges do not match the board');
  return [coord, ...rows];
}

const p4Units = phaseFourUnits();
const units = [
  ...labs.map(labUnit),
  ...phases.flatMap(({ phase, units, gate }) => units.map((entry) => phaseUnit(phase, entry, Boolean(gate)))),
  ...roundTwoUnits(),
  ...r3Units,
  ...p4Units,
];
const byId = new Map(units.map((entry) => [entry.id, entry]));

function runMetrics() {
  const points = new Map();
  for (const [id, ref, source, match, options] of validationPoints) {
    const unit = byId.get(id);
    const hash = sha(ref);
    const record = source in phaseFiles ? null : show(source);
    const path = phaseFiles[record ? phaseKey(id) : source];
    const text = requireFact(record?.subject.match(match)?.input ??
      linesOf(document(path)).find((line) => match.test(line)), 'Missing validation record ' + ref);
    const unitCount = text.match(/(\d+)\/\1|(\d+) 项单测/);
    const browser = text.match(/Playwright(?: Exit Gate \d+)?[^0-9/\n]*\**(\d+)\/(\d+)/);
    const report = unit.links.find(({ path }) => path.startsWith('docs/dispatch/reports/'))?.path;
    const files = Number(text.match(/Biome (\d+) 文件/)?.[1] ??
      (options?.reportCheck ? document(report).match(/Checked (\d+) files/)?.[1] : 0)) || null;
    const projects = workspacePaths(hash).map((entry) => entry.split('/')[1]);
    const metrics = {
      hash, unit: Number(requireFact(unitCount?.[1] ?? unitCount?.[2], ref + ' unit count')),
      biome: files, packages: projects.length, e2e: browser ? [Number(browser[1]), Number(browser[2])] : options?.e2e ?? null,
      text, path, evidenceCommit: record?.hash ?? null,
      kind: options?.reportCheck ? '调度验收记录 · Biome 为交付自报' : '主控验收归档',
    };
    requireFact(unit.merges.some((merge) => merge.hash === hash), 'Metrics not linked to unit ' + ref);
    points.set(hash, metrics);
    unit.evidence.unshift({ path, text });
  }
  for (const [ref, file, count, passed, skipped] of roundTwoChecks) {
    const path = r2Dir + file;
    const hash = sha(ref);
    const unit = requireFact(units.find((u) => u.merges.some((m) => m.hash === hash)), ref);
    const source = document(path).replaceAll(',', '');
    requireFact(source.includes(count + ' 项') && new RegExp(passed + ' (过|通过).{0,10}' + skipped + '.{0,16}跳过').test(source), 'Missing R2 verification ' + ref);
    const text = '集成复验 · 单测 ' + count + ' 通过，四配置 ' + passed + ' 通过，' + skipped + ' 项按需截图跳过';
    points.set(hash, { hash, unit: count, biome: null, packages: workspacePaths(hash).length,
      e2e: [passed, passed + skipped], skipped, text, path, kind: '第二轮集成复验' });
    unit.evidence.unshift({ path, text });
  }
  return points;
}

const points = runMetrics();
// Replay order: the snapshot's first-parent line, with each phase merge into main
// and each merge between integration lines preceded by the line it brought in.
const mainMerges = new Set(phases.flatMap(({ gate, units }) => [
  ...(gate ? [sha(gate)] : []),
  ...units.flatMap(([, , , , entries]) => entries.filter(([, , kind]) => kind === 'gate').map(([ref]) => sha(ref))),
]));
const syncMerges = new Set(phaseFourSyncs.map(sha));
const chronological = unique([
  ...firstParent(byId.get('P0-Coord').base + '..' + sha('a489c20')).flatMap((hash) =>
    mainMerges.has(hash) ? [...firstParent(hash + '^1..' + hash + '^2'), hash] : [hash]),
  ...firstParent(sha('a489c20') + '..' + r2EndHash),
  ...firstParent(r3ForkHash + '..' + snapshot).flatMap((hash) =>
    syncMerges.has(hash) ? [...firstParent(hash + '^1..' + hash + '^2'), hash] : [hash]),
]);
const rank = new Map(chronological.map((hash, index) => [hash, index]));
const timeline = [{
  hash: byId.get('P0-Coord').base, label: 'Monorepo 建立前', phase: 'Lab', unitId: null,
  date: show(byId.get('P0-Coord').base).date, workspaces: [], validation: null,
}];
requireFact(workspacePaths(timeline[0].hash).length === 0, 'Baseline has workspace packages');
// Only changes to workspace manifests can alter the R2/R3 package inventory.
const manifestChanges = new Set([
  ...git('log', '--first-parent', '--format=%H', 'a489c20..' + r2EndHash, '--', 'apps/*/package.json', 'packages/*/package.json').split('\n'),
  ...[r3EndHash, snapshot].flatMap((end) =>
    git('log', '--first-parent', '--format=%H', r3ForkHash + '..' + end, '--', 'apps/*/package.json', 'packages/*/package.json').split('\n')),
].filter(Boolean));
for (const hash of chronological) {
  for (const unit of units) {
    const merge = unit.merges.find((entry) => entry.hash === hash);
    const dispatch = unit.lane === 'coord' ? unit.commits.find((entry) => entry.hash === hash) : null;
    if (!merge && !dispatch) continue;
    const rawWs = dispatch && ['P3.5-R2', 'P3.5-R3', 'P4'].includes(unit.phase) && !manifestChanges.has(hash)
      ? timeline.at(-1).workspaces : workspacePaths(hash).map((entry) => entry.split('/')[1]);
    const ws = unit.phase === 'P3.5-R3' ? unique([...timeline.at(-1).workspaces, ...rawWs]) : rawWs;
    timeline.push({
      hash, label: merge?.label ?? dispatch.subject, phase: unit.phase, unitId: unit.id,
      date: (merge ?? dispatch).date,
      workspaces: ws,
      validation: points.get(hash) ?? null,
    });
  }
}
requireFact([...points.keys()].every((hash) => rank.has(hash)), 'Telemetry missing integration-order evidence');

const matrix = matrixSlices.map((slice) => ({
  id: slice.id,
  path: phaseFiles[phaseKey(slice.id)],
  rows: slice.units.map((id) => {
    const unit = byId.get(id);
    const whitelist = unit.owned.join(' ').replace(/(?<=packages\/)\{([^}]+)\}\/\*\*/g,
      (_, alternatives) => alternatives.split(',').map((name) => name + '/**').join(' packages/'));
    const cells = Object.fromEntries(packages.flatMap(({ id, path }) => {
      const write = whitelist.includes(path + '/**') || (id === 'web' && /\x60apps\/web\x60/.test(whitelist));
      const grant = id === 'contracts' && /主控特批|CR-01 特批/.test(whitelist);
      const mode = grant ? 'grant' : write ? 'write' : unit.readOnly.includes(id) ? 'read' : '';
      return mode ? [[id, mode]] : [];
    }));
    return { id, cells };
  }),
}));

const roadmap = linesOf(document(planFile)).flatMap((line) => {
  const item = line.match(/^\s*P\d+ --> P[56]\["Phase ([56]): (.+)"\]/);
  return item ? [{ id: 'Phase ' + item[1], title: item[2], path: planFile }] : [];
});
const forward = {
  hooks: [
    { text: 'Phase 3 · LocalDb 探针补合成行排除反例。', path: phaseFiles[1] },
    { text: '新宿站内数据补所属线路，收敛 Atlas 现有 hub-lines 别名转接。', path: phaseFiles[2] },
    { text: 'Phase 3 · 接收 RouteItinerary 作为一键乘车记录输入。', path: planFile },
    { text: 'Phase 2 收官后另派 Dependabot 依赖升级。', path: coordHandoff },
  ],
  roadmap,
};
const rules = linesOf(document(protocolFile))
  .filter((line) => /^[1-5]\. \*\*/.test(line)).slice(0, 5)
  .map((line) => ({ text: line.replace(/^\d+\.\s*/, ''), path: protocolFile }));
const kpis = {
  commits: unique(units.flatMap((unit) => unit.commits.filter((entry) => entry.shortstat).map((entry) => entry.hash))).length,
  merges: units.reduce((sum, unit) => sum + unit.merges.length, 0),
  relays: units.reduce((sum, unit) => sum + unit.crew.slice(1).filter((model, i) => model !== unit.crew[i]).length, 0),
  parallelMean: matrix.reduce((sum, slice) => sum + slice.rows.length, 0) / matrix.length,
  parallelPeak: Math.max(...matrix.map((slice) => slice.rows.length)),
};
const data = {
  snapshot: { hash: snapshot, date: show(snapshot).date, at: status.snapshot_at, summary: status.summary, path: statusFile },
  phases: [...phases.map(({ phase, title, gate }) => ({
    id: 'P' + phase,
    label: phase === '3.5' ? 'PHASE 3.5-R1' : null,
    title: phase === '3.5' ? '第一轮 · ' + title : title,
    gate: gate ? sha(gate) : null,
  })),
    { id: 'P3.5-R2', label: 'PHASE 3.5-R2', title: '第二轮 · Wave 6 封板', gate: sha('41e7588') },
    { id: 'P3.5-R3', label: 'PHASE 3.5-R3', title: '第三轮 · 3D v1/v2/v3 重建线', gate: null },
    { id: 'P4', label: 'PHASE 4', title: '全国化 · 通票回本 · 多端同步 · 全车系精模', gate: null }],
  phaseFour: { updatedAt: p4Board.updated_at, branch: p4Board.integration_branch, paused: p4Board.dispatch_paused === true },
  environment: r2.sessions.find((row) => row.id === 'Blender 安装').last_handback,
  units, packages, timeline, matrix, forward, rules, kpis,
};

function validate(value, hashes = new Set(), paths = new Set()) {
  if (typeof value === 'string') {
    if (/^[0-9a-f]{40}$/.test(value)) hashes.add(value);
    if (/^docs\/[^\s]+\.md$|^docs\/[^\s]+\.json$/.test(value)) paths.add(value);
  } else if (value && typeof value === 'object') {
    for (const child of Object.values(value)) validate(child, hashes, paths);
  }
  return { hashes, paths };
}

const expectedUnits = labs.length + phases.reduce((sum, { units }) => sum + units.length, 0) + r2Rows.length + 1 + r3Units.length + p4Units.length;
requireFact(units.length === expectedUnits && byId.size === units.length, 'Expected ' + expectedUnits + ' unique dispatch units');
requireFact(roadmap.length === 2 && rules.length === 5, 'Roadmap or protocol is incomplete');
requireFact(matrix.every((slice) => slice.rows.every((row) => Object.values(row.cells).includes('write'))), 'Missing matrix ownership');
for (const slice of matrix) {
  for (const pkg of packages) {
    requireFact(slice.rows.filter((row) => row.cells[pkg.id] === 'write').length <= 1,
      slice.id + ': duplicate write lock on ' + pkg.id);
  }
}
requireFact(phases.every(({ phase }) => byId.get('P' + phase + '-W2').state === 'merged'), 'Expected every W2 merged');
let tests = 0;
let e2e = 0;
let workspaces = 0;
for (const point of timeline) {
  requireFact(point.workspaces.length >= workspaces, 'Package count regressed at ' + point.hash);
  workspaces = point.workspaces.length;
  if (!point.validation) continue;
  const record = point.validation;
  requireFact(record.unit >= tests && record.packages === workspaces, 'Invalid test or workspace count at ' + point.hash);
  tests = record.unit;
  if (!record.e2e) continue;
  requireFact(record.e2e[0] + (record.skipped ?? 0) === record.e2e[1] && record.e2e[0] >= e2e, 'Invalid E2E count at ' + point.hash);
  e2e = record.e2e[0];
}
requireFact(workspaces === packages.length, 'Snapshot package inventory disagrees with replay');

const { hashes, paths } = validate(data);
if (check) {
  const result = execFileSync('git', ['cat-file', '--batch-check=%(objectname) %(objecttype)'], {
    cwd: root, input: [...hashes].map((hash) => hash + '^{commit}').join('\n') + '\n',
    encoding: 'utf8',
  }).trim().split('\n');
  requireFact(result.length === hashes.size && result.every((entry) => /^[0-9a-f]{40} commit$/.test(entry)),
    'Missing commit object: ' + result.filter((entry) => !entry.endsWith(' commit')).join(', '));
  for (const path of paths) {
    requireFact(existsSync(resolve(root, path)), 'Missing document link ' + path);
    document(path);
  }
}

const json = JSON.stringify(data, null, 2) + '\n';
const readSource = (name) => readFileSync(resolve(directory, name), 'utf8').replaceAll('\r\n', '\n').trimEnd();
const html = readSource('template.html')
  .replace('<!-- ATLAS_STYLE -->', () => '\n' + readSource('styles.css') + '\n  ')
  .replace('<!-- ATLAS_DATA -->', () => json.trimEnd().replaceAll('<', '\\u003c'))
  .replace('<!-- ATLAS_SCRIPT -->', () => '\n' + readSource('app.js') + '\n\n' + readSource('panels.js') + '\n  ') + '\n';
const outputs = new Map([
  [resolve(directory, 'atlas-data.json'), json],
  [resolve(directory, '../workflow-atlas.html'), html],
]);
for (const [path, contents] of outputs) {
  if (check) {
    requireFact(existsSync(path) && readFileSync(path).equals(Buffer.from(contents)), 'Snapshot drift: ' + path);
  } else {
    writeFileSync(path, contents);
  }
}
console.log((check ? 'Verified' : 'Built') + ' ' + units.length + ' units, ' + hashes.size + ' Git objects, '
  + paths.size + ' documents, ' + packages.length + ' packages, ' + tests + ' Vitest and ' + e2e + ' last recorded E2E.');
