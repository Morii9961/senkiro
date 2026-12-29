// Run from the workspace root, after convert.py. Only publish bytes from a committed builder.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseResourcePackIndex } from '@senkiro/contracts';
import { KSJ_N02_25_SOURCE as ksj } from '../src/index.ts';
import { JAPAN_LINES } from '../src/lines.ts';
import { JAPAN_STATIONS } from '../src/stations.ts';

const sources = JSON.parse(readFileSync(new URL('sources.json', import.meta.url), 'utf8'));
const owners = { toei: '東京都', kobe: '神戸市', fukuoka: '福岡市', nagoya: '名古屋市' };
const lines = {
  浅草線: ['1号線浅草線'],
  三田線: ['6号線三田線'],
  大江戸線: ['12号線大江戸線'],
  新宿線: ['10号線新宿線'],
  '東京さくらトラム（都電荒川線）': ['荒川線'],
  '日暮里・舎人ライナー': ['日暮里・舎人ライナー'],
  '西神・山手線、北神線': ['西神延伸線', '西神線', '山手線', '北神線'],
  海岸線: ['海岸線'],
  '空港線・箱崎線': ['1号線(空港線)', '2号線(箱崎線)'],
  七隈線: ['3号線(七隈線)'],
  東山線: ['1号線東山線'],
  '名城線・名港線': ['2号線名城線', '4号線名城線', '2号線名港線'],
  鶴舞線: ['3号線鶴舞線'],
  桜通線: ['6号線桜通線'],
  上飯田線: ['上飯田線'],
};
const winter = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
const starts = {
  nanakuma: '2026-11-21',
  kukohakozaki: '2026-03-14',
  nagoya0: '2025-03-29',
  nagoya2: '2025-09-29',
  nagoya4: '2025-09-29',
};
function mapTable(data) {
  const op = data.operator;
  const stations = JAPAN_STATIONS.filter((s) => s.operatorNameJa === owners[op]);
  const rail = JAPAN_LINES.filter((l) => l.operatorNameJa === owners[op]);
  const names = {};
  for (const r of [...data.boards, ...data.trips]) {
    const candidates = rail.filter((l) => lines[r.line].includes(l.nameJa));
    if (candidates.length !== lines[r.line].length) {
      throw Error(r.line);
    }
    const used = new Set();
    function resolve(name) {
      const found = stations.filter(
        (s) => s.nameJa === name && candidates.some((l) => s.lineIds.includes(l.id)),
      );
      if (found.length !== 1) {
        throw Error(`${op} ${r.line} ${name}`);
      }
      const [station] = found;
      names[station.id] = name;
      for (const l of candidates) {
        if (station.lineIds.includes(l.id)) {
          used.add(l);
        }
      }
      return station.id;
    }
    if (r.stops) {
      for (const stop of r.stops) {
        stop[0] = resolve(stop[0]);
      }
      // A boundary stop alone does not prove operation over the adjoining line.
      for (const l of used) {
        if (
          r.stops.filter(([id]) => stations.some((s) => s.id === id && s.lineIds.includes(l.id)))
            .length < 2
        ) {
          used.delete(l);
        }
      }
    } else {
      r.station = resolve(r.station);
    }
    r.lineIds = Array.from(used, (l) => l.relatedLineIds[0] ?? l.id);
    if (!r.lineIds.length) {
      throw Error(r.id);
    }
    r.validFrom =
      op === 'kobe'
        ? r.line === '海岸線'
          ? '2026-03-14'
          : '2025-03-15'
        : (starts[r.id.split('-')[0]] ?? null);
  }
  const boards = new Map();
  for (const { id, ...rest } of data.boards) {
    const key = JSON.stringify(rest);
    if (boards.has(key)) {
      boards.get(key).alsoFrom.push(id);
    } else {
      boards.set(key, { id, ...rest, alsoFrom: [] });
    }
  }
  data.boards = [...boards.values()];
  data.stations = names;
  data.operatorId = rail[0].operatorId;
  // Regular schedules only. Do not claim coverage of special overnight trains.
  data.excludedDates =
    op === 'nagoya' ? ['2026-12-29', ...winter] : op === 'fukuoka' ? ['2026-12-31'] : [];
  if (op === 'kobe' || op === 'fukuoka') {
    for (const c of data.calendars) {
      if (['saturday_holiday', 'holiday'].includes(c.dayType)) {
        c.addedDates = winter;
      } else {
        c.removedDates = winter;
      }
    }
  }
  return data;
}
const commit = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
const version = '2026.12.26-1';
for (const [op, source] of Object.entries(sources)) {
  const input = readFileSync(join(process.argv[2], `${op}.timetable.json`));
  const data = JSON.parse(input);
  if (
    data.operator !== op ||
    createHash('sha256').update(input).digest('hex') !== source.convertedSha256
  ) {
    throw Error(op);
  }
  const bytes = Buffer.from(JSON.stringify(mapTable(data)));
  const packId = `timetables/${op}`;
  const dir = join(process.env.SENKIRO_PACKS_DIR, packId, version);
  const index = parseResourcePackIndex({
    schemaVersion: 1,
    kind: 'timetable',
    version,
    packId,
    files: [
      {
        path: 'service.json',
        bytes: bytes.length,
        sha256: createHash('sha256').update(bytes).digest('hex'),
        mediaType: 'application/json',
      },
    ],
    attributions: [source, ksj].map((s) => ({
      text: s.attributionText,
      url: s.url,
      license: s.license,
    })),
    builtFrom: { commit, command: 'node packages/data-japan/timetables/build.mjs <evidence-dir>' },
  });
  if (process.argv.includes('--dry-run')) {
    continue;
  }
  mkdirSync(dir, { recursive: true });
  const out = join(dir, 'service.json');
  if (existsSync(out) && !readFileSync(out).equals(bytes)) {
    throw Error(`Version conflict ${op}`);
  }
  if (!existsSync(out)) {
    writeFileSync(out, bytes, { flag: 'wx' });
  }
  const path = join(dir, 'pack-index.json');
  if (!existsSync(path)) {
    writeFileSync(path, `${JSON.stringify(index, null, 2)}\n`, { flag: 'wx' });
  }
  const saved = JSON.parse(readFileSync(path, 'utf8'));
  if (JSON.stringify({ ...saved, builtFrom: index.builtFrom }) !== JSON.stringify(index)) {
    throw Error(`Index conflict ${op}`);
  }
  writeFileSync(new URL(`${op}.json`, import.meta.url), readFileSync(path));
}
